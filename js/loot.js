// ------------------------------------------------------------------
// loot.js — the things you are sent in to collect.
//
// Every item is one instance in a single InstancedMesh, so 40 items cost
// one draw call. Values come from the balance sheet:
// common 10, uncommon 25, rare 60, key 100.
// ------------------------------------------------------------------

import * as THREE from 'three';
import { CELL, distanceField, inBounds, neighbours } from './levels/common.js';
import { LOOT_TIERS, rollTier } from './themes.js';

export const ITEM_KINDS = {
  common: [
    { id: 'doc', name: { en: 'Document', ar: 'ورقة' }, color: 0xd9d2b0 },
    { id: 'battery', name: { en: 'Battery', ar: 'بطارية' }, color: 0xb6d98a },
  ],
  uncommon: [
    { id: 'key', name: { en: 'Keycard', ar: 'كارت' }, color: 0x8ad9ff },
    { id: 'part', name: { en: 'Machine part', ar: 'قطعة ماكينة' }, color: 0xffb56b },
  ],
  rare: [
    { id: 'crystal', name: { en: 'Glowing crystal', ar: 'كريستالة مضيئة' }, color: 0xff8ae0 },
  ],
  key: [
    { id: 'levelkey', name: { en: 'Level key', ar: 'مفتاح المستوى' }, color: 0xffe066 },
  ],
};

export class LootField {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.items = [];
    this.max = 64;
    const geo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 3), 3);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    this._zero = new THREE.Vector3(0, 0, 0);
    this.t = 0;
    this.revealTimer = 0;
  }

  /** Scatter loot over the level. The key is placed far from the spawn. */
  spawn(level, rng, count, valueScale = 1) {
    this.items = [];
    // Only cells the player can actually walk to. A cell inside a pillar or a
    // sealed block is filler geometry, not a room, and an item there can never
    // be picked up (this was a real bug: 7% of items landed inside walls).
    const dist = distanceField(level, level.spawn);
    const cells = [];
    for (let z = 1; z < level.H - 1; z++) {
      for (let x = 1; x < level.W - 1; x++) {
        if (dist[z * level.W + x] >= 0) cells.push([x, z]);
      }
    }
    if (!cells.length) return;
    const pack = level.pack || level.theme;
    const pick = () => cells[(rng.next() * cells.length) | 0];

    for (let i = 0; i < count; i++) {
      const [x, z] = pick();
      const tier = rollTier(pack, rng);
      const kind = ITEM_KINDS[tier][(rng.next() * ITEM_KINDS[tier].length) | 0];
      this.items.push(this._makeItem(kind, tier, x, z, valueScale));
    }
    // the level key, deliberately far from the spawn — measured by walking
    // distance, so it is never just around a wall the player cannot cross
    let best = cells[0], bestD = -1;
    for (const c of cells) {
      const d = dist[c[1] * level.W + c[0]];
      if (d > bestD) { bestD = d; best = c; }
    }
    this.items.push(this._makeItem(ITEM_KINDS.key[0], 'key', best[0], best[1]));

    this.mesh.count = this.items.length;
    this.mesh.visible = true;
    this._refreshColors();
    this._writeMatrices(0);
  }

  _makeItem(kind, tier, cx, cz, valueScale = 1) {
    return {
      kind,
      tier,
      value: Math.round(LOOT_TIERS[tier].value * valueScale),
      pos: new THREE.Vector3(cx * CELL + CELL / 2, 0.55, cz * CELL + CELL / 2),
      taken: false,
      phase: Math.random() * Math.PI * 2,
    };
  }

  _refreshColors() {
    const col = new THREE.Color();
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      const boost = it.tier === 'key' ? 1.6 : it.tier === 'rare' ? 1.35 : 1;
      col.setHex(it.kind.color).multiplyScalar(boost);
      this.mesh.instanceColor.setXYZ(i, col.r, col.g, col.b);
    }
    this.mesh.instanceColor.needsUpdate = true;
  }

  _writeMatrices(dt) {
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (it.taken) {
        this._m.compose(this._zero, this._q.identity(), this._s.set(0, 0, 0));
      } else {
        const bob = Math.sin(this.t * 2 + it.phase) * 0.06;
        this._v.set(it.pos.x, it.pos.y + bob, it.pos.z);
        this._q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.t * 1.4 + it.phase);
        this._m.compose(this._v, this._q, this._s.set(1, 1, 1));
      }
      this.mesh.setMatrixAt(i, this._m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  update(dt, playerPos, onPickup) {
    this.t += dt;
    this._writeMatrices(dt);
    for (const it of this.items) {
      if (it.taken) continue;
      const d = Math.hypot(it.pos.x - playerPos.x, it.pos.z - playerPos.z);
      if (d < 1.35) {
        it.taken = true;
        onPickup(it);
      }
    }
  }

  /** Used by the scanner: returns the n nearest items still on the floor. */
  nearest(playerPos, n = 3) {
    return this.items
      .filter((i) => !i.taken)
      .map((i) => ({ item: i, d: Math.hypot(i.pos.x - playerPos.x, i.pos.z - playerPos.z) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, n);
  }

  clear() {
    this.items = [];
    this.mesh.count = 0;
    this.mesh.visible = false;
  }
}
