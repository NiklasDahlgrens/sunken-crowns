import * as THREE from 'three';
import { glowing, hash2, modeller, part, shadeVertices } from './shapes.js';

const palette = (hexes) => hexes.map((hex) => new THREE.Color(hex));

/** Foliage colour between shade (0) and sunlight (1), as [r, g, b]. */
function leafColor([dark, mid, light], sun) {
  const t = THREE.MathUtils.clamp(sun, 0, 1);
  return (t < 0.5 ? dark.clone().lerp(mid, t * 2) : mid.clone().lerp(light, t * 2 - 1)).toArray();
}

/** Puts a group on a tile. `ox` and `oz` shift it inside the tile. */
export function placeOn(world, group, { gx, gz, h, ox = 0, oz = 0 }) {
  group.position.copy(world.gridToWorld(gx, gz, h));
  group.position.x += ox;
  group.position.z += oz;
  return group;
}

/** Uneven ball of leaves, radius 1. It keeps the smooth normals of the ball, so only the outline is ragged. */
function leafBall(seed, detail) {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const { position, normal } = geometry.attributes;
  normal.copy(position);
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const key = Math.round(x * 23) * 5 + Math.round(y * 29) * 3 + Math.round(z * 31);
    const reach = 0.93 + hash2(key, seed) * 0.17;
    position.setXYZ(i, x * reach, y * reach * 0.84, z * reach);
  }
  return geometry;
}

const leafBalls = new Map();

/** One of a few ready-made balls; they are placed so often that nobody can tell. */
function getLeafBall(seed, detail) {
  const key = `${Math.floor(hash2(seed, detail) * 6)}/${detail}`;
  if (!leafBalls.has(key)) leafBalls.set(key, leafBall(leafBalls.size, detail));
  return leafBalls.get(key);
}

/** Bends the normals of a ball at `offset` toward those of the crown around it, so that the crown reads as one. */
function roundOff(ball, [ox, oy, oz]) {
  const { position, normal } = ball.attributes;
  const [own, whole] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < normal.count; i++) {
    own.fromBufferAttribute(normal, i);
    whole.fromBufferAttribute(position, i).add({ x: ox, y: oy, z: oz }).normalize();
    own.lerp(whole, 0.55).normalize();
    normal.setXYZ(i, own.x, own.y, own.z);
  }
  return ball;
}

/** Bark: the painted planks run up the trunk instead of around it. */
function trunkGeometry(topRadius, footRadius, height, seed) {
  const geometry = new THREE.CylinderGeometry(topRadius, footRadius, height, 8, 4);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const t = position.getY(i) / height + 0.5;
    const flare = 1 + Math.max(0, 0.22 - t) * 2.4 * (0.7 + hash2(Math.round(uv.getX(i) * 8) % 8, seed) * 0.6);
    position.setX(i, position.getX(i) * flare + Math.sin(t * 3 + seed) * footRadius * 0.14);
    position.setZ(i, position.getZ(i) * flare);
    uv.setXY(i, uv.getY(i) * 0.7, uv.getX(i) * 2);
  }
  geometry.computeVertexNormals();
  return geometry.translate(0, height / 2, 0);
}

const OAK_CROWN = [
  // x, y, z, radius, light 0..1
  [0, 0.86, 0, 0.44, 0.12],
  [-0.25, 0.82, 0.15, 0.32, 0.34],
  [0.25, 0.84, -0.1, 0.33, 0.36],
  [0.12, 0.8, 0.26, 0.26, 0.3],
  [0.04, 1.12, 0.04, 0.34, 0.8],
  [-0.15, 1.05, -0.14, 0.27, 0.72],
  [0.2, 1.03, 0.14, 0.2, 0.62],
];
const LEAF_TUFTS = 13;

export function buildOak({ world, kit, theme, solid }, spec, index) {
  const { s = 1, gx, gz } = spec;
  const seed = gx * 7 + gz * 3 + index;
  const colors = palette(theme.oak);
  const tree = placeOn(world, new THREE.Group(), spec);
  tree.userData.sway = { amount: 0.016, phase: seed * 1.7 };

  const add = modeller(tree);
  const bark = { tint: theme.wood.bark };
  add(trunkGeometry(0.075 * s, 0.13 * s, 0.76 * s, seed), kit.planks, [0, 0, 0], bark);
  for (const [x, z, lean] of [[-0.02, 0.05, 0.7], [0.022, -0.03, -0.65]]) {
    const branch = trunkGeometry(0.028 * s, 0.05 * s, 0.36 * s, seed + 1);
    add(branch, kit.planks, [x * s, 0.44 * s, z * s], { ...bark, turn: [0, 0, lean] });
  }

  const addLeaves = (x, y, z, radius, light, detail) => {
    const ball = getLeafBall(seed + x * 10, detail).clone();
    roundOff(ball, [x / radius, (y - 0.8) / radius, z / radius]);
    shadeVertices(ball, (px, py, pz, ny) => leafColor(colors, light + ny * 0.3));
    add(ball, kit.leaves, [x * s, y * s, z * s]).scale.setScalar(radius * s);
  };
  OAK_CROWN.forEach(([x, y, z, radius, light]) => addLeaves(x, y, z, radius, light, 2));
  // Small tufts break the round outline of the crown.
  for (let i = 0; i < LEAF_TUFTS; i++) {
    const angle = i * 2.4 + seed;
    const height = 0.62 + (i / LEAF_TUFTS) * 0.72;
    const reach = 0.47 * Math.sqrt(Math.max(0.05, 1 - ((height - 0.9) / 0.52) ** 2));
    const radius = 0.09 + hash2(i, seed) * 0.07;
    addLeaves(Math.cos(angle) * reach, height, Math.sin(angle) * reach, radius, (height - 0.55) * 0.95, 1);
  }
  solid.add(tree);
}

export function buildPine({ world, kit, theme, solid }, spec, index) {
  const { s = 1, gx, gz } = spec;
  const seed = gx * 5 + gz * 11 + index;
  const colors = palette(theme.pine);
  const tree = placeOn(world, new THREE.Group(), spec);
  tree.userData.sway = { amount: 0.014, phase: seed * 2.3 };
  tree.add(part(trunkGeometry(0.035 * s, 0.085 * s, 0.9 * s, seed), kit.planks, theme.wood.bark));

  const tiers = 5;
  for (let tier = 0; tier < tiers; tier++) {
    const t = tier / (tiers - 1);
    const radius = (0.42 - t * 0.26) * s;
    const height = (0.42 - t * 0.06) * s;
    const boughs = 9;
    const geometry = new THREE.ConeGeometry(radius, height, boughs * 2, 2);
    const { position } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      const reach = Math.hypot(x, z) / radius;
      const bough = Math.round((Math.atan2(z, x) / Math.PI) * boughs);
      const tip = bough % 2 === 0 ? 1.12 + hash2(bough, seed + tier) * 0.16 : 0.8;
      if (reach > 0.2) position.setXYZ(i, x * tip, y - reach * reach * (tip - 0.8) * 0.2 * s, z * tip);
    }
    geometry.computeVertexNormals();
    shadeVertices(geometry, (x, _y, z) => leafColor(colors, 0.1 + t * 0.35 + (Math.hypot(x, z) / radius) * 0.42));
    const skirt = part(geometry, kit.leaves);
    skirt.position.y = (0.36 + tier * 0.235) * s + height / 2;
    skirt.rotation.y = seed + tier * 0.7;
    tree.add(skirt);
  }
  solid.add(tree);
}

/** Lights thin leaves like the ground they grow from. */
function faceUp(geometry) {
  const { normal } = geometry.attributes;
  for (let i = 0; i < normal.count; i++) normal.setXYZ(i, 0, 1, 0);
  return geometry;
}

/** Flowers and tufts of grass along the open rims of a meadow, away from where units stand. */
export function plantMeadow({ world, terrain, kit, theme, soft }) {
  const blades = palette(theme.grass.blades);
  terrain.forEachCell((cell) => {
    if (cell.t !== 'grass') return;
    const { gx, gz } = cell;
    const seed = gx * 17 + gz * 5;
    const isRim = !world.getCell(gx - 1, gz) || !world.getCell(gx + 1, gz) || !world.getCell(gx, gz + 1);
    if (isRim && !cell.blocked && (gx + gz) % 3 === 0) {
      for (let i = 0; i < 3; i++) {
        const color = theme.flowers[(gx + i) % theme.flowers.length];
        const spot = { ...cell, ox: -0.25 + i * 0.1, oz: 0.26 - (i % 2) * 0.07 };
        soft.add(placeOn(world, flower(kit, color, blades[1], seed + i), spot));
      }
    }
    for (let i = 0; i < 3; i++) {
      const [cornerX, cornerZ] = [hash2(seed, i) > 0.5 ? 1 : -1, hash2(seed, i + 9) > 0.5 ? 1 : -1];
      const ox = cornerX * (0.36 + hash2(i, seed) * 0.1);
      const oz = cornerZ * (0.36 + hash2(seed, i + 3) * 0.1);
      soft.add(placeOn(world, tuft(kit, blades, seed + i * 3), { ...cell, ox, oz }));
    }
  });
}

function flower(kit, color, stemColor, seed) {
  const group = new THREE.Group();
  group.userData.sway = { amount: 0.05, phase: seed };
  const add = modeller(group);
  const height = 0.075 + hash2(seed, 4) * 0.05;
  const petals = faceUp(new THREE.ConeGeometry(0.046, 0.024, 5).rotateX(Math.PI));
  add(new THREE.CylinderGeometry(0.006, 0.008, height, 3), kit.paint, [0, height / 2, 0], { tint: stemColor });
  add(petals, kit.paint, [0, height, 0], { tint: glowing(color, 1.15) });
  const heart = new THREE.IcosahedronGeometry(0.014, 0);
  add(heart, kit.paint, [0, height + 0.012, 0], { tint: glowing(0xffc93c, 1.4) });
  return group;
}

function tuft(kit, [light, dark], seed) {
  const group = new THREE.Group();
  group.userData.sway = { amount: 0.09, phase: seed * 0.7 };
  for (let i = 0; i < 5; i++) {
    const height = 0.07 + hash2(seed, i) * 0.07;
    const blade = part(faceUp(new THREE.ConeGeometry(0.012, height, 3).translate(0, height / 2, 0)), kit.paint);
    shadeVertices(blade.geometry, (x, y) => dark.clone().lerp(light, 0.25 + (0.75 * y) / height).toArray());
    blade.position.set((hash2(i, seed) - 0.5) * 0.09, 0, (hash2(i, seed + 2) - 0.5) * 0.09);
    blade.rotation.set((hash2(seed, i + 4) - 0.5) * 0.9, 0, (hash2(seed, i + 6) - 0.5) * 0.9);
    group.add(blade);
  }
  return group;
}

const ivyLeaves = new WeakMap();

/** Two small clumps of leaves in the colours of a theme, shared by all its vines. */
function getIvyLeaves(theme) {
  if (!ivyLeaves.has(theme)) {
    const colors = palette(theme.oak);
    const shade = (x, y, z, ny) => leafColor(colors, 0.35 + ny * 0.3);
    ivyLeaves.set(theme, [3, 8].map((seed) => shadeVertices(leafBall(seed, 0), shade)));
  }
  return ivyLeaves.get(theme);
}

/** Ivy that spills over the top of old stonework. */
export function ivy(kit, theme, seed, length) {
  const group = new THREE.Group();
  group.userData.sway = { amount: 0.004, phase: seed };
  const add = modeller(group);
  const leaves = getIvyLeaves(theme);
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const [x, z] = [(hash2(i, seed + 1) - 0.5) * 0.12, (hash2(i, seed + 2) - 0.5) * 0.2 * (1 - t * 0.6)];
    const look = { turn: [0, i * 2.4, 0], tint: glowing(0xffffff, 1.05 - t * 0.35) };
    const clump = add(leaves[i % leaves.length], kit.leaves, [x, -t * length, z], look);
    clump.scale.setScalar(0.05 + hash2(i, seed) * 0.05);
  }
  return group;
}

