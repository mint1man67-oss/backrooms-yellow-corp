# Backrooms: Yellow Corp — Godot 4.8 port

This folder is the desktop (Godot) version of the web game in this repository.
It is a separate build: nothing here changes the web version, and the web
files are untouched.

## What it is

A first-person backrooms horror game in GDScript only.

- Procedural maze, rebuilt for every level (recursive backtracker plus extra
  openings so it feels like rooms, not a perfect maze).
- Walk (WASD, 4.2 m/s) and run (Shift, 6.9 m/s), mouse look.
- Flashlight (F) that you actually need, plus fluorescent ceiling panels.
- Entities that walk the maze grid toward you with BFS pathfinding.
- One run = 10 levels. Each level has 10 pickups (9 loot + 1 key).
- Every level runs two timers: a safety phase, then a hunt phase. The exit
  door only opens when the hunt ends.
- After level 10 comes the boss hunt. Survive it and the run is judged on
  what you collected: fewer than 50 pickups in the whole run and you die.
- Settings panel (Esc) shows the version number and can check GitHub
  Releases for a newer build, download it, and install it.

## Controls

| Key | Action |
| --- | --- |
| WASD | move |
| Shift | run |
| F | flashlight on/off |
| Esc | settings / pause |
| F11 | fullscreen toggle |
| Enter | start / restart |

## Requirements

- Godot 4.8 (standard, not .NET).
- Renderer: Compatibility (OpenGL 3.3). On Windows, if the game does not
  start, run the launcher .bat, which tries `opengl3` first and then
  `--rendering-driver opengl3_angle` (Direct3D 11) as a fallback.

## Build

```bash
godot --headless --path . --import                      # import assets once
godot --headless --path . --export-release "Windows Desktop" build/windows/BackroomsYellowCorp.exe
godot --headless --path . --export-release "Linux" build/linux/BackroomsYellowCorp.x86_64
```

The Windows preset embeds the .pck, so the result is a single .exe.

## Updates (free, no server)

`scripts/updater.gd` calls the public GitHub Releases API for this repo. If a
newer tag has a Windows file attached, the game downloads it next to the exe,
writes `update.bat`, and starts it. The .bat waits for the game to exit, moves
the old exe to `.old`, unpacks the new build (PowerShell `Expand-Archive`,
which ships with Windows), starts the game and deletes itself. A running .exe
cannot replace itself on Windows, which is the only reason the .bat exists.

To publish an update: create a GitHub Release with a tag like `v0.2.0` and
attach the new build (a .zip of the exe, or the exe itself).

## Test flags

The game accepts a few flags after `--` for automated checks:

```bash
BackroomsYellowCorp.exe -- --autotest --flow 10   # play through all 10 levels collecting 10 per level
BackroomsYellowCorp.exe -- --autotest --sim       # start the hunt and print the entity distance each second
BackroomsYellowCorp.exe -- --autotest --updatetest
BackroomsYellowCorp.exe -- --shot out.png         # save a screenshot and quit
```

## Assets

Textures, sounds and the character models are copied from `../assets/` (the
same CC0/CC-BY files the web version uses). See `CREDITS.txt` in this folder.
