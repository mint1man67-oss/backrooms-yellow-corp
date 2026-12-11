// ------------------------------------------------------------------
// world.js — builds the level you are standing in.
//
// A level is a grid of cells (see levels/common.js). We never build the
// whole thing: the grid is cut into chunks of 10x10 cells, and only the
// chunks around the player exist as meshes. Walk away and they are thrown
// away. Each chunk is 5 draw calls (walls, floor, ceiling, light panels,
// pipes), no matter how many walls it has, because the walls are one
// InstancedMesh.
// ------------------------------------------------------------------

import * as THREE from 'three';
import { THEME_PROPS, preloadProps, propEntry } from './props3d.js';
import { CELL, wallAt, inBounds } from './levels/common.js';

const CHUNK = 10;                 // cells per chunk side
const CHUNK_SIZE = CELL * CHUNK;
const VIEW_RADIUS = 1;            // chunks kept around the player (3x3)

// same cheap hash used for decoration placement
function hash(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export class World {
  constructor(scene, textures) {
    this.scene = scene;
    this.tex = textures;
    this.level = null;
    this.chunks = new Map();
    this.group = new THREE.Group();
    scene.add(this.group);

    this.wallGeo = new THREE.BoxGeometry(1, 1, 1);
    this.unitPlane = new THREE.PlaneGeometry(1, 1);
    this.panelGeo = new THREE.BoxGeometry(CELL * 0.42, 0.06, CELL * 0.18);
    this.pipeGeo = new THREE.CylinderGeometry(0.09, 0.09, CHUNK_SIZE, 6, 1, true);

    // lights: a small pool that follows the player, plus global fill
    this.lightPool = [];
    for (let i = 0; i < 6; i++) {
      const l = new THREE.PointLight(0xffe9a8, 0, 14, 1.8);
      l.visible = false;
      scene.add(l);
      this.lightPool.push(l);
    }
    this.ambient = new THREE.AmbientLight(0x6a5f35, 1.4);
    this.hemi = new THREE.HemisphereLight(0xffeeb0, 0x2a2410, 0.5);
    scene.add(this.ambient, this.hemi);

    this.exitGroup = null;
    this.water = null;
    this._lightTimer = 0;
  }

  // ---------------- level lifecycle ----------------
  setLevel(level) {
    this.disposeLevel();
    this.level = level;
    this._buildMaterials(level.theme);
    this.ceilingHeight = level.ceilingHeight || 3.0;

    // global lighting from the theme
    this.ambient.color.setHex(level.theme.ambient.color);
    this.ambient.intensity = level.theme.ambient.intensity * 2.0;
    this.hemi.intensity = level.theme.ambient.intensity * 0.5;
    for (const l of this.lightPool) l.color.setHex(level.theme.light.color);

    this.scene.background = new THREE.Color(level.theme.fog.color);
    this.scene.fog = new THREE.FogExp2(level.theme.fog.color, level.theme.fog.density);

    // flooded levels get one big water surface
    if (level.water > 0) this._buildWater(level);

    this._buildExit(level);

    // the theme's props download in the background; chunks already built get
    // one rebuild when they land, so a level never waits on a desk
    this._propsPending = true;
    preloadProps(THEME_PROPS[level.theme.id] || []).then(() => {
      if (this.level !== level) return;
      this._propsPending = false;
      const keys = [...this.chunks.keys()];
      for (const k of keys) this.disposeChunk(k);
      for (const k of keys) { const [cx, cz] = k.split(',').map(Number); this.buildChunk(cx, cz); }
    });
  }

  disposeLevel() {
    for (const key of [...this.chunks.keys()]) this.disposeChunk(key);
    this.chunks.clear();
    if (this.water) { this.scene.remove(this.water); this.water.geometry.dispose(); this.water = null; }
    if (this.exitGroup) {
      this.scene.remove(this.exitGroup);
      this.exitGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      this.exitGroup = null;
    }
    if (this.mats) {
      for (const m of Object.values(this.mats)) if (m && m.dispose) m.dispose();
      this.mats = null;
    }
    this.level = null;
  }

  _texClone(name, repeat) {
    const set = this.tex[name];
    if (!set) return null;
    const clone = (src, isColour) => {
      if (!src) return null;
      const t = src.clone();
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeat, repeat);
      t.colorSpace = isColour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.needsUpdate = true;
      return t;
    };
    return {
      map: clone(set.color, true),
      normal: clone(set.normal, false),
      rough: clone(set.rough, false),
    };
  }

  _buildMaterials(theme) {
    const make = (spec, repeat) => {
      const t = this._texClone(spec.tex, repeat);
      const mat = new THREE.MeshStandardMaterial({
        color: spec.color,
        roughness: 0.95,
        metalness: 0.02,
      });
      if (t) {
        mat.map = t.map;
        mat.normalMap = t.normal;
        mat.roughnessMap = t.rough;
        // the real scans carry a lot of bump; at 512 the normal map turns into
        // sandpaper on a wall that fills the screen, so keep it gentle
        mat.normalScale.set(0.45, 0.45);
      }
      return mat;
    };
    this.mats = {
      wall: make(theme.wall, 2),
      floor: make(theme.floor, CHUNK),
      ceiling: make(theme.ceiling, CHUNK),
      panel: new THREE.MeshBasicMaterial({ color: theme.light.color }),
      pipe: new THREE.MeshStandardMaterial({ color: 0x6d6a63, roughness: 0.7, metalness: 0.6 }),
      door: new THREE.MeshStandardMaterial({
        color: 0x2a2a2a, emissive: 0x8ef0a0, emissiveIntensity: 2.2, roughness: 0.6,
      }),
    };
  }

  _buildWater(level) {
    const w = level.W * CELL, h = level.H * CELL;
    const set = this.tex.water;
    const normal = set ? set.normal.clone() : null;
    if (normal) {
      normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
      normal.repeat.set(w / 6, h / 6);
    }
    const base = new THREE.Color(level.theme.water ? level.theme.water.color : 0x2f4a3a);
    base.multiplyScalar(2.2);   // water reads as a dark mirror without this
    const mat = new THREE.MeshStandardMaterial({
      color: base,
      normalMap: normal,
      transparent: true,
      opacity: 0.72,
      roughness: 0.18,
      metalness: 0.25,
      emissive: base.clone().multiplyScalar(0.12),
    });
    const geo = new THREE.PlaneGeometry(w, h);
    this.water = new THREE.Mesh(geo, mat);
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.set(w / 2, level.water, h / 2);
    this.scene.add(this.water);
  }

  _buildExit(level) {
    const g = new THREE.Group();
    const cx = (level.exit.x + 0.5) * CELL;
    const cz = (level.exit.z + 0.5) * CELL;

    // a glowing doorway standing in the cell
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(CELL * 0.55, this.ceilingHeight * 0.75, 0.12),
      this.mats.door,
    );
    frame.position.set(cx, this.ceilingHeight * 0.375, cz);
    g.add(frame);

    // a light column so it can be spotted from far away
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.9, this.ceilingHeight, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x8ef0a0, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false,
      }),
    );
    beam.position.set(cx, this.ceilingHeight / 2, cz);
    g.add(beam);

    const light = new THREE.PointLight(0x8ef0a0, 18, 16, 1.6);
    light.position.set(cx, this.ceilingHeight * 0.6, cz);
    g.add(light);

    this.exitGroup = g;
    this.scene.add(g);
  }

  get exitWorldPos() {
    if (!this.level) return new THREE.Vector3();
    return new THREE.Vector3((this.level.exit.x + 0.5) * CELL, 0, (this.level.exit.z + 0.5) * CELL);
  }

  get spawnWorldPos() {
    if (!this.level) return new THREE.Vector3(1.6, 0, 1.6);
    return new THREE.Vector3((this.level.spawn.x + 0.5) * CELL, 0, (this.level.spawn.z + 0.5) * CELL);
  }

  // ---------------- chunks ----------------
  // real props: a few per chunk, one InstancedMesh per prop part
  _buildProps(g, xs, zs, xe, ze) {
    const ids = THEME_PROPS[this.level.theme.id] || [];
    if (!ids.length) return;
    const placed = new Map();          // id -> [[x, z, rotY], ...]
    let budget = 3;                    // props per chunk, keeps draw calls flat
    for (let z = zs; z < ze && budget > 0; z++) {
      for (let x = xs; x < xe && budget > 0; x++) {
        if (hash(x, z, 21) > 0.11) continue;
        if (wallAt(this.level, x, z, 'E') || wallAt(this.level, x, z, 'S')) continue;
        const id = ids[Math.floor(hash(x, z, 22) * ids.length) % ids.length];
        if (!propEntry(id)) continue;
        // face the nearest wall so nothing stands inside it
        let rot = 0;
        if (wallAt(this.level, x, z - 1, 'S')) rot = 0;
        else if (wallAt(this.level, x, z, 'S')) rot = Math.PI;
        else if (wallAt(this.level, x, z - 1, 'E')) rot = Math.PI / 2;
        else if (wallAt(this.level, x, z, 'E')) rot = -Math.PI / 2;
        if (!placed.has(id)) placed.set(id, []);
        placed.get(id).push([(x + 0.5) * CELL, (z + 0.5) * CELL, rot]);
        budget--;
      }
    }
    if (!placed.size) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const one = new THREE.Vector3(1, 1, 1);
    const pos = new THREE.Vector3();
    for (const [id, list] of placed) {
      const entry = propEntry(id);
      for (const part of entry.parts) {
        const inst = new THREE.InstancedMesh(part.geo, part.mat, list.length);
        for (let i = 0; i < list.length; i++) {
          const [px, pz, rot] = list[i];
          q.setFromAxisAngle(up, rot);
          pos.set(px, 0, pz);
          m.compose(pos, q, one);
          inst.setMatrixAt(i, m);
        }
        inst.instanceMatrix.needsUpdate = true;
        inst.frustumCulled = false;
        g.add(inst);
      }
    }
  }

  buildChunk(cx, cz) {
    const key = cx + ',' + cz;
    if (this.chunks.has(key) || !this.level) return;
    const level = this.level;
    const x0 = cx * CHUNK, z0 = cz * CHUNK;
    // clamp to the level: chunks that stick out are only built where the
    // level actually is, so nothing is drawn outside the walls
    const xs = Math.max(0, x0), zs = Math.max(0, z0);
    const xe = Math.min(level.W, x0 + CHUNK), ze = Math.min(level.H, z0 + CHUNK);
    if (xe <= xs || ze <= zs) return;

    const g = new THREE.Group();
    g.position.set(x0 * CELL, 0, z0 * CELL);

    // ---- walls (one InstancedMesh for the whole chunk) ----
    const boxes = [];
    for (let z = zs; z < ze; z++) {
      for (let x = xs; x < xe; x++) {
        if (wallAt(level, x, z, 'E')) boxes.push([(x + 1) * CELL, (z + 0.5) * CELL, 0.18, CELL + 0.18]);
        if (wallAt(level, x, z, 'S')) boxes.push([(x + 0.5) * CELL, (z + 1) * CELL, CELL + 0.18, 0.18]);
      }
    }
    const wallMesh = new THREE.InstancedMesh(this.wallGeo, this.mats.wall, Math.max(boxes.length, 1));
    wallMesh.count = boxes.length;
    const m = new THREE.Matrix4();
    for (let i = 0; i < boxes.length; i++) {
      const [px, pz, sx, sz] = boxes[i];
      m.makeScale(sx, this.ceilingHeight, sz);
      m.setPosition(px - x0 * CELL, this.ceilingHeight / 2, pz - z0 * CELL);
      wallMesh.setMatrixAt(i, m);
    }
    wallMesh.instanceMatrix.needsUpdate = true;
    g.add(wallMesh);

    // ---- floor + ceiling ----
    const spanX = (xe - xs) * CELL, spanZ = (ze - zs) * CELL;
    const midX = (xs + xe) / 2 * CELL - x0 * CELL;
    const midZ = (zs + ze) / 2 * CELL - z0 * CELL;

    const floor = new THREE.Mesh(this.unitPlane, this.mats.floor);
    floor.rotation.x = -Math.PI / 2;
    floor.scale.set(spanX, spanZ, 1);
    floor.position.set(midX, 0, midZ);
    g.add(floor);

    const ceil = new THREE.Mesh(this.unitPlane, this.mats.ceiling);
    ceil.rotation.x = Math.PI / 2;
    ceil.scale.set(spanX, spanZ, 1);
    ceil.position.set(midX, this.ceilingHeight, midZ);
    g.add(ceil);

    this._buildProps(g, xs, zs, xe, ze);

    // ---- fluorescent panels ----
    const fixtures = [];
    const chance = (level.theme.light.chance) * (level.lightScale ?? 1);
    if (!level.dark && chance > 0) {
      for (let z = zs; z < ze; z++) {
        for (let x = xs; x < xe; x++) {
          if (hash(x, z, 11) < chance) {
            fixtures.push({
              x: (x + 0.5) * CELL,
              z: (z + 0.5) * CELL,
              phase: hash(x, z, 12) * 100,
              broken: hash(x, z, 13) < 0.14,
              flick: 1,
            });
          }
        }
      }
    }
    const panels = new THREE.InstancedMesh(this.panelGeo, this.mats.panel, Math.max(fixtures.length, 1));
    panels.count = fixtures.length;
    const col = new THREE.Color();
    for (let i = 0; i < fixtures.length; i++) {
      const f = fixtures[i];
      m.makeTranslation(f.x - x0 * CELL, this.ceilingHeight - 0.06, f.z - z0 * CELL);
      panels.setMatrixAt(i, m);
      const b = f.broken ? 0.22 : 1;
      col.setRGB(b, b, b);
      panels.setColorAt(i, col);
    }
    panels.instanceMatrix.needsUpdate = true;
    if (panels.instanceColor) panels.instanceColor.needsUpdate = true;
    g.add(panels);

    // ---- pipes (garage levels) ----
    if (level.pipes) {
      const count = 3;
      const pipes = new THREE.InstancedMesh(this.pipeGeo, this.mats.pipe, count);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
      const s = new THREE.Vector3(1, 1, 1);
      for (let i = 0; i < count; i++) {
        const p = new THREE.Vector3(midX, this.ceilingHeight - 0.28 - i * 0.16, midZ - 1 + i * 1.1);
        m.compose(p, q, s);
        pipes.setMatrixAt(i, m);
      }
      pipes.instanceMatrix.needsUpdate = true;
      g.add(pipes);
    }

    this.group.add(g);
    this.chunks.set(key, { group: g, fixtures, panels, cx, cz, x0, z0 });
  }

  /** Build every chunk around a point right away (used when a level starts). */
  preloadAround(pos, radius = VIEW_RADIUS) {
    if (!this.level) return;
    const pcx = Math.floor(pos.x / CHUNK_SIZE), pcz = Math.floor(pos.z / CHUNK_SIZE);
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) this.buildChunk(pcx + dx, pcz + dz);
    }
  }

  disposeChunk(key) {
    const c = this.chunks.get(key);
    if (!c) return;
    this.group.remove(c.group);
    c.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    this.chunks.delete(key);
  }

  // ---------------- per-frame ----------------
  update(dt, playerPos) {
    if (!this.level) return;
    const pcx = Math.floor(playerPos.x / CHUNK_SIZE);
    const pcz = Math.floor(playerPos.z / CHUNK_SIZE);

    let budget = 3; // never build more than 3 chunks per frame
    for (let dz = -VIEW_RADIUS; dz <= VIEW_RADIUS && budget > 0; dz++) {
      for (let dx = -VIEW_RADIUS; dx <= VIEW_RADIUS && budget > 0; dx++) {
        const k = (pcx + dx) + ',' + (pcz + dz);
        if (!this.chunks.has(k)) {
          this.buildChunk(pcx + dx, pcz + dz);
          if (this.chunks.has(k)) budget--;
        }
      }
    }
    for (const [k, c] of this.chunks) {
      if (Math.abs(c.cx - pcx) > VIEW_RADIUS + 1 || Math.abs(c.cz - pcz) > VIEW_RADIUS + 1) {
        this.disposeChunk(k);
      }
    }

    // water shimmer
    if (this.water && this.water.material.normalMap) {
      const t = performance.now() * 0.00006;
      this.water.material.normalMap.offset.set(t, t * 0.7);
    }

    this._updateLights(dt, playerPos);
  }

  _updateLights(dt, playerPos) {
    const t = performance.now() * 0.001;

    // flicker the panels of the chunk the player is standing in
    const key = Math.floor(playerPos.x / CHUNK_SIZE) + ',' + Math.floor(playerPos.z / CHUNK_SIZE);
    const chunk = this.chunks.get(key);
    if (chunk && chunk.panels.instanceColor && chunk.fixtures.length) {
      const c = new THREE.Color();
      for (let i = 0; i < chunk.fixtures.length; i++) {
        const f = chunk.fixtures[i];
        let b = 0.86 + 0.14 * Math.sin(t * (2.1 + (f.phase % 3)) + f.phase);
        if (f.broken) b *= 0.18 + 0.22 * Math.max(0, Math.sin(t * 9 + f.phase));
        if (Math.sin(t * 0.7 + f.phase * 3) > 0.995) b *= 0.15;
        f.flick = b;
        c.setRGB(b, b, b);
        chunk.panels.setColorAt(i, c);
      }
      chunk.panels.instanceColor.needsUpdate = true;
    }

    this._lightTimer -= dt;
    if (this._lightTimer > 0) return;
    this._lightTimer = 0.12;

    const near = [];
    for (const c of this.chunks.values()) {
      for (const f of c.fixtures) {
        const wx = c.x0 * CELL + f.x, wz = c.z0 * CELL + f.z;
        const d2 = (wx - playerPos.x) ** 2 + (wz - playerPos.z) ** 2;
        if (d2 < 24 * 24) near.push({ d2, x: wx, z: wz, f });
      }
    }
    near.sort((a, b) => a.d2 - b.d2);
    for (let i = 0; i < this.lightPool.length; i++) {
      const l = this.lightPool[i];
      const n = near[i];
      if (!n) { l.visible = false; continue; }
      l.visible = true;
      l.position.set(n.x, this.ceilingHeight - 0.35, n.z);
      l.intensity = this.level.theme.light.intensity * 2.2 * (n.f.flick ?? 1);
    }
  }

  // ---------------- queries ----------------
  isWallEdge(x, z, dir) {
    if (!this.level) return true;
    return !!wallAt(this.level, x, z, dir);
  }

  /** Push a circle out of every wall it touches. */
  resolve(pos, radius) {
    const level = this.level;
    if (!level) return pos;
    const cx = Math.floor(pos.x / CELL), cz = Math.floor(pos.z / CELL);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = cx + dx, z = cz + dz;
        if (wallAt(level, x, z, 'E')) {
          this._push(pos, radius, (x + 1) * CELL - 0.09, z * CELL - 0.09, (x + 1) * CELL + 0.09, (z + 1) * CELL + 0.09);
        }
        if (wallAt(level, x, z, 'S')) {
          this._push(pos, radius, x * CELL - 0.09, (z + 1) * CELL - 0.09, (x + 1) * CELL + 0.09, (z + 1) * CELL + 0.09);
        }
      }
    }
    return pos;
  }

  _push(pos, r, minX, minZ, maxX, maxZ) {
    const nx = Math.max(minX, Math.min(pos.x, maxX));
    const nz = Math.max(minZ, Math.min(pos.z, maxZ));
    const dx = pos.x - nx, dz = pos.z - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      pos.x = nx + (dx / d) * r;
      pos.z = nz + (dz / d) * r;
    } else {
      const toLeft = pos.x - minX, toRight = maxX - pos.x;
      const toBack = pos.z - minZ, toFront = maxZ - pos.z;
      const min = Math.min(toLeft, toRight, toBack, toFront);
      if (min === toLeft) pos.x = minX - r;
      else if (min === toRight) pos.x = maxX + r;
      else if (min === toBack) pos.z = minZ - r;
      else pos.z = maxZ + r;
    }
  }

  /** Straight line between two points, or is a wall in the way? */
  lineOfSight(ax, az, bx, bz) {
    let x = Math.floor(ax / CELL), z = Math.floor(az / CELL);
    const tx = Math.floor(bx / CELL), tz = Math.floor(bz / CELL);
    let guard = 0;
    const ddx = bx - ax, ddz = bz - az;
    const sx = ddx > 0 ? 1 : -1, sz = ddz > 0 ? 1 : -1;
    while ((x !== tx || z !== tz) && guard++ < 400) {
      const nextX = (x + (sx > 0 ? 1 : 0)) * CELL;
      const nextZ = (z + (sz > 0 ? 1 : 0)) * CELL;
      const tX = Math.abs(ddx) < 1e-6 ? Infinity : (nextX - ax) / ddx;
      const tZ = Math.abs(ddz) < 1e-6 ? Infinity : (nextZ - az) / ddz;
      if (tX < tZ) {
        if (this.isWallEdge(x, z, sx > 0 ? 'E' : 'W')) return false;
        x += sx;
      } else {
        if (this.isWallEdge(x, z, sz > 0 ? 'S' : 'N')) return false;
        z += sz;
      }
    }
    return true;
  }

  /** Distance in cells from a point to the exit (for the HUD hint). */
  exitDistance(pos) {
    if (!this.level) return 999;
    const ex = (this.level.exit.x + 0.5) * CELL;
    const ez = (this.level.exit.z + 0.5) * CELL;
    return Math.hypot(ex - pos.x, ez - pos.z);
  }

  inBounds(x, z) { return this.level ? inBounds(this.level, x, z) : false; }
}
