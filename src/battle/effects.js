import * as THREE from 'three';
import { prefersReducedMotion } from '../settings.js';
import { sfx } from '../sfx.js';
import { voice } from '../voice.js';
import { FloatingText } from './floatingText.js';
import { Particles } from './particles.js';
import { QuadPool } from './quads.js';
import { getStaging } from './skillFx.js';
import { EASE } from './timeline.js';
import { knockOut, recoil } from './unitMotion.js';

// Battle effects: the building blocks skills are staged with (see skillFx.js), what a landing blow feels like, and
// the text above the units. Everything runs on the battle clock and draws from pools, so timeline.cancelAll()
// followed by clear() leaves nothing behind.

/** Seconds between two targets of the same skill. */
export const HIT_BEAT = 0.09;

// How hard a blow lands: the clock stops, the camera shakes, and heavy blows push it into the picture.
const HIT = { power: 1, freeze: 0.05, shake: 0.27, punch: 0 };
const CRIT = { power: 1.5, freeze: 0.11, shake: 0.5, punch: 0.055 };
const KILL = { power: 1.6, freeze: 0.14, shake: 0.5, punch: 0.04 };

const DUST = [0xd8c6a2, 0xf2e8d0, 0xc4b18e];
const WATER = [0xffffff, 0xa8e8ff, 0x4fb4e6];

const above = (position, height) => position.clone().setY(position.y + height);

export class BattleEffects {
  constructor({ stage, textures, art, timeline, floatLayer, critFlash }) {
    this.stage = stage;
    this.rig = stage.rig;
    this.textures = textures;
    this.art = art;
    this.timeline = timeline;
    this.critFlash = critFlash;

    this.particles = new Particles(this.rig, art.particles);
    this.quads = new QuadPool(this.rig, art.noise);
    this.text = new FloatingText(this.rig, floatLayer);
    this.group = new THREE.Group();
    this.group.add(this.particles.mesh, this.quads.group);
    stage.scene.add(this.group);
    this.warmUp();
  }

  /** Draws one speck of each kind for a brief moment so the first blow of a battle does not stall compiling shaders. */
  warmUp() {
    const origin = new THREE.Vector3();
    const quad = this.quads.take(this.art.burst, origin, { width: 0.01, height: 0.01, opacity: 0.01 });
    this.particles.emit('glow', origin, { size: [0.01, 0.01], alpha: 0.01, life: [0.12, 0.12] });
    this._warmUpQuad = quad;
    this._warmUpFrames = 2;
  }

  /** Removes everything on screen. Call after timeline.cancelAll(), which stops the tweens that would do it. */
  clear() {
    this._warmUpQuad = null;
    this._warmUpFrames = 0;
    this.particles.clear();
    this.quads.clear();
    this.text.clear();
    this.critFlash.classList.remove('active');
  }

  /** `battleDt` is battle time; text runs on real seconds, so it stays readable at every battle speed. */
  update(battleDt, dt) {
    if (this._warmUpQuad && --this._warmUpFrames <= 0) {
      this._warmUpQuad.release();
      this._warmUpQuad = null;
    }
    this.particles.update(battleDt);
    this.quads.update();
    this.text.update(dt);
  }

  // -------------------------------------------------------------------------
  // Skills and blows
  // -------------------------------------------------------------------------
  /**
   * Stages a skill. `target` is the ground of the aimed tile, `tiles` the ground of every affected tile in the order
   * they are hit. `contact` is called once, at the moment the blow lands.
   */
  playSkill(attacker, skill, { target, tiles, contact }) {
    const { view } = attacker;
    view.headFor(target);
    return getStaging(skill.vfx).stage({ fx: this, view, skill, target, tiles, contact });
  }

  /** Runs `show(ground)` for every affected tile, in step with the hits. */
  eachTile(tiles, show) {
    tiles.forEach(async (ground, i) => {
      if (i > 0) await this.timeline.wait(i * HIT_BEAT);
      show(ground);
    });
  }

  /** A blow lands. `source` is where it came from (null for burns), `vfx` the skill's effect. */
  landHit(view, { source = null, vfx = null, crit = false, killed = false }) {
    const force = killed ? KILL : crit ? CRIT : HIT;
    const chest = view.getPoint(0.62);
    const { kind, colors } = getStaging(vfx).mark;
    const direction = source ? chest.clone().sub(source).setY(0.6).normalize() : null;
    this.particles.emit(kind, chest, {
      colors, direction, count: Math.round(9 * force.power), cone: 0.75, speed: [1.6, 4.4], drag: 2.6, gravity: 5,
      size: [0.07, 0.15], life: [0.25, 0.55], stretch: kind === 'spark' ? 0.55 : 0, spin: [2, 9], grow: 0.3,
    });
    view.flash(0xffffff, 0.85);
    view.shiver = 0.045 * force.power;
    this.timeline.hitStop(force.freeze);
    this.rig.shake(force.shake);
    this.rig.punch(force.punch);
    if (crit) this.critMark(view);
    return killed ? knockOut(this, view, source) : recoil(this, view, source, force.power);
  }

  /** The star of a critical hit, bigger than any normal blow. */
  critMark(view) {
    const chest = view.getPoint(0.62);
    this.burst(chest, 0xffb52e, { size: 3.1, seconds: 0.38, light: 1.3, glow: 0.6 });
    const cut = { color: 0xff9a14, light: 1.7, size: 3.6, arc: 1.5, thickness: 0.12, seconds: 0.36 };
    this.slash(chest, Math.PI * 0.25, cut);
    this.slash(chest, Math.PI * 0.75, { ...cut, reverse: true });
    this.ring(view.group.position, 0xffe478, { size: 3.2 });
    if (prefersReducedMotion()) return;
    this.critFlash.classList.remove('active');
    void this.critFlash.offsetWidth; // restarts the CSS animation
    this.critFlash.classList.add('active');
  }

  // -------------------------------------------------------------------------
  // Pictures
  // -------------------------------------------------------------------------
  /** Translucent motion afterimage ("ghost silhouette") left behind during fast dashes & leaps. */
  afterimage(view, { color = null, opacity = 0.38, seconds = 0.24 } = {}) {
    if (prefersReducedMotion() || !view?.sprite?.material?.map) return null;
    const texture = view.sprite.material.map;
    const tint = color ?? (view.unit.isBoss ? 0xffcf4d : view.unit.team === 'player' ? 0x7ef5e8 : 0xff7868);
    const at = view.getPoint(view.height * 0.5);
    const width = view.width;
    const height = view.height;
    const roll = -(view.visPose?.lean ?? view.pose.lean) * view.side;
    return this.show(texture, at, seconds, { color: tint, light: 1.35, glow: 0.35, bias: 0.12, roll }, (quad, k) => {
      const expand = 1 + k * 0.06;
      quad.width = width * expand;
      quad.height = height * expand;
      quad.opacity = opacity * (1 - k) ** 1.5;
    });
  }

  /** Shows a picture for `seconds` of battle time while `animate(quad, k)` changes its fields. */
  async show(texture, at, seconds, options, animate) {
    const quad = this.quads.take(texture, at, options);
    animate(quad, 0);
    await this.timeline.tween(seconds, (k) => animate(quad, k));
    quad.release();
  }

  /**
   * The trail of a blade, a part of a circle whose middle passes through `at`. `bulge` is the direction on screen
   * in which it curves outward (0 right, PI / 2 up), `arc` how far it swings, `reverse` swings it the other way.
   */
  slash(at, bulge, { size = 2.4, seconds = 0.28, arc = 2.1, thickness = 0.3, reverse = false, ...look } = {}) {
    const roll = bulge - Math.PI / 2;
    const options = { blade: { arc, thickness }, roll, mirror: reverse, bias: 1, glow: 0.5, ...look };
    return this.show(null, at, seconds, options, (quad, k) => {
      const head = EASE.outCubic(Math.min(1, k * 1.8));
      const grown = size * (0.92 + k * 0.16);
      quad.swing(head, head - 0.95 + k * 0.7);
      quad.width = quad.height = grown;
      quad.right = -Math.cos(bulge) * grown * 0.41;
      quad.up = -Math.sin(bulge) * grown * 0.41;
      quad.opacity = 1 - EASE.in(Math.max(0, (k - 0.45) / 0.55));
    });
  }

  /** A streak that shoots from one point to another and thins out: thrusts, tracers and rays. */
  streak(from, to, color, { height = 0.34, seconds = 0.22, light = 1.8, ...look } = {}) {
    const options = { mode: 'beam', end: from, height, color, light, bias: 1, ...look };
    return this.show(this.art.beam, from, seconds, options, (quad, k) => {
      quad.end.lerpVectors(from, to, EASE.outCubic(Math.min(1, k * 2.6)));
      quad.at.lerpVectors(from, to, EASE.in(k) * 0.85);
      quad.height = height * (1 - k * 0.7);
      quad.opacity = 1 - k ** 3;
    });
  }

  /** A shockwave that runs over the ground. */
  ring(ground, color, { size = 2.2, seconds = 0.42, light = 1.3, ...look } = {}) {
    const options = { mode: 'ground', color, light, bias: 0.3, ...look };
    return this.show(this.art.shockRing, ground, seconds, options, (quad, k) => {
      quad.width = quad.height = size * (0.25 + EASE.outCubic(k) * 0.75);
      quad.opacity = 1 - k * k;
    });
  }

  /** A star-shaped flash. */
  burst(at, color, { size = 1.6, seconds = 0.26, light = 1.8, bias = 1.3, ...look } = {}) {
    const roll = Math.random() * Math.PI;
    return this.show(this.art.burst, at, seconds, { color, light, bias, roll, ...look }, (quad, k) => {
      quad.width = quad.height = size * (0.45 + EASE.outCubic(k) * 0.55);
      quad.opacity = (1 - k) ** 1.4;
    });
  }

  /** A column that stands on a tile, `height` world units tall on screen. */
  column(ground, color, { width = 1.1, height = 4.4, seconds = 0.5, light = 1.3, ...look } = {}) {
    const options = { color, light, height, up: height / 2, bias: 1.2, ...look };
    return this.show(this.art.lightColumn, ground, seconds, options, (quad, k) => {
      quad.width = width * (0.35 + EASE.outCubic(Math.min(1, k * 3)) * 0.65) * (1 - EASE.in(k) * 0.6);
      quad.opacity = Math.min(1, k * 8) * (1 - k ** 3);
    });
  }

  /** A magic circle that opens on the ground, turns and fades. */
  rune(ground, texture, { size = 1.9, seconds = 0.7, light = 1.4, ...look } = {}) {
    return this.show(texture, ground, seconds, { mode: 'ground', light, bias: 0.25, ...look }, (quad, k) => {
      quad.width = quad.height = size * EASE.outBack(Math.min(1, k * 3));
      quad.roll = k * 1.8;
      quad.opacity = Math.min(1, k * 6) * (1 - EASE.in(Math.max(0, (k - 0.55) / 0.45)));
    });
  }

  /** Cracked stone under a heavy blow. */
  cracks(ground, color, { size = 1.9, seconds = 0.9 } = {}) {
    const options = { mode: 'ground', color, light: 1.5, bias: 0.22 };
    return this.show(this.art.cracks, ground, seconds, options, (quad, k) => {
      quad.width = quad.height = size * EASE.outCubic(Math.min(1, k * 7));
      quad.opacity = 1 - EASE.in(k);
    });
  }

  /** Moves a point from A to B along an arc; `follow(point, k)` draws whatever travels on it. */
  fly(from, to, { seconds, arc = 0, ease }, follow) {
    const point = from.clone();
    const step = (k) => {
      point.lerpVectors(from, to, k);
      point.y += Math.sin(k * Math.PI) * arc;
      follow(point, k);
    };
    return this.timeline.tween(seconds, step, ease);
  }

  // -------------------------------------------------------------------------
  // Matter
  // -------------------------------------------------------------------------
  dust(ground, count) {
    this.particles.emit('puff', above(ground, 0.06), {
      colors: DUST, count: Math.round(count), speed: [0.35, 1], lift: [0.15, 0.5], radius: 0.18, drag: 2.5,
      size: [0.14, 0.27], grow: 2, life: [0.3, 0.6], glow: 0, alpha: 0.5,
    });
  }

  /** Sparks, embers or shards that spray out of a point. */
  spray(kind, at, colors, count, options = {}) {
    this.particles.emit(kind, at, {
      colors, count, speed: [0.8, 2.4], lift: [0.8, 2.6], gravity: 5.5, drag: 0.8, size: [0.08, 0.18], grow: 0.4,
      life: [0.35, 0.75], spin: [1, 7], ...options,
    });
  }

  /** Power streams together at a point. */
  gather(at, colors, { count = 14, radius = 0.8, seconds = 0.26, kind = 'glow', size = [0.08, 0.18] } = {}) {
    this.particles.emit(kind, at, {
      colors, count, radius, size, gather: true, life: [seconds * 0.6, seconds], delay: [0, seconds * 0.4], grow: 0.4,
    });
  }

  /** A crown of water with falling drops. */
  splash(ground, size = 1.2) {
    const height = size * 1.5;
    this.show(this.art.splash, ground, 0.6, { glow: 0.12, bias: 0.9 }, (quad, k) => {
      quad.width = size * (0.8 + k * 0.6);
      quad.height = height * EASE.outCubic(Math.min(1, k * 2.4)) * (1 - EASE.in(k) * 0.45);
      quad.up = quad.height * 0.46;
      quad.erode = Math.max(0, (k - 0.35) / 0.65);
    });
    this.ring(ground, 0x9fe2ff, { size: size * 2, seconds: 0.6, light: 1 });
    this.spray('drop', above(ground, 0.3), WATER, Math.round(12 * size), {
      speed: [0.6, 1.9], lift: [2.2, 4.4], gravity: 9, stretch: 0.25, glow: 0.4, size: [0.07, 0.15],
    });
    this.spray('ring', above(ground, 0.5), WATER, 6, {
      radius: 0.7, speed: [0.1, 0.5], lift: [0.4, 1.2], gravity: -0.4, size: [0.08, 0.17], life: [0.5, 1],
      delay: [0, 0.4],
    });
  }

  /** Motes of light that leave a body and rise. */
  ascend(at, color, count, seconds) {
    this.particles.emit('glow', at, {
      colors: [color, 0xffffff], count, radius: 0.42, speed: [0, 0.35], lift: [0.6, 1.9], delay: [0, seconds],
      size: [0.07, 0.17], life: [0.5, 1], grow: 0.2,
    });
  }

  /** Strength gathers in a body and bursts out of it: a boss enters its next phase. */
  async surge(view, color) {
    const chest = view.getPoint(0.6);
    sfx.charge();
    this.gather(chest, [color, 0xffffff], { count: 34, radius: 1.9, seconds: 0.42, size: [0.1, 0.24] });
    view.shiver = 0.07;
    await this.timeline.wait(0.42);
    sfx.bossPhase();
    view.flash(color, 1);
    this.stage.flash(view.group.position, color, 6);
    this.rig.shake(0.75);
    this.rig.punch(0.06);
    this.burst(chest, color, { size: 4, seconds: 0.5, light: 1.1, glow: 0.7 });
    this.column(view.group.position, color, { width: 1.7, height: 6, seconds: 0.8 });
    this.ring(view.group.position, color, { size: 5, seconds: 0.6 });
    this.ring(view.group.position, 0xffffff, { size: 3, seconds: 0.45 });
    this.ascend(chest, color, 34, 0.5);
  }

  /** The last moment of a boss: light breaks out of it before it falls. */
  async lastStand(view, color) {
    const chest = view.getPoint(0.62);
    this.stage.flash(view.group.position, color, 6);
    this.rig.shake(0.85);
    this.burst(chest, color, { size: 5, seconds: 0.6, light: 0.9, glow: 0.7 });
    this.ring(view.group.position, color, { size: 5.5, seconds: 0.6 });
    this.spray('star', chest, [color, 0xffffff], 26, { speed: [1.5, 4], gravity: 2, size: [0.12, 0.26] });
    await this.timeline.wait(0.22);
    this.column(view.group.position, color, { width: 1.9, height: 7, seconds: 1 });
    this.rig.shake(0.4);
  }

  /** Warm light runs over a healed unit. */
  mend(view) {
    view.flash(0x9ff5c0, 0.6);
    const rising = { radius: 0.4, lift: [0.7, 1.7], delay: [0, 0.25], life: [0.6, 1], grow: 0.4 };
    this.particles.emit('glow', view.getPoint(0.2), { ...rising, colors: [0xfff2b8], count: 7, size: [0.07, 0.15] });
    this.particles.emit('cross', view.getPoint(0.3), {
      ...rising, colors: [0x6ff0a0, 0xc8ffd8], count: 6, size: [0.14, 0.24], tilt: 0, glow: 0.4,
    });
  }

  /** A shield of light closes around a warded unit. */
  guard(view) {
    const ground = view.group.position;
    view.flash(0x8fd0ff, 0.5);
    const options = { mode: 'ground', color: 0x8fd0ff, light: 1.4, bias: 0.3 };
    this.show(this.art.shockRing, ground, 0.5, options, (quad, k) => {
      quad.width = quad.height = 1.9 - EASE.outCubic(k) * 0.8;
      quad.opacity = Math.min(1, k * 5) * (1 - k ** 3);
    });
    this.column(ground, 0x8fd0ff, { width: 1.1, height: 1.9, seconds: 0.55, light: 0.9 });
  }

  levelUp(view) {
    const ground = view.group.position;
    this.column(ground, 0xffe07a, { width: 1.2, height: 3.6, seconds: 0.8 });
    this.ring(ground, 0xffe07a, { size: 2.4 });
    this.particles.emit('star', above(ground, 0.2), {
      colors: [0xffe478, 0xffffff, 0x8ff5ff], count: 24, radius: 0.5, lift: [1.1, 2.6], speed: [0, 0.3],
      delay: [0, 0.3], size: [0.1, 0.22], life: [0.6, 1], spin: [1, 4], grow: 0.3,
    });
  }

  /** Radiant sovereign burst when a hero ascends at Level 5 Class Promotion. */
  promote(view) {
    const ground = view.group.position;
    this.column(ground, 0xffd24d, { width: 2.0, height: 5.8, seconds: 0.95, light: 1.8 });
    this.ring(ground, 0xffef9e, { size: 3.8, seconds: 0.78 });
    this.burst(view.getPoint(0.75), 0xffe478, { size: 3.1, seconds: 0.52, light: 1.6 });
    this.rig.punch(0.055);
    this.rig.shake(0.28);
    this.particles.emit('star', above(ground, 0.2), {
      colors: [0xffe478, 0xff9a3c, 0xffffff, 0x7ef2ff], count: 36, radius: 0.65, lift: [1.4, 3.2], speed: [0.2, 0.8],
      delay: [0, 0.35], size: [0.12, 0.26], life: [0.7, 1.2], spin: [2, 6], grow: 0.35,
    });
  }

  /** Golden Bond-A Chain Assist link strike from an adjacent bonded ally onto the target. */
  chainAssist(allyView, targetView) {
    const from = allyView.getPoint(0.65);
    const to = targetView.getPoint(0.65);
    allyView.headFor(targetView.group.position);
    this.afterimage(allyView, { color: 0xffd86b, opacity: 0.44, seconds: 0.28 });
    this.streak(from, to, 0xffd86b, { height: 0.44, seconds: 0.28, light: 1.9 });
    this.burst(to, 0xffe478, { size: 2.4, seconds: 0.32, light: 1.5 });
    this.slash(to, Math.PI * 0.35, { color: 0xffd86b, size: 2.8, seconds: 0.3, light: 1.7 });
    this.ring(targetView.group.position, 0xffd86b, { size: 2.6, seconds: 0.4 });
    this.timeline.hitStop(0.08);
    this.rig.shake(0.36);
    this.rig.punch(0.045);
  }

  // -------------------------------------------------------------------------
  // Text
  // -------------------------------------------------------------------------
  /** A number or word above a unit. See FloatingText.show() for the options. */
  say(view, text, options) {
    this.text.show(() => view.getPoint(1.4), text, options);
  }

  bark(unit, category = 'basicAttack', { mood = 'neutral', speak = true, cooldownMs = 0 } = {}) {
    if (!unit?.view) return;
    if (cooldownMs > 0 && !voice.canBark(`unit:${unit.id}:${category}`, cooldownMs)) return;
    if (unit.heroId) {
      const reaction = voice.pickHeroLine(unit.heroId, category);
      if (reaction) {
        this.text.bark(() => unit.view.getPoint(1.5), reaction.text);
        if (speak) voice.speakReaction(reaction, { mood, duckMusic: false });
        return;
      }
    }
    const bossKey = unit.archetype || unit.spriteKey;
    if (bossKey && voice.hasBossBank(bossKey)) {
      const reaction = voice.pickBossLine(bossKey, category);
      if (reaction) {
        this.text.bark(() => unit.view.getPoint(1.5), reaction.text);
        if (speak) voice.speakReaction(reaction, { mood, duckMusic: false });
        return;
      }
    }
    if (!unit.barks?.length) return;
    const line = voice.pickFromBag(`enemy:${unit.id}`, unit.barks);
    if (line) {
      this.text.bark(() => unit.view.getPoint(1.5), line);
      if (speak && unit.spriteKey) sfx.speak(unit.spriteKey, mood);
    }
  }
}
