import * as THREE from 'three';

// Pool of flat pictures for the larger effects: rings on the ground, columns of light, beams and the trails of
// blades. An effect takes a quad, changes its fields over time and gives it back. Every quad shares one geometry and
// one shader program, so memory stays flat however many effects have played.

const GROUND_ORDER = -5; // after the tile highlights, before the sprites
const AIR_ORDER = 6;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D map;
  uniform sampler2D noiseMap;
  uniform vec3 color;
  uniform vec3 core;
  uniform float opacity;
  uniform float glow;
  uniform float erode;
  uniform float drift;
  uniform vec4 blade; // head, tail, arc length in radians, thickness; an arc length of 0 shows the picture instead
  varying vec2 vUv;

  // The trail of a blade that swings clockwise from the top: bright at the head, thin at both ends.
  vec4 bladeTrail() {
    vec2 p = (vUv - 0.5) * 2.0;
    float along = 0.5 + atan(p.x, p.y) / blade.z;
    if (along < 0.0 || along > 1.0) return vec4(0.0);
    float thickness = blade.w * pow(sin(3.14159 * along), 0.7);
    float across = (length(p) - (0.96 - thickness)) / max(thickness, 0.001);
    float body = smoothstep(0.0, 0.6, across) * (1.0 - smoothstep(0.92, 1.0, across));
    float trail = smoothstep(blade.y, blade.x, along) * (1.0 - smoothstep(blade.x, blade.x + 0.03, along));
    float grain = texture2D(noiseMap, vec2(length(p) * 2.6, along * 0.5)).r;
    float alpha = body * trail * mix(0.5, 1.0, grain);
    return vec4(mix(color, core, smoothstep(0.62, 0.92, across) * trail), alpha);
  }

  void main() {
    vec4 texel;
    if (blade.z > 0.0) {
      texel = bladeTrail();
    } else {
      texel = texture2D(map, vUv);
      texel.rgb *= color;
    }
    float alpha = texel.a * opacity;
    if (erode > 0.0) {
      float grain = texture2D(noiseMap, vUv * vec2(1.3, 1.1) - vec2(0.0, drift)).r;
      alpha *= smoothstep(erode - 0.16, erode + 0.08, grain);
    }
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(texel.rgb * alpha, alpha * (1.0 - glow));
  }
`;

const quadGeometry = new THREE.PlaneGeometry(1, 1);

class Quad {
  constructor(pool) {
    this.pool = pool;
    this.at = new THREE.Vector3();
    this.end = new THREE.Vector3();
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: null },
        noiseMap: { value: pool.noise },
        color: { value: new THREE.Color() },
        core: { value: new THREE.Color() },
        opacity: { value: 1 },
        glow: { value: 1 },
        erode: { value: 0 },
        drift: { value: 0 },
        blade: { value: new THREE.Vector4() },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    });
    this.mesh = new THREE.Mesh(quadGeometry, this.material);
  }

  /**
   * `mode` is 'air' (faces the camera), 'ground' (lies flat) or 'beam' (faces the camera and reaches from `at` to
   * `end`). `right` and `up` move an 'air' quad on the screen, `bias` brings it toward the camera without moving it
   * on the screen.
   */
  reset(texture, at, options) {
    const { color = 0xffffff, core = 0xffffff, light = 1, blade = null, end = at, ...rest } = options;
    Object.assign(this, {
      mode: 'air', width: 1, height: 1, roll: 0, right: 0, up: 0, bias: 0.5, mirror: false,
      opacity: 1, glow: 1, erode: 0, drift: 0, ...rest,
    });
    this.at.copy(at);
    this.end.copy(end);
    const { uniforms } = this.material;
    uniforms.map.value = texture;
    uniforms.color.value.setHex(color).multiplyScalar(light);
    uniforms.core.value.setHex(core).multiplyScalar(light);
    uniforms.blade.value.set(0, 0, blade?.arc ?? 0, blade?.thickness ?? 0);
    this.mesh.renderOrder = this.mode === 'ground' ? GROUND_ORDER : AIR_ORDER;
    return this;
  }

  setTexture(texture) {
    this.material.uniforms.map.value = texture;
  }

  /** Where the head of a blade trail is and where its tail ends, both 0..1 along the arc. */
  swing(head, tail) {
    const { value } = this.material.uniforms.blade;
    value.x = head;
    value.y = tail;
  }

  place(rig) {
    const { mesh } = this;
    const { uniforms } = this.material;
    for (const key of ['opacity', 'glow', 'erode', 'drift']) uniforms[key].value = this[key];
    mesh.visible = this.opacity > 0.004;
    let { width, roll } = this;
    mesh.position.copy(this.at);
    if (this.mode === 'ground') {
      mesh.rotation.set(-Math.PI / 2, 0, roll);
    } else {
      if (this.mode === 'beam') {
        const from = rig.toPlane(this.at, rig.yaw);
        const to = rig.toPlane(this.end, rig.yaw);
        mesh.position.add(this.end).multiplyScalar(0.5);
        width = Math.max(0.01, Math.hypot(to.x - from.x, to.y - from.y));
        roll = Math.atan2(to.y - from.y, to.x - from.x);
      }
      mesh.quaternion.copy(rig.camera.quaternion);
      mesh.translateX(this.right);
      mesh.translateY(this.up);
      mesh.rotateZ(roll);
    }
    mesh.position.addScaledVector(rig.towardCamera, this.bias);
    mesh.scale.set(this.mirror ? -width : width, this.height, 1);
  }

  release() {
    this.pool.release(this);
  }
}

export class QuadPool {
  constructor(rig, noise) {
    this.rig = rig;
    this.noise = noise;
    this.group = new THREE.Group();
    this.active = new Set();
    this.spares = [];
  }

  /** Shows a picture (or a blade trail, when `options.blade` is set) until its release(). See Quad.reset(). */
  take(texture, at, options = {}) {
    const quad = (this.spares.pop() || this.create()).reset(texture, at, options);
    this.active.add(quad);
    quad.place(this.rig);
    return quad;
  }

  create() {
    const quad = new Quad(this);
    this.group.add(quad.mesh);
    return quad;
  }

  release(quad) {
    if (!this.active.delete(quad)) return;
    quad.mesh.visible = false;
    this.spares.push(quad);
  }

  update() {
    for (const quad of this.active) quad.place(this.rig);
  }

  clear() {
    for (const quad of [...this.active]) this.release(quad);
  }
}
