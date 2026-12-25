// A battle of a voyage without pictures: the same steps in the same order as in src/game.js, with the planner in every seat.

import { planEnemyTurn } from '../../src/battle/ai.js';
import {
  advanceClock, applyStepSurface, applyWaitBonus, collectChestAt, createEnemyUnit, createGrid, createHeroUnit, createTale, faceToward,
  getBattleResult, leaveTrail, openBattle, resolveSkill, settlePhaseDuel, startTurn, tickSurfaces, turnRound,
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

/** One turn of whoever is next. What the game writes down about gold and chests goes into the ledger. */
export function playVoyageTurn({ ledger, grid, units, rng, duelOutcome = 'draw' }) {
  const unit = advanceClock(units);
  const events = startTurn(grid, unit, units);
  const plan = unit.alive ? planEnemyTurn({ grid, units, unit }) : null;
  if (plan) {
    unit.walkedPath = plan.path;
    const { gx, gz } = plan.path.at(-1);
    if (plan.path.length > 1) {
      faceToward(unit, gx, gz);
      Object.assign(unit, { gx, gz, moved: true, tilesMovedThisTurn: plan.path.length - 1 });
      const chest = collectChestAt(grid, unit);
      if (chest) ledger.takeLoot(chest.loot);
      const step = applyStepSurface(grid, unit, units);
      if (step) events.push(step, ...(step.phaseEvents || []));
    }
    if (unit.alive && plan.skill) {
      faceToward(unit, plan.tx, plan.tz);
      events.push(...resolveSkill({ grid, units, attacker: unit, skill: plan.skill, gx: plan.tx, gz: plan.tz, rng }).events);
    } else if (unit.alive) {
      events.push(...applyWaitBonus(unit, { grid, units }).events);
    }
  }
  for (const event of [...events]) {
    if (event.type === 'steal') ledger.addGold(event.amount);
    if (event.type === 'phase' && event.phase.trick === 'duel' && event.unit.alive) {
      const card = { cardId: 'haribon', ...LAID_CARDS.haribon };
      events.push(...settlePhaseDuel({ grid, units, unit: event.unit, outcome: duelOutcome, card }));
    }
  }
  grid.tale.buttons = ledger.run.buttons;
  if (unit.alive && !getBattleResult(units, grid)) leaveTrail({ grid, units, unit });
  return { unit, events };
}

/**
 * Plays the battle to its end and settles it. Returns { outcome, def, grid, units, rounds }.
 *   winner    'heroes' or 'foes': the others are next to nothing, for tests that need a certain end
 *   onTurn    called after every turn with { grid, units, unit, events }
 */
export function playVoyageBattle(ledger, { winner = null, maxTurns = 500, duelOutcome, onTurn = null } = {}) {
  const battle = openVoyageBattle(ledger);
  const { grid, units, rng } = battle;
  const weak = { heroes: 'enemy', foes: 'player' }[winner];
  const acted = new Set();
  for (let turns = 0; !getBattleResult(units, grid); turns++) {
    if (turns > maxTurns) throw new Error(`No end after ${maxTurns} turns: ${JSON.stringify(ledger.run.stop)}`);
    for (const unit of units.filter(({ alive, team }) => alive && team === weak)) unit.hp = 1;
    const turn = playVoyageTurn({ ledger, grid, units, rng, duelOutcome });
    if (acted.has(turn.unit.id)) {
      acted.clear();
      tickSurfaces(grid, units);
      turnRound({ grid, units, random: rng });
    }
    acted.add(turn.unit.id);
    onTurn?.({ grid, units, ...turn });
  }
  const outcome = getBattleResult(units, grid);
  ledger.settle(outcome, { units, turns: grid.tale.heroTurns, valor: 10, tale: grid.tale });
  return { ...battle, outcome, rounds: grid.tale.round };
}
