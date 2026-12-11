// ------------------------------------------------------------------
// levels/index.js — the run plan and the themes.
//
// A "run" is 10 levels. The run seed decides:
//   - which generator builds each level (all 6 are used, order shuffles)
//   - which theme (colours, fog, lights) each level gets
// Everything else (size, darkness, number of entities) follows the level
// number, so difficulty climbs from level 1 to level 10.
// ------------------------------------------------------------------

import { RNG, levelSeed } from '../rng.js';
import * as maze from './maze.js';
import * as office from './office.js';
import * as bsp from './bsp.js';
import * as flooded from './flooded.js';
import * as garage from './garage.js';
import * as dark from './dark.js';

export const LEVEL_COUNT = 10;

export const GENERATORS = [
  { name: 'maze', label: 'Small rooms maze', generate: maze.generate },
  { name: 'office', label: 'Open office floor', generate: office.generate },
  { name: 'bsp', label: 'Hallways & rooms', generate: bsp.generate },
  { name: 'flooded', label: 'Flooded rooms', generate: flooded.generate },
  { name: 'garage', label: 'Parking garage', generate: garage.generate },
  { name: 'dark', label: 'Lights out', generate: dark.generate },
];

// Colours are tints applied on top of the textures, so one texture can
// look like six different places.
export const THEMES = [
  {
    id: 'classic', label: 'Yellow rooms',
    wall: { tex: 'wallpaper', color: 0xd8bd63 },
    floor: { tex: 'carpet', color: 0xd9b878 },
    ceiling: { tex: 'ceiling', color: 0xd9d2b4 },
    fog: { color: 0x9a8742, density: 0.052 },
    ambient: { color: 0x776c3c, intensity: 2.1 },
    light: { color: 0xffe9a8, chance: 0.42, intensity: 13 },
    water: { color: 0x2f4a3a },
  },
  {
    id: 'damp', label: 'Damp grey',
    wall: { tex: 'wallpaper', color: 0x8e9468 },
    floor: { tex: 'carpet', color: 0x9a9468 },
    ceiling: { tex: 'ceiling', color: 0xb9bda4 },
    fog: { color: 0x5c6b52, density: 0.06 },
    ambient: { color: 0x46543e, intensity: 1.7 },
    light: { color: 0xd8e6b0, chance: 0.34, intensity: 11 },
    water: { color: 0x27392f },
  },
  {
    id: 'concrete', label: 'Cold concrete',
    wall: { tex: 'concrete', color: 0x9aa0a4 },
    floor: { tex: 'asphalt', color: 0x6e7276 },
    ceiling: { tex: 'concrete', color: 0x8d9296 },
    fog: { color: 0x6a6f73, density: 0.058 },
    ambient: { color: 0x565e63, intensity: 1.7 },
    light: { color: 0xdfe9ff, chance: 0.3, intensity: 12 },
    water: { color: 0x2b3c46 },
  },
  {
    id: 'pool', label: 'Pool rooms',
    wall: { tex: 'tiles', color: 0x8fd6d6 },
    floor: { tex: 'tiles', color: 0x5fa8b8 },
    ceiling: { tex: 'concrete', color: 0xb8c8cc },
    fog: { color: 0x2f6b6b, density: 0.07 },
    ambient: { color: 0x2f6a70, intensity: 1.9 },
    light: { color: 0xbfefff, chance: 0.36, intensity: 14 },
    water: { color: 0x1f5f66 },
  },
  {
    id: 'garage', label: 'Concrete garage',
    wall: { tex: 'concrete', color: 0x6f6a63 },
    floor: { tex: 'asphalt', color: 0x585552 },
    ceiling: { tex: 'concrete', color: 0x5d5852 },
    fog: { color: 0x3a3a3c, density: 0.075 },
    ambient: { color: 0x33333a, intensity: 1.4 },
    light: { color: 0xf2f0e0, chance: 0.26, intensity: 12 },
    water: { color: 0x22262a },
  },
  {
    id: 'rust', label: 'Rust & pipes',
    wall: { tex: 'metal', color: 0xb07a4a },
    floor: { tex: 'concrete', color: 0x7a6a58 },
    ceiling: { tex: 'metal', color: 0x8a6a4a },
    fog: { color: 0x5a3a26, density: 0.065 },
    ambient: { color: 0x5a3a26, intensity: 1.6 },
    light: { color: 0xffc98a, chance: 0.3, intensity: 12 },
    water: { color: 0x3a2a22 },
  },
  {
    id: 'void', label: 'Almost no light',
    wall: { tex: 'concrete', color: 0x3a3a40 },
    floor: { tex: 'asphalt', color: 0x2a2a2e },
    ceiling: { tex: 'concrete', color: 0x33333a },
    fog: { color: 0x0b0b10, density: 0.09 },
    ambient: { color: 0x1a1a22, intensity: 1.1 },
    light: { color: 0xcfe0ff, chance: 0.14, intensity: 9 },
    water: { color: 0x101a22 },
  },
];

/** Decide the 10-level plan for a run seed. */
export function buildRun(seed) {
  const rng = new RNG(seed);
  const names = GENERATORS.map((g) => g.name);
  const order = rng.shuffle(names);
  const themeOrder = rng.shuffle(THEMES.map((t) => t.id));
  const plan = [];
  for (let i = 0; i < LEVEL_COUNT; i++) {
    let genName;
    if (i < GENERATORS.length) {
      genName = order[i];                      // first six: every generator once
    } else {
      // later levels: any generator except the two we just walked through
      const recent = [plan[i - 1].genName, plan[i - 2] && plan[i - 2].genName];
      const pool = names.filter((n) => !recent.includes(n));
      genName = rng.pick(pool.length ? pool : names);
    }
    const themeId = themeOrder[i % themeOrder.length]; // no two levels in a row share a theme
    plan.push({ genName, themeId });
  }
  return plan;
}

/** Build one level of the run. Called when the player enters it. */
export function generateLevel(seed, index, plan) {
  const rng = new RNG(levelSeed(seed, index));
  const spec = plan[index] || plan[plan.length - 1];
  const gen = GENERATORS.find((g) => g.name === spec.genName) || GENERATORS[0];
  const theme = THEMES.find((t) => t.id === spec.themeId) || THEMES[0];

  const size = Math.min(44, 22 + index * 2);
  const level = gen.generate(rng, index, size);

  level.index = index;
  level.generatorLabel = gen.label;
  level.theme = theme;
  // difficulty ramp
  level.entityCount = 1 + Math.floor(index / 3);
  level.entitySpeed = 4.25 + index * 0.11;
  level.lightScale = Math.max(0.35, 1 - index * 0.06);
  if (level.dark) level.lightScale = 0;
  return level;
}
