// ------------------------------------------------------------------
// shop.js — what the company will sell you before you go back in.
//
// Prices follow the economy sheet: a rough cycle buys consumables, a
// clean cycle buys one permanent. The silly items are cheap on purpose.
// ------------------------------------------------------------------

import { store, spendMoney, writeSave } from './save.js';


// Icon file per item (Tabler Icons, MIT) and the numbers shown in the shop
// detail panel. Pure data: no DOM, no Three.js, so a port can reuse it as is.
export const SHOP_ICON = {
  almond_water: 'bottle', battery: 'battery', glowstick: 'lamp', decoy: 'speakerphone',
  scanner: 'radar', shield: 'shield', carry: 'backpack', soles: 'shoe', boots: 'walk',
  bulb: 'bulb', extra_life: 'heart-plus', duck: 'egg',
  hat_cap: 'crown', hat_party: 'confetti', hat_helmet: 'helmet',
  horn: 'volume', squeaky: 'device-mobile-message', mustache: 'sunglasses', dance: 'music',
};

const L = (en, ar) => ({ en, ar });
export const SHOP_STATS = {
  almond_water: [[L('Stamina', 'النفس'), '+40%'], [L('Panic blur', 'تشويش الرعب'), L('cleared', 'بيتشال')], [L('Uses', 'استخدامات'), '1']],
  battery: [[L('Battery restored', 'شحن البطارية'), '+30%'], [L('Uses', 'استخدامات'), '1']],
  glowstick: [[L('Lights', 'أضواء'), '3'], [L('Each lasts', 'مدة كل واحد'), L('90s', '٩٠ ث')]],
  decoy: [[L('Noise', 'الصوت'), L('12s', '١٢ ث')], [L('Uses', 'استخدامات'), '1']],
  scanner: [[L('Items shown', 'حاجات تظهر'), '3'], [L('Duration', 'المدة'), L('4s', '٤ ث')]],
  shield: [[L('Hits absorbed', 'ضربات بتتحمل'), '1']],
  carry: [[L('Carry slots', 'خانات الحمل'), '+10']],
  soles: [[L('Footstep noise', 'صوت الخطوات'), '-35%']],
  boots: [[L('Water slowdown', 'تباطؤ المياه'), L('none', 'مفيش')]],
  bulb: [[L('Flashlight range', 'مدى الكشاف'), '+35%'], [L('Battery life', 'عمر البطارية'), '+20%']],
  extra_life: [[L('Catches survived', 'مسكات بتتحمل'), '1']],
  duck: [[L('Follows you', 'بيمشي وراك'), L('always', 'دايماً')]],
};

export const SHOP = [
  {
    id: 'almond_water', price: 400, kind: 'consumable', effect: 'stamina',
    name: { en: 'Almond Water', ar: 'مياه اللوز' },
    desc: { en: '+40% stamina and clears the panic blur. One use.', ar: '+٤٠٪ نفس وبيشيل تشويش الرعب. استخدام واحد.' },
  },
  {
    id: 'battery', price: 450, kind: 'consumable', effect: 'battery',
    name: { en: 'Flashlight Battery', ar: 'بطارية الكشاف' },
    desc: { en: '+30% battery, used the moment the light dies.', ar: '+٣٠٪ شحن، بتستخدم لوحدها لما النور يخلص.' },
  },
  {
    id: 'glowstick', price: 550, kind: 'consumable', effect: 'glowstick',
    name: { en: 'Glowstick Pack', ar: 'علبة أستيكات مضيئة' },
    desc: { en: 'Three static lights, 90s each. Light-hunters ignore them.', ar: '٣ أستيكات مضيئة، ٩٠ ثانية لكل واحد. اللي بيحب النور مبيجريش وراهم.' },
  },
  {
    id: 'decoy', price: 700, kind: 'consumable', effect: 'decoy',
    name: { en: 'Sound Decoy', ar: 'طُعم صوت' },
    desc: { en: 'A wind-up toy. Makes a loud noise for 12s. Press Q.', ar: 'لعبة بتلف. بتعمل صوت عالي ١٢ ثانية. اضغط Q.' },
  },
  {
    id: 'scanner', price: 1500, kind: 'consumable', effect: 'scanner',
    name: { en: 'Scanner Ping', ar: 'نبضة سكانر' },
    desc: { en: 'Shows the nearest three items through walls for 4s.', ar: 'بيوريك أقرب ٣ حاجات من ورا الحيطة لمدة ٤ ثواني.' },
  },
  {
    id: 'shield', price: 2200, kind: 'consumable', effect: 'shield',
    name: { en: 'Company Shield', ar: 'درع الشركة' },
    desc: { en: 'Survives one hit from a monster. The company does not insure the second.', ar: 'بيتحمل ضربة واحدة من الوحش. الشركة مش بتأمّن على التانية.' },
  },
  {
    id: 'carry', price: 3000, kind: 'permanent', effect: 'carry',
    name: { en: 'Bigger Carry Bag', ar: 'شنطة أكبر' },
    desc: { en: '+10 carry slots, permanently.', ar: '+١٠ خانات حمل، على طول.' },
  },
  {
    id: 'soles', price: 3500, kind: 'permanent', effect: 'quiet',
    name: { en: 'Rubber Soles', ar: 'نعال كاوتش' },
    desc: { en: 'Footsteps are 35% quieter. Permanently.', ar: 'خطواتك أهدى بـ٣٥٪. على طول.' },
  },
  {
    id: 'boots', price: 4000, kind: 'permanent', effect: 'boots',
    name: { en: 'Heavy Boots', ar: 'بوت تقيل' },
    desc: { en: 'Water no longer slows you down.', ar: 'المياه مبقتش تبطّأك.' },
  },
  {
    id: 'bulb', price: 5000, kind: 'permanent', effect: 'bulb',
    name: { en: 'High-Lumen Bulb', ar: 'لمبة قوية' },
    desc: { en: '+35% flashlight range, +20% battery life.', ar: '+٣٥٪ مدى الكشاف، +٢٠٪ عمر البطارية.' },
  },
  {
    id: 'extra_life', price: 12000, kind: 'permanent', effect: 'life',
    name: { en: 'Extra Life Contract', ar: 'عقد حياة إضافية' },
    desc: { en: 'One monster catch per run does not end you. Read the fine print.', ar: 'مسكة واحدة في الرحلة مش بتنتهي بيك. اقرأ الشروط.' },
  },
  {
    id: 'duck', price: 9000, kind: 'permanent', effect: 'duck',
    name: { en: 'Rubber Duck (pet)', ar: 'بطة كاوتش (أليف)' },
    desc: { en: 'Follows you everywhere. Judges you silently.', ar: 'بتمشي وراك في كل مكان. وبتقيمك في سرها.' },
  },

  // ---- silly ----
  {
    id: 'hat_cap', price: 600, kind: 'cosmetic', slot: 'hat', value: 'cap',
    name: { en: 'Company Cap', ar: 'كاب الشركة' },
    desc: { en: 'Mandatory enthusiasm.', ar: 'حماس إجباري.' },
  },
  {
    id: 'hat_party', price: 800, kind: 'cosmetic', slot: 'hat', value: 'party',
    name: { en: 'Party Hat', ar: 'طاقية حفلة' },
    desc: { en: 'For the birthday nobody remembered.', ar: 'لعيد الميلاد اللي محدش فاكره.' },
  },
  {
    id: 'hat_helmet', price: 1400, kind: 'cosmetic', slot: 'hat', value: 'helmet',
    name: { en: 'Safety Helmet', ar: 'خوذة سلامة' },
    desc: { en: 'Zero protection. Excellent posture.', ar: 'مفيش أي حماية. بس شكلها جدع.' },
  },
  {
    id: 'horn', price: 500, kind: 'cosmetic', effect: 'horn',
    name: { en: 'Party Horn', ar: 'بوق حفلة' },
    desc: { en: 'Honks. Loudly. Monsters also enjoy it.', ar: 'بيعمل صوت. عالي. الوحوش كمان بتحبه.' },
  },
  {
    id: 'squeaky', price: 700, kind: 'cosmetic', effect: 'squeaky',
    name: { en: 'Squeaky Shoes', ar: 'جزمة بتصوّت' },
    desc: { en: 'Every step squeaks. This is a risk, not a feature.', ar: 'كل خطوة بتصوّت. دي مخاطرة مش ميزة.' },
  },
  {
    id: 'mustache', price: 400, kind: 'cosmetic', effect: 'mustache',
    name: { en: 'Fake Mustache', ar: 'شنب مستعار' },
    desc: { en: 'Instant middle management.', ar: 'إدارة وسطى على طول.' },
  },
  {
    id: 'dance', price: 1000, kind: 'cosmetic', effect: 'dance',
    name: { en: 'Dance Emote', ar: 'رقصة' },
    desc: { en: 'Press V. The company has not approved this.', ar: 'اضغط V. الشركة مش موافقة على ده.' },
  },
];

export const SHOP_BY_ID = Object.fromEntries(SHOP.map((i) => [i.id, i]));

export function ownsItem(id) {
  return !!store.owned[id] || !!store.perms[id];
}

export function canBuy(item) {
  if (item.kind === 'permanent' && store.perms[item.id]) return false;
  if (item.kind === 'cosmetic' && store.perms[item.id]) return false;
  return store.money >= item.price;
}

/** Returns true when the purchase went through. */
export function buyItem(item) {
  if (!canBuy(item)) return false;
  if (!spendMoney(item.price)) return false;
  if (item.kind === 'consumable') {
    store.owned[item.id] = (store.owned[item.id] || 0) + 1;
  } else {
    store.perms[item.id] = true;
    if (item.kind === 'cosmetic' && item.slot) store.cos[item.slot] = item.value;
  }
  writeSave();
  return true;
}

export function consume(id) {
  if (!store.owned[id]) return false;
  store.owned[id] -= 1;
  if (store.owned[id] <= 0) delete store.owned[id];
  writeSave();
  return true;
}

// Mystery box price. First box of a cycle is free, then it climbs with
// every box opened. Pure, so the shop row and the box itself cannot disagree.
export function mysteryBoxPrice(boxesOpened, freeThisCycle) {
  return freeThisCycle ? 0 : 800 + (boxesOpened || 0) * 250;
}

export function ownedCount(id) {
  return store.owned[id] || 0;
}

export function hasPerm(id) {
  return !!store.perms[id];
}
