// ------------------------------------------------------------------
// levels/common.js — the shared "grid" every level generator writes into.
//
// A level is a grid of cells. Instead of storing solid cells, we store the
// WALLS BETWEEN cells, because that is what the renderer and the collision
// code need:
//   E[i] = 1  ->  a wall on the east side of cell (x, z)
//   S[i] = 1  ->  a wall on the south side of cell (x, z)
// Anything outside the grid counts as a wall, so a level is always closed.
// ------------------------------------------------------------------

export const CELL = 3.2;        // metres per cell
export const WALL_H = 3.0;      // default ceiling height

export function createLevel(W, H, meta = {}) {
  const n = W * H;
  const level = {
    W, H,
    E: new Uint8Array(n).fill(1),
    S: new Uint8Array(n).fill(1),
    spawn: { x: 1, z: 1 },
    exit: { x: W - 2, z: H - 2 },
    water: 0,          // > 0 means the floor is flooded to this height
    dark: false,       // true => no ceiling lights, flashlight only
    pipes: false,      // true => pipes along the ceiling
    generator: 'unknown',
    index: 0,
    ...meta,
  };
  return level;
}

export const idx = (l, x, z) => z * l.W + x;

export function inBounds(l, x, z) {
  return x >= 0 && z >= 0 && x < l.W && z < l.H;
}

/** Is there a wall between (x,z) and its neighbour in `dir`? Outside = wall. */
export function wallAt(l, x, z, dir) {
  if (dir === 'W') return wallAt(l, x - 1, z, 'E');
  if (dir === 'N') return wallAt(l, x, z - 1, 'S');
  if (!inBounds(l, x, z)) return true;
  if (dir === 'E') return x >= l.W - 1 ? 1 : l.E[idx(l, x, z)];
  if (dir === 'S') return z >= l.H - 1 ? 1 : l.S[idx(l, x, z)];
  return true;
}

export function setWall(l, x, z, dir, value) {
  if (dir === 'W') return setWall(l, x - 1, z, 'E', value);
  if (dir === 'N') return setWall(l, x, z - 1, 'S', value);
  if (!inBounds(l, x, z)) return;
  if (dir === 'E' && x < l.W - 1) l.E[idx(l, x, z)] = value;
  if (dir === 'S' && z < l.H - 1) l.S[idx(l, x, z)] = value;
}

export function openEdge(l, x, z, dir) { setWall(l, x, z, dir, 0); }
export function closeEdge(l, x, z, dir) { setWall(l, x, z, dir, 1); }

/** Remove all four walls around one cell (makes it a little room). */
export function openCell(l, x, z) {
  openEdge(l, x, z, 'E');
  openEdge(l, x, z, 'S');
  openEdge(l, x - 1, z, 'E');
  openEdge(l, x, z - 1, 'S');
}

/** All neighbours you can walk to from (x,z). */
export function neighbours(l, x, z) {
  const out = [];
  if (!wallAt(l, x, z, 'E')) out.push([x + 1, z]);
  if (!wallAt(l, x, z, 'W')) out.push([x - 1, z]);
  if (!wallAt(l, x, z, 'S')) out.push([x, z + 1]);
  if (!wallAt(l, x, z, 'N')) out.push([x, z - 1]);
  return out;
}

/** Breadth-first search. Returns the path (including both ends) or null. */
export function bfs(l, from, to) {
  const start = from.z * l.W + from.x;
  const goal = to.z * l.W + to.x;
  if (start === goal) return [[from.x, from.z]];
  const prev = new Int32Array(l.W * l.H).fill(-1);
  const seen = new Uint8Array(l.W * l.H);
  const queue = [start];
  seen[start] = 1;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur === goal) break;
    const cx = cur % l.W, cz = (cur / l.W) | 0;
    for (const [nx, nz] of neighbours(l, cx, cz)) {
      const ni = nz * l.W + nx;
      if (seen[ni]) continue;
      seen[ni] = 1;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  if (!seen[goal]) return null;
  const path = [];
  let cur = goal;
  while (cur !== -1) {
    path.push([cur % l.W, (cur / l.W) | 0]);
    if (cur === start) break;
    cur = prev[cur];
  }
  return path.reverse();
}

/** Distance (in cells) from one cell to every reachable cell. */
export function distanceField(l, from) {
  const dist = new Int32Array(l.W * l.H).fill(-1);
  const queue = [from.z * l.W + from.x];
  dist[queue[0]] = 0;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const cx = cur % l.W, cz = (cur / l.W) | 0;
    for (const [nx, nz] of neighbours(l, cx, cz)) {
      const ni = nz * l.W + nx;
      if (dist[ni] !== -1) continue;
      dist[ni] = dist[cur] + 1;
      queue.push(ni);
    }
  }
  return dist;
}

/** The reachable cell furthest from `from` — a good place for the exit. */
export function farthestCell(l, from) {
  const dist = distanceField(l, from);
  let best = from, bestD = -1;
  for (let i = 0; i < dist.length; i++) {
    if (dist[i] > bestD) { bestD = dist[i]; best = { x: i % l.W, z: (i / l.W) | 0 }; }
  }
  return best;
}

/** Dig an L-shaped corridor between two cells. */
export function carveCorridor(l, a, b) {
  let x = a.x, z = a.z;
  while (x !== b.x) {
    const step = b.x > x ? 1 : -1;
    openEdge(l, x, z, step > 0 ? 'E' : 'W');
    x += step;
  }
  while (z !== b.z) {
    const step = b.z > z ? 1 : -1;
    openEdge(l, x, z, step > 0 ? 'S' : 'N');
    z += step;
  }
}

/** Close the outer ring so the player can never leave the level. */
export function closeBorder(l) {
  for (let x = 0; x < l.W; x++) {
    l.S[(l.H - 1) * l.W + x] = 1;
  }
  for (let z = 0; z < l.H; z++) {
    l.E[z * l.W + (l.W - 1)] = 1;
  }
}

/**
 * Every connected group of open cells, biggest first.
 * A cell with all four sides walled is solid filler (a pillar), not a room,
 * so it is left out of the regions entirely.
 */
export function connectedRegions(l) {
  const seen = new Uint8Array(l.W * l.H);
  const regions = [];
  for (let z = 0; z < l.H; z++) {
    for (let x = 0; x < l.W; x++) {
      const i = z * l.W + x;
      if (seen[i]) continue;
      seen[i] = 1;
      const closed = wallAt(l, x, z, 'E') && wallAt(l, x, z, 'W')
        && wallAt(l, x, z, 'S') && wallAt(l, x, z, 'N');
      if (closed) continue;
      const cells = [{ x, z }];
      const queue = [{ x, z }];
      while (queue.length) {
        const c = queue.pop();
        for (const [nx, nz] of neighbours(l, c.x, c.z)) {
          const ni = nz * l.W + nx;
          if (seen[ni]) continue;
          seen[ni] = 1;
          const cell = { x: nx, z: nz };
          cells.push(cell);
          queue.push(cell);
        }
      }
      regions.push({ cells, size: cells.length });
    }
  }
  regions.sort((a, b) => b.size - a.size);
  return regions;
}

/**
 * The exit must always be reachable, and the spawn must never be sealed into
 * a small pocket. Called at the end of every generator.
 *
 * 1. If the spawn sits outside the biggest open region (a pillar ring or a
 *    partition run closed it in), dig a corridor from the spawn to the
 *    nearest cell of that region.
 * 2. If the exit is still walled off, dig a corridor to it.
 * 3. If the exit is the spawn cell itself, or less than MIN_EXIT_PATH cells
 *    away, move it to the furthest reachable cell instead.
 */
export const MIN_EXIT_PATH = 8;

/** Distance (ignoring walls) from every cell to the nearest cell in `cells`. */
function openField(l, cells) {
  const field = new Int32Array(l.W * l.H).fill(-1);
  const queue = [];
  for (const c of cells) { field[c.z * l.W + c.x] = 0; queue.push(c); }
  for (let head = 0; head < queue.length; head++) {
    const c = queue[head];
    const d = field[c.z * l.W + c.x] + 1;
    for (const [nx, nz] of [[c.x + 1, c.z], [c.x - 1, c.z], [c.x, c.z + 1], [c.x, c.z - 1]]) {
      if (nx < 0 || nz < 0 || nx >= l.W || nz >= l.H) continue;
      const ni = nz * l.W + nx;
      if (field[ni] !== -1) continue;
      field[ni] = d;
      queue.push({ x: nx, z: nz });
    }
  }
  return field;
}

/**
 * Put the spawn in the biggest open region and join every room-sized region to
 * it with a one-cell doorway. Dead rooms are what made the old levels feel
 * broken: the key could sit in a sealed block, and 7% of loot landed inside a
 * pillar.
 */
function linkOrphanRooms(l) {
  const regions = connectedRegions(l);
  if (!regions.length) return;
  const spawnIn = (r) => r.cells.some((c) => c.x === l.spawn.x && c.z === l.spawn.z);
  let main = regions.find(spawnIn);
  if (!main) main = regions[0];
  if (!spawnIn(main)) {
    // the spawn is sealed in a pocket: dig out to the main floor first
    const field = openField(l, main.cells);
    let from = l.spawn, fromD = Infinity;
    for (const c of main.cells) {
      const d = Math.abs(c.x - l.spawn.x) + Math.abs(c.z - l.spawn.z);
      if (d < fromD) { fromD = d; from = c; }
    }
    carveCorridor(l, l.spawn, from);
    return; // the corridor changed the map; the next pass sees the new regions
  }
  const field = openField(l, main.cells);
  for (const r of regions) {
    if (r === main || r.size < 4) continue;
    let from = r.cells[0], fromD = Infinity;
    for (const c of r.cells) {
      const d = field[c.z * l.W + c.x];
      if (d >= 0 && d < fromD) { fromD = d; from = c; }
    }
    let to = main.cells[0], toD = Infinity;
    for (const m of main.cells) {
      const d = Math.abs(m.x - from.x) + Math.abs(m.z - from.z);
      if (d < toD) { toD = d; to = m; }
    }
    carveCorridor(l, from, to);
  }
}

/**
 * Called at the end of every generator: the exit must always be reachable, at a
 * real distance from the spawn, and the spawn must never be sealed in.
 */
export function ensureSolvable(l) {
  closeBorder(l);
  // three passes is plenty: the first digs the spawn out, the second joins the
  // rooms, the third catches anything the new doorways boxed in
  for (let pass = 0; pass < 3; pass++) linkOrphanRooms(l);
  if (!bfs(l, l.spawn, l.exit)) carveCorridor(l, l.spawn, l.exit);
  const path = bfs(l, l.spawn, l.exit);
  if (!path || path.length < MIN_EXIT_PATH) l.exit = farthestCell(l, l.spawn);
  closeBorder(l);
  return l;
}

/** Random cell that is inside the grid (with a 1-cell margin). */
export function randomCell(l, rng) {
  return { x: rng.int(1, l.W - 2), z: rng.int(1, l.H - 2) };
}
