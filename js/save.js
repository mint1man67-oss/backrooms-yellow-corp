// ------------------------------------------------------------------
// save.js — settings, money and purchases in localStorage.
// One object, written whenever something changes.
// ------------------------------------------------------------------

const KEY = 'backrooms.v2.save';

export const DEFAULT_STATE = {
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

function merge(base, patch) {
  for (const k in patch) {
    const v = patch[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      base[k] = merge(base[k] && typeof base[k] === 'object' ? base[k] : {}, v);
    } else {
      base[k] = v;
    }
  }
  return base;
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) merge(store, JSON.parse(raw));
  } catch (e) {
    console.warn('[save] unreadable save, starting fresh:', e.message);
  }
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
