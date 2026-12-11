# QA report — Backrooms Inc.

Audit in progress. Every entry below was reproduced and re-tested after the fix.
Severity: **Critical** = the run cannot be finished, **Major** = visible breakage or wasted
content, **Minor** = rough edge.

Status: Stage 1 (procedural generation) done and verified. Stages 2–6 still open, listed at
the bottom.

---

## Stage 1 — Procedural generation and solvability

Automated test: `test/solvability.mjs` (Node, no browser needed).
It generates **200 seeds × 6 generators × 10 level sizes = 12,000 levels** and checks:
exit reachable from the spawn, the required key reachable, no loot inside a wall, the spawn
never sealed in a pocket, no room-sized area walled off, the exit not on the spawn and not
trivially close, and generation time under budget.

Run it with: `node test/solvability.mjs 200`

### Issues found

| # | Severity | Issue | Reproduced by | Fix | Verified |
|---|----------|-------|---------------|-----|----------|
| 1 | **Critical** | The level key could spawn inside a sealed block, so the exit door could never be opened. Office generator: **358 of 2,000 levels (17.9%)**, flooded: 62 (3.1%). | `Loot.spawn()` picked the key as the cell furthest from the spawn by straight-line distance, without checking that the player can walk there. | `js/loot.js`: loot now only uses cells reachable from the spawn (`distanceField`), and the key is the furthest **walkable** cell. | Yes — key sealed 420 → **0** |
| 2 | **Major** | Loot items spawned inside walls/pillars: **6.7% of all items** (office 10.9%, bsp 17.7%, garage 6.9%, flooded 4.8%). Those items are unreachable, so the quota was often impossible. | Same cause: uniform pick over every grid cell, including solid filler. | `js/loot.js` filters to reachable cells. | Yes — 32,215/480,000 → **0/480,000** |
| 3 | **Major** | The exit could land on the spawn cell, finishing the level instantly: **53 of 12,000 levels** (flooded 50, office 3). Cause: the spawn was walled into a pocket, so no reachable cell was further away and `farthestCell` returned the spawn. | Office/flooded generators can ring the spawn with pillars or partition runs. | `js/levels/common.js`: `ensureSolvable` now digs the spawn out to the biggest open region. | Yes — 53 → **0** |
| 4 | **Minor** | Exit closer than 8 cells to the spawn (69 of 12,000): the level is over in seconds. | Same pocket cause. | `ensureSolvable` moves the exit to the furthest reachable cell when the path is shorter than `MIN_EXIT_PATH` (8). | Yes — 69 → **0** |
| 5 | **Minor** | Room-sized areas (4+ cells) walled off from the spawn: unreachable floor, wasted space, and a place for monsters to sit where the player can never go. | Partition/pillar placement closes rooms with no doorway. | `ensureSolvable` joins every region of 4+ cells to the spawn region with a one-cell doorway (up to 3 passes). | Yes — orphan rooms 2 → **0** |

### After the fixes

```
generated 12000 levels, avg 0.73ms, max 29.9ms
spawn->exit path cells: p05=41 median=64 p95=138 max=332
loot cells sealed inside walls: 0/480000
issue kinds: {}
RESULT: every generated level is solvable
```

Browser check on top of the test: the normal menu → play → lobby → ready flow reaches a
maze level in the safe phase, and the seed that used to hide the key (`?autostart=1&seed=2479008065&level=1`)
loads an office level with 15 items. Console: no errors, no warnings, no 404s.

---

## Still open

- Stage 2: flows — settings, credits, achievements, journal, pause, tutorial, lobby shop and
  mystery box, all 10 levels, boss, endings, endless, save/load and migration, edge cases.
- Stage 3: code quality — dead code, debug logs, config files, global error handler, README,
  CHANGELOG.
- Stage 4: polish — UI consistency, audio levels, difficulty balance, first five minutes.
- Stage 5: performance and memory — 10 levels in a row, draw calls, leaks.
- Stage 6: accessibility, Arabic text pass, licenses, production build.
