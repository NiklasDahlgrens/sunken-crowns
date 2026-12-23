// Battlefield Weather & Elemental Tile Surface definitions and skill element classifiers.

export const BATTLE_WEATHERS = Object.freeze({
  clear: {
    id: 'clear',
    name: 'Sunlit Skies',
    icon: '☀',
    shortDesc: 'Standard battlefield conditions',
    desc: 'Clear skies over the highlands. Standard weapon range, elemental power, and MP recovery.',
    accent: '#f5d26a',
  },
  rain: {
    id: 'rain',
    name: 'Storm Rain',
    icon: '🌧',
    shortDesc: '−15% Fire · +20% Lightning · Wet Conducts',
    desc: 'Driving storm rain dampens Fire (−15%), surges Lightning (+20%), and lets Chain Lightning arc to 2 foes.',
    accent: '#58bfff',
  },
  gale: {
    id: 'gale',
    name: 'Highland Gale',
    icon: '🍃',
    shortDesc: '+15% Wind/Falcon · +1 Bow/Hawk Range',
    desc: 'Fierce tailwinds empower Wind & Falcon arts (+15%) and extend Bow & Hawk skill range by +1 tile.',
    accent: '#6ef2d6',
  },
  ashfall: {
    id: 'ashfall',
    name: 'Volcanic Ashfall',
    icon: '🌋',
    shortDesc: '+15% Fire · −1 Bow/Gun Range',
    desc: 'Drifting cinder ash intensifies Fire arts (+15%) while choking long-range Bows & Firearms (−1 Range, min 2).',
    accent: '#ff7a48',
  },
  eclipse: {
    id: 'eclipse',
    name: 'Astral Eclipse',
    icon: '🌙',
    shortDesc: '+15% Magic · +2 MP/Turn',
    desc: 'Aether resonates beneath shadowed skies, empowering Magic (+15%) and granting +2 bonus MP each turn.',
    accent: '#c486ff',
  },
});

export const SURFACE_META = Object.freeze({
  burning: {
    id: 'burning',
    label: 'Burning',
    icon: '🔥',
    color: '#ff6e38',
    desc: 'Scorches units for 8 HP on entry or turn start',
    turns: 3,
  },
  frozen: {
    id: 'frozen',
    label: 'Frozen',
    icon: '❄',
    color: '#8eeeff',
    desc: 'Ice bridge over water · −1 MOV while standing on ice',
    turns: 3,
  },
  wet: {
    id: 'wet',
    label: 'Soaked',
    icon: '💧',
    color: '#58bfff',
    desc: 'Lightning deals +20% & arcs to 2 foes',
    turns: 3,
  },
});

const FIRE_VFX = new Set(['flare', 'alchemical', 'red_spiral', 'starfall', 'wild_joker']);
const FROST_VFX = new Set(['frost', 'chill', 'chrono_seal']);
const WIND_VFX = new Set(['wind_slash', 'hawk', 'feather_volley', 'white_whorl']);
const BOW_OR_HAWK_VFX = new Set(['arrow', 'hawk', 'feather_volley']);
const NON_MAGIC_RANGED_VFX = new Set(['arrow', 'buckshot', 'sniper_shot', 'gunblade']);

export function getWeatherDef(id) {
  return BATTLE_WEATHERS[id] || BATTLE_WEATHERS.clear;
}

export function getSkillElement(skill) {
  if (!skill) return null;
  const { vfx, inflict, chainLightning } = skill;
  if (FIRE_VFX.has(vfx)) return 'fire';
  if (FROST_VFX.has(vfx)) return 'frost';
  if (vfx === 'thunder') return 'lightning';
  if (WIND_VFX.has(vfx)) return 'wind';
  if (vfx === 'tide') return 'water';
  if (inflict === 'burn') return 'fire';
  if (inflict === 'chill') return 'frost';
  if (chainLightning) return 'lightning';
  return null;
}

export function isBowOrHawkSkill(skill) {
  return !!skill && BOW_OR_HAWK_VFX.has(skill.vfx);
}

export function isNonMagicRanged(skill) {
  return !!skill && skill.scale !== 'mag' && (skill.maxRange || 0) >= 3 && NON_MAGIC_RANGED_VFX.has(skill.vfx);
}
