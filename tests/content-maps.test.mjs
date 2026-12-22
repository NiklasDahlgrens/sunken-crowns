import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeReachable, createGrid, createHeroUnit, tileKey } from '../src/battle/rules.js';
import { BATTLE_MAPS } from '../src/data/battleMaps.js';
import { CHAPTERS } from '../src/data/chapters.js';
import { CONTRACTS } from '../src/data/contracts.js';

const TERRAIN = ['grass', 'stone', 'bridge', 'wood', 'water', 'void', 'shrine'];
const THEMES = ['highland', 'harbor', 'canyon', 'observatory', 'mist', 'drowned'];
const LIGHTING = ['storybook', 'day', 'golden', 'dawn', 'dusk', 'mist', 'starlight', 'abyss'];
const ASCENT = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

const eachCell = (map, visit) => map.cells.forEach((row, gz) => row.forEach((cell, gx) => visit(cell, gx, gz)));

function walkableTiles(map) {
  const grid = createGrid(map);
  const tiles = [];
  eachCell(map, (_, gx, gz) => grid.isWalkable(gx, gz) && tiles.push({ gx, gz }));
  return tiles;
}

/** Keys of all tiles a unit with JMP 1 can walk to, however long it takes. */
function walkFrom(map, start, units = []) {
  const stats = { maxHp: 1, maxMp: 1, mov: map.w * map.d, jmp: 1 };
  const walker = createHeroUnit('astrid', { level: 1, stats, ...start });
  return new Set([tileKey(start.gx, start.gz), ...computeReachable(createGrid(map), units, walker).keys()]);
}

/** Every prop that stands on tiles, as { kind, gx, gz, h }. Walls and waterfalls hang off the edges of theirs. */
function standingProps(map) {
  return Object.entries(map.props)
    .filter(([kind]) => !['walls', 'waterfalls', 'skiff'].includes(kind))
    .flatMap(([kind, value]) => [value].flat().map((prop) => ({ kind, ...prop })));
}

/** Where heroes and enemies stand when a battle on this map begins. */
const startTiles = (map) =>
  [...CHAPTERS, ...CONTRACTS]
    .filter((battle) => battle.map === map)
    .flatMap((battle) => [...(battle.deploySpots || battle.heroSpawns), ...battle.enemies]);

/** The tiles a prop stands on: one, or two when it is centered between them. */
function footTiles({ gx, gz }) {
  const span = (value) => [...new Set([Math.floor(value), Math.ceil(value)])];
  return span(gx).flatMap((x) => span(gz).map((z) => [x, z]));
}

for (const [key, map] of Object.entries(BATTLE_MAPS)) {
  test(`${key}: size, theme and cells follow the map format`, () => {
    assert.equal(map.id, key);
    assert.ok(map.name);
    assert.ok(THEMES.includes(map.theme), map.theme);
    assert.ok(LIGHTING.includes(map.defaultLighting), map.defaultLighting);
    assert.ok(map.w >= 8 && map.w <= 12 && map.d >= 8 && map.d <= 10, `${map.w}x${map.d}`);
    assert.equal(map.cells.length, map.d);
    for (const row of map.cells) assert.equal(row.length, map.w);
    eachCell(map, (cell, gx, gz) => {
      assert.ok(TERRAIN.includes(cell.t), `${gx},${gz}: ${cell.t}`);
      const [lowest, highest] = cell.t === 'void' ? [-1, -1] : [0, 5];
      assert.ok(cell.h >= lowest && cell.h <= highest, `${gx},${gz}: height ${cell.h}`);
    });
    for (const terrain of Object.keys(map.terrainLabels)) assert.ok(TERRAIN.includes(terrain), terrain);
  });

  test(`${key}: stairs lead up exactly one level, from a tile you can stand on`, () => {
    const grid = createGrid(map);
    eachCell(map, (cell, gx, gz) => {
      if (!cell.stair) return;
      const [dx, dz] = ASCENT[cell.stair];
      const top = grid.getCell(gx + dx, gz + dz);
      assert.ok(grid.isWalkable(gx + dx, gz + dz) && top.h === cell.h + 1, `top of the stairs at ${gx},${gz}`);
      const foot = grid.getCell(gx - dx, gz - dz);
      assert.ok(grid.isWalkable(gx - dx, gz - dz) && foot.h <= cell.h, `foot of the stairs at ${gx},${gz}`);
    });
  });

  test(`${key}: scenery stands on the ground, and every blocked tile shows why`, () => {
    const props = standingProps(map);
    for (const prop of props) {
      for (const [gx, gz] of footTiles(prop)) {
        assert.equal(map.cells[gz]?.[gx]?.h, prop.h, `${prop.kind} at ${prop.gx},${prop.gz}`);
      }
    }
    const covered = new Set(props.flatMap((prop) => footTiles(prop).map(([gx, gz]) => tileKey(gx, gz))));
    eachCell(map, (cell, gx, gz) => {
      if (cell.blocked) assert.ok(covered.has(tileKey(gx, gz)), `nothing stands on blocked tile ${gx},${gz}`);
    });
  });

  // +x and +z point toward the viewer.
  test(`${key}: no scenery stands in front of whoever takes its tile`, () => {
    const grid = createGrid(map);
    for (const { kind, gx, gz, ox = 0, oz = 0 } of standingProps(map)) {
      if (grid.isWalkable(gx, gz)) assert.ok(ox + oz < 0.1, `${kind} at ${gx},${gz}`);
    }
  });

  test(`${key}: nobody starts right behind scenery`, () => {
    for (const { kind, gx, gz, h, ox = 0, oz = 0 } of standingProps(map)) {
      const [x, z] = [gx + ox, gz + oz];
      for (const start of startTiles(map).filter((tile) => map.cells[tile.gz][tile.gx].h <= h)) {
        const aside = Math.abs(x - z - (start.gx - start.gz));
        const inFront = x + z - (start.gx + start.gz);
        const covers = aside < 0.5 && inFront > 0.1 && inFront <= 2;
        assert.ok(!covers, `${kind} at ${gx},${gz} covers ${start.gx},${start.gz}`);
      }
    }
  });

  test(`${key}: every tile can be reached with JMP 1`, () => {
    const tiles = walkableTiles(map);
    const reached = walkFrom(map, tiles[0]);
    for (const { gx, gz } of tiles) assert.ok(reached.has(tileKey(gx, gz)), `${gx},${gz} is cut off`);
  });

  test(`${key}: offers shrines and high ground on more than one level`, () => {
    const cells = walkableTiles(map).map(({ gx, gz }) => map.cells[gz][gx]);
    assert.ok(cells.filter((cell) => cell.t === 'shrine').length >= 2);
    assert.ok(new Set(cells.map((cell) => cell.h)).size >= 3);
  });
}
