import * as THREE from 'three';
import { sfx } from '../sfx.js';
import { EASE } from './timeline.js';

// Battle effects: particles, projectiles, slashes, runes and floating text. All motion runs on the battle timeline.

const MAX_PARTICLES = 600;
const UP = new THREE.Vector3(0, 1, 0);
const above = (position, height) => position.clone().addScaledVector(UP, height);

const planeGeometry = new THREE.PlaneGeometry(1, 1);
const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
const ringGeometry = new THREE.RingGeometry(0.18, 0.34, 28);
const pillarGeometry = new THREE.CylinderGeometry(0.32, 0.44, 5.2, 16, 1, true);

export class BattleEffects {
  constructor({ stage, textures, timeline, floatLayer, critFlash }) {
    this.stage = stage;
    this.textures = textures;
    this.timeline = timeline;
    this.floatLayer = floatLayer;
    this.critFlash = critFlash;
    this.group = new THREE.Group();
    stage.scene.add(this.group);

    // Every particle of every burst is one instance of this mesh: a single draw call.
    this.particles = [];
    this.particleMesh = new THREE.InstancedMesh(
      boxGeometry,
      new THREE.MeshBasicMaterial({ toneMapped: false }),
      MAX_PARTICLES
    );
    this.particleMesh.frustumCulled = false;
    this.particleMesh.count = 0;
    this.particleMesh.setColorAt(0, new THREE.Color(0xffffff)); // allocates the colour buffer before the first compile
    this.group.add(this.particleMesh);
    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();
  }

  /** Removes everything on screen. Call after timeline.cancelAll(), which stops the tweens that would do it. */
  clear() {
    this.particles.length = 0;
    this.particleMesh.count = 0;
    for (const child of [...this.group.children]) {
      if (child !== this.particleMesh) this.remove(child);
    }
    this.floatLayer.replaceChildren();
  }

  remove(mesh) {
    this.group.remove(mesh);
    mesh.material.dispose();
  }

  update(dt) {
    if (this.particles.length === 0) return;
    this.particles = this.particles.filter((p) => (p.life += dt) < p.maxLife);
    this.particles.forEach((p, i) => {
      p.velocity.y -= p.gravity * dt;
      p.position.addScaledVector(p.velocity, dt);
      p.spin += dt * 5;
      const remaining = 1 - p.life / p.maxLife;
      this.dummy.position.copy(p.position);
      this.dummy.rotation.set(p.spin * 0.8, p.spin, 0);
      this.dummy.scale.setScalar(p.size * (0.15 + remaining * 1.05));
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    });
    this.particleMesh.count = this.particles.length;
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.particleMesh.instanceColor.needsUpdate = true;
  }

  // -------------------------------------------------------------------------
  // Building blocks
  // -------------------------------------------------------------------------
  burst(origin, colors, count, spread) {
    const palette = colors.map((hex) => new THREE.Color(hex));
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (0.85 + Math.random() * 1.9) * spread;
      this.particles.push({
        position: origin.clone(),
        velocity: new THREE.Vector3(Math.cos(angle) * speed, 1.35 + Math.random() * 2.1, Math.sin(angle) * speed),
        color: palette[i % palette.length],
        size: 0.075 + Math.random() * 0.085,
        spin: Math.random() * 6,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.3,
        gravity: 4.8,
      });
    }
  }

  async projectile(from, to, { color, arc = 1, thickness = 0.08, duration = 0.26 }) {
    const mesh = new THREE.Mesh(boxGeometry, new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    mesh.scale.set(thickness, thickness, 0.46);
    this.group.add(mesh);
    const at = (k) => new THREE.Vector3().lerpVectors(from, to, k).addScaledVector(UP, Math.sin(k * Math.PI) * arc);
    await this.timeline.tween(duration, (k) => {
      mesh.position.copy(at(k));
      mesh.lookAt(at(Math.min(1, k + 0.05)));
    });
    this.remove(mesh);
  }

  async groundRune(position, texture) {
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rune = new THREE.Mesh(planeGeometry, material);
    rune.rotation.x = -Math.PI / 2;
    rune.position.copy(above(position, 0.055));
    this.group.add(rune);
    await this.timeline.tween(0.4, (k) => {
      rune.scale.setScalar(1.75 * (0.35 + Math.sin(k * Math.PI * 0.65) * 0.85));
      rune.rotation.z = k * Math.PI * 1.4;
      material.opacity = k < 0.7 ? 0.95 : ((1 - k) / 0.3) * 0.95;
    });
    this.remove(rune);
  }

  async slash(position) {
    const material = new THREE.MeshBasicMaterial({
      map: this.textures.slashArcTex,
      transparent: true,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const slash = new THREE.Mesh(planeGeometry, material);
    slash.position.copy(above(position, 0.72));
    slash.rotation.set(-0.2, this.stage.rig.yaw, -0.6);
    this.group.add(slash);
    await this.timeline.tween(0.21, (k) => {
      slash.rotation.z = -0.8 + k * 2.1;
      slash.scale.setScalar(1.15 * (0.75 + k * 0.55));
      material.opacity = 1 - k;
    });
    this.remove(slash);
  }

  glow(geometry, color) {
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    this.group.add(mesh);
    return mesh;
  }

  async shockwave(position, color, size) {
    const ring = this.glow(ringGeometry, color);
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(above(position, 0.07));
    await this.timeline.tween(0.32, (k) => {
      ring.scale.setScalar(0.5 + EASE.outCubic(k) * size);
      ring.material.opacity = (1 - k) * 0.88;
    });
    this.remove(ring);
  }

  async lightPillar(position, color) {
    const pillar = this.glow(pillarGeometry, color);
    pillar.position.copy(above(position, 2.6));
    await this.timeline.tween(0.42, (k) => {
      pillar.scale.set(1 - k * 0.55, 1, 1 - k * 0.55);
      pillar.material.opacity = (k < 0.3 ? k / 0.3 : (1 - k) / 0.7) * 0.85;
    });
    this.remove(pillar);
  }

  /** Steps in toward the target and back again. `onPeak` fires at the far point. */
  async lunge(view, target, reach, duration, onPeak) {
    const home = view.group.position.clone();
    const peak = home.clone().lerp(target, reach);
    peak.y = home.y + 0.06;
    const slide = (from, to) => (k) => view.group.position.lerpVectors(from, to, k);
    await this.timeline.tween(duration * 0.45, slide(home, peak), EASE.outCubic);
    onPeak?.();
    await this.timeline.tween(duration * 0.55, slide(peak, home), EASE.in);
  }

  /** Freeze, flash, shake and shockwave of a critical hit. */
  critImpact(position) {
    this.timeline.hitStop(0.055);
    this.stage.rig.shake(0.18, 0.22);
    this.shockwave(position, 0xffe478, 1.65);
    this.critFlash.classList.remove('active');
    void this.critFlash.offsetWidth; // restarts the CSS animation
    this.critFlash.classList.add('active');
  }

  // -------------------------------------------------------------------------
  // Text
  // -------------------------------------------------------------------------
  addFloat(className, position, lifetimeMs) {
    const { x, y } = this.stage.rig.toScreen(position);
    const el = document.createElement('div');
    el.className = className;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.floatLayer.appendChild(el);
    setTimeout(() => el.remove(), lifetimeMs);
    return el;
  }

  /** `kind` is a CSS modifier: dmg, crit, heal, buff or levelup. */
  floatText(position, text, tag = '', kind = 'dmg') {
    const el = this.addFloat(`dmg-float ${kind}`, position, kind === 'levelup' ? 1400 : 980);
    if (tag) {
      const tagEl = document.createElement('span');
      tagEl.className = 'dmg-tag';
      tagEl.textContent = tag;
      el.append(tagEl);
    }
    const value = document.createElement('span');
    value.textContent = text;
    el.append(value);
  }

  bark(unit) {
    if (!unit.barks?.length) return;
    const line = unit.barks[Math.floor(Math.random() * unit.barks.length)];
    this.addFloat('bark-float', above(unit.view.group.position, 1.65), 1260).textContent = `"${line}"`;
  }

  // -------------------------------------------------------------------------
  // Skill choreography. Resolves at the moment of impact, when the hit should land.
  // -------------------------------------------------------------------------
  async playSkill(attacker, skill, from, to) {
    const { stage, textures, timeline } = this;
    const body = attacker.view.group;
    const home = body.position.clone();

    switch (skill.vfx) {
      case 'flare':
      case 'frost': {
        const fire = skill.vfx === 'flare';
        sfx.spell();
        stage.flash(from, fire ? 0xff6b3d : 0x6ef8ff, 4.4);
        const rune = this.groundRune(to, fire ? textures.fireRuneTex : textures.runeCircleTex);
        await timeline.wait(0.2);
        stage.flash(to, fire ? 0xff5a2e : 0x5ef8ff, 7.4);
        stage.rig.shake(0.14, 0.18);
        this.shockwave(to, fire ? 0xff7038 : 0x6ef8ff, 2.2);
        this.burst(above(to, 0.72), fire ? [0xff4d2e, 0xffb838, 0xfff2a6] : [0x6ef8ff, 0xffffff, 0x9bc8ff], 28, 1.05);
        await rune;
        break;
      }
      case 'sanctuary':
      case 'holy_ray': {
        sfx.heal();
        stage.flash(from, 0xffe999, 4);
        const holy = skill.vfx === 'holy_ray';
        const rune = this.groundRune(to, textures.sanctuaryRuneTex);
        if (holy) this.lightPillar(to, 0xffe88c);
        await timeline.wait(0.18);
        stage.flash(to, 0xffe88c, 6.2);
        this.shockwave(to, holy ? 0xffe88c : 0x7ef5d8, 1.75);
        this.burst(above(to, 0.72), [0xfff4b0, 0x7ef5d8, 0xffffff], 24, 0.88);
        await rune;
        break;
      }
      case 'hawk':
        sfx.hawk();
        await this.projectile(above(from, 1), above(to, 0.72), { color: 0xffe48a, arc: 1.55, thickness: 0.16 });
        stage.flash(to, 0xffe28a, 4.8);
        stage.rig.shake(0.1, 0.14);
        this.shockwave(to, 0xffe48a, 1.35);
        this.burst(above(to, 0.68), [0xffe48a, 0x5ef0e0, 0xffffff], 18, 0.68);
        break;
      case 'dragoon_jump': {
        sfx.jump();
        const peak = from.clone().lerp(to, 0.5).addScaledVector(UP, 2.8);
        const landing = above(to, 0.35);
        await timeline.tween(0.33, (k) => {
          if (k < 0.5) body.position.lerpVectors(home, peak, k * 2);
          else body.position.lerpVectors(peak, landing, (k - 0.5) * 2);
        });
        this.slash(to);
        this.shockwave(to, 0x78d4ff, 1.9);
        stage.flash(to, 0x6ec6ff, 5.8);
        stage.rig.shake(0.16, 0.2);
        this.burst(above(to, 0.65), [0x78d4ff, 0xffffff, 0xffe48a], 24, 0.86);
        await timeline.wait(0.13);
        body.position.copy(home);
        break;
      }
      case 'gunblade':
        sfx.gunblade();
        await this.lunge(attacker.view, to, 0.18, 0.095);
        this.slash(to);
        await this.projectile(above(from, 0.74), above(to, 0.66), { color: 0xff8848, arc: 0.55, thickness: 0.09 });
        stage.flash(to, 0xff6247, 5.5);
        stage.rig.shake(0.12, 0.14);
        this.shockwave(to, 0xff7848, 1.45);
        this.burst(above(to, 0.65), [0xff6b4a, 0xffe478, 0xffffff], 20, 0.75);
        break;
      case 'arrow':
      case 'bolt':
        sfx.select();
        await this.projectile(above(from, 0.78), above(to, 0.65), {
          color: skill.vfx === 'bolt' ? 0x7ef5ff : 0xffe699,
          arc: 0.95,
          thickness: 0.075,
        });
        this.burst(above(to, 0.65), [0xfff2a6, 0xffffff], 12, 0.55);
        break;
      default: {
        sfx.slash();
        const accent = { solar_slash: 0xffe066, wind_slash: 0x6ef8e8, holy_slash: 0xffe494 }[skill.vfx];
        await this.lunge(attacker.view, to, 0.32, 0.13, () => {
          this.slash(to);
          stage.flash(to, accent || 0xffe494, 5);
          if (accent) this.shockwave(to, accent, 1.6);
          stage.rig.shake(0.11, 0.15);
          this.burst(above(to, 0.68), [0xffffff, 0xffe48a, 0x78e8ff], 18, 0.72);
        });
      }
    }
  }

  // -------------------------------------------------------------------------
  // Unit motion
  // -------------------------------------------------------------------------
  /** One hop between neighbouring tiles. */
  async hop(view, from, to, heightDiff) {
    const lift = 0.34 + heightDiff * 0.16;
    await this.timeline.tween(0.165, (k) => {
      const air = Math.sin(k * Math.PI);
      view.group.position.lerpVectors(from, to, EASE.inOut(k)).addScaledVector(UP, air * lift);
      view.stretch(1 - air * 0.06, 1 + air * 0.08);
    });
  }

  async knockback(view, to) {
    const from = view.group.position.clone();
    await this.timeline.tween(0.21, (k) => {
      view.group.position.lerpVectors(from, to, EASE.outCubic(k)).addScaledVector(UP, Math.sin(k * Math.PI) * 0.22);
    });
  }

  knockOut(unit) {
    unit.view.group.visible = false;
    const isEnemy = unit.team === 'enemy';
    const { position } = unit.view.group;
    this.burst(above(position, 0.6), [0xffdf85, 0xffffff, isEnemy ? 0xe65045 : 0x5ef0e4], 24, 0.95);
    this.shockwave(position, isEnemy ? 0xff7060 : 0x5ef0e4, 1.5);
  }
}
