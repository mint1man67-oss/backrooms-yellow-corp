// ------------------------------------------------------------------
// levels/maze.js — Generator 1: a maze of small rooms.
// Classic "recursive backtracker": walk around carving passages until
// every cell is visited, then knock a few extra walls down so it feels
// like rooms instead of a perfect maze.
// ------------------------------------------------------------------

import {
  createLevel, openEdge, openCell, ensureSolvable, farthestCell,
} from './common.js';

export function generate(rng, index, size) {
  const W = size, H = size;
  const level = createLevel(W, H, { generator: 'maze', index });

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

  // extra doorways: loops make it much easier to get lost (and to escape)
  for (let z = 1; z < H - 1; z++) {
    for (let x = 1; x < W - 1; x++) {
      if (rng.chance(0.16)) openEdge(level, x, z, 'E');
      if (rng.chance(0.16)) openEdge(level, x, z, 'S');
    }
  }

  // a few 2x2 rooms with no inside walls
  for (let i = 0; i < 3; i++) {
    const rx = rng.int(1, W - 3), rz = rng.int(1, H - 3);
    for (let z = rz; z <= rz + 1; z++) {
      for (let x = rx; x <= rx + 1; x++) openCell(level, x, z);
    }
  }

  level.spawn = { x: 1, z: 1 };
  level.exit = farthestCell(level, level.spawn);
  return ensureSolvable(level);
}
