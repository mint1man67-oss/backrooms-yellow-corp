// ------------------------------------------------------------------
// main.js — التشغيل، حلقة الرسم، و مراقب الجودة التلقائي.
//
// كل حاجة عن "اللي بيحصل" في game.js؛ الملف ده بس بيظبط الرسم و بيدوّر
// الفريمات.
// ------------------------------------------------------------------

import * as THREE from 'three';
import { World } from './world.js';
import { Player } from './player.js';
import { attachPlayerBody } from './playerbody.js';
import { AudioEngine } from './audio.js';
import { loadSave, store } from './save.js';
import { Game } from './game.js';
import { installTouch } from './touch.js';
import { installExtras } from './game-extras.js';
import { Net, makeRoomCode } from './net.js';
import { addWorker } from './chars.js';
import { t, applyI18n, setLang } from './strings.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createDistortionEffect } from './distortion.js';
import { createAudio3D } from './audio3d.js';

const $ = (id) => document.getElementById(id);
const TEXTURE_SETS = ['wallpaper', 'yellow', 'carpet', 'ceiling', 'concrete', 'tiles', 'linoleum', 'linoleum_brown', 'metal', 'water'];

let renderer, scene, camera, world, player, audio, game, clock;
let composer = null, distortion = null, spatial = null, playerBody = null;
let net = null;                       // الاتصال الجماعي (اختياري)
const remotePlayers = new Map();      // معرّف اللاعب -> { root, light }

async function loadTextures(onProgress) {
  const loader = new THREE.TextureLoader();
  const out = {};
  let done = 0;
  const total = TEXTURE_SETS.length * 3;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const loadOne = async (url, isColour) => {
    try {
      const tex = await loader.loadAsync(url);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = Math.min(4, maxAniso);
      tex.colorSpace = isColour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      return tex;
    } catch (e) {
      return null;
    } finally {
      done++;
      onProgress(done / total);
    }
  };

  for (const name of TEXTURE_SETS) {
    const base = `./assets/textures/${name}`;
    out[name] = {
      color: await loadOne(`${base}/color.jpg`, true),
      normal: await loadOne(`${base}/normal.jpg`, false),
      rough: name === 'water' ? null : await loadOne(`${base}/roughness.jpg`, false),
    };
  }
  return out;
}

function fatal(msg) {
  console.error(msg);
  $('fatal').classList.remove('hidden');
  $('fatalText').textContent = msg;
}

async function boot() {
  loadSave();
  setLang(store.lang);

  const canvas = $('scene');
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: store.quality !== 'low',
    powerPreference: 'low-power',
  });
  renderer.setPixelRatio(store.quality === 'low' ? 0.6 : Math.min(window.devicePixelRatio || 1, 1));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0b09);
  scene.fog = new THREE.FogExp2(0x9a8742, 0.05);

  camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.08, 90);
  camera.position.set(0.2, 1.72, 4.6);
  clock = new THREE.Clock();

  // تشويش قرب الوحوش، من موديول التأثيرات المشترك: باس زيادة واحد، و
  // بيعطّل نفسه لما مفيش حاجة في حدود ٢٥ متر
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new OutputPass());
  distortion = createDistortionEffect({ resolution: [window.innerWidth, window.innerHeight] });
  distortion.setReduceEffects(store.fx === 'off' ? 'off' : store.fx === 'reduced');
  composer.addPass(distortion.pass);

  // صوت مكاني من موديول التأثيرات: حلقة نفس واحدة لكل وحش، متوزّعة على
  // حسب مكانه الحقيقي، و مكتومة لو فيه حيطة بينكم
  try {
    spatial = createAudio3D(camera, {
      basePath: 'assets/audio/',
      panningModel: 'equalpower',   // رخيص على جهاز ضعيف
      masterVolume: 0.8,
      maxDistance: 45,
    });
    spatial.load({ breath: 'entity_breath_loop.ogg', hum: 'amb_hum_loop.ogg' });
  } catch (e) {
    console.warn('3D audio unavailable', e && e.message);
    spatial = null;
  }

  // شريط التحميل: النسبة الحقيقية + اسم المرحلة اللي بنحمّلها دلوقتي
  const setProgress = (p) => {
    $('loadBar').style.width = Math.round(p * 100) + '%';
    $('loadText').textContent = Math.round(p * 100) + '%';
  };
  const setStage = (key) => {
    const el = $('loadStage');
    if (el) { el.setAttribute('data-i18n', key); el.textContent = t(key); }
  };

  setStage('load.textures');
  const textures = await loadTextures(setProgress);
  setStage('load.world');
  setProgress(1);
  window.__textures = textures;

  audio = new AudioEngine();
  world = new World(scene, textures);
  player = new Player(camera, world, audio, scene);
  playerBody = attachPlayerBody(scene, player);

  game = new Game({ scene, camera, renderer, world, player, audio, textures });
  installTouch(game);
  window.__game = game;
  window.__player = player;
  window.__world = world;

  installExtras(Game);
  setStage('load.audio');
  await game.start();
  game.wireExtras();
  applyI18n();

  window.addEventListener('resize', onResize);
  window.addEventListener('error', (e) => fatal(e.message));
  window.addEventListener('unhandledrejection', (e) => fatal(String(e.reason)));

  wireNetUI();
  $('loading').classList.add('hidden');
  window.__ready = true;
  clock.getDelta();
  animate();
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) composer.setSize(window.innerWidth, window.innerHeight);
  if (distortion) distortion.setResolution(window.innerWidth, window.innerHeight);
}

// ---- auto quality: drop resolution when the frame rate sags ----
let fpsAcc = 0, fpsFrames = 0, slowTime = 0, currentRatio = null;
function watchFps(dt) {
  fpsAcc += dt;
  fpsFrames += 1;
  if (fpsAcc < 1) return;
  const fps = fpsFrames / fpsAcc;
  fpsAcc = 0;
  fpsFrames = 0;
  if (store.quality !== 'auto') return;
  const ratio = renderer.getPixelRatio();
  if (fps < 30) {
    slowTime += 1;
    if (slowTime >= 2) {
      slowTime = 0;
      if (ratio > 1) renderer.setPixelRatio(1);
      else if (ratio > 0.7) renderer.setPixelRatio(0.7);
      renderer.setSize(window.innerWidth, window.innerHeight);
    }
  } else {
    slowTime = 0;
  }
}

// ------------------------------------------------------------------
// الأونلاين: غرفة بكود. لو أي خطوة فشلت، اللعب الفردي بيفضل زي ما هو.
// ------------------------------------------------------------------
function netStatus(key, vars) {
  const el = document.getElementById('netStatus');
  if (!el) return;
  el.textContent = key ? t(key, vars) : '';
}

function ensureNet() {
  if (net) return net;
  net = new Net({
    onStatus: (s) => {
      if (s.state === 'error') netStatus('net.error');
      else if (s.state === 'open') netStatus(net && net.host ? 'net.hosting' : 'net.joining', { code: s.code || '' });
      else if (s.state === 'joined') netStatus('net.playing', { n: (s.count || 1) });
    },
    onRemote: (id, r) => {
      if (!r) {
        const a = remotePlayers.get(id);
        if (a) { scene.remove(a.root); scene.remove(a.light); remotePlayers.delete(id); }
        return;
      }
      spawnRemote(id);
    },
  });
  net.startBroadcast(() => {
    if (!game || !player) return null;
    if (game.state !== 'level') return { x: player.pos.x, z: player.pos.z, yaw: player.yaw, flash: player.flashOn, level: -1, cycle: game.cycle };
    return { x: player.pos.x, z: player.pos.z, yaw: player.yaw, flash: player.flashOn, level: game.levelIndex, cycle: game.cycle };
  });
  window.__net = net;
  return net;
}

/** جسم بسيط للاعب التاني: عامل بالبدلة + كشافه. */
async function spawnRemote(id) {
  if (remotePlayers.has(id)) return;
  const light = new THREE.SpotLight(0xfff2d0, 0, 26, 0.42, 0.45, 1.4);
  light.visible = false;
  const target = new THREE.Object3D();
  light.target = target;
  scene.add(light, target);
  const root = await addWorker(scene, 0, 0, 0, 'lowpoly');
  if (!root) { scene.remove(light, target); return; }
  remotePlayers.set(id, { root, light, target });
}

/** كل فريم: نحط اللاعبين التانيين في مكانهم. */
function updateRemotePlayers() {
  if (!net || !remotePlayers.size) return;
  for (const [id, avatar] of remotePlayers) {
    const r = net.remote.get(id);
    if (!r) continue;
    const sameLevel = game && game.state === 'level' && r.level === game.levelIndex && r.cycle === game.cycle;
    avatar.root.visible = sameLevel;
    avatar.light.visible = sameLevel && r.flash;
    if (!sameLevel) continue;
    avatar.root.position.x = r.x;
    avatar.root.position.z = r.z;
    avatar.root.rotation.y = r.yaw + Math.PI;
    avatar.light.position.set(r.x, 1.62, r.z);
    avatar.light.intensity = r.flash ? 22 : 0;
    avatar.target.position.set(
      r.x - Math.sin(r.yaw) * 8,
      1.62,
      r.z - Math.cos(r.yaw) * 8,
    );
  }
}

function wireNetUI() {
  const hostBtn = document.getElementById('hostBtn');
  const joinBtn = document.getElementById('joinBtn');
  const input = document.getElementById('roomInput');
  if (!hostBtn || !joinBtn) return;
  hostBtn.addEventListener('click', async () => {
    try {
      netStatus('net.joining', { code: '…' });
      const n = ensureNet();
      const code = await n.createRoom(makeRoomCode());
      if (input) input.value = code;
      netStatus('net.hosting', { code });
    } catch (e) { netStatus('net.error'); }
  });
  joinBtn.addEventListener('click', async () => {
    const code = (input && input.value || '').toUpperCase().trim();
    if (code.length < 3) { netStatus('net.error'); return; }
    try {
      netStatus('net.joining', { code });
      const n = ensureNet();
      await n.joinRoom(code);
    } catch (e) { netStatus('net.error'); }
  });
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  watchFps(dt);
  try {
    if (game) game.update(dt);
    if (playerBody) playerBody.update(dt);
    updateRemotePlayers();
    if (spatial && game) {
      try {
        spatial.setListener(camera);
        const onLevel = game.state === 'level';
        for (const m of game.monsters || []) {
          if (m.active && onLevel) {
            if (!m.__voice) m.__voice = spatial.playLoop('breath', m.pos, { volume: 0.4, occlusion: 0.4 });
            m.__voice.setPosition(m.pos);
            const blocked = world && world.lineOfSight ? !world.lineOfSight(m.pos.x, m.pos.z, camera.position.x, camera.position.z) : false;
            m.__voice.setOcclusion(blocked ? 0.7 : 0.15);
          } else if (m.__voice) {
            m.__voice.stop(0.3);
            m.__voice = null;
          }
        }
      } catch (e) { /* audio is never allowed to break the frame */ }
    }
    if (distortion && game) {
      const list = (game.monsters || []).filter((m) => m.active).map((m) => ({ position: m.pos, active: true }));
      distortion.update(dt, camera, list);
    }
    if (composer) composer.render(dt);
    else renderer.render(scene, camera);
  } catch (err) {
    fatal(err && err.message ? err.message : String(err));
  }
}

boot().catch((e) => fatal(e && e.message ? e.message : String(e)));
