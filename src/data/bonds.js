// Sunken Crowns — Fire Emblem–Style Hero Bonds, Camp Conversations & Chain Assist Bonuses

export const BOND_THRESHOLDS = Object.freeze({
  C: 3,
  B: 8,
  A: 15,
});

export const BOND_COMBAT_BONUSES = Object.freeze({
  C: { dmgMult: 1.05, crit: 5, label: '♥ BOND C +5%' },
  B: { dmgMult: 1.1, crit: 8, label: '♥ BOND B +10%' },
  A: { dmgMult: 1.12, crit: 12, chainAssist: true, label: '♥ BOND A · CHAIN ASSIST' },
});

/** Canonical alphabetical key for any pair of heroes (e.g. 'kaelen+tala'). */
export function bondPairKey(a, b) {
  if (!a || !b || a === b) return null;
  return a < b ? `${a}+${b}` : `${b}+${a}`;
}

/** Returns 'A', 'B', 'C', or null for a raw bond point count. */
export function getBondRank(points = 0) {
  if (points >= BOND_THRESHOLDS.A) return 'A';
  if (points >= BOND_THRESHOLDS.B) return 'B';
  if (points >= BOND_THRESHOLDS.C) return 'C';
  return null;
}

/** Returns progress info toward the next bond rank. */
export function getBondProgress(points = 0) {
  const rank = getBondRank(points);
  if (rank === 'A') return { rank: 'A', nextRank: null, current: points, needed: BOND_THRESHOLDS.A };
  const nextRank = rank === 'B' ? 'A' : rank === 'C' ? 'B' : 'C';
  return { rank, nextRank, current: points, needed: BOND_THRESHOLDS[nextRank] };
}

// 8 iconic camp bond arcs across the fellowship — reading a newly reached rank awards a permanent charm!
export const BOND_PAIRS = {
  'kaelen+tala': {
    heroes: ['tala', 'kaelen'],
    title: 'Banaue Partners',
    charm: { C: { crit: 2 }, B: { atk: 2 }, A: { spd: 1, crit: 3 } },
    scenes: {
      C: [
        { speaker: 'Kaelen', spriteKey: 'kaelen', mood: 'happy', line: 'Still checking the wind-vanes before dawn, boss? You know I already oiled the trigger-blade.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Somebody has to keep watch while you hustle the dockworkers at Triple Triad, Kaelen.' },
        { speaker: 'Kaelen', spriteKey: 'kaelen', mood: 'thoughtful', line: 'Hey—that deck kept us in rations all winter. Besides… nobody else covers my blind side like you and Haribon.' },
      ],
      B: [
        { speaker: 'Tala', spriteKey: 'tala', mood: 'thoughtful', line: 'When the Imperial ships first crossed our waterfalls, I was afraid I would have to face them alone.' },
        { speaker: 'Kaelen', spriteKey: 'kaelen', mood: 'fierce', line: 'Not a chance. You stood up for a borderland village with a hand-forged kampilan and an eagle. I’m seeing this flight all the way to the Citadel.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Then stay right on my wing—no stray shots, corsair.' },
      ],
      A: [
        { speaker: 'Kaelen', spriteKey: 'kaelen', mood: 'happy', line: 'Look how far we’ve come since that foggy morning on the South Arch Bridge. Half the sky knows your name now.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Our name, Kaelen. Whenever I signal Haribon to dive, I already know your flintlock is lined up right behind me.' },
        { speaker: 'Kaelen', spriteKey: 'kaelen', mood: 'fierce', line: 'One glance, two strikes. Let’s show Alaric what real partners look like.' },
      ],
    },
  },
  'astrid+tala': {
    heroes: ['tala', 'astrid'],
    title: 'Shield & Gale',
    charm: { C: { def: 1 }, B: { maxHp: 6 }, A: { atk: 2, def: 2 } },
    scenes: {
      C: [
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'thoughtful', line: 'Your footwork on stone ledges is unlike anything drilled at the Capital academy, Tala.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Try chasing mountain gusts across wet terraces since you were six! Your shield wall kept half my village alive on that bridge, Astrid.' },
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'happy', line: 'Then let my steel anchor the ground while your gale rules the heights.' },
      ],
      B: [
        { speaker: 'Tala', spriteKey: 'tala', mood: 'thoughtful', line: 'Do you ever regret breaking rank with the Imperial Garrison?' },
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'fierce', line: 'Not for a single heartbeat. An oath sworn to a crown that starves the borderlands is hollow iron. Standing beside you feels like what the Golden Rose was meant to be.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'You’ll always have a hearth in Banaue, Captain.' },
      ],
      A: [
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'happy', line: 'When I plant my rose shield now, I don’t even have to look over my shoulder—I can hear Haribon’s wings cutting the air.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'fierce', line: 'You hold the line, and I strike the opening. Nothing in the archipelago can break us!' },
      ],
    },
  },
  'elowen+tala': {
    heroes: ['tala', 'elowen'],
    title: 'Dawn & Lantern',
    charm: { C: { res: 1 }, B: { maxMp: 4 }, A: { mag: 2, maxHp: 6 } },
    scenes: {
      C: [
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'happy', line: 'Sit still for one moment, Tala—that graze on your shoulder won’t mend itself while you’re feeding Haribon.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Haha, sorry Elowen! Your lantern warmth makes every camp feel like home again.' },
      ],
      B: [
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'fierce', line: 'Back at the Watchtower I thought my ward would shatter before anyone answered our flare. Then I saw your silhouette drop out of the dusk clouds.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'As long as your lantern stays lit, none of us will ever lose our way back.' },
      ],
      A: [
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'When this war is over, promise you’ll come see the Lantern Feast over Banaue’s waterfalls?' },
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'happy', line: 'I wouldn’t miss it for all the gold in Port Solis. Dawn and lantern—always together.' },
      ],
    },
  },
  'astrid+lucian': {
    heroes: ['astrid', 'lucian'],
    title: 'Oaths of the Sky',
    charm: { C: { atk: 1 }, B: { def: 2 }, A: { atk: 2, maxHp: 8 } },
    scenes: {
      C: [
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'happy', line: 'Never thought I’d see the famed Rose-Crest Paladin marching beside an exiled Dragoon.' },
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'happy', line: 'You were right about the Imperial Synod years before I dared admit it, Lucian. Consider my apology overdue.' },
      ],
      B: [
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'fierce', line: 'Watch your landing zone when you dive—even dragonscale armor cracks if you leap ahead of my guard.' },
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'happy', line: 'Relax, Captain! I only leap that far because I know you’ll march straight through their spears to back me up.' },
      ],
      A: [
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'fierce', line: 'Shield on the earth, lance from the storm. The old Imperial Corps never had a pair half as fierce as us.' },
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'happy', line: 'Then let history remember the day the Rose and the Wyvern flew free!' },
      ],
    },
  },
  'corvus+elowen': {
    heroes: ['corvus', 'elowen'],
    title: 'Ash & Sanctuary',
    charm: { C: { mag: 1 }, B: { maxMp: 5 }, A: { mag: 3, res: 2 } },
    scenes: {
      C: [
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'happy', line: 'Your sleeves are singed again, Corvus. Here—a quick sanctuary charm to cool the ash.' },
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'happy', line: 'Hmph. Sentimental magic… though I admit it spares my best coat from turning to cinder.' },
      ],
      B: [
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'fierce', line: 'Fire only destroys, Elowen. At the Observatory we believed pure power could mend the Sky-Anchors. Look where that hubris led Alaric.' },
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'happy', line: 'Fire also lights the hearth and shields the innocent. You aren’t Alaric—you came back to protect them.' },
      ],
      A: [
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'happy', line: 'Stand beside me when the stars fall, Elowen. With your lantern steadying the weave, my flame will never stray.' },
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'fierce', line: 'Ash and Sanctuary—together we’ll heal the sky itself.' },
      ],
    },
  },
  'kaelen+vaan': {
    heroes: ['kaelen', 'vaan'],
    title: 'Sky-Corsair Rivalry',
    charm: { C: { crit: 2 }, B: { spd: 1 }, A: { atk: 2, crit: 4 } },
    scenes: {
      C: [
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'Whoa—nice gun-saber! Think you can beat my pilfer count before this battle’s over?' },
        { speaker: 'Kaelen', spriteKey: 'kaelen', mood: 'happy', line: 'Kid, I was raiding Imperial cargo clippers before you learned to swing off a rigging rope. You’re on!' },
      ],
      B: [
        { speaker: 'Kaelen', spriteKey: 'kaelen', mood: 'thoughtful', line: 'You talk big about owning your own airship someday, Vaan. Why stick around a borderland rebellion?' },
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'fierce', line: 'Because a sky without free people isn’t worth flying through! Plus, Tala’s crew is the best sky-pirate company I’ve ever met.' },
      ],
      A: [
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'Red Spiral into Trigger-Draw—did you see their faces?!' },
        { speaker: 'Kaelen', spriteKey: 'kaelen', mood: 'happy', line: 'Alright, rookie… you’ve officially earned first-mate privileges. Try to keep up!' },
      ],
    },
  },
  'tala+vaan': {
    heroes: ['tala', 'vaan'],
    title: 'Two Sky-Dreamers',
    charm: { C: { spd: 1 }, B: { crit: 3 }, A: { atk: 2, spd: 1 } },
    scenes: {
      C: [
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'Your eagle almost snatched my compass right out of midair! Is Haribon always that fast?' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Only when someone swings onto our dock unannounced! Welcome aboard, Vaan.' },
      ],
      B: [
        { speaker: 'Tala', spriteKey: 'tala', mood: 'thoughtful', line: 'Is Rabanastre really beyond the clouds? What does the horizon look like from there?' },
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'Endless golden skies and airships everywhere—just like Banaue, only louder! Someday I’ll fly you and Haribon straight past the horizon.' },
      ],
      A: [
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'fierce', line: 'Wherever the wind carries us next, Tala, count my blade in!' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Deal! Two sky-dreamers against the whole Empire—they never stood a chance.' },
      ],
    },
  },
  'corvus+lucian': {
    heroes: ['lucian', 'corvus'],
    title: 'Exiles of the Spire',
    charm: { C: { crit: 2 }, B: { atk: 1, mag: 1 }, A: { atk: 2, mag: 2 } },
    scenes: {
      C: [
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'happy', line: 'Two Imperial exiles fighting for mountain folk. Think Alaric sees the irony?' },
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'happy', line: 'Alaric never had a taste for irony. Mark my target with your spear and I shall reduce his fortifications to stardust.' },
      ],
      B: [
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'fierce', line: 'You strike with reckless altitude, Dragoon—yet your timing when I freeze a knight’s turn is remarkably precise.' },
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'fierce', line: 'You freeze ’em, I shatter ’em. Simple tactical math, Archmage.' },
      ],
      A: [
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'happy', line: 'To the exiles who refused to kneel!' },
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'happy', line: 'And to the dawn we shall carve above the clouds. Forward, Dragoon.' },
      ],
    },
  },
  'dorian+tala': {
    heroes: ['tala', 'dorian'],
    title: 'Rivals to Aces',
    charm: { C: { crit: 2 }, B: { mag: 2 }, A: { spd: 2, crit: 3 } },
    scenes: {
      C: [
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'Admit it, Tala—having a Circle of Four tactician covering your flank beats hauling mountain rocks.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Only if you stop trying to shuffle cards in the middle of an arrow volley, Dorian!' },
      ],
      B: [
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'thoughtful', line: 'Back in Port Solis I thought winning tournaments was the whole sky. Watching you fight for every island… changed my hand.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Glad you sat down at our table, Dorian. Nobody reads a battlefield nine squares ahead like you do.' },
      ],
      A: [
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'fierce', line: 'You take the high ridge, I seal the corners. Best partner in the archipelago—bar none.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Deal! Let’s sweep the whole board together!' },
      ],
    },
  },
  'dorian+kaelen': {
    heroes: ['kaelen', 'dorian'],
    title: 'Card Sharks of Solis',
    charm: { C: { crit: 2 }, B: { atk: 1, mag: 1 }, A: { spd: 1, crit: 4 } },
    scenes: {
      C: [
        { speaker: 'Kaelen', spriteKey: 'kaelen', mood: 'happy', line: 'Still sore about that corner flip in Port Solis, pretty-boy?' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'Hardly—watching a corsair try to count past ten in Plus rules was worth the entry fee!' },
      ],
      B: [
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'fierce', line: 'Mark my words, Vance: you trigger the front line, and my Trump Seal drops whoever tries to flank you.' },
        { speaker: 'Kaelen', spriteKey: 'kaelen', mood: 'happy', line: 'Hah! Didn’t peg a salon champ for a real fighter. Alright, Hale—I’ve got your back.' },
      ],
      A: [
        { speaker: 'Kaelen', spriteKey: 'kaelen', mood: 'happy', line: 'Gun-saber and gilded cards—name a slicker duo across six floating islands.' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'Impossible. The odds are officially stacked in our favor!' },
      ],
    },
  },
  'dorian+vaan': {
    heroes: ['vaan', 'dorian'],
    title: 'Lucky Draw',
    charm: { C: { spd: 1 }, B: { crit: 3 }, A: { atk: 2, mag: 2 } },
    scenes: {
      C: [
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'Whoa—how do you throw cards like throwing knives without bending the corners?!' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'Silver filigree, steady wrists, and ten thousand hours at the Gilded Lantern, kid.' },
      ],
      B: [
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'You move fast enough to make even my card-counting dizzy, sky-pirate.' },
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'fierce', line: 'Hey, I draw their eyes, you drop the Royal Flush! Easy bounty!' },
      ],
      A: [
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'When I get my own airship, you’re running the lounge card table, Dorian!' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'Only if you let me paint the hull gold. Deal!' },
      ],
    },
  },
};

export const BOND_PAIR_LIST = Object.entries(BOND_PAIRS).map(([id, def]) => ({ id, ...def }));
