import * as THREE from 'three';
import { placeOn } from './plants.js';
import { block, board, glowing, hash2, part } from './shapes.js';

// Things people put up: banners, braziers, lanterns and cargo.

const IRON = 0x4d4743;
const GOLD = 0xe0b050;

const CLOTH = { width: 0.46, height: 0.72, notch: 0.15, flutter: 0.075 };
const PLAIN_CLOTH = { cloth: 0xf0e4c6, trim: 0x7a5a3c, crest: 0xb03a30, rim: 0xdca63e };

/** Swallow-tailed cloth. Real geometry on both sides, so ink lines and shadows follow the cut. */
function clothGeometry({ width, height, notch, flutter }, inset, lift) {
  const [columns, rows] = [6, 8];
  const geometry = new THREE.PlaneGeometry(1, 1, columns, rows);
  const { position, uv } = geometry.attributes;
  const wind = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const [across, down] = [position.getX(i) * 2, 0.5 - position.getY(i)];
    const tail = height - notch * (1 - Math.abs(across));
    position.setXYZ(i, (across * (width - inset * 2)) / 2, -inset - down * (tail - inset * 2), lift);
    uv.setXY(i, across * 0.4, down);
    wind[i] = Math.sign(lift) * flutter * down;
  }
  geometry.setAttribute('wind', new THREE.BufferAttribute(wind, 1));
  return lift < 0 ? faceBack(geometry) : geometry;
}

function crestGeometry({ height, flutter }, size, lift) {
  const geometry = new THREE.CircleGeometry(size, 4).scale(0.72, 1.12, 1).translate(0, -height * 0.4, lift);
  const { position } = geometry.attributes;
  const wind = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) wind[i] = (Math.sign(lift) * flutter * -position.getY(i)) / height;
  geometry.setAttribute('wind', new THREE.BufferAttribute(wind, 1));
  return lift < 0 ? faceBack(geometry) : geometry;
}

/** Turns a flat shape in the x-y plane around, without mirroring it. */
function faceBack(geometry) {
  const { index, attributes: { normal } } = geometry;
  index.array.reverse();
  for (let i = 0; i < normal.count; i++) normal.setXYZ(i, 0, 0, -1);
  return geometry;
}

export function buildBanner({ world, kit, solid }, spec) {
  const banner = placeOn(world, new THREE.Group(), spec);
  const dyed = { cloth: spec.color, trim: GOLD, crest: 0xf4e7c4, rim: GOLD };
  const colors = spec.color === undefined ? PLAIN_CLOTH : dyed;
  const pole = part(new THREE.CylinderGeometry(0.03, 0.042, 1.7, 8).translate(0, 0.85, 0), kit.planks, 0xe6d4c2);
  const finial = part(new THREE.SphereGeometry(0.06, 8, 6).scale(1, 1.25, 1), kit.paint, GOLD);
  finial.position.y = 1.74;
  const crossbar = part(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 6), kit.planks, 0xe6d4c2);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, 1.56, 0.055);
  banner.add(pole, finial, crossbar);
  for (const x of [-0.28, 0.28]) {
    const knob = part(new THREE.IcosahedronGeometry(0.03, 1), kit.paint, GOLD);
    knob.position.set(x, 1.56, 0.055);
    banner.add(knob);
  }

  const cloth = new THREE.Group();
  cloth.position.set(0, 1.56, 0.075);
  cloth.userData.sway = { amount: 0, phase: spec.gx * 1.4 + spec.gz };
  for (const side of [1, -1]) {
    cloth.add(
      part(clothGeometry(CLOTH, 0, side * 0.002), kit.paint, glowing(colors.trim, 1.5)),
      part(clothGeometry(CLOTH, 0.028, side * 0.005), kit.paint, glowing(colors.cloth, 1.5)),
      part(crestGeometry(CLOTH, 0.125, side * 0.008), kit.paint, glowing(colors.rim, 1.5)),
      part(crestGeometry(CLOTH, 0.092, side * 0.011), kit.paint, glowing(colors.crest, 1.5))
    );
  }
  banner.add(cloth);
  solid.add(banner);
}

export function buildBrazier({ world, kit, solid, glow, lights }, spec) {
  const brazier = placeOn(world, new THREE.Group(), spec);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + 0.5;
    const leg = part(new THREE.CylinderGeometry(0.014, 0.02, 0.36, 5).translate(0, 0.17, 0), kit.paint, IRON);
    leg.position.set(Math.cos(angle) * 0.12, 0, Math.sin(angle) * 0.12);
    leg.rotation.set(-Math.sin(angle) * 0.3, 0, Math.cos(angle) * 0.3);
    brazier.add(leg);
  }
  const bowl = part(new THREE.CylinderGeometry(0.15, 0.075, 0.13, 8).translate(0, 0.36, 0), kit.paint, IRON);
  const rim = part(new THREE.TorusGeometry(0.15, 0.018, 5, 12).rotateX(Math.PI / 2), kit.paint, 0x6a5d52);
  rim.position.y = 0.42;
  brazier.add(bowl, rim);
  for (let i = 0; i < 6; i++) {
    const heat = glowing(i % 2 ? 0xff5a1e : 0xffa032, 2.2);
    const coal = part(new THREE.IcosahedronGeometry(0.045, 0), kit.paint, heat);
    coal.position.set((hash2(i, 1) - 0.5) * 0.17, 0.42, (hash2(i, 2) - 0.5) * 0.17);
    brazier.add(coal);
  }
  solid.add(brazier);

  const flame = brazier.position.clone();
  flame.y += 0.41;
  glow.addFlame(flame, 0.4);
  const light = flame.clone();
  light.y += 0.2;
  glow.addHalo(light, 0.95, 0xff9a40, 0.34);
  lights.add({ position: light, color: 0xffa048, intensity: 1.5, reach: 4.2, flicker: 1 });
}

const LANTERNS = { stone: stoneLantern, post: postLantern, orb: orbLantern };

export function buildLantern({ world, kit, theme, solid, glow, lights }, spec) {
  const { shape, light: color } = theme.lantern;
  const lantern = placeOn(world, new THREE.Group(), spec);
  lantern.rotation.y = hash2(spec.gx, spec.gz) * 0.5;
  const height = LANTERNS[shape](lantern, kit, color);
  solid.add(lantern);
  const position = lantern.position.clone();
  position.y += height;
  glow.addHalo(position, 0.62, color, 0.42, 0.3);
  lights.add({ position, color, intensity: 1.05, reach: 3.4, flicker: 0.25 });
}

/** A carved garden lantern. Returns the height of its light, like the other lantern shapes. */
function stoneLantern(group, kit, color) {
  const add = (geometry, y, material = kit.carved, tint) => {
    const mesh = part(geometry, material, tint);
    mesh.position.y = y;
    group.add(mesh);
  };
  add(block(0.3, 0.09, 0.3, 1, 0.008), 0);
  add(new THREE.CylinderGeometry(0.062, 0.08, 0.32, 6).translate(0, 0.16, 0), 0.08);
  add(block(0.29, 0.06, 0.29, 2, 0.008), 0.39);
  add(new THREE.BoxGeometry(0.15, 0.15, 0.15), 0.525, kit.glow, glowing(color, 1.5));
  for (const x of [-0.095, 0.095]) {
    for (const z of [-0.095, 0.095]) add(new THREE.BoxGeometry(0.045, 0.16, 0.045).translate(x, 0, z), 0.53);
  }
  add(new THREE.ConeGeometry(0.27, 0.15, 4).rotateY(Math.PI / 4).translate(0, 0.075, 0), 0.605);
  add(new THREE.SphereGeometry(0.04, 6, 5), 0.77);
  return 0.53;
}

/** A timber post with a glass lantern on an iron arm. */
function postLantern(group, kit, color) {
  const post = part(new THREE.CylinderGeometry(0.032, 0.045, 1.12, 7).translate(0, 0.56, 0), kit.planks, 0xdcc8b4);
  const arm = part(new THREE.BoxGeometry(0.27, 0.03, 0.03), kit.paint, IRON);
  arm.position.set(0.1, 1.05, 0);
  const brace = part(new THREE.BoxGeometry(0.17, 0.02, 0.02), kit.paint, IRON);
  brace.position.set(0.08, 0.98, 0);
  brace.rotation.z = 0.75;
  const chain = part(new THREE.CylinderGeometry(0.007, 0.007, 0.08, 4), kit.paint, IRON);
  chain.position.set(0.2, 1.0, 0);
  const cap = part(new THREE.ConeGeometry(0.1, 0.08, 6), kit.paint, IRON);
  cap.position.set(0.2, 0.93, 0);
  const glass = part(new THREE.CylinderGeometry(0.068, 0.055, 0.14, 6), kit.glow, glowing(color, 1.5));
  glass.position.set(0.2, 0.83, 0);
  const base = part(new THREE.CylinderGeometry(0.066, 0.05, 0.03, 6), kit.paint, IRON);
  base.position.set(0.2, 0.75, 0);
  group.add(post, arm, brace, chain, cap, glass, base);
  return 0.84;
}

/** A shining globe that rests in a brass stand. */
function orbLantern(group, kit, color) {
  const foot = part(new THREE.CylinderGeometry(0.1, 0.15, 0.07, 8).translate(0, 0.035, 0), kit.carved);
  const stem = part(new THREE.CylinderGeometry(0.024, 0.036, 0.52, 7).translate(0, 0.3, 0), kit.paint, GOLD);
  const cup = part(new THREE.CylinderGeometry(0.1, 0.035, 0.09, 8), kit.paint, GOLD);
  cup.position.y = 0.58;
  const orb = part(new THREE.IcosahedronGeometry(0.125, 2), kit.glow, glowing(color, 1.35));
  orb.position.y = 0.71;
  const ring = part(new THREE.TorusGeometry(0.165, 0.016, 5, 20), kit.paint, GOLD);
  ring.position.y = 0.71;
  ring.rotation.set(0.5, 0.3, 0);
  group.add(foot, stem, cup, orb, ring);
  return 0.71;
}

/** A cube of planks held by a frame, standing on y = 0. */
function crate(kit, size, seed) {
  const group = new THREE.Group();
  const [half, beam] = [size / 2, size * 0.13];
  const core = part(new THREE.BoxGeometry(size * 0.93, size * 0.93, size * 0.93), kit.planks, 0xe2cdb4);
  core.position.y = half;
  group.add(core);
  const addBeam = (length, x, y, z, turnY, turnZ) => {
    const mesh = part(board(length, beam, beam, seed + Math.round(x * 9 + y * 7 + z * 5) + 9), kit.planks);
    mesh.position.set(x, y + half, z);
    mesh.rotation.set(0, turnY, turnZ);
    group.add(mesh);
  };
  const reach = half - beam / 2;
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      addBeam(size, 0, a * reach, b * reach, 0, 0);
      addBeam(size, a * reach, b * reach, 0, Math.PI / 2, 0);
      addBeam(size, a * reach, 0, b * reach, 0, Math.PI / 2);
    }
    addBeam(size * 1.16, 0, 0, a * (reach + beam * 0.12), 0, Math.PI / 4);
    const brace = part(board(size * 1.16, beam * 0.9, beam * 0.6, seed + 3), kit.planks);
    brace.position.set(a * (reach + beam * 0.12), half, 0);
    brace.rotation.set(0, Math.PI / 2, Math.PI / 4, 'YXZ');
    group.add(brace);
  }
  return group;
}

function barrel(kit, radius, height) {
  const group = new THREE.Group();
  const belly = [[0, 0], [0.8, 0], [0.96, 0.25], [1, 0.5], [0.96, 0.75], [0.8, 1]];
  const lid = [[0.72, 1], [0.7, 0.95], [0, 0.95]];
  const profile = [...belly, ...lid].map(([r, y]) => new THREE.Vector2(r * radius, y * height));
  const body = new THREE.LatheGeometry(profile, 12);
  const { uv } = body.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i) * 2.4); // staves run from top to bottom
  group.add(part(body, kit.planks, 0xead2b8));
  for (const y of [0.22, 0.78]) {
    const hoop = part(new THREE.CylinderGeometry(radius, radius, height * 0.08, 12, 1, true), kit.paint, IRON);
    hoop.position.y = y * height;
    group.add(hoop);
  }
  return group;
}

/** Cargo that fills a tile: a big crate, a small one on top and a barrel beside it. */
export function buildCrates({ world, kit, solid }, spec, index) {
  const cargo = placeOn(world, new THREE.Group(), spec);
  cargo.scale.setScalar(spec.s ?? 1);
  const seed = spec.gx * 5 + spec.gz * 3 + index;
  cargo.rotation.y = Math.floor(hash2(seed, 1) * 4) * (Math.PI / 2) + (hash2(seed, 2) - 0.5) * 0.16;
  const big = crate(kit, 0.58, seed);
  big.position.set(-0.14, 0, -0.14);
  const small = crate(kit, 0.36, seed + 4);
  small.position.set(-0.18, 0.585, -0.12);
  small.rotation.y = 0.5 + hash2(seed, 3) * 0.4;
  const keg = barrel(kit, 0.15, 0.44);
  keg.position.set(0.3, 0, -0.02);
  const box = crate(kit, 0.29, seed + 8);
  box.position.set(0.02, 0, 0.32);
  box.rotation.y = -0.3;
  cargo.add(big, small, keg, box);
  solid.add(cargo);
}
