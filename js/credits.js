// ------------------------------------------------------------------
// credits.js — every asset used by the game, with its source and licence.
// The Credits screen in the menu is built from this list, so if you add a
// texture or a model, add it here too.
// ------------------------------------------------------------------

export const CREDITS = [
  {
    group: { en: 'Textures from ambientCG', ar: 'أسطح من ambientCG' },
    items: [
      {
        name: 'Metal, pool tiles and water surfaces',
        author: 'ambientCG (Lennart Demes)',
        licence: 'CC0 1.0',
        url: 'https://ambientcg.com/',
      },
    ],
  },
  {
    group: { en: 'Characters & monsters', ar: 'الشخصيات والكائنات' },
    items: [
      { name: 'Zombie characters (the Watcher) — Zombie Apocalypse Kit',
        author: 'Quaternius', licence: 'CC0 1.0',
        url: 'https://quaternius.com/packs/zombieapocalypsekit.html' },
      { name: 'Infected Runner, Timber Wolf and Forest Stalker — FPS Survival Forest Outpost',
        author: '3dassets.dev', licence: 'CC0 1.0',
        url: 'https://3dassets.dev/packs/fps-survival-forest-outpost' },
      { name: 'Forest Stalker (the Watcher) — FPS Survival Forest Outpost',
        author: '3dassets.dev', licence: 'CC0 1.0',
        url: 'https://3dassets.dev/assets/fps-survival-forest-outpost-creature-stalker-ec567238' },
      { name: 'Infected monsters: office clerk, crawler, screamer, multi-limbed, fused pair',
        author: '3dassets.dev — undead horde and infected variants pack',
        licence: 'CC0 1.0', url: 'https://3dassets.dev/packs/undead-horde-and-infected-variants' },
      { name: 'Businessman, rigged with walk and run clips',
        author: 'grab3d.com', licence: 'CC0 1.0', url: 'https://grab3d.com/models/characters/businessman/' },
      { name: 'Yellow hazmat suit and low-poly yellow worker',
        author: 'mint.gg', licence: 'CC0 1.0', url: 'https://mint.gg/free-3d-models/' },
      { name: 'Liminal Spaces Kit props (vending machine, desk, doors, exit signs, lights)',
        author: '3dassets.dev', licence: 'CC0 1.0', url: 'https://3dassets.dev/' },
    ],
  },
  {
    group: { en: 'Surfaces, lighting and props', ar: 'الأسطح والإضاءة والأثاث' },
    items: [
      { name: 'Wall, floor and ceiling scans (7 sets: carpet, ceiling, plaster, wallpaper, concrete, linoleum)',
        author: 'Poly Haven', licence: 'CC0 1.0', url: 'https://polyhaven.com/textures' },
      { name: 'HDRI lighting (debris basement corridor, large corridor)', author: 'Poly Haven',
        licence: 'CC0 1.0', url: 'https://polyhaven.com/hdris' },
      { name: 'Props (desk, chairs, shelving, pipes, lamps, crates, clock, generator, camera)',
        author: 'Poly Haven', licence: 'CC0 1.0', url: 'https://polyhaven.com/models' },
    ],
  },
  {
    group: { en: 'Audio (recorded, CC0)', ar: 'الصوت (تسجيلات حقيقية، CC0)' },
    items: [
      { name: 'Footsteps, doors, switches, items, machine loops (100 files)',
        author: 'rubberduck — OpenGameArt', licence: 'CC0 1.0',
        url: 'https://opengameart.org/content/100-cc0-sfx-2' },
      { name: 'Metal and wood hits, door open, lock clicks (100 files)',
        author: 'rubberduck — OpenGameArt', licence: 'CC0 1.0',
        url: 'https://opengameart.org/content/100-cc0-metal-and-wood-sfx' },
      { name: 'Interface clicks and switches', author: 'StarNinjas — OpenGameArt',
        licence: 'CC0 1.0', url: 'https://opengameart.org/content/10-clicks-and-switches' },
      { name: 'Footsteps on hard ground', author: 'GboxMikeFozzy — OpenGameArt',
        licence: 'CC0 1.0', url: 'https://opengameart.org/content/footsteps-0' },
      { name: 'Heartbeat', author: 'bart — OpenGameArt', licence: 'CC0 1.0',
        url: 'https://opengameart.org/content/heartbeat-sounds' },
      { name: 'Tired breathing', author: 'mikeask — OpenGameArt', licence: 'CC0 1.0',
        url: 'https://opengameart.org/content/breathing-tired' },
      { name: 'Ghost breath', author: 'qubodup — OpenGameArt', licence: 'CC0 1.0',
        url: 'https://opengameart.org/content/ghost-breath' },
      { name: 'Scream', author: 'WuxiaScrub — OpenGameArt', licence: 'CC0 1.0',
        url: 'https://opengameart.org/content/female-high-pitched-scream-sfx' },
      { name: 'Ambient horror room tone', author: 'techiew — OpenGameArt', licence: 'CC0 1.0',
        url: 'https://opengameart.org/content/ambient-horror' },
      { name: 'Door open and close', author: 'Iwan Gabovitch — OpenGameArt', licence: 'CC0 1.0',
        url: 'https://opengameart.org/content/door-open-door-close' },
      { name: 'Intercom voice, 24 lines (Egyptian Arabic)', author: 'recorded for this project',
        licence: 'original work', url: '' },
    ],
  },
  {
    group: { en: 'Code, fx modules and branding', ar: 'الكود والمؤثرات والهوية' },
    items: [
      { name: 'three.js r160 — WebGL renderer', author: 'three.js authors', licence: 'MIT', url: 'https://threejs.org' },
      { name: 'EffectComposer / RenderPass / ShaderPass / OutputPass', author: 'three.js authors', licence: 'MIT',
        url: 'https://github.com/mrdoob/three.js/tree/dev/examples/jsm/postprocessing' },
      { name: 'audio3d.js — positional audio, and distortion.js — proximity screen distortion',
        author: 'written for this project', licence: 'yours to edit', url: '' },
      { name: 'Game code, maze generators, entity AI, level design',
        author: 'written for this project', licence: 'yours to edit', url: '' },
      { name: 'Company logo, app icons and social card', author: 'made for this project', licence: 'original work', url: '' },
      { name: 'Cairo and Tajawal fonts', author: 'Google Fonts', licence: 'SIL Open Font License 1.1', url: 'https://fonts.google.com/' },
    ],
  },
];
