// A battle of a voyage without pictures: the same steps in the same order as in src/game.js. The planner sits in every seat, unless
// a `mind` leads the heroes (see voyagePlayer.mjs).

import { planEnemyTurn } from '../../src/battle/ai.js';
import {
  advanceClock, applyStepSurface, applyWaitBonus, collectChestAt, createEnemyUnit, createGrid, createHeroUnit, createTale, faceToward,
  getBattleResult, getValorGainFromEvents, getValorOrder, leaveTrail, openBattle, resolveConsumable, resolveSkill, resolveValorOrder,
  settlePhaseDuel, startTurn, tickSurfaces, turnRound,
} from '../../src/battle/rules.js';
import { LAID_CARDS } from '../../src/data/voyage/laidCards.js';
import { buildBattle, openBattleDice } from '../../src/voyage/battleBuilder.js';

/** `ledger` stands at a battle that `beginBattle` has begun. Returns { def, grid, units, rng, valor }. */
export function openVoyageBattle(ledger) {
  const def = buildBattle(ledger.run);
  const rng = openBattleDice(ledger.run);
  const { captainAura } = def;
  const createHero = (id, tile) =>
    createHeroUnit(id, {
      level: ledger.heroes[id].level, stats: ledger.getHeroComputedStats(id).total, ...tile, ...pickVitals(ledger, id, captainAura),
      bonds: ledger.getHeroBondsMap(id), loadout: ledger.getHeroBattleLoadout(id), captainAura,
    });
  const grid = createGrid(def.map);
  const units = [
    ...def.party.map((id, i) => createHero(id, def.heroSpawns[i])),
    ...def.enemies.map((spawn, i) => createEnemyUnit(spawn, i, 0, ledger.getDifficulty())),
  ];
  grid.tale = createTale(def.tale);
  grid.tale.phaseDuel = 'table';
  const restingId = ledger.getRestingHero();
  if (restingId) grid.tale.understudy = createHero(restingId, { gx: -1, gz: -1 });
  const { valor } = openBattle({ grid, units, random: rng, valor: captainAura?.startValor || 0 });
  return { def, grid, units, rng, valor };
}

function pickVitals(ledger, id, captainAura) {
  const { hp, mp } = ledger.getHeroVitals(id, captainAura);
  return { hp, mp };
}

/** Walks the way of a plan, with everything that lies on it. */
function walk({ ledger, grid, units }, unit, path, events) {
  unit.walkedPath = path;
  if (path.length < 2) return;
  const { gx, gz } = path.at(-1);
  faceToward(unit, gx, gz);
  Object.assign(unit, { gx, gz, moved: true, tilesMovedThisTurn: path.length - 1 });
  const chest = collectChestAt(grid, unit);
  if (chest) ledger.takeLoot(chest.loot);
  const step = applyStepSurface(grid, unit, units);
  if (step) events.push(step, ...(step.phaseEvents || []));
}

/** Valor that is spent before a hero moves. */
function giveOrder(battle, unit, orderId, events) {
  const { grid, units } = battle;
  const order = getValorOrder(orderId, grid);
  if (battle.valor < order.cost) throw new Error(`Not enough Valor for ${orderId}`);
  battle.valor -= order.cost;
  events.push(...resolveValorOrder({ grid, units, activeUnit: unit, orderId }).events);
}

/** The turn of `unit`. A plan is { path, skill, tx, tz, face } or { path, item, tx, tz }. */
function playVoyageTurn(battle, unit, { duelOutcome, mind }) {
  const { ledger, grid, units, rng } = battle;
  const isLed = mind && unit.team === 'player';
  const isOver = () => getBattleResult(units, grid) !== null;
  const events = startTurn(grid, unit, units);
  const orderId = isLed && unit.alive && !isOver() ? mind.chooseOrder(battle, unit) : null;
  if (orderId) giveOrder(battle, unit, orderId, events);
  const plan = unit.alive && !isOver() ? (isLed ? mind.plan(battle, unit) : planEnemyTurn({ grid, units, unit })) : null;
  if (plan) {
    walk(battle, unit, plan.path, events);
    if (unit.alive && plan.item) {
      if (!ledger.useConsumable(plan.item)) throw new Error(`There is no ${plan.item} in the pouch`);
      events.push(...resolveConsumable({ grid, units, actor: unit, consumableId: plan.item, gx: plan.tx, gz: plan.tz }).events);
    } else if (unit.alive && plan.skill && !isOver()) {
      faceToward(unit, plan.tx, plan.tz);
      const struck = resolveSkill({ grid, units, attacker: unit, skill: plan.skill, gx: plan.tx, gz: plan.tz, rng }).events;
      battle.valor = Math.min(100, battle.valor + getValorGainFromEvents(unit, struck));
      events.push(...struck);
    } else if (unit.alive) {
      events.push(...applyWaitBonus(unit, { grid, units }).events);
    }
    if (unit.alive && plan.face) faceToward(unit, plan.face.gx, plan.face.gz);
  }
  for (const event of [...events]) {
    if (event.type === 'steal') ledger.addGold(event.amount);
    if (event.type === 'phase' && event.phase.trick === 'duel' && event.unit.alive && !isOver()) {
      const { outcome = 'draw', cardId = 'haribon' } = typeof duelOutcome === 'function' ? duelOutcome() : { outcome: duelOutcome };
      events.push(...settlePhaseDuel({ grid, units, unit: event.unit, outcome, card: { cardId, ...LAID_CARDS[cardId] } }));
    }
  }
  grid.tale.buttons = ledger.run.buttons;
  if (unit.alive && !isOver()) leaveTrail({ grid, units, unit });
  return events;
}

/**
 * Plays the battle to its end and settles it. Returns { outcome, def, grid, units, valor, rounds }.
 *   winner    'heroes' or 'foes': the others are next to nothing, for tests that need a certain end
 *   mind      who leads the heroes: { plan(battle, unit), chooseOrder(battle, unit) }; without one the planner does
 *   duelOutcome   how the First Falconer's game ends: 'win', 'draw', 'lose', or a function that returns { outcome, cardId }
 *   onTurn    called after every turn with { grid, units, unit, events }
 */
export function playVoyageBattle(ledger, { winner = null, maxTurns = 500, duelOutcome, mind = null, onTurn = null } = {}) {
  const battle = { ...openVoyageBattle(ledger), ledger };
  const { grid, units, rng } = battle;
  const weak = { heroes: 'enemy', foes: 'player' }[winner];
  const acted = new Set();
  for (let turns = 0; !getBattleResult(units, grid); turns++) {
    if (turns > maxTurns) throw new Error(`No end after ${maxTurns} turns: ${JSON.stringify(ledger.run.stop)}`);
    const unit = advanceClock(units);
    const events = [];
    if (acted.has(unit.id)) {
      acted.clear();
      tickSurfaces(grid, units);
      events.push(...turnRound({ grid, units, random: rng }).events);
      if (getBattleResult(units, grid)) break; // holding out may be all that was asked
    }
    acted.add(unit.id);
    for (const other of units.filter(({ alive, team }) => alive && team === weak)) other.hp = 1;
    events.push(...playVoyageTurn(battle, unit, { duelOutcome, mind }));
    onTurn?.({ grid, units, unit, events });
  }
  const outcome = getBattleResult(units, grid);
  ledger.settle(outcome, { units, turns: grid.tale.heroTurns, valor: battle.valor, tale: grid.tale });
  return { ...battle, outcome, rounds: grid.tale.round };
}
