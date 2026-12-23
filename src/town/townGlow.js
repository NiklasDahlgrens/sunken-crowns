import * as THREE from 'three';
import { uprightPoint } from './perspective.js';

// Lights that come on in the evening: windows, lanterns, hearths.

const GLOW_VERTEX = /* glsl */ `
  attribute vec4 lamp; // corner x, corner y, seed, flicker
  attribute vec3 tint;
  uniform float uTime;
  varying vec2 vCorner;
  varying vec3 vTint;
  void main() {
    vCorner = lamp.xy;
    float calm = 0.93 + 0.07 * sin(uTime * 1.3 + lamp.z * 5.0);
    float fire = 0.78 + 0.14 * sin(uTime * 9.0 + lamp.z) + 0.1 * sin(uTime * 17.0 + lamp.z * 3.0);
    vTint = tint * mix(calm, fire, lamp.w);
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;

// A lit window: a bright pane in the middle and a halo around it.
const GLOW_FRAGMENT = /* glsl */ `
  varying vec2 vCorner;
  varying vec3 vTint;
  void main() {
    vec2 p = abs(vCorner) * 4.0;
    float pane = (1.0 - smoothstep(0.7, 1.15, p.x)) * (1.0 - smoothstep(0.7, 1.15, p.y));
    float halo = pow(max(0.0, 1.0 - length(vCorner)), 2.4);
    gl_FragColor = vec4(vTint * (pane * 0.5 + halo * 0.5), 0.0);
  }
`;

/** All lit windows of houses at the same depth share one mesh. */
export function addWindows(scene, windows, light) {
  const disposables = [];
  for (const base of new Set(windows.map((w) => w.base))) {
    const [position, lamp, tint, index] = [[], [], [], []];
    windows.filter((w) => w.base === base).forEach(({ x, y, w, h, color = [1, 0.68, 0.28], flicker }, i) => {
      for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        position.push(...uprightPoint(x + cx * w * 2, y + cy * h * 2, base));
        lamp.push(cx, cy, i + x, flicker ? 1 : 0);
        tint.push(...color);
      }
      index.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4));
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('lamp', new THREE.Float32BufferAttribute(lamp, 4));
    geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
    geometry.setIndex(index);
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: light.uTime },
      vertexShader: GLOW_VERTEX,
      fragmentShader: GLOW_FRAGMENT,
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = base + 0.05;
    scene.add(mesh);
    disposables.push(geometry, material);
  }
  return disposables;
}
