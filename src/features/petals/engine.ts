/**
 * Falling flowers & leaves — simulation (no DOM). The Preact layer (`PetalLayer.tsx`) renders
 * whatever this system holds; keeping the physics pure makes it deterministic in unit tests
 * (inject a seeded random source) and cheap at runtime (no allocation per frame).
 *
 * Motion model, per particle: a terminal fall speed reached smoothly, a slow horizontal drift
 * that occasionally reverses, two superimposed sine sways (a slow wave plus a faster flutter)
 * so no two paths look alike, steady spin in either direction, a gentle "flip" (scaleX) to
 * suggest a petal turning in the air, and a fade-in / fade-out over its lifetime.
 */

/* ---------------------------------------------------------------------------------------------
 * Intensity — the single place to tune density per screen.
 * maxParticles: how many may be on screen at once; spawnMs: mean pause between spawns
 * (randomised ±60 %); both are scaled down for small or low-memory devices.
 * ------------------------------------------------------------------------------------------- */
export type Intensity = 'high' | 'medium' | 'low' | 'veryLow' | 'off';

export const INTENSITY: Readonly<Record<Intensity, { maxParticles: number; spawnMs: number }>> = {
  high: { maxParticles: 22, spawnMs: 380 },
  medium: { maxParticles: 12, spawnMs: 900 },
  low: { maxParticles: 6, spawnMs: 2000 },
  veryLow: { maxParticles: 3, spawnMs: 4200 },
  off: { maxParticles: 0, spawnMs: Infinity },
};

/** Screens of the product and their intensity (owner brief). Unbuilt screens are listed so the
 *  setting already exists when Phases 5 and 7 add them. */
export const SCREEN_INTENSITY = {
  splash: 'high',
  home: 'medium',
  gallery: 'medium',
  form: 'low',
  preview: 'low',
  customize: 'veryLow',
  /** Dev tools (type specimen, PDF lab) — nothing may overlap PDF comparisons. */
  dev: 'off',
} as const satisfies Record<string, Intensity>;
export type ScreenKind = keyof typeof SCREEN_INTENSITY;

/** Hard ceiling for any device (also the size of the DOM pool). */
export const POOL_SIZE = 24;

export interface DeviceInfo {
  width: number;
  height: number;
  /** navigator.deviceMemory in GB when the browser reports it. */
  memoryGb?: number | undefined;
}

/** Effective limits for this device: fewer, rarer particles on phones and low-memory devices. */
export function effectiveLimits(intensity: Intensity, device: DeviceInfo): { maxParticles: number; spawnMs: number } {
  const base = INTENSITY[intensity];
  if (base.maxParticles === 0) return { maxParticles: 0, spawnMs: Infinity };
  let factor = 1;
  if (device.width < 600) factor *= 0.6;
  else if (device.width < 1024) factor *= 0.8;
  if (device.memoryGb !== undefined && device.memoryGb <= 2) factor *= 0.5;
  return {
    maxParticles: Math.min(POOL_SIZE, Math.max(1, Math.round(base.maxParticles * factor))),
    spawnMs: base.spawnMs / Math.max(factor, 0.35),
  };
}

/* ---------------------------------------------------------------------------------------------
 * Sprites
 * ------------------------------------------------------------------------------------------- */
export interface Sprite {
  src: string;
  kind: 'flower' | 'leaf';
  /** width / height of the image (kept when drawing — never distorted). */
  aspect: number;
  /** Relative chance of being chosen. */
  weight: number;
  /** Width multiplier for unusually shaped sprites (e.g. a tall long-stemmed rose), so their
   *  height stays in line with the other blooms. Default 1. */
  sizeScale?: number;
}

/** Derived from the owner's live-effect/ images by `npm run assets` (see the script). */
export const SPRITES: readonly Sprite[] = [
  { src: '/images/petals/rose-red.webp', kind: 'flower', aspect: 128 / 125, weight: 3 },
  { src: '/images/petals/rose-pink.webp', kind: 'flower', aspect: 128 / 106, weight: 2 },
  { src: '/images/petals/cosmos-pink.webp', kind: 'flower', aspect: 125 / 128, weight: 2 },
  { src: '/images/petals/daisy-pink.webp', kind: 'flower', aspect: 1, weight: 2 },
  { src: '/images/petals/lily-red.webp', kind: 'flower', aspect: 126 / 128, weight: 2 },
  // drop 10 — long-stemmed red rose (owner's choice): tall, so rarer and sized by height.
  { src: '/images/petals/rose-stem-red.webp', kind: 'flower', aspect: 80 / 128, weight: 1, sizeScale: 0.75 },
  { src: '/images/petals/leaf-green.webp', kind: 'leaf', aspect: 128 / 126, weight: 2 },
  { src: '/images/petals/sprig-green.webp', kind: 'leaf', aspect: 128 / 115, weight: 1 },
];

/* ---------------------------------------------------------------------------------------------
 * Particles
 * ------------------------------------------------------------------------------------------- */
export interface Particle {
  id: number;
  sprite: Sprite;
  /** Drawn width / height in CSS px (height = width / aspect). */
  width: number;
  height: number;
  /** Base position (top-left), px. */
  x: number;
  y: number;
  /** Current vertical speed and its terminal value, px/s. */
  vy: number;
  vyMax: number;
  /** Horizontal drift, px/s; reverses at random moments. */
  drift: number;
  /** Slow wave and fast flutter: amplitude px, angular speed rad/s, phase. */
  waveAmp: number;
  waveFreq: number;
  wavePhase: number;
  flutterAmp: number;
  flutterFreq: number;
  /** Rotation, degrees and deg/s (sign = direction). */
  angle: number;
  spin: number;
  /** "Turning in the air": scaleX oscillates between flipMin and 1. */
  flipFreq: number;
  flipMin: number;
  /** Peak opacity, age and lifetime in seconds. */
  peakOpacity: number;
  age: number;
  life: number;
}

/** What the renderer needs per frame. */
export interface Pose {
  tx: number;
  ty: number;
  angle: number;
  scaleX: number;
  opacity: number;
}

export type Random = () => number;

/** Small, fast seeded PRNG (mulberry32) for reproducible tests. */
export function seededRandom(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (r: Random, min: number, max: number) => min + (max - min) * r();

export function pickSprite(r: Random, sprites: readonly Sprite[] = SPRITES): Sprite {
  const total = sprites.reduce((s, x) => s + x.weight, 0);
  let n = r() * total;
  for (const s of sprites) {
    n -= s.weight;
    if (n < 0) return s;
  }
  return sprites[sprites.length - 1]!;
}

/** Size range in CSS px for the device: smaller on phones so blooms never dominate content. */
export function sizeRange(kind: Sprite['kind'], viewportWidth: number): [number, number] {
  const scale = viewportWidth < 600 ? 0.75 : viewportWidth < 1024 ? 0.9 : 1;
  const [min, max] = kind === 'flower' ? [20, 40] : [16, 30];
  return [min * scale, max * scale];
}

/** A new particle just above the top edge, at a random position across the viewport. */
export function spawnParticle(id: number, r: Random, viewport: { width: number; height: number }, sprites: readonly Sprite[] = SPRITES): Particle {
  const sprite = pickSprite(r, sprites);
  const [min, max] = sizeRange(sprite.kind, viewport.width);
  const width = between(r, min, max) * (sprite.sizeScale ?? 1);
  const height = width / sprite.aspect;
  const vyMax = between(r, 28, 72) * (sprite.kind === 'leaf' ? 0.85 : 1) * (0.8 + 0.4 * (width / max));
  return {
    id,
    sprite,
    width,
    height,
    x: between(r, 0, Math.max(0, viewport.width - width)),
    y: -height - between(r, 0, 24),
    vy: vyMax * between(r, 0.3, 0.6),
    vyMax,
    drift: between(r, -18, 18),
    waveAmp: between(r, 12, 46),
    waveFreq: between(r, 0.35, 0.95),
    wavePhase: between(r, 0, Math.PI * 2),
    flutterAmp: between(r, 2, 9),
    flutterFreq: between(r, 1.8, 3.6),
    angle: between(r, 0, 360),
    spin: (r() < 0.5 ? -1 : 1) * between(r, 18, 110),
    flipFreq: between(r, 0.6, 1.8),
    flipMin: sprite.kind === 'leaf' ? between(r, 0.25, 0.6) : between(r, 0.6, 0.9),
    // Owner: at least 90 % visible (the sprites themselves are 94–98 % opaque inside).
    peakOpacity: between(r, 0.9, 0.95),
    age: 0,
    // Long enough to cross most screens; some fade out on the way down.
    life: between(r, 9, 22) * Math.max(1, viewport.height / 900),
  };
}

/** Chance per second that a particle's drift reverses ("occasionally changes direction"). */
export const DIRECTION_CHANGE_PER_S = 0.22;

/** Advances one particle by `dt` seconds (mutates for zero allocation). */
export function stepParticle(p: Particle, dt: number, r: Random): void {
  p.age += dt;
  // Ease toward terminal speed, like air resistance.
  p.vy += (p.vyMax - p.vy) * Math.min(1, dt * 1.6);
  p.y += p.vy * dt;
  if (r() < DIRECTION_CHANGE_PER_S * dt) p.drift = -p.drift * between(r, 0.6, 1.3);
  p.x += p.drift * dt;
  p.angle += p.spin * dt;
}

/** Position and look at the current moment (sway is applied here, on top of the base path). */
export function poseOf(p: Particle): Pose {
  const sway = p.waveAmp * Math.sin(p.wavePhase + p.age * p.waveFreq) + p.flutterAmp * Math.sin(p.age * p.flutterFreq);
  const flip = p.flipMin + (1 - p.flipMin) * (0.5 + 0.5 * Math.cos(p.age * p.flipFreq * Math.PI));
  const fadeIn = Math.min(1, p.age / 0.8);
  const fadeOut = Math.min(1, Math.max(0, (p.life - p.age) / 1.5));
  return { tx: p.x + sway, ty: p.y, angle: p.angle, scaleX: flip, opacity: p.peakOpacity * Math.min(fadeIn, fadeOut) };
}

/** True once the particle has left the viewport or finished its lifetime. */
export function isFinished(p: Particle, viewport: { width: number; height: number }): boolean {
  const margin = Math.max(p.width, p.height) + p.waveAmp + 10;
  return p.age >= p.life || p.y > viewport.height + margin || p.x < -margin * 2 || p.x > viewport.width + margin * 2;
}

/* ---------------------------------------------------------------------------------------------
 * System
 * ------------------------------------------------------------------------------------------- */
export class PetalSystem {
  readonly particles: Particle[] = [];
  private nextId = 1;
  private untilSpawn: number;
  private limits: { maxParticles: number; spawnMs: number };

  constructor(
    private viewport: DeviceInfo,
    intensity: Intensity,
    private readonly random: Random = Math.random,
    private readonly sprites: readonly Sprite[] = SPRITES,
  ) {
    this.limits = effectiveLimits(intensity, viewport);
    // First particle soon after start, so a screen never looks empty for long.
    this.untilSpawn = this.limits.spawnMs === Infinity ? Infinity : this.limits.spawnMs * 0.3 * this.random();
  }

  get maxParticles(): number {
    return this.limits.maxParticles;
  }

  setIntensity(intensity: Intensity): void {
    this.limits = effectiveLimits(intensity, this.viewport);
    // Existing particles finish their fall naturally; no new ones beyond the new limit.
    this.untilSpawn = this.limits.spawnMs === Infinity ? Infinity : Math.min(this.untilSpawn, this.limits.spawnMs * this.random());
  }

  /** On resize: keep particles inside the new width (proportionally) and update limits. */
  resize(viewport: DeviceInfo, intensity: Intensity): void {
    const ratio = this.viewport.width > 0 ? viewport.width / this.viewport.width : 1;
    for (const p of this.particles) p.x = Math.min(Math.max(0, p.x * ratio), Math.max(0, viewport.width - p.width));
    this.viewport = viewport;
    this.limits = effectiveLimits(intensity, viewport);
  }

  /** Advances the simulation; returns particles removed this step (for the renderer to free). */
  step(dtSeconds: number): Particle[] {
    const dt = Math.min(Math.max(dtSeconds, 0), 0.1); // never jump after a stall
    const removed: Particle[] = [];
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      stepParticle(p, dt, this.random);
      if (isFinished(p, this.viewport)) {
        this.particles.splice(i, 1);
        removed.push(p);
      }
    }
    this.untilSpawn -= dt * 1000;
    if (this.untilSpawn <= 0 && this.particles.length < this.limits.maxParticles) {
      this.particles.push(spawnParticle(this.nextId++, this.random, this.viewport, this.sprites));
      // Irregular rhythm: 40–160 % of the mean interval.
      this.untilSpawn = this.limits.spawnMs * between(this.random, 0.4, 1.6);
    } else if (this.untilSpawn <= 0) {
      this.untilSpawn = this.limits.spawnMs * between(this.random, 0.2, 0.6);
    }
    return removed;
  }

  clear(): Particle[] {
    return this.particles.splice(0, this.particles.length);
  }
}
