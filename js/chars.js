// ------------------------------------------------------------------
// chars.js — lazy loading for the character / monster GLBs.
//
// Every file is CC0 and faces +Z with its origin at the feet, which is
// the same forward our monster group uses, so no extra rotation.
// Loaded on demand (per level) and cached, never all at boot: the weak
// machine should not pay for models it will not see this level.
// ------------------------------------------------------------------

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const loader = new GLTFLoader();
const cache = new Map();

export function loadModel(path) {
  if (!cache.has(path)) {
    cache.set(path, loader.loadAsync('assets/characters/' + path).catch((e) => {
      console.warn('model failed', path, e && e.message);
      return null;
    }));
  }
  return cache.get(path);
}

// monster type -> model file + the height it should stand at (metres)
export const MONSTER_MODEL = {
  watcher: { path: 'br/Forest_Stalker.glb', h: 2.06 },          // gaunt horned stalker
  sound_stalker: { path: 'br2/Infected_Runner.glb', h: 1.62 },   // hunched runner
  exit_mimic: { path: 'monsters/screamer-infected.glb', h: 1.72 },
  water_lurker: { path: 'monsters/crawler-infected.glb', h: 0.8 },
  light_moth: { path: 'monsters/screamer-infected.glb', h: 1.7 },
  heavy_brute: { path: 'monsters/multi-limbed-horror.glb', h: 2.05 },
};

/** Swap a monster's placeholder boxes for its model, once it is loaded. */
export async function dressMonster(monster) {
  const spec = MONSTER_MODEL[monster.type];
  if (!spec || !monster.body) return false;
  const gltf = await loadModel(spec.path);
  if (!gltf || monster.disposed) return false;
  const root = cloneSkinned(gltf.scene);   // skinned models need SkeletonUtils, a plain clone loses the bones
  const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  root.scale.setScalar(spec.h / (size.y || spec.h));
  const b2 = new THREE.Box3().setFromObject(root);
  root.position.y -= b2.min.y;                     // feet on the floor
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = false; o.receiveShadow = false;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const mat of mats) {
      if (!mat || mat.userData.darkened) continue;
      mat.userData.darkened = true;
      if (mat.color) mat.color.multiplyScalar(0.42);   // the corridors are bright yellow
      if ('roughness' in mat) mat.roughness = Math.min(1, (mat.roughness ?? 0.8) + 0.15);
      if ('metalness' in mat) mat.metalness = 0;
      mat.needsUpdate = true;
    }
  });
  monster.body.visible = false;
  monster.group.add(root);
  monster.model = root;
  return true;
}

// the company's own workers: the yellow hazmat suit, and a 66 KB low-poly
// variant for when several of them stand in one corridor
export const WORKERS = {
  hazmat: 'workers/yellow-hazmat-suit.glb',
  lowpoly: 'workers/worker-yellow-jacket-lowpoly.glb',
};

export async function addWorker(parent, x, z, yaw = 0, kind = 'hazmat') {
  const gltf = await loadModel(WORKERS[kind] || WORKERS.hazmat);
  if (!gltf || !parent) return null;
  const root = cloneSkinned(gltf.scene);
  const box = new THREE.Box3().setFromObject(root);
  root.position.set(x, -box.min.y, z);          // these models are centred, not footed
  root.rotation.y = yaw;
  root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  parent.add(root);
  return root;
}
