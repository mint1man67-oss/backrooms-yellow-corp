// ------------------------------------------------------------------
// save.js — settings, money and purchases in localStorage.
// One object, written whenever something changes.
// ------------------------------------------------------------------

const KEY = 'backrooms.v2.save';

// Bump this whenever the shape of the save changes, and add a step in
// migrateSave() so an old save is upgraded instead of half-read.
export const SAVE_VERSION = 2;

export const DEFAULT_STATE = {
  version: SAVE_VERSION,
  lang: 'en',
  volume: 0.8,
  sensitivity: 1,
  quality: 'auto',
  money: 0,
  cycle: 1,            // cycle the player is on
  best: { cycle: 1, level: 0 },
  owned: {},           // consumable id -> count
  perms: {},           // permanent id -> true
  cos: { suit: '#3a4a63', hat: 'none', flash: '#ffe9a8', tag: '' },
  totalRuns: 0,
  difficulty: 'normal',
  fx: 'full',
  ach: {},
  notes: [],
  emails: [],
  secretUnlocked: false,
  freeBoxCycle: 0,
  stats: {
    levelsFinished: 0, cyclesFinished: 0, hidesPassed: 0, hidesTotal: 0,
    itemsTotal: 0, cleanLevels: 0, shopBuysBest: 0, nightmareCycles: 0,
    perfectRuns: 0, squeakyCaught: 0, emailsRead: 0, notesFound: 0,
    secretNotesFound: 0, decoysUsed: 0, boxesOpened: 0, eventsSurvived: 0,
    deaths: 0, maxCycle: 1, money: 0, secretUnlocked: 0,
  },
};

export const store = JSON.parse(JSON.stringify(DEFAULT_STATE));

/**
 * Copy `patch` over `base`, keeping the default for anything that does not fit.
 * A save written by an older build, a half-finished write, or a hand-edited
 * value used to be able to put `null` or a string where the game expects an
 * object, and the next read of `store.best.cycle` threw before the menu could
 * appear. Anything that cannot be trusted is dropped instead.
 */
function merge(base, patch) {
  if (!patch || typeof patch !== 'object') return base;
  for (const k in patch) {
    const v = patch[k];
    if (v === null || v === undefined) continue;          // never wipe a field with null
    if (!(k in base)) continue;                            // unknown key from a newer build
    if (Array.isArray(base[k])) { if (Array.isArray(v)) base[k] = v; continue; }
    if (typeof base[k] === 'object') {
      if (typeof v === 'object' && !Array.isArray(v)) merge(base[k], v);
      continue;
    }
    if (typeof v === typeof base[k]) base[k] = v;
  }
  return base;
}

/** Bring an old save up to the current shape. Nothing to rename yet: the merge
 *  fills in every field the old save did not have, and `version` is stamped
 *  afterwards so the next load skips this path. */
function migrateSave(data) {
  const version = Number(data && data.version) || 1;
  if (version < 2) {
    // v1 kept the same field names; the defaults fill in everything new.
    data.notes = Array.isArray(data.notes) ? data.notes : [];
    data.emails = Array.isArray(data.emails) ? data.emails : [];
  }
  return data;
}

export function loadSave() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (data && typeof data === 'object') {
        const before = Number(data.version) || 1;
        merge(store, migrateSave(data));
        store.version = SAVE_VERSION;
        if (before < SAVE_VERSION) writeSave();
      }
    }
  } catch (e) {
    // A save that cannot be parsed is replaced, not fatal: the player loses
    // progress but the game still opens.
    console.warn('[save] unreadable save, starting fresh:', e.message);
    try { localStorage.removeItem(KEY); } catch (_) { /* storage blocked */ }
  }
  // last line of defence: the values the UI reads on the very first frame
  if (!store.best || typeof store.best !== 'object') store.best = { cycle: 1, level: 0 };
  if (typeof store.best.cycle !== 'number') store.best.cycle = 1;
  if (typeof store.best.level !== 'number') store.best.level = 0;
  if (typeof store.money !== 'number' || !isFinite(store.money)) store.money = 0;
  return store;
}

export function writeSave() {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch (e) {
    console.warn('[save] could not write:', e.message);
  }
}

export function addMoney(n) {
  store.money = Math.max(0, Math.round(store.money + n));
  writeSave();
  return store.money;
}

export function spendMoney(n) {
  if (store.money < n) return false;
  store.money -= n;
  writeSave();
  return true;
}

export function noteBest(cycle, level) {
  const b = store.best;
  if (cycle > b.cycle || (cycle === b.cycle && level > b.level)) {
    store.best = { cycle, level };
    writeSave();
  }
}

export function resetSave() {
  for (const k in store) delete store[k];
  merge(store, JSON.parse(JSON.stringify(DEFAULT_STATE)));
  writeSave();
}
