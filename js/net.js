// ------------------------------------------------------------------
// net.js — لعب جماعي بسيط (المرحلة ١): غرفة بكود، و كل لاعب بيشوف
// التاني بيتحرك و يشوف كشافه.
//
// مفيش سيرفر بفلوس: PeerJS بيستخدم وسيط عام مجاني للتعارف بس، و بعدها
// البيانات ماشية مباشرة بين المتصفحين (WebRTC). لو الوسيط وقع أو النت
// قطع، اللعب الفردي بيفضل شغال عادي — الأونلاين حاجة زيادة مش أساس.
// ------------------------------------------------------------------

const PEER_CDN = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
const PREFIX = 'byc-';           // بادئة معرّف الغرفة عشان ما يتلخبطش مع حد تاني
const TICK_HZ = 10;              // بنبعت مكاننا ١٠ مرات في الثانية

let peerLib = null;

/** تحميل مكتبة PeerJS من النت أول مرة بس. */
function loadPeerLib() {
  if (peerLib) return Promise.resolve(peerLib);
  if (window.Peer) return Promise.resolve((peerLib = window.Peer));
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = PEER_CDN;
    s.onload = () => { peerLib = window.Peer; peerLib ? resolve(peerLib) : reject(new Error('PeerJS missing')); };
    s.onerror = () => reject(new Error('PeerJS failed to load'));
    document.head.appendChild(s);
  });
}

/** كود غرفة قصير يقراه اللاعب على التليفون: ٤ حروف/أرقام. */
export function makeRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // من غير الحروف اللي تتلخبط (O/0, I/1)
  let out = '';
  const rnd = crypto.getRandomValues(new Uint8Array(4));
  for (const b of rnd) out += chars[b % chars.length];
  return out;
}

export class Net {
  constructor({ onRemote, onStatus } = {}) {
    this.onRemote = onRemote || (() => {});
    this.onStatus = onStatus || (() => {});
    this.peer = null;
    this.conns = new Map();     // peerId -> DataConnection
    this.code = null;
    this.host = false;
    this.timer = null;
    this.remote = new Map();    // peerId -> { x, z, yaw, flash, level, t }
    this._sendState = null;     // دالة بترجع حالتنا الحالية
  }

  get connected() { return this.conns.size > 0; }

  /** نبدأ غرفة: احنا اللي بنستقبل. */
  async createRoom(code = makeRoomCode()) {
    await this._start(code, true);
    return this.code;
  }

  /** ندخل غرفة موجودة بالكود. */
  async joinRoom(code) {
    await this._start(code, false);
    return this.code;
  }

  async _start(code, isHost) {
    await this.close();
    const Peer = await loadPeerLib();
    this.code = String(code || '').toUpperCase().trim();
    this.host = isHost;
    const id = PREFIX + this.code + (isHost ? '-host' : '-' + Math.random().toString(36).slice(2, 7));
    this.peer = new Peer(id, { debug: 0 });

    this.peer.on('open', () => {
      this.onStatus({ state: 'open', code: this.code, host: this.host });
      if (!isHost) this._connect(PREFIX + this.code + '-host');
    });
    this.peer.on('error', (e) => {
      // كود مستخدم أو مفيش نت: بنقول للمستخدم بهدوء، مش بنوقّع اللعبة
      this.onStatus({ state: 'error', message: e && e.type ? e.type : 'error' });
    });
    this.peer.on('connection', (c) => this._wire(c));
    this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) { /* ignore */ } });
  }

  _connect(hostId) {
    const c = this.peer.connect(hostId, { reliable: false });
    this._wire(c);
  }

  _wire(conn) {
    conn.on('open', () => {
      this.conns.set(conn.peer, conn);
      this.onStatus({ state: 'joined', code: this.code, host: this.host, count: this.conns.size + 1 });
      this._ensureTimer();
      // المضيف بيعرّف الضيف على الباقي (لو أكتر من اتنين بعدين)
      if (this.host) for (const other of this.conns.values()) {
        if (other !== conn) { try { conn.send({ t: 'peer', id: other.peer }); } catch (e) { /* ignore */ } }
      }
    });
    conn.on('data', (msg) => this._onData(conn, msg));
    conn.on('close', () => {
      this.conns.delete(conn.peer);
      this.remote.delete(conn.peer);
      this.onRemote(conn.peer, null);
      this.onStatus({ state: this.conns.size ? 'joined' : 'open', code: this.code, host: this.host, count: this.conns.size + 1 });
    });
    conn.on('error', () => { /* الاتصال سقط: من غير ما نوقّع اللعبة */ });
  }

  _onData(conn, msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'state') {
      const r = { x: +msg.x || 0, z: +msg.z || 0, yaw: +msg.yaw || 0, flash: !!msg.f, level: +msg.lv || 0, cycle: +msg.cy || 0, t: performance.now() };
      this.remote.set(conn.peer, r);
      this.onRemote(conn.peer, r);
    } else if (msg.t === 'peer' && this.host === false && msg.id) {
      this._connect(msg.id);      // الضيف بيكلم اللاعبين التانيين مباشرة
    }
  }

  /** نبدأ نبعث حالتنا. الدالة بترجع {x,z,yaw,flash,level}. */
  startBroadcast(getState) {
    this._sendState = getState;
    this._ensureTimer();
  }

  // المؤقت بيتعمل هنا و بيتنادى كمان لما الاتصال يفتح، لأن close() بيوقفه
  _ensureTimer() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      if (!this._sendState || !this.conns.size) return;
      const s = this._sendState();
      if (!s) return;
      const msg = { t: 'state', x: +s.x.toFixed(2), z: +s.z.toFixed(2), yaw: +s.yaw.toFixed(2), f: s.flash ? 1 : 0, lv: s.level | 0, cy: s.cycle | 0 };
      for (const c of this.conns.values()) { try { c.send(msg); } catch (e) { /* ignore */ } }
    }, 1000 / TICK_HZ);
  }

  async close() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.remote.clear();
    for (const c of this.conns.values()) { try { c.close(); } catch (e) { /* ignore */ } }
    this.conns.clear();
    if (this.peer) { try { this.peer.destroy(); } catch (e) { /* ignore */ } this.peer = null; }
    this.code = null;
  }
}
