import * as THREE from 'three';
import { OUTLINE_LAYER, outlineMaterial } from './inkPass.js';
import { prefersReducedMotion } from './settings.js';
import { createClouds, createIsles, createShrubs, createSunbeams, createWildlife } from './world/atmosphere.js';
import { GeometryBatch } from './world/geometryBatch.js';
import { GlowCollector } from './world/glow.js';
import { InteractiveBattleProps } from './world/interactiveProps.js';
import { buildIsland } from './world/island.js';
import { LightPool } from './world/lights.js';
import { LivingBattleScenery } from './world/livingScenery.js';
import { getMaterialKit, worldUniforms } from './world/materials.js';
import { createParticles } from './world/particles.js';
import { plantMeadow } from './world/plants.js';
import { buildProps } from './world/props.js';
import { dressRims } from './world/rims.js';
import { HEIGHT_STEP, STEP_RISE, TILE_SIZE, Terrain } from './world/terrain.js';
import { getTheme } from './world/themes.js';
import { Water } from './world/water.js';
import { BattleWeather3D } from './world/weather3d.js';

// One battlefield: a floating island built from a map definition (data/chapters.js). All tiles and props are baked
// into a single mesh with one material per surface, so a map costs a few dozen draw calls whatever its size.

export { HEIGHT_STEP, TILE_SIZE };

const TERRAIN_INFO = {
  void: { label: 'Void', bonus: '' },
  water: { label: 'Water', bonus: '' },
  shrine: { label: 'Sanctuary Shrine', bonus: '+8 HP/turn · +10% DEF' },
  stone: { label: 'Stone Ruins', bonus: '+10% DEF' },
  bridge: { label: 'Arch Bridge', bonus: '+5% DEF' },
  wood: { label: 'Timber Crossing', bonus: 'Exposed' },
  grass: { label: 'Highland Grass', bonus: 'Standard' },
};

const SURFACE_LABELS = {
  burning: '🔥 Burning',
  frozen: '❄ Frozen',
  wet: '💧 Soaked',
};

const hitPoint = new THREE.Vector3();
const kegBox = new THREE.Box3();

export class DioramaWorld {
  constructor(scene, textures, mapDef) {
    this.scene = scene;
    this.mapDef = mapDef;
    this.w = mapDef.w;
    this.d = mapDef.d;
    this.weather = mapDef.weather || 'clear';
    this.surfaces = new Map();
    this.objects = [
      ...(mapDef.kegs || []).map((keg, index) => ({
        id: keg.id || `keg_${index}`,
        kind: 'keg',
        gx: keg.gx,
        gz: keg.gz,
        intact: true,
      })),
      ...(mapDef.chests || []).map((chest, index) => ({
        id: chest.id || `chest_${index}`,
        kind: 'chest',
        gx: chest.gx,
        gz: chest.gz,
        intact: true,
        ...(chest.loot ? { loot: { ...chest.loot } } : {}),
      })),
    ];

    this.cachedCells = Array.from({ length: this.d }, (_, gz) =>
      Array.from({ length: this.w }, (_, gx) => {
        const cell = mapDef.cells[gz]?.[gx];
        return cell && cell.t !== 'void' ? { gx, gz, ...cell } : null;
      })
    );
    this.terrain = new Terrain(this);
    this.solids = this.terrain.createSolids();
    this.movers = [];

    this.root = new THREE.Group();
    this.worldGroup = new THREE.Group();
    this.glowGroup = new THREE.Group();
    this.foliageGroup = new THREE.Group();
    this.wildlifeGroup = new THREE.Group();
    this.horizonGroup = new THREE.Group();
    this.cloudGroup = new THREE.Group();
    this.sunbeams = new THREE.Group();
    this.dustGroup = new THREE.Group();
    this.lightPool = new LightPool(this.root);

    const theme = getTheme(mapDef.theme);
    this.build(theme, textures);

    this.weather3d = new BattleWeather3D(this);
    this.weather3d.setWeather(this.weather);
    this.interactiveProps = new InteractiveBattleProps(this);
    this.interactiveProps.syncObjects();
    this.interactiveProps.syncSurfaces(this.surfaces);
    this.livingScenery = new LivingBattleScenery(this, theme);

    this.root.add(this.worldGroup, ...this.getNonTerrainGroups());
    scene.add(this.root);
  }

  /** Groups that are drawn without ink outlines. */
  getNonTerrainGroups() {
    return [
      this.glowGroup,
      this.foliageGroup,
      this.wildlifeGroup,
      this.horizonGroup,
      this.cloudGroup,
      this.sunbeams,
      this.dustGroup,
      this.weather3d?.group,
      this.interactiveProps?.group,
      this.livingScenery?.group,
    ].filter(Boolean);
  }

  gridToWorld(gx, gz, h = 0) {
    return new THREE.Vector3(
      (gx - (this.w - 1) / 2) * TILE_SIZE,
      h * HEIGHT_STEP,
      (gz - (this.d - 1) / 2) * TILE_SIZE
    );
  }

  getCell(gx, gz) {
    if (gx < 0 || gx >= this.w || gz < 0 || gz >= this.d) return null;
    return this.cachedCells[gz][gx];
  }

  isWalkable(gx, gz) {
    const cell = this.getCell(gx, gz);
    if (!cell || cell.blocked) return false;
    if (this.objects.some((obj) => obj.kind === 'keg' && obj.intact && obj.gx === gx && obj.gz === gz)) {
      return false;
    }
    if (cell.t === 'water') {
      return this.surfaces.get(`${gx},${gz}`)?.kind === 'frozen';
    }
    return true;
  }

  /** Where a unit stands on a tile; on stairs that is the middle step, on frozen water the ice slab top. */
  standPosition(gx, gz) {
    const cell = this.getCell(gx, gz);
    const position = this.gridToWorld(gx, gz, cell ? cell.h : 1);
    if (cell?.t === 'water' && this.surfaces.get(`${gx},${gz}`)?.kind === 'frozen') {
      const waterLevel = this.terrain.waterLevelAt(gx, gz);
      if (waterLevel !== undefined) position.y = waterLevel + 0.1;
    } else if (cell?.stair) {
      position.y += STEP_RISE * 2;
    }
    return position;
  }

  /** The walkable (or keg-bearing, or freezeable-water) tile a raycaster points at, as { gx, gz }, or null. */
  pickTile({ ray }, { allowWater = false } = {}) {
    let nearest = null;
    let nearestDistance = Infinity;
    for (const solid of this.solids) {
      if (!ray.intersectBox(solid.box, hitPoint)) continue;
      const distance = hitPoint.distanceToSquared(ray.origin);
      if (distance >= nearestDistance) continue;
      nearest = solid;
      nearestDistance = distance;
    }
    // Also test 3D bounding boxes of intact Aether Kegs so clicking anywhere on a tall barrel selects its tile!
    for (const obj of this.objects) {
      if (!obj.intact || obj.kind !== 'keg') continue;
      const base = this.standPosition(obj.gx, obj.gz);
      kegBox.min.set(base.x - 0.36, base.y, base.z - 0.36);
      kegBox.max.set(base.x + 0.36, base.y + 0.68, base.z + 0.36);
      if (!ray.intersectBox(kegBox, hitPoint)) continue;
      const distance = hitPoint.distanceToSquared(ray.origin);
      if (distance >= nearestDistance) continue;
      nearest = { gx: obj.gx, gz: obj.gz };
      nearestDistance = distance;
    }
    if (!nearest) return null;
    const { gx, gz } = nearest;
    const hasIntactKeg = this.objects.some((obj) => obj.kind === 'keg' && obj.intact && obj.gx === gx && obj.gz === gz);
    const isFreezeableWater = allowWater && this.getCell(gx, gz)?.t === 'water';
    return this.isWalkable(gx, gz) || hasIntactKeg || isFreezeableWater ? { gx, gz } : null;
  }

  /** Name and bonus of a tile, plus active elemental surfaces and interactive objects. */
  getTerrainInfo(gx, gz) {
    const kind = this.getCell(gx, gz)?.t ?? 'void';
    const base = TERRAIN_INFO[kind] ?? TERRAIN_INFO.grass;
    const label = this.mapDef.terrainLabels?.[kind] ?? base.label;
    const extras = [];
    const surface = this.surfaces.get(`${gx},${gz}`);
    if (surface && SURFACE_LABELS[surface.kind]) extras.push(SURFACE_LABELS[surface.kind]);
    const obj = this.objects.find((item) => item.intact && item.gx === gx && item.gz === gz);
    if (obj?.kind === 'keg') extras.push('💣 Aether Keg');
    else if (obj?.kind === 'chest') extras.push('🎁 Treasure Chest');
    const parts = [];
    if (base.bonus && (extras.length === 0 || base.bonus !== 'Standard')) parts.push(base.bonus);
    parts.push(...extras);
    return { label, bonus: parts.join(' · ') };
  }

  setWeather(weatherId) {
    this.weather = weatherId || 'clear';
    this.weather3d?.setWeather(this.weather);
  }

  syncObjects() {
    this.interactiveProps?.syncObjects();
  }

  syncSurfaces() {
    this.interactiveProps?.syncSurfaces(this.surfaces);
  }

  openChestMesh(chestOrId) {
    const id = typeof chestOrId === 'string' ? chestOrId : chestOrId?.id;
    const chest = this.objects.find(
      (obj) =>
        obj.kind === 'chest' &&
        (obj.id === id || (chestOrId && obj.gx === chestOrId.gx && obj.gz === chestOrId.gz))
    );
    if (chest) chest.intact = false;
    this.interactiveProps?.openChest(chest?.id ?? id);
  }

  detonateKegMesh(kegOrId) {
    const id = typeof kegOrId === 'string' ? kegOrId : kegOrId?.id;
    const keg = this.objects.find(
      (obj) =>
        obj.kind === 'keg' &&
        (obj.id === id || (kegOrId && obj.gx === kegOrId.gx && obj.gz === kegOrId.gz))
    );
    if (keg) keg.intact = false;
    this.interactiveProps?.detonateKeg(keg?.id ?? id);
  }

  scatterBirds(worldPos) {
    this.livingScenery?.scatterBirds(worldPos);
  }

  build(theme, textures) {
    const kit = getMaterialKit(theme);
    const solid = new GeometryBatch(); // inked, casts shadows
    const soft = new GeometryBatch(); // small plants, neither
    const glow = new GlowCollector();
    const context = {
      world: this,
      terrain: this.terrain,
      kit,
      theme,
      solid,
      soft,
      glow,
      lights: this.lightPool,
      addMover: (...args) => this.addMover(...args),
    };
    const water = new Water(this, this.terrain, theme);
    this.terrain.build(solid, kit);
    buildIsland(solid, kit, this.terrain, water.falls);
    buildProps(context, this.mapDef.props);
    dressRims(context);
    plantMeadow(context);
    const { surface, spray } = water.build(solid, kit);

    this.worldGroup.add(...createSolidMeshes(solid, { castShadow: true }));
    const add = (group, ...objects) => objects.forEach((object) => object && group.add(object));
    add(this.worldGroup, surface, createSoftMesh(soft));
    add(this.glowGroup, ...spray, ...glow.build());
    add(this.foliageGroup, createShrubs(this, textures.paintedShrubTex));
    add(this.wildlifeGroup, createWildlife(this, theme));
    add(this.horizonGroup, createIsles(this, theme));
    add(this.cloudGroup, createClouds(this, theme));
    add(this.sunbeams, createSunbeams(this));
    add(this.dustGroup, createParticles(this, theme));
    this.foliageGroup.visible = false;
    this.lightPool.assign();
  }

  /**
   * Adds something that turns or hovers on its own. `build(batch)` fills it around the origin.
   * spin: radians per second, tilt: [x, z] of the axis, bob: height of the hover, inked: draw outlines around it.
   */
  addMover(position, { spin, tilt = [0, 0], bob = 0, inked = false }, build) {
    const batch = new GeometryBatch();
    build(batch);
    const axis = new THREE.Group();
    axis.position.copy(position);
    axis.rotation.set(tilt[0], 0, tilt[1]);
    const rotor = new THREE.Group();
    rotor.add(...createSolidMeshes(batch, { inked }));
    axis.add(rotor);
    (inked ? this.worldGroup : this.glowGroup).add(axis);
    this.movers.push({ axis, rotor, spin, bob, baseY: position.y });
  }

  update(t, dt, yaw = 0) {
    worldUniforms.uTime.value = t;
    worldUniforms.uDrift.value += dt * (prefersReducedMotion() ? 0.12 : 1);
    this.lightPool.update(t);
    for (const { axis, rotor, spin, bob, baseY } of this.movers) {
      rotor.rotation.y = worldUniforms.uDrift.value * spin;
      axis.position.y = baseY + Math.sin(t * 2.2) * bob;
    }
    this.weather3d?.update(t, dt, yaw);
    this.interactiveProps?.update(t, dt);
    this.livingScenery?.update(t, dt, yaw);
  }

  /** Frees everything this map created. Materials and paintings are shared by all maps and stay. */
  dispose() {
    this.weather3d?.dispose();
    this.interactiveProps?.dispose();
    this.livingScenery?.dispose();
    this.root.traverse((object) => object.geometry?.dispose());
    this.scene.remove(this.root);
  }
}

/** The baked mesh, plus a twin for the outline pass that draws the same vertices in a single call. */
function createSolidMeshes(batch, { inked = true, castShadow = false }) {
  const { geometry, materials } = batch.build();
  const mesh = new THREE.Mesh(geometry, materials);
  mesh.receiveShadow = true;
  if (!inked) return [mesh];
  const outline = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'wind']) outline.setAttribute(name, geometry.getAttribute(name));
  const twin = new THREE.Mesh(outline, outlineMaterial);
  twin.layers.set(OUTLINE_LAYER);
  twin.castShadow = castShadow;
  return [mesh, twin];
}

function createSoftMesh(batch) {
  const baked = batch.build();
  if (!baked) return null;
  const mesh = new THREE.Mesh(baked.geometry, baked.materials);
  mesh.receiveShadow = true;
  return mesh;
}
