// Enemy turn planner. Pure: it reads the battle and returns a plan, the game carries it out.

import {
  computeCombatOutcome,
  computeReachable,
  computeSkillTiles,
  getSkillTargets,
  getUsableSkills,
  parseTileKey,
} from './rules.js';

const manhattan = (a, b) => Math.abs(a.gx - b.gx) + Math.abs(a.gz - b.gz);

/** Returns { path, skill, tx, tz }, { path } for a plain advance, or null to stay put. */
export function planEnemyTurn({ grid, units, unit }) {
  const foes = units.filter((u) => u.alive && u.team !== unit.team);
  if (foes.length === 0) return null;
  const reachable = computeReachable(grid, units, unit);
  const stops = [[{ gx: unit.gx, gz: unit.gz }], ...reachable.values()];

  let best = null;
  let bestScore = -Infinity;
  for (const path of stops) {
    const { gx, gz } = path[path.length - 1];
    const ghost = { ...unit, gx, gz, tilesMovedThisTurn: path.length - 1 };
    const height = grid.getCell(gx, gz)?.h || 0;
    for (const skill of getUsableSkills(unit)) {
      for (const key of computeSkillTiles(grid, ghost, skill)) {
        const [tx, tz] = parseTileKey(key);
        let total = 0;
        let kills = 0;
        for (const { unit: target, isSplash } of getSkillTargets(units, ghost, skill, tx, tz)) {
          if (target.team === unit.team) continue;
          const { amount } = computeCombatOutcome(grid, units, ghost, skill, target, { isSplash });
          total += amount;
          if (amount >= target.hp) kills += 1;
        }
        if (total === 0) continue;
        const score = total + kills * 45 + height * 4 + (skill.mpCost > 0 ? 8 : 0);
        if (score > bestScore) {
          bestScore = score;
          best = { path, skill, tx, tz };
        }
      }
    }
  }
  if (best) return best;

  // Nobody in reach: close in on the nearest foe.
  const target = foes.sort((a, b) => manhattan(a, unit) - manhattan(b, unit))[0];
  let advance = null;
  let closest = manhattan(target, unit);
  for (const path of reachable.values()) {
    const distance = manhattan(path[path.length - 1], target);
    if (distance < closest) {
      closest = distance;
      advance = path;
    }
  }
  return advance ? { path: advance } : null;
}
