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
    group: { en: 'Audio', ar: 'الصوت' },
    items: [
      { name: 'Ambient loops, footsteps, doors and stings (17 ogg files)',
        author: 'generated for this project', licence: 'original work, CC0', url: '' },
      { name: 'Intercom voice — 24 recorded lines, Egyptian Arabic',
        author: 'recorded for this project', licence: 'original work', url: '' },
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
