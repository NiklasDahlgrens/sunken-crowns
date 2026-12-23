// Battle maps of the contracts and of Chapter IV. The maps of the story chapters and bounties live in chapters.js.
//
// `cells` is drawn as seen from above: the heroes start at the bottom, the enemies at the top. One token per tile,
// its height followed by its marks:
//   g grass   s stone   w wood   ~ water   * shrine   o stepping stone in shallow water   .. open sky
//   ^ v < >   stairs climbing north, south, west or east (the tile has the height of their foot)
//   #         taken up by scenery, nobody can stand there
// Neighboring tiles connect when their heights differ by no more than a unit's JMP: 1 for most, 2 for the nimble.

const MARKS = {
  g: { t: 'grass' },
  s: { t: 'stone' },
  w: { t: 'wood' },
  '~': { t: 'water' },
  '*': { t: 'shrine' },
  o: { t: 'stone', ford: true },
  '^': { stair: 'n' },
  v: { stair: 's' },
  '<': { stair: 'w' },
  '>': { stair: 'e' },
  '#': { blocked: true },
};

function parseTile(token) {
  if (token === '..') return { h: -1, t: 'void' };
  const [height, ...marks] = token;
  return Object.assign({ h: Number(height) }, ...marks.map((mark) => MARKS[mark]));
}

const drawCells = (rows) => rows.map((row) => row.split(/\s+/).map(parseTile));

export const BATTLE_MAPS = {
  // Banaue Aerie. Flooded paddies cut the hillside into narrow dikes: pick your stairs, or climb the left ledges.
  terrace_fields: {
    id: 'terrace_fields',
    name: 'Upper Rice Terraces',
    tacticalNote: '10×9 Flooded Hillside · Narrow Terrace Dikes & Steep Left Ledges',
    w: 10,
    d: 9,
    theme: 'highland',
    defaultLighting: 'golden',
    weather: 'clear',
    kegs: [
      { gx: 4, gz: 4 },
      { gx: 6, gz: 2 },
    ],
    chests: [
      { gx: 2, gz: 0, loot: { gold: 55, consumable: 'healing_draught' } },
      { gx: 9, gz: 4, loot: { gold: 45, consumable: 'remedy_herb' } },
    ],
    terrainLabels: { grass: 'Terrace Dike', stone: 'Terrace Steps', wood: 'Bamboo Plank' },
    props: {
      statue: { gx: 5, gz: 0, h: 4, kind: 'eagle' },
      crates: [{ gx: 4, gz: 0, h: 4, ox: 0, oz: 0, s: 1 }],
      trees: [
        { gx: 1, gz: 1, h: 4, ox: 0, oz: 0, s: 1.1 },
        { gx: 8, gz: 0, h: 4, ox: 0.26, oz: -0.24, s: 0.9 },
        { gx: 1, gz: 8, h: 1, ox: -0.28, oz: 0.26, s: 0.85 },
      ],
      pines: [{ gx: 0, gz: 2, h: 4, ox: 0, oz: 0, s: 1.05 }],
      lanterns: [
        { gx: 3, gz: 4, h: 2, ox: 0.38, oz: -0.36 },
        { gx: 5, gz: 2, h: 3, ox: 0.38, oz: -0.36 },
        { gx: 7, gz: 6, h: 1, ox: -0.38, oz: -0.36 },
      ],
      waterfalls: [{ gx: 9.5, gz: 5, height: 3.9, y: -1.72, edge: true }],
    },
    cells: drawCells([
      '..   ..   4g   4g   4g#  4s#  4g   4g   4g   ..',
      '..   4g#  4g   3s^  2~   2~   2~   3s^  3g   ..',
      '4g#  4g   3g   3g   3g   3*   3g   3g   3g   3g',
      '4g   3g   1~   1~   1~   2s^  1~   1~   1~   3g',
      '3g   2g   2g   2g   2g   2g   2g   2g   2*   2g',
      '3g   0~   0~   1s^  0~   0~   0~   1w   0~   0~',
      '1g   1g   1g   1s   1g   1g   1g   1g   1g   1g',
      '1g   1g   1g   1s   1s   0~   0~   1g   1g   ..',
      '..   1g   1g   1g   1s   1g   1g   1g   ..   ..',
    ]),
  },

  // Port Solis. The quay bends around an airship's berth: push past the cargo, or cross the open gangway.
  sky_dock: {
    id: 'sky_dock',
    name: 'Sky-Dock Nine',
    tacticalNote: '10×9 Airship Berth · Tight Cargo Cover vs. Exposed East Gangway',
    w: 10,
    d: 9,
    theme: 'harbor',
    defaultLighting: 'day',
    weather: 'gale',
    kegs: [
      { gx: 3, gz: 4 },
      { gx: 6, gz: 1 },
    ],
    chests: [
      { gx: 0, gz: 4, loot: { gold: 70, consumable: 'aether_phial' } },
      { gx: 9, gz: 2, loot: { gold: 85, shards: 1 } },
    ],
    terrainLabels: { grass: 'Harbor Green', stone: 'Dock Stone', wood: 'Cargo Planks' },
    props: {
      skiff: { gx: 5.5, gz: 4, h: 1, ox: 0, oz: 0, rot: 0 },
      crates: [
        { gx: 1, gz: 1, h: 3, ox: 0, oz: 0, s: 1.1 },
        { gx: 7, gz: 0, h: 3, ox: 0, oz: 0, s: 1 },
        { gx: 2, gz: 4, h: 2, ox: 0, oz: 0, s: 1.05 },
        { gx: 5, gz: 7, h: 2, ox: 0, oz: 0, s: 0.95 },
      ],
      trees: [{ gx: 0, gz: 3, h: 2, ox: 0, oz: 0, s: 0.95 }],
      lanterns: [
        { gx: 4, gz: 6, h: 2, ox: 0.38, oz: -0.38 },
        { gx: 8, gz: 6, h: 2, ox: -0.38, oz: -0.38 },
        { gx: 6, gz: 2, h: 3, ox: -0.38, oz: 0.38 },
      ],
      banners: [
        { gx: 3, gz: 0, h: 3, ox: -0.3, oz: -0.36 },
        { gx: 6, gz: 0, h: 3, ox: 0.3, oz: -0.36 },
      ],
      walls: [
        [2, 0, 3, 0, -0.42, 0.98, 0.42, 0.16],
        [4.5, 0, 4, 0, -0.42, 1.98, 0.36, 0.16],
        [9, 1, 3, 0.42, 0, 0.16, 0.42, 0.98],
        [9, 6, 2, 0.42, 0, 0.16, 0.42, 0.98],
      ],
    },
    cells: drawCells([
      '..   ..   3s   3s   4w   4w   3s   3s#  ..   ..',
      '..   3s#  3s   3s   3s   3s   3s   3s   3s   3s',
      '..   2s   2s^  3s   3s   3*   3s   3s   2s^  2s',
      '2g#  2s   2s   3w   ..   ..   ..   ..   2w   ..',
      '2s   2s   2s#  2s   ..   ..   ..   ..   2w   ..',
      '2s   2s   2s   2s   ..   ..   ..   ..   2w   ..',
      '..   2s   2*   2s   2s   2s   2s   2s   2s   2s',
      '..   1g   1s^  1s^  2s   2s#  2s   1s^  1g   ..',
      '..   ..   1g   1s   1s   1s   1s   1s   ..   ..',
    ]),
  },

  // Weeping Watchtower. Road and river share one bed between two walls, and a toll gate plugs the road.
  red_gorge: {
    id: 'red_gorge',
    name: 'Red Gorge',
    tacticalNote: '10×9 River Canyon · High Elev 5 West Cliffs & Toll-Gate Chokepoint',
    w: 10,
    d: 9,
    theme: 'canyon',
    defaultLighting: 'dusk',
    weather: 'ashfall',
    kegs: [
      { gx: 3, gz: 3 },
      { gx: 7, gz: 2 },
    ],
    chests: [
      { gx: 1, gz: 1, loot: { gold: 85, shards: 1 } },
      { gx: 9, gz: 4, loot: { gold: 75, consumable: 'healing_draught' } },
    ],
    terrainLabels: { grass: 'Red Scrub', stone: 'Canyon Road' },
    props: {
      pines: [
        { gx: 1, gz: 0, h: 5, ox: 0, oz: 0, s: 0.95 },
        { gx: 0, gz: 1, h: 5, ox: 0, oz: 0, s: 1.1 },
        { gx: 0, gz: 3, h: 5, ox: 0, oz: 0, s: 0.9 },
        { gx: 9, gz: 7, h: 1, ox: 0.28, oz: -0.26, s: 0.8 },
      ],
      pillars: [
        { gx: 0, gz: 2, h: 5, ox: 0, oz: 0, s: 0.9, broken: true },
        { gx: 0, gz: 4, h: 5, ox: 0, oz: 0, s: 1 },
        { gx: 6, gz: 3, h: 2, ox: 0, oz: 0, s: 0.9, broken: true },
      ],
      crates: [{ gx: 3, gz: 4, h: 2, ox: 0, oz: 0, s: 1.1 }],
      braziers: [
        { gx: 4, gz: 4, h: 1, ox: 0.38, oz: -0.36 },
        { gx: 4, gz: 2, h: 2, ox: 0.36, oz: -0.36 },
        { gx: 9, gz: 1, h: 3, ox: 0.36, oz: -0.36 },
      ],
      banners: [{ gx: 3, gz: 4, h: 2, ox: -0.38, oz: 0.3, color: 0x4a6fa8 }],
      waterfalls: [{ gx: 9.5, gz: 6, height: 3.9, y: -1.72, edge: true }],
    },
    cells: drawCells([
      '..   5g#  3s   2g   2g   0~   2g   2g   2g   ..',
      '5g#  4g   3s   2g   2g   0~   2g   2g   2sv  3g',
      '5g#  4g   4g   2s   2s   1o   2s   2g   3g   3g',
      '5g#  4*   4g   2g   2s   0~   2g#  1g   3g   3g',
      '5g#  4g   4g   2s#  1s^  0~   1g   1g   3g   3g',
      '4g   4g   1g   1s   1g   0~   1g   1g   2g   3g',
      '3g   3g   0~   1o   0~   0~   0~   1o   0~   0~',
      '2g   2g   1g   1s   1g   1g   1*   1g   1g   1g',
      '..   1g   1g   1s   1s   1g   1g   1g   1g   ..',
    ]),
  },

  // Observatory Quarter. The fight circles the stopped orrery like the hands of a clock, under a high gallery.
  orrery_court: {
    id: 'orrery_court',
    name: 'Orrery Court',
    tacticalNote: '11×9 Circular Star-Court · Central Brass Orrery & Twin Flanking Galleries',
    w: 11,
    d: 9,
    theme: 'observatory',
    defaultLighting: 'starlight',
    weather: 'eclipse',
    kegs: [
      { gx: 2, gz: 4 },
      { gx: 8, gz: 4 },
    ],
    chests: [
      { gx: 0, gz: 3, loot: { gold: 95, consumable: 'aether_phial' } },
      { gx: 10, gz: 3, loot: { gold: 105, shards: 1 } },
    ],
    terrainLabels: { grass: 'Court Garden', stone: 'Star-Marble' },
    props: {
      orrery: { gx: 5, gz: 4, h: 2 },
      pillars: [
        { gx: 0, gz: 2, h: 3, ox: 0, oz: 0, s: 1 },
        { gx: 9, gz: 1, h: 3, ox: 0, oz: 0, s: 1 },
      ],
      lanterns: [
        { gx: 3, gz: 0, h: 4, ox: -0.38, oz: 0.36 },
        { gx: 7, gz: 0, h: 4, ox: 0.36, oz: -0.36 },
        { gx: 2, gz: 7, h: 1, ox: 0.38, oz: -0.36 },
        { gx: 8, gz: 7, h: 1, ox: -0.38, oz: -0.36 },
      ],
      trees: [
        { gx: 1, gz: 1, h: 3, ox: -0.26, oz: -0.24, s: 0.9 },
        { gx: 10, gz: 2, h: 3, ox: 0, oz: 0, s: 0.9 },
      ],
      walls: [
        [5, 1, 4, 0, 0.42, 2.9, 0.26, 0.14],
        [4.8, 0, 4, 0, -0.42, 4.5, 0.34, 0.14],
        [0, 3.5, 3, -0.42, 0, 0.14, 0.34, 1.9],
        [10, 3.5, 3, 0.42, 0, 0.14, 0.34, 1.9],
      ],
    },
    cells: drawCells([
      '..   ..   ..   4s   4s   4*   4s   4s   ..   ..   ..',
      '..   3g   3s   4s   4s   4s   4s   4s   3s   3s#  ..',
      '3s#  3s   3s   3s^  2s   2s   2s   3s^  3s   3s   3g#',
      '3s   3*   2s<  2s   1~   1~   1~   2s   2s>  3*   3s',
      '3s   3s   2s   2s   1~   2s#  1~   2s   2s   3s   3s',
      '..   2s^  2s   2s   1~   1~   1~   2s   2s   2s^  ..',
      '..   2s   2s   2s   2s   2s   2s   2s   2s   2s   ..',
      '..   1g   1g   1s^  1s^  1s^  1s^  1s^  1g   1g   ..',
      '..   ..   1g   1s   1s   1s   1s   1s   1g   ..   ..',
    ]),
  },

  // Mist-Hollow. A long causeway, broken in two places: hold the road, or island-hop around the gaps.
  mist_causeway: {
    id: 'mist_causeway',
    name: 'Mist Causeway',
    tacticalNote: '8×10 Broken Causeway · Narrow Road vs. Stepping-Stone Island Hopping',
    w: 8,
    d: 10,
    theme: 'mist',
    defaultLighting: 'mist',
    weather: 'rain',
    kegs: [
      { gx: 4, gz: 2 },
      { gx: 4, gz: 6 },
    ],
    chests: [
      { gx: 0, gz: 6, loot: { gold: 100, consumable: 'remedy_herb' } },
      { gx: 7, gz: 4, loot: { gold: 115, shards: 1 } },
    ],
    terrainLabels: { grass: 'Mossy Islet', stone: 'Old Causeway', wood: 'Drifted Planks' },
    props: {
      statue: { gx: 3.5, gz: 0, h: 3, kind: 'queen' },
      lanterns: [
        { gx: 6, gz: 1, h: 3, ox: 0.38, oz: -0.38 },
        { gx: 3, gz: 3, h: 2, ox: -0.38, oz: 0.38 },
        { gx: 3, gz: 7, h: 2, ox: -0.38, oz: -0.36 },
        { gx: 0, gz: 5, h: 3, ox: -0.36, oz: -0.36 },
      ],
      trees: [
        { gx: 1, gz: 1, h: 3, ox: -0.26, oz: -0.24, s: 1 },
        { gx: 0, gz: 4, h: 2, ox: -0.26, oz: -0.24, s: 0.85 },
      ],
      pines: [{ gx: 7, gz: 5, h: 2, ox: 0.26, oz: -0.22, s: 0.85 }],
      pillars: [
        { gx: 5, gz: 0, h: 3, ox: 0.32, oz: -0.3, s: 0.55, broken: true },
        { gx: 3, gz: 5, h: 2, ox: -0.34, oz: 0.3, s: 0.5, broken: true },
      ],
    },
    cells: drawCells([
      '..   ..   3s   3s#  3s#  3s   ..   ..',
      '..   3g   3s   3*   3s   3s   3g   ..',
      '..   2g   0~   2s^  3s   0~   2g   ..',
      '0~   1o   0~   2s   0~   0~   1o   0~',
      '2g   2g   1o   2s   2s   2w   3g   3g',
      '3*   2g   0~   2s   2s   0~   3g   2g',
      '2g   1o   0~   0~   2s   0~   1o   0~',
      '..   1o   0~   2s   2s   0~   1o   ..',
      '..   1g   1o   2s   2s   1o   1g   ..',
      '..   ..   1g   2s   2s   1g   ..   ..',
    ]),
  },

  // Chapter IV. The aisle leads straight to the throne; the galleries are longer, but higher and dry.
  drowned_throne: {
    id: 'drowned_throne',
    name: 'The Drowned Throne',
    tacticalNote: '12×10 Sunken Cathedral · Central Aisle vs. High Dry Side Galleries',
    w: 12,
    d: 10,
    theme: 'drowned',
    defaultLighting: 'abyss',
    weather: 'eclipse',
    kegs: [
      { gx: 4, gz: 4 },
      { gx: 7, gz: 4 },
    ],
    chests: [
      { gx: 0, gz: 3, loot: { gold: 115, consumable: 'aether_phial' } },
      { gx: 11, gz: 3, loot: { gold: 125, shards: 1, consumable: 'phoenix_feather' } },
    ],
    terrainLabels: { stone: 'Sunken Marble' },
    props: {
      throne: { gx: 5.5, gz: 0, h: 5 },
      pillars: [
        { gx: 0, gz: 4, h: 3, ox: 0, oz: 0, s: 1.1 },
        { gx: 10, gz: 4, h: 3, ox: 0, oz: 0, s: 0.85 },
        { gx: 1, gz: 6, h: 2, ox: 0, oz: 0, s: 1.1, broken: true },
        { gx: 10, gz: 6, h: 2, ox: 0, oz: 0, s: 0.8, broken: true },
        { gx: 3, gz: 1, h: 4, ox: -0.3, oz: 0.3, s: 0.6 },
        { gx: 8, gz: 1, h: 4, ox: 0.3, oz: -0.3, s: 0.6 },
      ],
      crystals: [
        { gx: 3, gz: 0, h: 4, ox: -0.3, oz: -0.3, s: 1 },
        { gx: 8, gz: 0, h: 4, ox: 0.3, oz: -0.3, s: 1 },
        { gx: 0, gz: 2, h: 3, ox: -0.3, oz: -0.3, s: 0.8 },
        { gx: 11, gz: 2, h: 3, ox: 0.3, oz: -0.3, s: 0.8 },
        { gx: 3, gz: 9, h: 1, ox: -0.34, oz: 0.3, s: 0.7 },
      ],
      waterfalls: [{ gx: 10.5, gz: 8, height: 3.9, y: -1.72, edge: true }],
    },
    cells: drawCells([
      '..   ..   3s   4s   4s   5s#  5s#  4s   4s   3s   ..   ..',
      '..   3s   3s   4s   4s   4s   4s   4s   4s   3s   3s   ..',
      '3s   3s   3s   3s   3s^  3s^  3s^  3s^  3s   3s   3s   3s',
      '3s   3*   0~   0~   2s   2s   2s   2s   0~   0~   3*   3s',
      '3s#  3s   0~   0~   1o   2s   2s   1o   0~   0~   3s#  3s',
      '3s   2s   1o   1o   0~   2s   2s   0~   1o   1o   2s   3s',
      '2s^  2s#  0~   0~   0~   1s^  1s^  0~   0~   0~   2s#  2s^',
      '2s   2s   1s   1s   0~   1s   1s   0~   1s   1s   2s   2s',
      '..   0~   0~   1*   1s   1s   1s   1s   1*   0~   0~   ..',
      '..   ..   ..   1s   1s   1s   1s   1s   1s   ..   ..   ..',
    ]),
  },

  // =========================================================================
  // FFT-INSPIRED IVALICE STORY & BOUNTY BATTLEFIELDS (Distinct Sizes & Tactics!)
  // =========================================================================

  // Chapter II: 13x9 West-to-East Diagonal Canyon Gorge with Elev 5 Watchtower Sniper Spire!
  watchtower_gorge: {
    id: 'watchtower_gorge',
    name: 'Weeping Watchtower Gorge',
    tacticalNote: '13×9 West-to-East Gorge · Diagonal River, Elev 5 Sniper Spire & 3 Crossings',
    w: 13,
    d: 9,
    theme: 'canyon',
    defaultLighting: 'golden',
    weather: 'rain',
    kegs: [
      { gx: 6, gz: 3 },
      { gx: 8, gz: 5 },
      { gx: 11, gz: 2 },
    ],
    chests: [
      { gx: 0, gz: 3, loot: { gold: 65, consumable: 'gale_draught' } },
      { gx: 12, gz: 1, loot: { gold: 95, shards: 1 } },
    ],
    terrainLabels: { grass: 'Canyon Rim', stone: 'Watchtower Stone', wood: 'Gorge Trestle' },
    props: {
      obelisk: { gx: 12, gz: 0, h: 5 },
      pillars: [
        { gx: 3, gz: 4, h: 2, ox: 0, oz: 0, s: 1.0, broken: true },
        { gx: 10, gz: 3, h: 3, ox: 0, oz: 0, s: 1.0 },
      ],
      pines: [
        { gx: 1, gz: 1, h: 2, ox: -0.26, oz: -0.24, s: 0.95 },
        { gx: 0, gz: 6, h: 1, ox: -0.26, oz: -0.24, s: 0.9 },
      ],
      braziers: [
        { gx: 4, gz: 2, h: 2, ox: -0.34, oz: -0.3 },
        { gx: 8, gz: 2, h: 3, ox: -0.32, oz: -0.32 },
        { gx: 11, gz: 1, h: 4, ox: -0.32, oz: -0.32 },
      ],
      banners: [
        { gx: 9, gz: 0, h: 4, ox: -0.26, oz: -0.32 },
        { gx: 11, gz: 0, h: 5, ox: -0.28, oz: -0.32 },
      ],
      walls: [
        [9, 0, 4, 0, -0.4, 0.96, 1.0, 0.2],
        [10, 0, 4, 0, -0.4, 0.96, 1.0, 0.2],
        [11, 0, 5, 0, -0.4, 0.96, 1.2, 0.2],
      ],
      waterfalls: [
        { gx: 5.5, gz: 0, height: 0.7, y: 0.35, edge: false },
        { gx: 6.5, gz: 8.5, height: 3.9, y: -1.72, edge: true },
      ],
    },
    cells: drawCells([
      '..   ..   ..   ..   ..   ..   ..   3g   3s>  4s   4s>  5s   5s#',
      '..   2g   2g   2g   2g   0~   0~   3g   3s   4s   4*   4s   5s',
      '..   2g   2g   2g   2s   2w   2w   2s>  3s   3s^  4s   4s   4s',
      '2g   2g   2*   2s   0~   0~   2s   3s   3s   3s   3s#  4s   4g',
      '1g   2g   2g   2s#  0~   0~   2s   2s   2s>  3s   3s   3s   4g',
      '1g   1g   2g   1g   1g   1o   1g   2s   2s   2s   3s   3*   3g',
      '1g   1g   1g   1s   1g   0~   0~   2s   2s   2s>  3s   3g   ..',
      '..   1g   1*   1s   1s   1s   2s   2s   2s   2s   2g   ..   ..',
      '..   ..   1g   1g   1g   0~   0~   0~   2g   2g   ..   ..   ..',
    ]),
  },

  // Chapter III: 11x11 Monumental Square Tiered Amphitheater Citadel (Riovanes Castle Gate style!)
  crown_citadel: {
    id: 'crown_citadel',
    name: 'Citadel of the Sun-Crowned',
    tacticalNote: '11×11 Tiered Citadel Arena · Sunken Courtyard, Elev 4 Side Ramparts & Throne Dais',
    w: 11,
    d: 11,
    theme: 'observatory',
    defaultLighting: 'dawn',
    weather: 'clear',
    kegs: [
      { gx: 2, gz: 5 },
      { gx: 8, gz: 5 },
    ],
    chests: [
      { gx: 0, gz: 2, loot: { gold: 95, consumable: 'aether_phial' } },
      { gx: 10, gz: 2, loot: { gold: 110, shards: 1 } },
    ],
    terrainLabels: { grass: 'Royal Garden', stone: 'Citadel Marble', shrine: 'Sun Altar' },
    props: {
      throne: { gx: 5, gz: 0, h: 5 },
      obelisk: { gx: 5, gz: 0, h: 5, oz: -0.44 },
      pillars: [
        { gx: 3, gz: 5, h: 2, ox: 0, oz: 0, s: 1.05 },
        { gx: 7, gz: 5, h: 2, ox: 0, oz: 0, s: 1.05 },
        { gx: 2, gz: 2, h: 3, ox: 0, oz: 0, s: 0.95, broken: true },
        { gx: 8, gz: 2, h: 3, ox: 0, oz: 0, s: 0.95, broken: true },
      ],
      braziers: [
        { gx: 3, gz: 0, h: 5, ox: -0.32, oz: -0.28 },
        { gx: 7, gz: 0, h: 5, ox: 0.24, oz: -0.32 },
        { gx: 0, gz: 3, h: 4, ox: -0.34, oz: -0.3 },
        { gx: 10, gz: 3, h: 4, ox: 0.28, oz: -0.34 },
      ],
      banners: [
        { gx: 4, gz: 0, h: 5, ox: -0.24, oz: -0.34 },
        { gx: 6, gz: 0, h: 5, ox: 0.24, oz: -0.34 },
      ],
      walls: [
        [3, 0, 5, 0, -0.42, 0.98, 1.3, 0.2],
        [4, 0, 5, 0, -0.42, 0.98, 1.4, 0.2],
        [6, 0, 5, 0, -0.42, 0.98, 1.4, 0.2],
        [7, 0, 5, 0, -0.42, 0.98, 1.3, 0.2],
        [0, 5, 4, -0.42, 0, 0.2, 0.65, 1.8],
        [10, 5, 4, 0.42, 0, 0.2, 0.65, 1.8],
      ],
      waterfalls: [{ gx: 10.5, gz: 8, height: 3.9, y: -1.72, edge: true }],
    },
    cells: drawCells([
      '..   ..   4s   5s   5s   5s#  5s   5s   4s   ..   ..',
      '..   4s   4s   5s   5s   5*   5s   5s   4s   4s   ..',
      '4s   4s   3s#  4s^  4s^  4s   4s^  4s^  3s#  4s   4s',
      '4s   4s   3s   3s^  3s   3s   3s   3s^  3s   4s   4s',
      '4*   4s   2s   2s   2s^  2s^  2s^  2s   2s   4s   4*',
      '4s   4s   2s   2s#  2s   2*   2s   2s#  2s   4s   4s',
      '4s   4s   2s   2s   1s^  1s^  1s^  2s   2s   4s   4s',
      '3s   3s^  2s   1s   1s   1s   1s   1s   2s   3s^  3s',
      '2s   2s^  2s   1s   1s   1s   1s   1s   2s   2s^  2s',
      '..   2g   2s   1s   1s   1s   1s   1s   2s   2g   ..',
      '..   ..   1g   1s   1s   1s   1s   1s   1g   ..   ..',
    ]),
  },

  // Bounty I (Chapter 4): 14x8 Ultra-Wide West-to-East Harbor Pier Raid with Moored Airship & 3 Narrow Piers!
  corsair_docks: {
    id: 'corsair_docks',
    name: 'Corsair’s Cove Jetties',
    tacticalNote: '14×8 West-to-East Harbor Raid · 3 Narrow Timber Piers, Cargo Cover & Moored Skiff',
    w: 14,
    d: 8,
    theme: 'harbor',
    defaultLighting: 'golden',
    weather: 'rain',
    kegs: [
      { gx: 2, gz: 5 },
      { gx: 9, gz: 2 },
      { gx: 10, gz: 3 },
    ],
    chests: [
      { gx: 1, gz: 0, loot: { gold: 60, consumable: 'healing_draught' } },
      { gx: 13, gz: 4, loot: { gold: 90, shards: 1 } },
    ],
    terrainLabels: { grass: 'Harbor Quay', stone: 'Wharf Stone', wood: 'Narrow Pier' },
    props: {
      skiff: { gx: 6, gz: 2.5, h: 1, ox: 0, oz: 0, rot: 0 },
      crates: [
        { gx: 2, gz: 2, h: 2, ox: 0, oz: 0, s: 1.05 },
        { gx: 9, gz: 3, h: 2, ox: 0, oz: 0, s: 1.05 },
        { gx: 10, gz: 5, h: 2, ox: 0, oz: 0, s: 1.0 },
        { gx: 12, gz: 1, h: 4, ox: 0, oz: 0, s: 1.0 },
      ],
      lanterns: [
        { gx: 2, gz: 1, h: 2, ox: -0.34, oz: -0.32 },
        { gx: 0, gz: 6, h: 1, ox: -0.34, oz: -0.32 },
        { gx: 10, gz: 1, h: 3, ox: -0.32, oz: -0.32 },
        { gx: 10, gz: 6, h: 3, ox: -0.32, oz: -0.32 },
      ],
      banners: [
        { gx: 11, gz: 0, h: 4, ox: -0.26, oz: -0.34 },
        { gx: 13, gz: 0, h: 4, ox: 0.24, oz: -0.34 },
      ],
      waterfalls: [{ gx: 13.5, gz: 7, height: 3.8, y: -1.7, edge: true }],
    },
    cells: drawCells([
      '..   2g   2s   0~   0~   0~   0~   0~   0~   3s   3s>  4s   4s   4s',
      '2g   2s   2s   2w   2w   2w   2w   2w   2w   2s>  3s   3*   4s#  4s',
      '2s   2s   2s#  0~   0~   ..   ..   ..   0~   2s   3s   3s   3s   3s^',
      '2s   2s   2s   0~   0~   ..   ..   ..   0~   2s#  3s   3s   3s   3s',
      '2s   2*   2s   2w   2w   2w   2w   2w   2w   2s   2s>  3s   3s   3s',
      '2s   2s   2s   0~   0~   0~   1o   0~   0~   2s   2s#  3s   3s   3g',
      '1g   2s   2s   2w   2w   2w   2w   2w   2w   2s>  3s   3*   3g   ..',
      '..   1g   1s   0~   0~   0~   0~   0~   0~   2g   2g   2g   ..   ..',
    ]),
  },

  // Bounty II (Chapter 5): 8x12 Tall Vertical Volcanic Switchback Cliff (Mount Bervenia style!)
  ashen_ridge: {
    id: 'ashen_ridge',
    name: 'Ashen Ridge Switchbacks',
    tacticalNote: '8×12 Vertical Switchback Cliff · Elev 1→5 Hairpin Climb & JMP 2 Cliff Shortcuts',
    w: 8,
    d: 12,
    theme: 'canyon',
    defaultLighting: 'dusk',
    weather: 'ashfall',
    kegs: [
      { gx: 3, gz: 7 },
      { gx: 4, gz: 5 },
      { gx: 4, gz: 2 },
    ],
    chests: [
      { gx: 0, gz: 1, loot: { gold: 105, shards: 1 } },
      { gx: 7, gz: 4, loot: { gold: 80, consumable: 'remedy_herb' } },
    ],
    terrainLabels: { grass: 'Ashen Scree', stone: 'Basalt Switchback', shrine: 'Ember Shrine' },
    props: {
      obelisk: { gx: 4, gz: 0, h: 5 },
      pillars: [
        { gx: 3, gz: 4, h: 4, ox: 0, oz: 0, s: 1.05 },
        { gx: 4, gz: 7, h: 3, ox: 0, oz: 0, s: 1.0, broken: true },
        { gx: 2, gz: 9, h: 2, ox: 0, oz: 0, s: 0.95, broken: true },
      ],
      braziers: [
        { gx: 2, gz: 0, h: 5, ox: -0.34, oz: -0.3 },
        { gx: 5, gz: 0, h: 5, ox: 0.24, oz: -0.34 },
        { gx: 1, gz: 5, h: 3, ox: -0.34, oz: -0.3 },
        { gx: 6, gz: 8, h: 2, ox: 0.24, oz: -0.34 },
      ],
      banners: [
        { gx: 3, gz: 0, h: 5, ox: -0.26, oz: -0.34 },
        { gx: 5, gz: 1, h: 5, ox: 0.24, oz: -0.32 },
      ],
      waterfalls: [{ gx: 7.5, gz: 6, height: 4.1, y: -1.78, edge: true }],
    },
    cells: drawCells([
      '..   5s   5s   5s   5s#  5s   5s   ..',
      '4s   5s   5*   5s   5s   5s   5s   ..',
      '4s   4s   4s^  4s^  4s   4s   4s   4g',
      '4s   4s   4s   4s   ..   ..   3s^  3g',
      '..   ..   4s   4s#  4s   3s   3s   3s',
      '..   3*   3s   3s   3s   3s   3s   3s',
      '3s   3s   3s   ..   ..   3s   3s   0~',
      '2s^  2s   3s   3s   3s#  2s   2s   0~',
      '2s   2s   2s   2s   2s   2s   2*   2g',
      '1g   2s   2s#  2s   2s   2s   1s^  1g',
      '..   1g   1s   1s   1s   1s   1s   1g',
      '..   ..   1g   1s   1s   1s   1g   ..',
    ]),
  },

  // Mythic Trial (Chapter 6): 11x11 Five Floating Sky-Islands Linked by Narrow Void Sky-Bridges!
  mist_sanctum: {
    id: 'mist_sanctum',
    name: 'Sanctum of the First Falconer',
    tacticalNote: '11×11 Floating Sky-Islands · 5 Platforms Linked by Narrow Void Bridges',
    w: 11,
    d: 11,
    theme: 'mist',
    defaultLighting: 'dawn',
    weather: 'eclipse',
    kegs: [
      { gx: 1, gz: 4 },
      { gx: 4, gz: 6 },
      { gx: 9, gz: 4 },
    ],
    chests: [
      { gx: 0, gz: 5, loot: { gold: 110, consumable: 'aether_phial' } },
      { gx: 10, gz: 5, loot: { gold: 130, shards: 1, consumable: 'phoenix_feather' } },
    ],
    terrainLabels: { grass: 'Cloud Moss', stone: 'Sanctum Stone', wood: 'Void Sky-Span' },
    props: {
      statue: { gx: 5, gz: 0, h: 5, kind: 'eagle' },
      crystals: [
        { gx: 3, gz: 0, h: 4, ox: -0.32, oz: -0.3, s: 1.0 },
        { gx: 7, gz: 0, h: 4, ox: 0.24, oz: -0.32, s: 1.0 },
        { gx: 0, gz: 4, h: 3, ox: -0.32, oz: -0.3, s: 0.9 },
        { gx: 10, gz: 4, h: 3, ox: 0.24, oz: -0.32, s: 0.9 },
      ],
      trees: [
        { gx: 3, gz: 1, h: 4, ox: -0.26, oz: -0.24, s: 0.9 },
        { gx: 7, gz: 1, h: 4, ox: 0.24, oz: -0.26, s: 0.9 },
      ],
      lanterns: [
        { gx: 4, gz: 4, h: 3, ox: -0.34, oz: -0.32 },
        { gx: 6, gz: 4, h: 3, ox: 0.24, oz: -0.34 },
        { gx: 4, gz: 8, h: 2, ox: -0.34, oz: -0.32 },
        { gx: 6, gz: 8, h: 2, ox: 0.24, oz: -0.34 },
      ],
    },
    cells: drawCells([
      '..   ..   ..   4g   5s   5s#  5s   4g   ..   ..   ..',
      '..   ..   4g   4s>  5s   5*   5s   4s<  4g   ..   ..',
      '..   ..   3s^  4s   4s   4s^  4s   4s   3s^  ..   ..',
      '..   ..   3w   ..   ..   3w   ..   ..   3w   ..   ..',
      '3g   3s   3g   ..   3s   3s   3s   ..   3g   3s   3g',
      '3g   3*   3s   3w   3s   3*   3s   3w   3s   3*   3g',
      '3g   3s   3g   ..   3s   3s   3s   ..   3g   3s   3g',
      '..   2w   ..   ..   ..   2w   ..   ..   ..   2w   ..',
      '..   2g   2s   2s   2s   2s   2s   2s   2s   2g   ..',
      '..   ..   ..   2g   2s   2s   2s   2g   ..   ..   ..',
      '..   ..   ..   ..   1g   1s   1g   ..   ..   ..   ..',
    ]),
  },

  // =========================================================================
  // ACT II · STORMWALL BASTION, FIRST SKY-VAULT & SOVEREIGN SUMMIT (IVALICE SCALE!)
  // =========================================================================

  // Chapter V & Stormwall Contracts: 14x9 Massive Fortress Wall Breach with Twin Elev 5 Bastion Towers!
  stormwall_ramparts: {
    id: 'stormwall_ramparts',
    name: 'Stormwall Turbine Ramparts',
    tacticalNote: '14×9 Fortress Wall Breach · Twin Elev 5 Bastion Towers, Turbine Moat & 3 Catwalks',
    w: 14,
    d: 9,
    theme: 'canyon',
    defaultLighting: 'golden',
    weather: 'gale',
    kegs: [
      { gx: 4, gz: 4 },
      { gx: 9, gz: 4 },
      { gx: 4, gz: 2 },
    ],
    chests: [
      { gx: 0, gz: 2, loot: { gold: 120, consumable: 'gale_draught' } },
      { gx: 13, gz: 2, loot: { gold: 135, shards: 1, consumable: 'phoenix_feather' } },
    ],
    terrainLabels: { stone: 'Bastion Stone', wood: 'Turbine Catwalk', shrine: 'Aether Conduit' },
    props: {
      bridgeArch: { gx: 6.5, gz: 5, h: 2, span: 2 },
      obelisk: { gx: 6.5, gz: 0, h: 4, oz: -0.44 },
      pillars: [
        { gx: 4, gz: 3, h: 3, ox: 0, oz: 0, s: 1.0 },
        { gx: 9, gz: 3, h: 3, ox: 0, oz: 0, s: 1.0 },
        { gx: 1, gz: 0, h: 5, ox: 0, oz: 0, s: 1.05 },
        { gx: 12, gz: 0, h: 5, ox: 0, oz: 0, s: 1.05 },
      ],
      braziers: [
        { gx: 2, gz: 1, h: 5, ox: -0.32, oz: -0.28 },
        { gx: 11, gz: 1, h: 5, ox: 0.24, oz: -0.32 },
        { gx: 5, gz: 6, h: 2, ox: -0.34, oz: -0.28 },
        { gx: 8, gz: 6, h: 2, ox: 0.26, oz: -0.34 },
      ],
      banners: [
        { gx: 5, gz: 0, h: 4, ox: -0.26, oz: -0.34 },
        { gx: 8, gz: 0, h: 4, ox: 0.24, oz: -0.34 },
      ],
      walls: [
        [4, 0, 4, 0, -0.42, 0.98, 1.2, 0.2],
        [9, 0, 4, 0, -0.42, 0.98, 1.2, 0.2],
        [2, 0, 5, 0, -0.42, 0.98, 1.1, 0.2],
        [11, 0, 5, 0, -0.42, 0.98, 1.1, 0.2],
      ],
      waterfalls: [{ gx: 13.5, gz: 5, height: 4.1, y: -1.78, edge: true }],
    },
    cells: drawCells([
      '..   5s#  5s   4s   4s   4s   4s   4s   4s   4s   4s   5s   5s#  ..',
      '..   5s   5s   4s<  4s   4*   4s   4s   4*   4s   4s>  5s   5s   ..',
      '3s   4s^  4s^  3s^  4s   4s   4s   4s   4s   4s   3s^  4s^  4s^  3s',
      '3s   3s   3s   3s   3s#  3s^  3s^  3s^  3s^  3s#  3s   3s   3s   3s',
      '2s   2s>  3s   2s   2s   2s   2s^  2s^  2s   2s   2s   3s   2s<  2s',
      '0~   0~   2w   0~   0~   0~   2s   2s   0~   0~   0~   2w   0~   0~',
      '..   2s   2*   2s   2s   2s   2s   2s   2s   2s   2s   2*   2s   ..',
      '..   ..   1s   1s^  2s   2s   2s   2s   2s   2s   1s^  1s   ..   ..',
      '..   ..   ..   1s   1s   1s   1s   1s   1s   1s   1s   ..   ..   ..',
    ]),
  },

  // Chapter VI & Vault Contract: 10x12 Tall Sunken Astral Catacomb with Twin Elev 4 Side Balconies!
  sky_vault: {
    id: 'sky_vault',
    name: 'Vault of the First Crown',
    tacticalNote: '10×12 Sunken Astral Gallery · Twin Elev 4 Side Balconies & Flooded Central Nave',
    w: 10,
    d: 12,
    theme: 'observatory',
    defaultLighting: 'abyss',
    weather: 'eclipse',
    kegs: [
      { gx: 3, gz: 6 },
      { gx: 6, gz: 6 },
      { gx: 2, gz: 3 },
    ],
    chests: [
      { gx: 0, gz: 2, loot: { gold: 125, consumable: 'starlight_elixir' } },
      { gx: 9, gz: 2, loot: { gold: 140, shards: 1, consumable: 'phoenix_feather' } },
    ],
    terrainLabels: { stone: 'Astral Marble', wood: 'Starlight Span', shrine: 'Anchor Seal' },
    props: {
      obelisk: { gx: 4.5, gz: 0, h: 5, oz: -0.45 },
      crystals: [
        { gx: 2, gz: 0, h: 5, ox: -0.32, oz: -0.3, s: 1.05 },
        { gx: 7, gz: 0, h: 5, ox: 0.24, oz: -0.32, s: 1.05 },
        { gx: 0, gz: 5, h: 4, ox: -0.34, oz: -0.3, s: 0.9 },
        { gx: 9, gz: 5, h: 4, ox: 0.24, oz: -0.34, s: 0.9 },
      ],
      pillars: [
        { gx: 3, gz: 5, h: 2, ox: 0, oz: 0, s: 1.0 },
        { gx: 6, gz: 5, h: 2, ox: 0, oz: 0, s: 1.0 },
        { gx: 3, gz: 8, h: 2, ox: 0, oz: 0, s: 0.9, broken: true },
        { gx: 6, gz: 8, h: 2, ox: 0, oz: 0, s: 0.9, broken: true },
      ],
      braziers: [
        { gx: 3, gz: 1, h: 5, ox: -0.32, oz: -0.3 },
        { gx: 6, gz: 1, h: 5, ox: 0.24, oz: -0.32 },
      ],
    },
    cells: drawCells([
      '..   ..   5s   5s   5s   5s   5s   5s   ..   ..',
      '..   4s   5s   5s   5*   5*   5s   5s   4s   ..',
      '4s   4s   4s   4s^  4s^  4s^  4s^  4s   4s   4s',
      '4s   4s   3s   3s^  3s^  3s^  3s^  3s   4s   4s',
      '4s   4*   0~   2s   2s^  2s^  2s   0~   4*   4s',
      '4s   4s   0~   2s#  2s   2s   2s#  0~   4s   4s',
      '4s   4s   0~   2s   2*   2*   2s   0~   4s   4s',
      '4s   4s   0~   2s   2s   2s   2s   0~   4s   4s',
      '3s   3s^  2s   2s#  2s   2s   2s#  2s   3s^  3s',
      '2s   2s^  2s   1s   1s^  1s^  1s   2s   2s^  2s',
      '..   2s   1s   1s   1s   1s   1s   1s   2s   ..',
      '..   ..   1s   1s   1s   1s   1s   1s   ..   ..',
    ]),
  },

  // Chapter VII Grand Finale: 13x11 Epic Cruciform Sky-Cathedral with 4 Cardinal Shrines & Central Moat!
  sovereign_summit: {
    id: 'sovereign_summit',
    name: 'Summit of the Sovereign Dawn',
    tacticalNote: '13×11 Cruciform Sky-Cathedral · 4 Cardinal Anchor Shrines, Moat Ring & Elev 5 Spire',
    w: 13,
    d: 11,
    theme: 'highland',
    defaultLighting: 'dawn',
    weather: 'gale',
    kegs: [
      { gx: 4, gz: 6 },
      { gx: 8, gz: 6 },
      { gx: 4, gz: 4 },
    ],
    chests: [
      { gx: 0, gz: 4, loot: { gold: 130, consumable: 'starlight_elixir' } },
      { gx: 12, gz: 4, loot: { gold: 140, shards: 1, consumable: 'phoenix_feather' } },
    ],
    terrainLabels: { stone: 'Sovereign Marble', grass: 'Dawn Terrace', shrine: 'First Anchor' },
    props: {
      throne: { gx: 6, gz: 1, h: 5 },
      obelisk: { gx: 6, gz: 0, h: 5, oz: -0.44 },
      crystals: [
        { gx: 4, gz: 0, h: 5, ox: -0.32, oz: -0.3, s: 1.1 },
        { gx: 8, gz: 0, h: 5, ox: 0.24, oz: -0.32, s: 1.1 },
        { gx: 0, gz: 5, h: 3, ox: -0.34, oz: -0.3, s: 1.0 },
        { gx: 12, gz: 5, h: 3, ox: 0.24, oz: -0.34, s: 1.0 },
      ],
      pillars: [
        { gx: 4, gz: 5, h: 4, ox: 0, oz: 0, s: 1.0 },
        { gx: 8, gz: 5, h: 4, ox: 0, oz: 0, s: 1.0 },
        { gx: 4, gz: 7, h: 2, ox: 0, oz: 0, s: 0.9, broken: true },
        { gx: 8, gz: 7, h: 2, ox: 0, oz: 0, s: 0.9, broken: true },
      ],
      braziers: [
        { gx: 5, gz: 1, h: 5, ox: -0.32, oz: -0.28 },
        { gx: 7, gz: 1, h: 5, ox: 0.24, oz: -0.32 },
        { gx: 2, gz: 4, h: 3, ox: -0.34, oz: -0.28 },
        { gx: 10, gz: 4, h: 3, ox: 0.24, oz: -0.34 },
      ],
      banners: [
        { gx: 5, gz: 0, h: 5, ox: -0.26, oz: -0.34 },
        { gx: 7, gz: 0, h: 5, ox: 0.24, oz: -0.34 },
      ],
      waterfalls: [{ gx: 12.5, gz: 7, height: 4.2, y: -1.8, edge: true }],
    },
    cells: drawCells([
      '..   ..   ..   ..   5s   5s   5s#  5s   5s   ..   ..   ..   ..',
      '..   ..   ..   4s   5s   5s   5s#  5s   5s   4s   ..   ..   ..',
      '..   ..   4g   4s   4s^  5*   5s   5*   4s^  4s   4g   ..   ..',
      '..   3g   3s^  0~   4s   4s^  4s^  4s^  4s   0~   3s^  3g   ..',
      '3g   3s   3s   0~   4s   4s   4s   4s   4s   0~   3s   3s   3g',
      '3s   3*   3s   3w   4s#  4s   4s   4s   4s#  3w   3s   3*   3s',
      '3g   3s   3s   0~   3s   3s^  3s^  3s^  3s   0~   3s   3s   3g',
      '..   2g   2s^  0~   2s#  2s^  2s^  2s^  2s#  0~   2s^  2g   ..',
      '..   ..   2g   2s   2s   2s   2*   2s   2s   2s   2g   ..   ..',
      '..   ..   ..   1g   1s^  1s^  1s^  1s^  1s^  1g   ..   ..   ..',
      '..   ..   ..   ..   1g   1s   1s   1s   1g   ..   ..   ..   ..',
    ]),
  },
};
