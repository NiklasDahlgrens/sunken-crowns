import test from 'node:test';
import assert from 'node:assert/strict';
import { installStorage } from './helpers/browserless.mjs';
import { BOOSTER_PACKS, TRIAD_CARDS } from '../src/data/triad.js';

installStorage();
const { CampaignState } = await import('../src/state.js');

const averageRefund = ({ pool, count }) => {
  const total = pool.reduce((sum, { w }) => sum + w, 0);
  return (count * pool.reduce((sum, { id, w }) => sum + w * TRIAD_CARDS[id].modGold, 0)) / total;
};

test('a card always refines for less than it costs', () => {
  for (const card of Object.values(TRIAD_CARDS)) {
    if (card.unique) continue; // never refined: the album holds one copy
    assert.ok(card.modGold > 0 && card.modGold <= card.price / 3, `${card.id}: ${card.modGold} of ${card.price}`);
  }
});

test('a pack of spares refines for clearly less than the pack costs', () => {
  for (const pack of Object.values(BOOSTER_PACKS)) {
    const refund = averageRefund(pack);
    assert.ok(refund < pack.price * 0.85, `${pack.id}: ${refund.toFixed(0)} of ${pack.price}`);
  }
});

test('buying packs and refining every spare always runs out of gold', () => {
  for (const pack of Object.values(BOOSTER_PACKS)) {
    const camp = new CampaignState();
    camp.reset();
    camp.world.cardModUnlocked = true;
    for (const id of Object.keys(TRIAD_CARDS)) camp.triad.ownedCards[id] = 1;
    camp.gold = pack.price * 20;
    let bought = 0;
    while (camp.gold >= pack.price && bought < 5000) {
      camp.buyBoosterPack(pack.id);
      bought++;
      for (const id of Object.keys(TRIAD_CARDS)) {
        while (camp.triad.ownedCards[id] > 1) assert.ok(camp.modCardToGold(id) > 0);
      }
    }
    assert.ok(bought < 5000, `${pack.id} pays for itself`);
  }
});
