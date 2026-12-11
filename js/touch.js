// ------------------------------------------------------------------
// touch.js — on-screen controls for phones and tablets.
//
// Desktop plays with WASD, the mouse and Pointer Lock. A touch screen has
// none of those, so this adds:
//   - a stick on the bottom left      (drag = walk, push to the edge = run)
//   - a look area on the right half   (drag = look around)
//   - buttons for hide, flashlight, decoy and pause
// It only installs itself when the device reports a coarse pointer, so a
// mouse user never sees it. Add ?touch=1 to force it on for testing.
// ------------------------------------------------------------------

const LOOK_SENS = 0.0032;      // radians per pixel of finger travel
const STICK_DEAD = 0.12;       // ignore tiny wobble in the middle

export function isTouchDevice() {
  const forced = new URLSearchParams(location.search).get('touch');
  if (forced === '1') return true;
  if (forced === '0') return false;
  return (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
    || 'ontouchstart' in window;
}

export function installTouch(game) {
  if (!isTouchDevice()) return null;
  if (document.getElementById('touchUI')) return null;   // never install twice
  const player = game.player;
  document.body.classList.add('touch');

  const ui = document.createElement('div');
  ui.id = 'touchUI';
  ui.innerHTML = `
    <div class="tLook" aria-hidden="true"></div>
    <div class="tStick" aria-hidden="true"><div class="tKnob"></div></div>
    <div class="tBtns">
      <button class="tBtn" data-act="hide" aria-label="Hide">⌂</button>
      <button class="tBtn" data-act="flash" aria-label="Flashlight">☀</button>
      <button class="tBtn" data-act="decoy" aria-label="Decoy">◎</button>
      <button class="tBtn" data-act="map" aria-label="Map">▦</button>
      <button class="tBtn" data-act="pause" aria-label="Pause">❚❚</button>
    </div>`;
  document.body.appendChild(ui);

  const stick = ui.querySelector('.tStick');
  const knob = ui.querySelector('.tKnob');
  const look = ui.querySelector('.tLook');
  let stickId = null, lookId = null, lookX = 0, lookY = 0;

  player.touchMove = { f: 0, s: 0 };
  player.touchSprint = false;

  const setStick = (dx, dy) => {
    const r = stick.getBoundingClientRect();
    const radius = r.width / 2;
    let nx = (dx - (r.left + radius)) / radius;
    let ny = (dy - (r.top + radius)) / radius;
    const len = Math.hypot(nx, ny);
    if (len > 1) { nx /= len; ny /= len; }
    knob.style.transform = `translate(${nx * radius * 0.62}px, ${ny * radius * 0.62}px)`;
    const mag = Math.hypot(nx, ny);
    if (mag < STICK_DEAD) { player.touchMove.f = 0; player.touchMove.s = 0; player.touchSprint = false; return; }
    // screen up (negative y) is forward
    player.touchMove.f = -ny;
    player.touchMove.s = nx;
    player.touchSprint = mag > 0.86;
  };

  const centre = () => {
    player.touchMove.f = 0; player.touchMove.s = 0; player.touchSprint = false;
    knob.style.transform = 'translate(0px, 0px)';
  };

  stick.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    stickId = t.identifier;
    setStick(t.clientX, t.clientY);
    e.preventDefault();
  }, { passive: false });

  look.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    lookId = t.identifier;
    lookX = t.clientX; lookY = t.clientY;
    e.preventDefault();
  }, { passive: false });

  ui.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) { setStick(t.clientX, t.clientY); e.preventDefault(); }
      else if (t.identifier === lookId) {
        const k = LOOK_SENS * (player.sensitivity || 1);
        player.yaw -= (t.clientX - lookX) * k;
        player.pitch -= (t.clientY - lookY) * k;
        const lim = Math.PI / 2 - 0.06;
        player.pitch = Math.max(-lim, Math.min(lim, player.pitch));
        lookX = t.clientX; lookY = t.clientY;
        e.preventDefault();
      }
    }
  }, { passive: false });

  const endTouch = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) { stickId = null; centre(); }
      if (t.identifier === lookId) lookId = null;
    }
  };
  ui.addEventListener('touchend', endTouch);
  ui.addEventListener('touchcancel', endTouch);

  ui.addEventListener('click', (e) => {
    const btn = e.target.closest('.tBtn');
    if (!btn) return;
    e.preventDefault();
    switch (btn.dataset.act) {
      case 'hide': if (game.tryHide) game.tryHide(); break;
      case 'flash': player.toggleFlashlight(); break;
      case 'decoy': if (game.useDecoy) game.useDecoy(); break;
      case 'map': if (game.toggleMinimap) game.toggleMinimap(); break;
      case 'pause': if (game.state === 'paused') game.resume(); else if (game.state === 'level') game.pause(); break;
      default: break;
    }
  });

  // keep the stick where the thumb is even if the window changes size
  window.addEventListener('resize', centre);
  return ui;
}
