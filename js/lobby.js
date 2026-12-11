// ------------------------------------------------------------------
// lobby.js — the waiting room between levels.
//
// A small clean office with a locked door, a desk, a vending machine and
// your own reflection standing in the middle: suit colour, hat, name tag.
// The door only opens when the player hits READY.
// ------------------------------------------------------------------

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addWorker } from './chars.js';

const PROPS = {
  desk: 'assets/models/props/liminal-spaces-kit-empty-desk-0b98073d.glb',
  cabinet: 'assets/models/props/liminal-spaces-kit-filing-cabinet-c216e472.glb',
  vending: 'assets/models/props/liminal-spaces-kit-dark-vending-machine-3fc7e8f5.glb',
  sign: 'assets/models/props/liminal-spaces-kit-exit-sign-6c2e0da2.glb',
  door: 'assets/models/props/liminal-spaces-kit-doorway-door-fad0eb36.glb',
  troffer: 'assets/models/props/liminal-spaces-kit-fluorescent-troffer-3bc45981.glb',
};

export class Lobby {
  constructor(scene, textures, audio) {
    this.scene = scene;
    this.textures = textures;
    this.audio = audio;
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    this.built = false;
    this.doorOpen = 0;
    this.t = 0;
    this.avatar = null;
    this.props = {};
  }

  async loadProps() {
    const loader = new GLTFLoader();
    const entries = Object.entries(PROPS);
    await Promise.all(entries.map(async ([key, url]) => {
      try {
        const gltf = await loader.loadAsync(url);
        this.props[key] = gltf.scene;
      } catch (e) {
        console.warn('[lobby] prop failed', key, e.message);
        this.props[key] = null;
      }
    }));
  }

  _material(texName, color, repeat = 4) {
    const set = this.textures[texName] || {};
    const map = set.color ? set.color.clone() : null;
    if (map) {
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(repeat, repeat);
      map.needsUpdate = true;
    }
    return new THREE.MeshStandardMaterial({
      map,
      color,
      roughness: 0.85,
      metalness: 0.05,
    });
  }

  build(cos) {
    if (this.built) return;
    this.built = true;
    const g = this.group;

    // floor / ceiling / walls: 14 x 14 room, door on the -Z wall
    const floorMat = this._material('carpet', 0x9a8f74, 6);
    const wallMat = this._material('wallpaper', 0xd7c68a, 4);
    const ceilMat = this._material('ceiling', 0xe4e0cf, 4);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat);
    floor.rotation.x = -Math.PI / 2;
    g.add(floor);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = 3;
    g.add(ceil);

    const wallGeo = new THREE.PlaneGeometry(14, 3);
    const mkWall = (rotY, x, z) => {
      const m = new THREE.Mesh(wallGeo, wallMat);
      m.rotation.y = rotY;
      m.position.set(x, 1.5, z);
      g.add(m);
    };
    mkWall(0, 0, -7);
    mkWall(Math.PI, 0, 7);
    mkWall(Math.PI / 2, -7, 0);
    mkWall(-Math.PI / 2, 7, 0);

    // the door: a dark slab that slides up
    this.door = new THREE.Group();
    const slabMat = new THREE.MeshStandardMaterial({ color: 0x3a3f35, roughness: 0.7, metalness: 0.3 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.6, 0.18), slabMat);
    slab.position.y = 1.3;
    this.door.add(slab);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x24261f, roughness: 0.8 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.9, 0.12), frameMat);
    frame.position.set(0, 1.45, -0.1);
    this.door.add(frame);
    this.door.position.set(0, 0, -6.85);
    g.add(this.door);

    // props
    const place = (key, x, y, z, rotY = 0, scale = 1) => {
      const src = this.props[key];
      if (!src) return null;
      const m = src.clone(true);
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      m.scale.setScalar(scale);
      m.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
      g.add(m);
      return m;
    };
    place('desk', -3.2, 0, -1.5, Math.PI * 0.15);
    place('cabinet', 4.6, 0, -4.2, -Math.PI * 0.1);
    place('vending', 5.4, 0, 1.2, -Math.PI * 0.35);
    place('sign', 0, 2.55, -6.7);
    place('troffer', 0, 2.96, -2.2, 0, 1);
    place('troffer', 0, 2.96, 2.2, 0, 1);

    // lights
    const amb = new THREE.AmbientLight(0xfff4d0, 0.5);
    g.add(amb);
    const key = new THREE.PointLight(0xfff0c0, 3.4, 16, 2);
    key.position.set(0, 2.7, -1);
    g.add(key);
    const rim = new THREE.PointLight(0xa8d0ff, 1.4, 12, 2);
    rim.position.set(4, 2.4, 4);
    g.add(rim);

    this.avatar = this._buildAvatar(cos);
    this.avatar.position.set(2.15, 0, 1.05);
    this.avatar.rotation.y = -0.55;
    g.add(this.avatar);
    // two of the company's workers waiting with you
    addWorker(g, -1.3, 2.3, 2.7);
    addWorker(g, -2.5, 1.2, 1.5, 'lowpoly');
    const workLight = new THREE.PointLight(0xfff6dc, 1.1, 7, 2);
    workLight.position.set(-1.6, 2.3, 2.6);
    g.add(workLight);
    // a small fill light so the employee is not a black shape
    const fill = new THREE.PointLight(0xfff2cf, 1.6, 9, 2);
    fill.position.set(2.15, 2.55, 2.3);
    g.add(fill);
  }

  _buildAvatar(cos) {
    const a = new THREE.Group();
    const suitMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(cos.suit || '#3a4a63'), roughness: 0.8 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc9a184, roughness: 0.9 });
    const box = (w, h, d, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      a.add(m);
      return m;
    };
    box(0.52, 0.62, 0.3, 0, 1.18, 0, suitMat);            // torso
    box(0.34, 0.34, 0.3, 0, 1.66, 0, skinMat);            // head
    box(0.14, 0.6, 0.14, -0.34, 1.15, 0, suitMat);        // arms
    box(0.14, 0.6, 0.14, 0.34, 1.15, 0, suitMat);
    box(0.17, 0.85, 0.17, -0.13, 0.43, 0, suitMat);       // legs
    box(0.17, 0.85, 0.17, 0.13, 0.43, 0, suitMat);
    // name tag
    const tag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.01), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }));
    tag.position.set(0.16, 1.34, 0.16);
    a.add(tag);
    // flashlight in hand
    const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.22, 8), new THREE.MeshStandardMaterial({ color: 0x222222 }));
    torch.position.set(0.36, 0.85, 0.06);
    torch.rotation.x = Math.PI / 2;
    a.add(torch);
    const beam = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(cos.flash || '#ffe9a8') }));
    beam.position.set(0.36, 0.85, 0.18);
    a.add(beam);

    this.hatGroup = new THREE.Group();
    this.hatGroup.position.set(0, 1.83, 0);
    a.add(this.hatGroup);
    this._setHat(cos.hat || 'none');
    return a;
  }

  _setHat(hat) {
    if (!this.hatGroup) return;
    while (this.hatGroup.children.length) this.hatGroup.remove(this.hatGroup.children[0]);
    const mat = new THREE.MeshStandardMaterial({ color: 0x2b3d55, roughness: 0.8 });
    const add = (w, h, d, y) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.y = y;
      this.hatGroup.add(m);
    };
    if (hat === 'cap') { add(0.36, 0.1, 0.36, 0.05); add(0.3, 0.03, 0.22, 0.0); }
    else if (hat === 'helmet') { add(0.4, 0.18, 0.4, 0.07); }
    else if (hat === 'party') {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 10), new THREE.MeshStandardMaterial({ color: 0xe35b8a, roughness: 0.6 }));
      cone.position.y = 0.2;
      this.hatGroup.add(cone);
    }
  }

  setCosmetics(cos) {
    if (!this.built) return;
    // rebuild the avatar cheaply: swap the suit colour and the hat
    this.avatar.traverse((o) => {
      if (o.isMesh && o.material && o.material.color && o.geometry.parameters && o.geometry.parameters.height === 0.62) {
        o.material.color.set(cos.suit);
      }
    });
    this._setHat(cos.hat);
  }

  show(cos) {
    this.build(cos);
    this.group.visible = true;
    this.doorOpen = 0;
    this.door.position.y = 0;
    this.t = 0;
    this.setCosmetics(cos);
  }

  hide() {
    this.group.visible = false;
  }

  /** Slide the door up; returns true once it is fully open. */
  openDoor(dt) {
    this.doorOpen = Math.min(1, this.doorOpen + dt * 1.1);
    this.door.position.y = this.doorOpen * 2.9;
    return this.doorOpen >= 1;
  }

  update(dt) {
    if (!this.group.visible) return;
    this.t += dt;
    // slow drift so the room feels alive behind the UI
    if (this.avatar) this.avatar.rotation.y = 0.5 + Math.sin(this.t * 0.35) * 0.06;
  }
}
