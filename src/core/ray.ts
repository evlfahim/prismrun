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
  let pos = { ...ray.pos };
  let dir = ray.dir;
  let alive: boolean = ray.alive;
  let prismsHit = ray.prismsHit;
  let width = ray.width ?? 1;
  let speed = ray.speed;

  const checkCell = (cell: Vec2): boolean => {
    if (cell.x < 0 || cell.y < 0 || cell.x >= level.width || cell.y >= level.height) {
      alive = false; events.push({ type: 'out', cell: { ...cell } }); return true;
    }
    const key = cellKey(cell.x, cell.y);
    if (wallSet.has(key)) { alive = false; events.push({ type: 'wall', cell: { ...cell } }); return true; }
    if (cell.x === level.goal.x && cell.y === level.goal.y) {
      alive = false; events.push({ type: 'goal', cell: { ...cell } }); return true;
    }
    return false;
  };

  const totalDist = speed * dt;
  let remaining = totalDist;

  // Check the starting cell first (ray may begin inside a prism/wall/goal).
  const startCell = cellOf(pos);
  if (checkCell(startCell)) {
    return { ray: { ...ray, pos, dir, alive, prismsHit, width, speed }, events };
  }
  let prism = prismMap.get(cellKey(startCell.x, startCell.y));
  if (prism) {
    const dirs = bendDir(dir, prism);
    events.push({ type: 'prism', prism, dirs });
    prismsHit++;
    const fx = lensEffect(prism);
    if (fx) { width *= fx.width; speed *= fx.speed; }
    pos = { x: startCell.x + 0.5, y: startCell.y + 0.5 };
    dir = dirs[0];
    // remaining distance after bend (full dist minus 0 since we snap to center)
    remaining = totalDist;
  }

  // Walk along the ray, bending at prisms, until we've traveled totalDist or died.
  let guard = 0;
  while (remaining > 1e-9 && alive && guard++ < 64) {
    const v = DIR_VEC[dir];
    const next = { x: pos.x + v.x * remaining, y: pos.y + v.y * remaining };
    const endCell = cellOf(next);

    // find the nearest prism/wall/goal along the segment
    // step cell-by-cell
    const steps = Math.max(1, Math.abs(endCell.x - cellOf(pos).x) + Math.abs(endCell.y - cellOf(pos).y));
    const stepLen = remaining / steps;
    let hitPrism: Prism | null = null;
    let hitCell: Vec2 | null = null;
    let terminated = false;
    for (let i = 1; i <= steps; i++) {
      const p = { x: pos.x + v.x * stepLen * i, y: pos.y + v.y * stepLen * i };
      const c = cellOf(p);
      if (checkCell(c)) { terminated = true; hitCell = c; break; }
      const pr = prismMap.get(cellKey(c.x, c.y));
      if (pr) { hitPrism = pr; hitCell = c; break; }
    }
    if (terminated) {
      pos = { x: pos.x + v.x * stepLen * (steps), y: pos.y + v.y * stepLen * (steps) };
      // clamp pos to the terminating cell boundary-ish: keep as-is
      pos = { x: pos.x, y: pos.y };
      // recompute pos at the terminating cell center-ish: use last p
      // (checkCell already pushed event)
      return { ray: { ...ray, pos: hitCell ? { x: hitCell.x + 0.5, y: hitCell.y + 0.5 } : pos, dir, alive, prismsHit, width, speed }, events };
    }
    if (hitPrism && hitCell) {
      // advance pos to prism center
      // actually distance along dir:
      const dx = (hitCell.x + 0.5) - pos.x;
      const dy = (hitCell.y + 0.5) - pos.y;
      const along = dx * v.x + dy * v.y;
      pos = { x: hitCell.x + 0.5, y: hitCell.y + 0.5 };
      remaining -= Math.max(0, along);
      const dirs = bendDir(dir, hitPrism);
      events.push({ type: 'prism', prism: hitPrism, dirs });
      prismsHit++;
      const fx = lensEffect(hitPrism);
      if (fx) { width *= fx.width; speed *= fx.speed; }
      dir = dirs[0];
      continue;
    }
    // no prism/wall/goal in segment: move to target
    pos = next;
    remaining = 0;
  }

  return { ray: { ...ray, pos, dir, alive, prismsHit, width, speed }, events };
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
