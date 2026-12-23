import * as THREE from 'three';
import { prefersReducedMotion } from '../settings.js';
import { billboardMaterial, createBillboards } from './billboards.js';
import { hash2 } from './shapes.js';
import { HEIGHT_STEP } from './terrain.js';

// Living diorama atmosphere around the floating island:
// - Distant cruising 3D sky-skiffs / airships with glowing aether balloons & cloud wake
// - Spinning brass wind-turbines on Stormwall fortress ledges
// - Rising mist spray cascading below edge water tiles
// - Subtle organic brazier/torch light modulation
// - Reactive perched & gliding bird flock with scatterBirds(worldPos) startle flight

const SKY_SKIFF_THEMES = new Set(['harbor', 'stormwall', 'summit', 'citadel', 'highland']);

const rimMistMaterial = billboardMaterial({
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec3 spot;
    attribute vec3 drift;
    attribute vec4 look; // size, phase, pace, strength
    uniform float uDrift;
    varying vec2 vPlace;
    varying float vAge;
    varying float vPhase;
    varying float vStrength;
    void main() {
      float age = fract(uDrift * look.z + look.y);
      vec3 p = spot + drift * age;
      p.y += sin(age * 3.14159) * 0.24;
      p += (cameraRight() * position.x + cameraUp() * position.y) * look.x * (0.55 + age * 0.95);
      vPlace = position.xy * 2.0;
      vAge = age;
      vPhase = look.y;
      vStrength = look.w * sin(age * 3.14159);
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uNoise;
    uniform vec3 uAmbience;
    varying vec2 vPlace;
    varying float vAge;
    varying float vPhase;
    varying float vStrength;
    void main() {
      float wisp = texture2D(uNoise, vPlace * 0.11 + vPhase + vAge * 0.08).r;
      float puff = smoothstep(1.0, 0.12, length(vPlace) + (wisp - 0.5) * 0.95);
      float alpha = puff * vStrength * softEdge(0.45);
      if (alpha < 0.01) discard;
      vec3 mistColor = vec3(0.92, 0.98, 1.0) * mix(vec3(0.85), uAmbience, 0.55);
      gl_FragColor = vec4(mistColor * alpha, alpha * 0.65);
    }
  `,
});

const tmpPos = new THREE.Vector3();
const tmpNext = new THREE.Vector3();
const tmpDir = new THREE.Vector3();

/**
 * Adds Bravely Default / Octopath living diorama richness around the island.
 */
export class LivingBattleScenery {
  constructor(world, theme) {
    this.world = world;
    this.theme = theme;
    this.themeKey = world.mapDef?.theme || 'highland';
    this.mapId = world.mapDef?.id || '';
    this.group = new THREE.Group();
    this.group.name = 'LivingBattleScenery';

    this.skiffs = [];
    this.turbines = [];
    this.birds = [];
    this.mistMesh = null;
    this.sceneryTime = 0;
    this._ownedGeometries = [];
    this._ownedMaterials = [];

    this._buildSkySkiffs();
    this._buildWindTurbines();
    this._buildRimWaterfallMist();
    this._buildBirdFlock();
  }

  _trackMesh(mesh) {
    if (mesh.geometry) this._ownedGeometries.push(mesh.geometry);
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) this._ownedMaterials.push(mat);
    }
    return mesh;
  }

  _shouldSpawnSkiffs() {
    if (SKY_SKIFF_THEMES.has(this.themeKey)) return true;
    return /harbor|dock|stormwall|summit|citadel|highland/i.test(this.mapId);
  }

  _isStormwallMap() {
    return this.themeKey === 'stormwall' || /stormwall/i.test(this.mapId);
  }

  // -------------------------------------------------------------------------
  // 1. CRUISING DISTANT SKY-SKIFFS / AIRSHIPS
  // -------------------------------------------------------------------------
  _buildSkySkiffs() {
    if (!this._shouldSpawnSkiffs()) return;
    const reach = Math.hypot(this.world.w, this.world.d) * 0.5;
    const count = this.themeKey === 'harbor' || this._isStormwallMap() || /summit/i.test(this.mapId) ? 2 : 1;

    for (let i = 0; i < count; i++) {
      const ship = this._createSkiffMesh(i);
      this.group.add(ship.root);

      const dir = i % 2 === 0 ? 1 : -1;
      this.skiffs.push({
        ...ship,
        rx: reach + 4.8 + i * 2.1,
        rz: reach + 3.7 + i * 1.8,
        baseY: 2.1 + i * 1.15,
        speed: (0.095 - i * 0.022) * dir,
        phase: i * 2.95 + 0.65,
        bobAmp: 0.24 + i * 0.08,
      });
    }
  }

  _createSkiffMesh(index) {
    const root = new THREE.Group();
    const hullColor = index === 0 ? 0x9b643b : 0x6f4d3a;
    const balloonColor = index === 0 ? 0xf6e6c4 : 0xd96b54;
    const trimColor = 0xe0ae4a;

    const hullMat = new THREE.MeshLambertMaterial({ color: hullColor });
    const deckMat = new THREE.MeshLambertMaterial({ color: 0xc99c68 });
    const balloonMat = new THREE.MeshLambertMaterial({ color: balloonColor });
    const trimMat = new THREE.MeshLambertMaterial({ color: trimColor });
    const sailMat = new THREE.MeshLambertMaterial({ color: 0xfff4dd, side: THREE.DoubleSide });
    const crystalMat = new THREE.MeshBasicMaterial({ color: index === 0 ? 0x74f2ff : 0xffdf7a });
    const wakeMat = new THREE.MeshBasicMaterial({
      color: 0xf4fbff,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this._ownedMaterials.push(hullMat, deckMat, balloonMat, trimMat, sailMat, crystalMat, wakeMat);

    // Tapered painted boat hull (+z is forward)
    const hullGeo = new THREE.BoxGeometry(0.38, 0.22, 1.15);
    const hull = this._trackMesh(new THREE.Mesh(hullGeo, hullMat));
    root.add(hull);

    const bowGeo = new THREE.ConeGeometry(0.22, 0.48, 4);
    bowGeo.rotateY(Math.PI / 4);
    bowGeo.rotateX(Math.PI / 2);
    const bow = this._trackMesh(new THREE.Mesh(bowGeo, hullMat));
    bow.position.set(0, 0.01, 0.8);
    root.add(bow);

    const cabinGeo = new THREE.BoxGeometry(0.28, 0.16, 0.34);
    const cabin = this._trackMesh(new THREE.Mesh(cabinGeo, deckMat));
    cabin.position.set(0, 0.16, -0.32);
    root.add(cabin);

    // Glowing aether balloon overhead
    const balloonGeo = new THREE.SphereGeometry(0.42, 12, 10);
    balloonGeo.scale(0.86, 0.72, 1.85);
    const balloon = this._trackMesh(new THREE.Mesh(balloonGeo, balloonMat));
    balloon.position.set(0, 0.74, 0.04);
    root.add(balloon);

    // Brass balloon ribs & rigging struts
    for (const zOff of [-0.32, 0.04, 0.4]) {
      const rib = this._trackMesh(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.018, 5, 14), trimMat));
      rib.scale.set(1.06, 0.88, 1);
      rib.position.set(0, 0.74, zOff);
      root.add(rib);
    }
    for (const sx of [-0.14, 0.14]) {
      for (const sz of [-0.26, 0.26]) {
        const strut = this._trackMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.56, 4), trimMat));
        strut.position.set(sx, 0.36, sz);
        root.add(strut);
      }
    }

    // Side stabilizer fins & tail sail
    for (const sx of [-1, 1]) {
      const fin = this._trackMesh(new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.2), sailMat));
      fin.rotation.x = Math.PI / 2;
      fin.rotation.z = sx * -0.22;
      fin.position.set(sx * 0.36, 0.02, -0.1);
      root.add(fin);
    }
    const rudder = this._trackMesh(new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.36), sailMat));
    rudder.rotation.y = Math.PI / 2;
    rudder.position.set(0, 0.28, -0.74);
    root.add(rudder);

    // Glowing lift crystal beneath keel
    const crystal = this._trackMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), crystalMat));
    crystal.position.set(0, -0.2, 0.06);
    root.add(crystal);

    // Trailing soft cloud-wake puffs
    const wakeGeo = new THREE.SphereGeometry(0.14, 7, 6);
    this._ownedGeometries.push(wakeGeo);
    const wakes = [];
    for (let k = 0; k < 5; k++) {
      const puff = new THREE.Mesh(wakeGeo, wakeMat);
      puff.position.set(0, 0.05, -0.95 - k * 0.44);
      const s = 0.7 + k * 0.24;
      puff.scale.set(s * 0.9, s * 0.65, s * 1.35);
      root.add(puff);
      wakes.push(puff);
    }

    const scale = index === 0 ? 1.05 : 0.82;
    root.scale.setScalar(scale);
    return { root, crystal, wakes };
  }

  // -------------------------------------------------------------------------
  // 2. SPINNING BRASS WIND-TURBINES (Stormwall Fortress Ledges)
  // -------------------------------------------------------------------------
  _buildWindTurbines() {
    if (!this._isStormwallMap()) return;
    const halfW = this.world.w * 0.5;
    const mounts = [
      { side: -1, x: -(halfW + 0.72), y: 2.3 * HEIGHT_STEP, z: -0.65 },
      { side: 1, x: halfW + 0.72, y: 2.3 * HEIGHT_STEP, z: -0.65 },
    ];

    for (const mount of mounts) {
      const turbine = this._createTurbineMesh(mount.side);
      turbine.root.position.set(mount.x, mount.y, mount.z);
      this.group.add(turbine.root);
      this.turbines.push({
        ...turbine,
        dir: mount.side,
        phase: mount.side > 0 ? 1.2 : 0,
      });
    }
  }

  _createTurbineMesh(side) {
    const root = new THREE.Group();
    const brassMat = new THREE.MeshLambertMaterial({ color: 0xdda844 });
    const darkBrassMat = new THREE.MeshLambertMaterial({ color: 0x8f662c });
    const ironMat = new THREE.MeshLambertMaterial({ color: 0x45413e });
    const vaneMat = new THREE.MeshLambertMaterial({ color: 0xf4e3be, side: THREE.DoubleSide });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x74f2ff });
    this._ownedMaterials.push(brassMat, darkBrassMat, ironMat, vaneMat, coreMat);

    // Cantilevered iron mounting bracket reaching inward toward the cliff face
    const arm = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 0.16), ironMat));
    arm.position.set(-side * 0.5, 0, 0);
    root.add(arm);

    const brace = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.11, 0.11), ironMat));
    brace.position.set(-side * 0.48, -0.34, 0);
    brace.rotation.z = side * 0.62;
    root.add(brace);

    // Dynamo hub housing + glowing aether core
    const hub = this._trackMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.42, 10), darkBrassMat));
    hub.rotation.z = Math.PI / 2;
    root.add(hub);

    const glowRing = this._trackMesh(new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.032, 6, 16), coreMat));
    glowRing.rotation.y = Math.PI / 2;
    glowRing.position.x = side * 0.14;
    root.add(glowRing);

    // Spinning rotor wheel (rotates around X axis, facing outward from fortress flanks!)
    const rotor = new THREE.Group();
    rotor.position.x = side * 0.26;
    root.add(rotor);

    const radius = 1.28;
    const outerRim = this._trackMesh(new THREE.Mesh(new THREE.TorusGeometry(radius, 0.048, 6, 24), brassMat));
    outerRim.rotation.y = Math.PI / 2;
    rotor.add(outerRim);

    const innerRim = this._trackMesh(new THREE.Mesh(new THREE.TorusGeometry(radius * 0.52, 0.03, 5, 18), darkBrassMat));
    innerRim.rotation.y = Math.PI / 2;
    rotor.add(innerRim);

    const cap = this._trackMesh(new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.3, 8), brassMat));
    cap.rotation.z = -side * (Math.PI / 2);
    cap.position.x = side * 0.16;
    rotor.add(cap);

    const blades = 8;
    const spokeGeo = new THREE.CylinderGeometry(0.022, 0.026, radius * 2, 5);
    const vaneGeo = new THREE.BoxGeometry(0.03, radius * 0.72, 0.28);
    this._ownedGeometries.push(spokeGeo, vaneGeo);
    for (let i = 0; i < blades; i++) {
      const angle = (i / blades) * Math.PI * 2;
      if (i < blades / 2) {
        const spoke = new THREE.Mesh(spokeGeo, darkBrassMat);
        spoke.rotation.x = angle;
        rotor.add(spoke);
      }
      const bladePivot = new THREE.Group();
      bladePivot.rotation.x = angle;
      const vane = new THREE.Mesh(vaneGeo, vaneMat);
      vane.position.set(0, radius * 0.62, 0.06);
      vane.rotation.y = side * 0.42;
      bladePivot.add(vane);
      rotor.add(bladePivot);
    }

    return { root, rotor, glowRing };
  }

  // -------------------------------------------------------------------------
  // 3. WATERFALL RIM MIST SPRAY (Edge water tiles cascading below the cliff)
  // -------------------------------------------------------------------------
  _buildRimWaterfallMist() {
    const { w, d } = this.world;
    const edgeWater = [];
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    this.world.terrain.forEachCell((cell) => {
      if (cell.t !== 'water') return;
      const onMapBorder = cell.gx === 0 || cell.gx === w - 1 || cell.gz === 0 || cell.gz === d - 1;
      const openDir = dirs.find(([dx, dz]) => !this.world.getCell(cell.gx + dx, cell.gz + dz));
      if (!onMapBorder && !openDir) return;
      const dx = openDir ? openDir[0] : cell.gx === 0 ? -1 : cell.gx === w - 1 ? 1 : 0;
      const dz = openDir ? openDir[1] : cell.gz === 0 ? -1 : cell.gz === d - 1 ? 1 : 0;
      edgeWater.push({ cell, dx, dz });
    });

    if (edgeWater.length === 0) return;

    const mist = { spot: [], drift: [], look: [] };
    const stride = Math.max(1, Math.ceil(edgeWater.length / 10));
    let seed = 1;
    for (let idx = 0; idx < edgeWater.length; idx += stride) {
      const { cell, dx, dz } = edgeWater[idx];
      const pos = this.world.gridToWorld(cell.gx, cell.gz, cell.h);
      const waterY = this.world.terrain.waterLevelAt(cell.gx, cell.gz) ?? pos.y + 0.18;
      for (let p = 0; p < 5; p++) {
        seed++;
        const across = (hash2(seed, 1) - 0.5) * 0.85;
        const drop = 0.28 + hash2(seed, 2) * 1.15;
        mist.spot.push([
          pos.x + dx * 0.62 - dz * across,
          waterY - drop,
          pos.z + dz * 0.62 + dx * across,
        ]);
        mist.drift.push([
          dx * (0.48 + hash2(seed, 3) * 0.35),
          0.55 + hash2(seed, 4) * 0.45,
          dz * (0.48 + hash2(seed, 3) * 0.35),
        ]);
        mist.look.push([
          0.42 + hash2(seed, 5) * 0.52,
          hash2(seed, 6),
          0.26 + hash2(seed, 7) * 0.18,
          0.24 + hash2(seed, 8) * 0.16,
        ]);
      }
    }

    this.mistMesh = createBillboards(mist, rimMistMaterial, 4);
    if (this.mistMesh) this.group.add(this.mistMesh);
  }

  // -------------------------------------------------------------------------
  // 4. REACTIVE PAINTED BIRD FLOCK + scatterBirds(worldPos)
  // -------------------------------------------------------------------------
  _buildBirdFlock() {
    const reach = Math.hypot(this.world.w, this.world.d) * 0.5;
    const birdTint = this.theme?.wildlife?.birds?.color ?? 0xffffff;
    const accentTint = this.themeKey === 'canyon' ? 0x8f5b52 : this.themeKey === 'observatory' ? 0xffe6a6 : 0xd8eaf8;

    // Locate quiet outer rim perch spots (edge tiles, avoiding central combat lanes)
    const rimCells = [];
    this.world.terrain.forEachCell((cell) => {
      if (cell.t === 'water' || cell.t === 'void') return;
      const isRim =
        !this.world.getCell(cell.gx - 1, cell.gz) ||
        !this.world.getCell(cell.gx + 1, cell.gz) ||
        !this.world.getCell(cell.gx, cell.gz - 1) ||
        !this.world.getCell(cell.gx, cell.gz + 1);
      if (isRim) rimCells.push(cell);
    });

    const birdCount = 5;
    for (let i = 0; i < birdCount; i++) {
      const birdMesh = this._createBirdMesh(i % 2 === 0 ? birdTint : accentTint);
      this.group.add(birdMesh.root);

      const startPerched = i < 2 && rimCells.length > 0;
      const perchCell = rimCells.length > 0 ? rimCells[Math.floor(hash2(i * 19, 7) * rimCells.length)] : null;
      const perchPos = perchCell
        ? this.world.gridToWorld(perchCell.gx, perchCell.gz, perchCell.h).add(
            new THREE.Vector3((hash2(i, 2) - 0.5) * 0.34, 0.08, (hash2(i, 3) - 0.5) * 0.34)
          )
        : new THREE.Vector3(reach * 0.85, 1.5, 0);

      const angle = (i / birdCount) * Math.PI * 2 + 0.4;
      const radius = reach + 0.9 + (i % 3) * 0.85;
      const alt = 2.6 + (i % 3) * 0.65;

      const bird = {
        ...birdMesh,
        mode: startPerched ? 'perched' : 'gliding',
        perchPos,
        orbitRadius: radius,
        orbitAlt: alt,
        orbitAngle: angle,
        orbitSpeed: (0.28 + (i % 2) * 0.08) * (i % 2 === 0 ? 1 : -1),
        phase: i * 1.73,
        scatterTimer: 0,
        scatterVel: new THREE.Vector3(),
        flapRate: 8.5,
      };
      if (startPerched) {
        bird.root.position.copy(perchPos);
      } else {
        bird.root.position.set(Math.cos(angle) * radius, alt, Math.sin(angle) * radius);
      }
      this.birds.push(bird);
    }
  }

  _createBirdMesh(colorHex) {
    const root = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color: colorHex });
    const wingMat = new THREE.MeshLambertMaterial({ color: colorHex, side: THREE.DoubleSide });
    const beakMat = new THREE.MeshLambertMaterial({ color: 0xe6a83c });
    this._ownedMaterials.push(bodyMat, wingMat, beakMat);

    // Compact painted spindle body (+z forward)
    const bodyGeo = new THREE.ConeGeometry(0.06, 0.24, 5);
    bodyGeo.rotateX(Math.PI / 2);
    const body = this._trackMesh(new THREE.Mesh(bodyGeo, bodyMat));
    root.add(body);

    const beak = this._trackMesh(new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.07, 4).rotateX(Math.PI / 2), beakMat));
    beak.position.set(0, 0.01, 0.14);
    root.add(beak);

    const tail = this._trackMesh(new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.12), wingMat));
    tail.rotation.x = Math.PI / 2;
    tail.position.set(0, 0.01, -0.14);
    root.add(tail);

    const wingGeoL = new THREE.PlaneGeometry(0.24, 0.1);
    wingGeoL.translate(-0.12, 0, 0);
    const wingGeoR = new THREE.PlaneGeometry(0.24, 0.1);
    wingGeoR.translate(0.12, 0, 0);
    this._ownedGeometries.push(wingGeoL, wingGeoR);

    const leftWing = new THREE.Group();
    leftWing.position.set(-0.03, 0.02, 0.02);
    leftWing.add(new THREE.Mesh(wingGeoL, wingMat));
    leftWing.children[0].rotation.x = Math.PI / 2;

    const rightWing = new THREE.Group();
    rightWing.position.set(0.03, 0.02, 0.02);
    rightWing.add(new THREE.Mesh(wingGeoR, wingMat));
    rightWing.children[0].rotation.x = Math.PI / 2;

    root.add(leftWing, rightWing);
    root.scale.setScalar(1.08);
    return { root, leftWing, rightWing };
  }

  /**
   * Startles nearby birds into an energetic skyward swoop away from `worldPos`.
   * Accepts a THREE.Vector3, `{ x, y, z }`, `{ gx, gz }`, or omits to scatter from island center.
   */
  scatterBirds(worldPos = null) {
    if (this.birds.length === 0) return;
    let origin = tmpPos.set(0, 1, 0);
    if (worldPos) {
      if (typeof worldPos.x === 'number' && typeof worldPos.z === 'number') {
        origin.set(worldPos.x, worldPos.y ?? 1, worldPos.z);
      } else if (typeof worldPos.gx === 'number' && typeof worldPos.gz === 'number') {
        origin.copy(this.world.standPosition(worldPos.gx, worldPos.gz));
      }
    }

    const reduced = prefersReducedMotion();
    const speedScale = reduced ? 0.35 : 1;

    // Sort by distance so at least 3 nearby birds always startle dramatically
    const ranked = this.birds
      .map((bird) => ({ bird, dist: bird.root.position.distanceTo(origin) }))
      .sort((a, b) => a.dist - b.dist);

    ranked.forEach(({ bird, dist }, rank) => {
      if (rank >= 3 && dist > 9.5) return;
      tmpDir.copy(bird.root.position).sub(origin);
      tmpDir.y = 0;
      if (tmpDir.lengthSq() < 0.01) {
        tmpDir.set(Math.cos(bird.phase), 0, Math.sin(bird.phase));
      } else {
        tmpDir.normalize();
      }
      bird.mode = 'scattered';
      bird.scatterTimer = 2.6 + (rank % 3) * 0.45;
      bird.flapRate = 22;
      bird.scatterVel.set(
        (tmpDir.x * (3.6 + (rank % 2) * 0.9) + Math.cos(bird.phase * 3) * 0.6) * speedScale,
        (2.8 + (rank % 3) * 0.55) * speedScale,
        (tmpDir.z * (3.6 + (rank % 2) * 0.9) + Math.sin(bird.phase * 3) * 0.6) * speedScale
      );
    });
  }

  // -------------------------------------------------------------------------
  // UPDATE & DISPOSAL
  // -------------------------------------------------------------------------
  update(elapsed, dt) {
    const reduced = prefersReducedMotion();
    const stepDt = Math.min(dt, 0.1);
    this.sceneryTime += stepDt * (reduced ? 0.18 : 1);
    const t = this.sceneryTime;

    // 1. Update cruising distant sky-skiffs
    for (const skiff of this.skiffs) {
      const a = t * skiff.speed + skiff.phase;
      const nextA = a + Math.sign(skiff.speed) * 0.06;
      tmpPos.set(Math.cos(a) * skiff.rx, skiff.baseY + Math.sin(t * 0.7 + skiff.phase) * skiff.bobAmp, Math.sin(a) * skiff.rz);
      tmpNext.set(
        Math.cos(nextA) * skiff.rx,
        skiff.baseY + Math.sin((t + 0.12) * 0.7 + skiff.phase) * skiff.bobAmp,
        Math.sin(nextA) * skiff.rz
      );
      skiff.root.position.copy(tmpPos);
      skiff.root.lookAt(tmpNext);
      skiff.root.rotation.z += Math.sin(t * 0.9 + skiff.phase) * 0.07;
      skiff.crystal.rotation.y = t * 2.4;
      for (let k = 0; k < skiff.wakes.length; k++) {
        const puff = skiff.wakes[k];
        const drift = Math.sin(t * 2.5 - k * 0.9 + skiff.phase) * 0.07;
        puff.position.x = drift;
        puff.position.y = 0.04 + Math.cos(t * 1.9 - k * 0.7) * 0.05;
      }
    }

    // 2. Spin brass wind-turbines on Stormwall ledges
    const windBoost = this.world.weather === 'gale' ? 1.85 : 1.0;
    for (const turbine of this.turbines) {
      turbine.rotor.rotation.x += stepDt * (reduced ? 0.35 : 2.15 * windBoost) * turbine.dir;
      const hum = 0.78 + 0.22 * Math.sin(elapsed * 4.5 + turbine.phase);
      turbine.glowRing.scale.setScalar(0.95 + hum * 0.08);
    }

    // 3. Gentle warm flicker modulation on brazier/torch lights in world.lightPool
    const pool = this.world.lightPool;
    if (pool?.sources && pool?.lights && !reduced) {
      for (let i = 0; i < pool.sources.length; i++) {
        const src = pool.sources[i];
        const light = pool.lights[i];
        if (!src || !light || src.flicker <= 0) continue;
        const crackle =
          Math.sin(elapsed * 7.8 + src.phase * 1.7) * 0.06 +
          Math.sin(elapsed * 19.3 + src.phase * 3.1) * 0.04;
        light.intensity = Math.max(0.05, light.intensity * (1 + crackle * src.flicker));
      }
    }

    // 4. Update reactive bird flock
    for (const bird of this.birds) {
      if (bird.mode === 'scattered') {
        bird.scatterTimer -= stepDt;
        bird.root.position.addScaledVector(bird.scatterVel, stepDt);
        bird.scatterVel.y -= stepDt * (reduced ? 0.25 : 0.75);
        // Bank gently outward along velocity
        tmpNext.copy(bird.root.position).add(bird.scatterVel);
        bird.root.lookAt(tmpNext);
        const flap = Math.sin(elapsed * bird.flapRate + bird.phase) * 0.82;
        bird.leftWing.rotation.z = flap;
        bird.rightWing.rotation.z = -flap;
        if (bird.scatterTimer <= 0) {
          bird.mode = 'gliding';
          bird.orbitAngle = Math.atan2(bird.root.position.z, bird.root.position.x);
          bird.flapRate = 8.5;
        }
      } else if (bird.mode === 'perched') {
        const hop = Math.max(0, Math.sin(t * 2.4 + bird.phase * 4.0) - 0.82) * 0.35;
        bird.root.position.set(bird.perchPos.x, bird.perchPos.y + hop, bird.perchPos.z);
        bird.root.rotation.set(0, Math.sin(t * 0.8 + bird.phase) * 0.9, 0);
        const ruffle = hop > 0.01 ? Math.sin(elapsed * 18) * 0.45 : -0.45;
        bird.leftWing.rotation.z = ruffle;
        bird.rightWing.rotation.z = -ruffle;
      } else {
        bird.orbitAngle += stepDt * bird.orbitSpeed * (reduced ? 0.2 : 1);
        const a = bird.orbitAngle;
        const targetX = Math.cos(a) * bird.orbitRadius;
        const targetZ = Math.sin(a) * bird.orbitRadius * 0.88;
        const targetY = bird.orbitAlt + Math.sin(t * 1.4 + bird.phase) * 0.28;
        tmpPos.set(targetX, targetY, targetZ);
        bird.root.position.lerp(tmpPos, Math.min(1, stepDt * 2.4));
        const ahead = a + Math.sign(bird.orbitSpeed) * 0.12;
        tmpNext.set(
          Math.cos(ahead) * bird.orbitRadius,
          bird.orbitAlt + Math.sin((t + 0.2) * 1.4 + bird.phase) * 0.28,
          Math.sin(ahead) * bird.orbitRadius * 0.88
        );
        bird.root.lookAt(tmpNext);
        const glide = 0.22 + 0.78 * Math.max(0, Math.sin(t * 0.75 + bird.phase));
        const flap = Math.sin(elapsed * bird.flapRate + bird.phase) * 0.56 * glide + 0.08;
        bird.leftWing.rotation.z = flap;
        bird.rightWing.rotation.z = -flap;
      }
    }
  }

  dispose() {
    if (this.mistMesh) {
      this.mistMesh.geometry?.dispose();
      this.mistMesh = null;
    }
    const geoSet = new Set(this._ownedGeometries);
    const matSet = new Set(this._ownedMaterials);
    for (const geo of geoSet) geo.dispose();
    for (const mat of matSet) mat.dispose();
    this._ownedGeometries.length = 0;
    this._ownedMaterials.length = 0;
    this.skiffs.length = 0;
    this.turbines.length = 0;
    this.birds.length = 0;
    this.group.clear();
  }
}
