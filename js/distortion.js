/**
 * distortion.js — one-pass full-screen "monster proximity" distortion for Three.js.
 * Add it as a ShaderPass to an existing EffectComposer. No extra render targets.
 *
 *   import { createDistortionEffect } from './distortion.js';
 *   const fx = createDistortionEffect({ resolution: [innerWidth, innerHeight] });
 *   composer.addPass(fx.pass);
 *   // every frame, after moving the monsters:
 *   fx.update(dt, camera, monsters);   // monsters: [{ position, style }]
 *
 * Bands (distance to nearest monster):
 *   > 25 m ......... clean
 *   10 – 25 m ...... faint static + slow pulsing vignette
 *   4 – 10 m ....... RGB split, screen jitter, stronger noise
 *   < 4 m .......... heavy glitch, scanline tearing, flicker, warped lens
 * Intensity is eased between frames, so nothing ever snaps.
 */

import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export const BAND = { CLEAN: 25, MEDIUM: 10, CLOSE: 4 };

export const DEFAULT_STYLE = {
  static: 1.0,      // noise amount multiplier
  redTint: 0.0,     // 0..1 pushes the image red
  invert: 0.0,      // 0..1 inverts colours
  wavy: 0.0,        // 0..1 sine wave wobble
  aberration: 1.0,  // RGB split multiplier
  glitch: 1.0,      // tearing / block displacement multiplier
};

const VERT = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG = /* glsl */`
  precision mediump float;

  uniform sampler2D tDiffuse;
  uniform vec2  uResolution;
  uniform float uTime;
  uniform float uIntensity;   // 0..1 master
  uniform float uNoise;
  uniform float uVignette;
  uniform float uAberration;
  uniform float uJitter;
  uniform float uGlitch;
  uniform float uScanline;
  uniform float uFlicker;
  uniform float uWarp;
  uniform float uRedTint;
  uniform float uInvert;
  uniform float uWavy;
  varying vec2 vUv;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    vec2 uv = vUv;
    float t = uTime;

    // --- warped lens (barrel-ish) -------------------------------------
    vec2 c = uv - 0.5;
    float r2 = dot(c, c);
    uv = 0.5 + c * (1.0 + uWarp * r2 * 0.55);

    // --- wavy distortion ---------------------------------------------
    uv.x += sin(uv.y * 14.0 + t * 3.1) * uWavy * 0.012;
    uv.y += cos(uv.x * 11.0 - t * 2.4) * uWavy * 0.010;

    // --- screen jitter ------------------------------------------------
    float jt = floor(t * 18.0);
    uv += (vec2(hash(vec2(jt, 1.7)), hash(vec2(jt, 9.3))) - 0.5) * uJitter * 0.02;

    // --- scanline tearing --------------------------------------------
    float rows = 24.0;
    float row = floor(uv.y * rows);
    float tear = step(1.0 - uGlitch * 0.55, hash(vec2(row, floor(t * 9.0))));
    uv.x += tear * (hash(vec2(row, floor(t * 7.0))) - 0.5) * uGlitch * 0.09;

    // --- chromatic aberration ----------------------------------------
    vec2 dir = c * uAberration * 0.012 + vec2(uAberration * 0.0015, 0.0);
    vec3 col;
    if (uAberration > 0.001) {
      col.r = texture2D(tDiffuse, uv + dir).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - dir).b;
    } else {
      col = texture2D(tDiffuse, uv).rgb;
    }

    // --- static / noise ----------------------------------------------
    float n = hash(vUv * uResolution * 0.35 + vec2(t * 61.0, t * 37.0));
    float grain = (n - 0.5) * uNoise * 0.9;
    col += grain;

    // blocky digital glitch
    vec2 block = floor(vUv * vec2(28.0, 18.0));
    float blk = hash(block + floor(t * 11.0));
    if (blk > 1.0 - uGlitch * 0.16) {
      col = mix(col, vec3(hash(block), 1.0 - hash(block.yx), hash(block + 3.0)), uGlitch * 0.55);
    }

    // --- scanlines ----------------------------------------------------
    col *= 1.0 - uScanline * 0.45 * step(0.5, fract(vUv.y * uResolution.y * 0.25));

    // --- vignette (pulses with the beat of the effect) ----------------
    float vig = smoothstep(0.95, 0.25, length(c) * (1.15 + 0.12 * sin(t * 2.2)));
    col *= mix(1.0, vig, uVignette);

    // --- flicker ------------------------------------------------------
    float flick = 1.0 - uFlicker * 0.35 * step(0.72, hash(vec2(floor(t * 24.0), 5.0)));
    col *= flick;

    // --- style: red tint / invert ------------------------------------
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(col, vec3(lum * 1.7 + 0.12, lum * 0.35, lum * 0.35), uRedTint);
    col = mix(col, vec3(1.0) - col, uInvert);

    gl_FragColor = vec4(col, 1.0);
  }
`;

/** Smooth 0..1 ramp with zero slope at both ends. */
function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Map distance (metres) to a single 0..1 intensity plus the band weights.
 * Exposed so a game HUD or audio mix can read the same curve.
 */
export function distanceToIntensity(d) {
  if (!isFinite(d)) return { intensity: 0, band: 'clean' };
  if (d >= BAND.CLEAN) return { intensity: 0, band: 'clean' };
  if (d > BAND.MEDIUM) {
    // 25 -> 10  :  0 -> 0.30
    return { intensity: 0.30 * smoothstep(BAND.CLEAN, BAND.MEDIUM, d), band: 'medium' };
  }
  if (d > BAND.CLOSE) {
    // 10 -> 4  :  0.30 -> 0.68
    return { intensity: 0.30 + 0.38 * smoothstep(BAND.MEDIUM, BAND.CLOSE, d), band: 'close' };
  }
  // 4 -> 0  :  0.68 -> 1.0
  return { intensity: 0.68 + 0.32 * smoothstep(BAND.CLOSE, 0.0, d), band: 'very-close' };
}

export function createDistortionEffect(options = {}) {
  const cfg = {
    resolution: [1, 1],
    reduceEffects: false,   // true => dialed down; 'off' => pass disabled
    responsiveness: 8,      // higher = catches up faster (still eased)
    strength: 1,            // global multiplier on the final intensity
    maxNoise: 1,
    ...options,
  };

  const uniforms = {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uIntensity: { value: 0 },
    uNoise: { value: 0 },
    uVignette: { value: 0 },
    uAberration: { value: 0 },
    uJitter: { value: 0 },
    uGlitch: { value: 0 },
    uScanline: { value: 0 },
    uFlicker: { value: 0 },
    uWarp: { value: 0 },
    uRedTint: { value: 0 },
    uInvert: { value: 0 },
    uWavy: { value: 0 },
  };

  const pass = new ShaderPass({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
  // ShaderPass clones the uniform objects it is given; rebind to the live ones
  // so writing uniforms.uX.value here actually reaches the material.
  for (const k in uniforms) uniforms[k] = pass.uniforms[k];
  pass.material.depthTest = false;
  pass.material.depthWrite = false;

  setResolution(cfg.resolution[0], cfg.resolution[1]);

  // smoothed state
  let intensity = 0;
  let target = 0;
  let style = { ...DEFAULT_STYLE };
  let styleCur = { ...DEFAULT_STYLE };
  let time = 0;
  let enabled = true;
  const _v = new THREE.Vector3();
  const _cam = new THREE.Vector3();

  function setResolution(w, h) {
    uniforms.uResolution.value.set(Math.max(1, w | 0), Math.max(1, h | 0));
  }

  /** Force an intensity (0..1) instead of reading monsters. Used by the demo slider. */
  function setDistance(d) {
    target = distanceToIntensity(d).intensity * cfg.strength;
    manual = true;
  }
  let manual = false;

  /** Per-monster look. Unknown keys fall back to DEFAULT_STYLE. */
  function setStyle(s) {
    style = { ...DEFAULT_STYLE, ...(s || {}) };
  }

  /** Nearest monster by distance to the camera. */
  function nearest(camera, monsters) {
    if (!monsters || !monsters.length) return null;
    camera.getWorldPosition(_cam);
    let best = null, bestD = Infinity;
    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      if (!m || m.active === false) continue;
      const p = m.position;
      if (!p) continue;
      _v.set(p.x || 0, p.y || 0, p.z || 0);
      const d = _v.distanceTo(_cam);
      if (d < bestD) { bestD = d; best = m; }
    }
    return best ? { monster: best, distance: bestD } : null;
  }

  /**
   * Call once per frame.
   *  fx.update(dt, camera, monsters)  — auto distance from the nearest monster
   *  fx.update(dt)                    — manual mode (see setDistance)
   */
  function update(dt, camera, monsters) {
    time += Math.min(dt || 0, 0.1);
    uniforms.uTime.value = time;

    if (monsters !== undefined) {
      manual = false;
      const n = nearest(camera, monsters);
      if (n) {
        target = distanceToIntensity(n.distance).intensity * cfg.strength;
        // a monster without a style keeps whatever setStyle() last set
        if (n.monster.style) setStyle(n.monster.style);
      } else {
        target = 0;
      }
    }

    // eased approach: never a jump, even if the monster teleports
    const k = 1 - Math.exp(-cfg.responsiveness * Math.min(dt || 0.016, 0.1));
    intensity += (target - intensity) * k;
    if (intensity < 0.0005 && target === 0) intensity = 0;

    // style params ease too
    for (const key in styleCur) {
      styleCur[key] += ((style[key] === undefined ? DEFAULT_STYLE[key] : style[key]) - styleCur[key]) * k;
    }

    const i = intensity;
    const reduce = cfg.reduceEffects;
    const scale = reduce ? 0.22 : 1;   // reduced mode keeps a hint of the effect

    // band weights from the same intensity curve
    // overlapping weights: each band is fully in by its own distance, and
    // the next band is already bleeding in, so nothing pops at a boundary
    const med = smoothstep(0.00, 0.20, i);   // static + pulsing vignette
    const close = smoothstep(0.16, 0.42, i); // RGB split + jitter + more noise
    const very = smoothstep(0.55, 0.90, i);  // glitch + tearing + flicker + warp

    uniforms.uIntensity.value = i;
    uniforms.uNoise.value = (med * 0.06 + close * 0.10 + very * 0.16) * scale * styleCur.static * cfg.maxNoise;
    uniforms.uVignette.value = (med * 0.35 + close * 0.25 + very * 0.20) * scale;
    uniforms.uAberration.value = (close * 1.3 + very * 2.2) * scale * styleCur.aberration;
    uniforms.uJitter.value = (close * 0.6 + very * 1.3) * scale;
    uniforms.uGlitch.value = very * scale * styleCur.glitch;
    uniforms.uScanline.value = (close * 0.2 + very * 0.95) * scale;
    uniforms.uFlicker.value = very * scale;
    uniforms.uWarp.value = very * 0.85 * scale;
    uniforms.uRedTint.value = styleCur.redTint * (0.25 + 0.75 * i);
    uniforms.uInvert.value = styleCur.invert * (0.15 + 0.85 * very);
    uniforms.uWavy.value = styleCur.wavy * (0.35 + 0.65 * i);

    // reduce-effects mode also caps the loudest channels, so it stays readable
    if (reduce) {
      uniforms.uGlitch.value = Math.min(uniforms.uGlitch.value, 0.22);
      uniforms.uAberration.value = Math.min(uniforms.uAberration.value, 0.7);
      uniforms.uFlicker.value = Math.min(uniforms.uFlicker.value, 0.2);
      uniforms.uScanline.value = Math.min(uniforms.uScanline.value, 0.25);
      uniforms.uWarp.value = Math.min(uniforms.uWarp.value, 0.3);
    }

    // one pass, and skipped entirely when it would contribute nothing
    pass.enabled = enabled && reduce !== 'off' && i > 0.0005;
  }

  function setReduceEffects(v) { cfg.reduceEffects = v; if (v === 'off') pass.enabled = false; }
  function setEnabled(v) { enabled = !!v; }
  function setStrength(v) { cfg.strength = v; }
  function dispose() { pass.material.dispose(); }

  return {
    pass,
    uniforms: pass.uniforms,
    update,
    setDistance,
    setStyle,
    setResolution,
    setReduceEffects,
    setEnabled,
    setStrength,
    get intensity() { return intensity; },
    get target() { return target; },
    dispose,
  };
}

export default createDistortionEffect;
