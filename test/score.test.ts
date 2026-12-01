import { describe, it, expect } from 'vitest';
import { createScore, updateScore, detectFail, multiplierFor, scoreForPrism, distanceToGoal } from '../src/core/score';
import { createRay } from '../src/core/ray';
import type { Level } from '../src/core/ray';

describe('scoring', () => {
  it('multiplier grows every 5 streak', () => {
    expect(multiplierFor(0)).toBe(1);
    expect(multiplierFor(4)).toBe(1);
    expect(multiplierFor(5)).toBe(2);
    expect(multiplierFor(10)).toBe(3);
  });

  it('scoreForPrism uses multiplier', () => {
    expect(scoreForPrism(0)).toBe(10);
    expect(scoreForPrism(5)).toBe(20);
  });

  it('accumulates distance and prisms', () => {
    let s = createScore();
    const ray = createRay(0, 0, 'right', 4);
    const prev = { ...ray.pos };
    const moved = { ...ray, pos: { x: ray.pos.x + 1, y: ray.pos.y } };
    s = updateScore(s, moved, prev, [{ type: 'prism' }]);
    expect(s.distance).toBeCloseTo(1);
    expect(s.prismsCleared).toBe(1);
    expect(s.streak).toBe(1);
    expect(s.total).toBeGreaterThan(0);
  });

  it('detects fail on wall and finish on goal', () => {
    const ray = createRay(0, 0, 'right');
    expect(detectFail(ray, [{ type: 'wall' }]).failed).toBe(true);
    expect(detectFail(ray, [{ type: 'goal' }]).finished).toBe(true);
    expect(detectFail(ray, []).failed).toBe(false);
  });

  it('marks failed/finished in updateScore and freezes', () => {
    let s = createScore();
    const ray = createRay(0, 0, 'right');
    s = updateScore(s, ray, { ...ray.pos }, [{ type: 'goal' }]);
    expect(s.finished).toBe(true);
    const frozen = updateScore(s, ray, { ...ray.pos }, [{ type: 'prism' }]);
    expect(frozen.total).toBe(s.total);
  });

  it('distanceToGoal computes cell distance', () => {
    const level: Level = { width: 10, height: 10, start: { x: 0, y: 0 }, goal: { x: 5, y: 0 }, prisms: [], walls: [] };
    const ray = createRay(0, 0, 'right');
    expect(distanceToGoal(ray, level)).toBeCloseTo(5);
  });
});

describe('scoring (extended)', () => {
  it('multiplierFor is 1 + floor(streak/5)', () => {
    expect(multiplierFor(0)).toBe(1);
    expect(multiplierFor(9)).toBe(2);
    expect(multiplierFor(20)).toBe(5);
  });

  it('scoreForPrism scales with multiplier', () => {
    expect(scoreForPrism(0)).toBe(10);
    expect(scoreForPrism(5)).toBe(20);
    expect(scoreForPrism(10)).toBe(30);
  });

  it('updateScore accumulates distance across steps', () => {
    let s = createScore();
    const ray = createRay(0, 0, 'right', 4);
    const prev = { ...ray.pos };
    const moved = { ...ray, pos: { x: ray.pos.x + 2, y: ray.pos.y } };
    s = updateScore(s, moved, prev, []);
    expect(s.distance).toBeCloseTo(2);
    const moved2 = { ...moved, pos: { x: moved.pos.x + 1, y: moved.pos.y } };
    s = updateScore(s, moved2, moved.pos, []);
    expect(s.distance).toBeCloseTo(3);
  });

  it('updateScore tracks bestStreak', () => {
    let s = createScore();
    const ray = createRay(0, 0, 'right');
    s = updateScore(s, ray, { ...ray.pos }, [{ type: 'prism' }, { type: 'prism' }]);
    expect(s.streak).toBe(2);
    expect(s.bestStreak).toBe(2);
  });

  it('updateScore sets failedReason for out events', () => {
    const ray = createRay(0, 0, 'right');
    const s = updateScore(createScore(), ray, { ...ray.pos }, [{ type: 'out' }]);
    expect(s.failed).toBe(true);
    expect(s.failedReason).toBe('out');
  });

  it('detectFail returns goal as finished not failed', () => {
    const ray = createRay(0, 0, 'right');
    const r = detectFail(ray, [{ type: 'goal' }]);
    expect(r.finished).toBe(true);
    expect(r.failed).toBe(false);
    expect(r.reason).toBe('goal');
  });

  it('detectFail with dead ray and no events reports out', () => {
    const ray = { ...createRay(0, 0, 'right'), alive: false };
    const r = detectFail(ray, []);
    expect(r.failed).toBe(true);
    expect(r.reason).toBe('out');
  });

  it('distanceToGoal is zero at goal cell', () => {
    const level: Level = { width: 10, height: 10, start: { x: 0, y: 0 }, goal: { x: 2, y: 2 }, prisms: [], walls: [] };
    const ray = createRay(2, 2, 'right');
    expect(distanceToGoal(ray, level)).toBeCloseTo(0);
  });

  it('total is floor(distance*2) + prisms*10*multiplier', () => {
    let s = createScore();
    const ray = createRay(0, 0, 'right');
    const moved = { ...ray, pos: { x: ray.pos.x + 3, y: ray.pos.y } };
    s = updateScore(s, moved, { ...ray.pos }, [{ type: 'prism' }]);
    expect(s.total).toBe(Math.floor(3 * 2) + 1 * 10 * s.multiplier);
  });
});

import { applyBranchEvents } from '../src/core/score';
describe('applyBranchEvents', () => {
  it('adds branch distance and prisms, and goal bonus', () => {
    let s = createScore();
    s = applyBranchEvents(s, 2, 1, true);
    expect(s.distance).toBeCloseTo(2);
    expect(s.prismsCleared).toBe(1);
    expect(s.total).toBeGreaterThan(0);
  });
});

describe('per-prism streak scaling', () => {
  it('each prism in a batch is scored at its own streak', () => {
    let s = createScore();
    const ray = createRay(0, 0, 'right');
    const moved = { ...ray, pos: { x: ray.pos.x + 1, y: ray.pos.y } };
    s = updateScore(s, moved, { ...ray.pos }, [{ type: 'prism' }, { type: 'prism' }, { type: 'prism' }]);
    // streaks 0,1,2 → 10+10+10 = 30 (multiplier 1 each)
    expect(s.prismPoints).toBe(30);
    expect(s.total).toBe(Math.floor(1 * 2) + 30);
  });

  it('streak 5+ scales per-prism points', () => {
    let s = createScore();
    s.streak = 5;
    const ray = createRay(0, 0, 'right');
    s = updateScore(s, ray, { ...ray.pos }, [{ type: 'prism' }]);
    expect(s.prismPoints).toBe(20); // scoreForPrism(5) = 10*2
  });
});
