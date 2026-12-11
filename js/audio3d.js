/**
 * audio3d.js — positional 3D audio for a Three.js backrooms game.
 * Web Audio API only. No dependencies, no build step, ES module.
 *
 *   import { createAudio3D } from './audio3d.js';
 *   const audio = createAudio3D(camera, { basePath: './audio/' });
 *   await audio.load({ footstep: ['step1.wav','step2.wav'], growl: 'growl.wav' });
 *   const h = audio.play('growl', monster.position, { occlusion: 0.8 });
 *   audio.setListener(camera);   // every frame
 *   audio.stop(h, 0.3);
 *
 * Built-in synthesized fallbacks exist for: footstep, growl, door, alarm,
 * so the module makes sound even before any asset is loaded.
 */

const DEFAULT_SYNTHS = ['footstep', 'growl', 'door', 'alarm'];

export function createAudio3D(camera, options = {}) {
  const opts = {
    basePath: '',
    masterVolume: 0.9,
    refDistance: 1.6,       // distance at which volume starts dropping
    rolloffFactor: 1.4,
    maxDistance: 80,
    panningModel: 'HRTF',   // 'equalpower' is cheaper on weak hardware
    autoUnlock: true,       // resume the context on the first user gesture
    occlusionCutoff: 520,   // low-pass cutoff (Hz) at occlusion = 1
    compressor: true,
    ...options,
  };

  let ctx = null;
  let master = null;
  let compressor = null;
  let unlocked = false;
  let masterVolume = opts.masterVolume;

  const buffers = new Map();   // name -> AudioBuffer (or AudioBuffer[])
  const pending = new Set();   // handles waiting for a user gesture
  const active = new Set();    // live handles
  const unlockCbs = new Set();
  let handleSeq = 0;

  // ---------------------------------------------------------------- context
  function ensureContext() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { console.warn('[audio3d] Web Audio API not available'); return null; }
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = masterVolume;
    if (opts.compressor) {
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.knee.value = 24;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.2;
      master.connect(compressor);
      compressor.connect(ctx.destination);
    } else {
      master.connect(ctx.destination);
    }
    if (camera) setListener(camera);
    return ctx;
  }

  // --------------------------------------------------------------- unlocking
  function unlock() {
    const c = ensureContext();
    if (!c) return Promise.resolve(false);
    const done = () => {
      if (unlocked) return true;
      unlocked = c.state === 'running';
      if (!unlocked) return false;
      for (const cb of unlockCbs) { try { cb(); } catch (e) { console.error(e); } }
      unlockCbs.clear();
      for (const h of Array.from(pending)) start(h);
      return true;
    };
    if (c.state === 'running') return Promise.resolve(done());
    return c.resume().then(done).catch(() => false);
  }

  if (opts.autoUnlock && typeof window !== 'undefined') {
    const kick = () => { unlock(); };
    ['pointerdown', 'touchstart', 'keydown', 'mousedown'].forEach((ev) =>
      window.addEventListener(ev, kick, { passive: true })
    );
  }

  // --------------------------------------------------------------- listener
  const _pos = { x: 0, y: 0, z: 0 };
  const _fwd = { x: 0, y: 0, z: -1 };
  const _up = { x: 0, y: 1, z: 0 };

  function setListener(cam) {
    if (!cam) return;
    const c = ensureContext();
    if (!c) return;
    cam.updateMatrixWorld();
    const m = cam.matrixWorld.elements;
    // world position from the matrix (cheap, no Vector3 allocation)
    _pos.x = m[12]; _pos.y = m[13]; _pos.z = m[14];
    // camera looks down -Z; matrix columns are the world basis vectors
    _fwd.x = -m[8]; _fwd.y = -m[9]; _fwd.z = -m[10];
    _up.x = m[4]; _up.y = m[5]; _up.z = m[6];
    const l = c.listener;
    if (l.positionX) {
      const t = c.currentTime;
      l.positionX.setTargetAtTime(_pos.x, t, 0.02);
      l.positionY.setTargetAtTime(_pos.y, t, 0.02);
      l.positionZ.setTargetAtTime(_pos.z, t, 0.02);
      l.forwardX.setTargetAtTime(_fwd.x, t, 0.02);
      l.forwardY.setTargetAtTime(_fwd.y, t, 0.02);
      l.forwardZ.setTargetAtTime(_fwd.z, t, 0.02);
      l.upX.setTargetAtTime(_up.x, t, 0.02);
      l.upY.setTargetAtTime(_up.y, t, 0.02);
      l.upZ.setTargetAtTime(_up.z, t, 0.02);
    } else { // Safari < 14.1
      l.setPosition(_pos.x, _pos.y, _pos.z);
      l.setOrientation(_fwd.x, _fwd.y, _fwd.z, _up.x, _up.y, _up.z);
    }
  }

  // ---------------------------------------------------------------- buffers
  /** Register a decoded AudioBuffer (or an array of them for random variants). */
  function registerBuffer(name, buffer) {
    if (!buffer) return;
    buffers.set(name, buffer);
  }

  /** load({ growl: 'growl.wav', footstep: ['a.wav','b.wav'] }, { basePath }) */
  async function load(map, loadOpts = {}) {
    const base = loadOpts.basePath !== undefined ? loadOpts.basePath : opts.basePath;
    const c = ensureContext();
    if (!c) return {};
    const report = {};
    const jobs = [];
    for (const name of Object.keys(map || {})) {
      const entry = map[name];
      const list = Array.isArray(entry) ? entry : [entry];
      const url = (u) => (/^(https?:|data:|blob:|\/)/.test(u) ? u : base + u);
      jobs.push(
        Promise.all(list.map((u) =>
          fetch(url(u)).then((r) => {
            if (!r.ok) throw new Error(r.status + ' ' + u);
            return r.arrayBuffer();
          }).then((ab) => c.decodeAudioData(ab))
        )).then((bufs) => {
          buffers.set(name, Array.isArray(entry) ? bufs : bufs[0]);
          report[name] = 'loaded';
        }).catch((err) => {
          report[name] = 'failed: ' + err.message;
          console.warn('[audio3d] could not load', name, err);
        })
      );
    }
    await Promise.all(jobs);
    return report;
  }

  function pickBuffer(name) {
    const b = buffers.get(name);
    if (Array.isArray(b)) return b[(Math.random() * b.length) | 0];
    return b || null;
  }

  // ------------------------------------------------------ synthesized fallbacks
  function synthBuffer(name) {
    const c = ensureContext();
    if (!c) return null;
    const sr = c.sampleRate;
    const make = (seconds, fill) => {
      const len = Math.max(1, Math.floor(seconds * sr));
      const buf = c.createBuffer(1, len, sr);
      fill(buf.getChannelData(0), sr, len);
      return buf;
    };
    const noise = () => Math.random() * 2 - 1;

    if (name === 'footstep') {
      return make(0.22, (d, sr, n) => {
        let lp = 0;
        for (let i = 0; i < n; i++) {
          const t = i / sr;
          const env = Math.exp(-t * 26);
          lp += (noise() - lp) * 0.22;          // soft carpet thud
          const thump = Math.sin(2 * Math.PI * 62 * t) * Math.exp(-t * 18) * 0.5;
          d[i] = (lp * 0.9 + thump) * env * 0.7;
        }
      });
    }
    if (name === 'growl') {
      return make(1.8, (d, sr, n) => {
        const f0 = 52;
        for (let i = 0; i < n; i++) {
          const t = i / sr;
          const vib = 1 + 0.03 * Math.sin(2 * Math.PI * 5.5 * t) + 0.015 * Math.sin(2 * Math.PI * 0.7 * t);
          let s = 0;
          for (let k = 1; k <= 7; k++) s += Math.sin(2 * Math.PI * f0 * k * vib * t) / k;
          s = s * 0.5 + noise() * 0.35;
          // slow "breathing" amplitude so the loop has movement
          const amp = 0.55 + 0.45 * Math.sin(2 * Math.PI * 0.55 * t);
          const edge = Math.min(1, t / 0.02, (n / sr - t) / 0.02); // no loop click
          d[i] = Math.tanh(s * 1.4) * amp * 0.5 * edge;
        }
      });
    }
    if (name === 'door') {
      return make(1.4, (d, sr, n) => {
        let ph = 0;
        for (let i = 0; i < n; i++) {
          const t = i / sr;
          const f = 380 * Math.exp(-t * 1.6) + 110;     // creak sweep down
          ph += (2 * Math.PI * f) / sr;
          const body = Math.sin(ph) * 0.5 + Math.sin(ph * 2.01) * 0.2;
          const grit = noise() * 0.25 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 23 * t));
          const env = Math.min(1, t / 0.05) * Math.exp(-t * 1.1);
          d[i] = (body + grit) * env * 0.5;
        }
      });
    }
    if (name === 'alarm') {
      return make(0.9, (d, sr, n) => {
        for (let i = 0; i < n; i++) {
          const t = i / sr;
          const on = (t % 0.45) < 0.28 ? 1 : 0;
          const f = 880 * (1 + 0.25 * Math.sin(2 * Math.PI * 6 * t));
          const sq = Math.sign(Math.sin(2 * Math.PI * f * t));
          const env = on * Math.min(1, t / 0.01) * Math.min(1, (n / sr - t) / 0.02);
          d[i] = sq * 0.22 * env;
        }
      });
    }
    return null;
  }

  function getBuffer(name) {
    const b = pickBuffer(name);
    if (b) return b;
    if (DEFAULT_SYNTHS.indexOf(name) !== -1) {
      const s = synthBuffer(name);
      if (s) { buffers.set(name, s); return s; }   // cache it
    }
    return null;
  }

  // ------------------------------------------------------------------ voices
  function makeHandle(name, position, o) {
    const handle = {
      id: ++handleSeq,
      name,
      loop: !!o.loop,
      started: false,
      ended: false,
      pending: true,
      position: { x: 0, y: 0, z: 0 },
      occlusion: clamp01(o.occlusion || 0),
      volume: o.volume === undefined ? 1 : o.volume,
      rate: o.rate === undefined ? 1 : o.rate,
      // filled in by start()
      source: null, gain: null, filter: null, panner: null,
      setPosition(v) { setPos(this, v); return this; },
      setOcclusion(x) { this.occlusion = clamp01(x); if (this.filter) applyOcclusion(this, 0.05); return this; },
      setVolume(v) { this.volume = v; if (this.gain) this.gain.gain.setTargetAtTime(v, ctx.currentTime, 0.03); return this; },
      setRate(r) { this.rate = r; if (this.source) this.source.playbackRate.setTargetAtTime(r, ctx.currentTime, 0.03); return this; },
      stop(fade) { stopHandle(this, fade); },
    };
    setPos(handle, position);
    return handle;
  }

  function setPos(handle, v) {
    if (!v) return;
    handle.position.x = v.x; handle.position.y = v.y; handle.position.z = v.z;
    if (handle.panner && ctx) {
      const t = ctx.currentTime;
      if (handle.panner.positionX) {
        handle.panner.positionX.setTargetAtTime(v.x, t, 0.02);
        handle.panner.positionY.setTargetAtTime(v.y, t, 0.02);
        handle.panner.positionZ.setTargetAtTime(v.z, t, 0.02);
      } else {
        handle.panner.setPosition(v.x, v.y, v.z);
      }
    }
  }

  function applyOcclusion(handle, tc) {
    if (!handle.filter || !ctx) return;
    const f = opts.occlusionCutoff + (20000 - opts.occlusionCutoff) * Math.pow(1 - handle.occlusion, 2);
    handle.filter.frequency.setTargetAtTime(Math.min(20000, f), ctx.currentTime, tc || 0.08);
    // a wall also eats some level, on top of distance falloff
    handle.gain.gain.setTargetAtTime(handle.volume * (1 - 0.35 * handle.occlusion), ctx.currentTime, tc || 0.08);
  }

  function start(handle) {
    if (handle.started || handle.ended) return;
    const c = ensureContext();
    if (!c) return;
    if (!unlocked) { pending.add(handle); return; }
    const buffer = getBuffer(handle.name);
    if (!buffer) { console.warn('[audio3d] no sound named', handle.name); handle.ended = true; return; }

    const o = handle._opts;
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.loop = handle.loop;
    src.playbackRate.value = handle.rate;

    const gain = c.createGain();
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.6;
    const panner = c.createPanner();
    panner.panningModel = o.panningModel || opts.panningModel;
    panner.distanceModel = 'inverse';
    panner.refDistance = o.refDistance || opts.refDistance;
    panner.rolloffFactor = o.rolloffFactor || opts.rolloffFactor;
    panner.maxDistance = o.maxDistance || opts.maxDistance;
    panner.coneInnerAngle = 360;

    src.connect(gain);
    gain.connect(filter);
    filter.connect(panner);
    panner.connect(master);

    handle.source = src; handle.gain = gain; handle.filter = filter; handle.panner = panner;
    setPos(handle, handle.position);
    gain.gain.value = handle.volume * (1 - 0.35 * handle.occlusion);
    applyOcclusion(handle, 0.01);

    if (o.fadeIn > 0) {
      gain.gain.value = 0;
      gain.gain.linearRampToValueAtTime(handle.volume * (1 - 0.35 * handle.occlusion), c.currentTime + o.fadeIn);
    }

    src.onended = () => {
      if (!handle.loop) cleanup(handle);
    };
    src.start(c.currentTime + (o.delay || 0));
    handle.started = true;
    handle.pending = false;
    pending.delete(handle);
    active.add(handle);
    if (o.onEnded) handle.onEnded = o.onEnded;
  }

  function cleanup(handle) {
    if (handle.ended) return;
    handle.ended = true;
    active.delete(handle);
    pending.delete(handle);
    try { if (handle.source) handle.source.disconnect(); } catch (e) {}
    try { if (handle.gain) handle.gain.disconnect(); } catch (e) {}
    try { if (handle.filter) handle.filter.disconnect(); } catch (e) {}
    try { if (handle.panner) handle.panner.disconnect(); } catch (e) {}
    if (handle.onEnded) { const cb = handle.onEnded; handle.onEnded = null; cb(); }
  }

  function stopHandle(handle, fade = 0.08) {
    if (!handle || handle.ended) return;
    pending.delete(handle);
    if (!handle.started) { cleanup(handle); return; }
    const t = ctx.currentTime;
    const g = handle.gain.gain;
    try {
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(0.0001, t + Math.max(0.01, fade));
      handle.source.stop(t + Math.max(0.01, fade) + 0.02);
    } catch (e) { cleanup(handle); return; }
    active.delete(handle);
    setTimeout(() => cleanup(handle), (fade + 0.1) * 1000);
  }

  // ------------------------------------------------------------------ public
  function play(name, position, playOpts = {}) {
    const h = makeHandle(name, position, playOpts);
    h._opts = playOpts;
    start(h);
    return h;
  }

  function playLoop(name, position, playOpts = {}) {
    return play(name, position, { ...playOpts, loop: true });
  }

  function stop(handle, fade = 0.1) { stopHandle(handle, fade); }

  function stopAll(fade = 0.1) {
    for (const h of Array.from(active)) stopHandle(h, fade);
    for (const h of Array.from(pending)) cleanup(h);
  }

  function setMasterVolume(v) {
    masterVolume = Math.max(0, Math.min(1, v));
    if (master) master.gain.setTargetAtTime(masterVolume, ctx.currentTime, 0.03);
  }

  function dispose() {
    stopAll(0);
    if (ctx) { try { ctx.close(); } catch (e) {} }
    ctx = null; master = null; compressor = null;
    buffers.clear(); pending.clear(); active.clear(); unlockCbs.clear();
  }

  return {
    get context() { return ctx; },
    get state() { return ctx ? ctx.state : 'uninitialized'; },
    get locked() { return !unlocked; },
    get activeCount() { return active.size; },
    get master() { return master; },   // for analysers / metering
    get unlockCbs() { return unlockCbs; },
    unlock,
    onUnlock(cb) { if (unlocked) { cb(); return () => {}; } unlockCbs.add(cb); return () => unlockCbs.delete(cb); },
    setListener,
    load,
    registerBuffer,
    play,
    playLoop,
    stop,
    stopAll,
    setMasterVolume,
    dispose,
  };
}

function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

export default createAudio3D;
