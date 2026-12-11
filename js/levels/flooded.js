// ------------------------------------------------------------------
// levels/flooded.js — Generator 4: flooded rooms.
// Big square rooms separated by walls with narrow doorways, ankle-deep
// water on the floor. Walking through water is slower and sounds wet.
// ------------------------------------------------------------------

import {
  createLevel, openEdge, closeEdge, ensureSolvable, farthestCell,
} from './common.js';

export function generate(rng, index, size) {
  const W = size, H = size;
  const level = createLevel(W, H, { generator: 'flooded', index, water: 0.34 });

  // grid of rooms, 5..7 cells wide, walls between them, one doorway each
  const roomSize = rng.int(5, 7);
  for (let bz = 1; bz < H - 1; bz += roomSize) {
    for (let bx = 1; bx < W - 1; bx += roomSize) {
      const x1 = Math.min(bx + roomSize - 1, W - 2);
      const z1 = Math.min(bz + roomSize - 1, H - 2);

      // hollow the room
      for (let z = bz; z <= z1; z++) {
        for (let x = bx; x <= x1; x++) {
          if (x < x1) openEdge(level, x, z, 'E');
          if (z < z1) openEdge(level, x, z, 'S');
        }
      }

      // doorway to the room on the right, and to the room below
      if (x1 + 1 <= W - 2) {
        const dz = rng.int(bz, z1);
        openEdge(level, x1, dz, 'E');
      }
      if (z1 + 1 <= H - 2) {
        const dx = rng.int(bx, x1);
        openEdge(level, dx, z1, 'S');
      }
    }
  }

  // a few pillars standing in the water
  for (let i = 0; i < Math.floor(W * H * 0.02); i++) {
    const x = rng.int(2, W - 3), z = rng.int(2, H - 3);
    closeEdge(level, x, z, 'E');
    closeEdge(level, x, z, 'W');
    closeEdge(level, x, z, 'S');
    closeEdge(level, x, z, 'N');
  }

  level.spawn = { x: 2, z: 2 };
  level.exit = farthestCell(level, level.spawn);
  return ensureSolvable(level);
}
