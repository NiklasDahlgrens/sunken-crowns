import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRIAD_CARDS,
  TRIAD_CHALLENGERS,
  TRIAD_TOURNAMENTS,
  chooseTriadAIMove,
  computeTriadScores,
  evaluateTriadPlacement,
  generateElementalBoard,
  getTournamentRound,
} from '../src/data/triad.js';

const createRng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const deckOf = (id) => TRIAD_CHALLENGERS.find((ch) => ch.id === id).deck;
const without = (hand, idx) => hand.filter((_, i) => i !== idx);

function listMoves(board, hand) {
  return hand.flatMap((_, handIdx) => board.flatMap((cell, cellIdx) => (cell ? [] : [{ handIdx, cellIdx }])));
}

/** A casual player: always takes the most cards on offer. */
function takeMost(board, tiles, rules, hand, random) {
  let best = null;
  for (const move of listMoves(board, hand)) {
    const { flippedCells } = evaluateTriadPlacement(board, tiles, rules, move.cellIdx, hand[move.handIdx], 'player');
    const taken = flippedCells.length;
    const value = taken + random() * 0.5;
    if (!best || value > best.value) best = { ...move, value };
  }
  return best;
}

/** Plays one board to the end and returns the player's lead in cards. `onMove` sees every move of the opponent. */
function playBoard({ rules, playerDeck, aiDeck, difficulty, playerFirst, random, onMove }) {
  const tiles = generateElementalBoard(rules.elemental, random);
  let board = Array(9).fill(null);
  let playerHand = [...playerDeck];
  let aiHand = [...aiDeck];
  for (let turn = playerFirst ? 0 : 1; board.includes(null); turn++) {
    if (turn % 2 === 0) {
      const { handIdx, cellIdx } = takeMost(board, tiles, rules, playerHand, random);
      board = evaluateTriadPlacement(board, tiles, rules, cellIdx, playerHand[handIdx], 'player').nextBoard;
      playerHand = without(playerHand, handIdx);
    } else {
      const move = chooseTriadAIMove(board, tiles, rules, aiHand, difficulty, { playerHand, random });
      onMove?.({ move, board, aiHand });
      board = evaluateTriadPlacement(board, tiles, rules, move.cellIdx, move.cardId, 'opponent').nextBoard;
      aiHand = without(aiHand, move.handIdx);
    }
  }
  const { player, opponent } = computeTriadScores(board, playerHand.length, aiHand.length);
  assert.equal(player + opponent, 10);
  return player - opponent;
}

test('every challenger and every cup round plays legal moves to the end', () => {
  const tables = TRIAD_CHALLENGERS.map(({ id, rules, deck, difficulty }) => ({ id, rules, deck, difficulty }));
  for (const cup of TRIAD_TOURNAMENTS) {
    cup.rounds.forEach((_, idx) => {
      const round = getTournamentRound(cup, idx);
      const ch = TRIAD_CHALLENGERS.find((c) => c.id === round.challenger);
      const { rules, deck = ch.deck, difficulty = ch.difficulty } = round;
      tables.push({ id: `${cup.id} ${idx + 1}`, rules, deck, difficulty });
    });
  }
  const random = createRng(11);
  for (const { id, rules, deck, difficulty } of tables) {
    let moves = 0;
    const onMove = ({ move, board, aiHand }) => {
      moves++;
      assert.equal(aiHand[move.handIdx], move.cardId, id);
      assert.equal(board[move.cellIdx], null, id);
    };
    for (const playerFirst of [true, false]) {
      playBoard({ rules, playerDeck: deckOf('lucian_table'), aiDeck: deck, difficulty, playerFirst, random, onMove });
    }
    assert.equal(moves, 9, `${id} lays four cards when second and five when first`);
  }
});

test('the opponent has no move on a full board or with an empty hand', () => {
  const full = Array(9).fill({ cardId: 'haribon', owner: 'player' });
  assert.equal(chooseTriadAIMove(full, null, {}, ['haribon'], 3), null);
  assert.equal(chooseTriadAIMove(Array(9).fill(null), null, {}, [], 3), null);
});

test('the opponent manages without knowing the other hand', () => {
  const random = createRng(3);
  for (const difficulty of [1, 2, 3, 4]) {
    for (let laid = 0; laid < 9; laid++) {
      const board = Array.from({ length: 9 }, (_, i) => (i < laid ? { cardId: 'haribon', owner: 'player' } : null));
      const move = chooseTriadAIMove(board, null, { same: true }, ['dusk_owl', 'tala_card'], difficulty, { random });
      assert.equal(board[move.cellIdx], null);
    }
  }
});

test('the same luck gives the same move', () => {
  const choose = (seed) => chooseTriadAIMove(
    Array(9).fill(null), Array(9).fill(null), { same: true, plus: true }, deckOf('corvus_master'), 4,
    { playerHand: deckOf('lucian_table'), random: createRng(seed) }
  );
  assert.deepEqual(choose(5), choose(5));
  const openings = new Set(Array.from({ length: 30 }, (_, seed) => JSON.stringify(choose(seed + 1))));
  assert.ok(openings.size > 3, 'and different luck keeps openings varied');
});

test('more stars win more games, under every kind of rules', () => {
  const tables = [
    [{}, 'kaelen_camp'],
    [{ same: true }, 'astrid_table'],
    [{ same: true, plus: true }, 'lucian_table'],
    [{ same: true, plus: true, elemental: true }, 'corvus_master'],
    [{ same: true, tide: true }, 'ysolde_table'],
  ];
  const leads = [1, 2, 3, 4].map((difficulty) => {
    const random = createRng(77);
    let lead = 0;
    for (const [rules, id] of tables) {
      for (let game = 0; game < 60; game++) {
        const decks = { playerDeck: deckOf(id), aiDeck: deckOf(id) };
        lead += Math.sign(playBoard({ rules, ...decks, difficulty, playerFirst: game % 2 === 0, random }));
      }
    }
    return lead / 300;
  });
  for (let i = 1; i < leads.length; i++) {
    assert.ok(leads[i] < leads[i - 1] - 0.05, `${i + 1} stars: ${leads.map((l) => l.toFixed(2)).join(' ')}`);
  }
  assert.ok(leads[0] > 0.2, 'a casual player beats one star');
  assert.ok(leads[3] < -0.2, 'and has to do better against four');
});

/** Best final lead for `owner`, tried out move by move without any shortcut. */
function solve(board, tiles, rules, hand, rivalHand, owner) {
  const moves = board.includes(null) ? listMoves(board, hand) : [];
  if (moves.length === 0) {
    const cards = (side) => board.filter((cell) => cell?.owner === side).length;
    return cards(owner) + hand.length - (board.filter(Boolean).length - cards(owner)) - rivalHand.length;
  }
  return Math.max(...moves.map(({ handIdx, cellIdx }) => {
    const { nextBoard } = evaluateTriadPlacement(board, tiles, rules, cellIdx, hand[handIdx], owner);
    const rival = owner === 'player' ? 'opponent' : 'player';
    return -solve(nextBoard, tiles, rules, rivalHand, without(hand, handIdx), rival);
  }));
}

test('a four-star opponent never gives away an ending it could win', () => {
  const random = createRng(2024);
  const ids = Object.keys(TRIAD_CARDS);
  const deal = (n) => Array.from({ length: n }, () => ids[Math.floor(random() * ids.length)]);
  const tables = [
    { same: true, plus: true, elemental: true },
    { same: true, sameWall: true },
    { tide: true, fallenAce: true },
  ];
  for (const rules of tables) {
    for (let round = 0; round < 20; round++) {
      const board = Array.from({ length: 9 }, (_, i) => (
        i < 5 ? { cardId: deal(1)[0], owner: random() < 0.5 ? 'player' : 'opponent' } : null
      )).sort(() => random() - 0.5);
      const tiles = generateElementalBoard(rules.elemental, random);
      const [aiHand, playerHand] = [deal(3), deal(2)];
      const move = chooseTriadAIMove(board, tiles, rules, aiHand, 4, { playerHand, random });
      const { nextBoard } = evaluateTriadPlacement(board, tiles, rules, move.cellIdx, move.cardId, 'opponent');
      const reached = -solve(nextBoard, tiles, rules, playerHand, without(aiHand, move.handIdx), 'player');
      assert.equal(reached, solve(board, tiles, rules, aiHand, playerHand, 'opponent'));
    }
  }
});

test('a move is quick enough to never hold up the page', () => {
  const rules = { same: true, plus: true, elemental: true, sameWall: true, fallenAce: true, tide: true };
  const times = [];
  playBoard({
    rules, playerDeck: deckOf('sky_queen_boss'), aiDeck: deckOf('corvus_master'), difficulty: 4, playerFirst: false,
    random: createRng(8), onMove: ({ board, aiHand }) => {
      for (let i = 0; i < 5; i++) {
        const start = performance.now();
        chooseTriadAIMove(board, null, rules, aiHand, 4, { playerHand: deckOf('sky_queen_boss') });
        times.push(performance.now() - start);
      }
    },
  });
  times.sort((a, b) => a - b);
  assert.ok(times[Math.floor(times.length / 2)] < 50, `median ${times[Math.floor(times.length / 2)].toFixed(1)} ms`);
});
