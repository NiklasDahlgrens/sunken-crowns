import * as THREE from 'three';

const QUAD = [0, 1, 2, 0, 2, 3];
const QUAD_FLIPPED = [1, 2, 3, 1, 3, 0];

/**
 * Bakes hundreds of small parts into one geometry with one draw group per material.
 *
 * Besides position, normal and uv every vertex carries a colour, which multiplies the texture, and a `wind` vector
 * (sway, flutter, bob, phase) that the materials turn into movement on the GPU. Parts opt in through `userData`:
 * - mesh `tint`: hex colour of the part
 * - group `sway`: { amount, phase }, plants that bend more the higher they reach above the group's origin
 * - group `bob`: { amount, phase }, things that hover
 */
export class GeometryBatch {
  constructor() {
    this.buckets = new Map();
  }

  bucket(material) {
    if (!this.buckets.has(material)) {
      this.buckets.set(material, { position: [], normal: [], uv: [], color: [], wind: [] });
    }
    return this.buckets.get(material);
  }

  /** One flat quad. Corners run counter-clockwise as [x, y, z, u, v, shade]; shade multiplies the texture. */
  quad(material, corners, nx, ny, nz) {
    const bucket = this.bucket(material);
    // Splitting along the brighter diagonal keeps corner shading symmetrical.
    const flip = corners[0][5] + corners[2][5] < corners[1][5] + corners[3][5];
    for (const index of flip ? QUAD_FLIPPED : QUAD) {
      const [x, y, z, u, v, shade] = corners[index];
      bucket.position.push(x, y, z);
      bucket.normal.push(nx, ny, nz);
      bucket.uv.push(u, v);
      bucket.color.push(shade, shade, shade);
      bucket.wind.push(0, 0, 0, 0);
    }
  }

  /** Bakes a mesh, or every mesh below a group, at its current place. */
  add(root) {
    root.updateMatrixWorld(true);
    root.traverse((object) => {
      if (object.isMesh) this.bake(object);
    });
  }

  bake(mesh) {
    const { geometry, material } = mesh;
    const groups = Array.isArray(material)
      ? geometry.groups
      : [{ start: 0, count: (geometry.index ?? geometry.attributes.position).count, materialIndex: 0 }];
    const motion = findMotion(mesh);
    for (const { start, count, materialIndex } of groups) {
      this.bakeRange(mesh, Array.isArray(material) ? material[materialIndex] : material, motion, start, count);
    }
  }

  bakeRange(mesh, material, motion, start, count) {
    const { index, attributes } = mesh.geometry;
    const bucket = this.bucket(material);
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    const tint = new THREE.Color(mesh.userData.tint ?? 0xffffff);
    const { texelSize } = material.userData; // world units covered by one repeat of a masonry or rock texture
    const position = new THREE.Vector3();
    const normal = new THREE.Vector3();
    for (let i = start; i < start + count; i++) {
      const v = index ? index.getX(i) : i;
      position.fromBufferAttribute(attributes.position, v).applyMatrix4(mesh.matrixWorld);
      normal.fromBufferAttribute(attributes.normal, v).applyMatrix3(normalMatrix).normalize();
      bucket.position.push(position.x, position.y, position.z);
      bucket.normal.push(normal.x, normal.y, normal.z);
      if (texelSize) bucket.uv.push(...projectUv(position, normal, texelSize));
      else if (attributes.uv) bucket.uv.push(attributes.uv.getX(v), attributes.uv.getY(v));
      else bucket.uv.push(0, 0);
      const { color, wind } = attributes;
      bucket.color.push(
        tint.r * (color ? color.getX(v) : 1),
        tint.g * (color ? color.getY(v) : 1),
        tint.b * (color ? color.getZ(v) : 1)
      );
      bucket.wind.push(
        motion.sway * Math.max(0, position.y - motion.baseY),
        wind ? wind.getX(v) : 0,
        motion.bob,
        motion.phase
      );
    }
  }

  /** Returns { geometry, materials } for one multi-material mesh, or null when nothing was added. */
  build() {
    if (this.buckets.size === 0) return null;
    const geometry = new THREE.BufferGeometry();
    const buckets = [...this.buckets.values()];
    const vertexCount = buckets.reduce((sum, bucket) => sum + bucket.position.length / 3, 0);
    for (const [name, itemSize] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['wind', 4]]) {
      const values = new Float32Array(vertexCount * itemSize);
      let offset = 0;
      for (const bucket of buckets) {
        values.set(bucket[name], offset);
        offset += bucket[name].length;
      }
      geometry.setAttribute(name, new THREE.BufferAttribute(values, itemSize));
    }
    let start = 0;
    buckets.forEach((bucket, materialIndex) => {
      const count = bucket.position.length / 3;
      geometry.addGroup(start, count, materialIndex);
      start += count;
    });
    return { geometry, materials: [...this.buckets.keys()] };
  }
}

/** Movement a part inherits from the group it belongs to. */
function findMotion(mesh) {
  for (let object = mesh; object; object = object.parent) {
    const { sway, bob } = object.userData;
    if (sway || bob) {
      return {
        sway: sway?.amount ?? 0,
        bob: bob?.amount ?? 0,
        phase: (sway ?? bob).phase,
        baseY: object.matrixWorld.elements[13],
      };
    }
  }
  return { sway: 0, bob: 0, phase: 0, baseY: 0 };
}

/** Box projection from world space, so masonry courses run through neighbouring walls without stretching. */
function projectUv({ x, y, z }, normal, [width, height]) {
  const ax = Math.abs(normal.x);
  const ay = Math.abs(normal.y);
  const az = Math.abs(normal.z);
  if (ay > ax && ay > az) return [x / width, -z / height];
  return ax > az ? [(normal.x > 0 ? -z : z) / width, y / height] : [(normal.z > 0 ? x : -x) / width, y / height];
}
