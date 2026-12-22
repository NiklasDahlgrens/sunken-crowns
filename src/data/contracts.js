// Optional battles posted on the bounty boards of each city.
//
// A contract carries the same battle fields as a story chapter (map, enemies, dialogue), so both run through
// SunkenCrownsGame.startEncounter(). Differences from a chapter:
//   - `deploySpots` lists free tiles instead of fixed hero positions; the player picks the party.
//   - `level` is the hero level the battle is made for, shown on the board together with the `stars`.
//   - `rewards` are paid on the first clear, `repeatRewards` on every later clear.
//   - after the first clear a veteran contract opens: enemies gain VETERAN_LEVELS levels, and the first veteran
//     clear pays VETERAN_REWARD_MULT times the first-clear gold, shards and reputation.
//
// Only heroes who are sure to have joined by the time `isUnlocked` holds may speak in a contract.

import { BATTLE_MAPS } from './battleMaps.js';
import { CHAPTERS } from './chapters.js';
import { ENEMY_ARCHETYPES } from './roster.js';

export const VETERAN_LEVELS = 3;
export const VETERAN_REWARD_MULT = 1.6;

const FRIENDS = {
  tala: { speaker: 'Tala', title: 'Sky-Falconer · Star-Blade' },
  kaelen: { speaker: 'Kaelen Vance', title: 'Sky-Corsair · Trigger-Blade' },
  astrid: { speaker: 'Astrid', title: 'Rose-Crest Paladin' },
  lucian: { speaker: 'Lucian', title: 'Rogue Sky-Dragoon' },
  elowen: { speaker: 'Elowen', title: 'Sanctuary White Mage' },
  corvus: { speaker: 'Corvus', title: 'High Black Mage' },
  elder: { speaker: 'Elder Mateo', title: 'Aerie Keeper' },
};

const friend = (spriteKey, line) => ({ ...FRIENDS[spriteKey], spriteKey, side: 'left', line });

function foe(archetype, line) {
  const { name, role, spriteKey } = ENEMY_ARCHETYPES[archetype];
  return { speaker: name, title: role, spriteKey, side: 'right', line };
}

export const CONTRACTS = [
  // === BANAUE AERIE ===
  {
    id: 'ctr_bridge_remnants',
    cityId: 'banaue_aerie',
    code: 'CONTRACT',
    title: 'Remnants at the Bridge',
    subtitle: 'South Arch Bridge',
    summary:
      'Varo’s stragglers are regrouping by the South Arch Bridge, and one of them has already slipped across.',
    objective: 'Drive off every Imperial straggler',
    stars: 1,
    level: 2,
    map: CHAPTERS[0].map,
    deploySpots: [{ gx: 3, gz: 5 }, { gx: 4, gz: 6 }, { gx: 3, gz: 6 }, { gx: 2, gz: 6 }],
    enemies: [
      { archetype: 'crimson_lancer', gx: 7, gz: 4, level: 2, hold: 4 },
      { archetype: 'crimson_lancer', gx: 5, gz: 2, level: 2 },
      { archetype: 'crimson_lancer', gx: 2, gz: 2, level: 2 },
      { archetype: 'imperial_archer', gx: 7, gz: 1, level: 2 },
      { archetype: 'imperial_archer', gx: 4, gz: 0, level: 2, hold: 5 },
    ],
    introDialogue: [
      foe('crimson_lancer', 'Captain or not, we were told to hold this bridge! …Were we told anything else?'),
      friend('astrid', 'Varo is beaten. Lay down your spears, and I will see that you get home.'),
      foe('crimson_lancer', 'Home is a long walk without pay, my lady.'),
      friend('kaelen', 'One of them is sitting on our shrine, boss. The nerve.'),
      friend('tala', 'Then the shrine first, and the stairs after. Haribon will keep an eye on the archers.'),
    ],
    victoryDialogue: [
      friend('astrid', 'Boys with borrowed spears. I gave them bread and pointed them toward home.'),
      friend('kaelen', '…That was my bread.'),
      friend('tala', 'Then supper is on me. Listen! The wind-bells are ringing again.'),
    ],
    rewards: { gold: 120, shards: 1, rep: 20, items: [], card: null },
    repeatRewards: { gold: 45, shards: 0, rep: 5 },
    isUnlocked: (camp) => camp.completedChapters.includes(1),
    lockText: 'Clear Chapter I first.',
  },
  {
    id: 'ctr_terrace_poachers',
    cityId: 'banaue_aerie',
    code: 'CONTRACT',
    title: 'Eagles for Sale',
    subtitle: 'Upper Rice Terraces',
    summary: 'Poachers are setting nets along the haribon’s nesting cliffs.',
    objective: 'Drive every poacher off the terraces',
    stars: 1,
    level: 2,
    map: BATTLE_MAPS.terrace_fields,
    deploySpots: [{ gx: 3, gz: 7 }, { gx: 5, gz: 8 }, { gx: 2, gz: 7 }, { gx: 6, gz: 8 }],
    enemies: [
      { archetype: 'sky_poacher', gx: 7, gz: 4, level: 2 },
      { archetype: 'sky_poacher', gx: 2, gz: 2, level: 2, hold: 5 },
      { archetype: 'sky_poacher', gx: 7, gz: 0, level: 2, hold: 5 },
    ],
    introDialogue: [
      friend('elder', 'Three nets on the nesting cliffs, Tala. And the young ones have only just learned to fly.'),
      foe('sky_poacher', 'Nothing personal, girl. One haribon feather buys a month of suppers in Port Solis.'),
      friend('tala', 'Haribon is right above you. Would you like to name that price again?'),
      foe('sky_poacher', 'Up on the ledges! Put a ribbon on the big one, and everybody aim for the ribbon!'),
    ],
    victoryDialogue: [
      foe('sky_poacher', 'Take the nets. They were heavy, anyway.'),
      friend('tala', 'It’s good rope. The village children have been asking for a swing.'),
      friend('elder', 'Look up, child. The whole nest has come out to thank you.'),
    ],
    rewards: { gold: 140, shards: 1, rep: 25, items: [], card: 'sky_poacher' },
    repeatRewards: { gold: 45, shards: 0, rep: 6 },
    isUnlocked: (camp) => camp.completedChapters.includes(1) || camp.world.reputation >= 30,
    lockText: 'Clear Chapter I or earn 30 Reputation.',
  },

  // === PORT SOLIS ===
  {
    id: 'ctr_dock_smugglers',
    cityId: 'port_solis',
    code: 'CONTRACT',
    title: 'Cargo Without Papers',
    subtitle: 'Sky-Dock Nine',
    summary: 'Reavers are unloading stolen Synod powder in broad daylight, and there is not one signature on it.',
    objective: 'Defeat every smuggler on the dock',
    stars: 2,
    level: 3,
    map: BATTLE_MAPS.sky_dock,
    deploySpots: [{ gx: 4, gz: 7 }, { gx: 3, gz: 8 }, { gx: 5, gz: 8 }, { gx: 4, gz: 8 }],
    enemies: [
      { archetype: 'dock_reaver', gx: 3, gz: 3, level: 3 },
      { archetype: 'dock_reaver', gx: 8, gz: 2, level: 3 },
      { archetype: 'dock_reaver', gx: 5, gz: 1, level: 3 },
      { archetype: 'sky_poacher', gx: 4, gz: 0, level: 3, hold: 5 },
      { archetype: 'sky_poacher', gx: 9, gz: 1, level: 3 },
    ],
    introDialogue: [
      foe('dock_reaver', 'Crate forty-one, crate forty-two… Oi! This dock is closed for inventory.'),
      friend('kaelen', 'That’s Synod blasting powder, and nobody has signed for it. Shame on you, lads.'),
      foe('dock_reaver', 'You, Vance? You of all people want to see papers?'),
      friend('kaelen', 'I’m a reformed man. Since Tuesday.'),
      friend('astrid', 'They like a running start and an unguarded back. Stay close, and give them neither.'),
    ],
    victoryDialogue: [
      friend('astrid', 'Forty-two crates, all accounted for. The harbor master wept a little.'),
      friend('kaelen', 'Forty-one. The last one held a very fine repeater, and we have grown close.'),
      friend('tala', 'There was a card on it. “For Captain Reyna, with love.” Who is Reyna?'),
      friend('kaelen', 'Trouble, boss. Mostly the good kind.'),
    ],
    rewards: { gold: 190, shards: 1, rep: 35, items: ['smugglers_repeater'], card: 'dock_reaver' },
    repeatRewards: { gold: 65, shards: 0, rep: 9 },
    isUnlocked: (camp) => camp.completedChapters.includes(1),
    lockText: 'Clear Chapter I first.',
  },
  {
    id: 'ctr_reyna',
    cityId: 'port_solis',
    code: 'CONTRACT',
    title: 'The Corsair’s Encore',
    subtitle: 'Sky-Dock Nine',
    summary: 'Captain Reyna has posted a contract on herself, and dares you to collect it.',
    objective: 'Defeat Captain Reyna and her crew',
    stars: 3,
    level: 5,
    map: BATTLE_MAPS.sky_dock,
    deploySpots: [{ gx: 4, gz: 7 }, { gx: 6, gz: 7 }, { gx: 3, gz: 8 }, { gx: 5, gz: 8 }, { gx: 4, gz: 8 }],
    enemies: [
      { archetype: 'captain_reyna', gx: 5, gz: 1, level: 7 },
      { archetype: 'dock_reaver', gx: 3, gz: 3, level: 5 },
      { archetype: 'dock_reaver', gx: 8, gz: 3, level: 5 },
      { archetype: 'dock_reaver', gx: 7, gz: 2, level: 5 },
      { archetype: 'sky_poacher', gx: 4, gz: 0, level: 5, hold: 5 },
      { archetype: 'sky_poacher', gx: 9, gz: 1, level: 5 },
    ],
    introDialogue: [
      foe('captain_reyna', 'You came! I wrote that contract myself, you know. Was “dazzling” too much?'),
      friend('kaelen', 'Reyna. You still owe me a hat.'),
      foe('captain_reyna', 'And you owe me an apology, for letting that peacock Brass call himself a corsair.'),
      friend('tala', 'Is this a fight, or a reunion?'),
      foe('captain_reyna', 'The good ones are always both, sweet Falconer. Crew! Places!'),
    ],
    victoryDialogue: [
      foe('captain_reyna', 'Bravo! You sank my ship, Falconer, and I have never been so well entertained.'),
      foe('captain_reyna', 'Here, my best coat. You will want it the next time you have to leave by a window.'),
      friend('kaelen', 'And my hat?'),
      foe('captain_reyna', 'Win it back at the card table, darling. I’ll be the one smiling.'),
    ],
    rewards: { gold: 320, shards: 2, rep: 55, items: ['haribon_windcoat'], card: 'captain_reyna' },
    repeatRewards: { gold: 105, shards: 0, rep: 14 },
    isUnlocked: (camp) => camp.isContractCleared('ctr_dock_smugglers') && camp.completedChapters.includes(2),
    lockText: 'Clear Cargo Without Papers and Chapter II.',
  },

  // === WATCHTOWER OUTPOST ===
  {
    id: 'ctr_canyon_reavers',
    cityId: 'watchtower_outpost',
    code: 'CONTRACT',
    title: 'Red Gorge Toll',
    subtitle: 'Red Gorge',
    summary:
      'Reavers charge a toll on the only road through the gorge, and it goes up whenever somebody complains.',
    objective: 'Defeat everyone who guards the toll gate',
    stars: 2,
    level: 4,
    map: BATTLE_MAPS.red_gorge,
    deploySpots: [{ gx: 3, gz: 7 }, { gx: 5, gz: 8 }, { gx: 6, gz: 8 }, { gx: 2, gz: 8 }],
    enemies: [
      { archetype: 'storm_halberdier', gx: 4, gz: 3, level: 6, hold: 4 },
      { archetype: 'storm_halberdier', gx: 8, gz: 3, level: 6 },
      { archetype: 'dock_reaver', gx: 7, gz: 4, level: 5 },
      { archetype: 'dock_reaver', gx: 3, gz: 1, level: 5 },
      { archetype: 'sky_poacher', gx: 2, gz: 3, level: 5, hold: 5 },
      { archetype: 'sky_poacher', gx: 8, gz: 1, level: 5 },
    ],
    introDialogue: [
      foe('dock_reaver', 'Ten gold a head, and twenty for the lantern lady. We don’t get much light down here.'),
      friend('elowen', 'I would have left you a candle, if you had only asked.'),
      foe('storm_halberdier', 'Thirty, now. Warlord’s orders.'),
      friend('lucian', 'Mind that halberd. It runs through two as easily as one, so nobody stands behind me.'),
      friend('tala', 'Then we split up. Half of us through the gate, half over the bank. And nobody pays.'),
    ],
    victoryDialogue: [
      friend('lucian', 'Seed money and wedding rings. They have been robbing farmers.'),
      friend('elowen', 'Then we have a great many doors to knock on before supper.'),
      friend('tala', 'These orders carry a seal, a thunderbolt over a mountain. Whose is it?'),
      friend('lucian', 'Hadrik’s. And here I was, hoping that storm had passed.'),
    ],
    rewards: { gold: 230, shards: 1, rep: 40, items: [], card: null },
    repeatRewards: { gold: 75, shards: 0, rep: 10 },
    isUnlocked: (camp) => camp.completedChapters.includes(2),
    lockText: 'Clear Chapter II first.',
  },
  {
    id: 'ctr_hadrik',
    cityId: 'watchtower_outpost',
    code: 'CONTRACT',
    title: 'The Storm of Red Gorge',
    subtitle: 'Red Gorge',
    summary: 'Warlord Hadrik wants the watchtower, and has brought his own thunder.',
    objective: 'Defeat Warlord Hadrik and his vanguard',
    stars: 3,
    level: 6,
    map: BATTLE_MAPS.red_gorge,
    deploySpots: [{ gx: 3, gz: 7 }, { gx: 5, gz: 7 }, { gx: 5, gz: 8 }, { gx: 3, gz: 8 }, { gx: 2, gz: 8 }],
    enemies: [
      { archetype: 'warlord_hadrik', gx: 4, gz: 2, level: 8 },
      { archetype: 'storm_halberdier', gx: 4, gz: 4, level: 7, hold: 3 },
      { archetype: 'storm_halberdier', gx: 8, gz: 4, level: 7 },
      { archetype: 'storm_halberdier', gx: 3, gz: 2, level: 7 },
      { archetype: 'dock_reaver', gx: 7, gz: 1, level: 7 },
      { archetype: 'dock_reaver', gx: 3, gz: 0, level: 7 },
      { archetype: 'sky_poacher', gx: 2, gz: 3, level: 7, hold: 5 },
    ],
    introDialogue: [
      foe('warlord_hadrik', 'So this is the little eagle who broke my toll gate. I expected somebody taller.'),
      friend('tala', 'People often do. Then they look up.'),
      friend('lucian', 'He taught half of the Dragoons to hold a lance. The other half, he threw off a cliff.'),
      foe('warlord_hadrik', 'And the good ones flew! Come, exile. Show me what the wind has taught you since.'),
      friend('astrid', 'Spread out! His thunder strikes everyone who stands too close to the blow.'),
    ],
    victoryDialogue: [
      foe('warlord_hadrik', 'Ha! Beaten with steel, in my own gorge, in perfectly good weather!'),
      friend('lucian', 'You are not angry?'),
      foe('warlord_hadrik', 'I was bored, boy! Take my lance. It sings before the rain, so always pack a cloak.'),
      friend('tala', 'If it’s a worthy opponent you want, do you play cards?'),
    ],
    rewards: { gold: 360, shards: 2, rep: 60, items: ['stormpiercer_lance'], card: 'warlord_hadrik' },
    repeatRewards: { gold: 120, shards: 0, rep: 15 },
    isUnlocked: (camp) => camp.isContractCleared('ctr_canyon_reavers'),
    lockText: 'Clear Red Gorge Toll first.',
  },

  // === OBSERVATORY QUARTER ===
  {
    id: 'ctr_synod_vigil',
    cityId: 'observatory_quarter',
    code: 'CONTRACT',
    title: 'The Long Vigil',
    subtitle: 'Orrery Court',
    summary: 'Synod acolytes keep a forbidden vigil around the great orrery, and its planets have begun to slow.',
    objective: 'Scatter the whole vigil',
    stars: 3,
    level: 6,
    map: BATTLE_MAPS.orrery_court,
    deploySpots: [{ gx: 4, gz: 7 }, { gx: 6, gz: 7 }, { gx: 4, gz: 8 }, { gx: 6, gz: 8 }, { gx: 3, gz: 8 }],
    enemies: [
      { archetype: 'imperial_mage', gx: 3, gz: 3, level: 8 },
      { archetype: 'imperial_mage', gx: 7, gz: 3, level: 8 },
      { archetype: 'imperial_mage', gx: 5, gz: 1, level: 8 },
      { archetype: 'mist_arcanist', gx: 1, gz: 3, level: 8 },
      { archetype: 'mist_arcanist', gx: 9, gz: 3, level: 8 },
      { archetype: 'synod_acolyte', gx: 4, gz: 1, level: 8 },
      { archetype: 'synod_acolyte', gx: 6, gz: 1, level: 8 },
    ],
    introDialogue: [
      foe('synod_acolyte', 'Hush. One more prayer, and the orrery rests. One more night, and so does the world.'),
      friend('elowen', 'But that is an evening prayer. We sing it to end the day, not to keep it from coming.'),
      foe('synod_acolyte', 'The Magister says that the days have been unkind.'),
      friend('elowen', 'They will mend each other as long as we let them. Reach the healers first, and gently.'),
      friend('tala', 'Around the pool, then, from both sides at once!'),
    ],
    victoryDialogue: [
      foe('synod_acolyte', 'My candle went out by itself. How odd. I feel… rather awake.'),
      friend('elowen', 'Go home and sleep, little brother. That is what the night is for.'),
      friend('kaelen', 'Boss? The big brass thing just ticked. Backward.'),
    ],
    rewards: { gold: 330, shards: 2, rep: 55, items: [], card: null },
    repeatRewards: { gold: 110, shards: 0, rep: 14 },
    isUnlocked: (camp) => camp.completedChapters.includes(2),
    lockText: 'Clear Chapter II first.',
  },
  {
    id: 'ctr_endless_night',
    cityId: 'observatory_quarter',
    code: 'CONTRACT',
    title: 'The Endless Night',
    subtitle: 'Orrery Court',
    summary: 'Magister Orsolo has stopped the great orrery at midnight, and will not let it turn again.',
    objective: 'Defeat Magister Orsolo and his night watch',
    stars: 4,
    level: 8,
    map: BATTLE_MAPS.orrery_court,
    deploySpots: [{ gx: 4, gz: 7 }, { gx: 6, gz: 7 }, { gx: 4, gz: 8 }, { gx: 6, gz: 8 }, { gx: 3, gz: 8 }],
    enemies: [
      { archetype: 'magister_orsolo', gx: 5, gz: 1, level: 10 },
      { archetype: 'crimson_lancer', gx: 3, gz: 4, level: 10 },
      { archetype: 'crimson_lancer', gx: 7, gz: 4, level: 10 },
      { archetype: 'imperial_mage', gx: 5, gz: 2, level: 10 },
      { archetype: 'mist_arcanist', gx: 1, gz: 3, level: 10 },
      { archetype: 'mist_arcanist', gx: 9, gz: 3, level: 10 },
      { archetype: 'synod_acolyte', gx: 3, gz: 1, level: 10 },
      { archetype: 'synod_acolyte', gx: 7, gz: 1, level: 10 },
    ],
    introDialogue: [
      foe('magister_orsolo', 'Quiet, please. It is midnight. Nobody was ever let down by a day that never came.'),
      friend('corvus', 'You taught me to read this sky, Magister. You never taught me to stop it.'),
      foe('magister_orsolo', 'You left, Corvus. The stars stayed. Why should I let them set?'),
      friend('tala', 'Because Banaue is waiting for the morning, sir. And so is my eagle.'),
      friend('corvus', 'If his clock strikes for one of us, that one falls behind. The rest must cover the gap!'),
    ],
    victoryDialogue: [
      foe('magister_orsolo', 'It turns… Oh, look. I had forgotten the color of four in the morning.'),
      friend('corvus', 'You used to wake us for it. Every student in a blanket, out on this very terrace.'),
      foe('magister_orsolo', 'So I did. Take my watch, boy. It runs a little fast, just as you always have.'),
      friend('tala', 'Stay up with us, Magister. It’s almost dawn.'),
    ],
    rewards: { gold: 480, shards: 3, rep: 75, items: ['chrono_pocketwatch'], card: null },
    repeatRewards: { gold: 160, shards: 0, rep: 19 },
    isUnlocked: (camp) => camp.completedChapters.includes(3),
    lockText: 'Clear Chapter III first.',
  },

  // === MIST-HOLLOW SHRINE ===
  {
    id: 'ctr_mist_causeway',
    cityId: 'mist_hollow',
    code: 'CONTRACT',
    title: 'Lanterns on the Causeway',
    subtitle: 'Mist Causeway',
    summary:
      'Something drowned is lighting lanterns along the old causeway. Nobody who followed them came back dry.',
    objective: 'Lay the whole drowned watch to rest',
    stars: 4,
    level: 8,
    map: BATTLE_MAPS.mist_causeway,
    deploySpots: [{ gx: 3, gz: 8 }, { gx: 4, gz: 8 }, { gx: 3, gz: 9 }, { gx: 5, gz: 8 }, { gx: 2, gz: 9 }],
    enemies: [
      { archetype: 'drowned_guard', gx: 4, gz: 5, level: 10, hold: 3 },
      { archetype: 'drowned_guard', gx: 1, gz: 5, level: 10 },
      { archetype: 'drowned_guard', gx: 6, gz: 5, level: 10 },
      { archetype: 'drowned_guard', gx: 3, gz: 3, level: 10 },
      { archetype: 'mist_arcanist', gx: 6, gz: 4, level: 10 },
      { archetype: 'mist_arcanist', gx: 2, gz: 1, level: 10 },
      { archetype: 'tide_sorceress', gx: 3, gz: 1, level: 10 },
      { archetype: 'tide_sorceress', gx: 5, gz: 0, level: 10 },
    ],
    introDialogue: [
      foe('drowned_guard', '…lantern nine… lit. Lantern ten… Make way. The queen walks tonight…'),
      friend('astrid', 'That is a guard’s call. He believes he is still on duty.'),
      friend('elowen', 'For three hundred years. Oh, let us relieve him.'),
      friend('tala', 'They drag at your legs, and the mist slows your step. Choose your stones before you cross.'),
    ],
    victoryDialogue: [
      foe('drowned_guard', '…is it morning? Then my watch is over. Good night, captain…'),
      friend('astrid', 'Good night, soldier. It was well kept.'),
      friend('kaelen', 'Nobody say anything for a minute. I’ve got mist in my eyes.'),
    ],
    rewards: { gold: 460, shards: 3, rep: 70, items: [], card: 'mist_arcanist_card' },
    repeatRewards: { gold: 155, shards: 0, rep: 18 },
    isUnlocked: (camp) => camp.completedChapters.includes(2),
    lockText: 'Clear Chapter II first.',
  },
  {
    id: 'ctr_lion_oath',
    cityId: 'mist_hollow',
    code: 'CONTRACT',
    title: 'The Last Lion',
    subtitle: 'Mist Causeway',
    summary: 'A knight has guarded the causeway for three hundred years. He will not step aside.',
    objective: 'Defeat Sir Aldric and the last of his lions',
    stars: 5,
    level: 9,
    map: BATTLE_MAPS.mist_causeway,
    deploySpots: [{ gx: 3, gz: 8 }, { gx: 4, gz: 8 }, { gx: 3, gz: 9 }, { gx: 5, gz: 8 }, { gx: 2, gz: 9 }],
    enemies: [
      { archetype: 'sir_aldric', gx: 3, gz: 1, level: 11 },
      { archetype: 'lion_templar', gx: 2, gz: 1, level: 11 },
      { archetype: 'lion_templar', gx: 4, gz: 1, level: 11 },
      { archetype: 'lion_templar', gx: 3, gz: 4, level: 11 },
      { archetype: 'lion_templar', gx: 4, gz: 4, level: 11 },
      { archetype: 'lion_templar', gx: 1, gz: 4, level: 11 },
      { archetype: 'mist_arcanist', gx: 6, gz: 4, level: 11 },
      { archetype: 'mist_arcanist', gx: 5, gz: 0, level: 11 },
    ],
    introDialogue: [
      foe('sir_aldric', 'Halt. I swore my queen that none would pass, and I have not sat down since.'),
      friend('astrid', 'Sir, your crown sank three hundred years ago. There is nobody left to hold you to it.'),
      foe('sir_aldric', 'I am left.'),
      friend('astrid', 'I won’t ask you to break it, then. Only to cross blades with one who knows its weight.'),
      friend('tala', 'Whoever stands beside those lions shares their shields. Draw them apart!'),
    ],
    victoryDialogue: [
      foe('sir_aldric', 'Fairly beaten, under her eyes. The oath is kept. Lady of the rose, may I sit down now?'),
      friend('astrid', 'You may, Sir Aldric. I will stand the rest of this watch.'),
      foe('sir_aldric', 'Then carry my claymore. It is warm today. It has not been warm for a very long while.'),
    ],
    rewards: { gold: 650, shards: 4, rep: 100, items: ['lionheart_claymore'], card: 'sir_aldric_card' },
    repeatRewards: { gold: 215, shards: 0, rep: 25 },
    isUnlocked: (camp) => camp.isContractCleared('ctr_mist_causeway') && camp.completedChapters.includes(3),
    lockText: 'Clear Lanterns on the Causeway and Chapter III.',
  },
];

export function getContract(contractId) {
  return CONTRACTS.find((contract) => contract.id === contractId) || null;
}

export function getCityContracts(cityId) {
  return CONTRACTS.filter((contract) => contract.cityId === cityId);
}
