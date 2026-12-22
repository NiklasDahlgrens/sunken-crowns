import * as THREE from 'three';
import { OPAQUE, billboardMaterial, createBillboards } from './billboards.js';
import { CLOUD_KINDS, drawCloud } from './clouds.js';
import { worldUniforms } from './materials.js';
import { paintTexture } from './paint.js';
import { hash2, shadeVertices } from './shapes.js';

// What floats around an island: clouds, distant isles, shafts of light and wildlife. Everything moves on the GPU,
// in one draw call each.

const toColor = (hex) => new THREE.Color(hex).toArray();

/** Half the diagonal of a map, in world units. Scenery around the island keeps its distance with it. */
const reachOf = (world) => Math.hypot(world.w, world.d) / 2;

const cloudMaterial = billboardMaterial({
  uniforms: {
    tCloud: { value: null },
    uLight: { value: new THREE.Color() },
    uShade: { value: new THREE.Color() },
  },
  vertexShader: /* glsl */ `
    attribute vec3 spot;
    attribute vec4 look; // size, phase, kind, density
    uniform float uDrift;
    varying vec2 vUv;
    varying vec2 vShape;
    varying float vDensity;
    void main() {
      vShape = position.xy + 0.5;
      vUv = vec2((vShape.x * 0.96 + 0.02 + look.z) / ${CLOUD_KINDS}.0, vShape.y);
      vDensity = look.w;
      vec3 p = spot;
      p.y += sin(uDrift * 0.4 + look.y) * 0.16;
      p += cameraRight() * (position.x * look.x + sin(uDrift * 0.09 + look.y) * 0.9);
      p += cameraUp() * position.y * look.x * 0.46;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tCloud;
    uniform sampler2D uNoise;
    uniform vec3 uLight;
    uniform vec3 uShade;
    uniform vec3 uAmbience;
    uniform float uDrift;
    varying vec2 vUv;
    varying vec2 vShape;
    varying float vDensity;
    void main() {
      float billow = texture2D(uNoise, vUv * vec2(0.5, 0.25) + uDrift * vec2(0.004, 0.0015)).r - 0.5;
      vec4 cloud = texture2D(tCloud, vUv + vec2(billow * 0.03, billow * 0.06));
      float light = clamp(cloud.r + billow * 0.2, 0.0, 1.0);
      float alpha = cloud.a * vDensity;
      gl_FragColor = vec4(mix(uShade, uLight, light) * uAmbience * alpha, alpha);
    }
  `,
});

/** All cloud shapes side by side. Red holds the light on the cloud, so that every theme can colour it. */
function paintCloudArt() {
  const clouds = Array.from({ length: CLOUD_KINDS }, (_, kind) => drawCloud(kind, [255, 0, 0], [0, 0, 0]));
  const { width, height } = clouds[0];
  const art = paintTexture(width * CLOUD_KINDS, height, (ctx) => {
    clouds.forEach((cloud, i) => ctx.drawImage(cloud, i * width, 0));
  });
  art.colorSpace = THREE.NoColorSpace;
  return art;
}

/** A loose ring of clouds below the rim of the island, never in front of its tiles. */
export function createClouds(world, theme) {
  const { tCloud, uLight, uShade } = cloudMaterial.uniforms;
  tCloud.value ??= paintCloudArt();
  uLight.value.setHex(theme.clouds.light);
  uShade.value.setHex(theme.clouds.shade);
  const count = 12;
  const reach = reachOf(world);
  const clouds = { spot: [], look: [] };
  for (let i = 0; i < count; i++) {
    const angle = ((i + hash2(i, 1) * 0.6) / count) * Math.PI * 2;
    const distance = reach * (0.98 + hash2(i, 2) * 0.45);
    const depth = 1.5 + hash2(i, 3) * 2.6 + (i % 3 === 0 ? 1.1 : 0);
    clouds.spot.push([Math.cos(angle) * distance, -depth, Math.sin(angle) * distance]);
    clouds.look.push([3.8 + hash2(i, 4) * 2.8, i * 1.4, i % CLOUD_KINDS, theme.clouds.density ?? 0.94]);
  }
  return createBillboards(clouds, cloudMaterial);
}

/** One floating isle: terraced meadows on top, rock tapering below, trees and an old tower. */
function buildIsle(seed, theme) {
  const parts = [];
  const add = (geometry, hex, [x, y, z], depthFade = false) => {
    const base = new THREE.Color(hex);
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.computeVertexNormals();
    flat.translate(x, y, z);
    shadeVertices(flat, (px, py, pz, ny) => {
      const light = 0.74 + ny * 0.26 + (depthFade ? Math.max(-0.3, py * 0.08) : 0);
      return [base.r * light, base.g * light, base.b * light];
    });
    parts.push(flat);
  };
  const ragged = (geometry, amount) => {
    const { position } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      const reach = 1 + (hash2(Math.round(Math.atan2(z, x) * 4) + Math.round(y * 4) * 7, seed) - 0.5) * amount;
      position.setXYZ(i, x * reach, y, z * reach);
    }
    return geometry;
  };
  const size = 0.8 + hash2(seed, 1) * 0.6;
  const depth = 1.3 + hash2(seed, 2) * 1.3;
  const rock = ragged(new THREE.CylinderGeometry(size * 0.86, size * 0.08, depth, 11, 5), 0.3);
  add(rock, theme.isles.rock, [0, -depth / 2, 0], true);
  let [top, reach] = [0, size];
  for (let step = 0; step < 3; step++) {
    const height = 0.1 + step * 0.08;
    const shift = (size - reach) * 0.5;
    const terrace = ragged(new THREE.CylinderGeometry(reach, reach * 1.03, height, 11), 0.2);
    add(terrace, theme.isles.meadow, [shift, top + height / 2, -shift]);
    top += height;
    reach *= 0.66;
  }
  const trees = 9;
  for (let i = 0; i < trees; i++) {
    const angle = (i / trees + hash2(seed, i + 5) * 0.08) * Math.PI * 2;
    const height = 0.2 + hash2(i, seed) * 0.2;
    const distance = size * (0.72 + hash2(i, seed + 2) * 0.16);
    const spot = [Math.cos(angle) * distance, 0.1 + height / 2, Math.sin(angle) * distance];
    add(new THREE.ConeGeometry(0.075, height, 5), theme.isles.trees, spot);
  }
  if (seed % 2 === 0) {
    const shift = size * 0.28;
    add(new THREE.CylinderGeometry(0.075, 0.1, 0.55, 6), theme.isles.tower, [shift, top + 0.24, -shift]);
    add(new THREE.ConeGeometry(0.14, 0.22, 6), theme.isles.roof, [shift, top + 0.62, -shift]);
  }
  return parts;
}

/** Isles dissolve into the sky, which is sampled where they stand on screen. */
const isleMaterial = new THREE.ShaderMaterial({
  uniforms: worldUniforms,
  vertexShader: /* glsl */ `
    attribute vec3 color;
    attribute float isle;
    uniform float uDrift;
    varying vec3 vColor;
    varying vec2 vScreen;
    varying float vHaze;
    void main() {
      vColor = color;
      vec3 p = position;
      p.y += sin(uDrift * 0.25 + isle) * 0.14;
      vHaze = clamp(0.55 - (position.y + 4.6) * 0.16, 0.46, 1.0);
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      vScreen = gl_Position.xy * 0.5 + 0.5;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uSky;
    uniform vec3 uAmbience;
    varying vec3 vColor;
    varying vec2 vScreen;
    varying float vHaze;
    void main() {
      gl_FragColor = vec4(mix(vColor * uAmbience, texture2D(uSky, vScreen).rgb, vHaze), 1.0);
    }
  `,
});

/** A ring of isles on the horizon. */
export function createIsles(world, theme) {
  const count = 8;
  const data = { position: [], color: [], isle: [] };
  const spot = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const angle = ((i + 0.5) / count) * Math.PI * 2 + Math.PI / 4;
    const distance = reachOf(world) + 7 + hash2(i, 7) * 2.6;
    const y = -4 + (hash2(i, 8) - 0.5) * 2.4;
    spot.makeRotationY(i * 1.3).setPosition(Math.cos(angle) * distance, y, Math.sin(angle) * distance);
    for (const geometry of buildIsle(i, theme)) {
      geometry.applyMatrix4(spot);
      data.position.push(...geometry.attributes.position.array);
      data.color.push(...geometry.attributes.color.array);
      for (let v = 0; v < geometry.attributes.position.count; v++) data.isle.push(i * 1.9);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.color, 3));
  geometry.setAttribute('isle', new THREE.Float32BufferAttribute(data.isle, 1));
  return new THREE.Mesh(geometry, isleMaterial);
}

const beamMaterial = billboardMaterial({
  depthTest: false,
  vertexShader: /* glsl */ `
    attribute vec2 spot; // position on the picture plane
    attribute vec4 look; // width, length, phase, strength
    uniform float uDrift;
    varying vec2 vPlace;
    varying vec2 vLook;
    void main() {
      vPlace = position.xy + 0.5;
      vLook = look.zw;
      float x = position.x * look.x * (1.35 - vPlace.y * 0.7);
      float y = position.y * look.y;
      vec2 leaning = vec2(x * 0.88 - y * 0.47, x * 0.47 + y * 0.88);
      leaning += spot + vec2(sin(uDrift * 0.07 + look.z) * 0.5, 0.0);
      vec3 p = cameraRight() * leaning.x + cameraUp() * leaning.y;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uNoise;
    uniform vec3 uBeam;
    uniform float uDrift;
    varying vec2 vPlace;
    varying vec2 vLook;
    void main() {
      float across = abs(vPlace.x - 0.5) * 2.0;
      float strands = texture2D(uNoise, vec2(vPlace.x * 0.35 + vLook.x + uDrift * 0.003, uDrift * 0.004)).b;
      float swell = 0.75 + 0.25 * sin(uDrift * 0.22 + vLook.x * 9.0);
      float soft = pow(max(0.0, 1.0 - across * across), 2.2) * (0.35 + strands * 1.1);
      float fade = smoothstep(0.0, 0.55, vPlace.y) * smoothstep(1.0, 0.72, vPlace.y);
      gl_FragColor = vec4(uBeam * soft * fade * swell * vLook.y, 0.0);
    }
  `,
});

/**
 * Shafts of sunlight that lean across the picture, whatever side the camera looks from. They light terrain
 * and sky; sprites are drawn after them and keep their painted colours.
 */
export function createSunbeams(world) {
  const reach = reachOf(world);
  const beams = {
    spot: [[-0.62, 0.36], [-0.2, 0.5], [0.3, 0.42], [0.72, 0.3]].map(([x, y]) => [x * reach, y * reach]),
    look: [[0.38, 2, 0.1, 0.9], [0.53, 2.3, 2.3, 1], [0.33, 2, 4.2, 0.8], [0.47, 1.9, 5.5, 0.6]].map(
      ([width, length, phase, strength]) => [width * reach, length * reach, phase, strength]
    ),
  };
  return createBillboards(beams, beamMaterial, -2);
}

const wingMaterial = billboardMaterial({
  ...OPAQUE,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute float side; // -1 left wing, 1 right wing, 0 body
    attribute vec4 orbit; // centre and radius
    attribute vec4 look; // size, phase, speed, beats per second
    attribute vec3 tint;
    uniform float uTime;
    varying vec3 vTint;
    vec3 along(float t) {
      float wide = orbit.w;
      float rise = sin(t * 2.7) * 0.05 + sin(t * 1.3) * 0.06;
      return orbit.xyz + vec3(cos(t), rise, sin(t) * 0.8) * wide;
    }
    void main() {
      float t = uTime * look.z + look.y;
      vec3 centre = along(t);
      vec3 ahead = normalize(along(t + 0.05) - centre);
      vec3 outward = normalize(cross(vec3(0.0, 1.0, 0.0), ahead));
      float effort = mix(0.12, 1.0, smoothstep(-0.3, 0.5, sin(uTime * 0.7 + look.y * 2.0))); // gliding or flapping
      float stroke = uTime * look.w + look.y;
      float span = abs(position.x) * abs(side);
      float lift = min(span, 0.45) * (0.24 + 0.42 * effort * sin(stroke)); // the wrist leads, the tip follows
      lift += max(0.0, span - 0.45) * (-0.3 + 0.7 * effort * sin(stroke - 0.9));
      vec3 p = centre + (outward * position.x + ahead * position.z) * look.x;
      p.y += (lift + position.y) * look.x;
      float shade = side == 0.0 ? 0.92 + position.y : 0.94 + 0.06 * side;
      vTint = tint * shade * mix(1.0, 0.45, smoothstep(0.7, 0.8, span)); // dark wing tips
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uAmbience;
    varying vec3 vTint;
    void main() {
      gl_FragColor = vec4(vTint * uAmbience, 1.0);
    }
  `,
});

/** Birds that circle the island and butterflies over its meadows. */
export function createWildlife(world, theme) {
  const { birds, butterflies } = theme.wildlife;
  const flock = { orbit: [], look: [], tint: [] };
  const reach = reachOf(world);
  for (let i = 0; i < birds.count; i++) {
    flock.orbit.push([0, 3.6 + i * 0.55, 0, reach + 0.6 + (i % 3) * 0.9]);
    flock.look.push([0.3, i * 0.42 + Math.floor(i / 3) * 3.1, 0.2 + (i % 2) * 0.012, 7.5]);
    flock.tint.push(toColor(birds.color));
  }
  const meadows = [];
  world.terrain.forEachCell((cell) => cell.t === 'grass' && !cell.blocked && meadows.push(cell));
  for (let i = 0; i < butterflies.count && meadows.length > 0; i++) {
    const { gx, gz, h } = meadows[Math.floor(hash2(i, 5) * meadows.length)];
    const { x, y, z } = world.gridToWorld(gx, gz, h);
    flock.orbit.push([x, y + 0.75 + hash2(i, 6) * 0.4, z, 0.45 + hash2(i, 7) * 0.4]);
    flock.look.push([0.085, i * 2.1, 0.9 + hash2(i, 8) * 0.4, 17]);
    flock.tint.push(toColor(butterflies.colors[i % butterflies.colors.length]));
  }
  const mesh = createBillboards(flock, wingMaterial);
  if (!mesh) return null;
  const wings = [-1, 1].flatMap(shapeWing);
  const corners = [...wings, ...shapeBody()];
  const sides = corners.map(([x], i) => (i < wings.length ? Math.sign(x) : 0));
  mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners.flat(), 3));
  mesh.geometry.setAttribute('side', new THREE.Float32BufferAttribute(sides, 1));
  mesh.geometry.setIndex(null);
  return mesh;
}

/** Triangles of a slender wing, one unit long: broad to the wrist, then swept back to a point. */
function shapeWing(side) {
  // span, front and back edge
  const ribs = [[0.03, 0.17, -0.12], [0.45, 0.25, -0.06], [0.76, 0.1, -0.08], [1, -0.16, -0.18]];
  return ribs.slice(1).flatMap(([x1, front1, back1], i) => {
    const [x0, front0, back0] = ribs[i];
    const [a, b, c, d] = [[x0, front0], [x0, back0], [x1, back1], [x1, front1]].map(([x, z]) => [x * side, 0, z]);
    return [a, b, c, a, c, d];
  });
}

/** Triangles of the body: a spindle from beak to tail and a small fan of tail feathers. */
function shapeBody() {
  const [beak, tail] = [[0, 0.02, 0.42], [0, 0, -0.3]];
  const belt = [[0.085, 0, 0.1], [0, 0.085, 0.1], [-0.085, 0, 0.1], [0, -0.07, 0.1]];
  const skin = belt.flatMap((corner, i) => [corner, belt[(i + 1) % 4], beak, belt[(i + 1) % 4], corner, tail]);
  return [...skin, [0, 0.01, -0.16], [0.1, 0.01, -0.46], [-0.1, 0.01, -0.46]];
}

const shrubMaterial = billboardMaterial({
  ...OPAQUE,
  uniforms: { tShrub: { value: null } },
  vertexShader: /* glsl */ `
    attribute vec3 spot;
    attribute vec2 look; // size, phase
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vUv = position.xy + 0.5;
      vec3 p = spot + vec3(0.0, vUv.y * look.x * 0.92, 0.0);
      p += cameraRight() * (position.x * look.x + sin(uTime * 1.9 + look.y) * 0.035 * vUv.y);
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tShrub;
    varying vec2 vUv;
    void main() {
      vec4 color = texture2D(tShrub, vUv);
      if (color.a < 0.35) discard;
      gl_FragColor = vec4(color.rgb, 1.0);
    }
  `,
});

/** Painted shrubs of the storybook art mode, upright like the unit sprites. */
export function createShrubs(world, texture) {
  shrubMaterial.uniforms.tShrub.value = texture;
  const shrubs = { spot: [], look: [] };
  world.terrain.forEachCell(({ gx, gz, h, t, blocked }) => {
    const isRim = !world.getCell(gx - 1, gz) || !world.getCell(gx + 1, gz) || !world.getCell(gx, gz + 1);
    if (t !== 'grass' || blocked || !isRim || (gx + gz) % 3 !== 0 || shrubs.spot.length === 4) return;
    const { x, y, z } = world.gridToWorld(gx, gz, h);
    shrubs.spot.push([x + 0.26, y - 0.02, z + 0.24]);
    shrubs.look.push([0.78, gx * 1.4]);
  });
  return createBillboards(shrubs, shrubMaterial);
}
