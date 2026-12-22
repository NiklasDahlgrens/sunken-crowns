import * as THREE from 'three';
import { ivy, placeOn } from './plants.js';
import { block, hash2, insideOut, modeller, part } from './shapes.js';
import { HEIGHT_STEP } from './terrain.js';

// Ruined walls, archways and columns.

const QUARTER = Math.PI / 2;

/** Uneven capstones along the longer side of a wall. */
function addCoping(group, kit, { length, depth, y, seed, alongX }) {
  const count = Math.max(1, Math.round(length / 0.32));
  for (let i = 0; i < count; i++) {
    const width = length / count;
    const height = 0.07 + hash2(seed, i) * 0.035;
    const stone = part(block(width - 0.012, height, depth, seed + i * 3, 0.01), kit.carved);
    const offset = (i + 0.5) * width - length / 2;
    stone.position.set(alongX ? offset : 0, y, alongX ? 0 : offset);
    stone.rotation.y = alongX ? 0 : QUARTER;
    group.add(stone);
  }
}

export function buildWall({ world, kit, solid }, [gx, gz, h, ox, oz, sx, sy, sz], index) {
  const wall = placeOn(world, new THREE.Group(), { gx, gz, h, ox, oz });
  wall.add(part(new THREE.BoxGeometry(sx, sy, sz).translate(0, sy / 2, 0), kit.masonry));
  const alongX = sx >= sz;
  const [length, depth] = alongX ? [sx + 0.04, sz + 0.05] : [sz + 0.04, sx + 0.05];
  addCoping(wall, kit, { length, depth, y: sy, seed: index * 11 + gx, alongX });
  solid.add(wall);
}

/** Wedge stones that ring an arch in the x-y plane, centred on z = 0. */
function addVoussoirs(group, kit, { x, y, radius, depth, count, seed }) {
  for (let i = 0; i < count; i++) {
    const angle = ((i + 0.5) / count) * Math.PI;
    const isKey = i === (count - 1) / 2;
    const height = isKey ? 0.13 : 0.09;
    const width = ((radius + height / 2) * Math.PI) / count - 0.01;
    const stone = part(block(width, height, depth + (isKey ? 0.04 : 0), seed + i, 0.007), kit.carved);
    stone.position.set(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, 0);
    stone.rotation.z = angle - QUARTER;
    group.add(stone);
  }
}

/** Crumbling top of a twin arch, from its left foot to its right foot. */
const RUIN_OUTLINE = [
  [-0.95, 1.55], [-0.68, 1.72], [-0.18, 1.78], [0.28, 1.72], [0.58, 1.62], [0.95, 1.38], [0.95, 0],
];

/** Two open arches in a crumbling wall, two tiles wide. It runs along the axis on which it sits between tiles. */
export function buildTwinArch({ world, kit, theme, solid }, spec, index) {
  const alongX = !Number.isInteger(spec.gx);
  const ruin = placeOn(world, new THREE.Group(), { ...spec, ...(alongX ? { oz: -0.12 } : { ox: -0.12 }) });
  ruin.rotation.y = alongX ? 0 : QUARTER;

  const wall = new THREE.Shape();
  wall.moveTo(-0.95, 0);
  for (const [x, y] of RUIN_OUTLINE) wall.lineTo(x, y);
  const openings = [{ x: -0.44, y: 0.82 }, { x: 0.44, y: 0.78 }];
  for (const { x, y } of openings) {
    const hole = new THREE.Path();
    hole.moveTo(x - 0.28, 0);
    hole.lineTo(x - 0.28, y);
    hole.absarc(x, y, 0.28, Math.PI, 0, true);
    hole.lineTo(x + 0.28, 0);
    wall.holes.push(hole);
  }
  const bevel = { bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 1 };
  ruin.add(part(new THREE.ExtrudeGeometry(wall, { depth: 0.34, ...bevel }).translate(0, 0, -0.17), kit.masonry));
  openings.forEach(({ x, y }, i) => {
    addVoussoirs(ruin, kit, { x, y, radius: 0.29, depth: 0.44, count: 7, seed: index + i * 9 });
  });

  const caps = [[-0.8, 1.66, 0.52], [-0.42, 1.77, 0.03], [-0.02, 1.78, -0.05], [0.4, 1.69, -0.24]];
  caps.forEach(([x, y, tilt], i) => {
    const cap = part(block(0.36, 0.11 + hash2(i, 3) * 0.05, 0.46, i + 40), kit.carved);
    cap.position.set(x, y - 0.02, 0);
    cap.rotation.z = tilt;
    ruin.add(cap);
  });
  for (const [x, y, z, length] of [[0.82, 1.52, 0.16, 0.62], [-0.72, 1.74, -0.1, 0.4], [0.1, 1.76, 0.2, 0.34]]) {
    const vine = ivy(kit, theme, x * 10 + index, length);
    vine.position.set(x, y, z);
    ruin.add(vine);
  }
  solid.add(ruin);
}

/** Vault, spandrels and parapets of a stone bridge. The bridge crosses the river, so it faces along the water. */
export function buildBridgeArch({ world, terrain, kit, solid }, { gx, gz, h, span = 1 }, index) {
  const [column, row] = [Math.floor(gx), Math.floor(gz)];
  const riverAlongZ = !world.isWalkable(column, row - 1) && !world.isWalkable(column, row + 1);
  const deckY = h * HEIGHT_STEP;
  const bridge = new THREE.Group();
  bridge.position.copy(world.gridToWorld(gx, gz, 0));
  bridge.rotation.y = riverAlongZ ? 0 : QUARTER;

  const waterY = terrain.waterLevelAt(column, row) ?? 0;
  const radius = 0.38;
  const springY = Math.max(waterY - 0.1, deckY - radius - 0.46);
  const foot = Math.min(0, springY);
  const profile = new THREE.Shape();
  profile.moveTo(-0.62, foot);
  profile.lineTo(-0.62, deckY + 0.18);
  profile.quadraticCurveTo(0, deckY + 0.34, 0.62, deckY + 0.18);
  profile.lineTo(0.62, foot);
  profile.lineTo(radius, foot);
  profile.absarc(0, springY, radius, 0, Math.PI, false);
  profile.lineTo(-radius, foot);
  const bevel = { bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 };
  const side = new THREE.ExtrudeGeometry(profile, { depth: 0.18, ...bevel }).translate(0, 0, -0.09);

  const reach = span / 2 - 0.07;
  for (const z of [-reach, reach]) {
    const parapet = new THREE.Group();
    parapet.position.z = z;
    parapet.add(part(side, kit.masonry));
    const seed = index * 5 + z * 10;
    addVoussoirs(parapet, kit, { x: 0, y: springY, radius: radius + 0.02, depth: 0.25, count: 9, seed });
    const stones = 5;
    for (let i = 0; i < stones; i++) {
      const t = (i + 0.5) / stones;
      const stone = part(block(0.24, 0.06, 0.27, i + index * 7 + 70, 0.008), kit.carved);
      stone.position.set((t - 0.5) * 1.24, deckY + 0.18 + t * (1 - t) * 0.32, 0);
      stone.rotation.z = Math.atan((1 - 2 * t) * 0.32 * 0.8);
      parapet.add(stone);
    }
    bridge.add(parapet);
  }
  const vault = new THREE.CylinderGeometry(radius, radius, span - 0.1, 12, 1, true, QUARTER, Math.PI);
  vault.rotateX(QUARTER).translate(0, springY, 0);
  bridge.add(part(insideOut(vault), kit.masonry, 0xb8b0a8));
  solid.add(bridge);
}

/** Shaft of a column with shallow flutes; `ragged` breaks its upper edge. */
function flutedShaft(radius, height, { ragged = 0, seed = 0 } = {}) {
  const [flutes, cuts] = [10, 4];
  const geometry = new THREE.CylinderGeometry(radius * 0.86, radius, height, flutes * cuts, 3).toNonIndexed();
  const { position } = geometry.attributes;
  const breakAt = (angle) => hash2(Math.round(Math.cos(angle) * 2.2) + seed, Math.round(Math.sin(angle) * 2.2));
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const angle = Math.atan2(z, x);
    const reach = 1 - 0.09 * Math.abs(Math.sin((angle * flutes) / 2)) ** 0.7;
    const isTop = y > height / 2 - 0.001;
    position.setXYZ(i, x * reach, isTop ? y - ragged * breakAt(angle) : y, z * reach);
  }
  geometry.computeVertexNormals();
  return geometry.translate(0, height / 2, 0);
}

export function buildPillar({ world, kit, theme, solid }, spec, index) {
  const { s = 1, broken = false } = spec;
  const pillar = placeOn(world, new THREE.Group(), spec);
  pillar.scale.setScalar(s);
  const seed = spec.gx * 7 + spec.gz * 3 + index;
  pillar.rotation.y = broken ? (hash2(seed, 1) - 0.5) * 0.3 : 0;

  const add = modeller(pillar);
  const height = broken ? 0.62 + hash2(seed, 2) * 0.3 : 1.42;
  add(block(0.76, 0.13, 0.76, seed, 0.01), kit.carved, [0, 0, 0]);
  add(new THREE.CylinderGeometry(0.29, 0.33, 0.07, 20), kit.carved, [0, 0.165, 0]);
  add(flutedShaft(0.25, height, { ragged: broken ? 0.34 : 0, seed }), kit.carved, [0, 0.2, 0]);
  if (broken) {
    const drum = flutedShaft(0.22, 0.36, { ragged: 0.12, seed: seed + 5 });
    add(drum, kit.carved, [0.14, 0.2, 0.3], { turn: [Math.PI / 2, 0, 0.9], order: 'YXZ' });
  } else {
    add(new THREE.CylinderGeometry(0.31, 0.22, 0.12, 20), kit.carved, [0, 1.66, 0]);
    add(block(0.68, 0.11, 0.68, seed + 1, 0.008), kit.carved, [0, 1.72, 0]);
  }
  const vine = ivy(kit, theme, seed, 0.42);
  vine.position.set(0.17, broken ? height * 0.9 : 1.62, 0.15);
  pillar.add(vine);
  solid.add(pillar);
}
