import { describe, expect, it } from 'vitest';
import {
  DIRECTION_CHANGE_PER_S,
  INTENSITY,
  POOL_SIZE,
  PetalSystem,
  SCREEN_INTENSITY,
  SPRITES,
  effectiveLimits,
  isFinished,
  pickSprite,
  poseOf,
  seededRandom,
  sizeRange,
  spawnParticle,
  stepParticle,
  type Intensity,
} from '../../src/features/petals/engine';
import { intensityForRoute, screenKindForRoute } from '../../src/features/petals/screens';

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

describe('intensity configuration', () => {
  it('is ordered: high > medium > low > veryLow > off, in count and in spawn frequency', () => {
    const order: Intensity[] = ['high', 'medium', 'low', 'veryLow', 'off'];
    for (let i = 0; i < order.length - 1; i++) {
      const a = INTENSITY[order[i]!];
      const b = INTENSITY[order[i + 1]!];
      expect(a.maxParticles).toBeGreaterThan(b.maxParticles);
      expect(a.spawnMs).toBeLessThan(b.spawnMs);
    }
    expect(INTENSITY.off).toEqual({ maxParticles: 0, spawnMs: Infinity });
    for (const v of Object.values(INTENSITY)) expect(v.maxParticles).toBeLessThanOrEqual(POOL_SIZE);
  });

  it('assigns the owner-specified intensity to every screen', () => {
    expect(SCREEN_INTENSITY).toMatchObject({
      splash: 'high',
      home: 'medium',
      gallery: 'medium',
      form: 'low',
      preview: 'low',
      customize: 'veryLow',
      dev: 'off',
    });
  });

  it('maps routes to screens', () => {
    expect(screenKindForRoute('splash')).toBe('splash');
    expect(screenKindForRoute('home')).toBe('home');
    expect(screenKindForRoute('features')).toBe('home');
    expect(screenKindForRoute('help')).toBe('home');
    expect(screenKindForRoute('templates')).toBe('gallery');
    expect(screenKindForRoute('editor')).toBe('form');
    expect(intensityForRoute('dev-pdf-lab')).toBe('off');
    expect(intensityForRoute('dev-specimen')).toBe('off');
  });

  it('uses fewer, rarer particles on phones and low-memory devices, never above the pool', () => {
    const desk = effectiveLimits('high', DESKTOP);
    const phone = effectiveLimits('high', PHONE);
    const lowMem = effectiveLimits('high', { ...PHONE, memoryGb: 2 });
    expect(phone.maxParticles).toBeLessThan(desk.maxParticles);
    expect(phone.spawnMs).toBeGreaterThan(desk.spawnMs);
    expect(lowMem.maxParticles).toBeLessThan(phone.maxParticles);
    expect(lowMem.maxParticles).toBeGreaterThanOrEqual(1);
    for (const i of Object.keys(INTENSITY) as Intensity[]) {
      expect(effectiveLimits(i, DESKTOP).maxParticles).toBeLessThanOrEqual(POOL_SIZE);
    }
    expect(effectiveLimits('off', PHONE).maxParticles).toBe(0);
  });
});

describe('particle generation', () => {
  it('spawns just above the top edge at a random x fully inside the viewport', () => {
    const r = seededRandom(1);
    for (let i = 0; i < 500; i++) {
      const p = spawnParticle(i, r, PHONE);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x + p.width).toBeLessThanOrEqual(PHONE.width + 1e-9);
      expect(p.y + p.height).toBeLessThanOrEqual(0);
      expect(p.y).toBeGreaterThan(-p.height - 25);
    }
  });

  it('keeps each sprite\'s natural aspect ratio and the size range for its kind', () => {
    const r = seededRandom(2);
    for (let i = 0; i < 300; i++) {
      const p = spawnParticle(i, r, DESKTOP);
      expect(p.width / p.height).toBeCloseTo(p.sprite.aspect, 6);
      const [min, max] = sizeRange(p.sprite.kind, DESKTOP.width);
      const scale = p.sprite.sizeScale ?? 1;
      expect(p.width).toBeGreaterThanOrEqual(min * scale);
      expect(p.width).toBeLessThanOrEqual(max * scale);
      // Even the tall long-stemmed rose stays within a sensible height.
      expect(p.height).toBeLessThanOrEqual(max * 1.25);
    }
    expect(sizeRange('flower', PHONE.width)[1]).toBeLessThan(sizeRange('flower', DESKTOP.width)[1]);
  });

  it('randomises every motion parameter (no two particles alike) and spins both ways', () => {
    const r = seededRandom(3);
    const ps = Array.from({ length: 200 }, (_, i) => spawnParticle(i, r, DESKTOP));
    for (const key of ['x', 'width', 'vyMax', 'drift', 'waveAmp', 'waveFreq', 'wavePhase', 'spin', 'peakOpacity', 'life'] as const) {
      expect(new Set(ps.map((p) => p[key].toFixed(6))).size, key).toBeGreaterThan(190);
    }
    expect(ps.some((p) => p.spin > 0)).toBe(true);
    expect(ps.some((p) => p.spin < 0)).toBe(true);
    for (const p of ps) {
      expect(p.peakOpacity).toBeGreaterThanOrEqual(0.9); // owner: at least 90 % visible
      expect(p.peakOpacity).toBeLessThanOrEqual(1);
    }
  });

  it('uses all eight selected images, including drop 10 (long-stemmed rose) as an occasional bloom', () => {
    expect(SPRITES).toHaveLength(8);
    const stem = SPRITES.find((s) => s.src.endsWith('/rose-stem-red.webp'));
    expect(stem).toMatchObject({ kind: 'flower', aspect: 80 / 128, weight: 1, sizeScale: 0.75 });
    const r = seededRandom(13);
    let n = 0;
    for (let i = 0; i < 6000; i++) if (pickSprite(r) === stem) n++;
    const share = n / 6000;
    expect(share).toBeGreaterThan(0.04); // appears…
    expect(share).toBeLessThan(0.1); // …but never dominates (weight 1 of 15)
  });

  it('mixes flowers and leaves from every sprite, by weight', () => {
    const r = seededRandom(4);
    const counts = new Map<string, number>();
    for (let i = 0; i < 4000; i++) {
      const s = pickSprite(r);
      counts.set(s.src, (counts.get(s.src) ?? 0) + 1);
    }
    expect(counts.size).toBe(SPRITES.length);
    const leaves = SPRITES.filter((s) => s.kind === 'leaf').reduce((n, s) => n + (counts.get(s.src) ?? 0), 0);
    expect(leaves / 4000).toBeGreaterThan(0.15);
    expect(leaves / 4000).toBeLessThan(0.45);
  });
});

describe('motion', () => {
  it('falls downward, sways both ways, rotates, and fades in and out', () => {
    const r = seededRandom(5);
    const p = spawnParticle(1, r, DESKTOP);
    const ys: number[] = [];
    const xs: number[] = [];
    const ops: number[] = [];
    for (let t = 0; t < 600; t++) {
      stepParticle(p, 1 / 60, r);
      const s = poseOf(p);
      ys.push(s.ty);
      xs.push(s.tx);
      ops.push(s.opacity);
    }
    for (let i = 1; i < ys.length; i++) expect(ys[i]!).toBeGreaterThan(ys[i - 1]!);
    const dx = xs.slice(1).map((x, i) => Math.sign(x - xs[i]!));
    expect(dx.filter((d) => d > 0).length).toBeGreaterThan(20);
    expect(dx.filter((d) => d < 0).length).toBeGreaterThan(20);
    expect(ops[0]!).toBeLessThan(0.1);
    expect(Math.max(...ops)).toBeCloseTo(p.peakOpacity, 1);
    expect(p.angle).not.toBe(spawnParticle(1, seededRandom(5), DESKTOP).angle);
  });

  it('occasionally reverses its drift', () => {
    const r = seededRandom(6);
    let reversals = 0;
    const seconds = 2000;
    const p = spawnParticle(1, r, DESKTOP);
    for (let t = 0; t < seconds * 10; t++) {
      const before = Math.sign(p.drift);
      stepParticle(p, 0.1, r);
      if (Math.sign(p.drift) !== before) reversals++;
    }
    const rate = reversals / seconds;
    expect(rate).toBeGreaterThan(DIRECTION_CHANGE_PER_S * 0.6);
    expect(rate).toBeLessThan(DIRECTION_CHANGE_PER_S * 1.4);
  });

  it('is finished once below the viewport, far to a side, or past its lifetime', () => {
    const p = spawnParticle(1, seededRandom(7), DESKTOP);
    expect(isFinished(p, DESKTOP)).toBe(false);
    expect(isFinished({ ...p, y: DESKTOP.height + 500 }, DESKTOP)).toBe(true);
    expect(isFinished({ ...p, x: -2000 }, DESKTOP)).toBe(true);
    expect(isFinished({ ...p, age: p.life }, DESKTOP)).toBe(true);
  });
});

describe('system lifecycle', () => {
  it('never exceeds the intensity limit and keeps spawning irregularly over time', () => {
    const sys = new PetalSystem(DESKTOP, 'high', seededRandom(8));
    const limit = sys.maxParticles;
    let peak = 0;
    let removed = 0;
    const spawnTimes: number[] = [];
    let seen = new Set<number>();
    for (let f = 0; f < 60 * 120; f++) {
      removed += sys.step(1 / 60).length;
      peak = Math.max(peak, sys.particles.length);
      for (const p of sys.particles) if (!seen.has(p.id)) { seen.add(p.id); spawnTimes.push(f / 60); }
    }
    expect(peak).toBeLessThanOrEqual(limit);
    expect(removed).toBeGreaterThan(50);
    const gaps = spawnTimes.slice(1).map((t, i) => t - spawnTimes[i]!);
    expect(new Set(gaps.map((g) => g.toFixed(2))).size).toBeGreaterThan(10);
    seen = new Set();
  });

  it('retunes on intensity change without exceeding the new limit for new spawns', () => {
    const sys = new PetalSystem(DESKTOP, 'high', seededRandom(9));
    for (let f = 0; f < 60 * 30; f++) sys.step(1 / 60);
    const before = sys.particles.length;
    sys.setIntensity('veryLow');
    for (let f = 0; f < 60 * 60; f++) sys.step(1 / 60);
    expect(before).toBeGreaterThan(sys.maxParticles);
    expect(sys.particles.length).toBeLessThanOrEqual(sys.maxParticles);
    sys.setIntensity('off');
    for (let f = 0; f < 60 * 60; f++) sys.step(1 / 60);
    expect(sys.particles.length).toBe(0);
  });

  it('clamps long frame gaps (no jumps after a pause) and clears everything on demand', () => {
    const sys = new PetalSystem(DESKTOP, 'medium', seededRandom(10));
    for (let f = 0; f < 600; f++) sys.step(1 / 60);
    const p = sys.particles[0]!;
    const y = p.y;
    sys.step(30); // e.g. the tab was hidden for 30 s
    expect(p.y - y).toBeLessThan(p.vyMax * 0.1 + 1);
    const cleared = sys.clear();
    expect(cleared.length).toBeGreaterThan(0);
    expect(sys.particles).toHaveLength(0);
  });

  it('keeps particles inside the viewport when it shrinks', () => {
    const sys = new PetalSystem(DESKTOP, 'high', seededRandom(11));
    for (let f = 0; f < 60 * 10; f++) sys.step(1 / 60);
    sys.resize(PHONE, 'high');
    for (const p of sys.particles) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x + p.width).toBeLessThanOrEqual(PHONE.width + 1e-9);
    }
    expect(sys.maxParticles).toBe(effectiveLimits('high', PHONE).maxParticles);
  });

  it('spawns nothing when off', () => {
    const sys = new PetalSystem(DESKTOP, 'off', seededRandom(12));
    for (let f = 0; f < 60 * 20; f++) sys.step(1 / 60);
    expect(sys.particles).toHaveLength(0);
  });
});
