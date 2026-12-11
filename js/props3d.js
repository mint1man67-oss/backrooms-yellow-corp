// ------------------------------------------------------------------
// props3d.js — الأثاث الحقيقي الممسوح (Poly Haven، CC0) اللي واقف في
// الأوض: مكاتب، كراسي، صناديق، صناديق عِدد، ساعة حيطة.
//
// قاعدتين بيخلّوه رخيص على جهاز ضعيف:
//   1. one prop is merged into one geometry per material at load time,
//      so a whole chunk of that prop is a single draw call;
//   2. only the props a theme names are downloaded, and only once.
// ------------------------------------------------------------------

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BASE = './assets/models/ph/';

// المعرّف -> الملف في assets/models/ph/<id>/<id>.gltf
export const THEME_PROPS = {
  yellow_offices: ['metal_office_desk', 'modern_arm_chair_01', 'SchoolChair_01', 'drawer_cabinet', 'cardboard_box_01'],
  flooded_pools: ['metal_trash_can', 'steel_frame_shelves_01', 'WetFloorSign_01', 'cardboard_box_01'],
  industrial_dark: ['metal_tool_chest', 'wooden_crate_01', 'portable_generator', 'wooden_ladder', 'fire_alarm'],
};

const cache = new Map();       // المعرّف -> { الأجزاء، الحجم، الحالة }
let loader = null;

/** Start downloading a theme's props. Resolves when all of them settled. */
export function preloadProps(ids) {
  return Promise.all(ids.map((id) => new Promise((resolve) => {
    const entry = load(id);
    if (entry.state !== 'loading') return resolve(entry);
    entry.waiters.push(resolve);
  })));
}

/** A prop ready to instance, or null while it is still loading. */
export function propEntry(id) {
  const e = cache.get(id);
  return e && e.state === 'ready' ? e : null;
}

function load(id) {
  let entry = cache.get(id);
  if (entry) return entry;
  entry = { state: 'loading', parts: null, size: new THREE.Vector3(1, 1, 1), waiters: [] };
  cache.set(id, entry);
  loader = loader || new GLTFLoader();
  const settle = (ok) => {
    entry.state = ok ? 'ready' : 'failed';
    for (const w of entry.waiters) w(entry);
    entry.waiters.length = 0;
  };
  loader.load(`${BASE}${id}/${id}.gltf`, (gltf) => {
    const root = gltf.scene;
    root.updateMatrixWorld(true);
    const byMat = new Map();
    const box = new THREE.Box3();
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.uv) return;
      const g = o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      // الـinstancing محتاج نفس الخصائص في كل الأجزاء المدمجة
      for (const name of Object.keys(g.attributes)) {
        if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      }
      g.morphAttributes = {};
      const key = o.material.uuid;
      if (!byMat.has(key)) byMat.set(key, { mat: o.material, geos: [] });
      byMat.get(key).geos.push(g);
    });
    const parts = [];
    for (const { mat, geos } of byMat.values()) {
      const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (!merged) continue;
      merged.computeBoundingBox();
      box.union(merged.boundingBox);
      parts.push({ geo: merged, mat });
    }
    if (!parts.length) return settle(false);
    // نوقفها على الأرض: السكات بتيجي بنقطة أصل خاصة بيها
    const minY = box.min.y;
    for (const p of parts) {
      p.geo.translate(0, -minY, 0);
      p.geo.computeBoundingSphere();
      p.geo.computeBoundingBox();
    }
    entry.parts = parts;
    entry.size = box.getSize(new THREE.Vector3());
    settle(true);
  }, undefined, () => settle(false));
  return entry;
}
