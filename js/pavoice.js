// ------------------------------------------------------------------
// pavoice.js — the company's recorded intercom voice.
//
// 24 Arabic clips from the approved manager voice, described by
// assets/pa/manifest.json (text, level range, mood). The subtitle is
// always shown by the caller; this module only plays the audio, picks
// a clip that fits the level, never repeats the same clip twice in a
// row, and walks from friendly to creepy as the levels go up.
// ------------------------------------------------------------------

let manifest = null;
let audio = null;
let lastId = null;
let enabled = true;

export function setPAVoiceEnabled(on) { enabled = !!on; if (!enabled && audio) audio.pause(); }
export function isPAVoiceEnabled() { return enabled; }

export async function loadPAVoice() {
  if (manifest) return manifest;
  try {
    const res = await fetch('assets/pa/manifest.json');
    manifest = await res.json();
    manifest.clips.sort((a, b) => (a.level_min || 0) - (b.level_min || 0));
  } catch (e) {
    console.warn('PA voice manifest missing', e && e.message);
    manifest = { clips: [] };
  }
  return manifest;
}

/** Which mood should play at this level: friendly -> uneasy -> creepy. */
function moodFor(level) {
  if (level >= 8) return 'creepy';
  if (level >= 4) return 'uneasy';
  return 'friendly';
}

export function pickClip(level) {
  const clips = (manifest && manifest.clips) || [];
  if (!clips.length) return null;
  const fits = clips.filter((c) => level >= (c.level_min || 1) && level <= (c.level_max || 10));
  const pool = fits.length ? fits : clips;
  const mood = moodFor(level);
  const wanted = pool.filter((c) => c.mood === mood && c.id !== lastId);
  const any = pool.filter((c) => c.id !== lastId);
  const list = wanted.length ? wanted : (any.length ? any : pool);
  return list[(Math.random() * list.length) | 0];
}

/** Play the clip for this level. Returns the clip (for the subtitle) or null. */
export function playPA(level) {
  const clip = pickClip(level);
  if (!clip) return null;
  lastId = clip.id;
  if (!enabled) return clip;
  try {
    if (!audio) { audio = new Audio(); audio.preload = 'none'; }
    audio.src = 'assets/pa/' + clip.file;
    audio.volume = 0.85;
    const p = audio.play();
    if (p && p.catch) p.catch(() => {});   // autoplay blocked: subtitle still shows
  } catch (e) { /* audio is optional */ }
  return clip;
}

export function stopPA() {
  if (audio) { audio.pause(); audio.currentTime = 0; }
}
