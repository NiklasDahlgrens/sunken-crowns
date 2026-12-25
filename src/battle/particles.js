import * as THREE from 'three';
import { ATLAS_COLUMNS, PARTICLE_CELLS } from './effectTextures.js';
import { EASE } from './timeline.js';

// Everything small that flies: sparks, petals, feathers, snow, dust and drops. All of it is one instanced draw call
// of camera-facing pictures from the particle atlas.

const MAX_PARTICLES = 900;
const BOUNCE = 0.34;

const vertexShader = /* glsl */ `
  attribute vec4 place;  // world position, angle on screen
  attribute vec4 shape;  // width, height, atlas cell, glow
  attribute vec4 tint;
  varying vec2 vUv;
  varying vec4 vTint;
  varying float vGlow;
  void main() {
    float s = sin(place.w);
    float c = cos(place.w);
    vec2 corner = position.xy * shape.xy;
    vec4 view = viewMatrix * vec4(place.xyz, 1.0);
    view.xy += vec2(corner.x * c - corner.y * s, corner.x * s + corner.y * c);
    view.z += 0.3; // keeps low particles from sinking into the floor
    gl_Position = projectionMatrix * view;
    vec2 cell = vec2(mod(shape.z, ${ATLAS_COLUMNS}.0), floor(shape.z / ${ATLAS_COLUMNS}.0));
    vUv = vec2(cell.x + uv.x, ${ATLAS_COLUMNS}.0 - cell.y - 1.0 + uv.y) / ${ATLAS_COLUMNS}.0;
    vTint = tint;
    vGlow = shape.w;
  }
`;

// Premultiplied output: a glow of 1 only adds light, a glow of 0 covers what is behind it.
const fragmentShader = /* glsl */ `
  uniform sampler2D atlas;
  varying vec2 vUv;
  varying vec4 vTint;
  varying float vGlow;
  void main() {
    vec4 texel = texture2D(atlas, vUv);
    float alpha = texel.a * vTint.a;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(texel.rgb * vTint.rgb * alpha, alpha * (1.0 - vGlow));
  }
`;

const between = ([min, max]) => min + Math.random() * (max - min);
const colorCache = new Map();
const before = new THREE.Vector3();

/** Colours are converted once and shared. */
function toColor(hex) {
  if (!colorCache.has(hex)) colorCache.set(hex, new THREE.Color(hex));
  return colorCache.get(hex);
}

const createParticle = () => ({
  position: new THREE.Vector3(),
  velocity: new THREE.Vector3(),
  from: new THREE.Vector3(),
});

const DEFAULTS = {
  count: 1,
  colors: [0xffffff],
  speed: [0, 0], // along a random or given direction
  direction: null, // unit vector; without it particles leave in all directions around the vertical axis
  cone: 0.5, // how far they stray from `direction`, 0..1
  lift: [0, 0], // extra upward speed
  radius: 0, // how far from the origin they may start
  size: [0.1, 0.2],
  aspect: 1, // width divided by height
  grow: 0, // size at the end of life, as a share of the size at the start
  life: [0.4, 0.7],
  delay: [0, 0],
  gravity: 0,
  drag: 0,
  spin: [0, 0],
  tilt: null, // fixed angle on screen; random when null
  stretch: 0, // lengthens a particle along its flight, and turns it that way
  glow: 1,
  alpha: 1,
  fadeIn: 0.08, // share of the life spent fading in
  floor: null, // height at which it bounces
  gather: false, // flies to the origin instead of away from it
  toward: null, // a point to stream to, along an arc
  arc: 0.8,
};

/** Options a particle keeps as they are; the others are rolled once when it is released. */
const COPIED = [
  'aspect', 'grow', 'gravity', 'drag', 'stretch', 'glow', 'alpha', 'fadeIn', 'floor', 'toward', 'arc',
];

export class Particles {
  constructor(rig, atlas) {
    this.rig = rig;
    this.alive = [];
    this.spares = [];

    const quad = new THREE.PlaneGeometry(1, 1);
    this.geometry = new THREE.InstancedBufferGeometry();
    this.geometry.setIndex(quad.index);
    this.geometry.setAttribute('position', quad.attributes.position);
    this.geometry.setAttribute('uv', quad.attributes.uv);
    this.buffers = ['place', 'shape', 'tint'].map((name) => {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PARTICLES * 4), 4);
      attribute.setUsage(THREE.DynamicDrawUsage);
      this.geometry.setAttribute(name, attribute);
      return attribute;
    });
    this.geometry.instanceCount = 0;

    const material = new THREE.ShaderMaterial({
      uniforms: { atlas: { value: atlas } },
      vertexShader,
      fragmentShader,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
  }

  /** Releases particles of one kind (see DEFAULTS and PARTICLE_CELLS) at a world position. */
  emit(kind, at, options) {
    const o = { ...DEFAULTS, ...options };
    const cell = PARTICLE_CELLS.indexOf(kind);
    for (let i = 0; i < o.count && this.alive.length < MAX_PARTICLES; i++) {
      const p = this.spares.pop() || createParticle();
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.sqrt(Math.random()) * o.radius;
      const height = (Math.random() - 0.5) * o.radius;
      p.position.set(Math.cos(angle) * distance, height, Math.sin(angle) * distance).add(at);
      p.life = between(o.life);
      p.age = -between(o.delay);
      this.setVelocity(p, at, angle, o);
      p.from.copy(p.position);
      p.size = between(o.size);
      p.angle = o.tilt ?? Math.random() * Math.PI * 2;
      p.spin = between(o.spin) * (Math.random() < 0.5 ? -1 : 1);
      p.color = toColor(o.colors[i % o.colors.length]);
      p.cell = cell;
      for (const key of COPIED) p[key] = o[key];
      this.alive.push(p);
    }
  }

  setVelocity(p, at, angle, { direction, cone, speed, lift, gather }) {
    if (gather) {
      p.velocity.subVectors(at, p.position).divideScalar(p.life);
      return;
    }
    const pace = between(speed);
    p.velocity.set(Math.cos(angle), 0, Math.sin(angle));
    if (direction) {
      p.velocity.y = Math.random() * 2 - 1;
      p.velocity.normalize().multiplyScalar(cone).add(direction).normalize();
    }
    p.velocity.multiplyScalar(pace);
    p.velocity.y += between(lift);
  }

  update(dt) {
    if (this.alive.length === 0 && this.geometry.instanceCount === 0) return;
    if (dt <= 0 && this.geometry.instanceCount > 0) return;
    const [place, shape, tint] = this.buffers;
    let shown = 0;
    for (let i = this.alive.length - 1; i >= 0; i--) {
      const p = this.alive[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.alive[i] = this.alive[this.alive.length - 1];
        this.alive.pop();
        this.spares.push(p);
        continue;
      }
      if (p.age < 0) continue;
      this.move(p, dt);
      const k = p.age / p.life;
      const size = p.size * (1 + (p.grow - 1) * k);
      const fadeIn = p.fadeIn > 0 ? k / p.fadeIn : 1;
      const alpha = p.alpha * Math.min(1, fadeIn, (1 - k) * 3);
      let width = size * p.aspect;
      if (p.stretch > 0) {
        const heading = this.rig.toPlane(p.velocity, this.rig.yaw);
        p.angle = Math.atan2(heading.y, heading.x);
        width *= 1 + Math.hypot(heading.x, heading.y) * p.stretch;
      }
      const light = 1 + p.glow * 0.8;
      place.setXYZW(shown, p.position.x, p.position.y, p.position.z, p.angle);
      shape.setXYZW(shown, width, size, p.cell, p.glow);
      tint.setXYZW(shown, p.color.r * light, p.color.g * light, p.color.b * light, alpha);
      shown += 1;
    }
    this.geometry.instanceCount = shown;
    this.mesh.visible = shown > 0;
    for (const attribute of this.buffers) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, shown * 4);
      attribute.needsUpdate = shown > 0;
    }
  }

  move(p, dt) {
    if (p.toward) {
      const k = EASE.inOut(p.age / p.life);
      before.copy(p.position);
      p.position.lerpVectors(p.from, p.toward, k);
      p.position.y += Math.sin(k * Math.PI) * p.arc;
      if (dt > 0) p.velocity.subVectors(p.position, before).divideScalar(dt);
      return;
    }
    p.velocity.y -= p.gravity * dt;
    p.velocity.multiplyScalar(Math.exp(-p.drag * dt));
    p.position.addScaledVector(p.velocity, dt);
    p.angle += p.spin * dt;
    if (p.floor !== null && p.position.y < p.floor && p.velocity.y < 0) {
      p.position.y = p.floor;
      p.velocity.set(p.velocity.x * 0.6, -p.velocity.y * BOUNCE, p.velocity.z * 0.6);
      p.spin *= 0.5;
    }
  }

  clear() {
    this.spares.push(...this.alive);
    this.alive.length = 0;
    this.geometry.instanceCount = 0;
    this.mesh.visible = false;
  }
}
