// How strong the heroes of a tale are: the same for every player. The numbers come from the campaign's own rules, asked of a
// campaign that nobody plays, so items and growth mean the same here and there.

import { CampaignState } from '../state.js';
import { REGION_LEVELS, TELLERS_KIT } from '../data/voyage/tellersKit.js';

const known = new Map(); // 'tala/0' -> stats; they never change while the game runs

export const getTellersLevel = (region) => REGION_LEVELS[region];

export function getTellersEquip(heroId, region) {
  const [weapon, armor, accessory] = TELLERS_KIT[heroId][region];
  return { weapon, armor, accessory };
}

/** What `getHeroComputedStats` returns for a hero of the tale. Nothing of the real campaign counts. */
export function computeTellersStats(heroId, region) {
  const key = `${heroId}/${region}`;
  if (!known.has(key)) {
    const nobodys = new CampaignState();
    nobodys.persist = false;
    Object.assign(nobodys.heroes[heroId], { level: getTellersLevel(region), equip: getTellersEquip(heroId, region) });
    known.set(key, nobodys.getHeroComputedStats(heroId));
  }
  return known.get(key);
}
