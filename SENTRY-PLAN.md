# PrismRun

> A browser optics runner where light bends through prisms—the player's path is a ray of light, and every prism, mirror, and lens reroutes it to reach the goal.

Task: PrismRun: browser optics runner where light bends through prisms; better than generic runners by making light the mechanic #game #web _(idea from Jarvis)_

## Why it is better than what exists
- Generic endless runners that treat the track as a fixed lane (PrismRun's track is defined by where light actually goes)
- Prism-themed demos with no game loop (PrismRun has a real runner: speed ramp, obstacles, score, levels)
- Static optics visualizations (PrismRun is playable, with physics-driven rerouting and fail states)

## Features
- Light-ray movement: the player is a glowing ray that travels along the track and bends at prisms
- Prism types: triangle (bends 90°), lens (focuses/widens), mirror (reflects), splitter (forks the beam)
- Levels generated from seeded layouts with increasing speed and prism density
- Score from distance + prisms cleared + streaks of uninterrupted light
- Fail state when the beam hits a wall or a dead-end, with instant restart
- Seeded level generator so runs are reproducible and shareable via URL hash
- Pause/restart, keyboard + touch controls, and a lightweight HUD
- Core engine (ray simulation, level gen, scoring) kept UI-free so it can be wrapped as a plugin

## Stack
TypeScript + Vite + Canvas 2D (plain web, no paid services); core logic in a framework-free package with unit tests via Vitest

## Becoming a plugin
Core engine (ray simulation, level generation, scoring) lives in a framework-free TypeScript module with no DOM dependencies; wrap it as a plugin by importing the engine and rendering it inside any host (e.g., a game engine, a docs site, or a runner app) with a thin canvas/DOM adapter

## Steps
- [x] 1. npm create vite@latest prismrun -- --template vanilla-ts; install vitest
- [x] 2. Add Vitest and a smoke test for the ray simulation module
- [x] 3. Implement ray-stepping core: position, direction, speed, prism collision and bending rules
- [x] 4. Implement level generator: seeded layout of prisms, mirrors, lenses, walls, and goal
- [x] 5. Add scoring: distance, prisms cleared, streak multiplier, and fail detection
- [x] 6. Build the canvas renderer: beam trail, prisms, obstacles, goal, HUD
- [x] 7. Wire input (arrow keys/touch) to steer the beam and restart on fail
- [x] 8. Add URL-hash seeding so a run is shareable and reproducible
- [x] 9. Add level progression: speed ramp and denser prisms per level
- [x] 10. Add pause, restart, and game-over overlay with score summary
- [x] 11. Write unit tests for ray bending, level gen determinism, and scoring
- [x] 12. Add README: how to run locally, how to play, and how to wrap the core as a plugin
- [ ] 13. Simulate and render the forked beam from splitter prisms (track both branches, score/fail both)
- [ ] 14. Give lens prisms a real effect (focus/widen beam width or speed change) in bendDir/stepRayGrid
- [ ] 15. Fix stepRayGrid to check the starting cell and re-check prisms along the post-bend segment
- [ ] 16. Make streak multiplier apply per-prism (e.g., streak-scaled points per cleared prism) and add a steering hint/onboarding for level 1
