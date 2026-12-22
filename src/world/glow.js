import * as THREE from 'three';
import { billboardMaterial, createBillboards } from './billboards.js';

/** Flames and the halos of everything that shines, collected while the props are built. */
export class GlowCollector {
  constructor() {
    this.flames = { spot: [], look: [] };
    this.halos = { spot: [], look: [], tint: [] };
  }

  addFlame({ x, y, z }, size) {
    this.flames.spot.push([x, y, z]);
    this.flames.look.push([size, this.flames.spot.length * 1.7]);
  }

  /** `strength` 0..1; the halo lies on top of the scene, softly fading out. */
  addHalo({ x, y, z }, size, color, strength, flicker = 1) {
    this.halos.spot.push([x, y, z]);
    this.halos.look.push([size, this.halos.spot.length * 2.1, strength, flicker]);
    this.halos.tint.push(new THREE.Color(color).toArray());
  }

  build() {
    return [createBillboards(this.halos, haloMaterial, 2), createBillboards(this.flames, flameMaterial, 3)];
  }
}

const flameMaterial = billboardMaterial({
  vertexShader: /* glsl */ `
    attribute vec3 spot;
    attribute vec2 look; // size, phase
    varying vec2 vPlace;
    varying float vPhase;
    void main() {
      vPlace = vec2(position.x * 2.0, position.y + 0.5);
      vPhase = look.y;
      vec3 p = spot + (cameraRight() * position.x * 0.9 + vec3(0.0, 1.25, 0.0) * (position.y + 0.42)) * look.x;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uNoise;
    uniform float uTime;
    varying vec2 vPlace;
    varying float vPhase;
    void main() {
      vec2 p = vPlace;
      float t = uTime * 0.62 + vPhase;
      float curl = texture2D(uNoise, vec2(p.x * 0.09 + vPhase, p.y * 0.16 - t * 0.55)).b - 0.5;
      p.x += curl * 1.5 * p.y + sin(uTime * 5.0 + vPhase * 3.0 + p.y * 4.0) * 0.1 * p.y;
      // A teardrop that licks upward: wide at the coals, pointed at the tip.
      float tip = 0.8 + 0.2 * sin(uTime * 7.3 + vPhase * 5.0) * 0.6;
      float height = p.y / tip;
      float width = 0.62 * sqrt(clamp(height * 5.0, 0.0, 1.0)) * pow(max(0.0, 1.0 - height), 0.72);
      float body = 1.0 - abs(p.x) / max(width, 0.001);
      if (height >= 1.0 || body <= 0.0) discard;
      float heat = body * (1.0 - height * 0.62);
      vec3 color = mix(vec3(0.95, 0.16, 0.03), vec3(1.0, 0.46, 0.06), smoothstep(0.1, 0.22, heat));
      color = mix(color, vec3(1.0, 0.8, 0.26), smoothstep(0.36, 0.46, heat));
      color = mix(color, vec3(1.0, 0.97, 0.8), smoothstep(0.62, 0.72, heat));
      float alpha = smoothstep(0.0, 0.16, body);
      gl_FragColor = vec4(color * alpha * 1.25, alpha * 0.92);
    }
  `,
});

const haloMaterial = billboardMaterial({
  vertexShader: /* glsl */ `
    attribute vec3 spot;
    attribute vec4 look; // size, phase, strength, flicker
    attribute vec3 tint;
    uniform float uTime;
    varying vec2 vPlace;
    varying vec3 vLight;
    void main() {
      vPlace = position.xy * 2.0;
      float swell = 1.0 + look.w * (sin(uTime * 9.0 + look.y) * 0.06 + sin(uTime * 14.3 + look.y * 2.0) * 0.04);
      vLight = tint * look.z * swell;
      vec3 p = spot + (cameraRight() * position.x + cameraUp() * position.y) * look.x * 2.0 * swell;
      vec4 view = viewMatrix * vec4(p, 1.0);
      view.z += 0.45; // in front of the lamp it belongs to
      gl_Position = projectionMatrix * view;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vPlace;
    varying vec3 vLight;
    void main() {
      float falloff = max(0.0, 1.0 - length(vPlace));
      gl_FragColor = vec4(vLight * falloff * falloff * (0.6 + falloff), 0.0);
    }
  `,
});
