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

export interface RayState {
  pos: Vec2;
  dir: Dir;
  speed: number; // cells per second
  alive: boolean;
}

export function createRay(x: number, y: number, dir: Dir, speed = 4): RayState {
  return { pos: { x, y }, dir, speed, alive: true };
}

// Bend rules: triangle bends 90° (down if coming from above, else right),
// mirror reflects, lens keeps direction (focus handled later), splitter forks.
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
