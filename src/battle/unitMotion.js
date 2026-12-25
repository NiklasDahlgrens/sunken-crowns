import { EASE } from './timeline.js';

// How bodies move: continuous path strides, wind-ups, afterimage dashes, recoils, falls and entrances.
// Everything here is a pose on top of the unit's tile (see UnitView.poseTo) plus the dust, light and ghost trails
// that go with it. `fx` is the BattleEffects instance; a footing is { position, stair }.

const STEP_TIME = 0.155;
const lerp = (from, to, k) => from + (to - from) * k;
const smoothstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** One hop between neighbouring tiles (kept for single-tile hops & compatibility). */
export async function hop(fx, view, from, to) {
  return walkPath(fx, view, [from, to]);
}

/**
 * Fluid continuous multi-tile stride across an entire movement path!
 * Eases in only on the first tile, preserves unbroken forward momentum + rhythmic stride bob across middle tiles,
 * blends shadow height continuously across stairs/slopes, and settles weight cleanly on the final landing.
 */
export async function walkPath(fx, view, footings, { onStep } = {}) {
  if (!footings || footings.length < 2) return;
  const segments = footings.length - 1;
  const segDurations = [];
  const segDistances = [];
  let totalTime = 0;
  for (let i = 0; i < segments; i++) {
    const a = footings[i].position;
    const b = footings[i + 1].position;
    const climb = Math.abs(b.y - a.y);
    const dur = STEP_TIME + climb * 0.048;
    segDurations.push(dur);
    segDistances.push(Math.hypot(b.x - a.x, b.z - a.z) + climb * 0.45);
    totalTime += dur;
  }

  const cumTimes = [0];
  for (const d of segDurations) cumTimes.push(cumTimes.at(-1) + d);
  const cumDist = [0];
  for (const d of segDistances) cumDist.push(cumDist.at(-1) + d);

  const { group, pose } = view;
  view.settle();
  const baseStride = view.stridePhase ?? 0;
  let lastEnteredSeg = -1;

  await fx.timeline.tween(totalTime, (u) => {
    // Ease gently only at the very start & very end of the entire path — middle tiles stay full speed!
    const tNorm = segments === 1
      ? EASE.inOut(u)
      : u < 0.14
        ? (u / 0.14) ** 1.35 * 0.14
        : u > 0.86
          ? 1 - ((1 - u) / 0.14) ** 1.35 * 0.14
          : u;
    const elapsed = tNorm * totalTime;

    let seg = segments - 1;
    for (let i = 0; i < segments; i++) {
      if (elapsed <= cumTimes[i + 1] || i === segments - 1) {
        seg = i;
        break;
      }
    }
    const segStart = cumTimes[seg];
    const s = Math.max(0, Math.min(1, (elapsed - segStart) / segDurations[seg]));
    const from = footings[seg];
    const to = footings[seg + 1];

    if (seg !== lastEnteredSeg) {
      if (lastEnteredSeg >= 0) fx.dust(from.position, 2);
      lastEnteredSeg = seg;
      view.headFor(to.position);
      onStep?.(seg + 1, to);
    }

    const start = from.position;
    const end = to.position;
    const climb = Math.abs(end.y - start.y);
    const arc = (segments === 1 ? 0.24 : 0.18) + climb * 0.38;
    const air = Math.sin(s * Math.PI);

    // Smooth ground & shadow height across tile boundaries instead of a sharp mid-tile pop
    const groundBlend = smoothstep(0.22, 0.78, s);
    const groundY = lerp(start.y, end.y, groundBlend);
    const bodyY = lerp(start.y, end.y, EASE.inOut(s)) + air * arc;

    group.position.set(lerp(start.x, end.x, s), groundY, lerp(start.z, end.z, s));
    view.setGround(s < 0.5 ? from : to);
    pose.lift = bodyY - groundY;
    pose.stretch = 1 + air * 0.068 - (1 - air) * 0.025;
    pose.lean = 0.08 + air * 0.065;

    // Advance articulated stepping stride continuously in sync with distance walked (1 full step per tile!)
    const distWalked = cumDist[seg] + segDistances[seg] * s;
    view.setActionState?.('walk', { stridePhase: baseStride + distWalked * Math.PI });
  });

  const finalFooting = footings.at(-1);
  view.standAt(finalFooting);
  view.setActionState?.('idle');
  fx.dust(finalFooting.position, 3);
}

/** The last step of a walk settles the weight. */
export function land(fx, view, weight = 1) {
  view.setActionState?.('idle');
  view.pose.stretch = 1 - 0.13 * weight;
  fx.dust(view.group.position, 5 * weight);
  return view.poseTo(fx.timeline, {}, 0.2, EASE.outBack);
}

/** Gathers strength: sinks and leans away from the target. */
export function windUp(fx, view, seconds = 0.14) {
  view.setActionState?.('windup', { swingProgress: 0 });
  return view.poseTo(
    fx.timeline,
    { advance: -0.14, lean: -0.17, stretch: 0.9 },
    seconds,
    EASE.out,
    (k) => view.setActionState?.('windup', { swingProgress: k })
  );
}

/** Shoots forward along the heading with silky motion afterimages, `reach` world units from the tile. */
export async function dash(fx, view, reach, seconds = 0.09) {
  const ghostCount = reach >= 0.45 ? 3 : 2;
  view.setActionState?.('strike', { swingProgress: 0 });
  const promise = view.poseTo(
    fx.timeline,
    { advance: reach, lean: 0.24, lift: 0.05, stretch: 1.07 },
    seconds,
    EASE.in,
    (k) => view.setActionState?.('strike', { swingProgress: k })
  );
  for (let i = 0; i < ghostCount; i++) {
    fx.afterimage?.(view, { opacity: 0.36 - i * 0.07, seconds: 0.22 });
    if (i < ghostCount - 1) await fx.timeline.wait(seconds / ghostCount);
  }
  return promise;
}

/** Raises staff, hand or bow while power gathers. */
export function raise(fx, view, seconds = 0.2) {
  view.setActionState?.('cast', { swingProgress: 0 });
  return view.poseTo(
    fx.timeline,
    { lean: -0.1, lift: 0.06, stretch: 1.07 },
    seconds,
    EASE.out,
    (k) => view.setActionState?.('cast', { swingProgress: k })
  );
}

/** The push of a shot or a cast that has just left the hand. */
export function release(fx, view, seconds = 0.08) {
  view.setActionState?.('strike', { swingProgress: 0 });
  return view.poseTo(
    fx.timeline,
    { advance: -0.1, lean: -0.12, stretch: 0.97 },
    seconds,
    EASE.out,
    (k) => view.setActionState?.('strike', { swingProgress: k })
  );
}

export function recover(fx, view, seconds = 0.22) {
  if (!view.unit?.alive) return Promise.resolve();
  view.setActionState?.('idle', { swingProgress: 0 });
  return view.poseTo(fx.timeline, {}, seconds, EASE.inOut);
}

/** A struck body jerks away from `source`, or just ducks without one. */
export async function recoil(fx, view, source, power) {
  if (source) view.headFor(source);
  const pushed = source ? { advance: -0.2 * power, lean: -0.2 * power, stretch: 0.95 } : { stretch: 0.92 };
  view.setActionState?.('recoil', { swingProgress: 0 });
  if (await view.poseTo(fx.timeline, pushed, 0.06, EASE.out, (k) => view.setActionState?.('recoil', { swingProgress: k }))) {
    view.setActionState?.('idle');
    await view.poseTo(fx.timeline, {}, 0.26, EASE.outBack);
  }
}

/** Thrown onto a neighbouring tile, sliding the last bit. */
export async function knockBack(fx, view, to) {
  const start = view.group.position.clone();
  const end = to.position;
  view.settle();
  view.headFor(end);
  view.setActionState?.('recoil', { swingProgress: 0 });
  await fx.timeline.tween(0.26, (k) => {
    const slide = EASE.outCubic(k);
    const ground = k < 0.4 ? start.y : end.y;
    view.group.position.set(lerp(start.x, end.x, slide), ground, lerp(start.z, end.z, slide));
    view.pose.lift = lerp(start.y, end.y, slide) + Math.sin(k * Math.PI) * 0.28 - ground;
    view.pose.lean = 0.3 * (1 - k);
    view.setActionState?.('recoil', { swingProgress: Math.min(1, k * 1.4) });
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
  view.setActionState?.('recoil', { swingProgress: 1 });
  view.uniforms.embers.value.setHex(glow);
  if (isBoss) {
    timeline.slowMo(0.3, 1.1);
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
    view.setActionState?.('cast', { swingProgress: 0.75 });
    await view.poseTo(fx.timeline, { lift: 0.34, stretch: 1.08 }, 0.15, EASE.out);
    await view.poseTo(fx.timeline, {}, 0.14, EASE.in);
    await land(fx, view, 0.7);
  }
}
