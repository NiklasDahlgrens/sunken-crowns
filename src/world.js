import * as THREE from 'three';

export const TILE_SIZE = 1.0;
export const HEIGHT_STEP = 0.46;

function hash2(x, z) {
  return Math.abs(Math.sin(x * 127.1 + z * 311.7) * 43758.5453) % 1;
}

export class DioramaWorld {
  constructor(scene, textures, mapDef) {
    this.scene = scene;
    this.textures = textures;
    this.mapDef = mapDef;
    this.w = mapDef.w;
    this.d = mapDef.d;

    this.root = new THREE.Group();
    this.worldGroup = new THREE.Group();
    this.foliageGroup = new THREE.Group();
    this.wildlifeGroup = new THREE.Group();
    this.horizonGroup = new THREE.Group();
    this.cloudGroup = new THREE.Group();
    this.sunbeams = new THREE.Group();
    this.dustGroup = new THREE.Group();
    this.lights = [];

    this.root.add(
      this.worldGroup,
      this.foliageGroup,
      this.wildlifeGroup,
      this.horizonGroup,
      this.cloudGroup,
      this.sunbeams,
      this.dustGroup
    );
    scene.add(this.root);

    this.pickableMeshes = [];
    this.animated = {
      waterTex: textures.waterSurface,
      waterfallTex: textures.waterfallTex,
      banners: [],
      clouds: [],
      foamPuffs: [],
      dustMotes: [],
      braziers: [],
      birds: [],
      butterflies: [],
      paintedFoliage: [],
      obeliskCrystal: null,
      obeliskLight: null,
      foliageGroup: this.foliageGroup,
      wildlifeGroup: this.wildlifeGroup,
      horizonGroup: this.horizonGroup,
      cloudGroup: this.cloudGroup,
      sunbeams: this.sunbeams,
      dustGroup: this.dustGroup,
    };

    this.build();
  }

  getNonTerrainGroups() {
    return [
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
    const c = this.mapDef.cells[gz]?.[gx];
    if (!c || c.t === 'void') return null;
    return { gx, gz, ...c };
  }

  isWalkable(gx, gz) {
    const c = this.getCell(gx, gz);
    return !!(c && c.t !== 'water' && !c.blocked);
  }

  /** Where a unit stands on a tile. */
  standPosition(gx, gz) {
    const cell = this.getCell(gx, gz);
    const position = this.gridToWorld(gx, gz, cell ? cell.h : 1);
    if (cell?.stair) position.y += 0.2;
    return position;
  }

  /** The tile under a raycaster's ray, as { gx, gz }, or null. */
  pickTile(raycaster) {
    const hit = raycaster.intersectObjects(this.pickableMeshes, false)[0];
    if (!hit) return null;
    const { gx, gz } = hit.object.userData;
    return { gx, gz };
  }

  getTerrainInfo(gx, gz) {
    const c = this.getCell(gx, gz);
    if (!c) return { label: 'Void', bonus: '' };
    if (c.t === 'shrine') return { label: 'Sanctuary Shrine', bonus: '+8 HP/turn · +10% DEF' };
    if (c.t === 'stone') return { label: 'Stone Ruins', bonus: '+10% DEF' };
    if (c.t === 'bridge') return { label: 'Arch Bridge', bonus: '+5% DEF' };
    if (c.t === 'wood') return { label: 'Timber Crossing', bonus: 'Exposed' };
    return { label: 'Highland Grass', bonus: 'Standard' };
  }

  build() {
    const textures = this.textures;
    const props = this.mapDef.props || {};

    const matGrassTops = textures.grassVariants.map(
      (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.9, metalness: 0.0 })
    );
    const matStoneTops = textures.stoneVariants.map(
      (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.86, metalness: 0.02 })
    );
    const matShrineTop = new THREE.MeshStandardMaterial({
      map: textures.shrineTop,
      roughness: 0.82,
      metalness: 0.05,
    });
    const matGrassSide = new THREE.MeshStandardMaterial({
      map: textures.grassCliffSide,
      roughness: 0.92,
      metalness: 0.0,
    });
    const matRockUnder = new THREE.MeshStandardMaterial({
      map: textures.rockUnderside,
      roughness: 0.94,
      metalness: 0.0,
    });
    const matStoneWall = new THREE.MeshStandardMaterial({
      map: textures.stoneWall,
      roughness: 0.88,
      metalness: 0.02,
    });
    const matWood = new THREE.MeshStandardMaterial({
      map: textures.woodPlanks,
      roughness: 0.85,
      metalness: 0.04,
    });
    const matWater = new THREE.MeshStandardMaterial({
      map: textures.waterSurface,
      roughness: 0.22,
      metalness: 0.1,
      transparent: true,
      opacity: 0.88,
    });
    const matWaterfall = new THREE.MeshBasicMaterial({
      map: textures.waterfallTex,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    });
    const matFoliageDark = new THREE.MeshStandardMaterial({ color: 0x458932, roughness: 0.88 });
    const matFoliageMid = new THREE.MeshStandardMaterial({ color: 0x67b342, roughness: 0.86 });
    const matFoliageSun = new THREE.MeshStandardMaterial({ color: 0x97da5d, roughness: 0.82 });
    const matIron = new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.55, metalness: 0.45 });

    // 1. Terraced Terrain Columns & Carved 3-Step Staircases
    for (let gz = 0; gz < this.d; gz++) {
      for (let gx = 0; gx < this.w; gx++) {
        const cell = this.getCell(gx, gz);
        if (!cell) continue;
        const pos = this.gridToWorld(gx, gz, 0);
        const variantIdx = (gx * 3 + gz * 5) % 4;

        if (cell.t === 'water') {
          const bedH = Math.max(0.45, (cell.h + 0.5) * HEIGHT_STEP);
          const bed = new THREE.Mesh(
            new THREE.BoxGeometry(TILE_SIZE + 0.01, bedH, TILE_SIZE + 0.01),
            matRockUnder
          );
          bed.position.set(pos.x, bedH / 2 - 0.52, pos.z);
          bed.receiveShadow = true;
          this.worldGroup.add(bed);

          const waterY = cell.h * HEIGHT_STEP + 0.18;
          const wMesh = new THREE.Mesh(
            new THREE.BoxGeometry(TILE_SIZE + 0.02, 0.22, TILE_SIZE + 0.02),
            matWater
          );
          wMesh.position.set(pos.x, waterY - 0.11, pos.z);
          wMesh.receiveShadow = true;
          this.worldGroup.add(wMesh);
        } else if (cell.t === 'bridge') {
          const wMesh = new THREE.Mesh(
            new THREE.BoxGeometry(TILE_SIZE + 0.02, 0.22, TILE_SIZE + 0.02),
            matWater
          );
          wMesh.position.set(pos.x, 0.07, pos.z);
          wMesh.receiveShadow = true;
          this.worldGroup.add(wMesh);

          const deckY = cell.h * HEIGHT_STEP;
          const hitDeck = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, 0.18, TILE_SIZE), [
            matStoneWall, matStoneWall, matStoneTops[variantIdx], matStoneWall, matStoneWall, matStoneWall,
          ]);
          hitDeck.position.set(pos.x, deckY - 0.09, pos.z);
          hitDeck.castShadow = true;
          hitDeck.receiveShadow = true;
          hitDeck.userData = { gx, gz, isTile: true };
          this.worldGroup.add(hitDeck);
          this.pickableMeshes.push(hitDeck);
        } else if (cell.t === 'wood') {
          const deckY = cell.h * HEIGHT_STEP;
          const deck = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, 0.16, TILE_SIZE * 0.94), matWood);
          deck.position.set(pos.x, deckY - 0.08, pos.z);
          deck.castShadow = true;
          deck.receiveShadow = true;
          deck.userData = { gx, gz, isTile: true };
          this.worldGroup.add(deck);
          this.pickableMeshes.push(deck);

          [-0.36, 0.36].forEach((oz) => {
            const beam = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, 0.12, 0.12), matWood);
            beam.position.set(pos.x, deckY - 0.2, pos.z + oz);
            beam.castShadow = true;
            this.worldGroup.add(beam);
          });

          // If over water gorge (adjacent water), put sparkling water below!
          const adjWater =
            this.getCell(gx - 1, gz)?.t === 'water' || this.getCell(gx + 1, gz)?.t === 'water';
          if (adjWater) {
            const wMesh = new THREE.Mesh(
              new THREE.BoxGeometry(TILE_SIZE + 0.02, 0.22, TILE_SIZE + 0.02),
              matWater
            );
            wMesh.position.set(pos.x, 0.07, pos.z);
            this.worldGroup.add(wMesh);
          } else {
            const baseH = (cell.h - 1) * HEIGHT_STEP + 0.45;
            const base = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, baseH, TILE_SIZE), matRockUnder);
            base.position.set(pos.x, baseH / 2 - 0.5, pos.z);
            base.receiveShadow = true;
            this.worldGroup.add(base);
          }
        } else {
          const topY = cell.h * HEIGHT_STEP;
          const baseDepth = 0.52;
          const totalH = topY + baseDepth;
          const geo = new THREE.BoxGeometry(TILE_SIZE, totalH, TILE_SIZE);

          const topMat =
            cell.t === 'grass'
              ? matGrassTops[variantIdx]
              : cell.t === 'shrine'
              ? matShrineTop
              : matStoneTops[variantIdx];
          const sideMat = cell.t === 'grass' ? matGrassSide : matStoneWall;

          const mesh = new THREE.Mesh(geo, [sideMat, sideMat, topMat, matRockUnder, sideMat, sideMat]);
          mesh.position.set(pos.x, topY - totalH / 2, pos.z);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.userData = { gx, gz, isTile: true };
          this.worldGroup.add(mesh);
          if (!cell.blocked) this.pickableMeshes.push(mesh);

          if (cell.ford) {
            const rim = new THREE.Mesh(
              new THREE.BoxGeometry(TILE_SIZE + 0.04, 0.18, TILE_SIZE + 0.04),
              matWater
            );
            rim.position.set(pos.x, 0.09, pos.z);
            this.worldGroup.add(rim);
          }

          // Carved 3-step sandstone stairs ascending north (-z)
          if (cell.stair === 'n') {
            for (let s = 0; s < 3; s++) {
              const stepH = ((s + 1) / 3) * HEIGHT_STEP * 0.85;
              const stepD = TILE_SIZE / 3;
              const step = new THREE.Mesh(
                new THREE.BoxGeometry(TILE_SIZE * 0.96, stepH, stepD),
                matStoneTops[(variantIdx + s) % 4]
              );
              step.position.set(pos.x, topY + stepH / 2, pos.z + 0.33 - s * stepD);
              step.castShadow = true;
              step.receiveShadow = true;
              this.worldGroup.add(step);
            }
          }
        }
      }
    }

    // 2. Sculpted Cohesive Floating-Island Craggy Cliff Underside
    const rockMasses = [
      [0.0, -1.35, 0.0, 4.1, 1.85, 3.1, 0.15],
      [-1.4, -1.65, 0.9, 2.7, 1.9, 2.3, 0.45],
      [1.6, -1.55, -0.7, 3.0, 1.8, 2.4, -0.3],
      [-3.4, -0.95, 1.2, 1.55, 1.35, 1.55, 0.8],
      [-2.4, -1.25, 2.4, 1.75, 1.5, 1.5, 0.2],
      [-0.5, -1.3, 2.9, 1.85, 1.55, 1.35, -0.4],
      [1.8, -1.1, 2.1, 1.7, 1.35, 1.4, 0.55],
      [3.2, -0.9, 0.8, 1.55, 1.3, 1.45, -0.6],
      [3.5, -0.9, -1.2, 1.5, 1.35, 1.45, 0.3],
      [1.9, -1.0, -2.5, 1.85, 1.45, 1.35, 0.7],
      [-0.6, -1.0, -2.6, 1.85, 1.4, 1.4, -0.2],
      [-2.6, -0.9, -1.5, 1.6, 1.25, 1.45, 0.4],
      [-0.7, -2.55, 0.4, 1.35, 1.55, 1.25, 0.3],
      [0.9, -2.35, -0.2, 1.25, 1.45, 1.15, -0.5],
      [-0.1, -2.9, 0.1, 0.75, 1.15, 0.75, 0.9],
    ];

    rockMasses.forEach(([x, y, z, sx, sy, sz, rotY]) => {
      const geo = new THREE.DodecahedronGeometry(1.0, 1);
      const posAttr = geo.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        let vx = posAttr.getX(i);
        let vy = posAttr.getY(i);
        let vz = posAttr.getZ(i);
        if (vy > 0.25) vy = 0.25;
        if (vy < 0) {
          const taper = 1 + vy * 0.58;
          vx *= taper;
          vz *= taper;
        }
        const jitter = 0.86 + hash2(vx * 7 + x, vz * 9 + z) * 0.26;
        posAttr.setXYZ(i, vx * jitter, vy, vz * jitter);
      }
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, matRockUnder);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      m.receiveShadow = true;
      this.worldGroup.add(m);
    });

    // 3. Curved Romanesque Stone Arch Bridge (if configured)
    if (props.bridgeArch) {
      const ba = props.bridgeArch;
      const bridgeGroup = new THREE.Group();
      const bp = this.gridToWorld(ba.gx, ba.gz, 0);
      const deckY = ba.h * HEIGHT_STEP;
      bridgeGroup.position.set(bp.x, 0, bp.z);

      const archShape = new THREE.Shape();
      archShape.moveTo(-0.62, 0.0);
      archShape.lineTo(-0.62, deckY + 0.18);
      archShape.quadraticCurveTo(0, deckY + 0.34, 0.62, deckY + 0.18);
      archShape.lineTo(0.62, 0.0);
      archShape.lineTo(0.38, 0.0);
      archShape.absarc(0, 0.08, 0.38, 0, Math.PI, false);
      archShape.lineTo(-0.62, 0.0);

      const archGeo = new THREE.ExtrudeGeometry(archShape, {
        depth: 0.18,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 2,
      });
      archGeo.rotateY(Math.PI / 2);

      const halfSpan = ba.span === 2 ? 1.0 : 0.5;
      [-halfSpan - 0.02, halfSpan - 0.16].forEach((ox) => {
        const side = new THREE.Mesh(archGeo, matStoneWall);
        side.position.set(ox, 0, 0);
        side.castShadow = true;
        side.receiveShadow = true;
        bridgeGroup.add(side);
      });

      const vaultGeo = new THREE.CylinderGeometry(0.38, 0.38, halfSpan * 1.92, 12, 1, true, 0, Math.PI);
      vaultGeo.rotateZ(Math.PI / 2);
      const vault = new THREE.Mesh(
        vaultGeo,
        new THREE.MeshStandardMaterial({ map: textures.stoneWall, roughness: 0.95, side: THREE.DoubleSide })
      );
      vault.position.set(0, 0.08, 0);
      bridgeGroup.add(vault);
      this.worldGroup.add(bridgeGroup);
    }

    // 4. Curved Twin Stone Archway Ruin (if configured)
    if (props.twinArch) {
      const ta = props.twinArch;
      const archGroup = new THREE.Group();
      const ap = this.gridToWorld(ta.gx, ta.gz, ta.h);
      archGroup.position.set(ap.x - 0.12, ap.y, ap.z);

      const wallShape = new THREE.Shape();
      wallShape.moveTo(-0.95, 0);
      wallShape.lineTo(-0.95, 1.55);
      wallShape.lineTo(-0.68, 1.72);
      wallShape.lineTo(-0.18, 1.78);
      wallShape.lineTo(0.28, 1.72);
      wallShape.lineTo(0.58, 1.62);
      wallShape.lineTo(0.95, 1.38);
      wallShape.lineTo(0.95, 0);
      wallShape.closePath();

      const holeL = new THREE.Path();
      holeL.moveTo(-0.72, 0);
      holeL.lineTo(-0.72, 0.82);
      holeL.absarc(-0.44, 0.82, 0.28, Math.PI, 0, true);
      holeL.lineTo(-0.16, 0);
      holeL.closePath();
      wallShape.holes.push(holeL);

      const holeR = new THREE.Path();
      holeR.moveTo(0.16, 0);
      holeR.lineTo(0.16, 0.78);
      holeR.absarc(0.44, 0.78, 0.28, Math.PI, 0, true);
      holeR.lineTo(0.72, 0);
      holeR.closePath();
      wallShape.holes.push(holeR);

      const ruinGeo = new THREE.ExtrudeGeometry(wallShape, {
        depth: 0.34,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.025,
        bevelSegments: 2,
      });
      ruinGeo.rotateY(Math.PI / 2);
      const ruinMesh = new THREE.Mesh(ruinGeo, matStoneWall);
      ruinMesh.position.set(-0.17, 0, 0);
      ruinMesh.castShadow = true;
      ruinMesh.receiveShadow = true;
      archGroup.add(ruinMesh);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.56), matStoneTops[0]);
      cap.position.set(0, 1.78, -0.32);
      cap.castShadow = true;
      archGroup.add(cap);
      this.worldGroup.add(archGroup);
    }

    // 5. Glowing Sky-Anchor Crystal Obelisk (Story focal point in Chapters 2 & 3!)
    if (props.obelisk) {
      const ob = props.obelisk;
      const p = this.gridToWorld(ob.gx, ob.gz, ob.h);
      p.x += ob.ox || 0;
      p.z += ob.oz || 0;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.35, 6), matStoneWall);
      ped.position.set(p.x, p.y + 0.17, p.z);
      ped.castShadow = true;
      ped.receiveShadow = true;
      this.worldGroup.add(ped);

      // Levitating glowing cyan Sky-Anchor crystal (in wildlifeGroup so it glows cleanly without ink seams!)
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.34, 0),
        new THREE.MeshBasicMaterial({ color: 0x6ef8ff, toneMapped: false })
      );
      crystal.scale.set(0.75, 1.85, 0.75);
      crystal.position.set(p.x, p.y + 1.15, p.z);
      this.wildlifeGroup.add(crystal);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.032, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xffe48a, toneMapped: false })
      );
      ring.rotation.x = Math.PI / 2.2;
      crystal.add(ring);

      const obLight = new THREE.PointLight(0x5ef8ff, 2.2, 5.2, 1.5);
      obLight.position.set(p.x, p.y + 1.2, p.z);
      this.root.add(obLight);
      this.lights.push(obLight);

      this.animated.obeliskCrystal = { mesh: crystal, baseY: p.y + 1.18 };
      this.animated.obeliskLight = obLight;
    }

    // 6. Ruined Fortress Walls
    (props.walls || []).forEach(([gx, gz, h, ox, oz, sx, sy, sz]) => {
      const p = this.gridToWorld(gx, gz, h);
      const w = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), matStoneWall);
      w.position.set(p.x + ox, p.y + sy / 2, p.z + oz);
      w.castShadow = true;
      w.receiveShadow = true;
      this.worldGroup.add(w);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.04, 0.08, sz + 0.04), matStoneTops[1]);
      cap.position.set(p.x + ox, p.y + sy + 0.03, p.z + oz);
      cap.castShadow = true;
      cap.receiveShadow = true;
      this.worldGroup.add(cap);
    });

    // 7. Fluttering Medieval Banners
    (props.banners || []).forEach(({ gx, gz, h, ox, oz }) => {
      const p = this.gridToWorld(gx, gz, h);
      const group = new THREE.Group();
      group.position.set(p.x + ox, p.y, p.z + oz);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 1.7, 8), matWood);
      pole.position.y = 0.85;
      pole.castShadow = true;
      group.add(pole);

      const finial = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xd9a844, roughness: 0.4, metalness: 0.5 })
      );
      finial.position.y = 1.72;
      group.add(finial);

      const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.5, 6), matWood);
      crossbar.rotation.z = Math.PI / 2;
      crossbar.position.y = 1.56;
      group.add(crossbar);

      const clothMat = new THREE.MeshStandardMaterial({
        map: textures.bannerTex,
        roughness: 0.9,
        transparent: true,
        alphaTest: 0.4,
        side: THREE.DoubleSide,
      });
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.72, 2, 4), clothMat);
      cloth.position.set(0, 1.18, 0.03);
      cloth.castShadow = true;
      group.add(cloth);

      this.worldGroup.add(group);
      this.animated.banners.push({ cloth, phase: gx * 1.4 + gz });
    });

    // 8. 3D Sculpted Miniature Storybook Oak Trees
    (props.trees || []).forEach(({ gx, gz, h, ox, oz, s }) => {
      const p = this.gridToWorld(gx, gz, h);
      const tree = new THREE.Group();
      tree.position.set(p.x + ox, p.y, p.z + oz);

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085 * s, 0.15 * s, 0.72 * s, 7),
        matWood
      );
      trunk.position.y = 0.36 * s;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      tree.add(trunk);

      const canopy = [
        [0, 0.85, 0, 0.44, matFoliageDark],
        [-0.24, 0.82, 0.14, 0.32, matFoliageMid],
        [0.24, 0.84, -0.1, 0.33, matFoliageMid],
        [0.04, 1.12, 0.04, 0.34, matFoliageSun],
        [-0.14, 1.04, -0.14, 0.26, matFoliageSun],
      ];
      canopy.forEach(([cx, cy, cz, r, mat]) => {
        const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 1), mat);
        b.position.set(cx * s, cy * s, cz * s);
        b.scale.y = 0.82;
        b.castShadow = true;
        b.receiveShadow = true;
        tree.add(b);
      });
      this.worldGroup.add(tree);
    });

    // 9. Flickering Warm Iron Torch Braziers
    (props.braziers || []).forEach(({ gx, gz, h, ox, oz }, idx) => {
      const p = this.gridToWorld(gx, gz, h);
      const bx = p.x + ox, by = p.y, bz = p.z + oz;

      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 0.34, 6), matIron);
      stand.position.set(bx, by + 0.17, bz);
      stand.castShadow = true;
      this.worldGroup.add(stand);

      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.07, 0.11, 6), matIron);
      bowl.position.set(bx, by + 0.36, bz);
      bowl.castShadow = true;
      this.worldGroup.add(bowl);

      const light = new THREE.PointLight(0xffa94d, 1.35, 3.6, 1.6);
      light.position.set(bx, by + 0.56, bz);
      this.root.add(light);
      this.lights.push(light);

      const flames = [];
      const flameColors = [0xfff4b0, 0xffb838, 0xff6e2e];
      for (let i = 0; i < 4; i++) {
        const sz = i === 0 ? 0.095 : 0.068;
        const fm = new THREE.Mesh(
          new THREE.BoxGeometry(sz, sz, sz),
          new THREE.MeshBasicMaterial({ color: flameColors[i % flameColors.length], toneMapped: false })
        );
        fm.position.set(bx, by + 0.44, bz);
        this.wildlifeGroup.add(fm);
        flames.push({ mesh: fm, offset: i * 0.25 });
      }
      this.animated.braziers.push({ light, flames, bx, by: by + 0.43, bz, phase: idx * 2.1 });
    });

    // 10. Subtle Grass Edge Bushes, Painted Shrubs (Overlord mode), & Wildflowers
    const flowerColors = [0xfff6c4, 0xffd85c, 0xd8f4ff];
    let shrubIdx = 0;
    for (let gz = 0; gz < this.d; gz++) {
      for (let gx = 0; gx < this.w; gx++) {
        const cell = this.getCell(gx, gz);
        if (!cell || cell.t !== 'grass' || cell.blocked) continue;
        // Place small corner flowers or shrubs only on outer grass rims
        const isEdge =
          !this.getCell(gx - 1, gz) || !this.getCell(gx + 1, gz) || !this.getCell(gx, gz + 1);
        if (isEdge && (gx + gz) % 3 === 0) {
          const p = this.gridToWorld(gx, gz, cell.h);
          for (let f = 0; f < 3; f++) {
            const fl = new THREE.Mesh(
              new THREE.BoxGeometry(0.055, 0.055, 0.055),
              new THREE.MeshBasicMaterial({ color: flowerColors[(gx + f) % flowerColors.length], toneMapped: false })
            );
            fl.position.set(p.x - 0.25 + f * 0.1, p.y + 0.04, p.z + 0.26 - (f % 2) * 0.07);
            this.worldGroup.add(fl);
          }
          if (shrubIdx < 4) {
            const geo = new THREE.PlaneGeometry(0.78, 0.72);
            geo.translate(0, 0.34, 0);
            const m = new THREE.Mesh(
              geo,
              new THREE.MeshBasicMaterial({
                map: textures.paintedShrubTex,
                transparent: true,
                alphaTest: 0.35,
                side: THREE.DoubleSide,
                toneMapped: false,
              })
            );
            m.position.set(p.x + 0.26, p.y - 0.02, p.z + 0.24);
            m.rotation.order = 'YXZ';
            this.foliageGroup.add(m);
            this.animated.paintedFoliage.push({ mesh: m, phase: shrubIdx * 1.4 });
            shrubIdx++;
          }
        }
      }
    }
    this.foliageGroup.visible = false;

    // 11. Animated Waterfalls & Misty Spray
    const mistMat = new THREE.MeshBasicMaterial({ color: 0xf4fcff, transparent: true, opacity: 0.85 });
    (props.waterfalls || []).forEach((wf, wIdx) => {
      const fp = this.gridToWorld(wf.gx, wf.gz, 0);
      if (wf.edge) {
        const fallCurveGeo = new THREE.PlaneGeometry(0.98, wf.height, 1, 12);
        const fPos = fallCurveGeo.attributes.position;
        for (let i = 0; i < fPos.count; i++) {
          const fy = fPos.getY(i);
          const topFrac = Math.max(0, (fy - (wf.height * 0.35)) / 0.55);
          fPos.setZ(i, -topFrac * topFrac * 0.24);
        }
        fallCurveGeo.computeVertexNormals();
        const mesh = new THREE.Mesh(fallCurveGeo, matWaterfall);
        mesh.position.set(fp.x + 0.1, wf.y, fp.z);
        mesh.rotation.y = Math.PI / 2;
        this.worldGroup.add(mesh);
      } else {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.98, wf.height), matWaterfall);
        mesh.position.set(fp.x, wf.y, fp.z);
        mesh.rotation.y = Math.PI / 2;
        this.worldGroup.add(mesh);
      }

      for (let i = 0; i < 6; i++) {
        const r = 0.08 + (i % 3) * 0.04;
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mistMat);
        const bx = fp.x + (wf.edge ? 0.14 : 0.16);
        const by = wf.edge ? -0.15 - (i % 4) * 0.3 : 0.16;
        const bz = fp.z + ((i % 6) - 2.5) * 0.14;
        puff.position.set(bx, by, bz);
        this.worldGroup.add(puff);
        this.animated.foamPuffs.push({ mesh: puff, bx, by, bz, phase: wIdx * 5 + i * 0.9, isEdge: wf.edge });
      }
    });

    // 12. Sky Birds & Meadow Butterflies
    const birdMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, side: THREE.DoubleSide });
    for (let i = 0; i < 2; i++) {
      const bird = new THREE.Group();
      const wingGeo = new THREE.PlaneGeometry(0.22, 0.09);
      const wingL = new THREE.Mesh(wingGeo, birdMat);
      wingL.position.x = -0.11;
      wingL.rotation.x = -Math.PI / 2;
      const wingR = new THREE.Mesh(wingGeo, birdMat);
      wingR.position.x = 0.11;
      wingR.rotation.x = -Math.PI / 2;
      bird.add(wingL, wingR);
      this.wildlifeGroup.add(bird);
      this.animated.birds.push({
        group: bird, wingL, wingR,
        radius: 6.4 + i * 1.4,
        yBase: 4.1 + i * 0.65,
        speed: 0.22 + i * 0.05,
        phase: i * 3.1,
      });
    }

    const bflyColors = [0xffe97d, 0x9ef0ff, 0xfff8dc];
    for (let i = 0; i < 3; i++) {
      const bf = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.04, 0.06),
        new THREE.MeshBasicMaterial({ color: bflyColors[i], toneMapped: false })
      );
      this.wildlifeGroup.add(bf);
      this.animated.butterflies.push({
        mesh: bf,
        cx: -2.2 + i * 2.4,
        cy: 1.55 + (i % 2) * 0.45,
        cz: 1.8 - i * 0.9,
        phase: i * 2.1,
      });
    }

    // 13. Distant Misty Floating Horizon Spires (Parallax)
    const spireMat = new THREE.MeshBasicMaterial({ color: 0x8dc2e8, transparent: true, opacity: 0.4, depthWrite: false });
    const spireTopMat = new THREE.MeshBasicMaterial({ color: 0xaad8e6, transparent: true, opacity: 0.34, depthWrite: false });
    [
      [-14, -4.6, -12, 2.4, 5.2],
      [13, -5.2, -14, 3.0, 6.0],
      [-15, -5.8, 10, 2.2, 4.6],
      [15, -4.8, 11, 2.6, 5.4],
      [0, -6.2, -17, 3.4, 6.2],
    ].forEach(([sx, sy, sz, sr, sh], idx) => {
      const g = new THREE.Group();
      const rock = new THREE.Mesh(new THREE.ConeGeometry(sr, sh, 6), spireMat);
      rock.rotation.x = Math.PI;
      rock.position.y = -sh * 0.5;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(sr * 1.02, sr * 0.92, 0.45, 6), spireTopMat);
      g.add(rock, cap);
      if (idx % 2 === 0) {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, 0.55), spireMat);
        tower.position.set(0.3, 0.75, 0);
        g.add(tower);
      }
      g.position.set(sx, sy, sz);
      this.horizonGroup.add(g);
    });

    // 14. Painted Cumulus Clouds, Diagonal Sunbeams & Dust Motes
    [
      { x: -7.6, y: -1.8, z: -4.2, s: 5.2, spd: 0.14 },
      { x: 7.4, y: -2.4, z: -5.2, s: 5.8, spd: 0.11 },
      { x: -5.8, y: -3.2, z: 6.2, s: 4.8, spd: 0.16 },
      { x: 7.8, y: -2.0, z: 5.2, s: 5.0, spd: 0.13 },
      { x: 0.4, y: -4.1, z: -7.2, s: 6.4, spd: 0.09 },
      { x: -8.8, y: -0.6, z: 1.5, s: 4.4, spd: 0.15 },
      { x: 8.6, y: -0.8, z: -1.0, s: 4.6, spd: 0.12 },
    ].forEach((spec, idx) => {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: textures.cloudPuffTex, transparent: true, opacity: 0.92, depthWrite: false })
      );
      sp.position.set(spec.x, spec.y, spec.z);
      sp.scale.set(spec.s, spec.s * 0.72, 1);
      this.cloudGroup.add(sp);
      this.animated.clouds.push({ sprite: sp, baseX: spec.x, baseY: spec.y, phase: idx * 1.4, spd: spec.spd });
    });

    const beamCanvas = document.createElement('canvas');
    beamCanvas.width = 64;
    beamCanvas.height = 256;
    const bctx = beamCanvas.getContext('2d');
    const bgrad = bctx.createLinearGradient(0, 0, 0, 256);
    bgrad.addColorStop(0, 'rgba(255, 252, 224, 0)');
    bgrad.addColorStop(0.28, 'rgba(255, 250, 215, 0.14)');
    bgrad.addColorStop(0.72, 'rgba(255, 248, 208, 0.06)');
    bgrad.addColorStop(1, 'rgba(255, 248, 208, 0)');
    bctx.fillStyle = bgrad;
    bctx.fillRect(0, 0, 64, 256);
    const beamTex = new THREE.CanvasTexture(beamCanvas);
    this.localTextures = [beamTex];
    const beamMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    [
      [-4.8, 4.6, -5.2, 2.4],
      [0.8, 5.0, -5.4, 2.8],
      [4.4, 4.4, -4.6, 2.2],
    ].forEach(([bx, by, bz, bw]) => {
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(bw, 12), beamMat);
      beam.position.set(bx, by, bz);
      beam.rotation.set(0.18, Math.PI * 0.25, -0.45);
      this.sunbeams.add(beam);
    });

    const moteMat = new THREE.MeshBasicMaterial({ color: 0xfff8d4, toneMapped: false, transparent: true, opacity: 0.88 });
    for (let i = 0; i < 24; i++) {
      const sz = i % 3 === 0 ? 0.065 : 0.042;
      const m = new THREE.Mesh(new THREE.BoxGeometry(sz, sz, sz), moteMat);
      const bx = (hash2(i, 11) - 0.5) * 11.5;
      const by = 0.6 + hash2(i, 23) * 4.6;
      const bz = (hash2(i, 37) - 0.5) * 9.5;
      m.position.set(bx, by, bz);
      this.dustGroup.add(m);
      this.animated.dustMotes.push({ mesh: m, bx, by, bz, phase: i * 0.85 });
    }
  }

  update(t, dt, cameraYaw = Math.PI * 0.25) {
    this.animated.waterTex.offset.x = (this.animated.waterTex.offset.x - dt * 0.32) % 1;
    this.animated.waterfallTex.offset.y = (this.animated.waterfallTex.offset.y + dt * 1.35) % 1;

    this.animated.paintedFoliage.forEach((f) => {
      f.mesh.rotation.set(-0.14, cameraYaw, Math.sin(t * 1.9 + f.phase) * 0.045);
    });

    this.animated.banners.forEach((b) => {
      b.cloth.rotation.x = Math.sin(t * 3.1 + b.phase) * 0.14;
      b.cloth.rotation.z = Math.cos(t * 2.3 + b.phase) * 0.06;
    });

    this.animated.foamPuffs.forEach((p) => {
      p.mesh.scale.setScalar(0.72 + Math.sin(t * 6.5 + p.phase) * 0.35);
      if (p.isEdge) p.mesh.position.y = p.by - ((t * 1.15 + p.phase) % 1.25);
      else p.mesh.position.y = p.by + Math.sin(t * 5.5 + p.phase) * 0.05;
    });

    this.animated.clouds.forEach((c) => {
      c.sprite.position.x = c.baseX + Math.sin(t * 0.1 * c.spd * 10 + c.phase) * 1.4;
      c.sprite.position.y = c.baseY + Math.sin(t * 0.45 + c.phase) * 0.18;
    });

    this.animated.dustMotes.forEach((d) => {
      d.mesh.position.y = d.by + Math.sin(t * 0.75 + d.phase) * 0.45;
      d.mesh.position.x = d.bx + Math.cos(t * 0.45 + d.phase) * 0.25;
    });

    this.animated.braziers.forEach((b) => {
      b.light.intensity = 1.15 + Math.sin(t * 13.5 + b.phase) * 0.22 + Math.cos(t * 21 + b.phase) * 0.12;
      b.flames.forEach((f, idx) => {
        const cycle = (t * 1.85 + f.offset + b.phase) % 1;
        f.mesh.position.set(
          b.bx + Math.sin(t * 6 + idx * 2) * 0.045,
          b.by + cycle * 0.34,
          b.bz + Math.cos(t * 5.5 + idx * 2) * 0.045
        );
        f.mesh.scale.setScalar(Math.max(0.15, (1 - cycle * 0.65) * (0.85 + Math.sin(t * 15 + idx) * 0.2)));
      });
    });

    if (this.animated.obeliskCrystal) {
      const ob = this.animated.obeliskCrystal;
      ob.mesh.position.y = ob.baseY + Math.sin(t * 2.2) * 0.14;
      ob.mesh.rotation.y = t * 0.9;
      if (this.animated.obeliskLight) {
        this.animated.obeliskLight.intensity = 2.0 + Math.sin(t * 3.1) * 0.55;
      }
    }

    this.animated.birds.forEach((b) => {
      const a = t * b.speed + b.phase;
      b.group.position.set(Math.cos(a) * b.radius, b.yBase + Math.sin(t * 0.9 + b.phase) * 0.35, Math.sin(a) * b.radius * 0.8);
      b.group.rotation.y = -a;
      const flap = Math.sin(t * 7.5 + b.phase) * 0.45;
      b.wingL.rotation.y = flap;
      b.wingR.rotation.y = -flap;
    });

    this.animated.butterflies.forEach((bf) => {
      bf.mesh.position.set(
        bf.cx + Math.sin(t * 1.4 + bf.phase) * 0.75,
        bf.cy + Math.sin(t * 4.2 + bf.phase) * 0.18,
        bf.cz + Math.cos(t * 1.1 + bf.phase) * 0.65
      );
      bf.mesh.rotation.y = t * 4 + bf.phase;
    });
  }

  dispose() {
    const disposedGeos = new Set();
    const disposedMats = new Set();
    this.root.traverse((obj) => {
      if (obj.geometry && !disposedGeos.has(obj.geometry)) {
        obj.geometry.dispose();
        disposedGeos.add(obj.geometry);
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !disposedMats.has(m)) {
            m.dispose();
            disposedMats.add(m);
          }
        }
      }
    });
    if (this.localTextures) {
      this.localTextures.forEach((tex) => tex.dispose());
      this.localTextures = [];
    }
    this.scene.remove(this.root);
    this.pickableMeshes = [];
    this.lights = [];
  }
}
