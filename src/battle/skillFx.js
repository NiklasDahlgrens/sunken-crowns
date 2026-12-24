import { sfx } from '../sfx.js';
import { EASE } from './timeline.js';
import { dash, raise, recover, release, windUp } from './unitMotion.js';

// How each skill looks: one staging per `vfx` name in roster.js. A staging moves the attacker, shows the effect and
// calls `contact()` exactly once, when the blow lands: only then are the rules applied and the targets react.
//
// A staging receives { fx, view, skill, target, tiles, contact }: the building blocks (effects.js), the attacker's
// view, the ground of the aimed tile and the ground of every affected tile in the order they are hit.

const CHEST = 0.62;
const above = (ground, height) => ground.clone().setY(ground.y + height);
const chestOf = (ground) => above(ground, CHEST);
const flightTime = (from, to, speed) => 0.06 + from.distanceTo(to) / speed;
const SWING = 0.05; // a blade is already halfway through its cut when it lands, so the freeze shows it

/** How far the attacker dashes so that it stops right in front of the target. */
function reachTo(view, target, gap = 0.62) {
  const { x, z } = view.group.position;
  return Math.max(0.2, Math.hypot(target.x - x, target.z - z) - gap);
}

/**
 * A cut through the target. `turn` is how far its bulge turns away from the direction of the blow; attacks to the
 * left are the mirror image of attacks to the right.
 */
function cut({ fx, view, target }, turn, { reverse = false, ...look }) {
  const facesRight = view.side > 0;
  fx.slash(chestOf(target), facesRight ? turn : Math.PI - turn, { reverse: reverse === facesRight, ...look });
}

/** Points a side-view picture, painted facing right, along a direction on screen. */
function aim(quad, fx, direction) {
  const { x, y } = fx.rig.toPlane(direction, fx.rig.yaw);
  quad.mirror = x < 0;
  quad.roll = Math.atan2(y, x) + (x < 0 ? Math.PI : 0);
}

// ---------------------------------------------------------------------------
// Steel
// ---------------------------------------------------------------------------
async function strike(cast) {
  const { fx, view, skill, target, contact } = cast;
  if (skill.maxRange > 1) return thrust(cast);
  await windUp(fx, view);
  sfx.slash();
  dash(fx, view, reachTo(view, target));
  await fx.timeline.wait(SWING);
  cut(cast, 0.35, { color: 0xffb04a, light: 1.25 });
  await fx.timeline.wait(SWING);
  fx.stage.flash(target, 0xffe8c0, 2.4);
  contact();
  return recover(fx, view);
}

/** Lances reach past the first tile: a long lunge with a streak of steel through everyone on the line. */
async function thrust({ fx, view, target, tiles, contact }) {
  const reach = Math.min(0.7, reachTo(view, target));
  await windUp(fx, view, 0.17);
  sfx.slash();
  await dash(fx, view, reach, 0.08);
  const from = view.getPoint(CHEST);
  const end = chestOf(tiles.at(-1)).addScaledVector(view.heading, 0.45);
  fx.streak(from, end, 0x6aa8f0, { height: 0.85, light: 0.7, seconds: 0.32 });
  fx.streak(from, end, 0xffdca0, { height: 0.34, light: 1.5, seconds: 0.26 });
  await fx.timeline.wait(SWING);
  fx.stage.flash(target, 0xffe8c0, 2.4);
  contact();
  return recover(fx, view, 0.26);
}

/** Kampilan and gale: three crescents of wind, each from another side. */
async function windSlash(cast) {
  if (cast.skill.id === 'pilfer_strike') return phantomBlitz(cast);
  const { fx, view, target, contact } = cast;
  const chest = chestOf(target);
  fx.particles.emit('curl', view.getPoint(0.5), {
    colors: [0x7ff5e0, 0xd8fff6], count: 8, radius: 0.5, lift: [0.2, 1], size: [0.3, 0.55], life: [0.3, 0.5],
    spin: [5, 11], grow: 1.5, alpha: 0.7,
  });
  sfx.wind();
  await windUp(fx, view, 0.2);
  sfx.slash();
  dash(fx, view, reachTo(view, target));
  await fx.timeline.wait(SWING);
  const crescent = { color: 0x1fcfae, core: 0xe6fff8, light: 1.4, thickness: 0.4, seconds: 0.32 };
  cut(cast, 0.6, { ...crescent, size: 2.1, arc: 2.5 });
  await fx.timeline.wait(SWING);
  fx.stage.flash(target, 0x6ef8e8, 3.4);
  contact();
  await fx.timeline.wait(0.07);
  cut(cast, -0.5, { ...crescent, size: 2.6, reverse: true });
  await fx.timeline.wait(0.07);
  cut(cast, 0.1, { ...crescent, size: 3.3, arc: 2.3, thickness: 0.3 });
  fx.ring(target, 0x6ef8e8, { size: 2.6 });
  fx.particles.emit('petal', chest, {
    colors: [0x7ed88a, 0xc8f0a0, 0x7ff5e0], count: 14, speed: [1, 2.6], lift: [0.4, 1.8], gravity: 1.4, drag: 1.6,
    size: [0.1, 0.18], life: [0.5, 0.95], spin: [3, 9], glow: 0.2,
  });
  await recover(fx, view, 0.24);
}

/** Vaan's blitz: he blinks around the target, cuts from every side and leaves with its gold. */
async function phantomBlitz(cast) {
  const { fx, view, target, contact } = cast;
  const chest = chestOf(target);
  const reach = reachTo(view, target);
  await windUp(fx, view, 0.14);
  const cuts = [[reach, 0.6, 0x6ef8e8], [reach + 1.24, -0.6, 0xffe478], [reach, 0.1, 0x6ef8e8]];
  for (const [i, [advance, turn, color]] of cuts.entries()) {
    const from = view.getPoint(CHEST);
    sfx.wind();
    await dash(fx, view, advance, 0.06);
    fx.streak(from, view.getPoint(CHEST), color, { height: 0.7, light: 1.2, seconds: 0.3 });
    cut(cast, turn, { color, core: 0xffffff, size: 2.4, thickness: 0.26, reverse: i === 1, seconds: 0.3 });
    if (i === 1) {
      sfx.slash();
      fx.stage.flash(target, 0xffe066, 4);
      contact();
      fx.ring(target, 0xffe066, { size: 2.4 });
      fx.spray('star', chest, [0xffe066, 0xffd038, 0xffffff], 16, { gravity: 1.6, lift: [0.8, 2.6] });
    }
    await fx.timeline.wait(0.05);
  }
  await recover(fx, view, 0.22);
}

/** Two golden cuts that cross, and a storm of rose petals. */
async function roseCross(cast) {
  const { fx, view, target, contact } = cast;
  const chest = chestOf(target);
  await windUp(fx, view, 0.18);
  sfx.slash();
  dash(fx, view, reachTo(view, target));
  await fx.timeline.wait(SWING);
  const blade = { color: 0xffa21f, core: 0xfffbe2, light: 1.4, size: 3.2, arc: 1.7, thickness: 0.2, seconds: 0.4 };
  cut(cast, 0.8, blade);
  await fx.timeline.wait(0.09);
  sfx.holy();
  cut(cast, -0.8, { ...blade, reverse: true });
  await fx.timeline.wait(SWING);
  fx.burst(chest, 0xffe7a0, { size: 1.8 });
  fx.column(target, 0xffd77a, { width: 0.8, height: 3.4, seconds: 0.42, light: 1 });
  fx.stage.flash(target, 0xffe494, 4.1);
  contact();
  fx.ring(target, 0xff8fb0, { size: 2.3 });
  fx.particles.emit('petal', chest, {
    colors: [0xff4f80, 0xff86aa, 0xffd4de], count: 30, speed: [0.8, 3], lift: [0.7, 2.6], gravity: 1.5, drag: 1.7,
    size: [0.14, 0.26], life: [0.7, 1.3], spin: [2, 8], glow: 0,
  });
  await recover(fx, view, 0.26);
}

/** An overhead blow with the weight of the sun behind it. */
async function sunder(cast) {
  const { fx, view, target, contact } = cast;
  const chest = chestOf(target);
  sfx.charge();
  fx.gather(view.getPoint(1.1), [0xffc53a, 0xfff2b0], { count: 18, radius: 1, seconds: 0.3 });
  await raise(fx, view, 0.3);
  sfx.slash();
  dash(fx, view, reachTo(view, target));
  await fx.timeline.wait(SWING * 0.6);
  cut(cast, 0.45, {
    color: 0xff8a0c, core: 0xfff6c8, light: 1.7, size: 3.3, arc: 2.7, thickness: 0.34, seconds: 0.42,
  });
  await fx.timeline.wait(SWING * 1.4);
  fx.burst(above(target, 0.9), 0xffb52e, { size: 3.4, seconds: 0.45, light: 1.5, bias: -0.6 });
  fx.cracks(target, 0xffa63a);
  fx.ring(target, 0xffd05a, { size: 3 });
  fx.stage.flash(target, 0xffc03a, 5.4);
  fx.rig.shake(0.2);
  contact();
  fx.spray('flame', chest, [0xffd866, 0xff9a2e], 14, { glow: 1, gravity: 1, size: [0.12, 0.24] });
  fx.spray('chip', target, [0xb9a68a, 0x8d7a66], 10, { glow: 0, floor: target.y + 0.04, life: [0.5, 0.9] });
  await recover(fx, view, 0.28);
}

/** The attacker melts into shadow, cuts through the target and steps back out of the dark. */
async function shadowCut(cast) {
  const { fx, view, target, contact } = cast;
  const chest = chestOf(target);
  const { uniforms, heading } = view;
  uniforms.embers.value.setHex(0x9a4dff);
  sfx.charge();
  fx.gather(view.getPoint(CHEST), [0x7a3cff, 0x2a1150], {
    kind: 'wisp', radius: 0.7, seconds: 0.24, size: [0.2, 0.36],
  });
  view.poseTo(fx.timeline, { stretch: 0.86, lean: -0.12 }, 0.2, EASE.out);
  await fx.timeline.tween(0.2, (k) => (uniforms.dissolve.value = k * 0.62));
  const from = view.getPoint(CHEST);
  sfx.slash();
  await dash(fx, view, reachTo(view, target, -0.55), 0.07);
  fx.streak(from, chest.clone().addScaledVector(heading, 0.6), 0x7a35e0, { height: 0.7, light: 1.2, seconds: 0.3 });
  const blade = { color: 0x4a14b0, core: 0xeedaff, light: 1.3, size: 2.8, thickness: 0.3, glow: 0.15, seconds: 0.4 };
  cut(cast, 0.5, blade);
  cut(cast, Math.PI + 0.3, { ...blade, size: 2.2 });
  await fx.timeline.wait(SWING);
  fx.spray('puff', chest, [0x2a1248, 0x4a2378], 10, {
    glow: 0, alpha: 0.6, gravity: 0, size: [0.25, 0.5], grow: 1.6,
  });
  fx.stage.flash(target, 0x8a4dff, 3.4);
  contact();
  await fx.timeline.wait(0.1);
  if (!view.unit?.alive) return;
  fx.timeline.tween(0.3, (k) => {
    if (view.unit?.alive) uniforms.dissolve.value = 0.62 * (1 - k);
  });
  await recover(fx, view, 0.3);
  if (view.unit?.alive) uniforms.dissolve.value = 0;
}

// ---------------------------------------------------------------------------
// Shots
// ---------------------------------------------------------------------------
async function arrow({ fx, view, target, contact }) {
  await raise(fx, view, 0.24);
  sfx.bow();
  release(fx, view);
  const from = view.getPoint(0.72);
  const to = chestOf(target);
  const seconds = flightTime(from, to, 13);
  const shaft = fx.quads.take(fx.art.beam, from, {
    mode: 'beam', end: from, height: 0.24, color: 0xffe0a0, light: 1.5, glow: 0.5, bias: 1,
  });
  const tail = [];
  await fx.fly(from, to, { seconds, arc: 0.22 + from.distanceTo(to) * 0.12 }, (point) => {
    tail.push(point.clone());
    shaft.end.copy(point);
    shaft.at.copy(tail[Math.max(0, tail.length - 6)]);
    fx.particles.emit('glow', point, { colors: [0xfff2cc], size: [0.04, 0.08], life: [0.15, 0.3], alpha: 0.7 });
  });
  shaft.release();
  fx.burst(to, 0xfff0c0, { size: 1 });
  contact();
  fx.spray('chip', to, [0xc79a5a, 0xf0d8a0], 5, { glow: 0, size: [0.05, 0.1] });
  await recover(fx, view);
}

/** The staff's basic spell: a small star that hums across. */
async function arcaneBolt({ fx, view, target, contact }) {
  const from = view.getPoint(0.95).addScaledVector(view.heading, 0.25);
  const to = chestOf(target);
  sfx.charge();
  fx.gather(from, [0x7ef5ff, 0xb39bff], { count: 8, radius: 0.6, seconds: 0.22 });
  fx.gather(from, [0xc8f6ff, 0xd8c8ff], { kind: 'glyph', count: 5, radius: 0.8, seconds: 0.24, size: [0.16, 0.26] });
  await raise(fx, view, 0.24);
  sfx.bolt();
  release(fx, view);
  const orb = fx.quads.take(fx.art.burst, from, { width: 0.62, height: 0.62, color: 0x8ff0ff, light: 2, bias: 1 });
  await fx.fly(from, to, { seconds: flightTime(from, to, 9), arc: 0.35, ease: EASE.in }, (point, k) => {
    orb.at.copy(point);
    orb.roll = k * 7;
    fx.particles.emit('glow', point, {
      colors: [0x7ef5ff, 0xa78bff], count: 2, radius: 0.1, size: [0.09, 0.2], life: [0.2, 0.42], grow: 0.1,
    });
  });
  orb.release();
  fx.burst(to, 0x8ff0ff, { size: 1.7 });
  fx.ring(target, 0x7ef5ff, { size: 1.8 });
  fx.stage.flash(target, 0x7ef5ff, 3.1);
  contact();
  await recover(fx, view);
}

/** The great eagle leaves the falconer's arm, turns above the target and falls on it. */
async function eagleDive({ fx, view, target, contact }) {
  const { art, particles } = fx;
  const arm = view.getPoint(1.05);
  const to = chestOf(target);
  const sky = above(target, 3.7).addScaledVector(view.heading, -1.1);
  const feathers = {
    colors: [0xfff4d6, 0xd9a860, 0x8f6236], glow: 0, gravity: 0.9, drag: 1.8, spin: [1, 5], life: [0.6, 1.2],
  };

  await windUp(fx, view, 0.12);
  sfx.hawk();
  raise(fx, view, 0.16);
  const eagle = fx.quads.take(art.eagleSpread, arm, { width: 0.5, height: 0.5, light: 0.6, glow: 0, bias: 2.4 });
  aim(eagle, fx, sky.clone().sub(arm));
  await fx.fly(arm, sky, { seconds: 0.36, ease: EASE.out }, (point, k) => {
    eagle.at.copy(point);
    eagle.width = eagle.height = 0.5 + k * 1.3;
  });
  recover(fx, view, 0.3);

  eagle.setTexture(art.eagleDive);
  aim(eagle, fx, to.clone().sub(sky));
  sfx.wind();
  const trail = fx.quads.take(art.beam, sky, {
    mode: 'beam', end: sky, height: 0.8, color: 0xffc869, light: 0.7, bias: 2,
  });
  await fx.fly(sky, to, { seconds: 0.2, ease: EASE.in }, (point, k) => {
    eagle.at.copy(point);
    trail.end.copy(point);
    trail.at.lerpVectors(sky, point, Math.max(0, k - 0.35));
    particles.emit('feather', point, { ...feathers, radius: 0.25, size: [0.14, 0.24] });
  });
  trail.release();
  fx.stage.flash(target, 0xffe28a, 4.4);
  fx.burst(to, 0xffe08a, { size: 2.4 });
  fx.ring(target, 0xffe08a, { size: 2.6 });
  contact();
  particles.emit('feather', to, { ...feathers, count: 16, speed: [0.8, 2.8], lift: [0.6, 2.2], size: [0.16, 0.3] });

  // With the wing beat of the strike it climbs away again.
  eagle.setTexture(art.eagleSpread);
  const away = sky.clone().addScaledVector(view.heading, 4.2).setY(sky.y + 1.2);
  aim(eagle, fx, away.clone().sub(to));
  await fx.fly(to, away, { seconds: 0.5, ease: EASE.in }, (point, k) => {
    eagle.at.copy(point);
    eagle.opacity = 1 - EASE.in(k);
  });
  eagle.release();
}

/** Gunblades: a cut with the trigger pulled up close, an aimed shot from afar, a volley over an area. */
async function gunblade(cast) {
  const { fx, view, target, tiles, contact } = cast;
  const reach = reachTo(view, target);
  const isClose = reach < 0.8 && tiles.length === 1;
  const blast = (ground) => {
    const at = chestOf(ground);
    fx.burst(at, 0xff9a3c, { size: 1.9, light: 2.2 });
    fx.spray('puff', at, [0x5a4a44, 0x9a8a80, 0xe8d8c4], 6, {
      glow: 0, gravity: -0.6, drag: 2.4, size: [0.22, 0.42], grow: 1.9, alpha: 0.6, speed: [0.3, 1.1],
      lift: [0.2, 0.8],
    });
    fx.ring(ground, 0xff8a4a, { size: 1.9, seconds: 0.34 });
  };
  const fire = (muzzle, ground) => {
    fx.burst(muzzle, 0xffc05a, { size: 1.25, seconds: 0.14, light: 2.6 });
    fx.streak(muzzle, chestOf(ground), 0xffd9a0, { height: 0.2, light: 2.4, seconds: 0.16 });
  };

  if (isClose) {
    await windUp(fx, view);
    sfx.slash();
    dash(fx, view, reach);
    await fx.timeline.wait(SWING);
    cut(cast, 0.35, { color: 0xff6a14, core: 0xfff0d0, light: 1.4 });
    await fx.timeline.wait(SWING);
  } else {
    sfx.charge();
    await raise(fx, view, 0.24);
    const muzzle = view.getPoint(0.66).addScaledVector(view.heading, 0.42);
    fx.eachTile(tiles, (ground) => fire(muzzle, ground));
    view.poseTo(fx.timeline, { advance: -0.22, lean: -0.22, stretch: 0.96 }, 0.07, EASE.out);
    await fx.timeline.wait(0.05);
  }
  sfx.gunblade();
  fx.eachTile(tiles, blast);
  fx.stage.flash(target, 0xff7a3a, 4.4);
  contact();
  await recover(fx, view, 0.26);
}

// ---------------------------------------------------------------------------
// The dragoon's leap
// ---------------------------------------------------------------------------
async function skyJump({ fx, view, target, contact }) {
  const { timeline } = fx;
  const home = view.group.position;
  const distance = Math.hypot(target.x - home.x, target.z - home.z);
  const step = target.y - home.y;
  await windUp(fx, view, 0.18);
  sfx.jump();
  fx.dust(home, 8);
  fx.ring(home, 0x9fd8ff, { size: 1.6, seconds: 0.3 });
  fx.streak(view.getPoint(0.2), above(home, 6), 0x8fd0ff, { height: 0.5, light: 1.1, seconds: 0.3 });
  fx.afterimage?.(view, { color: 0x8fd0ff, opacity: 0.44, seconds: 0.28 });
  await view.poseTo(timeline, { advance: distance * 0.35, lift: 7.5, stretch: 1.16 }, 0.24, EASE.out);

  // A closing circle shows where the lance will come down.
  fx.show(fx.art.shockRing, target, 0.24, { mode: 'ground', color: 0x78c8ff, light: 1.4, bias: 0.3 }, (quad, k) => {
    quad.width = quad.height = 2.2 - k * 1.7;
    quad.opacity = k;
  });
  await timeline.wait(0.13);
  const sky = above(target, 7);
  sfx.wind();
  view.pose.advance = distance;
  const dive = { advance: distance - 0.12, lift: step + 0.3, lean: 0.35, stretch: 1.14 };
  const divePromise = view.poseTo(timeline, dive, 0.12, EASE.in);
  fx.afterimage?.(view, { color: 0x78c8ff, opacity: 0.42, seconds: 0.26 });
  await timeline.wait(0.055);
  fx.afterimage?.(view, { color: 0xcfeaff, opacity: 0.34, seconds: 0.22 });
  await divePromise;
  fx.streak(sky, above(target, 0.3), 0x4aa8ff, { height: 1.15, light: 1.1, seconds: 0.34 });
  fx.streak(sky, above(target, 0.3), 0xcfeaff, { height: 0.34, light: 1.5, seconds: 0.28 });
  fx.cracks(target, 0x7cc8ff);
  fx.ring(target, 0x5ab4ff, { size: 3.2 });
  fx.ring(target, 0xbfe4ff, { size: 2, seconds: 0.3, light: 0.9 });
  fx.stage.flash(target, 0x5ab8ff, 3.7);
  fx.dust(target, 10);
  fx.spray('spark', chestOf(target), [0xffffff, 0x9fdcff], 16, { stretch: 0.5, speed: [2, 4.6], lift: [0.8, 3] });
  sfx.land();
  contact();
  await timeline.wait(0.14);
  await view.poseTo(timeline, { advance: distance * 0.45, lift: Math.max(0, step) + 1.1 }, 0.17, EASE.out);
  await view.poseTo(timeline, { stretch: 0.94 }, 0.15, EASE.in);
  fx.dust(home, 4);
  await recover(fx, view, 0.12);
}

// ---------------------------------------------------------------------------
// Magic
// ---------------------------------------------------------------------------
/** Raises the staff while power gathers above it. */
async function chant(fx, view, colors, kind = 'glow') {
  sfx.charge();
  fx.stage.flash(view.group.position, colors[0], 2.4);
  fx.gather(view.getPoint(1.15), colors, { kind, count: 16, radius: 0.85, seconds: 0.3 });
  await raise(fx, view, 0.3);
}

/** Pillars of fire that burst out of a burning circle. */
async function flare({ fx, view, target, tiles, contact }) {
  await chant(fx, view, [0xff7a2e, 0xffd45a]);
  sfx.fire();
  fx.rune(target, fx.textures.fireRuneTex, { size: tiles.length > 1 ? 3.1 : 1.9, seconds: 0.75 });
  fx.gather(above(target, 0.15), [0xff6a2a, 0xffc04a], { count: 14, radius: 1.3, seconds: 0.2 });
  release(fx, view, 0.18);
  await fx.timeline.wait(0.22);
  fx.stage.flash(target, 0xff6a2e, 6.1);
  fx.rig.shake(0.16);
  contact();
  fx.eachTile(tiles, (ground) => {
    const isCentre = ground.equals(target);
    const height = isCentre ? 2.9 : 2;
    const look = { width: isCentre ? 1.3 : 1, light: 1.05, glow: 0.7, bias: 1.2 };
    fx.show(fx.art.fireColumn, ground, 0.62, look, (quad, k) => {
      quad.height = height * EASE.outCubic(Math.min(1, k * 3.2));
      quad.up = quad.height * 0.48;
      quad.erode = Math.max(0, (k - 0.3) / 0.7);
      quad.drift = k * 0.7;
    });
    fx.ring(ground, 0xff8038, { size: isCentre ? 2.6 : 1.6, seconds: 0.36 });
    fx.spray('flame', above(ground, 0.3), [0xffe28a, 0xff9a36, 0xff5426], isCentre ? 14 : 7, {
      gravity: -1.6, lift: [0.8, 2.6], speed: [0.2, 1], size: [0.13, 0.28], life: [0.4, 0.8],
    });
  });
  await recover(fx, view, 0.3);
}

/** Vaan's Quickening: embers climb a widening spiral, then the whole cyclone bursts. */
async function redSpiral({ fx, view, target, tiles, contact }) {
  await chant(fx, view, [0xff3224, 0xffcc48]);
  sfx.redSpiral();
  fx.rune(target, fx.textures.fireRuneTex, { size: 3.1, seconds: 0.95 });
  release(fx, view, 0.18);
  const steps = 14;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 5;
    const radius = 0.35 + (i / steps) * 0.85;
    const ember = above(target, 0.15 + (i / steps) * 2);
    ember.x += Math.cos(angle) * radius;
    ember.z += Math.sin(angle) * radius;
    fx.spray('flame', ember, [0xff3224, 0xff8838, 0xffe478], 3, {
      gravity: -1, lift: [0.4, 1.2], speed: [0.1, 0.5], size: [0.16, 0.3], life: [0.35, 0.6],
    });
    await fx.timeline.wait(0.026);
  }
  fx.stage.flash(target, 0xff4228, 6.4);
  fx.rig.shake(0.2);
  contact();
  fx.eachTile(tiles, (ground) => {
    fx.show(fx.art.fireColumn, ground, 0.6, { width: 1.1, light: 1.05, glow: 0.7, bias: 1.2 }, (quad, k) => {
      quad.height = 2.5 * EASE.outCubic(Math.min(1, k * 3.2));
      quad.up = quad.height * 0.48;
      quad.erode = Math.max(0, (k - 0.3) / 0.7);
      quad.drift = k;
    });
    fx.ring(ground, 0xff4838, { size: 2.2, seconds: 0.36 });
  });
  await recover(fx, view, 0.3);
}

/** Ice breaks out of the ground around the target and bursts. */
async function frost({ fx, view, target, tiles, contact }) {
  await chant(fx, view, [0x7fe6ff, 0xffffff], 'flake');
  sfx.frost();
  fx.rune(target, fx.textures.runeCircleTex, { size: 1.9, seconds: 0.7 });
  fx.gather(above(target, 0.3), [0xffffff, 0x9fe8ff], { kind: 'flake', count: 14, radius: 1.2, seconds: 0.24 });
  release(fx, view, 0.18);
  await fx.timeline.wait(0.24);
  fx.stage.flash(target, 0x7fe6ff, 5.1);
  contact();
  fx.eachTile(tiles, async (ground) => {
    await fx.show(fx.art.iceSpikes, ground, 0.42, { width: 1.5, glow: 0.12, light: 1.15, bias: 0.75 }, (quad, k) => {
      quad.height = 1.55 * EASE.outBack(Math.min(1, k * 3.4));
      quad.up = quad.height * 0.44;
    });
    fx.burst(above(ground, 0.6), 0xbff2ff, { size: 1.8, light: 1.2 });
    fx.spray('shard', above(ground, 0.55), [0xffffff, 0xaeeaff, 0x68b8ea], 18, {
      glow: 0.25, size: [0.12, 0.27], floor: ground.y + 0.05, speed: [0.9, 2.7],
    });
    fx.ring(ground, 0x9fe8ff, { size: 2.1 });
  });
  await recover(fx, view, 0.4);
}

/** A flight of ice splinters, and a freezing fog that stays on the target. */
async function chill({ fx, view, target, tiles, contact }) {
  await chant(fx, view, [0xaeeaff, 0x8fb8ff], 'flake');
  sfx.frost();
  release(fx, view);
  const from = view.getPoint(1.05).addScaledVector(view.heading, 0.2);
  const to = chestOf(target);
  const seconds = flightTime(from, to, 12);
  const splinter = (i) => {
    const start = from.clone();
    start.y += (i - 1) * 0.24;
    return fx.timeline
      .wait(i * 0.05)
      .then(() => fx.streak(start, to, 0xa8e6ff, { height: 0.3, light: 1.6, seconds: seconds + 0.1 }));
  };
  for (let i = 0; i < 3; i++) splinter(i);
  await fx.timeline.wait(seconds * 0.6 + 0.05);
  fx.stage.flash(target, 0x9fdcff, 3.7);
  contact();
  fx.eachTile(tiles, (ground) => {
    fx.burst(chestOf(ground), 0xc8f2ff, { size: 1.6, light: 1.2 });
    fx.ring(ground, 0xa8dcff, { size: 2.2, seconds: 0.7, light: 0.9 });
    fx.spray('shard', chestOf(ground), [0xffffff, 0xaeeaff], 10, {
      glow: 0.25, size: [0.1, 0.22], floor: ground.y + 0.05,
    });
    fx.particles.emit('puff', above(ground, 0.15), {
      colors: [0xe4f6ff, 0xb8dcf4], count: 16, radius: 0.5, speed: [0.1, 0.5], lift: [0.05, 0.4], drag: 1.2,
      size: [0.35, 0.65], grow: 1.6, life: [0.7, 1.3], delay: [0, 0.25], glow: 0.15, alpha: 0.42, fadeIn: 0.25,
    });
    fx.particles.emit('flake', above(ground, 1.2), {
      colors: [0xffffff], count: 9, radius: 0.55, gravity: 0.5, size: [0.1, 0.18], life: [0.7, 1.2], spin: [0.5, 2],
      delay: [0, 0.3],
    });
  });
  await recover(fx, view, 0.34);
}

/** A ray from the sky: a thin line first, then the whole light. */
async function holyRay({ fx, view, target, tiles, contact }) {
  await chant(fx, view, [0xffe28a, 0xffffff], 'star');
  sfx.holy();
  release(fx, view, 0.2);
  fx.eachTile(tiles, (ground) => {
    const size = ground.equals(target) ? 1.7 : 1.1;
    fx.rune(ground, fx.textures.sanctuaryRuneTex, { size, seconds: 0.8, light: size * 0.8 });
    fx.column(ground, 0xffe9a8, { width: 0.16, height: 6.5, seconds: 0.26, light: 1.6 });
  });
  await fx.timeline.wait(0.24);
  fx.stage.flash(target, 0xffe88c, 4);
  contact();
  fx.eachTile(tiles, (ground) => {
    const share = ground.equals(target) ? 1 : 0.6;
    fx.column(ground, 0xffcf5a, { width: 1.6 * share, height: 6.5, seconds: 0.56, light: 0.85 * share, glow: 0.75 });
    fx.column(ground, 0xfff6d8, { width: 0.6 * share, height: 6.5, seconds: 0.4, light: share });
    fx.ring(ground, 0xffe88c, { size: 2.4 * share });
    fx.spray('star', above(ground, 0.3), [0xffffff, 0xffe28a], 12, {
      gravity: -0.8, lift: [0.8, 3], speed: [0.2, 1.1], size: [0.1, 0.24], life: [0.45, 0.9],
    });
  });
  await recover(fx, view, 0.36);
}

/** Light wells up around everyone it protects. */
async function sanctuary({ fx, view, target, tiles, contact }) {
  await chant(fx, view, [0xffe9a0, 0x9ff5dc], 'star');
  sfx.holy();
  fx.eachTile(tiles, (ground) => {
    const size = ground.equals(target) ? 1.6 : 1.05;
    fx.rune(ground, fx.textures.sanctuaryRuneTex, { size, seconds: 0.95, light: size * 0.75 });
    fx.column(ground, 0x8ff0c8, { width: size * 0.7, height: 2.6, seconds: 0.75, light: size * 0.3 });
    fx.particles.emit('glow', above(ground, 0.1), {
      colors: [0xfff0b0, 0x8ff5d4], count: 9, radius: 0.42, lift: [0.8, 1.9], delay: [0, 0.3], size: [0.08, 0.18],
      life: [0.6, 1], grow: 0.3,
    });
    fx.particles.emit('petal', above(ground, 1.3), {
      colors: [0xffc4d2, 0xfff0d8], count: 5, radius: 0.5, gravity: 0.5, drag: 1, size: [0.09, 0.15],
      life: [0.8, 1.3], spin: [1, 4], glow: 0.1, delay: [0, 0.3],
    });
  });
  await fx.timeline.wait(0.2);
  fx.stage.flash(target, 0xffe88c, 3.7);
  contact();
  await recover(fx, view, 0.34);
}

/** The sea answers: the ground wells up and water breaks out of it. */
async function tide({ fx, view, target, tiles, contact }) {
  await chant(fx, view, [0x6fd4ff, 0xffffff], 'drop');
  sfx.tide();
  release(fx, view, 0.18);
  fx.show(fx.art.shockRing, target, 0.24, { mode: 'ground', color: 0x58c0ff, light: 1.1, bias: 0.3 }, (quad, k) => {
    quad.width = quad.height = 3 - k * 2.4;
    quad.opacity = Math.min(1, k * 3);
  });
  await fx.timeline.wait(0.22);
  fx.stage.flash(target, 0x58c0ff, 4.1);
  fx.rig.shake(0.12);
  contact();
  fx.eachTile(tiles, (ground) => fx.splash(ground, ground.equals(target) ? 1.45 : 1.1));
  await recover(fx, view, 0.4);
}

/** Pale wisps are torn out of the target and stream back into the caster. */
async function drain({ fx, view, target, contact }) {
  const heart = chestOf(target);
  await chant(fx, view, [0xb46cff, 0x5affc8], 'wisp');
  sfx.spell();
  fx.gather(heart, [0x8a4dff, 0x2c1458], { kind: 'wisp', count: 16, radius: 1.2, seconds: 0.26, size: [0.2, 0.4] });
  await fx.timeline.wait(0.24);
  fx.burst(heart, 0x9a5cff, { size: 1.9, light: 1.5 });
  fx.ring(target, 0x9a5cff, { size: 1.9 });
  fx.stage.flash(target, 0x9a5cff, 4.1);
  contact();
  fx.particles.emit('wisp', heart, {
    colors: [0x7dffcf, 0xc79aff, 0xffffff], count: 26, radius: 0.35, toward: view.getPoint(0.7), arc: 1.05,
    size: [0.16, 0.34], life: [0.4, 0.62], delay: [0, 0.26], stretch: 0.12, grow: 0.5,
  });
  await fx.timeline.wait(0.5);
  view.flash(0x7dffcf, 0.55);
  await recover(fx, view, 0.24);
}

/** The storm strikes the raised lance, and the lance passes it on. */
async function stormLance({ fx, view, target, tiles, contact }) {
  const bolt = (ground, height) =>
    fx.show(
      fx.art.lightning,
      ground,
      0.3,
      { width: 1.15, height, up: height / 2, color: 0x9fb2ff, light: 1.9, bias: 1.3, mirror: Math.random() < 0.5 },
      (quad, k) => (quad.opacity = k < 0.16 ? 1 : k < 0.3 ? 0.15 : 1 - EASE.in((k - 0.3) / 0.7))
    );
  sfx.charge();
  fx.gather(view.getPoint(1.2), [0xaebcff, 0xffffff], { kind: 'spark', count: 14, radius: 0.9, seconds: 0.28 });
  await raise(fx, view, 0.28);
  sfx.thunder();
  bolt(above(view.group.position, 1), 4.6);
  view.flash(0xc8d4ff, 0.8);
  fx.stage.flash(view.group.position, 0xaebcff, 4.1);
  await fx.timeline.wait(0.12);
  await dash(fx, view, Math.min(0.7, reachTo(view, target)), 0.08);
  const from = view.getPoint(CHEST);
  const end = chestOf(tiles.length > 2 ? target : tiles.at(-1)).addScaledVector(view.heading, 0.4);
  fx.streak(from, end, 0x6f86ff, { height: 0.9, light: 1.1, seconds: 0.3 });
  fx.streak(from, end, 0xe4eaff, { height: 0.26, light: 1.8, seconds: 0.24 });
  await fx.timeline.wait(SWING);
  fx.stage.flash(target, 0xaebcff, 4);
  fx.rig.shake(0.15);
  contact();
  fx.eachTile(tiles, (ground) => {
    bolt(ground, 5);
    fx.ring(ground, 0xaebcff, { size: 2 });
    fx.spray('spark', chestOf(ground), [0xffffff, 0xaebcff], 9, {
      stretch: 0.5, speed: [1.8, 4.2], life: [0.2, 0.45],
    });
  });
  await recover(fx, view, 0.3);
}

// ---------------------------------------------------------------------------
// Signature & Class-Distinct Combat Animations (18 New Bespoke Stagings!)
// ---------------------------------------------------------------------------

/** Dorian's basic Card Flick: crisp wrist-snap flinging a spinning gilded Triad card. */
async function cardFlick({ fx, view, target, contact }) {
  await windUp(fx, view, 0.14);
  sfx.cardPick();
  release(fx, view, 0.14);
  const from = view.getPoint(0.75).addScaledVector(view.heading, 0.25);
  const to = chestOf(target);
  const card = fx.quads.take(fx.art.triadCard, from, { width: 0.42, height: 0.56, light: 1.25, glow: 0.2, bias: 1.4 });
  await fx.fly(from, to, { seconds: flightTime(from, to, 12), arc: 0.22 }, (point, k) => {
    card.at.copy(point);
    card.roll = k * 14;
    fx.particles.emit('spark', point, { colors: [0xffe078, 0xd496ff], size: [0.06, 0.12], life: [0.16, 0.3] });
  });
  card.release();
  sfx.slash();
  fx.burst(to, 0xd496ff, { size: 1.4 });
  fx.stage.flash(target, 0xd496ff, 2.8);
  contact();
  await recover(fx, view, 0.18);
}

/** Dorian's Triad Fan: 3 spinning silver-edged cards slice cleanly through a line of foes! */
async function cardFan({ fx, view, target, tiles, contact }) {
  await windUp(fx, view, 0.16);
  sfx.cardPick();
  release(fx, view, 0.16);
  const from = view.getPoint(0.78).addScaledVector(view.heading, 0.2);
  const end = chestOf(tiles.at(-1));
  const flights = [-0.24, 0, 0.24].map(async (spread, i) => {
    await fx.timeline.wait(i * 0.045);
    const card = fx.quads.take(fx.art.triadCard, from, { width: 0.46, height: 0.62, light: 1.4, glow: 0.3, bias: 1.5 });
    const dest = end.clone();
    dest.y += spread * 0.5;
    await fx.fly(from, dest, { seconds: flightTime(from, dest, 11.5), arc: 0.2 + Math.abs(spread) * 0.4 }, (pt, k) => {
      card.at.copy(pt);
      card.roll = k * 18 + i;
      fx.particles.emit('star', pt, { colors: [0xe8a8ff, 0xffe488], size: [0.06, 0.12], life: [0.18, 0.32] });
    });
    card.release();
  });
  await fx.timeline.wait(0.14);
  sfx.slash();
  fx.streak(from, end, 0xd496ff, { height: 0.55, light: 1.4, seconds: 0.28 });
  fx.stage.flash(target, 0xd496ff, 3.8);
  contact();
  fx.eachTile(tiles, (g) => {
    fx.burst(chestOf(g), 0xe8b8ff, { size: 1.7 });
    fx.ring(g, 0xd496ff, { size: 2.0 });
  });
  await Promise.all(flights);
  await recover(fx, view, 0.22);
}

/** Dorian's Trump Seal: a giant hovering glowing Ace slams down to lock the foe's timeline! */
async function cardSeal({ fx, view, target, contact }) {
  await chant(fx, view, [0x66d8ff, 0xffe488], 'glyph');
  sfx.cardPick();
  release(fx, view, 0.16);
  const high = above(target, 2.8);
  const flat = above(target, 0.25);
  const ace = fx.quads.take(fx.art.triadCard, high, { width: 1.0, height: 1.35, light: 1.5, glow: 0.45, bias: 1.6 });
  await fx.fly(high, flat, { seconds: 0.24, ease: EASE.in }, (pt, k) => {
    ace.at.copy(pt);
    ace.roll = (1 - k) * 3.1;
  });
  ace.release();
  sfx.frost();
  fx.rune(target, fx.textures.runeCircleTex, { size: 2.2, seconds: 0.72 });
  fx.ring(target, 0x66d8ff, { size: 2.7 });
  fx.burst(chestOf(target), 0x8cf4ff, { size: 2.1 });
  fx.stage.flash(target, 0x66d8ff, 4.2);
  fx.spray('glyph', chestOf(target), [0x66d8ff, 0xffe488, 0xffffff], 14, { gravity: 0.8, size: [0.14, 0.26] });
  contact();
  await recover(fx, view, 0.24);
}

/** Dorian's Wild Joker: blazing crimson-magenta card spirals the target then bursts in flame! */
async function wildJoker({ fx, view, target, contact }) {
  await windUp(fx, view, 0.16);
  sfx.cardPick();
  release(fx, view, 0.14);
  const from = view.getPoint(0.75);
  const to = chestOf(target);
  const joker = fx.quads.take(fx.art.triadCard, from, {
    width: 0.54, height: 0.72, color: 0xff88b8, light: 1.6, glow: 0.55, bias: 1.6,
  });
  await fx.fly(from, to, { seconds: flightTime(from, to, 10), arc: 0.55 }, (pt, k) => {
    joker.at.set(pt.x + Math.cos(k * 12) * 0.22 * (1 - k), pt.y, pt.z + Math.sin(k * 12) * 0.22 * (1 - k));
    joker.roll = k * 20;
    fx.particles.emit('flame', joker.at, { colors: [0xff4888, 0xffa638, 0xffe678], size: [0.1, 0.22], life: [0.22, 0.4] });
  });
  joker.release();
  sfx.fire();
  fx.burst(to, 0xff5e9c, { size: 2.7, light: 1.8 });
  fx.ring(target, 0xff6e9e, { size: 2.8 });
  fx.stage.flash(target, 0xff5c94, 5.2);
  fx.spray('flame', to, [0xff5890, 0xffa838, 0xfff0a0], 20, { gravity: -1.2, lift: [0.8, 2.8], size: [0.14, 0.28] });
  contact();
  await recover(fx, view, 0.24);
}

/** Dorian's Royal Flush / Grand Arcana: 5 giant floating Aces fan overhead and rain prismatic beams! */
async function royalFlush({ fx, view, target, tiles, contact }) {
  await chant(fx, view, [0xe8a8ff, 0xffe478], 'star');
  sfx.cardPick();
  release(fx, view, 0.18);
  const fanCards = [-2, -1, 0, 1, 2].map((slot) => {
    const pos = above(target, 2.85 + (2 - Math.abs(slot)) * 0.22);
    pos.x += slot * 0.52;
    return fx.quads.take(fx.art.triadCard, pos, {
      width: 0.62, height: 0.84, roll: -slot * 0.24, light: 1.65, glow: 0.5, bias: 2.0,
    });
  });
  await fx.timeline.wait(0.22);
  sfx.holy();
  fx.stage.flash(target, 0xf2c2ff, 5.8);
  fx.rig.shake(0.2);
  contact();
  fx.eachTile(tiles, (g) => {
    fx.column(g, 0xd896ff, { width: 1.15, height: 5.5, seconds: 0.48, light: 1.25 });
    fx.ring(g, 0xffe488, { size: 2.4 });
    fx.spray('star', above(g, 0.4), [0xffe488, 0xe8a8ff, 0xffffff], 12, { lift: [1, 2.8], gravity: -0.5 });
  });
  await fx.timeline.wait(0.26);
  fanCards.forEach((c) => c.release());
  await recover(fx, view, 0.3);
}

/** Dorian's Stacked Deck / Sovereign Deal: deals orbiting golden protective cards to every ally! */
async function deckBuff({ fx, view, target, tiles, contact }) {
  await chant(fx, view, [0xf5d26a, 0x7cf2ba], 'star');
  sfx.cardPick();
  release(fx, view, 0.16);
  const from = view.getPoint(0.95);
  const deals = tiles.map(async (ground, i) => {
    await fx.timeline.wait(i * 0.06);
    const dest = above(ground, 1.15);
    const card = fx.quads.take(fx.art.triadCard, from, { width: 0.48, height: 0.64, light: 1.5, glow: 0.4, bias: 1.6 });
    await fx.fly(from, dest, { seconds: 0.24, arc: 0.6 }, (pt, k) => {
      card.at.copy(pt);
      card.roll = k * 12;
    });
    card.release();
    fx.rune(ground, fx.textures.sanctuaryRuneTex, { size: 1.5, seconds: 0.72 });
    fx.column(ground, 0x7cf2ba, { width: 0.9, height: 2.4, seconds: 0.55, light: 0.65 });
  });
  await Promise.all(deals);
  sfx.holy();
  fx.stage.flash(target, 0xf5d26a, 3.6);
  contact();
  await recover(fx, view, 0.24);
}

/** Astrid / Lion Templar's Shield Bash: heavy armored slam with a giant Golden Rose Shield shockwave! */
async function shieldBash({ fx, view, target, contact }) {
  await windUp(fx, view, 0.18);
  sfx.guard();
  await dash(fx, view, reachTo(view, target), 0.09);
  const impact = chestOf(target);
  fx.show(fx.art.shieldCrest, impact, 0.36, { light: 1.5, glow: 0.45, bias: 1.6 }, (q, k) => {
    q.width = q.height = 1.0 + EASE.outBack(Math.min(1, k * 2.5)) * 1.15;
    q.opacity = 1 - EASE.in(Math.max(0, (k - 0.45) / 0.55));
  });
  sfx.land();
  fx.cracks(target, 0xffcf6a, { size: 2.1 });
  fx.ring(target, 0xffe084, { size: 2.7 });
  fx.stage.flash(target, 0xffd978, 4.4);
  fx.rig.shake(0.24);
  contact();
  fx.spray('spark', impact, [0xffe488, 0xffffff, 0xff9cb4], 16, { speed: [1.5, 4.2], lift: [0.6, 2.4] });
  await recover(fx, view, 0.26);
}

/** Paladin / Sanctuary Aegis Dome: raises a luminous Golden Rose shield crest & barrier ring on allies! */
async function aegisDome({ fx, view, target, tiles, contact }) {
  await chant(fx, view, [0xffe084, 0x8fd0ff], 'star');
  sfx.guard();
  release(fx, view, 0.18);
  fx.eachTile(tiles, (g) => {
    fx.show(fx.art.shieldCrest, above(g, 1.05), 0.58, { light: 1.4, glow: 0.4, bias: 1.5 }, (q, k) => {
      q.width = q.height = 0.7 + EASE.outCubic(Math.min(1, k * 2.4)) * 0.75;
      q.opacity = Math.min(1, k * 5) * (1 - EASE.in(Math.max(0, (k - 0.5) / 0.5)));
    });
    fx.ring(g, 0x8fd0ff, { size: 2.2, seconds: 0.55 });
    fx.column(g, 0xffe084, { width: 1.15, height: 2.5, seconds: 0.58, light: 0.7 });
    fx.particles.emit('petal', above(g, 1.2), {
      colors: [0xff7ca2, 0xffd4de, 0xffe89e], count: 10, radius: 0.55, gravity: 0.4, size: [0.1, 0.18], life: [0.6, 1.1],
    });
  });
  await fx.timeline.wait(0.2);
  fx.stage.flash(target, 0xffe084, 3.8);
  contact();
  await recover(fx, view, 0.28);
}

/** Astrid's Valkyrie Charge / Rose Aegis Blade: golden cavalry comet lance piercing a full enemy line! */
async function valkyrieCharge(cast) {
  const { fx, view, target, tiles, contact } = cast;
  sfx.charge();
  fx.gather(view.getPoint(0.9), [0xffd86b, 0xff9cb4], { count: 16, radius: 1.0, seconds: 0.24 });
  await windUp(fx, view, 0.22);
  const start = view.getPoint(CHEST);
  const end = chestOf(tiles.at(-1)).addScaledVector(view.heading, 0.55);
  sfx.holy();
  await dash(fx, view, reachTo(view, tiles.at(-1), 0.35), 0.1);
  fx.streak(start, end, 0xffd25a, { height: 1.2, light: 1.5, seconds: 0.36 });
  fx.streak(start, end, 0xfff8dc, { height: 0.42, light: 2.0, seconds: 0.28 });
  cut(cast, 0.2, { color: 0xffb830, core: 0xffffff, size: 3.4, thickness: 0.32, seconds: 0.36 });
  fx.stage.flash(target, 0xffe078, 5.2);
  fx.rig.shake(0.24);
  contact();
  fx.eachTile(tiles, (g) => {
    fx.ring(g, 0xffd25a, { size: 2.4 });
    fx.particles.emit('petal', chestOf(g), {
      colors: [0xff5c8a, 0xffc4d4, 0xffe89e], count: 12, speed: [1, 2.8], lift: [0.5, 2], size: [0.12, 0.2], life: [0.6, 1.1],
    });
  });
  await recover(fx, view, 0.28);
}

/** Lucian's Wyvern Sweep / Wyvern Fang: wide azure dragon-wing spear crescent across multiple tiles! */
async function wyvernSweep(cast) {
  const { fx, view, target, tiles, contact } = cast;
  await windUp(fx, view, 0.18);
  sfx.wind();
  await dash(fx, view, Math.min(0.85, reachTo(view, target)), 0.08);
  const from = view.getPoint(CHEST);
  const end = chestOf(tiles.at(-1)).addScaledVector(view.heading, 0.5);
  sfx.slash();
  fx.streak(from, end, 0x38b6ff, { height: 1.05, light: 1.3, seconds: 0.34 });
  cut(cast, 0.15, { color: 0x2ec8ff, core: 0xe6fbff, size: 3.3, arc: 2.5, thickness: 0.34, seconds: 0.34 });
  await fx.timeline.wait(SWING);
  fx.stage.flash(target, 0x58d4ff, 4.2);
  contact();
  fx.eachTile(tiles, (g) => {
    fx.ring(g, 0x48c8ff, { size: 2.2 });
    fx.particles.emit('curl', chestOf(g), {
      colors: [0x58d4ff, 0xd8f8ff], count: 7, radius: 0.45, lift: [0.2, 1.2], size: [0.28, 0.5], life: [0.3, 0.55], spin: [5, 11],
    });
  });
  await recover(fx, view, 0.24);
}

/** Tala's Talon Barrage / Morning Star Volley: 5 rapid whistling gilded Haribon feathers rain from the sky! */
async function featherVolley({ fx, view, target, tiles, contact }) {
  await raise(fx, view, 0.18);
  sfx.hawk();
  release(fx, view, 0.16);
  const origin = view.getPoint(1.1);
  const volleys = [0, 1, 2, 3, 4].map(async (i) => {
    await fx.timeline.wait(i * 0.055);
    const destTile = tiles[i % tiles.length];
    const dest = chestOf(destTile);
    const start = origin.clone();
    start.y += 0.4 + (i % 3) * 0.25;
    sfx.wind();
    fx.streak(start, dest, i % 2 === 0 ? 0xffe078 : 0x5ef0e0, { height: 0.36, light: 1.6, seconds: 0.22 });
    fx.particles.emit('feather', dest, {
      colors: [0xfff4d6, 0xffd268, 0x5ef0e0], count: 6, speed: [0.8, 2.2], lift: [0.5, 1.8], gravity: 1.2, size: [0.14, 0.24], life: [0.5, 0.9],
    });
  });
  await fx.timeline.wait(0.18);
  fx.stage.flash(target, 0xffe488, 4.5);
  contact();
  fx.eachTile(tiles, (g) => {
    fx.burst(chestOf(g), 0xffe078, { size: 1.9 });
    fx.ring(g, 0x5ef0e0, { size: 2.2 });
  });
  await Promise.all(volleys);
  await recover(fx, view, 0.24);
}

/** Kaelen's Cinder Buckshot / Breaker Shot / Broadside: explosive shotgun pellet cone + billowing smoke! */
async function buckshot({ fx, view, target, tiles, contact }) {
  sfx.charge();
  await raise(fx, view, 0.2);
  const muzzle = view.getPoint(0.68).addScaledVector(view.heading, 0.4);
  sfx.gunblade();
  view.poseTo(fx.timeline, { advance: -0.26, lean: -0.24, stretch: 0.95 }, 0.08, EASE.out);
  fx.burst(muzzle, 0xffa838, { size: 1.8, seconds: 0.18, light: 2.4 });
  for (let i = 0; i < 6; i++) {
    const destTile = tiles[i % tiles.length];
    const spread = chestOf(destTile);
    spread.x += (Math.random() - 0.5) * 0.55;
    spread.y += (Math.random() - 0.5) * 0.35;
    spread.z += (Math.random() - 0.5) * 0.55;
    fx.streak(muzzle, spread, i % 2 === 0 ? 0xffd978 : 0xff7038, { height: 0.18, light: 2.2, seconds: 0.18 });
  }
  await fx.timeline.wait(0.06);
  fx.stage.flash(target, 0xff7e30, 5.0);
  fx.rig.shake(0.24);
  contact();
  fx.eachTile(tiles, (g) => {
    fx.burst(chestOf(g), 0xff8c38, { size: 2.1 });
    fx.ring(g, 0xff7038, { size: 2.3 });
    fx.spray('puff', chestOf(g), [0x4c423d, 0x8e8078, 0xded2c2], 10, {
      glow: 0, gravity: -0.5, size: [0.26, 0.52], grow: 1.8, alpha: 0.65, life: [0.45, 0.85],
    });
  });
  await recover(fx, view, 0.26);
}

/** Kaelen's Deadeye Chamber / Phantom Ricochet: crisp golden sightline lock-on then hyper-bright rail beam! */
async function sniperShot({ fx, view, target, tiles, contact }) {
  sfx.charge();
  await raise(fx, view, 0.24);
  const muzzle = view.getPoint(0.72).addScaledVector(view.heading, 0.42);
  const to = chestOf(target);
  // Crisp lock-on sightline
  fx.streak(muzzle, to, 0xff5252, { height: 0.08, light: 1.8, seconds: 0.2 });
  fx.show(fx.art.shockRing, target, 0.2, { mode: 'ground', color: 0xffd866, light: 1.6, bias: 0.3 }, (q, k) => {
    q.width = q.height = 2.0 - k * 1.4;
    q.opacity = k;
  });
  await fx.timeline.wait(0.18);
  sfx.gunblade();
  view.poseTo(fx.timeline, { advance: -0.2, lean: -0.18 }, 0.07, EASE.out);
  fx.streak(muzzle, to, 0xffe488, { height: 0.45, light: 2.4, seconds: 0.24 });
  fx.streak(muzzle, to, 0xffffff, { height: 0.16, light: 2.6, seconds: 0.18 });
  fx.stage.flash(target, 0xffe066, 5.2);
  contact();
  fx.eachTile(tiles, (g) => {
    fx.burst(chestOf(g), 0xffe066, { size: 2.3 });
    fx.ring(g, 0xffe066, { size: 2.5 });
  });
  await recover(fx, view, 0.24);
}

/** Corvus's Eclipse Nova / Star-Eater / Falling Stars: burning cosmic meteor plunges from orbit! */
async function starfall({ fx, view, target, tiles, contact }) {
  await chant(fx, view, [0x9e58ff, 0xff5e40], 'star');
  sfx.fire();
  release(fx, view, 0.2);
  const start = above(target, 6.2).addScaledVector(view.heading, -2.4);
  const impact = above(target, 0.35);
  fx.rune(target, fx.textures.fireRuneTex, { size: 3.3, seconds: 0.9 });
  const meteor = fx.quads.take(fx.art.boulder, start, { width: 1.25, height: 1.25, color: 0xff8c66, light: 1.6, glow: 0.6, bias: 2.2 });
  await fx.fly(start, impact, { seconds: 0.3, ease: EASE.in }, (pt, k) => {
    meteor.at.copy(pt);
    meteor.roll = k * 9;
    fx.particles.emit('flame', pt, { colors: [0x9e58ff, 0xff5238, 0xffe28a], count: 3, size: [0.18, 0.36], life: [0.25, 0.5] });
  });
  meteor.release();
  sfx.land();
  fx.stage.flash(target, 0xff5238, 6.6);
  fx.rig.shake(0.32);
  fx.cracks(target, 0xb85cff, { size: 3.1 });
  contact();
  fx.eachTile(tiles, (g) => {
    fx.burst(above(g, 0.6), 0xff6238, { size: 2.6 });
    fx.ring(g, 0xaa62ff, { size: 2.8, seconds: 0.5 });
    fx.spray('flame', above(g, 0.3), [0x9e58ff, 0xff5238, 0xffe28a], 12, { gravity: -1.4, lift: [1, 3] });
  });
  await recover(fx, view, 0.32);
}

/** Corvus / Chrono Monk / Vespera's Chrono Seal: giant rotating Astral Clockface shatters enemy time! */
async function chronoSeal({ fx, view, target, tiles, contact }) {
  await chant(fx, view, [0x88b8ff, 0xffe28a], 'glyph');
  sfx.spell();
  release(fx, view, 0.18);
  fx.show(fx.art.chronoDial, target, 0.85, { mode: 'ground', color: 0xffe28a, light: 1.6, glow: 0.55, bias: 0.32 }, (q, k) => {
    q.width = q.height = (tiles.length > 1 ? 3.5 : 2.3) * EASE.outBack(Math.min(1, k * 2.6));
    q.roll = k < 0.45 ? k * 4.2 : 0.45 * 4.2; // freezes sharply at impact!
    q.opacity = Math.min(1, k * 6) * (1 - EASE.in(Math.max(0, (k - 0.6) / 0.4)));
  });
  await fx.timeline.wait(0.32);
  sfx.frost();
  fx.stage.flash(target, 0x8cc8ff, 5.0);
  fx.rig.shake(0.18);
  contact();
  fx.eachTile(tiles, (g) => {
    fx.column(g, 0x7cb8ff, { width: 1.1, height: 4.5, seconds: 0.45, light: 1.1 });
    fx.ring(g, 0xffe28a, { size: 2.4 });
    fx.spray('shard', above(g, 0.5), [0xffe28a, 0x9fd8ff, 0xffffff], 14, { size: [0.1, 0.22], floor: g.y + 0.05 });
  });
  await recover(fx, view, 0.32);
}

/** Vaan's White Whorl / Luminescence: ivory-cyan spiral mist cyclone that siphons wisps back to Vaan! */
async function whiteWhorl({ fx, view, target, tiles, contact }) {
  await chant(fx, view, [0xd8f8ff, 0x7ef5e8], 'curl');
  sfx.wind();
  release(fx, view, 0.18);
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 4.5;
    const r = 0.25 + (i / 12) * 0.9;
    const p = above(target, 0.2 + (i / 12) * 2.1);
    p.x += Math.cos(angle) * r;
    p.z += Math.sin(angle) * r;
    fx.particles.emit('curl', p, { colors: [0xffffff, 0x7ef5e8, 0xb8e4ff], count: 2, size: [0.24, 0.46], life: [0.3, 0.55], spin: [6, 12] });
    await fx.timeline.wait(0.022);
  }
  sfx.holy();
  fx.stage.flash(target, 0x9ff8ff, 5.4);
  contact();
  fx.eachTile(tiles, (g) => {
    fx.column(g, 0x9ef6ff, { width: 1.2, height: 3.8, seconds: 0.48, light: 1.0 });
    fx.ring(g, 0xffffff, { size: 2.3 });
  });
  fx.particles.emit('wisp', chestOf(target), {
    colors: [0xffffff, 0x7ef5e8], count: 18, toward: view.getPoint(0.7), arc: 0.9, size: [0.14, 0.28], life: [0.38, 0.6],
  });
  await recover(fx, view, 0.28);
}

/** Anchor Sentinel's Quake Slam: seismic ground smash erupting jagged basalt boulders & radial fissures! */
async function quake({ fx, view, target, tiles, contact }) {
  await raise(fx, view, 0.24);
  sfx.land();
  await view.poseTo(fx.timeline, { lift: 0.55, lean: 0.2 }, 0.14, EASE.out);
  await view.poseTo(fx.timeline, { lift: 0, lean: 0.1, stretch: 0.85 }, 0.08, EASE.in);
  fx.stage.flash(target, 0xffaa48, 4.8);
  fx.rig.shake(0.38);
  contact();
  fx.eachTile(tiles, (g) => {
    fx.cracks(g, 0xff9a38, { size: 2.2 });
    fx.ring(g, 0xd4a468, { size: 2.2 });
    fx.show(fx.art.boulder, above(g, 0.2), 0.42, { width: 0.72, height: 0.72, light: 1.1, bias: 1.3 }, (q, k) => {
      q.at.y = g.y + 0.2 + Math.sin(k * Math.PI) * 1.1;
      q.roll = k * 5;
      q.opacity = 1 - EASE.in(Math.max(0, (k - 0.55) / 0.45));
    });
    fx.spray('chip', above(g, 0.2), [0x8d7a66, 0xc8b498, 0xffa648], 12, { glow: 0, floor: g.y + 0.04 });
  });
  await recover(fx, view, 0.3);
}

/** Sky-Alchemist's Alchemical Bomb: high-arcing glowing volatile flask exploding into emerald-amber vapor! */
async function alchemical({ fx, view, target, tiles, contact }) {
  await windUp(fx, view, 0.16);
  sfx.bow();
  release(fx, view, 0.16);
  const from = view.getPoint(0.85);
  const to = chestOf(target);
  const flask = fx.quads.take(fx.art.burst, from, { width: 0.52, height: 0.52, color: 0x76ff68, light: 1.8, bias: 1.4 });
  await fx.fly(from, to, { seconds: flightTime(from, to, 8.5), arc: 1.35 }, (pt, k) => {
    flask.at.copy(pt);
    flask.roll = k * 10;
    fx.particles.emit('puff', pt, { colors: [0x76ff68, 0xffb848], size: [0.14, 0.24], life: [0.2, 0.4], alpha: 0.65 });
  });
  flask.release();
  sfx.fire();
  fx.stage.flash(target, 0x86ff58, 4.8);
  contact();
  fx.eachTile(tiles, (g) => {
    fx.burst(chestOf(g), 0x8eff58, { size: 2.1 });
    fx.ring(g, 0xffb848, { size: 2.2 });
    fx.spray('puff', above(g, 0.25), [0x58d84c, 0x9cf868, 0xffa038], 14, {
      gravity: -0.4, size: [0.28, 0.56], grow: 1.7, alpha: 0.68, life: [0.5, 0.95],
    });
  });
  await recover(fx, view, 0.28);
}

// ---------------------------------------------------------------------------
// The table
// ---------------------------------------------------------------------------
const STEEL_SPARKS = { kind: 'spark', colors: [0xffffff, 0xffe0a0, 0xffb45a] };
const mark = (kind, ...colors) => ({ kind, colors });

/** `mark` is what flies off everyone the skill hits. */
const STAGINGS = {
  slash: { stage: strike, mark: STEEL_SPARKS },
  wind_slash: { stage: windSlash, mark: mark('spark', 0xffffff, 0x7ff5e0) },
  holy_slash: { stage: roseCross, mark: mark('spark', 0xffffff, 0xffd87a) },
  solar_slash: { stage: sunder, mark: mark('spark', 0xfff2b0, 0xffa62e) },
  shadow_slash: { stage: shadowCut, mark: mark('spark', 0xe0c4ff, 0x8a4dff) },
  arrow: { stage: arrow, mark: STEEL_SPARKS },
  bolt: { stage: arcaneBolt, mark: mark('star', 0xffffff, 0x7ef5ff, 0xb39bff) },
  hawk: { stage: eagleDive, mark: STEEL_SPARKS },
  gunblade: { stage: gunblade, mark: mark('spark', 0xfff0c0, 0xffa040, 0xff6a2a) },
  dragoon_jump: { stage: skyJump, mark: mark('spark', 0xffffff, 0x9fdcff) },
  flare: { stage: flare, mark: mark('flame', 0xffe28a, 0xff8a36) },
  red_spiral: { stage: redSpiral, mark: mark('flame', 0xffe478, 0xff3b2e) },
  frost: { stage: frost, mark: mark('shard', 0xffffff, 0x9fe8ff) },
  chill: { stage: chill, mark: mark('flake', 0xffffff, 0xbfeaff) },
  holy_ray: { stage: holyRay, mark: mark('star', 0xffffff, 0xffe28a) },
  sanctuary: { stage: sanctuary, mark: mark('star', 0xffffff, 0x9ff5dc) },
  tide: { stage: tide, mark: mark('drop', 0xffffff, 0x9fe2ff) },
  drain: { stage: drain, mark: mark('wisp', 0xc79aff, 0x7dffcf) },
  thunder: { stage: stormLance, mark: mark('spark', 0xffffff, 0xaebcff) },
  // 18 New Bespoke Hero, Weapon & Boss Animations
  card_flick: { stage: cardFlick, mark: mark('star', 0xffe488, 0xd496ff) },
  card_fan: { stage: cardFan, mark: mark('star', 0xffffff, 0xe8a8ff, 0xffe488) },
  card_seal: { stage: cardSeal, mark: mark('glyph', 0x66d8ff, 0xffe488) },
  wild_joker: { stage: wildJoker, mark: mark('flame', 0xff5890, 0xffa838) },
  royal_flush: { stage: royalFlush, mark: mark('star', 0xffe488, 0xe8a8ff, 0xffffff) },
  deck_buff: { stage: deckBuff, mark: mark('star', 0xf5d26a, 0x7cf2ba) },
  shield_bash: { stage: shieldBash, mark: mark('spark', 0xffe488, 0xff9cb4) },
  aegis_dome: { stage: aegisDome, mark: mark('petal', 0xff7ca2, 0xffe488) },
  valkyrie_charge: { stage: valkyrieCharge, mark: mark('spark', 0xffd25a, 0xffffff) },
  wyvern_sweep: { stage: wyvernSweep, mark: mark('spark', 0x58d4ff, 0xffffff) },
  feather_volley: { stage: featherVolley, mark: mark('feather', 0xffe078, 0x5ef0e0) },
  buckshot: { stage: buckshot, mark: mark('spark', 0xffb848, 0xff6830) },
  sniper_shot: { stage: sniperShot, mark: mark('spark', 0xffe488, 0xffffff) },
  starfall: { stage: starfall, mark: mark('flame', 0x9e58ff, 0xff5238) },
  chrono_seal: { stage: chronoSeal, mark: mark('shard', 0xffe28a, 0x8cc8ff) },
  white_whorl: { stage: whiteWhorl, mark: mark('curl', 0xffffff, 0x7ef5e8) },
  quake: { stage: quake, mark: mark('chip', 0xffa648, 0xc8b498) },
  alchemical: { stage: alchemical, mark: mark('puff', 0x76ff68, 0xffb848) },
};

/** The staging of a `vfx` name. Unknown names and plain blows use the sword. */
export const getStaging = (vfx) => (Object.hasOwn(STAGINGS, vfx ?? '') ? STAGINGS[vfx] : STAGINGS.slash);
