import * as THREE from 'three';
import { billboardMaterial, createBillboards } from './billboards.js';
import { hash2 } from './shapes.js';

// Motes, petals, spray, embers, stars, bubbles and wisps that drift over a battlefield. One draw call: every
// particle wanders through a box around the island and comes back in on the other side.

const SHAPES = { mote: 0, petal: 1, ember: 2, star: 3, bubble: 4, wisp: 5 };

/** How each kind looks and moves: size range, wind [x, y, z] in units per second, and how much it swings. */
const KINDS = {
  motes: { shape: 'mote', size: [0.1, 0.2], wind: [0.06, 0.05, 0.03], swing: 0.3 },
  spray: { shape: 'mote', size: [0.05, 0.12], wind: [0.42, 0.12, 0.2], swing: 0.2 },
  petals: { shape: 'petal', size: [0.1, 0.16], wind: [0.36, -0.3, 0.16], swing: 0.5 },
  embers: { shape: 'ember', size: [0.09, 0.17], wind: [0.18, 0.42, -0.08], swing: 0.34 },
  stars: { shape: 'star', size: [0.16, 0.36], wind: [0.02, 0.03, 0.02], swing: 0.12 },
  bubbles: { shape: 'bubble', size: [0.08, 0.2], wind: [0.03, 0.34, 0.02], swing: 0.16 },
  wisps: { shape: 'wisp', size: [2.6, 4.6], wind: [0.16, 0, 0.06], swing: 0.3 },
};

const particleMaterial = billboardMaterial({
  uniforms: { uBox: { value: new THREE.Vector3() }, uFloor: { value: -0.8 } },
  vertexShader: /* glsl */ `
    attribute vec3 spot;
    attribute vec4 look; // size, phase, shape, swing
    attribute vec3 wind;
    attribute vec4 tint;
    uniform vec3 uBox;
    uniform float uFloor;
    uniform float uTime;
    uniform float uDrift;
    varying vec2 vPlace;
    varying vec4 vTint;
    varying vec2 vKind; // shape, phase
    varying float vTwinkle;
    void main() {
      vec3 travelled = mod(spot + wind * uDrift, uBox);
      vec3 inBox = travelled / uBox;
      vec3 p = travelled - vec3(uBox.x * 0.5, -uFloor, uBox.z * 0.5);
      p.xz += vec2(sin(uDrift * 0.8 + look.y), cos(uDrift * 0.6 + look.y * 1.7)) * look.w;
      p.y += sin(uDrift * 1.1 + look.y * 2.3) * look.w * 0.4;

      vPlace = position.xy * 2.0;
      vKind = vec2(look.z, look.y);
      vTwinkle = sin(uTime * 2.1 + look.y * 7.0);
      vec3 border = smoothstep(vec3(0.0), vec3(0.12), inBox) * smoothstep(vec3(1.0), vec3(0.88), inBox);
      vTint = tint * vec4(1.0, 1.0, 1.0, border.x * border.y * border.z);
      bool isWisp = look.z == ${SHAPES.wisp}.0;
      vec2 corner = position.xy * look.x * vec2(1.0, isWisp ? 0.34 : 1.0);
      p += cameraRight() * corner.x + cameraUp() * corner.y;
      vec4 view = viewMatrix * vec4(p, 1.0);
      if (isWisp) view.z += 1.2; // mist lies over the ground, not in it
      gl_Position = projectionMatrix * view;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uNoise;
    uniform vec3 uAmbience;
    uniform float uTime;
    uniform float uDrift;
    varying vec2 vPlace;
    varying vec4 vTint;
    varying vec2 vKind;
    varying float vTwinkle;

    void main() {
      vec2 p = vPlace;
      float far = length(p);
      vec3 color = vTint.rgb;
      float cover = 0.0; // how much of the scene behind is hidden
      float light = 0.0;
      if (vKind.x < 0.5) { // mote: bright grain in a soft glow
        light = (smoothstep(0.42, 0.2, far) + 0.3 * pow(max(0.0, 1.0 - far), 2.0)) * (0.72 + 0.28 * vTwinkle);
      } else if (vKind.x < 1.5) { // petal: turns over while it falls
        float turn = vKind.y + uDrift * 0.7;
        p = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p;
        p.y /= 0.35 + 0.5 * abs(sin(uDrift * 1.3 + vKind.y * 3.0));
        float width = 0.62 * (1.0 - p.x * p.x) * (0.75 + 0.25 * p.x);
        cover = smoothstep(width, width - 0.18, abs(p.y)) * step(abs(p.x), 1.0);
        color *= uAmbience * (0.82 + 0.26 * smoothstep(0.3, -0.5, p.y));
      } else if (vKind.x < 2.5) { // ember: hot heart, flickering
        light = smoothstep(0.4, 0.12, far) * 1.5 + 0.5 * pow(max(0.0, 1.0 - far), 2.0);
        light *= 0.65 + 0.35 * sin(uTime * 9.0 + vKind.y * 5.0);
      } else if (vKind.x < 3.5) { // star: four slender points
        vec2 points = 0.035 / (abs(p) + 0.035) * max(vec2(0.0), 1.0 - abs(p.yx));
        light = (points.x + points.y) * 0.55 * max(0.0, 1.0 - far) + smoothstep(0.2, 0.0, far);
        light *= smoothstep(-0.7, 0.9, vTwinkle);
      } else if (vKind.x < 4.5) { // bubble: thin rim with a glint
        light = smoothstep(0.2, 0.0, abs(far - 0.76)) * 0.7 + step(far, 0.8) * 0.07;
        light += smoothstep(0.22, 0.06, length(p - vec2(-0.3, 0.34)));
      } else { // wisp: a long breath of mist
        vec2 thread = vec2(vPlace.x * 0.16 + vKind.y, vPlace.y * 0.1);
        float veil = texture2D(uNoise, thread + uDrift * vec2(0.008, 0.002)).r;
        cover = pow(max(0.0, 1.0 - dot(p, p)), 1.4) * smoothstep(0.28, 0.72, veil) * 0.62 * softEdge(1.4);
        color *= uAmbience;
      }
      gl_FragColor = vec4(color * (cover + light), cover) * vTint.a;
    }
  `,
});

/** `ambience` lists kinds with their count and colours, see themes.js. */
export function createParticles(world, { ambience }) {
  const box = particleMaterial.uniforms.uBox.value.set(world.w + 4, 6.4, world.d + 4);
  const particles = { spot: [], look: [], wind: [], tint: [] };
  let seed = 0;
  for (const { kind, count, colors, strength = 1 } of ambience) {
    const { shape, size, wind, swing } = KINDS[kind];
    for (let i = 0; i < count; i++) {
      seed++;
      const height = shape === 'wisp' ? 0.12 + hash2(seed, 2) * 0.25 : hash2(seed, 2); // mist hugs the ground
      particles.spot.push([hash2(seed, 1) * box.x, height * box.y, hash2(seed, 3) * box.z]);
      particles.look.push([size[0] + hash2(seed, 4) * (size[1] - size[0]), seed * 0.85, SHAPES[shape], swing]);
      const pace = 0.7 + hash2(seed, 5) * 0.6;
      particles.wind.push(wind.map((speed) => speed * pace));
      particles.tint.push([...new THREE.Color(colors[i % colors.length]).toArray(), strength]);
    }
  }
  return createBillboards(particles, particleMaterial, 5);
}
