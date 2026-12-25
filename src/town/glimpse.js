import * as THREE from 'three';
import { PAINTED } from './layerShaders.js';

// Tala never gets lost: whatever hides her, a faint picture of her shines through it.
//
// The town is painted from back to front, so nothing knows what lies above her. But the picture has an alpha channel:
// she wipes it to 0 where she stands, whatever is painted over her afterwards fills it again, and in the end it says
// exactly where she is hidden. Then it is filled up, because for the lens everything glows that is empty there.

const STRENGTH = 0.46;
const LAST = 130; // after everything on the ground, before what flies and floats in front

const WIPE_FRAGMENT = /* glsl */ `
  uniform sampler2D uSheet;
  uniform float uFade;
  varying vec2 vUv;
  void main() {
    gl_FragColor = vec4(0.0, 0.0, 0.0, texture2D(uSheet, vUv).a * uFade);
  }
`;

const FAINT_FRAGMENT = /* glsl */ `
  uniform sampler2D uSheet;
  uniform float uFade;
  varying vec2 vUv;
  void main() {
    float cover = texture2D(uSheet, vUv).a;
    if (cover < 0.02) discard;
    gl_FragColor = vec4(0.0, 0.0, 0.0, cover * uFade * ${STRENGTH.toFixed(2)});
  }
`;

const SHINE_FRAGMENT = /* glsl */ `
  uniform sampler2D uSheet;
  varying vec2 vUv;
  void main() {
    vec4 paint = texture2D(uSheet, vUv);
    if (paint.a < 0.02) discard;
    float around = 1.0;
    for (int i = 0; i < 8; i++) {
      float angle = float(i) * 0.7854;
      around = min(around, texture2D(uSheet, vUv + vec2(cos(angle), sin(angle)) * 0.0052).a);
    }
    float edge = 1.0 - around;
    vec3 color = mix(paint.rgb / paint.a, vec3(1.0, 0.9, 0.68), 0.34);
    gl_FragColor = vec4(mix(color, vec3(1.0, 0.95, 0.78), edge) * (1.0 + edge * 0.9), 1.0);
  }
`;

const ONLY_ALPHA = { blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor };

/** Shows `puppet` through whatever hides it. Everybody else has to leave the alpha channel alone: see keepOut. */
export class Glimpse {
  constructor({ body, uniforms }, scene) {
    this.body = body;
    const add = (fragmentShader, blending) => {
      const material = new THREE.ShaderMaterial({
        ...PAINTED, ...blending, uniforms, vertexShader: body.material.vertexShader, fragmentShader,
      });
      const mesh = new THREE.Mesh(body.geometry, material);
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    };
    this.wipe = add(WIPE_FRAGMENT, { ...ONLY_ALPHA, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    this.faint = add(FAINT_FRAGMENT, { ...ONLY_ALPHA, blendDstAlpha: THREE.SrcAlphaFactor });
    this.shine = add(SHINE_FRAGMENT, {
      blendSrc: THREE.DstAlphaFactor, blendDst: THREE.OneMinusDstAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    this.fill = add(WIPE_FRAGMENT, { ...ONLY_ALPHA, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    this.meshes = [this.wipe, this.faint, this.shine, this.fill];
    this.faint.renderOrder = LAST;
    this.shine.renderOrder = LAST + 0.1;
    this.fill.renderOrder = LAST + 0.2;
  }

  /** Other people do not count as something that hides her. */
  static keepOut({ body }) {
    Object.assign(body.material, { blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  }

  follow(visible = true) {
    for (const mesh of this.meshes) {
      mesh.visible = visible;
      if (visible) mesh.position.copy(this.body.position);
    }
    if (visible) this.wipe.renderOrder = this.body.renderOrder + 0.00001;
  }

  dispose() {
    for (const mesh of this.meshes) {
      mesh.material.dispose();
      mesh.removeFromParent();
    }
  }
}
