import { buildCrystal, buildObelisk } from './crystals.js';
import { buildBanner, buildBrazier, buildCrates, buildLantern } from './fittings.js';
import { buildOrrery, buildSkiff } from './machines.js';
import { buildOak, buildPine } from './plants.js';
import { buildStatue, buildThrone } from './sculptures.js';
import { buildBridgeArch, buildPillar, buildTwinArch, buildWall } from './stonework.js';

/** Builder per kind of scenery a map can list under `props`: one entry, or an array of them. */
const BUILDERS = {
  twinArch: buildTwinArch,
  bridgeArch: buildBridgeArch,
  walls: buildWall,
  pillars: buildPillar,
  statue: buildStatue,
  throne: buildThrone,
  obelisk: buildObelisk,
  crystals: buildCrystal,
  orrery: buildOrrery,
  skiff: buildSkiff,
  trees: buildOak,
  pines: buildPine,
  braziers: buildBrazier,
  lanterns: buildLantern,
  banners: buildBanner,
  crates: buildCrates,
};

export function buildProps(context, props = {}) {
  for (const [kind, build] of Object.entries(BUILDERS)) {
    [props[kind] ?? []].flat().forEach((spec, index) => build(context, spec, index));
  }
}
