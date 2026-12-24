import * as THREE from 'three';
import { HEIGHT_STEP } from '../world.js';
import { EASE } from './timeline.js';

// Highlighted tiles: ranges, danger zone, enemy targets and the cursor. Every texture is one instanced mesh, so a
// layer costs a single draw call however many tiles it marks.

const MAX_TILES = 256;
const HALF_SIZE = 0.49;
const UNFOLD_TIME = 0.17;
const DRAW_ORDER = -20; // before water and sprites, which are transparent too

// Highlights follow the three carved treads of a stair tile (see world.js). A flat tile is the same shape with its
// height scaled to zero.
const TREADS = [1, 2, 3].map((step) => (step / 3) * HEIGHT_STEP * 0.85);
const RISER_GAP = 0.015; // keeps the vertical strips just in front of the stone
const EDGES = [HALF_SIZE, 1 / 6 + RISER_GAP, -1 / 6 + RISER_GAP, -HALF_SIZE];
const STAIR_YAW = { n: 0, w: Math.PI / 2, s: Math.PI, e: -Math.PI / 2 }; // by direction of ascent

function createTileGeometry() {
  const profile = TREADS.flatMap((y, i) => [
    [y, EDGES[i]],
    [y, EDGES[i + 1]],
  ]);
  const positions = [];
  const uvs = [];
  for (const [y, z] of profile) {
    positions.push(-HALF_SIZE, y, z, HALF_SIZE, y, z);
    const v = (HALF_SIZE - z) / (HALF_SIZE * 2);
    uvs.push(0, v, 1, v);
  }
  const index = [];
  for (let row = 0; row < profile.length - 1; row++) {
    const a = row * 2;
    index.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

const tileGeometry = createTileGeometry();
const dummy = new THREE.Object3D();

export class TileOverlays {
  /** Overlays with a higher `order` lie on top. `pulse` is how fast they breathe. */
  constructor(scene, { order = 0, pulse = 3.6 } = {}) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.order = order;
    this.pulse = pulse;
    this.layers = new Map(); // texture id -> { mesh, opacity, tiles, before }
    this.used = 0;
    this.clock = 0;
  }

  clear() {
    for (const layer of this.layers.values()) {
      if (layer.tiles.size > 0) layer.before = layer.tiles;
      layer.tiles = new Map();
      layer.mesh.visible = false;
    }
    this.used = 0;
  }

  has(gx, gz) {
    const key = `${gx},${gz}`;
    for (const layer of this.layers.values()) {
      if (layer.tiles.has(key)) return true;
    }
    return false;
  }

  /** Marks a tile. `lift` is the height above the ground, `delay` lets a range unfold from the acting unit. */
  add(world, gx, gz, texture, { opacity = 0.9, lift = 0.026, delay = 0 } = {}) {
    const cell = world.getCell(gx, gz);
    if (!cell) return;
    const layer = this.getLayer(texture, lift, opacity);
    const key = `${gx},${gz}`;
    if (layer.tiles.has(key) || layer.tiles.size >= MAX_TILES) return;
    const position = world.gridToWorld(gx, gz, cell.h);
    position.y += lift;
    // A tile that was already lit keeps its age, so redrawing a range on every hover does not restart it.
    const age = layer.before.get(key)?.age ?? -delay;
    layer.tiles.set(key, { position, stair: cell.stair, age });
    layer.mesh.visible = true;
    layer.dirty = true;
    this.used += 1;
  }

  getLayer(texture, lift, opacity = 0.9) {
    const layerKey = `${texture.id}:${Math.round(lift * 1000)}:${Math.round(opacity * 100)}`;
    if (!this.layers.has(layerKey)) {
      const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
      const mesh = new THREE.InstancedMesh(tileGeometry, material, MAX_TILES);
      mesh.renderOrder = DRAW_ORDER + this.order + lift;
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.group.add(mesh);
      this.layers.set(layerKey, { mesh, opacity, tiles: new Map(), before: new Map(), dirty: false });
    }
    return this.layers.get(layerKey);
  }

  update(dt) {
    this.clock += dt;
    const breath = 0.86 + Math.sin(this.clock * this.pulse) * 0.14;
    for (const layer of this.layers.values()) {
      if (layer.before.size > 0) layer.before = new Map(); // only redraws within one frame keep their age
      if (layer.tiles.size === 0) continue;
      layer.mesh.material.opacity = layer.opacity * breath;
      if (layer.dirty) this.place(layer, dt);
    }
  }

  /** Writes the instance matrices, growing tiles that have just appeared. */
  place(layer, dt) {
    let growing = false;
    let i = 0;
    for (const tile of layer.tiles.values()) {
      tile.age = Math.min(UNFOLD_TIME, tile.age + dt);
      if (tile.age < UNFOLD_TIME) growing = true;
      const size = EASE.outBack(Math.max(0, tile.age) / UNFOLD_TIME);
      dummy.position.copy(tile.position);
      dummy.rotation.y = tile.stair ? STAIR_YAW[tile.stair] : 0;
      dummy.scale.set(size, tile.stair ? 1 : 0, size);
      dummy.updateMatrix();
      layer.mesh.setMatrixAt(i, dummy.matrix);
      i += 1;
    }
    layer.mesh.count = i;
    layer.mesh.instanceMatrix.needsUpdate = true;
    layer.dirty = growing;
  }
}
