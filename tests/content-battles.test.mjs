import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGrid, tileKey } from '../src/battle/rules.js';
import { CHAPTERS } from '../src/data/chapters.js';
import { CONTRACTS } from '../src/data/contracts.js';
import { ITEMS } from '../src/data/items.js';
import { ENEMY_ARCHETYPES, HERO_DEFS } from '../src/data/roster.js';
import { TRIAD_CARDS } from '../src/data/triad.js';
import { CampaignState } from '../src/state.js';
import { installStorage } from './helpers/browserless.mjs';

const BATTLES = [...CHAPTERS, ...CONTRACTS];
const CHAPTER_IV = CHAPTERS.find((chapter) => chapter.postGame);
const STORY = [1, 2, 3];

const labelOf = (battle) => (typeof battle.id === 'number' ? battle.code : battle.id);
const heroTiles = (battle) => battle.deploySpots || battle.heroSpawns;
const distance = (a, b) => Math.abs(a.gx - b.gx) + Math.abs(a.gz - b.gz);

/** A campaign that has come this far in the story and has done everything on the side that it can. */
function busyCampaign(storyChapters) {
  installStorage();
  const campaign = new CampaignState();
  campaign.completedChapters = [...storyChapters];
  campaign.world.reputation = 999;
  // Twice, because some contracts wait for another one.
  for (const { id } of [...CONTRACTS, ...CONTRACTS]) {
    if (campaign.isContractUnlocked(id)) campaign.world.contracts[id] = { clears: 1 };
  }
  return campaign;
}

for (const battle of BATTLES) {
  test(`${labelOf(battle)}: everyone starts on a free tile of their own`, () => {
    const grid = createGrid(battle.map);
    const spawns = [...heroTiles(battle), ...battle.enemies];
    for (const { gx, gz } of spawns) assert.ok(grid.isWalkable(gx, gz), `${gx},${gz}`);
    assert.equal(new Set(spawns.map(({ gx, gz }) => tileKey(gx, gz))).size, spawns.length);
    for (const { archetype } of battle.enemies) assert.ok(ENEMY_ARCHETYPES[archetype], archetype);
  });

  test(`${labelOf(battle)}: the reward exists`, () => {
    for (const id of battle.rewards.items) assert.ok(ITEMS[id], id);
    if (battle.rewards.card) assert.ok(TRIAD_CARDS[battle.rewards.card], battle.rewards.card);
  });
}

for (const battle of [...CONTRACTS, CHAPTER_IV]) {
  test(`${labelOf(battle)}: nobody starts within reach of a blade`, () => {
    for (const enemy of battle.enemies) {
      for (const tile of heroTiles(battle)) {
        assert.ok(distance(tile, enemy) >= 3, `${enemy.archetype} close to ${tile.gx},${tile.gz}`);
      }
    }
  });

  test(`${labelOf(battle)}: is introduced and rounded off in three to five short beats`, () => {
    for (const dialogue of [battle.introDialogue, battle.victoryDialogue]) {
      assert.ok(dialogue.length >= 3 && dialogue.length <= 5, `${dialogue.length} beats`);
      for (const { speaker, title, spriteKey, side, line } of dialogue) {
        assert.ok(speaker && title && spriteKey, line);
        assert.equal(side, HERO_DEFS[spriteKey] ? 'left' : side);
        assert.ok(['left', 'right'].includes(side), side);
        assert.ok(line.length <= 160, `${line.length} characters: ${line}`);
        assert.doesNotMatch(line, /['"]/, 'use typographic quotes');
      }
    }
    for (const { archetype } of battle.enemies) {
      const { isBoss, name } = ENEMY_ARCHETYPES[archetype];
      if (isBoss) assert.match(battle.objective, new RegExp(name));
    }
  });

  test(`${labelOf(battle)}: only heroes who have surely joined speak`, () => {
    const progress = [0, 1, 2, 3].map((count) => STORY.slice(0, count));
    const earliest = progress.find((chapters) => battle.isUnlocked(busyCampaign(chapters)));
    assert.ok(earliest, 'a finished campaign must unlock it');
    const joined = CHAPTERS.filter(({ id }) => earliest.includes(id)).flatMap((chapter) => chapter.unlocksOnStart);
    for (const { spriteKey } of [...battle.introDialogue, ...battle.victoryDialogue]) {
      if (HERO_DEFS[spriteKey]) assert.ok(['tala', ...joined].includes(spriteKey), `${spriteKey} may be missing`);
    }
  });
}

test('a new campaign finds every contract locked, with a hint how to open it', () => {
  installStorage();
  const campaign = new CampaignState();
  for (const contract of CONTRACTS) {
    assert.equal(contract.isUnlocked(campaign), false, contract.id);
    assert.ok(contract.lockText, contract.id);
  }
});

test('contracts send three to five heroes against enemies of about their level', () => {
  for (const { id, level, deploySpots, enemies } of CONTRACTS) {
    assert.ok(deploySpots.length >= 3 && deploySpots.length <= 5, id);
    for (const enemy of enemies) assert.ok(Math.abs(enemy.level - level) <= 2, `${id}: ${enemy.archetype}`);
  }
});

test('harder contracts pay more, and a repeat pays about a third', () => {
  const byStars = [...CONTRACTS].sort((a, b) => a.stars - b.stars || a.rewards.gold - b.rewards.gold);
  byStars.forEach(({ id, rewards }, i) => i && assert.ok(rewards.gold >= byStars[i - 1].rewards.gold, id));
  for (const { id, rewards, repeatRewards } of CONTRACTS) {
    const share = repeatRewards.gold / rewards.gold;
    assert.ok(share >= 0.3 && share <= 0.4, `${id}: ${share}`);
    assert.equal(repeatRewards.shards, 0, id);
    assert.ok(repeatRewards.rep <= rewards.rep / 3, id);
  }
});
