import { uprightPoint } from './perspective.js';

// What the lamps of a town throw on whatever is near them after dark: on the ground, on walls and on people. For
// everything that stands still it is worked out once, when the town opens, and costs nothing afterwards; the shaders
// give back so much of its painted colour. townGlow.js draws the lamps themselves.

// How far each kind of light reaches, in units of space, and how strong it is right beside it.
const KINDS = {
  window: { reach: 7, strength: 0.42, color: [1, 0.68, 0.34] },
  lantern: { reach: 12, strength: 0.85, color: [1, 0.74, 0.42] },
  hearth: { reach: 11, strength: 0.85, color: [1, 0.62, 0.32] },
  crystal: { reach: 26, strength: 0.55, color: [0.42, 0.9, 1] },
};
const IN_A_ROOM = { reach: 1.5, high: 1.8 }; // the walls throw the light back, and it hardly climbs over them
const FIRE_REACH = 3.4; // of a fire, per percent of its height
const BEHIND = 2.5; // units; whatever stands that far in front of a lamp shows its dark side

/** Every light of a scene: { at: [x, y, z], color, reach, strength, high }; `high` makes the way up so much longer. The windows of a room are none. */
export function findLamps({ windows = [], air = {} }, isRoom = false) {
  const shining = windows.filter(({ kind = 'window' }) => !(isRoom && kind === 'window'));
  const lamps = shining.map(({ x, y, base, kind = 'window', color, glow = 1 }) => {
    const look = KINDS[kind];
    return { at: uprightPoint(x, y, base), color: color ?? look.color, reach: look.reach, strength: look.strength * glow ** 0.5 };
  });
  const fires = [air.fires ?? []].flat().map(({ x, y, base, size, color }) => ({
    at: uprightPoint(x, y - size * 0.35, base), color: color ?? KINDS.hearth.color, reach: size * FIRE_REACH, strength: 1,
  }));
  const all = [...lamps, ...fires];
  return isRoom ? all.map((lamp) => ({ ...lamp, reach: lamp.reach * IN_A_ROOM.reach, high: IN_A_ROOM.high })) : all;
}

/** The light of all lamps at a point in space. `result` spares a new list for whoever asks in every frame. */
export function lampAt(lamps, [x, y, z], result = [0, 0, 0]) {
  result.fill(0);
  for (const { at, color, reach, strength, high = 1 } of lamps) {
    const distance = Math.hypot(x - at[0], (y - at[1]) * (y > at[1] ? high : 1), z - at[2]);
    if (distance >= reach) continue;
    const fade = (1 - distance / reach) ** 2;
    const side = Math.min(1, Math.max(0.15, 1 - (z - at[2]) / BEHIND));
    // The ground is lit from above, however far in front of the lamp it lies.
    const share = fade * strength * (y < 0.5 ? 1 : side);
    for (let i = 0; i < 3; i++) result[i] += color[i] * share;
  }
  // Two lamps side by side do not burn a hole into the picture.
  for (let i = 0; i < 3; i++) result[i] = 1 - Math.exp(-1.25 * result[i]);
  return result;
}
