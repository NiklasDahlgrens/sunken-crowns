// Thousands of random steps through whole campaigns. Whatever a player does, and in whatever order, the books must
// balance: nothing runs negative, nothing is paid twice, no goal is met but left open, and a save opens as it was.

import assert from 'node:assert/strict';
import { after, describe, test } from 'node:test';

import { CHAPTERS } from '../src/data/chapters.js';
import { CONTRACTS } from '../src/data/contracts.js';
import { ITEMS } from '../src/data/items.js';
import { HERO_ORDER } from '../src/data/roster.js';
import { getAllTownsfolk } from '../src/data/townsfolk.js';
import { BOOSTER_PACKS, TRIAD_CARD_ORDER, TRIAD_CHALLENGERS, TRIAD_TOURNAMENTS } from '../src/data/triad.js';
import { ACHIEVEMENTS, QUESTS, WORLD_CITIES, WORLD_SHOPS } from '../src/data/worldData.js';
import { installStorage } from './helpers/browserless.mjs';

installStorage();
const { CampaignState } = await import('../src/state.js');

const RUNS = 12;
const STEPS = 300;
const SLOT = 1;
const KEY_ITEMS = Object.values(WORLD_SHOPS).flatMap((shop) => shop.specialKeyItem || []);
const KEPT_FOREVER = [
  'completedQuests',
  'achievements',
  'discoveredSecrets',
  'tournamentsWon',
  'townsfolkMet',
  'keyItems',
];

const createRng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Every step a player can take, at any time, sensible or not. A refused step returns something falsy. */
const STEP_KINDS = {
  recruitHero: (camp, any) => camp.recruitHero(any(HERO_ORDER)),
  acceptQuest: (camp, any) => camp.acceptQuest(any(Object.keys(QUESTS))),
  travelToCity: (camp, any) => camp.travelToCity(any(WORLD_CITIES).id),
  discoverSecret: (camp, any) => {
    const { id } = any(WORLD_CITIES);
    return camp.discoverSecret(id, any(camp.getCitySecrets(id)).id);
  },
  meetTownsfolk: (camp, any) => camp.meetTownsfolk(any(getAllTownsfolk()).id),
  completeChapter: (camp, any) => {
    const { id } = any(CHAPTERS);
    return camp.isChapterUnlocked(id) && camp.completeChapter(id);
  },
  completeContract: (camp, any) => {
    const { id } = any(CONTRACTS);
    const report = { turns: any([9, 14, 22, 35]), veteran: any([true, false, false]) };
    return camp.isContractUnlocked(id) && camp.completeContract(id, report);
  },
  setContractParty: (camp, any) => {
    camp.setContractParty(HERO_ORDER.filter(() => any([true, false])));
    return camp.world.contractParty.length > 0;
  },
  grantExp: (camp, any) => camp.grantExp(any(HERO_ORDER), any([15, 75, 420])),
  recordTriadMatch: (camp, any) => {
    const outcome = any(['win', 'win', 'draw', 'lose']);
    return camp.recordTriadMatch(any(TRIAD_CHALLENGERS).id, outcome, { cityId: any(WORLD_CITIES).id });
  },
  addTriadCard: (camp, any) => camp.addTriadCard(any(TRIAD_CARD_ORDER)),
  setTriadDeck: (camp, any) => {
    const seat = any([0, 1, 2, 3, 4]);
    return camp.setTriadDeck(camp.triad.deck.with(seat, any(TRIAD_CARD_ORDER)));
  },
  enterTournament: (camp, any) => camp.enterTournament(any(TRIAD_TOURNAMENTS).id).ok,
  finishTournamentRound: (camp, any) => camp.finishTournamentRound(any(['win', 'win', 'win', 'draw', 'lose'])),
  buyItem: (camp, any) => camp.buyItem(any(Object.keys(ITEMS))),
  buyCard: (camp, any) => camp.buyCard(any(TRIAD_CARD_ORDER)),
  buyBoosterPack: (camp, any) => camp.buyBoosterPack(any(Object.keys(BOOSTER_PACKS))),
  buyKeyItem: (camp, any) => camp.buyKeyItem(any(KEY_ITEMS)),
  upgradeItem: (camp, any) => camp.upgradeItem(any(Object.keys(ITEMS))),
  equipItem: (camp, any) => camp.equipItem(any(HERO_ORDER), any([...camp.inventory.keys(), -1])),
  unequipSlot: (camp, any) => camp.unequipSlot(any(HERO_ORDER), any(['weapon', 'armor', 'accessory'])),
  autoEquipBest: (camp, any) => camp.autoEquipBest(any(HERO_ORDER)).length > 0,
  modCardToGold: (camp, any) => camp.modCardToGold(any(Object.keys(camp.triad.ownedCards))),
  modCardToElixir: (camp, any) => camp.modCardToElixir(any(Object.keys(camp.triad.ownedCards)), any(HERO_ORDER)),
};

const stored = () => JSON.parse(localStorage.getItem(`sunken_crowns_save_slot_${SLOT}`));

/** load() repairs whatever is wrong, so a campaign that comes back unchanged had nothing wrong with it. */
function assertOpensAsItWas(camp) {
  camp.save();
  const written = stored();
  const reopened = new CampaignState();
  reopened.load(SLOT);
  reopened.save();
  assert.deepEqual({ ...stored(), savedAt: written.savedAt }, written);
}

function assertNothingLeftOpen(camp) {
  const { activeQuests, achievements } = camp.world;
  assert.deepEqual(activeQuests.filter((id) => QUESTS[id].checkComplete(camp)), [], 'quests that should be done');
  const earned = ACHIEVEMENTS.filter((feat) => !achievements.includes(feat.id) && feat.check(camp));
  assert.deepEqual(earned.map((feat) => feat.id), [], 'feats that should be earned');
}

describe('random campaigns', () => {
  const taken = new Set();

  for (let seed = 1; seed <= RUNS; seed++) {
    test(`campaign ${seed}`, (t) => {
      const random = createRng(seed * 7919);
      const any = (list) => list[Math.floor(random() * list.length)];
      t.mock.method(Math, 'random', random);
      installStorage();
      const camp = new CampaignState();
      camp.startNewGame(SLOT);
      const payments = [];
      const steps = [];
      const takeStep = () => {
        const before = structuredClone(camp.world);
        const kind = any(Object.keys(STEP_KINDS));
        steps.push(kind);
        if (STEP_KINDS[kind](camp, any)) taken.add(kind);
        const news = camp.popNotifications().map((note) => note.text);
        payments.push(...news.filter((text) => /^(✓ Quest Complete|🏆 Achievement)/.test(text)));
        for (const key of KEPT_FOREVER) assert.ok(before[key].every((id) => camp.world[key].includes(id)), key);
        assert.ok(camp.world.reputation >= before.reputation, 'reputation fell');
        assertNothingLeftOpen(camp);
        assertOpensAsItWas(camp);
      };
      try {
        while (steps.length < STEPS) takeStep();
      } catch (error) {
        error.message += `\nat step ${steps.length}, after ${steps.slice(-5).join(', ')}`;
        throw error;
      }
      assert.equal(new Set(payments).size, payments.length, 'paid twice');
      assert.equal(payments.length, camp.world.completedQuests.length + camp.world.achievements.length);
    });
  }

  after(() => {
    const neverTaken = Object.keys(STEP_KINDS).filter((kind) => !taken.has(kind));
    assert.deepEqual(neverTaken, [], 'the soak never got to these steps');
  });
});
