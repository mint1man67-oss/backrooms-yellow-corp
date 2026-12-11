# Backrooms FX modules — audio3d.js + distortion.js

Two drop-in ES modules for a Three.js backrooms game, plus a demo page that proves both.
No build step, no bundler, no npm install. Serve the folder over any static server.

```
backrooms-fx/
├── audio3d.js              positional audio (Web Audio API)
├── distortion.js           monster-proximity screen distortion (one ShaderPass)
├── demo.html               standalone demo: spinning room, moving sound, distance slider
├── README.md               this file
├── vendor/
│   ├── three.module.js     three r160.1
│   └── jsm/postprocessing/ EffectComposer, RenderPass, ShaderPass, MaskPass, Pass, OutputPass
│       jsm/shaders/        CopyShader, OutputShader
├── screenshots/
│   ├── medium.png          ~16 m, faint static + pulsing vignette
│   ├── close.png           ~7 m, RGB split + jitter + heavier noise
│   ├── very-close.png      ~2.7 m, glitch, tearing, flicker, warped lens
│   ├── very-close-red.png  same distance, per-monster "red tint" style
│   └── very-close-reduced.png  same distance, reduce-effects on
└── tests/
    └── selftest.html       headless-verifiable checks for both modules
```

Run the demo:

```
cd backrooms-fx
python3 -m http.server 8080
# open http://localhost:8080/demo.html
```

The modules import `three` and `three/addons/postprocessing/ShaderPass.js` as bare
specifiers. Both the demo and any host game need an import map (or a bundler):

```html
<script type="importmap">
{ "imports": { "three": "./vendor/three.module.js", "three/addons/": "./vendor/jsm/" } }
</script>
```

If the main game already has three and an EffectComposer wired up, point those two
specifiers at the game's copies and ignore `vendor/`. `distortion.js` only uses
`ShaderPass`; `audio3d.js` needs nothing but the camera's matrix.

---

## Module 1 — `audio3d.js`

```js
import { createAudio3D } from './audio3d.js';

const audio = createAudio3D(camera, {
  basePath: './audio/',     // prefix for load()
  masterVolume: 0.9,
  refDistance: 1.6,         // metres where distance falloff starts
  rolloffFactor: 1.4,
  maxDistance: 80,
  panningModel: 'HRTF',     // 'equalpower' is cheaper on weak hardware
  autoUnlock: true,         // resume the AudioContext on the first click/keypress
  occlusionCutoff: 520,     // low-pass cutoff (Hz) at occlusion = 1
  compressor: true,         // light limiter on the master bus
});
```

### Methods

| call | what it does |
| --- | --- |
| `setListener(camera)` | Copies the camera's world position and orientation into the `AudioListener`. Call every frame. |
| `play(name, position, opts)` | One-shot sound at `position` (`THREE.Vector3` or `{x,y,z}`). Returns a handle. |
| `playLoop(name, position, opts)` | Same, looping. Returns a handle. |
| `stop(handle, fadeSeconds = 0.1)` | Fades out and disposes that voice. |
| `stopAll(fade = 0.1)` | Stops every live voice (scene change, game over). |
| `setMasterVolume(0..1)` | Ramped master gain. |
| `load(map, { basePath })` | `{ growl: 'growl.wav', footstep: ['a.wav','b.wav'] }` → fetch + decode. Resolves to a per-name report. |
| `registerBuffer(name, audioBuffer)` | Use an already-decoded buffer (useful if the game loads its own assets). |
| `unlock()` | Resumes the context. Returns `Promise<boolean>` (true when running). |
| `onUnlock(cb)` | Runs `cb` once audio is allowed. Returns an unsubscribe function. |
| `dispose()` | Stops everything and closes the context. |

Getters: `context`, `state` (`'suspended'` / `'running'` / `'uninitialized'`), `locked`,
`activeCount`, `master` (the master GainNode, for an analyser).

### `play` / `playLoop` options

| option | default | meaning |
| --- | --- | --- |
| `volume` | `1` | per-voice gain before distance falloff |
| `rate` | `1` | playback rate (pitch + speed) |
| `occlusion` | `0` | **0 = clear line of sight, 1 = behind a wall.** Drives a low-pass filter and a small level cut. |
| `loop` | `false` | `playLoop` sets this for you |
| `delay` | `0` | seconds |
| `fadeIn` | `0` | seconds |
| `panningModel`, `refDistance`, `rolloffFactor`, `maxDistance` | module defaults | per-voice overrides |
| `onEnded` | – | callback when a non-looping voice finishes |

Occlusion is a linear value you compute from the wall test: `0` for open corridor,
`0.4`–`0.7` behind one wall, `1` for "through a thick wall". The filter sweeps
20 kHz → 520 Hz and the level drops by up to 35%.

### Handle

```js
const h = audio.playLoop('growl', monster.position, { occlusion: 0.6 });
h.setPosition(v);      // per frame: source moved
h.setOcclusion(0.9);   // per frame or on door/wall change
h.setVolume(0.5);
h.setRate(0.85);
h.stop(0.4);           // same as audio.stop(h, 0.4)
```

### Autoplay

Nothing plays before a user gesture. `createAudio3D` listens for `pointerdown`,
`touchstart`, `keydown` and `mousedown` on `window` and resumes the context itself.
Any `play()` call made while still locked is **queued**, not dropped: it starts the
moment the context resumes. `audio.locked` and `audio.state` let the game show a
"click to enable sound" prompt; `audio.onUnlock(fn)` fires once.

### Sound names

The module ships synthesized fallbacks for `footstep`, `growl`, `door` and `alarm`,
built into an `AudioBuffer` on first use — the demo makes sound with zero asset files.
Anything loaded through `load()` or `registerBuffer()` with the same name wins.
Unknown names log a warning and return a dead handle, never throw.

### Voice graph

`BufferSource → Gain(volume) → BiquadFilter(low-pass, occlusion) → Panner(HRTF, inverse) → master → compressor → destination`

One panner and one filter per voice, no shared state, so `stop()` is a full cleanup.

---

## Module 2 — `distortion.js`

```js
import { createDistortionEffect, distanceToIntensity, BAND, DEFAULT_STYLE } from './distortion.js';

const fx = createDistortionEffect({
  resolution: [innerWidth, innerHeight],
  reduceEffects: false,   // true = dialled down, 'off' = pass disabled
  responsiveness: 8,      // how fast intensity catches up (higher = snappier)
  strength: 1,            // global multiplier on intensity
  maxNoise: 1,
});
composer.addPass(fx.pass);
```

### Methods

| call | what it does |
| --- | --- |
| `update(dt, camera, monsters)` | Call every frame. Finds the nearest monster, eases the intensity, writes the uniforms. |
| `update(dt)` | Manual mode: keeps whatever `setDistance()` last set. |
| `setDistance(metres)` | Drive the effect directly (demo slider, scripted scare). |
| `setStyle({...})` | Style override, used when you are not passing monsters. |
| `setReduceEffects(false \| true \| 'off')` | `true` scales everything to ~22% and caps the loud channels; `'off'` disables the pass entirely (zero GPU cost). |
| `setEnabled(bool)` | Hard on/off without touching the reduce setting. |
| `setStrength(k)` | Multiplies intensity. |
| `setResolution(w, h)` | Call on resize. |
| `dispose()` | Disposes the shader material. |

`fx.pass` is a normal `ShaderPass` — add it to the composer, set `fx.pass.enabled`
if you want, reorder it. `fx.intensity` is the eased 0..1 value, `fx.target` the
value it is heading to (useful for HUD or ducking music).

### Monster data

```js
fx.update(dt, camera, [
  { position: new THREE.Vector3(x, y, z), style: { redTint: 0.6, wavy: 0.4 }, active: true },
  { position: other.position },  // style optional
]);
```

`position` can be any `{x, y, z}`. `active: false` skips a monster (dead, hidden).
The **nearest** monster drives both the distance and the look; its style eases in
over ~0.15 s, so swapping which monster is nearest does not pop.

### Style keys (all 0..1 unless noted)

| key | default | effect |
| --- | --- | --- |
| `static` | `1` | multiplier on the noise amount |
| `redTint` | `0` | pushes the image toward red |
| `invert` | `0` | inverts colours (strongest when very close) |
| `wavy` | `0` | sine-wave UV wobble |
| `aberration` | `1` | multiplier on RGB split |
| `glitch` | `1` | multiplier on block tearing |

### Distance bands

| distance | intensity | what you see |
| --- | --- | --- |
| `> 25 m` | `0` | nothing; the pass disables itself, so it costs nothing |
| `25 – 10 m` | `0 → 0.30` | faint static, slow pulsing vignette |
| `10 – 4 m` | `0.30 → 0.68` | RGB split, screen jitter, stronger noise, scanlines |
| `< 4 m` | `0.68 → 1.0` | heavy block glitch, scanline tearing, flicker, warped lens |

Band weights overlap (`med` fully in by 0.20, `close` by 0.42, `very` by 0.90) and
every value is exponentially eased toward its target each frame, so walking toward
a monster is a continuous ramp — no jumps at 25 / 10 / 4 m.
`distanceToIntensity(d)` returns `{ intensity, band }` with the same curve if the
game wants to drive a HUD, heartbeat sound or music filter from it.

### Cost

One full-screen pass, no extra render targets. Three texture fetches only when
aberration is on, one otherwise; noise is procedural (no noise texture); the pass
is skipped entirely above 25 m and in `'off'` reduce mode. `precision mediump`.

### Where to put it in the composer

```
RenderPass → OutputPass → distortion pass        (recommended)
```

OutputPass first means the distortion works on display-space pixels, so grain and
glitches behave like film/video artefacts. Putting the distortion before OutputPass
works too, but tone mapping then amplifies the grain in dark areas.

---

## Integration checklist for the game worker

Every frame, in this order:

```js
function frame(dt) {
  controls.update(dt);                 // camera moves
  updateMonsters(dt);                  // monster.position moves
  audio.setListener(camera);           // 1. listener follows the camera
  growlHandle.setPosition(monster.position);
  growlHandle.setOcclusion(wallTest(camera, monster.position));  // 2. per voice
  fx.update(dt, camera, monsters);     // 3. after positions are final
  composer.render();                   // 4. RenderPass → OutputPass → distortion
}
```

- Resize: `composer.setSize(w, h); fx.setResolution(w, h);`
- On a game-over screen or pause: `fx.setEnabled(false)` and `audio.stopAll(0.2)`.
- On low-end devices: `audio = createAudio3D(camera, { panningModel: 'equalpower' })`
  and `fx.setReduceEffects(true)`; both are one-liners from a quality setting.
- Nothing in either module touches the scene graph, the renderer or the game loop.

---

## Verification

`tests/selftest.html` runs headless and prints measured numbers:

- audio: context unlocks (`state: running`), a looping growl produces signal
  (RMS 0.247). Occlusion = 1 cuts the level to 30% (0.074) and, measured with white
  noise, the spectrum to low 0.70 / mid 0.05 / **high 0.0045** of open — a real
  520 Hz low-pass, not just a volume dip. A source at x = −8 is hard left
  (L 0.032 / R 0.000) and at x = +8 hard right (L 0.000 / R 0.032). A source at 30 m
  reads 0.013 against 0.332 at 1 m. `stop()` returns `activeCount` to 0.
- distortion: uniform values per band (see table above), per-monster style reaching
  the shader (redTint 0.80 / invert 0.59 / wavy 0.82 after easing), reduce mode
  scaling noise 0.308 → 0.068, `'off'` disabling the pass.

Run it with `python3 -m http.server` and open `/tests/selftest.html`, or drive it with
puppeteer (the results above were captured that way, Chrome 157 + SwiftShader).

## Known limits

- Occlusion is a value you pass in, not a raycast: the module does not test geometry.
- HRTF panning is the most expensive part on weak hardware; `'equalpower'` is the
  cheap option and still gives correct left/right/distance.
- `distortion.js` reads the nearest monster only; blending several monsters' styles
  is a game-side decision (pass a merged style on one entry).
- The demo's textures and sounds are generated in code, so the folder has no binary
  assets and no licensing questions.
