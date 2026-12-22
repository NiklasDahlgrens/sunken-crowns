import { EASE } from './timeline.js';

// How bodies move: steps, wind-ups, dashes, recoils, falls and entrances. Everything here is a pose on top of the
// unit's tile (see UnitView.poseTo) plus the dust and light that go with it. `fx` is the BattleEffects instance; a
// footing is { position, stair }, where and how a unit stands on a tile.

const STEP_TIME = 0.165;
const lerp = (from, to, k) => from + (to - from) * k;

/** One hop between neighbouring tiles. */
export async function hop(fx, view, from, to) {
  const start = from.position;
  const end = to.position;
  const climb = Math.abs(end.y - start.y);
  const arc = 0.26 + climb * 0.42;
  const { group, pose } = view;
  view.settle();
  view.headFor(end);
  await fx.timeline.tween(STEP_TIME + climb * 0.05, (k) => {
    const glide = EASE.inOut(k);
    const air = Math.sin(k * Math.PI);
    const ground = k < 0.5 ? from : to; // shadow and ring change height where the tiles meet
    group.position.set(lerp(start.x, end.x, glide), ground.position.y, lerp(start.z, end.z, glide));
    view.setGround(ground);
    pose.lift = lerp(start.y, end.y, glide) + air * arc - ground.position.y;
    pose.stretch = 1 + air * 0.07;
    pose.lean = air * 0.09;
  });
  view.standAt(to);
  fx.dust(end, 2);
}

/** The last step of a walk settles the weight. */
export function land(fx, view, weight = 1) {
  view.pose.stretch = 1 - 0.13 * weight;
  fx.dust(view.group.position, 5 * weight);
  return view.poseTo(fx.timeline, {}, 0.2, EASE.outBack);
}

/** Gathers strength: sinks and leans away from the target. */
export const windUp = (fx, view, seconds = 0.14) =>
  view.poseTo(fx.timeline, { advance: -0.14, lean: -0.17, stretch: 0.9 }, seconds, EASE.out);

/** Shoots forward along the heading, `reach` world units from the tile. */
export const dash = (fx, view, reach, seconds = 0.09) =>
  view.poseTo(fx.timeline, { advance: reach, lean: 0.24, lift: 0.05, stretch: 1.07 }, seconds, EASE.in);

/** Raises staff, hand or bow while power gathers. */
export const raise = (fx, view, seconds = 0.2) =>
  view.poseTo(fx.timeline, { lean: -0.1, lift: 0.06, stretch: 1.07 }, seconds, EASE.out);

/** The push of a shot or a cast that has just left the hand. */
export const release = (fx, view, seconds = 0.08) =>
  view.poseTo(fx.timeline, { advance: -0.1, lean: -0.12, stretch: 0.97 }, seconds, EASE.out);

export const recover = (fx, view, seconds = 0.22) => view.poseTo(fx.timeline, {}, seconds, EASE.inOut);

/** A struck body jerks away from `source`, or just ducks without one. */
export async function recoil(fx, view, source, power) {
  if (source) view.headFor(source);
  const pushed = source ? { advance: -0.2 * power, lean: -0.2 * power, stretch: 0.95 } : { stretch: 0.92 };
  if (await view.poseTo(fx.timeline, pushed, 0.06, EASE.out)) await view.poseTo(fx.timeline, {}, 0.26, EASE.outBack);
}

/** Thrown onto a neighbouring tile, sliding the last bit. */
export async function knockBack(fx, view, to) {
  const start = view.group.position.clone();
  const end = to.position;
  view.settle();
  view.headFor(end);
  await fx.timeline.tween(0.26, (k) => {
    const slide = EASE.outCubic(k);
    const ground = k < 0.4 ? start.y : end.y;
    view.group.position.set(lerp(start.x, end.x, slide), ground, lerp(start.z, end.z, slide));
    view.pose.lift = lerp(start.y, end.y, slide) + Math.sin(k * Math.PI) * 0.28 - ground;
    view.pose.lean = 0.3 * (1 - k);
  });
  view.standAt(to);
  await land(fx, view, 1.4);
}

/** A beaten unit topples and dissolves into light. Bosses fall slowly, and the island shakes with them. */
export async function knockOut(fx, view, source) {
  const { timeline } = fx;
  const isBoss = view.unit.isBoss;
  const glow = view.unit.team === 'player' ? 0x8ff2ff : isBoss ? 0xffd76a : 0xff9a52;
  if (source) view.headFor(source);
  view.uniforms.embers.value.setHex(glow);
  if (isBoss) {
    timeline.slowMo(0.32, 0.5);
    view.shiver = 0.09;
    await fx.lastStand(view, glow);
  }
  const seconds = isBoss ? 0.95 : 0.55;
  fx.ascend(view.getPoint(0.5), glow, isBoss ? 46 : 22, seconds);
  view.poseTo(timeline, { advance: -0.3, lean: isBoss ? -0.5 : -0.95, stretch: 0.96 }, seconds, EASE.in);
  await timeline.tween(seconds, (k) => {
    view.uniforms.dissolve.value = k * 1.02;
    view.fade = 1 - k;
  });
  view.group.visible = false;
}

/** Rises out of the water or the ground, dripping. */
export async function rise(fx, view) {
  view.pose.lift = -1.35;
  fx.splash(view.group.position, 1.25);
  await fx.timeline.wait(0.12);
  await view.poseTo(fx.timeline, { lift: 0.22, stretch: 1.06 }, 0.42, EASE.outCubic);
  await view.poseTo(fx.timeline, {}, 0.18, EASE.in);
  await land(fx, view, 0.8);
}

/** Drops in from above and lands hard. */
export async function dropIn(fx, view) {
  view.pose.lift = 6;
  await view.poseTo(fx.timeline, { stretch: 1.1 }, 0.36, EASE.in);
  fx.ring(view.group.position, 0xffe2b0, { size: 1.5 });
  fx.rig.shake(0.35);
  await land(fx, view, 1.6);
}

/** A happy hop, for the winners. */
export async function cheer(fx, view, delay) {
  await fx.timeline.wait(delay);
  for (let i = 0; i < 2; i++) {
    await view.poseTo(fx.timeline, { stretch: 0.88 }, 0.1, EASE.out);
    await view.poseTo(fx.timeline, { lift: 0.34, stretch: 1.08 }, 0.15, EASE.out);
    await view.poseTo(fx.timeline, {}, 0.14, EASE.in);
    await land(fx, view, 0.7);
  }
}
