import * as THREE from 'three';

// Geometry for hand-made looking parts: slightly crooked blocks, rocks and leaf clusters.

export function hash2(x, z) {
  return Math.abs(Math.sin(x * 127.1 + z * 311.7) * 43758.5453) % 1;
}

/** A mesh for the geometry batch; `tint` colours it on top of the material's texture. */
export function part(geometry, material, tint = 0xffffff) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData.tint = tint;
  return mesh;
}

/** Returns `add(geometry, material, [x, y, z], { turn, order, tint })`, which puts parts into a group. */
export function modeller(group) {
  return (geometry, material, [x, y, z], { turn = [0, 0, 0], order = 'XYZ', tint } = {}) => {
    const mesh = part(geometry, material, tint);
    mesh.position.set(x, y, z);
    mesh.rotation.set(...turn, order);
    group.add(mesh);
    return mesh;
  };
}

/** A tint beyond white: lamps and embers, which bloom picks up, and thin cloth that lets some light through. */
export const glowing = (hex, strength) => new THREE.Color(hex).multiplyScalar(strength);

export const ellipsoid = (x, y, z, detail = 2) => new THREE.IcosahedronGeometry(1, detail).scale(x, y, z);

/** Moves the vertices a little. Vertices at the same place move together, so nothing tears. */
export function roughen(geometry, amount, seed = 0) {
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const key = Math.round(x * 97) * 13 + Math.round(y * 89) * 7 + Math.round(z * 83) * 3 + seed;
    position.setXYZ(
      i,
      x + (hash2(key, 1) - 0.5) * 2 * amount,
      y + (hash2(key, 2) - 0.5) * 2 * amount,
      z + (hash2(key, 3) - 0.5) * 2 * amount
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A slightly crooked box standing on y = 0. */
export function block(width, height, depth, seed = 0, crooked = 0.012) {
  return roughen(new THREE.BoxGeometry(width, height, depth), crooked, seed).translate(0, height / 2, 0);
}

/** A board along x that shows one of the five painted planks on every face. */
export function board(length, thickness, width, plank) {
  const geometry = new THREE.BoxGeometry(length, thickness, width);
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setY(i, ((plank % 5) + 0.06 + uv.getY(i) * 0.88) / 5);
  return geometry;
}

/** Turns a surface so that it shows from its hollow side. */
export function insideOut(geometry) {
  const { index, attributes } = geometry;
  for (let i = 0; i < index.count; i += 3) {
    const first = index.getX(i);
    index.setX(i, index.getX(i + 1));
    index.setX(i + 1, first);
  }
  const { normal } = attributes;
  for (let i = 0; i < normal.count; i++) normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i));
  return geometry;
}

/** Multiplies the vertex colours with `shade(x, y, z, normalY)`, a number or [r, g, b]. */
export function shadeVertices(geometry, shade) {
  const { position, normal } = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const value = shade(position.getX(i), position.getY(i), position.getZ(i), normal.getY(i));
    for (let c = 0; c < 3; c++) colors[i * 3 + c] = Array.isArray(value) ? value[c] : value;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** Tapering rock that hangs from y = 0 down to y = -depth, flat-shaded so every face gets its ink line. */
export function crag(radius, depth, rnd) {
  const rings = [[0.05, 0.9], [-0.1, 1.05], [-0.38, 0.86], [-0.7, 0.5], [-1, 0.12]];
  const sides = 7;
  const turn = rnd() * Math.PI;
  const lean = [(rnd() - 0.5) * 0.3 * radius, (rnd() - 0.5) * 0.3 * radius];
  const points = rings.map(([level, reach], ring) =>
    Array.from({ length: sides }, (_, i) => {
      const angle = turn + ((i + (ring % 2) * 0.35 + rnd() * 0.3) / sides) * Math.PI * 2;
      const r = radius * reach * (0.84 + rnd() * 0.32);
      const y = level * depth + (ring > 0 && ring < 4 ? (rnd() - 0.5) * depth * 0.14 : 0);
      return [Math.cos(angle) * r - level * lean[0], y, Math.sin(angle) * r - level * lean[1]];
    })
  );
  const vertices = [];
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      const [a, b, c, d] = [points[ring][i], points[ring][next], points[ring + 1][next], points[ring + 1][i]];
      vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  const top = [0, rings[0][0] * depth + 0.04, 0];
  const tip = [-rings[4][0] * lean[0], -depth * 1.08, -rings[4][0] * lean[1]];
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    vertices.push(...top, ...points[0][next], ...points[0][i], ...tip, ...points[4][i], ...points[4][next]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}
