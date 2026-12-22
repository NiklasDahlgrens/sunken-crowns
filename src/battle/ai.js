// Enemy turn planner. Every place to stand and everything to do there is weighed in HP: damage dealt, wounds
// healed, blows avoided. Pure: it reads the battle and returns a plan, the game carries it out. The same battle
// always gives the same plan.

import {
  BURN_DAMAGE,
  CHILL_SLOW,
  CRIT_MULT,
  SHRINE_HEAL,
  STATUS_TURNS,
  TURN_CT,
  computeCombatOutcome,
  computeReachable,
  computeThreat,
  explorePaths,
  getDistance,
  getHpAfter,
  getMoveRange,
  getNextTurnSkills,
  getSkillAffectedCoords,
  getSkillTargets,
  getUnitAt,
  getUsableSkills,
  isInRange,
  isOnHold,
  tileKey,
} from './rules.js';
import { SKILLS } from '../data/roster.js';

const MP_PRICE = 0.3; // HP one MP is worth, so a free attack finishes off the dying
const KILL_BONUS = 30; // on top of what the victim's next turn would have been worth
const FOCUS_BONUS = 14; // for taking all HP a foe has left, in part for a part of them
const RESCUE_BONUS = 15; // for a heal that keeps an ally from falling
const MARK_SHARE = 0.2; // of a blow, for the next one landing harder
const AEGIS_SHARE = 0.25;
const MELEE_CAUTION = 0.1; // how much the damage a unit might take on a tile counts against standing there
const RANGED_CAUTION = 0.35;
const RANGED_DISTANCE = 5; // archers and mages like to be this far from the nearest foe
const COVER = { stone: 0.9, shrine: 0.9, bridge: 0.95 };
const URGENT_CARE = 15; // healing and cleansing that bring this much are as good as an attack
const TURN_LOST = 1000; // outweighs everything else
const QUEUE_TURNS = 2; // a detour of up to this many turns beats waiting behind an ally

const isAttack = (skill) => skill.target === 'enemy';

/** Archers and mages. A lance reaches two tiles as well but belongs in the front line. */
function isRangedFighter(unit) {
  const basic = SKILLS[unit.basicSkill];
  return basic.maxRange > 2 || basic.scale === 'mag';
}

/**
 * Plans the unit's turn: walk `path` (the unit's own tile first), then use `skill` on (tx, tz) if there is one.
 * Unless it attacks, `face` is the tile to look at afterwards. Returns null when there is nobody left to fight.
 */
export function planEnemyTurn({ grid, units, unit }) {
  const foes = units.filter((u) => u.alive && u.team !== unit.team);
  if (!unit.alive || foes.length === 0) return null;

  const scene = surveyScene(grid, units, unit, foes);
  const stops = findStops(scene);
  const actions = stops.flatMap((stop) => findActions(scene, stop));
  const contacts = new Set(actions.filter(({ isUrgent }) => isUrgent).map(({ stop }) => stop));
  const options =
    contacts.size > 0 ? actions.filter(({ stop }) => contacts.has(stop)) : weighAdvance(scene, stops, actions);

  const getScore = ({ stop, gain }) => stop.value + gain;
  const { stop, skill, tx, tz } = options.reduce((best, o) => (getScore(o) > getScore(best) ? o : best));
  if (skill && isAttack(skill)) return { path: stop.path, skill, tx, tz };
  const { gx, gz } = findNearest(foes, stop.ghost);
  return { path: stop.path, ...(skill && { skill, tx, tz }), face: { gx, gz } };
}

const findNearest = (units, tile) =>
  units.reduce((best, u) => (getDistance(u, tile) < getDistance(best, tile) ? u : best));

// ---------------------------------------------------------------------------
// What everybody can do
// ---------------------------------------------------------------------------
function surveyScene(grid, units, unit, foes) {
  const others = units.filter((u) => u.alive && u.id !== unit.id); // the unit is about to leave its tile
  const allies = others.filter((u) => u.team === unit.team);
  const arsenal = getUsableSkills(unit).map((skill) => ({
    skill,
    aims: findAims(grid, skill, isAttack(skill) ? foes : allies),
  }));
  const worth = new Map(); // foe id -> the most HP its next turn can deal or heal
  const danger = new Map(); // tile key -> damage the unit could take there before its next turn
  let hardest = 0;
  for (const foe of foes) {
    const best = { ally: 0, enemy: 0 };
    for (const skill of getNextTurnSkills(foe)) {
      const { amount } = computeCombatOutcome(grid, units, foe, skill, unit);
      best[skill.target] = Math.max(best[skill.target], amount);
    }
    worth.set(foe.id, Math.max(best.ally, best.enemy));
    hardest = Math.max(hardest, best.enemy);
    for (const key of computeThreat(grid, others, foe)) danger.set(key, (danger.get(key) || 0) + best.enemy);
  }
  return { grid, units, unit, foes, allies, arsenal, worth, danger, hardest };
}

function getDanger({ grid, danger }, { gx, gz }) {
  return (danger.get(tileKey(gx, gz)) || 0) * (COVER[grid.getCell(gx, gz).t] || 1);
}

// ---------------------------------------------------------------------------
// Where to stand
// ---------------------------------------------------------------------------
/** Every tile the unit can end its move on, with the unit and the whole cast as they would be then. */
function findStops(scene) {
  const { grid, units, unit } = scene;
  const paths = [[{ gx: unit.gx, gz: unit.gz }]];
  if (!isOnHold(grid, units, unit)) paths.push(...computeReachable(grid, units, unit).values());
  return paths.map((path) => {
    const steps = path.length - 1;
    const ghost = { ...unit, ...path[steps], tilesMovedThisTurn: unit.tilesMovedThisTurn + steps };
    const cast = units.map((u) => (u.id === unit.id ? ghost : u));
    return { path, ghost, cast, value: rateTile(scene, ghost) - steps * 0.1 };
  });
}

function rateTile(scene, ghost) {
  const { h, t } = scene.grid.getCell(ghost.gx, ghost.gz);
  const isRanged = isRangedFighter(ghost);
  let value = h * 0.5 - getDanger(scene, ghost) * (isRanged ? RANGED_CAUTION : MELEE_CAUTION);
  if (t === 'shrine') value += Math.min(SHRINE_HEAL, ghost.stats.maxHp - ghost.hp);
  if (isRanged) value += Math.min(RANGED_DISTANCE, getDistance(findNearest(scene.foes, ghost), ghost));
  return value;
}

/** With nothing urgent in reach, getting there comes first. Wards and small heals happen on the way. */
function weighAdvance(scene, stops, actions) {
  const countTurns = createApproach(scene);
  const options = [...stops.map((stop) => ({ stop, gain: 0 })), ...actions];
  return options.map((option) => ({ ...option, gain: option.gain - countTurns(option.stop.ghost) * TURN_LOST }));
}

/** Counts the turns from a tile to the nearest one from which the unit could attack or care for somebody. */
function createApproach(scene) {
  const { grid, units, unit, foes, allies } = scene;
  const jobs = getNextTurnSkills(unit).map((skill) => {
    const isInNeed = (ally) =>
      rateCare(scene, skill, ally, computeCombatOutcome(grid, units, unit, skill, ally)) >= URGENT_CARE;
    return { skill, aims: findAims(grid, skill, isAttack(skill) ? foes : allies.filter(isInNeed)) };
  });
  const posts = [];
  for (let gz = 0; gz < grid.d; gz++) {
    for (let gx = 0; gx < grid.w; gx++) {
      const canDo = ({ skill, aims }) => aims.some((aim) => isInRange({ gx, gz }, skill, aim.gx, aim.gz));
      if (grid.isWalkable(gx, gz) && jobs.some(canDo)) posts.push({ gx, gz });
    }
  }
  const isFree = ({ gx, gz }) => !getUnitAt(allies, gx, gz) && !getUnitAt(foes, gx, gz);
  const toFree = explorePaths(grid, units, unit, { starts: posts.filter(isFree) });
  const toTaken = explorePaths(grid, units, unit, { starts: posts });
  const range = Math.max(1, getMoveRange(unit));

  return (tile) => {
    const key = tileKey(tile.gx, tile.gz);
    const countSteps = (paths) => (paths.has(key) ? paths.get(key).length - 1 : Infinity);
    const turns = Math.min(Math.ceil(countSteps(toFree) / range), countSteps(toTaken) / range + QUEUE_TURNS);
    return turns < Infinity ? turns : 100 + getDistance(findNearest(foes, tile), tile); // no way: just get close
  };
}

// ---------------------------------------------------------------------------
// What to do there
// ---------------------------------------------------------------------------
function findActions(scene, stop) {
  const options = [];
  for (const { skill, aims } of scene.arsenal) {
    const own = isAttack(skill) ? [] : findAims(scene.grid, skill, [stop.ghost]); // it may help itself as well
    for (const { gx, gz } of [...aims, ...own]) {
      if (!isInRange(stop.ghost, skill, gx, gz)) continue;
      const { gain, isUrgent } = rateAction(scene, stop, skill, gx, gz);
      if (isAttack(skill) || gain > 0) options.push({ stop, skill, tx: gx, tz: gz, gain, isUrgent });
    }
  }
  return options;
}

/** Tiles to aim the skill at to affect one of the targets: their own and, for area skills, those next to them. */
function findAims(grid, skill, targets) {
  const aims = new Map();
  for (const target of targets) {
    const { gx, gz } = target;
    for (const [x, z] of skill.aoe ? getSkillAffectedCoords(target, skill, gx, gz) : [[gx, gz]]) {
      if (grid.isWalkable(x, z)) aims.set(tileKey(x, z), { gx: x, gz: z });
    }
  }
  return [...aims.values()];
}

/** Attacks and care for the badly hurt are urgent. A ward is not, so nobody hangs back just to raise one. */
function rateAction(scene, { ghost, cast }, skill, gx, gz) {
  let gain = -skill.mpCost * MP_PRICE;
  let care = 0;
  for (const { unit: target, isSplash } of getSkillTargets(cast, ghost, skill, gx, gz)) {
    const outcome = computeCombatOutcome(scene.grid, cast, ghost, skill, target, { isSplash });
    if (isAttack(skill)) gain += rateHit(scene, ghost, skill, target, outcome);
    else care += rateCare(scene, skill, target, outcome);
    if (skill.grantBuff === 'aegis') gain += rateAegis(scene, target);
  }
  if (skill.selfBuff === 'aegis') gain += rateAegis(scene, ghost);
  if (skill.allySplashHeal) {
    const neighbours = cast.filter((u) => u.alive && u.team === ghost.team && getDistance(u, ghost) === 1);
    for (const ally of neighbours) gain += rateHeal(scene, ally, skill.allySplashHeal);
  }
  return { gain: gain + care, isUrgent: isAttack(skill) || care >= URGENT_CARE };
}

function rateHit({ worth }, ghost, skill, target, { amount, critChance }) {
  const { hp, stats, statuses, ct } = target;
  const crit = critChance / 100;
  const hpLeft = getHpAfter(target, amount);
  const hpLeftByCrit = getHpAfter(target, Math.round(amount * CRIT_MULT));
  const dealt = hp - hpLeft * (1 - crit) - hpLeftByCrit * crit;
  const kill = hpLeft === 0 ? 1 : hpLeftByCrit === 0 ? crit : 0;
  const nextTurn = worth.get(target.id);

  let lasting = 0; // worth something only if the target survives
  if (skill.inflict === 'marked') lasting += amount * MARK_SHARE;
  if (skill.inflict === 'burn') lasting += (STATUS_TURNS - statuses.burn) * BURN_DAMAGE * 0.8;
  if (skill.inflict === 'chill') {
    lasting += (STATUS_TURNS - statuses.chill) * Math.min(CHILL_SLOW, stats.mov - 1) * 1.5;
  }
  if (skill.delayCt) lasting += (Math.min(ct, skill.delayCt) / TURN_CT) * nextTurn;
  if (skill.knockback) lasting += 2;

  let gain = dealt + (dealt / hp) * FOCUS_BONUS + kill * (KILL_BONUS + nextTurn) + (1 - kill) * lasting;
  if (skill.drain) gain += Math.min(dealt * skill.drain, ghost.stats.maxHp - ghost.hp);
  return gain;
}

function rateCare(scene, skill, ally, { amount }) {
  const { burn, marked, chill } = ally.statuses;
  const healing = rateHeal(scene, ally, amount);
  return skill.cleanse ? healing + burn * BURN_DAMAGE * 0.8 + (marked > 0 ? 6 : 0) + chill * 3 : healing;
}

/** Healing counts more the worse the ally is off. */
function rateHeal(scene, ally, amount) {
  const missing = ally.stats.maxHp - ally.hp;
  const healed = Math.min(amount, missing);
  const danger = getDanger(scene, ally);
  const isRescue = danger >= ally.hp && danger < ally.hp + healed;
  return healed * (0.5 + (0.7 * missing) / ally.stats.maxHp) + (isRescue ? RESCUE_BONUS : 0);
}

/** A new Aegis softens the blows to come next and probably a later one, a renewed one only the latter. */
function rateAegis(scene, { gx, gz, hp, statuses }) {
  const next = statuses.aegis === 0 ? Math.min(hp, getDanger(scene, { gx, gz })) : 0;
  const later = statuses.aegis < STATUS_TURNS ? Math.min(hp, scene.hardest) / 2 : 0;
  return (next + later) * AEGIS_SHARE;
}
