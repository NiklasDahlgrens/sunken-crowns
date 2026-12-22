// Roaming townsfolk and companion banter for the walkable cities.
//
// TOWNSFOLK[cityId] = [{
//   id,            unique across all cities (stored in the save when the player first talks to them)
//   name, role,    shown on the label above their head
//   spriteKey,     key of an illustrated sprite in src/sprites.js
//   speed,         walking speed in stage % per second (4 to 8 looks natural)
//   route,         [{ x, y, wait? }] waypoints in stage % that they stroll between, in order, forever
//   lines,         [{ text, when?(campaign) }]; the lines whose `when` passes are cycled through on each chat
// }]
//
// COMPANION_BANTER = [{
//   id, speakerId, a hero that must be walking with Tala for the line to play
//   cityId?,       only in this city (omit for any city)
//   text, when?(campaign)
// }]

export const TOWNSFOLK = {
  banaue_aerie: [
    {
      id: 'tf_sample',
      name: 'Traveler',
      role: 'Villager',
      spriteKey: 'enemy_archer',
      speed: 5,
      route: [{ x: 36, y: 76, wait: 2 }, { x: 52, y: 66 }, { x: 60, y: 60, wait: 3 }],
      lines: [{ text: 'The wind-bells are loud today.' }],
    },
  ],
};

export const COMPANION_BANTER = [];

/** Every line a townsperson can say right now. */
export function getTownsfolkLines(person, campaign) {
  return person.lines.filter((l) => !l.when || l.when(campaign)).map((l) => l.text);
}

export function getAllTownsfolk() {
  return Object.values(TOWNSFOLK).flat();
}
