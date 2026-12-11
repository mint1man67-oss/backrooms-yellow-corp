// ------------------------------------------------------------------
// audio.js — كل صوت في اللعبة تسجيل حقيقي.
//
// الملفات في assets/audio/ (ogg، مونو، ٤٤.١ كيلوهرتز). مصادرها و تراخيصها
// في assets/originals/audio/LICENSES.md و على شاشة الكريدت. مفيش أي حاجة
// متولّدة هنا خلاص: المذبذبات و الضوضاء القديمة اتبدلت بالتسجيلات دي.
//
// المتصفح مش بيشغّل صوت قبل ما تدوس، فالدالة init() بتتنادى من أول دوسة،
// و بعدها بس الملفات بتتنزّل و تتفك.
// ------------------------------------------------------------------

const BASE = './assets/audio/';

// مدخل لكل صوت، مع تغيير بسيط في الطبقة (pitch) عشان التكرار ما يبانش
// كأنه أسطوانة مشروخة
const FILES = {
  hum: ['amb_hum_loop.ogg'],
  roomtone: ['amb_roomtone_loop.ogg'],
  drone: ['amb_drone_loop.ogg'],
  heartbeat: ['heartbeat_loop.ogg'],
  stepCarpet: ['step_carpet_01.ogg', 'step_carpet_02.ogg', 'step_carpet_03.ogg', 'step_carpet_04.ogg'],
  stepHard: ['step_concrete_01.ogg', 'step_concrete_02.ogg'],
  stepWet: ['step_wet_01.ogg', 'step_wet_02.ogg'],
  entityStep: ['entity_step_thud.ogg'],
  scare: ['scare_scream.ogg'],
  flick: ['light_switch_off.ogg', 'light_switch_on.ogg'],
  ui: ['ui_click.ogg'],
  pickup: ['pickup.ogg'],
  doorOpen: ['door_open_creak.ogg'],
  doorClose: ['door_close_thud.ogg'],
  sting: ['sting_level_transition.ogg'],
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.buffers = {};       // الاسم -> AudioBuffer[]
    this.loops = {};         // الاسم -> { src, gain }
  }

  /** Must be called from a click/keypress (browsers block audio before that). */
  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();

    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);

    // التكرارين بتوع الأوضة ليهم مكبّر صوت لوحدهم، عشان الثيم يقدر يعتمد
    // على واحد منهم من غير ما يلمس أي حاجة تانية
    this.humGain = this.ctx.createGain();
    this.humGain.gain.value = 0.05;
    this.humGain.connect(this.master);

    this.ambienceGain = this.ctx.createGain();
    this.ambienceGain.gain.value = 0.07;
    this.ambienceGain.connect(this.master);

    this.ready = true;
    this._loadAll();
  }

  async _loadAll() {
    const names = Object.keys(FILES);
    await Promise.all(names.map(async (name) => {
      const list = [];
      for (const file of FILES[name]) {
        try {
          const res = await fetch(BASE + file);
          const buf = await this.ctx.decodeAudioData(await res.arrayBuffer());
          list.push(buf);
        } catch (e) {
          // ملف ناقص مستحيل يوقّع اللعبة: الصوت ده يبقى ساكت بس
          console.warn('audio missing:', file);
        }
      }
      this.buffers[name] = list;
    }));
    this._startLoops();
  }

  _startLoops() {
    const start = (name, gain, volume) => {
      const buf = (this.buffers[name] || [])[0];
      if (!buf) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = volume;
      src.connect(g).connect(gain);
      src.start();
      this.loops[name] = { src, gain: g };
    };
    start('hum', this.humGain, 1);
    start('roomtone', this.ambienceGain, 1);
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  _pick(name, rate = 0.08) {
    const list = this.buffers[name];
    if (!list || !list.length) return null;
    return { buf: list[(Math.random() * list.length) | 0], rate: 1 + (Math.random() * 2 - 1) * rate };
  }

  /** Play one shot. `opts.volume`, `opts.rate`, `opts.dest`, `opts.lowpass`. */
  play(name, opts = {}) {
    if (!this.ready) return null;
    const pick = this._pick(name, opts.rateVar ?? 0.08);
    if (!pick) return null;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = pick.buf;
    src.playbackRate.value = opts.rate ?? pick.rate;
    const g = this.ctx.createGain();
    g.gain.value = opts.volume ?? 1;
    let tail = src;
    if (opts.lowpass) {
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = opts.lowpass;
      tail.connect(lp);
      tail = lp;
    }
    tail.connect(g).connect(opts.dest || this.master);
    src.start(t);
    return src;
  }

  /** One footstep. `hard` = sprinting, `wet` = standing in water. */
  footstep(hard = false, wet = false) {
    if (!this.ready) return;
    const name = wet ? 'stepWet' : hard ? 'stepHard' : 'stepCarpet';
    this.play(name, { volume: wet ? 0.5 : hard ? 0.55 : 0.4, rateVar: 0.12 });
  }

  /** Thump of the creature's own steps, quieter when it is far away. */
  entityStep(distance = 10) {
    if (!this.ready) return;
    const near = Math.max(0, 1 - Math.min(distance, 24) / 24);
    this.play('entityStep', { volume: 0.15 + near * 0.6, rateVar: 0.05, lowpass: 900 + near * 4000 });
  }

  /** The moment it catches you. */
  scare() {
    if (!this.ready) return;
    this.play('scare', { volume: 0.9, rateVar: 0.02 });
  }

  /** A light flickers off nearby: the switch and a tick of the tube. */
  flicker() {
    if (!this.ready) return;
    this.play('flick', { volume: 0.35, rateVar: 0.1 });
  }

  /** Interface feedback: buttons, tabs, buying something. */
  uiClick() {
    if (!this.ready) return;
    this.play('ui', { volume: 0.35, rateVar: 0.06 });
  }

  /** Picking loot up off the floor. */
  pickup() {
    if (!this.ready) return;
    this.play('pickup', { volume: 0.6, rateVar: 0.1 });
  }

  door(open = true) {
    if (!this.ready) return;
    this.play(open ? 'doorOpen' : 'doorClose', { volume: 0.5, rateVar: 0.08 });
  }

  sting() {
    if (!this.ready) return;
    this.play('sting', { volume: 0.5, rateVar: 0.02 });
  }

  /** Kept so the game loop can keep calling it; the breath is positional
   *  now (audio3d plays a real recording per monster), so nothing to do. */
  setEntityProximity() {}

  /** Each level has its own theme; this leans the room tone and the hum. */
  setTheme(theme) {
    if (!this.ready || !theme) return;
    const target = 0.05 + (theme.ambient ? theme.ambient.intensity : 1) * 0.03;
    this.ambienceGain.gain.setTargetAtTime(Math.min(0.16, target), this.ctx.currentTime, 0.6);
    this.humGain.gain.setTargetAtTime(0.035 + (theme.hum || 100) * 0.0002, this.ctx.currentTime, 0.6);
  }

  setMuted(m) {
    this.muted = m;
    if (this.ready) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
  }
}
