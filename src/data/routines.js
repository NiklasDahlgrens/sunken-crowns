import { HOURS } from './townHours.js';

// How people live with the hours. Anybody of data/townsfolk.js, and any of the `workers`, `children` and `flocks` of a
// town scene, may have
//
//   hours,  { morning, day, evening, night }  what is different then, all optional:
//             nothing said   as always
//             null           not in the streets: asleep, at home, or still on the way
//             { ... }        the same person with other fields: { route }, { lines }, { x, y, job }, { speed } …
//
// So who only comes at night has `hours: { morning: null, day: null, evening: null }`. Whoever gives quests, trades or
// plays cards is a spot of the city in worldData.js and always there: no hour takes anything away from the player.

/** Who somebody is at an hour, or null for whoever is not in the streets then. */
export function atHour(person, hour) {
  const change = person.hours?.[hour];
  if (change === null) return null;
  return change ? { ...person, ...change } : person;
}

/** Everybody of a list who is in the streets at an hour, as they are then. */
export const whoIsOut = (people = [], hour) => people.map((person) => atHour(person, hour)).filter(Boolean);

/** The hours at which somebody can be met. */
export const getHoursOut = (person) => HOURS.filter((hour) => atHour(person, hour));

// Often used.
export const HOME_AT_NIGHT = { night: null };
export const ONLY_AT_NIGHT = { morning: null, day: null, evening: null };
