// Framework-free ray simulation core. No DOM dependencies.

export type Vec2 = { x: number; y: number };
export type Dir = 'up' | 'down' | 'left' | 'right';

export const DIR_VEC: Record<Dir, Vec2> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export type PrismKind = 'triangle' | 'lens' | 'mirror' | 'splitter';

export interface Prism {
  id: string;
  kind: PrismKind;
  x: number; // grid cell
  y: number;
  // mirror orientation: '/' or '\\'
  orientation?: '/' | '\\';
}

export interface Level {
  width: number;
  height: number;
  start: Vec2;
  goal: Vec2;
  prisms: Prism[];
  walls: Vec2[];
}

export interface RayState {
  pos: Vec2; // float grid coords (cell units)
  dir: Dir;
  speed: number; // cells per second
  alive: boolean;
  // number of prisms hit (cleared)
  prismsHit: number;
  // beam width multiplier (1 = normal; lens focuses below 1)
  width: number;
}

export type RayEvent =
  | { type: 'prism'; prism: Prism; dirs: Dir[] }
  | { type: 'wall'; cell: Vec2 }
  | { type: 'goal'; cell: Vec2 }
  | { type: 'out'; cell: Vec2 };

export function createRay(x: number, y: number, dir: Dir, speed = 4): RayState {
  return { pos: { x: x + 0.5, y: y + 0.5 }, dir, speed, alive: true, prismsHit: 0, width: 1 };
}

export function cellKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function cellOf(pos: Vec2): Vec2 {
  return { x: Math.floor(pos.x), y: Math.floor(pos.y) };
}

// Bend rules: triangle bends 90°, mirror reflects, lens keeps direction,
// splitter forks (returns original + perpendicular).
export function bendDir(dir: Dir, prism: Prism): Dir[] {
  switch (prism.kind) {
    case 'triangle':
      if (dir === 'right') return ['down'];
      if (dir === 'left') return ['up'];
      if (dir === 'down') return ['right'];
      return ['left'];
    case 'mirror': {
      const o = prism.orientation ?? '/';
      if (o === '/') {
        if (dir === 'right') return ['up'];
        if (dir === 'left') return ['down'];
        if (dir === 'up') return ['right'];
        return ['left'];
      }
      if (dir === 'right') return ['down'];
      if (dir === 'left') return ['up'];
      if (dir === 'up') return ['left'];
      return ['right'];
    }
    case 'lens':
      return [dir];
    case 'splitter':
      return [dir, perpendicular(dir)];
  }
}

// Lens effect: focus the beam (narrow width) and boost speed.
export function lensEffect(prism: Prism): { width: number; speed: number } | null {
  if (prism.kind !== 'lens') return null;
  return { width: 0.55, speed: 1.3 };
}

export function perpendicular(dir: Dir): Dir {
  switch (dir) {
    case 'right': return 'down';
    case 'left': return 'up';
    case 'down': return 'right';
    case 'up': return 'left';
  }
}

export function stepRay(ray: RayState, dt: number): RayState {
  if (!ray.alive) return ray;
  const v = DIR_VEC[ray.dir];
  return {
    ...ray,
    pos: { x: ray.pos.x + v.x * ray.speed * dt, y: ray.pos.y + v.y * ray.speed * dt },
  };
}

// Grid-aware stepping: advances the ray, detects prism/wall/goal collisions
// and applies bending rules. Returns the (possibly new) ray plus events.
export function stepRayGrid(
  ray: RayState,
  level: Level,
  dt: number,
): { ray: RayState; events: RayEvent[] } {
  if (!ray.alive) return { ray, events: [] };

  const prismMap = new Map(level.prisms.map((p) => [cellKey(p.x, p.y), p]));
  const wallSet = new Set(level.walls.map((w) => cellKey(w.x, w.y)));

  const events: RayEvent[] = [];
  let cur = { ...ray, pos: { ...ray.pos } };
  const v = DIR_VEC[cur.dir];
  const dist = cur.speed * dt;
  const target = { x: cur.pos.x + v.x * dist, y: cur.pos.y + v.y * dist };

  // Walk cell-by-cell from current cell to target cell.
  const startCell = cellOf(cur.pos);
  const endCell = cellOf(target);
  const steps = Math.max(Math.abs(endCell.x - startCell.x), Math.abs(endCell.y - startCell.y));

  let cell = startCell;
  let pos = { ...cur.pos };
  let dir = cur.dir;
  let alive = cur.alive;
  let prismsHit = cur.prismsHit;

  const cellDist = dist / Math.max(1, steps);
  for (let i = 0; i < steps; i++) {
    // advance to the boundary between cell and nextCell
    // advance toward target
    pos = { x: pos.x + v.x * cellDist, y: pos.y + v.y * cellDist };
    cell = cellOf(pos);
    const key = cellKey(cell.x, cell.y);

    if (cell.x < 0 || cell.y < 0 || cell.x >= level.width || cell.y >= level.height) {
      alive = false;
      events.push({ type: 'out', cell: { ...cell } });
      return { ray: { ...cur, pos, dir, alive, prismsHit, width: cur.width ?? 1 }, events };
    }
    if (wallSet.has(key)) {
      alive = false;
      events.push({ type: 'wall', cell: { ...cell } });
      return { ray: { ...cur, pos, dir, alive, prismsHit, width: cur.width ?? 1 }, events };
    }
    if (cell.x === level.goal.x && cell.y === level.goal.y) {
      alive = false;
      events.push({ type: 'goal', cell: { ...cell } });
      return { ray: { ...cur, pos, dir, alive, prismsHit, width: cur.width ?? 1 }, events };
    }
    const prism = prismMap.get(key);
    if (prism) {
      const dirs = bendDir(dir, prism);
      events.push({ type: 'prism', prism, dirs });
      prismsHit++;
      const fx = lensEffect(prism);
      if (fx) {
        cur.width = (cur.width ?? 1) * fx.width;
        cur.speed = cur.speed * fx.speed;
      }
      // bend the ray: snap to cell center and change direction
      pos = { x: cell.x + 0.5, y: cell.y + 0.5 };
      dir = dirs[0];
      // remaining distance after bend: recompute
      const remaining = Math.max(0, dist - cellDist * (i + 1));
      const nv = DIR_VEC[dir];
      pos = { x: pos.x + nv.x * remaining, y: pos.y + nv.y * remaining };
      // re-check goal/wall at new position
      const end = cellOf(pos);
      const ekey = cellKey(end.x, end.y);
      if (end.x < 0 || end.y < 0 || end.x >= level.width || end.y >= level.height) {
        alive = false;
        events.push({ type: 'out', cell: { ...end } });
      } else if (wallSet.has(ekey)) {
        alive = false;
        events.push({ type: 'wall', cell: { ...end } });
      } else if (end.x === level.goal.x && end.y === level.goal.y) {
        alive = false;
        events.push({ type: 'goal', cell: { ...end } });
      }
      return { ray: { ...cur, pos, dir, alive, prismsHit, width: cur.width ?? 1 }, events };
    }
  }

  return { ray: { ...cur, pos: target, dir, alive, prismsHit, width: cur.width ?? 1 }, events };
}

// Spawn a forked branch from a splitter prism event.
export function spawnFork(prism: Prism, dirs: Dir[], speed: number, width = 1): RayState {
  const dir = dirs[1] ?? dirs[0];
  return {
    pos: { x: prism.x + 0.5, y: prism.y + 0.5 },
    dir,
    speed,
    alive: true,
    prismsHit: 0,
    width,
  };
}
