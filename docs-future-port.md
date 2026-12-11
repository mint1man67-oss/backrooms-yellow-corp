# Future: Godot port (decided, not started)

Owner decision, 2026-12-11: port to Godot **when the web build is complete** ("لما لعبه تبقي كامله").
No Godot work until then. This file exists so the work is not lost.

## What the port will reuse verbatim
Keep these as plain data plus pure functions, free of DOM and Three.js:

- `js/rng.js` - seeded RNG (`RNG`, `levelSeed`, `seedFromText`). Deterministic replays depend on it.
- `js/levels/*` - generators write walls into `E`/`S` arrays and are read through `wallAt()`; cell = floor(pos / 3.2).
- `js/monsters.js` - `MONSTER_DEFS`: the six behaviours, their speed/sight/catch distance and the one-line rule per entity.
- `js/themes.js` - theme packs per cycle, quotas, difficulty modifiers, `LEVELS_PER_CYCLE`.
- `js/shop.js` - `SHOP`, prices, `buyItem`/`canBuy`/`consume` (the economy).
- `js/save.js` - `SAVE_VERSION` + `migrateSave`, so old saves survive the port too.

Anything that touches `document`, `window` or `THREE` stays in the renderer layer (`world.js`, `lobby.js`, `chars.js`, `game.js` view parts) and gets rewritten in Godot.

## Assets
Every asset is kept in its original downloaded form next to the compressed web version:

    assets/originals/<source>/<asset-id>/...   original files as downloaded
    assets/originals/LICENSES.md               licence per asset, with the source URL

The web build loads only the compressed copies. The port imports the originals.
