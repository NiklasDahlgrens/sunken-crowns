import * as THREE from 'three';
import { block, board, hash2, part } from './shapes.js';
import { CLIFF_SIZE, MASONRY_SIZE, ROCK_SIZE, TOP_VARIANTS } from './terrainTextures.js';

// The tiles: columns of turf and masonry, stairs, and the decks of bridges and piers. Only faces that can be seen
// are built. The same shapes, as plain boxes, answer which tile the pointer is on.

export const TILE_SIZE = 1.0;
export const HEIGHT_STEP = 0.46;
export const BASE_Y = -0.52; // where the columns end and the rock of the island begins

const WATER_RISE = 0.18; // how far a river stands above the height of its cells
const BRIM = 0.06; // still water stays this far below the lowest bank it touches
const TOP_CUTS = 4; // subdivisions of a tile top, for soft shading near walls
const FOLD = 0.3; // height over which a wall gets darker toward its foot
const DECK_THICKNESS = 0.18;
const PIT_DEPTH = 0.51; // hollow under a timber floor on dry land
const PLANKS_PER_TILE = 5;
const STEPS = 3;
const JOINT = 0x9a8c80; // darkens the stone between two slabs
export const STEP_RISE = (HEIGHT_STEP * 0.85) / STEPS; // the edge of the tile above is a last, low step

/** The four faces of a tile, with their ends as seen from outside. */
const SIDES = [
  { dx: 1, dz: 0, left: [0.5, 0.5], right: [0.5, -0.5] },
  { dx: -1, dz: 0, left: [-0.5, -0.5], right: [-0.5, 0.5] },
  { dx: 0, dz: 1, left: [-0.5, 0.5], right: [0.5, 0.5] },
  { dx: 0, dz: -1, left: [0.5, -0.5], right: [-0.5, -0.5] },
];

/** Direction of ascent -> turn around the vertical axis; unturned stairs climb toward -z. */
const STAIR_TURNS = { n: 0, w: Math.PI / 2, s: Math.PI, e: -Math.PI / 2 };

/** A tile with its corners cut off, counter-clockwise as seen from above. */
const FORD_OUTLINE = [
  [1, 0.42], [1, -0.42], [0.42, -1], [-0.42, -1], [-1, -0.42], [-1, 0.42], [-0.42, 1], [0.42, 1],
];

const VOID = { kind: 'void', top: -Infinity };

export class Terrain {
  constructor(map) {
    this.map = map;
    this.levels = this.findWaterLevels();
    this.columns = new Map();
    this.forEachCell((cell) => this.columns.set(this.key(cell.gx, cell.gz), this.describeColumn(cell)));
  }

  key(gx, gz) {
    return gz * 64 + gx;
  }

  forEachCell(visit) {
    for (let gz = 0; gz < this.map.d; gz++) {
      for (let gx = 0; gx < this.map.w; gx++) {
        const cell = this.map.getCell(gx, gz);
        if (cell) visit(cell);
      }
    }
  }

  columnAt(gx, gz) {
    return this.columns.get(this.key(gx, gz)) ?? VOID;
  }

  /** Surface height of the water in or under a cell, or undefined. */
  waterLevelAt(gx, gz) {
    return this.levels.get(this.key(gx, gz));
  }

  isWet(gx, gz) {
    return this.levels.has(this.key(gx, gz));
  }

  /** Floods every body of water, also below decks and around fords, and keeps its surface under the banks. */
  findWaterLevels() {
    const levels = new Map();
    this.forEachCell((source) => {
      if (source.t !== 'water' || levels.has(this.key(source.gx, source.gz))) return;
      const body = new Map([[this.key(source.gx, source.gz), source]]);
      let level = source.h * HEIGHT_STEP + WATER_RISE;
      for (const cell of body.values()) {
        for (const { dx, dz } of SIDES) {
          const next = this.map.getCell(cell.gx + dx, cell.gz + dz);
          if (!next) continue;
          const isSame = next.t === 'water' && next.h === source.h;
          const letsThrough = next.t === 'bridge' || next.t === 'wood' || next.ford;
          if (isSame || letsThrough) body.set(this.key(next.gx, next.gz), next);
          else if (next.t !== 'water' && next.h >= source.h) level = Math.min(level, next.h * HEIGHT_STEP - BRIM);
        }
      }
      for (const key of body.keys()) levels.set(key, Math.min(level, levels.get(key) ?? Infinity));
    });
    return levels;
  }

  /** What fills a cell from the base up: `kind` decides the material, `top` what it hides of its neighbours. */
  describeColumn(cell) {
    const { gx, gz, t } = cell;
    const top = cell.h * HEIGHT_STEP;
    if (this.isWet(gx, gz)) return { cell, kind: 'water', top: this.waterLevelAt(gx, gz) };
    if (t !== 'bridge' && t !== 'wood') return { cell, kind: t, top };
    const overSky = t === 'bridge' || SIDES.some(({ dx, dz }) => !this.map.getCell(gx + dx, gz + dz));
    return overSky ? { cell, kind: 'sky', top: -Infinity } : { cell, kind: 'pit', top: top - PIT_DEPTH };
  }

  build(batch, kit) {
    for (const column of this.columns.values()) {
      const { cell, kind, top } = column;
      if (kind !== 'sky') this.addSides(batch, kit, column);
      if (kind !== 'sky' && kind !== 'water') this.addTop(batch, this.topMaterial(kit, column), cell, top);
      if (cell.t === 'wood') this.addPier(batch, kit, cell);
      if (cell.t === 'bridge') this.addBridgeDeck(batch, kit, cell);
      if (cell.ford && kind === 'water') this.addFord(batch, kit, cell);
      if (cell.stair) this.addStairs(batch, kit, cell);
    }
  }

  topMaterial(kit, { cell, kind }) {
    const variant = (cell.gx * 3 + cell.gz * 5) % TOP_VARIANTS;
    if (kind === 'grass') return kit.grass[variant];
    if (kind === 'shrine') return kit.shrine;
    return kind === 'pit' ? kit.rock : kit.stone[variant];
  }

  addTop(batch, material, cell, y) {
    const { x: cx, z: cz } = this.map.gridToWorld(cell.gx, cell.gz);
    const tone = 0.97 + hash2(cell.gx, cell.gz) * 0.06;
    const corner = (i, j) => {
      const [u, v] = [i / TOP_CUTS, j / TOP_CUTS];
      const [x, z] = [cx - 0.5 + u, cz - 0.5 + v];
      return [x, y, z, u, 1 - v, tone * this.shadeOnTop(cell, x, y, z)];
    };
    for (let j = 0; j < TOP_CUTS; j++) {
      for (let i = 0; i < TOP_CUTS; i++) {
        batch.quad(material, [corner(i, j + 1), corner(i + 1, j + 1), corner(i + 1, j), corner(i, j)], 0, 1, 0);
      }
    }
  }

  /** Soft contact shade on a tile top, next to taller columns. */
  shadeOnTop({ gx, gz }, x, y, z) {
    let occlusion = 0;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const rise = this.columnAt(gx + dx, gz + dz).top - y;
        if (rise < 0.05) continue;
        const { x: cx, z: cz } = this.map.gridToWorld(gx + dx, gz + dz);
        const distance = Math.hypot(Math.max(0, Math.abs(x - cx) - 0.5), Math.max(0, Math.abs(z - cz) - 0.5));
        occlusion += Math.min(1, rise / 0.7) * Math.max(0, 1 - distance / 0.45) ** 2;
      }
    }
    return 1 - 0.32 * Math.min(1, occlusion);
  }

  /** A worn slab in shallow water, broad enough to stand on. */
  addFord(batch, kit, cell) {
    const { x: cx, y, z: cz } = this.map.gridToWorld(cell.gx, cell.gz, cell.h);
    const seed = cell.gx * 19 + cell.gz * 7;
    const outline = FORD_OUTLINE.map((corner, i) => corner.map((side) => side * (0.43 + hash2(seed, i) * 0.06)));
    const material = this.topMaterial(kit, { cell, kind: 'stone' });
    const rim = y - 0.035; // worn, sloping edge
    const onTop = (x, z) => [cx + x, y, cz + z, 0.5 + x, 0.5 - z, 1];
    outline.forEach(([x0, z0], i) => {
      const [x1, z1] = outline[(i + 1) % outline.length];
      const length = Math.hypot(x1 - x0, z1 - z0);
      const [nx, nz] = [(z1 - z0) / length, (x0 - x1) / length];
      const onSide = (x, z, height, shade) => {
        const u = ((cx + x) * nz - (cz + z) * nx) / MASONRY_SIZE[0];
        return [cx + x, height, cz + z, u, height / MASONRY_SIZE[1], shade];
      };
      const foot = [onSide(x0, z0, BASE_Y, 0.6), onSide(x1, z1, BASE_Y, 0.6)];
      const edge = [onSide(x1, z1, rim, 1), onSide(x0, z0, rim, 1)];
      const [ax, az, bx, bz] = [x0, z0, x1, z1].map((value) => value * 0.94);
      const brink = [onSide(ax, az, y, 1.1), onSide(bx, bz, y, 1.1)];
      batch.quad(kit.masonry, [...foot, ...edge], nx, 0, nz);
      batch.quad(kit.masonry, [edge[1], edge[0], brink[1], brink[0]], nx * 0.7, 0.7, nz * 0.7);
      batch.quad(material, [onTop(0, 0), onTop(ax, az), onTop(bx, bz), onTop(0, 0)], 0, 1, 0);
    });
  }

  /** The visible faces of a column, darker at the foot and in inner corners. */
  addSides(batch, kit, { cell, kind, top }) {
    const { gx, gz } = cell;
    const { x: cx, z: cz } = this.map.gridToWorld(gx, gz);
    const material = { grass: kit.cliff, stone: kit.masonry, shrine: kit.masonry }[kind] ?? kit.rock;
    const height = { grass: CLIFF_SIZE, stone: MASONRY_SIZE, shrine: MASONRY_SIZE }[kind]?.[1] ?? ROCK_SIZE[1];
    for (const { dx, dz, left, right } of SIDES) {
      const ground = this.columnAt(gx + dx, gz + dz).top;
      const bottom = Math.max(BASE_Y, ground);
      if (bottom > top - 0.01) continue;
      const [ux, uz] = [right[0] - left[0], right[1] - left[1]];
      const [leftTop, rightTop] = [-1, 1].map((k) => this.columnAt(gx + dx + ux * k, gz + dz + uz * k).top);
      const corner = (s, y) => {
        const [x, z] = [cx + left[0] + ux * s, cz + left[1] + uz * s];
        let shade = ground > BASE_Y ? 1 - 0.26 * Math.max(0, 1 - (y - bottom) / FOLD) : 1;
        if (leftTop > y) shade *= 1 - 0.26 * Math.max(0, 1 - s / 0.5);
        if (rightTop > y) shade *= 1 - 0.26 * Math.max(0, 1 - (1 - s) / 0.5);
        const v = kind === 'grass' ? 1 - (top - y) / height : y / height;
        return [x, y, z, (ux * x + uz * z) / MASONRY_SIZE[0], v, shade];
      };
      const rows = top - bottom > FOLD ? [bottom, bottom + FOLD, top] : [bottom, top];
      for (let row = 0; row < rows.length - 1; row++) {
        const [low, high] = [rows[row], rows[row + 1]];
        for (const [s0, s1] of [[0, 0.5], [0.5, 1]]) {
          batch.quad(material, [corner(s0, low), corner(s1, low), corner(s1, high), corner(s0, high)], dx, 0, dz);
        }
      }
    }
  }

  /** Three broad steps that climb toward the neighbour the stairs lead to, each laid from two slabs. */
  addStairs(batch, kit, cell) {
    const stairs = new THREE.Group();
    stairs.position.copy(this.map.gridToWorld(cell.gx, cell.gz, cell.h));
    stairs.rotation.y = STAIR_TURNS[cell.stair];
    const depth = TILE_SIZE / STEPS;
    for (let step = 0; step < STEPS; step++) {
      const overlap = step < STEPS - 1 ? 0.03 : 0; // hides the joint below the next riser
      const seed = cell.gx * 31 + cell.gz * 17 + step * 7;
      const height = STEP_RISE * (step + 1);
      const middle = 0.5 - depth * (step + 0.5) - overlap / 2;
      const slab = part(block(0.985, height, depth + overlap, seed, 0.006), kit.carved);
      slab.position.z = middle;
      const joint = part(new THREE.BoxGeometry(0.02, height + 0.012, depth + overlap + 0.012), kit.carved, JOINT);
      joint.position.set(hash2(seed, 5) * 0.36 - 0.18, height / 2, middle);
      stairs.add(slab, joint);
    }
    batch.add(stairs);
  }

  addBridgeDeck(batch, kit, cell) {
    const position = this.map.gridToWorld(cell.gx, cell.gz, cell.h);
    this.addTop(batch, this.topMaterial(kit, { cell, kind: 'stone' }), cell, position.y);
    const slab = part(new THREE.BoxGeometry(TILE_SIZE, DECK_THICKNESS, TILE_SIZE), kit.masonry);
    slab.position.copy(position).y -= DECK_THICKNESS / 2 + 0.004;
    batch.add(slab);
    if (this.isWet(cell.gx, cell.gz)) return;
    const pier = part(new THREE.CylinderGeometry(0.34, 0.24, 1.5 + position.y, 6), kit.masonry);
    pier.position.set(position.x, (position.y - 1.5) / 2 - 0.1, position.z);
    batch.add(pier);
  }

  /** Loose boards across the way people walk, on two stringers and four posts. */
  addPier(batch, kit, cell) {
    const { gx, gz } = cell;
    const isLand = (x, z) => this.map.isWalkable(x, z);
    const along = [[0, -1], [0, 1]].filter(([dx, dz]) => isLand(gx + dx, gz + dz)).length;
    const across = [[-1, 0], [1, 0]].filter(([dx, dz]) => isLand(gx + dx, gz + dz)).length;
    const pier = new THREE.Group();
    pier.position.copy(this.map.gridToWorld(gx, gz, cell.h));
    pier.rotation.y = across > along ? Math.PI / 2 : 0;

    const width = TILE_SIZE / PLANKS_PER_TILE;
    for (let i = 0; i < PLANKS_PER_TILE; i++) {
      const seed = gx * 13 + gz * 29 + i;
      const plank = part(board(0.99, 0.055, width - 0.016, seed), kit.planks);
      plank.position.set((hash2(seed, 1) - 0.5) * 0.02, -0.03 - hash2(seed, 2) * 0.012, (i + 0.5) * width - 0.5);
      plank.rotation.y = (hash2(seed, 3) - 0.5) * 0.03;
      pier.add(plank);
    }
    for (const x of [-0.36, 0.36]) {
      const stringer = part(board(TILE_SIZE, 0.11, 0.11, 3), kit.planks, 0xc9b8aa);
      stringer.rotation.y = Math.PI / 2;
      stringer.position.set(x, -0.12, 0);
      pier.add(stringer);
    }
    batch.add(pier);
    this.addPosts(batch, kit, cell);
  }

  /** Posts at the corners that stand free; outer corners get a mooring head above the deck. */
  addPosts(batch, kit, cell) {
    const { gx, gz, h } = cell;
    if (this.columnAt(gx, gz).kind === 'pit') return;
    const { x, y, z } = this.map.gridToWorld(gx, gz, h);
    const isOpen = (dx, dz) => !this.map.isWalkable(gx + dx, gz + dz);
    const foot = this.waterLevelAt(gx, gz) ?? y - 0.95;
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const open = Number(isOpen(sx, 0)) + Number(isOpen(0, sz));
      if (open === 0) continue;
      const head = open === 2 ? y + 0.17 : y - 0.06;
      const post = part(new THREE.CylinderGeometry(0.05, 0.06, head - foot + 0.2, 7), kit.planks, 0xd8c6b4);
      post.position.set(x + sx * 0.45, (head + foot - 0.2) / 2, z + sz * 0.45);
      batch.add(post);
    }
  }

  /** Boxes for picking, as [{ gx, gz, walkable, box }]. */
  createSolids() {
    const solids = [];
    for (const { cell, kind, top } of this.columns.values()) {
      const { gx, gz } = cell;
      const { x, y, z } = this.map.gridToWorld(gx, gz, cell.h);
      const add = (low, high, walkable, [x0, x1, z0, z1] = [-0.5, 0.5, -0.5, 0.5]) => {
        const [min, max] = [new THREE.Vector3(x + x0, low, z + z0), new THREE.Vector3(x + x1, high, z + z1)];
        solids.push({ gx, gz, walkable, box: new THREE.Box3(min, max) });
      };
      const walkable = this.map.isWalkable(gx, gz);
      const isDeck = cell.t === 'bridge' || cell.t === 'wood';
      if (kind !== 'sky') add(BASE_Y, cell.ford ? y : top, walkable && !isDeck);
      if (isDeck) add(y - DECK_THICKNESS, y, walkable);
      if (!cell.stair) continue;
      stepRanges(cell.stair).forEach((range, i) => add(y, y + STEP_RISE * (i + 1), walkable, range));
    }
    return solids;
  }
}

/** Footprints of the three steps inside a tile, lowest first, as [x0, x1, z0, z1]. */
function stepRanges(direction) {
  return [0, 1, 2].map((step) => {
    const [near, far] = [0.5 - step / STEPS, -0.5];
    return {
      n: [-0.5, 0.5, far, near],
      s: [-0.5, 0.5, -near, -far],
      w: [far, near, -0.5, 0.5],
      e: [-near, -far, -0.5, 0.5],
    }[direction];
  });
}
