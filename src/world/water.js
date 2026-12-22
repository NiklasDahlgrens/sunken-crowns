import * as THREE from 'three';
import { createBillboards } from './billboards.js';
import { hash2, part, roughen } from './shapes.js';
import { BASE_Y } from './terrain.js';
import { colourWater, fallMaterial, mistMaterial, surfaceMaterial } from './waterMaterials.js';

// Rivers, ponds and waterfalls: where the water stands, which way it runs, and what it meets.

const LIP = 0.2; // visible thickness of the water where it ends at open sky
const SPLASH = 3.2; // foam under a waterfall reaches this much further than along a bank

// The shader's attributes `edges` and `corners` come in this order.
const SIDES = [{ dx: -1, dz: 0 }, { dx: 1, dz: 0 }, { dx: 0, dz: -1 }, { dx: 0, dz: 1 }];
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const NO_FOAM = [0, 0, 0, 0];

export class Water {
  constructor(world, terrain, theme) {
    this.world = world;
    this.terrain = terrain;
    colourWater(theme.water);
    this.falls = (world.mapDef.props?.waterfalls ?? []).map((spec) => this.describeFall(spec)).filter(Boolean);
    this.currents = this.findCurrents();
  }

  /** A waterfall sits between two tiles and drops from the higher water into the lower, or into the sky. */
  describeFall({ gx, gz, height, y, edge }) {
    const alongX = !Number.isInteger(gx);
    const before = [Math.floor(gx), Math.floor(gz)];
    const after = [Math.ceil(gx), Math.ceil(gz)];
    const levels = [before, after].map((cell) => this.terrain.waterLevelAt(...cell) ?? -Infinity);
    const top = Math.max(...levels);
    if (top === -Infinity) return null;
    const forward = levels[0] === top;
    const direction = alongX ? [1, 0] : [0, 1];
    const pool = Math.min(...levels);
    const endsInSky = edge || pool === -Infinity;
    return {
      source: forward ? before : after,
      direction: forward ? direction : direction.map((d) => 0 - d),
      brink: this.world.gridToWorld(gx, gz, 0).setY(top),
      drop: top - (endsInSky ? y - height / 2 : pool),
      edge: !!edge,
    };
  }

  fallAt(gx, gz, dx, dz) {
    const runsHere = ({ source: [x, z], direction: [ox, oz] }) => x === gx && z === gz && ox === dx && oz === dz;
    return this.falls.find(runsHere);
  }

  /** Direction of the current per cell: every body of water runs toward its waterfalls. */
  findCurrents() {
    const { terrain } = this;
    const currents = new Map();
    let front = [];
    for (const { source, direction } of this.falls) {
      currents.set(terrain.key(...source), direction);
      front.push(source);
    }
    while (front.length > 0) {
      const next = [];
      for (const [gx, gz] of front) {
        for (const { dx, dz } of SIDES) {
          const [x, z] = [gx + dx, gz + dz];
          const isSameWater = terrain.waterLevelAt(x, z) === terrain.waterLevelAt(gx, gz);
          if (!isSameWater || currents.has(terrain.key(x, z))) continue;
          currents.set(terrain.key(x, z), [-dx, -dz]);
          next.push([x, z]);
        }
      }
      front = next;
    }
    return currents;
  }

  /** Average current of the cells around a tile corner, so that rivers bend instead of breaking. */
  currentAt(gx, gz, sx, sz) {
    let [x, z] = [0, 0];
    for (const [dx, dz] of [[0, 0], [sx, 0], [0, sz], [sx, sz]]) {
      const [cx, cz] = this.currents.get(this.terrain.key(gx + dx, gz + dz)) ?? [0, 0];
      x += cx;
      z += cz;
    }
    const length = Math.hypot(x, z);
    return length < 0.01 ? [0, 0] : [x / length, z / length];
  }

  /** How strongly foam gathers toward a neighbour: 0 for open water, more below a waterfall and around a ford. */
  foamToward(gx, gz, dx, dz) {
    const { terrain } = this;
    if (this.world.getCell(gx, gz).ford) return SPLASH;
    const level = terrain.waterLevelAt(gx, gz);
    const neighbour = terrain.waterLevelAt(gx + dx, gz + dz);
    if (neighbour === level) return 0;
    if (neighbour > level && this.fallAt(gx + dx, gz + dz, -dx, -dz)) return SPLASH;
    return this.fallAt(gx, gz, dx, dz) ? 0 : 1;
  }

  /** Adds banks to the solid batch and returns the meshes of the moving water. */
  build(solid, kit) {
    const surface = this.buildSurface(solid, kit);
    const spray = [];
    if (this.falls.length > 0) {
      const falls = new THREE.Mesh(this.buildFallGeometry(), fallMaterial);
      falls.renderOrder = 1;
      spray.push(falls, createBillboards(this.describeMist(), mistMaterial, 4));
    }
    return { surface, spray };
  }

  buildSurface(solid, kit) {
    const { terrain, world } = this;
    const data = { position: [], normal: [], place: [], edges: [], corners: [], flow: [] };
    const addQuad = (corners, normal, edges, cornerFoam) => {
      for (const i of [0, 1, 2, 0, 2, 3]) {
        const { position, place, flow } = corners[i];
        data.position.push(...position);
        data.place.push(...place);
        data.flow.push(...flow);
        data.normal.push(...normal);
        data.edges.push(...edges);
        data.corners.push(...cornerFoam);
      }
    };
    terrain.forEachCell(({ gx, gz }) => {
      const level = terrain.waterLevelAt(gx, gz);
      if (level === undefined) return;
      const { x, z } = world.gridToWorld(gx, gz);
      const edges = SIDES.map(({ dx, dz }) => this.foamToward(gx, gz, dx, dz));
      const cornerFoam = CORNERS.map(([dx, dz]) => Math.min(1, this.foamToward(gx, gz, dx, dz)));
      const corner = (sx, sz) => ({
        position: [x + sx * 0.5, level, z + sz * 0.5],
        place: [sx * 0.5 + 0.5, sz * 0.5 + 0.5],
        flow: this.currentAt(gx, gz, sx, sz),
      });
      addQuad([corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)], [0, 1, 0], edges, cornerFoam);

      for (const { dx, dz } of SIDES) {
        const neighbour = terrain.columnAt(gx + dx, gz + dz);
        if (neighbour.top >= level - 0.01 || this.fallAt(gx, gz, dx, dz)) continue;
        this.addBank(solid, kit, { gx, gz, dx, dz, level });
        if (neighbour.top > BASE_Y) continue;
        const end = (side, y) => ({
          position: [x + dx * 0.502 - dz * side * 0.5, y, z + dz * 0.502 + dx * side * 0.5],
          place: [0.5, 0.5],
          flow: [0, 0],
        });
        const lip = [end(1, level - LIP), end(-1, level - LIP), end(-1, level), end(1, level)];
        addQuad(lip, [dx, 0, dz], NO_FOAM, NO_FOAM);
      }
    });
    if (data.position.length === 0) return null;
    const geometry = new THREE.BufferGeometry();
    const sizes = { position: 3, normal: 3, place: 2, edges: 4, corners: 4, flow: 2 };
    for (const [name, size] of Object.entries(sizes)) {
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(data[name], size));
    }
    const mesh = new THREE.Mesh(geometry, surfaceMaterial);
    mesh.receiveShadow = true;
    return mesh;
  }

  /** Boulders that keep the water from running off an open side. */
  addBank(solid, kit, { gx, gz, dx, dz, level }) {
    const { x, z } = this.world.gridToWorld(gx, gz);
    for (let i = 0; i < 4; i++) {
      const seed = gx * 7 + gz * 13 + dx * 3 + dz * 5 + i;
      const radius = 0.13 + hash2(seed, 1) * 0.08;
      const stone = part(roughen(new THREE.IcosahedronGeometry(radius, 1), radius * 0.16, seed), kit.rock);
      const along = (i + 0.5) / 4 - 0.5 + (hash2(seed, 2) - 0.5) * 0.08;
      stone.position.set(x + dx * 0.45 - dz * along, level - 0.03, z + dz * 0.45 + dx * along);
      stone.scale.set(1.15, 0.8, 1.15);
      stone.rotation.y = seed;
      solid.add(stone);
    }
  }

  /** A sheet of water that rolls over the brink and falls in a shallow curve. */
  buildFallGeometry() {
    const [columns, rows] = [8, 18];
    const position = [];
    const stream = [];
    const reach = [];
    const index = [];
    for (const { brink, direction: [dx, dz], drop, edge } of this.falls) {
      const base = position.length / 3;
      const lead = 0.18; // how far upstream the sheet starts
      const roll = 0.11;
      const length = lead + drop;
      for (let row = 0; row <= rows; row++) {
        const along = (row / rows) ** 1.35 * length;
        const fallen = Math.max(0, along - lead);
        const curl = roll * (1 - Math.exp(-fallen / roll));
        const out = along < lead ? along - lead : curl + (edge ? 0.055 : 0.02) * fallen;
        const y = brink.y + 0.012 - (fallen - curl * 0.6);
        const width = edge ? 0.5 - 0.05 * Math.min(1, fallen / 2) : 0.5;
        for (let column = 0; column <= columns; column++) {
          const across = (column / columns) * 2 - 1;
          const bulge = Math.min(1, fallen * 3) * 0.035 * Math.cos(across * 4.5);
          position.push(
            brink.x + dx * (out + bulge) - dz * across * width,
            Math.min(y, brink.y + 0.012),
            brink.z + dz * (out + bulge) + dx * across * width
          );
          stream.push(across, along);
          reach.push(edge ? length : length * 3);
        }
      }
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const a = base + row * (columns + 1) + column;
          index.push(a, a + columns + 1, a + 1, a + 1, a + columns + 1, a + columns + 2);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('stream', new THREE.Float32BufferAttribute(stream, 2));
    geometry.setAttribute('reach', new THREE.Float32BufferAttribute(reach, 1));
    geometry.setIndex(index);
    return geometry;
  }

  /** Spray at the foot of every fall and a little at its brink. */
  describeMist() {
    const mist = { spot: [], drift: [], look: [] };
    this.falls.forEach(({ brink, direction: [dx, dz], drop, edge }, fall) => {
      const count = edge ? 16 : 9;
      for (let i = 0; i < count; i++) {
        const seed = fall * 31 + i;
        const across = (hash2(seed, 1) - 0.5) * 0.9;
        const atFoot = edge ? i % 4 !== 0 : true;
        const down = !atFoot ? 0.12 : edge ? drop * (0.62 + hash2(seed, 2) * 0.42) : drop;
        const out = 0.16 + (atFoot && edge ? drop * 0.05 : 0);
        mist.spot.push([brink.x + dx * out - dz * across, brink.y - down, brink.z + dz * out + dx * across]);
        const push = atFoot ? 0.35 : 0.18;
        const lift = edge && atFoot ? -0.25 : 0.16;
        mist.drift.push([dx * push - dz * across * 0.5, lift, dz * push + dx * across * 0.5]);
        const size = !atFoot ? 0.16 : edge ? 0.55 + hash2(seed, 3) * 0.6 : 0.2 + hash2(seed, 3) * 0.14;
        mist.look.push([size, hash2(seed, 4), atFoot && edge ? 0.22 : 0.55, atFoot && edge ? 0.5 : 0.6]);
      }
    });
    return mist;
  }
}
