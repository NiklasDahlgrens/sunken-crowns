// Optional battles posted on the bounty boards of each city.
//
// A bounty carries the same battle fields as a story chapter (map, enemies, dialogue), so both run through
// SunkenCrownsGame.startEncounter(). Differences from a chapter:
//   - `deploySpots` lists free tiles instead of fixed hero positions; the player picks the party.
//   - `rewards` are paid on the first clear, `repeatRewards` on every later clear.
//   - after the first clear a veteran contract opens: enemies gain VETERAN_LEVELS levels, and the first veteran
//     clear pays VETERAN_REWARD_MULT times the first-clear gold, shards and reputation.

import { CHAPTERS } from './chapters.js';

export const VETERAN_LEVELS = 3;
export const VETERAN_REWARD_MULT = 1.6;

export const BOUNTIES = [
  {
    id: 'bty_bridge_remnants',
    cityId: 'banaue_aerie',
    code: 'BOUNTY',
    title: 'Remnants at the Bridge',
    subtitle: 'South Arch Bridge',
    summary: 'Varo’s stragglers are regrouping by the South Arch Bridge.',
    objective: 'Drive off the Imperial stragglers',
    stars: 1,
    level: 2,
    map: CHAPTERS[0].map,
    deploySpots: [{ gx: 3, gz: 5 }, { gx: 4, gz: 6 }, { gx: 5, gz: 4 }, { gx: 2, gz: 5 }],
    enemies: [
      { archetype: 'crimson_lancer', gx: 4, gz: 1, level: 1 },
      { archetype: 'imperial_archer', gx: 6, gz: 1, level: 1 },
    ],
    introDialogue: [],
    victoryDialogue: [],
    rewards: { gold: 120, shards: 1, rep: 20, items: [], card: null },
    repeatRewards: { gold: 45, shards: 0, rep: 5 },
    isUnlocked: (camp) => camp.completedChapters.includes(1),
    lockText: 'Clear Chapter I first.',
  },
];

export function getBounty(bountyId) {
  return BOUNTIES.find((b) => b.id === bountyId) || null;
}

export function getCityBounties(cityId) {
  return BOUNTIES.filter((b) => b.cityId === cityId);
}
