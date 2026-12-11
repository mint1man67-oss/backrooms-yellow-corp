// ------------------------------------------------------------------
// monsters.js — the residents.
//
// Six behaviours, all cheap: grid maths only, no Three.js raycasts.
// think() runs at ~5 Hz (state, path, targets); step() runs every frame
// and only walks along the path it was given. Pathfinding is throttled
// to 0.75 s per monster, and the level caps how many may hunt at once.
// ------------------------------------------------------------------

import * as THREE from 'three';
import { dressMonster } from './chars.js';
import { CELL } from './levels/common.js';

export const MONSTER_DEFS = {
  watcher: {
    name: { en: 'The Watcher', ar: 'المراقب' },
    speed: 1.0, sight: 20, catchDist: 1.3,
    body: 0x0e0d0b, eyes: 0xfff0b8,
    hint: { en: 'It only moves when you are not looking at it.', ar: 'بيتحرك بس لما تبص في حاجة تانية.' },
  },
  sound_stalker: {
    name: { en: 'Sound Stalker', ar: 'متعقّب الصوت' },
    speed: 1.3, sight: 12, catchDist: 1.3,
    body: 0x141210, eyes: 0xff6a4a,
    hint: { en: 'It runs at the last noise it heard.', ar: 'بيجري ناحية آخر صوت سمعه.' },
  },
  exit_mimic: {
    name: { en: 'Exit Mimic', ar: 'مقلّد الباب' },
    speed: 0.95, sight: 9, catchDist: 1.35,
    body: 0x1d2418, eyes: 0x9dff9d,
    hint: { en: 'That is not the exit door.', ar: 'ده مش باب الخروج.' },
  },
  water_lurker: {
    name: { en: 'Water Lurker', ar: 'غاطس المياه' },
    speed: 1.0, sight: 11, catchDist: 1.4,
    body: 0x0b1a1e, eyes: 0x7fe3ff,
    hint: { en: 'It hides under the water until you splash.', ar: 'بيستخبى تحت الماية لحد ما تعمل صوت.' },
  },
  light_moth: {
    name: { en: 'Light Moth', ar: 'عثة النور' },
    speed: 1.15, sight: 14, catchDist: 1.3,
    body: 0x24201a, eyes: 0xfff3c0,
    hint: { en: 'It comes to the flashlight.', ar: 'بييجي ناحية الكشاف.' },
  },
  heavy_brute: {
    name: { en: 'Heavy Brute', ar: 'الوحش التقيل' },
    speed: 0.62, sight: 22, catchDist: 1.6,
    body: 0x191715, eyes: 0xffb347,
    hint: { en: 'Slow, deaf to tricks, never loses interest.', ar: 'بطيء، مش بيتلخبط بالطُعم، ومش بيفقد الأمل.' },
  },
};

const HUNT_SIGHT = 0.62;       // how close to the view centre counts as "looked at"
const REPATH = 0.75;           // seconds between A* runs, per monster
const PATROL_SPEED = 0.42;     // fraction of its speed while wandering

export class Monster {
  constructor(scene, world, audio, type) {
    this.scene = scene;
    this.world = world;
    this.audio = audio;
    this.type = type;
    this.def = MONSTER_DEFS[type] || MONSTER_DEFS.watcher;

    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    this._build();
    dressMonster(this);

    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.path = [];
    this.repath = 0;
    this.active = false;
    this.hunting = false;
    this.huntTimer = 0;
    this.speed = 4.2;
    this.target = null;
    this.submerged = false;
    this.frozen = false;
    this.charging = false;
    this.noiseTimer = 0;
    this.lastNoise = null;
    this.stepPhase = 0;
    this.stepTimer = 0;
    this.catchDist = this.def.catchDist;
    this._onCatch = null;
  }

  onCatch(fn) { this._onCatch = fn; }

  // ---------------- look ----------------
  _build() {
    const g = new THREE.Group();
    this.body = g;
    const mat = new THREE.MeshStandardMaterial({ color: this.def.body, roughness: 0.95, metalness: 0.05 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: this.def.eyes });
    const box = (w, h, d, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    const eyes = (y, z, spread = 0.07, size = 0.045) => {
      const geo = new THREE.SphereGeometry(size, 6, 6);
      for (const x of [-spread, spread]) {
        const e = new THREE.Mesh(geo, eyeMat);
        e.position.set(x, y, z);
        g.add(e);
      }
    };

    switch (this.type) {
      case 'sound_stalker':
        box(0.62, 0.55, 1.05, 0, 0.75, 0);
        box(0.42, 0.38, 0.4, 0, 1.02, -0.55);
        for (const [x, z] of [[-0.24, 0.34], [0.24, 0.34], [-0.24, -0.36], [0.24, -0.36]]) box(0.12, 0.62, 0.12, x, 0.32, z);
        eyes(1.04, -0.74, 0.11, 0.05);
        break;
      case 'exit_mimic':
        box(1.0, 2.05, 0.16, 0, 1.02, 0);
        box(0.16, 2.2, 0.22, -0.56, 1.1, 0);
        box(0.16, 2.2, 0.22, 0.56, 1.1, 0);
        eyes(1.62, 0.12, 0.16, 0.06);
        break;
      case 'water_lurker':
        box(0.9, 0.3, 1.5, 0, 0.16, 0);
        box(0.5, 0.34, 0.5, 0, 0.3, -0.72);
        eyes(0.36, -0.96, 0.1, 0.05);
        break;
      case 'light_moth':
        box(0.44, 0.5, 0.44, 0, 1.1, 0);
        box(0.9, 0.06, 0.5, -0.5, 1.3, 0);
        box(0.9, 0.06, 0.5, 0.5, 1.3, 0);
        eyes(1.18, -0.24, 0.1, 0.06);
        break;
      case 'heavy_brute':
        box(1.15, 1.5, 0.8, 0, 1.1, 0);
        box(0.55, 0.5, 0.5, 0, 1.98, 0);
        box(0.3, 1.1, 0.3, -0.62, 1.1, 0.1);
        box(0.3, 1.1, 0.3, 0.62, 1.1, 0.1);
        box(0.3, 0.75, 0.3, -0.28, 0.36, 0);
        box(0.3, 0.75, 0.3, 0.28, 0.36, 0);
        eyes(2.0, -0.28, 0.13, 0.06);
        break;
      default: // watcher
        box(0.5, 1.15, 0.3, 0, 1.2, 0);
        box(0.3, 0.36, 0.3, 0, 1.95, 0.02);
        box(0.11, 1.35, 0.11, -0.33, 1.05, 0.02);
        box(0.11, 1.35, 0.11, 0.33, 1.05, 0.02);
        box(0.15, 0.85, 0.15, -0.13, 0.42, 0);
        box(0.15, 0.85, 0.15, 0.13, 0.42, 0);
        eyes(1.99, 0.17, 0.075, 0.04);
        break;
    }
    this.group.add(g);
    this.model = g;
  }

  // ---------------- lifecycle ----------------
  spawn(cellX, cellZ, speedMult = 1, hunting = false) {
    this.pos.set(cellX * CELL + CELL / 2, 0, cellZ * CELL + CELL / 2);
    this.path = [];
    this.repath = 0;
    this.active = true;
    this.hunting = hunting;
    this.huntTimer = 0;
    this.speed = 4.2 * this.def.speed * speedMult;
    this.lastNoise = null;
    this.submerged = this.type === 'water_lurker';
    this.group.visible = !this.submerged;
    this.group.position.copy(this.pos);
    this.group.scale.setScalar(1);
  }

  deactivate() {
    this.active = false;
    this.group.visible = false;
  }

  cell() {
    return [Math.floor(this.pos.x / CELL), Math.floor(this.pos.z / CELL)];
  }

  distanceTo(p) {
    return Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
  }

  /** Called ~5 times a second. Decides hunting, targets and paths. */
  think(ctx) {
    if (!this.active) return;
    const { playerPos, playerYaw, flashlightOn, noise, canHunt } = ctx;
    const dist = this.distanceTo(playerPos);
    const [ex, ez] = this.cell();
    const px = Math.floor(playerPos.x / CELL);
    const pz = Math.floor(playerPos.z / CELL);
    const seen = dist < this.def.sight && this.world.lineOfSight(this.pos.x, this.pos.z, playerPos.x, playerPos.z);
    const toPlayerX = playerPos.x - this.pos.x;
    const toPlayerZ = playerPos.z - this.pos.z;
    const inv = dist > 0.001 ? 1 / dist : 0;
    // how much the player's view cone covers this monster
    const fx = Math.sin(playerYaw), fz = Math.cos(playerYaw);
    const facing = -(toPlayerX * inv * fx + toPlayerZ * inv * fz); // 1 = straight ahead
    const lookedAt = seen && facing > HUNT_SIGHT;

    let want = false;
    let goal = null;

    switch (this.type) {
      case 'watcher':
        // freezes under your gaze, closes in the moment you look away
        if (lookedAt) { this.frozen = true; }
        else {
          this.frozen = false;
          if (dist < 26) { want = true; goal = [px, pz]; }
        }
        break;

      case 'sound_stalker': {
        const fresh = noise && noise.ttl > 0 && Math.hypot(noise.x - this.pos.x, noise.z - this.pos.z) < 20;
        if (fresh) { this.lastNoise = [Math.floor(noise.x / CELL), Math.floor(noise.z / CELL)]; this.noiseTimer = 6; }
        if (seen) { want = true; goal = [px, pz]; }
        else if (this.lastNoise && (this.noiseTimer -= 0.2) > 0) { want = true; goal = this.lastNoise; }
        break;
      }

      case 'exit_mimic':
        if (dist < 5.5 || (this.hunting && dist < 14)) { want = true; goal = [px, pz]; }
        break;

      case 'water_lurker': {
        const inWater = ctx.playerInWater;
        if (dist < 10 && (inWater || dist < 5)) { want = true; goal = [px, pz]; this.submerged = false; }
        else if (dist > 14) this.submerged = true;
        if (this.submerged && !this.path.length) {
          // drift between water cells so it is never in the same spot twice
          const n = this._randomNeighbour(ex, ez);
          if (n) this.path = [n];
        }
        break;
      }

      case 'light_moth':
        if (flashlightOn && seen && dist < 16) { want = true; goal = [px, pz]; this.charging = true; }
        else this.charging = false;
        if (!want && dist < 9) { want = true; goal = [px, pz]; }
        break;

      case 'heavy_brute':
      default:
        if (dist < 30) { want = true; goal = [px, pz]; }
        break;
    }

    if (want && !this.hunting) {
      if (canHunt(this)) { this.hunting = true; this.huntTimer = 6; }
    }
    if (this.hunting) {
      this.huntTimer -= 0.2;
      if (this.huntTimer <= 0 && !want) this.hunting = false;
      if (want) this.huntTimer = Math.max(this.huntTimer, 4);
    }

    this.group.visible = !this.submerged;

    // pathing, throttled
    this.repath -= 0.2;
    if (this.repath <= 0) {
      this.repath = REPATH;
      if (goal) {
        this.path = this._findPath(ex, ez, goal[0], goal[1]);
        this.target = goal;
      } else if (!this.path.length) {
        const n = this._randomNeighbour(ex, ez);
        if (n) this.path = [n];
      }
    }
  }

  /** Called every frame: walk the current path, look at the player, catch. */
  step(dt, ctx) {
    if (!this.active) return;
    if (this.frozen) {
      // the watcher is pinned by your gaze; it still turns to face you
      this._face(ctx.playerPos, dt);
      return;
    }
    const hunting = this.hunting || this.charging;
    const speed = hunting ? this.speed : this.speed * PATROL_SPEED;
    const node = this.path[0];
    if (node) {
      const tx = node[0] * CELL + CELL / 2;
      const tz = node[1] * CELL + CELL / 2;
      const dx = tx - this.pos.x, dz = tz - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.08) this.path.shift();
      else {
        const s = Math.min(d, speed * dt);
        this.pos.x += (dx / d) * s;
        this.pos.z += (dz / d) * s;
        this._turn(Math.atan2(dx, dz), dt);
        this._footstep(s, ctx);
      }
    } else if (hunting) {
      // straight line when there is no path (same cell, or charging)
      const dx = ctx.playerPos.x - this.pos.x, dz = ctx.playerPos.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.05) {
        const s = Math.min(d, speed * dt);
        this.pos.x += (dx / d) * s;
        this.pos.z += (dz / d) * s;
        this._turn(Math.atan2(dx, dz), dt);
        this._footstep(s, ctx);
      }
    }
    this.group.position.set(this.pos.x, this.submerged ? -0.35 : 0, this.pos.z);

    if (this.distanceTo(ctx.playerPos) < this.catchDist && this._onCatch) {
      this._onCatch(this);
    }
  }

  _footstep(s, ctx) {
    this.stepPhase += s;
    this.stepTimer += s;
    if (this.stepTimer > 1.6) {
      this.stepTimer = 0;
      if (this.audio) this.audio.entityStep(this.distanceTo(ctx.playerPos));
    }
    // a light bob so it reads as walking
    this.model.position.y = Math.sin(this.stepPhase * 2.2) * 0.03;
  }

  _turn(target, dt) {
    let diff = target - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, dt * 6);
    this.group.rotation.y = this.yaw;
  }

  _face(pos, dt) {
    const dx = pos.x - this.pos.x, dz = pos.z - this.pos.z;
    if (dx * dx + dz * dz > 0.01) this._turn(Math.atan2(dx, dz), dt);
    this.group.position.set(this.pos.x, 0, this.pos.z);
  }

  _randomNeighbour(x, z) {
    const opts = [];
    if (!this.world.isWallEdge(x, z, 'E')) opts.push([x + 1, z]);
    if (!this.world.isWallEdge(x, z, 'W')) opts.push([x - 1, z]);
    if (!this.world.isWallEdge(x, z, 'S')) opts.push([x, z + 1]);
    if (!this.world.isWallEdge(x, z, 'N')) opts.push([x, z - 1]);
    if (!opts.length) return null;
    return opts[(Math.random() * opts.length) | 0];
  }

  /** Breadth-first search on the cell grid. Cheap, and only every 0.75 s. */
  _findPath(sx, sz, tx, tz) {
    if (sx === tx && sz === tz) return [];
    const key = (x, z) => x + ',' + z;
    const cameFrom = new Map();
    const queue = [[sx, sz]];
    cameFrom.set(key(sx, sz), null);
    let guard = 0;
    while (queue.length && guard++ < 3000) {
      const [x, z] = queue.shift();
      if (x === tx && z === tz) break;
      const nbrs = [];
      if (!this.world.isWallEdge(x, z, 'E')) nbrs.push([x + 1, z]);
      if (!this.world.isWallEdge(x, z, 'W')) nbrs.push([x - 1, z]);
      if (!this.world.isWallEdge(x, z, 'S')) nbrs.push([x, z + 1]);
      if (!this.world.isWallEdge(x, z, 'N')) nbrs.push([x, z - 1]);
      for (const n of nbrs) {
        const k = key(n[0], n[1]);
        if (cameFrom.has(k)) continue;
        cameFrom.set(k, [x, z]);
        queue.push(n);
      }
    }
    if (!cameFrom.has(key(tx, tz))) return [];
    const out = [];
    let cur = [tx, tz];
    while (cur) {
      out.push(cur);
      cur = cameFrom.get(key(cur[0], cur[1]));
    }
    out.reverse();
    out.shift();
    return out;
  }
}
