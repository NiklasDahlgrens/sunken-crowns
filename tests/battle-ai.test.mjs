// What the enemy planner does in situations a player would judge it by.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { planEnemyTurn } from '../src/battle/ai.js';
import {
  createEnemyUnit,
  createGrid,
  explorePaths,
  getDistance,
  getMoveRange,
  getSkillAffectedCoords,
  getUsableSkills,
  isInRange,
  resolveSkill,
  startTurn,
  tileKey,
} from '../src/battle/rules.js';
import { CHAPTERS } from '../src/data/chapters.js';
import { SKILLS } from '../src/data/roster.js';
import { createFighter, createRng, openField, sketchMap } from './helpers/battle.mjs';

const field = createGrid(openField(9, 9));
const hero = (gx, gz, fields) => createFighter({ team: 'player', gx, gz, ...fields });
const enemy = (gx, gz, fields) => createFighter({ gx, gz, ...fields });

/** The plan in short: where the unit ends up, what it uses and on which tile. */
function decide(units, { grid = field, unit = units[0] } = {}) {
  const plan = planEnemyTurn({ grid, units, unit });
  const { gx, gz } = plan.path.at(-1);
  return { plan, stop: { gx, gz }, at: tileKey(gx, gz), skill: plan.skill?.id, aim: tileKey(plan.tx, plan.tz) };
}

describe('attacking', () => {
  test('finishes off a weak hero rather than hitting a healthy one harder', () => {
    const frail = hero(3, 2, { stats: { def: 0 } });
    const weak = hero(5, 2, { hp: 15 });
    assert.equal(decide([enemy(4, 4), frail, weak]).aim, '5,2');
    weak.hp = 100;
    assert.equal(decide([enemy(4, 4), frail, weak]).aim, '3,2');
  });

  test('does not spend MP on a hero its free attack brings down', () => {
    const attacker = enemy(4, 4, { skills: ['oath_cleave'] });
    assert.equal(decide([attacker, hero(4, 3, { hp: 12 })]).skill, 'basic_melee');
    assert.equal(decide([attacker, hero(4, 3)]).skill, 'oath_cleave');
  });

  test('takes the more dangerous of two heroes it could finish', () => {
    for (const [meek, fierce] of [[3, 5], [5, 3]]) {
      const heroes = [hero(meek, 2, { hp: 5, stats: { atk: 5 } }), hero(fierce, 2, { hp: 5, stats: { atk: 60 } })];
      assert.equal(decide([enemy(4, 4), ...heroes]).aim, `${fierce},2`);
    }
  });

  test('knows that a boss does not fall before its last phase', () => {
    const phases = [{ hpBelow: 0.05, name: 'Last stand' }];
    const boss = enemy(3, 2, { hp: 10, isBoss: true, phases, stats: { atk: 60 } });
    const guard = enemy(5, 2, { hp: 10 });
    assert.equal(decide([hero(4, 4), boss, guard]).aim, '5,2');
    boss.phaseIndex = 1;
    assert.equal(decide([hero(4, 4), boss, guard]).aim, '3,2');
  });

  test('strikes from behind when it can get there', () => {
    const target = hero(4, 3, { dir: { x: 0, z: 1 } });
    assert.equal(decide([enemy(4, 4, { stats: { mov: 4 } }), target]).at, '4,2');
  });

  test('strikes from higher ground when there is some', () => {
    const grid = createGrid(sketchMap('1 1 1 1', '1 1 2 1', '1 1 1 1', '1 1 1 1'));
    const target = hero(1, 1, { dir: { x: 0, z: 1 } });
    assert.equal(decide([enemy(2, 3), target], { grid }).at, '2,1');
  });

  test('strikes a marked hero rather than an unmarked one', () => {
    for (const [plain, marked] of [[3, 5], [5, 3]]) {
      const heroes = [hero(plain, 2), hero(marked, 2, { statuses: { marked: 1 } })];
      assert.equal(decide([enemy(4, 4), ...heroes]).aim, `${marked},2`);
    }
  });

  test('prefers a blow with a useful extra to a slightly stronger one, unless the extra is wasted', () => {
    SKILLS.test_slash = { ...SKILLS.basic_melee, id: 'test_slash', power: 1.3 };
    const duel = { attacker: {}, target: {} };
    const cases = [
      [{ inflict: 'marked' }, duel],
      [{ inflict: 'burn' }, duel, { target: { statuses: { burn: 2 } } }],
      [{ inflict: 'chill' }, duel, { target: { statuses: { chill: 2 } } }],
      [{ delayCt: 35 }, { target: { ct: 80 } }, { target: { ct: 0 } }],
      [{ knockback: true }, duel],
      [{ drain: 0.5 }, { attacker: { hp: 40 } }, duel],
      [{ selfBuff: 'aegis' }, duel, { attacker: { statuses: { aegis: 2 } } }],
    ];
    for (const [extra, useful, wasted] of cases) {
      SKILLS.test_trick = { ...SKILLS.basic_melee, id: 'test_trick', power: 1.28, ...extra };
      const choose = ({ attacker, target }) =>
        decide([enemy(4, 4, { skills: ['test_slash', 'test_trick'], ...attacker }), hero(4, 3, target)]).skill;
      assert.equal(choose(useful), 'test_trick', JSON.stringify(extra));
      if (wasted) assert.equal(choose(wasted), 'test_slash', `wasted ${JSON.stringify(extra)}`);
    }
  });

  test('aims area skills at groups, even between them', () => {
    const mage = enemy(4, 7, { basicSkill: 'basic_staff', skills: ['imperial_flare'], stats: { mov: 0 } });
    assert.equal(decide([mage, hero(4, 5), hero(3, 4), hero(5, 4), hero(6, 6)]).aim, '4,4');
  });

  test('archers and mages strike from a distance and step back from melee', () => {
    for (const [basicSkill, range] of [['basic_bow', 4], ['basic_staff', 2]]) {
      const shooter = enemy(4, 4, { basicSkill });
      const { stop, skill } = decide([shooter, hero(4, 5)]);
      assert.equal(skill, basicSkill);
      assert.equal(getDistance(stop, { gx: 4, gz: 5 }), range);
    }
  });

  test('archers stay out of reach of whoever could hit back', () => {
    const lame = hero(4, 4, { stats: { mov: 0 } });
    const sniper = hero(0, 4, { basicSkill: 'basic_bow' });
    const { stop, aim } = decide([enemy(2, 1, { basicSkill: 'basic_bow', stats: { mov: 4 } }), lame, sniper]);
    assert.equal(aim, '4,4');
    assert.ok(getDistance(stop, sniper) > 7, `${stop.gx},${stop.gz} is in reach of the sniper`);
  });

  test('attacks where it can also heal a wounded neighbour', () => {
    const knight = enemy(4, 6, { skills: ['oath_cleave'] });
    const target = hero(4, 4, { dir: { x: 0, z: 1 } });
    assert.equal(decide([knight, target, enemy(3, 3, { hp: 30 })]).at, '3,4');
    assert.equal(decide([knight, target, enemy(5, 3, { hp: 30 })]).at, '5,4');
  });

  test('fights from a shrine when wounded', () => {
    const grid = createGrid(sketchMap('1 1 1', '1* 1 1s', '1 1 1', '1 1 1'));
    const target = hero(1, 1, { dir: { x: 0, z: -1 } });
    const bystanders = [enemy(1, 2, { id: 'ally' }), hero(1, 0)];
    const fight = (hp) => decide([enemy(1, 3, { hp, stats: { mov: 5 } }), target, ...bystanders], { grid }).at;
    assert.deepEqual([fight(100), fight(50)], ['2,1', '0,1']);
  });

  test('prefers cover to open ground if the attack is the same', () => {
    const grid = createGrid(sketchMap('1 1 1', '1s 1 1', '1 1 1', '1 1 1'));
    const target = hero(1, 1, { dir: { x: 0, z: -1 }, stats: { atk: 60 } });
    assert.equal(decide([enemy(1, 3, { stats: { mov: 5 } }), target, hero(1, 0)], { grid }).at, '1,2');
    const flanked = hero(1, 1, { dir: { x: 0, z: -1 }, stats: { atk: 60 } });
    const behind = enemy(1, 2, { id: 'ally' });
    assert.equal(decide([enemy(1, 3, { stats: { mov: 5 } }), flanked, hero(1, 0), behind], { grid }).at, '0,1');
  });
});

describe('support', () => {
  const healer = (gx, gz, fields) =>
    enemy(gx, gz, { id: 'healer', basicSkill: 'basic_staff', skills: ['sanctuary_cure'], ...fields });

  test('heals a badly wounded ally instead of attacking', () => {
    const wounded = enemy(4, 3, { hp: 25 });
    assert.equal(decide([healer(4, 5), wounded, hero(4, 7)]).skill, 'sanctuary_cure');
  });

  test('attacks while its allies are only scratched', () => {
    const scratched = enemy(4, 3, { hp: 90 });
    assert.equal(decide([healer(4, 5), scratched, hero(4, 7)]).skill, 'basic_staff');
  });

  test('heals itself when that is what is needed', () => {
    const { skill, stop, plan } = decide([healer(4, 4, { hp: 20 }), hero(4, 8)]);
    assert.equal(skill, 'sanctuary_cure');
    assert.ok(getDistance(stop, { gx: plan.tx, gz: plan.tz }) <= 1);
  });

  test('goes to an ally in need instead of joining the fight', () => {
    const wounded = enemy(4, 0, { hp: 20 });
    const near = decide([healer(4, 6), wounded, hero(0, 8)]);
    assert.equal(near.skill, 'sanctuary_cure');
    const far = decide([healer(8, 8, { stats: { mov: 2 } }), enemy(8, 0, { hp: 20 }), hero(0, 8)]);
    assert.deepEqual([far.skill, far.at], [undefined, '8,6']);
  });

  test('saves the ally who is about to fall before one who is safe', () => {
    const doomed = enemy(2, 4, { hp: 18 });
    const safe = enemy(6, 1, { hp: 16 });
    const threat = hero(1, 8, { stats: { mov: 5 } });
    const { plan } = decide([healer(4, 2, { stats: { mov: 1 } }), doomed, safe, threat]);
    assert.ok(getDistance(doomed, { gx: plan.tx, gz: plan.tz }) <= 1);
  });

  test('cleanses a burning, chilled ally at full health', () => {
    const ailing = enemy(4, 3, { statuses: { burn: 2, chill: 2, marked: 2 } });
    assert.equal(decide([healer(4, 5), ailing, hero(8, 8)]).skill, 'sanctuary_cure');
  });

  test('wards allies who are about to be hit, but not twice', () => {
    const guardian = enemy(4, 4, { id: 'guardian', skills: ['rose_aegis'] });
    const front = enemy(4, 5, { id: 'front' });
    const foes = [hero(3, 8), hero(5, 8)];
    assert.equal(decide([guardian, front, ...foes]).skill, 'rose_aegis');
    guardian.statuses.aegis = 2;
    front.statuses.aegis = 2;
    assert.notEqual(decide([guardian, front, ...foes]).skill, 'rose_aegis');
  });

  test('wards the whole front in the middle of a fight, but only once the last ward is gone', () => {
    const fight = (aegis) => {
      const front = [3, 4, 5].map((gx) => enemy(gx, 4, { statuses: { aegis }, skills: ['rose_aegis'] }));
      const foes = [3, 4, 5].map((gx) => hero(gx, 5, { stats: { atk: 40 } }));
      return decide([...front, ...foes], { unit: front[1] }).skill;
    };
    assert.deepEqual([0, 1, 2].map(fight), ['rose_aegis', 'basic_melee', 'basic_melee']);
  });
});

describe('closing in', () => {
  const map = (id) => createGrid(CHAPTERS.find((chapter) => chapter.id === id).map);

  /** Plays the unit's turns against a hero that just stands there. Returns how many it takes until it attacks. */
  function countTurnsToAttack(grid, unit, target) {
    const units = [unit, target];
    for (let turn = 1; turn <= 40; turn++) {
      const { skill, path } = planEnemyTurn({ grid, units, unit });
      Object.assign(unit, path.at(-1));
      if (skill) return turn;
    }
    return Infinity;
  }

  /** The fewest turns that can take, or null when there is no way to attack the target at all. */
  function countFewestTurns(grid, unit, target) {
    const canAttackFrom = (tile) =>
      getUsableSkills(unit, grid).some((skill) =>
        getSkillAffectedCoords(tile, { ...skill, linePierce: false }, target.gx, target.gz).some(
          ([gx, gz]) => grid.isWalkable(gx, gz) && isInRange(tile, skill, gx, gz, grid)
        )
      );
    const paths = [...explorePaths(grid, [unit, target], unit).values()];
    const steps = paths.filter((path) => canAttackFrom(path.at(-1))).map((path) => path.length - 1);
    return steps.length > 0 ? Math.max(1, Math.ceil(Math.min(...steps) / getMoveRange(unit, grid))) : null;
  }

  test('crosses the river by the bridge instead of stopping at the bank', () => {
    const cases = [
      [1, { archetype: 'crimson_lancer', gx: 7, gz: 2 }, [[7, 4], [8, 4], [7, 5]]],
      [1, { archetype: 'imperial_captain', gx: 5, gz: 0 }, [[7, 5]]],
      [2, { archetype: 'watchtower_warden', gx: 10, gz: 2 }, [[2, 4], [2, 6]]],
    ];
    for (const [chapter, spawn, heroTiles] of cases) {
      for (const [gx, gz] of heroTiles) {
        const unit = createEnemyUnit(spawn, 0);
        const target = hero(gx, gz, { stats: { maxHp: 999 } });
        const grid = map(chapter);
        grid.objects = [];
        const fewest = countFewestTurns(grid, unit, target);
        assert.equal(countTurnsToAttack(grid, unit, target), fewest, `${spawn.archetype} to ${gx},${gz}`);
      }
    }
  });

  test('takes the fastest route from anywhere to anywhere on every story map', () => {
    const rng = createRng(11);
    const pick = (list) => list[Math.floor(rng() * list.length)];
    const archetypes = ['crimson_lancer', 'imperial_archer', 'imperial_mage', 'corsair_captain'];
    for (const chapter of CHAPTERS) {
      const grid = createGrid(chapter.map);
      grid.objects = []; // pure pathfinding check without indirect keg detonations
      const tiles = chapter.map.cells.flatMap((row, gz) => row.map((_, gx) => [gx, gz]));
      const walkable = tiles.filter(([gx, gz]) => grid.isWalkable(gx, gz));
      for (let i = 0; i < 40; i++) {
        const [[gx, gz], [tx, tz]] = [pick(walkable), pick(walkable)];
        if (gx === tx && gz === tz) continue;
        const unit = createEnemyUnit({ archetype: pick(archetypes), gx, gz }, 0);
        const target = hero(tx, tz, { stats: { maxHp: 999 } });
        const fewest = countFewestTurns(grid, unit, target);
        if (fewest === null) continue;
        const label = `${chapter.code}: ${unit.name} from ${gx},${gz} to ${tx},${tz}`;
        assert.equal(countTurnsToAttack(grid, unit, target), fewest, label);
      }
    }
  });

  test('climbs around a cliff it cannot jump', () => {
    const grid = createGrid(sketchMap('1 1 1 1 1', '4 4 4 4 1', '1 1 1 1 1'));
    const unit = enemy(0, 0);
    assert.equal(countTurnsToAttack(grid, unit, hero(0, 2)), 3);
  });

  test('queues behind allies who block the only way', () => {
    const bridge = createGrid(sketchMap('1 1 1 1 1 1 1', '~ ~ ~ 1b ~ ~ ~', '1 1 1 1 1 1 1'));
    assert.equal(decide([enemy(0, 0), enemy(3, 1), hero(3, 2)], { grid: bridge }).at, '3,0');
    const bend = createGrid(sketchMap('1 1 1 1 1', '~ ~ ~ ~ 1', '1 1 1 1 1'));
    assert.equal(decide([enemy(0, 0), enemy(1, 2), hero(0, 2)], { grid: bend }).at, '3,0');
  });

  test('walks around allies when there is room', () => {
    const wall = [3, 4, 5].map((gx) => enemy(gx, 6, { id: `wall_${gx}` }));
    const units = [enemy(4, 4), ...wall, hero(4, 7)];
    Object.assign(units[0], decide(units).stop);
    assert.equal(decide(units).aim, '4,7');
  });

  test('does not wait in range of a skill it can never pay for', () => {
    const unit = enemy(4, 0, { skills: ['haribon_dive'], mp: 6, stats: { maxMp: 6 } });
    assert.equal(countTurnsToAttack(field, unit, hero(4, 4, { stats: { maxHp: 999 } })), 1);
    const far = enemy(4, 0, { skills: ['haribon_dive'], mp: 6, stats: { maxMp: 6, mov: 1 } });
    assert.equal(countTurnsToAttack(field, far, hero(4, 4, { stats: { maxHp: 999 } })), 3);
  });

  test('attacks even the toughest armour rather than standing around', () => {
    SKILLS.test_spark = { ...SKILLS.basic_staff, id: 'test_spark', maxRange: 3, mpCost: 20 };
    const mage = enemy(4, 4, { basicSkill: 'basic_staff', skills: ['test_spark'], stats: { mag: 0, mov: 0 } });
    const knight = hero(4, 7, { stats: { maxHp: 999, res: 99 }, statuses: { aegis: 2 } });
    assert.equal(decide([mage, knight]).skill, 'test_spark');
  });

  test('raises wards on the way without losing time', () => {
    const grid = createGrid(openField(3, 11));
    const knight = enemy(1, 0, { skills: ['rose_aegis'] });
    const units = [knight, hero(1, 10, { stats: { maxHp: 999, atk: 90, mov: 8 } })];
    const used = [];
    while (used.length < 9 && !used.includes('basic_melee')) {
      startTurn(grid, knight, units);
      const { path, skill, tx, tz } = planEnemyTurn({ grid, units, unit: knight });
      Object.assign(knight, path.at(-1));
      if (skill) resolveSkill({ grid, units, attacker: knight, skill, gx: tx, gz: tz, rng: () => 0.9 });
      used.push(skill?.id);
    }
    assert.deepEqual(used, ['rose_aegis', 'rose_aegis', 'basic_melee']);
  });

  test('takes higher ground on the way', () => {
    const rows = openField(9, 9);
    rows.cells[5][4] = { h: 2, t: 'grass' };
    const target = hero(4, 8, { stats: { mov: 0 } });
    assert.equal(decide([enemy(4, 2), target], { grid: createGrid(rows) }).at, '4,5');
    assert.equal(decide([enemy(4, 2), target]).at, '4,4');
  });

  test('gets as close as possible when there is no way at all', () => {
    const grid = createGrid(sketchMap('1 1 1 ~ ~ ~ ~ 1'));
    assert.equal(decide([enemy(0, 0), hero(7, 0)], { grid }).at, '2,0');
  });

  test('stops out of reach if that does not cost it a turn', () => {
    const { stop } = decide([enemy(4, 0), hero(4, 6, { stats: { mov: 2 } })]);
    assert.ok(getDistance(stop, { gx: 4, gz: 6 }) > 3, 'the hero reaches 3 tiles');
    assert.ok(getDistance(stop, { gx: 4, gz: 6 }) <= 4, 'and is in reach itself next turn');
  });
});

describe('guards on hold', () => {
  test('stay at their post and watch', () => {
    const guard = enemy(4, 1, { hold: 3 });
    const { plan, at } = decide([guard, hero(4, 7)]);
    assert.equal(at, '4,1');
    assert.deepEqual([plan.skill, plan.face], [undefined, { gx: 4, gz: 7 }]);
  });

  test('shoot from their post without leaving it', () => {
    const guard = enemy(4, 1, { hold: 2, basicSkill: 'basic_bow' });
    const { at, skill } = decide([guard, hero(4, 5)]);
    assert.deepEqual([at, skill], ['4,1', 'basic_bow']);
  });

  test('attack once somebody comes close', () => {
    const guard = enemy(4, 1, { hold: 3 });
    assert.equal(decide([guard, hero(4, 4)]).skill, 'basic_melee');
  });
});

describe('every plan', () => {
  test('ends facing the nearest foe unless the unit attacks', () => {
    const near = hero(4, 8);
    assert.deepEqual(decide([enemy(4, 0), hero(0, 8), near]).plan.face, { gx: 4, gz: 8 });
    const healer = enemy(4, 0, { hp: 20, basicSkill: 'basic_staff', skills: ['sanctuary_cure'] });
    const help = decide([healer, hero(0, 8), near]).plan;
    assert.deepEqual([help.skill.id, help.face], ['sanctuary_cure', { gx: 4, gz: 8 }]);
    const attack = decide([enemy(4, 0), hero(4, 1)]).plan;
    assert.ok(attack.skill && !('face' in attack));
  });

  test('starts on the unit’s own tile, also when it stays there', () => {
    const { plan } = decide([enemy(4, 4, { stats: { mov: 0 } }), hero(4, 8)]);
    assert.deepEqual(plan, { path: [{ gx: 4, gz: 4 }], face: { gx: 4, gz: 8 } });
  });

  test('is null when nobody is left to fight or to act', () => {
    const fallen = { alive: false };
    assert.equal(planEnemyTurn({ grid: field, units: [enemy(4, 4)], unit: enemy(4, 4) }), null);
    const lonely = [enemy(4, 4), hero(4, 5, fallen)];
    assert.equal(planEnemyTurn({ grid: field, units: lonely, unit: lonely[0] }), null);
    const dead = [enemy(4, 4, fallen), hero(4, 5)];
    assert.equal(planEnemyTurn({ grid: field, units: dead, unit: dead[0] }), null);
  });

  test('changes nothing and comes out the same every time', () => {
    const chapter = CHAPTERS[1];
    const grid = createGrid(chapter.map);
    const units = [
      ...chapter.heroSpawns.map(({ gx, gz }, i) => hero(gx, gz, { id: `hero_${i}`, hp: 40 + i * 10 })),
      ...chapter.enemies.map(createEnemyUnit),
    ];
    const before = structuredClone(units);
    for (const unit of units) {
      const plan = planEnemyTurn({ grid, units, unit });
      const copy = structuredClone(units);
      const again = planEnemyTurn({ grid, units: copy, unit: copy.find((u) => u.id === unit.id) });
      assert.deepEqual(plan, again);
    }
    assert.deepEqual(units, before);
  });
});

describe('advanced tactical awareness', () => {
  test('prefers knocking a hero off a shrine over pushing them against a wall', () => {
    const grid = createGrid(sketchMap('1 1 1 1 1', '1 1* 1 1 1', '1 1 1 1 1', '1 1 1 1 1'));
    const shooter = enemy(1, 3, { skills: ['concussion_shot'], stats: { mov: 0 } });
    const onShrine = hero(1, 1);
    const againstEdge = hero(0, 3);
    assert.equal(decide([shooter, onShrine, againstEdge], { grid }).aim, '1,1');
  });

  test('avoids knocking a hero onto a shrine when a safe flat blow exists', () => {
    const grid = createGrid(sketchMap('1 1* 1 1', '1 1 1 1', '1 1 1 1', '1 1 1 1'));
    const shooter = enemy(1, 2, { skills: ['concussion_shot'], stats: { mov: 0 } });
    const wouldHitShrine = hero(1, 1);
    const openTarget = hero(2, 2);
    assert.equal(decide([shooter, wouldHitShrine, openTarget], { grid }).aim, '2,2');
  });

  test('fans out instead of clumping inside an enemy AoE mage danger zone', () => {
    const mage = hero(4, 7, { basicSkill: 'basic_staff', skills: ['crimson_flare'], stats: { mov: 2 } });
    const ally = enemy(4, 3, { id: 'ally_front', stats: { mov: 0 } });
    const unit = enemy(4, 2, { stats: { mov: 3 } });
    const { stop } = decide([unit, ally, mage]);
    assert.ok(getDistance(stop, ally) > 1, `should avoid clumping next to ally at ${stop.gx},${stop.gz}`);
  });

  test('prioritizes an enemy healer over an equally vulnerable non-healer', () => {
    for (const [healerX, fighterX] of [[3, 5], [5, 3]]) {
      const healerHero = hero(healerX, 2, { skills: ['sanctuary_cure'], stats: { mag: 20 } });
      const plainHero = hero(fighterX, 2, { stats: { mag: 20 } });
      assert.equal(decide([enemy(4, 4), healerHero, plainHero]).aim, `${healerX},2`);
    }
  });

  test('seeks a shrine when low on MP to recharge spells even at full HP', () => {
    const grid = createGrid(sketchMap('1 1 1', '1* 1 1', '1 1 1', '1 1 1'));
    const caster = enemy(1, 3, {
      basicSkill: 'basic_staff',
      skills: ['imperial_flare'],
      mp: 4,
      stats: { maxMp: 30, mov: 4 },
    });
    const target = hero(1, 0, { stats: { mov: 0 } });
    assert.equal(decide([caster, target], { grid }).at, '0,1');
  });
});
