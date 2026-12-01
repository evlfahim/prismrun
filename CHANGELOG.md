# Changelog

## 0.1.0

Initial release.

- Light-ray movement with seeded level generation (increasing speed and prism density per level)
- Prism types: triangle (90° bend), mirror (reflect), lens (focus + speed boost), splitter (forks the beam; both branches tracked, scored, and can fail)
- Scoring: distance + prisms cleared with per-prism streak scaling; fail detection on wall/dead-end
- Canvas 2D renderer: beam trail, prisms, obstacles, goal, HUD
- Keyboard (arrows/WASD) + touch swipe controls; pause/restart; game-over overlay with score summary
- URL-hash seeding (`#seed=…&level=…`) for shareable, reproducible runs
- Framework-free core engine (`src/core/`) with Vitest unit tests
