import * as THREE from 'three';

const POOL_SIZE = 6;

/**
 * Torches, lanterns and crystals share a fixed number of point lights. A constant count keeps the compiled shaders
 * valid from map to map; sources beyond the pool still glow through their halo.
 */
export class LightPool {
  constructor(parent) {
    this.lights = Array.from({ length: POOL_SIZE }, () => new THREE.PointLight(0xffffff, 0, 1, 1.6));
    this.lights.forEach((light) => light.layers.enableAll()); // see Stage.createLights
    this.sources = [];
    parent.add(...this.lights);
  }

  /** `flicker` is how unsteady the light is, 0..1; brighter sources are served first. */
  add({ position, color, intensity, reach, flicker = 0 }) {
    this.sources.push({ position, color, intensity, reach, flicker, phase: this.sources.length * 2.1 });
  }

  assign() {
    this.sources.sort((a, b) => b.intensity - a.intensity);
    this.sources.length = Math.min(this.sources.length, POOL_SIZE);
    this.sources.forEach(({ position, color, reach }, i) => {
      this.lights[i].position.copy(position);
      this.lights[i].color.setHex(color);
      this.lights[i].distance = reach;
    });
  }

  update(t) {
    for (let i = 0; i < this.sources.length; i++) {
      const { intensity, flicker, phase } = this.sources[i];
      const swell = Math.sin(t * 13.5 + phase) * 0.6 + Math.cos(t * 21 + phase) * 0.4;
      this.lights[i].intensity = intensity * (1 + swell * flicker * 0.28);
    }
  }
}
