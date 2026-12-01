# PrismRun

A browser optics runner where light bends through prisms — the player's path is a ray of light, and every prism, mirror, and lens reroutes it to reach the goal.

## How to run locally

```bash
npm install
npm run dev      # start the dev server
npm run build    # type-check + production build
npm test         # run the Vitest suite
npm run preview  # preview the production build
```

Open the printed local URL in a browser.

## How to play

- **Steer** the beam with Arrow keys / WASD (touch: swipe). No 180° flips.
- **R / Enter / Space** — restart after a fail (or tap the overlay button).
- **P / Escape** — pause / resume.
- **N** — advance to the next level after clearing one.
- The beam bends at prisms: **triangle** (90° bend), **mirror** (reflects), **lens** (focuses/widens), **splitter** (forks the beam). Walls and dead-ends end the run.
- Score comes from distance traveled + prisms cleared, where each cleared prism is scored at its own streak (10 × (1 + floor(streak/5)) points per prism), so streaks of uninterrupted light raise the per-prism payout.
- Each level ramps speed and prism density. The URL hash (`#seed=…&level=…`) makes a run shareable and reproducible — paste it into a new tab to replay it.

## Project layout

- `src/core/` — framework-free engine (no DOM): `ray.ts` (ray stepping + bending), `level.ts` (seeded generator), `score.ts` (scoring/fail detection), `seed.ts` (URL-hash seeding)
- `src/render/renderer.ts` — Canvas 2D renderer (beam trail, prisms, HUD)
- `src/main.ts` — game loop, input, overlays
- `test/` — Vitest unit tests for the core

## Wrapping the core as a plugin

The core engine has zero DOM dependencies and can be imported into any host (a game engine, a docs site, a runner app):

```ts
import { generateLevel, levelSpeed, levelDensity } from './src/core/level';
import { createRay, stepRayGrid, type RayState, type Level } from './src/core/ray';
import { createScore, updateScore, detectFail } from './src/core/score';
import { parseHashSeed, formatHashSeed } from './src/core/seed';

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

## Testing

`npm test` runs the Vitest suite covering ray bending, level-gen determinism, scoring, and seed parsing.
