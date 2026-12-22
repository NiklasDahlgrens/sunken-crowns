import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { InkOutlinePass } from './inkPass.js';
import { LIGHTING_PRESETS, getSkyTexture } from './lighting.js';
import { settings } from './settings.js';

// The 3D view: renderer, isometric camera, lights and post-processing. Knows nothing about battle rules.

const VIEW_HEIGHT = 10.4; // world units visible vertically at zoom 1
const DEFAULT_YAW = Math.PI / 4;
const DEFAULT_ZOOM = 1.02;
const CAMERA_DISTANCE = 22;
const CAMERA_PITCH = 0.58;
const FOCUS_HEIGHT = 0.95;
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
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    this.pitch = CAMERA_PITCH;
    this.yaw = DEFAULT_YAW;
    this.targetYaw = DEFAULT_YAW;
    this.zoom = DEFAULT_ZOOM;
    this.targetZoom = DEFAULT_ZOOM;
    this.focus = new THREE.Vector3(0, FOCUS_HEIGHT, 0);
    this.targetFocus = this.focus.clone();
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.needsRender = true;

    this.createLights();
    this.createComposer();
    this.resize();
    this.updateCamera();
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
    this.inkPass = new InkOutlinePass(this.scene, this.camera, [], 1, 1);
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
    const halfHeight = VIEW_HEIGHT / 2;
    const halfWidth = halfHeight * (width / height);
    Object.assign(this.camera, { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight });
    this.camera.updateProjectionMatrix();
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

  // -------------------------------------------------------------------------
  // Camera
  // -------------------------------------------------------------------------
  /** Back to the standard isometric angle, centred on the island. */
  resetCamera() {
    this.yaw = this.targetYaw = DEFAULT_YAW;
    this.targetZoom = DEFAULT_ZOOM;
    this.targetFocus.set(0, FOCUS_HEIGHT, 0);
    this.focus.copy(this.targetFocus);
    this.shakeTime = 0;
  }

  /** Leans toward a point while the whole diorama stays in frame. */
  focusOn(point) {
    this.targetFocus.set(
      THREE.MathUtils.clamp(point.x * 0.32, -1.8, 1.8),
      FOCUS_HEIGHT + Math.max(0, (point.y - 0.8) * 0.25),
      THREE.MathUtils.clamp(point.z * 0.32, -1.5, 1.5)
    );
  }

  rotate(quarterTurns) {
    this.targetYaw += quarterTurns * (Math.PI / 2);
  }

  zoomBy(amount) {
    this.targetZoom = THREE.MathUtils.clamp(this.targetZoom + amount, 0.75, 1.6);
  }

  shake(intensity, duration) {
    if (!settings.get('screenShake')) return;
    this.shakeIntensity = intensity;
    this.shakeTime = duration;
  }

  /** A short flash of coloured light above a tile. */
  flash(position, color, intensity) {
    this.spellLight.position.set(position.x, position.y + 0.85, position.z);
    this.spellLight.color.setHex(color);
    this.spellLight.intensity = intensity;
  }

  /** How far a world-space offset points to the right on screen. */
  screenRightness(offset) {
    return offset.x * Math.cos(this.yaw) - offset.z * Math.sin(this.yaw);
  }

  toScreen(position) {
    const { x, y } = position.clone().project(this.camera);
    return { x: (x * 0.5 + 0.5) * window.innerWidth, y: (-y * 0.5 + 0.5) * window.innerHeight };
  }

  updateCamera() {
    const horizontal = Math.cos(this.pitch) * CAMERA_DISTANCE;
    const shaking = this.shakeTime > 0;
    const jitter = () => (shaking ? (Math.random() - 0.5) * this.shakeIntensity : 0);
    this.camera.position.set(
      this.focus.x + Math.sin(this.yaw) * horizontal + jitter(),
      this.focus.y + Math.sin(this.pitch) * CAMERA_DISTANCE + jitter(),
      this.focus.z + Math.cos(this.yaw) * horizontal
    );
    this.camera.lookAt(this.focus);
    this.camera.zoom = this.zoom;
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    this.yaw += (this.targetYaw - this.yaw) * Math.min(1, dt * 8);
    this.zoom += (this.targetZoom - this.zoom) * Math.min(1, dt * 10);
    this.focus.lerp(this.targetFocus, Math.min(1, dt * 4.5));
    this.spellLight.intensity = Math.max(0, this.spellLight.intensity - dt * 11);
    this.shakeTime = Math.max(0, this.shakeTime - dt);
    this.updateCamera();
  }

  render() {
    this.composer.render();
    this.needsRender = false;
  }
}
