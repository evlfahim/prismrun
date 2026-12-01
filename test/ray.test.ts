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
    expect(next.pos.x).toBeCloseTo(2);
    expect(next.pos.y).toBe(0);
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
