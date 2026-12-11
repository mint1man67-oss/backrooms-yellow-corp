// ------------------------------------------------------------------
// credits.js — every asset used by the game, with its source and licence.
// The Credits screen in the menu is built from this list, so if you add a
// texture or a model, add it here too.
// ------------------------------------------------------------------

export const CREDITS = [
  {
    group: 'Textures (CC0 — public domain)',
    items: [
      {
        name: 'Wallpaper 002 A — yellow wallpaper walls',
        author: 'ambientCG (Lennart Demes)',
        licence: 'CC0 1.0',
        url: 'https://ambientcg.com/view?id=Wallpaper002A',
      },
      {
        name: 'Carpet 016 — damp carpet floor',
        author: 'ambientCG (Lennart Demes)',
        licence: 'CC0 1.0',
        url: 'https://ambientcg.com/view?id=Carpet016',
      },
      {
        name: 'Office Ceiling 001 — ceiling tiles',
        author: 'ambientCG (Lennart Demes)',
        licence: 'CC0 1.0',
        url: 'https://ambientcg.com/view?id=OfficeCeiling001',
      },
    ],
  },
  {
    group: 'Characters & monsters (CC0 1.0 — public domain)',
    items: [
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
    group: 'Surfaces, lighting and props (CC0 — public domain)',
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
    group: 'Audio',
    items: [
      { name: 'Ambient loops, footsteps, doors and stings (17 ogg files)',
        author: 'generated for this project', licence: 'original work, CC0', url: '' },
      { name: 'Intercom voice — 24 recorded lines, Egyptian Arabic',
        author: 'recorded for this project', licence: 'original work', url: '' },
    ],
  },
  {
    group: 'Code, fx modules and branding',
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
