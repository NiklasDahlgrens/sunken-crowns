import * as THREE from 'three';

// On-screen body of a battle unit: sprite, ground ring, facing chevron and HP bar. The unit itself stays plain data
// (see rules.js); the view only reads it.

const SPRITE_SIZE = 1.06;
const SPRITE_TILT = -0.18; // leans the billboard slightly toward the camera
const HP_BAR_WIDTH = 0.58;

const RING_COLORS = { player: 0x56f0e4, enemy: 0xff6257, boss: 0xffcf4d, active: 0xffe478 };
const HP_COLORS = { player: 0x4ee094, enemy: 0xee554a, boss: 0xf5c042 };
const AURA_COLORS = {
  corvus: [0xff6b3d, 0xffd65c, 0xff3b3b],
  elowen: [0xffe999, 0xfff8dc, 0x7ef5d8],
  alaric: [0xffe478, 0xfff8dc, 0xffb84a],
};
const TALLER_HEROES = new Set(['astrid', 'lucian']);

// Shared by every unit and never disposed.
const shadowGeometry = new THREE.PlaneGeometry(0.82, 0.82);
const ringGeometry = new THREE.RingGeometry(0.34, 0.4, 24);
const chevronGeometry = new THREE.PlaneGeometry(0.55, 0.55);
const hpBackGeometry = new THREE.PlaneGeometry(0.64, 0.085);
const hpFillGeometry = new THREE.PlaneGeometry(HP_BAR_WIDTH, 0.05);
const auraGeometry = new THREE.BoxGeometry(1, 1, 1);
const spriteGeometry = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);

export class UnitView {
  /** `sprites` is the active sprite bank, `scale` the Style Lab's sprite scale. */
  constructor(unit, { position, sprites, textures, tint, scale, cameraPitch }) {
    this.unit = unit;
    this.look = unit.isBoss ? 'boss' : unit.team;
    this.facing = unit.team === 'player' ? 'right' : 'left';
    this.pose = 'idle'; // 'idle' | 'action' | 'hit'
    this.phase = Math.random() * 6;
    this.cameraPitch = cameraPitch;
    this.materials = [];

    this.group = new THREE.Group();
    this.group.position.copy(position);

    this.addGroundPlane(shadowGeometry, 0.018, { map: textures.shadowTex });
    this.ring = this.addGroundPlane(ringGeometry, 0.022, {
      color: RING_COLORS[this.look],
      opacity: 0.48,
      side: THREE.DoubleSide,
    });
    this.chevron = this.addGroundPlane(chevronGeometry, 0.026, {
      map: textures.facingChevronTex,
      opacity: 0.72,
      toneMapped: false,
    });

    this.spriteMaterial = this.material({
      transparent: true,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      toneMapped: false,
      color: tint,
    });
    this.sprite = new THREE.Mesh(spriteGeometry, this.spriteMaterial);
    this.sprite.position.y = 0.01;
    this.sprite.rotation.order = 'YXZ';
    this.group.add(this.sprite);
    this.setSprites(sprites);

    this.motes = this.createMotes(AURA_COLORS[unit.spriteKey]);

    this.hpBar = new THREE.Group();
    this.hpBar.rotation.order = 'YXZ';
    const back = new THREE.Mesh(hpBackGeometry, this.material({ color: 0x1a1410, side: THREE.DoubleSide }));
    this.hpFill = new THREE.Mesh(
      hpFillGeometry,
      this.material({ color: HP_COLORS[this.look], side: THREE.DoubleSide })
    );
    this.hpFill.position.z = 0.005;
    this.hpBar.add(back, this.hpFill);
    this.group.add(this.hpBar);

    this.setScale(scale);
    this.showHp(unit.hp);
    this.updateChevron();
  }

  material(params) {
    const material = new THREE.MeshBasicMaterial(params);
    this.materials.push(material);
    return material;
  }

  addGroundPlane(geometry, y, params) {
    const mesh = new THREE.Mesh(geometry, this.material({ transparent: true, depthWrite: false, ...params }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    this.group.add(mesh);
    return mesh;
  }

  /** Small glowing cubes that circle spellcasters. */
  createMotes(colors) {
    if (!colors) return [];
    return Array.from({ length: 7 }, (_, i) => {
      const mesh = new THREE.Mesh(
        auraGeometry,
        this.material({ color: colors[i % colors.length], toneMapped: false, transparent: true, opacity: 0.9 })
      );
      mesh.scale.setScalar(i % 3 === 0 ? 0.078 : 0.052);
      this.group.add(mesh);
      return {
        mesh,
        angle: (i / 7) * Math.PI * 2,
        radius: 0.34 + (i % 3) * 0.09,
        height: 0.32 + (i % 4) * 0.19,
        speed: 0.8 + (i % 3) * 0.28,
      };
    });
  }

  setSprites(sprites) {
    this.frames = sprites[this.unit.spriteKey];
    this.updateFrame();
  }

  setTint(tint) {
    this.spriteMaterial.color.setHex(tint);
  }

  setScale(scale) {
    const stature = this.unit.isBoss ? 1.1 : TALLER_HEROES.has(this.unit.heroId) ? 1.03 : 1;
    this.width = SPRITE_SIZE * scale * stature;
    // The camera looks down on the diorama, so upright sprites are stretched to keep their proportions on screen.
    this.height = this.width / Math.cos(this.cameraPitch * 0.72);
    this.sprite.scale.set(this.width, this.height, 1);
    this.hpBar.position.y = this.height + 0.08;
  }

  setPose(pose) {
    this.pose = pose;
    this.updateFrame();
  }

  updateFrame() {
    const texture = this.frames[this.facing][this.pose === 'hit' ? 'hit' : 'idle0'];
    if (this.spriteMaterial.map === texture) return;
    const hadMap = !!this.spriteMaterial.map;
    this.spriteMaterial.map = texture;
    if (!hadMap) this.spriteMaterial.needsUpdate = true;
  }

  /** Turns the sprite left or right on screen; `screenDx` is how far right the target is from the unit. */
  faceScreen(screenDx) {
    if (Math.abs(screenDx) <= 0.01) return;
    this.facing = screenDx >= 0 ? 'right' : 'left';
    this.updateFrame();
  }

  /** Points the ground chevron along unit.dir, so flanks and backstabs are easy to read. */
  updateChevron() {
    const { x, z } = this.unit.dir;
    this.chevron.rotation.set(-Math.PI / 2, 0, -Math.atan2(x, -z));
    this.chevron.position.set(x * 0.24, 0.026, z * 0.24);
  }

  showHp(hp) {
    const ratio = Math.max(0.001, hp / this.unit.stats.maxHp);
    this.hpFill.scale.x = ratio;
    this.hpFill.position.x = (-HP_BAR_WIDTH / 2) * (1 - ratio);
  }

  /** Squash and stretch on top of the unit's normal size. */
  stretch(x, y) {
    this.sprite.scale.set(this.width * x, this.height * y, 1);
  }

  update(elapsed, { yaw, isActive, isIdle }) {
    if (!this.group.visible) return;
    this.sprite.rotation.set(SPRITE_TILT, yaw, 0);
    this.hpBar.rotation.set(SPRITE_TILT, yaw, 0);

    if (this.pose === 'action') this.stretch(1.08, 1.08);
    else if (this.pose === 'hit') this.stretch(0.92, 1.08);
    else if (isIdle) {
      const breath = Math.sin(elapsed * 3.8 + this.phase);
      this.stretch(1 - breath * 0.015, 1 + breath * 0.025);
    }

    this.ring.scale.setScalar(isActive ? 1.18 + Math.sin(elapsed * 6) * 0.08 : 0.92);
    this.ring.material.opacity = isActive ? 0.96 : 0.36;
    this.ring.material.color.setHex(RING_COLORS[isActive ? 'active' : this.look]);

    this.motes.forEach((mote, i) => {
      const angle = mote.angle + elapsed * mote.speed;
      mote.mesh.position.set(
        Math.cos(angle) * mote.radius,
        mote.height + Math.sin(elapsed * 2.8 + i) * 0.14,
        Math.sin(angle) * mote.radius
      );
      mote.mesh.rotation.set(elapsed * 1.4 + i, elapsed * 1.8 + i, 0);
    });
  }

  dispose() {
    this.group.removeFromParent();
    this.materials.forEach((m) => m.dispose());
  }
}
