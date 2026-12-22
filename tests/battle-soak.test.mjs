// Hundreds of whole battles with the planner on both sides. Every one has to end, and after every single turn the
// battle still has to make sense.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { planEnemyTurn } from '../src/battle/ai.js';
import {
  createEnemyUnit,
  createGrid,
  getBattleResult,
  getMoveRange,
  getSkillTargets,
  isInRange,
  tileKey,
} from '../src/battle/rules.js';
import { CHAPTERS } from '../src/data/chapters.js';
import { ENEMY_ARCHETYPES, HERO_DEFS, SKILLS } from '../src/data/roster.js';
import { createHero, createRng, measureBalance, playTurn, simulateBattle } from './helpers/battle.mjs';

const MAX_TURNS = 300;

// Everything the rules know that no story enemy uses: chill, drain, a self-ward, phases and summons.
SKILLS.soak_tide = { ...SKILLS.crimson_flare, id: 'soak_tide', inflict: 'chill', drain: 0.5 };
SKILLS.soak_vow = { ...SKILLS.gale_kampilan, id: 'soak_vow', knockback: true };
ENEMY_ARCHETYPES.soak_queen = {
  ...ENEMY_ARCHETYPES.synod_archmage,
  skills: ['soak_tide'],
  phases: [
    {
      hpBelow: 0.6,
      name: 'Rising tide',
      stats: { mag: 4, spd: 1 },
      summon: [{ archetype: 'crimson_lancer', gx: 4, gz: 2, level: 2 }],
    },
    {
      hpBelow: 0.3,
      name: 'Undertow',
      stats: { mov: 1 },
      skills: ['soak_tide', 'sanctuary_cure', 'soak_vow'],
      summon: [
        { archetype: 'imperial_mage', gx: 4, gz: 2, level: 2 },
        { archetype: 'imperial_archer', gx: 0, gz: 0 },
      ],
    },
  ],
};

/** A random party against random enemies on the tiles of a chapter. Two in three battles have the boss above. */
function createBattle(chapter, rng) {
  const roll = (n) => Math.floor(rng() * n);
  const shuffle = (list) => list.map((item) => [rng(), item]).sort(([a], [b]) => a - b).map(([, item]) => item);
  const partySize = Math.min(chapter.heroSpawns.length, 2 + roll(4));
  const heroIds = shuffle(Object.keys(HERO_DEFS));
  const heroes = chapter.heroSpawns
    .slice(0, partySize)
    .map(({ gx, gz }, i) => createHero({ id: heroIds[i], gx, gz, level: 1 + roll(9) }));
  const kinds = Object.keys(ENEMY_ARCHETYPES);
  const enemies = chapter.enemies.map(({ gx, gz }, i) => {
    const archetype = i === 0 && roll(3) > 0 ? 'soak_queen' : kinds[roll(kinds.length)];
    return createEnemyUnit({ archetype, gx, gz, level: 1 + roll(8), hold: roll(3) * 2 }, i, roll(2) * 3);
  });
  return { grid: createGrid(chapter.map), units: [...heroes, ...enemies], rng };
}

const takeSnapshot = (units) =>
  units.map((u) => ({ ...u, stats: { ...u.stats }, statuses: { ...u.statuses } }));

function checkUnits(grid, units) {
  const standing = units.filter((u) => u.alive);
  assert.equal(new Set(standing.map((u) => tileKey(u.gx, u.gz))).size, standing.length, 'a tile is shared');
  assert.equal(new Set(units.map((u) => u.id)).size, units.length, 'an id is used twice');
  for (const unit of units) {
    const { stats, statuses, hp, mp, ct, alive } = unit;
    const isWhole = Number.isInteger(hp) && Number.isInteger(mp) && Number.isInteger(ct);
    assert.ok(isWhole && hp >= 0 && hp <= stats.maxHp && mp >= 0 && mp <= stats.maxMp, `${unit.id}: ${hp}/${mp}`);
    assert.ok(ct >= 0 && ct < 200, `${unit.id} has ${ct} CT`);
    assert.equal(alive, hp > 0, `${unit.id} is neither dead nor alive`);
    assert.ok(Object.values(statuses).every((turns) => [0, 1, 2].includes(turns)), JSON.stringify(statuses));
    if (alive) assert.ok(grid.isWalkable(unit.gx, unit.gz), `${unit.id} stands on nothing`);
  }
}

/** `scene` is the battle as it was when the plan was made. */
function checkPlan(grid, scene, { unit, plan }) {
  const actor = scene.find((u) => u.id === unit.id);
  const at = (tile) => scene.find((u) => u.alive && u.gx === tile.gx && u.gz === tile.gz);
  const [start, ...steps] = plan.path;
  assert.deepEqual(start, { gx: actor.gx, gz: actor.gz }, 'the path starts somewhere else');
  assert.ok(steps.length <= getMoveRange(actor), 'the path is too long');
  steps.forEach((tile, i) => {
    const from = plan.path[i];
    assert.equal(Math.abs(tile.gx - from.gx) + Math.abs(tile.gz - from.gz), 1, 'the path has a gap');
    const climb = Math.abs(grid.getCell(tile.gx, tile.gz).h - grid.getCell(from.gx, from.gz).h);
    assert.ok(grid.isWalkable(tile.gx, tile.gz) && climb <= actor.stats.jmp, 'the path is not walkable');
    assert.ok((at(tile)?.team || actor.team) === actor.team, 'the path leads through a foe');
  });
  const stop = plan.path.at(-1);
  if (steps.length > 0) assert.equal(at(stop), undefined, 'the path ends on somebody');

  const { skill, tx, tz } = plan;
  if (skill?.target !== 'enemy') assert.ok(at(plan.face)?.team !== actor.team, 'looks at no foe');
  if (!skill) return;
  assert.ok([...actor.skills, actor.basicSkill].includes(skill.id), 'does not know the skill');
  assert.ok(actor.mp >= skill.mpCost, 'cannot pay for the skill');
  assert.ok(isInRange(stop, skill, tx, tz) && grid.isWalkable(tx, tz), 'the target is out of range');
  const ghost = { ...actor, ...stop };
  const cast = scene.map((u) => (u.id === actor.id ? ghost : u));
  assert.ok(getSkillTargets(cast, ghost, skill, tx, tz).length > 0, 'the skill hits nobody');
}

/** `before` is the battle as it was before the turn. */
function checkEvents(before, { units, events, exp }) {
  assert.ok(Number.isInteger(exp) && exp >= 0 && exp <= 75, `${exp} EXP`);
  const hp = new Map(before.map((u) => [u.id, u.hp]));
  for (const event of events) {
    const { type, unit } = event;
    if (type === 'summon') {
      assert.ok(units.includes(unit) && !hp.has(unit.id), 'the summoned unit is not new');
      hp.set(unit.id, unit.hp);
    }
    assert.ok(hp.get(unit.id) > 0 || type === 'steal', `${type} on the fallen ${unit.id}`);
    if (type === 'heal') assert.equal(event.hp, hp.get(unit.id) + event.amount);
    if (type === 'damage') {
      assert.ok(event.amount >= 4 && event.hp >= Math.max(0, hp.get(unit.id) - event.amount));
      assert.equal(event.killed, event.hp === 0);
    }
    if ('hp' in event) hp.set(unit.id, event.hp);
  }
  for (const unit of units) assert.equal(hp.get(unit.id), unit.hp, `events and HP of ${unit.id} disagree`);
}

describe('soak', () => {
  for (const chapter of CHAPTERS.slice(0, 3)) {
    test(`100 battles on the map of ${chapter.code} end and never break a rule`, () => {
      const seen = new Set();
      for (let seed = 1; seed <= 100; seed++) {
        const { grid, units, rng } = createBattle(chapter, createRng(seed));
        let scene;
        const planTurn = (state) => {
          scene = takeSnapshot(units);
          return planEnemyTurn(state);
        };
        let turns = 0;
        try {
          for (; !getBattleResult(units) && turns < MAX_TURNS; turns++) {
            const before = takeSnapshot(units);
            const turn = { units, ...playTurn({ grid, units, rng, planTurn }) };
            checkUnits(grid, units);
            if (turn.plan) checkPlan(grid, scene, turn);
            checkEvents(before, turn);
            turn.events.forEach(({ type, source, status }) => seen.add(source || status || type));
          }
          assert.ok(turns < MAX_TURNS, 'the battle never ends');
        } catch (cause) {
          throw new Error(`seed ${seed}, turn ${turns}: ${cause.message}`, { cause });
        }
      }
      const rules = ['skill', 'splash', 'shrine', 'drain', 'burn', 'marked', 'chill', 'aegis', 'phase', 'summon'];
      assert.deepEqual(rules.filter((name) => !seen.has(name)), [], 'the battles miss some rules');
    });
  }

  test('the same seed replays the same battle', () => {
    const [chapter] = CHAPTERS;
    const play = (seed) => {
      const log = [];
      const { result, turns } = simulateBattle({
        mapDef: chapter.map,
        heroes: chapter.heroSpawns,
        enemies: chapter.enemies,
        seed,
        onTurn: ({ unit, plan }) => log.push([unit.id, plan?.path, plan?.skill?.id, unit.hp]),
      });
      return { result, turns, log };
    };
    assert.deepEqual(play(5), play(5));
    assert.notDeepEqual(play(5).log, play(6).log);
  });
});

describe('balance', () => {
  // The level a party has when the story leads it there without any side battles.
  for (const [index, level] of [[0, 1], [1, 2], [2, 3]]) {
    const chapter = CHAPTERS[index];
    test(`${chapter.code} can be won at level ${level}`, () => {
      const { winRate, fallen } = measureBalance({
        mapDef: chapter.map,
        heroes: chapter.heroSpawns.map((spawn) => ({ ...spawn, level })),
        enemies: chapter.enemies,
      });
      assert.ok(winRate >= 0.9, `only ${winRate * 100}% victories`);
      assert.ok(fallen < chapter.heroSpawns.length / 2, `${fallen} heroes fall on average`);
    });
  }
});
