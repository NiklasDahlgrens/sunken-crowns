// Battle fixtures for the Node tests and for balance checks: small maps, plain units, repeatable dice and whole
// battles in which the enemy planner plays both sides.

import { planEnemyTurn } from '../../src/battle/ai.js';
import {
  advanceClock,
  applyWaitBonus,
  createEnemyUnit,
  createGrid,
  createHeroUnit,
  faceToward,
  getBattleResult,
  resolveSkill,
  startTurn,
} from '../../src/battle/rules.js';
import { CampaignState } from '../../src/state.js';
import { installStorage } from './browserless.mjs';

/** Repeatable dice (mulberry32): the same seed always rolls the same numbers in [0, 1). */
export function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

// ---------------------------------------------------------------------------
// Maps
// ---------------------------------------------------------------------------
const TERRAIN = { '': 'grass', s: 'stone', b: 'bridge', w: 'wood', '*': 'shrine' };

function parseTile(token) {
  if (token === '.') return { h: -1, t: 'void' };
  if (token === '~') return { h: 0, t: 'water' };
  const [, height, terrain] = token.match(/^(\d)(.*)$/);
  const h = Number(height);
  return terrain === '#' ? { h, t: 'stone', blocked: true } : { h, t: TERRAIN[terrain] };
}

/**
 * Draws a map as rows of tiles separated by spaces, back row first. A tile is its height plus the terrain:
 * '1' grass, '2s' stone, '2b' bridge, '2w' wood, '1*' shrine, '2#' blocked; '~' is water and '.' the void.
 */
export function sketchMap(...rows) {
  const cells = rows.map((row) => row.trim().split(/\s+/).map(parseTile));
  return { id: 'sketch', w: cells[0].length, d: cells.length, defaultLighting: 'day', props: {}, cells };
}

/** A flat meadow without any cover. */
export function openField(w, d) {
  return sketchMap(...Array(d).fill('1 '.repeat(w)));
}

// ---------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------
const PLAIN_STATS = {
  maxHp: 100, maxMp: 40, atk: 20, mag: 20, def: 10, res: 10, spd: 10, mov: 3, jmp: 1, crit: 0,
};

/**
 * A fighter with round numbers and nothing special about it, so expected results can be worked out by hand.
 * `stats` and `statuses` are merged into the defaults, every other field replaces the default.
 */
export function createFighter({ team = 'enemy', gx = 0, gz = 0, stats, statuses, ...fields } = {}) {
  const unit = createEnemyUnit({ archetype: 'crimson_lancer', gx, gz }, 0);
  Object.assign(unit.stats, PLAIN_STATS, stats);
  Object.assign(unit.statuses, statuses);
  return Object.assign(unit, {
    id: `${team}_${gx}_${gz}`,
    team,
    basicSkill: 'basic_melee',
    skills: [],
    hp: unit.stats.maxHp,
    mp: unit.stats.maxMp,
    ...fields,
  });
}

/** A hero as the campaign fields them: starting gear, unless `equip` names other items, as { weapon: itemId }. */
export function createHero({ id, gx, gz, level = 1, equip }) {
  installStorage();
  const campaign = new CampaignState();
  Object.assign(campaign.heroes[id], { level, equip: { ...campaign.heroes[id].equip, ...equip } });
  return createHeroUnit(id, { level, stats: campaign.getHeroComputedStats(id).total, gx, gz });
}

// ---------------------------------------------------------------------------
// Whole battles
// ---------------------------------------------------------------------------
/**
 * One full turn of the next unit, carried out like the game does it. Returns { unit, plan, events, exp }.
 * `planTurn` can replace the planner, for example to let a careless player lead the heroes.
 */
export function playTurn({ grid, units, rng, planTurn = planEnemyTurn }) {
  const unit = advanceClock(units);
  const turn = { unit, plan: null, events: startTurn(grid, unit, units), exp: 0 };
  if (!unit.alive) return turn;
  const plan = planTurn({ grid, units, unit });
  if (!plan) return turn;
  turn.plan = plan;

  const { gx, gz } = plan.path.at(-1);
  if (plan.path.length > 1) {
    const before = plan.path.at(-2);
    Object.assign(unit, { gx: before.gx, gz: before.gz });
    faceToward(unit, gx, gz);
    Object.assign(unit, { gx, gz, moved: true, tilesMovedThisTurn: plan.path.length - 1 });
  }
  if (plan.skill) {
    faceToward(unit, plan.tx, plan.tz);
    const { events, exp } = resolveSkill({
      grid, units, attacker: unit, skill: plan.skill, gx: plan.tx, gz: plan.tz, rng,
    });
    turn.events.push(...events);
    turn.exp = exp;
  } else if (unit.team === 'player') {
    applyWaitBonus(unit);
  }
  if (plan.face) faceToward(unit, plan.face.gx, plan.face.gz);
  return turn;
}

/**
 * Plays a battle to its end and returns { result: 'victory' | 'defeat' | 'timeout', turns, heroTurns, units }.
 *   mapDef       a battle map
 *   heroes       [{ id, gx, gz, level, equip }], see createHero()
 *   enemies      a spawn list as in the battle data: [{ archetype, gx, gz, level, hold }]
 *   seed         rolls the crits; the same seed replays the same battle
 *   extraLevels  added to every enemy, as in veteran contracts
 *   planTurn     see playTurn()
 *   onTurn       called after every turn with { grid, units, unit, plan, events, exp }
 */
export function simulateBattle({
  mapDef,
  heroes,
  enemies,
  seed = 1,
  maxTurns = 400,
  extraLevels = 0,
  planTurn,
  onTurn,
}) {
  const grid = createGrid(mapDef);
  const rng = createRng(seed);
  const units = [...heroes.map(createHero), ...enemies.map((spawn, i) => createEnemyUnit(spawn, i, extraLevels))];
  let turns = 0;
  let heroTurns = 0;
  while (!getBattleResult(units) && turns < maxTurns) {
    const turn = playTurn({ grid, units, rng, planTurn });
    turns += 1;
    if (turn.unit.team === 'player') heroTurns += 1;
    onTurn?.({ grid, units, ...turn });
  }
  return { result: getBattleResult(units) || 'timeout', turns, heroTurns, units };
}

/**
 * Plays the same battle `battles` times with other dice. Returns the share of victories and the averages of turns
 * the heroes took, heroes fallen and HP they had left (0 to 1).
 */
export function measureBalance({ battles = 20, ...battle }) {
  const sums = { winRate: 0, heroTurns: 0, fallen: 0, hpLeft: 0 };
  for (let seed = 1; seed <= battles; seed++) {
    const { result, heroTurns, units } = simulateBattle({ ...battle, seed });
    const heroes = units.filter((u) => u.team === 'player');
    sums.winRate += result === 'victory' ? 1 : 0;
    sums.heroTurns += heroTurns;
    sums.fallen += heroes.filter((u) => !u.alive).length;
    sums.hpLeft += sum(heroes.map((u) => u.hp)) / sum(heroes.map((u) => u.stats.maxHp));
  }
  return Object.fromEntries(Object.entries(sums).map(([key, total]) => [key, total / battles]));
}

const sum = (numbers) => numbers.reduce((a, b) => a + b, 0);
