import * as THREE from 'three';
import { prefersReducedMotion } from '../settings.js';
import { buildLayers } from './layers.js';
import { Lens } from './lens.js';
import { addWindows } from './townGlow.js';
import { ParticleKit } from './particles.js';
import { ASPECT, EYE_HEIGHT, HALF_FIELD, PITCH, UP, groundPoint, toPainting } from './perspective.js';

// Draws a town in depth: the layers of its painting, whoever walks between them, the camera that follows, and the
// evening light on top. It knows nothing about the game; townEngine.js tells it what is where.

const VIEW_SHARE = 0.58; // how much of the painting's height is in view
const FOLLOW = 0.36; // how far the eye travels along with Tala: the rest is framing, so no gap opens too wide
const PLAYER_LINE = 0.6; // she stands this far down the screen
const MAX_PIXEL_RATIO = 2;
const MAX_PIXELS = 2_600_000;
const SLOW_FRAME = 21; // milliseconds
const STEPS = [1, 0.8, 0.64]; // shares of the full resolution, for slower machines

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

const RING_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv - 0.5;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RING_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlpha;
  uniform float uFill;
  varying vec2 vUv;
  void main() {
    float r = length(vUv) * 2.0;
    float ring = smoothstep(0.74, 0.86, r) * (1.0 - smoothstep(0.88, 1.0, r));
    float a = (ring + uFill * (1.0 - smoothstep(0.0, 1.0, r))) * uAlpha;
    gl_FragColor = vec4(uColor * a, a * 0.55);
  }
`;

export class TownStage {
  constructor(canvas, painting, plate, plan) {
    this.canvas = canvas;
    this.plan = plan;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    const { sun, shade, shadow, cast } = plan.evening;
    this.light = {
      uTime: { value: 0 },
      uUp: { value: new THREE.Vector3(...UP) },
      uSun: { value: new THREE.Vector3(...sun) },
      uShade: { value: new THREE.Vector3(...shade) },
      uShadow: { value: new THREE.Vector4(...shadow) },
      uCast: { value: new THREE.Vector2(...cast) },
      uLand: { value: null },
      uLandBox: { value: new THREE.Vector4() },
      uHazeColor: { value: new THREE.Vector3(0.98, 0.84, 0.74) },
    };
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, ASPECT, 1, 2000);
    this.camera.rotation.x = -PITCH;
    this.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.disposables = buildLayers(this.scene, painting, plate, plan, this.light, this.anisotropy);
    this.particles = new ParticleKit();
    this.disposables.push(...addWindows(this.scene, plan.windows, this.light));
    this.rings = [];

    this.shot = { x: 50, y: 60, zoom: 1 }; // what the camera frames right now
    this.indoors = 0;
    this.speed = { step: 0, frames: 0, time: 0 };
    this.lens = new Lens(this.renderer, plan.evening, this.light);
  }

  /** A flat ring on the ground: { set(x, y, radius, color, alpha, fill), hide() }. */
  createRing() {
    const material = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color() }, uAlpha: { value: 0 }, uFill: { value: 0 } },
      vertexShader: RING_VERTEX,
      fragmentShader: RING_FRAGMENT,
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.ringShape ??= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(this.ringShape, material);
    mesh.renderOrder = 4;
    mesh.visible = false;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.disposables.push(material);
    return {
      set: (x, y, radius, [r, g, b], alpha, fill = 0) => {
        mesh.visible = alpha > 0.01;
        mesh.position.set(...groundPoint(x, y));
        mesh.scale.set(radius * 2, 1, radius * 2);
        material.uniforms.uColor.value.setRGB(r, g, b, THREE.NoColorSpace);
        material.uniforms.uAlpha.value = alpha;
        material.uniforms.uFill.value = fill;
      },
      hide: () => (mesh.visible = false),
    };
  }

  // =========================================================================
  // CAMERA
  // =========================================================================
  resize(width, height) {
    this.width = width;
    this.height = height;
    const full = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO, Math.sqrt(MAX_PIXELS / (width * height)));
    this.ratio = full * STEPS[this.speed.step];
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(width, height, false);
    this.lens.resize(Math.round(width * this.ratio), Math.round(height * this.ratio));
    const aspect = width / height / ASPECT;
    // Wide and tall windows alike stay inside the painting.
    this.viewHeight = Math.min(VIEW_SHARE, 0.97 / aspect, 0.97);
    this.viewWidth = this.viewHeight * aspect;
    this.aim();
  }

  /** Points the camera: `x`, `y` is the painted spot to follow; `zoom` 1 is the view while walking. */
  aim() {
    const { x, y, zoom } = this.shot;
    const [wide, high] = [this.viewWidth / zoom, this.viewHeight / zoom];
    // Where the frame lies on the painting, never beyond its edge.
    const middleX = clamp(x, wide * 50 + 0.5, 99.5 - wide * 50);
    const middleY = clamp(y + (0.5 - PLAYER_LINE) * high * 100, high * 50 + 0.5, 99.5 - high * 50);
    const focus = groundPoint(clamp(x, 0, 100), clamp(y, 20, 100));
    const home = groundPoint(50, 58);
    const sway = prefersReducedMotion() ? 0 : Math.sin(this.light.uTime.value * 0.23) * 0.5;
    const { camera } = this;
    const follow = FOLLOW * Math.min(1.5, zoom);
    camera.position.set((focus[0] - home[0]) * follow + sway, EYE_HEIGHT, (focus[2] - home[2]) * FOLLOW * 0.55);
    camera.updateMatrixWorld();

    // How the spot looks from the painter's eye and from here: the frame shifts so that it stays in its place.
    const [sin, cos] = [Math.sin(PITCH), Math.cos(PITCH)];
    const seen = (px, pz) => {
      const depth = EYE_HEIGHT * sin - (focus[2] - pz) * cos;
      const up = -EYE_HEIGHT * cos - (focus[2] - pz) * sin;
      return { depth, x: (focus[0] - px) / depth / (HALF_FIELD * ASPECT), y: up / depth / HALF_FIELD };
    };
    const painted = seen(0, 0);
    const now = seen(camera.position.x, camera.position.z);
    const near = now.depth / painted.depth;
    const [ax, ay] = [near / wide, near / high];
    const bx = (painted.x - (middleX / 50 - 1)) / wide;
    const by = (painted.y - (1 - middleY / 50)) / high;
    const matrix = camera.projectionMatrix.elements;
    matrix[0] = ax / (HALF_FIELD * ASPECT);
    matrix[5] = ay / HALF_FIELD;
    matrix[8] = -(bx - ax * now.x);
    matrix[9] = -(by - ay * now.y);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    this.particles.pixels.value = (matrix[5] * this.height * this.ratio) / 2;
    this.lens.slide(middleX, middleY);
  }

  /** Where a point in space is on the stage, in CSS pixels. */
  toScreen([x, y, z], result = {}) {
    const p = this.probe ?? (this.probe = new THREE.Vector3());
    p.set(x, y, z).project(this.camera);
    result.x = ((p.x + 1) / 2) * this.width;
    result.y = ((1 - p.y) / 2) * this.height;
    return result;
  }

  /** The ground below a pixel of the stage, in percent of the painting. */
  toGround(px, py) {
    const p = this.probe ?? (this.probe = new THREE.Vector3());
    p.set((px / this.width) * 2 - 1, 1 - (py / this.height) * 2, 0.5).unproject(this.camera).sub(this.camera.position);
    const distance = -EYE_HEIGHT / Math.min(-0.01, p.y);
    const [x, y] = toPainting([this.camera.position.x + p.x * distance, 0, this.camera.position.z + p.z * distance]);
    return { x, y };
  }

  /** Pixels of the stage per unit of space at a painted spot on the ground. */
  scaleAt(x, y) {
    const [, py, pz] = groundPoint(x, y);
    const view = (EYE_HEIGHT - py) * Math.sin(PITCH) - (pz - this.camera.position.z) * Math.cos(PITCH);
    return (this.camera.projectionMatrix.elements[5] * this.height) / 2 / view;
  }

  // =========================================================================
  // ONE FRAME
  // =========================================================================
  render(dt, frameTime) {
    this.light.uTime.value += dt;
    this.aim();
    const focus = this.toScreen(groundPoint(clamp(this.shot.x, 0, 100), clamp(this.shot.y, 20, 100)), this.focusPoint ??= {});
    this.lens.render(this.scene, this.camera, {
      focus: 1 - focus.y / this.height + 0.07,
      depth: this.speed.step === 2 ? 0 : Math.min(1.5, 0.35 + this.shot.zoom * 0.6),
      indoors: this.indoors,
      isFast: this.speed.step === 0,
    });
    this.watchSpeed(frameTime);
  }

  /** Steps the resolution down when this machine needs longer than a frame for most of a second and a half. */
  watchSpeed(frameTime) {
    const { speed } = this;
    if (!(frameTime > 0) || frameTime > 200) return;
    speed.frames += 1;
    speed.time += frameTime;
    if (speed.time < 1500) return;
    const isSlow = speed.time / speed.frames > SLOW_FRAME;
    speed.frames = 0;
    speed.time = 0;
    speed.slow = isSlow ? (speed.slow ?? 0) + 1 : 0;
    if (speed.slow < 2 || speed.step >= STEPS.length - 1) return;
    speed.slow = 0;
    speed.step += 1;
    this.resize(this.width, this.height);
  }

  dispose() {
    for (const thing of this.disposables) thing.dispose();
    this.ringShape?.dispose();
    this.particles.dispose();
    this.lens.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
