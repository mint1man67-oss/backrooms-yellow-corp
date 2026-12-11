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
 * The exit must always be reachable. If the generator left it walled off,
 * dig a corridor to it. Called at the end of every generator.
 */
export function ensureSolvable(l) {
  closeBorder(l);
  if (!bfs(l, l.spawn, l.exit)) {
    carveCorridor(l, l.spawn, l.exit);
    closeBorder(l);
  }
  return l;
}

/** Random cell that is inside the grid (with a 1-cell margin). */
export function randomCell(l, rng) {
  return { x: rng.int(1, l.W - 2), z: rng.int(1, l.H - 2) };
}
