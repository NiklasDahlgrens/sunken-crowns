// Boss phases, the help a boss calls and guards that hold their post.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  createEnemyUnit,
  createGrid,
  getHpAfter,
  isOnHold,
  resolveSkill,
  startTurn,
  tileKey,
} from '../src/battle/rules.js';
import { ENEMY_ARCHETYPES, SKILLS } from '../src/data/roster.js';
import { createFighter, openField, sketchMap } from './helpers/battle.mjs';

const field = createGrid(openField(9, 9));
const noCrit = () => 0.999;

const strike = (attacker, target, units, grid = field) =>
  resolveSkill({
    grid, units, attacker, skill: SKILLS.basic_melee, gx: target.gx, gz: target.gz, rng: noCrit,
  }).events;

/** A hero next to a boss with the given phases. */
function bossFight(phases, { boss = {}, hero = {} } = {}) {
  const attacker = createFighter({ id: 'hero', team: 'player', gx: 4, gz: 5, ...hero });
  const target = createFighter({ id: 'boss', gx: 4, gz: 4, dir: { x: 0, z: 1 }, isBoss: true, phases, ...boss });
  return { hero: attacker, boss: target, units: [attacker, target] };
}

describe('boss phases', () => {
  const rage = { hpBelow: 0.5, name: 'Rage', line: 'Enough!', stats: { atk: 4, spd: 1 } };

  test('begin once the HP falls below their share, and only once', () => {
    const { hero, boss, units } = bossFight([rage], { boss: { hp: 72 } });
    assert.deepEqual(strike(hero, boss, units).map((e) => e.type), ['damage']);
    assert.equal(boss.hp, 50, 'exactly half is not below half');
    const events = strike(hero, boss, units);
    assert.deepEqual(events[1], { type: 'phase', unit: boss, phase: rage });
    assert.deepEqual([boss.stats.atk, boss.stats.spd, boss.phaseIndex], [24, 11, 1]);
    assert.equal(strike(hero, boss, units).length, 1);
    assert.equal(boss.stats.atk, 24);
  });

  test('the blow that starts one leaves the boss standing, the next may finish it', () => {
    const { hero, boss, units } = bossFight([rage], { hero: { stats: { atk: 900 } } });
    assert.deepEqual([getHpAfter(boss, 30), getHpAfter(boss, 999)], [70, 1]);
    const [hit, phase] = strike(hero, boss, units);
    assert.deepEqual([hit.killed, hit.hp, boss.hp, boss.alive, phase.type], [false, 1, 1, true, 'phase']);
    assert.ok(hit.amount > 100, 'the full blow is still shown');
    assert.equal(getHpAfter(boss, 999), 0);
    assert.equal(strike(hero, boss, units)[0].killed, true);
  });

  test('one blow can carry the boss through several phases, in their order', () => {
    const phases = [[0.7, 'One'], [0.4, 'Two'], [0.05, 'Three']].map(([hpBelow, name]) => ({ hpBelow, name }));
    const { hero, boss, units } = bossFight(phases, { hero: { stats: { atk: 900 } } });
    const events = strike(hero, boss, units);
    assert.deepEqual(events.slice(1).map((e) => e.phase.name), ['One', 'Two', 'Three']);
    assert.equal(boss.hp, 1);
  });

  test('can replace the skills without touching the shared data', () => {
    const phase = { hpBelow: 0.9, name: 'Storm', skills: ['frost_bind'] };
    const { hero, boss, units } = bossFight([phase], { boss: { skills: ['haribon_dive'] } });
    strike(hero, boss, units);
    assert.deepEqual(boss.skills, ['frost_bind']);
    boss.skills.push('gale_kampilan');
    assert.deepEqual(phase.skills, ['frost_bind']);
  });

  test('a burn can trigger one too', () => {
    const { boss, units } = bossFight([rage], { boss: { hp: 55, statuses: { burn: 1 } } });
    const events = startTurn(field, boss, units);
    assert.deepEqual(events.map((e) => e.type), ['damage', 'phase']);
  });

  test('a phase nobody can reach does not make the boss immortal', () => {
    const { hero, boss, units } = bossFight([{ hpBelow: 0, name: 'Never' }], { boss: { hp: 1 } });
    assert.equal(strike(hero, boss, units)[0].killed, true);
  });

  test('archetypes hand their phases to the unit', () => {
    const { phases = [] } = ENEMY_ARCHETYPES.crimson_lancer;
    assert.deepEqual(createEnemyUnit({ archetype: 'crimson_lancer', gx: 0, gz: 0 }, 0).phases, phases);
  });
});

describe('summons', () => {
  const calling = (...summon) => [{ hpBelow: 0.99, name: 'Call', summon }];
  const lancer = (gx, gz, level = 2) => ({ archetype: 'crimson_lancer', gx, gz, level });
  const summoned = (events) => events.filter((e) => e.type === 'summon').map((e) => e.unit);

  test('join the battle on their tiles, right after the phase event', () => {
    const { hero, boss, units } = bossFight(calling(lancer(0, 0), lancer(8, 0, 3)));
    const events = strike(hero, boss, units);
    assert.deepEqual(events.map((e) => e.type), ['damage', 'phase', 'summon', 'summon']);
    const [first, second] = summoned(events);
    assert.deepEqual([first.gx, first.gz, first.level, second.gx, second.level], [0, 0, 2, 8, 3]);
    assert.deepEqual(units.slice(2), [first, second]);
    assert.deepEqual([first.team, first.ct, first.hp], ['enemy', 0, first.stats.maxHp]);
    assert.equal(new Set(units.map((u) => u.id)).size, 4);
  });

  test('take the nearest free tile when theirs is taken or not walkable', () => {
    const grid = createGrid(sketchMap('1 1 1 1 ~', '1 1 1 1 ~', '1 1 1 1 ~'));
    const { hero, boss, units } = bossFight(calling(lancer(4, 1), lancer(1, 1), lancer(99, 99)), {
      boss: { gx: 1, gz: 1 },
      hero: { gx: 1, gz: 2 },
    });
    const places = summoned(strike(hero, boss, units, grid)).map((u) => tileKey(u.gx, u.gz));
    assert.deepEqual(places, ['3,1', '1,0', '3,2']);
  });

  test('stay away when not a single tile is free', () => {
    const grid = createGrid(sketchMap('1 1 ~'));
    const { hero, boss, units } = bossFight(calling(lancer(2, 0)), {
      boss: { gx: 0, gz: 0 },
      hero: { gx: 1, gz: 0 },
    });
    assert.deepEqual(strike(hero, boss, units, grid).map((e) => e.type), ['damage', 'phase']);
    assert.equal(units.length, 2);
  });

  test('come with the veteran levels of the contract', () => {
    const { hero, boss, units } = bossFight(calling(lancer(0, 0, 2)), { boss: { extraLevels: 3 } });
    assert.equal(summoned(strike(hero, boss, units))[0].level, 5);
  });
});

describe('guards on hold', () => {
  const guard = (fields) => createFighter({ id: 'guard', gx: 4, gz: 4, hold: 3, ...fields });
  const hero = (gx, gz, fields) => createFighter({ id: 'hero', team: 'player', gx, gz, ...fields });

  test('keep their post until a foe is within that many steps', () => {
    const unit = guard();
    assert.equal(isOnHold(field, [unit, hero(4, 0)], unit), true);
    assert.equal(isOnHold(field, [unit, hero(4, 1)], unit), false);
    assert.equal(isOnHold(field, [unit, hero(4, 1, { alive: false })], unit), true);
    assert.equal(isOnHold(field, [unit, hero(4, 1, { team: 'enemy' })], unit), true);
  });

  test('count steps around water, not across it', () => {
    const grid = createGrid(sketchMap('1 ~ 1', '1 ~ 1', '1 1 1'));
    const unit = guard({ gx: 0, gz: 0 });
    assert.equal(isOnHold(grid, [unit, hero(2, 0)], unit), true);
    assert.equal(isOnHold(grid, [unit, hero(1, 2)], unit), false);
  });

  test('once alarmed they stay alarmed', () => {
    const unit = guard();
    const visitor = hero(4, 2);
    startTurn(field, unit, [unit, visitor]);
    visitor.gz = 0;
    assert.deepEqual([unit.hold, isOnHold(field, [unit, visitor], unit)], [0, false]);
  });

  test('any damage alarms them', () => {
    const unit = guard({ dir: { x: 0, z: 1 } });
    const sniper = hero(4, 8);
    resolveSkill({
      grid: field, units: [unit, sniper], attacker: sniper, skill: SKILLS.basic_bow, gx: 4, gz: 4, rng: noCrit,
    });
    assert.equal(unit.hold, 0);
  });

  test('a spawn point sets it, other units have none', () => {
    const spawn = { archetype: 'crimson_lancer', gx: 1, gz: 1 };
    assert.equal(createEnemyUnit({ ...spawn, hold: 4 }, 0).hold, 4);
    const free = createEnemyUnit(spawn, 0);
    assert.deepEqual([free.hold, isOnHold(field, [free], free)], [0, false]);
  });
});
