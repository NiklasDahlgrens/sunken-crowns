// The painted banners that announce a special ability, and who has one.
const PAINTED = new Set(['tala', 'vaan', 'kaelen', 'astrid', 'lucian', 'elowen', 'corvus', 'alaric']);

export const getCutInUrl = (spriteKey) => `./assets/cutin_${spriteKey}.jpg`;

/** Special abilities cost MP; plain attacks play without a banner. */
export const hasCutIn = (unit, skill) => skill.mpCost > 0 && PAINTED.has(unit.spriteKey);

const loaded = new Map();

/** Fetches the banners of these units ahead of their first use. They are about 1 MB each, so only who fights. */
export function preloadCutIns(units) {
  for (const { spriteKey } of units) {
    if (!PAINTED.has(spriteKey) || loaded.has(spriteKey)) continue;
    const image = new Image();
    image.src = getCutInUrl(spriteKey);
    loaded.set(spriteKey, image);
  }
}
