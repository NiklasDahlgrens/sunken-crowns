// Aerie Triad — 28-Card FF8 Triple Triad Collection, Booster Packs, World Challengers, Tournaments & Pure Rules Engine

export const ELEMENTS = {
  wind: { id: 'wind', label: 'Wind', icon: '✦', color: '#5ef0e0' },
  fire: { id: 'fire', label: 'Fire', icon: '🔥', color: '#ff7a4a' },
  light: { id: 'light', label: 'Light', icon: '☀', color: '#ffe278' },
  earth: { id: 'earth', label: 'Earth', icon: '◆', color: '#a6d66b' },
  water: { id: 'water', label: 'Water', icon: '💧', color: '#6fb8ff' },
};

// Ranks: [Top, Right, Bottom, Left], 1..10 (10 displays as 'A')
// 28 Cards across 5 Tiers — you start with 5 humble Lv.1 cards and earn EVERYTHING!
export const TRIAD_CARDS = {
  // === LEVEL 1: HUMBLE STARTER & VILLAGE CARDS (5 Starter Cards!) ===
  village_sparrow: {
    id: 'village_sparrow',
    name: 'Terrace Sparrow',
    level: 1,
    element: 'wind',
    ranks: [3, 2, 2, 3],
    artType: 'emblem',
    emblem: 'feather',
    accent: '#82f0e4',
    price: 35,
    modGold: 45,
    modElixir: 'swift_tonic',
    flavor: 'Nests beneath the eaves of Banaue Aerie’s watch-posts.',
  },
  militia_spear: {
    id: 'militia_spear',
    name: 'Aerie Watchman',
    level: 1,
    element: 'earth',
    ranks: [2, 4, 2, 3],
    artType: 'emblem',
    emblem: 'spear',
    accent: '#c9b386',
    price: 35,
    modGold: 45,
    modElixir: 'might_tonic',
    flavor: 'Stands dawn guard along the terraced border trails.',
  },
  terrace_hound: {
    id: 'terrace_hound',
    name: 'Highland Hound',
    level: 1,
    element: 'earth',
    ranks: [4, 2, 3, 2],
    artType: 'emblem',
    emblem: 'paw',
    accent: '#d4a36a',
    price: 40,
    modGold: 45,
    modElixir: 'vital_tonic',
    flavor: 'Loyal mountain tracker with keen ears for approaching boots.',
  },
  wood_buckler: {
    id: 'wood_buckler',
    name: 'Cedar Buckler',
    level: 1,
    element: 'earth',
    ranks: [3, 3, 3, 2],
    artType: 'emblem',
    emblem: 'shield',
    accent: '#b89462',
    price: 40,
    modGold: 45,
    modElixir: 'vital_tonic',
    flavor: 'Carved ironwood shield lacquered in Banaue gold.',
  },
  lantern_moth: {
    id: 'lantern_moth',
    name: 'Lantern Moth',
    level: 1,
    element: 'light',
    ranks: [2, 3, 4, 2],
    artType: 'emblem',
    emblem: 'lantern',
    accent: '#ffe38a',
    price: 40,
    modGold: 45,
    modElixir: 'arcane_tonic',
    flavor: 'Drawn to sanctuary braziers on clear mountain nights.',
  },
  crimson_lancer: {
    id: 'crimson_lancer',
    name: 'Crimson Lancer',
    level: 1,
    element: 'earth',
    ranks: [4, 5, 2, 3],
    artType: 'portrait',
    spriteKey: 'soldier',
    price: 75,
    modGold: 65,
    modElixir: 'vital_tonic',
    flavor: 'Shield-wall regular of the Imperial Bridge Garrison.',
  },
  imperial_archer: {
    id: 'imperial_archer',
    name: 'Ridge Marksman',
    level: 1,
    element: 'wind',
    ranks: [5, 3, 3, 4],
    artType: 'portrait',
    spriteKey: 'enemy_archer',
    price: 80,
    modGold: 65,
    modElixir: 'swift_tonic',
    flavor: 'Scouts the high sandstone ledges with heavy crossbows.',
  },

  // === LEVEL 2: ARCHIPELAGO CREATURES, LANDMARKS & PORT CARDS ===
  synod_mage: {
    id: 'synod_mage',
    name: 'Synod Pyromancer',
    level: 2,
    element: 'fire',
    ranks: [5, 4, 5, 2],
    artType: 'portrait',
    spriteKey: 'enemy_mage',
    price: 110,
    modGold: 85,
    modElixir: 'arcane_tonic',
    flavor: 'Channels amber fire runes in service of the Sun Crown.',
  },
  haribon: {
    id: 'haribon',
    name: 'Haribon',
    level: 2,
    element: 'wind',
    ranks: [6, 5, 3, 4],
    artType: 'emblem',
    emblem: 'eagle',
    accent: '#49e3d4',
    price: 135,
    modGold: 95,
    modElixir: 'swift_tonic',
    flavor: 'Tala’s crested Philippine eagle—swift eyes above the clouds.',
  },
  watchtower_anchor: {
    id: 'watchtower_anchor',
    name: 'Sky-Anchor Shard',
    level: 2,
    element: 'light',
    ranks: [4, 6, 4, 5],
    artType: 'emblem',
    emblem: 'crystal',
    accent: '#76e6ff',
    price: 135,
    modGold: 95,
    modElixir: 'vital_tonic',
    flavor: 'Humming prism keeping the borderland islands aloft.',
  },
  banaue_arch: {
    id: 'banaue_arch',
    name: 'Banaue Arch',
    level: 2,
    element: 'earth',
    ranks: [3, 5, 6, 5],
    artType: 'emblem',
    emblem: 'arch',
    accent: '#d9b56c',
    price: 130,
    modGold: 95,
    modElixir: 'vital_tonic',
    flavor: 'Ancient stone viaduct spanning the sunlit gorge.',
  },
  solis_skiff: {
    id: 'solis_skiff',
    name: 'Solis Wind-Skiff',
    level: 2,
    element: 'wind',
    ranks: [5, 6, 3, 5],
    artType: 'emblem',
    emblem: 'sail',
    accent: '#78d2ff',
    price: 145,
    modGold: 100,
    modElixir: 'swift_tonic',
    flavor: 'Fast merchant clipper riding the Port Solis trade gusts.',
  },
  ember_brazier: {
    id: 'ember_brazier',
    name: 'Watchtower Brazier',
    level: 2,
    element: 'fire',
    ranks: [6, 4, 6, 3],
    artType: 'emblem',
    emblem: 'flame',
    accent: '#ff8a4c',
    price: 145,
    modGold: 100,
    modElixir: 'might_tonic',
    flavor: 'Iron beacon lit when Imperial sails breach the horizon.',
  },
  dusk_owl: {
    id: 'dusk_owl',
    name: 'Gorge Dusk-Owl',
    level: 2,
    element: 'wind',
    ranks: [4, 5, 5, 6],
    artType: 'emblem',
    emblem: 'moon',
    accent: '#b6a8ff',
    price: 150,
    modGold: 100,
    modElixir: 'arcane_tonic',
    flavor: 'Silent hunter gliding between the weeping cliff bridges.',
  },

  // === LEVEL 3: HEROES, COMMANDERS & PORT CHAMPIONS ===
  tala_card: {
    id: 'tala_card',
    name: 'Tala, Star-Blade',
    level: 3,
    element: 'wind',
    ranks: [7, 6, 5, 6],
    artType: 'portrait',
    spriteKey: 'tala',
    price: 260,
    modGold: 140,
    modElixir: 'swift_tonic',
    flavor: 'Scout-captain of Banaue Aerie and keeper of the Morning Star.',
  },
  kaelen_card: {
    id: 'kaelen_card',
    name: 'Kaelen Vance',
    level: 3,
    element: 'fire',
    ranks: [6, 8, 4, 6],
    artType: 'portrait',
    spriteKey: 'kaelen',
    price: 260,
    modGold: 140,
    modElixir: 'might_tonic',
    flavor: 'A lucky coin, a flintlock saber, and a grin under fire.',
  },
  astrid_card: {
    id: 'astrid_card',
    name: 'Astrid',
    level: 3,
    element: 'light',
    ranks: [7, 5, 7, 6],
    artType: 'portrait',
    spriteKey: 'astrid',
    price: 270,
    modGold: 140,
    modElixir: 'vital_tonic',
    flavor: 'Rose-Crest Paladin who chose her conscience over the Crown.',
  },
  captain_varo: {
    id: 'captain_varo',
    name: 'Captain Varo',
    level: 3,
    element: 'earth',
    ranks: [6, 6, 7, 5],
    artType: 'emblem',
    emblem: 'halberd',
    accent: '#e06358',
    price: 240,
    modGold: 130,
    modElixir: 'might_tonic',
    flavor: 'Iron-headed warden of the border bridge.',
  },
  golden_rose_crest: {
    id: 'golden_rose_crest',
    name: 'Golden Rose Crest',
    level: 3,
    element: 'light',
    ranks: [6, 6, 6, 7],
    artType: 'emblem',
    emblem: 'rose',
    accent: '#f5cb62',
    price: 250,
    modGold: 135,
    modElixir: 'vital_tonic',
    flavor: 'Chivalric seal of Astrid’s old borderland order.',
  },
  smuggler_compass: {
    id: 'smuggler_compass',
    name: 'Smuggler’s Compass',
    level: 3,
    element: 'wind',
    ranks: [5, 7, 6, 7],
    artType: 'emblem',
    emblem: 'compass',
    accent: '#5ef0e0',
    price: 280,
    modGold: 145,
    modElixir: 'swift_tonic',
    flavor: 'Points not to north, but toward forgotten floating shrines.',
  },

  // === LEVEL 4: RARE HEROES, RIVALS & OBSERVATORY MASTERS ===
  lucian_card: {
    id: 'lucian_card',
    name: 'Lucian, Dragoon',
    level: 4,
    element: 'wind',
    ranks: [8, 7, 5, 7],
    artType: 'portrait',
    spriteKey: 'lucian',
    price: 390,
    modGold: 185,
    modElixir: 'might_tonic',
    flavor: 'Plunges from the twilight clouds to pierce heavy plate.',
  },
  elowen_card: {
    id: 'elowen_card',
    name: 'Elowen',
    level: 4,
    element: 'light',
    ranks: [6, 7, 8, 6],
    artType: 'portrait',
    spriteKey: 'elowen',
    price: 390,
    modGold: 185,
    modElixir: 'arcane_tonic',
    flavor: 'Carries a steady sanctuary lantern into the darkest skirmish.',
  },
  warden_malrik: {
    id: 'warden_malrik',
    name: 'Warden Malrik',
    level: 4,
    element: 'earth',
    ranks: [7, 8, 6, 6],
    artType: 'emblem',
    emblem: 'shield',
    accent: '#c97f42',
    price: 370,
    modGold: 180,
    modElixir: 'vital_tonic',
    flavor: 'Inquisitor tasked with draining the outer Sky-Anchors.',
  },
  corvus_card: {
    id: 'corvus_card',
    name: 'Corvus',
    level: 4,
    element: 'fire',
    ranks: [8, 6, 7, 8],
    artType: 'portrait',
    spriteKey: 'corvus',
    price: 420,
    modGold: 200,
    modElixir: 'arcane_tonic',
    flavor: 'Scorched hands and forbidden observatory constellations.',
  },
  dorian_ace: {
    id: 'dorian_ace',
    name: 'Dorian’s Silver Jack',
    level: 4,
    element: 'fire',
    ranks: [7, 9, 6, 6],
    artType: 'emblem',
    emblem: 'crown',
    accent: '#ff7a6b',
    price: 440,
    modGold: 210,
    modElixir: 'swift_tonic',
    flavor: 'Signature trick card of Port Solis’s brash Triad prodigy.',
  },

  // === LEVEL 5: LEGENDARY & MYTHIC ARCHIPELAGO CARDS ===
  morning_star_relic: {
    id: 'morning_star_relic',
    name: 'The Morning Star',
    level: 5,
    element: 'wind',
    ranks: [9, 7, 6, 10],
    artType: 'emblem',
    emblem: 'star',
    accent: '#ffe378',
    price: 620,
    modGold: 260,
    modElixir: 'swift_tonic',
    flavor: 'Legendary emblem of free skies across the archipelago.',
  },
  prince_alaric_card: {
    id: 'prince_alaric_card',
    name: 'Prince Alaric',
    level: 5,
    element: 'light',
    ranks: [10, 8, 7, 8],
    artType: 'portrait',
    spriteKey: 'alaric',
    price: 680,
    modGold: 280,
    modElixir: 'might_tonic',
    flavor: 'The Sun-Crowned Usurper whose golden halo commands the spire.',
  },
  sky_queen_card: {
    id: 'sky_queen_card',
    name: 'The Sky-Queen',
    level: 5,
    element: 'light',
    ranks: [10, 9, 8, 9],
    artType: 'emblem',
    emblem: 'halo',
    accent: '#fff0a6',
    price: 900,
    modGold: 340,
    modElixir: 'swift_tonic',
    flavor: 'Mythic card of Mist-Hollow’s unbeaten Triad Sovereign.',
  },
  corsair_flagship: {
    id: 'corsair_flagship',
    name: 'Gilded Frigate',
    level: 4,
    element: 'wind',
    ranks: [7, 8, 6, 7],
    artType: 'emblem',
    emblem: 'sail',
    accent: '#ffd966',
    price: 410,
    modGold: 195,
    modElixir: 'swift_tonic',
    flavor: 'Trophy card won by clearing the Corsair’s Cove Bounty at Port Solis.',
  },
  first_falconer_card: {
    id: 'first_falconer_card',
    name: 'First Falconer',
    level: 5,
    element: 'wind',
    ranks: [9, 10, 8, 9],
    artType: 'emblem',
    emblem: 'eagle',
    accent: '#ffe88a',
    price: 920,
    modGold: 350,
    modElixir: 'might_tonic',
    flavor: 'Legendary founder of Banaue Aerie—claimed in the Mythic Trial of Mist-Hollow.',
  },
  cloud_koi: {
    id: 'cloud_koi',
    name: 'Cloud Koi',
    level: 1,
    element: 'water',
    ranks: [3, 4, 2, 2],
    artType: 'emblem',
    emblem: 'feather',
    accent: '#7fd8ff',
    price: 40,
    modGold: 45,
    modElixir: 'arcane_tonic',
    flavor: 'It swims the updrafts and has never once seen a river.',
  },
  sky_poacher: {
    id: 'sky_poacher',
    name: 'Sky Poacher',
    level: 1,
    element: 'earth',
    ranks: [4, 2, 5, 3],
    artType: 'portrait',
    spriteKey: 'poacher',
    price: 75,
    modGold: 65,
    modElixir: 'might_tonic',
    flavor: 'Follows the eagle paths with a net and a bad conscience.',
  },
  harbor_lighthouse: {
    id: 'harbor_lighthouse',
    name: 'Harbor Lighthouse',
    level: 2,
    element: 'light',
    ranks: [6, 4, 4, 5],
    artType: 'emblem',
    emblem: 'lantern',
    accent: '#ffe9a8',
    price: 145,
    modGold: 95,
    modElixir: 'vital_tonic',
    flavor: 'Every ship in Solis has made it one promise.',
  },
  dock_reaver: {
    id: 'dock_reaver',
    name: 'Dock Reaver',
    level: 2,
    element: 'water',
    ranks: [3, 6, 5, 5],
    artType: 'portrait',
    spriteKey: 'reaver',
    price: 140,
    modGold: 95,
    modElixir: 'might_tonic',
    flavor: 'Unloads cargo that was never on the manifest.',
  },
  lion_templar: {
    id: 'lion_templar',
    name: 'Lion Templar',
    level: 3,
    element: 'earth',
    ranks: [6, 7, 7, 4],
    artType: 'portrait',
    spriteKey: 'lion_knight',
    price: 255,
    modGold: 135,
    modElixir: 'vital_tonic',
    flavor: 'Sworn to a crown that sank before his grandfather was born.',
  },
  mist_arcanist_card: {
    id: 'mist_arcanist_card',
    name: 'Mist Arcanist',
    level: 3,
    element: 'water',
    ranks: [7, 4, 6, 8],
    artType: 'portrait',
    spriteKey: 'mist_arcanist',
    price: 265,
    modGold: 140,
    modElixir: 'arcane_tonic',
    flavor: 'Speaks softly. The fog does the rest.',
  },
  captain_reyna: {
    id: 'captain_reyna',
    name: 'Captain Reyna',
    level: 3,
    element: 'fire',
    ranks: [8, 6, 4, 7],
    artType: 'portrait',
    spriteKey: 'smuggler',
    price: 280,
    modGold: 145,
    modElixir: 'swift_tonic',
    flavor: 'Corsair queen of the lower docks, and a gracious loser.',
  },
  warlord_hadrik: {
    id: 'warlord_hadrik',
    name: 'Warlord Hadrik',
    level: 4,
    element: 'earth',
    ranks: [9, 6, 5, 8],
    artType: 'portrait',
    spriteKey: 'storm_halberdier',
    price: 410,
    modGold: 195,
    modElixir: 'might_tonic',
    flavor: 'He counts his victories in thunderstorms.',
  },
  sir_aldric_card: {
    id: 'sir_aldric_card',
    name: 'Sir Aldric, Last Lion',
    level: 4,
    element: 'light',
    ranks: [7, 8, 9, 5],
    artType: 'portrait',
    spriteKey: 'lion_knight',
    price: 430,
    modGold: 205,
    modElixir: 'vital_tonic',
    flavor: 'He kept the oath long after there was anyone to keep it to.',
  },
  haribon_matriarch: {
    id: 'haribon_matriarch',
    name: 'Haribon Matriarch',
    level: 4,
    element: 'wind',
    ranks: [9, 7, 5, 7],
    artType: 'emblem',
    emblem: 'eagle',
    accent: '#8ff5e4',
    price: 440,
    modGold: 205,
    modElixir: 'swift_tonic',
    flavor: 'The oldest eagle of the terraces. She chose Tala’s first.',
  },
  drowned_queen_card: {
    id: 'drowned_queen_card',
    name: 'Ysolde, the Drowned Queen',
    level: 5,
    element: 'water',
    ranks: [8, 9, 10, 7],
    artType: 'portrait',
    spriteKey: 'drowned_queen',
    price: 760,
    modGold: 300,
    modElixir: 'arcane_tonic',
    flavor: 'Grief that learned to wear a crown, and then to set it down.',
  },
  sunken_crown_relic: {
    id: 'sunken_crown_relic',
    name: 'The Sunken Crown',
    level: 5,
    element: 'water',
    ranks: [10, 8, 7, 10],
    artType: 'emblem',
    emblem: 'crown',
    accent: '#7fe6ff',
    price: 880,
    modGold: 330,
    modElixir: 'vital_tonic',
    flavor: 'Raised from the mist by a steady hand of cards.',
  },
};

export const TRIAD_CARD_ORDER = Object.keys(TRIAD_CARDS);

// Start with almost nothing — 5 humble Lv.1 starter cards!
export const STARTER_TRIAD_CARDS = [
  'village_sparrow',
  'militia_spear',
  'terrace_hound',
  'wood_buckler',
  'lantern_moth',
];

export const DEFAULT_TRIAD_DECK = [...STARTER_TRIAD_CARDS];

// Booster Packs available in City Card Shops!
export const BOOSTER_PACKS = {
  aerie_pack: {
    id: 'aerie_pack',
    name: 'Aerie Beginner Pack',
    price: 85,
    count: 3,
    rarity: 'common',
    desc: '3 cards from Banaue & borderlands (Lv.1–2, small chance of Lv.3).',
    pool: [
      { id: 'village_sparrow', w: 14 },
      { id: 'militia_spear', w: 14 },
      { id: 'terrace_hound', w: 14 },
      { id: 'wood_buckler', w: 14 },
      { id: 'lantern_moth', w: 14 },
      { id: 'crimson_lancer', w: 14 },
      { id: 'imperial_archer', w: 14 },
      { id: 'haribon', w: 10 },
      { id: 'banaue_arch', w: 10 },
      { id: 'watchtower_anchor', w: 8 },
      { id: 'tala_card', w: 3 },
    ],
  },
  solis_pack: {
    id: 'solis_pack',
    name: 'Port Solis Collector Pack',
    price: 195,
    count: 3,
    rarity: 'rare',
    desc: '3 curated Port Solis cards (guaranteed Lv.2+, strong chance of Lv.3 Heroes!).',
    pool: [
      { id: 'synod_mage', w: 12 },
      { id: 'haribon', w: 12 },
      { id: 'watchtower_anchor', w: 12 },
      { id: 'banaue_arch', w: 12 },
      { id: 'solis_skiff', w: 15 },
      { id: 'ember_brazier', w: 14 },
      { id: 'dusk_owl', w: 14 },
      { id: 'kaelen_card', w: 7 },
      { id: 'astrid_card', w: 7 },
      { id: 'golden_rose_crest', w: 8 },
      { id: 'smuggler_compass', w: 5 },
      { id: 'dorian_ace', w: 3 },
    ],
  },
  observatory_pack: {
    id: 'observatory_pack',
    name: 'Astral Observatory Pack',
    price: 380,
    count: 3,
    rarity: 'epic',
    desc: '3 elite Observatory cards (Lv.3–4 guaranteed, rare chance of Level 5 Legends!).',
    pool: [
      { id: 'tala_card', w: 10 },
      { id: 'kaelen_card', w: 10 },
      { id: 'astrid_card', w: 10 },
      { id: 'golden_rose_crest', w: 10 },
      { id: 'smuggler_compass', w: 10 },
      { id: 'lucian_card', w: 12 },
      { id: 'elowen_card', w: 12 },
      { id: 'warden_malrik', w: 11 },
      { id: 'corvus_card', w: 10 },
      { id: 'dorian_ace', w: 8 },
      { id: 'morning_star_relic', w: 4 },
      { id: 'prince_alaric_card', w: 2 },
    ],
  },
};

export function rollBoosterPack(packId) {
  const pack = BOOSTER_PACKS[packId];
  if (!pack) return [];
  const totalW = pack.pool.reduce((s, p) => s + p.w, 0);
  const pulls = [];
  for (let i = 0; i < pack.count; i++) {
    let r = Math.random() * totalW;
    let picked = pack.pool[0].id;
    for (const entry of pack.pool) {
      r -= entry.w;
      if (r <= 0) {
        picked = entry.id;
        break;
      }
    }
    pulls.push(picked);
  }
  return pulls;
}

// Card-Mod Elixirs (FF8 Quezacotl Card-Mod inspired permanent hero upgrades from duplicate cards!)
export const CARD_MOD_ELIXIRS = {
  might_tonic: {
    id: 'might_tonic',
    name: 'Forge-Might Draught',
    stat: 'atk',
    amount: 2,
    label: '+2 ATK',
    desc: 'Permanently increases a chosen hero’s Attack by +2.',
  },
  arcane_tonic: {
    id: 'arcane_tonic',
    name: 'Starlight Ink Vial',
    stat: 'mag',
    amount: 2,
    label: '+2 MAG',
    desc: 'Permanently increases a chosen hero’s Magic by +2.',
  },
  swift_tonic: {
    id: 'swift_tonic',
    name: 'Zephyr Plume Extract',
    stat: 'spd',
    amount: 1,
    label: '+1 SPD',
    desc: 'Permanently increases a chosen hero’s Speed by +1 (faster turns!).',
  },
  vital_tonic: {
    id: 'vital_tonic',
    name: 'Aegis Heart Tonic',
    stat: 'maxHp',
    amount: 8,
    label: '+8 HP',
    desc: 'Permanently increases a chosen hero’s Max HP by +8.',
  },
};

// Company-Wide Permanent Stat Blessings for Collecting Unique Cards (out of 28!)
export const DECK_MASTERY_TIERS = [
  {
    id: 'tier_1',
    needed: 8,
    name: 'Scout’s Foresight',
    stats: { spd: 1, crit: 4 },
    summary: '+1 SPD · +4% CRIT to all heroes',
  },
  {
    id: 'tier_2',
    needed: 13,
    name: 'Tactician’s Edge',
    stats: { atk: 2, mag: 2 },
    summary: '+2 ATK · +2 MAG to all heroes',
  },
  {
    id: 'tier_3',
    needed: 19,
    name: 'Royal Gambit',
    stats: { maxHp: 12, def: 2, res: 2 },
    summary: '+12 HP · +2 DEF · +2 RES to all heroes',
  },
  {
    id: 'tier_4',
    needed: 24,
    name: 'Archipelago Shark',
    stats: { atk: 2, mag: 2, spd: 1, crit: 6 },
    summary: '+2 ATK/MAG · +1 SPD · +6% CRIT to all heroes',
  },
  {
    id: 'tier_5',
    needed: 30,
    name: 'Sovereign of Sunken Crowns',
    stats: { mov: 1, atk: 3, mag: 3, spd: 1 },
    summary: '+1 MOV · +3 ATK/MAG · +1 SPD to all heroes',
  },
];

// =========================================================================
// WORLD TRIAD OPPONENTS (Integrated Across All 5 Cities, Rivals & Tournaments!)
// =========================================================================
export const TRIAD_CHALLENGERS = [
  // --- BANAUE AERIE ---
  {
    id: 'tomas_fisher',
    cityId: 'banaue_aerie',
    name: 'Old Tomas',
    title: 'Terrace Fisherman',
    spriteKey: 'soldier',
    difficulty: 1,
    rules: { same: false, plus: false, elemental: false },
    rulesLabel: 'Banaue · Basic Capture',
    quote: '“Care for a friendly hand while the morning mist clears? Good practice before you cross the bridge!”',
    winQuote: '“Sharp eye, Tala! Take whichever card caught your fancy—and check the Wind-Bell Alcove sometime.”',
    loseQuote: '“Heh, old fishermen still know a trick or two! Try putting your highest edge facing the center.”',
    deck: ['haribon', 'crimson_lancer', 'village_sparrow', 'militia_spear', 'wood_buckler'],
    firstWinGold: 65,
    repeatWinGold: 30,
    firstWinRep: 20,
    firstWinShards: 1,
    firstWinItem: null,
  },
  {
    id: 'kaelen_camp',
    cityId: 'banaue_aerie',
    name: 'Kaelen Vance',
    title: 'Sky-Corsair Partner',
    spriteKey: 'kaelen',
    difficulty: 1,
    rules: { same: false, plus: false, elemental: false },
    rulesLabel: 'Banaue · Basic Capture',
    quote: '“Think you can beat a sky-corsair at cards, boss? Win and I’ll hand over my lucky feather charm.”',
    winQuote: '“Alright, alright—you read my hand clean! Take your pick of my cards.”',
    loseQuote: '“Haha! Never bet against a sky-corsair. Run it back whenever you want.”',
    deck: ['kaelen_card', 'imperial_archer', 'banaue_arch', 'terrace_hound', 'lantern_moth'],
    firstWinGold: 95,
    repeatWinGold: 45,
    firstWinRep: 25,
    firstWinShards: 1,
    firstWinItem: 'hawk_feather_charm',
  },
  {
    id: 'elder_mateo',
    cityId: 'banaue_aerie',
    name: 'Elder Mateo',
    title: 'Aerie Keeper',
    spriteKey: 'elowen',
    difficulty: 2,
    rules: { same: true, plus: false, elemental: false },
    rulesLabel: 'Banaue · Same + Combo',
    quote: '“Before you sail to Port Solis, learn the Same rule—two matching edges turn the tide in an instant.”',
    winQuote: '“You’ve mastered the old Aerie ways, Tala. Carry my blessing across the archipelago.”',
    loseQuote: '“Match two adjacent ranks at once to trigger a Same flip—you’ll need it in Port Solis.”',
    deck: ['tala_card', 'haribon', 'watchtower_anchor', 'banaue_arch', 'lantern_moth'],
    firstWinGold: 130,
    repeatWinGold: 55,
    firstWinRep: 35,
    firstWinShards: 1,
    firstWinItem: 'sky_scout_tunic',
  },

  // --- PORT SOLIS ---
  {
    id: 'astrid_table',
    cityId: 'port_solis',
    name: 'Astrid',
    title: 'Rose-Crest Tactician',
    spriteKey: 'astrid',
    difficulty: 2,
    rules: { same: true, plus: false, elemental: false },
    rulesLabel: 'Port Solis · Same + Combo',
    quote: '“Knightly officers train strategy over Triad boards. Watch out for matching Same ranks!”',
    winQuote: '“Well played! A sharp flanking mind serves us on both board and bridge.”',
    loseQuote: '“A steady defense wins the table. Try matching two edges at once for a Same flip!”',
    deck: ['astrid_card', 'golden_rose_crest', 'captain_varo', 'synod_mage', 'banaue_arch'],
    firstWinGold: 170,
    repeatWinGold: 70,
    firstWinRep: 40,
    firstWinShards: 1,
    firstWinItem: 'gamblers_dice',
  },
  {
    id: 'dorian_rival_1',
    cityId: 'port_solis',
    name: 'Dorian Hale',
    title: 'Rival Card Prodigy',
    spriteKey: 'enemy_archer',
    difficulty: 2,
    rules: { same: true, plus: false, elemental: false },
    rulesLabel: 'Port Solis · Same + Combo',
    quote: '“A mountain falconer at the Gilded Lantern? Cute. Let’s see if your little deck survives Port Solis!”',
    winQuote: '“W-what?! Lucky draw! Don’t get comfortable, Tala—I’ll rebuild my deck and crush you at the Observatory!”',
    loseQuote: '“Too slow, Aerie girl! Go buy a few packs from Sable and come back when you’re serious.”',
    deck: ['dorian_ace', 'solis_skiff', 'ember_brazier', 'imperial_archer', 'crimson_lancer'],
    firstWinGold: 210,
    repeatWinGold: 80,
    firstWinRep: 55,
    firstWinShards: 2,
    firstWinItem: 'eagle_eye_monocle',
  },
  {
    id: 'dock_smuggler',
    cityId: 'port_solis',
    name: 'Vex the Smuggler',
    title: 'Back-Alley Shark',
    spriteKey: 'soldier',
    difficulty: 3,
    rules: { same: true, plus: true, elemental: false },
    rulesLabel: 'Back-Alley · Same · Plus · Combo',
    quote: '“Beat me under Alley rules—Same AND Plus—and I’ll give you the password to the Shadow Broker’s cellar.”',
    winQuote: '“Heh… sharp as a kampilan. Tell the Shadow Broker ‘North Wind Pays.’ And take my compass.”',
    loseQuote: '“Alley rules don’t forgive sloppy sums! Watch the Plus pairs before you drop.”',
    deck: ['smuggler_compass', 'solis_skiff', 'dusk_owl', 'synod_mage', 'captain_varo'],
    firstWinGold: 230,
    repeatWinGold: 85,
    firstWinRep: 55,
    firstWinShards: 2,
    firstWinItem: null,
  },

  // --- WEEPING WATCHTOWER ---
  {
    id: 'lucian_table',
    cityId: 'watchtower_outpost',
    name: 'Lucian',
    title: 'Exiled Sky-Dragoon',
    spriteKey: 'lucian',
    difficulty: 3,
    rules: { same: true, plus: true, elemental: false },
    rulesLabel: 'Watchtower · Same · Plus · Combo',
    quote: '“No soft rules up on the cliffs—Same and Plus are both live. Beat me and this gale mantle is yours.”',
    winQuote: '“Tch… didn’t see that Plus chain coming. Earned it fair and square.”',
    loseQuote: '“Check the sums of adjacent sides before you drop your card—Plus flips the whole board.”',
    deck: ['lucian_card', 'dusk_owl', 'warden_malrik', 'ember_brazier', 'haribon'],
    firstWinGold: 260,
    repeatWinGold: 95,
    firstWinRep: 65,
    firstWinShards: 2,
    firstWinItem: 'sky_sovereign_cloak',
  },
  {
    id: 'elowen_table',
    cityId: 'watchtower_outpost',
    name: 'Elowen',
    title: 'Lantern Keeper',
    spriteKey: 'elowen',
    difficulty: 3,
    rules: { same: true, plus: false, elemental: true },
    rulesLabel: 'Watchtower · Same · Elemental',
    quote: '“The cliffside Sky-Anchor bends elemental energies across the board—place Light and Wind cards wisely!”',
    winQuote: '“Warmly played, Tala! May this sanctuary blessing shield you at the Observatory.”',
    loseQuote: '“Mind the glowing elemental tiles—a matching element grants +1 to all four sides!”',
    deck: ['elowen_card', 'watchtower_anchor', 'golden_rose_crest', 'dusk_owl', 'lantern_moth'],
    firstWinGold: 250,
    repeatWinGold: 95,
    firstWinRep: 60,
    firstWinShards: 2,
    firstWinItem: 'aegis_signet',
  },

  // --- OBSERVATORY QUARTER (TRIAD CIRCLE OF FOUR & GRANDMASTER) ---
  {
    id: 'dorian_rival_2',
    cityId: 'observatory_quarter',
    name: 'Dorian Hale (Evolved)',
    title: 'Circle of Four · Spade',
    spriteKey: 'enemy_archer',
    difficulty: 3,
    rules: { same: true, plus: true, elemental: true },
    rulesLabel: 'Observatory · Same · Plus · Elemental',
    quote: '“Didn’t think I’d make it to the Starlight Salon before you, Tala? My rebuilt deck is unbeatable!”',
    winQuote: '“…Okay, I admit it. You’re the real deal. Take my Ace—and go beat Corvus for both of us!”',
    loseQuote: '“Ha! Told you I’ve been grinding the Observatory tables! Rematch anytime.”',
    deck: ['dorian_ace', 'smuggler_compass', 'solis_skiff', 'ember_brazier', 'captain_varo'],
    firstWinGold: 320,
    repeatWinGold: 115,
    firstWinRep: 80,
    firstWinShards: 3,
    firstWinItem: 'amber_focus_ring',
  },
  {
    id: 'corvus_master',
    cityId: 'observatory_quarter',
    name: 'Corvus',
    title: 'Observatory Grandmaster',
    spriteKey: 'corvus',
    difficulty: 4,
    rules: { same: true, plus: true, elemental: true },
    rulesLabel: 'Observatory · Same · Plus · Elemental',
    quote: '“Alaric and I played this game for years in the Observatory. Let us see if you can claim his card.”',
    winQuote: '“Magnificent. Not even the Sun-Crowned could break that formation. The Astral Ring is yours.”',
    loseQuote: '“Respect the elemental ley-tiles—a single +1 shifts every Plus equation on the board.”',
    deck: ['prince_alaric_card', 'morning_star_relic', 'corvus_card', 'lucian_card', 'elowen_card'],
    firstWinGold: 420,
    repeatWinGold: 140,
    firstWinRep: 110,
    firstWinShards: 3,
    firstWinItem: 'astral_crown_signet',
  },

  // --- SECRET ISLE: MIST-HOLLOW SHRINE (HIDDEN LEGENDARY CHAMPION!) ---
  {
    id: 'sky_queen_boss',
    cityId: 'mist_hollow',
    name: 'The Sky-Queen',
    title: 'Mythic Triad Sovereign',
    spriteKey: 'alaric',
    difficulty: 4,
    rules: { same: true, plus: true, elemental: true },
    rulesLabel: 'Mist-Hollow · Master Rules (All Active)',
    quote: '“Few mortals find the road through the mist. Show me a hand worthy of the First Falconer’s Diadem.”',
    winQuote: '“Astonishing… The winds themselves bow to your strategy, Tala. My card and diadem belong to you.”',
    loseQuote: '“Return when your collection is stronger, Star-Blade. The mist waits patiently.”',
    deck: ['sky_queen_card', 'prince_alaric_card', 'morning_star_relic', 'corvus_card', 'dorian_ace'],
    firstWinGold: 650,
    repeatWinGold: 220,
    firstWinRep: 180,
    firstWinShards: 5,
    firstWinItem: 'first_falconer_crown',
  },
  {
    id: 'reyna_table',
    cityId: 'port_solis',
    name: 'Captain Reyna',
    title: 'Corsair at Leisure',
    spriteKey: 'smuggler',
    difficulty: 4,
    rules: { same: true, plus: true, elemental: true },
    rulesLabel: 'Corsair Rules · Same · Plus · Elemental',
    quote: '“You sank my ship, Falconer. The least you can do is lose at cards.”',
    winQuote: '“Ha! Outdrawn on deck and at the table. Drinks are on me.”',
    loseQuote: '“And that is how a corsair takes back her pride.”',
    deck: ['captain_reyna', 'dorian_ace', 'dock_reaver', 'smuggler_compass', 'solis_skiff'],
    firstWinGold: 340,
    repeatWinGold: 115,
    firstWinRep: 80,
    firstWinShards: 3,
    firstWinItem: null,
    isUnlocked: (camp) => camp.isContractCleared('ctr_reyna'),
  },
  {
    id: 'hadrik_table',
    cityId: 'watchtower_outpost',
    name: 'Warlord Hadrik',
    title: 'Storm of the Canyon',
    spriteKey: 'storm_halberdier',
    difficulty: 4,
    rules: { same: true, plus: true, elemental: true },
    rulesLabel: 'Canyon Rules · Same · Plus · Elemental',
    quote: '“You beat me with steel. Cards need patience. I have been practising.”',
    winQuote: '“Hm. Patience, it seems, needs more practice.”',
    loseQuote: '“The canyon keeps score, little eagle.”',
    deck: ['warlord_hadrik', 'warden_malrik', 'lion_templar', 'captain_varo', 'lucian_card'],
    firstWinGold: 400,
    repeatWinGold: 135,
    firstWinRep: 95,
    firstWinShards: 3,
    firstWinItem: null,
    isUnlocked: (camp) => camp.isContractCleared('ctr_hadrik'),
  },
  {
    id: 'aldric_table',
    cityId: 'mist_hollow',
    name: 'Sir Aldric',
    title: 'The Last Lion',
    spriteKey: 'lion_knight',
    difficulty: 4,
    rules: { same: true, plus: true, elemental: true },
    rulesLabel: 'Oath Rules · Same · Plus · Elemental',
    quote: '“The old court played by candlelight. Indulge a tired knight, my lady.”',
    winQuote: '“Well played. My queen would have liked you.”',
    loseQuote: '“Forgive me. Three centuries leave time to study.”',
    deck: ['sir_aldric_card', 'lion_templar', 'golden_rose_crest', 'elowen_card', 'prince_alaric_card'],
    firstWinGold: 460,
    repeatWinGold: 155,
    firstWinRep: 110,
    firstWinShards: 3,
    firstWinItem: null,
    isUnlocked: (camp) => camp.isContractCleared('ctr_lion_oath'),
  },
  {
    id: 'ysolde_table',
    cityId: 'mist_hollow',
    name: 'Ysolde',
    title: 'The Queen at Peace',
    spriteKey: 'drowned_queen',
    difficulty: 4,
    rules: { same: true, plus: true, elemental: true },
    rulesLabel: 'Tidal Rules · Same · Plus · Elemental',
    quote: '“I had forgotten that water can also play. Sit with me a while.”',
    winQuote: '“So light, to lose. Thank you.”',
    loseQuote: '“The tide always comes back, dear one. So may you.”',
    deck: ['drowned_queen_card', 'mist_arcanist_card', 'sky_queen_card', 'sir_aldric_card', 'haribon_matriarch'],
    firstWinGold: 620,
    repeatWinGold: 205,
    firstWinRep: 150,
    firstWinShards: 3,
    firstWinItem: null,
    isUnlocked: (camp) => camp.completedChapters.includes(7),
  },
];

// 3 Repeatable Knockout Tournaments!
export const TRIAD_TOURNAMENTS = [
  {
    id: 'solis_open',
    cityId: 'port_solis',
    name: 'Port Solis Open Cup',
    entryFee: 60,
    minRep: 60,
    rules: { same: true, plus: false, elemental: false },
    rulesLabel: 'Same + Combo',
    rounds: ['tomas_fisher', 'astrid_table', 'dorian_rival_1'],
    prizeGold: 280,
    prizeRep: 75,
    prizeShards: 2,
    prizeCard: 'solis_skiff',
    prizePack: 'solis_pack',
    desc: 'Win 3 consecutive matches at the Gilded Lantern to claim the Port Solis Trophy Purse & a free Collector Pack!',
  },
  {
    id: 'observatory_invitational',
    cityId: 'observatory_quarter',
    name: 'Observatory Grand Invitational',
    entryFee: 120,
    minRep: 200,
    rules: { same: true, plus: true, elemental: true },
    rulesLabel: 'Same · Plus · Elemental',
    rounds: ['lucian_table', 'dorian_rival_2', 'corvus_master'],
    prizeGold: 520,
    prizeRep: 140,
    prizeShards: 4,
    prizeCard: 'morning_star_relic',
    prizePack: 'observatory_pack',
    desc: 'The archipelago’s premier 3-round salon championship. Defeat the Circle masters to win The Morning Star!',
  },
  {
    id: 'mist_sovereign_cup',
    cityId: 'mist_hollow',
    name: 'Mist-Hollow Sovereign Cup',
    entryFee: 180,
    minRep: 340,
    rules: { same: true, plus: true, elemental: true },
    rulesLabel: 'Master Rules · All Active',
    rounds: ['dorian_rival_2', 'corvus_master', 'sky_queen_boss'],
    prizeGold: 850,
    prizeRep: 200,
    prizeShards: 6,
    prizeCard: 'first_falconer_card',
    prizePack: 'observatory_pack',
    desc: 'The ultimate 3-round Triad gauntlet above the clouds—conquer Dorian, Corvus, and The Sky-Queen!',
  },
  {
    id: 'sunken_crown_championship',
    cityId: 'banaue_aerie',
    name: 'Sunken Crown Championship',
    entryFee: 200,
    minRep: 340,
    isUnlocked: (camp) => camp.completedChapters.includes(3),
    rules: { same: true, plus: true, elemental: true },
    rulesLabel: 'Championship Rules',
    rounds: ['elder_mateo', 'corvus_master', 'sky_queen_boss'],
    prizeGold: 900,
    prizeRep: 200,
    prizeShards: 6,
    prizeCard: 'sunken_crown_relic',
    prizePack: 'observatory_pack',
    desc: 'Banaue hosts the whole archipelago for one night. Three masters, three rule sets, one crown.',
  },
];

/** A cup round as { challenger, rules, rulesLabel }. A round given as a plain challenger id uses the cup's rules. */
export function getTournamentRound(tournament, index) {
  const { rules, rulesLabel } = tournament;
  const round = tournament.rounds[index];
  return typeof round === 'string' ? { challenger: round, rules, rulesLabel } : { rules, rulesLabel, ...round };
}

// =========================================================================
// PURE TRIPLE TRIAD RULES ENGINE (TESTABLE IN BOTH BROWSER & NODE!)
// =========================================================================

// Side indices: 0 = Top, 1 = Right, 2 = Bottom, 3 = Left
const NEIGHBORS = [
  { dr: -1, dc: 0, mySide: 0, theirSide: 2 }, // Top neighbor
  { dr: 0, dc: 1, mySide: 1, theirSide: 3 },  // Right neighbor
  { dr: 1, dc: 0, mySide: 2, theirSide: 0 },  // Bottom neighbor
  { dr: 0, dc: -1, mySide: 3, theirSide: 1 }, // Left neighbor
];

export function formatRank(val) {
  return val >= 10 ? 'A' : String(val);
}

export function getElementModifier(cardId, tileElement) {
  if (!tileElement) return 0;
  const card = TRIAD_CARDS[cardId];
  if (!card) return 0;
  return card.element === tileElement ? 1 : -1;
}

export function getEffectiveRank(cardId, sideIdx, tileElement) {
  const card = TRIAD_CARDS[cardId];
  if (!card) return 1;
  const mod = getElementModifier(cardId, tileElement);
  return Math.max(1, Math.min(10, card.ranks[sideIdx] + mod));
}

export function generateElementalBoard(enabled) {
  const tiles = Array(9).fill(null);
  if (!enabled) return tiles;
  const elKeys = Object.keys(ELEMENTS);
  const indices = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  for (let k = 0; k < 3; k++) {
    tiles[indices[k]] = elKeys[Math.floor(Math.random() * elKeys.length)];
  }
  return tiles;
}

export function evaluateTriadPlacement(board, tileElements, rules, cellIdx, cardId, owner) {
  const nextBoard = board.map((cell) => (cell ? { ...cell } : null));
  nextBoard[cellIdx] = { cardId, owner };

  const row = Math.floor(cellIdx / 3);
  const col = cellIdx % 3;
  const placedEl = tileElements?.[cellIdx] || null;

  const adjEntries = [];
  for (const n of NEIGHBORS) {
    const nr = row + n.dr;
    const nc = col + n.dc;
    if (nr < 0 || nr > 2 || nc < 0 || nc > 2) continue;
    const nIdx = nr * 3 + nc;
    const adj = nextBoard[nIdx];
    if (!adj) continue;
    const adjEl = tileElements?.[nIdx] || null;
    const myBase = TRIAD_CARDS[cardId].ranks[n.mySide];
    const theirBase = TRIAD_CARDS[adj.cardId].ranks[n.theirSide];
    const myEff = getEffectiveRank(cardId, n.mySide, placedEl);
    const theirEff = getEffectiveRank(adj.cardId, n.theirSide, adjEl);
    adjEntries.push({ nIdx, adj, myBase, theirBase, myEff, theirEff });
  }

  const triggers = [];
  const comboQueue = [];
  const flippedSet = new Set();

  if (rules.same) {
    const sameMatches = adjEntries.filter((e) => e.myBase === e.theirBase);
    const enemySame = sameMatches.filter((e) => e.adj.owner !== owner);
    if (sameMatches.length >= 2 && enemySame.length >= 1) {
      const flipped = [];
      for (const e of enemySame) {
        nextBoard[e.nIdx].owner = owner;
        flippedSet.add(e.nIdx);
        flipped.push(e.nIdx);
        comboQueue.push(e.nIdx);
      }
      triggers.push({ kind: 'SAME', cells: flipped });
    }
  }

  if (rules.plus) {
    const bySum = new Map();
    for (const e of adjEntries) {
      const sum = e.myBase + e.theirBase;
      if (!bySum.has(sum)) bySum.set(sum, []);
      bySum.get(sum).push(e);
    }
    const plusFlipped = [];
    for (const group of bySum.values()) {
      if (group.length >= 2 && group.some((e) => e.adj.owner !== owner)) {
        for (const e of group) {
          if (e.adj.owner !== owner && !flippedSet.has(e.nIdx)) {
            nextBoard[e.nIdx].owner = owner;
            flippedSet.add(e.nIdx);
            plusFlipped.push(e.nIdx);
            comboQueue.push(e.nIdx);
          }
        }
      }
    }
    if (plusFlipped.length > 0) {
      triggers.push({ kind: 'PLUS', cells: plusFlipped });
    }
  }

  const basicFlipped = [];
  for (const e of adjEntries) {
    if (e.adj.owner !== owner && !flippedSet.has(e.nIdx) && e.myEff > e.theirEff) {
      nextBoard[e.nIdx].owner = owner;
      flippedSet.add(e.nIdx);
      basicFlipped.push(e.nIdx);
    }
  }
  if (basicFlipped.length > 0) {
    triggers.push({ kind: 'BASIC', cells: basicFlipped });
  }

  const visitedCombo = new Set();
  while (comboQueue.length > 0) {
    const srcIdx = comboQueue.shift();
    if (visitedCombo.has(srcIdx)) continue;
    visitedCombo.add(srcIdx);

    const srcCard = nextBoard[srcIdx];
    const sr = Math.floor(srcIdx / 3);
    const sc = srcIdx % 3;
    const srcEl = tileElements?.[srcIdx] || null;
    const waveFlipped = [];

    for (const n of NEIGHBORS) {
      const nr = sr + n.dr;
      const nc = sc + n.dc;
      if (nr < 0 || nr > 2 || nc < 0 || nc > 2) continue;
      const nIdx = nr * 3 + nc;
      const adj = nextBoard[nIdx];
      if (!adj || adj.owner === owner) continue;
      const adjEl = tileElements?.[nIdx] || null;
      const myEff = getEffectiveRank(srcCard.cardId, n.mySide, srcEl);
      const theirEff = getEffectiveRank(adj.cardId, n.theirSide, adjEl);
      if (myEff > theirEff) {
        nextBoard[nIdx].owner = owner;
        flippedSet.add(nIdx);
        waveFlipped.push(nIdx);
        comboQueue.push(nIdx);
      }
    }
    if (waveFlipped.length > 0) {
      triggers.push({ kind: 'COMBO', cells: waveFlipped });
    }
  }

  return {
    nextBoard,
    flippedCells: Array.from(flippedSet),
    triggers,
  };
}

export function computeTriadScores(board, playerHandCount, opponentHandCount) {
  let player = playerHandCount;
  let opponent = opponentHandCount;
  for (const cell of board) {
    if (!cell) continue;
    if (cell.owner === 'player') player++;
    else opponent++;
  }
  return { player, opponent };
}

export function chooseTriadAIMove(board, tileElements, rules, aiHand, difficulty = 2) {
  const emptyCells = [];
  for (let i = 0; i < 9; i++) {
    if (!board[i]) emptyCells.push(i);
  }
  if (emptyCells.length === 0 || aiHand.length === 0) return null;

  const candidates = [];
  for (let hIdx = 0; hIdx < aiHand.length; hIdx++) {
    const cardId = aiHand[hIdx];
    const card = TRIAD_CARDS[cardId];
    for (const cellIdx of emptyCells) {
      const res = evaluateTriadPlacement(board, tileElements, rules, cellIdx, cardId, 'opponent');
      let score = res.flippedCells.length * 26;

      if (res.triggers.some((t) => t.kind === 'SAME' || t.kind === 'PLUS')) score += 14;
      if (res.triggers.some((t) => t.kind === 'COMBO')) score += 16;

      const elMod = getElementModifier(cardId, tileElements?.[cellIdx]);
      score += elMod * 6;

      const r = Math.floor(cellIdx / 3);
      const c = cellIdx % 3;
      let exposedSafety = 0;
      for (const n of NEIGHBORS) {
        const nr = r + n.dr;
        const nc = c + n.dc;
        const rank = card.ranks[n.mySide] + elMod;
        if (nr < 0 || nr > 2 || nc < 0 || nc > 2) {
          exposedSafety += (7 - rank) * 0.8;
        } else if (!board[nr * 3 + nc]) {
          exposedSafety += (rank - 5) * 1.4;
        }
      }
      score += exposedSafety * (difficulty >= 2 ? 1.15 : 0.4);
      if ([0, 2, 6, 8].includes(cellIdx) && emptyCells.length >= 6) score += 2.5;

      const jitter = difficulty === 1 ? Math.random() * 14 : difficulty === 2 ? Math.random() * 6 : Math.random() * 1.5;
      candidates.push({ handIdx: hIdx, cardId, cellIdx, score: score + jitter });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0];
}
