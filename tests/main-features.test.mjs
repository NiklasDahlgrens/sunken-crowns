// Vaan, the unique cards and the ability banners.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { installStorage } from './helpers/browserless.mjs';
import { CampaignState } from '../src/state.js';
import { BOOSTER_PACKS, TRIAD_CARDS, isUniqueTriadCard, rollBoosterPack } from '../src/data/triad.js';
import { getCutInUrl, hasCutIn } from '../src/cutins.js';
import { SKILLS } from '../src/data/roster.js';

function newGame() {
  installStorage();
  const camp = new CampaignState();
  camp.startNewGame(1);
  return camp;
}

test('a second copy of a unique card turns into gold, wherever it comes from', () => {
  const camp = newGame();
  camp.addTriadCard('vaan_card');
  const { gold } = camp;
  camp.addTriadCard('vaan_card');
  assert.equal(camp.triad.ownedCards.vaan_card, 1);
  assert.equal(camp.gold, gold + TRIAD_CARDS.vaan_card.modGold);
  camp.gold = 5000;
  assert.equal(camp.buyCard('vaan_card'), false);
  assert.equal(camp.gold, 5000);
});

test('packs never hold a unique card twice, nor one that is owned', () => {
  for (const [packId, { pool, count }] of Object.entries(BOOSTER_PACKS)) {
    const owned = Object.fromEntries(pool.filter(({ id }) => isUniqueTriadCard(id)).slice(0, 1).map(({ id }) => [id, 1]));
    for (let i = 0; i < 300; i++) {
      const uniques = rollBoosterPack(packId, owned).filter(isUniqueTriadCard);
      assert.equal(new Set(uniques).size, uniques.length);
      assert.ok(uniques.every((id) => !owned[id]));
      assert.equal(rollBoosterPack(packId, owned).length, count);
    }
  }
});

test('a save with several copies of a unique card opens with one', () => {
  const camp = newGame();
  camp.triad.ownedCards.tala_card = 3;
  camp.triad.deck = ['tala_card', 'tala_card', ...camp.triad.deck.slice(2)];
  camp.save();
  const again = new CampaignState();
  assert.ok(again.load(1));
  assert.equal(again.triad.ownedCards.tala_card, 1);
  assert.equal(again.triad.deck.length, 5);
  assert.equal(again.triad.deck.filter((id) => id === 'tala_card').length, 1);
});

test('special abilities of the painted heroes have a banner that exists', () => {
  assert.ok(hasCutIn({ spriteKey: 'vaan' }, SKILLS.red_spiral));
  assert.ok(!hasCutIn({ spriteKey: 'vaan' }, SKILLS.basic_melee));
  assert.ok(!hasCutIn({ spriteKey: 'soldier' }, SKILLS.red_spiral));
  for (const key of ['tala', 'vaan', 'kaelen', 'astrid', 'lucian', 'elowen', 'corvus', 'dorian', 'alaric']) {
    assert.ok(existsSync(new URL(`../${getCutInUrl(key)}`, import.meta.url)), key);
  }
});
