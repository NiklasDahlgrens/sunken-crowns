// Sunken Crowns — Open-World Sky-Archipelago Cities, NPCs, Shops, Quests, Secrets, World Events & Achievements

export const REPUTATION_RANKS = [
  { rank: 1, minRep: 0, title: 'Sky-Wanderer', perk: 'Begin your journey in Banaue Aerie.' },
  { rank: 2, minRep: 45, title: 'Aerie Scout', perk: 'Unlocks Banaue Forge & expanded curio cards.' },
  { rank: 3, minRep: 110, title: 'Silver Tactician', perk: 'Unlocks Port Solis Open Tournament & rare stock.' },
  { rank: 4, minRep: 200, title: 'Solis Card Shark', perk: 'Unlocks Observatory Invitational & specialty relics.' },
  { rank: 5, minRep: 340, title: 'Sky-Marshal', perk: 'Whispers reveal the hidden isle of Mist-Hollow.' },
  { rank: 6, minRep: 520, title: 'Sovereign Grandmaster', perk: 'Legend of every tavern & citadel across the skies.' },
];

export function getReputationRank(rep = 0) {
  let current = REPUTATION_RANKS[0];
  let next = REPUTATION_RANKS[1];
  for (let i = 0; i < REPUTATION_RANKS.length; i++) {
    if (rep >= REPUTATION_RANKS[i].minRep) {
      current = REPUTATION_RANKS[i];
      next = REPUTATION_RANKS[i + 1] || null;
    }
  }
  return { current, next };
}

// =========================================================================
// SHOPS ACROSS THE ARCHIPELAGO (Card · Equipment · Specialty · Secret)
// =========================================================================
export const WORLD_SHOPS = {
  mina_curios: {
    id: 'mina_curios',
    cityId: 'banaue_aerie',
    name: 'Mina’s Curio & Card Stall',
    kind: 'card',
    kindLabel: 'Card Shop',
    keeper: 'Mina',
    spriteKey: 'elowen',
    greeting: '“Fresh hand-painted Triad cards from travelers passing the arch! Build a stronger hand before challenging Kaelen.”',
    packs: [
      { id: 'aerie_pack', minRep: 0 },
      { id: 'solis_pack', minRep: 110 },
    ],
    cards: [
      { id: 'crimson_lancer', minRep: 0 },
      { id: 'imperial_archer', minRep: 0 },
      { id: 'haribon', minRep: 45 },
      { id: 'banaue_arch', minRep: 45 },
      { id: 'tala_card', minRep: 110 },
    ],
    items: [],
  },
  aerie_forge: {
    id: 'aerie_forge',
    cityId: 'banaue_aerie',
    name: 'Banaue Village Smithy',
    kind: 'equipment',
    kindLabel: 'Equipment Shop',
    keeper: 'Smith Gardo',
    spriteKey: 'soldier',
    greeting: '“Imperial spears at our border? Take real highland iron—that worn scouting knife won’t cut plate.”',
    items: [
      { id: 'iron_kampilan', minRep: 0 },
      { id: 'flintlock_saber', minRep: 0 },
      { id: 'sky_scout_tunic', minRep: 0 },
      { id: 'highland_chainmail', minRep: 0 },
      { id: 'vanguard_halfplate', minRep: 45 },
      { id: 'wolf_fur_coat', minRep: 45 },
      { id: 'hawk_feather_charm', minRep: 45 },
      { id: 'wind_kampilan', minRep: 110 },
    ],
    cards: [],
    packs: [],
    hasUpgradeAnvil: false,
  },
  sable_cards: {
    id: 'sable_cards',
    cityId: 'port_solis',
    name: 'Sable’s Card Emporium',
    kind: 'card',
    kindLabel: 'Card Shop',
    keeper: 'Sable',
    spriteKey: 'kaelen',
    greeting: '“Welcome to Port Solis’s finest Triad vault! Rare singles, Collector Packs, and regional Same-rule tips.”',
    packs: [
      { id: 'aerie_pack', minRep: 0 },
      { id: 'solis_pack', minRep: 0 },
      { id: 'observatory_pack', minRep: 220 },
    ],
    cards: [
      { id: 'synod_mage', minRep: 0 },
      { id: 'solis_skiff', minRep: 0 },
      { id: 'ember_brazier', minRep: 60 },
      { id: 'dusk_owl', minRep: 80 },
      { id: 'golden_rose_crest', minRep: 110 },
      { id: 'astrid_card', minRep: 150 },
    ],
    items: [],
  },
  solis_foundry: {
    id: 'solis_foundry',
    cityId: 'port_solis',
    name: 'Port Solis Foundry & Anvil',
    kind: 'equipment',
    kindLabel: 'Equipment & Upgrades',
    keeper: 'Master Forger Ren',
    spriteKey: 'astrid',
    greeting: '“Finest maritime steel in the sky-lanes—and bring Sky-Shards to my Anvil to reinforce your weapons up to +3!”',
    items: [
      { id: 'wind_kampilan', minRep: 0 },
      { id: 'crimson_trigger', minRep: 0 },
      { id: 'rose_greatsword', minRep: 0 },
      { id: 'gale_ranger_jerkin', minRep: 0 },
      { id: 'highland_chainmail', minRep: 0 },
      { id: 'rose_plate_mail', minRep: 0 },
      { id: 'sanctuary_cloak', minRep: 0 },
      { id: 'tempest_gunblade', minRep: 200 },
    ],
    cards: [],
    packs: [],
    hasUpgradeAnvil: true,
  },
  lysa_specialty: {
    id: 'lysa_specialty',
    cityId: 'port_solis',
    name: 'Apothecary Lysa’s Curios',
    kind: 'specialty',
    kindLabel: 'Specialty Shop',
    keeper: 'Lysa',
    spriteKey: 'elowen',
    greeting: '“Rare tactical charms, gale-woven boots, and curios you won’t find at any ordinary armory.”',
    items: [
      { id: 'aegis_signet', minRep: 0 },
      { id: 'eagle_eye_monocle', minRep: 0 },
      { id: 'gamblers_dice', minRep: 90 },
      { id: 'sky_scout_boots', minRep: 140 },
    ],
    cards: [
      { id: 'watchtower_anchor', minRep: 0 },
    ],
    packs: [],
  },
  shadow_broker: {
    id: 'shadow_broker',
    cityId: 'port_solis',
    name: 'The Shadow Broker’s Cellar',
    kind: 'secret',
    kindLabel: 'Secret Merchant',
    keeper: 'The Shadow Broker',
    spriteKey: 'corvus',
    greeting: '“‘North Wind Pays,’ eh? Keep your voice low. Everything here fell off an Imperial frigate—including charts to Mist-Hollow.”',
    specialKeyItem: {
      id: 'mist_hollow_chart',
      name: 'Smuggler’s Mist-Hollow Chart',
      price: 260,
      desc: 'Unveils the secret 5th floating island—Mist-Hollow Shrine—on your Sky-Archipelago World Map!',
    },
    items: [
      { id: 'shadow_broker_cloak', minRep: 0 },
      { id: 'sky_scout_boots', minRep: 0 },
      { id: 'tempest_gunblade', minRep: 0 },
      { id: 'rabanastre_vest', minRep: 0 },
    ],
    cards: [
      { id: 'smuggler_compass', minRep: 0 },
      { id: 'dorian_ace', minRep: 150 },
    ],
    packs: [
      { id: 'observatory_pack', minRep: 0 },
    ],
  },
  watchtower_qm: {
    id: 'watchtower_qm',
    cityId: 'watchtower_outpost',
    name: 'Cliffside Quartermaster',
    kind: 'specialty',
    kindLabel: 'Specialty Armory',
    keeper: 'Quartermaster Hal',
    spriteKey: 'lucian',
    greeting: '“Since you broke Malrik’s siege, the Dragoon caches are yours to draw from—plus an anvil for field repairs.”',
    items: [
      { id: 'dragon_talon_lance', minRep: 0 },
      { id: 'sun_chalice_staff', minRep: 0 },
      { id: 'dragonscale_cuirass', minRep: 0 },
      { id: 'amber_focus_ring', minRep: 0 },
    ],
    cards: [
      { id: 'warden_malrik', minRep: 0 },
      { id: 'lucian_card', minRep: 160 },
    ],
    packs: [{ id: 'solis_pack', minRep: 0 }],
    hasUpgradeAnvil: true,
  },
  astral_boutique: {
    id: 'astral_boutique',
    cityId: 'observatory_quarter',
    name: 'Astral Curiosity Boutique',
    kind: 'specialty',
    kindLabel: 'High-Tier Salon Shop',
    keeper: 'Curator Vesper',
    spriteKey: 'corvus',
    greeting: '“Observatory relics, Star-Woven vestments, and our prized Astral Booster Packs for Circle challengers.”',
    items: [
      { id: 'constellation_mantle', minRep: 0 },
      { id: 'sovereign_sunplate', minRep: 180 },
      { id: 'chrono_pocketwatch', minRep: 0 },
      { id: 'starlight_kampilan', minRep: 220 },
      { id: 'ash_sovereign_staff', minRep: 220 },
    ],
    cards: [
      { id: 'elowen_card', minRep: 0 },
      { id: 'corvus_card', minRep: 220 },
      { id: 'morning_star_relic', minRep: 320 },
    ],
    packs: [{ id: 'observatory_pack', minRep: 0 }],
    hasUpgradeAnvil: true,
  },
  veiled_archivist: {
    id: 'veiled_archivist',
    cityId: 'mist_hollow',
    name: 'The Veiled Archivist',
    kind: 'secret',
    kindLabel: 'Mythic Secret Merchant',
    keeper: 'Veiled Archivist',
    spriteKey: 'alaric',
    greeting: '“Few find Mist-Hollow. Take only what your coin and courage can bear.”',
    items: [
      { id: 'starlight_kampilan', minRep: 0 },
      { id: 'ash_sovereign_staff', minRep: 0 },
      { id: 'astral_crown_signet', minRep: 0 },
      { id: 'first_falconer_crown', minRep: 340 },
    ],
    cards: [
      { id: 'morning_star_relic', minRep: 0 },
      { id: 'prince_alaric_card', minRep: 280 },
    ],
    packs: [{ id: 'observatory_pack', minRep: 0 }],
    hasUpgradeAnvil: true,
  },
};

// =========================================================================
// MAIN STORY QUESTS & SIDE QUESTS
// =========================================================================
export const QUESTS = {
  // === MAIN STORY QUESTS ===
  mq_first_steps: {
    id: 'mq_first_steps',
    kind: 'main',
    title: 'Wings Over Banaue',
    cityId: 'banaue_aerie',
    summary: 'Speak with Kaelen in Aerie Square and win your first Aerie Triad match (against Old Tomas or Kaelen) to earn supplies & unlock the Banaue Smithy.',
    objectiveText: 'Recruit Kaelen & win 1 Triad match in Banaue Aerie',
    rewards: { gold: 90, rep: 35, shards: 1, card: 'haribon' },
    checkComplete: (camp) => camp.unlockedHeroes.includes('kaelen') && camp.triad.wins >= 1,
  },
  mq_bridge_liberation: {
    id: 'mq_bridge_liberation',
    kind: 'main',
    title: 'Break the Border Blockade',
    cityId: 'banaue_aerie',
    summary: 'March to the South Arch Bridge and defeat Captain Varo (Chapter I) to recruit Astrid and reopen the Sky-Ferry to Port Solis.',
    objectiveText: 'Clear Chapter I: Bridge of the Sunken Anchor',
    rewards: { gold: 120, rep: 50, shards: 2 },
    checkComplete: (camp) => camp.completedChapters.includes(1),
  },
  mq_solis_leads: {
    id: 'mq_solis_leads',
    kind: 'main',
    title: 'Whispers in Port Solis',
    cityId: 'port_solis',
    summary: 'Explore Port Solis! Defeat either Astrid or Rival Dorian at the Gilded Lantern to learn where Imperial inquisitors are draining the next Sky-Anchor.',
    objectiveText: 'Win a Triad match against Astrid or Dorian in Port Solis',
    rewards: { gold: 150, rep: 55, shards: 2 },
    checkComplete: (camp) =>
      camp.triad.beatenChallengers.includes('astrid_table') ||
      camp.triad.beatenChallengers.includes('dorian_rival_1'),
  },
  mq_watchtower_siege: {
    id: 'mq_watchtower_siege',
    kind: 'main',
    title: 'Shatter the Watchtower Siege',
    cityId: 'watchtower_outpost',
    summary: 'Travel to the Weeping Watchtower, rally Lucian and Elowen, and defeat Warden Malrik (Chapter II) to unlock the Observatory Quarter.',
    objectiveText: 'Clear Chapter II: The Weeping Watchtower',
    rewards: { gold: 180, rep: 70, shards: 2 },
    checkComplete: (camp) => camp.completedChapters.includes(2),
  },
  mq_observatory_summit: {
    id: 'mq_observatory_summit',
    kind: 'main',
    title: 'Crown of the Fallen Sky',
    cityId: 'observatory_quarter',
    summary: 'Speak with Corvus in the Observatory Quarter and ascend the Grand Citadel Stairs to defeat Prince Alaric Aurelius (Chapter III).',
    objectiveText: 'Clear Chapter III: Citadel of the Sun-Crowned',
    rewards: { gold: 320, rep: 120, shards: 4, card: 'tala_card' },
    checkComplete: (camp) => camp.completedChapters.includes(3),
  },

  // === SIDE QUESTS (Exploration, Rivals, Secret Merchants & Collectibles!) ===
  sq_wind_bell: {
    id: 'sq_wind_bell',
    kind: 'side',
    title: 'Secrets of the Wind-Bell',
    cityId: 'banaue_aerie',
    summary: 'Old Tomas mentioned something glinting near Banaue’s cliffside alcove. Inspect the shimmering spot in Banaue Aerie and beat Elder Mateo in Same-rule Triad.',
    objectiveText: 'Inspect Wind-Bell Alcove & defeat Elder Mateo in Triad',
    rewards: { gold: 140, rep: 45, shards: 2, card: 'banaue_arch' },
    checkComplete: (camp) =>
      camp.world.discoveredSecrets.includes('secret_wind_bell') &&
      camp.triad.beatenChallengers.includes('elder_mateo'),
  },
  sq_smuggler_alley: {
    id: 'sq_smuggler_alley',
    kind: 'side',
    title: 'North Wind Pays',
    cityId: 'port_solis',
    summary: 'Search the hidden dockside crates in Port Solis to meet Vex the Smuggler, then defeat him in Same + Plus Triad to unlock the Shadow Broker’s Secret Shop!',
    objectiveText: 'Find the hidden dockside alley & beat Vex the Smuggler',
    rewards: { gold: 180, rep: 60, shards: 2, card: 'smuggler_compass' },
    checkComplete: (camp) => camp.triad.beatenChallengers.includes('dock_smuggler'),
  },
  sq_dusk_bloom: {
    id: 'sq_dusk_bloom',
    kind: 'side',
    title: 'Lysa’s Dusk-Bloom Remedy',
    cityId: 'port_solis',
    summary: 'Apothecary Lysa in Port Solis needs Dusk-Bloom petals from the Watchtower cliffs. Defeat Elowen at the Weeping Watchtower to earn a rare bouquet!',
    objectiveText: 'Win a Triad match against Elowen at Weeping Watchtower',
    rewards: { gold: 210, rep: 55, shards: 3, item: 'sky_scout_boots' },
    checkComplete: (camp) => camp.triad.beatenChallengers.includes('elowen_table'),
  },
  sq_rival_arc: {
    id: 'sq_rival_arc',
    kind: 'side',
    title: 'Rivalry of the Cards',
    cityId: 'port_solis',
    summary: 'Beat brash prodigy Dorian Hale in Port Solis, then face his rebuilt deck at the Observatory Starlight Salon!',
    objectiveText: 'Defeat Dorian in both Port Solis and Observatory Quarter',
    rewards: { gold: 290, rep: 90, shards: 3, card: 'dorian_ace' },
    checkComplete: (camp) =>
      camp.triad.beatenChallengers.includes('dorian_rival_1') &&
      camp.triad.beatenChallengers.includes('dorian_rival_2'),
  },
  sq_mist_hollow_legend: {
    id: 'sq_mist_hollow_legend',
    kind: 'side',
    title: 'The Hidden Sky-Queen',
    cityId: 'mist_hollow',
    summary: 'Unlock the secret floating isle of Mist-Hollow (via the Shadow Broker’s Chart or Sky-Marshal Reputation) and dethrone the legendary Sky-Queen in Triad!',
    objectiveText: 'Discover Mist-Hollow & defeat The Sky-Queen in Triad',
    rewards: { gold: 500, rep: 150, shards: 5, card: 'sky_queen_card' },
    checkComplete: (camp) => camp.triad.beatenChallengers.includes('sky_queen_boss'),
  },
  sq_corsair_bounty: {
    id: 'sq_corsair_bounty',
    kind: 'side',
    title: 'Corsair’s Cove Bounty',
    cityId: 'port_solis',
    summary: 'Privateer Captain Brass has blockaded Port Solis’s outer wooden piers. Board the jetties and clear Bounty I to claim the Harbor Guild reward!',
    objectiveText: 'Clear Bounty I: Corsair’s Cove Ambush in Port Solis',
    rewards: { gold: 160, rep: 55, shards: 2, item: 'eagle_eye_monocle' },
    checkComplete: (camp) => camp.completedChapters.includes(4),
  },
  sq_first_falconer_trial: {
    id: 'sq_first_falconer_trial',
    kind: 'side',
    title: 'Trial of the First Falconer',
    cityId: 'mist_hollow',
    summary: 'At the misty summit of Mist-Hollow Shrine awaits the spectral echo of Banaue’s First Falconer. Conquer the Mythic Trial battle to prove Tala’s mastery!',
    objectiveText: 'Clear the Mythic Trial in Mist-Hollow Shrine',
    rewards: { gold: 600, rep: 180, shards: 6, card: 'first_falconer_card' },
    checkComplete: (camp) => camp.completedChapters.includes(6),
  },
  sq_secret_sky_pirate: {
    id: 'sq_secret_sky_pirate',
    kind: 'side',
    title: 'Stowaway from Rabanastre',
    cityId: 'port_solis',
    summary: 'A mysterious blonde sky-pirate named Vaan was spotted near Port Solis’s piers after the Corsair commotion! Defeat him in Aerie Triad to recruit him as a hidden playable hero.',
    objectiveText: 'Defeat Vaan in Port Solis Triad & invite him to join your company',
    rewards: { gold: 240, rep: 85, shards: 3, card: 'vaan_card' },
    checkComplete: (camp) => camp.unlockedHeroes.includes('vaan'),
  },
};

// =========================================================================
// 5 EXPLORABLE CITIES / LOCATIONS ON THE SKY-ARCHIPELAGO OVERWORLD
// =========================================================================
export const WORLD_CITIES = [
  {
    id: 'banaue_aerie',
    name: 'Banaue Aerie',
    subtitle: 'Sunlit Terraced Mountain Village',
    regionRules: 'Basic Capture (Same with Elder Mateo)',
    mapPos: { x: 18, y: 66 }, // % coordinates on interactive overworld SVG
    theme: 'morning',
    skyGradient: 'linear-gradient(180deg, #3c8ed6 0%, #86ccf5 52%, #e8f2d8 100%)',
    description: 'Tala’s terraced cliffside homeland, suspended above emerald clouds. Quiet timber stalls, wind-bells, and the contested South Arch Bridge.',
    unlockHint: 'Starting Village',
    isUnlocked: () => true,
    secretSpot: {
      id: 'secret_wind_bell',
      name: 'Wind-Bell Alcove',
      x: 13,
      y: 47,
      hint: 'Something glints behind the hanging brass wind-bells…',
      discoveryTitle: 'Hidden Pouch & Sky-Whisper!',
      discoveryText: 'Tucked inside a hollowed cedar wind-bell you uncover a scout’s emergency purse, a humming Sky-Shard, and a faded sketch of a misty shrine beyond the clouds!',
      rewards: { gold: 55, shards: 1, rep: 15 },
    },
    spots: [
      {
        id: 'spot_kaelen',
        kind: 'npc',
        name: 'Kaelen Vance',
        role: 'Sky-Corsair',
        spriteKey: 'kaelen',
        x: 41,
        y: 62,
        challengerId: 'kaelen_camp',
        questId: 'mq_first_steps',
        recruitHeroId: 'kaelen',
        getDialogue: (camp) => {
          if (!camp.unlockedHeroes.includes('kaelen')) {
            return '“Morning, Tala! Imperial lancers just marched onto the South Bridge. Grab your knife—I’m coming with you! Care for a quick Triad warm-up first?”';
          }
          if (!camp.completedChapters.includes(1)) {
            return '“I’ve got your flank whenever you’re ready for the South Bridge! Or deal the cards if you want my lucky feather charm.”';
          }
          if (!camp.completedChapters.includes(3)) {
            return '“Port Solis and the outer Sky-Anchors are buzzing about us, boss! Ready to see what’s waiting beyond the clouds?”';
          }
          return '“From a worn knife in Banaue to toppling the Sun-Crowned… not bad, boss. Still up for a card rematch?”';
        },
      },
      {
        id: 'spot_tomas',
        kind: 'npc',
        name: 'Old Tomas',
        role: 'Triad Mentor',
        spriteKey: 'soldier',
        x: 24,
        y: 74,
        challengerId: 'tomas_fisher',
        getDialogue: (camp) => {
          if (!camp.triad.beatenChallengers.includes('tomas_fisher')) {
            return '“Humble 5-card starter deck, eh? Play an old fisherman first—higher touching numbers flip cards! Win, and take one of mine.”';
          }
          if (!camp.world.discoveredSecrets.includes('secret_wind_bell')) {
            return '“Nice game, Tala! By the way… I saw something glinting over by the left Wind-Bell Alcove this morning. Give it a look!”';
          }
          return '“Look at you—collecting cards across the archipelago! Always happy to play a relaxing hand.”';
        },
      },
      {
        id: 'spot_mateo',
        kind: 'npc',
        name: 'Elder Mateo',
        role: 'Aerie Keeper',
        spriteKey: 'elowen',
        x: 23,
        y: 34,
        challengerId: 'elder_mateo',
        challengerRequires: (camp) => camp.completedChapters.includes(1) || camp.triad.wins >= 2,
        challengerLockText: 'Win 2 Triad matches or clear the Bridge to challenge Elder Mateo (Same Rule)!',
        questId: 'sq_wind_bell',
        getDialogue: (camp) => {
          if (!camp.completedChapters.includes(1)) {
            return '“Banaue’s Sky-Anchor hums uneasily, Tala. Visit Mina’s Stall, rally Kaelen, and hold the South Arch Bridge!”';
          }
          if (!camp.triad.beatenChallengers.includes('elder_mateo')) {
            return '“You saved our crossing! Before you dive deeper into Port Solis, test your wits against my Same-rule deck.”';
          }
          return '“The Aerie stands tall thanks to your company. Remember—hidden shrines await those who seek out every card.”';
        },
      },
      {
        id: 'spot_mina',
        kind: 'shop',
        shopId: 'mina_curios',
        name: 'Mina’s Cards',
        role: 'Card Shop',
        x: 42,
        y: 36,
      },
      {
        id: 'spot_aerie_smith',
        kind: 'shop',
        shopId: 'aerie_forge',
        name: 'Banaue Smithy',
        role: 'Equipment Shop',
        x: 58,
        y: 48,
        isUnlocked: (camp) => camp.triad.wins >= 1 || camp.completedChapters.includes(1) || camp.world.reputation >= 45,
        lockText: 'Smith Gardo is finishing repairs. Win 1 Triad match or reach Aerie Scout Rep to open!',
      },
      {
        id: 'spot_bridge_ch1',
        kind: 'battle',
        chapterId: 1,
        name: 'South Arch Bridge',
        role: 'Chapter I Battle',
        x: 78,
        y: 56,
        isUnlocked: (camp) => camp.unlockedHeroes.includes('kaelen'),
        lockText: 'Speak with Kaelen in Aerie Square before marching to the South Arch Bridge!',
      },
    ],
  },

  {
    id: 'port_solis',
    name: 'Port Solis',
    subtitle: 'Sunlit Airship Harbor & Triad Capital',
    regionRules: 'Same + Combo (Back-Alley: Same + Plus)',
    mapPos: { x: 43, y: 58 },
    theme: 'golden',
    skyGradient: 'linear-gradient(180deg, #326fa8 0%, #e0a064 58%, #ffe1a8 100%)',
    description: 'Bustling merchant docks, colorful awnings, blacksmith upgrade anvils, booster-pack parlors, and the famed Gilded Lantern Triad Tavern.',
    unlockHint: 'Clear Chapter I (Bridge of the Sunken Anchor)',
    isUnlocked: (camp) => camp.completedChapters.includes(1),
    secretSpot: {
      id: 'secret_dock_crate',
      name: 'Hidden Dockside Alley',
      x: 67,
      y: 82,
      hint: 'A smugglers’ lantern flickers behind stacked dockside cargo crates…',
      discoveryTitle: 'Back-Alley Triad Den Discovered!',
      discoveryText: 'Slipping behind the timber crates reveals Vex the Smuggler’s illicit card table—and rumors of the Shadow Broker’s secret cellar!',
      rewards: { gold: 75, shards: 1, rep: 20 },
    },
    spots: [
      {
        id: 'spot_dorian_1',
        kind: 'npc',
        name: 'Dorian Hale',
        role: 'Rival Prodigy',
        spriteKey: 'enemy_archer',
        x: 31,
        y: 72,
        challengerId: 'dorian_rival_1',
        questId: 'sq_rival_arc',
        getDialogue: (camp) => {
          if (!camp.triad.beatenChallengers.includes('dorian_rival_1')) {
            return '“Heard some mountain girl broke an Imperial bridge blockade. Big deal—Port Solis respects Triple Triad! Think you can handle Same rules?”';
          }
          return '“Still grinning about that fluke win? I’m heading up to the Observatory Starlight Salon. Follow me if you dare!”';
        },
      },
      {
        id: 'spot_juno_tourney',
        kind: 'tournament',
        tournamentId: 'solis_open',
        name: 'Gilded Lantern Cup',
        role: 'Triad Tournament',
        spriteKey: 'kaelen',
        x: 17,
        y: 50,
      },
      {
        id: 'spot_astrid_solis',
        kind: 'npc',
        name: 'Astrid',
        role: 'Rose-Crest Paladin',
        spriteKey: 'astrid',
        x: 41,
        y: 60,
        challengerId: 'astrid_table',
        questId: 'mq_solis_leads',
        getDialogue: (camp) => {
          if (!camp.triad.beatenChallengers.includes('astrid_table') && !camp.triad.beatenChallengers.includes('dorian_rival_1')) {
            return '“Scouts report Imperial sails heading toward the Weeping Watchtower! Let’s sharpen our tactics over a Same-rule Triad hand while the airship refuels.”';
          }
          if (!camp.completedChapters.includes(2)) {
            return '“The route to Weeping Watchtower is charted on your World Map! Upgrade your gear at the Foundry before we fly.”';
          }
          return '“Lucian and Elowen fit right into our company. Ready to march toward the Observatory Quarter?”';
        },
      },
      {
        id: 'spot_sable',
        kind: 'shop',
        shopId: 'sable_cards',
        name: 'Sable’s Emporium',
        role: 'Card Shop',
        x: 51,
        y: 41,
      },
      {
        id: 'spot_foundry',
        kind: 'shop',
        shopId: 'solis_foundry',
        name: 'Solis Foundry',
        role: 'Gear & +3 Anvil',
        x: 68,
        y: 46,
      },
      {
        id: 'spot_lysa',
        kind: 'shop',
        shopId: 'lysa_specialty',
        name: 'Apothecary Lysa',
        role: 'Specialty Shop',
        questId: 'sq_dusk_bloom',
        x: 52,
        y: 80,
      },
      {
        id: 'spot_vex',
        kind: 'npc',
        name: 'Vex the Smuggler',
        role: 'Back-Alley Shark',
        spriteKey: 'soldier',
        x: 82,
        y: 78,
        challengerId: 'dock_smuggler',
        questId: 'sq_smuggler_alley',
        isHiddenUntil: (camp) => camp.world.discoveredSecrets.includes('secret_dock_crate'),
        getDialogue: (camp) => {
          if (!camp.triad.beatenChallengers.includes('dock_smuggler')) {
            return '“Snooping behind the harbor crates? Nobody meets the Shadow Broker unless they beat me at Same + Plus Triad!”';
          }
          return '“You earned your pass, Star-Blade. The Shadow Broker’s cellar door is right beside me.”';
        },
      },
      {
        id: 'spot_shadow_broker',
        kind: 'shop',
        shopId: 'shadow_broker',
        name: 'Shadow Broker',
        role: 'Secret Merchant',
        x: 89,
        y: 47,
        isHiddenUntil: (camp) => camp.triad.beatenChallengers.includes('dock_smuggler'),
      },
      {
        id: 'spot_bounty_corsair',
        kind: 'battle',
        chapterId: 4,
        name: 'Corsair’s Cove',
        role: 'Bounty I · Lv.3',
        x: 83,
        y: 63,
      },
      {
        id: 'spot_vaan_secret',
        kind: 'npc',
        name: 'Vaan',
        role: 'Secret Sky-Pirate',
        spriteKey: 'vaan',
        x: 18,
        y: 74,
        challengerId: 'vaan_sky_pirate',
        questId: 'sq_secret_sky_pirate',
        recruitHeroId: 'vaan',
        recruitRequires: (camp) => camp.triad.beatenChallengers.includes('vaan_sky_pirate'),
        recruitLockText: 'Beat Vaan in Aerie Triad to recruit him!',
        isHiddenUntil: (camp) =>
          camp.completedChapters.includes(4) ||
          camp.world.discoveredSecrets.includes('secret_dock_crate') ||
          camp.unlockedHeroes.includes('vaan'),
        getDialogue: (camp) => {
          if (!camp.triad.beatenChallengers.includes('vaan_sky_pirate')) {
            return '“Hey—you’re Tala, right? Saw you sweep those privateers! I’m Vaan—got tossed through a sky-rift all the way from Rabanastre. Beat me in Triad and I’ll join your crew!”';
          }
          if (!camp.unlockedHeroes.includes('vaan')) {
            return '“Fair and square—you beat my Ivalice deck! Invite me aboard and I’ll bring my Mythril Blade and Red Spiral to your next battle!”';
          }
          return '“These floating islands beat Rabanastre’s sewers any day! Ready to sail—or deal another round of cards?”';
        },
      },
    ],
  },

  {
    id: 'watchtower_outpost',
    name: 'Weeping Watchtower',
    subtitle: 'Golden-Hour Cliff Garrison & Anchor Shrine',
    regionRules: 'Same · Plus · Elemental',
    mapPos: { x: 65, y: 42 },
    theme: 'dusk',
    skyGradient: 'linear-gradient(180deg, #3c4d84 0%, #ba6e58 55%, #ffd286 100%)',
    description: 'High canyon cliffs split by rushing waterfalls, where exiled Dragoons defend a cracked Sky-Anchor obelisk against Inquisitor Malrik.',
    unlockHint: 'Win a Triad match against Astrid or Dorian in Port Solis',
    isUnlocked: (camp) =>
      camp.completedChapters.includes(1) &&
      (camp.triad.beatenChallengers.includes('astrid_table') ||
        camp.triad.beatenChallengers.includes('dorian_rival_1') ||
        camp.completedChapters.includes(2)),
    secretSpot: {
      id: 'secret_obelisk_vault',
      name: 'Cracked Obelisk Rune',
      x: 64,
      y: 26,
      hint: 'Ancient Triad runes pulse inside the glowing Sky-Anchor crystal base…',
      discoveryTitle: 'FF8 Card-Mod Forge Unlocked!',
      discoveryText: 'Touching the Sky-Anchor crystal awakens the ancient art of Card Transmutation! You can now open the Card-Mod Forge to turn duplicate cards into permanent Hero Stat Elixirs or Gold!',
      rewards: { gold: 90, shards: 2, rep: 30, card: 'watchtower_anchor', unlockCardMod: true },
    },
    spots: [
      {
        id: 'spot_ch2_battle',
        kind: 'battle',
        chapterId: 2,
        name: 'Watchtower Gorge',
        role: 'Chapter II Battle',
        x: 50,
        y: 62,
      },
      {
        id: 'spot_lucian',
        kind: 'npc',
        name: 'Lucian',
        role: 'Rogue Sky-Dragoon',
        spriteKey: 'lucian',
        x: 19,
        y: 68,
        challengerId: 'lucian_table',
        challengerRequires: (camp) => camp.completedChapters.includes(2),
        challengerLockText: 'Clear Chapter II (Watchtower Gorge) to recruit & challenge Lucian!',
        getDialogue: (camp) => {
          if (!camp.completedChapters.includes(2)) {
            return '“Malrik’s inquisitors are bleeding that obelisk dry. Strike across both bridges—I’ll dive on his heavy guard with you!”';
          }
          return '“The gorge is quiet again. Ready for high-stakes Same + Plus Triad? My Sovereign Mantle’s on the line.”';
        },
      },
      {
        id: 'spot_elowen',
        kind: 'npc',
        name: 'Elowen',
        role: 'White Mage',
        spriteKey: 'elowen',
        x: 34,
        y: 52,
        challengerId: 'elowen_table',
        challengerRequires: (camp) => camp.completedChapters.includes(2),
        challengerLockText: 'Clear Chapter II to challenge Elowen & gather Dusk-Bloom herbs!',
        getDialogue: (camp) => {
          if (!camp.completedChapters.includes(2)) {
            return '“Keep close to my lantern in the gorge, Tala! And if you spot glowing runes near the obelisk, inspect them!”';
          }
          return '“Lysa asked for Dusk-Bloom petals? Beat me under Elemental rules and I’ll pack a fresh bundle for Port Solis!”';
        },
      },
      {
        id: 'spot_wt_qm',
        kind: 'shop',
        shopId: 'watchtower_qm',
        name: 'Cliff Quartermaster',
        role: 'Specialty Armory',
        x: 84,
        y: 64,
        isUnlocked: (camp) => camp.completedChapters.includes(2),
        lockText: 'Liberate the Watchtower (Chapter II) to open the Dragoon supply cache!',
      },
      {
        id: 'spot_bounty_ashen',
        kind: 'battle',
        chapterId: 5,
        name: 'Ashen Ridge Hunt',
        role: 'Bounty II · Lv.4',
        x: 75,
        y: 42,
        isUnlocked: (camp) => camp.completedChapters.includes(2),
        lockText: 'Clear Watchtower Gorge (Chapter II) to unlock the Ashen Ridge Bounty!',
      },
    ],
  },

  {
    id: 'observatory_quarter',
    name: 'Observatory Quarter',
    subtitle: 'Starlit Brass Ring of Aurelia',
    regionRules: 'Same · Plus · Elemental · Combo',
    mapPos: { x: 80, y: 26 },
    theme: 'dawn',
    skyGradient: 'linear-gradient(180deg, #1b2854 0%, #4465a6 55%, #d6c3d4 100%)',
    description: 'High-altitude scholar spires, spinning brass astrolabes, the elite Starlight Triad Salon, and the Grand Staircase to Prince Alaric’s throne.',
    unlockHint: 'Clear Chapter II (The Weeping Watchtower)',
    isUnlocked: (camp) => camp.completedChapters.includes(2),
    secretSpot: {
      id: 'secret_astrolabe',
      name: 'Dormant Brass Orrery',
      x: 56,
      y: 68,
      hint: 'A misaligned brass armillary ring hums softly on the balcony…',
      discoveryTitle: 'Observatory Star-Cache Opened!',
      discoveryText: 'Aligning the Morning Star gear unlocks Corvus’s hidden research drawer: +220 Gold, +3 Sky-Shards, and an old star-chart confirming Mist-Hollow’s altitude!',
      rewards: { gold: 220, shards: 3, rep: 40 },
    },
    spots: [
      {
        id: 'spot_corvus',
        kind: 'npc',
        name: 'Corvus',
        role: 'Observatory Master',
        spriteKey: 'corvus',
        x: 24,
        y: 58,
        challengerId: 'corvus_master',
        recruitHeroId: 'corvus',
        getDialogue: (camp) => {
          if (!camp.completedChapters.includes(3)) {
            return '“So you’re the falconer who shattered Malrik’s siphon. I know Alaric’s citadel—and his deck. Take my flame up the Grand Stairs, or test yourself against my Observatory hand first.”';
          }
          return '“The sky breathes freely again, Tala. Now only one legend remains—have you discovered the hidden isle of Mist-Hollow?”';
        },
      },
      {
        id: 'spot_dorian_2',
        kind: 'npc',
        name: 'Dorian Hale',
        role: 'Circle of Four',
        spriteKey: 'enemy_archer',
        x: 38,
        y: 78,
        challengerId: 'dorian_rival_2',
        isHiddenUntil: (camp) => camp.triad.beatenChallengers.includes('dorian_rival_1'),
        getDialogue: (camp) => {
          if (!camp.triad.beatenChallengers.includes('dorian_rival_2')) {
            return '“Look who climbed all the way to the Starlight Salon! I made Circle of Four while you were chasing inquisitors. Rematch—Observatory rules!”';
          }
          return '“Alright, Tala, you’re officially the best card player in the sky-lanes. No hard feelings!”';
        },
      },
      {
        id: 'spot_obs_tourney',
        kind: 'tournament',
        tournamentId: 'observatory_invitational',
        name: 'Grand Invitational',
        role: 'Elite Tournament',
        spriteKey: 'corvus',
        x: 41,
        y: 52,
      },
      {
        id: 'spot_astral_shop',
        kind: 'shop',
        shopId: 'astral_boutique',
        name: 'Astral Boutique',
        role: 'High-Tier Shop',
        x: 72,
        y: 74,
      },
      {
        id: 'spot_ch3_battle',
        kind: 'battle',
        chapterId: 3,
        name: 'Grand Citadel Stairs',
        role: 'Chapter III Finale',
        x: 78,
        y: 44,
      },
    ],
  },

  {
    id: 'mist_hollow',
    name: 'Mist-Hollow Shrine',
    subtitle: 'Secret Floating Isle Above the Clouds',
    regionRules: 'Master Rules · All Rules Active',
    mapPos: { x: 46, y: 18 },
    theme: 'mist',
    skyGradient: 'linear-gradient(180deg, #1b344d 0%, #4d8aa3 52%, #e8f3eb 100%)',
    description: 'A mythical drifting sanctuary shrouded in white mist and golden stone lanterns—home to the Veiled Archivist and the unbeaten Sky-Queen.',
    unlockHint: 'Buy the Smuggler’s Chart from Port Solis’s Shadow Broker, OR reach Sky-Marshal Reputation (340+)',
    isSecretCity: true,
    isUnlocked: (camp) => camp.world.keyItems.includes('mist_hollow_chart') || camp.world.reputation >= 340,
    secretSpot: {
      id: 'secret_first_falconer',
      name: 'Star-Fallen Pedestal',
      x: 16,
      y: 54,
      hint: 'Ancient golden feathers drift around the carved eagle pedestal…',
      discoveryTitle: 'Blessing of the First Falconer!',
      discoveryText: 'Haribon perches atop the ancient stone and lets out a piercing cry. Warm starlight envelops Tala—permanently granting +2 ATK and +2 SPD plus 4 Sky-Shards!',
      rewards: { gold: 150, shards: 4, rep: 60, heroBlessing: { heroId: 'tala', atk: 2, spd: 2 } },
    },
    spots: [
      {
        id: 'spot_sky_queen',
        kind: 'npc',
        name: 'The Sky-Queen',
        role: 'Mythic Triad Legend',
        spriteKey: 'alaric',
        x: 67,
        y: 47,
        challengerId: 'sky_queen_boss',
        questId: 'sq_mist_hollow_legend',
        getDialogue: (camp) => {
          if (!camp.triad.beatenChallengers.includes('sky_queen_boss')) {
            return '“You crossed the mist, Tala of Banaue. Every card you collected led to this altar. Challenge me for the mythic Sky-Queen card and the First Falconer’s Diadem!”';
          }
          return '“True Sovereign of the Skies. Return whenever you wish to test a new deck against eternity.”';
        },
      },
      {
        id: 'spot_veiled_archivist',
        kind: 'shop',
        shopId: 'veiled_archivist',
        name: 'Veiled Archivist',
        role: 'Secret Merchant',
        x: 86,
        y: 66,
      },
      {
        id: 'spot_trial_falconer',
        kind: 'battle',
        chapterId: 6,
        name: 'First Falconer Altar',
        role: 'Mythic Trial · Lv.5',
        x: 35,
        y: 48,
        isUnlocked: (camp) => camp.completedChapters.includes(3),
        lockText: 'Clear Chapter III (Crown Citadel) to awaken the Mythic Trial!',
      },
      {
        id: 'spot_mist_tourney',
        kind: 'tournament',
        tournamentId: 'mist_sovereign_cup',
        name: 'Sovereign Cup',
        role: 'Mythic Tournament',
        spriteKey: 'alaric',
        x: 52,
        y: 64,
      },
    ],
  },
];

// =========================================================================
// DYNAMIC WORLD EVENTS (Give Players Exciting Reasons to Revisit Cities!)
// =========================================================================
export const WORLD_EVENTS = [
  {
    id: 'evt_aerie_festival',
    cityId: 'banaue_aerie',
    title: 'Wind-Bell Festival in Banaue Aerie',
    desc: 'Triad matches in Banaue Aerie grant +50% Reputation!',
    bonusType: 'rep_boost',
  },
  {
    id: 'evt_solis_trade',
    cityId: 'port_solis',
    title: 'Golden Trade Winds at Port Solis',
    desc: 'Port Solis Triad matches award +40% bonus Gold!',
    bonusType: 'gold_boost',
  },
  {
    id: 'evt_watchtower_shards',
    cityId: 'watchtower_outpost',
    title: 'Crystal Surge at Weeping Watchtower',
    desc: 'Winning a match at the Watchtower drops +1 bonus Sky-Shard!',
    bonusType: 'shard_boost',
  },
  {
    id: 'evt_observatory_stars',
    cityId: 'observatory_quarter',
    title: 'Starlight Alignment in Observatory Quarter',
    desc: 'Observatory Triad victories award +40% Gold & +1 Sky-Shard!',
    bonusType: 'all_boost',
  },
];

// =========================================================================
// ACHIEVEMENTS & MILESTONES (With Tangible Rewards!)
// =========================================================================
export const ACHIEVEMENTS = [
  {
    id: 'ach_first_win',
    name: 'First Flip',
    desc: 'Win your very first game of Aerie Triad.',
    rewardText: '+50 G · +15 Rep',
    rewards: { gold: 50, rep: 15 },
    check: (camp) => camp.triad.wins >= 1,
  },
  {
    id: 'ach_bridge_hero',
    name: 'Savior of Banaue',
    desc: 'Clear Chapter I and reopen the sky-lanes to Port Solis.',
    rewardText: '+80 G · +1 Sky-Shard',
    rewards: { gold: 80, shards: 1 },
    check: (camp) => camp.completedChapters.includes(1),
  },
  {
    id: 'ach_collector_10',
    name: 'Card Enthusiast',
    desc: 'Collect 10 unique Aerie Triad cards.',
    rewardText: '+100 G · +25 Rep · +1 Shard',
    rewards: { gold: 100, rep: 25, shards: 1 },
    check: (camp) => camp.getUniqueTriadCardCount() >= 10,
  },
  {
    id: 'ach_collector_20',
    name: 'Master Archivist',
    desc: 'Collect 20 unique Aerie Triad cards.',
    rewardText: '+240 G · +50 Rep · +2 Shards',
    rewards: { gold: 240, rep: 50, shards: 2 },
    check: (camp) => camp.getUniqueTriadCardCount() >= 20,
  },
  {
    id: 'ach_full_album',
    name: 'Complete Sky-Album',
    desc: 'Discover all 30 unique Aerie Triad cards!',
    rewardText: '+500 G · +100 Rep · +4 Shards',
    rewards: { gold: 500, rep: 100, shards: 4 },
    check: (camp) => camp.getUniqueTriadCardCount() >= 30,
  },
  {
    id: 'ach_pack_ripper',
    name: 'Booster Fiend',
    desc: 'Open 3 Card Booster Packs from city Card Shops.',
    rewardText: '+75 G · +20 Rep',
    rewards: { gold: 75, rep: 20 },
    check: (camp) => (camp.world.packsOpened || 0) >= 3,
  },
  {
    id: 'ach_blacksmith',
    name: 'Master Smith’s Patron',
    desc: 'Upgrade any weapon or armor at a Blacksmith Anvil.',
    rewardText: '+90 G · +20 Rep',
    rewards: { gold: 90, rep: 20 },
    check: (camp) => Object.values(camp.world.itemUpgrades || {}).some((lvl) => lvl >= 1),
  },
  {
    id: 'ach_secret_finder',
    name: 'Curiosity Rewarded',
    desc: 'Discover 3 hidden exploration secrets across the islands.',
    rewardText: '+160 G · +40 Rep · +2 Shards',
    rewards: { gold: 160, rep: 40, shards: 2 },
    check: (camp) => (camp.world.discoveredSecrets || []).length >= 3,
  },
  {
    id: 'ach_shadow_alley',
    name: 'Underworld Regular',
    desc: 'Unlock the Shadow Broker’s Secret Shop in Port Solis.',
    rewardText: '+120 G · +35 Rep',
    rewards: { gold: 120, rep: 35 },
    check: (camp) => camp.triad.beatenChallengers.includes('dock_smuggler'),
  },
  {
    id: 'ach_card_mod',
    name: 'Alchemist of Cards',
    desc: 'Transmute a duplicate card in the Card-Mod Forge.',
    rewardText: '+80 G · +25 Rep · +1 Shard',
    rewards: { gold: 80, rep: 25, shards: 1 },
    check: (camp) => (camp.world.cardsModded || 0) >= 1,
  },
  {
    id: 'ach_tournament_champ',
    name: 'Cup Champion',
    desc: 'Win any 3-round Aerie Triad Tournament.',
    rewardText: '+200 G · +55 Rep · +2 Shards',
    rewards: { gold: 200, rep: 55, shards: 2 },
    check: (camp) => (camp.world.tournamentsWon || []).length >= 1,
  },
  {
    id: 'ach_rival_beaten',
    name: 'Better Than Dorian',
    desc: 'Defeat your rival Dorian Hale in both Port Solis and the Observatory.',
    rewardText: '+220 G · +50 Rep · +2 Shards',
    rewards: { gold: 220, rep: 50, shards: 2 },
    check: (camp) =>
      camp.triad.beatenChallengers.includes('dorian_rival_1') &&
      camp.triad.beatenChallengers.includes('dorian_rival_2'),
  },
  {
    id: 'ach_dawn_saver',
    name: 'Dawn Over the Clouds',
    desc: 'Defeat Prince Alaric Aurelius in Chapter III.',
    rewardText: '+300 G · +80 Rep · +3 Shards',
    rewards: { gold: 300, rep: 80, shards: 3 },
    check: (camp) => camp.completedChapters.includes(3),
  },
  {
    id: 'ach_sky_queen',
    name: 'Sovereign of Triad',
    desc: 'Discover Mist-Hollow Shrine and defeat the legendary Sky-Queen!',
    rewardText: '+450 G · +120 Rep · +4 Shards',
    rewards: { gold: 450, rep: 120, shards: 4 },
    check: (camp) => camp.triad.beatenChallengers.includes('sky_queen_boss'),
  },
  {
    id: 'ach_bounty_hunter',
    name: 'Sky-Bounty Hunter',
    desc: 'Clear an optional Sky-Archipelago Bounty battle (Port Solis or Ashen Ridge).',
    rewardText: '+180 G · +50 Rep · +2 Shards',
    rewards: { gold: 180, rep: 50, shards: 2 },
    check: (camp) => camp.completedChapters.includes(4) || camp.completedChapters.includes(5),
  },
  {
    id: 'ach_mythic_trial',
    name: 'Heir of the Morning Star',
    desc: 'Conquer the Mythic Trial of the First Falconer in Mist-Hollow Shrine.',
    rewardText: '+500 G · +140 Rep · +5 Shards',
    rewards: { gold: 500, rep: 140, shards: 5 },
    check: (camp) => camp.completedChapters.includes(6),
  },
  {
    id: 'ach_master_smith_max',
    name: 'Masterwork +3',
    desc: 'Reinforce any weapon or armor piece to maximum +3 at a Blacksmith Anvil.',
    rewardText: '+200 G · +60 Rep · +2 Shards',
    rewards: { gold: 200, rep: 60, shards: 2 },
    check: (camp) => Object.values(camp.world.itemUpgrades || {}).some((lvl) => lvl >= 3),
  },
  {
    id: 'ach_full_party',
    name: 'Fellowship of the Sky',
    desc: 'Recruit all 6 main story heroes into Tala’s company.',
    rewardText: '+250 G · +70 Rep · +2 Shards',
    rewards: { gold: 250, rep: 70, shards: 2 },
    check: (camp) => (camp.unlockedHeroes || []).length >= 6,
  },
  {
    id: 'ach_secret_sky_pirate',
    name: 'Sky-Pirate of Ivalice',
    desc: 'Discover and recruit the hidden sky-pirate Vaan in Port Solis!',
    rewardText: '+300 G · +90 Rep · +3 Shards',
    rewards: { gold: 300, rep: 90, shards: 3 },
    check: (camp) => (camp.unlockedHeroes || []).includes('vaan'),
  },
];
