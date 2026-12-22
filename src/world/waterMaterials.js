import * as THREE from 'three';
import { COVERING_BLEND, billboardMaterial } from './billboards.js';
import { worldUniforms } from './materials.js';
import { createRng, paintTexture, wrapped } from './paint.js';

// How water looks. The surface is painted by a shader: currents drift with the river, highlights wander over it,
// and foam gathers where the water meets something solid.

const waterUniforms = {
  uRipples: { value: null },
  uDeep: { value: new THREE.Color() },
  uMid: { value: new THREE.Color() },
  uShallow: { value: new THREE.Color() },
  uFoam: { value: new THREE.Color() },
};

/** Brush strokes for moving water: r soft currents, g crisp ripples, b foam bubbles. */
function paintRipples(ctx, w, h) {
  const rnd = createRng(1717);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const [x, y, rx, ry] = [rnd() * w, rnd() * h, 40 + rnd() * 90, 7 + rnd() * 15];
    ctx.fillStyle = `rgba(255, 0, 0, ${0.16 + rnd() * 0.24})`;
    wrapped(x, y, rx, ry, w, h, (dx, dy) => fillStroke(ctx, x + dx, y + dy, rx, ry, 0));
  }
  for (let i = 0; i < 44; i++) {
    const [x, y, rx, ry, bend] = [rnd() * w, rnd() * h, 14 + rnd() * 34, 1.6 + rnd() * 1.6, (rnd() - 0.5) * 12];
    ctx.fillStyle = `rgba(0, 255, 0, ${0.6 + rnd() * 0.4})`;
    wrapped(x, y, rx, 12, w, h, (dx, dy) => fillStroke(ctx, x + dx, y + dy, rx, ry, bend));
  }
  for (let i = 0; i < 260; i++) {
    const [x, y, r] = [rnd() * w, rnd() * h, 5 + rnd() * 15];
    ctx.strokeStyle = `rgba(0, 0, 255, ${0.35 + rnd() * 0.4})`;
    ctx.lineWidth = 3 + rnd() * 4;
    wrapped(x, y, r + 6, r + 6, w, h, (dx, dy) => {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
      ctx.stroke();
    });
  }
}

/** Lens-shaped stroke that tapers at both ends. */
function fillStroke(ctx, x, y, rx, ry, bend) {
  ctx.beginPath();
  ctx.moveTo(x - rx, y);
  ctx.quadraticCurveTo(x, y + bend - ry * 2, x + rx, y);
  ctx.quadraticCurveTo(x, y + bend + ry * 2, x - rx, y);
  ctx.fill();
}

const SURFACE_GLSL = /* glsl */ `
  uniform sampler2D uRipples;
  uniform vec3 uDeep;
  uniform vec3 uMid;
  uniform vec3 uShallow;
  uniform vec3 uFoam;
  uniform float uTime;
  varying vec3 vSpot;
  varying vec2 vPlace;
  varying vec4 vEdges;
  varying vec4 vCorners;
  varying vec2 vFlow;

  /** Distance to the nearest bank, 1 in open water. */
  float bankDistance() {
    vec2 p = vPlace;
    vec4 toEdge = vec4(p.x, 1.0 - p.x, p.y, 1.0 - p.y) / max(vEdges, 0.001);
    vec4 toCorner = vec4(length(p), length(p - vec2(1.0, 0.0)), length(p - 1.0), length(p - vec2(0.0, 1.0)));
    toCorner /= max(vCorners, 0.001);
    vec4 nearest = min(toEdge, toCorner);
    return min(1.0, min(min(nearest.x, nearest.y), min(nearest.z, nearest.w)));
  }

  /** Painted currents along one axis, in two layers that slide over each other. */
  vec2 current(vec2 p, float direction) {
    float drift = direction * uTime * 0.13;
    vec2 near = texture2D(uRipples, vec2(p.x * 0.42 - drift, p.y * 0.42)).rg;
    vec2 far = texture2D(uRipples, vec2(p.x * 0.29 - drift * 0.55 + 0.37, p.y * 0.31 + 0.21)).rg;
    return near * vec2(0.6, 0.85) + far * vec2(0.6, 0.55);
  }

  /** Still water: no strokes, but a slow web of light. */
  vec2 pond(vec2 p) {
    p += (texture2D(uNoise, p * 0.21 + uTime * vec2(0.006, -0.004)).rb - 0.5) * 0.5; // rounds the web
    float web = texture2D(uNoise, p * 0.23 + uTime * vec2(0.007, 0.005)).g;
    web = min(web, texture2D(uNoise, p * 0.19 - uTime * vec2(0.006, 0.008)).g);
    float swell = texture2D(uNoise, p * 0.11 + uTime * vec2(-0.009, 0.006)).r;
    return vec2(smoothstep(0.3, 0.72, swell), smoothstep(0.16, 0.6, web) * 0.6);
  }

  vec3 paintWater() {
    vec2 share = vFlow * vFlow;
    float still = clamp(1.0 - share.x - share.y, 0.0, 1.0);
    vec2 strokes = pond(vSpot.xz) * still;
    strokes += current(vSpot.xz, vFlow.x < 0.0 ? -1.0 : 1.0) * share.x;
    strokes += current(vSpot.zx, vFlow.y < 0.0 ? -1.0 : 1.0) * share.y;
    float wander = texture2D(uNoise, vSpot.xz * 0.07 + uDrift * vec2(0.017, 0.011)).r;
    float wobble = texture2D(uNoise, vSpot.xz * 0.16 + uTime * vec2(0.008, -0.006)).b;
    float bank = bankDistance();

    vec3 color = mix(uDeep, uMid, clamp(strokes.x * 1.15 + wander * 0.5 - 0.1, 0.0, 1.0));
    color = mix(color, uShallow, 0.5 * smoothstep(0.5, 0.06, bank + (wobble - 0.5) * 0.3));
    color = mix(color, uShallow, 0.42 * smoothstep(0.52, 0.64, wander));
    color = mix(color, uFoam, clamp(strokes.y, 0.0, 1.0) * (0.45 + 0.4 * smoothstep(0.42, 0.6, wander)));

    float bubbles = texture2D(uRipples, vSpot.xz * 0.5 + vec2(wobble * 0.12, uTime * 0.006)).b;
    float swash = 0.035 + wobble * 0.11 + sin(uTime * 1.2 + wander * 20.0) * 0.012;
    float foam = smoothstep(swash + 0.05, swash - 0.01, bank) * (0.72 + 0.28 * bubbles);
    float echo = 0.21 + 0.035 * sin(uTime * 0.8 + wander * 16.0) + wobble * 0.08;
    foam = max(foam, smoothstep(0.024, 0.004, abs(bank - echo)) * smoothstep(0.46, 0.56, wobble) * 0.6);
    return mix(color, uFoam, foam);
  }
`;

function createSurfaceMaterial() {
  const material = new THREE.MeshLambertMaterial();
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, worldUniforms, waterUniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        attribute vec2 place;
        attribute vec4 edges;
        attribute vec4 corners;
        attribute vec2 flow;
        varying vec3 vSpot;
        varying vec2 vPlace;
        varying vec4 vEdges;
        varying vec4 vCorners;
        varying vec2 vFlow;`
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vSpot = position;
        vPlace = place;
        vEdges = edges;
        vCorners = corners;
        vFlow = flow;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform sampler2D uNoise;\nuniform float uDrift;\n${SURFACE_GLSL}`
      )
      .replace('#include <map_fragment>', 'diffuseColor.rgb = paintWater();');
  };
  material.customProgramCacheKey = () => 'diorama-water';
  return material;
}

/** Falling sheet; see Water.buildFallGeometry for the attributes. */
export const fallMaterial = new THREE.ShaderMaterial({
  ...COVERING_BLEND,
  uniforms: { ...worldUniforms, ...waterUniforms },
  side: THREE.DoubleSide,
  forceSinglePass: true,
  vertexShader: /* glsl */ `
    attribute vec2 stream; // across -1..1, distance along the fall
    attribute float reach; // length of the fall
    varying vec2 vStream;
    varying float vReach;
    void main() {
      vStream = stream;
      vReach = reach;
      gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uRipples;
    uniform sampler2D uNoise;
    uniform vec3 uMid;
    uniform vec3 uShallow;
    uniform vec3 uFoam;
    uniform vec3 uAmbience;
    uniform float uTime;
    varying vec2 vStream;
    varying float vReach;
    void main() {
      float across = vStream.x;
      float along = vStream.y;
      float rush = uTime * 0.62;
      vec2 near = texture2D(uRipples, vec2(along * 0.36 - rush, across * 0.3 + 0.1)).rg;
      vec2 far = texture2D(uRipples, vec2(along * 0.24 - rush * 0.72, across * 0.42 + 0.6)).rg;
      float ragged = texture2D(uNoise, vec2(across * 0.4, along * 0.12 - rush * 0.3)).b;

      vec3 color = mix(uMid, uShallow, clamp(near.r * 0.9 + far.r * 0.7, 0.0, 1.0));
      color = mix(color, uFoam, clamp(near.g + far.g * 0.8, 0.0, 1.0) * 0.9);
      float crest = smoothstep(0.1, 0.2, along) * smoothstep(0.55, 0.24, along + ragged * 0.2);
      color = mix(color, uFoam, crest * 0.62);
      color = mix(color, uFoam, smoothstep(0.62, 0.98, abs(across) + ragged * 0.18) * 0.7);

      float end = smoothstep(vReach, vReach * 0.55, along + ragged * 0.5);
      float side = smoothstep(1.0, 0.9, abs(across) + (ragged - 0.5) * 0.16);
      float alpha = side * end * smoothstep(0.0, 0.1, along) * 0.96;
      gl_FragColor = vec4(color * uAmbience * alpha, alpha);
    }
  `,
});

/** Puffs of spray that rise and thin out. */
export const mistMaterial = billboardMaterial({
  uniforms: waterUniforms,
  vertexShader: /* glsl */ `
    attribute vec3 spot;
    attribute vec3 drift;
    attribute vec4 look; // size, phase, pace, strength
    uniform float uTime;
    varying vec2 vPlace;
    varying vec2 vAge;
    varying float vStrength;
    void main() {
      float age = fract(uTime * look.z + look.y);
      vPlace = position.xy * 2.0;
      vAge = vec2(age, look.y);
      vStrength = look.w * sin(age * 3.14159);
      vec3 p = spot + drift * age;
      p += (cameraRight() * position.x + cameraUp() * position.y) * look.x * (0.6 + age * 0.9);
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uNoise;
    uniform vec3 uFoam;
    uniform vec3 uAmbience;
    varying vec2 vPlace;
    varying vec2 vAge;
    varying float vStrength;
    void main() {
      float wisp = texture2D(uNoise, vPlace * 0.09 + vAge.y + vAge.x * 0.05).r;
      float puff = smoothstep(1.0, 0.15, length(vPlace) + (wisp - 0.5) * 1.1);
      float alpha = puff * vStrength * softEdge(0.4);
      gl_FragColor = vec4(uFoam * uAmbience * alpha, alpha);
    }
  `,
});

export const surfaceMaterial = createSurfaceMaterial();

/** The water of every map shares its materials; only the colours change with the theme. */
export function colourWater({ deep, mid, shallow, foam }) {
  waterUniforms.uDeep.value.setHex(deep);
  waterUniforms.uMid.value.setHex(mid);
  waterUniforms.uShallow.value.setHex(shallow);
  waterUniforms.uFoam.value.setHex(foam);
  if (waterUniforms.uRipples.value) return;
  waterUniforms.uRipples.value = paintTexture(512, 512, paintRipples, { repeat: true });
  waterUniforms.uRipples.value.colorSpace = THREE.NoColorSpace;
}
