// ------------------------------------------------------------------
// player.js — first person controller.
// WASD move, mouse look (Pointer Lock), Shift sprint, F flashlight.
// Collision is a circle pushed out of the wall boxes by world.resolve().
// ------------------------------------------------------------------

import * as THREE from 'three';
import { CELL } from './levels/common.js';

const EYE_HEIGHT = 1.62;   // camera height above the floor
const WALK_SPEED = 4.2;    // metres per second
const RUN_SPEED = 6.9;
const ACCEL = 14;          // how quickly we reach full speed
const RADIUS = 0.34;       // how wide the player is
const SENSITIVITY = 0.0021;

export class Player {
  constructor(camera, world, audio, scene) {
    this.camera = camera;
    this.world = world;
    this.audio = audio;
    this.scene = scene;

    this.pos = new THREE.Vector3(CELL * 1.5, EYE_HEIGHT, CELL * 1.5);
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.bob = 0;
    this.stamina = 100;
    this.staminaCooldown = 0;
    this.walked = 0;
    this.stepAccum = 0;
    this.locked = false;
    this.enabled = false;
    this.speedScale = 1;      // < 1 when walking through water
    this.inWater = false;
    this.keys = Object.create(null);
    this.touchMove = null;      // {f, s} from the on-screen stick, -1..1
    this.touchSprint = false;   // stick pushed to the edge
    this.sensitivity = 1;   // scaled by the settings slider
    this._onStep = null;

    // ---- flashlight ----
    this.flashlight = new THREE.SpotLight(0xfff2d0, 0, 26, 0.42, 0.45, 1.4);
    this.flashlight.visible = false;
    this.flashTarget = new THREE.Object3D();
    scene.add(this.flashlight, this.flashTarget);
    this.flashlight.target = this.flashTarget;
    this.flashOn = false;

    // a very faint light around the player: eyes adjusting to the dark
    this.fillLight = new THREE.PointLight(0xffeccc, 2.4, 8, 2);
    scene.add(this.fillLight);

    this._bindInput();
  }

  _bindInput() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (e.code === 'Space') e.preventDefault();
      if (e.code === 'KeyF') this.toggleFlashlight();
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = Object.create(null); });

    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      const k = SENSITIVITY * (this.sensitivity || 1);
      this.yaw -= e.movementX * k;
      this.pitch -= e.movementY * k;
      const lim = Math.PI / 2 - 0.06;
      this.pitch = Math.max(-lim, Math.min(lim, this.pitch));
    });
  }

  onStep(fn) { this._onStep = fn; }

  toggleFlashlight() {
    this.setFlashlight(!this.flashOn);
  }

  setFlashlight(on) {
    this.flashOn = !!on;
    this.flashlight.visible = this.flashOn;
    this.flashlight.intensity = this.flashOn ? 26 : 0;
  }

  reset(spawnWorld) {
    this.pos.set(spawnWorld.x, EYE_HEIGHT, spawnWorld.z);
    this.vel.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.stamina = 100;
    this.walked = 0;
    this.stepAccum = 0;
    this.speedScale = 1;
    this.inWater = false;
    this.syncCamera();
  }

  get isSprinting() {
    return !!(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touchSprint);
  }

  update(dt) {
    if (!this.enabled) { this._updateFlashlight(); return; }
    dt = Math.min(dt, 0.05); // never let a long frame teleport the player

    // ---- direction from WASD, relative to where we are looking ----
    let f = 0, s = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) f += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) f -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) s += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) s -= 1;

    // ---- on-screen stick (phones): same axes as WASD ----
    if (this.touchMove) {
      f += this.touchMove.f;
      s += this.touchMove.s;
    }

    const moving = Math.abs(f) > 0.02 || Math.abs(s) > 0.02;
    const wantSprint = this.isSprinting && moving && this.stamina > 2;

    // ---- stamina ----
    if (wantSprint) {
      this.stamina = Math.max(0, this.stamina - 24 * dt);
      this.staminaCooldown = 1.2;
    } else {
      this.staminaCooldown = Math.max(0, this.staminaCooldown - dt);
      if (this.staminaCooldown === 0) this.stamina = Math.min(100, this.stamina + 15 * dt);
    }

    const speed = (wantSprint ? RUN_SPEED : WALK_SPEED) * this.speedScale;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const wishX = (-sin * f + cos * s) * speed;
    const wishZ = (-cos * f - sin * s) * speed;

    const k = 1 - Math.exp(-ACCEL * dt);
    this.vel.x += (wishX - this.vel.x) * k;
    this.vel.z += (wishZ - this.vel.z) * k;

    const prevX = this.pos.x, prevZ = this.pos.z;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.world.resolve(this.pos, RADIUS);

    const dx = this.pos.x - prevX, dz = this.pos.z - prevZ;
    const dist = Math.hypot(dx, dz);
    this.walked += dist;

    // ---- footsteps ----
    if (dist > 0.0001) {
      this.stepAccum += dist;
      const stride = wantSprint ? 1.55 : 1.9;
      if (this.stepAccum >= stride) {
        this.stepAccum = 0;
        if (this.audio) this.audio.footstep(wantSprint, this.inWater);
        if (this._onStep) this._onStep(wantSprint);
      }
      this.bob += dist * (wantSprint ? 3.4 : 2.9);
    }

    this.syncCamera();
    this._updateFlashlight();
  }

  _updateFlashlight() {
    this.fillLight.position.copy(this.camera.position);
    if (!this.flashOn) return;
    this.flashlight.position.copy(this.camera.position);
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    this.flashTarget.position.copy(this.camera.position).addScaledVector(dir, 6);
    this.flashTarget.updateMatrixWorld();
  }

  syncCamera() {
    const bobY = Math.sin(this.bob) * 0.045;
    this.camera.position.set(this.pos.x, EYE_HEIGHT + bobY, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, Math.cos(this.bob * 0.5) * 0.008, 'YXZ');
  }
}
