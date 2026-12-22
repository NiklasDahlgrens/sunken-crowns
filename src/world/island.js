import { createRng } from './paint.js';
import { crag, part, shadeVertices } from './shapes.js';
import { BASE_Y } from './terrain.js';

/** Hangs craggy rock under the tiles of any map: short at the rim, deep where the island is broad. */
export function buildIsland(batch, kit, terrain, falls) {
  const rnd = createRng(terrain.columns.size * 97 + terrain.map.w);
  for (const { cell, inland } of findGround(terrain)) {
    // Every rim tile gets its own rock; further in some are enough, because the rocks grow wider.
    if (inland > 0 && (cell.gx + cell.gz * 2) % (inland > 1 ? 5 : 3) !== 0) continue;
    const { x, z } = terrain.map.gridToWorld(cell.gx, cell.gz);
    const radius = 0.76 + Math.min(inland, 3) * 0.42 + rnd() * 0.14;
    const depth = 0.85 + inland * 1.35 + rnd() * 0.55;
    const [ox, oz] = [(rnd() - 0.5) * 0.2, (rnd() - 0.5) * 0.2];
    const rock = crag(radius, depth, rnd).translate(x + ox, BASE_Y + 0.02, z + oz);
    carveBehind(rock, falls);
    shadeVertices(rock, (_x, y, _z, ny) => glowFromBelow(BASE_Y - y, Math.max(0, -ny)));
    batch.add(part(rock, kit.rock));
  }
}

/** Pushes rock back where it would poke through the water that falls over the rim. */
function carveBehind(rock, falls) {
  const { position } = rock.attributes;
  for (const { brink, direction: [dx, dz], edge } of falls) {
    if (!edge) continue;
    for (let i = 0; i < position.count; i++) {
      const [x, z] = [position.getX(i), position.getZ(i)];
      const beside = Math.abs((x - brink.x) * dz - (z - brink.z) * dx);
      const excess = (x - brink.x) * dx + (z - brink.z) * dz - Math.max(0, beside - 0.8) + 0.05;
      if (excess <= 0) continue;
      position.setX(i, x - dx * excess);
      position.setZ(i, z - dz * excess);
    }
  }
  rock.computeVertexNormals();
}

/** Ground cells with their distance to the open sky, in tiles. */
function findGround(terrain) {
  const solid = [...terrain.columns.values()].filter(({ kind }) => kind !== 'sky');
  const inland = new Map();
  const isSky = (gx, gz) => {
    const { kind } = terrain.columnAt(gx, gz);
    return kind === 'void' || kind === 'sky';
  };
  let front = solid.filter(({ cell: { gx, gz } }) =>
    [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => isSky(gx + dx, gz + dz))
  );
  for (let distance = 0; front.length > 0; distance++) {
    front.forEach((column) => inland.set(column, distance));
    front = solid.filter(
      (column) =>
        !inland.has(column) &&
        front.some(({ cell }) => Math.abs(cell.gx - column.cell.gx) + Math.abs(cell.gz - column.cell.gz) === 1)
    );
  }
  return solid.map((column) => ({ cell: column.cell, inland: inland.get(column) }));
}

/** Clouds throw light back at overhanging rock. Further down it turns pale and cool, like everything far away. */
function glowFromBelow(depth, overhang) {
  const t = Math.min(1, depth / 5);
  const bounce = 1.7 + overhang * 3.4;
  return [bounce * (1 + 0.1 * t), bounce * (1 + 0.35 * t), bounce * (1 + 0.8 * t)];
}
