/**
 * Falling flowers & leaves layer (Phase 3 addition). Renders a `PetalSystem` (engine.ts).
 *
 * - One fixed, full-viewport layer: `pointer-events: none`, `aria-hidden`, above page content
 *   but below the header, tab bar and notices; it never takes clicks or focus and never changes
 *   layout (position: fixed, transforms only).
 * - A pool of POOL_SIZE <img> elements is created once and reused — no DOM nodes are created
 *   or removed per frame.
 * - A single requestAnimationFrame loop; paused while the tab is hidden; stopped and cleared
 *   when the user prefers reduced motion; viewport changes are applied on resize.
 * - Changing `intensity` (route change) retunes the same loop — never a second one.
 * - Unmount cancels the frame, removes listeners and every pooled element.
 */
import { useEffect, useRef } from 'preact/hooks';
import { PetalSystem, POOL_SIZE, poseOf, type DeviceInfo, type Intensity, type Particle } from './engine';
import './petals.css';

/** Number of running animation loops in this page (for tests: must never exceed 1). */
let activeLoops = 0;

interface Controls {
  setIntensity: (i: Intensity) => void;
}

function device(): DeviceInfo {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return { width: window.innerWidth, height: window.innerHeight, memoryGb: memory };
}

export function PetalLayer({ intensity }: { intensity: Intensity }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const intensityRef = useRef(intensity);
  const controls = useRef<Controls | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const system = new PetalSystem(device(), intensityRef.current);

    const pool: HTMLImageElement[] = [];
    for (let i = 0; i < POOL_SIZE; i++) {
      const img = document.createElement('img');
      img.className = 'petal';
      img.alt = '';
      img.decoding = 'async';
      img.draggable = false;
      host.append(img);
      pool.push(img);
    }
    const free = [...pool];
    const assigned = new Map<number, HTMLImageElement>();

    let raf = 0;
    let last = 0;
    let running = false;
    let shownCount = -1;

    const report = () => {
      host.dataset.running = String(running);
      host.dataset.loops = String(activeLoops);
      host.dataset.max = String(system.maxParticles);
    };
    const release = (p: Particle) => {
      const img = assigned.get(p.id);
      if (!img) return;
      img.style.visibility = 'hidden';
      img.style.opacity = '0';
      assigned.delete(p.id);
      free.push(img);
    };
    const updateCount = () => {
      if (system.particles.length !== shownCount) {
        shownCount = system.particles.length;
        host.dataset.count = String(shownCount);
      }
    };

    const frame = (t: number) => {
      const dt = last ? (t - last) / 1000 : 0;
      last = t;
      for (const p of system.step(dt)) release(p);
      for (const p of system.particles) {
        let img = assigned.get(p.id);
        if (!img) {
          img = free.pop();
          if (!img) continue;
          assigned.set(p.id, img);
          if (img.getAttribute('src') !== p.sprite.src) img.src = p.sprite.src;
          img.style.width = `${p.width.toFixed(1)}px`;
          img.style.height = `${p.height.toFixed(1)}px`;
          img.style.visibility = 'visible';
        }
        const s = poseOf(p);
        img.style.transform = `translate3d(${s.tx.toFixed(1)}px, ${s.ty.toFixed(1)}px, 0) rotate(${s.angle.toFixed(1)}deg) scaleX(${s.scaleX.toFixed(3)})`;
        img.style.opacity = s.opacity.toFixed(3);
      }
      updateCount();
      raf = requestAnimationFrame(frame);
    };

    const canRun = () => !document.hidden && !reduce?.matches && system.maxParticles > 0;
    const start = () => {
      if (running || !canRun()) return report();
      running = true;
      activeLoops++;
      last = 0;
      raf = requestAnimationFrame(frame);
      report();
    };
    const stop = () => {
      if (running) {
        cancelAnimationFrame(raf);
        running = false;
        activeLoops--;
      }
      report();
    };
    const clearAll = () => {
      for (const p of system.clear()) release(p);
      updateCount();
    };

    const onVisibility = () => (document.hidden ? stop() : start()); // particles stay frozen while hidden
    const onReduce = () => {
      if (reduce?.matches) {
        stop();
        clearAll();
      } else start();
    };
    const onResize = () => system.resize(device(), intensityRef.current);

    controls.current = {
      setIntensity: (i) => {
        system.setIntensity(i);
        host.dataset.intensity = i;
        if (system.maxParticles === 0) {
          stop();
          clearAll();
        } else start();
      },
    };

    document.addEventListener('visibilitychange', onVisibility);
    reduce?.addEventListener?.('change', onReduce);
    window.addEventListener('resize', onResize);
    host.dataset.intensity = intensityRef.current;
    updateCount();
    start();

    return () => {
      stop();
      clearAll();
      document.removeEventListener('visibilitychange', onVisibility);
      reduce?.removeEventListener?.('change', onReduce);
      window.removeEventListener('resize', onResize);
      for (const img of pool) img.remove();
      controls.current = null;
    };
  }, []);

  useEffect(() => {
    intensityRef.current = intensity;
    controls.current?.setIntensity(intensity);
  }, [intensity]);

  return <div ref={hostRef} class="petal-layer" aria-hidden="true" data-petal-layer="" />;
}
