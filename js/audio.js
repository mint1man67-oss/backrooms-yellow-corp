// ------------------------------------------------------------------
// audio.js — every sound in the game is SYNTHESISED here with the
// Web Audio API. No audio files, so nothing to download and no licence.
// If you want real recordings later, load them with an <audio> element
// or fetch + decodeAudioData, and play them instead of the nodes below.
// ------------------------------------------------------------------

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.noiseBuffer = null;
  }

  /** Must be called from a click/keypress (browsers block audio before that). */
  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();

    // ---- master chain -------------------------------------------------
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);

    // A 2 second block of white noise, reused by footsteps, buzz and growls.
    const len = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this._buildHum();
    this._buildAmbience();
    this._buildEntityLayer();
    this.ready = true;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  // --- fluorescent light hum (two detuned tones + high buzz) -----------
  _buildHum() {
    const g = this.ctx.createGain();
    g.gain.value = 0.055;
    g.connect(this.master);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    lp.connect(g);

    [59, 118, 177].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = i === 0 ? 'sine' : 'sawtooth';
      o.frequency.value = f + Math.random() * 0.6; // slight detune = "uncomfortable"
      const og = this.ctx.createGain();
      og.gain.value = i === 0 ? 0.9 : 0.22;
      o.connect(og).connect(lp);
      o.start();
    });

    // thin electrical buzz on top
    const buzz = this.ctx.createBufferSource();
    buzz.buffer = this.noiseBuffer;
    buzz.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3400;
    bp.Q.value = 6;
    const bg = this.ctx.createGain();
    bg.gain.value = 0.012;
    buzz.connect(bp).connect(bg).connect(this.master);
    buzz.start();

    this.humGain = g;
  }

  // --- low room tone / air --------------------------------------------
  _buildAmbience() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 240;

    const g = this.ctx.createGain();
    g.gain.value = 0.075;

    // slow wobble so it never feels static
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.03;
    lfo.connect(lfoGain).connect(g.gain);
    lfo.start();

    src.connect(lp).connect(g).connect(this.master);
    src.start();
    this.ambienceGain = g;
  }

  // --- the entity: a growl that gets louder as it gets closer ---------
  _buildEntityLayer() {
    const g = this.ctx.createGain();
    g.gain.value = 0;              // silent until the entity is near
    g.connect(this.master);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    lp.connect(g);

    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 42;

    // slow pitch drift makes it sound like breathing
    const drift = this.ctx.createOscillator();
    drift.frequency.value = 0.17;
    const driftAmt = this.ctx.createGain();
    driftAmt.gain.value = 7;
    drift.connect(driftAmt).connect(o.frequency);
    drift.start();

    const og = this.ctx.createGain();
    og.gain.value = 0.5;
    o.connect(og).connect(lp);
    o.start();

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;
    const nbp = this.ctx.createBiquadFilter();
    nbp.type = 'bandpass';
    nbp.frequency.value = 260;
    nbp.Q.value = 1.2;
    const ng = this.ctx.createGain();
    ng.gain.value = 0.6;
    noise.connect(nbp).connect(ng).connect(g);
    noise.start();

    this.entityGain = g;
    this.entityOsc = o;
  }

  /** 0 = far away, 1 = right behind you. */
  setEntityProximity(t) {
    if (!this.ready) return;
    const v = Math.max(0, Math.min(1, t));
    this.entityGain.gain.setTargetAtTime(v * 0.33, this.ctx.currentTime, 0.25);
    this.entityOsc.frequency.setTargetAtTime(42 + v * 26, this.ctx.currentTime, 0.5);
  }

  /**
   * One footstep. `hard` = sprinting (louder), `wet` = standing in water
   * (adds a splash on top of the carpet thump).
   */
  footstep(hard = false, wet = false) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 0.8 + Math.random() * 0.5;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = (wet ? 1100 : hard ? 700 : 480) + Math.random() * 260;
    bp.Q.value = wet ? 0.6 : 0.9;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = wet ? 4200 : 1400;

    const g = this.ctx.createGain();
    const peak = wet ? 0.2 : hard ? 0.24 : 0.14;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);

    src.connect(bp).connect(lp).connect(g).connect(this.master);
    src.start(t, Math.random() * 1.5, 0.22);
  }

  /** Thump of the creature's own steps, quieter when it is far away. */
  entityStep(distance = 10) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.18);
    const g = this.ctx.createGain();
    const vol = Math.max(0.02, 0.3 * (1 - Math.min(distance, 24) / 24));
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.3);
  }

  /** The moment it catches you. */
  scare() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800, t);
    bp.frequency.exponentialRampToValueAtTime(180, t + 1.1);
    bp.Q.value = 1.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t);

    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(320, t);
    o.frequency.exponentialRampToValueAtTime(32, t + 1.2);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.32, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
    o.connect(og).connect(this.master);
    o.start(t);
    o.stop(t + 1.4);
  }

  /** Called when a light flickers off nearby: a short electric tick. */
  flicker() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2500;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    src.connect(hp).connect(g).connect(this.master);
    src.start(t, Math.random(), 0.09);
  }

  /**
   * Each level has its own theme; this changes the room tone so a flooded
   * level does not sound like a garage. Called on every level change.
   */
  setTheme(theme) {
    if (!this.ready || !theme) return;
    const hum = theme.hum || 100;
    const target = 0.05 + (theme.ambient ? theme.ambient.intensity : 1) * 0.03;
    this.ambienceGain.gain.setTargetAtTime(Math.min(0.16, target), this.ctx.currentTime, 0.6);
    this.humGain.gain.setTargetAtTime(0.035 + hum * 0.0002, this.ctx.currentTime, 0.6);
  }

  setMuted(m) {
    this.muted = m;
    if (this.ready) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
  }
}
