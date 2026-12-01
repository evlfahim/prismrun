# PrismRun

A browser optics runner where light bends through prisms — the player's path is a ray of light, and every prism, mirror, and lens reroutes it to reach the goal.

![PrismRun gameplay](docs/screenshots/gameplay.png)

## Why PrismRun is different

| | Generic endless runner | Prism-themed demo | Static optics visualization | **PrismRun** |
|---|---|---|---|---|
| Track | Fixed lane | Fixed path | Static | Defined by where light actually goes |
| Game loop | Runner | None | None | Speed ramp, obstacles, score, levels |
| Physics | None | None | Yes | Physics-driven rerouting + fail states |
| Playable | Yes | No | No | Yes — keyboard + touch |

## Features

- **Light-ray movement** — the player is a glowing ray that travels the track and bends at prisms
- **Prism types** — triangle (90° bend), mirror (reflects), lens (focuses/widens + speed boost), splitter (forks the beam; both branches are tracked, scored, and can fail)
- **Seeded levels** — reproducible layouts with increasing speed and prism density per level
- **Scoring** — distance + prisms cleared, with per-prism streak scaling (10 × (1 + floor(streak/5)) points per prism)
- **Fail states** — beam hits a wall or dead-end; instant restart
- **Shareable runs** — URL hash (`#seed=…&level=…`) makes a run reproducible and shareable
- **Controls** — arrow keys / WASD / touch swipe, pause/restart, lightweight HUD
- **Framework-free core** — ray simulation, level gen, and scoring are DOM-free and unit-tested

## Install and run

```bash
npm install
npm run dev      # start the dev server
npm run build    # type-check + production build
npm run preview  # preview the production build
```

Open the printed local URL in a browser.

## How to play

- **Steer** the beam with Arrow keys / WASD (touch: swipe). No 180° flips.
- **R / Enter / Space** — restart after a fail (or tap the overlay button).
- **P / Escape** — pause / resume.
- **N** — advance to the next level after clearing one.
- Walls and dead-ends end the run. Reach the goal to clear the level.

## Tests

```bash
npm test
```

Vitest suite covering ray bending, level-gen determinism, scoring, and seed parsing.

## Project layout

- `src/core/` — framework-free engine (no DOM): `ray.ts`, `level.ts`, `score.ts`, `seed.ts`
- `src/render/renderer.ts` — Canvas 2D renderer (beam trail, prisms, HUD)
- `src/main.ts` — game loop, input, overlays
- `test/` — Vitest unit tests for the core

## Wrapping the core as a plugin

The core engine has zero DOM dependencies and can be imported into any host (a game engine, a docs site, a runner app):

```ts
import { generateLevel, levelSpeed } from './src/core/level';
import { createRay, stepRayGrid, type RayState, type Level } from './src/core/ray';
import { createScore, updateScore, detectFail } from './src/core/score';

const level: Level = generateLevel({ seed: 12345, level: 1 });
let ray: RayState = createRay(level.start.x, level.start.y, 'right', levelSpeed(1));
let score = createScore();

function tick(dt: number) {
  const prev = { ...ray.pos };
  const { ray: next, events } = stepRayGrid(ray, level, dt);
  ray = next;
  score = updateScore(score, ray, prev, events);
  const fail = detectFail(ray, events);
  if (fail.failed || fail.finished) { /* game over / level clear */ }
}
```

Then render `ray.pos`, `level.prisms`, `level.walls`, `level.goal` yourself (Canvas 2D, WebGL, DOM, etc.). `src/render/renderer.ts` is one reference adapter; `src/main.ts` is the reference game loop.
