import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS } from '../src/data/items.js';
import {
  BOOSTER_PACKS,
  CARD_MOD_ELIXIRS,
  DECK_MASTERY_TIERS,
  DEFAULT_TRIAD_DECK,
  ELEMENTS,
  STARTER_TRIAD_CARDS,
  TRIAD_CARDS,
  TRIAD_CARD_ORDER,
  TRIAD_CHALLENGERS,
  TRIAD_RULES,
  TRIAD_TOURNAMENTS,
  getActiveRules,
  getTournamentRound,
  rollBoosterPack,
} from '../src/data/triad.js';

const cards = Object.values(TRIAD_CARDS);
const challenger = (id) => TRIAD_CHALLENGERS.find((ch) => ch.id === id);
const createRng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Decks and albums in old saves were built on these numbers.
const KNOWN_RANKS = {
  village_sparrow: '3 2 2 3', militia_spear: '2 4 2 3', terrace_hound: '4 2 3 2', wood_buckler: '3 3 3 2',
  lantern_moth: '2 3 4 2', crimson_lancer: '4 5 2 3', imperial_archer: '5 3 3 4', synod_mage: '5 4 5 2',
  haribon: '6 5 3 4', watchtower_anchor: '4 6 4 5', banaue_arch: '3 5 6 5', solis_skiff: '5 6 3 5',
  ember_brazier: '6 4 6 3', dusk_owl: '4 5 5 6', tala_card: '7 6 5 6', kaelen_card: '6 8 4 6',
  astrid_card: '7 5 7 6', captain_varo: '6 6 7 5', golden_rose_crest: '6 6 6 7', smuggler_compass: '5 7 6 7',
  lucian_card: '8 7 5 7', elowen_card: '6 7 8 6', warden_malrik: '7 8 6 6', corvus_card: '8 6 7 8',
  dorian_ace: '7 9 6 6', corsair_flagship: '7 8 6 7', morning_star_relic: '9 7 6 10', prince_alaric_card: '10 8 7 8',
  sky_queen_card: '10 9 8 9', first_falconer_card: '9 10 8 9',
};

test('the album keeps every card older saves know, with its ranks', () => {
  for (const [id, ranks] of Object.entries(KNOWN_RANKS)) assert.equal(TRIAD_CARDS[id]?.ranks.join(' '), ranks, id);
  const starters = ['village_sparrow', 'militia_spear', 'terrace_hound', 'wood_buckler', 'lantern_moth'];
  assert.deepEqual(STARTER_TRIAD_CARDS, starters);
  assert.deepEqual(DEFAULT_TRIAD_DECK, STARTER_TRIAD_CARDS);
});

test('the album has 42 cards in level order', () => {
  assert.equal(TRIAD_CARD_ORDER.length, 42);
  const levels = TRIAD_CARD_ORDER.map((id) => TRIAD_CARDS[id].level);
  assert.deepEqual(levels, [...levels].sort((a, b) => a - b));
});

test('every card is complete and inside the bands of its level', () => {
  const ranks = { 1: [2, 5], 2: [3, 6], 3: [4, 8], 4: [5, 9], 5: [6, 10] };
  const prices = { 1: [35, 80], 2: [110, 150], 3: [240, 280], 4: [370, 440], 5: [620, 920] };
  const within = (value, [low, high]) => value >= low && value <= high;
  for (const [id, card] of Object.entries(TRIAD_CARDS)) {
    assert.equal(card.id, id);
    assert.ok(card.name && card.flavor, id);
    assert.ok(ELEMENTS[card.element], id);
    assert.ok(CARD_MOD_ELIXIRS[card.modElixir], id);
    assert.ok(within(card.price, prices[card.level]), `${id} costs ${card.price}`);
    assert.equal(card.ranks.length, 4);
    const [low, high] = ranks[card.level];
    const lowest = id === 'synod_mage' ? 2 : low; // his weak left side is older than the bands
    for (const rank of card.ranks) assert.ok(within(rank, [lowest, high]), `${id} ${card.ranks}`);
    if (card.artType === 'portrait') assert.ok(card.spriteKey, id);
    else assert.ok(card.artType === 'emblem' && card.emblem && /^#[0-9a-f]{6}$/.test(card.accent), id);
  }
});

test('names are unique and so are ranks', () => {
  assert.equal(new Set(cards.map((c) => c.name)).size, cards.length);
  assert.equal(new Set(cards.map((c) => c.ranks.join())).size, cards.length);
});

test('every card can be found: in a pack, at a table or as a prize', () => {
  const found = new Set(STARTER_TRIAD_CARDS);
  for (const pack of Object.values(BOOSTER_PACKS)) pack.pool.forEach((entry) => found.add(entry.id));
  for (const ch of TRIAD_CHALLENGERS) ch.deck.forEach((id) => found.add(id));
  for (const cup of TRIAD_TOURNAMENTS) found.add(cup.prizeCard);
  const missing = TRIAD_CARD_ORDER.filter((id) => !found.has(id));
  assert.deepEqual(missing, ['corsair_flagship'], 'only a bounty trophy is missing');
  const feast = TRIAD_TOURNAMENTS.at(-1).rounds.flatMap((round) => round.deck ?? []);
  assert.ok(feast.includes('corsair_flagship'), 'and even that one turns up at the feast');
});

test('packs hold real cards of the levels their label promises', () => {
  const levels = { aerie_pack: [1, 3], solis_pack: [2, 4], observatory_pack: [3, 5] };
  for (const [id, pack] of Object.entries(BOOSTER_PACKS)) {
    assert.equal(pack.id, id);
    assert.equal(new Set(pack.pool.map((entry) => entry.id)).size, pack.pool.length, `${id} lists each card once`);
    for (const { id: cardId, w } of pack.pool) {
      const [low, high] = levels[id];
      assert.ok(w > 0 && TRIAD_CARDS[cardId].level >= low && TRIAD_CARDS[cardId].level <= high, `${id}: ${cardId}`);
    }
  }
});

test('every card that is nobody’s trophy turns up in a pack', () => {
  const packed = {
    aerie_pack: ['cloud_koi', 'sky_poacher'],
    solis_pack: ['harbor_lighthouse', 'dock_reaver'],
    observatory_pack: ['lion_templar', 'mist_arcanist_card', 'haribon_matriarch'],
  };
  for (const [packId, ids] of Object.entries(packed)) {
    const pool = BOOSTER_PACKS[packId].pool.map((entry) => entry.id);
    for (const id of ids) assert.ok(pool.includes(id), `${id} in ${packId}`);
  }
});

test('opening a pack draws its number of cards by weight', () => {
  const random = createRng(9);
  const { pool, count } = BOOSTER_PACKS.aerie_pack;
  const drawn = {};
  for (let i = 0; i < 4000; i++) {
    const pulls = rollBoosterPack('aerie_pack', random);
    assert.equal(pulls.length, count);
    for (const id of pulls) drawn[id] = (drawn[id] || 0) + 1;
  }
  const total = pool.reduce((sum, entry) => sum + entry.w, 0);
  for (const { id, w } of pool) {
    const share = drawn[id] / (4000 * count);
    assert.ok(Math.abs(share - w / total) < 0.015, `${id}: ${share.toFixed(3)} instead of ${(w / total).toFixed(3)}`);
  }
  assert.deepEqual(rollBoosterPack('no_such_pack'), []);
});

test('mastery grows with the album up to the last card', () => {
  assert.deepEqual(DECK_MASTERY_TIERS.map((tier) => tier.needed), [8, 13, 19, 24, 30, 36, TRIAD_CARD_ORDER.length]);
  const stats = ['maxHp', 'maxMp', 'atk', 'mag', 'def', 'res', 'spd', 'mov', 'jmp', 'crit'];
  for (const tier of DECK_MASTERY_TIERS) {
    assert.ok(tier.name && tier.summary);
    assert.ok(Object.entries(tier.stats).every(([key, value]) => stats.includes(key) && value > 0), tier.id);
  }
  assert.equal(new Set(DECK_MASTERY_TIERS.map((tier) => tier.id)).size, DECK_MASTERY_TIERS.length);
});

const flags = Object.keys(TRIAD_RULES).filter((id) => id !== 'capture' && id !== 'combo');

function assertTable(label, { rules, rulesLabel, deck, difficulty }) {
  assert.ok(Object.keys(rules).every((flag) => flags.includes(flag)), `${label}: ${Object.keys(rules)}`);
  assert.ok(!rules.sameWall || rules.same, `${label}: Same Wall builds on Same`);
  if (!rulesLabel.includes('All Active')) {
    for (const rule of getActiveRules(rules)) {
      if (rule.id !== 'combo') assert.ok(rulesLabel.includes(rule.label), `${label} does not mention ${rule.label}`);
    }
  }
  assert.equal(deck.length, 5, label);
  assert.ok(deck.every((id) => TRIAD_CARDS[id]), label);
  assert.ok([1, 2, 3, 4].includes(difficulty), label);
}

test('every challenger has a full hand, true rules and something to say', () => {
  assert.equal(new Set(TRIAD_CHALLENGERS.map((ch) => ch.id)).size, TRIAD_CHALLENGERS.length);
  for (const ch of TRIAD_CHALLENGERS) {
    assertTable(ch.id, ch);
    for (const line of ['quote', 'winQuote', 'loseQuote', 'drawQuote']) {
      assert.match(ch[line], /^“.+”$/, `${ch.id} ${line}`);
    }
    assert.ok(ch.firstWinGold > ch.repeatWinGold && ch.repeatWinGold > 0, ch.id);
    assert.ok(ch.firstWinItem === null || ITEMS[ch.firstWinItem], ch.id);
    assert.ok(ch.spriteKey && ch.name && ch.title, ch.id);
  }
});

test('beaten captains only sit down after their battle', () => {
  const camp = (contracts, chapters) => ({
    completedChapters: chapters,
    isContractCleared: (id) => contracts.includes(id),
  });
  const seats = { reyna_table: 'ctr_reyna', hadrik_table: 'ctr_hadrik', aldric_table: 'ctr_lion_oath' };
  for (const [id, contract] of Object.entries(seats)) {
    assert.equal(challenger(id).isUnlocked(camp([], [1, 2, 3, 7])), false);
    assert.equal(challenger(id).isUnlocked(camp([contract], [])), true);
  }
  assert.equal(challenger('ysolde_table').isUnlocked(camp([], [1, 2, 3])), false);
  assert.equal(challenger('ysolde_table').isUnlocked(camp([], [7])), true);
});

test('each house rule has a table of its own to learn it at', () => {
  assert.equal(challenger('reyna_table').rules.fallenAce, true);
  assert.equal(challenger('hadrik_table').rules.sameWall, true);
  assert.equal(challenger('aldric_table').rules.suddenDeath, true);
  assert.equal(challenger('ysolde_table').rules.tide, true);
});

test('cups name real challengers, prizes and rules', () => {
  for (const cup of TRIAD_TOURNAMENTS) {
    assert.ok(TRIAD_CARDS[cup.prizeCard] && BOOSTER_PACKS[cup.prizePack], cup.id);
    assert.ok(cup.prizeGold > cup.entryFee, cup.id);
    cup.rounds.forEach((_, idx) => assertTable(`${cup.id} ${idx + 1}`, getTournamentRound(cup, idx)));
  }
});

test('a cup round uses the rules of the cup and the deck of the challenger unless it brings its own', () => {
  const house = { rules: { same: true }, rulesLabel: 'Same' };
  const special = {
    challenger: 'kaelen_camp',
    rules: { plus: true },
    rulesLabel: 'Plus',
    deck: STARTER_TRIAD_CARDS,
    difficulty: 4,
  };
  const cup = { ...house, rounds: ['tomas_fisher', special] };
  const { deck, difficulty } = challenger('tomas_fisher');
  assert.deepEqual(getTournamentRound(cup, 0), { challenger: 'tomas_fisher', ...house, deck, difficulty });
  assert.deepEqual(getTournamentRound(cup, 1), special);
});

test('the championship opens with Chapter IV and changes its rules every round', () => {
  const cup = TRIAD_TOURNAMENTS.find((t) => t.id === 'sunken_crown_championship');
  assert.equal(cup.isUnlocked({ completedChapters: [1, 2, 3, 4, 5, 6] }), false);
  assert.equal(cup.isUnlocked({ completedChapters: [1, 2, 3, 7] }), true);
  assert.equal(cup.prizeCard, 'sunken_crown_relic');
  const rounds = cup.rounds.map((_, idx) => getTournamentRound(cup, idx));
  assert.deepEqual(rounds.map((r) => r.challenger), ['elder_mateo', 'reyna_table', 'ysolde_table']);
  assert.equal(new Set(rounds.map((r) => JSON.stringify(r.rules))).size, 3);
  assert.deepEqual(rounds.map((r) => Boolean(r.rules.tide)), [false, false, true]);
  assert.ok(rounds.every((r) => r.rules.suddenDeath), 'no round ends in a draw without a fight');
});
