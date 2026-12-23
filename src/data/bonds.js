// Sunken Crowns — Fire Emblem–Style Hero Bonds, Campfire Theater Conversations & Chain Assist Bonuses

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

// 11 Campfire Bond arcs across the fellowship — watching a newly reached rank awards a permanent charm to both heroes!
export const BOND_PAIRS = {
  'kaelen+tala': {
    heroes: ['tala', 'kaelen'],
    title: 'Banaue Partners',
    charm: { C: { crit: 2 }, B: { atk: 2 }, A: { spd: 1, crit: 3 } },
    scenes: {
      C: [
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'happy', line: 'Still checking the wind-vanes after midnight, boss? Sit by the kettle before your tea turns to mountain ice.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Somebody has to keep watch while you hustle half the dockworkers at Aerie Triad, Kaelen.' },
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'thoughtful', line: 'Hey—that battered deck kept Banaue’s storehouses in salt and lamp-oil all winter. Every coin went back up the cliffs.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'thoughtful', line: 'I know it did. You pretend everything is a gamble, yet you’re always the first one standing between danger and home.' },
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'happy', line: 'Don’t go ruining my roguish reputation around the campfire. Save me a cup—and wake me when Haribon spots the dawn.' },
      ],
      B: [
        { speaker: 'Tala', spriteKey: 'tala', mood: 'thoughtful', line: 'Kaelen… when those crimson dreadnoughts broke through our clouds, part of me thought we were too small to stop an empire.' },
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'thoughtful', line: 'I watched Imperial admirals crush bigger harbors than Port Solis when I was sixteen. Most captains cut their lines and ran.' },
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'fierce', line: 'You didn’t. You walked onto that stone arch with a hand-forged kampilan and an eagle, and suddenly nobody wanted to run anymore.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Because I heard your trigger-saber cocking two paces behind me.' },
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'happy', line: 'And that’s right where it stays—all the way to the highest spire in the sky.' },
      ],
      A: [
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'happy', line: 'Look at those islands drifting under the stars. A month ago we were just two borderland kids guarding a rope bridge.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Now whenever I whistle for Haribon to dive, I don’t even need to call the flank—your shot already clears the wind.' },
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'thoughtful', line: 'When the anchors are safe and the warships are gone… what comes next for the famous Falconer of Banaue?' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Every horizon we haven’t mapped yet. Assuming my first mate isn’t retiring to a card tavern.' },
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'fierce', line: 'Not a chance in the clouds, partner. One glance, two strikes—wherever your wings fly, I’m in.' },
      ],
    },
  },
  'astrid+tala': {
    heroes: ['tala', 'astrid'],
    title: 'Shield & Gale',
    charm: { C: { def: 1 }, B: { maxHp: 6 }, A: { atk: 2, def: 2 } },
    scenes: {
      C: [
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'thoughtful', line: 'Your footwork along wet cliff ledges defies every manual taught at the Aurelia War College, Tala.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Try chasing mountain gusts across rice-terrace walls since you were six! Textbooks don’t help much when the clouds shift.' },
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'happy', line: 'Perhaps not—yet when my shield locked the center of the bridge, you read the opening before I could even call it.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'fierce', line: 'Your shield kept half my village alive that morning, Astrid. Let’s trade lessons by the fire.' },
      ],
      B: [
        { speaker: 'Tala', spriteKey: 'tala', mood: 'thoughtful', line: 'You’re polishing the Golden Rose crest on your pauldron again. Do you miss the knights you left behind in the Capital?' },
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'thoughtful', line: 'I miss what we believed we were. My mother wore this rose when the Order still carried grain to storm-struck islands.' },
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'fierce', line: 'Turning my blade against Varo cost me my title, my barracks, and my family name—yet for the first time in years, my oath feels clean.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Titles fade, Captain. Every family in Banaue already knows what the Golden Rose truly means because of you.' },
      ],
      A: [
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'happy', line: 'Listen to the wind over the campfire. Even on the eve of battle, your company laughs like a true hearth.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'You’re part of that hearth now, Astrid. No formality, no Imperial ranks—just friends keeping the sky aloft.' },
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'fierce', line: 'When I plant my shield tomorrow, I need not look back. I hear Haribon’s wings overhead and know our line cannot break.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'fierce', line: 'Earthbound rose and mountain gale—let every tyrant in the clouds try to move us!' },
      ],
    },
  },
  'elowen+tala': {
    heroes: ['tala', 'elowen'],
    title: 'Dawn & Lantern',
    charm: { C: { res: 1 }, B: { maxMp: 4 }, A: { mag: 2, maxHp: 6 } },
    scenes: {
      C: [
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'happy', line: 'Hold still for thirty seconds, Tala! That bowstring graze won’t mend while you’re tossing dried fish to Haribon.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Haha, sorry Elowen—if he doesn’t eat first, he steals Kaelen’s gloves!' },
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'thoughtful', line: 'There… warm sanctuary light. You carry everyone’s worries on your shoulders, so let someone mend yours around the fire.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Deal. Your lantern makes even a windswept cliff feel like home.' },
      ],
      B: [
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'fierce', line: 'Back at the Weeping Watchtower, when Malrik’s siphon cracked the crystal, my hands were shaking so badly I could barely hold my staff.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'surprised', line: 'You? From the ridge, your ward shone brighter than the sunset across the entire gorge!' },
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'thoughtful', line: 'Only because I saw your flare rise over the southern clouds. Hope is much easier to channel when someone answers.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'As long as your lantern stays lit, Elowen, none of us will ever lose our way back through the mist.' },
      ],
      A: [
        { speaker: 'Tala', spriteKey: 'tala', mood: 'thoughtful', line: 'In Banaue, when autumn harvests end, we float hand-painted paper lanterns down the waterfalls into the cloud-sea.' },
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'happy', line: 'At the Sanctuary cloister we only ever read about the Lantern Feast in old hymnals. It sounds magical.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Promise me that when every Sky-Anchor is healed, you’ll light the very first lantern beside me on the high terrace.' },
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'happy', line: 'I wouldn’t miss it for all the stars in the Observatory. Dawn and lantern—always together.' },
      ],
    },
  },
  'astrid+lucian': {
    heroes: ['astrid', 'lucian'],
    title: 'Oaths of the Sky',
    charm: { C: { atk: 1 }, B: { def: 2 }, A: { atk: 2, maxHp: 8 } },
    scenes: {
      C: [
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'happy', line: 'Well, paint my lance silver. The famed Rose-Crest Paladin sharing campfire stew with an exiled Sky-Dragoon.' },
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'thoughtful', line: 'When the Synod stripped your wings three years ago, I stood at attention in the courtyard and said nothing, Lucian.' },
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'fierce', line: 'You warned us Alaric’s siphon project would bleed the borderlands. My apology is three years overdue.' },
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'happy', line: 'Hey, you broke your chains when it counted—right on a burning bridge. Apology accepted, Captain.' },
      ],
      B: [
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'fierce', line: 'Lucian! That dive over the eastern parapet today missed two halberds by the width of a feather!' },
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'happy', line: 'A Dragoon’s whole job is drawing eyes skyward so the vanguard can smash the gate!' },
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'thoughtful', line: 'Dragonscale armor is not invincible. If you leap beyond my shield’s reach, let me advance one pace further first.' },
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'happy', line: 'Truth is, Astrid… I only dare jump that deep because I trust you to march straight through iron to meet me.' },
      ],
      A: [
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'fierce', line: 'Remember our cadet trials above Aurelia? Everyone bet the shield-maiden and the reckless spearman would wash each other out.' },
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'happy', line: 'Instead we broke the instructor’s formation in six turns—and earned a week of stable duty for improvising.' },
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'fierce', line: 'Shield on the earth, lance from the storm. When this war ends, let’s train a free sky-watch worthy of both.' },
        { speaker: 'Astrid', spriteKey: 'astrid', mood: 'happy', line: 'Agreed. Let history remember the day the Rose and the Wyvern flew unchained!' },
      ],
    },
  },
  'corvus+elowen': {
    heroes: ['corvus', 'elowen'],
    title: 'Ash & Sanctuary',
    charm: { C: { mag: 1 }, B: { maxMp: 5 }, A: { mag: 3, res: 2 } },
    scenes: {
      C: [
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'happy', line: 'Your cuffs are smoldering again, Corvus. Give me your sleeve before your star-charts catch fire.' },
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'happy', line: 'Hmph. A minor exothermic calculation… though I concede your sanctuary weave spares my only decent travel coat.' },
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'happy', line: 'Even the High Black Mage of the Observatory needs a needle and warm light now and then.' },
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'happy', line: 'Tell no one, White Mage. Kaelen would never stop gloating.' },
      ],
      B: [
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'fierce', line: 'Look at the embers, Elowen. At the Royal Observatory, Alaric and I believed sheer arcane force could command the Sky-Anchors.' },
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'fierce', line: 'My hands carry the ash of the first siphon test. Black magic only unravels—it cannot mend what pride has cracked.' },
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'thoughtful', line: 'Yet tonight that same flame boils our kettle, dries wet cloaks, and drives back the cold above ten thousand feet.' },
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'happy', line: 'You aren’t Alaric, Corvus. You walked away from his throne to shield people you didn’t even know.' },
      ],
      A: [
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'happy', line: 'I examined the resonance when our spells crossed today. Your lantern harmony stabilized my frost-and-flare matrix by forty percent.' },
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'happy', line: 'Is that scholar-speak for saying you enjoy fighting side by side with me?' },
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'happy', line: '…It is my precise conclusion that without your light beside me, the stars themselves look considerably dimmer.' },
        { speaker: 'Elowen', spriteKey: 'elowen', mood: 'fierce', line: 'Then stand beside me when the final seal opens, Corvus. Ash and Sanctuary—together we’ll heal the sky.' },
      ],
    },
  },
  'kaelen+vaan': {
    heroes: ['kaelen', 'vaan'],
    title: 'Sky-Corsair Rivalry',
    charm: { C: { crit: 2 }, B: { spd: 1 }, A: { atk: 2, crit: 4 } },
    scenes: {
      C: [
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'Whoa—let me see that gun-saber mechanism! Does the flintlock recoil actually boost your slash speed?!' },
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'happy', line: 'Hands off the trigger, kid! Custom Port Solis brasswork—and yes, if you time the spark on impact, armor splits like driftwood.' },
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'fierce', line: 'Awesome! Bet my pilfer count beats yours two-to-one in our next skirmish!' },
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'happy', line: 'Ha! Loser scrubs the camp kettle for a week. You’re on, rookie!' },
      ],
      B: [
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'thoughtful', line: 'You talk nonstop about saving up for your own airship, Vaan. Why risk your neck in someone else’s archipelago?' },
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'fierce', line: 'Back home in Rabanastre, I saw what an empire does when people think they’re powerless. Skies aren’t free if everyone below is caged.' },
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'Besides—where else do I get to raid Imperial flagships alongside a real sky-corsair crew?' },
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'happy', line: 'Good answer, kid. Keep your footwork tight and I’ll teach you how to steer a clipper through a gale.' },
      ],
      A: [
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'Red Spiral straight into Trigger-Draw—did you see that captain’s helmet fly off?!' },
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'happy', line: 'Cleanest flank setup I’ve ever run. I hate to admit it, Vaan, you’ve got natural sky-pirate instincts.' },
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'fierce', line: 'Here—spare brass compass from my first voyage. Officially promotes you to first mate whenever we board.' },
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'First mate today, rival captains racing past the clouds tomorrow! Try to keep up, Kaelen!' },
      ],
    },
  },
  'tala+vaan': {
    heroes: ['tala', 'vaan'],
    title: 'Two Sky-Dreamers',
    charm: { C: { spd: 1 }, B: { crit: 3 }, A: { atk: 2, spd: 1 } },
    scenes: {
      C: [
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'Hey, Haribon finally let me scratch under his beak without nipping my fingers!' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'That means he forgives you for swinging off that Port Solis mainmast right across his flight path.' },
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'Hey, an Imperial patrol was on my heels! Though I gotta admit, your eagle flies faster than any skiff in the harbor.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Stick close to our wing in battle and he’ll spot every ambush for you too. Welcome aboard, Vaan.' },
      ],
      B: [
        { speaker: 'Tala', spriteKey: 'tala', mood: 'thoughtful', line: 'Tell me honestly, Vaan… beyond the eastern cloud-sea, how vast does the sky really get?' },
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'Endless! Golden desert horizons, floating sky-continents, airships bigger than whole villages cruising through sunbeams!' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Growing up on Banaue, I used to climb the highest waterfall cliff at dawn just wondering what lay past the mist.' },
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'fierce', line: 'Once we free your six islands, you won’t have to wonder. We’ll fly straight past the edge of the map!' },
      ],
      A: [
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'Look at that star above the crescent moon—in Ivalice, sky-pirates steer by one almost identical to it.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'We call it the Morning Star here. My grandfather said it guides travelers home no matter how wild the gale blows.' },
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'fierce', line: 'Then wherever that star points next, count my blade in, Tala!' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Two sky-dreamers against every storm in the clouds—they never stood a chance!' },
      ],
    },
  },
  'corvus+lucian': {
    heroes: ['lucian', 'corvus'],
    title: 'Exiles of the Spire',
    charm: { C: { crit: 2 }, B: { atk: 1, mag: 1 }, A: { atk: 2, mag: 2 } },
    scenes: {
      C: [
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'happy', line: 'A cashiered Dragoon and a fugitive Archmage warming our boots by a borderland fire. Think Prince Alaric appreciates the irony?' },
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'happy', line: 'Alaric abandoned irony the day he traded astronomy for a gilded crown, Lucian.' },
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'fierce', line: 'Good thing we kept our sense of humor—and our aim. Call your frost targets tomorrow and my spear will finish them.' },
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'happy', line: 'An elementary division of labor. Try not to block my line of fire on your way down.' },
      ],
      B: [
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'fierce', line: 'I read the sealed Synod docket before leaving Aurelia, Lucian. You didn’t disobey orders at the Gorge—you refused to bomb a stranded ferry.' },
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'fierce', line: 'Forty families were on that deck. Letting the Synod take my silver lance was the easiest trade I ever made.' },
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'happy', line: 'Would that more scholars in the Observatory had possessed half a Dragoon’s spine.' },
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'happy', line: 'You burned your own royal robes to bring Tala the truth, Archmage. We’re even.' },
      ],
      A: [
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'happy', line: 'Your ice bridge across the water today set up my cleanest jump-strike of the entire campaign!' },
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'fierce', line: 'Precision altitude meets precision geometry. Even the old Imperial Vanguard never fielded a deadlier pair.' },
        { speaker: 'Lucian', spriteKey: 'lucian', mood: 'happy', line: 'Raise a tin mug with me, Corvus—to the exiles who refused to kneel!' },
        { speaker: 'Corvus', spriteKey: 'corvus', mood: 'happy', line: 'And to the free horizon we shall carve above their citadel. Forward, Dragoon.' },
      ],
    },
  },
  'dorian+tala': {
    heroes: ['tala', 'dorian'],
    title: 'Rivals to Aces',
    charm: { C: { crit: 2 }, B: { mag: 2 }, A: { spd: 2, crit: 3 } },
    scenes: {
      C: [
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'Care for a midnight hand by the firelight, Tala? Nine squares, Plus rules—no eagles peeking at my cards from the branches.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Haribon doesn’t need to peek when you tap your boot every time you hold a corner ten, Dorian!' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'fierce', line: 'Slander! A Circle of Four champion has zero tells—though I admit your read of a flank is nearly as sharp on a board as on a cliff.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Deal the cards, tactician. Let’s see if Port Solis finesse beats mountain patience.' },
      ],
      B: [
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'thoughtful', line: 'Confession for the campfire, Falconer. Before you walked into Port Solis, I thought the whole world fit neatly inside tournament brackets.' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'thoughtful', line: 'Watching you risk everything so distant islands could keep their sky… made velvet salon trophies feel remarkably small.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Yet the moment you joined our vanguard, your Trump Seals saved our front line twice in one afternoon.' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'Well, someone had to bring proper tactical elegance to this rebellion. Glad you saved me a seat at the table.' },
      ],
      A: [
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'You called every reinforcement move three turns before their horns even sounded today, Dorian.' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'fierce', line: 'Easy math when I know the Falconer will seize the high ridge on the exact beat my card seals their retreat.' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'Rivals at the card table, aces on the battlefield—best partnership across six floating islands, bar none.' },
        { speaker: 'Tala', spriteKey: 'tala', mood: 'happy', line: 'Deal! Let’s sweep the final board together!' },
      ],
    },
  },
  'dorian+kaelen': {
    heroes: ['kaelen', 'dorian'],
    title: 'Card Sharks of Solis',
    charm: { C: { crit: 2 }, B: { atk: 1, mag: 1 }, A: { spd: 1, crit: 4 } },
    scenes: {
      C: [
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'happy', line: 'Still nursing a grudge over that Same-Plus corner chain back in Port Solis, salon boy?' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'Hardly, Vance—watching a dockside corsair count on his fingers under lantern light was worth double the purse!' },
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'fierce', line: 'Laugh it up, Hale. Out here in the mud, fancy velvet sleeves don’t block halberds.' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'fierce', line: 'Good thing my silver-filigree cards cut sharper than your quips. Watch my flank tomorrow and take notes.' },
      ],
      B: [
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'surprised', line: 'Alright, fair’s fair—pinning that charging lancer mid-stride with a single Trump Seal saved my coat from a very ugly tear.' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'And your flintlock ricochet knocked the archer off the parapet before my cast finished. Not bad for dockside improvisation.' },
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'thoughtful', line: 'Turns out salon champions and alley smugglers read a bluff the exact same way.' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'fierce', line: 'You draw their aggression, I stack the odds. Port Solis finest—from both sides of the harbor.' },
      ],
      A: [
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'happy', line: 'Trigger-blade and gilded cards—name a slicker duo anywhere from Banaue to Stormwall!' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'Statistically impossible. Half the Imperial vanguard folds the moment we step onto the same flank.' },
        { speaker: 'Kaelen Vance', spriteKey: 'kaelen', mood: 'happy', line: 'When the fighting’s done, we open a high-stakes sky-tavern together. You run the tournament bracket, I run the bar.' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'Fifty-fifty split—and I audit your card shuffles personally. Shake on it, partner!' },
      ],
    },
  },
  'dorian+vaan': {
    heroes: ['vaan', 'dorian'],
    title: 'Lucky Draw',
    charm: { C: { spd: 1 }, B: { crit: 3 }, A: { atk: 2, mag: 2 } },
    scenes: {
      C: [
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'Whoa—how do you hurl paper cards clean through iron shields without bending a single corner?!' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'Aether-tempered brass filigree, disciplined wrist snap, and ten thousand hours at the Gilded Lantern, my young friend.' },
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'Teach me! Imagine tossing an ace to cut a treasure pouch loose from thirty paces!' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'First learn not to telegraph your corners in Triad, sky-pirate—then we’ll graduate to throwing aces.' },
      ],
      B: [
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'I must admit, Vaan, your sprint across three elevation tiers today nearly outpaced my own turn calculation.' },
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'fierce', line: 'Can’t trap what they can’t catch! When I dash behind their shield line, they turn right into your Triad Fan!' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'fierce', line: 'Chaos in the front, geometry from the flank. A textbook pincer disguised as a street trick.' },
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'Easy bounty, double payout!' },
      ],
      A: [
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'happy', line: 'When I finally captain my own airship across the cloud-sea, you’re running the observation-deck card lounge, Dorian!' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'An airborne grand salon cruising between all six floating islands? Now you’re speaking my language.' },
        { speaker: 'Vaan', spriteKey: 'vaan', mood: 'fierce', line: 'Deal’s sealed! First voyage stops at every free harbor in the sky!' },
        { speaker: 'Dorian Hale', spriteKey: 'dorian', mood: 'happy', line: 'Only if you let me trim the sails in gold leaf. The house—and our crew—always wins!' },
      ],
    },
  },
};

export const BOND_PAIR_LIST = Object.entries(BOND_PAIRS).map(([id, def]) => ({ id, ...def }));
