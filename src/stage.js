import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CameraRig } from './cameraRig.js';
import { InkOutlinePass } from './inkPass.js';
import { LIGHTING_PRESETS, getSkyTexture } from './lighting.js';

// The 3D view: renderer, lights and post-processing. The camera lives in `rig` (cameraRig.js).

const SHADOW_BOUNDS = 8.8;
const MAX_PIXEL_RATIO = 2;

export class Stage {
  constructor(container) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.rig = new CameraRig();
    this.needsRender = true; // set when the picture is stale while nothing animates (see game.animate)

    this.createLights();
    this.createComposer();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  createLights() {
    this.hemiLight = new THREE.HemisphereLight();
    this.sunLight = new THREE.DirectionalLight();
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.04;
    Object.assign(this.sunLight.shadow.camera, {
      near: 2,
      far: 42,
      left: -SHADOW_BOUNDS,
      right: SHADOW_BOUNDS,
      top: SHADOW_BOUNDS,
      bottom: -SHADOW_BOUNDS,
    });
    this.fillLight = new THREE.DirectionalLight();
    this.fillLight.position.set(-10, 8, -8);
    this.spellLight = new THREE.PointLight(0x66f4ff, 0, 5.8, 1.5);
    this.scene.add(this.hemiLight, this.sunLight, this.fillLight, this.spellLight);
  }

  createComposer() {
    this.composer = new EffectComposer(this.renderer);
    this.inkPass = new InkOutlinePass(this.scene, this.rig.camera, [], 1, 1);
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
    const { innerWidth: width, innerHeight: height } = window;
    const pixelRatio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    this.rig.resize(width, height);
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.needsRender = true;
  }

  applyLighting(presetKey) {
    const preset = LIGHTING_PRESETS[presetKey];
    this.scene.background = getSkyTexture(presetKey);
    this.sunLight.color.setHex(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity;
    this.sunLight.position.set(...preset.sunPos);
    this.fillLight.color.setHex(preset.fillColor);
    this.fillLight.intensity = preset.fillIntensity;
    this.hemiLight.color.setHex(preset.hemiSky);
    this.hemiLight.groundColor.setHex(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity;
    this.bloomPass.strength = preset.bloomStrength;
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

  render() {
    this.composer.render();
    this.needsRender = false;
  }
}
