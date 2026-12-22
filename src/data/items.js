// Equipment Catalog with Explicit Weapon Types, Armor Weight Classes (Cloth / Leather / Mail / Plate) & Upgrade Scaling

export const WEAPON_TYPES = {
  blade: { id: 'blade', label: 'Kampilan', icon: '🗡', desc: 'Swift curved highland blades.' },
  gunblade: { id: 'gunblade', label: 'Trigger-Blade', icon: '🔫', desc: 'Flintlock-chambered sabers with high Crit.' },
  sword: { id: 'sword', label: 'Knight Sword', icon: '⚔', desc: 'Balanced chivalric longswords & greatswords.' },
  lance: { id: 'lance', label: 'Dragoon Lance', icon: '🔱', desc: 'Long-reach armor-piercing polearms.' },
  staff: { id: 'staff', label: 'Arcane Staff', icon: '🔮', desc: 'Destructive black-magic focus rods.' },
  crozier: { id: 'crozier', label: 'Sanctuary Staff', icon: '🏮', desc: 'Lantern staves amplifying healing & resistance.' },
};

export const ARMOR_TYPES = {
  cloth: { id: 'cloth', label: 'Cloth', icon: '🧵', color: '#8ad4ff', desc: 'Light vestments boosting RES, MAG & MP.' },
  leather: { id: 'leather', label: 'Leather', icon: '🦺', color: '#c9a66b', desc: 'Agile scout gear boosting SPD, CRIT & mobility.' },
  mail: { id: 'mail', label: 'Mail', icon: '⛓', color: '#86e8c8', desc: 'Balanced chain & dragonscale armor for frontline versatility.' },
  plate: { id: 'plate', label: 'Plate', icon: '🛡', color: '#e8c468', desc: 'Heavy fortress steel delivering maximum DEF & HP.' },
};

export const ACCESSORY_TYPES = {
  charm: { id: 'charm', label: 'Charm', icon: '🪶' },
  ring: { id: 'ring', label: 'Signet', icon: '💍' },
  relic: { id: 'relic', label: 'Relic', icon: '✦' },
};

export function getItemTypeMeta(item) {
  if (!item) return { label: 'Gear', icon: '•', color: '#cbd5e1' };
  if (item.slot === 'weapon') return WEAPON_TYPES[item.itemType] || { label: 'Weapon', icon: '⚔', color: '#ffe38e' };
  if (item.slot === 'armor') return ARMOR_TYPES[item.itemType] || { label: 'Armor', icon: '🛡', color: '#9bf7c5' };
  return ACCESSORY_TYPES[item.itemType] || { label: 'Accessory', icon: '💍', color: '#a8dcff' };
}

export const ITEMS = {
  // =========================================================================
  // WEAPONS (6 Clear Weapon Types!)
  // =========================================================================
  worn_sky_knife: {
    id: 'worn_sky_knife',
    name: 'Worn Aerie Knife',
    slot: 'weapon',
    itemType: 'blade',
    rarity: 'common',
    price: 45,
    stats: { atk: 2 },
    desc: 'A notched scouting blade passed down in Banaue Aerie. Humble, but dependable.',
  },
  iron_kampilan: {
    id: 'iron_kampilan',
    name: 'Iron Kampilan',
    slot: 'weapon',
    itemType: 'blade',
    rarity: 'common',
    price: 145,
    stats: { atk: 5, spd: 1 },
    desc: 'Balanced notched ancestral blade favored by aerie scouts.',
  },
  wind_kampilan: {
    id: 'wind_kampilan',
    name: 'Gale-Forged Kampilan',
    slot: 'weapon',
    itemType: 'blade',
    rarity: 'rare',
    price: 320,
    stats: { atk: 10, spd: 2, crit: 8 },
    desc: 'Inlaid with wind-runes along its spine. Strikes swift and true.',
  },
  starlight_kampilan: {
    id: 'starlight_kampilan',
    name: 'Morning-Star Kampilan',
    slot: 'weapon',
    itemType: 'blade',
    rarity: 'epic',
    price: 560,
    stats: { atk: 16, spd: 3, crit: 12 },
    desc: 'A masterwork sky-blade that hums when elevated above the clouds.',
  },
  haribon_talon_kampilan: {
    id: 'haribon_talon_kampilan',
    name: 'Haribon Talon Kampilan',
    slot: 'weapon',
    itemType: 'blade',
    rarity: 'epic',
    price: 680,
    stats: { atk: 18, spd: 3, crit: 14 },
    desc: 'Forged from drowned crown-gold and a feather the great eagle gave freely.',
  },

  flintlock_saber: {
    id: 'flintlock_saber',
    name: 'Corsair Trigger-Saber',
    slot: 'weapon',
    itemType: 'gunblade',
    rarity: 'common',
    price: 140,
    stats: { atk: 6, crit: 5 },
    desc: 'Weathered steel saber fitted with a brass wheel-lock chamber.',
  },
  crimson_trigger: {
    id: 'crimson_trigger',
    name: 'Crimson Trigger-Blade',
    slot: 'weapon',
    itemType: 'gunblade',
    rarity: 'rare',
    price: 330,
    stats: { atk: 12, crit: 14, spd: 1 },
    desc: 'High-pressure arcane chamber tuned for devastating point-blank bursts.',
  },
  smugglers_repeater: {
    id: 'smugglers_repeater',
    name: 'Smuggler’s Repeater',
    slot: 'weapon',
    itemType: 'gunblade',
    rarity: 'rare',
    price: 350,
    stats: { atk: 13, crit: 10, spd: 2 },
    desc: 'Four chambers, no questions asked at the harbor gate.',
  },
  tempest_gunblade: {
    id: 'tempest_gunblade',
    name: 'Solis Tempest Carbine',
    slot: 'weapon',
    itemType: 'gunblade',
    rarity: 'epic',
    price: 550,
    stats: { atk: 16, crit: 18, spd: 2 },
    desc: 'Secret Port Solis prototype with a dual-spark barrel.',
  },

  knight_longsword: {
    id: 'knight_longsword',
    name: 'Oath-Ribbon Longsword',
    slot: 'weapon',
    itemType: 'sword',
    rarity: 'common',
    price: 140,
    stats: { atk: 6, def: 1 },
    desc: 'Battle-tested knightly blade wrapped in an unbroken vow ribbon.',
  },
  rose_greatsword: {
    id: 'rose_greatsword',
    name: 'Gilded Rose Blade',
    slot: 'weapon',
    itemType: 'sword',
    rarity: 'rare',
    price: 330,
    stats: { atk: 12, def: 3, maxHp: 12 },
    desc: 'Engraved with the Golden Rose of House Aurelia. Bolsters resolve.',
  },
  lionheart_claymore: {
    id: 'lionheart_claymore',
    name: 'Lionheart Claymore',
    slot: 'weapon',
    itemType: 'sword',
    rarity: 'epic',
    price: 580,
    stats: { atk: 17, def: 5, maxHp: 20 },
    desc: 'Sir Aldric’s oath-blade. It grows warm when a promise is kept.',
  },
  mythril_blade: {
    id: 'mythril_blade',
    name: 'Rabanastre Mythril Blade',
    slot: 'weapon',
    itemType: 'sword',
    rarity: 'rare',
    price: 355,
    stats: { atk: 12, spd: 2, crit: 12 },
    desc: 'Vaan’s sleek Ivalice short sword—feather-light and lethal on rapid sky-pirate strikes.',
  },

  steel_dragon_lance: {
    id: 'steel_dragon_lance',
    name: 'Sky-Steel Lance',
    slot: 'weapon',
    itemType: 'lance',
    rarity: 'common',
    price: 155,
    stats: { atk: 7, spd: 1 },
    desc: 'Balanced long-reach dragoon spear weighted for aerial dives.',
  },
  dragon_talon_lance: {
    id: 'dragon_talon_lance',
    name: 'Dragon-Talon Halberd',
    slot: 'weapon',
    itemType: 'lance',
    rarity: 'rare',
    price: 365,
    stats: { atk: 14, crit: 10, spd: 1 },
    desc: 'Notched cobalt steel forged to pierce heavy imperial plate.',
  },
  stormpiercer_lance: {
    id: 'stormpiercer_lance',
    name: 'Stormpiercer',
    slot: 'weapon',
    itemType: 'lance',
    rarity: 'epic',
    price: 570,
    stats: { atk: 17, crit: 12, spd: 2 },
    desc: 'A canyon warlord’s lance that still hums before rain.',
  },

  charred_ruby_staff: {
    id: 'charred_ruby_staff',
    name: 'Ember-Caged Staff',
    slot: 'weapon',
    itemType: 'staff',
    rarity: 'common',
    price: 155,
    stats: { mag: 8, maxMp: 6 },
    desc: 'Twisted black iron housing a smoldering shard of ember-ruby.',
  },
  mistglass_staff: {
    id: 'mistglass_staff',
    name: 'Mistglass Staff',
    slot: 'weapon',
    itemType: 'staff',
    rarity: 'rare',
    price: 345,
    stats: { mag: 12, crit: 6, maxMp: 8 },
    desc: 'Cold to the touch, with a small weather system inside.',
  },
  ash_sovereign_staff: {
    id: 'ash_sovereign_staff',
    name: 'Astral Cinder Rod',
    slot: 'weapon',
    itemType: 'staff',
    rarity: 'epic',
    price: 530,
    stats: { mag: 16, crit: 10, maxMp: 10 },
    desc: 'Channels forbidden observatory flame with terrifying precision.',
  },

  birch_lantern_staff: {
    id: 'birch_lantern_staff',
    name: 'Sanctuary Birch Staff',
    slot: 'weapon',
    itemType: 'crozier',
    rarity: 'common',
    price: 145,
    stats: { mag: 7, res: 2 },
    desc: 'Crooked silver-birch staff hung with a warm sanctuary lantern.',
  },
  sun_chalice_staff: {
    id: 'sun_chalice_staff',
    name: 'Sun-Chalice Crozier',
    slot: 'weapon',
    itemType: 'crozier',
    rarity: 'rare',
    price: 355,
    stats: { mag: 13, res: 5, maxMp: 10 },
    desc: 'Amplifies restorative light across wide battlefield formations.',
  },
  dawnsinger_crozier: {
    id: 'dawnsinger_crozier',
    name: 'Dawnsinger Crozier',
    slot: 'weapon',
    itemType: 'crozier',
    rarity: 'epic',
    price: 540,
    stats: { mag: 16, res: 7, maxMp: 14 },
    desc: 'Rings once at sunrise, wherever its bearer sleeps.',
  },

  // =========================================================================
  // ARMOR — 4 DISTINCT WEIGHT CLASSES: CLOTH · LEATHER · MAIL · PLATE
  // =========================================================================

  // --- CLOTH (All Heroes — high RES, MAG & MP) ---
  traveler_tunic: {
    id: 'traveler_tunic',
    name: 'Linen Wind-Tunic',
    slot: 'armor',
    itemType: 'cloth',
    rarity: 'common',
    price: 50,
    stats: { def: 1, res: 2, maxHp: 4 },
    desc: 'Simple woven mountain cloth offering light protection from alpine winds.',
  },
  sanctuary_cloak: {
    id: 'sanctuary_cloak',
    name: 'Crimson-Trim Cloak',
    slot: 'armor',
    itemType: 'cloth',
    rarity: 'common',
    price: 165,
    stats: { def: 3, res: 6, maxHp: 12 },
    desc: 'Heavy ivory traveling mantle with bronze frontline bracers.',
  },
  constellation_mantle: {
    id: 'constellation_mantle',
    name: 'Star-Woven Vestments',
    slot: 'armor',
    itemType: 'cloth',
    rarity: 'rare',
    price: 320,
    stats: { def: 3, res: 9, mag: 4, maxMp: 10 },
    desc: 'Embroidered with golden star charts that ward off hostile spells.',
  },
  shadow_broker_cloak: {
    id: 'shadow_broker_cloak',
    name: 'Smuggler’s Mist Shroud',
    slot: 'armor',
    itemType: 'cloth',
    rarity: 'epic',
    price: 520,
    stats: { def: 5, res: 8, spd: 3, crit: 12 },
    desc: 'Contraband twilight-silk cloak sold only in Port Solis’s hidden dockside.',
  },
  tideweave_robe: {
    id: 'tideweave_robe',
    name: 'Tideweave Robe',
    slot: 'armor',
    itemType: 'cloth',
    rarity: 'epic',
    price: 540,
    stats: { def: 5, res: 12, mag: 6, maxMp: 14 },
    desc: 'Woven from water that forgot how to fall.',
  },

  // --- LEATHER (Agile Scouts & Frontline Skirmishers — SPD & CRIT!) ---
  sky_scout_tunic: {
    id: 'sky_scout_tunic',
    name: 'Aerie Scout Leathers',
    slot: 'armor',
    itemType: 'leather',
    rarity: 'common',
    price: 130,
    stats: { def: 3, res: 2, maxHp: 8, spd: 1 },
    desc: 'Supple stitched highland leather reinforced at the shoulders for agile scouts.',
  },
  wolf_fur_coat: {
    id: 'wolf_fur_coat',
    name: 'Wolf-Trim Greatcoat',
    slot: 'armor',
    itemType: 'leather',
    rarity: 'common',
    price: 170,
    stats: { def: 4, res: 3, maxHp: 10, spd: 1, crit: 5 },
    desc: 'Waxed heavy leather lined with crimson wool against high winds.',
  },
  rabanastre_vest: {
    id: 'rabanastre_vest',
    name: 'Rabanastre Filigree Vest',
    slot: 'armor',
    itemType: 'leather',
    rarity: 'rare',
    price: 310,
    stats: { def: 5, res: 4, maxHp: 12, spd: 2, crit: 8 },
    desc: 'Cropped gunmetal-and-gold bolero worn with a crimson desert sash for peak agility.',
  },
  gale_ranger_jerkin: {
    id: 'gale_ranger_jerkin',
    name: 'Gale-Strider Brigandine',
    slot: 'armor',
    itemType: 'leather',
    rarity: 'rare',
    price: 320,
    stats: { def: 6, res: 4, maxHp: 14, spd: 2, crit: 10 },
    desc: 'Tailored Port Solis sky-leather prized by corsairs and falconers.',
  },
  haribon_windcoat: {
    id: 'haribon_windcoat',
    name: 'Haribon Windcoat',
    slot: 'armor',
    itemType: 'leather',
    rarity: 'epic',
    price: 530,
    stats: { def: 8, res: 6, maxHp: 18, spd: 3, crit: 12 },
    desc: 'Captain Reyna’s coat, cut for people who leave by the window.',
  },

  // --- MAIL (Medium Chain & Scale — Balanced DEF, RES & HP) ---
  highland_chainmail: {
    id: 'highland_chainmail',
    name: 'Highland Ring-Mail',
    slot: 'armor',
    itemType: 'mail',
    rarity: 'common',
    price: 185,
    stats: { def: 5, res: 3, maxHp: 15 },
    desc: 'Interlocking mountain steel links offering steady all-around defense.',
  },
  harbor_brigandine: {
    id: 'harbor_brigandine',
    name: 'Harbor Brigandine',
    slot: 'armor',
    itemType: 'mail',
    rarity: 'rare',
    price: 335,
    stats: { def: 7, res: 5, maxHp: 20, spd: 1 },
    desc: 'Riveted for dockhands who guard more than cargo.',
  },
  dragonscale_cuirass: {
    id: 'dragonscale_cuirass',
    name: 'Slate Dragonscale Mail',
    slot: 'armor',
    itemType: 'mail',
    rarity: 'rare',
    price: 350,
    stats: { def: 8, res: 4, maxHp: 22 },
    desc: 'Articulated dark-slate scales engineered for agile sky-dragoons.',
  },
  sky_sovereign_cloak: {
    id: 'sky_sovereign_cloak',
    name: 'Sovereign Gale Mail',
    slot: 'armor',
    itemType: 'mail',
    rarity: 'epic',
    price: 510,
    stats: { def: 8, res: 6, spd: 2, maxHp: 24 },
    desc: 'A prized Dragoon championship scale-mail stitched with wind-silver thread.',
  },

  // --- PLATE (Heavy Knights & Dragoons — Maximum DEF & HP!) ---
  vanguard_halfplate: {
    id: 'vanguard_halfplate',
    name: 'Vanguard Half-Plate',
    slot: 'armor',
    itemType: 'plate',
    rarity: 'common',
    price: 205,
    stats: { def: 6, res: 1, maxHp: 18 },
    desc: 'Solid borderland breastplate hammered to turn away lances and bolts.',
  },
  rose_plate_mail: {
    id: 'rose_plate_mail',
    name: 'Rose-Iron Plate',
    slot: 'armor',
    itemType: 'plate',
    rarity: 'rare',
    price: 315,
    stats: { def: 8, res: 2, maxHp: 22 },
    desc: 'Battle-scuffed noble plate paired with a reinforced kite shield.',
  },
  sovereign_sunplate: {
    id: 'sovereign_sunplate',
    name: 'Aurelia Sun-Plate',
    slot: 'armor',
    itemType: 'plate',
    rarity: 'epic',
    price: 560,
    stats: { def: 12, res: 6, maxHp: 32 },
    desc: 'Masterwork gilded plate forged in the royal Observatory armories.',
  },
  drowned_sentinel_plate: {
    id: 'drowned_sentinel_plate',
    name: 'Drowned Sentinel Plate',
    slot: 'armor',
    itemType: 'plate',
    rarity: 'epic',
    price: 620,
    stats: { def: 13, res: 9, maxHp: 34 },
    desc: 'Three hundred years underwater, and not one speck of rust.',
  },

  // =========================================================================
  // ACCESSORIES (Equippable by Any Hero!)
  // =========================================================================
  hawk_feather_charm: {
    id: 'hawk_feather_charm',
    name: 'Haribon Feather Charm',
    slot: 'accessory',
    itemType: 'charm',
    rarity: 'common',
    price: 165,
    stats: { spd: 2, crit: 8 },
    desc: 'A blessed plume granting swift reflexes and sharper eyes.',
  },
  wind_bell_charm: {
    id: 'wind_bell_charm',
    name: 'Wind-Bell Charm',
    slot: 'accessory',
    itemType: 'charm',
    rarity: 'common',
    price: 145,
    stats: { spd: 1, res: 3, maxMp: 6 },
    desc: 'Banaue children tie these to kites so the wind can find its way home.',
  },
  sky_scout_boots: {
    id: 'sky_scout_boots',
    name: 'Wind-Walker Boots',
    slot: 'accessory',
    itemType: 'relic',
    rarity: 'epic',
    price: 440,
    stats: { mov: 1, spd: 1 },
    desc: 'Grants +1 Movement Range on every turn. Prized by tacticians.',
  },
  aegis_signet: {
    id: 'aegis_signet',
    name: 'Golden Rose Signet',
    slot: 'accessory',
    itemType: 'ring',
    rarity: 'rare',
    price: 270,
    stats: { def: 3, res: 3, maxHp: 16 },
    desc: 'An heirloom ring engraved with a ward against fatal blows.',
  },
  amber_focus_ring: {
    id: 'amber_focus_ring',
    name: 'Observatory Focus Ring',
    slot: 'accessory',
    itemType: 'ring',
    rarity: 'rare',
    price: 290,
    stats: { mag: 4, maxMp: 12 },
    desc: 'Deepens arcane reserves and sharpens spell incantations.',
  },
  eagle_eye_monocle: {
    id: 'eagle_eye_monocle',
    name: 'Corsair Rangefinder',
    slot: 'accessory',
    itemType: 'relic',
    rarity: 'rare',
    price: 265,
    stats: { atk: 3, crit: 14 },
    desc: 'Boosts critical precision on high-ground and flank strikes.',
  },
  corsair_spyglass: {
    id: 'corsair_spyglass',
    name: 'Corsair Spyglass',
    slot: 'accessory',
    itemType: 'relic',
    rarity: 'rare',
    price: 305,
    stats: { atk: 2, crit: 10, spd: 2 },
    desc: 'Shows the horizon a heartbeat before it arrives.',
  },
  gamblers_dice: {
    id: 'gamblers_dice',
    name: 'Triad Ivory Dice',
    slot: 'accessory',
    itemType: 'charm',
    rarity: 'rare',
    price: 340,
    stats: { spd: 2, crit: 12, maxHp: 10 },
    desc: 'Weighted golden dice won at the Aerie Triad table. Sharpens reflexes and fortune.',
  },
  bounty_hunters_badge: {
    id: 'bounty_hunters_badge',
    name: 'Bounty Hunter’s Badge',
    slot: 'accessory',
    itemType: 'charm',
    rarity: 'epic',
    price: 620,
    stats: { atk: 4, mag: 4, def: 4, res: 4, crit: 8 },
    desc: 'Every board in the archipelago knows this badge by heart.',
  },
  astral_crown_signet: {
    id: 'astral_crown_signet',
    name: 'Grandmaster Astral Ring',
    slot: 'accessory',
    itemType: 'ring',
    rarity: 'epic',
    price: 600,
    stats: { atk: 4, mag: 4, spd: 2, mov: 1 },
    desc: 'Awarded to Observatory Triad Masters. Grants +1 MOV and amplifies steel & sorcery.',
  },
  tidal_pearl: {
    id: 'tidal_pearl',
    name: 'Tidal Pearl',
    slot: 'accessory',
    itemType: 'ring',
    rarity: 'epic',
    price: 580,
    stats: { mag: 6, res: 6, maxMp: 16, spd: 1 },
    desc: 'Ysolde’s last tear, set in silver and finally at rest.',
  },
  chrono_pocketwatch: {
    id: 'chrono_pocketwatch',
    name: 'Astrolabe Chronometer',
    slot: 'accessory',
    itemType: 'relic',
    rarity: 'epic',
    price: 560,
    stats: { spd: 4, crit: 10, maxMp: 10 },
    desc: 'Specialty Observatory timepiece that accelerates turn-order initiative dramatically.',
  },
  first_falconer_crown: {
    id: 'first_falconer_crown',
    name: 'First Falconer’s Diadem',
    slot: 'accessory',
    itemType: 'relic',
    rarity: 'epic',
    price: 750,
    stats: { atk: 5, mag: 5, spd: 3, mov: 1, maxHp: 20, crit: 12 },
    desc: 'Mythic relic of Mist-Hollow Shrine. Bestows the blessing of the unbroken skies.',
  },
};

// Blacksmith Upgrade Scaling (+1 / +2 / +3) for Weapons & Armor!
export function getUpgradedItemStats(itemId, upgradeLevel = 0) {
  const item = ITEMS[itemId];
  if (!item) return {};
  const stats = { ...item.stats };
  if (upgradeLevel <= 0) return stats;
  if (item.slot === 'weapon') {
    if (stats.atk !== undefined || stats.mag === undefined) {
      stats.atk = (stats.atk || 0) + upgradeLevel * 2;
    }
    if (stats.mag !== undefined) {
      stats.mag = (stats.mag || 0) + upgradeLevel * 2;
    }
    if (upgradeLevel >= 2) stats.crit = (stats.crit || 0) + (upgradeLevel - 1) * 3;
  } else if (item.slot === 'armor') {
    stats.def = (stats.def || 0) + upgradeLevel * 1;
    stats.res = (stats.res || 0) + upgradeLevel * 1;
    stats.maxHp = (stats.maxHp || 0) + upgradeLevel * 5;
  }
  return stats;
}

const UPGRADE_COSTS = [
  { gold: 140, shards: 1 },
  { gold: 300, shards: 2 },
  { gold: 520, shards: 4 },
];

export function getUpgradeCost(upgradeLevel = 0) {
  return UPGRADE_COSTS[upgradeLevel] || { gold: 140 + upgradeLevel * 180, shards: 1 + upgradeLevel };
}

// Evaluate overall power score for a specific hero so Auto-Equip Best & Shop Upgrade Hints are super accurate!
export function scoreItemForHero(itemId, heroDef, upgradeLevel = 0) {
  if (!itemId || !ITEMS[itemId] || !heroDef) return 0;
  const st = getUpgradedItemStats(itemId, upgradeLevel);
  const isCaster = heroDef.baseStats.mag > heroDef.baseStats.atk;
  const isTank = heroDef.baseStats.def >= 12;
  return (
    (st.atk || 0) * (isCaster ? 0.5 : 3.2) +
    (st.mag || 0) * (isCaster ? 3.5 : 0.6) +
    (st.def || 0) * (isTank ? 2.8 : 1.7) +
    (st.res || 0) * (isCaster ? 2.2 : 1.5) +
    (st.maxHp || 0) * (isTank ? 0.8 : 0.45) +
    (st.maxMp || 0) * (isCaster ? 0.9 : 0.25) +
    (st.spd || 0) * 4.2 +
    (st.mov || 0) * 14 +
    (st.crit || 0) * (isCaster ? 0.3 : 0.7)
  );
}

export const SHOP_STOCK_BY_CHAPTER = {
  1: [
    'iron_kampilan',
    'wind_kampilan',
    'crimson_trigger',
    'rose_greatsword',
    'sky_scout_tunic',
    'highland_chainmail',
    'vanguard_halfplate',
    'hawk_feather_charm',
  ],
  2: [
    'wind_kampilan',
    'crimson_trigger',
    'rose_greatsword',
    'dragon_talon_lance',
    'sun_chalice_staff',
    'gale_ranger_jerkin',
    'dragonscale_cuirass',
    'constellation_mantle',
    'sky_scout_boots',
    'amber_focus_ring',
    'eagle_eye_monocle',
  ],
  3: [
    'starlight_kampilan',
    'tempest_gunblade',
    'dragon_talon_lance',
    'ash_sovereign_staff',
    'sun_chalice_staff',
    'sovereign_sunplate',
    'dragonscale_cuirass',
    'constellation_mantle',
    'sky_scout_boots',
    'chrono_pocketwatch',
  ],
};
