import * as THREE from 'three';
import { ivy, placeOn } from './plants.js';
import { block, ellipsoid, glowing, hash2, modeller, shadeVertices } from './shapes.js';

const GOLD = 0xe6b453;

export function buildStatue(context, spec) {
  const statue = placeOn(context.world, new THREE.Group(), spec);
  if (spec.kind === 'queen') carveQueen(statue, context);
  else carveEagle(statue, context);
  context.solid.add(statue);
}

/** Tapered feather with a rounded tip that grows from the origin along +y. */
function feather(length, width) {
  const outline = new THREE.Shape();
  outline.moveTo(-width * 0.3, 0);
  outline.lineTo(-width * 0.5, length * 0.66);
  outline.quadraticCurveTo(-width * 0.4, length * 0.96, 0, length);
  outline.quadraticCurveTo(width * 0.46, length * 0.9, width * 0.5, length * 0.6);
  outline.lineTo(width * 0.3, 0);
  const blade = new THREE.ExtrudeGeometry(outline, { depth: 0.03, bevelEnabled: false, curveSegments: 4 });
  return blade.translate(0, 0, -0.015);
}

/** The Haribon, the great eagle of the terraces, with raised wings and its crest of long feathers. */
function carveEagle(statue, { kit, theme }) {
  const add = modeller(statue);
  const stone = kit.carved;
  add(block(0.86, 0.14, 0.86, 1, 0.01), stone, [0, 0, 0]);
  add(new THREE.BoxGeometry(0.66, 0.36, 0.66), kit.masonry, [0, 0.31, 0]);
  add(block(0.78, 0.09, 0.78, 2, 0.01), stone, [0, 0.48, 0]);
  add(new THREE.BoxGeometry(0.3, 0.17, 0.02), kit.paint, [0, 0.31, 0.335], { tint: GOLD });
  add(ellipsoid(0.26, 0.16, 0.22, 1), kit.rock, [0, 0.62, 0]);

  const bird = new THREE.Group();
  bird.position.set(0, 0.72, 0);
  bird.rotation.y = 0.35;
  statue.add(bird);
  const sculpt = modeller(bird);
  sculpt(ellipsoid(0.19, 0.31, 0.2), stone, [0, 0.3, -0.02], { turn: [0.32, 0, 0] });
  sculpt(ellipsoid(0.13, 0.15, 0.13), stone, [0, 0.55, 0.09]);
  sculpt(ellipsoid(0.115, 0.12, 0.13), stone, [0, 0.69, 0.14]);
  sculpt(new THREE.ConeGeometry(0.05, 0.17, 6), kit.paint, [0, 0.665, 0.285], { turn: [1.95, 0, 0], tint: GOLD });
  for (let i = -3; i <= 3; i++) {
    const length = 0.24 - Math.abs(i) * 0.022;
    const turn = [-0.75 - Math.abs(i) * 0.06, 0, -i * 0.3];
    sculpt(feather(length, 0.07), stone, [i * 0.024, 0.72, 0.06], { turn, order: 'ZXY' });
  }
  for (const side of [-1, 1]) {
    carveWing(sculpt, stone, side);
    sculpt(new THREE.CylinderGeometry(0.05, 0.03, 0.16, 6), stone, [side * 0.09, 0.05, 0.05]);
    for (const toe of [-0.35, 0, 0.35]) {
      const claw = new THREE.ConeGeometry(0.022, 0.12, 5);
      sculpt(claw, kit.paint, [side * 0.09 + toe * 0.09, -0.02, 0.13], { turn: [1.8, toe, 0], tint: GOLD });
    }
  }
  for (const i of [-1, 0, 1]) {
    sculpt(feather(0.42, 0.15), stone, [i * 0.05, 0.16, -0.2], { turn: [Math.PI + 0.5, 0, i * 0.22] });
  }
  const vine = ivy(kit, theme, 4, 0.36);
  vine.position.set(-0.36, 0.54, 0.34);
  statue.add(vine);
}

/** The arm of a wing sweeps up and out. Long feathers hang from it, the outer ones point away from the body. */
function carveWing(sculpt, stone, side) {
  const arm = [[0.1, 0.5], [0.26, 0.7], [0.44, 0.84], [0.62, 0.9]];
  for (let i = 0; i < arm.length - 1; i++) {
    const [[x0, y0], [x1, y1]] = [arm[i], arm[i + 1]];
    const bone = new THREE.CapsuleGeometry(0.062 - i * 0.012, Math.hypot(x1 - x0, y1 - y0), 3, 7);
    const turn = [0, 0, side * (Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2)];
    sculpt(bone, stone, [(side * (x0 + x1)) / 2, (y0 + y1) / 2, -0.1], { turn });
  }
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const [x, y] = [0.12 + t * 0.52, 0.5 + 0.43 * Math.sin(t * 1.5)];
    const outward = 0.12 + t ** 1.6 * 1.25; // 0 hangs straight down
    const turn = [0.06, 0, side * (outward - Math.PI)];
    const length = 0.42 + Math.sin(t * 2.6) * 0.2;
    sculpt(feather(length, 0.115), stone, [side * x, y, -0.12 - i * 0.004], { turn });
    if (i % 2 === 0) sculpt(feather(length * 0.5, 0.12), stone, [side * x, y, -0.085], { turn });
  }
}

const ROBE = [
  // radius, height
  [0.36, 0], [0.35, 0.06], [0.28, 0.4], [0.2, 0.86], [0.165, 1.02],
  [0.2, 1.2], [0.215, 1.34], [0.17, 1.45], [0.06, 1.5],
];

/** A sunken queen of old: pleated robe, folded arm, a sceptre with a crescent moon and a spiked crown. */
function carveQueen(statue, { kit, theme, glow }) {
  const add = modeller(statue);
  const stone = kit.carved;
  const brass = { tint: GOLD };
  add(block(1.5, 0.16, 0.92, 1, 0.012), stone, [0, 0, 0]);
  add(new THREE.BoxGeometry(1.2, 0.3, 0.76), kit.masonry, [0, 0.31, 0]);
  add(block(1.32, 0.1, 0.84, 3, 0.012), stone, [0, 0.45, 0]);

  const robe = new THREE.LatheGeometry(ROBE.map(([r, y]) => new THREE.Vector2(r, y)), 44);
  const { position } = robe.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const angle = Math.atan2(z, x);
    const pleat = 1 + 0.075 * Math.cos(angle * 11 + Math.sin(y * 4) * 0.5) * Math.max(0, 1 - y / 1.05);
    position.setXYZ(i, x * pleat, y, z * pleat * 0.82);
  }
  robe.computeVertexNormals();
  add(robe, stone, [0, 0.54, 0]);
  const belt = new THREE.TorusGeometry(0.168, 0.024, 6, 20).rotateX(Math.PI / 2).scale(1, 1, 0.84);
  add(belt, kit.paint, [0, 1.56, 0], brass);

  add(new THREE.CylinderGeometry(0.052, 0.06, 0.12, 8), stone, [0, 2.07, 0]);
  add(ellipsoid(0.105, 0.135, 0.115), stone, [0, 2.21, 0.01]);
  add(ellipsoid(0.13, 0.17, 0.11), stone, [0, 2.2, -0.055]); // hair
  add(ellipsoid(0.1, 0.3, 0.06), stone, [0, 1.98, -0.13]);
  add(new THREE.CylinderGeometry(0.125, 0.115, 0.06, 12, 1, true), kit.paint, [0, 2.33, -0.02], brass);
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2 + Math.PI / 2;
    const height = i === 0 ? 0.2 : 0.12;
    const spot = [Math.cos(angle) * 0.12, 2.35 + height / 2, Math.sin(angle) * 0.12 - 0.02];
    add(new THREE.ConeGeometry(0.026, height, 4), kit.paint, spot, brass);
  }

  const limb = (radius, length) => new THREE.CapsuleGeometry(radius, length, 3, 8);
  add(limb(0.062, 0.26), stone, [0.24, 1.75, 0.04], { turn: [-0.25, 0, 0.42] });
  add(limb(0.05, 0.22), stone, [0.32, 1.66, 0.17], { turn: [-1.25, 0, -0.1] });
  add(limb(0.062, 0.24), stone, [-0.23, 1.74, 0.03], { turn: [-0.2, 0, -0.36] });
  add(limb(0.05, 0.2), stone, [-0.17, 1.62, 0.17], { turn: [-0.9, 0, 1.0] });
  add(new THREE.CylinderGeometry(0.02, 0.026, 1.72, 7), kit.paint, [0.34, 1.36, 0.28], { tint: 0xc79a4a });
  const moon = [0.34, 2.34, 0.28];
  const crescent = new THREE.TorusGeometry(0.12, 0.026, 6, 18, Math.PI * 1.35).rotateZ(-0.85);
  add(crescent, kit.paint, moon, brass);
  add(ellipsoid(0.055, 0.055, 0.055), kit.glow, moon, { tint: glowing(theme.lantern.light, 1.4) });
  statue.updateMatrixWorld(true);
  glow.addHalo(statue.localToWorld(new THREE.Vector3(...moon)), 0.5, theme.lantern.light, 0.4, 0.2);

  [[-0.52, 0.55, 0.36, 0.44], [0.6, 0.55, 0.3, 0.36], [0.17, 1.98, -0.02, 0.4]].forEach(([x, y, z, length], i) => {
    const vine = ivy(kit, theme, i + 11, length);
    vine.position.set(x, y, z);
    statue.add(vine);
  });
}

const SHELL = { pale: [1.12, 0.98, 0.9], blush: [1.05, 0.62, 0.58], deep: [0.62, 0.42, 0.56] };
const mix = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);

/** One rib of a scallop: dark at the hinge, pale at the rim, with fine growth rings. */
function shellRib(length) {
  const rib = new THREE.ConeGeometry(0.2, length, 7, 6);
  rib.rotateX(Math.PI).translate(0, length / 2, 0).scale(1, 1, 0.42);
  return shadeVertices(rib, (_x, y, z) => {
    const reach = y / length;
    const { deep, blush, pale } = SHELL;
    const color = reach < 0.55 ? mix(deep, blush, reach / 0.55) : mix(blush, pale, (reach - 0.55) / 0.45);
    const ring = Math.sin(reach * 17) * 0.5 + 0.5;
    return color.map((c) => c * (0.88 + ring * 0.16 + z * 0.5));
  });
}

/** The Drowned Throne: a giant scallop behind a marble seat, two tiles wide. */
export function buildThrone({ world, kit, solid, glow, lights }, spec) {
  const throne = placeOn(world, new THREE.Group(), spec);
  const add = modeller(throne);
  add(block(1.86, 0.12, 0.94, 1, 0.012), kit.carved, [0, 0, 0]);
  add(block(1.36, 0.12, 0.76, 2, 0.012), kit.carved, [0, 0.12, -0.06]);
  add(block(0.7, 0.3, 0.5, 3, 0.01), kit.carved, [0, 0.24, -0.02]);
  add(block(0.6, 0.07, 0.46, 4, 0.01), kit.paint, [0, 0.54, 0], { tint: 0xa23a58 });
  for (const side of [-1, 1]) {
    add(block(0.15, 0.56, 0.52, 5 + side, 0.01), kit.carved, [side * 0.43, 0.24, -0.02]);
    const scroll = new THREE.CylinderGeometry(0.095, 0.095, 0.17, 10).rotateZ(Math.PI / 2);
    add(scroll, kit.paint, [side * 0.43, 0.82, 0.2], { tint: GOLD });
    add(ellipsoid(0.075, 0.075, 0.075), kit.glow, [side * 0.43, 0.96, 0.18], { tint: glowing(0xd9fff4, 1.15) });
  }

  const ribs = 11;
  for (let i = 0; i < ribs; i++) {
    const t = i / (ribs - 1);
    const angle = (t - 0.5) * 2.5;
    const [right, up] = [Math.sin(angle), Math.cos(angle)];
    const length = 1.52 - Math.abs(t - 0.5) * 0.66;
    const root = [right * 0.1, 0.44, -0.31 - Math.abs(t - 0.5) * 0.04];
    add(shellRib(length), kit.paint, root, { turn: [-0.12, 0, -angle] });
    const tip = [right * (length + 0.1), 0.44 + up * length, -0.31 - up * length * 0.12];
    add(ellipsoid(0.115, 0.1, 0.07, 1), kit.paint, tip, { tint: GOLD });
  }
  add(ellipsoid(0.13, 0.13, 0.13), kit.glow, [0, 1.93, -0.36], { tint: glowing(0xe4fff8, 1.3) });
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1;
    const height = 0.22 + hash2(i, 3) * 0.3;
    const branch = new THREE.CylinderGeometry(0.018, 0.042, height, 5).translate(0, height / 2, 0);
    add(branch, kit.paint, [side * (0.72 + hash2(i, 5) * 0.16), 0.1, -0.24 + hash2(i, 7) * 0.5], {
      turn: [(hash2(i, 8) - 0.5) * 0.9, 0, (hash2(i, 9) - 0.5) * 0.9],
      tint: i % 3 ? 0xe06a72 : 0xf2a06a,
    });
  }
  solid.add(throne);
  const pearl = throne.position.clone();
  pearl.y += 1.93;
  pearl.z -= 0.3;
  glow.addHalo(pearl, 1.1, 0x9ff5e6, 0.4, 0.2);
  const position = pearl.clone().setZ(pearl.z + 0.5); // in front of the shell
  lights.add({ position, color: 0x8ff0e0, intensity: 1.9, reach: 5, flicker: 0.12 });
}
