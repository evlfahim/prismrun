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
