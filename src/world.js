import * as THREE from 'three';
import { OUTLINE_LAYER, outlineMaterial } from './inkPass.js';
import { prefersReducedMotion } from './settings.js';
import { createClouds, createIsles, createShrubs, createSunbeams, createWildlife } from './world/atmosphere.js';
import { GeometryBatch } from './world/geometryBatch.js';
import { GlowCollector } from './world/glow.js';
import { buildIsland } from './world/island.js';
import { LightPool } from './world/lights.js';
import { getMaterialKit, worldUniforms } from './world/materials.js';
import { createParticles } from './world/particles.js';
import { plantMeadow } from './world/plants.js';
import { buildProps } from './world/props.js';
import { dressRims } from './world/rims.js';
import { HEIGHT_STEP, STEP_RISE, TILE_SIZE, Terrain } from './world/terrain.js';
import { getTheme } from './world/themes.js';
import { Water } from './world/water.js';

// One battlefield: a floating island built from a map definition (data/chapters.js). All tiles and props are baked
// into a single mesh with one material per surface, so a map costs a few dozen draw calls whatever its size.

export { HEIGHT_STEP, TILE_SIZE };

const TERRAIN_INFO = {
  void: { label: 'Void', bonus: '' },
  shrine: { label: 'Sanctuary Shrine', bonus: '+8 HP/turn · +10% DEF' },
  stone: { label: 'Stone Ruins', bonus: '+10% DEF' },
  bridge: { label: 'Arch Bridge', bonus: '+5% DEF' },
  wood: { label: 'Timber Crossing', bonus: 'Exposed' },
  grass: { label: 'Highland Grass', bonus: 'Standard' },
};

const hitPoint = new THREE.Vector3();

export class DioramaWorld {
  constructor(scene, textures, mapDef) {
    this.scene = scene;
    this.mapDef = mapDef;
    this.w = mapDef.w;
    this.d = mapDef.d;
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
    this.root.add(this.worldGroup, ...this.getNonTerrainGroups());
    this.lightPool = new LightPool(this.root);

    this.build(getTheme(mapDef.theme), textures);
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
    ];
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
    const cell = this.mapDef.cells[gz]?.[gx];
    if (!cell || cell.t === 'void') return null;
    return { gx, gz, ...cell };
  }

  isWalkable(gx, gz) {
    const cell = this.getCell(gx, gz);
    return !!(cell && cell.t !== 'water' && !cell.blocked);
  }

  /** Where a unit stands on a tile; on stairs that is the middle step. */
  standPosition(gx, gz) {
    const cell = this.getCell(gx, gz);
    const position = this.gridToWorld(gx, gz, cell ? cell.h : 1);
    if (cell?.stair) position.y += STEP_RISE * 2;
    return position;
  }

  /** The walkable tile a raycaster points at, as { gx, gz }, or null. */
  pickTile({ ray }) {
    let nearest = null;
    let nearestDistance = Infinity;
    for (const solid of this.solids) {
      if (!ray.intersectBox(solid.box, hitPoint)) continue;
      const distance = hitPoint.distanceToSquared(ray.origin);
      if (distance >= nearestDistance) continue;
      nearest = solid;
      nearestDistance = distance;
    }
    return nearest?.walkable ? { gx: nearest.gx, gz: nearest.gz } : null;
  }

  /** Name and bonus of a tile. A map can rename its terrain with `terrainLabels`. */
  getTerrainInfo(gx, gz) {
    const kind = this.getCell(gx, gz)?.t ?? 'void';
    const { label, bonus } = TERRAIN_INFO[kind] ?? TERRAIN_INFO.grass;
    return { label: this.mapDef.terrainLabels?.[kind] ?? label, bonus };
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

  update(t, dt) {
    worldUniforms.uTime.value = t;
    worldUniforms.uDrift.value += dt * (prefersReducedMotion() ? 0.12 : 1);
    this.lightPool.update(t);
    for (const { axis, rotor, spin, bob, baseY } of this.movers) {
      rotor.rotation.y = worldUniforms.uDrift.value * spin;
      axis.position.y = baseY + Math.sin(t * 2.2) * bob;
    }
  }

  /** Frees everything this map created. Materials and paintings are shared by all maps and stay. */
  dispose() {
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
