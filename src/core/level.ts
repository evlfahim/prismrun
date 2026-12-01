// Framework-free seeded level generator. No DOM dependencies.
import type { Level, Prism, Vec2 } from './ray';
import { cellKey } from './ray';

// Deterministic PRNG (mulberry32).
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface LevelOptions {
  seed: number;
  level?: number; // 1-based; increases density/speed
  width?: number;
  height?: number;
}

const PRISM_KINDS: Prism['kind'][] = ['triangle', 'mirror', 'lens', 'splitter'];

export function generateLevel(opts: LevelOptions): Level {
  const { seed, level = 1 } = opts;
  const width = opts.width ?? 18;
  const height = opts.height ?? 11;
  const rng = mulberry32(seed * 2654435761 + level * 97 + 1);

  const start: Vec2 = { x: 0, y: Math.floor(height / 2) };
  const goal: Vec2 = { x: width - 1, y: Math.floor(height / 2) };

  const occupied = new Set<string>([cellKey(start.x, start.y), cellKey(goal.x, goal.y)]);

  // Walls: sparse, avoid start/goal rows near edges.
  const wallCount = levelWallCount(level);
  const walls: Vec2[] = [];
  let guard = 0;
  while (walls.length < wallCount && guard++ < 500) {
    const x = 2 + Math.floor(rng() * (width - 4));
    const y = Math.floor(rng() * height);
    const k = cellKey(x, y);
    if (occupied.has(k)) continue;
    // keep a clear corridor around start and goal
    if (Math.abs(y - start.y) <= 0 && x < 3) continue;
    if (Math.abs(y - goal.y) <= 0 && x > width - 4) continue;
    walls.push({ x, y });
    occupied.add(k);
  }

  // Prisms: density grows with level.
  const density = levelDensity(level);
  const target = Math.floor(width * height * density);
  const prisms: Prism[] = [];
  guard = 0;
  while (prisms.length < target && guard++ < 1000) {
    const x = 1 + Math.floor(rng() * (width - 2));
    const y = Math.floor(rng() * height);
    const k = cellKey(x, y);
    if (occupied.has(k)) continue;
    const kind = PRISM_KINDS[Math.floor(rng() * PRISM_KINDS.length)];
    const prism: Prism = { id: `p${prisms.length}`, kind, x, y };
    if (kind === 'mirror') prism.orientation = rng() < 0.5 ? '/' : '\\';
    prisms.push(prism);
    occupied.add(k);
  }

  return { width, height, start, goal, prisms, walls };
}

export function levelDensity(level: number): number {
  return Math.min(0.30, 0.08 + level * 0.02);
}

export function levelSpeed(level: number): number {
  return 4 + (level - 1) * 0.6;
}

export function levelWallCount(level: number): number {
  return Math.min(10, 2 + Math.floor(level * 0.8));
}
