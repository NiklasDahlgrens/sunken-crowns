// The files in fixtures/saves were written by the game's own code at commit b43715a, the version that players
// already have saves from. Whatever changes later, those saves must open with everything the player owned.

import { isUniqueTriadCard } from '../src/data/triad.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { installStorage } from './helpers/browserless.mjs';

installStorage();
const { CampaignState } = await import('../src/state.js');

const readSave = (name) => fs.readFileSync(new URL(`./fixtures/saves/${name}.json`, import.meta.url), 'utf8');

function open(raw, key, slot) {
  installStorage({ [key]: raw });
  const campaign = new CampaignState();
  assert.equal(campaign.load(slot), true);
  return campaign;
}

function assertSameProgress(campaign, saved) {
  for (const field of ['gold', 'unlockedHeroes', 'completedChapters', 'inventory']) {
    assert.deepEqual(campaign[field], saved[field], field);
  }
  for (const [id, hero] of Object.entries(saved.heroes)) {
    assert.equal(campaign.heroes[id].level, hero.level, `${id} level`);
    assert.deepEqual(campaign.heroes[id].equip, hero.equip, `${id} equipment`);
  }
  for (const field of ['ownedCards', 'deck', 'beatenChallengers', 'wins', 'losses', 'draws', 'heroStatBonuses']) {
    if (!saved.triad) continue;
    let expected = saved.triad[field];
    // Character cards are one of a kind since version 1ac1d85; older saves may hold several
    if (field === 'ownedCards') {
      const cap = ([id, count]) => [id, isUniqueTriadCard(id) ? 1 : count];
      expected = Object.fromEntries(Object.entries(expected).map(cap));
    }
    assert.deepEqual(campaign.triad[field], expected, `triad ${field}`);
  }
  const world = [
    'currentCityId', 'reputation', 'shards', 'discoveredSecrets', 'keyItems', 'cardModUnlocked', 'itemUpgrades',
    'completedQuests', 'achievements', 'tournamentsWon',
  ];
  for (const field of world) {
    if (saved.world) assert.deepEqual(campaign.world[field], saved.world[field], `world ${field}`);
  }
}

for (const name of ['fresh', 'midgame', 'finished']) {
  test(`opens a ${name} save of the first public version unchanged`, () => {
    const raw = readSave(name);
    assertSameProgress(open(raw, 'sunken_crowns_save_slot_2', 2), JSON.parse(raw));
  });

  test(`a ${name} save survives being saved and opened again`, () => {
    const raw = readSave(name);
    const campaign = open(raw, 'sunken_crowns_save_slot_2', 2);
    assert.equal(campaign.save(), true);
    const reopened = new CampaignState();
    assert.equal(reopened.load(2), true);
    assertSameProgress(reopened, JSON.parse(raw));
  });
}

test('opens the single save from before the slots as slot 1', () => {
  const raw = readSave('before-slots');
  const campaign = open(raw, 'sunken_crowns_poc_save_v1', 1);
  assertSameProgress(campaign, JSON.parse(raw));
  assert.equal(campaign.triad.deck.length, 5, 'the card game starts with the starter deck');
});

test('every hero of an old save can go into battle', () => {
  const campaign = open(readSave('finished'), 'sunken_crowns_save_slot_1', 1);
  for (const id of campaign.unlockedHeroes) {
    const { total } = campaign.getHeroComputedStats(id);
    for (const [stat, value] of Object.entries(total)) assert.ok(Number.isFinite(value), `${id} ${stat}`);
  }
});
