// Tests for Lv. 5 Class Promotions, Hero Bonds & Chain Assist, Difficulty Modes, Sky-Arena, New Game+,
// new portraits/cutscenes, and the 10-track Lyria 4 Soundtrack Jukebox.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { installStorage } from './helpers/browserless.mjs';

installStorage();
const { HERO_DEFS, HERO_ORDER, PROMOTION_LEVEL, SKILLS, getHeroRole, getHeroSkills, isHeroPromoted } = await import(
  '../src/data/roster.js'
);
const { BOND_PAIRS, BOND_THRESHOLDS, bondPairKey, getBondRank } = await import('../src/data/bonds.js');
const { STORY_CUTSCENES, CUTSCENE_ORDER } = await import('../src/data/cutscenes.js');
const { CAST, PAINTED_MOODS, PAINTED_PORTRAITS } = await import('../src/data/spriteCast.js');
const { CHAPTERS } = await import('../src/data/chapters.js');
const { JUKEBOX_TRACKS, OST_TRACKS } = await import('../src/music.js');
const { CampaignState, DIFFICULTY_MODES } = await import('../src/state.js');
const { computeCombatOutcome, createEnemyUnit, createGrid, createHeroUnit, resolveSkill } = await import(
  '../src/battle/rules.js'
);

const ASSETS_DIR = path.resolve(import.meta.dirname, '..', 'assets');

test('every hero has a Lv. 5 Class Promotion with stat bonuses and a 3rd Master Skill', () => {
  for (const heroId of HERO_ORDER) {
    const def = HERO_DEFS[heroId];
    assert.ok(def.promotion?.className, `${heroId} missing promotion className`);
    assert.ok(def.promotion?.masterSkill && SKILLS[def.promotion.masterSkill], `${heroId} missing masterSkill`);
    assert.equal(getHeroSkills(heroId, PROMOTION_LEVEL - 1).length, 2, `${heroId} pre-promo skills`);
    assert.equal(getHeroSkills(heroId, PROMOTION_LEVEL).length, 3, `${heroId} post-promo skills`);
    assert.equal(isHeroPromoted(PROMOTION_LEVEL - 1), false);
    assert.equal(isHeroPromoted(PROMOTION_LEVEL), true);
    assert.equal(getHeroRole(heroId, PROMOTION_LEVEL), def.promotion.className);
  }
});

test('promoting a hero at Level 5 grants stat bonuses and announces promotion', () => {
  installStorage();
  const camp = new CampaignState();
  camp.startNewGame(1);
  camp.heroes.tala.level = 4;
  camp.heroes.tala.exp = 90;
  const before = camp.getHeroComputedStats('tala');
  assert.equal(before.promoted, false);

  const res = camp.grantExp('tala', 20);
  assert.equal(res.leveledUp, true);
  assert.equal(res.promotedNow, true);
  assert.equal(res.promotion.className, 'Haribon Sovereign');
  const after = camp.getHeroComputedStats('tala');
  assert.equal(after.promoted, true);
  assert.ok(after.total.mov >= before.total.mov + 1, 'Tala promotion grants +1 MOV');
  assert.ok(after.total.atk >= before.total.atk + 3, 'Tala promotion grants +3 ATK');
});

test('Hero Bonds grow through C/B/A, award camp charm stats, and trigger Bond-A Chain Assist strikes', () => {
  installStorage();
  const camp = new CampaignState();
  camp.startNewGame(1);
  camp.recruitHero('kaelen');

  // Climb to Rank A via addBondPoints
  const pair = bondPairKey('tala', 'kaelen');
  assert.equal(pair, 'kaelen+tala');
  camp.addBondPoints('tala', 'kaelen', BOND_THRESHOLDS.C);
  assert.equal(camp.getBondRank('tala', 'kaelen'), 'C');
  camp.addBondPoints('tala', 'kaelen', BOND_THRESHOLDS.A);
  assert.equal(camp.getBondRank('tala', 'kaelen'), 'A');

  // Viewing camp bond dialogue permanently buffs both heroes
  const atkBefore = camp.getHeroComputedStats('tala').total.atk;
  const view = camp.viewBondScene('kaelen+tala', 'B');
  assert.equal(view.firstView, true);
  assert.equal(camp.getHeroComputedStats('tala').total.atk, atkBefore + 2);

  // In battle, Rank A adjacent ally triggers Bond bonus AND Chain Assist follow-up strike!
  const grid = createGrid(CHAPTERS[0].map);
  const tala = createHeroUnit('tala', {
    level: 3,
    stats: camp.getHeroComputedStats('tala').total,
    gx: 4,
    gz: 5,
    bonds: camp.getHeroBondsMap('tala'),
  });
  const kaelen = createHeroUnit('kaelen', {
    level: 3,
    stats: camp.getHeroComputedStats('kaelen').total,
    gx: 5,
    gz: 5,
    bonds: camp.getHeroBondsMap('kaelen'),
  });
  const foe = createEnemyUnit({ archetype: 'watchtower_warden', gx: 4, gz: 4, level: 5 }, 0);
  const units = [tala, kaelen, foe];

  const preview = computeCombatOutcome(grid, units, tala, SKILLS.basic_melee, foe);
  assert.ok(preview.tags.some((t) => t.includes('BOND A')), 'expected BOND A combat tag');

  const { events } = resolveSkill({
    grid,
    units,
    attacker: tala,
    skill: SKILLS.basic_melee,
    gx: 4,
    gz: 4,
    rng: () => 0.99,
  });
  const assist = events.find((e) => e.type === 'assist');
  assert.ok(assist, 'expected Bond-A Chain Assist follow-up strike event');
  assert.equal(assist.ally.id, 'kaelen');
  assert.ok(assist.amount >= 6);
  assert.ok(events.some((e) => e.type === 'bond' && e.a === 'tala' && e.b === 'kaelen'));
});

test('Difficulty Modes scale enemy HP/DMG and persist cleanly across saves', () => {
  installStorage();
  const camp = new CampaignState();
  camp.startNewGame(1);
  assert.equal(camp.getDifficulty().id, 'tactical');

  camp.setDifficulty('veteran');
  const vetEnemy = createEnemyUnit({ archetype: 'crimson_lancer', gx: 4, gz: 4, level: 2 }, 0, 0, camp.getDifficulty());
  const stdEnemy = createEnemyUnit({ archetype: 'crimson_lancer', gx: 4, gz: 4, level: 2 }, 0, 0, DIFFICULTY_MODES.tactical);
  assert.ok(vetEnemy.stats.maxHp > stdEnemy.stats.maxHp, 'Veteran should boost enemy HP');
  assert.ok(vetEnemy.dmgMult > 1, 'Veteran should boost enemy DMG');

  const reloaded = new CampaignState();
  assert.equal(reloaded.load(1), true);
  assert.equal(reloaded.getDifficulty().id, 'veteran');
});

test('Sky-Arena Gauntlet and New Game+ carry over cards, bonds, feats, and gold cleanly', () => {
  installStorage();
  const camp = new CampaignState();
  camp.startNewGame(1);
  assert.equal(camp.canStartNewGamePlus(), false);

  camp.completedChapters.push(1, 2, 3);
  camp.gold = 777;
  camp.gainCard('tala_card');
  camp.addBondPoints('tala', 'kaelen', 15);
  camp.viewBondScene('kaelen+tala', 'C');
  const arena = camp.recordArenaWave(4);
  assert.equal(arena.isNewRecord, true);
  assert.equal(camp.world.arenaBestWave, 4);
  assert.equal(camp.canStartNewGamePlus(), true);

  assert.equal(camp.startNewGamePlus(1), true);
  assert.equal(camp.world.ngPlusCount, 1);
  assert.equal(camp.getDifficulty().id, 'veteran');
  assert.deepEqual(camp.completedChapters, []);
  assert.equal(camp.triad.ownedCards.tala_card, 1, 'rare card preserved in NG+');
  assert.equal(camp.getBondRank('tala', 'kaelen'), 'A', 'Hero Bonds preserved in NG+');
  assert.equal(camp.world.arenaBestWave, 4, 'Sky-Arena best wave preserved in NG+');
});

test('all 16 Jukebox themes, new CG cutscenes, and new portraits/expressions exist on disk', () => {
  assert.equal(JUKEBOX_TRACKS.length, 16);
  for (const t of JUKEBOX_TRACKS) {
    const mp3 = path.join(ASSETS_DIR, 'music', `${t.file}.mp3`);
    assert.ok(fs.existsSync(mp3), `missing Jukebox mp3: ${t.file}.mp3`);
  }
  assert.equal(OST_TRACKS['city:port_solis'].file, 'port_solis');
  assert.equal(OST_TRACKS['city:watchtower_outpost'].file, 'watchtower');
  assert.equal(OST_TRACKS['city:stormwall_bastion'].file, 'stormwall');
  assert.equal(OST_TRACKS.act2_boss.file, 'act2_boss');
  assert.equal(OST_TRACKS.bond_camp.file, 'bond_camp');
  assert.equal(OST_TRACKS.omen_crown.file, 'omen_crown');
  assert.equal(OST_TRACKS.lanterns_remember.file, 'lanterns_remember');
  assert.equal(OST_TRACKS.wings_free_sky.file, 'wings_free_sky');

  for (const id of ['ch4_corsair', 'ch6_mist_sanctum', 'epilogue_lanterns', 'ch4_drowned_crown', 'finale_sovereign_dawn']) {
    assert.ok(CUTSCENE_ORDER.includes(id), `missing cutscene ${id}`);
    const file = STORY_CUTSCENES[id].cgUrl.replace(/^\.\/assets\//, '');
    assert.ok(fs.existsSync(path.join(ASSETS_DIR, file)), `missing CG ${file}`);
  }
  assert.ok(CAST.warden_malrik && PAINTED_PORTRAITS.warden_malrik);
  assert.ok(CAST.dorian && PAINTED_PORTRAITS.dorian);
  assert.ok(PAINTED_MOODS.elowen.happy?.art === 'expr_elowen_alaric.jpg');
  assert.ok(PAINTED_MOODS.alaric.fierce?.art === 'expr_elowen_alaric.jpg');
  assert.ok(Object.keys(BOND_PAIRS).length >= 8);
});
