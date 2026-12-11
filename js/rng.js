// ------------------------------------------------------------------
// rng.js — أرقام عشوائية ببذرة ثابتة.
//
// mulberry32 مولّد صغير و سريع: تديه نفس البذرة، يطلعلك نفس تسلسل الأرقام
// بالظبط، على أي جهاز. ده اللي بيخلي "إعادة نفس البذرة" تشتغل.
// ------------------------------------------------------------------

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Small helpers built on top of a generator function. */
export class RNG {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.next = mulberry32(this.seed);
  }
  /** 0 <= x < 1 */
  float() { return this.next(); }
  /** integer in [min, max] */
  int(min, max) { return min + Math.floor(this.next() * (max - min + 1)); }
  /** true with probability p */
  chance(p) { return this.next() < p; }
  /** random element of an array */
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  /** Fisher-Yates shuffle (returns a new array) */
  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
}

/** Turn anything the player typed into a 32-bit seed. */
export function seedFromText(text) {
  const s = String(text).trim();
  if (!s) return (Math.random() * 4294967296) >>> 0;
  if (/^\d+$/.test(s)) return (Number(s) >>> 0);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A different, stable seed for each level of a run. */
export function levelSeed(runSeed, levelIndex) {
  let h = runSeed ^ Math.imul(levelIndex + 1, 0x9E3779B9);
  h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B);
  h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35);
  return (h ^ (h >>> 16)) >>> 0;
}
