import * as THREE from 'three';
import { placeOn } from './plants.js';
import { block, board, ellipsoid, glowing, hash2, modeller, part, roughen, shadeVertices } from './shapes.js';

const BRASS = 0xe2ac4e;
const DARK_BRASS = 0x9c6f35;
const SPAR = 0xe6cfb4;

/** Flat metal band around the y axis, lighter where it catches the light. */
function band(radius, width, thickness) {
  const profile = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(
    ([r, y]) => new THREE.Vector2(radius + (r * width) / 2, (y * thickness) / 2)
  );
  const geometry = new THREE.LatheGeometry(profile, 56).toNonIndexed();
  geometry.computeVertexNormals();
  return shadeVertices(geometry, (x, _y, z, ny) => {
    const gleam = Math.sin(Math.atan2(z, x) * 2 + 0.8) * 0.5 + 0.5;
    return 0.86 + Math.max(0, ny) * 0.2 + gleam * 0.24;
  });
}

const ORBITS = [
  // radius, tilt towards x and z, turns per second, size and colour of the planet
  { radius: 0.52, tilt: [0.32, 0.1], pace: 0.3, planet: 0.075, color: 0xf08a5a },
  { radius: 0.8, tilt: [-0.22, 0.3], pace: -0.19, planet: 0.1, color: 0x6fc3e8 },
  { radius: 1.08, tilt: [0.14, -0.2], pace: 0.12, planet: 0.12, color: 0xc79bf0, moon: true },
];

/** Brass rings that slowly turn around a small sun, with a planet riding on each. */
export function buildOrrery({ world, kit, solid, glow, lights, addMover }, spec) {
  const base = placeOn(world, new THREE.Group(), spec);
  base.add(
    part(new THREE.CylinderGeometry(0.4, 0.46, 0.14, 8).translate(0, 0.07, 0), kit.carved),
    part(new THREE.CylinderGeometry(0.28, 0.33, 0.12, 8).translate(0, 0.2, 0), kit.carved),
    part(new THREE.CylinderGeometry(0.3, 0.3, 0.035, 24).translate(0, 0.275, 0), kit.paint, BRASS),
    part(new THREE.CylinderGeometry(0.05, 0.12, 0.62, 8).translate(0, 0.58, 0), kit.paint, DARK_BRASS),
    part(new THREE.CylinderGeometry(0.085, 0.045, 0.1, 8).translate(0, 0.9, 0), kit.paint, BRASS)
  );
  for (let i = 0; i < 3; i++) {
    const strut = part(new THREE.CylinderGeometry(0.018, 0.024, 0.4, 5), kit.paint, BRASS);
    const angle = (i / 3) * Math.PI * 2;
    strut.position.set(Math.cos(angle) * 0.13, 0.42, Math.sin(angle) * 0.13);
    strut.rotation.set(Math.sin(angle) * -0.5, 0, Math.cos(angle) * 0.5);
    base.add(strut);
  }
  const sun = part(new THREE.IcosahedronGeometry(0.17, 2), kit.glow, glowing(0xffc860, 1.45));
  sun.position.y = 1.08;
  base.add(sun);
  solid.add(base);

  const heart = base.position.clone();
  heart.y += 1.08;
  ORBITS.forEach(({ radius, tilt, pace, planet, color, moon }) => {
    addMover(heart, { spin: pace, tilt, inked: true }, (batch) => {
      batch.add(part(band(radius, 0.075, 0.035), kit.paint, BRASS));
      const globe = part(new THREE.IcosahedronGeometry(planet, 2), kit.paint, color);
      globe.position.x = radius;
      batch.add(globe);
      const counterweight = part(new THREE.OctahedronGeometry(0.05), kit.paint, DARK_BRASS);
      counterweight.position.x = -radius;
      batch.add(counterweight);
      if (!moon) return;
      const halo = part(band(planet * 1.65, 0.05, 0.012), kit.paint, 0xf6e3b0);
      halo.position.x = radius;
      halo.rotation.z = 0.45;
      batch.add(halo);
    });
  });
  glow.addHalo(heart, 1.15, 0xffc060, 0.46, 0.15);
  lights.add({ position: heart, color: 0xffcf80, intensity: 2, reach: 5, flicker: 0.08 });
}

const HULL = { length: 3.3, beam: 1.12, stations: 18, strakes: 7 };

/** Half width, keel and gunwale of the hull at `t`, from the stern (0) to the bow (1). */
function hullAt(t) {
  const taper = Math.max(0, 1 - Math.max(0, (t - 0.42) / 0.58) ** 2.3) * (0.76 + 0.24 * Math.min(1, t / 0.32));
  return {
    half: (HULL.beam / 2) * taper,
    keel: -0.5 + 0.34 * t ** 4 + 0.1 * (1 - t) ** 4,
    rail: 0.1 + 0.22 * t ** 3 + 0.17 * (1 - t) ** 3,
  };
}

/** A point on the hull. `girth` runs from the keel (0) up to the gunwales (-1 and 1). */
function hullPoint(t, girth) {
  const { half, keel, rail } = hullAt(t);
  const reach = Math.abs(girth);
  const angle = (reach * Math.PI) / 2;
  return [
    (t - 0.5) * HULL.length + 0.12 * reach ** 2 * t ** 4,
    keel + (rail - keel) * (1 - Math.cos(angle)) ** 0.8,
    Math.sign(girth) * half * Math.sin(angle) ** 0.7,
  ];
}

/** Planked hull: every strake shows one painted board. */
function hullGeometry() {
  const { stations, strakes, length } = HULL;
  const [position, uv] = [[], []];
  const quad = (a, b, c, d, [u0, u1], plank) => {
    const [v0, v1] = [(plank + 0.05) / 5, (plank + 0.95) / 5];
    position.push(...a, ...b, ...c, ...a, ...c, ...d);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  };
  for (let i = 0; i < stations; i++) {
    const [t0, t1] = [i / stations, (i + 1) / stations];
    const u = [t0 * length, t1 * length];
    for (let s = 0; s < strakes; s++) {
      const [g0, g1] = [s / strakes, (s + 1) / strakes];
      quad(hullPoint(t0, g0), hullPoint(t1, g0), hullPoint(t1, g1), hullPoint(t0, g1), u, s % 5);
      quad(hullPoint(t1, -g0), hullPoint(t0, -g0), hullPoint(t0, -g1), hullPoint(t1, -g1), [u[1], u[0]], s % 5);
    }
  }
  for (let s = 0; s < strakes; s++) {
    const [g0, g1] = [s / strakes, (s + 1) / strakes]; // transom
    quad(hullPoint(0, -g0), hullPoint(0, g0), hullPoint(0, g1), hullPoint(0, -g1), [0, 0.6], (s + 2) % 5);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** A small airship at its berth. `rot` turns the bow, which points along +x. */
export function buildSkiff({ world, kit, solid, glow }, spec) {
  const skiff = placeOn(world, new THREE.Group(), spec);
  skiff.position.y += 0.34;
  skiff.rotation.y = spec.rot ?? 0;
  skiff.userData.bob = { amount: 0.035, phase: 0.6 };
  const add = modeller(skiff);
  add(hullGeometry(), kit.planks, [0, 0, 0], { tint: 0xf2dcc2 });
  layDeck(add, kit);
  rigMast(add, kit);

  // Cabin, figurehead, side fins and the crystals that keep it afloat
  add(block(0.62, 0.34, 0.62, 5, 0.01), kit.planks, [-1.12, 0.06, 0], { tint: 0xd9b68e });
  add(block(0.74, 0.06, 0.74, 6, 0.01), kit.paint, [-1.12, 0.4, 0], { tint: 0x3f8f9c });
  add(new THREE.BoxGeometry(0.02, 0.13, 0.3), kit.glow, [-0.8, 0.25, 0], { tint: glowing(0xffd98a, 1.2) });
  const prow = roughen(new THREE.ConeGeometry(0.07, 0.42, 6), 0.008, 3);
  add(prow, kit.paint, [1.86, 0.36, 0], { turn: [0, 0, -1.15], tint: BRASS });
  const lifts = [-0.7, 0.62];
  for (const side of [-1, 1]) {
    add(finGeometry(), kit.paint, [-0.2, -0.1, side * 0.5], { turn: [side * 1.2, 0, 0], tint: 0xf6e2ba });
    for (const x of lifts) {
      const crystal = new THREE.OctahedronGeometry(0.12).scale(1, 1.3, 1);
      add(crystal, kit.glow, [x, -0.52 + hash2(x, 1) * 0.04, side * 0.2], { tint: glowing(0x74f2ff, 1.1) });
    }
  }
  solid.add(skiff);
  for (const x of lifts) {
    glow.addHalo(skiff.localToWorld(new THREE.Vector3(x, -0.56, 0)), 0.6, 0x5ee8ff, 0.24, 0.3);
  }
}

/** Boards across the deck and a rail that follows the curve of the hull. */
function layDeck(add, kit) {
  const { stations, length } = HULL;
  const step = length / stations;
  for (let i = 0; i < stations; i++) {
    const { half, rail } = hullAt((i + 0.5) / stations);
    const x = (i + 0.5) * step - length / 2;
    const plank = board(Math.max(0.05, half * 1.86), 0.03, step - 0.012, i);
    add(plank, kit.planks, [x, rail - 0.13, 0], { turn: [0, Math.PI / 2, 0] });
    if (i === stations - 1) continue;
    const next = hullAt((i + 1.5) / stations);
    for (const side of [-1, 1]) {
      const [dz, dy] = [side * (next.half - half), next.rail - rail];
      const spot = [x + step / 2, (rail + next.rail) / 2, (side * (half + next.half)) / 2];
      add(board(Math.hypot(step, dz) + 0.02, 0.07, 0.055, 2), kit.planks, spot, {
        turn: [0, -Math.atan2(dz, step), Math.atan2(dy, step)],
        order: 'YZX',
        tint: 0xb98f68,
      });
    }
  }
}

/** Mast with its stays, a furled sail and a pennant. */
function rigMast(add, kit) {
  add(new THREE.CylinderGeometry(0.03, 0.05, 1.75, 8), kit.planks, [0.18, 0.78, 0], { tint: SPAR });
  const yard = new THREE.CylinderGeometry(0.024, 0.024, 1.36, 6).rotateX(Math.PI / 2);
  add(yard, kit.planks, [0.2, 1.34, 0], { tint: SPAR });
  for (let i = 0; i < 9; i++) {
    const z = (i / 8 - 0.5) * 1.16;
    const bulge = 0.088 - Math.abs(i - 4) * 0.008;
    const fold = ellipsoid(bulge, bulge * 0.86, 0.098, 1);
    add(fold, kit.paint, [0.235, 1.265 - (i % 2) * 0.012, z], { tint: 0xfff3dc });
    const tie = new THREE.TorusGeometry(bulge * 0.98, 0.012, 4, 10);
    if (i % 2) add(tie, kit.paint, [0.235, 1.265, z], { tint: 0x9a7348 });
  }
  add(new THREE.SphereGeometry(0.045, 8, 6), kit.paint, [0.18, 1.69, 0], { tint: BRASS });
  for (const side of [1, -1]) add(pennantGeometry(side), kit.paint, [0.15, 1.56, 0], { tint: 0xd8483c });

  const up = new THREE.Vector3(0, 1, 0);
  for (const side of [-1, 1]) {
    for (const x of [-0.75, 1.05]) {
      const line = new THREE.Vector3(0.18 - x, 1.35, -side * 0.42);
      const rope = new THREE.CylinderGeometry(0.006, 0.006, line.length(), 3);
      const stay = add(rope, kit.paint, [(x + 0.18) / 2, 0.86, side * 0.21], { tint: 0x7a5f45 });
      stay.quaternion.setFromUnitVectors(up, line.normalize());
    }
  }
}

/** Tapering flag that streams toward the stern. `side` 1 or -1 is the way it faces. */
function pennantGeometry(side) {
  const geometry = new THREE.PlaneGeometry(0.5, 0.17, 6, 1);
  const { position, normal } = geometry.attributes;
  const wind = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const reach = position.getX(i) / 0.5 + 0.5;
    position.setXYZ(i, -reach * 0.5, position.getY(i) * (1 - reach * 0.8), side * 0.004);
    normal.setXYZ(i, 0, 0, side);
    wind[i] = side * reach * 0.09;
  }
  if (side === 1) geometry.index.array.reverse();
  geometry.setAttribute('wind', new THREE.BufferAttribute(wind, 1));
  return geometry;
}

function finGeometry() {
  const fin = new THREE.Shape();
  fin.moveTo(0, 0);
  fin.quadraticCurveTo(-0.2, 0.42, -0.72, 0.5);
  fin.quadraticCurveTo(-0.56, 0.2, -0.62, 0);
  const sail = new THREE.ExtrudeGeometry(fin, { depth: 0.03, bevelEnabled: false, curveSegments: 5 });
  return sail.translate(0, 0, -0.015);
}
