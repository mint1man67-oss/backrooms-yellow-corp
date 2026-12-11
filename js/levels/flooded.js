// ------------------------------------------------------------------
// levels/flooded.js — المولّد ٤: أوض مغرقة.
// أوض مربعة كبيرة بينها حيطان و أبواب ضيقة، و ماية لغاية الكعب على الأرض.
// المشي في الماية أبطأ و صوته مبلول.
// ------------------------------------------------------------------

import {
  createLevel, openEdge, closeEdge, ensureSolvable, farthestCell,
} from './common.js';

export function generate(rng, index, size) {
  const W = size, H = size;
  const level = createLevel(W, H, { generator: 'flooded', index, water: 0.34 });

  // شبكة أوض، عرض ٥..٧ خلايا، حيطان بينها، و باب واحد لكل أوضة
  const roomSize = rng.int(5, 7);
  for (let bz = 1; bz < H - 1; bz += roomSize) {
    for (let bx = 1; bx < W - 1; bx += roomSize) {
      const x1 = Math.min(bx + roomSize - 1, W - 2);
      const z1 = Math.min(bz + roomSize - 1, H - 2);

      // تفريغ الأوضة
      for (let z = bz; z <= z1; z++) {
        for (let x = bx; x <= x1; x++) {
          if (x < x1) openEdge(level, x, z, 'E');
          if (z < z1) openEdge(level, x, z, 'S');
        }
      }

      // باب للأوضة اللي على اليمين، و باب للأوضة اللي تحت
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

  // كام عمود واقف في الماية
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
