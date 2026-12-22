import * as THREE from 'three';
import { createNoiseTexture } from './noise.js';
import { createRng, dab, paintTexture, wrapped } from './paint.js';
import { CARVED_SIZE, CLIFF_SIZE, MASONRY_SIZE, ROCK_SIZE, paintTerrain } from './terrainTextures.js';

/** Read by every shader of the diorama. The world moves time on; the stage sets the light with every preset. */
export const worldUniforms = {
  uTime: { value: 0 },
  uDrift: { value: 0 }, // time for large movements, slower for players who prefer reduced motion
  uNoise: { value: null },
  uCloudShade: { value: 0 }, // how dark the shadows of passing clouds are
  uCaustics: { value: 0 }, // light dancing on the ground under water
  uAmbience: { value: new THREE.Color(1, 1, 1) }, // light on what no lamp reaches: clouds, spray, distant isles
  uBeam: { value: new THREE.Color(0, 0, 0) }, // light of the sunbeams
  uSky: { value: null }, // the painted backdrop, for things that dissolve into it
  uTerrainDepth: { value: null }, // depth of everything inked; the ink pass draws it ahead of the scene
  uDepthScale: { value: new THREE.Vector3() }, // size of a texel in it, and the distance its values span
};

export const WIND_GLSL = /* glsl */ `
  attribute vec4 wind; // sway, flutter, bob, phase
  uniform float uTime;

  vec3 applyWind(vec3 p, vec3 n) {
    float gust = sin(uTime * 1.1 + wind.w) + 0.45 * sin(uTime * 2.7 + wind.w * 2.3);
    p.xz += vec2(gust, gust * 0.55) * wind.x;
    p += n * wind.y * (0.5 + 0.5 * sin(uTime * 3.1 + wind.w + p.y * 6.0));
    p.y += sin(uTime * 1.3 + wind.w) * wind.z;
    return p;
  }
`;

const SKY_LIGHT_GLSL = /* glsl */ `
  uniform sampler2D uNoise;
  uniform float uDrift;
  uniform float uCloudShade;
  uniform float uCaustics;
  varying vec2 vGround;

  vec3 skyLight() {
    float cloud = smoothstep(0.5, 0.68, texture2D(uNoise, vGround * 0.045 + uDrift * vec2(0.006, 0.0035)).r);
    vec3 light = mix(vec3(1.0), vec3(0.7, 0.76, 0.92), cloud * uCloudShade);
    if (uCaustics > 0.0) {
      float web = texture2D(uNoise, vGround * 0.2 + uDrift * vec2(0.013, 0.009)).g;
      web = min(web, texture2D(uNoise, vGround * 0.17 - uDrift * vec2(0.011, 0.014)).g);
      light += web * uCaustics * vec3(0.75, 1.0, 0.95);
    }
    return light;
  }
`;

/** Lets a lit material sway in the wind and take on the drifting light of the sky. */
function paintedMaterial(map, { texelSize } = {}) {
  const material = new THREE.MeshLambertMaterial({ map, vertexColors: true });
  material.userData.texelSize = texelSize;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, worldUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${WIND_GLSL}\nvarying vec2 vGround;`)
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = applyWind(position, normal);
        vGround = (modelMatrix * vec4(transformed, 1.0)).xz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${SKY_LIGHT_GLSL}`)
      .replace('#include <opaque_fragment>', 'outgoingLight *= skyLight();\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => 'diorama-painted';
  return material;
}

/** Crystals and lamps: they shine by themselves, their vertex colours may go beyond white. */
function glowingMaterial() {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, worldUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${WIND_GLSL}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = applyWind(position, normal);');
  };
  material.customProgramCacheKey = () => 'diorama-glow';
  return material;
}

/** Near-white leaf dabs that give tinted foliage a brushed surface. */
function paintLeaves(ctx, w, h) {
  const rnd = createRng(3131);
  ctx.fillStyle = '#d5dbc6';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 150; i++) {
    const [x, y, r, turn] = [rnd() * w, rnd() * h, 13 + rnd() * 13, rnd() * Math.PI];
    const color = ['#ffffff', '#f6f8dc', '#b4bfa2', '#94a388'][Math.floor(rnd() * 4)];
    wrapped(x, y, r, r, w, h, (dx, dy) => dab(ctx, x + dx, y + dy, r, r * 0.5, turn, color));
  }
}

/** Near-white brush strokes for tinted metal, cloth and other small painted parts. */
function paintBrushwork(ctx, w, h) {
  const rnd = createRng(3232);
  ctx.fillStyle = '#ececec';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    const [x, y, rx, ry] = [rnd() * w, rnd() * h, 14 + rnd() * 30, 3 + rnd() * 4];
    const color = rnd() > 0.5 ? 'rgba(255, 255, 255, 0.55)' : 'rgba(150, 144, 150, 0.28)';
    wrapped(x, y, rx, rx, w, h, (dx, dy) => dab(ctx, x + dx, y + dy, rx, ry, 0.2, color));
  }
}

let shared = null;

function getSharedMaterials() {
  if (!shared) {
    worldUniforms.uNoise.value = createNoiseTexture();
    shared = {
      leaves: paintedMaterial(paintTexture(256, 256, paintLeaves, { repeat: true }), { texelSize: [0.8, 0.8] }),
      paint: paintedMaterial(paintTexture(128, 128, paintBrushwork, { repeat: true }), { texelSize: [0.6, 0.6] }),
      glow: glowingMaterial(),
    };
  }
  return shared;
}

const KEPT_KITS = 2;
const kits = new Map();

/**
 * Materials of a theme, painted on first use. The kits of the last two themes are kept: going back and forth costs
 * nothing, and a tour through all cities does not pile up textures.
 */
export function getMaterialKit(theme) {
  const own = kits.get(theme) ?? createKit(theme);
  kits.delete(theme);
  kits.set(theme, own); // the most recent one comes last
  if (kits.size > KEPT_KITS) {
    const [[oldest, { grass, stone, ...rest }]] = kits;
    for (const material of [...grass, ...stone, ...Object.values(rest)]) {
      material.map.dispose();
      material.dispose();
    }
    kits.delete(oldest);
  }
  return { ...getSharedMaterials(), ...own };
}

function createKit(theme) {
  const art = paintTerrain(theme);
  return {
    grass: art.grass.map((map) => paintedMaterial(map)),
    stone: art.stone.map((map) => paintedMaterial(map)),
    shrine: paintedMaterial(art.shrine),
    masonry: paintedMaterial(art.masonry, { texelSize: MASONRY_SIZE }),
    cliff: paintedMaterial(art.cliff, { texelSize: CLIFF_SIZE }),
    rock: paintedMaterial(art.rock, { texelSize: ROCK_SIZE }),
    planks: paintedMaterial(art.planks),
    carved: paintedMaterial(art.carved, { texelSize: CARVED_SIZE }),
  };
}
