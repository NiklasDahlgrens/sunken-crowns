import * as THREE from 'three';
import { prefersReducedMotion } from '../settings.js';
import { billboardMaterial, createBillboards } from './billboards.js';
import { hash2 } from './shapes.js';
import { STEP_RISE } from './terrain.js';

// Live GPU-driven 3D weather layer above the floating island.
// Each weather preset builds at most two instanced draw calls and toggles cleanly via setWeather().

const VALID_WEATHERS = new Set(['clear', 'rain', 'gale', 'ashfall', 'eclipse']);

const weatherUniforms = {
  uWeatherTime: { value: 0 },
  uWeatherBox: { value: new THREE.Vector3(16, 8.5, 16) },
  uWeatherFloor: { value: -0.6 },
};

// ---------------------------------------------------------------------------
// STORM RAIN — Slanted blue-white rain streaks + tile-surface splash ripples
// ---------------------------------------------------------------------------
const rainStreakMaterial = billboardMaterial({
  uniforms: weatherUniforms,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec3 spot;
    attribute vec3 velocity;
    attribute vec4 look; // width, length, phase, alpha
    uniform float uWeatherTime;
    uniform vec3 uWeatherBox;
    uniform float uWeatherFloor;
    varying vec2 vUv;
    varying float vAlpha;
    void main() {
      vec3 travelled = mod(spot + velocity * uWeatherTime, uWeatherBox);
      vec3 inBox = travelled / uWeatherBox;
      vec3 p = travelled - vec3(uWeatherBox.x * 0.5, -uWeatherFloor, uWeatherBox.z * 0.5);

      vec3 velDir = normalize(velocity);
      vec3 toCam = normalize(cameraPosition - p);
      vec3 rawSide = cross(toCam, velDir);
      vec3 side = length(rawSide) > 0.001 ? normalize(rawSide) : cameraRight();

      p += side * (position.x * look.x) + velDir * (position.y * look.y);

      float fadeY = smoothstep(0.0, 0.12, inBox.y) * smoothstep(1.0, 0.86, inBox.y);
      float fadeXZ = smoothstep(0.0, 0.08, inBox.x) * smoothstep(1.0, 0.92, inBox.x)
                   * smoothstep(0.0, 0.08, inBox.z) * smoothstep(1.0, 0.92, inBox.z);
      vUv = position.xy + 0.5;
      vAlpha = look.w * fadeY * fadeXZ;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uAmbience;
    varying vec2 vUv;
    varying float vAlpha;
    void main() {
      float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
      float core = pow(max(0.0, across), 1.6);
      float taper = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
      float alpha = core * taper * vAlpha;
      if (alpha < 0.01) discard;
      vec3 tint = mix(vec3(0.58, 0.82, 0.98), vec3(0.92, 0.97, 1.0), core) * mix(vec3(0.85), uAmbience, 0.35);
      gl_FragColor = vec4(tint * alpha * 1.15, alpha * 0.55);
    }
  `,
});

const rainRippleMaterial = billboardMaterial({
  uniforms: weatherUniforms,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec3 spot;
    attribute vec4 look; // maxRadius, phase, pace, alpha
    uniform float uWeatherTime;
    varying vec2 vPlace;
    varying float vAge;
    varying float vAlpha;
    void main() {
      float age = fract(uWeatherTime * look.z + look.y);
      float radius = mix(0.06, look.x, age);
      vec3 p = spot + vec3(position.x * radius * 2.0, 0.0, position.y * radius * 2.0);
      vPlace = position.xy * 2.0;
      vAge = age;
      vAlpha = look.w * (1.0 - age) * smoothstep(0.0, 0.12, age);
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vPlace;
    varying float vAge;
    varying float vAlpha;
    void main() {
      float d = length(vPlace);
      float ring = smoothstep(0.24, 0.0, abs(d - 0.78));
      float inner = smoothstep(0.22, 0.0, abs(d - 0.44)) * 0.45 * (1.0 - vAge);
      float crown = smoothstep(0.26, 0.0, d) * smoothstep(0.28, 0.0, vAge) * 0.95;
      float alpha = (ring + inner + crown) * vAlpha;
      if (alpha < 0.01) discard;
      vec3 color = vec3(0.82, 0.94, 1.0);
      gl_FragColor = vec4(color * alpha * 1.1, alpha * 0.5);
    }
  `,
});

// ---------------------------------------------------------------------------
// HIGHLAND GALE — Fast wind-ribbon streaks + drifting emerald/gold leaves
// ---------------------------------------------------------------------------
const galeRibbonMaterial = billboardMaterial({
  uniforms: weatherUniforms,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec3 spot;
    attribute vec3 velocity;
    attribute vec4 look; // width, length, phase, alpha
    attribute vec3 tint;
    uniform float uWeatherTime;
    uniform vec3 uWeatherBox;
    uniform float uWeatherFloor;
    varying vec2 vUv;
    varying vec3 vTint;
    varying float vAlpha;
    varying float vPhase;
    void main() {
      vec3 travelled = mod(spot + velocity * uWeatherTime, uWeatherBox);
      vec3 inBox = travelled / uWeatherBox;
      vec3 p = travelled - vec3(uWeatherBox.x * 0.5, -uWeatherFloor, uWeatherBox.z * 0.5);
      p.y += sin(uWeatherTime * 2.6 + look.z + inBox.x * 6.283) * 0.35;

      vec3 velDir = normalize(velocity);
      vec3 toCam = normalize(cameraPosition - p);
      vec3 rawSide = cross(toCam, velDir);
      vec3 side = length(rawSide) > 0.001 ? normalize(rawSide) : cameraUp();

      float wave = sin((position.y + 0.5) * 5.2 - uWeatherTime * 5.0 + look.z) * 0.14;
      p += velDir * (position.y * look.y) + side * (position.x * look.x + wave);

      vec3 border = smoothstep(vec3(0.0), vec3(0.14), inBox) * smoothstep(vec3(1.0), vec3(0.86), inBox);
      vUv = position.xy + 0.5;
      vTint = tint;
      vPhase = look.z;
      vAlpha = look.w * border.x * border.y * border.z;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uWeatherTime;
    varying vec2 vUv;
    varying vec3 vTint;
    varying float vAlpha;
    varying float vPhase;
    void main() {
      float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
      float ribbon = pow(max(0.0, across), 2.1);
      float along = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
      float shimmer = 0.72 + 0.28 * sin(vUv.y * 8.0 - uWeatherTime * 7.0 + vPhase);
      float alpha = ribbon * along * shimmer * vAlpha;
      if (alpha < 0.01) discard;
      gl_FragColor = vec4(vTint * alpha * 1.15, alpha * 0.42);
    }
  `,
});

const galeLeafMaterial = billboardMaterial({
  uniforms: weatherUniforms,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec3 spot;
    attribute vec3 velocity;
    attribute vec4 look; // size, phase, spin, swirl
    attribute vec3 tint;
    uniform float uWeatherTime;
    uniform vec3 uWeatherBox;
    uniform float uWeatherFloor;
    varying vec2 vPlace;
    varying vec3 vTint;
    varying float vAlpha;
    varying float vTurn;
    varying float vFlip;
    void main() {
      vec3 travelled = mod(spot + velocity * uWeatherTime, uWeatherBox);
      vec3 inBox = travelled / uWeatherBox;
      vec3 p = travelled - vec3(uWeatherBox.x * 0.5, -uWeatherFloor, uWeatherBox.z * 0.5);
      p.y += sin(uWeatherTime * 3.1 + look.y) * look.w;
      p.z += cos(uWeatherTime * 2.4 + look.y * 1.7) * look.w * 0.65;

      vec3 border = smoothstep(vec3(0.0), vec3(0.1), inBox) * smoothstep(vec3(1.0), vec3(0.9), inBox);
      p += (cameraRight() * position.x + cameraUp() * position.y) * look.x;
      vPlace = position.xy * 2.0;
      vTint = tint;
      vAlpha = border.x * border.y * border.z;
      vTurn = look.y + uWeatherTime * look.z;
      vFlip = 0.34 + 0.66 * abs(sin(uWeatherTime * (look.z * 0.85) + look.y * 2.1));
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uAmbience;
    varying vec2 vPlace;
    varying vec3 vTint;
    varying float vAlpha;
    varying float vTurn;
    varying float vFlip;
    void main() {
      float c = cos(vTurn);
      float s = sin(vTurn);
      vec2 p = mat2(c, -s, s, c) * vPlace;
      p.y /= vFlip;
      float leafW = 0.56 * (1.0 - p.x * p.x) * (0.78 + 0.22 * p.x);
      float mask = smoothstep(leafW, leafW - 0.18, abs(p.y)) * step(abs(p.x), 0.98);
      float alpha = mask * vAlpha * 0.92;
      if (alpha < 0.02) discard;
      float vein = smoothstep(0.07, 0.0, abs(p.y)) * 0.16;
      vec3 color = (vTint + vein) * mix(vec3(0.88), uAmbience, 0.55);
      gl_FragColor = vec4(color * alpha, alpha);
    }
  `,
});

// ---------------------------------------------------------------------------
// VOLCANIC ASHFALL — Drifting gray-amber ash flakes + rising crimson embers
// ---------------------------------------------------------------------------
const ashFlakeMaterial = billboardMaterial({
  uniforms: weatherUniforms,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec3 spot;
    attribute vec3 velocity;
    attribute vec4 look; // size, phase, spin, sway
    attribute vec3 tint;
    uniform float uWeatherTime;
    uniform vec3 uWeatherBox;
    uniform float uWeatherFloor;
    varying vec2 vPlace;
    varying vec3 vTint;
    varying float vAlpha;
    varying float vTurn;
    varying float vPhase;
    void main() {
      vec3 travelled = mod(spot + velocity * uWeatherTime, uWeatherBox);
      vec3 inBox = travelled / uWeatherBox;
      vec3 p = travelled - vec3(uWeatherBox.x * 0.5, -uWeatherFloor, uWeatherBox.z * 0.5);
      p.x += sin(uWeatherTime * 1.4 + look.y) * look.w;
      p.z += cos(uWeatherTime * 1.15 + look.y * 1.9) * look.w * 0.7;

      vec3 border = smoothstep(vec3(0.0), vec3(0.12), inBox) * smoothstep(vec3(1.0), vec3(0.88), inBox);
      p += (cameraRight() * position.x + cameraUp() * position.y) * look.x;
      vPlace = position.xy * 2.0;
      vTint = tint;
      vAlpha = border.x * border.y * border.z;
      vTurn = look.y + uWeatherTime * look.z;
      vPhase = look.y;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uAmbience;
    varying vec2 vPlace;
    varying vec3 vTint;
    varying float vAlpha;
    varying float vTurn;
    varying float vPhase;
    void main() {
      float c = cos(vTurn);
      float s = sin(vTurn);
      vec2 p = mat2(c, -s, s, c) * vPlace;
      p.y *= 1.35;
      float rough = 0.72 + 0.16 * sin(atan(p.y, p.x) * 3.0 + vPhase);
      float mask = smoothstep(rough, rough - 0.25, length(p));
      float alpha = mask * vAlpha * 0.78;
      if (alpha < 0.02) discard;
      vec3 color = vTint * mix(vec3(0.9), uAmbience, 0.45);
      gl_FragColor = vec4(color * alpha, alpha * 0.85);
    }
  `,
});

const ashEmberMaterial = billboardMaterial({
  uniforms: weatherUniforms,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec3 spot;
    attribute vec3 velocity;
    attribute vec4 look; // size, phase, flickerRate, swirl
    attribute vec3 tint;
    uniform float uWeatherTime;
    uniform vec3 uWeatherBox;
    uniform float uWeatherFloor;
    varying vec2 vPlace;
    varying vec3 vTint;
    varying float vGlow;
    void main() {
      vec3 travelled = mod(spot + velocity * uWeatherTime, uWeatherBox);
      vec3 inBox = travelled / uWeatherBox;
      vec3 p = travelled - vec3(uWeatherBox.x * 0.5, -uWeatherFloor, uWeatherBox.z * 0.5);
      p.x += sin(uWeatherTime * 2.2 + look.y) * look.w;
      p.z += cos(uWeatherTime * 1.8 + look.y * 1.4) * look.w;

      vec3 border = smoothstep(vec3(0.0), vec3(0.14), inBox) * smoothstep(vec3(1.0), vec3(0.84), inBox);
      float pulse = 0.65 + 0.35 * sin(uWeatherTime * look.z + look.y * 5.0);
      p += (cameraRight() * position.x + cameraUp() * position.y) * look.x * (0.82 + 0.28 * pulse);
      vPlace = position.xy * 2.0;
      vTint = tint;
      vGlow = border.x * border.y * border.z * pulse;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vPlace;
    varying vec3 vTint;
    varying float vGlow;
    void main() {
      float d = length(vPlace);
      float hot = smoothstep(0.42, 0.08, d) * 1.7;
      float halo = pow(max(0.0, 1.0 - d), 2.2) * 0.75;
      float light = (hot + halo) * vGlow;
      if (light < 0.01) discard;
      vec3 color = mix(vTint, vec3(1.0, 0.94, 0.68), smoothstep(0.35, 0.05, d));
      gl_FragColor = vec4(color * light, 0.0);
    }
  `,
});

// ---------------------------------------------------------------------------
// ASTRAL ECLIPSE — Rising golden-violet starlight motes + sky-aura rings
// ---------------------------------------------------------------------------
const eclipseMoteMaterial = billboardMaterial({
  uniforms: weatherUniforms,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec3 spot;
    attribute vec3 velocity;
    attribute vec4 look; // size, phase, twinkleRate, sway
    attribute vec3 tint;
    uniform float uWeatherTime;
    uniform vec3 uWeatherBox;
    uniform float uWeatherFloor;
    varying vec2 vPlace;
    varying vec3 vTint;
    varying float vAlpha;
    varying float vTwinkle;
    void main() {
      vec3 travelled = mod(spot + velocity * uWeatherTime, uWeatherBox);
      vec3 inBox = travelled / uWeatherBox;
      vec3 p = travelled - vec3(uWeatherBox.x * 0.5, -uWeatherFloor, uWeatherBox.z * 0.5);
      p.x += sin(uWeatherTime * 0.9 + look.y) * look.w;
      p.z += cos(uWeatherTime * 0.75 + look.y * 1.6) * look.w;

      vec3 border = smoothstep(vec3(0.0), vec3(0.14), inBox) * smoothstep(vec3(1.0), vec3(0.84), inBox);
      p += (cameraRight() * position.x + cameraUp() * position.y) * look.x;
      vPlace = position.xy * 2.0;
      vTint = tint;
      vAlpha = border.x * border.y * border.z;
      vTwinkle = 0.55 + 0.45 * sin(uWeatherTime * look.z + look.y * 6.0);
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vPlace;
    varying vec3 vTint;
    varying float vAlpha;
    varying float vTwinkle;
    void main() {
      vec2 p = vPlace;
      float d = length(p);
      vec2 crossRay = 0.045 / (abs(p) + 0.045) * max(vec2(0.0), 1.0 - abs(p.yx));
      float star = (crossRay.x + crossRay.y) * 0.52 * max(0.0, 1.0 - d);
      float core = smoothstep(0.28, 0.0, d) * 1.15;
      float halo = pow(max(0.0, 1.0 - d), 2.5) * 0.45;
      float light = (star + core + halo) * vAlpha * vTwinkle;
      if (light < 0.01) discard;
      vec3 color = mix(vTint, vec3(1.0, 0.97, 0.88), smoothstep(0.22, 0.0, d));
      gl_FragColor = vec4(color * light, 0.0);
    }
  `,
});

const eclipseRingMaterial = billboardMaterial({
  uniforms: weatherUniforms,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec3 spot;
    attribute vec4 look; // radius, phase, riseSpeed, alpha
    attribute vec3 tint;
    uniform float uWeatherTime;
    varying vec2 vPlace;
    varying vec3 vTint;
    varying float vAlpha;
    varying float vPhase;
    void main() {
      float age = fract(uWeatherTime * look.z + look.y);
      float radius = look.x * (0.72 + age * 0.55);
      vec3 p = spot + vec3(position.x * radius * 2.0, age * 5.6, position.y * radius * 2.0);
      vPlace = position.xy * 2.0;
      vTint = tint;
      vPhase = look.y;
      vAlpha = look.w * sin(age * 3.14159);
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uWeatherTime;
    varying vec2 vPlace;
    varying vec3 vTint;
    varying float vAlpha;
    varying float vPhase;
    void main() {
      float d = length(vPlace);
      float angle = atan(vPlace.y, vPlace.x);
      float shimmer = 0.72 + 0.28 * sin(angle * 6.0 + uWeatherTime * 1.4 + vPhase * 9.0);
      float ring = smoothstep(0.14, 0.0, abs(d - 0.82)) * shimmer;
      float inner = smoothstep(0.08, 0.0, abs(d - 0.62)) * 0.4;
      float light = (ring + inner) * vAlpha * softEdge(0.6);
      if (light < 0.01) discard;
      gl_FragColor = vec4(vTint * light, 0.0);
    }
  `,
});

const toRgb = (hex) => new THREE.Color(hex).toArray();

/**
 * Live 3D atmospheric weather effects for DioramaWorld.
 * Supports: 'clear' | 'rain' | 'gale' | 'ashfall' | 'eclipse'.
 */
export class BattleWeather3D {
  constructor(world) {
    this.world = world;
    this.group = new THREE.Group();
    this.group.name = 'BattleWeather3D';
    this.weatherId = 'clear';
    this.weatherTime = 0;
    this.boxSize = new THREE.Vector3(world.w + 5, 8.5, world.d + 5);
    this.layers = new Map();
    this.group.visible = false;
  }

  setWeather(weatherId) {
    const next = VALID_WEATHERS.has(weatherId) ? weatherId : 'clear';
    this.weatherId = next;
    weatherUniforms.uWeatherBox.value.copy(this.boxSize);

    for (const [id, layer] of this.layers) {
      layer.visible = id === next;
    }
    if (next === 'clear') {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    if (!this.layers.has(next)) {
      const built = this._buildLayer(next);
      this.layers.set(next, built);
      this.group.add(built);
    }
    this.layers.get(next).visible = true;
  }

  _buildLayer(weatherId) {
    const layer = new THREE.Group();
    layer.name = `weather_${weatherId}`;
    switch (weatherId) {
      case 'rain':
        this._populateRain(layer);
        break;
      case 'gale':
        this._populateGale(layer);
        break;
      case 'ashfall':
        this._populateAshfall(layer);
        break;
      case 'eclipse':
        this._populateEclipse(layer);
        break;
      default:
        break;
    }
    return layer;
  }

  _populateRain(layer) {
    const { x: bx, y: by, z: bz } = this.boxSize;
    const count = 175;
    const streaks = { spot: [], velocity: [], look: [] };
    for (let i = 0; i < count; i++) {
      const s = i + 11;
      const speed = 11.5 + hash2(s, 4) * 4.5;
      streaks.spot.push([hash2(s, 1) * bx, hash2(s, 2) * by, hash2(s, 3) * bz]);
      streaks.velocity.push([1.85 + hash2(s, 5) * 0.55, -speed, 0.95 + hash2(s, 6) * 0.35]);
      streaks.look.push([0.024 + hash2(s, 7) * 0.016, 0.58 + hash2(s, 8) * 0.38, s * 0.7, 0.38 + hash2(s, 9) * 0.28]);
    }
    const streakMesh = createBillboards(streaks, rainStreakMaterial, 7);
    if (streakMesh) layer.add(streakMesh);

    // Collect real tile tops so splash ripples land crisply on terrain & water surfaces
    const surfaceCells = [];
    this.world.terrain.forEachCell((cell) => {
      if (!cell.blocked) surfaceCells.push(cell);
    });
    if (surfaceCells.length === 0) return;

    const rippleCount = Math.min(54, Math.max(20, Math.floor(surfaceCells.length * 0.65)));
    const ripples = { spot: [], look: [] };
    for (let i = 0; i < rippleCount; i++) {
      const s = i + 101;
      const cell = surfaceCells[Math.floor(hash2(s, 1) * surfaceCells.length)];
      const pos = this.world.gridToWorld(cell.gx, cell.gz, cell.h);
      if (cell.t === 'water') {
        pos.y = (this.world.terrain.waterLevelAt(cell.gx, cell.gz) ?? pos.y + 0.18) + 0.018;
      } else {
        pos.y += (cell.stair ? STEP_RISE * 2 : 0) + 0.024;
      }
      const jx = (hash2(s, 2) - 0.5) * 0.58;
      const jz = (hash2(s, 3) - 0.5) * 0.58;
      ripples.spot.push([pos.x + jx, pos.y, pos.z + jz]);
      ripples.look.push([0.2 + hash2(s, 4) * 0.14, hash2(s, 5), 1.45 + hash2(s, 6) * 1.15, 0.55 + hash2(s, 7) * 0.3]);
    }
    const rippleMesh = createBillboards(ripples, rainRippleMaterial, 4);
    if (rippleMesh) layer.add(rippleMesh);
  }

  _populateGale(layer) {
    const { x: bx, y: by, z: bz } = this.boxSize;
    const ribbonColors = [0xdffcf0, 0xfff3c8, 0xb8f2dc, 0xe8fff5];
    const ribbons = { spot: [], velocity: [], look: [], tint: [] };
    for (let i = 0; i < 36; i++) {
      const s = i + 211;
      const speed = 5.6 + hash2(s, 4) * 3.4;
      ribbons.spot.push([hash2(s, 1) * bx, (0.14 + hash2(s, 2) * 0.72) * by, hash2(s, 3) * bz]);
      ribbons.velocity.push([speed, -0.18 + hash2(s, 5) * 0.48, speed * 0.42]);
      ribbons.look.push([0.11 + hash2(s, 6) * 0.09, 1.85 + hash2(s, 7) * 1.4, s * 1.13, 0.3 + hash2(s, 8) * 0.22]);
      ribbons.tint.push(toRgb(ribbonColors[i % ribbonColors.length]));
    }
    const ribbonMesh = createBillboards(ribbons, galeRibbonMaterial, 6);
    if (ribbonMesh) layer.add(ribbonMesh);

    const leafColors = [0x5ec44e, 0x92df5c, 0xf2cf5a, 0x45a344, 0xffe48a, 0x74d47c];
    const leaves = { spot: [], velocity: [], look: [], tint: [] };
    for (let i = 0; i < 76; i++) {
      const s = i + 307;
      const speed = 3.8 + hash2(s, 4) * 2.8;
      leaves.spot.push([hash2(s, 1) * bx, (0.08 + hash2(s, 2) * 0.8) * by, hash2(s, 3) * bz]);
      leaves.velocity.push([speed, -0.55 + hash2(s, 5) * 0.95, speed * 0.44 + (hash2(s, 6) - 0.5) * 0.8]);
      leaves.look.push([0.11 + hash2(s, 7) * 0.08, s * 0.91, 2.2 + hash2(s, 8) * 2.8, 0.25 + hash2(s, 9) * 0.32]);
      leaves.tint.push(toRgb(leafColors[i % leafColors.length]));
    }
    const leafMesh = createBillboards(leaves, galeLeafMaterial, 7);
    if (leafMesh) layer.add(leafMesh);
  }

  _populateAshfall(layer) {
    const { x: bx, y: by, z: bz } = this.boxSize;
    const ashColors = [0xb2a59c, 0x857a74, 0xcab8a6, 0xd8925a, 0x6c635f];
    const flakes = { spot: [], velocity: [], look: [], tint: [] };
    for (let i = 0; i < 95; i++) {
      const s = i + 409;
      flakes.spot.push([hash2(s, 1) * bx, hash2(s, 2) * by, hash2(s, 3) * bz]);
      flakes.velocity.push([0.65 + hash2(s, 4) * 0.65, -(0.85 + hash2(s, 5) * 0.75), 0.3 + hash2(s, 6) * 0.45]);
      flakes.look.push([0.075 + hash2(s, 7) * 0.075, s * 0.77, 1.1 + hash2(s, 8) * 1.9, 0.24 + hash2(s, 9) * 0.34]);
      flakes.tint.push(toRgb(ashColors[i % ashColors.length]));
    }
    const flakeMesh = createBillboards(flakes, ashFlakeMaterial, 6);
    if (flakeMesh) layer.add(flakeMesh);

    const emberColors = [0xff4b24, 0xff822e, 0xffba48, 0xff6230];
    const embers = { spot: [], velocity: [], look: [], tint: [] };
    for (let i = 0; i < 64; i++) {
      const s = i + 521;
      embers.spot.push([hash2(s, 1) * bx, hash2(s, 2) * by, hash2(s, 3) * bz]);
      embers.velocity.push([0.38 + hash2(s, 4) * 0.55, 1.35 + hash2(s, 5) * 1.25, -0.22 + hash2(s, 6) * 0.44]);
      embers.look.push([0.11 + hash2(s, 7) * 0.1, s * 1.19, 6.5 + hash2(s, 8) * 5.0, 0.22 + hash2(s, 9) * 0.3]);
      embers.tint.push(toRgb(emberColors[i % emberColors.length]));
    }
    const emberMesh = createBillboards(embers, ashEmberMaterial, 7);
    if (emberMesh) layer.add(emberMesh);
  }

  _populateEclipse(layer) {
    const { x: bx, y: by, z: bz } = this.boxSize;
    const moteColors = [0xffe084, 0xc79bff, 0x9b74ff, 0xfff2c2, 0xe0b4ff];
    const motes = { spot: [], velocity: [], look: [], tint: [] };
    for (let i = 0; i < 88; i++) {
      const s = i + 631;
      motes.spot.push([hash2(s, 1) * bx, hash2(s, 2) * by, hash2(s, 3) * bz]);
      motes.velocity.push([(hash2(s, 4) - 0.5) * 0.22, 0.42 + hash2(s, 5) * 0.56, (hash2(s, 6) - 0.5) * 0.22]);
      motes.look.push([0.16 + hash2(s, 7) * 0.18, s * 0.93, 2.2 + hash2(s, 8) * 2.4, 0.18 + hash2(s, 9) * 0.28]);
      motes.tint.push(toRgb(moteColors[i % moteColors.length]));
    }
    const moteMesh = createBillboards(motes, eclipseMoteMaterial, 6);
    if (moteMesh) layer.add(moteMesh);

    // Subtle luminescent sky-aura shimmer rings rising from the abyss around the island rim
    const reach = Math.hypot(this.world.w, this.world.d) * 0.5;
    const ringColors = [0xc292ff, 0xffdc7e, 0xa87aff, 0xf2c9ff];
    const rings = { spot: [], look: [], tint: [] };
    for (let i = 0; i < 12; i++) {
      const s = i + 739;
      const angle = (i / 12) * Math.PI * 2 + hash2(s, 1) * 0.35;
      const dist = i < 3 ? reach * 0.35 * hash2(s, 2) : reach * (0.82 + hash2(s, 2) * 0.46);
      rings.spot.push([Math.cos(angle) * dist, -1.6 - hash2(s, 3) * 1.1, Math.sin(angle) * dist]);
      rings.look.push([1.15 + hash2(s, 4) * 1.25, hash2(s, 5), 0.14 + hash2(s, 6) * 0.08, 0.22 + hash2(s, 7) * 0.14]);
      rings.tint.push(toRgb(ringColors[i % ringColors.length]));
    }
    const ringMesh = createBillboards(rings, eclipseRingMaterial, 5);
    if (ringMesh) layer.add(ringMesh);
  }

  update(_elapsed, dt) {
    if (this.weatherId === 'clear' || !this.group.visible) return;
    const pace = prefersReducedMotion() ? 0.16 : 1;
    this.weatherTime += Math.min(dt, 0.1) * pace;
    weatherUniforms.uWeatherTime.value = this.weatherTime;
    weatherUniforms.uWeatherBox.value.copy(this.boxSize);
  }

  dispose() {
    for (const layer of this.layers.values()) {
      layer.traverse((object) => object.geometry?.dispose());
    }
    this.layers.clear();
    this.group.clear();
  }
}
