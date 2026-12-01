import { describe, it, expect } from 'vitest';
import { createRay, stepRay, bendDir, DIR_VEC } from '../src/core/ray';

describe('ray simulation smoke test', () => {
  it('creates a ray moving right', () => {
    const ray = createRay(0, 0, 'right', 4);
    expect(ray.alive).toBe(true);
    expect(DIR_VEC[ray.dir]).toEqual({ x: 1, y: 0 });
  });

  it('advances position with dt', () => {
    const ray = createRay(0, 0, 'right', 4);
    const next = stepRay(ray, 0.5);
    expect(next.pos.x).toBeCloseTo(2.5);
    expect(next.pos.y).toBe(0.5);
  });

  it('bends at a triangle prism', () => {
    const dirs = bendDir('right', { id: 'p1', kind: 'triangle', x: 1, y: 0 });
    expect(dirs).toEqual(['down']);
  });

  it('reflects at a mirror', () => {
    const dirs = bendDir('right', { id: 'm1', kind: 'mirror', x: 1, y: 0, orientation: '/' });
    expect(dirs).toEqual(['up']);
  });

  it('splitter forks the beam', () => {
    const dirs = bendDir('right', { id: 's1', kind: 'splitter', x: 1, y: 0 });
    expect(dirs).toHaveLength(2);
  });
});

import { stepRayGrid, createRay as cr } from '../src/core/ray';
import type { Level } from '../src/core/ray';

describe('stepRayGrid', () => {
  const level: Level = {
    width: 10, height: 10,
    start: { x: 0, y: 0 }, goal: { x: 9, y: 0 },
    prisms: [{ id: 't1', kind: 'triangle', x: 3, y: 0 }],
    walls: [],
  };

  it('advances and bends at a triangle', () => {
    const ray = cr(0, 0, 'right', 4);
    const { ray: next, events } = stepRayGrid(ray, level, 0.75);
    expect(events.some((e) => e.type === 'prism')).toBe(true);
    expect(next.dir).toBe('down');
    expect(next.prismsHit).toBe(1);
  });

  it('detects goal and kills the ray', () => {
    const lvl: Level = { ...level, prisms: [], goal: { x: 1, y: 0 } };
    const ray = cr(0, 0, 'right', 4);
    const { ray: next, events } = stepRayGrid(ray, lvl, 0.5);
    expect(events.some((e) => e.type === 'goal')).toBe(true);
    expect(next.alive).toBe(false);
  });

  it('detects wall and kills the ray', () => {
    const lvl: Level = { ...level, prisms: [], walls: [{ x: 2, y: 0 }], goal: { x: 9, y: 0 } };
    const ray = cr(0, 0, 'right', 4);
    const { ray: next, events } = stepRayGrid(ray, lvl, 0.5);
    expect(events.some((e) => e.type === 'wall')).toBe(true);
    expect(next.alive).toBe(false);
  });

  it('detects out-of-bounds', () => {
    const lvl: Level = { ...level, prisms: [], goal: { x: 9, y: 0 } };
    const ray = cr(0, 0, 'left', 4);
    const { ray: next, events } = stepRayGrid(ray, lvl, 0.5);
    expect(events.some((e) => e.type === 'out')).toBe(true);
    expect(next.alive).toBe(false);
  });
});

describe('ray bending rules (extended)', () => {
  it('triangle bends all four directions', () => {
    const t = { id: 't', kind: 'triangle' as const, x: 0, y: 0 };
    expect(bendDir('right', t)).toEqual(['down']);
    expect(bendDir('left', t)).toEqual(['up']);
    expect(bendDir('down', t)).toEqual(['right']);
    expect(bendDir('up', t)).toEqual(['left']);
  });

  it('mirror / reflects all four directions', () => {
    const m = { id: 'm', kind: 'mirror' as const, x: 0, y: 0, orientation: '/' as const };
    expect(bendDir('right', m)).toEqual(['up']);
    expect(bendDir('left', m)).toEqual(['down']);
    expect(bendDir('up', m)).toEqual(['right']);
    expect(bendDir('down', m)).toEqual(['left']);
  });

  it('mirror \\ reflects all four directions', () => {
    const m = { id: 'm', kind: 'mirror' as const, x: 0, y: 0, orientation: '\\' as const };
    expect(bendDir('right', m)).toEqual(['down']);
    expect(bendDir('left', m)).toEqual(['up']);
    expect(bendDir('up', m)).toEqual(['left']);
    expect(bendDir('down', m)).toEqual(['right']);
  });

  it('lens keeps direction', () => {
    const l = { id: 'l', kind: 'lens' as const, x: 0, y: 0 };
    expect(bendDir('right', l)).toEqual(['right']);
    expect(bendDir('up', l)).toEqual(['up']);
  });

  it('splitter returns original + perpendicular', () => {
    const s = { id: 's', kind: 'splitter' as const, x: 0, y: 0 };
    expect(bendDir('right', s)).toEqual(['right', 'down']);
    expect(bendDir('up', s)).toEqual(['up', 'left']);
    expect(bendDir('left', s)).toEqual(['left', 'up']);
    expect(bendDir('down', s)).toEqual(['down', 'right']);
  });

  it('stepRayGrid bends at mirror and counts prisms', () => {
    const lvl: Level = {
      width: 10, height: 10, start: { x: 0, y: 0 }, goal: { x: 9, y: 9 },
      prisms: [{ id: 'm', kind: 'mirror', x: 3, y: 0, orientation: '/' }], walls: [],
    };
    const ray = cr(0, 0, 'right', 4);
    const { ray: next, events } = stepRayGrid(ray, lvl, 0.75);
    expect(next.dir).toBe('up');
    expect(next.prismsHit).toBe(1);
    expect(events.some((e) => e.type === 'prism')).toBe(true);
  });

  it('stepRayGrid lens keeps direction and counts prism', () => {
    const lvl: Level = {
      width: 10, height: 10, start: { x: 0, y: 0 }, goal: { x: 9, y: 0 },
      prisms: [{ id: 'l', kind: 'lens', x: 3, y: 0 }], walls: [],
    };
    const ray = cr(0, 0, 'right', 4);
    const { ray: next } = stepRayGrid(ray, lvl, 0.75);
    expect(next.dir).toBe('right');
    expect(next.prismsHit).toBe(1);
  });

  it('stepRayGrid splitter forks and keeps original direction', () => {
    const lvl: Level = {
      width: 10, height: 10, start: { x: 0, y: 0 }, goal: { x: 9, y: 0 },
      prisms: [{ id: 's', kind: 'splitter', x: 3, y: 0 }], walls: [],
    };
    const ray = cr(0, 0, 'right', 4);
    const { ray: next, events } = stepRayGrid(ray, lvl, 0.75);
    expect(next.dir).toBe('right');
    const ev = events.find((e) => e.type === 'prism');
    expect(ev && ev.type === 'prism' && ev.dirs).toHaveLength(2);
  });

  it('stepRayGrid returns unchanged ray when dead', () => {
    const ray = { ...cr(0, 0, 'right', 4), alive: false };
    const lvl: Level = { width: 5, height: 5, start: { x: 0, y: 0 }, goal: { x: 4, y: 0 }, prisms: [], walls: [] };
    const { ray: next, events } = stepRayGrid(ray, lvl, 0.5);
    expect(next).toBe(ray);
    expect(events).toEqual([]);
  });

  it('stepRayGrid wall after bend kills ray', () => {
    const lvl: Level = {
      width: 10, height: 10, start: { x: 0, y: 0 }, goal: { x: 9, y: 9 },
      prisms: [{ id: 't', kind: 'triangle', x: 2, y: 0 }],
      walls: [{ x: 2, y: 2 }],
    };
    const ray = cr(0, 0, 'right', 4);
    const { ray: next, events } = stepRayGrid(ray, lvl, 1.0);
    expect(events.some((e) => e.type === 'prism')).toBe(true);
    expect(next.dir).toBe('down');
  });
});

import { spawnFork } from '../src/core/ray';
describe('spawnFork', () => {
  it('spawns a branch at the prism center with the perpendicular direction', () => {
    const p = { id: 's', kind: 'splitter' as const, x: 2, y: 3 };
    const b = spawnFork(p, ['right', 'down'], 4);
    expect(b.pos).toEqual({ x: 2.5, y: 3.5 });
    expect(b.dir).toBe('down');
    expect(b.alive).toBe(true);
  });
});

describe('lens effect', () => {
  it('lens focuses beam width and boosts speed', () => {
    const lvl: Level = {
      width: 10, height: 10, start: { x: 0, y: 0 }, goal: { x: 9, y: 0 },
      prisms: [{ id: 'l', kind: 'lens', x: 3, y: 0 }], walls: [],
    };
    const ray = cr(0, 0, 'right', 4);
    const { ray: next } = stepRayGrid(ray, lvl, 0.75);
    expect(next.width).toBeCloseTo(0.55);
    expect(next.speed).toBeCloseTo(4 * 1.3);
  });
});

describe('stepRayGrid start-cell and post-bend re-check', () => {
  it('checks the starting cell for a prism', () => {
    const lvl: Level = {
      width: 10, height: 10, start: { x: 0, y: 0 }, goal: { x: 9, y: 0 },
      prisms: [{ id: 't', kind: 'triangle', x: 0, y: 0 }], walls: [],
    };
    const ray = cr(0, 0, 'right', 4);
    const { events, ray: next } = stepRayGrid(ray, lvl, 0.5);
    expect(events.some((e) => e.type === 'prism')).toBe(true);
    expect(next.prismsHit).toBe(1);
    expect(next.dir).toBe('down');
  });

  it('re-checks prisms along the post-bend segment', () => {
    const lvl: Level = {
      width: 10, height: 10, start: { x: 0, y: 0 }, goal: { x: 9, y: 9 },
      prisms: [
        { id: 't', kind: 'triangle', x: 2, y: 0 },
        { id: 'm', kind: 'mirror', x: 2, y: 2, orientation: '/' },
      ],
      walls: [],
    };
    const ray = cr(0, 0, 'right', 4);
    const { events, ray: next } = stepRayGrid(ray, lvl, 1.5);
    expect(events.filter((e) => e.type === 'prism').length).toBeGreaterThanOrEqual(2);
    expect(next.prismsHit).toBeGreaterThanOrEqual(2);
  });
});
