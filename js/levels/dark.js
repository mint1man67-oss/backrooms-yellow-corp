// ------------------------------------------------------------------
// levels/dark.js — Generator 6: the dark level.
// A tight maze with almost no working lights. You need the flashlight
// (F to toggle) and you hear the entity long before you see it.
// ------------------------------------------------------------------

import {
  createLevel, openEdge, openCell, ensureSolvable, farthestCell,
} from './common.js';

export function generate(rng, index, size) {
  const W = size, H = size;
  const level = createLevel(W, H, { generator: 'dark', index, dark: true });

  // tight recursive-backtracker maze, very few extra openings
  const visited = new Uint8Array(W * H);
  const stack = [[1, 1]];
  visited[1 * W + 1] = 1;
  while (stack.length) {
    const [x, z] = stack[stack.length - 1];
    const options = [];
    if (x > 1 && !visited[z * W + x - 1]) options.push([x - 1, z, 'W']);
    if (x < W - 2 && !visited[z * W + x + 1]) options.push([x + 1, z, 'E']);
    if (z > 1 && !visited[(z - 1) * W + x]) options.push([x, z - 1, 'N']);
    if (z < H - 2 && !visited[(z + 1) * W + x]) options.push([x, z + 1, 'S']);
    if (!options.length) { stack.pop(); continue; }
    const [nx, nz, dir] = rng.pick(options);
    openEdge(level, x, z, dir);
    visited[nz * W + nx] = 1;
    stack.push([nx, nz]);
  }

  // just enough loops that it is not a single corridor
  for (let z = 1; z < H - 1; z++) {
    for (let x = 1; x < W - 1; x++) {
      if (rng.chance(0.05)) openEdge(level, x, z, 'E');
      if (rng.chance(0.05)) openEdge(level, x, z, 'S');
    }
  }

  // one or two small rooms as landmarks
  for (let i = 0; i < 2; i++) {
    const rx = rng.int(2, W - 3), rz = rng.int(2, H - 3);
    openCell(level, rx, rz);
    openCell(level, rx + 1, rz);
    openCell(level, rx, rz + 1);
    openCell(level, rx + 1, rz + 1);
  }

  level.spawn = { x: 1, z: 1 };
  level.exit = farthestCell(level, level.spawn);
  return ensureSolvable(level);
}
