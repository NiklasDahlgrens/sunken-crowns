// Who is painted where: the illustrated figures on the sheets in assets/, and the cast that is made from them.
// src/sprites.js cuts the figures out and turns them into sprites and portraits.

// =========================================================================
// FIGURES ON THE SHEETS
// =========================================================================
export const SHEETS = {
  partyA: 'party_sprites_a.jpg',
  partyB: 'party_sprites_b.jpg',
  hybrid: 'spritesheet_hybrid.jpg',
  overlord: 'spritesheet_uo.jpg',
  classic: 'spritesheet.jpg',
};

// Where each figure stands, in sheet pixels: its columns, the way it looks and `head`, the square its portrait shows,
// as [x, y, size]. Optional: `feet`, the middle of the stance, for figures whose weapon or cape would push them off
// their tile; `isNeighbour(x, y)` marks what reaches in from next door; `maxMagenta(x, y)` drains paint that caught
// the colour of the sheet; `seams` join cloth across a gap, each from a point above it to the point below it.
export const FIGURES = {
  tala: { sheet: 'partyA', x0: 0, x1: 363, faces: 'right', head: [90, 210, 170] },
  kaelen: { sheet: 'partyA', x0: 363, x1: 659, faces: 'right', head: [440, 196, 150] },
  astrid: { sheet: 'partyA', x0: 659, x1: 1001, faces: 'right', head: [750, 208, 150] },
  lucian: { sheet: 'partyA', x0: 1001, x1: 1344, faces: 'right', head: [1100, 200, 150] },
  corvus: { sheet: 'partyB', x0: 0, x1: 457, faces: 'right', head: [112, 130, 220] },
  elowen: { sheet: 'partyB', x0: 457, x1: 887, faces: 'right', head: [570, 170, 180] },
  alaric: { sheet: 'partyB', x0: 887, x1: 1344, faces: 'left', head: [1010, 140, 190] },

  soldier: {
    sheet: 'hybrid', x0: 954, x1: 1344, faces: 'left', head: [1096, 150, 190],
    isNeighbour: (x, y) => (x < 985 && y > 290) || (x < 1015 && y > 393),
  },
  ranger: {
    sheet: 'hybrid', x0: 692, x1: 1011, faces: 'right', head: [734, 196, 180],
    isNeighbour: (x, y) => x > 956 && y < 296,
    maxMagenta: () => 24,
  },
  arcanist: {
    sheet: 'hybrid', x0: 347, x1: 692, faces: 'right', head: [420, 188, 180],
    isNeighbour: (x, y) => x < 397 && y < 424,
  },
  lion_knight: {
    sheet: 'hybrid', x0: 20, x1: 386, faces: 'right', head: [96, 188, 180], feet: 181,
    isNeighbour: (x, y) => x > 340 && y > 400,
    maxMagenta: () => 24,
  },

  // The knight's blade lies across the sorceress' cape: he keeps what is between its edges, her cape is mended.
  knight: {
    sheet: 'overlord', x0: 10, x1: 440, faces: 'right', head: [128, 184, 142], feet: 196,
    isNeighbour: (x, y) =>
      x > 343 &&
      (y < Math.max(442 + (x - 343) * 0.634, 510 + (x - 437) * 1.09) ||
        y > Math.min(461 + (x - 343) * 0.635, 511 + (x - 437) * 0.275)),
    maxMagenta: () => 24,
  },
  sorceress: {
    sheet: 'overlord', x0: 343, x1: 672, faces: 'right', head: [448, 200, 136],
    isNeighbour: (x, y) => y > 436 && y < 468 && x < 360 - (y - 452) * 0.55,
    maxMagenta: (x) => (x > 590 ? 10 : 255), // the lantern's glow is painted over the magenta
    seams: [
      [361, 450, 352, 470], [373, 459, 367, 479], [392, 470, 387, 491], [411, 482, 407, 503],
      [421, 489, 415, 507], [428, 495, 425, 511], [437, 506, 437, 514],
    ],
  },
  huntress: {
    sheet: 'overlord', x0: 690, x1: 992, faces: 'right', head: [756, 203, 124], feet: 823,
    isNeighbour: (x, y) => x > 910 && y > 505 - (x - 920) * 0.72,
    maxMagenta: () => 24,
  },
  halberdier: {
    sheet: 'overlord', x0: 908, x1: 1332, faces: 'right', head: [1076, 183, 158], feet: 1157,
    isNeighbour: (x, y) => x < 992 && y < 505 - (x - 920) * 0.72,
  },

  classic_knight: { sheet: 'classic', x0: 34, x1: 363, faces: 'right' },
  hooded_sage: { sheet: 'classic', x0: 363, x1: 685, faces: 'right', head: [440, 240, 130], feet: 504 },
  bowman: { sheet: 'classic', x0: 685, x1: 981, faces: 'right' },
  pikeman: { sheet: 'classic', x0: 981, x1: 1344, faces: 'left', head: [1104, 240, 130] },
};

// Heroes and Prince Alaric have a painted portrait: the part of the artwork it shows, as fractions of its size.
export const PAINTED_PORTRAITS = {
  tala: { art: 'art_tala.jpg', left: 0.57, top: 0.02, right: 0.94, bottom: 0.54 },
  kaelen: { art: 'art_kaelen.jpg', left: 0.58, top: 0.03, right: 0.9, bottom: 0.57 },
  astrid: { art: 'art_astrid_lucian.jpg', left: 0.21, top: 0.06, right: 0.39, bottom: 0.38 },
  lucian: { art: 'art_astrid_lucian.jpg', left: 0.62, top: 0.04, right: 0.8, bottom: 0.36 },
  corvus: { art: 'art_corvus_elowen.jpg', left: 0.19, top: 0.02, right: 0.39, bottom: 0.36 },
  elowen: { art: 'art_corvus_elowen.jpg', left: 0.61, top: 0.08, right: 0.79, bottom: 0.4 },
  alaric: { art: 'art_alaric.jpg', left: 0.58, top: 0.01, right: 0.89, bottom: 0.54 },
};

// =========================================================================
// DYES
// =========================================================================
/** The Imperial Marksman's crimson: the ranger's greens with red and green swapped. */
function imperialGreens(rgb) {
  const [r, g, b] = rgb;
  if (g <= r + 14 || g <= b + 12) return;
  rgb[0] = Math.round(g * 1.18 + 18);
  rgb[1] = Math.round(r * 0.62);
  rgb[2] = Math.round(b * 0.68);
}

/** The Synod Pyromancer's crimson: the arcanist's indigo with its channels turned around. */
function imperialIndigos(rgb) {
  const [r, g, b] = rgb;
  if (b <= r + 10 || b <= g + 8) return;
  rgb[0] = Math.round(b * 1.24 + 16);
  rgb[1] = Math.round(g * 0.56);
  rgb[2] = Math.round(r * 0.72);
}

// =========================================================================
// THE CAST
// =========================================================================
// Sprite key -> figure and the dyes it wears. `classic` is the figure's counterpart on the pixel-art sheet, which
// stands in for it in Classic mode; `grain` is the number of pixels per side in Hybrid mode (68 unless given).
export const CAST = {
  tala: { figure: 'tala' },
  kaelen: { figure: 'kaelen' },
  astrid: { figure: 'astrid' },
  lucian: { figure: 'lucian' },
  corvus: { figure: 'corvus' },
  elowen: { figure: 'elowen' },
  alaric: { figure: 'alaric' },
  soldier: { figure: 'soldier', classic: 'pikeman', grain: 62 },
  enemy_archer: { figure: 'ranger', classic: 'bowman', grain: 62, dyes: [imperialGreens] },
  enemy_mage: { figure: 'arcanist', classic: 'hooded_sage', grain: 62, dyes: [imperialIndigos] },

  lion_knight: { figure: 'lion_knight', classic: 'classic_knight' },
  arcanist: { figure: 'arcanist' },
  ranger: { figure: 'ranger', classic: 'bowman' },
  sorceress: { figure: 'sorceress' },
  huntress: { figure: 'huntress' },
  halberdier: { figure: 'halberdier' },
  hooded_sage: { figure: 'hooded_sage', classic: 'hooded_sage' },
  pikeman: { figure: 'pikeman', classic: 'pikeman' },

  drowned_queen: { figure: 'sorceress' },
  sky_queen: { figure: 'sorceress' },
  curator: { figure: 'sorceress' },
  drowned_guard: { figure: 'knight' },
  mist_arcanist: { figure: 'arcanist' },
  archivist: { figure: 'arcanist' },
  poacher: { figure: 'ranger', classic: 'bowman' },
  fisher: { figure: 'ranger', classic: 'bowman' },
  first_falconer: { figure: 'ranger' },
  smuggler: { figure: 'huntress' },
  storm_halberdier: { figure: 'halberdier' },
  elder: { figure: 'hooded_sage', classic: 'hooded_sage' },
  merchant: { figure: 'hooded_sage', classic: 'hooded_sage' },
  reaver: { figure: 'pikeman', classic: 'pikeman' },
  smith: { figure: 'pikeman', classic: 'pikeman' },
};
