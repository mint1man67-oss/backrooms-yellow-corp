// ------------------------------------------------------------------
// themes.js — theme packs, difficulty and loot tables.
//
// A "theme pack" is one plain object. Everything the game reads for a
// cycle comes from it: colours, fog, which generators build the map,
// which monsters may appear, and how loot is weighted. Adding a pack is
// adding one entry to THEME_PACKS.
//
// Difficulty numbers follow the balance sheet the user sent:
//   quota    = round((100 + 20L + 2.3L^2) * 1.85^(C-1))
//   monsters = min(8, ceil(L/3) + (C-1))
//   speed    = min(1.9, 0.87 + 0.033L + 0.25(C-1))
//   safe     = max(8, 60 - 4L - 10(C-1))
// ------------------------------------------------------------------

export const LEVELS_PER_CYCLE = 10;
export const ITEMS_PER_LEVEL = 10;   // القاعدة: ١٠ حاجات في كل مرحلة
export const RUN_MIN_ITEMS = 50;      // أقل من كده في آخر الرحلة = الوحوش تموّتك

export const LOOT_TIERS = {
  common:   { value: 10,  weight: 1.0 },
  uncommon: { value: 25,  weight: 1.0 },
  rare:     { value: 60,  weight: 1.0 },
  key:      { value: 100, weight: 0 },
};

export const THEME_PACKS = [
  {
    id: 'yellow_offices',
    name: { en: 'Yellow Offices', ar: 'المكاتب الصفرا' },
    cycle: 1,
    visuals: {
      wall: { tex: 'yellow', color: 0xd8c86a },
      floor: { tex: 'carpet', color: 0xd9b878 },
      ceiling: { tex: 'ceiling', color: 0xd9d2b4 },
      fog: { color: 0x9a8742, density: 0.05 },
      ambient: { color: 0x776c3c, intensity: 2.1 },
      light: { color: 0xffe9a8, chance: 0.42, intensity: 13 },
      water: { color: 0x2f4a3a },
      waterLevel: 0,
      dark: false,
    },
    audio: { ambient: 'amb_hum_loop', step: 'carpet', music: 'amb_roomtone_loop' },
    generators: ['maze', 'office', 'bsp'],
    monsters: ['watcher', 'sound_stalker', 'exit_mimic'],
    lootWeights: { common: 0.65, uncommon: 0.25, rare: 0.10 },
    names: {
      en: ['The Yellow Maze', 'Fluorescent Complaints', 'Open Plan Dread', 'Break Room Zero', 'The Long Corridor',
           'HR Cannot Help You', 'Cubicle Farm', 'Mandatory Fun', 'The Filing Floor', 'Exit Interview'],
      ar: ['المتاهة الصفرا', 'شكاوى النيون', 'المكتب المفتوح', 'غرفة الاستراحة صفر', 'الكوريدور الطويل',
           'الموارد البشرية مش هتساعدك', 'مزرعة المكاتب', 'الترفيه الإجباري', 'دور الملفات', 'مقابلة الخروج'],
    },
  },
  {
    id: 'flooded_pools',
    name: { en: 'Flooded Pools', ar: 'حمامات السباحة المغمورة' },
    cycle: 2,
    visuals: {
      wall: { tex: 'tiles', color: 0x9fd6d6 },
      floor: { tex: 'linoleum', color: 0x7fb6bd },
      ceiling: { tex: 'concrete', color: 0xbccfd2 },
      fog: { color: 0x1c4a52, density: 0.07 },
      ambient: { color: 0x2f6a70, intensity: 1.9 },
      light: { color: 0xbfefff, chance: 0.34, intensity: 14 },
      water: { color: 0x1f5f66 },
      waterLevel: 0.35,
      dark: false,
    },
    audio: { ambient: 'amb_drone_loop', step: 'water', music: 'amb_roomtone_loop' },
    generators: ['flooded', 'maze', 'bsp'],
    monsters: ['water_lurker', 'light_moth', 'heavy_brute'],
    lootWeights: { common: 0.55, uncommon: 0.32, rare: 0.13 },
    names: {
      en: ['Shallow End', 'The Deep Tiles', 'Chlorine Dreams', 'Locker Room 9', 'No Lifeguard',
           'Overflow', 'The Blue Silence', 'Pump Room', 'Diving Well', 'Out of Order'],
      ar: ['الطرف الضحل', 'البلاط الغويط', 'أحلام الكلور', 'غرفة اللوكر ٩', 'مفيش منقذ',
           'الطفح', 'السكوت الأزرق', 'غرفة المضخات', 'حوض الغطس', 'خارج الخدمة'],
    },
  },
  {
    id: 'industrial_dark',
    name: { en: 'Industrial Dark', ar: 'الصناعي المظلم' },
    cycle: 3,
    visuals: {
      wall: { tex: 'concrete', color: 0x4a4a50 },
      floor: { tex: 'linoleum_brown', color: 0x3a3630 },
      ceiling: { tex: 'metal', color: 0x3a3a40 },
      fog: { color: 0x09090b, density: 0.082 },
      ambient: { color: 0x1d1d24, intensity: 1.15 },
      light: { color: 0xff9e5e, chance: 0.2, intensity: 10 },
      water: { color: 0x101a22 },
      waterLevel: 0,
      dark: true,
    },
    audio: { ambient: 'amb_drone_loop', step: 'concrete', music: 'amb_drone_loop' },
    generators: ['garage', 'dark', 'bsp'],
    monsters: ['light_moth', 'sound_stalker', 'heavy_brute', 'exit_mimic'],
    lootWeights: { common: 0.5, uncommon: 0.33, rare: 0.17 },
    names: {
      en: ['Lights Out', 'Red Emergency', 'The Pipe Galleries', 'Sub-Level 4', 'Maintenance Only',
           'The Boiler Floor', 'Cable Trench', 'Night Shift', 'The Dark Plant', 'Lockout'],
      ar: ['النور قطع', 'طوارئ حمرا', 'معارض المواسير', 'تحت الأرض ٤', 'للصيانة بس',
           'دور الغلايات', 'خندق الكابلات', 'وردية الليل', 'المصنع المظلم', 'إغلاق'],
    },
  },
];

/** Cycle 1-3 are fixed packs; cycle 4+ mixes everything with a new palette. */
export function packForCycle(cycle) {
  if (cycle <= THEME_PACKS.length) return THEME_PACKS[cycle - 1];
  const base = THEME_PACKS[(cycle - 1) % THEME_PACKS.length];
  const hue = ((cycle - 1) * 47) % 360 / 360;
  const shift = (hex, amount) => {
    const r = Math.min(255, Math.max(0, ((hex >> 16) & 255) * (1 + amount)));
    const g = Math.min(255, Math.max(0, ((hex >> 8) & 255) * (1 + amount * 0.6)));
    const b = Math.min(255, Math.max(0, (hex & 255) * (1 - amount * 0.4)));
    return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
  };
  const tint = (hue - 0.5) * 0.35;
  return {
    id: base.id + '_mixed_' + cycle,
    name: { en: base.name.en + ' (mixed)', ar: base.name.ar + ' (مخلوط)' },
    cycle,
    endless: true,
    visuals: {
      ...base.visuals,
      wall: { ...base.visuals.wall, color: shift(base.visuals.wall.color, tint) },
      floor: { ...base.visuals.floor, color: shift(base.visuals.floor.color, tint * 0.8) },
      ceiling: { ...base.visuals.ceiling, color: shift(base.visuals.ceiling.color, tint * 0.6) },
      fog: { ...base.visuals.fog, density: Math.min(0.095, base.visuals.fog.density + 0.004 * (cycle - 3)) },
    },
    audio: base.audio,
    generators: THEME_PACKS.flatMap((p) => p.generators),
    monsters: THEME_PACKS.flatMap((p) => p.monsters),
    lootWeights: { common: 0.45, uncommon: 0.35, rare: 0.20 },
    names: base.names,
  };
}

/** All the numbers a level needs, straight from the balance sheet. */
export function difficulty(cycle, level) {
  const L = level;                                   // 1..10
  const C = cycle;
  const quota = Math.round((100 + 20 * L + 2.3 * L * L) * Math.pow(1.85, C - 1));
  const monsters = Math.min(8, Math.ceil(L / 3) + (C - 1));
  const speedMult = Math.min(1.9, +(0.87 + 0.033 * L + 0.25 * (C - 1)).toFixed(2));
  const safeSec = Math.max(8, Math.round(60 - 4 * L - 10 * (C - 1)));
  // The hunt is a fixed window that grows a little with the level; the
  // exit door only shows up when it ends.
  const dangerSec = Math.min(110, 50 + 5 * L);
  // عدد الحاجات ثابت ١٠ (واحد منهم مفتاح المرحلة). القيمة بتتكبر بنفس
  // نسبة الزيادة القديمة عشان الحصة تفضل قابلة للتحصيل.
  const oldCount = Math.min(46, Math.max(12, Math.round(quota / 16) + 6));
  const items = ITEMS_PER_LEVEL - 1;
  const itemScale = +(oldCount / items).toFixed(2);
  return { quota, monsters, speedMult, safeSec, dangerSec, items, itemScale };
}

/** Pick a name for this level from the pack, seeded so a seed replays it. */
export function levelName(pack, levelIndex, rng) {
  const list = pack.names.en;
  const ar = pack.names.ar;
  const i = (levelIndex + Math.floor(rng.next() * list.length)) % list.length;
  return { en: list[i], ar: ar[i] };
}

/** Roll a loot tier for a level using the pack's weights. */
export function rollTier(pack, rng) {
  const w = pack.lootWeights;
  const r = rng.next();
  if (r < w.common) return 'common';
  if (r < w.common + w.uncommon) return 'uncommon';
  return 'rare';
}

export const MULTIPLIERS = [
  { pct: 100, mult: 2.0 },
  { pct: 90, mult: 1.5 },
  { pct: 70, mult: 1.0 },
  { pct: 50, mult: 0.5 },
];

export function multiplierFor(pct) {
  for (const m of MULTIPLIERS) if (pct >= m.pct) return m.mult;
  return 0;
}


// ------------------------------------------------------------------
// difficulty presets — multiplied on top of the balance sheet
// ------------------------------------------------------------------
export const DIFFICULTIES = {
  easy:      { key: 'easy',      safe: 1.45, monsters: -1, speed: 0.9,  quota: 0.8,  events: 0.6, battery: 0.8,  coin: 0.75 },
  normal:    { key: 'normal',    safe: 1.0,  monsters: 0,  speed: 1.0,  quota: 1.0,  events: 1.0, battery: 1.0,  coin: 1.0 },
  nightmare: { key: 'nightmare', safe: 0.62, monsters: 1,  speed: 1.18, quota: 1.18, events: 1.6, battery: 1.4,  coin: 2.0 },
};

export function diffMods(key) {
  return DIFFICULTIES[key] || DIFFICULTIES.normal;
}
