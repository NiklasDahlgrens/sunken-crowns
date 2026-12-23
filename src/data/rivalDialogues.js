// Sunken Crowns — Contextual Battlefield Rival Conversations & Boss Phase 2 Musical/Narrative Escalation
// Triggered cleanly once per battle when key heroes cross blades with their story rivals or drive a boss into Phase 2.

export const RIVAL_CLASHES = Object.freeze({
  'astrid:imperial_captain': {
    id: 'astrid:imperial_captain',
    beats: [
      {
        speaker: 'Captain Varo',
        title: 'Imperial Bridge Garrison',
        spriteKey: 'captain_varo',
        mood: 'fierce',
        side: 'right',
        line: 'You threw away a Golden Rose commission for mud-cliff villagers, Astrid! Have you lost your mind?!',
      },
      {
        speaker: 'Astrid',
        title: 'Rose-Crest Paladin',
        spriteKey: 'astrid',
        mood: 'fierce',
        side: 'left',
        line: 'I found my conscience, Varo! Come test your spear against an oath that actually means something!',
      },
    ],
  },
  'tala:imperial_captain': {
    id: 'tala:imperial_captain',
    beats: [
      {
        speaker: 'Captain Varo',
        title: 'Imperial Bridge Garrison',
        spriteKey: 'captain_varo',
        mood: 'fierce',
        side: 'right',
        line: 'A highland bird-keeper thinks she can halt an Imperial dreadnought vanguard?!',
      },
      {
        speaker: 'Tala',
        title: 'Sky-Falconer · Star-Blade',
        spriteKey: 'tala',
        mood: 'fierce',
        side: 'left',
        line: 'Every stone on this bridge was laid by Banaue hands—and you’re not taking a single step further!',
      },
    ],
  },
  'lucian:watchtower_warden': {
    id: 'lucian:watchtower_warden',
    beats: [
      {
        speaker: 'Warden Malrik',
        title: 'Anchor Inquisitor',
        spriteKey: 'warden_malrik',
        mood: 'fierce',
        side: 'right',
        line: 'The disgraced Dragoon! The Synod stripped your silver lance—yet you still crawl back to defy us?',
      },
      {
        speaker: 'Lucian',
        title: 'Rogue Sky-Dragoon',
        spriteKey: 'lucian',
        mood: 'fierce',
        side: 'left',
        line: 'You took the badge, Malrik, not the wings! Watch your helmet from ten fathoms up!',
      },
    ],
  },
  'elowen:watchtower_warden': {
    id: 'elowen:watchtower_warden',
    beats: [
      {
        speaker: 'Warden Malrik',
        title: 'Anchor Inquisitor',
        spriteKey: 'warden_malrik',
        mood: 'fierce',
        side: 'right',
        line: 'Your soft sanctuary prayers cannot mend a dying sky, girl! Only iron triage saves the Capital!',
      },
      {
        speaker: 'Elowen',
        title: 'Sanctuary White Mage',
        spriteKey: 'elowen',
        mood: 'fierce',
        side: 'left',
        line: 'This lantern has outlasted darker storms than you, Warden—and it will not go out today!',
      },
    ],
  },
  'corvus:prince_alaric': {
    id: 'corvus:prince_alaric',
    beats: [
      {
        speaker: 'Prince Alaric Aurelius',
        title: 'The Sun-Crowned Usurper',
        spriteKey: 'alaric',
        mood: 'fierce',
        side: 'right',
        line: 'We mapped the falling stars side by side, Corvus! Why stand with fragile rebels when you know what comes?!',
      },
      {
        speaker: 'Corvus',
        title: 'High Black Mage',
        spriteKey: 'corvus',
        mood: 'fierce',
        side: 'left',
        line: 'Because a friend tells you when your crown has blinded you, Alaric! Let my flame wake you from this madness!',
      },
    ],
  },
  'tala:prince_alaric': {
    id: 'tala:prince_alaric',
    beats: [
      {
        speaker: 'Prince Alaric Aurelius',
        title: 'The Sun-Crowned Usurper',
        spriteKey: 'alaric',
        mood: 'fierce',
        side: 'right',
        line: 'If my throne falls today, Falconer, who carries the weight when the eastern tempests break?!',
      },
      {
        speaker: 'Tala',
        title: 'Sky-Falconer · Star-Blade',
        spriteKey: 'tala',
        mood: 'fierce',
        side: 'left',
        line: 'All of us—shoulder to shoulder! No one island ever had to carry the sky alone!',
      },
    ],
  },
  'elowen:queen_ysolde': {
    id: 'elowen:queen_ysolde',
    beats: [
      {
        speaker: 'Queen Ysolde',
        title: 'The Drowned Queen',
        spriteKey: 'drowned_queen',
        mood: 'fierce',
        side: 'right',
        line: 'Lower that cruelly bright lantern, child… light only reminds the drowned of how high they fell.',
      },
      {
        speaker: 'Elowen',
        title: 'Sanctuary White Mage',
        spriteKey: 'elowen',
        mood: 'thoughtful',
        side: 'left',
        line: 'Light also shows the stairs leading home, Queen Ysolde. Take our hand—you don’t have to weep alone anymore.',
      },
    ],
  },
  'tala:queen_ysolde': {
    id: 'tala:queen_ysolde',
    beats: [
      {
        speaker: 'Queen Ysolde',
        title: 'The Drowned Queen',
        spriteKey: 'drowned_queen',
        mood: 'fierce',
        side: 'right',
        line: 'Three hundred years my bells kept vigil in the dark! Will your wings tear even this quiet sea from me?!',
      },
      {
        speaker: 'Tala',
        title: 'Haribon Sovereign · Star-Blade',
        spriteKey: 'tala',
        mood: 'fierce',
        side: 'left',
        line: 'We’re not taking your home away, Ysolde—we’re raising it back into the morning sun!',
      },
    ],
  },
  'astrid:archon_valerius': {
    id: 'astrid:archon_valerius',
    beats: [
      {
        speaker: 'Archon Valerius',
        title: 'Storm-Marshal of the Eastern Wall',
        spriteKey: 'archon_valerius',
        mood: 'fierce',
        side: 'right',
        line: 'Show me your guard stance, Astrid! Has leaving the Capital dulled the Golden Rose’s steel?!',
      },
      {
        speaker: 'Astrid',
        title: 'Rose-Crest Paladin',
        spriteKey: 'astrid',
        mood: 'fierce',
        side: 'left',
        line: 'Fighting for free people sharpened it tenfold, Marshal! Brace your halberd!',
      },
    ],
  },
  'dorian:archon_valerius': {
    id: 'dorian:archon_valerius',
    beats: [
      {
        speaker: 'Archon Valerius',
        title: 'Storm-Marshal of the Eastern Wall',
        spriteKey: 'archon_valerius',
        mood: 'fierce',
        side: 'right',
        line: 'Parlor cards on a fortress rampart, Dorian Hale? Stormwall is no Port Solis tavern table!',
      },
      {
        speaker: 'Dorian Hale',
        title: 'Grandmaster Card-Slinger',
        spriteKey: 'dorian',
        mood: 'happy',
        side: 'left',
        line: 'Every battlefield is nine squares of positioning, Marshal—and you just left your corner wide open!',
      },
    ],
  },
  'corvus:inquisitor_vespera': {
    id: 'corvus:inquisitor_vespera',
    beats: [
      {
        speaker: 'High Inquisitor Vespera',
        title: 'Warden of the First Sky-Vault',
        spriteKey: 'inquisitor_vespera',
        mood: 'fierce',
        side: 'right',
        line: 'You of all scholars know how fragile mortals are, Corvus! Why trade eternal order for uncertain tomorrow?!',
      },
      {
        speaker: 'Corvus',
        title: 'High Black Mage',
        spriteKey: 'corvus',
        mood: 'fierce',
        side: 'left',
        line: 'Because uncertainty is another word for hope, Vespera—and I refuse to let fear write our final page!',
      },
    ],
  },
  'elowen:inquisitor_vespera': {
    id: 'elowen:inquisitor_vespera',
    beats: [
      {
        speaker: 'High Inquisitor Vespera',
        title: 'Warden of the First Sky-Vault',
        spriteKey: 'inquisitor_vespera',
        mood: 'fierce',
        side: 'right',
        line: 'Your fleeting sanctuary flame flickers against three centuries of bronze stasis, little healer!',
      },
      {
        speaker: 'Elowen',
        title: 'Sanctuary White Mage',
        spriteKey: 'elowen',
        mood: 'fierce',
        side: 'left',
        line: 'A single living candle outshines a thousand frozen stars! Back away from the First Anchor!',
      },
    ],
  },
  'tala:sovereign_echo': {
    id: 'tala:sovereign_echo',
    beats: [
      {
        speaker: 'The Sovereign Core',
        title: 'Eternal Guardian of the First Crown',
        spriteKey: 'sovereign_echo',
        mood: 'fierce',
        side: 'right',
        line: 'MORTAL WINGS TIRE. BONDS FRACTURE. WHAT HOLDS YOUR SKY WHEN STORMS RETURN?',
      },
      {
        speaker: 'Tala',
        title: 'Haribon Sovereign · Star-Blade',
        spriteKey: 'tala',
        mood: 'fierce',
        side: 'left',
        line: 'We catch each other when we fall! Watch how high free islands can soar together!',
      },
    ],
  },
  'corvus:sovereign_echo': {
    id: 'corvus:sovereign_echo',
    beats: [
      {
        speaker: 'The Sovereign Core',
        title: 'Eternal Guardian of the First Crown',
        spriteKey: 'sovereign_echo',
        mood: 'fierce',
        side: 'right',
        line: 'SCHOLAR OF ASH—YOUR KIND ONCE TORE OUR FIRST CROWN ASUNDER.',
      },
      {
        speaker: 'Corvus',
        title: 'High Black Mage',
        spriteKey: 'corvus',
        mood: 'fierce',
        side: 'left',
        line: 'And today we mend that sin—not by crowning a new master, but by setting your sky-weave free!',
      },
    ],
  },
});

export const BOSS_PHASE_MOMENTS = Object.freeze({
  imperial_captain: {
    escalateTrack: 'boss',
    bossBeat: {
      speaker: 'Captain Varo',
      title: 'Imperial Bridge Garrison',
      spriteKey: 'captain_varo',
      mood: 'fierce',
      side: 'right',
      line: 'Enough! Sound the reserve horn—nobody crosses this arch while I draw breath!',
    },
    replies: [
      { heroId: 'astrid', speaker: 'Astrid', title: 'Rose-Crest Paladin', spriteKey: 'astrid', mood: 'fierce', line: 'His formation is breaking—press the bridge together!' },
      { heroId: 'tala', speaker: 'Tala', title: 'Sky-Falconer', spriteKey: 'tala', mood: 'fierce', line: 'Watch his reinforcements and finish this!' },
    ],
  },
  watchtower_warden: {
    escalateTrack: 'boss',
    bossBeat: {
      speaker: 'Warden Malrik',
      title: 'Anchor Inquisitor',
      spriteKey: 'warden_malrik',
      mood: 'fierce',
      side: 'right',
      line: 'Unseal the emergency siphon coils! Let the fractured Anchor burn them off my ridge!',
    },
    replies: [
      { heroId: 'lucian', speaker: 'Lucian', title: 'Rogue Sky-Dragoon', spriteKey: 'lucian', mood: 'fierce', line: 'He’s overloading his own armor—strike now before the crystal cracks!' },
      { heroId: 'elowen', speaker: 'Elowen', title: 'Sanctuary White Mage', spriteKey: 'elowen', mood: 'fierce', line: 'Stay within my ward and bring Malrik down!' },
    ],
  },
  prince_alaric: {
    escalateTrack: 'act2_boss',
    bossBeat: {
      speaker: 'Prince Alaric Aurelius',
      title: 'Sun-Sovereign Overdrive',
      spriteKey: 'alaric',
      mood: 'fierce',
      side: 'right',
      line: 'Witness the full radiance of Aurelia’s converged anchors! Kneel before the Sun Crown!!',
    },
    replies: [
      { heroId: 'corvus', speaker: 'Corvus', title: 'High Black Mage', spriteKey: 'corvus', mood: 'fierce', line: 'He’s drawing raw starfire into his blade—spread out and break his stance!' },
      { heroId: 'tala', speaker: 'Tala', title: 'Sky-Falconer · Star-Blade', spriteKey: 'tala', mood: 'fierce', line: 'No one here kneels, Alaric! Company—all out!!' },
    ],
  },
  queen_ysolde: {
    escalateTrack: 'boss',
    bossBeat: {
      speaker: 'Queen Ysolde',
      title: 'Sovereign of the Drowned Court',
      spriteKey: 'drowned_queen',
      mood: 'fierce',
      side: 'right',
      line: 'Ring, sunken bells! Rise, black tide, and cradle our guests beneath the mist forever!',
    },
    replies: [
      { heroId: 'elowen', speaker: 'Elowen', title: 'Sanctuary White Mage', spriteKey: 'elowen', mood: 'fierce', line: 'Hold the high stone steps! We’re almost through her sorrow!' },
      { heroId: 'tala', speaker: 'Tala', title: 'Haribon Sovereign', spriteKey: 'tala', mood: 'fierce', line: 'One last push—bring Queen Ysolde into the light!' },
    ],
  },
  archon_valerius: {
    escalateTrack: 'act2_boss',
    bossBeat: {
      speaker: 'Archon Valerius',
      title: 'Storm-Marshal Awakened',
      spriteKey: 'archon_valerius',
      mood: 'fierce',
      side: 'right',
      line: 'Magnificent! You force me to unleash the full gale of Stormwall’s turbines—stand fast, heroes!',
    },
    replies: [
      { heroId: 'astrid', speaker: 'Astrid', title: 'Rose-Crest Paladin', spriteKey: 'astrid', mood: 'fierce', line: 'He acknowledges us as equals—match his thunder blow for blow!' },
      { heroId: 'tala', speaker: 'Tala', title: 'Haribon Sovereign', spriteKey: 'tala', mood: 'fierce', line: 'Watch the lightning lanes and break through!' },
    ],
  },
  inquisitor_vespera: {
    escalateTrack: 'act2_boss',
    bossBeat: {
      speaker: 'High Inquisitor Vespera',
      title: 'Eclipse Conduit Unbound',
      spriteKey: 'inquisitor_vespera',
      mood: 'fierce',
      side: 'right',
      line: 'If you reject gentle slumber, then freeze beneath the full weight of the Bronze Eclipse!',
    },
    replies: [
      { heroId: 'corvus', speaker: 'Corvus', title: 'High Black Mage', spriteKey: 'corvus', mood: 'fierce', line: 'Her stasis matrix is fracturing—shatter the veil now!' },
      { heroId: 'tala', speaker: 'Tala', title: 'Haribon Sovereign', spriteKey: 'tala', mood: 'fierce', line: 'Keep moving forward—her eclipse cannot stop the dawn!' },
    ],
  },
  sovereign_echo: {
    escalateTrack: 'act2_boss',
    bossBeat: {
      speaker: 'The Sovereign Core',
      title: 'First Sky-Anchor Resonance',
      spriteKey: 'sovereign_echo',
      mood: 'fierce',
      side: 'right',
      line: 'RESONANCE MAXIMUM. BEHOLD THE TEMPEST THAT BIRTHED SIX FLOATING WORLDS!',
    },
    replies: [
      { heroId: 'tala', speaker: 'Tala', title: 'Haribon Sovereign', spriteKey: 'tala', mood: 'fierce', line: 'Unleash our Squad Valor and Bond strikes—our free sky starts right here!!' },
    ],
  },
});

/** Finds an untriggered rival clash when a hero attacks a boss or a boss attacks a hero. */
export function findRivalClash(attacker, targetUnits, triggeredSet) {
  if (!attacker || !Array.isArray(targetUnits) || !triggeredSet) return null;
  for (const target of targetUnits) {
    if (!target?.alive) continue;
    const heroId = attacker.heroId || target.heroId;
    const bossArch = attacker.isBoss ? attacker.archetype : target.isBoss ? target.archetype : null;
    if (!heroId || !bossArch) continue;
    const key = `${heroId}:${bossArch}`;
    if (RIVAL_CLASHES[key] && !triggeredSet.has(key)) {
      return RIVAL_CLASHES[key];
    }
  }
  return null;
}

/** Builds a concise 2-beat Phase 2 exchange tailored to the boss and alive heroes on the field. */
export function getBossPhaseMoment(bossUnit, aliveUnits = []) {
  const def = bossUnit?.archetype ? BOSS_PHASE_MOMENTS[bossUnit.archetype] : null;
  if (!def) return null;
  const aliveHeroIds = new Set(aliveUnits.filter((u) => u.alive && u.heroId).map((u) => u.heroId));
  const reply = def.replies?.find((r) => aliveHeroIds.has(r.heroId)) || null;
  const beats = [def.bossBeat];
  if (reply) beats.push({ ...reply, side: 'left' });
  return { escalateTrack: def.escalateTrack, beats };
}
