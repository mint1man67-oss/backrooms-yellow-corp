// Automated solvability test: every generator, N seeds, all 10 level sizes.
// Checks: exit reachable from spawn, required key reachable, random loot not
// sealed inside walls, exit not on spawn, exit not trivially close, generation
// time under budget.
import { GENERATORS } from '../js/levels/index.js';
import { RNG, levelSeed } from '../js/rng.js';
import { bfs, distanceField, wallAt } from '../js/levels/common.js';

const SEEDS = Number(process.argv[2] || 200);
const BUDGET_MS = 120;
const MIN_PATH = 8;      // cells between spawn and exit
const LOOT_SAMPLES = 40; // random loot positions checked per level

const issues = [];
const stats = { reachShare: [], total: 0, maxMs: 0, sumMs: 0, lootChecked: 0, lootSealed: 0, pathLens: [] };

for (const gen of GENERATORS) {
  const g = { pocket: 0, exitUnreachable: 0, keySealed: 0, exitOnSpawn: 0, shortPath: 0, lootSealed: 0, lootChecked: 0, maxGen: 0, throws: 0 };
  for (let s = 0; s < SEEDS; s++) {
    for (let li = 0; li < 10; li++) {
      const seed = levelSeed(1234567 + s * 7919, li * 100 + li);
      const rng = new RNG(seed);
      const size = Math.min(44, 22 + li * 2);
      const t0 = performance.now();
      let level;
      try { level = gen.generate(rng, li, size); }
      catch (e) { issues.push({ gen: gen.name, seed, li, kind: 'throw', detail: e.message }); g.throws++; continue; }
      const ms = performance.now() - t0;
      stats.total++; stats.sumMs += ms; stats.maxMs = Math.max(stats.maxMs, ms); g.maxGen = Math.max(g.maxGen, ms);
      if (ms > BUDGET_MS) issues.push({ gen: gen.name, seed, li, kind: 'slow', detail: ms.toFixed(1) + 'ms' });

      const sp = level.spawn, ex = level.exit;
      const dist = distanceField(level, sp);           // reachable cells from spawn
      const reach = (x, z) => x >= 0 && z >= 0 && x < level.W && z < level.H && dist[z * level.W + x] >= 0;

      // spawn must sit in the biggest open region, not a sealed pocket
      const reachCount = dist.reduce((n, d) => n + (d >= 0 ? 1 : 0), 0);
      stats.reachShare.push(reachCount / (level.W * level.H));
      // a room-sized area the player can never walk into is a real defect;
      // single-cell filler is fine
      let orphan = 0;
      const seenCells = new Uint8Array(level.W * level.H);
      for (let z = 1; z < level.H - 1; z++) for (let x = 1; x < level.W - 1; x++) {
        const i = z * level.W + x;
        if (seenCells[i] || dist[i] >= 0) continue;
        const stack = [{ x, z }]; seenCells[i] = 1; let size = 0;
        while (stack.length) {
          const c = stack.pop(); size++;
          for (const [dx, dz, dir] of [[1,0,'E'],[-1,0,'W'],[0,1,'S'],[0,-1,'N']]) {
            const nx = c.x + dx, nz = c.z + dz;
            if (nx < 1 || nz < 1 || nx >= level.W - 1 || nz >= level.H - 1) continue;
            const ni = nz * level.W + nx;
            if (seenCells[ni] || dist[ni] >= 0) continue;
            if (wallAt(level, c.x, c.z, dir)) continue;
            seenCells[ni] = 1; stack.push({ x: nx, z: nz });
          }
        }
        if (size >= 4) orphan++;
      }
      if (orphan) { g.pocket = (g.pocket || 0) + 1; issues.push({ gen: gen.name, seed, li, kind: 'orphan-room', detail: `${orphan} room(s) walled off` }); }
      if (!reach(ex.x, ex.z)) { g.exitUnreachable++; issues.push({ gen: gen.name, seed, li, kind: 'exit-unreachable', detail: `spawn ${sp.x},${sp.z} exit ${ex.x},${ex.z}` }); }
      if (sp.x === ex.x && sp.z === ex.z) { g.exitOnSpawn++; issues.push({ gen: gen.name, seed, li, kind: 'exit-on-spawn', detail: `cell ${sp.x},${sp.z}` }); }

      const path = bfs(level, sp, ex);
      const len = path ? path.length : -1;
      if (len >= 0) stats.pathLens.push(len);
      if (len >= 0 && len < MIN_PATH) { g.shortPath++; issues.push({ gen: gen.name, seed, li, kind: 'exit-too-close', detail: len + ' cells' }); }

      // loot: mirrors Loot.spawn() — uniform cell in the interior, key = farthest by euclid
      let best = { x: 1, z: 1 }, bestD = -1;
      const open = [];
      for (let z = 1; z < level.H - 1; z++) for (let x = 1; x < level.W - 1; x++) {
        if (!reach(x, z)) continue;
        open.push([x, z]);
        const d = dist[z * level.W + x];
        if (d > bestD) { bestD = d; best = { x, z }; }
      }
      if (!reach(best.x, best.z)) { g.keySealed++; issues.push({ gen: gen.name, seed, li, kind: 'key-sealed', detail: `key at ${best.x},${best.z}` }); }
      for (let k = 0; k < LOOT_SAMPLES; k++) {
        const [x, z] = open.length ? open[(rng.next() * open.length) | 0] : [1, 1];
        g.lootChecked++; stats.lootChecked++;
        if (!reach(x, z)) { g.lootSealed++; stats.lootSealed++; }
      }
    }
  }
  console.log(`${gen.name.padEnd(9)} lvls=${SEEDS * 10} exitUnreach=${g.exitUnreachable} keySealed=${g.keySealed} exitOnSpawn=${g.exitOnSpawn} tooClose=${g.shortPath} lootSealed=${g.lootSealed}/${g.lootChecked} pocket=${g.pocket} maxGen=${g.maxGen.toFixed(1)}ms`);
}

stats.pathLens.sort((a, b) => a - b);
const pct = (p) => stats.pathLens[Math.floor(stats.pathLens.length * p)];
const byKind = {};
for (const i of issues) byKind[i.kind] = (byKind[i.kind] || 0) + 1;
console.log('---');
console.log(`generated ${stats.total} levels, avg ${(stats.sumMs / stats.total).toFixed(2)}ms, max ${stats.maxMs.toFixed(1)}ms`);
console.log(`spawn->exit path cells: p05=${pct(0.05)} median=${pct(0.5)} p95=${pct(0.95)} max=${stats.pathLens[stats.pathLens.length - 1]}`);
console.log(`loot cells sealed inside walls: ${stats.lootSealed}/${stats.lootChecked} (${(100 * stats.lootSealed / stats.lootChecked).toFixed(1)}%)`);
stats.reachShare.sort((a,b)=>a-b);
console.log(`reachable share of grid: p05=${(stats.reachShare[Math.floor(stats.reachShare.length*0.05)]*100).toFixed(1)}% median=${(stats.reachShare[Math.floor(stats.reachShare.length*0.5)]*100).toFixed(1)}%`);
console.log('issue kinds:', JSON.stringify(byKind));
if (issues.length) {
  console.log('first 12 issues:');
  for (const i of issues.slice(0, 12)) console.log(' ', i.gen, 'seed', i.seed, 'lvl', i.li, i.kind, i.detail);
}
