// ------------------------------------------------------------------
// levels/garage.js — Generator 5: parking garage / service tunnels.
// A regular grid of concrete columns with wide aisles between them,
// pipes running along a low ceiling.
// ------------------------------------------------------------------

import {
  createLevel, openEdge, closeEdge, ensureSolvable, farthestCell,
} from './common.js';

export function generate(rng, index, size) {
  const W = size, H = size;
  const level = createLevel(W, H, {
    generator: 'garage', index, pipes: true, ceilingHeight: 2.6,
  });

  // everything open, then columns on a grid
  for (let z = 1; z < H - 1; z++) {
    for (let x = 1; x < W - 1; x++) {
      if (x < W - 2) openEdge(level, x, z, 'E');
      if (z < H - 2) openEdge(level, x, z, 'S');
    }
  }

  const step = rng.int(3, 4);
  for (let z = 2; z < H - 2; z += step) {
    for (let x = 2; x < W - 2; x += step) {
      if (x <= 4 && z <= 4) continue;      // keep the spawn area open
      if (rng.chance(0.12)) continue;      // a few missing columns
      closeEdge(level, x, z, 'E');
      closeEdge(level, x, z, 'W');
      closeEdge(level, x, z, 'S');
      closeEdge(level, x, z, 'N');
    }
  }

  // long dividing walls with gaps, like a ramp divider
  for (let i = 0; i < Math.floor(W / 4); i++) {
    const z = rng.int(1, H - 2);
    const x0 = rng.int(1, W - 6);
    const len = rng.int(4, 9);
    const gap = rng.int(1, len - 1);
    for (let k = 0; k < len; k++) {
      const x = x0 + k;
      if (x > W - 2 || k === gap) continue;
      closeEdge(level, x, z, 'S');
    }
  }

  level.spawn = { x: 1, z: 1 };
  level.exit = farthestCell(level, level.spawn);
  return ensureSolvable(level);
}
