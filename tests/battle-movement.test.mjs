// Where units can walk, what their skills reach and which tiles are in danger.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  computeReachable,
  computeSkillTiles,
  computeTeamThreat,
  computeThreat,
  createGrid,
  faceToward,
  getSkillAffectedCoords,
  getSkillTargets,
} from '../src/battle/rules.js';
import { SKILLS } from '../src/data/roster.js';
import { createFighter, openField, sketchMap } from './helpers/battle.mjs';

const sorted = (keys) => [...keys].sort();
const field = createGrid(openField(9, 9));

describe('walking', () => {
  const walk = (grid, units, unit = units[0]) => sorted(computeReachable(grid, units, unit).keys());

  test('covers every tile within MOV steps, but not the unit’s own', () => {
    const unit = createFighter({ gx: 4, gz: 4, stats: { mov: 2 } });
    assert.equal(walk(field, [unit]).length, 12);
    assert.ok(!walk(field, [unit]).includes('4,4'));
  });

  test('goes around water, void and blocked tiles', () => {
    const grid = createGrid(sketchMap('1 ~ 1', '1 1# 1', '1 . 1', '1 1 1'));
    const unit = createFighter({ gx: 0, gz: 0, stats: { mov: 7 } });
    assert.deepEqual(walk(grid, [unit]), sorted(['0,1', '0,2', '0,3', '1,3', '2,3', '2,2', '2,1']));
  });

  test('climbs and drops only as far as the unit can jump', () => {
    const grid = createGrid(sketchMap('1 2 4 1'));
    const reach = (gx, jmp) => walk(grid, [createFighter({ gx, stats: { jmp } })]);
    assert.deepEqual(reach(0, 1), ['1,0']);
    assert.deepEqual(reach(0, 2), ['1,0', '2,0']);
    assert.deepEqual(reach(3, 1), []);
    assert.deepEqual(reach(3, 3), ['0,0', '1,0', '2,0']);
  });

  test('passes allies without stopping on them, and never passes foes', () => {
    const grid = createGrid(sketchMap('1 1 1 1'));
    const unit = createFighter({ gx: 0 });
    const other = (team, fields) => createFighter({ team, gx: 1, ...fields });
    assert.deepEqual(walk(grid, [unit, other('enemy')]), ['2,0', '3,0']);
    assert.deepEqual(walk(grid, [unit, other('player')]), []);
    assert.deepEqual(walk(grid, [unit, other('player', { alive: false })]), ['1,0', '2,0', '3,0']);
  });

  test('paths run tile by tile from the unit to the stop', () => {
    const unit = createFighter({ gx: 4, gz: 4 });
    for (const [key, path] of computeReachable(field, [unit], unit)) {
      assert.deepEqual(path[0], { gx: 4, gz: 4 });
      assert.equal(`${path.at(-1).gx},${path.at(-1).gz}`, key);
      const steps = path.slice(1).map((to, i) => Math.abs(to.gx - path[i].gx) + Math.abs(to.gz - path[i].gz));
      assert.ok(steps.every((step) => step === 1));
    }
  });
});

describe('aiming', () => {
  const unit = createFighter({ gx: 4, gz: 4 });

  test('respects the minimum and maximum range', () => {
    const bow = computeSkillTiles(field, unit, SKILLS.basic_bow);
    assert.equal(bow.size, 8 + 12 + 16);
    assert.ok(!bow.has('4,3') && bow.has('4,2') && bow.has('4,0'));
    assert.ok(computeSkillTiles(field, unit, SKILLS.sanctuary_cure).has('4,4'));
    assert.equal(computeSkillTiles(field, unit, undefined).size, 0);
  });

  test('piercing skills only aim in straight lines', () => {
    const line = computeSkillTiles(field, unit, SKILLS.dragon_sweep);
    assert.deepEqual(sorted(line), sorted(['3,4', '2,4', '5,4', '6,4', '4,3', '4,2', '4,5', '4,6']));
  });

  test('leaves out water, void and blocked tiles', () => {
    const grid = createGrid(sketchMap('1 ~ . 1# 1s'));
    const tiles = computeSkillTiles(grid, createFighter({ gx: 0 }), SKILLS.haribon_dive);
    assert.deepEqual([...tiles], ['4,0']);
  });

  test('area skills hit a cross, piercing ones the whole line', () => {
    const affected = (skillId, gx, gz) => getSkillAffectedCoords(unit, SKILLS[skillId], gx, gz);
    assert.deepEqual(affected('crimson_flare', 4, 2), [[4, 2], [5, 2], [3, 2], [4, 3], [4, 1]]);
    assert.deepEqual(affected('dragon_sweep', 5, 4), [[5, 4], [6, 4]]);
    assert.deepEqual(affected('basic_bow', 4, 1), [[4, 1]]);
  });

  test('targets are the living units of the right side, the centre first', () => {
    const foe = createFighter({ team: 'player', gx: 4, gz: 2 });
    const beside = createFighter({ team: 'player', gx: 5, gz: 2 });
    const fallen = createFighter({ team: 'player', gx: 3, gz: 2, alive: false });
    const ally = createFighter({ gx: 4, gz: 1 });
    const units = [unit, beside, foe, fallen, ally];
    assert.deepEqual(getSkillTargets(units, unit, SKILLS.crimson_flare, 4, 2), [
      { unit: foe, isSplash: false },
      { unit: beside, isSplash: true },
    ]);
    assert.deepEqual(getSkillTargets(units, unit, SKILLS.sanctuary_cure, 4, 2), [{ unit: ally, isSplash: true }]);
  });
});

test('units turn toward the axis with the larger distance', () => {
  const look = (dx, dz) => {
    const unit = createFighter({ gx: 4, gz: 4, dir: { x: 0, z: 1 } });
    faceToward(unit, 4 + dx, 4 + dz);
    return unit.dir;
  };
  assert.deepEqual(look(2, 1), { x: 1, z: 0 });
  assert.deepEqual(look(-1, -3), { x: 0, z: -1 });
  assert.deepEqual(look(-2, 2), { x: -1, z: 0 });
  assert.deepEqual(look(0, 0), { x: 0, z: 1 }, 'a unit does not turn toward its own tile');
});

describe('threat', () => {
  test('is everything the unit reaches by walking and then striking', () => {
    const unit = createFighter({ gx: 4, gz: 4, stats: { mov: 1 } });
    const threat = computeThreat(field, [unit], unit);
    const expected = [];
    for (let gz = 0; gz < 9; gz++) {
      for (let gx = 0; gx < 9; gx++) if (Math.abs(gx - 4) + Math.abs(gz - 4) <= 2) expected.push(`${gx},${gz}`);
    }
    assert.deepEqual(sorted(threat), sorted(expected));
  });

  test('shows the blind spot of an archer who cannot move away', () => {
    const grid = createGrid(sketchMap('1 1 1 1 1 1'));
    const archer = createFighter({ gx: 0, basicSkill: 'basic_bow', stats: { mov: 0 } });
    assert.deepEqual(sorted(computeThreat(grid, [archer], archer)), ['2,0', '3,0', '4,0']);
  });

  test('counts the splash of area skills', () => {
    const mage = createFighter({ gx: 0, gz: 0, basicSkill: 'imperial_flare', stats: { mov: 0 } });
    const threat = computeThreat(field, [mage], mage);
    assert.ok(threat.has('0,4'), 'one tile beyond the range of 3');
    assert.ok(!threat.has('0,5'));
  });

  test('needs a tile to aim at before anything can splash', () => {
    const grid = createGrid(sketchMap('1 1 1 ~ 1 1'));
    const mage = createFighter({ gx: 0, basicSkill: 'imperial_flare', stats: { mov: 0 } });
    assert.deepEqual(sorted(computeThreat(grid, [mage], mage)), ['0,0', '1,0', '2,0']);
  });

  test('looks ahead to the MP of the next turn', () => {
    const lancer = (mp) => createFighter({ gx: 4, gz: 4, mp, skills: ['haribon_dive'], stats: { mov: 0 } });
    const reach = (unit) => computeThreat(field, [unit], unit).has('4,0');
    assert.deepEqual([reach(lancer(9)), reach(lancer(10)), reach(lancer(12))], [false, true, true]);
  });

  test('shrinks when the unit is chilled and vanishes when it falls', () => {
    const unit = createFighter({ gx: 4, gz: 4, stats: { mov: 4 } });
    const free = computeThreat(field, [unit], unit).size;
    unit.statuses.chill = 2;
    assert.ok(computeThreat(field, [unit], unit).size < free);
    unit.alive = false;
    assert.equal(computeThreat(field, [unit], unit).size, 0);
  });

  test('the danger zone joins the threat of a whole team', () => {
    const units = [
      createFighter({ gx: 0, gz: 0, stats: { mov: 1 } }),
      createFighter({ gx: 8, gz: 8, stats: { mov: 1 } }),
      createFighter({ gx: 8, gz: 0, alive: false }),
      createFighter({ team: 'player', gx: 4, gz: 4 }),
    ];
    const zone = computeTeamThreat(field, units, 'enemy');
    const single = units.slice(0, 2).flatMap((unit) => [...computeThreat(field, units, unit)]);
    assert.deepEqual(sorted(zone), sorted(new Set(single)));
    assert.ok(!zone.has('8,0'));
  });
});
