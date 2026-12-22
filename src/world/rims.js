import * as THREE from 'three';
import { growShard } from './crystals.js';
import { ivy } from './plants.js';
import { hash2, modeller, part, shadeVertices } from './shapes.js';
import { BASE_Y } from './terrain.js';

// Ornaments on the outer walls of an island, where they never get in the way of a unit. `rim` in themes.js lists
// the kinds with the share of the wall faces they cover.

const FACES = [
  { dx: 1, dz: 0, turn: Math.PI / 2 },
  { dx: -1, dz: 0, turn: -Math.PI / 2 },
  { dx: 0, dz: 1, turn: 0 },
  { dx: 0, dz: -1, turn: Math.PI },
];

/** Each hangs something on a wall that faces +z; y = 0 is the edge of the tile, `foot` the end of the wall. */
const ORNAMENTS = {
  vines(group, { kit, theme, seed, foot }) {
    const strands = 1 + Math.floor(hash2(seed, 3) * 2.4);
    for (let i = 0; i < strands; i++) {
      const vine = ivy(kit, theme, seed + i * 5, Math.min(-foot, 0.35 + hash2(seed, i + 4) * 0.9));
      vine.position.set((i - (strands - 1) / 2) * 0.19, -0.02, 0.04);
      group.add(vine);
    }
  },

  roots(group, { kit, theme, seed }) {
    for (let i = 0; i < 4; i++) {
      const length = 0.3 + hash2(seed, i) * 0.7;
      const root = new THREE.CylinderGeometry(0.028, 0.006, length, 5, 4).translate(0, -length / 2, 0);
      const { position } = root.attributes;
      for (let v = 0; v < position.count; v++) {
        position.setX(v, position.getX(v) + Math.sin(position.getY(v) * 7 + seed + i) * 0.045);
      }
      const mesh = part(root, kit.planks, theme.wood.bark);
      mesh.position.set((i - 1.5) * 0.13, -0.14, 0.035);
      mesh.rotation.z = (hash2(seed, i + 7) - 0.5) * 0.5;
      group.add(mesh);
    }
  },

  buoys(group, { kit, seed }) {
    const add = modeller(group);
    const count = 1 + Math.floor(hash2(seed, 2) * 2);
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * 0.34;
      const drop = 0.3 + hash2(seed, i + 3) * 0.2;
      add(new THREE.CylinderGeometry(0.012, 0.012, drop, 4), kit.paint, [x, -drop / 2, 0.045], { tint: 0xcaa06a });
      const paint = i % 2 ? [0.3, 0.62, 0.68] : [1.05, 0.3, 0.2];
      const buoy = new THREE.SphereGeometry(0.105, 10, 8).scale(1, 1.25, 0.9);
      shadeVertices(buoy, (_x, y) => (Math.abs(y) < 0.045 ? [1.25, 1.2, 1.1] : paint)); // a white belt
      add(buoy, kit.paint, [x, -drop - 0.1, 0.09]);
    }
  },

  corals(group, { kit, theme, seed, foot }) {
    const colors = [theme.oak[1], theme.oak[2], theme.flowers[1], 0xb06ad0];
    const color = new THREE.Color(colors[Math.floor(hash2(seed, 1) * colors.length)]).multiplyScalar(1.3);
    const y = Math.max(foot, -0.35 - hash2(seed, 2) * 0.5);
    for (let i = 0; i < 9; i++) {
      const spread = (i / 8 - 0.5) * 2.3;
      const length = 0.2 + (1 - Math.abs(spread) / 1.5) * 0.24 * (0.7 + hash2(seed, i) * 0.6);
      const twig = new THREE.CylinderGeometry(0.02, 0.036, length, 5).translate(0, length / 2, 0);
      const branch = part(twig, kit.paint, color);
      branch.position.set(0, y, 0.02);
      branch.rotation.set(0.5 + (hash2(i, seed) - 0.5) * 0.5, 0, -spread, 'ZXY');
      const tip = part(new THREE.IcosahedronGeometry(0.032, 1), kit.paint, color);
      tip.position.set(0, length, 0);
      branch.add(tip);
      group.add(branch);
    }
  },

  kelp(group, { kit, theme, seed, foot }) {
    group.userData.sway = { amount: 0.05, phase: seed };
    const [dark, , light] = theme.pine.map((hex) => new THREE.Color(hex));
    for (let i = 0; i < 4; i++) {
      const length = Math.min(-foot, 0.6 + hash2(seed, i) * 0.8);
      const strand = new THREE.PlaneGeometry(0.1, length, 1, 8).translate(0, length / 2, 0);
      const { position } = strand.attributes;
      for (let v = 0; v < position.count; v++) {
        const y = position.getY(v);
        const taper = Math.sin(Math.min(1, 1.12 - y / length) * 1.8);
        position.setX(v, position.getX(v) * taper + Math.sin(y * 8 + i * 2) * 0.05);
        position.setZ(v, Math.cos(y * 6 + i) * 0.03);
      }
      strand.computeVertexNormals();
      shadeVertices(strand, (x, y) => dark.clone().lerp(light, y / length).multiplyScalar(1.3).toArray());
      const mesh = part(strand, kit.leaves);
      mesh.position.set((i - 1.5) * 0.12, foot, 0.08);
      group.add(mesh);
    }
  },

  geodes(group, { kit, theme, seed, foot, glow, world }) {
    const color = theme.geode;
    for (let i = 0; i < 5; i++) {
      const length = 0.26 + hash2(seed, i) * 0.4;
      const crystal = part(growShard(0.06 + hash2(i, seed) * 0.04, length, color), kit.glow);
      crystal.position.set((i - 2) * 0.09, foot - 0.16 - hash2(seed, i + 3) * 0.12, 0.06);
      crystal.rotation.set(1.15 + (hash2(seed, i + 5) - 0.5) * 0.8, 0, -(i - 2) * 0.3, 'ZXY');
      group.add(crystal);
    }
    world.root.updateMatrixWorld();
    group.updateMatrixWorld();
    glow.addHalo(group.localToWorld(new THREE.Vector3(0, foot - 0.12, 0.3)), 0.7, color, 0.26, 0.2);
  },
};

export function dressRims(context) {
  const { terrain, world, theme, solid } = context;
  terrain.forEachCell(({ gx, gz }) => {
    const { kind, top } = terrain.columnAt(gx, gz);
    if (kind === 'sky' || kind === 'water') return;
    for (const { dx, dz, turn } of FACES) {
      if (world.getCell(gx + dx, gz + dz)) continue;
      const seed = gx * 23 + gz * 41 + dx * 7 + dz * 3;
      let draw = hash2(seed, 17);
      const pick = theme.rim.find(({ share }) => (draw -= share) < 0);
      if (!pick) continue;
      const group = new THREE.Group();
      const along = (hash2(seed, 19) - 0.5) * 0.4;
      group.position.copy(world.gridToWorld(gx, gz));
      group.position.x += dx * 0.5 + dz * along;
      group.position.z += dz * 0.5 - dx * along;
      group.position.y = top;
      group.rotation.y = turn;
      ORNAMENTS[pick.kind](group, { ...context, seed, foot: BASE_Y - top });
      solid.add(group);
    }
  });
}
