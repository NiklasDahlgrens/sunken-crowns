// Sunken Crowns — Multi-Variant Character Voice & Reactive Bark Bank
//
// Every playable hero (and major boss) carries 3 distinct lines per situation so actions never feel repetitive.
// Each line is either a plain string or `{ text, clipId }` when a recorded neural MP3 clip matches it directly.
// `src/voice.js` pulls from each pool via a no-repeat Fisher-Yates shuffle bag.

export const HERO_VOICE_BANKS = {
  tala: {
    speaker: 'Tala',
    spriteKey: 'tala',
    turnStart: [
      'The wind is ours—what’s our play?',
      'Haribon spots an opening!',
      'Stay sharp, everyone—my move!',
    ],
    basicAttack: [
      'Swift as the ridge wind!',
      'Kampilan—cut through!',
      'Don’t blink—here I come!',
    ],
    crit: [
      'Dead center! Nice eye, Haribon!',
      'Felt the tailwind on that strike!',
      'Right through their guard!',
    ],
    kill: [
      'One less threat to Banaue!',
      'Fly clear, Haribon—target down!',
      'That’s how the highland scouts fight!',
    ],
    hurt: [
      'Ngh—solid hit… won’t stop me!',
      'Tch! Watch that flank!',
      'Still standing—keep moving!',
    ],
    lowHp: [
      'Haribon, stay close… I’m running thin!',
      'Need a breather—or a lantern heal!',
      'Not dropping here—not for anything!',
    ],
    healed: [
      'Warm light—thank you!',
      'Back in the fight! Appreciate it!',
      'Just what I needed—let’s push!',
    ],
    focus: [
      'Deep breath… read the wind.',
      'Saving my strength for the clean strike.',
      'Hold steady, Haribon—wait for it.',
    ],
    levelUp: [
      'Stronger wings, sharper steel!',
      'I can feel the Morning Star answering!',
      'Every climb takes us higher!',
    ],
    victory: [
      'The sky holds! Amazing work, everyone!',
      'Haribon’s circling—clear skies ahead!',
      'Another step closer to home. Well fought!',
    ],
    defeat: [
      'No… pull back—we regroup at the Aerie!',
      'Haribon… get them out of here…',
      'Too fierce this time… we’ll come back sharper.',
    ],
    cityArrive: [
      'Breathe that sky-air—let’s see what’s waiting here!',
      'Haribon’s already scouting the rooftops.',
      'Fresh cobblestones and plenty of secrets to uncover.',
    ],
    rest: [
      'Ahh… nothing beats a warm hearth after a march.',
      'Haribon’s finally dozing off. Ready for tomorrow!',
      'Catch your breath, everyone—we earned this rest.',
    ],
    shop: [
      'Fine craftsmanship—that’ll serve us well in the clouds!',
      'Lighter balance, sharper edge. Good pick!',
      'Gold well spent when steel keeps you alive.',
    ],
    secret: [
      'Aha! Good thing Haribon spotted that glint!',
      'Hidden right under everyone’s nose!',
      'Always pays to check the quiet corners!',
    ],
    triadWin: [
      'Read your whole hand! Great match!',
      'Sky-island tactics work on the board too!',
      'Ha! Even Haribon saw that corner flip coming!',
    ],
    triadLose: [
      'Oof—you set that combo trap well! Rematch soon!',
      'Alright, alright—you caught me napping on that corner.',
      'Fair win! Next deck I bring won’t go down easy.',
    ],
  },

  kaelen: {
    speaker: 'Kaelen Vance',
    spriteKey: 'kaelen',
    turnStart: [
      'Alright, who’s feeling unlucky today?',
      'Flint’s primed. Point me at the trouble, boss.',
      'Step aside—corsair coming through.',
    ],
    basicAttack: [
      'Only missed on purpose!',
      'Watch your footing!',
      'Steel and powder—classic combo!',
    ],
    crit: [
      'Bullseye! Now THAT’S a corsair’s gambit!',
      'Sparked right on the trigger—beauty!',
      'Did everybody see that? Tell me you saw that!',
    ],
    kill: [
      'Down you go—try a softer landing next time.',
      'Scratch one off the ledger!',
      'Smooth, clean, and right on schedule.',
    ],
    hurt: [
      'Hey! Watch the coat—do you know what this costs?!',
      'Gah—alright, that one stung!',
      'Cheap shot! You’re next on my list.',
    ],
    lowHp: [
      'Uh, boss? Running a little low on luck over here!',
      'Not the prettiest scrape I’ve been in…',
      'Little help before I ruin my good jacket?',
    ],
    healed: [
      'Lifesaver! Drinks are on me back in Port Solis.',
      'Ah—much better. Back in business!',
      'Knew I kept you around for a reason!',
    ],
    focus: [
      'Reloading the chamber… give me a second.',
      'Steady hand, fresh powder.',
      'Patience pays—lining up the real shot.',
    ],
    levelUp: [
      'Still getting faster! Who says old corsairs can’t learn?',
      'Sharper eye, hotter trigger—watch out!',
      'Now we’re talking!',
    ],
    victory: [
      'Not a scratch on the coat—mostly. Good haul!',
      'That’s how you clear a deck, folks!',
      'Easy money… well, alright, moderately hard money.',
    ],
    defeat: [
      'Tch… bad roll of the dice…',
      'Gotta fold this hand… fall back!',
      'Owe them a proper payback for this…',
    ],
    cityArrive: [
      'Smells like harbor spice and questionable card tables.',
      'Keep one hand on your coin purse, boss—I’ll handle the charm.',
      'Plenty of rooftops here if we ever need a quick exit.',
    ],
    rest: [
      'Finally—soft pillows and zero cannon fire.',
      'Wake me if someone starts a tournament.',
      'Feels good to kick off the boots for an hour.',
    ],
    shop: [
      'Now THAT’S an upgrade worth every coin!',
      'Try not to smile too hard, merchant—you’re robbing us blind.',
      'Polished steel and loaded chambers. Ready to roll!',
    ],
    secret: [
      'Ho-ho! Smuggler’s instinct never misses!',
      'Finders keepers—oldest law of the sky-lanes!',
      'Look what someone tried to stash away!',
    ],
    triadWin: [
      'Never bet cards against a sky-corsair!',
      'Clean sweep! Want to double the stakes?',
      'That Plus combo was pure poetry.',
    ],
    triadLose: [
      'Hey, are you sure those cards aren’t weighted?!',
      'Alright, nice flip… my luck’s just warming up.',
      'Keep smiling—I’m taking that card back next round.',
    ],
  },

  astrid: {
    speaker: 'Astrid',
    spriteKey: 'astrid',
    turnStart: [
      'Stand behind my shield—I hold this ground.',
      'The Golden Rose does not waver.',
      'Give the order, Tala. My blade is ready.',
    ],
    basicAttack: [
      'Yield before the Rose!',
      'Hold the line—strike true!',
      'For the borderlands!',
    ],
    crit: [
      'Honor guides my edge!',
      'Shatter their formation!',
      'A decisive blow—press the advantage!',
    ],
    kill: [
      'Lay down your arms—your fight is over.',
      'The line is secure!',
      'Another threat turned aside.',
    ],
    hurt: [
      'Merely a dent in the plate!',
      'Is that all the Empire taught you?!',
      'I can take far worse—keep pushing!',
    ],
    lowHp: [
      'My shield still holds… even if my knees shake.',
      'Do not worry for me—protect the flank!',
      'I will not yield this step…!',
    ],
    healed: [
      'My gratitude—the vanguard stands firm!',
      'Strength renewed. Back to the front!',
      'Bless your lantern—that saved the line.',
    ],
    focus: [
      'Steadying my stance… watching every angle.',
      'Breath in, shield raised—let them come.',
      'Gathering resolve for the next clash.',
    ],
    levelUp: [
      'Discipline bears fruit—my oath grows stronger.',
      'Better steel, steadier arm.',
      'I will shield everyone even better now.',
    ],
    victory: [
      'A disciplined victory. Check on the wounded first.',
      'The Golden Rose endures—well fought, companions!',
      'Every step we held kept the sky safe.',
    ],
    defeat: [
      'Forgive me… my shield broke…',
      'Sound the retreat—keep Tala safe!',
      'We will mend our steel and stand again.',
    ],
    cityArrive: [
      'Orderly streets—and good stone for a garrison.',
      'Let us check the local board; folk here may need a shield.',
      'A welcome sight after the frontier trails.',
    ],
    rest: [
      'Armor oiled, straps tightened, spirits restored.',
      'Even a knight must set down the shield between marches.',
      'A quiet hearth reminds us what we fight to protect.',
    ],
    shop: [
      'Solid forging—this will turn an Imperial halberd.',
      'Well-balanced weight. Ready for inspection.',
      'Good gear saves lives on the bridge.',
    ],
    secret: [
      'An unexpected cache—well spotted!',
      'Honor to the keen eye that uncovered this.',
      'That will strengthen our company considerably.',
    ],
    triadWin: [
      'Tactical positioning wins at the card table as well.',
      'A well-played match—my compliments.',
      'Hold the center, secure the corners. Textbook.',
    ],
    triadLose: [
      'A sharp counter-maneuver. I concede the board.',
      'You outflanked my hand cleanly—well played.',
      'I clearly need more practice against Same rules…',
    ],
  },

  lucian: {
    speaker: 'Lucian',
    spriteKey: 'lucian',
    turnStart: [
      'High ground’s calling—let’s fly.',
      'Point out the heaviest armor. I’ll crack it.',
      'Don’t blink when I jump.',
    ],
    basicAttack: [
      'Watch your head!',
      'Long reach beats heavy steel!',
      'Spear point coming through!',
    ],
    crit: [
      'Pierced clean through the breastplate!',
      'Feel the wind behind that lance!',
      'Boom! Try blocking gravity!',
    ],
    kill: [
      'Landed the drop—target cleared!',
      'Should’ve looked up.',
      'Nothing outruns a Dragoon’s spear.',
    ],
    hurt: [
      'Tch—clipped my wing!',
      'Good hit—won’t land a second one!',
      'Heh… finally someone swings back.',
    ],
    lowHp: [
      'Rough landing… need altitude fast.',
      'Alright, armor’s rattled—could use a mend!',
      'Still got one more jump left in me…',
    ],
    healed: [
      'Much obliged—back to the clouds!',
      'Feels like a fresh tailwind. Thanks!',
      'Good save—I owe you a flank cover.',
    ],
    focus: [
      'Bending the knees… gauging the leap.',
      'Waiting for the wind gust to peak.',
      'Catching my breath before the next dive.',
    ],
    levelUp: [
      'Higher leap, harder drop!',
      'The old Dragoon Corps couldn’t touch this form.',
      'Sharper than ever.',
    ],
    victory: [
      'Clean landing! Not bad for an exile’s squad.',
      'Cleared the ridge before sunset. Who’s next?',
      'Nothing like open sky after a sharp fight.',
    ],
    defeat: [
      'Grounded… damn it…',
      'Pull back to the cliffs—we’ll regroup!',
      'Misjudged the drop… my mistake.',
    ],
    cityArrive: [
      'Nice updrafts around these towers.',
      'Quiet enough—let’s see who’s posting bounties.',
      'Good vantage points up on those roofs.',
    ],
    rest: [
      'Muscles unknotted, lance polished. Ready to leap again.',
      'Didn’t realize how sore my shoulders were.',
      'Warm fire beats sleeping on canyon rock.',
    ],
    shop: [
      'Lighter shaft, meaner tip—just how I like it.',
      'That’ll punch straight through Templar plate.',
      'Worth every coin.',
    ],
    secret: [
      'Heh—always pays to climb a little higher.',
      'Hidden treasure on a sky-isle? Classic.',
      'Nice eye—good find!',
    ],
    triadWin: [
      'Dropped the winning card right from above!',
      'Ha! Didn’t see that corner sweep coming, did you?',
      'Good game—my lance and my deck both hit hard.',
    ],
    triadLose: [
      'Tch—walked right into that combo chain.',
      'Fair play. Cards are trickier than canyon winds.',
      'Next round I’m bringing my Dragoon card.',
    ],
  },

  elowen: {
    speaker: 'Elowen',
    spriteKey: 'elowen',
    turnStart: [
      'My lantern burns bright—stay close!',
      'Who needs mending, or a bit of light?',
      'I’m right behind you all.',
    ],
    basicAttack: [
      'Stand back from my friends!',
      'Sanctuary spark—away with you!',
      'Grace can sting when it must!',
    ],
    crit: [
      'Radiant brilliance! Oh—did that work?!',
      'Dawn’s light strikes true!',
      'Not so fragile after all!',
    ],
    kill: [
      'May you find gentler skies ahead.',
      'Rest now—the battle is done for you.',
      'Light clears the shadow.',
    ],
    hurt: [
      'Ah—! Careful of the lantern!',
      'Ooh, that bruised… I’m alright!',
      'Don’t worry about me—keep the line!',
    ],
    lowHp: [
      'My flame is flickering… need a moment!',
      'A little closer to cover, please…',
      'I can’t mend anyone if I fall—stay steady!',
    ],
    healCast: [
      'Warmth and peace—let your wounds close!',
      'Breathe easy—the lantern’s got you!',
      'Rise again, renewed in light!',
    ],
    healed: [
      'Oh, how soothing—thank you!',
      'The warmth returns! Ready to help again.',
      'So kind—my flame is steady once more.',
    ],
    focus: [
      'Trimming the wick… gathering lantern light.',
      'A quiet prayer restores the spirit.',
      'Drawing breath—my magic is returning.',
    ],
    levelUp: [
      'My lantern glows brighter than ever!',
      'I can protect even more of our friends now!',
      'Such warm, gentle strength.',
    ],
    victory: [
      'Everyone is safe! Come, let me tend those scrapes.',
      'The dawn breaks gently over us. Well done!',
      'Thank goodness—nobody left behind!',
    ],
    defeat: [
      'Oh no… my lantern went dark…',
      'Please—retreat safely, everyone…',
      'We’ll heal our wounds and try again together.',
    ],
    cityArrive: [
      'What lovely lanterns along the eaves!',
      'Let’s greet the townsfolk—they always have warm stories.',
      'A peaceful breeze welcomes us here.',
    ],
    rest: [
      'Herbal tea and warm blankets—the very best medicine.',
      'Everyone looks so much brighter already!',
      'Sleep well, friends; I’ll keep a night-light burning.',
    ],
    shop: [
      'What thoughtful handiwork—thank the smith!',
      'This will keep everyone much safer out there.',
      'A charming piece—and wonderfully practical!',
    ],
    secret: [
      'Oh! Look what was tucked away here!',
      'What a lovely little wonder!',
      'Curiosity brings the sweetest gifts.',
    ],
    triadWin: [
      'Oh! Did I win? What a delightful game!',
      'Gentle patience wins the board too!',
      'Thank you for playing—shall we have tea after?',
    ],
    triadLose: [
      'Oh my, what a clever flip! Well played!',
      'You caught my corner so gracefully!',
      'I’ll study my deck a little closer for next time.',
    ],
  },

  corvus: {
    speaker: 'Corvus',
    spriteKey: 'corvus',
    turnStart: [
      'The constellations align—watch closely.',
      'Give me a cluster of plate armor and stand clear.',
      'Let us conclude this efficiently.',
    ],
    basicAttack: [
      'Ash to ash.',
      'Step back—this burns.',
      'An elementary equation.',
    ],
    crit: [
      'Resonance achieved—incinerate!',
      'Precisely as the star-charts predicted!',
      'A catastrophic flaw in their wards.',
    ],
    kill: [
      'Reduced to quiet embers.',
      'Calculated. Next variable?',
      'Their resistance was purely theoretical.',
    ],
    hurt: [
      'Tch—crude, uncultured violence.',
      'Careful—you nearly singed my sleeve!',
      'An irritating miscalculation…',
    ],
    lowHp: [
      'My wards are fraying—Elowen, if you please.',
      'Not ideal… I require distance immediately.',
      'This robe was NOT meant for frontline melee.',
    ],
    healed: [
      'Acceptable timing. My thanks.',
      'Ah—thermal equilibrium restored.',
      'You keep me standing, I keep them burning. Fair trade.',
    ],
    focus: [
      'Channeling ambient aether… do not interrupt.',
      'Recalibrating the rune circle.',
      'Patience—the next spell will end this.',
    ],
    levelUp: [
      'Deeper resonance… fascinating.',
      'Even Magister Orsolo would raise an eyebrow at this.',
      'Knowledge refined into raw flame.',
    ],
    victory: [
      'Inevitably, reason—and fire—prevail.',
      'Minimal singeing. A textbook engagement.',
      'Let us see what artifacts they left behind.',
    ],
    defeat: [
      'Impossible… our equations were sound…',
      'Tactical withdrawal—preserve our strength!',
      'A bitter setback. Next time, we burn hotter.',
    ],
    cityArrive: [
      'Intriguing architecture. Let us inspect the local archives.',
      'The aether currents here feel unusually crisp.',
      'Try not to wander into trouble without checking the map.',
    ],
    rest: [
      'A quiet cup of dark tea and steady mana. Splendid.',
      'Even forbidden arcanists require eight hours of sleep.',
      'Mind cleared, runes refreshed.',
    ],
    shop: [
      'Superior aether conductivity—yes, that will do nicely.',
      'Finally, a merchant with actual standards.',
      'A wise investment in overwhelming firepower.',
    ],
    secret: [
      'Aha—precisely the anomaly I suspected.',
      'Most travelers walk straight past marvels like this.',
      'Remarkable! Into the satchel it goes.',
    ],
    triadWin: [
      'Nine squares, finite permutations—inevitable victory.',
      'Checkmate… or rather, full board control.',
      'Elementary arithmetic, really.',
    ],
    triadLose: [
      'Hmph. A statistically improbable sequence of flips.',
      'Clearly I underestimated that regional rule.',
      'A fascinating reversal—allow me one rematch.',
    ],
  },

  vaan: {
    speaker: 'Vaan',
    spriteKey: 'vaan',
    turnStart: [
      'My turn already? Let’s tear it up!',
      'Sky-pirate coming through—watch this!',
      'I’ve got the fastest boots on this island!',
    ],
    basicAttack: [
      'Too slow!',
      'Catch me if you can!',
      'Here’s a little Rabanastre style!',
    ],
    crit: [
      'Whoa—nailed it! Did you see that spark?!',
      'Right in the sweet spot! Jackpot!',
      'That’s what real speed hits like!',
    ],
    kill: [
      'And stay down! Got any treasure on you?',
      'Boom! Another win for the sky-pirates!',
      'Too fast for ’em!',
    ],
    hurt: [
      'Ow! Hey, watch the face!',
      'Whoa—okay, they’ve got a mean swing!',
      'Not cool! My turn to hit back!',
    ],
    lowHp: [
      'Uh-oh—getting dizzy here! Anyone got a potion?!',
      'Balthier would never let me live this down…',
      'Hanging in there—just barely!',
    ],
    healed: [
      'Awesome—feels like brand new! Thanks!',
      'Back at full speed! Let’s go!',
      'You’re the best—I owe you one!',
    ],
    focus: [
      'Catching my breath… charging up the Mist!',
      'Just wait ’til my Quickening’s ready!',
      'Deep breath—saving up for something flashy!',
    ],
    levelUp: [
      'Yeah! Feeling way stronger—look out, skies!',
      'One step closer to my own airship!',
      'Level up! Nobody’s catching me now!',
    ],
    victory: [
      'Yeah!! We totally crushed it—check the loot!',
      'That was awesome! Where’s the next adventure?',
      'Sky-pirate legend in the making right here!',
    ],
    defeat: [
      'No way… we’re not done yet…',
      'Time for a strategic dash—run for it!',
      'Ugh, hate losing… next time we win for sure!',
    ],
    cityArrive: [
      'Whoa, check out this place! Gotta be airships around here!',
      'Bet there’s hidden treasure tucked in some alley!',
      'New island, new loot—let’s explore!',
    ],
    rest: [
      'Man, I was starving! Ready for round two!',
      'Best nap ever—let’s hit the streets!',
      'Full energy again! Who wants to race?',
    ],
    shop: [
      'Shiny! Definitely worth the Gil—uh, Gold!',
      'Whoa, look at the edge on that thing!',
      'Sweet gear! Can’t wait to try it out!',
    ],
    secret: [
      'Jackpot!! My treasure radar never lies!',
      'Score! Hidden loot is the best kind of loot!',
      'Ha! Found it before Kaelen did!',
    ],
    triadWin: [
      'Yes! Flipped the whole board—I’m a natural!',
      'Hand over that card! Awesome game!',
      'Wait ’til I tell Penelo I’m a card champ too!',
    ],
    triadLose: [
      'Aww, come on! I almost had that last corner!',
      'Wait, Same AND Plus?! No wonder you got me!',
      'Rematch! I’m winning that one back!',
    ],
  },

  dorian: {
    speaker: 'Dorian Hale',
    spriteKey: 'dorian',
    turnStart: [
      'Let’s see what the deck gives us this turn.',
      'Nine squares or a battlefield—I already read three moves ahead.',
      'Step aside, amateurs. Time to stack the odds!',
    ],
    basicAttack: [
      'Take a card!',
      'Clean flick—right between the seams!',
      'Corner claimed!',
    ],
    crit: [
      'Ace high—read ’em and weep!',
      'Natural ten! Did you see that edge?!',
      'House always collects with interest!',
    ],
    kill: [
      'Table cleared. Next challenger?',
      'Outplayed from the opening draw.',
      'Fold ’em—that hand is over!',
    ],
    hurt: [
      'Tch—watch the coat, that’s Port Solis silk!',
      'Alright, decent counter-play…',
      'Not bad—now watch how a pro answers!',
    ],
    lowHp: [
      'Odds are getting razor-thin here… Elowen, a little grace?',
      'Playing on my last trump card… stay sharp!',
      'Never let ’em see you sweat… even when it stings.',
    ],
    healed: [
      'Back in the game—much obliged!',
      'Fresh hand, fresh fortune! Thanks!',
      'Just the lifeline a tactician needed.',
    ],
    focus: [
      'Shuffling the deck… wait for the reveal.',
      'Holding my trump for the perfect turn.',
      'Counting every tile on the board…',
    ],
    levelUp: [
      'Sharp minds only get sharper!',
      'Circle of Four? Try Circle of One!',
      'Another ace added to the sleeve!',
    ],
    victory: [
      'Clean sweep! Drinks are on the house!',
      'Told you the odds were ours from turn one!',
      'Every card fell right into place.',
    ],
    defeat: [
      'Impossible… misread the final flip…',
      'Cut our losses—we live to deal another day!',
      'Ugh… even pros hit a cold streak.',
    ],
    cityArrive: [
      'New island, new tables—let’s see who plays Triad around here.',
      'Not a bad skyline. Let’s check the shops before Kaelen buys junk.',
      'Feels like fortune is blowing our way today!',
    ],
    rest: [
      'Crisp sheets and fresh tea—now that’s civilized campaigning.',
      'Deck cleaned, sleeves pressed—ready to roll!',
      'Nothing beats a proper rest between matches.',
    ],
    shop: [
      'Exquisite craftsmanship—worth every gold coin.',
      'Aha! Try finding quality like this in the borderlands.',
      'Invest in the best gear and victory pays for itself.',
    ],
    secret: [
      'Aha—knew there was an ace tucked away here!',
      'Sharp eyes spot what everyone else walks past.',
      'A hidden prize? Don’t mind if we do!',
    ],
    triadWin: [
      'Flawless! Did you doubt the Circle of Four for a second?',
      'Same, Plus, Combo—all in a day’s work!',
      'Check the corners, friend—you never had a shot!',
    ],
    triadLose: [
      'Wait—how did you flip THAT corner?! …Fine, well played.',
      'Hmph. Beginner’s luck—deal another hand immediately!',
      'Alright, alright… you earned that card. Rematch soon!',
    ],
  },
};

export const BOSS_VOICE_BANKS = {
  archon_valerius: {
    speaker: 'Archon Valerius',
    spriteKey: 'archon_valerius',
    turnStart: [
      'Stormwall has never bowed—hold the ramparts!',
      'The eastern gale answers my banner!',
      'Step forward and test your steel against thunder!',
    ],
    basicAttack: [
      'Meet the thunder head-on!',
      'Show me the strength of the free isles!',
      'Iron and lightning—break their line!',
    ],
    crit: [
      'Thunder strikes where discipline falters!',
      'Feel the full weight of the Eastern Wall!',
      'A marshal’s spear leaves no room for doubt!',
    ],
    kill: [
      'Stand down—you fought with honor.',
      'Stormwall claims this ground!',
      'Yield before the tempest, borderlander!',
    ],
    hurt: [
      'Hah! Good edge—keep pressing!',
      'Solid steel! No wonder Alaric fell!',
      'A worthy blow—now answer mine!',
    ],
    lowHp: [
      'My armor cracks, yet Stormwall still stands!',
      'Not one step back while the turbines turn!',
      'Show me everything you’ve got, Falconer!',
    ],
    defeat: [
      'Hah… well struck. The free skies have earned their passage.',
      'Lower your spears, soldiers… they fight with true honor.',
      'Stormwall yields to the brighter dawn…',
    ],
  },

  inquisitor_vespera: {
    speaker: 'High Inquisitor Vespera',
    spriteKey: 'inquisitor_vespera',
    turnStart: [
      'Order preserves the clouds. Watch the hourglass.',
      'Every reckless step draws closer to stasis.',
      'The First Vault does not suffer chaos.',
    ],
    basicAttack: [
      'No rebel opens the First Vault.',
      'Silence beneath the bronze veil!',
      'Eclipse resonance—bind their motion!',
    ],
    crit: [
      'Frozen between heartbeats—precisely calculated.',
      'Your defiance shatters against timeless law!',
      'Witness the stillness that saved these skies!',
    ],
    kill: [
      'Rest in quiet stasis.',
      'One less spark to threaten the Anchor.',
      'The Vault’s verdict is absolute.',
    ],
    hurt: [
      'Tch—persistent embers…',
      'You dare crack the bronze seal?!',
      'Reckless fury—nothing more!',
    ],
    lowHp: [
      'Impossible… my eclipse wards are fracturing!',
      'You do not comprehend what you are unsealing!',
      'Hold the gallery—the Anchor must remain locked!',
    ],
    defeat: [
      'My eclipse veil… undone by lantern light and wind…',
      'Perhaps… stillness was never true peace…',
      'Then face the Summit—and prove me wrong…',
    ],
  },

  sovereign_echo: {
    speaker: 'The Sovereign Core',
    spriteKey: 'sovereign_echo',
    turnStart: [
      'WEIGH THE CROWN AGAINST THE SKY.',
      'THE FIRST ANCHOR MEASURES EVERY HEART.',
      'SPEAK YOUR ANSWER IN STEEL AND LIGHT.',
    ],
    basicAttack: [
      'WITNESS THE FIRST LIGHT.',
      'WILL YOUR BONDS ENDURE?',
      'THE OLD THRONE TESTS THE LIVING.',
    ],
    crit: [
      'RADIANCE UNYIELDING—STAND OR FALL.',
      'SEVEN CENTURIES OF FIRE ANSWER.',
      'THE SKY DEMANDS UNBROKEN RESOLVE.',
    ],
    kill: [
      'ONE FLAME DIMS—DO THE OTHERS HOLD?',
      'A CROWN CANNOT REST ON FRACTURED WILL.',
      'RISE AGAIN, OR YIELD THE SUMMIT.',
    ],
    hurt: [
      'A SHARP RESONANCE—THE ANCHOR HEARS YOU.',
      'MORTAL STEEL STRIKES TRUE.',
      'YOUR LIGHT ANSWERS THE FIRST CROWN.',
    ],
    lowHp: [
      'THE ANCIENT SEALS GIVE WAY—SHOW YOUR FINAL DAWN.',
      'NO TYRANT EVER REACHED THIS HEIGHT.',
      'ONE LAST RECKONING BEFORE THE SKIES GO FREE.',
    ],
    defeat: [
      'ANSWER ACCEPTED. FLY FREE, HEIRS OF DAWN.',
      'THE FIRST SKY-ANCHOR SINGS IN HARMONY.',
      'THE CROWN IS YOURS TO SHARE—NO LONGER TO RULE.',
    ],
  },
};

// Multi-variant battle cries for special skills (index 0 always matches the recorded base cut-in MP3).
export const SKILL_VOICE_VARIANTS = {
  haribon_dive: [
    { text: 'Haribon—take the sky!', clipId: 'cutin_haribon_dive' },
    { text: 'No ledge can hide you—Haribon, strike!', clipId: 'cutin_haribon_dive_v2' },
    { text: 'Eyes on the target—dive straight down!', clipId: 'cutin_haribon_dive_v3' },
  ],
  gale_kampilan: [
    { text: 'Feel the highland gale!', clipId: 'cutin_gale_kampilan' },
    { text: 'Winds of Banaue—carry my blade!', clipId: 'cutin_gale_kampilan_v2' },
    { text: 'Ride the updraft—cut clean through!', clipId: 'cutin_gale_kampilan_v3' },
  ],
  trigger_draw: [
    { text: 'Hammer back—Trigger Draw!', clipId: 'cutin_trigger_draw' },
    { text: 'Spark the flint—point-blank!', clipId: 'cutin_trigger_draw_v2' },
    { text: 'One pull, zero mercy—Trigger Draw!', clipId: 'cutin_trigger_draw_v3' },
  ],
  concussion_shot: [
    { text: 'Hope you know how to fly!', clipId: 'cutin_concussion_shot' },
    { text: 'Clear the deck—Breaker Shot!', clipId: 'cutin_concussion_shot_v2' },
    { text: 'Take a step back—way back!', clipId: 'cutin_concussion_shot_v3' },
  ],
  oath_cleave: [
    { text: 'By the Golden Rose—fall!', clipId: 'cutin_oath_cleave' },
    { text: 'My oath is unbroken—yield!', clipId: 'cutin_oath_cleave_v2' },
    { text: 'For every village you threatened—cleave!', clipId: 'cutin_oath_cleave_v3' },
  ],
  rose_aegis: [
    { text: 'None fall beneath my shield!', clipId: 'cutin_rose_aegis' },
    { text: 'Golden Rose—stand unshaken!', clipId: 'cutin_rose_aegis_v2' },
    { text: 'Rally to my banner—hold the line!', clipId: 'cutin_rose_aegis_v3' },
  ],
  sky_jump: [
    { text: 'From above the storm!', clipId: 'cutin_sky_jump' },
    { text: 'Look up—too late!', clipId: 'cutin_sky_jump_v2' },
    { text: 'Gravity’s on my side—Sky-Jump!', clipId: 'cutin_sky_jump_v3' },
  ],
  dragon_sweep: [
    { text: 'Piercing straight through!', clipId: 'cutin_dragon_sweep' },
    { text: 'Line ’em up—Wyvern Pierce!', clipId: 'cutin_dragon_sweep_v2' },
    { text: 'No shield stops this thrust!', clipId: 'cutin_dragon_sweep_v3' },
  ],
  crimson_flare: [
    { text: 'Watch the heavens burn!', clipId: 'cutin_crimson_flare' },
    { text: 'Ignite the circle—Crimson Flare!', clipId: 'cutin_crimson_flare_v2' },
    { text: 'Reduced to starlit ash!', clipId: 'cutin_crimson_flare_v3' },
  ],
  frost_bind: [
    { text: 'Frozen in the ash!', clipId: 'cutin_frost_bind' },
    { text: 'Time slows to frost—stand still!', clipId: 'cutin_frost_bind_v2' },
    { text: 'Winter claims your next breath!', clipId: 'cutin_frost_bind_v3' },
  ],
  sanctuary_cure: [
    { text: 'Lantern of dawn—mend them!', clipId: 'cutin_sanctuary_cure' },
    { text: 'Warmth of Sanctuary—heal every wound!', clipId: 'cutin_sanctuary_cure_v2' },
    { text: 'Breathe again—the dawn is with you!', clipId: 'cutin_sanctuary_cure_v3' },
  ],
  hallowed_ray: [
    { text: 'Light of Sanctuary—smite!', clipId: 'cutin_hallowed_ray' },
    { text: 'Pure dawn—banish the dark!', clipId: 'cutin_hallowed_ray_v2' },
    { text: 'Answer to the morning light!', clipId: 'cutin_hallowed_ray_v3' },
  ],
  pilfer_strike: [
    { text: 'Too slow—I’ll take that!', clipId: 'cutin_pilfer_strike' },
    { text: 'Light fingers, faster blade!', clipId: 'cutin_pilfer_strike_v2' },
    { text: 'Appreciate the donation!', clipId: 'cutin_pilfer_strike_v3' },
  ],
  red_spiral: [
    { text: 'Quickening—RED SPIRAL!!', clipId: 'cutin_red_spiral' },
    { text: 'Mist is surging—RED SPIRAL!!', clipId: 'cutin_red_spiral_v2' },
    { text: 'Catch the cyclone—RED SPIRAL!!', clipId: 'cutin_red_spiral_v3' },
  ],
  triad_fan: [
    { text: 'Read ’em and weep—Triad Fan!', clipId: 'cutin_triad_fan' },
    { text: 'Silver edges, clean sweep—Triad Fan!', clipId: 'cutin_triad_fan_v2' },
    { text: 'Check the corners—here comes the fan!', clipId: 'cutin_triad_fan_v3' },
  ],
  trump_seal: [
    { text: 'Corner locked—Trump Seal!', clipId: 'cutin_trump_seal' },
    { text: 'Ace of the Astral—hold still!', clipId: 'cutin_trump_seal_v2' },
    { text: 'Your turn’s over—Trump Seal!', clipId: 'cutin_trump_seal_v3' },
  ],
  radiant_sunder: [
    { text: 'Kneel before the Sun Crown!', clipId: 'cutin_radiant_sunder' },
    { text: 'Witness sovereign judgment!', clipId: 'cutin_radiant_sunder_v2' },
    { text: 'The sky bows to one throne!', clipId: 'cutin_radiant_sunder_v3' },
  ],
  valerius_judgment: [
    { text: 'Stormwall obeys iron—Thunder Verdict!', clipId: 'cutin_valerius_judgment' },
    { text: 'Turbines at full gale—Stormwall Verdict!', clipId: 'cutin_valerius_judgment_v2' },
    { text: 'Answer the eastern lightning—strike!', clipId: 'cutin_valerius_judgment_v3' },
  ],
  eclipse_seal: [
    { text: 'Silence under the Eclipse Veil!', clipId: 'cutin_eclipse_seal' },
    { text: 'Time halts by Vault decree—Eclipse Seal!', clipId: 'cutin_eclipse_seal_v2' },
    { text: 'Bronze shadow, freeze their dawn!', clipId: 'cutin_eclipse_seal_v3' },
  ],
  crown_decree: [
    { text: 'JUDGMENT OF THE FIRST SKY-ANCHOR!', clipId: 'cutin_crown_decree' },
    { text: 'FIRST CROWN RAY—BEHOLD THE DAWN!', clipId: 'cutin_crown_decree_v2' },
    { text: 'ENDURE THE SOVEREIGN LIGHT!', clipId: 'cutin_crown_decree_v3' },
  ],
};

// City-specific flavor remarks when arriving on each sky-island!
export const CITY_ARRIVAL_REMARKS = {
  banaue_aerie: [
    { heroId: 'tala', text: 'Home sweet terraces—Haribon always flies happiest above Banaue.' },
    { heroId: 'kaelen', text: 'Quiet mountain air, honest folk, and a free hearth—hard to beat.' },
    { heroId: 'astrid', text: 'Every lantern burning in this valley is a promise kept.' },
  ],
  port_solis: [
    { heroId: 'kaelen', text: 'Port Solis! Try not to spend everything at the Card Bazaar, boss.' },
    { heroId: 'vaan', text: 'Look at all those sky-dock rigs! This is my kind of harbor!' },
    { heroId: 'tala', text: 'Busy docks and sharp traders—let’s check the smithy and the board.' },
  ],
  watchtower_outpost: [
    { heroId: 'lucian', text: 'Red Gorge winds still howl the same way. Watch the ledges.' },
    { heroId: 'elowen', text: 'The beacon burns steady now—folks out here can breathe easy.' },
    { heroId: 'tala', text: 'High cliffs and long sightlines—ideal scouting country.' },
  ],
  observatory_quarter: [
    { heroId: 'corvus', text: 'The brass orrery still turns… strange to walk these halls again.' },
    { heroId: 'astrid', text: 'Grand stone and starlight—let us see what the scholars need.' },
    { heroId: 'tala', text: 'You can almost touch the constellations from this terrace!' },
  ],
  mist_hollow: [
    { heroId: 'tala', text: 'Above the cloud-sea… even Haribon flies softly here.' },
    { heroId: 'elowen', text: 'The mist shimmers with ancient grace. Stay close together.' },
    { heroId: 'corvus', text: 'Pure sky-anchor resonance—few mortals ever set foot this high.' },
  ],
  stormwall_bastion: [
    { heroId: 'tala', text: 'Stormwall Bastion! Look at those colossal golden wind-turbines spinning above the clouds!' },
    { heroId: 'astrid', text: 'The eastern wall stands unbroken—let us meet Marshal Valerius with honor.' },
    { heroId: 'dorian', text: 'Stormwall’s Grand Cup tables await! Let’s inspect the Rune-Forge first.' },
  ],
};
