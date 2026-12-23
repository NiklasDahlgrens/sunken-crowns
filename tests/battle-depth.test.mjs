// Tests for Battle Map Depth, Interactive Props, Elemental Surfaces, Live Weather, and Battle Tooltips.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { planEnemyTurn } from '../src/battle/ai.js';
import {
  SURFACE_BURN_DAMAGE,
  applyStepSurface,
  collectChestAt,
  computeCombatOutcome,
  computeSkillTiles,
  createGrid,
  getEffectiveSkill,
  getMoveRange,
  getObjectAt,
  getWeatherAdjustedMaxRange,
  resolveSkill,
  startTurn,
  tickSurfaces,
  tileKey,
} from '../src/battle/rules.js';
import {
  STAT_TOOLTIPS,
  STATUS_TOOLTIPS,
  getSkillTooltipData,
  getStatusTooltipData,
  tipAttrs,
} from '../src/battle/tooltips.js';
import { BATTLE_WEATHERS, SURFACE_META, getSkillElement, getWeatherDef } from '../src/data/battleWeather.js';
import { SKILLS } from '../src/data/roster.js';
import { createFighter, openField, sketchMap } from './helpers/battle.mjs';

const noCrit = () => 0.99;

describe('knockback physics: wall crush, unit collision, cliff drop & keg chain', () => {
  const pushSkill = { ...SKILLS.basic_melee, id: 'test_push', power: 0.5, knockback: true };

  test('knocking a foe into a wall deals Wall Crush bonus damage', () => {
    const grid = createGrid(sketchMap('1# 1 1 1', '1# 1 1 1', '1# 1 1 1'));
    const hero = createFighter({ team: 'player', gx: 2, gz: 1 });
    const foe = createFighter({ id: 'foe', gx: 1, gz: 1, stats: { maxHp: 120 } });
    const { events } = resolveSkill({ grid, units: [hero, foe], attacker: hero, skill: pushSkill, gx: 1, gz: 1, rng: noCrit });
    const crush = events.find((e) => e.type === 'damage' && e.source === 'crush');
    assert.ok(crush, 'expected wall crush damage');
    assert.equal(crush.tags[0], '💥 WALL CRUSH');
    assert.equal(foe.gx, 1);
  });

  test('knocking a foe into another unit deals Collision damage to both', () => {
    const grid = createGrid(openField(5, 3));
    const hero = createFighter({ team: 'player', gx: 3, gz: 1 });
    const front = createFighter({ id: 'front', gx: 2, gz: 1, stats: { maxHp: 120 } });
    const back = createFighter({ id: 'back', gx: 1, gz: 1, stats: { maxHp: 120 } });
    const { events } = resolveSkill({
      grid,
      units: [hero, front, back],
      attacker: hero,
      skill: pushSkill,
      gx: 2,
      gz: 1,
      rng: noCrit,
    });
    const crushes = events.filter((e) => e.type === 'damage' && e.source === 'crush');
    assert.equal(crushes.length, 2);
    assert.deepEqual(crushes.map((e) => e.unit.id), ['front', 'back']);
    assert.equal(front.gx, 2);
    assert.equal(back.gx, 1);
  });

  test('knocking a foe off a cliff (height drop >= 2) deals Cliff Drop bonus damage', () => {
    const grid = createGrid(sketchMap('1 3 3', '1 3 3', '1 3 3'));
    const hero = createFighter({ team: 'player', gx: 2, gz: 1 });
    const foe = createFighter({ id: 'foe', gx: 1, gz: 1, stats: { maxHp: 140 } });
    const { events } = resolveSkill({ grid, units: [hero, foe], attacker: hero, skill: pushSkill, gx: 1, gz: 1, rng: noCrit });
    const kb = events.find((e) => e.type === 'knockback');
    const fall = events.find((e) => e.type === 'damage' && e.source === 'fall');
    assert.ok(kb && fall, 'expected knockback and cliff drop fall damage');
    assert.equal(foe.gx, 0);
    assert.equal(fall.tags[0], '⬇ CLIFF DROP');
    assert.ok(fall.amount >= 14);
  });

  test('knocking a foe into an Explosive Aether Keg triggers a 3x3 blast and recursive chain detonation', () => {
    const mapDef = {
      ...openField(6, 5),
      kegs: [
        { id: 'keg_a', gx: 1, gz: 2 },
        { id: 'keg_b', gx: 2, gz: 3 },
      ],
    };
    const grid = createGrid(mapDef);
    const hero = createFighter({ team: 'player', gx: 3, gz: 2 });
    const foe1 = createFighter({ id: 'foe1', gx: 2, gz: 2, stats: { maxHp: 180 } });
    const foe2 = createFighter({ id: 'foe2', gx: 3, gz: 3, stats: { maxHp: 180 } });
    const { events, surfaceChanges } = resolveSkill({
      grid,
      units: [hero, foe1, foe2],
      attacker: hero,
      skill: pushSkill,
      gx: 2,
      gz: 2,
      rng: noCrit,
    });
    const kegEvents = events.filter((e) => e.type === 'keg');
    assert.deepEqual(kegEvents.map((e) => e.id), ['keg_a', 'keg_b']);
    assert.equal(getObjectAt(grid, 1, 2, 'keg'), null);
    assert.equal(getObjectAt(grid, 2, 3, 'keg'), null);
    assert.ok(grid.isWalkable(1, 2), 'detonated keg tile becomes walkable');
    assert.ok(events.some((e) => e.type === 'damage' && e.source === 'keg' && e.unit.id === 'foe2'));
    assert.ok(surfaceChanges.length > 0 && grid.surfaces.get(tileKey(1, 2))?.kind === 'burning');
  });
});

describe('interactive objects: direct keg shooting & battlefield chests', () => {
  test('ranged attack can target and detonate an intact Aether Keg directly', () => {
    const mapDef = { ...openField(6, 5), kegs: [{ id: 'keg_0', gx: 3, gz: 2 }] };
    const grid = createGrid(mapDef);
    const archer = createFighter({ team: 'player', gx: 1, gz: 2, basicSkill: 'basic_bow' });
    const foe = createFighter({ id: 'foe', gx: 4, gz: 2, stats: { maxHp: 120 } });
    const tiles = computeSkillTiles(grid, archer, SKILLS.basic_bow);
    assert.ok(tiles.has(tileKey(3, 2)), 'intact keg tile is targetable by enemy-targeted skill');

    const { events } = resolveSkill({
      grid,
      units: [archer, foe],
      attacker: archer,
      skill: SKILLS.basic_bow,
      gx: 3,
      gz: 2,
      rng: noCrit,
    });
    assert.ok(events.some((e) => e.type === 'keg' && e.id === 'keg_0'));
    assert.ok(events.some((e) => e.type === 'damage' && e.source === 'keg' && e.unit.id === 'foe'));
  });

  test('only a living player hero can open a Treasure Chest, and only once', () => {
    const mapDef = {
      ...openField(5, 5),
      chests: [{ id: 'chest_0', gx: 2, gz: 2, loot: { gold: 75, consumable: 'healing_draught' } }],
    };
    const grid = createGrid(mapDef);
    const foe = createFighter({ team: 'enemy', gx: 2, gz: 2 });
    const hero = createFighter({ team: 'player', gx: 2, gz: 2 });
    assert.equal(collectChestAt(grid, foe), null);
    const first = collectChestAt(grid, hero);
    assert.ok(first && first.type === 'chest');
    assert.equal(first.loot.gold, 75);
    assert.equal(collectChestAt(grid, hero), null);
  });
});

describe('elemental tile surfaces: burning, frozen ice bridges & wet conductivity', () => {
  test('burning tiles scorch on step and turn start, then expire via tickSurfaces', () => {
    const grid = createGrid(openField(5, 5));
    grid.surfaces.set(tileKey(2, 2), { kind: 'burning', turns: 2 });
    const unit = createFighter({ team: 'enemy', gx: 2, gz: 2, stats: { maxHp: 100 } });
    const stepEv = applyStepSurface(grid, unit, [unit]);
    assert.equal(stepEv.amount, SURFACE_BURN_DAMAGE);
    assert.equal(stepEv.source, 'surface');

    const turnEvs = startTurn(grid, unit, [unit]);
    assert.ok(turnEvs.some((e) => e.source === 'surface' && e.amount === SURFACE_BURN_DAMAGE));

    assert.equal(tickSurfaces(grid, [unit]), false);
    assert.equal(grid.surfaces.get(tileKey(2, 2))?.turns, 1);
    assert.equal(tickSurfaces(grid, [unit]), true);
    assert.equal(grid.surfaces.has(tileKey(2, 2)), false);
  });

  test('frost skills freeze water into walkable Ice Bridges that slow MOV, boost Fire shatter, and never melt under a unit', () => {
    const grid = createGrid(sketchMap('1 ~ 1', '1 ~ 1', '1 1 1'));
    const mage = createFighter({ team: 'player', gx: 0, gz: 1, skills: ['frost_bind'] });
    assert.equal(grid.isWalkable(1, 1), false);
    const tiles = computeSkillTiles(grid, mage, SKILLS.frost_bind);
    assert.ok(tiles.has(tileKey(1, 1)), 'frost skill can aim at water tile');

    resolveSkill({ grid, units: [mage], attacker: mage, skill: SKILLS.frost_bind, gx: 1, gz: 1, rng: noCrit });
    assert.equal(grid.surfaces.get(tileKey(1, 1))?.kind, 'frozen');
    assert.equal(grid.isWalkable(1, 1), true, 'frozen water becomes walkable Ice Bridge');

    const walker = createFighter({ team: 'enemy', gx: 1, gz: 1, stats: { mov: 4 } });
    assert.equal(getMoveRange(walker, grid), 3, 'standing on ice reduces MOV by 1');

    const fireOutcome = computeCombatOutcome(grid, [mage, walker], mage, SKILLS.crimson_flare, walker);
    assert.ok(fireOutcome.tags.includes('🔥 ICE SHATTER +20%'));

    // Ice bridge stays intact while a living unit stands on it
    grid.surfaces.get(tileKey(1, 1)).turns = 1;
    assert.equal(tickSurfaces(grid, [mage, walker]), false);
    assert.equal(grid.surfaces.get(tileKey(1, 1))?.kind, 'frozen');
  });

  test('wet tiles empower Lightning by +20% and extend Chain Lightning to 2 arcs', () => {
    const grid = createGrid(openField(6, 5));
    grid.surfaces.set(tileKey(2, 2), { kind: 'wet', turns: 3 });
    const hero = createFighter({ team: 'player', gx: 1, gz: 2, stats: { mag: 30 } });
    const f1 = createFighter({ id: 'f1', gx: 2, gz: 2, stats: { maxHp: 200 } });
    const f2 = createFighter({ id: 'f2', gx: 2, gz: 1, stats: { maxHp: 200 } });
    const f3 = createFighter({ id: 'f3', gx: 3, gz: 2, stats: { maxHp: 200 } });
    const bolt = { ...SKILLS.crimson_flare, id: 'test_bolt', vfx: 'thunder', aoe: false, inflict: null, chainLightning: true };

    const outcome = computeCombatOutcome(grid, [hero, f1, f2, f3], hero, bolt, f1);
    assert.ok(outcome.tags.includes('⚡ ELECTRO-CONDUCT +20%'));

    const { events } = resolveSkill({
      grid,
      units: [hero, f1, f2, f3],
      attacker: hero,
      skill: bolt,
      gx: 2,
      gz: 2,
      rng: noCrit,
    });
    const arcs = events.filter((e) => e.type === 'damage' && e.source === 'chain');
    assert.equal(arcs.length, 2, 'wet ground conducts chain lightning to 2 adjacent foes');
  });
});

describe('live battlefield weather modifiers', () => {
  test('rain weakens Fire (-15%) and boosts Lightning (+20%)', () => {
    const clearGrid = createGrid(openField(5, 5));
    const rainGrid = createGrid({ ...openField(5, 5), weather: 'rain' });
    const caster = createFighter({ team: 'player', gx: 1, gz: 2, stats: { mag: 32 } });
    const target = createFighter({ gx: 3, gz: 2, stats: { res: 10 } });
    const fireClear = computeCombatOutcome(clearGrid, [caster, target], caster, SKILLS.crimson_flare, target);
    const fireRain = computeCombatOutcome(rainGrid, [caster, target], caster, SKILLS.crimson_flare, target);
    assert.ok(fireRain.amount < fireClear.amount);
    assert.ok(fireRain.tags.includes('🌧 RAIN -15%'));

    const thunder = { ...SKILLS.crimson_flare, id: 'test_thunder', vfx: 'thunder', aoe: false, inflict: null };
    const boltClear = computeCombatOutcome(clearGrid, [caster, target], caster, thunder, target);
    const boltRain = computeCombatOutcome(rainGrid, [caster, target], caster, thunder, target);
    assert.ok(boltRain.amount > boltClear.amount);
    assert.ok(boltRain.tags.includes('⚡ STORM +20%'));
  });

  test('gale extends Bow/Hawk range (+1) and boosts Wind (+15%); ashfall trims Bow range (-1) and boosts Fire (+15%)', () => {
    const galeGrid = createGrid({ ...openField(7, 5), weather: 'gale' });
    const ashGrid = createGrid({ ...openField(7, 5), weather: 'ashfall' });
    const archer = createFighter({ team: 'player', gx: 1, gz: 2, basicSkill: 'basic_bow' });
    const target = createFighter({ gx: 4, gz: 2, stats: { def: 10 } });

    assert.equal(getWeatherAdjustedMaxRange(galeGrid, SKILLS.basic_bow), SKILLS.basic_bow.maxRange + 1);
    assert.equal(getEffectiveSkill(archer, 'basic_bow', galeGrid).maxRange, SKILLS.basic_bow.maxRange + 1);
    assert.equal(getWeatherAdjustedMaxRange(ashGrid, SKILLS.basic_bow), SKILLS.basic_bow.maxRange - 1);

    const windSkill = { ...SKILLS.basic_melee, id: 'test_wind', vfx: 'wind_slash' };
    assert.ok(computeCombatOutcome(galeGrid, [archer, target], archer, windSkill, target).tags.includes('🍃 GALE +15%'));
    assert.ok(
      computeCombatOutcome(ashGrid, [archer, target], archer, SKILLS.crimson_flare, target).tags.includes('🌋 ASHFALL +15%')
    );
  });

  test('eclipse boosts Magic (+15%) and grants +2 bonus MP on turn start', () => {
    const grid = createGrid({ ...openField(5, 5), weather: 'eclipse' });
    const mage = createFighter({ team: 'player', gx: 1, gz: 2, mp: 10, stats: { maxMp: 40, mag: 30 } });
    const foe = createFighter({ gx: 3, gz: 2 });
    assert.ok(computeCombatOutcome(grid, [mage, foe], mage, SKILLS.crimson_flare, foe).tags.includes('🌙 ECLIPSE +15%'));
    startTurn(grid, mage, [mage, foe]);
    assert.equal(mage.mp, 14, 'base +2 MP plus eclipse +2 MP = +4 MP');
  });

  test('weather and surface registries resolve cleanly', () => {
    for (const key of ['clear', 'rain', 'gale', 'ashfall', 'eclipse']) {
      assert.equal(getWeatherDef(key).id, key);
      assert.ok(BATTLE_WEATHERS[key].desc.length > 10);
    }
    assert.equal(getSkillElement(SKILLS.crimson_flare), 'fire');
    assert.equal(getSkillElement(SKILLS.frost_bind), 'frost');
    assert.ok(SURFACE_META.burning.turns > 0 && SURFACE_META.frozen.turns > 0 && SURFACE_META.wet.turns > 0);
  });
});

describe('AI hazard awareness', () => {
  test('AI avoids ending its move on a Burning tile when a safe strike tile is available', () => {
    const grid = createGrid(openField(5, 5));
    grid.surfaces.set(tileKey(2, 1), { kind: 'burning', turns: 3 });
    const foe = createFighter({ id: 'foe', team: 'enemy', gx: 2, gz: 0, stats: { mov: 3 } });
    const hero = createFighter({ id: 'hero', team: 'player', gx: 2, gz: 2, stats: { maxHp: 200 } });
    const plan = planEnemyTurn({ grid, units: [foe, hero], unit: foe });
    const stop = plan.path.at(-1);
    assert.notDeepEqual(stop, { gx: 2, gz: 1 }, 'enemy steps around burning ground instead of standing in fire');
  });

  test('AI shoots an Explosive Aether Keg when a hero stands adjacent to it', () => {
    const mapDef = { ...openField(6, 5), kegs: [{ id: 'keg_0', gx: 3, gz: 2 }] };
    const grid = createGrid(mapDef);
    const archer = createFighter({ id: 'archer', team: 'enemy', gx: 0, gz: 2, basicSkill: 'basic_bow', stats: { mov: 1 } });
    const hero1 = createFighter({ id: 'h1', team: 'player', gx: 4, gz: 2, stats: { maxHp: 140 } });
    const hero2 = createFighter({ id: 'h2', team: 'player', gx: 4, gz: 3, stats: { maxHp: 140 } });
    const plan = planEnemyTurn({ grid, units: [archer, hero1, hero2], unit: archer });
    assert.ok(plan.skill && plan.tx === 3 && plan.tz === 2, 'enemy archer shoots the keg to blast both heroes');
  });
});

describe('rich interactive battle tooltips data', () => {
  test('every combat status effect has clear player-facing tooltip copy', () => {
    for (const status of ['marked', 'aegis', 'taunt', 'burn', 'chill']) {
      assert.ok(STATUS_TOOLTIPS[status], `missing STATUS_TOOLTIPS.${status}`);
      const data = getStatusTooltipData(status, 2);
      assert.ok(data.title.length > 0 && data.body.length > 15);
      assert.match(data.kicker, /2 TURNS LEFT/);
    }
    const markedTip = getStatusTooltipData('marked', 1);
    assert.match(markedTip.body, /25%/);
    assert.match(markedTip.kicker, /1 TURN LEFT/);
  });

  test('stat tooltips, skill tooltips, and safe HTML attribute encoding work cleanly', () => {
    for (const key of ['atk', 'mag', 'def', 'res', 'spd', 'mov', 'timeline']) {
      assert.ok(STAT_TOOLTIPS[key]?.title && STAT_TOOLTIPS[key]?.body);
    }
    const galeGrid = createGrid({ ...openField(6, 6), weather: 'gale' });
    const archer = createFighter({ team: 'player', gx: 1, gz: 2, basicSkill: 'basic_bow' });
    const boostedBow = getEffectiveSkill(archer, 'basic_bow', galeGrid);
    const skillTip = getSkillTooltipData(boostedBow);
    assert.match(skillTip.kicker, new RegExp(`Rng ${SKILLS.basic_bow.minRange}–${SKILLS.basic_bow.maxRange + 1}`));

    const attrs = tipAttrs({
      title: '🎯 "Marked" <2>',
      kicker: 'STATUS & EFFECT',
      body: 'Takes +25% damage',
      meta: '1 turn remaining',
      accent: '#ff8fd6',
    });
    assert.ok(attrs.includes('&quot;Marked&quot;') && attrs.includes('&lt;2&gt;') && attrs.includes('&amp;'));
  });
});
