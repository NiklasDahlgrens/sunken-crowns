import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { WIND_GLSL, worldUniforms } from './world/materials.js';

/** Meshes on this camera layer are traced with ink. They carry `outlineMaterial` and never show themselves. */
export const OUTLINE_LAYER = 1;

/** Writes view-space normals. Moves with the wind exactly like the painted materials do. */
export const outlineMaterial = new THREE.ShaderMaterial({
  uniforms: worldUniforms,
  vertexShader: /* glsl */ `
    ${WIND_GLSL}
    varying vec3 vNormal;
    void main() {
      vNormal = normalMatrix * normal;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(applyWind(position, normal), 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vNormal;
    void main() {
      gl_FragColor = vec4(normalize(vNormal) * 0.5 + 0.5, 1.0);
    }
  `,
});

/**
 * Draws the scene and paints it over like a storybook page: sepia ink along the edges of the terrain, soft shade
 * in its crevices, a tilt-shift blur, warm grading and an optional canvas grain. Sprites keep their own outlines.
 */
export class InkOutlinePass extends Pass {
  constructor(scene, camera) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.nonTerrainGroups = [];
    this.savedVisibility = [];
    this.lineScale = 1; // render pixels per CSS pixel, keeps lines and blur equally strong on every display
    this.inkStrength = 0.7;
    this.canvasGrain = 0.0;
    this.vignetteStrength = 0.08;
    this.painterlyGrade = 0.2;
    this.tiltShift = 1.0;

    this.sceneTarget = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
    });
    this.outlineTarget = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
    });
    worldUniforms.uTerrainDepth.value = this.outlineTarget.depthTexture;

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tSceneColor: { value: this.sceneTarget.texture },
        tSceneDepth: { value: this.sceneTarget.depthTexture },
        tTerrainNormal: { value: this.outlineTarget.texture },
        tTerrainDepth: { value: this.outlineTarget.depthTexture },
        uPixel: { value: new THREE.Vector2(1, 1) }, // one CSS pixel in texture coordinates
        uTexel: { value: new THREE.Vector2(1, 1) }, // one line width, at least one render pixel
        uInkColor: { value: new THREE.Color(0x281b12) },
        uInkStrength: { value: 0 },
        uCanvasGrain: { value: 0 },
        uVignette: { value: 0 },
        uPainterlyGrade: { value: 0 },
        uTiltShift: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: COMPOSITE_SHADER,
    });
    this.fsQuad = new FullScreenQuad(this.material);
  }

  setSize(width, height) {
    this.sceneTarget.setSize(width, height);
    this.outlineTarget.setSize(width, height);
    const { uPixel, uTexel } = this.material.uniforms;
    uPixel.value.set(this.lineScale / width, this.lineScale / height);
    uTexel.value.set(Math.max(1, this.lineScale) / width, Math.max(1, this.lineScale) / height);
    worldUniforms.uDepthScale.value.set(1 / width, 1 / height, this.camera.far - this.camera.near);
  }

  render(renderer, writeBuffer) {
    this.scene.updateMatrixWorld();
    this.scene.matrixWorldAutoUpdate = false; // both renders below show the same moment
    this.renderOutlines(renderer);
    renderer.setRenderTarget(this.sceneTarget);
    renderer.clear(true, true, false);
    renderer.render(this.scene, this.camera);
    this.scene.matrixWorldAutoUpdate = true;

    const { uniforms } = this.material;
    uniforms.uInkStrength.value = this.inkStrength;
    uniforms.uCanvasGrain.value = this.canvasGrain;
    uniforms.uVignette.value = this.vignetteStrength;
    uniforms.uPainterlyGrade.value = this.painterlyGrade;
    uniforms.uTiltShift.value = this.tiltShift;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fsQuad.render(renderer);
  }

  /** Normals and depth of the inked meshes alone. Also draws the shadow map when it is due, see Stage. */
  renderOutlines(renderer) {
    const { scene, camera, nonTerrainGroups: groups, savedVisibility } = this;
    const { background } = scene;
    for (let i = 0; i < groups.length; i++) {
      savedVisibility[i] = groups[i].visible;
      groups[i].visible = false;
    }
    scene.background = null;
    camera.layers.set(OUTLINE_LAYER);
    renderer.setRenderTarget(this.outlineTarget);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, false);
    renderer.render(scene, camera);
    camera.layers.set(0);
    scene.background = background;
    for (let i = 0; i < groups.length; i++) groups[i].visible = savedVisibility[i];
  }

  dispose() {
    this.sceneTarget.dispose();
    this.outlineTarget.dispose();
    this.material.dispose();
    this.fsQuad.dispose();
  }
}

const COMPOSITE_SHADER = /* glsl */ `
  uniform sampler2D tSceneColor;
  uniform sampler2D tSceneDepth;
  uniform sampler2D tTerrainNormal;
  uniform sampler2D tTerrainDepth;
  uniform vec2 uPixel;
  uniform vec2 uTexel;
  uniform vec3 uInkColor;
  uniform float uInkStrength;
  uniform float uCanvasGrain;
  uniform float uVignette;
  uniform float uPainterlyGrade;
  uniform float uTiltShift;
  varying vec2 vUv;

  float depthAt(float x, float y) { return texture2D(tTerrainDepth, vUv + vec2(x, y) * uTexel).r; }
  vec3 normalAt(float x, float y) { return texture2D(tTerrainNormal, vUv + vec2(x, y) * uTexel).rgb; }

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  vec3 sceneAround(vec2 offset) {
    return texture2D(tSceneColor, vUv + offset).rgb + texture2D(tSceneColor, vUv - offset).rgb;
  }

  /** The middle band of the picture is in focus, the far sky and the near foreground blur softly. */
  vec4 tiltShift(float blur) {
    vec4 color = texture2D(tSceneColor, vUv);
    if (blur < 0.02) return color;
    vec2 r = blur * 3.2 * uPixel;
    vec2 q = r * 0.7;
    vec3 sum = color.rgb * 0.28;
    sum += 0.12 * (sceneAround(vec2(r.x, 0.0)) + sceneAround(vec2(0.0, r.y)));
    sum += 0.06 * (sceneAround(q) + sceneAround(vec2(-q.x, q.y)));
    return vec4(sum, color.a);
  }

  /** Sobel over depth for silhouettes and over normals for creases. */
  float inkLine() {
    float dTL = depthAt(-1.0, 1.0), dT = depthAt(0.0, 1.0), dTR = depthAt(1.0, 1.0);
    float dL = depthAt(-1.0, 0.0), dR = depthAt(1.0, 0.0);
    float dBL = depthAt(-1.0, -1.0), dB = depthAt(0.0, -1.0), dBR = depthAt(1.0, -1.0);
    vec2 slope = vec2(dTR + 2.0 * dR + dBR - dTL - 2.0 * dL - dBL, dBL + 2.0 * dB + dBR - dTL - 2.0 * dT - dTR);
    float silhouette = smoothstep(0.0042, 0.012, length(slope));

    vec3 nTL = normalAt(-1.0, 1.0), nT = normalAt(0.0, 1.0), nTR = normalAt(1.0, 1.0);
    vec3 nL = normalAt(-1.0, 0.0), nR = normalAt(1.0, 0.0);
    vec3 nBL = normalAt(-1.0, -1.0), nB = normalAt(0.0, -1.0), nBR = normalAt(1.0, -1.0);
    vec3 turnX = nTR + 2.0 * nR + nBR - nTL - 2.0 * nL - nBL;
    vec3 turnY = nBL + 2.0 * nB + nBR - nTL - 2.0 * nT - nTR;
    float crease = smoothstep(0.55, 1.35, sqrt(dot(turnX, turnX) + dot(turnY, turnY))) * 0.65;
    return max(silhouette, crease);
  }

  /** How much nearer the surroundings are, which darkens the foot of walls, steps and arches. */
  float creviceShade(float depth) {
    float hidden = 0.0;
    for (int i = 0; i < 8; i++) {
      float angle = float(i) * 0.7853982;
      float near = texture2D(tTerrainDepth, vUv + vec2(cos(angle), sin(angle)) * 2.6 * uPixel).r;
      hidden += clamp((depth - near) * 140.0, 0.0, 1.0);
    }
    return smoothstep(0.08, 0.55, hidden / 8.0) * 0.24;
  }

  /** Slightly earthier terrain, so that the jewel-toned characters stand out. */
  vec3 grade(vec3 color) {
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    vec3 earthy = mix(vec3(luma), color, 0.88);
    return earthy * mix(vec3(0.92, 0.91, 1.02), vec3(1.06, 1.01, 0.91), smoothstep(0.18, 0.72, luma));
  }

  void main() {
    float sceneDepth = texture2D(tSceneDepth, vUv).r;
    float terrainDepth = texture2D(tTerrainDepth, vUv).r;
    float blur = smoothstep(0.24, 0.46, abs(vUv.y - 0.5)) * uTiltShift;
    vec4 scene = tiltShift(blur);
    vec3 color = scene.rgb;

    if (terrainDepth < 0.998 && sceneDepth >= terrainDepth - 0.00035) {
      // Clouds, spray and other veils leave their transparency in the alpha channel and hide the lines behind.
      float visible = (1.0 - blur * 0.65) * scene.a;
      if (uInkStrength > 0.01) color = mix(color, uInkColor, inkLine() * uInkStrength * visible);
      color = mix(color, color * vec3(0.52, 0.54, 0.72), creviceShade(terrainDepth) * visible);
      color = mix(color, grade(color), uPainterlyGrade);
    }

    if (uCanvasGrain > 0.001) {
      vec2 p = vUv / uPixel * 0.35;
      float weave = (sin(p.x * 1.7) + sin(p.y * 1.7)) * 0.0875;
      color += color * (weave + (hash(floor(p)) - 0.5) * 0.65) * uCanvasGrain;
    }
    float edge = smoothstep(0.42, 0.92, length((vUv - 0.5) * vec2(1.15, 1.0)));
    color = mix(color, color * vec3(0.68, 0.58, 0.48), edge * uVignette);
    gl_FragColor = vec4(color, 1.0);
  }
`;
