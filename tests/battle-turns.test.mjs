// Turn order by Speed, the start-of-turn upkeep and how long statuses last.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  advanceClock,
  applyWaitBonus,
  createGrid,
  forecastTurnOrder,
  getBattleResult,
  getMoveRange,
  resolveSkill,
  startTurn,
} from '../src/battle/rules.js';
import { SKILLS } from '../src/data/roster.js';
import { createFighter, createRng, openField, sketchMap } from './helpers/battle.mjs';

const field = createGrid(openField(9, 9));
const noCrit = () => 0.999;

/** Hands `unit` its next turn, whatever the clock says, and ends the turn before it. */
function takeTurn(unit, grid = field) {
  unit.ct = 1000;
  assert.equal(advanceClock([unit]), unit);
  return startTurn(grid, unit);
}

describe('turn order', () => {
  const runner = (id, spd, extra) => createFighter({ id, stats: { spd }, ...extra });

  test('the fastest unit acts first and pays 100 CT', () => {
    const units = [runner('slow', 8), runner('fast', 13), runner('mid', 10)];
    const first = advanceClock(units);
    assert.equal(first.id, 'fast');
    assert.equal(first.ct, 8 * 13 - 100);
    assert.deepEqual(units.map((u) => u.ct), [8 * 8, 4, 8 * 10]);
  });

  test('ties go to the higher Speed, then to the heroes, then by id', () => {
    const ready = (id, spd, team) => runner(id, spd, { team, ct: 100 });
    const units = [
      ready('b', 10, 'enemy'),
      ready('a', 10, 'enemy'),
      ready('z', 10, 'player'),
      ready('q', 11, 'enemy'),
    ];
    assert.deepEqual(units.map(() => advanceClock(units).id), ['q', 'z', 'a', 'b']);
  });

  test('double the Speed means double the turns', () => {
    const units = [runner('quick', 20), runner('steady', 10)];
    const turns = Array.from({ length: 30 }, () => advanceClock(units).id);
    assert.equal(turns.filter((id) => id === 'quick').length, 20);
  });

  test('the fallen and units without Speed never act, and nobody left means no turn', () => {
    const idle = [runner('fallen', 30, { alive: false }), runner('rooted', 0), runner('broken', NaN)];
    for (let i = 0; i < 5; i++) assert.equal(advanceClock([...idle, runner('ok', 5)]).id, 'ok');
    assert.equal(advanceClock(idle), null);
  });

  test('the forecast is the order the clock then deals out', () => {
    const rng = createRng(7);
    for (let round = 0; round < 60; round++) {
      const units = Array.from({ length: 8 }, (_, i) =>
        runner(`u${i}`, 6 + Math.floor(rng() * 14), {
          team: i % 2 ? 'enemy' : 'player',
          ct: Math.floor(rng() * 120),
          alive: rng() > 0.2,
        })
      );
      const active = advanceClock(units);
      if (!active) continue;
      const before = JSON.stringify(units);
      const forecast = forecastTurnOrder(units, active, 12).map((u) => u.id);
      assert.equal(JSON.stringify(units), before, 'looking ahead changes nothing');
      assert.deepEqual([active.id, ...Array.from({ length: 11 }, () => advanceClock(units).id)], forecast);
    }
  });

  test('waiting focuses: saves CT and restores 8 MP standing, 4 MP after moving', () => {
    const wait = (fields) => {
      const unit = createFighter({ mp: 10, ...fields });
      applyWaitBonus(unit);
      return [unit.ct, unit.mp];
    };
    assert.deepEqual(wait({ ct: 3 }), [27, 18]);
    assert.deepEqual(wait({ ct: 3, moved: true }), [15, 14]);
    assert.deepEqual(wait({ ct: 30 }), [40, 18]);
    assert.deepEqual(wait({ ct: 3, acted: true }), [3, 10]);
    assert.deepEqual(wait({ ct: 70 }), [70, 18], 'waiting never costs CT');
  });
});

describe('start of a turn', () => {
  test('clears the last turn and restores 2 MP, never above the maximum', () => {
    const unit = createFighter({ mp: 10, moved: true, acted: true, tilesMovedThisTurn: 3 });
    assert.deepEqual(startTurn(field, unit), []);
    assert.deepEqual([unit.mp, unit.moved, unit.acted, unit.tilesMovedThisTurn], [12, false, false, 0]);
    unit.mp = 39;
    startTurn(field, unit);
    assert.equal(unit.mp, 40);
  });

  test('a shrine heals 8 HP and restores 4 MP, silently when both are full', () => {
    const shrine = createGrid(sketchMap('1*'));
    const unit = createFighter({ hp: 87, mp: 30 });
    assert.deepEqual(startTurn(shrine, unit), [{ type: 'heal', unit, amount: 8, hp: 95, source: 'shrine', mp: 4 }]);
    assert.equal(unit.mp, 36);
    assert.deepEqual(startTurn(shrine, unit).map((e) => [e.type, e.amount, e.mp]), [['heal', 5, 2]]);
    assert.equal(unit.mp, 40);
    assert.deepEqual(startTurn(shrine, unit), []);
  });

  test('a burn can finish a unit off, and the fallen do nothing any more', () => {
    const unit = createFighter({ hp: 6, statuses: { burn: 2 } });
    const [event] = startTurn(field, unit);
    assert.deepEqual([event.type, event.source, event.hp, event.killed], ['damage', 'burn', 0, true]);
    assert.equal(unit.alive, false);
    const before = JSON.stringify(unit);
    assert.deepEqual(startTurn(field, unit), []);
    assert.equal(JSON.stringify(unit), before);
  });
});

describe('statuses count the unit’s own turns', () => {
  const use = (skillId, attacker, { gx, gz }, units) =>
    resolveSkill({ grid: field, units, attacker, skill: SKILLS[skillId], gx, gz, rng: noCrit });
  const foes = (fields) => [
    createFighter({ team: 'player', gx: 4, gz: 6 }),
    createFighter({ gx: 4, gz: 4, stats: { maxHp: 900 }, ...fields }),
  ];

  test('a burn hurts at the start of the next two turns', () => {
    const [mage, target] = foes();
    use('crimson_flare', mage, target, [mage, target]);
    field.surfaces.clear(); // isolate the burn status ticks from the newly ignited burning ground
    const ticks = [1, 2, 3].map(() => takeTurn(target).map((e) => e.amount));
    assert.deepEqual(ticks, [[10], [10], []]);
  });

  test('Aegis and a mark hold through one turn and end with the second', () => {
    for (const status of ['aegis', 'marked']) {
      const unit = createFighter({ statuses: { [status]: 2 } });
      const left = [1, 2, 3].map(() => (takeTurn(unit), unit.statuses[status]));
      assert.deepEqual(left, [1, 0, 0], status);
    }
  });

  test('a chill slows exactly the next two turns', () => {
    const unit = createFighter({ stats: { mov: 4 }, statuses: { chill: 2 } });
    const seen = [1, 2, 3].map(() => {
      takeTurn(unit);
      return [unit.statuses.chill, getMoveRange(unit)];
    });
    assert.deepEqual(seen, [[2, 2], [1, 2], [0, 4]]);
  });

  test('a chill costs two tiles but always leaves one, and never speeds anyone up', () => {
    const range = (mov) => getMoveRange(createFighter({ stats: { mov }, statuses: { chill: 1 } }));
    assert.deepEqual([5, 3, 2, 1, 0].map(range), [3, 1, 1, 1, 0]);
  });
});

test('a battle ends when one side has nobody standing', () => {
  const hero = createFighter({ team: 'player' });
  const enemy = createFighter();
  const fallen = (unit) => ({ ...unit, alive: false });
  assert.equal(getBattleResult([hero, enemy]), null);
  assert.equal(getBattleResult([hero, fallen(enemy)]), 'victory');
  assert.equal(getBattleResult([fallen(hero), enemy]), 'defeat');
});
