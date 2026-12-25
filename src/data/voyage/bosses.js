// Who waits at the end of each region of The Endless Sky. Each is a foe of the campaign in a `guise` with one trick of its own, and
// the dialogue says aloud what answers it. The tricks themselves live in src/battle/tale.js. `lastPhase` is told only at the hardest
// wind, The Real Ending.

export const REYNA = {
  archetype: 'captain_reyna', level: 8, field: 'corsair_docks', music: 'boss',
  title: { code: 'THE SHALLOW SKY', title: 'Captain Reyna, Who Tells It Differently', subtitle: 'Two witnesses would settle it' },
  company: ['dock_reaver', 'imperial_archer'],
  guise: {
    name: 'Captain Reyna', role: 'The Other Storyteller', hpScale: 1.3, skills: ['broadside', 'parting_shot'],
    phases: [
      { hpBelow: 0.66, trick: 'take_back', name: 'That Is Not How It Went', line: 'No, no, no. You missed. I remember it distinctly.', stats: { spd: 1 } },
      { hpBelow: 0.33, trick: 'take_back', name: 'And Then My Crew Arrived', line: 'And THEN, and this is my favorite part, my crew arrived.', stats: { atk: 3 }, summon: [{ archetype: 'sky_poacher', gx: 8, gz: 5, level: 7 }] },
    ],
  },
  lastPhase: { hpBelow: 0.2, trick: 'take_back', witnesses: 3, name: 'The Real Ending', line: 'You have only heard it the way she tells it. THIS is how it ended.' },
  dialogue: [
    { speaker: 'Captain Reyna', title: 'The Other Storyteller', spriteKey: 'captain_reyna', mood: 'happy', side: 'right', line: 'So the old woman is still telling this one! Does she tell you that I lose?' },
    { speaker: 'Tala', title: 'Sky-Falconer · Star-Blade', spriteKey: 'tala', mood: 'neutral', side: 'left', line: 'She says that you exaggerate.' },
    { speaker: 'Captain Reyna', title: 'The Other Storyteller', spriteKey: 'captain_reyna', mood: 'fierce', side: 'right', line: 'I tell it the way it should have been. And nobody has ever stood close enough to say otherwise.' },
    { speaker: 'Kaelen', title: 'Sky-Corsair · Trigger-Blade', spriteKey: 'kaelen', mood: 'happy', side: 'left', line: 'Two of us right beside her, then. Two witnesses. I have been in court often enough to know.' },
  ],
  beaten: 'Reyna sat down on a barrel and laughed. ‘Fine,’ she said. ‘You may tell it your way. But put in the hat.’',
};

export const HADRIK = {
  archetype: 'warlord_hadrik', level: 11, field: 'stormwall_ramparts', music: 'act2_boss',
  title: { code: 'THE RED WEATHER', title: 'Warlord Hadrik, Who Married the Storm', subtitle: 'She listens to whoever stands highest' },
  company: ['storm_halberdier', 'tempest_harpy'],
  guise: {
    name: 'Warlord Hadrik', role: 'Husband of the Storm', hpScale: 1.3, trick: 'weather_wheel', skills: ['thunder_thrust'],
    phases: [
      { hpBelow: 0.5, name: 'A Quarrel in the Family', line: 'She says I shout too much. SHE says I SHOUT too much!', stats: { atk: 4, spd: 2 } },
    ],
  },
  lastPhase: { hpBelow: 0.2, trick: 'wheel_for_all', name: 'Her Mother Is Here', line: 'Now look what you have done. She has written to her MOTHER!' },
  wheel: [
    { weather: 'gale', skills: ['thunder_thrust'] },
    { weather: 'rain', skills: ['thunder_thrust', 'undertow'], effects: { chainLightning: true } },
    { weather: 'ashfall', skills: ['stormbreak'] },
  ],
  dialogue: [
    { speaker: 'Warlord Hadrik', title: 'Husband of the Storm', spriteKey: 'hadrik', mood: 'neutral', side: 'right', line: 'Lower your voices. She has only just gone to sleep.' },
    { speaker: 'Astrid', title: 'Rose-Crest Paladin', spriteKey: 'astrid', mood: 'surprised', side: 'left', line: 'Who has?' },
    { speaker: 'Warlord Hadrik', title: 'Husband of the Storm', spriteKey: 'hadrik', mood: 'happy', side: 'right', line: 'My wife! Forty years! Gale before breakfast, rain at noon, ash when her mother visits. In that order. Always in that order.' },
    { speaker: 'Lucian', title: 'Rogue Sky-Dragoon', spriteKey: 'lucian', mood: 'neutral', side: 'left', line: 'She is up on the ramparts, then. Whoever stands higher than he does may talk to her first.' },
  ],
  beaten: 'The storm sat down beside him and put an arm around his shoulders. ‘They were very polite,’ said Hadrik. ‘Yes, dear,’ said the thunder.',
};

export const FALCONER = {
  archetype: 'sky_sovereign_boss', level: 12, field: 'sovereign_summit', music: 'boss',
  title: { code: 'THE PAINTED EDGE', title: 'The First Falconer, Who Never Finished the Map', subtitle: 'Keep a good hand for her' },
  company: ['aether_valkyrie', 'chrono_monk'],
  guise: {
    name: 'The First Falconer', role: 'Who Never Finished the Map', hpScale: 1.3, skills: ['haribon_dive', 'radiant_sunder'],
    phases: [
      { hpBelow: 0.5, trick: 'duel', name: 'One Hand of Cards', line: 'Wait. Everybody, stop. I have not sat across from anyone in six hundred years. Do you play?', stats: { spd: 1 } },
    ],
  },
  lastPhase: { hpBelow: 0.2, trick: 'lay_card', name: 'The Card She Kept', line: 'That was a good hand. Too good to put away again.' },
  duel: { stars: 3, rules: { same: true, plus: true }, deck: ['haribon_matriarch', 'aether_valkyrie_card', 'chrono_monk_card', 'haribon', 'first_falconer_card'] },
  dialogue: [
    { speaker: 'The First Falconer', title: 'Who Never Finished the Map', spriteKey: 'first_falconer', mood: 'neutral', side: 'right', line: 'Careful where you step. I have not drawn that part yet.' },
    { speaker: 'Tala', title: 'Sky-Falconer · Star-Blade', spriteKey: 'tala', mood: 'surprised', side: 'left', line: 'You are in all our songs. Why did you stop?' },
    { speaker: 'The First Falconer', title: 'Who Never Finished the Map', spriteKey: 'first_falconer', mood: 'sad', side: 'right', line: 'Because when it is finished, nobody needs to sail out anymore. I wanted there to be somebody after me.' },
    { speaker: 'The First Falconer', title: 'Who Never Finished the Map', spriteKey: 'first_falconer', mood: 'fierce', side: 'right', line: 'So show me who came. Swords first. And keep your best cards ready: I am very bored up here.' },
  ],
  beaten: 'She looked at the empty part of the sky for a long time. Then she held out the pen to them. ‘A little further,’ she said. ‘Then leave some.’',
};

/** By the ids that `REGIONS` and a voyage under way use. */
export const BOSSES = { reyna: REYNA, hadrik: HADRIK, falconer: FALCONER };
