import * as THREE from 'three';
import { settings } from './settings.js';

// The isometric camera: quarter-turn orbit, zoom, a gentle lean toward the acting unit, and screen shake.

const VIEW_HEIGHT = 10.4; // world units visible vertically at zoom 1
const DEFAULT_YAW = Math.PI / 4;
const DEFAULT_ZOOM = 1.02;
const DISTANCE = 22;
const FOCUS_HEIGHT = 0.95;
const PAN_SPEED = 5.4; // world units per second

export class CameraRig {
  constructor() {
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    this.pitch = 0.58;
    this.yaw = DEFAULT_YAW;
    this.targetYaw = DEFAULT_YAW;
    this.zoom = DEFAULT_ZOOM;
    this.targetZoom = DEFAULT_ZOOM;
    this.focus = new THREE.Vector3(0, FOCUS_HEIGHT, 0);
    this.targetFocus = this.focus.clone();
    this.shakeTime = 0;
    this.shakeIntensity = 0;
  }

  resize(width, height) {
    const halfHeight = VIEW_HEIGHT / 2;
    const halfWidth = halfHeight * (width / height);
    Object.assign(this.camera, { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight });
    this.camera.updateProjectionMatrix();
  }

  /** Back to the standard isometric angle, centred on the island. */
  reset() {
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

  /** Slides the view across the island. `right` and `back` are -1..1, relative to the current angle. */
  pan(right, back, dt) {
    const step = PAN_SPEED * dt;
    const cos = Math.cos(this.yaw);
    const sin = Math.sin(this.yaw);
    this.targetFocus.x = THREE.MathUtils.clamp(this.targetFocus.x + (right * cos + back * sin) * step, -4.4, 4.4);
    this.targetFocus.z = THREE.MathUtils.clamp(this.targetFocus.z + (back * cos - right * sin) * step, -3.8, 3.8);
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

  /** How far a world-space offset points to the right on screen. */
  screenRightness(offset) {
    return offset.x * Math.cos(this.yaw) - offset.z * Math.sin(this.yaw);
  }

  toScreen(position) {
    const { x, y } = position.clone().project(this.camera);
    return { x: (x * 0.5 + 0.5) * window.innerWidth, y: (-y * 0.5 + 0.5) * window.innerHeight };
  }

  update(dt) {
    this.yaw += (this.targetYaw - this.yaw) * Math.min(1, dt * 8);
    this.zoom += (this.targetZoom - this.zoom) * Math.min(1, dt * 10);
    this.focus.lerp(this.targetFocus, Math.min(1, dt * 4.5));
    this.shakeTime = Math.max(0, this.shakeTime - dt);

    const horizontal = Math.cos(this.pitch) * DISTANCE;
    const jitter = () => (this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeIntensity : 0);
    this.camera.position.set(
      this.focus.x + Math.sin(this.yaw) * horizontal + jitter(),
      this.focus.y + Math.sin(this.pitch) * DISTANCE + jitter(),
      this.focus.z + Math.cos(this.yaw) * horizontal
    );
    this.camera.lookAt(this.focus);
    this.camera.zoom = this.zoom;
    this.camera.updateProjectionMatrix();
  }
}
