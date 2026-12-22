// The story chapters, the three landmark bounties and the maps they are fought on.
// The maps of the contracts and of Chapter IV live in battleMaps.js.

import { BATTLE_MAPS } from './battleMaps.js';

// Map cell legend:
// h = elevation (0 = water/riverbed, 1..4 = walkable land tiers, -1 = sky void)
// t = 'grass' | 'stone' | 'bridge' | 'wood' | 'water' | 'void' | 'shrine' (shrine heals +8 HP/turn!)
// stair = 'n' | 's' | 'e' | 'w' (direction stairs ascend)

const MAP_BRIDGE_RUINS = {
  id: 'bridge_ruins',
  w: 10,
  d: 8,
  theme: 'highland',
  defaultLighting: 'day',
  props: {
    twinArch: { gx: 0, gz: 4.5, h: 2 },
    bridgeArch: { gx: 4.5, gz: 3, h: 2, span: 2 },
    trees: [
      { gx: 2, gz: 0, h: 3, ox: -0.24, oz: -0.22, s: 1.05 },
      { gx: 9, gz: 2, h: 2, ox: 0.2, oz: -0.18, s: 0.88 },
    ],
    braziers: [
      { gx: 5, gz: 4, h: 2, ox: 0.36, oz: 0.34 },
      { gx: 6, gz: 0, h: 4, ox: -0.32, oz: -0.22 },
    ],
    banners: [
      { gx: 3, gz: 0, h: 3, ox: -0.32, oz: -0.3 },
      { gx: 7, gz: 0, h: 4, ox: 0.24, oz: -0.34 },
    ],
    walls: [
      [4, 0, 4, 0, -0.41, 0.98, 1.05, 0.22],
      [5, 0, 4, -0.22, -0.41, 0.52, 0.62, 0.22],
      [6, 0, 4, 0.12, -0.41, 0.72, 1.15, 0.22],
      [7, 0, 4, 0.41, 0, 0.22, 0.85, 0.94],
      [8, 1, 3, 0.41, 0.05, 0.22, 0.68, 0.85],
      [7, 4, 1, 0, 0.4, 0.84, 0.36, 0.2],
      [1, 5, 2, -0.41, 0.12, 0.2, 0.34, 0.64],
    ],
    waterfalls: [
      { gx: 0.5, gz: 3, height: 0.65, y: 0.36, edge: false },
      { gx: 9.5, gz: 3, height: 3.8, y: -1.72, edge: true },
    ],
    obelisk: null,
  },
  cells: [
    // z = 0
    [
      { h: -1, t: 'void' }, { h: -1, t: 'void' }, { h: 3, t: 'grass' }, { h: 3, t: 'stone' },
      { h: 4, t: 'stone' }, { h: 4, t: 'stone' }, { h: 4, t: 'stone' }, { h: 4, t: 'stone' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
    // z = 1
    [
      { h: -1, t: 'void' }, { h: 3, t: 'grass' }, { h: 3, t: 'grass' }, { h: 3, t: 'stone' },
      { h: 3, t: 'stone', stair: 'n' }, { h: 4, t: 'stone' }, { h: 4, t: 'stone' }, { h: 3, t: 'wood' },
      { h: 3, t: 'stone' }, { h: -1, t: 'void' },
    ],
    // z = 2
    [
      { h: -1, t: 'void' }, { h: 2, t: 'grass' }, { h: 2, t: 'grass' }, { h: 2, t: 'stone' },
      { h: 2, t: 'stone', stair: 'n' }, { h: 3, t: 'stone' }, { h: 3, t: 'stone' }, { h: 3, t: 'stone' },
      { h: 3, t: 'stone' }, { h: 2, t: 'grass' },
    ],
    // z = 3 (river gorge + stone arch bridge + stepping ford)
    [
      { h: 1, t: 'water' }, { h: 0, t: 'water' }, { h: 1, t: 'stone', ford: true }, { h: 0, t: 'water' },
      { h: 2, t: 'bridge' }, { h: 2, t: 'bridge' }, { h: 0, t: 'water' }, { h: 0, t: 'water' },
      { h: 0, t: 'water' }, { h: 0, t: 'water' },
    ],
    // z = 4
    [
      { h: 2, t: 'grass', blocked: true }, { h: 2, t: 'grass' }, { h: 2, t: 'grass' }, { h: 2, t: 'stone' },
      { h: 2, t: 'stone' }, { h: 2, t: 'stone' }, { h: 1, t: 'grass' }, { h: 1, t: 'shrine' },
      { h: 1, t: 'grass' }, { h: -1, t: 'void' },
    ],
    // z = 5
    [
      { h: 2, t: 'grass', blocked: true }, { h: 2, t: 'stone' }, { h: 2, t: 'shrine' }, { h: 2, t: 'stone' },
      { h: 1, t: 'stone', stair: 'n' }, { h: 1, t: 'stone', stair: 'n' }, { h: 1, t: 'grass' }, { h: 1, t: 'grass' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
    // z = 6
    [
      { h: -1, t: 'void' }, { h: 1, t: 'grass' }, { h: 1, t: 'grass' }, { h: 1, t: 'stone' },
      { h: 1, t: 'stone' }, { h: 1, t: 'grass' }, { h: 1, t: 'grass' }, { h: -1, t: 'void' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
    // z = 7
    [
      { h: -1, t: 'void' }, { h: -1, t: 'void' }, { h: 1, t: 'grass' }, { h: 1, t: 'grass' },
      { h: 1, t: 'stone' }, { h: 1, t: 'grass' }, { h: -1, t: 'void' }, { h: -1, t: 'void' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
  ],
};

// Chapter 2: Golden-Hour Weeping Watchtower Gorge (twin crossings + glowing Sky-Anchor crystal obelisk!)
const MAP_WATCHTOWER_GORGE = {
  id: 'watchtower_gorge',
  w: 10,
  d: 8,
  theme: 'canyon',
  defaultLighting: 'golden',
  props: {
    twinArch: null,
    bridgeArch: { gx: 6, gz: 4, h: 2, span: 1 },
    trees: [
      { gx: 1, gz: 6, h: 2, ox: -0.26, oz: 0.25, s: 1.0 },
      { gx: 8, gz: 1, h: 4, ox: 0.24, oz: -0.24, s: 0.95 },
      { gx: 2, gz: 0, h: 3, ox: -0.2, oz: -0.2, s: 1.1 },
    ],
    braziers: [
      { gx: 2, gz: 3, h: 2, ox: -0.32, oz: 0.32 },
      { gx: 7, gz: 2, h: 3, ox: 0.34, oz: -0.32 },
      { gx: 5, gz: 0, h: 4, ox: 0.34, oz: -0.34 },
    ],
    banners: [
      { gx: 4, gz: 0, h: 4, ox: -0.3, oz: -0.3 },
      { gx: 8, gz: 2, h: 3, ox: 0.34, oz: 0.28 },
    ],
    walls: [
      [3, 0, 4, 0, -0.4, 0.96, 1.15, 0.22],
      [4, 0, 4, 0, -0.4, 0.96, 0.85, 0.22],
      [6, 0, 4, 0, -0.4, 0.96, 1.15, 0.22],
      [8, 1, 4, 0.4, 0, 0.22, 0.9, 0.9],
      [1, 5, 2, -0.4, 0, 0.22, 0.45, 0.8],
    ],
    waterfalls: [
      { gx: 0.5, gz: 4, height: 0.8, y: 0.4, edge: false },
      { gx: 9.5, gz: 4, height: 3.9, y: -1.75, edge: true },
    ],
    obelisk: { gx: 5, gz: 0, h: 4 },
  },
  cells: [
    // z = 0 (Watchtower Summit & Glowing Sky-Anchor Obelisk!)
    [
      { h: -1, t: 'void' }, { h: -1, t: 'void' }, { h: 3, t: 'grass' }, { h: 4, t: 'stone' },
      { h: 4, t: 'stone' }, { h: 4, t: 'shrine', blocked: true }, { h: 4, t: 'stone' }, { h: 4, t: 'stone' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
    // z = 1
    [
      { h: -1, t: 'void' }, { h: 3, t: 'grass' }, { h: 3, t: 'stone' }, { h: 3, t: 'stone', stair: 'n' },
      { h: 3, t: 'stone', stair: 'n' }, { h: 4, t: 'stone' }, { h: 4, t: 'stone' }, { h: 3, t: 'stone' },
      { h: 4, t: 'stone' }, { h: -1, t: 'void' },
    ],
    // z = 2
    [
      { h: -1, t: 'void' }, { h: 2, t: 'grass' }, { h: 3, t: 'stone' }, { h: 3, t: 'stone' },
      { h: 3, t: 'shrine' }, { h: 3, t: 'stone' }, { h: 3, t: 'stone' }, { h: 3, t: 'stone' },
      { h: 3, t: 'stone' }, { h: -1, t: 'void' },
    ],
    // z = 3 (upper canyon rim overlooking river)
    [
      { h: -1, t: 'void' }, { h: 2, t: 'grass' }, { h: 2, t: 'stone' }, { h: 2, t: 'stone', stair: 'n' },
      { h: 2, t: 'stone' }, { h: 2, t: 'stone' }, { h: 2, t: 'stone', stair: 'n' }, { h: 2, t: 'stone' },
      { h: 2, t: 'grass' }, { h: -1, t: 'void' },
    ],
    // z = 4 (deep rushing gorge with wooden plank bridge on left & stone bridge on right!)
    [
      { h: 1, t: 'water' }, { h: 0, t: 'water' }, { h: 2, t: 'wood' }, { h: 0, t: 'water' },
      { h: 0, t: 'water' }, { h: 0, t: 'water' }, { h: 2, t: 'bridge' }, { h: 0, t: 'water' },
      { h: 0, t: 'water' }, { h: 0, t: 'water' },
    ],
    // z = 5 (lower hero ridge)
    [
      { h: -1, t: 'void' }, { h: 2, t: 'grass' }, { h: 2, t: 'stone' }, { h: 2, t: 'stone' },
      { h: 1, t: 'grass' }, { h: 1, t: 'stone' }, { h: 2, t: 'stone' }, { h: 2, t: 'stone' },
      { h: 1, t: 'grass' }, { h: -1, t: 'void' },
    ],
    // z = 6
    [
      { h: -1, t: 'void' }, { h: 2, t: 'grass' }, { h: 2, t: 'grass' }, { h: 1, t: 'stone' },
      { h: 1, t: 'shrine' }, { h: 1, t: 'stone' }, { h: 1, t: 'stone', stair: 'n' }, { h: 1, t: 'grass' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
    // z = 7
    [
      { h: -1, t: 'void' }, { h: -1, t: 'void' }, { h: 1, t: 'grass' }, { h: 1, t: 'stone' },
      { h: 1, t: 'stone' }, { h: 1, t: 'grass' }, { h: 1, t: 'grass' }, { h: -1, t: 'void' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
  ],
};

// Chapter 3: Dawn Citadel of the Sun-Crowned (Monumental Grand Staircase & Throne Terrace!)
const MAP_CROWN_CITADEL = {
  id: 'crown_citadel',
  w: 10,
  d: 8,
  theme: 'observatory',
  defaultLighting: 'dawn',
  props: {
    twinArch: { gx: 0, gz: 4.5, h: 2 },
    bridgeArch: null,
    trees: [
      { gx: 1, gz: 1, h: 3, ox: -0.25, oz: -0.22, s: 1.0 },
      { gx: 8, gz: 1, h: 3, ox: 0.25, oz: -0.22, s: 1.0 },
    ],
    braziers: [
      { gx: 3, gz: 4, h: 2, ox: -0.34, oz: 0.34 },
      { gx: 6, gz: 4, h: 2, ox: 0.34, oz: 0.34 },
      { gx: 3, gz: 0, h: 4, ox: -0.32, oz: -0.25 },
      { gx: 6, gz: 0, h: 4, ox: 0.32, oz: -0.25 },
    ],
    banners: [
      { gx: 3, gz: 0, h: 4, ox: 0.1, oz: -0.35 },
      { gx: 6, gz: 0, h: 4, ox: -0.1, oz: -0.35 },
    ],
    walls: [
      [3, 0, 4, 0, -0.42, 0.96, 1.25, 0.22],
      [4, 0, 4, 0, -0.42, 0.96, 1.4, 0.22],
      [5, 0, 4, 0, -0.42, 0.96, 1.4, 0.22],
      [6, 0, 4, 0, -0.42, 0.96, 1.25, 0.22],
      [1, 2, 3, -0.4, 0, 0.22, 0.72, 0.88],
      [8, 2, 3, 0.4, 0, 0.22, 0.72, 0.88],
    ],
    waterfalls: [
      { gx: 9.5, gz: 3, height: 3.9, y: -1.7, edge: true },
    ],
    obelisk: { gx: 4.5, gz: 0, h: 4, oz: -0.46 },
  },
  cells: [
    // z = 0 (Alaric's Sun-Crowned Throne Terrace)
    [
      { h: -1, t: 'void' }, { h: -1, t: 'void' }, { h: 3, t: 'stone' }, { h: 4, t: 'stone' },
      { h: 4, t: 'stone' }, { h: 4, t: 'stone' }, { h: 4, t: 'stone' }, { h: 3, t: 'stone' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
    // z = 1 (Upper Sanctum Platform)
    [
      { h: -1, t: 'void' }, { h: 3, t: 'grass' }, { h: 3, t: 'stone' }, { h: 4, t: 'stone' },
      { h: 4, t: 'shrine' }, { h: 4, t: 'stone' }, { h: 4, t: 'stone' }, { h: 3, t: 'stone' },
      { h: 3, t: 'grass' }, { h: -1, t: 'void' },
    ],
    // z = 2 (Grand Upper Steps)
    [
      { h: -1, t: 'void' }, { h: 3, t: 'stone' }, { h: 3, t: 'stone' }, { h: 3, t: 'stone', stair: 'n' },
      { h: 3, t: 'stone', stair: 'n' }, { h: 3, t: 'stone', stair: 'n' }, { h: 3, t: 'stone', stair: 'n' }, { h: 3, t: 'stone' },
      { h: 3, t: 'stone' }, { h: -1, t: 'void' },
    ],
    // z = 3 (Middle Citadel Promenade & Side Cascade)
    [
      { h: -1, t: 'void' }, { h: 2, t: 'stone' }, { h: 2, t: 'stone', stair: 'n' }, { h: 3, t: 'stone' },
      { h: 3, t: 'stone' }, { h: 3, t: 'stone' }, { h: 3, t: 'stone' }, { h: 2, t: 'stone', stair: 'n' },
      { h: 0, t: 'water' }, { h: 0, t: 'water' },
    ],
    // z = 4 (Mid-Tier Bastions & Grand Approach)
    [
      { h: 2, t: 'grass', blocked: true }, { h: 2, t: 'stone' }, { h: 2, t: 'shrine' }, { h: 2, t: 'stone', stair: 'n' },
      { h: 2, t: 'stone', stair: 'n' }, { h: 2, t: 'stone', stair: 'n' }, { h: 2, t: 'stone', stair: 'n' }, { h: 2, t: 'shrine' },
      { h: 2, t: 'stone' }, { h: -1, t: 'void' },
    ],
    // z = 5 (Lower Courtyard)
    [
      { h: 2, t: 'grass', blocked: true }, { h: 2, t: 'stone' }, { h: 2, t: 'stone' }, { h: 2, t: 'stone' },
      { h: 2, t: 'stone' }, { h: 2, t: 'stone' }, { h: 2, t: 'stone' }, { h: 2, t: 'stone' },
      { h: 1, t: 'grass' }, { h: -1, t: 'void' },
    ],
    // z = 6 (Hero Deployment Landing)
    [
      { h: -1, t: 'void' }, { h: 1, t: 'grass' }, { h: 1, t: 'stone', stair: 'n' }, { h: 1, t: 'stone', stair: 'n' },
      { h: 1, t: 'stone', stair: 'n' }, { h: 1, t: 'stone', stair: 'n' }, { h: 1, t: 'stone', stair: 'n' }, { h: 1, t: 'grass' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
    // z = 7
    [
      { h: -1, t: 'void' }, { h: -1, t: 'void' }, { h: 1, t: 'grass' }, { h: 1, t: 'stone' },
      { h: 1, t: 'stone' }, { h: 1, t: 'stone' }, { h: 1, t: 'grass' }, { h: -1, t: 'void' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
  ],
};

// =========================================================================
// BOUNTY & POST-GAME 3D DIORAMA MAPS (Chapters 4, 5, 6!)
// =========================================================================

// Bounty I (Port Solis): Corsair's Cove Docks — Twin Timber Piers over Sunset Water!
const MAP_CORSAIR_DOCKS = {
  id: 'corsair_docks',
  w: 10,
  d: 8,
  theme: 'harbor',
  defaultLighting: 'golden',
  props: {
    twinArch: null,
    bridgeArch: null,
    trees: [
      { gx: 1, gz: 0, h: 3, ox: -0.22, oz: -0.22, s: 0.95 },
      { gx: 8, gz: 6, h: 2, ox: 0.24, oz: 0.2, s: 0.92 },
    ],
    braziers: [
      { gx: 2, gz: 2, h: 2, ox: -0.34, oz: -0.28 },
      { gx: 7, gz: 2, h: 2, ox: 0.34, oz: -0.28 },
      { gx: 4, gz: 0, h: 3, ox: 0.32, oz: -0.3 },
    ],
    banners: [
      { gx: 3, gz: 0, h: 3, ox: -0.28, oz: -0.3 },
      { gx: 6, gz: 0, h: 3, ox: 0.28, oz: -0.3 },
    ],
    walls: [
      [3, 0, 3, 0, -0.4, 0.96, 1.0, 0.22],
      [5, 0, 3, 0, -0.4, 0.96, 1.0, 0.22],
      [6, 0, 3, 0, -0.4, 0.96, 0.72, 0.22],
    ],
    waterfalls: [
      { gx: 9.5, gz: 4, height: 3.9, y: -1.72, edge: true },
    ],
    obelisk: null,
  },
  cells: [
    // z = 0 (Privateer Dock Bastion)
    [
      { h: -1, t: 'void' }, { h: 3, t: 'grass' }, { h: 3, t: 'stone' }, { h: 3, t: 'stone' },
      { h: 3, t: 'shrine' }, { h: 3, t: 'stone' }, { h: 3, t: 'stone' }, { h: 2, t: 'stone' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
    // z = 1
    [
      { h: -1, t: 'void' }, { h: 2, t: 'stone' }, { h: 2, t: 'stone', stair: 'n' }, { h: 2, t: 'stone' },
      { h: 2, t: 'stone', stair: 'n' }, { h: 2, t: 'stone' }, { h: 2, t: 'stone', stair: 'n' }, { h: 2, t: 'stone' },
      { h: 2, t: 'grass' }, { h: -1, t: 'void' },
    ],
    // z = 2 (Upper Timber Quay)
    [
      { h: -1, t: 'void' }, { h: 2, t: 'wood' }, { h: 2, t: 'wood' }, { h: 2, t: 'wood' },
      { h: 2, t: 'stone' }, { h: 2, t: 'stone' }, { h: 2, t: 'wood' }, { h: 2, t: 'wood' },
      { h: 2, t: 'wood' }, { h: -1, t: 'void' },
    ],
    // z = 3 (Twin Pier Crossings Over Harbor Channel!)
    [
      { h: 0, t: 'water' }, { h: 0, t: 'water' }, { h: 2, t: 'wood' }, { h: 2, t: 'wood' },
      { h: 0, t: 'water' }, { h: 0, t: 'water' }, { h: 2, t: 'wood' }, { h: 2, t: 'wood' },
      { h: 0, t: 'water' }, { h: 0, t: 'water' },
    ],
    // z = 4 (Lower Harbor Channel & Timber Piers)
    [
      { h: 0, t: 'water' }, { h: 0, t: 'water' }, { h: 2, t: 'wood' }, { h: 0, t: 'water' },
      { h: 1, t: 'stone', ford: true }, { h: 0, t: 'water' }, { h: 2, t: 'wood' }, { h: 0, t: 'water' },
      { h: 0, t: 'water' }, { h: 0, t: 'water' },
    ],
    // z = 5 (Hero Dockside Landing)
    [
      { h: -1, t: 'void' }, { h: 2, t: 'wood' }, { h: 2, t: 'wood' }, { h: 2, t: 'stone' },
      { h: 2, t: 'stone' }, { h: 2, t: 'stone' }, { h: 2, t: 'wood' }, { h: 2, t: 'wood' },
      { h: 2, t: 'grass' }, { h: -1, t: 'void' },
    ],
    // z = 6
    [
      { h: -1, t: 'void' }, { h: 1, t: 'grass' }, { h: 1, t: 'stone', stair: 'n' }, { h: 2, t: 'shrine' },
      { h: 2, t: 'stone' }, { h: 2, t: 'stone' }, { h: 1, t: 'stone', stair: 'n' }, { h: 2, t: 'grass' },
      { h: 2, t: 'grass' }, { h: -1, t: 'void' },
    ],
    // z = 7
    [
      { h: -1, t: 'void' }, { h: -1, t: 'void' }, { h: 1, t: 'grass' }, { h: 1, t: 'stone' },
      { h: 1, t: 'stone' }, { h: 1, t: 'stone' }, { h: 1, t: 'grass' }, { h: -1, t: 'void' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
  ],
};

// Bounty II (Watchtower): Ashen Ridge Hunt — Elevated Dual-Shrine Canyon Bastion!
const MAP_ASHEN_RIDGE = {
  id: 'ashen_ridge',
  w: 10,
  d: 8,
  theme: 'canyon',
  defaultLighting: 'golden',
  props: {
    twinArch: { gx: 0, gz: 4.5, h: 2 },
    bridgeArch: null,
    trees: [
      { gx: 8, gz: 1, h: 3, ox: 0.24, oz: -0.22, s: 0.95 },
    ],
    braziers: [
      { gx: 2, gz: 4, h: 2, ox: -0.34, oz: 0.32 },
      { gx: 7, gz: 4, h: 2, ox: 0.34, oz: 0.32 },
      { gx: 4, gz: 1, h: 4, ox: -0.34, oz: -0.32 },
      { gx: 5, gz: 1, h: 4, ox: 0.34, oz: -0.32 },
    ],
    banners: [
      { gx: 3, gz: 0, h: 4, ox: -0.25, oz: -0.34 },
      { gx: 6, gz: 0, h: 4, ox: 0.25, oz: -0.34 },
    ],
    walls: [
      [3, 0, 4, 0, -0.4, 0.96, 1.2, 0.22],
      [4, 0, 4, 0, -0.4, 0.96, 1.2, 0.22],
      [5, 0, 4, 0, -0.4, 0.96, 1.2, 0.22],
      [6, 0, 4, 0, -0.4, 0.96, 1.2, 0.22],
    ],
    waterfalls: [
      { gx: 9.5, gz: 3, height: 3.8, y: -1.7, edge: true },
    ],
    obelisk: { gx: 4.5, gz: 0, h: 4, oz: -0.46 },
  },
  cells: [
    // z = 0
    [
      { h: -1, t: 'void' }, { h: -1, t: 'void' }, { h: 3, t: 'stone' }, { h: 4, t: 'stone' },
      { h: 4, t: 'stone' }, { h: 4, t: 'stone' }, { h: 4, t: 'stone' }, { h: 3, t: 'stone' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
    // z = 1
    [
      { h: -1, t: 'void' }, { h: 3, t: 'stone' }, { h: 3, t: 'stone' }, { h: 4, t: 'stone' },
      { h: 4, t: 'shrine' }, { h: 4, t: 'stone' }, { h: 4, t: 'stone' }, { h: 3, t: 'stone' },
      { h: 3, t: 'grass' }, { h: -1, t: 'void' },
    ],
    // z = 2
    [
      { h: -1, t: 'void' }, { h: 2, t: 'stone' }, { h: 3, t: 'stone' }, { h: 3, t: 'stone', stair: 'n' },
      { h: 3, t: 'stone', stair: 'n' }, { h: 3, t: 'stone', stair: 'n' }, { h: 3, t: 'stone', stair: 'n' }, { h: 3, t: 'stone' },
      { h: 2, t: 'stone' }, { h: -1, t: 'void' },
    ],
    // z = 3
    [
      { h: -1, t: 'void' }, { h: 2, t: 'stone' }, { h: 2, t: 'stone', stair: 'n' }, { h: 3, t: 'stone' },
      { h: 2, t: 'stone' }, { h: 2, t: 'stone' }, { h: 3, t: 'stone' }, { h: 2, t: 'stone', stair: 'n' },
      { h: 0, t: 'water' }, { h: 0, t: 'water' },
    ],
    // z = 4 (Twin Flanking Sanctuary Shrines!)
    [
      { h: 2, t: 'grass', blocked: true }, { h: 2, t: 'stone' }, { h: 2, t: 'shrine' }, { h: 2, t: 'stone' },
      { h: 2, t: 'stone', stair: 'n' }, { h: 2, t: 'stone', stair: 'n' }, { h: 2, t: 'stone' }, { h: 2, t: 'shrine' },
      { h: 2, t: 'stone' }, { h: -1, t: 'void' },
    ],
    // z = 5
    [
      { h: 2, t: 'grass', blocked: true }, { h: 2, t: 'stone' }, { h: 2, t: 'stone' }, { h: 2, t: 'stone' },
      { h: 1, t: 'stone', stair: 'n' }, { h: 1, t: 'stone', stair: 'n' }, { h: 2, t: 'stone' }, { h: 2, t: 'stone' },
      { h: 1, t: 'grass' }, { h: -1, t: 'void' },
    ],
    // z = 6
    [
      { h: -1, t: 'void' }, { h: 1, t: 'grass' }, { h: 1, t: 'stone' }, { h: 1, t: 'stone' },
      { h: 1, t: 'stone' }, { h: 1, t: 'stone' }, { h: 1, t: 'stone' }, { h: 1, t: 'grass' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
    // z = 7
    [
      { h: -1, t: 'void' }, { h: -1, t: 'void' }, { h: 1, t: 'grass' }, { h: 1, t: 'stone' },
      { h: 1, t: 'stone' }, { h: 1, t: 'stone' }, { h: 1, t: 'grass' }, { h: -1, t: 'void' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
  ],
};

// Mythic Post-Game Boss Diorama (Mist-Hollow): Sanctum of the First Falconer!
const MAP_MIST_SANCTUM = {
  id: 'mist_sanctum',
  w: 10,
  d: 8,
  theme: 'mist',
  defaultLighting: 'dawn',
  props: {
    twinArch: { gx: 0, gz: 4.5, h: 2 },
    bridgeArch: { gx: 4.5, gz: 3, h: 2, span: 2 },
    trees: [
      { gx: 2, gz: 0, h: 4, ox: -0.22, oz: -0.22, s: 1.08 },
      { gx: 7, gz: 0, h: 4, ox: 0.22, oz: -0.22, s: 1.08 },
      { gx: 1, gz: 6, h: 1, ox: -0.2, oz: 0.2, s: 0.9 },
    ],
    braziers: [
      { gx: 3, gz: 1, h: 4, ox: -0.34, oz: -0.28 },
      { gx: 6, gz: 1, h: 4, ox: 0.34, oz: -0.28 },
      { gx: 3, gz: 5, h: 2, ox: -0.34, oz: 0.32 },
      { gx: 6, gz: 5, h: 2, ox: 0.34, oz: 0.32 },
    ],
    banners: [
      { gx: 3, gz: 0, h: 4, ox: -0.2, oz: -0.35 },
      { gx: 6, gz: 0, h: 4, ox: 0.2, oz: -0.35 },
    ],
    walls: [
      [3, 0, 4, 0, -0.42, 0.96, 1.3, 0.22],
      [4, 0, 4, 0, -0.42, 0.96, 1.45, 0.22],
      [5, 0, 4, 0, -0.42, 0.96, 1.45, 0.22],
      [6, 0, 4, 0, -0.42, 0.96, 1.3, 0.22],
    ],
    waterfalls: [
      { gx: 0.5, gz: 3, height: 0.75, y: 0.38, edge: false },
      { gx: 9.5, gz: 3, height: 4.0, y: -1.75, edge: true },
    ],
    obelisk: { gx: 4.5, gz: 0, h: 4, oz: -0.46 },
  },
  cells: [
    // z = 0 (Altar of the First Falconer)
    [
      { h: -1, t: 'void' }, { h: -1, t: 'void' }, { h: 4, t: 'grass' }, { h: 4, t: 'stone' },
      { h: 4, t: 'shrine' }, { h: 4, t: 'shrine' }, { h: 4, t: 'stone' }, { h: 4, t: 'grass' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
    // z = 1
    [
      { h: -1, t: 'void' }, { h: 3, t: 'grass' }, { h: 3, t: 'stone', stair: 'n' }, { h: 4, t: 'stone' },
      { h: 4, t: 'stone' }, { h: 4, t: 'stone' }, { h: 4, t: 'stone' }, { h: 3, t: 'stone', stair: 'n' },
      { h: 3, t: 'grass' }, { h: -1, t: 'void' },
    ],
    // z = 2 (Sacred Upper Crossing)
    [
      { h: -1, t: 'void' }, { h: 2, t: 'grass' }, { h: 3, t: 'stone' }, { h: 3, t: 'stone', stair: 'n' },
      { h: 3, t: 'stone', stair: 'n' }, { h: 3, t: 'stone', stair: 'n' }, { h: 3, t: 'stone', stair: 'n' }, { h: 3, t: 'stone' },
      { h: 2, t: 'grass' }, { h: -1, t: 'void' },
    ],
    // z = 3 (Mist Cascade & Twin Crossings)
    [
      { h: 1, t: 'water' }, { h: 0, t: 'water' }, { h: 2, t: 'wood' }, { h: 0, t: 'water' },
      { h: 2, t: 'bridge' }, { h: 2, t: 'bridge' }, { h: 0, t: 'water' }, { h: 2, t: 'wood' },
      { h: 0, t: 'water' }, { h: 0, t: 'water' },
    ],
    // z = 4 (Lower Shrine Courtyard)
    [
      { h: 2, t: 'grass', blocked: true }, { h: 2, t: 'stone' }, { h: 2, t: 'shrine' }, { h: 2, t: 'stone' },
      { h: 2, t: 'stone' }, { h: 2, t: 'stone' }, { h: 2, t: 'stone' }, { h: 2, t: 'shrine' },
      { h: 2, t: 'stone' }, { h: -1, t: 'void' },
    ],
    // z = 5
    [
      { h: 2, t: 'grass', blocked: true }, { h: 2, t: 'stone' }, { h: 2, t: 'stone' }, { h: 2, t: 'stone' },
      { h: 2, t: 'stone' }, { h: 2, t: 'stone' }, { h: 2, t: 'stone' }, { h: 2, t: 'stone' },
      { h: 1, t: 'grass' }, { h: -1, t: 'void' },
    ],
    // z = 6
    [
      { h: -1, t: 'void' }, { h: 1, t: 'grass' }, { h: 1, t: 'stone', stair: 'n' }, { h: 1, t: 'stone', stair: 'n' },
      { h: 1, t: 'stone', stair: 'n' }, { h: 1, t: 'stone', stair: 'n' }, { h: 1, t: 'stone', stair: 'n' }, { h: 1, t: 'grass' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
    // z = 7
    [
      { h: -1, t: 'void' }, { h: -1, t: 'void' }, { h: 1, t: 'grass' }, { h: 1, t: 'stone' },
      { h: 1, t: 'stone' }, { h: 1, t: 'stone' }, { h: 1, t: 'grass' }, { h: -1, t: 'void' },
      { h: -1, t: 'void' }, { h: -1, t: 'void' },
    ],
  ],
};

export const CHAPTERS = [
  {
    id: 1,
    code: 'CHAPTER I',
    title: 'Bridge of the Sunken Anchor',
    subtitle: 'Banaue Aerie Borderlands',
    summary:
      'Imperial troops blockade the borderland arch bridge to strip Banaue Aerie of its Sky-Anchor. Tala and Kaelen move to break the line—just as Knight-Captain Astrid refuses her orders and turns her blade against the Crown.',
    objective: 'Defeat Captain Varo and the Imperial Bridge Garrison',
    maxParty: 4,
    recommendedLevel: 1,
    map: MAP_BRIDGE_RUINS,
    unlocksOnStart: ['tala', 'kaelen', 'astrid'],
    newlyRecruited: [
      { id: 'astrid', note: 'Defected from the Imperial Guard to defend the borderland villages.' },
    ],
    heroSpawns: [
      { id: 'tala', gx: 3, gz: 5 },
      { id: 'kaelen', gx: 4, gz: 6 },
      { id: 'astrid', gx: 4, gz: 4 },
      { id: 'vaan', gx: 2, gz: 5 },
    ],
    enemies: [
      { archetype: 'crimson_lancer', gx: 5, gz: 2, level: 1 },
      { archetype: 'crimson_lancer', gx: 7, gz: 2, level: 1 },
      { archetype: 'imperial_archer', gx: 6, gz: 1, level: 1 },
      { archetype: 'imperial_captain', gx: 5, gz: 0, level: 2 },
    ],
    introDialogue: [
      {
        speaker: 'Captain Varo',
        title: 'Imperial Bridge Garrison',
        spriteKey: 'captain_varo',
        side: 'right',
        line: 'By order of Prince Alaric, this isle’s Sky-Anchor is forfeit! Burn the crossing if the locals resist.',
      },
      {
        speaker: 'Astrid',
        title: 'Rose-Crest Paladin',
        spriteKey: 'astrid',
        side: 'left',
        line: 'I swore to shield the realm, Varo—not starve it into submission. My blade stands with the aerie.',
      },
      {
        speaker: 'Tala',
        title: 'Sky-Falconer · Star-Blade',
        spriteKey: 'tala',
        side: 'left',
        line: 'Hold the arch, Astrid! Haribon and I will mark their archers on the high steps—Kaelen, flank right!',
      },
      {
        speaker: 'Kaelen Vance',
        title: 'Sky-Corsair · Trigger-Blade',
        spriteKey: 'kaelen',
        side: 'left',
        line: 'Relax, boss—I’ve been itching to test this trigger-saber on imperial plate all morning.',
      },
    ],
    victoryDialogue: [
      {
        speaker: 'Astrid',
        title: 'Rose-Crest Paladin',
        spriteKey: 'astrid',
        side: 'left',
        line: 'The bridge is ours. But Varo wasn’t acting alone—Alaric is draining every outer Sky-Anchor to fortify the Crown Citadel.',
      },
      {
        speaker: 'Tala',
        title: 'Sky-Falconer · Star-Blade',
        spriteKey: 'tala',
        side: 'left',
        line: 'If the border anchors fail, Banaue plunges into the sea. We march to the Weeping Watchtower before dusk.',
      },
    ],
    rewards: {
      gold: 190,
      shards: 1,
      rep: 50,
      items: ['iron_kampilan', 'aegis_signet'],
      card: 'captain_varo',
    },
  },
  {
    id: 2,
    isUnlocked: (camp) => camp.completedChapters.includes(1),
    code: 'CHAPTER II',
    title: 'The Weeping Watchtower',
    subtitle: 'Shattered Gorge Outpost · Dusk',
    summary:
      'At the golden-hour gorge of the Weeping Watchtower, Inquisitor Malrik is siphoning power from a cracked Sky-Anchor obelisk. Answering Tala’s signal flare, the exiled Dragoon Lucian and frontline White Mage Elowen rally to your banner.',
    objective: 'Defeat Warden Malrik and his siege force to secure the Sky-Anchor',
    maxParty: 5,
    recommendedLevel: 3,
    map: MAP_WATCHTOWER_GORGE,
    unlocksOnStart: ['tala', 'kaelen', 'astrid', 'lucian', 'elowen'],
    newlyRecruited: [
      { id: 'lucian', note: 'Exiled Sky-Dragoon who leaps gorges to pierce heavy imperial armor.' },
      { id: 'elowen', note: 'Sanctuary White Mage keeping the frontline alive with lantern light.' },
    ],
    heroSpawns: [
      { id: 'tala', gx: 3, gz: 5 },
      { id: 'kaelen', gx: 6, gz: 6 },
      { id: 'astrid', gx: 6, gz: 5 },
      { id: 'lucian', gx: 2, gz: 5 },
      { id: 'elowen', gx: 4, gz: 6 },
      { id: 'vaan', gx: 5, gz: 6 },
    ],
    enemies: [
      { archetype: 'crimson_lancer', gx: 2, gz: 3, level: 4 },
      { archetype: 'storm_halberdier', gx: 6, gz: 3, level: 4 },
      { archetype: 'imperial_archer', gx: 3, gz: 1, level: 4 },
      { archetype: 'imperial_mage', gx: 7, gz: 2, level: 4 },
      { archetype: 'synod_acolyte', gx: 4, gz: 1, level: 4 },
      { archetype: 'watchtower_warden', gx: 5, gz: 1, level: 5 },
    ],
    introDialogue: [
      {
        speaker: 'Warden Malrik',
        title: 'Anchor Inquisitor',
        spriteKey: 'warden_malrik',
        side: 'right',
        line: 'The outer islands are already dying! Better their crystal cores sustain the Capital than crumble for peasants.',
      },
      {
        speaker: 'Lucian',
        title: 'Rogue Sky-Dragoon',
        spriteKey: 'lucian',
        side: 'left',
        line: 'Still preaching Alaric’s gospel, Malrik? Let’s see how that heavy plate handles a dive from the ridge.',
      },
      {
        speaker: 'Elowen',
        title: 'Sanctuary White Mage',
        spriteKey: 'elowen',
        side: 'left',
        line: 'Keep close to my lantern if the fire mages strike—no one falls on this watchtower today.',
      },
      {
        speaker: 'Tala',
        title: 'Sky-Falconer · Star-Blade',
        spriteKey: 'tala',
        side: 'left',
        line: 'Split across both bridges! Lucian, take the western planks—Astrid and Kaelen, push the stone arch!',
      },
    ],
    victoryDialogue: [
      {
        speaker: 'Elowen',
        title: 'Sanctuary White Mage',
        spriteKey: 'elowen',
        side: 'left',
        line: 'The obelisk’s pulse is steadying—we reached it just in time.',
      },
      {
        speaker: 'Lucian',
        title: 'Rogue Sky-Dragoon',
        spriteKey: 'lucian',
        side: 'left',
        line: 'Not for long. Look north—the Crown Citadel’s beacons are lit. Prince Alaric himself is waiting at the summit.',
      },
    ],
    rewards: {
      gold: 290,
      shards: 2,
      rep: 50,
      items: ['dragon_talon_lance', 'sun_chalice_staff'],
      card: 'warden_malrik',
    },
  },
  {
    id: 3,
    isUnlocked: (camp) => camp.completedChapters.includes(2),
    code: 'CHAPTER III',
    title: 'Citadel of the Sun-Crowned',
    subtitle: 'Grand Spire of Aurelia · Dawn',
    summary:
      'At dawn, Tala’s company ascends the grand staircase of the Crown Citadel to confront Prince Alaric Aurelius. Out of the morning mist steps Corvus—Alaric’s former Observatory confidant—bringing forbidden flame to break the Sun-Crowned throne.',
    objective: 'Defeat Prince Alaric Aurelius and his Sovereign Guard',
    maxParty: 5,
    recommendedLevel: 5,
    map: MAP_CROWN_CITADEL,
    unlocksOnStart: ['tala', 'kaelen', 'astrid', 'lucian', 'elowen', 'corvus'],
    newlyRecruited: [
      { id: 'corvus', note: 'Exiled High Black Mage wielding scorched observatory flame & frost.' },
    ],
    heroSpawns: [
      { id: 'tala', gx: 4, gz: 6 },
      { id: 'astrid', gx: 5, gz: 5 },
      { id: 'corvus', gx: 5, gz: 6 },
      { id: 'elowen', gx: 3, gz: 6 },
      { id: 'lucian', gx: 2, gz: 6 },
      { id: 'kaelen', gx: 6, gz: 6 },
      { id: 'vaan', gx: 4, gz: 5 },
    ],
    enemies: [
      { archetype: 'crimson_lancer', gx: 3, gz: 3, level: 5 },
      { archetype: 'lion_templar', gx: 5, gz: 2, level: 6 },
      { archetype: 'imperial_archer', gx: 2, gz: 1, level: 5 },
      { archetype: 'imperial_mage', gx: 7, gz: 1, level: 5 },
      { archetype: 'synod_acolyte', gx: 6, gz: 1, level: 5 },
      { archetype: 'prince_alaric', gx: 5, gz: 0, level: 7 },
    ],
    introDialogue: [
      {
        speaker: 'Prince Alaric Aurelius',
        title: 'The Sun-Crowned Usurper',
        spriteKey: 'alaric',
        side: 'right',
        line: 'You came all this way for a dying sky, Tala. Only one united citadel can endure when the ancient anchors shatter.',
      },
      {
        speaker: 'Corvus',
        title: 'High Black Mage',
        spriteKey: 'corvus',
        side: 'left',
        line: 'You always did love half-truths, Alaric. The anchors aren’t dying—you’re bleeding them dry to crown yourself immortal.',
      },
      {
        speaker: 'Prince Alaric Aurelius',
        title: 'The Sun-Crowned Usurper',
        spriteKey: 'alaric',
        side: 'right',
        line: 'Ah, Corvus. Still carrying scorched hands from the Observatory? Then let us see whose light breaks first.',
      },
      {
        speaker: 'Tala',
        title: 'Sky-Falconer · Star-Blade',
        spriteKey: 'tala',
        side: 'left',
        line: 'Everyone—together! Use the flank shrines, watch his knockback wave, and bring the Sun-Crowned down!',
      },
    ],
    victoryDialogue: [
      {
        speaker: 'Prince Alaric Aurelius',
        title: 'The Sun-Crowned Usurper',
        spriteKey: 'alaric',
        side: 'right',
        line: 'Heh… a falconer from the outer aeries shattered the sovereign guard. Pray the sky holds without an iron hand, Tala.',
      },
      {
        speaker: 'Corvus',
        title: 'High Black Mage',
        spriteKey: 'corvus',
        side: 'left',
        line: 'It will. With the siphon broken, the border anchors can breathe again—and this time, no single crown holds the key.',
      },
      {
        speaker: 'Tala',
        title: 'Sky-Falconer · Star-Blade',
        spriteKey: 'tala',
        side: 'left',
        line: 'Look—dawn over the clouds. Thank you, all of you. The morning star still rises.',
      },
    ],
    victoryTitle: 'Dawn Over the Clouds',
    victoryNote:
      '✦ Main Story Complete! You shattered Prince Alaric’s Sky-Anchor siphon and saved Banaue Aerie. Seek out Mist-Hollow Shrine for the Mythic Trial of the First Falconer & Sovereign Cup!',
    rewards: {
      gold: 440,
      shards: 3,
      rep: 50,
      items: ['starlight_kampilan', 'ash_sovereign_staff'],
      card: 'prince_alaric_card',
    },
  },
  {
    id: 4,
    isUnlocked: (camp) => camp.completedChapters.includes(1),
    code: 'BOUNTY I',
    isBounty: true,
    cityId: 'port_solis',
    title: 'Corsair’s Cove Ambush',
    subtitle: 'Port Solis Outer Piers · Sunset',
    summary:
      'Imperial Privateer Captain Brass has seized the wooden outer jetties of Port Solis to extort merchant airships. Sweep the twin piers and claim the harbor bounty!',
    objective: 'Defeat Captain Brass and the Privateer Raiders',
    maxParty: 4,
    recommendedLevel: 2,
    map: MAP_CORSAIR_DOCKS,
    unlocksOnStart: [],
    newlyRecruited: [],
    heroSpawns: [
      { id: 'tala', gx: 3, gz: 6 },
      { id: 'kaelen', gx: 5, gz: 6 },
      { id: 'astrid', gx: 4, gz: 5 },
      { id: 'lucian', gx: 2, gz: 5 },
      { id: 'elowen', gx: 4, gz: 6 },
      { id: 'corvus', gx: 6, gz: 5 },
      { id: 'vaan', gx: 3, gz: 5 },
    ],
    enemies: [
      { archetype: 'dock_reaver', gx: 2, gz: 2, level: 2 },
      { archetype: 'dock_reaver', gx: 6, gz: 2, level: 2 },
      { archetype: 'sky_poacher', gx: 3, gz: 1, level: 2 },
      { archetype: 'sky_poacher', gx: 7, gz: 1, level: 2 },
      { archetype: 'corsair_captain', gx: 4, gz: 0, level: 3 },
    ],
    introDialogue: [
      {
        speaker: 'Captain Brass',
        title: 'Privateer Raider',
        spriteKey: 'soldier',
        side: 'right',
        line: 'No merchant ship leaves Port Solis without paying the Sun Crown’s toll! Ready the pier guns!',
      },
      {
        speaker: 'Kaelen Vance',
        title: 'Sky-Corsair · Trigger-Blade',
        spriteKey: 'kaelen',
        side: 'left',
        line: 'Giving honest corsairs a bad name, Brass. Let’s sweep both wooden piers and collect that harbor bounty!',
      },
    ],
    victoryDialogue: [
      {
        speaker: 'Tala',
        title: 'Sky-Falconer · Star-Blade',
        spriteKey: 'tala',
        side: 'left',
        line: 'The outer piers are clear! Port Solis’s trade winds can sail safely again.',
      },
    ],
    rewards: {
      gold: 195,
      shards: 2,
      rep: 60,
      items: ['gale_ranger_jerkin'],
      card: 'corsair_flagship',
    },
  },
  {
    id: 5,
    isUnlocked: (camp) => camp.completedChapters.includes(2),
    code: 'BOUNTY II',
    isBounty: true,
    cityId: 'watchtower_outpost',
    title: 'Ashen Ridge Hunt',
    subtitle: 'Weeping Cliffs Upper Pass · Dusk',
    summary:
      'Synod Arch-Mage Ignis has entrenched an arcane battery along Ashen Ridge to scorch the outer sky-lanes. Use the flanking Sanctuary Shrines to break through their firestorm!',
    objective: 'Defeat Arch-Mage Ignis and the Synod Battery',
    maxParty: 4,
    recommendedLevel: 5,
    map: MAP_ASHEN_RIDGE,
    unlocksOnStart: [],
    newlyRecruited: [],
    heroSpawns: [
      { id: 'tala', gx: 4, gz: 6 },
      { id: 'kaelen', gx: 5, gz: 6 },
      { id: 'astrid', gx: 4, gz: 5 },
      { id: 'lucian', gx: 2, gz: 5 },
      { id: 'elowen', gx: 3, gz: 6 },
      { id: 'corvus', gx: 6, gz: 5 },
      { id: 'vaan', gx: 6, gz: 6 },
    ],
    enemies: [
      { archetype: 'storm_halberdier', gx: 3, gz: 3, level: 5 },
      { archetype: 'storm_halberdier', gx: 6, gz: 3, level: 5 },
      { archetype: 'imperial_mage', gx: 2, gz: 2, level: 5 },
      { archetype: 'imperial_mage', gx: 7, gz: 2, level: 5 },
      { archetype: 'synod_acolyte', gx: 5, gz: 1, level: 5 },
      { archetype: 'synod_archmage', gx: 4, gz: 0, level: 6 },
    ],
    introDialogue: [
      {
        speaker: 'Arch-Mage Ignis',
        title: 'Synod Cinder-Lord',
        spriteKey: 'enemy_mage',
        side: 'right',
        line: 'Fools! Walk onto Ashen Ridge and watch our ember runes turn your shields to slag!',
      },
      {
        speaker: 'Elowen',
        title: 'Sanctuary White Mage',
        spriteKey: 'elowen',
        side: 'left',
        line: 'Hold the flanking Sanctuary Shrines to stay ahead of their flames—Lucian, leap straight past their front line!',
      },
    ],
    victoryDialogue: [
      {
        speaker: 'Lucian',
        title: 'Rogue Sky-Dragoon',
        spriteKey: 'lucian',
        side: 'left',
        line: 'Ignis’s battery is ash. And look—they left behind an intact suit of Aurelia Sun-Plate.',
      },
    ],
    rewards: {
      gold: 275,
      shards: 2,
      rep: 60,
      items: ['sovereign_sunplate'],
      card: 'ember_brazier',
    },
  },
  {
    id: 6,
    isUnlocked: (camp) => camp.completedChapters.includes(3) && camp.isCityUnlocked('mist_hollow'),
    code: 'MYTHIC TRIAL',
    isBounty: true,
    cityId: 'mist_hollow',
    title: 'Trial of the First Falconer',
    subtitle: 'Mist-Hollow Cloud Sanctum · Ethereal Dawn',
    summary:
      'At the highest shrine above the clouds, an astral echo of the First Falconer tests Tala’s hand-picked 5-hero vanguard across twin mist crossings and sacred shrines.',
    objective: 'Best the Echo of the First Falconer and every sanctum guardian',
    maxParty: 5,
    recommendedLevel: 7,
    map: MAP_MIST_SANCTUM,
    unlocksOnStart: [],
    newlyRecruited: [],
    heroSpawns: [
      { id: 'tala', gx: 4, gz: 6 },
      { id: 'kaelen', gx: 5, gz: 6 },
      { id: 'astrid', gx: 4, gz: 5 },
      { id: 'lucian', gx: 2, gz: 5 },
      { id: 'elowen', gx: 3, gz: 6 },
      { id: 'corvus', gx: 6, gz: 5 },
      { id: 'vaan', gx: 6, gz: 6 },
    ],
    enemies: [
      { archetype: 'lion_templar', gx: 3, gz: 2, level: 7 },
      { archetype: 'lion_templar', gx: 6, gz: 2, level: 7 },
      { archetype: 'sky_poacher', gx: 2, gz: 1, level: 7 },
      { archetype: 'mist_arcanist', gx: 7, gz: 1, level: 7 },
      { archetype: 'synod_acolyte', gx: 3, gz: 1, level: 7 },
      { archetype: 'sky_sovereign_boss', gx: 4, gz: 0, level: 8 },
    ],
    introDialogue: [
      {
        speaker: 'First Falconer Echo',
        title: 'Mythic Sky-Sovereign',
        spriteKey: 'first_falconer',
        side: 'right',
        line: 'Few bearers of the Kampilan ever climb above the mist. Show me whether Banaue’s wings are strong enough to guard every horizon!',
      },
      {
        speaker: 'Tala',
        title: 'Sky-Falconer · Star-Blade',
        spriteKey: 'tala',
        side: 'left',
        line: 'Haribon and I didn’t come this far to back down—everyone, show the First Falconer what our company can do!',
      },
    ],
    victoryDialogue: [
      {
        speaker: 'First Falconer Echo',
        title: 'Mythic Sky-Sovereign',
        spriteKey: 'first_falconer',
        side: 'right',
        line: 'Magnificent… the Morning Star shines brighter in your hands than it ever did in mine. The skies are truly yours, Tala.',
      },
    ],
    victoryTitle: 'Heir of the Morning Star',
    victoryNote:
      '✦ Mythic Trial Conquered! Tala and Haribon stand as true heirs of the First Falconer across all floating islands!',
    rewards: {
      gold: 520,
      shards: 4,
      rep: 120,
      items: ['chrono_pocketwatch'],
      card: 'first_falconer_card',
    },
  },
  {
    id: 7,
    isUnlocked: (camp) => camp.completedChapters.includes(3) && camp.isCityUnlocked('mist_hollow'),
    postGame: true,
    code: 'CHAPTER IV',
    title: 'The Drowned Crown',
    subtitle: 'Beneath Mist-Hollow Shrine · No Hour',
    summary:
      'When the first crown sank, the Sky-Queen cast her grief into the mist and never looked down again. That grief has a name, a throne and a drowned court by now—and the Sky-Queen has asked Tala to bring her home.',
    objective: 'Defeat the drowned court and free Queen Ysolde',
    maxParty: 5,
    recommendedLevel: 9,
    map: BATTLE_MAPS.drowned_throne,
    unlocksOnStart: ['tala', 'kaelen', 'astrid', 'lucian', 'elowen', 'corvus'],
    newlyRecruited: [],
    heroSpawns: [
      { id: 'tala', gx: 5, gz: 8 },
      { id: 'astrid', gx: 6, gz: 8 },
      { id: 'elowen', gx: 4, gz: 9 },
      { id: 'corvus', gx: 3, gz: 9 },
      { id: 'lucian', gx: 4, gz: 8 },
      { id: 'kaelen', gx: 7, gz: 8 },
      { id: 'vaan', gx: 8, gz: 8 },
    ],
    enemies: [
      { archetype: 'queen_ysolde', gx: 5, gz: 1, level: 9 },
      { archetype: 'drowned_guard', gx: 5, gz: 4, level: 7 },
      { archetype: 'drowned_guard', gx: 6, gz: 4, level: 7 },
      { archetype: 'mist_arcanist', gx: 1, gz: 3, level: 7 },
      { archetype: 'mist_arcanist', gx: 10, gz: 3, level: 7 },
      { archetype: 'tide_sorceress', gx: 3, gz: 2, level: 7 },
      { archetype: 'tide_sorceress', gx: 8, gz: 2, level: 7 },
    ],
    introDialogue: [
      {
        speaker: 'The Sky-Queen',
        title: 'Keeper of Mist-Hollow',
        spriteKey: 'sky_queen',
        side: 'left',
        line: 'When the first crown sank, I could not carry both my sorrow and the sky, so I let one of them fall. She is half of me, Tala. Be kind to her.',
      },
      {
        speaker: 'Queen Ysolde',
        title: 'The Drowned Queen',
        spriteKey: 'drowned_queen',
        side: 'right',
        line: 'Footsteps. Nobody has come down these stairs in three hundred years. Did she send you to say that she is sorry?',
      },
      {
        speaker: 'Tala',
        title: 'Sky-Falconer · Star-Blade',
        spriteKey: 'tala',
        side: 'left',
        line: 'She sent us to bring you home.',
      },
      {
        speaker: 'Queen Ysolde',
        title: 'The Drowned Queen',
        spriteKey: 'drowned_queen',
        side: 'right',
        line: 'I have a home. I have bells, and a court, and every tear she would not cry. Sit down with us. Nobody has to leave ever again.',
      },
      {
        speaker: 'Elowen',
        title: 'Sanctuary White Mage',
        spriteKey: 'elowen',
        side: 'left',
        line: 'She isn’t wicked, only lonely, and as strong as the sea. Take the dry galleries when the tide comes in, and stay with my lantern!',
      },
    ],
    victoryDialogue: [
      {
        speaker: 'Queen Ysolde',
        title: 'The Drowned Queen',
        spriteKey: 'drowned_queen',
        side: 'right',
        line: 'How quiet it is. I was so sure that it would hurt, to let go.',
      },
      {
        speaker: 'The Sky-Queen',
        title: 'Keeper of Mist-Hollow',
        spriteKey: 'sky_queen',
        side: 'left',
        line: 'It does. That is why we will do it together this time. Come up, Ysolde. I never closed your window.',
      },
      {
        speaker: 'Tala',
        title: 'Sky-Falconer · Star-Blade',
        spriteKey: 'tala',
        side: 'left',
        line: 'Look, the mist is lifting! There are islands down there, green ones. They have been there the whole time.',
      },
      {
        speaker: 'Kaelen Vance',
        title: 'Sky-Corsair · Trigger-Blade',
        spriteKey: 'kaelen',
        side: 'left',
        line: 'New islands, boss? I’m going to need a bigger map. And a clean shirt.',
      },
    ],
    victoryTitle: 'The Other Half of the Sky',
    victoryNote:
      '✦ Chapter IV Complete! Ysolde walks in the light again, and the sunken isles rise to meet the sky. Banaue Aerie is lighting its lanterns for a feast—go home and take your seat at the card tables!',
    rewards: {
      gold: 620,
      shards: 4,
      rep: 120,
      items: ['haribon_talon_kampilan', 'drowned_sentinel_plate', 'tidal_pearl'],
      card: 'drowned_queen_card',
    },
  },
  {
    id: 8,
    isUnlocked: (camp) => camp.completedChapters.includes(3),
    postGame: true,
    cityId: 'stormwall_bastion',
    musicTrack: 'act2_boss',
    code: 'CHAPTER V',
    title: 'Siege of the Stormwall',
    subtitle: 'Stormwall Turbine Ramparts · Thunderbreak',
    summary:
      'Beyond the eastern gale-wall towers Stormwall Bastion, its brass wind-turbines forged to shield the First Sky-Vault. Storm-Marshal Archon Valerius refuses to yield the crossing unless Tala’s fellowship proves its strength in open thunder.',
    objective: 'Defeat Archon Valerius and break the Stormwall Ramparts',
    bonusObjective: {
      label: 'Stormbreaker (Clear with Zero Hero KOs)',
      check: ({ koCount }) => koCount === 0,
      gold: 95,
      shards: 1,
      sp: 30,
    },
    maxParty: 5,
    recommendedLevel: 9,
    map: BATTLE_MAPS.stormwall_ramparts,
    unlocksOnStart: ['tala', 'kaelen', 'astrid', 'lucian', 'elowen', 'corvus'],
    newlyRecruited: [],
    heroSpawns: [
      { id: 'tala', gx: 5, gz: 8 },
      { id: 'astrid', gx: 6, gz: 8 },
      { id: 'kaelen', gx: 4, gz: 8 },
      { id: 'lucian', gx: 7, gz: 8 },
      { id: 'elowen', gx: 5, gz: 9 },
      { id: 'corvus', gx: 6, gz: 9 },
      { id: 'vaan', gx: 3, gz: 8 },
      { id: 'dorian', gx: 8, gz: 8 },
    ],
    enemies: [
      { archetype: 'archon_valerius', gx: 5, gz: 0, level: 9 },
      { archetype: 'storm_forge_captain', gx: 4, gz: 3, level: 8 },
      { archetype: 'storm_forge_captain', gx: 7, gz: 3, level: 8 },
      { archetype: 'imperial_sapper', gx: 2, gz: 3, level: 8 },
      { archetype: 'aether_valkyrie', gx: 9, gz: 3, level: 8 },
      { archetype: 'sky_alchemist', gx: 6, gz: 1, level: 8 },
      { archetype: 'tempest_harpy', gx: 2, gz: 1, level: 8 },
    ],
    introDialogue: [
      {
        speaker: 'Archon Valerius',
        title: 'Storm-Marshal of the Eastern Wall',
        spriteKey: 'archon_valerius',
        side: 'right',
        line: 'No banner crosses Stormwall’s turbines unchallenged! Raise the lightning conduits and test these borderland heroes!',
      },
      {
        speaker: 'Astrid',
        title: 'Rose-Crest Paladin',
        spriteKey: 'astrid',
        side: 'left',
        line: 'Valerius fights with honor, Tala—unlike Malrik. Break through his steel and he will listen to the truth about the Vault!',
      },
      {
        speaker: 'Tala',
        title: 'Haribon Sovereign · Star-Blade',
        spriteKey: 'tala',
        side: 'left',
        line: 'Hold the twin catwalks and watch his Stormwall Verdict! Forward, company!',
      },
    ],
    victoryDialogue: [
      {
        speaker: 'Archon Valerius',
        title: 'Storm-Marshal of the Eastern Wall',
        spriteKey: 'archon_valerius',
        side: 'right',
        line: 'Hah… a borderland falconer broke my Valkyrie Wing! Lower your spears, soldiers—she fights for every island, not a tyrant’s throne.',
      },
      {
        speaker: 'Archon Valerius',
        title: 'Storm-Marshal of the Eastern Wall',
        spriteKey: 'archon_valerius',
        side: 'right',
        line: 'The gates to the First Sky-Vault stand open behind the Forge Tower. High Inquisitor Vespera awaits below—do not let her freeze the skies.',
      },
    ],
    victoryTitle: 'Marshal of the Free Gale',
    victoryNote:
      '✦ Chapter V Complete! Archon Valerius stands with the Free Archipelago, unlocking Chapter VI: Vault of the First Crown and his Stormwall Triad table!',
    rewards: {
      gold: 580,
      shards: 4,
      rep: 120,
      items: ['stormwall_kampilan', 'archon_thunder_crest'],
      card: 'archon_valerius_card',
    },
  },
  {
    id: 9,
    isUnlocked: (camp) => camp.completedChapters.includes(8),
    postGame: true,
    cityId: 'stormwall_bastion',
    musicTrack: 'act2_boss',
    code: 'CHAPTER VI',
    title: 'Vault of the First Crown',
    subtitle: 'Suspended Astral Chamber · Eclipse Hour',
    summary:
      'Beneath Stormwall’s wind-turbines hovers the ancient Vault of the First Crown. High Inquisitor Vespera commands Runestone Sentinels and Chrono Monks to seal the First Sky-Anchor in timeless stasis.',
    objective: 'Defeat High Inquisitor Vespera and unseal the First Anchor',
    bonusObjective: {
      label: 'Eclipse Breaker (Use a Valor Order & Win)',
      check: ({ valorUsed }) => valorUsed >= 1,
      gold: 110,
      shards: 1,
      sp: 35,
    },
    maxParty: 5,
    recommendedLevel: 10,
    map: BATTLE_MAPS.sky_vault,
    unlocksOnStart: ['tala', 'kaelen', 'astrid', 'lucian', 'elowen', 'corvus'],
    newlyRecruited: [],
    heroSpawns: [
      { id: 'tala', gx: 5, gz: 8 },
      { id: 'corvus', gx: 6, gz: 8 },
      { id: 'elowen', gx: 4, gz: 8 },
      { id: 'astrid', gx: 5, gz: 7 },
      { id: 'lucian', gx: 7, gz: 8 },
      { id: 'kaelen', gx: 3, gz: 8 },
      { id: 'vaan', gx: 8, gz: 8 },
      { id: 'dorian', gx: 4, gz: 9 },
    ],
    enemies: [
      { archetype: 'inquisitor_vespera', gx: 5, gz: 0, level: 10 },
      { archetype: 'anchor_golem', gx: 4, gz: 4, level: 9 },
      { archetype: 'anchor_golem', gx: 7, gz: 4, level: 9 },
      { archetype: 'chrono_monk', gx: 2, gz: 2, level: 9 },
      { archetype: 'chrono_monk', gx: 9, gz: 2, level: 9 },
      { archetype: 'aether_valkyrie', gx: 6, gz: 2, level: 9 },
      { archetype: 'sky_alchemist', gx: 5, gz: 1, level: 9 },
    ],
    introDialogue: [
      {
        speaker: 'High Inquisitor Vespera',
        title: 'Warden of the First Sky-Vault',
        spriteKey: 'inquisitor_vespera',
        side: 'right',
        line: 'Three hundred years ago the skies fractured because mortals fought over crowns. Seal the First Anchor, and peace becomes eternal.',
      },
      {
        speaker: 'Corvus',
        title: 'High Black Mage',
        spriteKey: 'corvus',
        side: 'left',
        line: 'A cage of frozen cloud is not peace, Vespera! Break the bronze seal and let the islands breathe!',
      },
      {
        speaker: 'Tala',
        title: 'Haribon Sovereign · Star-Blade',
        spriteKey: 'tala',
        side: 'left',
        line: 'Watch the Runestone Sentinels’ knockback and stop the Chrono Monks from stalling our turns—push straight to her dais!',
      },
    ],
    victoryDialogue: [
      {
        speaker: 'High Inquisitor Vespera',
        title: 'Warden of the First Sky-Vault',
        spriteKey: 'inquisitor_vespera',
        side: 'right',
        line: 'My eclipse veil… shattered by lantern light and mountain wind. Perhaps I underestimated what free people can build together.',
      },
      {
        speaker: 'Elowen',
        title: 'Sanctuary White Mage',
        spriteKey: 'elowen',
        side: 'left',
        line: 'The Vault seal is rising! Look up, everyone—the Summit of the First Crown is glowing gold above the clouds!',
      },
    ],
    victoryTitle: 'Veil of the Eclipse Broken',
    victoryNote:
      '✦ Chapter VI Complete! High Inquisitor Vespera opens the Summit of Dawn — prepare your strongest 5-hero squad for Chapter VII: The Sovereign Dawn!',
    rewards: {
      gold: 680,
      shards: 5,
      rep: 140,
      items: ['vespera_codex_staff', 'vespera_eclipse_veil'],
      card: 'inquisitor_vespera_card',
    },
  },
  {
    id: 10,
    isUnlocked: (camp) => camp.completedChapters.includes(9),
    postGame: true,
    cityId: 'stormwall_bastion',
    musicTrack: 'act2_boss',
    code: 'CHAPTER VII',
    title: 'The Sovereign Dawn',
    subtitle: 'Summit of the First Sky-Anchor · Grand Finale',
    summary:
      'At the highest marble pinnacle above all six floating islands, the ancient Sovereign Core awakens for one final trial. Bring your finest builds, Class Promotions, Card Junctions, Aether Runes, and Hero Bonds to claim the eternal Dawn!',
    objective: 'Defeat The Sovereign Core and restore the First Sky-Anchor',
    bonusObjective: {
      label: 'Sovereign Legend (Clear in ≤ 18 Hero Turns)',
      check: ({ turns }) => turns <= 18,
      gold: 160,
      shards: 2,
      sp: 50,
    },
    maxParty: 5,
    recommendedLevel: 11,
    map: BATTLE_MAPS.sovereign_summit,
    unlocksOnStart: ['tala', 'kaelen', 'astrid', 'lucian', 'elowen', 'corvus'],
    newlyRecruited: [],
    heroSpawns: [
      { id: 'tala', gx: 5, gz: 8 },
      { id: 'astrid', gx: 6, gz: 8 },
      { id: 'kaelen', gx: 4, gz: 8 },
      { id: 'elowen', gx: 5, gz: 9 },
      { id: 'corvus', gx: 6, gz: 9 },
      { id: 'lucian', gx: 7, gz: 8 },
      { id: 'vaan', gx: 3, gz: 8 },
      { id: 'dorian', gx: 8, gz: 8 },
    ],
    enemies: [
      { archetype: 'sovereign_echo', gx: 5, gz: 1, level: 11 },
      { archetype: 'anchor_golem', gx: 4, gz: 3, level: 10 },
      { archetype: 'anchor_golem', gx: 7, gz: 3, level: 10 },
      { archetype: 'aether_valkyrie', gx: 2, gz: 3, level: 10 },
      { archetype: 'aether_valkyrie', gx: 9, gz: 3, level: 10 },
      { archetype: 'chrono_monk', gx: 3, gz: 1, level: 10 },
      { archetype: 'sky_alchemist', gx: 8, gz: 1, level: 10 },
    ],
    introDialogue: [
      {
        speaker: 'The Sovereign Core',
        title: 'Eternal Guardian of the First Crown',
        spriteKey: 'sovereign_echo',
        side: 'right',
        line: 'THE FIRST ANCHOR DEMANDS AN ANSWER: WHO SHALL HOLD THE SKY WHEN CROWNS TURN TO DUST?',
      },
      {
        speaker: 'Tala',
        title: 'Haribon Sovereign · Star-Blade',
        spriteKey: 'tala',
        side: 'left',
        line: 'Not one ruler—every island, every friend, every promise we kept from Banaue to Stormwall! Everyone—give it everything we have!',
      },
      {
        speaker: 'Kaelen Vance',
        title: 'Corsair Captain · Trigger-Blade',
        spriteKey: 'kaelen',
        side: 'left',
        line: 'Watch the summit terraces, charge our Squad Valor, and light up the dawn!',
      },
    ],
    victoryDialogue: [
      {
        speaker: 'The Sovereign Core',
        title: 'Eternal Guardian of the First Crown',
        spriteKey: 'sovereign_echo',
        side: 'right',
        line: 'ANSWER ACCEPTED. THE FIRST SKY-ANCHOR SINGS IN HARMONY WITH ALL SIX ISLES. FLY FREE, HEIRS OF DAWN.',
      },
      {
        speaker: 'Astrid',
        title: 'Solar Templar · Golden Rose',
        spriteKey: 'astrid',
        side: 'left',
        line: 'Look across the cloud-sea… Banaue, Port Solis, Watchtower, the Observatory, Mist-Hollow, and Stormwall—every lantern shining together!',
      },
      {
        speaker: 'Tala',
        title: 'Haribon Sovereign · Star-Blade',
        spriteKey: 'tala',
        side: 'left',
        line: 'Thank you, everyone. Haribon—let’s fly home to a sky that belongs to all of us!',
      },
    ],
    victoryTitle: 'The Sovereign Dawn',
    victoryNote:
      '✦ Act II Grand Finale Complete! You conquered The Sovereign Core and restored eternal harmony across all six floating islands! Claim your Sovereign Sky-Anchor Seal and forge every Hero’s Legendary Relic!',
    rewards: {
      gold: 840,
      shards: 6,
      rep: 200,
      items: ['sovereign_signet'],
      card: 'sovereign_core_card',
    },
  },
];

/** The chapter that follows in the main story, or null after its finale. Bounties and post-game battles stand alone. */
export function getNextStoryChapter(chapterId) {
  const story = CHAPTERS.filter((c) => !c.isBounty && !c.postGame);
  const index = story.findIndex((c) => c.id === chapterId);
  return (index >= 0 && story[index + 1]) || null;
}
