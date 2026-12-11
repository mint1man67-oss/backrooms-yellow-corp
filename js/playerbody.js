// ------------------------------------------------------------------
// playerbody.js — جسم اللاعب.
// بيركّب موديل راجل ببدلة (CC0) على مكان اللاعب، و بيشغّل أنيميشن
// المشي و الجري حسب السرعة الحقيقية. الكاميرا لسه أول شخص زي ما هي.
// ------------------------------------------------------------------

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MODEL_PATH = 'assets/characters/humans/businessman_rigged_walk_run.glb';
import { EYE_HEIGHT, BODY_HEIGHT, BODY_BACK_OFFSET as BACK_OFFSET, BODY_FADE as FADE } from './config.js';
const WALK_REF = 4.2;       // سرعة المشي اللي الأنيميشن متظبط عليها
const RUN_REF = 6.9;        // سرعة الجري

export function attachPlayerBody(scene, player) {
  const group = new THREE.Group();      // الحاوية اللي بتتحرك مع اللاعب
  group.visible = false;                // تظهر بعد ما الموديل يتحمّل
  player.body = group;                  // مرجع سريع للاختبار
  scene.add(group);

  const state = {
    ready: false,
    group,
    player,
    update(dt) {
      if (!this.ready) return;
      const p = player;
      const yaw = p.yaw;

      // المكان: تحت الكاميرا بالظبط، و متزحزح لورا شوية
      group.position.set(
        p.pos.x + Math.sin(yaw) * BACK_OFFSET,
        p.pos.y - EYE_HEIGHT,
        p.pos.z + Math.cos(yaw) * BACK_OFFSET,
      );
      // الاتجاه: الموديل بيبص في عكس اتجاه الكاميرا
      group.rotation.y = yaw + Math.PI;

      // السرعة الحقيقية على الأرض
      const speed = Math.hypot(p.vel.x, p.vel.z);
      const running = speed > WALK_REF + 0.4;
      const k = Math.min(1, dt / FADE);

      // نخلط بين المشي و الجري بنعومة
      const wWalk = this.walk.getEffectiveWeight();
      const wRun = this.run.getEffectiveWeight();
      this.walk.setEffectiveWeight(wWalk + ((running ? 0 : 1) - wWalk) * k);
      this.run.setEffectiveWeight(wRun + ((running ? 1 : 0) - wRun) * k);

      // سرعة الأنيميشن تتبع سرعة الحركة، عشان الرجلين ما يزحلطوش
      this.walk.timeScale = speed < 0.15 ? 0 : speed / WALK_REF;
      this.run.timeScale = speed < 0.15 ? 0 : speed / RUN_REF;

      // و هو واقف: نرجّع وضعية المشي لأول فريم بدل ما يتجمّد في نص الخطوة
      if (speed < 0.15) {
        this.walk.time = THREE.MathUtils.damp(this.walk.time, 0, 8, dt);
        this.run.time = 0;
      }

      this.mixer.update(dt);
    },
  };

  new GLTFLoader().load(MODEL_PATH, (gltf) => {
    const model = gltf.scene;
    // نظبط الطول على ١٧٨ سم. الموديل متحرّك بالعظام، فبنقيس من عظمة
    // الراس لأوطى عظمة في القدم بدل ما نقيس الـ mesh (اللي بيطلع غلط).
    model.updateMatrixWorld(true);
    let headY = null, minY = Infinity;
    const v = new THREE.Vector3();
    model.traverse((o) => {
      if (!o.isBone) return;
      o.getWorldPosition(v);
      if (o.name === 'Head') headY = v.y;
      if (/Toe|Foot|Leg/.test(o.name)) minY = Math.min(minY, v.y);
    });
    if (headY === null || minY === Infinity) { headY = 1.7; minY = 0; }
    const raw = Math.max(0.2, headY - minY + 0.12);   // + سمك الجمجمة
    const s = BODY_HEIGHT / raw;
    model.scale.setScalar(s);
    model.position.y = -minY * s;
    console.log('playerbody: raw', raw.toFixed(2), 'scale', s.toFixed(3), 'minY', minY.toFixed(2));

    // الموديل بيتظلل باللمبة و الفلاش لايت زي باقي الأجسام
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
        o.frustumCulled = false;
      }
    });

    group.add(model);

    // أنيميشن: مشي و جري
    const mixer = new THREE.AnimationMixer(model);
    const clip = (name) => THREE.AnimationClip.findByName(gltf.animations, name);
    const walkClip = clip('walk');
    const runClip = clip('run');
    if (!walkClip || !runClip) {
      console.warn('playerbody: walk/run clip missing');
      return;
    }
    state.mixer = mixer;
    state.walk = mixer.clipAction(walkClip);
    state.run = mixer.clipAction(runClip);
    state.walk.play();
    state.run.play();
    state.walk.setEffectiveWeight(1);
    state.run.setEffectiveWeight(0);

    state.ready = true;
    group.visible = true;
  }, undefined, (e) => console.warn('playerbody: load failed', e));

  return state;
}
