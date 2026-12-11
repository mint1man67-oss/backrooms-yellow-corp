// ------------------------------------------------------------------
// chars.js — تحميل موديلات الشخصيات و الوحوش عند الحاجة (مش كله في الأول).
//
// كل ملف CC0 و بيبص على +Z و نقطة الأصل عند الرجلين، و ده نفس الاتجاه
// اللي مجموعة الوحش بتستخدمه، فمفيش لف زيادة.
// بيتحمّل عند الحاجة (لكل مرحلة) و بيتخزن، مش كله في البداية: الجهاز
// الضعيف ما يدفعش تمن موديلات مش هيشوفها في المرحلة دي.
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

// نوع الوحش -> ملف الموديل + الطول اللي يقف عليه بالمتر
export const MONSTER_MODEL = {
  watcher: { path: 'br/Forest_Stalker.glb', h: 2.06 },          // وحش نحيف بقرون
  sound_stalker: { path: 'br2/Infected_Runner.glb', h: 1.62 },   // جريان منحني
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
  const root = cloneSkinned(gltf.scene);   // الموديلات المتحركة بالعظام محتاجة SkeletonUtils، النسخ العادي بيضيّع العظام
  const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  root.scale.setScalar(spec.h / (size.y || spec.h));
  const b2 = new THREE.Box3().setFromObject(root);
  root.position.y -= b2.min.y;                     // الرجلين على الأرض
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = false; o.receiveShadow = false;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const mat of mats) {
      if (!mat || mat.userData.darkened) continue;
      mat.userData.darkened = true;
      if (mat.color) mat.color.multiplyScalar(0.42);   // الطرق صفرا فاتحة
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

// عمال الشركة نفسها: بدلة الهازمت الصفرا، و نسخة خفيفة ٦٦ كيلوبايت لما
// يبقى فيه كذا واحد واقف في نفس الطرقة
export const WORKERS = {
  hazmat: 'workers/yellow-hazmat-suit.glb',
  lowpoly: 'workers/worker-yellow-jacket-lowpoly.glb',
};

export async function addWorker(parent, x, z, yaw = 0, kind = 'hazmat') {
  const gltf = await loadModel(WORKERS[kind] || WORKERS.hazmat);
  if (!gltf || !parent) return null;
  const root = cloneSkinned(gltf.scene);
  const box = new THREE.Box3().setFromObject(root);
  root.position.set(x, -box.min.y, z);          // الموديلات دي متوسّطة، مش واقفة على رجلينها
  root.rotation.y = yaw;
  root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  parent.add(root);
  return root;
}
