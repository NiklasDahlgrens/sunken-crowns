import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CameraRig } from './cameraRig.js';
import { InkOutlinePass } from './inkPass.js';
import { LIGHTING_PRESETS, getSkyTexture } from './lighting.js';
import { worldUniforms } from './world/materials.js';
import { ResolutionGovernor } from './world/resolution.js';

// The 3D view: renderer, lights and post-processing. The camera lives in `rig` (cameraRig.js).

const MAX_PIXEL_RATIO = 2;
const SUN_DISTANCE = 30;
const SHADOW_FLOOR = -1.6; // rock below this height needs no shadows

export class Stage {
  constructor(container) {
    // Everything is drawn into off-screen targets first, so the canvas itself needs neither depth nor smoothing.
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false; // see applyLighting
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.rig = new CameraRig();
    this.needsRender = true; // set when the picture is stale while nothing animates (see game.animate)
    this.governor = new ResolutionGovernor();
    this.occluded = false;
    this.resizePending = false;
    this.cachedRect = null;

    this.createLights();
    this.createComposer();
    this.resize();
    window.addEventListener('resize', () => {
      this.cachedRect = null;
      if (this.occluded) {
        this.resizePending = true;
        return;
      }
      this.resize();
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => this.refreshShadows());
  }

  /** Marks whether the 3D battle canvas is fully covered by an opaque screen (Camp, Cutscene, Ending). */
  setOccluded(occluded) {
    const was = this.occluded;
    this.occluded = Boolean(occluded);
    if (was && !this.occluded && this.resizePending) {
      this.resizePending = false;
      this.resize();
    }
  }

  /** Cached bounding rect for pointer picking — avoids per-frame getBoundingClientRect() layout reads. */
  getRect() {
    if (!this.cachedRect) this.cachedRect = this.renderer.domElement.getBoundingClientRect();
    return this.cachedRect;
  }

  createLights() {
    this.hemiLight = new THREE.HemisphereLight();
    this.sunLight = new THREE.DirectionalLight();
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.04;
    this.fillLight = new THREE.DirectionalLight();
    this.fillLight.position.set(-10, 8, -8);
    this.spellLight = new THREE.PointLight(0x66f4ff, 0, 5.8, 1.5);
    const lights = [this.hemiLight, this.sunLight, this.fillLight, this.spellLight];
    // The same lights in every pass: another count would make three.js look up all shaders again, twice per frame.
    lights.forEach((light) => light.layers.enableAll());
    this.scene.add(...lights);
  }

  createComposer() {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.composer = new EffectComposer(this.renderer, target);
    this.inkPass = new InkOutlinePass(this.scene, this.rig.camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.44, 0.92);
    this.composer.addPass(this.inkPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
  }

  /** Groups that are drawn without ink outlines (sprites, effects, clouds…). */
  setUnoutlinedGroups(groups) {
    this.inkPass.nonTerrainGroups = groups;
  }

  resize() {
    const { innerWidth: width, innerHeight: height, devicePixelRatio } = window;
    if (width === 0 || height === 0) return; // minimised
    this.devicePixelRatio = devicePixelRatio;
    this.pixelRatio = Math.min(devicePixelRatio, MAX_PIXEL_RATIO);
    this.rig.resize(width, height);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(width, height);
    this.cachedRect = null;
    this.governor.begin(width * height * this.pixelRatio ** 2);
    this.resizeTargets();
  }

  /** The scene is drawn at the governor's resolution and scaled up on its way to the canvas. */
  resizeTargets() {
    const { width, height } = this.renderer.domElement;
    const { scale } = this.governor;
    this.inkPass.lineScale = this.pixelRatio * scale;
    this.composer.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
    this.needsRender = true;
  }

  /** Sets the mood. Call it after every map change too: only then are the shadows drawn again. */
  applyLighting(presetKey) {
    const preset = LIGHTING_PRESETS[presetKey];
    this.scene.background = getSkyTexture(presetKey);
    this.sunLight.color.setHex(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity;
    this.sunLight.position.set(...preset.sunPos).setLength(SUN_DISTANCE);
    this.fillLight.color.setHex(preset.fillColor);
    this.fillLight.intensity = preset.fillIntensity;
    this.hemiLight.color.setHex(preset.hemiSky);
    this.hemiLight.groundColor.setHex(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity;
    this.bloomPass.strength = preset.bloomStrength;

    worldUniforms.uSky.value = this.scene.background;
    worldUniforms.uAmbience.value.setHex(preset.ambience);
    worldUniforms.uBeam.value.setHex(preset.beamColor).multiplyScalar(preset.beamStrength);
    worldUniforms.uCloudShade.value = preset.cloudShade;
    worldUniforms.uCaustics.value = preset.caustics ?? 0;
    this.refreshShadows();
  }

  /** Fits the shadow map around everything that casts a shadow via O(8) AABB corners and draws on next frame. */
  refreshShadows() {
    const { position, target, shadow: { camera } } = this.sunLight;
    const toLight = new THREE.Matrix4().lookAt(position, target.position, THREE.Object3D.DEFAULT_UP);
    toLight.setPosition(position).invert();
    const bounds = new THREE.Box3();
    const worldBox = new THREE.Box3();
    const corner = new THREE.Vector3();
    this.scene.updateMatrixWorld();
    this.scene.traverse((object) => {
      if (!object.isMesh || !object.castShadow || !object.geometry) return;
      if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
      if (!object.geometry.boundingBox || object.geometry.boundingBox.isEmpty()) return;
      worldBox.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld);
      if (worldBox.max.y <= SHADOW_FLOOR) return;
      const minY = Math.max(worldBox.min.y, SHADOW_FLOOR);
      const { x: x0, z: z0 } = worldBox.min;
      const { x: x1, y: y1, z: z1 } = worldBox.max;
      for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? x1 : x0, i & 2 ? y1 : minY, i & 4 ? z1 : z0).applyMatrix4(toLight);
        bounds.expandByPoint(corner);
      }
    });
    if (!bounds.isEmpty()) {
      const { min, max } = bounds;
      [camera.left, camera.right, camera.bottom, camera.top] = [min.x, max.x, min.y, max.y];
      [camera.near, camera.far] = [-max.z - 1, 1 - min.z];
      camera.updateProjectionMatrix();
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.needsRender = true;
  }

  /** Pre-compiles active shaders against the composer's linear HalfFloat target so the first frame never double-compiles or stutters. */
  warmUp() {
    const prevTarget = this.renderer.getRenderTarget();
    try {
      this.renderer.setRenderTarget(this.composer.renderTarget1);
      this.renderer.compile(this.scene, this.rig.camera);
    } catch {
      // Safe fallback in headless or minimal WebGL contexts
    } finally {
      this.renderer.setRenderTarget(prevTarget);
    }
    this.needsRender = true;
  }

  /** A short flash of coloured light above a tile. */
  flash(position, color, intensity) {
    this.spellLight.position.set(position.x, position.y + 0.85, position.z);
    this.spellLight.color.setHex(color);
    this.spellLight.intensity = intensity;
  }

  update(dt) {
    this.spellLight.intensity = Math.max(0, this.spellLight.intensity - dt * 11);
    this.rig.update(dt);
  }

  render(frameDt = 0) {
    // Another screen can change the pixel ratio without a resize event.
    if (window.devicePixelRatio !== this.devicePixelRatio) this.resize();
    this.composer.render();
    this.needsRender = false;
    if (frameDt > 0 && this.governor.frame(frameDt)) {
      this.resizeTargets();
    }
  }
}
