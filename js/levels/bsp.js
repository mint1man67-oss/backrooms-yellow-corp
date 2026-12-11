// ------------------------------------------------------------------
// levels/bsp.js — Generator 3: rooms off long hallways.
// The space is split recursively (binary space partitioning) into rooms.
// Rooms are then chained together with corridors, which produces long
// hallways, lots of doorways and plenty of dead ends.
// ------------------------------------------------------------------

import {
  createLevel, openEdge, ensureSolvable, farthestCell, carveCorridor,
} from './common.js';

function split(rect, rng, rooms, depth) {
  const w = rect.x1 - rect.x0 + 1;
  const h = rect.z1 - rect.z0 + 1;
  const minRoom = 4;
  const canSplitX = w >= minRoom * 2 + 1;
  const canSplitZ = h >= minRoom * 2 + 1;
  if (depth > 5 || (!canSplitX && !canSplitZ) || (w < 9 && h < 9)) {
    rooms.push(rect);
    return;
  }
  const alongX = canSplitX && (!canSplitZ || w > h);
  if (alongX) {
    const cut = rect.x0 + minRoom + rng.int(0, w - minRoom * 2 - 1);
    split({ ...rect, x1: cut - 1 }, rng, rooms, depth + 1);
    split({ ...rect, x0: cut + 1 }, rng, rooms, depth + 1);
  } else {
    const cut = rect.z0 + minRoom + rng.int(0, h - minRoom * 2 - 1);
    split({ ...rect, z1: cut - 1 }, rng, rooms, depth + 1);
    split({ ...rect, z0: cut + 1 }, rng, rooms, depth + 1);
  }
}

export function generate(rng, index, size) {
  const W = size, H = size;
  const level = createLevel(W, H, { generator: 'bsp', index });

  const rooms = [];
  split({ x0: 1, z0: 1, x1: W - 2, z1: H - 2 }, rng, rooms, 0);

  // hollow out every room
  for (const r of rooms) {
    for (let z = r.z0; z <= r.z1; z++) {
      for (let x = r.x0; x <= r.x1; x++) {
        if (x < r.x1) openEdge(level, x, z, 'E');
        if (z < r.z1) openEdge(level, x, z, 'S');
      }
    }
  }

  // chain the rooms with corridors => hallways + dead ends
  for (let i = 1; i < rooms.length; i++) {
    const a = rooms[i - 1], b = rooms[i];
    const from = { x: rng.int(a.x0, a.x1), z: rng.int(a.z0, a.z1) };
    const to = { x: rng.int(b.x0, b.x1), z: rng.int(b.z0, b.z1) };
    carveCorridor(level, from, to);
  }
  // a couple of extra doors so the chain is not the only route
  for (let i = 2; i < rooms.length; i += 3) {
    const a = rooms[i], b = rooms[Math.max(0, i - 2)];
    carveCorridor(level, { x: rng.int(a.x0, a.x1), z: rng.int(a.z0, a.z1) },
      { x: rng.int(b.x0, b.x1), z: rng.int(b.z0, b.z1) });
  }

  // dead ends: short stubs poking out of random rooms
  for (let i = 0; i < 6; i++) {
    const r = rng.pick(rooms);
    const x = rng.int(r.x0, r.x1), z = rng.int(r.z0, r.z1);
    const dir = rng.pick(['E', 'S']);
    openEdge(level, x, z, dir);
    openEdge(level, dir === 'E' ? x + 1 : x, dir === 'E' ? z : z + 1, dir);
  }

  const first = rooms[0];
  level.spawn = { x: first.x0, z: first.z0 };
  level.exit = farthestCell(level, level.spawn);
  return ensureSolvable(level);
}
