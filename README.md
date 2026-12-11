# THE BACKROOMS — a 10 level browser horror game

A first person horror game that runs in any modern browser. Plain HTML + JavaScript
(ES modules) with three.js. **No build step, no npm install, no server code.**

Every run is generated from a **seed**: the same seed always rebuilds the same 10
levels, so you can replay a run or share it with a friend.

---

## 1. Run it on your own computer

You need a local web server, because browsers refuse to load ES modules from
`file://`. Any of these works — pick one:

```bash
# Python (already installed on Mac/Linux, on Windows use "python")
cd backrooms-game
python3 -m http.server 8080
# then open http://localhost:8080
```

```bash
# Node
npx serve .
```

```bash
# VS Code
Right click index.html -> "Open with Live Server"
```

Do **not** open `index.html` by double clicking it. You will get a blank page and a
"CORS policy" error in the console — that is the browser protecting you, not a bug.

### Debug URLs (handy while editing)

| URL | What it does |
| --- | --- |
| `?autostart=1` | skip the menu and start a run immediately |
| `?seed=12345` | start (or replay) that seed |
| `?level=3` | start on level 4 |
| `?nolock=1` | do not ask for the mouse (useful for headless screenshots) |
| `?god=1` | the entity cannot catch you |
| `?freeze=1` | the entity stands still |

`window.__game` in the console gives you the live `player`, `world`, `entities`,
`camera` and `goToLevel(n)` / `teleport(cellX, cellZ)` helpers.

---

## 2. Deploy it to a static host

The whole game is static files, so anything that serves files will do.

**Cloudflare Pages (drag and drop, no account setup in code):**

1. Open <https://dash.cloudflare.com> → Workers & Pages → Create → Pages → *Upload assets*.
2. Name the project (for example `backrooms`), then drag the **whole `backrooms-game`
   folder** (the one that contains `index.html`) into the upload box.
3. Deploy. You get `https://<project>.pages.dev` in a few seconds.
   Later updates: open the project → *Create new deployment* → upload again.

**Cloudflare Pages (command line):**

```bash
npx wrangler pages deploy . --project-name backrooms
```

**Netlify:** drag the folder onto <https://app.netlify.com/drop>.
**GitHub Pages:** push the folder to a repo and enable Pages on the branch.

Nothing needs configuring: there is no backend, no database, no API key.

---

## 3. What is in the box

```
backrooms-game/
├── index.html            screens: loading, menu, pause, game over, win, credits
├── css/style.css         all styling (colours at the top of the file)
├── js/
│   ├── main.js           boot, run flow (10 levels), HUD, game states
│   ├── rng.js            mulberry32 seeded random + seed helpers
│   ├── world.js          builds/disposes chunks, lights, water, exit, collision
│   ├── player.js         first person controller, sprint, flashlight
│   ├── entity.js         the monster: wander, see, chase, catch
│   ├── audio.js          every sound, synthesised with the Web Audio API
│   ├── credits.js        the asset list shown on the Credits screen
│   └── levels/
│       ├── index.js      themes + the 10-level plan for a seed
│       ├── common.js     the wall grid, BFS, reachability helpers
│       ├── maze.js       1. small rooms maze (recursive backtracker)
│       ├── office.js     2. open office floor with pillars and partitions
│       ├── bsp.js        3. rooms off long hallways (BSP splitting)
│       ├── flooded.js    4. flooded rooms with water on the floor
│       ├── garage.js     5. parking garage with columns and pipes
│       └── dark.js       6. tight maze, lights out, flashlight only
├── assets/
│   ├── textures/         ambientCG PBR textures (CC0), 512px
│   └── models/           the entity (.glb, CC BY 4.0)
└── vendor/               three.js r160 + GLTFLoader, so the game works offline
```

### How a level is made (in 30 seconds)

1. `levels/index.js` turns the run seed into a **plan of 10 levels**: which
   generator builds each one, and which theme it wears.
2. When you reach a level, `generateLevel()` builds a grid of cells and fills in
   the **walls between cells**. Generators only ever edit that grid.
3. `ensureSolvable()` runs a BFS from your spawn to the exit; if the exit is walled
   off it digs a corridor, so every level is always finishable.
4. `world.js` slices the grid into 10x10 cell chunks and builds only the chunks
   around you: one instanced mesh for all walls, one plane for the floor, one for
   the ceiling, one for the light panels, one for pipes. Far chunks are disposed.
5. Reaching the glowing green doorway loads the next level and throws the old one
   away, so memory stays flat from level 1 to level 10.

### Add your own level generator

1. Copy `js/levels/maze.js` to `js/levels/cave.js`.
2. Change the walls with `openEdge(level, x, z, 'E')` / `closeEdge(...)`.
3. Set `level.spawn` and `level.exit = farthestCell(level, level.spawn)`, then
   `return ensureSolvable(level)`.
4. Import it in `js/levels/index.js` and add it to the `GENERATORS` array.

Themes are in the same file: `wall`, `floor`, `ceiling`, `fog`, `ambient` and
`light` are all just colours and numbers you can tweak.

---

## 4. Controls

| Key | Action |
| --- | --- |
| W A S D | move |
| Mouse | look (click the game once to capture the mouse) |
| Shift | sprint (uses stamina) |
| F | flashlight |
| Esc | pause |

---

## 5. Licences

Everything shipped here is free to use, including commercially:

- **Textures** — ambientCG (CC0 1.0): Wallpaper002A, Carpet016, OfficeCeiling001,
  Concrete034, Tiles107, Metal032, Asphalt033. <https://ambientcg.com>
- **Entity model** — CesiumMan from the Khronos glTF Sample Assets, **CC BY 4.0**,
  which requires attribution: it is credited on the in-game Credits screen and in
  `js/credits.js`. Keep that credit if you publish the game.
- **three.js r160** — MIT.
- **Code and audio** — written for this project. The audio is generated at runtime
  with the Web Audio API, so there are no sound files at all.

The water normal map is generated procedurally by a small script, so it carries no
licence either.
