// Framework-free scoring core. No DOM dependencies.
import type { RayState, Level } from './ray';
import { cellOf } from './ray';

export interface ScoreState {
  distance: number; // cells traveled
  prismsCleared: number;
  streak: number; // consecutive prisms hit without a fail/break
  bestStreak: number;
  multiplier: number; // 1 + floor(streak/5)
  prismPoints: number; // streak-scaled points from cleared prisms
  total: number;
  failed: boolean;
  failedReason: 'wall' | 'goal' | 'out' | null;
  finished: boolean; // reached goal
}

export function createScore(): ScoreState {
  return {
    distance: 0,
    prismsCleared: 0,
    streak: 0,
    bestStreak: 0,
    multiplier: 1,
    prismPoints: 0,
    total: 0,
    failed: false,
    failedReason: null,
    finished: false,
  };
}

export function multiplierFor(streak: number): number {
  return 1 + Math.floor(streak / 5);
}

export function scoreForPrism(streak: number): number {
  return 10 * multiplierFor(streak);
}

// Update score from a ray step. `prevPos` is the ray position before the step.
export function updateScore(
  score: ScoreState,
  ray: RayState,
  prevPos: { x: number; y: number },
  events: { type: string }[],
): ScoreState {
  if (score.failed || score.finished) return score;
  const dx = ray.pos.x - prevPos.x;
  const dy = ray.pos.y - prevPos.y;
  const dist = Math.hypot(dx, dy);
  const prismEvents = events.filter((e) => e.type === 'prism').length;
  let streak = score.streak;
  let prismPoints = score.prismPoints;
  for (let i = 0; i < prismEvents; i++) {
    prismPoints += scoreForPrism(streak);
    streak++;
  }
  const bestStreak = Math.max(score.bestStreak, streak);
  const multiplier = multiplierFor(streak);
  const distance = score.distance + dist;
  const prismsCleared = score.prismsCleared + prismEvents;
  const total = Math.floor(distance * 2) + prismPoints;

  let failed: boolean = score.failed;
  let finished: boolean = score.finished;
  let failedReason = score.failedReason;
  for (const e of events) {
    if (e.type === 'wall' || e.type === 'out') { failed = true; failedReason = e.type as 'wall' | 'out'; }
    if (e.type === 'goal') { finished = true; failedReason = 'goal'; }
  }
  return {
    distance,
    prismsCleared,
    streak,
    bestStreak,
    multiplier,
    prismPoints,
    total,
    failed,
    failedReason,
    finished,
  };
}

// Fail detection: ray died (wall/out) or reached goal.
export function detectFail(ray: RayState, events: { type: string }[]): { failed: boolean; finished: boolean; reason: 'wall' | 'goal' | 'out' | null } {
  for (const e of events) {
    if (e.type === 'goal') return { failed: false, finished: true, reason: 'goal' };
    if (e.type === 'wall') return { failed: true, finished: false, reason: 'wall' };
    if (e.type === 'out') return { failed: true, finished: false, reason: 'out' };
  }
  if (!ray.alive) return { failed: true, finished: false, reason: 'out' };
  return { failed: false, finished: false, reason: null };
}

export function distanceToGoal(ray: RayState, level: Level): number {
  const cell = cellOf(ray.pos);
  return Math.hypot(level.goal.x - cell.x, level.goal.y - cell.y);
}

// Apply branch-beam events to the score (prisms cleared + distance).
export function applyBranchEvents(
  score: ScoreState,
  dist: number,
  prismEvents: number,
  reachedGoal: boolean,
): ScoreState {
  if (score.failed || score.finished) return score;
  let streak = score.streak;
  let prismPoints = score.prismPoints;
  for (let i = 0; i < prismEvents; i++) {
    prismPoints += scoreForPrism(streak);
    streak++;
  }
  const bestStreak = Math.max(score.bestStreak, streak);
  const multiplier = multiplierFor(streak);
  const distance = score.distance + dist;
  const prismsCleared = score.prismsCleared + prismEvents;
  const goalBonus = reachedGoal ? 50 : 0;
  const total = Math.floor(distance * 2) + prismPoints + goalBonus;
  return { ...score, distance, prismsCleared, streak, bestStreak, multiplier, prismPoints, total };
}
