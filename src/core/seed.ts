// Framework-free URL-hash seed parsing/serialization. No DOM dependencies.

export interface HashSeed {
  seed: number;
  level: number;
}

export function parseHashSeed(hash: string): HashSeed | null {
  if (!hash) return null;
  const raw = hash.replace(/^#/, '');
  if (!raw) return null;
  const params = new URLSearchParams(raw);
  const seedRaw = params.get('seed');
  if (seedRaw === null) return null;
  const seed = Number(seedRaw);
  if (!Number.isFinite(seed) || seed < 0) return null;
  const levelRaw = params.get('level');
  const level = levelRaw === null ? 1 : Number(levelRaw);
  if (!Number.isFinite(level) || level < 1) return null;
  return { seed: Math.floor(seed), level: Math.floor(level) };
}

export function formatHashSeed(seed: number, level: number): string {
  return `#seed=${Math.floor(seed)}&level=${Math.floor(level)}`;
}
