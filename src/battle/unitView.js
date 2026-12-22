import * as THREE from 'three';
import { STATUS_ICONS } from './effectTextures.js';

// On-screen body of a battle unit: sprite, foot ring, HP bar and status badges. The unit itself stays plain data
// (see rules.js); the view only reads it. `group` always stands on the unit's tile; whatever moves the body for a
// moment (a lunge, a jump, a recoil) is a pose on top of that, so an interrupted animation can never strand a unit.

const SPRITE_SIZE = 1.06;
const SPRITE_TILT = -0.18; // leans the billboard slightly toward the camera
const SPRITE_BIAS = 0.22; // toward the camera, so feet never sink into stairs or neighbouring tiles
const STAIR_MARK_LIFT = 0.2; // the treads rise above the point a unit stands on
const TALLER_HEROES = new Set(['astrid', 'lucian']);

const TEAM_COLORS = { player: 0x56f0e4, enemy: 0xff6257, boss: 0xffcf4d };
const HP_COLORS = { player: 0x3fdc8c, enemy: 0xee4a40, boss: 0xf5b832 };
const SILHOUETTE_COLORS = { player: 0x4fe0ff, enemy: 0xff5a4c, boss: 0xffb52e };

const GHOST_DELAY = 0.45; // seconds before the lost part of an HP bar starts to drain
const GHOST_SPEED = 0.9; // bars per second

const REST_POSE = { advance: 0, lift: 0, lean: 0, stretch: 1 };

// Shared by every unit and never disposed.
const groundGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const spriteGeometry = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
const barGeometry = new THREE.PlaneGeometry(1, 1);
const cameraSpin = new THREE.Quaternion();

/** Adds a coloured flash and a glowing dissolve to the sprite. `flash.a` and `dissolve` run from 0 to 1. */
function patchSprite(shader) {
  Object.assign(shader.uniforms, this.userData.uniforms);
  shader.fragmentShader = `
    uniform vec4 flash;
    uniform float dissolve;
    uniform vec3 embers;
    uniform sampler2D noiseMap;
    ${shader.fragmentShader}`.replace(
    '#include <alphatest_fragment>',
    `#include <alphatest_fragment>
    diffuseColor.rgb = mix(diffuseColor.rgb, flash.rgb, flash.a);
    if (dissolve > 0.0) {
      float grain = texture2D(noiseMap, vMapUv * 1.6).r * 0.7 + vMapUv.y * 0.3;
      if (grain < dissolve) discard;
      diffuseColor.rgb += embers * (1.0 - smoothstep(dissolve, dissolve + 0.12, grain)) * 2.4;
    }`
  );
}

/** Paints the whole sprite in one flat colour. */
function patchSilhouette(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <alphatest_fragment>',
    '#include <alphatest_fragment>\n    diffuseColor.rgb = diffuse;'
  );
}

const barVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const barFragmentShader = /* glsl */ `
  uniform vec2 size;
  uniform vec2 span; // the solid part and the ghost part, both 0..1
  uniform vec3 fill;
  uniform vec3 ghost;
  uniform vec3 marks; // where a boss changes phase
  uniform float alert;
  uniform float opacity;
  varying vec2 vUv;

  float roundedBox(vec2 p, vec2 extent) {
    vec2 d = abs(p) - extent + extent.y;
    return length(max(d, 0.0)) - extent.y;
  }

  void main() {
    vec2 p = (vUv - 0.5) * size;
    float soft = fwidth(p.y);
    float border = size.y * 0.2;
    float outside = roundedBox(p, size * 0.5);
    float inside = roundedBox(p, size * 0.5 - border);
    float x = (p.x + size.x * 0.5 - border) / (size.x - border * 2.0);
    vec3 color = vec3(0.028, 0.018, 0.02);
    if (x < span.y) color = ghost;
    if (x < span.x) color = fill * mix(0.62, 1.25, smoothstep(0.2, 0.8, vUv.y)) + alert * 0.5;
    float pixel = fwidth(x);
    for (int i = 0; i < 3; i++) {
      if (marks[i] > 0.0) color = mix(vec3(0.02), color, smoothstep(pixel, pixel * 2.0, abs(x - marks[i])));
    }
    color = mix(color, vec3(0.012, 0.008, 0.01), smoothstep(-soft, soft, inside));
    gl_FragColor = vec4(color, opacity * (1.0 - smoothstep(-soft, soft, outside)));
  }
`;

export class UnitView {
  /**
   * `footing` is { position, stair }: where a unit stands on its tile and whether that is a stair. `sprites` is the
   * active sprite bank, `art` the effect textures, `scale` the Style Lab's sprite scale.
   */
  constructor(unit, { footing, sprites, shadowTexture, art, tint, scale, cameraPitch }) {
    this.unit = unit;
    this.look = unit.isBoss ? 'boss' : unit.team;
    this.facing = unit.team === 'player' ? 'right' : 'left';
    this.phase = Math.random() * 6;
    this.cameraPitch = cameraPitch;
    this.materials = [];

    this.pose = { ...REST_POSE };
    this.poseTurn = 0; // the newest pose wins when two overlap
    this.heading = new THREE.Vector3(); // unit vector on the ground; `pose.advance` moves the body along it
    this.shiver = 0;
    this.fade = 1; // 0 once the unit has been knocked out
    this.clock = 0;

    this.group = new THREE.Group();
    this.body = new THREE.Vector3(); // offset of the sprite's feet from the group
    this.createGroundMarks(shadowTexture, art);
    this.createSprite(art, tint);
    this.createHpBar();
    this.createBadges(art);
    this.standAt(footing);
    this.setSprites(sprites);
    this.setScale(scale);
    this.showStatuses();
  }

  // -------------------------------------------------------------------------
  // Parts
  // -------------------------------------------------------------------------
  add(geometry, material, { order = 0, size = 1 } = {}) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.scale.setScalar(size);
    mesh.renderOrder = order;
    this.group.add(mesh);
    this.materials.push(material);
    return mesh;
  }

  createGroundMarks(shadowTexture, art) {
    const mark = (map, size, order, color = 0xffffff) =>
      this.add(groundGeometry, new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false }), {
        order,
        size,
      });
    this.shadow = mark(shadowTexture, 0.86, -9);
    this.footRing = mark(art.footRing, 1.22, -8, TEAM_COLORS[this.look]);
    this.crest = mark(art.crest, 1.5, -7);
    this.crest.visible = false;
    const marker = new THREE.MeshBasicMaterial({ map: art.turnMarker, transparent: true, depthTest: false });
    this.turnMarker = this.add(barGeometry, marker, { order: 13 });
    this.turnMarker.scale.set(0.24, 0.3, 1);
    this.turnMarker.visible = false;
  }

  createSprite(art, tint) {
    this.uniforms = {
      flash: { value: new THREE.Vector4(1, 1, 1, 0) },
      dissolve: { value: 0 },
      embers: { value: new THREE.Color(0xffc45c) },
      noiseMap: { value: art.noise },
    };
    const material = new THREE.MeshBasicMaterial({
      transparent: true,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      color: tint,
      userData: { uniforms: this.uniforms },
    });
    material.onBeforeCompile = patchSprite;
    this.sprite = this.add(spriteGeometry, material);
    this.sprite.rotation.order = 'YXZ';

    // Seen only where terrain stands in front of the unit.
    const silhouette = new THREE.MeshBasicMaterial({
      transparent: true,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      color: SILHOUETTE_COLORS[this.look],
      opacity: 0.55,
      depthWrite: false,
      depthFunc: THREE.GreaterDepth,
    });
    silhouette.onBeforeCompile = patchSilhouette;
    this.silhouette = this.add(spriteGeometry, silhouette, { order: -1 });
    this.silhouette.rotation.order = 'YXZ';
  }

  createHpBar() {
    const size = this.unit.isBoss ? new THREE.Vector2(0.92, 0.125) : new THREE.Vector2(0.66, 0.1);
    const marks = (this.unit.phases || []).slice(0, 3).map((phase) => phase.hpBelow);
    this.bar = {
      solid: this.unit.hp / this.unit.stats.maxHp,
      ghost: this.unit.hp / this.unit.stats.maxHp,
      wait: 0,
    };
    this.barUniforms = {
      size: { value: size },
      span: { value: new THREE.Vector2(this.bar.solid, this.bar.ghost) },
      fill: { value: new THREE.Color(HP_COLORS[this.look]) },
      ghost: { value: new THREE.Color(0xfff0c0) },
      marks: { value: new THREE.Vector3(marks[0] || 0, marks[1] || 0, marks[2] || 0) },
      alert: { value: 0 },
      opacity: { value: 1 },
    };
    this.hpBar = this.add(
      barGeometry,
      new THREE.ShaderMaterial({
        uniforms: this.barUniforms,
        vertexShader: barVertexShader,
        fragmentShader: barFragmentShader,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
      { order: 10 }
    );
    this.hpBar.scale.set(size.x, size.y, 1);
  }

  /** Up to four badges in one mesh; its corners are rewritten when the statuses change. */
  createBadges(art) {
    this.badgeGeometry = new THREE.BufferGeometry();
    const corners = STATUS_ICONS.length * 4;
    this.badgeGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners * 3), 3));
    this.badgeGeometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(corners * 2), 2));
    this.badgeGeometry.setIndex(STATUS_ICONS.flatMap((_, i) => [0, 2, 1, 1, 2, 3].map((corner) => i * 4 + corner)));
    this.badges = this.add(
      this.badgeGeometry,
      new THREE.MeshBasicMaterial({ map: art.statusIcons, transparent: true, depthTest: false, depthWrite: false }),
      { order: 11 }
    );
    this.badges.frustumCulled = false;
    this.shownStatuses = [];
  }

  // -------------------------------------------------------------------------
  // Looks
  // -------------------------------------------------------------------------
  setSprites(sprites) {
    this.frames = sprites[this.unit.spriteKey];
    this.updateFrame();
  }

  setTint(tint) {
    this.sprite.material.color.setHex(tint);
  }

  setScale(scale) {
    const stature = this.unit.isBoss ? 1.1 : TALLER_HEROES.has(this.unit.heroId) ? 1.03 : 1;
    this.width = SPRITE_SIZE * scale * stature;
    // The camera looks down on the diorama, so upright sprites are stretched to keep their proportions on screen.
    this.height = this.width / Math.cos(this.cameraPitch * 0.72);
  }

  updateFrame() {
    const texture = this.frames[this.facing].idle0;
    for (const { material } of [this.sprite, this.silhouette]) {
      if (material.map === texture) continue;
      if (!material.map) material.needsUpdate = true;
      material.map = texture;
    }
  }

  /** Turns the sprite the way the unit really faces. Straight toward or away from the camera, it keeps its side. */
  turnToCamera(rig) {
    const side = rig.screenRightness(this.unit.dir);
    if (Math.abs(side) > 0.05) this.facing = side > 0 ? 'right' : 'left';
    this.updateFrame();
  }

  /** Lights the whole sprite up in one colour for a moment. */
  flash(color, strength) {
    const { r, g, b } = new THREE.Color(color);
    this.uniforms.flash.value.set(r, g, b, strength);
  }

  // -------------------------------------------------------------------------
  // HP and statuses
  // -------------------------------------------------------------------------
  /** Lost HP stays visible as a pale segment that drains away; healed HP lights up first and then fills. */
  showHp(hp) {
    const ratio = Math.max(0, hp / this.unit.stats.maxHp);
    const { bar } = this;
    if (ratio < bar.solid) {
      bar.ghost = Math.max(bar.ghost, bar.solid);
      bar.solid = ratio;
      bar.wait = GHOST_DELAY;
      bar.healing = false;
    } else {
      bar.ghost = ratio;
      bar.wait = GHOST_DELAY * 0.5;
      bar.healing = true;
    }
    this.barUniforms.ghost.value.setHex(bar.healing ? 0xb8ffd8 : 0xfff0c0);
  }

  /** Reads the unit's statuses and lines up their badges above the HP bar. */
  showStatuses() {
    const active = STATUS_ICONS.filter((status) => this.unit.statuses[status] > 0);
    if (active.join() === this.shownStatuses.join()) return;
    this.shownStatuses = active;
    const { position, uv } = this.badgeGeometry.attributes;
    active.forEach((status, i) => {
      const left = (i - active.length / 2) * 0.27;
      const cell = STATUS_ICONS.indexOf(status);
      for (let corner = 0; corner < 4; corner++) {
        const [cx, cy] = [corner >> 1, corner & 1];
        position.setXYZ(i * 4 + corner, left + cx * 0.26, cy * 0.26 - 0.13, 0);
        uv.setXY(i * 4 + corner, (cell + cx) / STATUS_ICONS.length, cy);
      }
    });
    position.needsUpdate = true;
    uv.needsUpdate = true;
    this.badgeGeometry.setDrawRange(0, active.length * 6);
    this.badges.visible = active.length > 0;
  }

  updateHpBar(dt) {
    const { bar } = this;
    if (bar.wait > 0) bar.wait -= dt;
    else if (bar.healing) bar.solid = Math.min(bar.ghost, bar.solid + GHOST_SPEED * dt);
    else bar.ghost = Math.max(bar.solid, bar.ghost - GHOST_SPEED * dt);
    this.barUniforms.span.value.set(bar.solid, bar.ghost);
    this.barUniforms.alert.value = this.isWeary ? Math.max(0, Math.sin(this.clock * 7)) : 0;
  }

  // -------------------------------------------------------------------------
  // Body
  // -------------------------------------------------------------------------
  /** Puts the unit on a tile, standing still. */
  standAt(footing) {
    this.group.position.copy(footing.position);
    this.setGround(footing);
    this.settle();
  }

  /** Lifts shadow and foot ring onto the treads of a stair. */
  setGround({ stair }) {
    this.markLift = stair ? STAIR_MARK_LIFT : 0;
  }

  /** Back to the rest pose at once. */
  settle() {
    this.poseTurn += 1;
    Object.assign(this.pose, REST_POSE);
    this.shiver = 0;
  }

  /** Aims the pose at a world position; `pose.advance` moves the body that way. */
  headFor(position) {
    this.heading.subVectors(position, this.group.position).setY(0);
    if (this.heading.lengthSq() > 0) this.heading.normalize();
  }

  /** Eases the body into a pose; keys that are left out go back to rest. Resolves to false if a newer pose won. */
  async poseTo(timeline, pose, seconds, ease) {
    const from = { ...this.pose };
    const to = { ...REST_POSE, ...pose };
    const turn = ++this.poseTurn;
    const step = (k) => {
      if (turn !== this.poseTurn) return;
      for (const key of Object.keys(to)) this.pose[key] = from[key] + (to[key] - from[key]) * k;
    };
    await timeline.tween(seconds, step, ease);
    return turn === this.poseTurn;
  }

  /** World position on the body, `height` above its feet. */
  getPoint(height) {
    const point = this.group.position.clone().add(this.body);
    point.y += height;
    return point;
  }

  /** Which way the sprite looks on screen: 1 right, -1 left. */
  get side() {
    return this.facing === 'right' ? 1 : -1;
  }

  /** Nearly beaten: breathes heavily, and the HP bar throbs. */
  get isWeary() {
    return this.bar.solid > 0 && this.bar.solid < 0.26;
  }

  /** `dt` is battle time (0 while everything is frozen), `rig` the camera. */
  update(dt, { rig, isActive, isHovered, isResting }) {
    if (!this.group.visible) return;
    this.clock += dt;
    this.turnToCamera(rig);
    this.updateHpBar(dt);
    this.uniforms.flash.value.w *= Math.exp(-dt * 15);
    this.shiver *= Math.exp(-dt * 7);

    const { pose, body, sprite, silhouette } = this;
    body.copy(this.heading).multiplyScalar(pose.advance);
    body.y = pose.lift;

    // Breathing: quicker for the acting unit, heavier when nearly beaten.
    const pace = isActive ? 4.4 : this.isWeary ? 5 : 2.9;
    const breath = Math.sin(this.clock * pace + this.phase);
    const depth = isResting ? (this.isWeary ? 0.034 : 0.022) : 0.008;
    const stretch = pose.stretch * (1 + breath * depth);
    const sway = isResting ? Math.sin(this.clock * 1.3 + this.phase * 2) * 0.014 : 0;
    const tremble = Math.sin(this.clock * 95) * this.shiver;

    for (const mesh of [sprite, silhouette]) {
      mesh.position.copy(body).addScaledVector(rig.towardCamera, SPRITE_BIAS);
      mesh.position.x += Math.cos(rig.yaw) * tremble;
      mesh.position.z -= Math.sin(rig.yaw) * tremble;
      mesh.rotation.set(SPRITE_TILT, rig.yaw, -(pose.lean * this.side + sway));
      mesh.scale.set(this.width / Math.sqrt(stretch), this.height * stretch, 1);
    }
    silhouette.visible = this.fade === 1 && pose.lift > -0.05;

    this.updateMarks(isActive, isHovered);
    this.updateOverhead(rig, isActive);
  }

  updateMarks(isActive, isHovered) {
    const { shadow, footRing, crest, body, markLift } = this;
    const { x, z } = this.unit.dir;
    const height = Math.max(0, this.pose.lift);
    shadow.position.set(body.x, 0.018 + markLift, body.z);
    shadow.scale.setScalar(0.86 / (1 + height * 0.5));
    shadow.material.opacity = this.fade / (1 + height * 1.4);
    footRing.position.y = 0.022 + markLift;
    footRing.rotation.y = Math.atan2(-x, -z);
    footRing.material.opacity = this.fade * (isActive || isHovered ? 0.95 : 0.62);
    crest.visible = isActive;
    if (!isActive) return;
    crest.position.y = 0.03 + markLift;
    crest.rotation.y = this.clock * 0.7;
    crest.scale.setScalar(1.5 + Math.sin(this.clock * 3.2) * 0.05);
  }

  /** HP bar, badges and turn marker float above the head and face the camera. */
  updateOverhead(rig, isActive) {
    const { body, hpBar, badges, turnMarker } = this;
    cameraSpin.copy(rig.camera.quaternion);
    const top = body.y + this.height + 0.1;
    const visible = this.fade > 0 && this.pose.lift < 1.4 && this.pose.lift > -0.6;
    hpBar.visible = visible;
    this.barUniforms.opacity.value = this.fade;
    hpBar.position.set(body.x, top, body.z);
    hpBar.quaternion.copy(cameraSpin);
    badges.visible = visible && this.fade === 1 && this.shownStatuses.length > 0;
    badges.position.set(body.x, top + 0.23, body.z);
    badges.quaternion.copy(cameraSpin);
    turnMarker.visible = visible && isActive;
    if (!turnMarker.visible) return;
    const hop = Math.abs(Math.sin(this.clock * 3.4)) * 0.1;
    turnMarker.position.set(body.x, top + 0.28 + (badges.visible ? 0.28 : 0) + hop, body.z);
    turnMarker.quaternion.copy(cameraSpin);
  }

  dispose() {
    this.group.removeFromParent();
    this.materials.forEach((m) => m.dispose());
    this.badgeGeometry.dispose();
  }
}
