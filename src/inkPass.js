import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Hand-Inked Cel-Shaded & Vanillaware Living-Painting Post-Process Pass:
// - Traces crisp warm dark-sepia ink outlines strictly on 3D terrain geometry (never doubling sprite outlines)
// - Adds subtle Vanillaware watercolor/linen canvas grain, warm storybook vignette, and rich tonal separation
export class InkOutlinePass extends Pass {
  constructor(scene, camera, nonTerrainGroups, width, height) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.nonTerrainGroups = nonTerrainGroups;
    this.inkStrength = 0.7;
    this.canvasGrain = 0.0;
    this.vignetteStrength = 0.08;
    this.painterlyGrade = 0.2;
    this.tiltShift = 1.0;

    this.normalMaterial = new THREE.MeshNormalMaterial();

    const rtOpts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.HalfFloatType,
    };

    this.sceneTarget = new THREE.WebGLRenderTarget(width, height, rtOpts);
    this.sceneTarget.depthTexture = new THREE.DepthTexture(width, height, THREE.UnsignedIntType);

    this.terrainTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
    this.terrainTarget.depthTexture = new THREE.DepthTexture(width, height, THREE.UnsignedIntType);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tSceneColor: { value: this.sceneTarget.texture },
        tSceneDepth: { value: this.sceneTarget.depthTexture },
        tTerrainNormal: { value: this.terrainTarget.texture },
        tTerrainDepth: { value: this.terrainTarget.depthTexture },
        uResolution: { value: new THREE.Vector2(width, height) },
        uInkColor: { value: new THREE.Color(0x281b12) },
        uInkStrength: { value: this.inkStrength },
        uCanvasGrain: { value: this.canvasGrain },
        uVignette: { value: this.vignetteStrength },
        uPainterlyGrade: { value: this.painterlyGrade },
        uTiltShift: { value: this.tiltShift },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tSceneColor;
        uniform sampler2D tSceneDepth;
        uniform sampler2D tTerrainNormal;
        uniform sampler2D tTerrainDepth;
        uniform vec2 uResolution;
        uniform vec3 uInkColor;
        uniform float uInkStrength;
        uniform float uCanvasGrain;
        uniform float uVignette;
        uniform float uPainterlyGrade;
        uniform float uTiltShift;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        // Subtle woven watercolor/linen canvas tooth for Vanillaware living-painting feel
        float canvasPattern(vec2 uv, vec2 res) {
          vec2 p = uv * res * 0.35;
          float weave = sin(p.x * 1.7) * 0.25 + sin(p.y * 1.7) * 0.25;
          float grain = hash(floor(p)) - 0.5;
          return weave * 0.35 + grain * 0.65;
        }

        void main() {
          vec2 px = 1.0 / uResolution;
          float sceneDepth = texture2D(tSceneDepth, vUv).r;
          float terrDepth = texture2D(tTerrainDepth, vUv).r;

          // Real HD-2D miniature tilt-shift blur (keeps center battlefield 100% razor-sharp,
          // softly defocuses far top sky/edge and near bottom foreground!)
          vec4 baseCol = texture2D(tSceneColor, vUv);
          float focusBand = smoothstep(0.24, 0.46, abs(vUv.y - 0.5));
          float blurAmt = focusBand * uTiltShift;
          if (blurAmt > 0.02) {
            float rad = blurAmt * 3.2;
            vec3 acc = baseCol.rgb * 0.28;
            acc += texture2D(tSceneColor, vUv + vec2( rad * px.x,  0.0)).rgb * 0.12;
            acc += texture2D(tSceneColor, vUv + vec2(-rad * px.x,  0.0)).rgb * 0.12;
            acc += texture2D(tSceneColor, vUv + vec2( 0.0,  rad * px.y)).rgb * 0.12;
            acc += texture2D(tSceneColor, vUv + vec2( 0.0, -rad * px.y)).rgb * 0.12;
            acc += texture2D(tSceneColor, vUv + vec2( rad * 0.7 * px.x,  rad * 0.7 * px.y)).rgb * 0.06;
            acc += texture2D(tSceneColor, vUv + vec2(-rad * 0.7 * px.x,  rad * 0.7 * px.y)).rgb * 0.06;
            acc += texture2D(tSceneColor, vUv + vec2( rad * 0.7 * px.x, -rad * 0.7 * px.y)).rgb * 0.06;
            acc += texture2D(tSceneColor, vUv + vec2(-rad * 0.7 * px.x, -rad * 0.7 * px.y)).rgb * 0.06;
            baseCol.rgb = acc;
          }

          vec3 col = baseCol.rgb;
          bool isTerrainPixel = (terrDepth < 0.998) && (sceneDepth >= terrDepth - 0.00035);

          // 1. Hand-inked outlines strictly on 3D terrain geometry (sprites keep their own pristine pixel outlines!)
          if (isTerrainPixel && uInkStrength > 0.01) {
            float inkFade = 1.0 - blurAmt * 0.65;

            float dTL = texture2D(tTerrainDepth, vUv + vec2(-px.x,  px.y)).r;
            float dT  = texture2D(tTerrainDepth, vUv + vec2( 0.0,   px.y)).r;
            float dTR = texture2D(tTerrainDepth, vUv + vec2( px.x,  px.y)).r;
            float dL  = texture2D(tTerrainDepth, vUv + vec2(-px.x,  0.0)).r;
            float dR  = texture2D(tTerrainDepth, vUv + vec2( px.x,  0.0)).r;
            float dBL = texture2D(tTerrainDepth, vUv + vec2(-px.x, -px.y)).r;
            float dB  = texture2D(tTerrainDepth, vUv + vec2( 0.0,  -px.y)).r;
            float dBR = texture2D(tTerrainDepth, vUv + vec2( px.x, -px.y)).r;

            float gxD = -dTL - 2.0 * dL - dBL + dTR + 2.0 * dR + dBR;
            float gyD = -dTL - 2.0 * dT - dTR + dBL + 2.0 * dB + dBR;
            float depthEdge = sqrt(gxD * gxD + gyD * gyD);
            float silLine = smoothstep(0.0042, 0.012, depthEdge);

            vec3 nTL = texture2D(tTerrainNormal, vUv + vec2(-px.x,  px.y)).rgb;
            vec3 nT  = texture2D(tTerrainNormal, vUv + vec2( 0.0,   px.y)).rgb;
            vec3 nTR = texture2D(tTerrainNormal, vUv + vec2( px.x,  px.y)).rgb;
            vec3 nL  = texture2D(tTerrainNormal, vUv + vec2(-px.x,  0.0)).rgb;
            vec3 nR  = texture2D(tTerrainNormal, vUv + vec2( px.x,  0.0)).rgb;
            vec3 nBL = texture2D(tTerrainNormal, vUv + vec2(-px.x, -px.y)).rgb;
            vec3 nB  = texture2D(tTerrainNormal, vUv + vec2( 0.0,  -px.y)).rgb;
            vec3 nBR = texture2D(tTerrainNormal, vUv + vec2( px.x, -px.y)).rgb;

            vec3 gxN = -nTL - 2.0 * nL - nBL + nTR + 2.0 * nR + nBR;
            vec3 gyN = -nTL - 2.0 * nT - nTR + nBL + 2.0 * nB + nBR;
            float normEdge = sqrt(dot(gxN, gxN) + dot(gyN, gyN));
            float creaseLine = smoothstep(0.55, 1.35, normEdge) * 0.65;

            float edge = clamp(max(silLine, creaseLine), 0.0, 1.0);
            col = mix(col, uInkColor, edge * uInkStrength * inkFade);

            // Subtle Screen-Space Contact Ambient Occlusion (grounds walls, stairs, arches & ledges!)
            float aoR = 2.6;
            float occ = 0.0;
            float d0 = terrDepth;
            occ += clamp((d0 - texture2D(tTerrainDepth, vUv + vec2( aoR * px.x,  0.0)).r) * 140.0, 0.0, 1.0);
            occ += clamp((d0 - texture2D(tTerrainDepth, vUv + vec2(-aoR * px.x,  0.0)).r) * 140.0, 0.0, 1.0);
            occ += clamp((d0 - texture2D(tTerrainDepth, vUv + vec2( 0.0,  aoR * px.y)).r) * 140.0, 0.0, 1.0);
            occ += clamp((d0 - texture2D(tTerrainDepth, vUv + vec2( 0.0, -aoR * px.y)).r) * 140.0, 0.0, 1.0);
            occ += clamp((d0 - texture2D(tTerrainDepth, vUv + vec2( aoR * 0.7 * px.x,  aoR * 0.7 * px.y)).r) * 140.0, 0.0, 1.0);
            occ += clamp((d0 - texture2D(tTerrainDepth, vUv + vec2(-aoR * 0.7 * px.x,  aoR * 0.7 * px.y)).r) * 140.0, 0.0, 1.0);
            occ += clamp((d0 - texture2D(tTerrainDepth, vUv + vec2( aoR * 0.7 * px.x, -aoR * 0.7 * px.y)).r) * 140.0, 0.0, 1.0);
            occ += clamp((d0 - texture2D(tTerrainDepth, vUv + vec2(-aoR * 0.7 * px.x, -aoR * 0.7 * px.y)).r) * 140.0, 0.0, 1.0);
            float creviceAO = smoothstep(0.08, 0.55, occ / 8.0) * 0.24 * inkFade;
            col = mix(col, col * vec3(0.52, 0.54, 0.72), creviceAO);

            // Vanillaware signature: slightly earthier, richer terrain so jewel-toned characters POP!
            if (uPainterlyGrade > 0.01) {
              float luma = dot(col, vec3(0.299, 0.587, 0.114));
              vec3 earthy = mix(vec3(luma), col, 0.88);
              // Warm golden-amber highlights + subtle cool indigo shadow depth
              vec3 graded = mix(
                earthy * vec3(0.92, 0.91, 1.02),
                earthy * vec3(1.06, 1.01, 0.91),
                smoothstep(0.18, 0.72, luma)
              );
              col = mix(col, graded, uPainterlyGrade);
            }
          }

          // 2. Subtle tactile linen/parchment canvas tooth across the living painting
          if (uCanvasGrain > 0.001) {
            float tooth = canvasPattern(vUv, uResolution);
            col += col * tooth * uCanvasGrain;
          }

          // 3. Soft warm storybook vignette framing the diorama
          if (uVignette > 0.001) {
            vec2 d = (vUv - 0.5) * vec2(1.15, 1.0);
            float vig = smoothstep(0.42, 0.92, length(d));
            col = mix(col, col * vec3(0.68, 0.58, 0.48), vig * uVignette);
          }

          gl_FragColor = vec4(col, baseCol.a);
        }
      `,
    });

    this.fsQuad = new FullScreenQuad(this.material);
  }

  setSize(width, height) {
    this.sceneTarget.setSize(width, height);
    this.terrainTarget.setSize(width, height);
    this.material.uniforms.uResolution.value.set(width, height);
  }

  render(renderer, writeBuffer) {
    const prevBg = this.scene.background;
    const prevOverride = this.scene.overrideMaterial;

    const savedVis = this.nonTerrainGroups.map((obj) => {
      const v = obj ? obj.visible : false;
      if (obj) obj.visible = false;
      return v;
    });

    this.scene.background = null;
    this.scene.overrideMaterial = this.normalMaterial;
    renderer.setRenderTarget(this.terrainTarget);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, false);
    renderer.render(this.scene, this.camera);

    this.scene.overrideMaterial = prevOverride;
    this.scene.background = prevBg;
    this.nonTerrainGroups.forEach((obj, i) => {
      if (obj) obj.visible = savedVis[i];
    });

    renderer.setRenderTarget(this.sceneTarget);
    renderer.clear(true, true, false);
    renderer.render(this.scene, this.camera);

    this.material.uniforms.uInkStrength.value = this.inkStrength;
    this.material.uniforms.uCanvasGrain.value = this.canvasGrain;
    this.material.uniforms.uVignette.value = this.vignetteStrength;
    this.material.uniforms.uPainterlyGrade.value = this.painterlyGrade;
    this.material.uniforms.uTiltShift.value = this.tiltShift;

    if (this.renderToScreen) {
      renderer.setRenderTarget(null);
    } else {
      renderer.setRenderTarget(writeBuffer);
    }
    this.fsQuad.render(renderer);
  }

  dispose() {
    this.sceneTarget.dispose();
    this.terrainTarget.dispose();
    this.normalMaterial.dispose();
    this.material.dispose();
    this.fsQuad.dispose();
  }
}
