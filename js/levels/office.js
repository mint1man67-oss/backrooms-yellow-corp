// ------------------------------------------------------------------
// levels/office.js — المولّد ٢: دور مكتبي مفتوح كبير.
// نبدأ و كله مفتوح، بعدها نحط أعمدة و حيطان فاصلة في أماكن عشوائية.
// خطوط نظر كتير، و ده بيخلي الوحش أرعب.
// ------------------------------------------------------------------

import {
  createLevel, openEdge, closeEdge, ensureSolvable, farthestCell,
} from './common.js';

export function generate(rng, index, size) {
  const W = size, H = size;
  const level = createLevel(W, H, { generator: 'office', index });

  // 1. open the whole floor
  for (let z = 1; z < H - 1; z++) {
    for (let x = 1; x < W - 1; x++) {
      if (x < W - 2) openEdge(level, x, z, 'E');
      if (z < H - 2) openEdge(level, x, z, 'S');
    }
  }

  // 2. square pillars (a cell with walls on all four sides is solid)
  const pillarCount = Math.floor(W * H * 0.07);
  for (let i = 0; i < pillarCount; i++) {
    const x = rng.int(2, W - 3), z = rng.int(2, H - 3);
    if (x <= 3 && z <= 3) continue; // نسيب ركن البداية فاضي
    closeEdge(level, x, z, 'E');
    closeEdge(level, x, z, 'W');
    closeEdge(level, x, z, 'S');
    closeEdge(level, x, z, 'N');
  }

  // 3. partition walls: straight runs with a doorway in the middle
  const runs = Math.floor((W + H) * 0.9);
  for (let i = 0; i < runs; i++) {
    const horizontal = rng.chance(0.5);
    const len = rng.int(3, 8);
    const x0 = rng.int(1, W - 2);
    const z0 = rng.int(1, H - 2);
    const doorAt = rng.int(1, len - 1);
    for (let k = 0; k < len; k++) {
      const x = horizontal ? x0 + k : x0;
      const z = horizontal ? z0 : z0 + k;
      if (x < 1 || z < 1 || x > W - 2 || z > H - 2) break;
      if (k === doorAt) continue;                 // فتحة الباب
      if (horizontal) closeEdge(level, x, z, 'S');
      else closeEdge(level, x, z, 'E');
    }
  }

  level.spawn = { x: 1, z: 1 };
  level.exit = farthestCell(level, level.spawn);
  return ensureSolvable(level);
}
