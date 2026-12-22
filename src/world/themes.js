// Looks of the battlefields. A map names one with `theme`; everything that is built or drifts around it takes its
// colours from here. CSS colours are painted into textures, hex numbers tint geometry.
//
// stone.paving      'flagstone' | 'cobble' | 'marble'
// lantern.shape     'stone' | 'post' | 'orb'
// rim               what grows or hangs on the outer walls: { kind, share of the wall faces }, kinds in rims.js
// ambience          what drifts through the air: { kind, count, colors, strength? }, kinds in particles.js

const SANDSTONE_INK = {
  lit: 'rgba(255, 251, 236, 0.45)',
  shade: 'rgba(130, 106, 74, 0.34)',
  ink: 'rgba(78, 60, 42, 0.72)',
};

const THEMES = {
  /** Banaue's green terraces and warm sandstone. */
  highland: {
    grass: {
      base: ['#96d457', '#7cc048', '#63a63b'],
      patches: [
        'rgba(176, 226, 96, 0.35)', 'rgba(104, 174, 62, 0.32)',
        'rgba(78, 146, 52, 0.28)', 'rgba(210, 236, 128, 0.24)',
      ],
      blades: ['#c2ed79', '#427c2e'],
      blossoms: ['#fff7c2', '#ffffff'],
      frame: ['rgba(48, 86, 30, 0.22)', 'rgba(242, 255, 196, 0.2)'],
      turf: ['#a4de62', '#72b844', '#48822e'],
      fringe: 'rgba(38, 66, 24, 0.65)',
    },
    stone: {
      ...SANDSTONE_INK,
      paving: 'flagstone',
      mortar: '#7e6a4e',
      tones: ['#eadcbf', '#e2d2b0', '#f0e4ca', '#d8c59e'],
      masonry: { mortar: '#6c5840', tones: ['#e4d5b4', '#d8c59e', '#ecdcc0', '#cbb48c', '#dfcea9'] },
      growth: ['rgba(102, 166, 62, 0.52)', 'rgba(154, 210, 86, 0.48)'],
      growthCount: 6,
    },
    shrine: {
      slab: '#ebe0c4',
      glow: '126, 245, 200',
      ring: 'rgba(196, 152, 62, 0.72)',
      rune: 'rgba(92, 204, 168, 0.72)',
    },
    rock: {
      base: ['#a87d55', '#8a6342', '#5f422b'],
      faces: ['#a47950', '#936944', '#80593a', '#6f4e34'],
      lit: 'rgba(228, 192, 142, 0.36)',
      shade: 'rgba(52, 34, 26, 0.44)',
      ink: 'rgba(54, 35, 23, 0.55)',
    },
    wood: { gap: '#472c18', planks: ['#a87242', '#966136', '#b17c4a', '#8d5a31'], bark: 0xffffff },
    oak: [0x458932, 0x67b342, 0x97da5d],
    pine: [0x2c6a3c, 0x458a45, 0x83bd55],
    flowers: [0xfff6c4, 0xffd85c, 0xd8f4ff],
    water: { deep: 0x1c7fa8, mid: 0x3aaed0, shallow: 0x9be9f0, foam: 0xf8ffff },
    lantern: { shape: 'stone', light: 0xffc46b },
    clouds: { light: 0xffffff, shade: 0xc3dcf2 },
    isles: { rock: 0x9a7a5c, meadow: 0x86c25a, trees: 0x4e8f42, tower: 0xe6d6b4, roof: 0xc7674a },
    wildlife: {
      birds: { count: 3, color: 0xffffff },
      butterflies: { count: 4, colors: [0xffe97d, 0x9ef0ff, 0xfff8dc] },
    },
    rim: [{ kind: 'vines', share: 0.42 }],
    ambience: [
      { kind: 'motes', count: 22, colors: [0xfff3c0, 0xffffff] },
      { kind: 'petals', count: 9, colors: [0xfff2c8, 0xffd2dc, 0xcdf09a] },
    ],
  },

  /** Port Solis: honey-coloured quays, sea grass and a bright lagoon. */
  harbor: {
    grass: {
      base: ['#a9cf5c', '#8dba4c', '#71a03f'],
      patches: [
        'rgba(196, 222, 104, 0.35)', 'rgba(122, 172, 66, 0.32)',
        'rgba(96, 148, 60, 0.28)', 'rgba(232, 226, 140, 0.28)',
      ],
      blades: ['#d4e87e', '#5b8433'],
      blossoms: ['#ffb7c0', '#fff6da'],
      frame: ['rgba(72, 92, 30, 0.22)', 'rgba(250, 252, 200, 0.22)'],
      turf: ['#b7d867', '#86b449', '#5a8433'],
      fringe: 'rgba(56, 72, 26, 0.62)',
    },
    stone: {
      lit: 'rgba(255, 252, 238, 0.5)',
      shade: 'rgba(150, 108, 74, 0.34)',
      ink: 'rgba(96, 66, 44, 0.7)',
      paving: 'cobble',
      mortar: '#8a6a4c',
      tones: ['#f1dcb8', '#e8cda2', '#f5e6cb', '#dcbd92'],
      masonry: { mortar: '#7a5a40', tones: ['#ecd4ac', '#e2c496', '#f2dfbd', '#d3b080', '#e8cc9e'] },
      growth: ['rgba(120, 158, 70, 0.42)', 'rgba(176, 204, 98, 0.4)'],
      growthCount: 3,
    },
    shrine: {
      slab: '#f4e6c8',
      glow: '126, 240, 230',
      ring: 'rgba(206, 146, 58, 0.75)',
      rune: 'rgba(70, 184, 190, 0.75)',
    },
    rock: {
      base: ['#b59474', '#937052', '#67493a'],
      faces: ['#b08c6a', '#a07a5a', '#8c674c', '#7a5743'],
      lit: 'rgba(240, 214, 172, 0.38)',
      shade: 'rgba(66, 42, 38, 0.42)',
      ink: 'rgba(72, 46, 36, 0.55)',
    },
    wood: { gap: '#53351f', planks: ['#c08a52', '#aa7744', '#cb9862', '#9e6b3b'], bark: 0xfff0dc },
    oak: [0x5a8a34, 0x86b244, 0xc0dc66],
    pine: [0x3c7a46, 0x5f9c4e, 0xa3c95e],
    flowers: [0xff8fa3, 0xffd166, 0xfff3d6],
    water: { deep: 0x1d8a99, mid: 0x3fb8bd, shallow: 0xa0ecdc, foam: 0xfafff6 },
    lantern: { shape: 'post', light: 0xffc36a },
    clouds: { light: 0xfffaf0, shade: 0xf2c9b4 },
    isles: { rock: 0xb08a6c, meadow: 0xa8c766, trees: 0x6d9a48, tower: 0xf4e2c0, roof: 0xe07a52 },
    wildlife: {
      birds: { count: 6, color: 0xffffff },
      butterflies: { count: 1, colors: [0xffd166] },
    },
    rim: [{ kind: 'buoys', share: 0.26 }, { kind: 'vines', share: 0.12 }],
    ambience: [
      { kind: 'spray', count: 26, colors: [0xffffff, 0xd8fbff] },
      { kind: 'motes', count: 12, colors: [0xfff0c0] },
    ],
  },

  /** The Weeping Watchtower's gorge: red sandstone, dry scrub and a cold river. */
  canyon: {
    grass: {
      base: ['#e4bb6c', '#d0a158', '#b48548'],
      patches: [
        'rgba(236, 196, 112, 0.35)', 'rgba(176, 124, 62, 0.32)',
        'rgba(146, 128, 58, 0.3)', 'rgba(216, 188, 96, 0.28)',
      ],
      blades: ['#f0d483', '#7d7a35'],
      blossoms: ['#ffcf8a', '#ff9d7a'],
      frame: ['rgba(98, 54, 26, 0.24)', 'rgba(255, 236, 188, 0.2)'],
      turf: ['#cdb25c', '#a68c42', '#75652e'],
      fringe: 'rgba(78, 46, 24, 0.65)',
    },
    stone: {
      lit: 'rgba(255, 238, 214, 0.42)',
      shade: 'rgba(138, 70, 48, 0.36)',
      ink: 'rgba(86, 42, 30, 0.72)',
      paving: 'flagstone',
      mortar: '#7b4a35',
      tones: ['#f0c8a4', '#e6b68e', '#f6d8b8', '#d8a67e'],
      masonry: { mortar: '#74483a', tones: ['#e8b894', '#dba682', '#f0c8a8', '#cc946e', '#e2b08c'] },
      growth: ['rgba(150, 134, 62, 0.42)', 'rgba(200, 176, 88, 0.36)'],
      growthCount: 3,
    },
    shrine: {
      slab: '#f0cba6',
      glow: '255, 206, 126',
      ring: 'rgba(196, 118, 52, 0.78)',
      rune: 'rgba(94, 190, 176, 0.75)',
    },
    rock: {
      base: ['#cf8a66', '#ad6c50', '#74473a'],
      faces: ['#cf8a66', '#c17c5a', '#ad6c50', '#985d47'],
      lit: 'rgba(255, 210, 168, 0.4)',
      shade: 'rgba(84, 42, 46, 0.42)',
      ink: 'rgba(78, 32, 26, 0.58)',
    },
    wood: { gap: '#48291a', planks: ['#9b6a44', '#855636', '#a87850', '#784b2e'], bark: 0xe8d4c4 },
    oak: [0x6f7434, 0x9a9a46, 0xd0c565],
    pine: [0x55622f, 0x7d8440, 0xb4ad5c],
    flowers: [0xff7e5f, 0xffc15e, 0xffe6b3],
    water: { deep: 0x237f93, mid: 0x47b1b8, shallow: 0xa4e9dd, foam: 0xfff8ec },
    lantern: { shape: 'post', light: 0xffae58 },
    clouds: { light: 0xffe6cf, shade: 0xb989a8 },
    isles: { rock: 0xb4603f, meadow: 0xc79a54, trees: 0x7d7a3e, tower: 0xe0a67c, roof: 0x8f4a5a },
    wildlife: {
      birds: { count: 3, color: 0x5a3a48 },
      butterflies: { count: 2, colors: [0xffc15e, 0xff9d7a] },
    },
    rim: [{ kind: 'roots', share: 0.34 }],
    ambience: [
      { kind: 'embers', count: 26, colors: [0xff8a3c, 0xffb45a, 0xff6a3a] },
      { kind: 'motes', count: 10, colors: [0xffd9a0], strength: 0.7 },
    ],
  },

  /** The Observatory Quarter: pale star-marble and silver-green gardens under a violet sky. */
  observatory: {
    grass: {
      base: ['#8ccf9a', '#6bb384', '#4f946f'],
      patches: [
        'rgba(168, 226, 178, 0.35)', 'rgba(92, 164, 124, 0.32)',
        'rgba(72, 138, 116, 0.28)', 'rgba(206, 238, 196, 0.24)',
      ],
      blades: ['#c4f0c0', '#2f6a58'],
      blossoms: ['#f0e0ff', '#fff0b8'],
      frame: ['rgba(40, 84, 74, 0.22)', 'rgba(230, 255, 232, 0.2)'],
      turf: ['#9bd9a2', '#63a97d', '#3b7560'],
      fringe: 'rgba(32, 62, 60, 0.65)',
    },
    stone: {
      lit: 'rgba(255, 255, 255, 0.55)',
      shade: 'rgba(122, 112, 156, 0.34)',
      ink: 'rgba(72, 62, 92, 0.68)',
      paving: 'marble',
      inlay: '#d9a94a',
      mortar: '#7d7796',
      tones: ['#f3f0ee', '#e6e2ea', '#fbf8f2', '#d9d5e2'],
      masonry: { mortar: '#6f6888', tones: ['#ece8ea', '#dcd7e2', '#f5f2ee', '#cbc5d8', '#e2dde4'] },
      growth: ['rgba(98, 158, 122, 0.4)', 'rgba(158, 208, 164, 0.38)'],
      growthCount: 2,
    },
    shrine: {
      slab: '#f4f0f0',
      glow: '150, 214, 255',
      ring: 'rgba(214, 166, 72, 0.85)',
      rune: 'rgba(110, 150, 236, 0.75)',
    },
    rock: {
      base: ['#9c8a93', '#776675', '#4d4358'],
      faces: ['#97858f', '#867482', '#726273', '#5f5265'],
      lit: 'rgba(226, 214, 232, 0.34)',
      shade: 'rgba(42, 32, 62, 0.46)',
      ink: 'rgba(48, 38, 60, 0.58)',
    },
    wood: { gap: '#3a2a2c', planks: ['#8a6250', '#785344', '#97705c', '#6c4a3e'], bark: 0xdcd0dc },
    oak: [0x2f6f5c, 0x4f9a74, 0x96cf98],
    pine: [0x24584f, 0x3f7f68, 0x7fb892],
    flowers: [0xe9d8ff, 0xffe9a8, 0xc4e1ff],
    water: { deep: 0x27489a, mid: 0x4676cc, shallow: 0x86b2f4, foam: 0xf4f2ff },
    lantern: { shape: 'orb', light: 0xffe0a0 },
    clouds: { light: 0xf2e6ff, shade: 0x9a8fd0 },
    isles: { rock: 0x86758c, meadow: 0x79b692, trees: 0x3f7f68, tower: 0xf0ece8, roof: 0x5a7fc8 },
    wildlife: {
      birds: { count: 2, color: 0xf4efff },
      butterflies: { count: 4, colors: [0xbfe4ff, 0xffe9a8] },
    },
    rim: [{ kind: 'geodes', share: 0.3 }, { kind: 'vines', share: 0.2 }],
    geode: 0xb79aff,
    ambience: [
      { kind: 'stars', count: 24, colors: [0xffffff, 0xffe9b0, 0xc4dcff] },
      { kind: 'motes', count: 16, colors: [0xd8e6ff, 0xffe6a8] },
    ],
  },

  /** Mist-Hollow: old mossy stone on still water, golden leaves in white air. */
  mist: {
    grass: {
      base: ['#b9d49a', '#9cbd80', '#7fa36a'],
      patches: [
        'rgba(208, 228, 168, 0.35)', 'rgba(142, 178, 114, 0.32)',
        'rgba(116, 152, 104, 0.28)', 'rgba(232, 236, 188, 0.28)',
      ],
      blades: ['#e2f0bd', '#5c8054'],
      blossoms: ['#ffe4ec', '#fff6cc'],
      frame: ['rgba(66, 88, 62, 0.2)', 'rgba(250, 255, 232, 0.22)'],
      turf: ['#c2dc9f', '#93b679', '#627f55'],
      fringe: 'rgba(52, 70, 50, 0.58)',
    },
    stone: {
      lit: 'rgba(255, 255, 246, 0.45)',
      shade: 'rgba(104, 116, 102, 0.34)',
      ink: 'rgba(68, 72, 64, 0.68)',
      paving: 'flagstone',
      mortar: '#6c7263',
      tones: ['#dfe0cf', '#cfd3c0', '#e9e8da', '#bfc6b2'],
      masonry: { mortar: '#60685a', tones: ['#d6d8c6', '#c6cbb7', '#e2e2d2', '#b5bda8', '#cdd1be'] },
      growth: ['rgba(110, 150, 82, 0.5)', 'rgba(170, 196, 112, 0.46)'],
      growthCount: 14,
    },
    shrine: {
      slab: '#e8e8da',
      glow: '180, 246, 224',
      ring: 'rgba(186, 154, 84, 0.72)',
      rune: 'rgba(96, 178, 160, 0.72)',
    },
    rock: {
      base: ['#a3a58e', '#7d826d', '#535b4e'],
      faces: ['#9ea18a', '#8c917a', '#7a806a', '#686f5c'],
      lit: 'rgba(226, 232, 206, 0.34)',
      shade: 'rgba(46, 58, 54, 0.4)',
      ink: 'rgba(52, 60, 52, 0.52)',
    },
    wood: { gap: '#4a3c30', planks: ['#9b8468', '#857058', '#a89074', '#78644e'], bark: 0xf0ece0 },
    oak: [0x5f8560, 0x8fb07c, 0xcfe0a2],
    pine: [0x466e58, 0x6c9474, 0xa9c69a],
    flowers: [0xffd3e0, 0xfff1b8, 0xffffff],
    water: { deep: 0x4f9a94, mid: 0x84c2b4, shallow: 0xd2f0de, foam: 0xfdfff8 },
    lantern: { shape: 'stone', light: 0xffd58c },
    clouds: { light: 0xfbfff6, shade: 0xbcd6cb },
    isles: { rock: 0x8f957e, meadow: 0xaec892, trees: 0x6f9470, tower: 0xdfe0cf, roof: 0x9a8a6a },
    wildlife: {
      birds: { count: 3, color: 0xffffff },
      butterflies: { count: 2, colors: [0xfff1b8] },
    },
    rim: [{ kind: 'vines', share: 0.62 }],
    ambience: [
      { kind: 'wisps', count: 13, colors: [0xffffff, 0xf0fff4] },
      { kind: 'petals', count: 16, colors: [0xffd97a, 0xf2bf5a, 0xffe9ae] },
      { kind: 'motes', count: 10, colors: [0xfffbe0] },
    ],
  },

  /** The Drowned Throne: sea-green marble, coral gardens and light that falls through deep water. */
  drowned: {
    grass: {
      base: ['#5fc4a4', '#3f9f8b', '#2f7f76'],
      patches: [
        'rgba(126, 220, 178, 0.35)', 'rgba(64, 160, 142, 0.32)',
        'rgba(44, 122, 122, 0.28)', 'rgba(170, 234, 196, 0.24)',
      ],
      blades: ['#b6f5c8', '#1f5c60'],
      blossoms: ['#ffb3bd', '#ffe6b8'],
      frame: ['rgba(16, 66, 74, 0.24)', 'rgba(214, 255, 238, 0.2)'],
      turf: ['#74d3ad', '#3f9d86', '#22655f'],
      fringe: 'rgba(14, 52, 58, 0.65)',
    },
    stone: {
      lit: 'rgba(244, 255, 248, 0.45)',
      shade: 'rgba(48, 88, 104, 0.36)',
      ink: 'rgba(30, 56, 70, 0.72)',
      paving: 'marble',
      inlay: '#c9a45a',
      mortar: '#3f5a63',
      tones: ['#c9d8cf', '#b4c9c3', '#d9e4d8', '#9fb8b6'],
      masonry: { mortar: '#36505a', tones: ['#bfd0c8', '#a9c0bb', '#d0ddd2', '#93adac', '#b6c9c2'] },
      growth: ['rgba(70, 152, 122, 0.5)', 'rgba(214, 118, 118, 0.42)'],
      growthCount: 8,
    },
    shrine: {
      slab: '#d9e8dc',
      glow: '140, 255, 226',
      ring: 'rgba(214, 168, 88, 0.8)',
      rune: 'rgba(72, 214, 200, 0.8)',
    },
    rock: {
      base: ['#5f8088', '#44626d', '#2b4250'],
      faces: ['#5c7d86', '#4f6f79', '#435f6b', '#38525f'],
      lit: 'rgba(174, 224, 220, 0.32)',
      shade: 'rgba(14, 34, 50, 0.48)',
      ink: 'rgba(16, 36, 50, 0.6)',
    },
    wood: { gap: '#2c3634', planks: ['#6f7a70', '#5d6a63', '#7d887c', '#525e58'], bark: 0xb89aa4 },
    oak: [0xc7566f, 0xe8838a, 0xffbfa8],
    pine: [0x1f7a70, 0x34a58d, 0x8be0b0],
    flowers: [0xff9fb0, 0xffd6a0, 0xb8fff0],
    water: { deep: 0x0f5f77, mid: 0x2696a2, shallow: 0x86e6d4, foam: 0xeafff8 },
    lantern: { shape: 'orb', light: 0xa6fff0 },
    clouds: { light: 0x8fdcd4, shade: 0x1c6a7c, density: 0.55 },
    isles: { rock: 0x4f7480, meadow: 0x4fae96, trees: 0xd0687a, tower: 0xc9d8cf, roof: 0x3f8f9c },
    wildlife: {
      birds: { count: 0 },
      butterflies: { count: 5, colors: [0xffc27a, 0xff9fb0, 0xc8fff2] },
    },
    rim: [{ kind: 'corals', share: 0.34 }, { kind: 'kelp', share: 0.24 }, { kind: 'geodes', share: 0.12 }],
    geode: 0x5ff0e0,
    ambience: [
      { kind: 'bubbles', count: 30, colors: [0xd6fff6, 0xffffff] },
      { kind: 'motes', count: 18, colors: [0x9ffbe4, 0xd8fff0] },
    ],
  },
};

export const getTheme = (key) => THEMES[key] ?? THEMES.highland;
