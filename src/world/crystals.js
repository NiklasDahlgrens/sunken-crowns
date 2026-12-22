import * as THREE from 'three';
import { placeOn } from './plants.js';
import { block, glowing, hash2, part, roughen } from './shapes.js';

const SKY_ANCHOR = 0x6ef8ff;

/** Colours every face by the way it looks, as if light came from inside: deep at the foot, bright at the tips. */
function paintFacets(geometry, hex) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeVertexNormals();
  flat.computeBoundingBox();
  const { min, max } = flat.boundingBox;
  const { position, normal } = flat.attributes;
  const colors = new Float32Array(position.count * 3);
  const bright = new THREE.Color(hex);
  const deep = bright.clone().offsetHSL(0.03, 0, -0.34);
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const height = (position.getY(i) - min.y) / (max.y - min.y);
    const facing = 0.62 + 0.38 * (normal.getX(i) * 0.5 + normal.getY(i) * 0.55 + normal.getZ(i) * 0.65);
    color.copy(deep).lerp(bright, height ** 1.5 * facing).multiplyScalar(0.55 + facing * 0.6);
    color.toArray(colors, i * 3);
  }
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return flat;
}

/** Six-sided crystal that grows from y = 0. */
export function growShard(radius, height, hex) {
  const shaft = height * 0.72;
  const profile = [[0, 0], [radius * 0.72, 0], [radius, shaft], [0, height]];
  return paintFacets(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 6), hex);
}

const CLUSTER = [
  // x, z, radius, height, lean towards x, lean towards z
  [0, 0, 0.13, 0.92, 0.04, 0.02],
  [0.14, 0.06, 0.09, 0.62, 0.3, 0.16],
  [-0.13, 0.07, 0.095, 0.56, -0.34, 0.14],
  [0.03, -0.14, 0.08, 0.5, 0.06, -0.34],
  [0.05, 0.17, 0.065, 0.38, 0.12, 0.5],
  [-0.09, -0.1, 0.06, 0.34, -0.36, -0.3],
];

export function buildCrystal({ world, kit, solid, glow, lights }, spec, index) {
  const { s = 1, color = SKY_ANCHOR } = spec;
  const cluster = placeOn(world, new THREE.Group(), spec);
  cluster.scale.setScalar(s);
  cluster.rotation.y = hash2(spec.gx, spec.gz) * Math.PI * 2;
  CLUSTER.forEach(([x, z, radius, height, leanX, leanZ], i) => {
    const crystal = part(growShard(radius, height * (0.88 + hash2(index, i) * 0.24), color), kit.glow);
    crystal.position.set(x, 0, z);
    crystal.rotation.set(leanZ, i, -leanX, 'XZY');
    cluster.add(crystal);
  });
  for (let i = 0; i < 6; i++) {
    const rubble = part(roughen(new THREE.IcosahedronGeometry(0.075, 0), 0.016, i), kit.rock);
    rubble.position.set(Math.cos(i * 1.05) * 0.2, 0.02, Math.sin(i * 1.05) * 0.2);
    cluster.add(rubble);
  }
  solid.add(cluster);
  const position = cluster.position.clone();
  position.y += 0.45 * s;
  glow.addHalo(position, 0.9 * s, color, 0.2, 0.2);
  lights.add({ position, color, intensity: 1.35 * s, reach: 3.6, flicker: 0.12 });
}

/** The Sky-Anchor: a crystal that hovers and turns above a carved pedestal. */
export function buildObelisk({ world, kit, solid, glow, lights, addMover }, spec) {
  const pedestal = placeOn(world, new THREE.Group(), spec);
  pedestal.add(
    part(new THREE.CylinderGeometry(0.38, 0.44, 0.13, 6).translate(0, 0.065, 0), kit.carved),
    part(new THREE.CylinderGeometry(0.27, 0.33, 0.2, 6).translate(0, 0.23, 0), kit.masonry),
    part(new THREE.CylinderGeometry(0.33, 0.28, 0.07, 6).translate(0, 0.365, 0), kit.carved)
  );
  for (let i = 0; i < 3; i++) {
    const claw = part(block(0.07, 0.2, 0.09, i, 0.008), kit.paint, 0xd8a748);
    const angle = (i / 3) * Math.PI * 2 + 0.4;
    claw.position.set(Math.cos(angle) * 0.25, 0.38, Math.sin(angle) * 0.25);
    claw.rotation.set(Math.sin(angle) * 0.3, -angle, -Math.cos(angle) * 0.3);
    pedestal.add(claw);
  }
  solid.add(pedestal);

  const heart = pedestal.position.clone();
  heart.y += 1.18;
  addMover(heart, { spin: 0.9, bob: 0.14 }, (batch) => {
    const gem = (radius, width, height) =>
      part(paintFacets(new THREE.OctahedronGeometry(radius, 0).scale(width, height, width), SKY_ANCHOR), kit.glow);
    const ring = part(new THREE.TorusGeometry(0.44, 0.03, 6, 28), kit.glow, glowing(0xffd778, 1.15));
    ring.rotation.x = Math.PI / 2.2;
    batch.add(gem(0.34, 0.75, 1.85));
    batch.add(ring);
    for (let i = 0; i < 4; i++) {
      const chip = gem(0.055, 0.8, 1.6);
      const angle = (i / 4) * Math.PI * 2 + 0.6;
      chip.position.set(Math.cos(angle) * 0.42, i % 2 ? 0.3 : -0.32, Math.sin(angle) * 0.42);
      batch.add(chip);
    }
  });
  glow.addHalo(heart, 1.3, SKY_ANCHOR, 0.24, 0.25);
  lights.add({ position: heart, color: 0x5ef8ff, intensity: 2.2, reach: 5.2, flicker: 0.2 });
}
