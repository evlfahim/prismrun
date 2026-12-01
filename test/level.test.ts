import { describe, it, expect } from 'vitest';
import { generateLevel, mulberry32, levelSpeed } from '../src/core/level';

describe('level generator', () => {
  it('is deterministic for a given seed and level', () => {
    const a = generateLevel({ seed: 42, level: 1 });
    const b = generateLevel({ seed: 42, level: 1 });
    expect(a).toEqual(b);
  });

  it('differs across seeds', () => {
    const a = generateLevel({ seed: 1, level: 1 });
    const b = generateLevel({ seed: 2, level: 1 });
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
  });

  it('places start and goal inside bounds and distinct', () => {
    const lvl = generateLevel({ seed: 7, level: 3 });
    expect(lvl.start.x).toBeGreaterThanOrEqual(0);
    expect(lvl.goal.x).toBeLessThan(lvl.width);
    expect(lvl.start.x).not.toBe(lvl.goal.x);
  });

  it('has no overlapping prisms/walls', () => {
    const lvl = generateLevel({ seed: 99, level: 5 });
    const keys = new Set<string>();
    for (const p of lvl.prisms) {
      const k = `${p.x},${p.y}`;
      expect(keys.has(k)).toBe(false);
      keys.add(k);
    }
    for (const w of lvl.walls) {
      const k = `${w.x},${w.y}`;
      expect(keys.has(k)).toBe(false);
      keys.add(k);
    }
  });

  it('mirror prisms have orientation', () => {
    const lvl = generateLevel({ seed: 5, level: 2 });
    for (const p of lvl.prisms) {
      if (p.kind === 'mirror') expect(['/', '\\']).toContain(p.orientation);
    }
  });

  it('speed increases with level', () => {
    expect(levelSpeed(3)).toBeGreaterThan(levelSpeed(1));
  });

  it('mulberry32 is deterministic', () => {
    const r1 = mulberry32(123); const r2 = mulberry32(123);
    for (let i = 0; i < 10; i++) expect(r1()).toBe(r2());
  });
});

describe('level progression', () => {
  it('density and wall count grow with level', async () => {
    const { levelDensity, levelWallCount } = await import('../src/core/level');
    expect(levelDensity(5)).toBeGreaterThan(levelDensity(1));
    expect(levelWallCount(5)).toBeGreaterThan(levelWallCount(1));
  });

  it('higher levels have more prisms', () => {
    const low = generateLevel({ seed: 11, level: 1 });
    const high = generateLevel({ seed: 11, level: 6 });
    expect(high.prisms.length).toBeGreaterThan(low.prisms.length);
  });

  it('higher levels have more walls', () => {
    const low = generateLevel({ seed: 11, level: 1 });
    const high = generateLevel({ seed: 11, level: 6 });
    expect(high.walls.length).toBeGreaterThan(low.walls.length);
  });
});
