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
