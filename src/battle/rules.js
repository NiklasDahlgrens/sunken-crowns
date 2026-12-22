// Battle rules: movement, targeting, damage, statuses and the CT turn order. No rendering, DOM or timers here, so
// the same code runs in the game, in the AI's planning and in the Node tests.
//
// `grid` is anything with { w, d, getCell(gx, gz), isWalkable(gx, gz) }: a DioramaWorld or createGrid(mapDef).
// `unit` is a plain battle unit (see createHeroUnit / createEnemyUnit).
//
// resolveSkill() and startTurn() change the units and return what happened as an ordered list of events, which the
// presentation plays back:
//   { type: 'heal',      unit, amount, hp, source: 'skill' | 'splash' | 'shrine' | 'drain', buff?, mp? }
//   { type: 'buff',      unit, status: 'aegis' }
//   { type: 'damage',    unit, amount, hp, crit, tags, killed, source: 'skill' | 'burn' }
//   { type: 'status',    unit, status: 'marked' | 'burn' | 'chill', turns }
//   { type: 'knockback', unit, from: { gx, gz }, to: { gx, gz } }
//   { type: 'passive',   unit, tag, text }  a hero's passive trait paid off
//   { type: 'phase',     unit, phase }   a boss enters its next phase
//   { type: 'summon',    unit }          a new unit joined `units`
// `hp` is the unit's HP right after that event.

import { ENEMY_ARCHETYPES, HERO_DEFS, SKILLS } from '../data/roster.js';

export const TURN_CT = 100;
export const TURN_MP_REGEN = 6;
export const SHRINE_HEAL = 8;
export const BURN_DAMAGE = 10;
export const CRIT_MULT = 1.4;
export const MAX_ACTION_EXP = 75;
export const LANTERN_MP = 4;
export const GAMBIT_MP = 8;
export const GAMBIT_CT = 20;
const MAX_WAIT_CT = 40;

const ORTHOGONAL = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export const tileKey = (gx, gz) => `${gx},${gz}`;
export const parseTileKey = (key) => key.split(',').map(Number);

export function createGrid(mapDef) {
  const getCell = (gx, gz) => {
    const cell = mapDef.cells[gz]?.[gx];
    if (!cell || cell.t === 'void') return null;
    return { gx, gz, ...cell };
  };
  return {
    w: mapDef.w,
    d: mapDef.d,
    getCell,
    isWalkable(gx, gz) {
      const cell = getCell(gx, gz);
      return !!cell && cell.t !== 'water' && !cell.blocked;
    },
  };
}

// ---------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------
function createUnit(fields) {
  return {
    ...fields,
    hp: fields.stats.maxHp,
    mp: fields.stats.maxMp,
    ct: 0, // identical start for both teams: only Speed decides who acts first
    alive: true,
    moved: false,
    acted: false,
    tilesMovedThisTurn: 0,
    statuses: { marked: 0, aegis: 0, burn: 0 },
  };
}

export function createHeroUnit(heroId, { level, stats, gx, gz }) {
  const def = HERO_DEFS[heroId];
  return createUnit({
    id: heroId,
    heroId,
    name: def.name,
    role: def.role,
    spriteKey: def.spriteKey,
    team: 'player',
    level,
    gx,
    gz,
    dir: { x: 0, z: -1 }, // facing north toward the enemies
    stats: { ...stats },
    basicSkill: def.basicSkill,
    skills: [...def.skills],
    passive: def.passive || null,
    barks: def.barks,
    isBoss: false,
  });
}

export function scaleEnemyStats(baseStats, level) {
  const bonus = Math.max(0, (level || 1) - 1);
  return {
    ...baseStats,
    maxHp: baseStats.maxHp + bonus * 10,
    maxMp: baseStats.maxMp + bonus * 3,
    atk: baseStats.atk + bonus * 2,
    mag: baseStats.mag + bonus * 2,
    def: baseStats.def + bonus,
    res: baseStats.res + bonus,
  };
}

/** `spawn` is an entry of an encounter's `enemies` list; `extraLevels` is used by veteran contracts. */
export function createEnemyUnit(spawn, index, extraLevels = 0) {
  const arch = ENEMY_ARCHETYPES[spawn.archetype];
  const level = (spawn.level || 1) + extraLevels;
  return createUnit({
    id: `enemy_${index}_${spawn.archetype}`,
    heroId: null,
    name: arch.name,
    role: arch.role,
    spriteKey: arch.spriteKey,
    team: 'enemy',
    level,
    gx: spawn.gx,
    gz: spawn.gz,
    dir: { x: 0, z: 1 }, // facing south toward the heroes
    stats: scaleEnemyStats(arch.stats, level),
    basicSkill: arch.basicSkill,
    skills: [...arch.skills],
    passive: arch.passive || null,
    barks: arch.barks,
    isBoss: !!arch.isBoss,
  });
}

export function getUnitAt(units, gx, gz) {
  return units.find((u) => u.alive && u.gx === gx && u.gz === gz) || null;
}

/** 'victory', 'defeat' or null while both teams still stand. */
export function getBattleResult(units) {
  if (!units.some((u) => u.alive && u.team === 'enemy')) return 'victory';
  if (!units.some((u) => u.alive && u.team === 'player')) return 'defeat';
  return null;
}

export function faceToward(unit, gx, gz) {
  const dx = gx - unit.gx;
  const dz = gz - unit.gz;
  if (Math.abs(dx) >= Math.abs(dz) && dx !== 0) unit.dir = { x: Math.sign(dx), z: 0 };
  else if (dz !== 0) unit.dir = { x: 0, z: Math.sign(dz) };
}

// ---------------------------------------------------------------------------
// CT turn order
// ---------------------------------------------------------------------------
export function compareTurnReady(a, b) {
  if (b.ct !== a.ct) return b.ct - a.ct;
  if (b.stats.spd !== a.stats.spd) return b.stats.spd - a.stats.spd;
  if (a.team !== b.team) return a.team === 'player' ? -1 : 1;
  return a.id.localeCompare(b.id);
}

/** Ticks CT by Speed until someone is ready, pays that unit's turn cost and returns it. */
export function advanceClock(units) {
  const alive = units.filter((u) => u.alive && u.stats.spd > 0);
  if (alive.length === 0) return null;
  while (!alive.some((u) => u.ct >= TURN_CT)) alive.forEach((u) => (u.ct += u.stats.spd));
  const next = alive.filter((u) => u.ct >= TURN_CT).sort(compareTurnReady)[0];
  next.ct -= TURN_CT;
  return next;
}

/** The next `count` turns, starting with the unit that is acting now. */
export function forecastTurnOrder(units, activeUnit, count = 8) {
  const order = activeUnit?.alive ? [activeUnit] : [];
  const clones = units
    .filter((u) => u.alive)
    .map((u) => ({ id: u.id, team: u.team, ct: u.ct, stats: u.stats, alive: true, unit: u }));
  while (order.length < count) {
    const next = advanceClock(clones);
    if (!next) break;
    order.push(next.unit);
  }
  return order.slice(0, count);
}

/** Ending a turn without acting saves some CT, so the unit's next turn comes sooner. */
export function applyWaitBonus(unit) {
  if (!unit.acted) unit.ct = Math.min(MAX_WAIT_CT, unit.ct + (unit.moved ? 12 : 24));
}

/** Start-of-turn upkeep: MP, Aegis countdown, shrine healing and burn. */
export function startTurn(grid, unit) {
  const events = [];
  unit.moved = false;
  unit.acted = false;
  unit.tilesMovedThisTurn = 0;
  unit.mp = Math.min(unit.stats.maxMp, unit.mp + TURN_MP_REGEN);
  if (unit.statuses.aegis > 0) unit.statuses.aegis -= 1;

  if (grid.getCell(unit.gx, unit.gz)?.t === 'shrine' && unit.hp < unit.stats.maxHp) {
    events.push(heal(unit, SHRINE_HEAL, 'shrine'));
  }
  if (unit.statuses.burn > 0) {
    unit.statuses.burn -= 1;
    events.push(damage(unit, BURN_DAMAGE, { source: 'burn' }));
  }
  return events;
}

// ---------------------------------------------------------------------------
// Movement & targeting
// ---------------------------------------------------------------------------
/** How many tiles the unit can walk this turn. */
export function getMoveRange(unit) {
  return unit.stats.mov;
}

/** Tiles the unit can stop on, as a Map of tile key -> path (start tile included). Allies can be passed, not foes. */
export function computeReachable(grid, units, unit) {
  const start = { gx: unit.gx, gz: unit.gz };
  const paths = new Map([[tileKey(unit.gx, unit.gz), [start]]]);
  let frontier = [start];
  for (let step = 0; step < getMoveRange(unit); step++) {
    const next = [];
    for (const from of frontier) {
      const fromCell = grid.getCell(from.gx, from.gz);
      const path = paths.get(tileKey(from.gx, from.gz));
      for (const [dx, dz] of ORTHOGONAL) {
        const to = { gx: from.gx + dx, gz: from.gz + dz };
        const key = tileKey(to.gx, to.gz);
        if (paths.has(key) || !grid.isWalkable(to.gx, to.gz)) continue;
        if (Math.abs(grid.getCell(to.gx, to.gz).h - fromCell.h) > unit.stats.jmp) continue;
        const occupant = getUnitAt(units, to.gx, to.gz);
        if (occupant && occupant.team !== unit.team) continue;
        paths.set(key, [...path, to]);
        next.push(to);
      }
    }
    frontier = next;
  }
  for (const key of [...paths.keys()]) {
    const [gx, gz] = parseTileKey(key);
    if (getUnitAt(units, gx, gz) || (gx === unit.gx && gz === unit.gz)) paths.delete(key);
  }
  return paths;
}

/** Tiles the skill can be aimed at from the unit's position, as a Set of tile keys. */
export function computeSkillTiles(grid, unit, skill) {
  const tiles = new Set();
  if (!skill) return tiles;
  for (let gz = 0; gz < grid.d; gz++) {
    for (let gx = 0; gx < grid.w; gx++) {
      if (!grid.isWalkable(gx, gz)) continue;
      const distance = Math.abs(gx - unit.gx) + Math.abs(gz - unit.gz);
      if (distance < skill.minRange || distance > skill.maxRange) continue;
      if (skill.linePierce && gx !== unit.gx && gz !== unit.gz) continue;
      tiles.add(tileKey(gx, gz));
    }
  }
  return tiles;
}

/** Every tile the unit could hit on its next turn: moving first, then using any skill it can pay for. */
export function computeThreat(grid, units, unit) {
  const threat = new Set();
  const stops = [[{ gx: unit.gx, gz: unit.gz }], ...computeReachable(grid, units, unit).values()];
  const skills = getUsableSkills(unit).filter((skill) => skill.target === 'enemy');
  for (const path of stops) {
    const from = { ...unit, ...path[path.length - 1] };
    for (const skill of skills) computeSkillTiles(grid, from, skill).forEach((key) => threat.add(key));
  }
  return threat;
}

/** The danger zone: every tile some unit of the team could hit on its next turn. */
export function computeTeamThreat(grid, units, team) {
  const threat = new Set();
  for (const unit of units) {
    if (unit.alive && unit.team === team) computeThreat(grid, units, unit).forEach((key) => threat.add(key));
  }
  return threat;
}

/** Coordinates hit when aiming at a tile. The first entry of an area skill is its centre; the rest take splash. */
export function getSkillAffectedCoords(attacker, skill, gx, gz) {
  if (skill.aoe) return [[gx, gz], ...ORTHOGONAL.map(([dx, dz]) => [gx + dx, gz + dz])];
  if (skill.linePierce) {
    const dx = Math.sign(gx - attacker.gx);
    const dz = Math.sign(gz - attacker.gz);
    return Array.from({ length: skill.maxRange }, (_, i) => [attacker.gx + dx * (i + 1), attacker.gz + dz * (i + 1)]);
  }
  return [[gx, gz]];
}

/** Units the skill would affect when aimed at a tile: [{ unit, isSplash }]. */
export function getSkillTargets(units, attacker, skill, gx, gz) {
  const wantsAlly = skill.target === 'ally';
  return getSkillAffectedCoords(attacker, skill, gx, gz)
    .map(([x, z], i) => ({ unit: getUnitAt(units, x, z), isSplash: !!skill.aoe && i > 0 }))
    .filter(({ unit }) => unit && (unit.team === attacker.team) === wantsAlly);
}

// ---------------------------------------------------------------------------
// Combat
// ---------------------------------------------------------------------------
const hasPassive = (unit, id) => unit.passive?.id === id;

function isGuardedByRose(units, target) {
  return units.some(
    (ally) =>
      ally.alive &&
      ally.team === target.team &&
      ally.id !== target.id &&
      hasPassive(ally, 'rose_bulwark') &&
      Math.abs(ally.gx - target.gx) + Math.abs(ally.gz - target.gz) === 1
  );
}

/** Deterministic damage or heal preview. The hover forecast, the AI and the real hit all use it. */
export function computeCombatOutcome(grid, units, attacker, skill, target, { isSplash = false } = {}) {
  if (skill.target === 'ally') {
    const tags = [skill.grantBuff === 'aegis' ? 'AEGIS -25% DMG' : skill.cleanse ? 'CLEANSE' : 'HEAL'];
    if (hasPassive(attacker, 'lantern_grace')) tags.push(`✦ LANTERN +${LANTERN_MP} MP`);
    return {
      isHeal: true,
      amount: Math.round(attacker.stats.mag * skill.power + 10),
      critChance: 0,
      tags,
    };
  }

  const attackerCell = grid.getCell(attacker.gx, attacker.gz);
  const targetCell = grid.getCell(target.gx, target.gz);
  const isMagic = skill.scale === 'mag';
  const offence = isMagic ? attacker.stats.mag : attacker.stats.atk;
  let defence = isMagic ? target.stats.res : target.stats.def;
  if (skill.pierceDef) defence = Math.round(defence * (1 - skill.pierceDef));

  let raw = Math.max(6, offence * 1.48 * skill.power - defence * 0.72);
  if (targetCell?.t === 'stone' || targetCell?.t === 'shrine') raw *= 0.9;
  else if (targetCell?.t === 'bridge') raw *= 0.95;
  if (isSplash) raw *= 0.76;

  const tags = [];
  let critChance = attacker.stats.crit + (skill.bonusCrit || 0);
  const elevation = (attackerCell?.h || 0) - (targetCell?.h || 0);

  if (!isMagic) {
    if (elevation > 0) {
      raw *= 1.2;
      tags.push('▲ HIGH GROUND +20%');
    } else if (elevation < 0 && !skill.ignoreLowGround) {
      raw *= 0.85;
      tags.push('▼ LOW GROUND -15%');
    }
  }

  if (hasPassive(attacker, 'highland_gale') && (elevation > 0 || attackerCell?.h >= 3)) {
    raw *= 1.15;
    critChance += 10;
    tags.push('✦ HIGHLAND GALE +15%');
  }
  if (hasPassive(attacker, 'skyward_momentum') && attacker.tilesMovedThisTurn >= 3) {
    raw *= 1.2;
    tags.push('✦ MOMENTUM +20%');
  }
  if (
    hasPassive(attacker, 'forbidden_resonance') &&
    isMagic &&
    (target.statuses.marked > 0 || target.statuses.burn > 0)
  ) {
    raw *= 1.25;
    tags.push('✦ RESONANCE +25%');
  }
  if (isGuardedByRose(units, target)) {
    raw *= 0.85;
    tags.push('🛡 ROSE BULWARK -15%');
  }

  // Facing matters for single-target physical attacks: 1 is head-on, -1 is straight from behind.
  if (!isMagic && !skill.aoe) {
    const toAttackerX = attacker.gx - target.gx;
    const toAttackerZ = attacker.gz - target.gz;
    const length = Math.hypot(toAttackerX, toAttackerZ) || 1;
    const facing = (toAttackerX * target.dir.x + toAttackerZ * target.dir.z) / length;
    if (facing < -0.35) {
      raw *= 1.3;
      critChance += 15;
      tags.push('✦ BACKSTAB +30%');
    } else if (facing <= 0.35) {
      raw *= 1.15;
      critChance += 6;
      tags.push('✦ FLANK +15%');
    }
  }

  if (target.statuses.marked > 0) {
    raw *= 1.25;
    tags.push('MARKED +25%');
  }
  if (target.statuses.aegis > 0) {
    raw *= 0.75;
    tags.push('AEGIS -25%');
  }
  if (skill.inflict === 'marked') tags.push('INFLICTS MARK');
  if (skill.inflict === 'burn') tags.push('INFLICTS BURN');
  if (skill.knockback) tags.push('KNOCKBACK');
  if (skill.delayCt) tags.push('DELAY TURN');

  return {
    isHeal: false,
    amount: Math.max(4, Math.round(raw)),
    critChance: Math.min(95, Math.max(5, Math.round(critChance))),
    tags,
  };
}

function heal(unit, amount, source, buff = null) {
  const before = unit.hp;
  unit.hp = Math.min(unit.stats.maxHp, unit.hp + amount);
  return { type: 'heal', unit, amount: unit.hp - before, hp: unit.hp, source, buff };
}

function damage(unit, amount, { crit = false, tags = [], source = 'skill' } = {}) {
  unit.hp = Math.max(0, unit.hp - amount);
  if (unit.hp === 0) unit.alive = false;
  return { type: 'damage', unit, amount, hp: unit.hp, crit, tags, killed: !unit.alive, source };
}

/**
 * Pays for and applies a skill aimed at (gx, gz). Returns { events, exp }.
 * Targets are fixed before the first hit, so a unit knocked into another affected tile is never hit twice.
 */
export function resolveSkill({ grid, units, attacker, skill, gx, gz, rng = Math.random }) {
  const events = [];
  let exp = 0;
  const targets = getSkillTargets(units, attacker, skill, gx, gz);
  attacker.mp = Math.max(0, attacker.mp - skill.mpCost);
  attacker.acted = true;

  if (skill.allySplashHeal) {
    for (const [dx, dz] of ORTHOGONAL) {
      const ally = getUnitAt(units, attacker.gx + dx, attacker.gz + dz);
      if (ally && ally.team === attacker.team && ally.hp < ally.stats.maxHp) {
        events.push(heal(ally, skill.allySplashHeal, 'splash'));
      }
    }
  }
  if (skill.selfBuff === 'aegis') {
    attacker.statuses.aegis = 2;
    events.push({ type: 'buff', unit: attacker, status: 'aegis' });
  }

  for (const { unit: target, isSplash } of targets) {
    const outcome = computeCombatOutcome(grid, units, attacker, skill, target, { isSplash });
    if (outcome.isHeal) {
      if (skill.cleanse) {
        target.statuses.burn = 0;
        target.statuses.marked = 0;
      }
      if (skill.grantBuff === 'aegis') target.statuses.aegis = 2;
      const event = heal(target, outcome.amount, 'skill', skill.grantBuff || null);
      if (hasPassive(attacker, 'lantern_grace')) {
        event.mp = LANTERN_MP;
        target.mp = Math.min(target.stats.maxMp, target.mp + LANTERN_MP);
      }
      events.push(event);
      exp = Math.max(exp, 26);
      continue;
    }

    const crit = rng() * 100 < outcome.critChance;
    const amount = crit ? Math.round(outcome.amount * CRIT_MULT) : outcome.amount;
    const event = damage(target, amount, { crit, tags: outcome.tags });
    events.push(event);
    exp += event.killed ? 48 : 24;
    if (crit && hasPassive(attacker, 'corsair_gambit')) {
      attacker.mp = Math.min(attacker.stats.maxMp, attacker.mp + GAMBIT_MP);
      attacker.ct = Math.min(TURN_CT - 5, attacker.ct + GAMBIT_CT);
      events.push({
        type: 'passive',
        unit: attacker,
        tag: '✦ CORSAIR GAMBIT',
        text: `+${GAMBIT_MP} MP · +${GAMBIT_CT} CT`,
      });
    }

    if (skill.inflict === 'marked') target.statuses.marked = 2;
    else target.statuses.marked = 0; // a mark is spent by the next hit
    if (skill.inflict === 'burn') target.statuses.burn = 2;
    if (skill.delayCt) target.ct = Math.max(0, target.ct - skill.delayCt);

    if (skill.knockback && target.alive) {
      const from = { gx: target.gx, gz: target.gz };
      const to = {
        gx: target.gx + Math.sign(target.gx - attacker.gx),
        gz: target.gz + Math.sign(target.gz - attacker.gz),
      };
      const open = grid.isWalkable(to.gx, to.gz) && !getUnitAt(units, to.gx, to.gz);
      if (open && grid.getCell(to.gx, to.gz).h <= grid.getCell(from.gx, from.gz).h + 1) {
        Object.assign(target, to);
        events.push({ type: 'knockback', unit: target, from, to });
      }
    }
  }
  return { events, exp: Math.min(MAX_ACTION_EXP, exp) };
}

export function getUsableSkills(unit) {
  return [...unit.skills, unit.basicSkill].map((id) => SKILLS[id]).filter((s) => s && unit.mp >= s.mpCost);
}
