// The painted banners that announce a special ability, and who has one.
import { voice } from './voice.js';

const PAINTED = new Set(['tala', 'vaan', 'kaelen', 'astrid', 'lucian', 'elowen', 'corvus', 'dorian', 'alaric']);

export const getCutInUrl = (spriteKey) => `./assets/cutin_${spriteKey}.jpg`;

/** Special abilities cost MP; plain attacks play without a banner. */
export const hasCutIn = (unit, skill) => skill.mpCost > 0 && PAINTED.has(unit.spriteKey);

const loaded = new Map();

/** Fetches the banners and voice clips of these units ahead of their first use. */
export function preloadCutIns(units) {
  const voiceIds = [];
  for (const unit of units) {
    for (const skillId of unit.skills || []) {
      voiceIds.push(`cutin_${skillId}`, `cutin_${skillId}_v2`, `cutin_${skillId}_v3`);
    }
    if (!PAINTED.has(unit.spriteKey) || loaded.has(unit.spriteKey)) continue;
    const image = new Image();
    image.src = getCutInUrl(unit.spriteKey);
    loaded.set(unit.spriteKey, image);
  }
  voice.preload(voiceIds);
}
