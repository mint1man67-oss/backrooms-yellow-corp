// ------------------------------------------------------------------
// events.js — random things the company does to the level.
//
// Data-driven: each entry has a weight, a message, and start/end hooks.
// The game picks one or two per level depending on difficulty and cycle.
// ------------------------------------------------------------------

import * as THREE from 'three';
import { CELL } from './levels/common.js';

export const EVENTS = [
  {
    id: 'power_outage', weight: 3, minCycle: 1, duration: 42,
    name: { en: 'Power outage', ar: 'قطع الكهربا' },
    message: { en: 'Scheduled maintenance. Please continue in the dark.', ar: 'صيانة مجدولة. من فضلك كمّل في الضلمة.' },
    start(game) { game.setDarkOut(true); },
    end(game) { game.setDarkOut(false); },
  },
  {
    id: 'alarm', weight: 3, minCycle: 1, duration: 18,
    name: { en: 'Fire alarm', ar: 'إنذار حريق' },
    message: { en: 'There is no fire. There is an alarm. Both are company property.', ar: 'مفيش حريقة. فيه إنذار. الاتنين ملك الشركة.' },
    start(game) {
      const lv = game.level;
      const cx = 1 + ((Math.random() * (lv.W - 2)) | 0);
      const cz = 1 + ((Math.random() * (lv.H - 2)) | 0);
      game.noise = { x: cx * CELL, z: cz * CELL, ttl: 14, radius: 60 };
      game.shake(0.5);
    },
  },
  {
    id: 'lockdown', weight: 2, minCycle: 1, duration: 30,
    name: { en: 'Section lockdown', ar: 'إغلاق قسم' },
    message: { en: 'This section is closed for your safety. The rest of the building is not.', ar: 'القسم ده مقفول لسلامتك. باقي المبنى لأ.' },
    start(game) {
      const p = game.player.pos;
      const cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL);
      const closed = [];
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (Math.random() < 0.45) continue;
        const dir = dx === 1 ? 'E' : dx === -1 ? 'W' : dz === 1 ? 'S' : 'N';
        if (!game.world.isWallEdge(cx, cz, dir)) {
          game.setEdge(cx, cz, dir, 1);
          closed.push([cx, cz, dir]);
        }
      }
      game.lockdownCells = closed;
      game.world.preloadAround(game.player.pos);
    },
    end(game) {
      for (const [x, z, dir] of game.lockdownCells || []) game.setEdge(x, z, dir, 0);
      game.lockdownCells = [];
      game.world.preloadAround(game.player.pos);
    },
  },
  {
    id: 'fake_exit', weight: 2, minCycle: 1, duration: 60,
    name: { en: 'An exit has appeared', ar: 'ظهر باب خروج' },
    message: { en: 'An exit door is available nearby. Please ignore the smell.', ar: 'باب خروج متاح قريب. من فضلك تجاهل الريحة.' },
    start(game) { game.spawnFakeExit(); },
    end(game) { game.clearFakeExit(); },
  },
  {
    id: 'inspection', weight: 2, minCycle: 2, duration: 12,
    name: { en: 'Company inspection', ar: 'تفتيش الشركة' },
    message: { en: 'Stand still for ten seconds. You are being evaluated.', ar: 'قف مكانك عشر ثواني. انت بتتقيّم.' },
    start(game) { game.startInspection(10); },
  },
  {
    id: 'fog_surge', weight: 2, minCycle: 2, duration: 25,
    name: { en: 'Atmospheric event', ar: 'ظاهرة جوية' },
    message: { en: 'Visibility is temporarily reduced. This is not smoke. Probably.', ar: 'الرؤية قلت مؤقتاً. ده مش دخان. غالباً.' },
    start(game) { game.setFogSurge(true); },
    end(game) { game.setFogSurge(false); },
  },
  {
    id: 'item_swap', weight: 2, minCycle: 3, duration: 1,
    name: { en: 'Inventory review', ar: 'مراجعة المخزون' },
    message: { en: 'Some collected items have been reclassified as worthless.', ar: 'بعض الحاجات اللي جمعتها اتصنفت تاني كمالهاش قيمة.' },
    start(game) { game.swapItems(); },
  },
];

export const EVENTS_BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

/** Pick an event that is allowed at this cycle. */
export function pickEvent(cycle, exclude = []) {
  const pool = EVENTS.filter((e) => cycle >= e.minCycle && !exclude.includes(e.id));
  if (!pool.length) return null;
  const total = pool.reduce((a, e) => a + e.weight, 0);
  let r = Math.random() * total;
  for (const e of pool) {
    r -= e.weight;
    if (r <= 0) return e;
  }
  return pool[pool.length - 1];
}
