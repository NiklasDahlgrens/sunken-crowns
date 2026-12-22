import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createTextures } from './textures.js';
import { loadAllSpriteBanks } from './sprites.js';
import { InkOutlinePass } from './inkPass.js';
import { DioramaWorld } from './world.js';
import { sfx } from './sfx.js';
import { music } from './music.js';
import { HERO_DEFS, ENEMY_ARCHETYPES, SKILLS } from './data/roster.js';
import { CHAPTERS } from './data/chapters.js';
import { CampaignState } from './state.js';
import { GameUI } from './ui.js';

function makeSkyTexture(topHex, midHex, botHex, cloudRgba) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, topHex);
  g.addColorStop(0.5, midHex);
  g.addColorStop(1, botHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  const sunGlow = ctx.createRadialGradient(430, 60, 10, 430, 60, 320);
  sunGlow.addColorStop(0, 'rgba(255, 252, 224, 0.36)');
  sunGlow.addColorStop(0.5, 'rgba(255, 246, 206, 0.12)');
  sunGlow.addColorStop(1, 'rgba(255, 246, 206, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, 512, 512);

  [
    [60, 460, 140, 70], [160, 490, 120, 60], [450, 460, 150, 75],
    [370, 495, 110, 55], [40, 170, 95, 45], [475, 230, 95, 45],
  ].forEach(([x, y, rx, ry]) => {
    const cg = ctx.createRadialGradient(x, y - 10, 8, x, y, rx);
    cg.addColorStop(0, cloudRgba);
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const CUTIN_SPRITE_KEYS = new Set(['tala', 'vaan', 'kaelen', 'astrid', 'lucian', 'elowen', 'corvus', 'alaric']);
const CHAPTER_CUTSCENES = { 1: 'ch1_bridge', 2: 'ch2_watchtower', 3: 'ch3_citadel' };

const LIGHTING_PRESETS = {
  storybook: {
    skyStops: ['#477eb8', '#9ec9e8', '#f5e8cc', 'rgba(255, 248, 232, 0.82)'],
    sunColor: 0xffe4ad, sunIntensity: 2.35, sunPos: [12, 13, 5],
    fillColor: 0x82a4e8, fillIntensity: 0.42,
    hemiSky: 0xd6e6ff, hemiGround: 0x5c4430, hemiIntensity: 0.56,
    spriteTint: 0xfffaf0, bloomStrength: 0.2,
  },
  day: {
    skyStops: ['#3592de', '#6dbff5', '#cbeeff', 'rgba(255, 255, 255, 0.78)'],
    sunColor: 0xfff0c4, sunIntensity: 2.3, sunPos: [10, 16, 6],
    fillColor: 0x6cb5ff, fillIntensity: 0.34,
    hemiSky: 0xaadfff, hemiGround: 0x5c4634, hemiIntensity: 0.56,
    spriteTint: 0xffffff, bloomStrength: 0.22,
  },
  golden: {
    skyStops: ['#3d639e', '#c97f5c', '#ffd48a', 'rgba(255, 236, 198, 0.75)'],
    sunColor: 0xffbc5e, sunIntensity: 2.6, sunPos: [14, 10, 4],
    fillColor: 0x8294de, fillIntensity: 0.34,
    hemiSky: 0xffd096, hemiGround: 0x4f3636, hemiIntensity: 0.52,
    spriteTint: 0xfff0db, bloomStrength: 0.26,
  },
  dawn: {
    skyStops: ['#385898', '#7aa4de', '#f2dfd4', 'rgba(255, 244, 236, 0.74)'],
    sunColor: 0xffe2ea, sunIntensity: 2.15, sunPos: [-9, 14, 8],
    fillColor: 0x9ac6ff, fillIntensity: 0.4,
    hemiSky: 0xcce4ff, hemiGround: 0x504c68, hemiIntensity: 0.62,
    spriteTint: 0xf4f7ff, bloomStrength: 0.22,
  },
};

export class SunkenCrownsGame {
  constructor() {
    this.container = document.getElementById('viewport');
    this.floatLayer = document.getElementById('float-layer');

    // Campaign & Progression State
    this.campaign = new CampaignState();
    this.screen = 'title'; // 'title' | 'camp' | 'battle'
    this.activeChapter = CHAPTERS[0];
    this.battleSessionId = 0;

    // WebGL Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.container.appendChild(this.renderer.domElement);

    // Scene & Orthographic Isometric Camera
    this.scene = new THREE.Scene();
    this.frustumSize = 10.4;
    this.zoom = 1.02;
    this.targetZoom = 1.02;
    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.OrthographicCamera(
      (-this.frustumSize * aspect) / 2,
      (this.frustumSize * aspect) / 2,
      this.frustumSize / 2,
      -this.frustumSize / 2,
      0.1,
      100
    );

    this.cameraYaw = Math.PI * 0.25;
    this.targetYaw = Math.PI * 0.25;
    this.cameraDist = 22;
    this.cameraPitch = 0.58;
    this.cameraTarget = new THREE.Vector3(0, 0.95, 0);
    this.targetFocus = new THREE.Vector3(0, 0.95, 0);
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.updateCameraTransform();

    // Lighting
    this.hemiLight = new THREE.HemisphereLight(0xaadfff, 0x5c4634, 0.56);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0c4, 2.3);
    this.sunLight.position.set(10, 16, 6);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 42;
    const sBounds = 8.8;
    this.sunLight.shadow.camera.left = -sBounds;
    this.sunLight.shadow.camera.right = sBounds;
    this.sunLight.shadow.camera.top = sBounds;
    this.sunLight.shadow.camera.bottom = -sBounds;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0x6cb5ff, 0.34);
    this.fillLight.position.set(-10, 8, -8);
    this.scene.add(this.fillLight);

    this.spellLight = new THREE.PointLight(0x66f4ff, 0, 5.8, 1.5);
    this.scene.add(this.spellLight);

    this.skyTextures = {};
    for (const [key, p] of Object.entries(LIGHTING_PRESETS)) {
      this.skyTextures[key] = makeSkyTexture(...p.skyStops);
    }

    // Core Groups
    this.textures = createTextures();
    this.spriteBanks = null;
    this.spriteBank = null;
    this.world = null;

    this.overlayGroup = new THREE.Group();
    this.scene.add(this.overlayGroup);
    this.tileOverlays = [];

    this.dangerGroup = new THREE.Group();
    this.scene.add(this.dangerGroup);
    this.dangerOverlays = [];
    this.showDangerZone = false;
    this.speedMult = 1;
    this.hitStopTimer = 0;

    this.cursorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.96),
      new THREE.MeshBasicMaterial({
        map: this.textures.cursorTile,
        transparent: true,
        toneMapped: false,
        depthWrite: false,
      })
    );
    this.cursorMesh.rotation.x = -Math.PI / 2;
    this.cursorMesh.visible = false;
    this.scene.add(this.cursorMesh);

    this.unitsGroup = new THREE.Group();
    this.scene.add(this.unitsGroup);
    this.vfxGroup = new THREE.Group();
    this.scene.add(this.vfxGroup);
    this.vfxList = [];
    this.units = [];

    // Art Style Config
    this.styleConfig = {
      artMode: 'hybrid',
      lighting: 'day',
      spriteScale: 1.0,
      gridOpacity: 0.9,
      tiltShift: true,
      atmosphere: true,
      inkOutlines: true,
    };

    // Post-processing Composer
    const dpr = Math.min(window.devicePixelRatio, 2);
    this.composer = new EffectComposer(this.renderer);
    this.inkPass = new InkOutlinePass(
      this.scene,
      this.camera,
      [this.unitsGroup, this.overlayGroup, this.dangerGroup, this.cursorMesh, this.vfxGroup],
      Math.floor(window.innerWidth * dpr),
      Math.floor(window.innerHeight * dpr)
    );
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.22,
      0.44,
      0.92
    );
    this.outputPass = new OutputPass();
    this.composer.addPass(this.inkPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);

    // Battle State
    this.activeUnit = null;
    this.inspectedUnit = null;
    this.commandMode = 'move'; // 'move' | 'skill'
    this.selectedSkillId = null;
    this.moveSnapshot = null; // enables Undo Move!
    this.reachableMap = new Map();
    this.skillTargetSet = new Set();
    this.hoveredTile = null;
    this.busy = false;
    this.battleEnded = false;
    this.dialogueActive = false;

    // Input
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.keys = new Set();
    this.clock = new THREE.Clock();
    this.elapsed = 0;

    this.ui = new GameUI(this);
    this.bindInputEvents();
    this.initAsync();
  }

  async initAsync() {
    this.spriteBanks = await loadAllSpriteBanks();
    this.spriteBank = this.spriteBanks[this.styleConfig.artMode];
    // Load Chapter 1 diorama cleanly as the live animated Title Screen backdrop!
    this.loadMap(CHAPTERS[0].map);
    this.applyArtMode(this.styleConfig.artMode, true);
    const params = new URLSearchParams(window.location.search);
    const preview = params.get('preview');
    if (preview === 'ch2' || preview === 'ch3' || preview === 'bounty1' || preview === 'trial' || preview === 'vaan') {
      this.campaign.reset(false);
      this.campaign.completedChapters = preview === 'trial' ? [1, 2, 3] : preview === 'ch3' ? [1, 2] : [1];
      this.campaign.unlockedHeroes =
        preview === 'ch2'
          ? ['tala', 'kaelen', 'astrid', 'lucian', 'elowen']
          : preview === 'vaan' || preview === 'trial'
          ? ['tala', 'kaelen', 'astrid', 'lucian', 'elowen', 'corvus', 'vaan']
          : ['tala', 'kaelen', 'astrid', 'lucian', 'elowen', 'corvus'];
      this.campaign.seenRecruitChapters = [1, 2, 3, 4, 5, 6];
      if (preview === 'trial') {
        Object.values(this.campaign.heroes).forEach((h) => (h.level = 5));
        this.campaign.world.keyItems = ['mist_hollow_chart'];
      } else if (preview === 'bounty1' || preview === 'vaan') {
        Object.values(this.campaign.heroes).forEach((h) => (h.level = 4));
      }
      const chId = preview === 'trial' ? 6 : preview === 'bounty1' || preview === 'vaan' ? 4 : preview === 'ch3' ? 3 : 2;
      this.startChapter(chId, { skipTitleCard: true, skipStoryCg: true });
    } else if (preview === 'cutscene') {
      const sceneId = params.get('scene') || 'prologue_dawn';
      this.campaign.reset(false);
      this.campaign.unlockedHeroes = ['tala', 'kaelen', 'astrid', 'lucian', 'elowen', 'corvus', 'vaan'];
      this.openCamp();
      this.ui.cutscene.playCutscene(sceneId);
    } else if (preview === 'world_solis') {
      this.campaign.reset(false);
      this.campaign.gold = 340;
      this.campaign.world.shards = 3;
      this.campaign.world.reputation = 120;
      this.campaign.world.cardModUnlocked = true;
      this.campaign.unlockedHeroes = ['tala', 'kaelen', 'astrid'];
      this.campaign.completedChapters = [1, 4];
      this.campaign.world.currentCityId = 'port_solis';
      this.openCamp();
    } else if (preview === 'world_mist') {
      this.campaign.reset(false);
      this.campaign.gold = 680;
      this.campaign.world.shards = 6;
      this.campaign.world.reputation = 360;
      this.campaign.world.cardModUnlocked = true;
      this.campaign.world.keyItems = ['mist_hollow_chart'];
      this.campaign.unlockedHeroes = ['tala', 'kaelen', 'astrid', 'lucian', 'elowen', 'corvus'];
      this.campaign.completedChapters = [1, 2, 3];
      this.campaign.world.currentCityId = 'mist_hollow';
      this.openCamp();
    } else {
      this.ui.showTitle();
    }
    this.animate();
  }

  // =========================================================================
  // MAP LOADING & CHAPTER DEPLOYMENT
  // =========================================================================
  loadMap(mapDef) {
    if (this.world) {
      this.world.dispose();
      this.world = null;
    }
    this.world = new DioramaWorld(this.scene, this.textures, mapDef);
    this.world.foliageGroup.visible = this.styleConfig.artMode === 'uo';
    this.world.cloudGroup.visible = this.styleConfig.atmosphere;
    this.world.sunbeams.visible = this.styleConfig.atmosphere;
    this.world.dustGroup.visible = this.styleConfig.atmosphere;
    this.inkPass.nonTerrainGroups = [
      this.unitsGroup,
      this.overlayGroup,
      this.dangerGroup,
      this.cursorMesh,
      this.vfxGroup,
      ...this.world.getNonTerrainGroups(),
    ];
    this.applyLighting(
      this.styleConfig.artMode === 'uo' ? 'storybook' : mapDef.defaultLighting || 'day'
    );
    this.targetFocus.set(0, 0.95, 0);
    this.cameraTarget.set(0, 0.95, 0);
  }

  async startNewCampaign() {
    this.campaign.reset(true);
    this.campaign.world.seenCutscenes = ['prologue_dawn'];
    this.campaign.save();
    this.openCamp();
    // Play full-screen illustrated Opening Event CG Cutscene ("Dawn Above the Clouds")!
    await this.ui.cutscene.playCutscene('prologue_dawn');
  }

  continueCampaign() {
    this.campaign.load();
    this.openCamp();
  }

  openCamp(initialMode = 'city') {
    this.battleSessionId++;
    this.busy = false;
    this.dialogueActive = false;
    this.screen = 'camp';
    this.showDangerZone = false;
    this.clearOverlays();
    this.clearDangerOverlays();
    this.ui.hideForecast();
    this.ui.showCamp(initialMode);
  }

  async startChapter(chapterId, opts = {}) {
    const ch = this.campaign.getChapter(chapterId);
    this.activeChapter = ch;
    if (!ch.isBounty) {
      this.campaign.currentChapterId = chapterId;
    }
    this.campaign.unlockChapterHeroes(chapterId);

    this.battleSessionId++;
    const session = this.battleSessionId;
    this.screen = 'battle';
    this.busy = false;
    this.battleEnded = false;
    this.activeUnit = null;
    this.inspectedUnit = null;
    this.moveSnapshot = null;
    this.showDangerZone = false;
    music.playTheme('battle');

    this.clearBattleEntities();
    this.loadMap(ch.map);
    this.spawnChapterUnits(ch);
    this.ui.showBattleHUD(ch);

    // Sweeping Fire Emblem / FFT Chapter Opening Title Card!
    if (!opts.skipTitleCard) {
      this.dialogueActive = true;
      await this.ui.cutscene.playChapterTitleCard(ch);
      if (this.battleSessionId !== session) return;
      this.dialogueActive = false;
    }

    const startGameplay = () => {
      if (this.battleSessionId !== session) return;
      this.dialogueActive = false;
      this.advanceTurn(session);
    };

    const hasSeenRecruit = this.campaign.seenRecruitChapters.includes(chapterId);
    const recruitsToShow = !hasSeenRecruit && ch.newlyRecruited?.length > 0 ? ch.newlyRecruited : [];
    const finishIntro = () => {
      if (this.battleSessionId !== session) return;
      if (recruitsToShow.length > 0) {
        this.campaign.seenRecruitChapters.push(chapterId);
        this.campaign.save();
        this.dialogueActive = true;
        this.ui.showRecruitBanner(recruitsToShow, startGameplay);
      } else {
        startGameplay();
      }
    };

    // Play full-screen illustrated Story Event CG Cutscene on first entry to main story chapters (Ch I–III)!
    const csId = CHAPTER_CUTSCENES[chapterId];
    if (!this.campaign.world.seenCutscenes) this.campaign.world.seenCutscenes = [];
    const shouldPlayCg =
      csId &&
      !opts.skipStoryCg &&
      !this.campaign.completedChapters.includes(chapterId) &&
      !this.campaign.world.seenCutscenes.includes(csId);

    if (shouldPlayCg) {
      this.campaign.world.seenCutscenes.push(csId);
      this.campaign.save();
      await this.ui.cutscene.playCutscene(csId);
      finishIntro();
    } else if (!opts.skipStoryCg && ch.introDialogue && ch.introDialogue.length > 0) {
      this.dialogueActive = true;
      this.ui.playDialogue(ch.introDialogue, finishIntro);
    } else {
      finishIntro();
    }
  }

  disposeGroupChildren(group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m && m.dispose());
        }
      });
      group.remove(child);
    }
  }

  clearBattleEntities() {
    this.disposeGroupChildren(this.unitsGroup);
    this.units = [];
    this.disposeGroupChildren(this.vfxGroup);
    this.vfxList = [];
    this.clearOverlays();
    this.clearDangerOverlays();
    this.ui.hideForecast();
  }

  spawnChapterUnits(ch) {
    // Spawn unlocked heroes at chapter spawns
    ch.heroSpawns.forEach((sp, idx) => {
      if (!this.campaign.unlockedHeroes.includes(sp.id)) return;
      const def = HERO_DEFS[sp.id];
      const { total } = this.campaign.getHeroComputedStats(sp.id);
      const prog = this.campaign.heroes[sp.id];
      const entity = this.createUnitEntity({
        id: sp.id,
        heroId: sp.id,
        name: def.name,
        role: def.role,
        spriteKey: def.spriteKey,
        team: 'player',
        level: prog.level,
        gx: sp.gx,
        gz: sp.gz,
        dir: { x: 0, z: -1 }, // facing north toward enemies
        stats: { ...total },
        basicSkill: def.basicSkill,
        skills: [...def.skills],
        passive: def.passive || null,
        barks: def.barks,
        isBoss: false,
        ct: 0, // Pure speed-based CT initiative (identical start for heroes & enemies)
      });
      this.units.push(entity);
    });

    // Spawn enemies scaled cleanly by chapter level
    ch.enemies.forEach((en, idx) => {
      const arch = ENEMY_ARCHETYPES[en.archetype];
      const lvlBonus = Math.max(0, (en.level || 1) - 1);
      const stats = {
        maxHp: arch.stats.maxHp + lvlBonus * 10,
        maxMp: arch.stats.maxMp + lvlBonus * 3,
        atk: arch.stats.atk + lvlBonus * 2,
        mag: arch.stats.mag + lvlBonus * 2,
        def: arch.stats.def + lvlBonus,
        res: arch.stats.res + lvlBonus,
        spd: arch.stats.spd,
        mov: arch.stats.mov,
        jmp: arch.stats.jmp,
        crit: arch.stats.crit,
      };
      const entity = this.createUnitEntity({
        id: `enemy_${idx}_${en.archetype}`,
        heroId: null,
        name: arch.name,
        role: arch.role,
        spriteKey: arch.spriteKey,
        team: 'enemy',
        level: en.level || 1,
        gx: en.gx,
        gz: en.gz,
        dir: { x: 0, z: 1 }, // facing south toward heroes
        stats,
        basicSkill: arch.basicSkill,
        skills: [...arch.skills],
        barks: arch.barks,
        isBoss: !!arch.isBoss,
        ct: 0, // Pure speed-based CT initiative (identical start for heroes & enemies)
      });
      this.units.push(entity);
    });
  }

  createUnitEntity(cfg) {
    const cell = this.world.getCell(cfg.gx, cfg.gz);
    const group = new THREE.Group();
    const pos = this.world.gridToWorld(cfg.gx, cfg.gz, cell ? cell.h : 1);
    if (cell?.stair) pos.y += 0.2;
    group.position.copy(pos);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.82, 0.82),
      new THREE.MeshBasicMaterial({ map: this.textures.shadowTex, transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.018;
    group.add(shadow);

    const ringColor = cfg.team === 'player' ? 0x56f0e4 : cfg.isBoss ? 0xffcf4d : 0xff6257;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.34, 0.4, 24),
      new THREE.MeshBasicMaterial({
        color: ringColor,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.022;
    group.add(ring);

    // Sleek tactical 4-way facing chevron on the ground ring (for Flanking / Backstab clarity!)
    const facingMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.55, 0.55),
      new THREE.MeshBasicMaterial({
        map: this.textures.facingChevronTex,
        transparent: true,
        opacity: 0.72,
        toneMapped: false,
        depthWrite: false,
      })
    );
    facingMesh.rotation.x = -Math.PI / 2;
    facingMesh.position.y = 0.026;
    group.add(facingMesh);

    const facingSide = cfg.team === 'player' ? 'right' : 'left';
    const mat = new THREE.MeshBasicMaterial({
      map: this.spriteBank[cfg.spriteKey][facingSide].idle0,
      transparent: true,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      toneMapped: false,
      color: new THREE.Color(LIGHTING_PRESETS[this.styleConfig.lighting].spriteTint),
    });

    const pitchComp = 1 / Math.cos(this.cameraPitch * 0.72);
    const bossBoost = cfg.isBoss ? 1.1 : cfg.id === 'astrid' || cfg.id === 'lucian' ? 1.03 : 1.0;
    const baseSize = 1.06 * this.styleConfig.spriteScale * bossBoost;
    const spriteH = baseSize * pitchComp;
    const spriteW = baseSize;
    const geo = new THREE.PlaneGeometry(spriteW, spriteH);
    geo.translate(0, spriteH * 0.5, 0);
    const spriteMesh = new THREE.Mesh(geo, mat);
    spriteMesh.position.y = 0.01;
    spriteMesh.rotation.order = 'YXZ';
    group.add(spriteMesh);

    // Subtle floating aura motes for casters & Prince Alaric
    const auraCubes = [];
    if (cfg.spriteKey === 'corvus' || cfg.spriteKey === 'elowen' || cfg.spriteKey === 'alaric') {
      const cols =
        cfg.spriteKey === 'corvus'
          ? [0xff6b3d, 0xffd65c, 0xff3b3b]
          : cfg.spriteKey === 'elowen'
          ? [0xffe999, 0xfff8dc, 0x7ef5d8]
          : [0xffe478, 0xfff8dc, 0xffb84a];
      for (let i = 0; i < 7; i++) {
        const sz = i % 3 === 0 ? 0.078 : 0.052;
        const cube = new THREE.Mesh(
          new THREE.BoxGeometry(sz, sz, sz),
          new THREE.MeshBasicMaterial({ color: cols[i % cols.length], toneMapped: false, transparent: true, opacity: 0.9 })
        );
        group.add(cube);
        auraCubes.push({
          mesh: cube,
          angle: (i / 7) * Math.PI * 2,
          radius: 0.34 + (i % 3) * 0.09,
          yBase: 0.32 + (i % 4) * 0.19,
          speed: 0.8 + (i % 3) * 0.28,
        });
      }
    }

    // Floating overhead micro HP bar
    const hpGroup = new THREE.Group();
    hpGroup.position.y = spriteH + 0.08;
    hpGroup.rotation.order = 'YXZ';
    const bgBar = new THREE.Mesh(
      new THREE.PlaneGeometry(0.64, 0.085),
      new THREE.MeshBasicMaterial({ color: 0x1a1410, side: THREE.DoubleSide })
    );
    const fillBar = new THREE.Mesh(
      new THREE.PlaneGeometry(0.58, 0.05),
      new THREE.MeshBasicMaterial({
        color: cfg.team === 'player' ? 0x4ee094 : cfg.isBoss ? 0xf5c042 : 0xee554a,
        side: THREE.DoubleSide,
      })
    );
    fillBar.position.z = 0.005;
    hpGroup.add(bgBar, fillBar);
    group.add(hpGroup);

    this.unitsGroup.add(group);

    const entity = {
      ...cfg,
      hp: cfg.stats.maxHp,
      mp: cfg.stats.maxMp,
      alive: true,
      moved: false,
      acted: false,
      tilesMovedThisTurn: 0,
      facing: facingSide,
      statuses: { marked: 0, aegis: 0, burn: 0 },
      animState: 'idle',
      animPhase: Math.random() * 6,
      hitTiltTimer: 0,
      hitTiltDir: 1,
      spinAngle: 0,
      group,
      spriteMesh,
      spriteMat: mat,
      ring,
      facingMesh,
      hpGroup,
      fillBar,
      auraCubes,
    };
    this.updateFacingChevron(entity);
    return entity;
  }

  updateFacingChevron(u) {
    // Rotate flat plane chevron to point cleanly along u.dir (N/S/E/W)
    const angle = Math.atan2(u.dir.x, -u.dir.z);
    u.facingMesh.rotation.set(-Math.PI / 2, 0, -angle);
    u.facingMesh.position.set(u.dir.x * 0.24, 0.026, u.dir.z * 0.24);
  }

  getUnitAt(gx, gz) {
    return this.units.find((u) => u.alive && u.gx === gx && u.gz === gz) || null;
  }

  // =========================================================================
  // CT (PURE SPEED-BASED INITIATIVE) TURN SYSTEM
  // =========================================================================
  compareTurnReady(a, b) {
    if (b.ct !== a.ct) return b.ct - a.ct;
    if (b.spd !== a.spd) return b.spd - a.spd;
    if (a.team !== b.team) return a.team === 'player' ? -1 : 1;
    return a.id.localeCompare(b.id);
  }

  getUpcomingTurnQueue(count = 8) {
    const alive = this.units.filter((u) => u.alive);
    if (alive.length === 0) return [];
    const sim = alive.map((u) => ({
      id: u.id,
      team: u.team,
      unit: u,
      ct: u.ct,
      spd: u.stats.spd,
    }));
    const result = [];

    if (this.activeUnit && this.activeUnit.alive) {
      result.push(this.activeUnit);
    }

    let guard = 0;
    while (result.length < count && guard < 400) {
      guard++;
      const ready = sim.filter((s) => s.ct >= 100);
      if (ready.length > 0) {
        ready.sort((a, b) => this.compareTurnReady(a, b));
        const next = ready[0];
        next.ct = Math.max(0, next.ct - 100);
        result.push(next.unit);
      } else {
        sim.forEach((s) => (s.ct += s.spd));
      }
    }
    return result.slice(0, count);
  }

  async advanceTurn(session) {
    if (this.battleSessionId !== session || this.battleEnded || this.screen !== 'battle') return;
    if (this.checkBattleOutcome(session)) return;

    const alive = this.units.filter((u) => u.alive);
    if (alive.length === 0) return;

    // Tick CT by each unit's Speed until at least one unit reaches 100
    let guard = 0;
    while (!alive.some((u) => u.ct >= 100) && guard < 200) {
      guard++;
      alive.forEach((u) => (u.ct += u.stats.spd));
    }

    const ready = alive
      .filter((u) => u.ct >= 100)
      .map((u) => ({ id: u.id, team: u.team, ct: u.ct, spd: u.stats.spd, unit: u }));
    ready.sort((a, b) => this.compareTurnReady(a, b));
    const unit = ready[0].unit;
    unit.ct = Math.max(0, unit.ct - 100);

    this.activeUnit = unit;
    this.inspectedUnit = unit;
    unit.moved = false;
    unit.acted = false;
    unit.tilesMovedThisTurn = 0;
    this.moveSnapshot = null;
    if (this.showDangerZone) this.renderDangerOverlays();

    // Gentle camera pan to focus on the acting unit!
    this.focusCameraOnUnit(unit);

    // Start-of-turn MP regen, Shrine healing & Burn status ticks
    unit.mp = Math.min(unit.stats.maxMp, unit.mp + 6);
    if (unit.statuses.aegis > 0) unit.statuses.aegis--;

    const cell = this.world.getCell(unit.gx, unit.gz);
    if (cell?.t === 'shrine' && unit.hp < unit.stats.maxHp) {
      const heal = 8;
      unit.hp = Math.min(unit.stats.maxHp, unit.hp + heal);
      this.updateUnitHpBar(unit);
      this.spawnFloatingText(unit.group.position.clone().add(new THREE.Vector3(0, 1.45, 0)), `+${heal}`, 'SHRINE', 'heal');
    }

    if (unit.statuses.burn > 0) {
      unit.statuses.burn--;
      const burnDmg = 10;
      unit.hp = Math.max(0, unit.hp - burnDmg);
      this.updateUnitHpBar(unit);
      this.spawnFloatingText(unit.group.position.clone().add(new THREE.Vector3(0, 1.45, 0)), `-${burnDmg}`, 'BURN', 'dmg');
      await this.sleep(360);
      if (this.battleSessionId !== session) return;
      if (unit.hp <= 0) {
        this.handleUnitKO(unit);
        await this.sleep(280);
        this.advanceTurn(session);
        return;
      }
    }

    if (unit.team === 'player') {
      this.setCommandMode('move');
      this.ui.updateBattleHUD();
    } else {
      this.clearOverlays();
      this.ui.updateBattleHUD();
      await this.runEnemyTurn(unit, session);
    }
  }

  focusCameraOnUnit(unit) {
    if (!unit) return;
    const p = unit.group.position;
    // Keep focus gently clamped near island center so the whole diorama stays beautifully framed!
    this.targetFocus.set(
      THREE.MathUtils.clamp(p.x * 0.32, -1.8, 1.8),
      0.95 + Math.max(0, (p.y - 0.8) * 0.25),
      THREE.MathUtils.clamp(p.z * 0.32, -1.5, 1.5)
    );
  }

  // =========================================================================
  // COMMAND MODES, PATHFINDING, UNDO MOVE & TACTICAL FORECAST
  // =========================================================================
  setCommandMode(mode, skillId = null) {
    const u = this.activeUnit;
    if (!u || u.team !== 'player' || this.busy || this.dialogueActive) return;

    if (mode === 'move' && u.moved) {
      // Auto-fallback to basic skill if already moved
      mode = 'skill';
      skillId = u.basicSkill;
    }
    if (mode === 'skill') {
      const sk = SKILLS[skillId || u.basicSkill];
      if (!sk || u.acted || u.mp < sk.mpCost) return;
      this.selectedSkillId = sk.id;
    } else {
      this.selectedSkillId = null;
    }

    this.commandMode = mode;
    this.inspectedUnit = u;
    this.rebuildRanges();
    this.renderOverlays();
    this.ui.updateBattleHUD();
  }

  undoMove() {
    const u = this.activeUnit;
    if (!u || u.team !== 'player' || !this.moveSnapshot || u.acted || this.busy) return;
    sfx.undo();
    u.gx = this.moveSnapshot.gx;
    u.gz = this.moveSnapshot.gz;
    u.dir = { ...this.moveSnapshot.dir };
    u.group.position.copy(this.moveSnapshot.pos);
    this.updateFacingChevron(u);
    u.moved = false;
    u.tilesMovedThisTurn = 0;
    this.moveSnapshot = null;
    this.setCommandMode('move');
  }

  endActiveUnitTurn() {
    const u = this.activeUnit;
    if (!u || u.team !== 'player' || this.busy || this.dialogueActive) return;
    sfx.select();
    // Classic FFT Wait bonus: waiting without acting saves 20 CT so your next turn comes faster!
    if (!u.acted) {
      u.ct = Math.min(40, u.ct + (u.moved ? 12 : 24));
    }
    this.moveSnapshot = null;
    this.clearOverlays();
    this.ui.hideForecast();
    this.advanceTurn(this.battleSessionId);
  }

  rebuildRanges() {
    this.reachableMap.clear();
    this.skillTargetSet.clear();
    const u = this.activeUnit;
    if (!u || !u.alive || u.team !== 'player') return;

    if (!u.moved) {
      this.reachableMap = this.computeReachable(u);
    }
    if (!u.acted) {
      const sk = SKILLS[this.selectedSkillId || u.basicSkill];
      this.skillTargetSet = this.computeSkillTiles(u, sk);
    }
  }

  computeReachable(unit) {
    const startKey = `${unit.gx},${unit.gz}`;
    const visited = new Map();
    visited.set(startKey, { dist: 0, path: [{ gx: unit.gx, gz: unit.gz }] });
    const queue = [{ gx: unit.gx, gz: unit.gz, dist: 0 }];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

    while (queue.length > 0) {
      const cur = queue.shift();
      const curCell = this.world.getCell(cur.gx, cur.gz);
      const curEntry = visited.get(`${cur.gx},${cur.gz}`);
      if (cur.dist >= unit.stats.mov) continue;

      for (const [dx, dz] of dirs) {
        const nx = cur.gx + dx, nz = cur.gz + dz;
        if (!this.world.isWalkable(nx, nz)) continue;
        const nextCell = this.world.getCell(nx, nz);
        if (Math.abs(nextCell.h - curCell.h) > unit.stats.jmp) continue;

        const occ = this.getUnitAt(nx, nz);
        if (occ && occ.team !== unit.team) continue;

        const key = `${nx},${nz}`;
        const nd = cur.dist + 1;
        if (!visited.has(key) || visited.get(key).dist > nd) {
          visited.set(key, { dist: nd, path: [...curEntry.path, { gx: nx, gz: nz }] });
          queue.push({ gx: nx, gz: nz, dist: nd });
        }
      }
    }

    const result = new Map();
    for (const [key, val] of visited.entries()) {
      const last = val.path[val.path.length - 1];
      if (last.gx === unit.gx && last.gz === unit.gz) continue;
      if (this.getUnitAt(last.gx, last.gz)) continue;
      result.set(key, val.path);
    }
    return result;
  }

  computeSkillTiles(unit, skill) {
    const set = new Set();
    if (!skill) return set;
    for (let gz = 0; gz < this.world.d; gz++) {
      for (let gx = 0; gx < this.world.w; gx++) {
        if (!this.world.isWalkable(gx, gz)) continue;
        const d = Math.abs(gx - unit.gx) + Math.abs(gz - unit.gz);
        if (d < skill.minRange || d > skill.maxRange) continue;
        if (skill.linePierce && gx !== unit.gx && gz !== unit.gz) continue;
        set.add(`${gx},${gz}`);
      }
    }
    return set;
  }

  getSkillAffectedCoords(attacker, skill, gx, gz) {
    if (skill.aoe) {
      return [[gx, gz], [gx + 1, gz], [gx - 1, gz], [gx, gz + 1], [gx, gz - 1]];
    }
    if (skill.linePierce) {
      const dx = Math.sign(gx - attacker.gx);
      const dz = Math.sign(gz - attacker.gz);
      const coords = [];
      for (let step = 1; step <= skill.maxRange; step++) {
        coords.push([attacker.gx + dx * step, attacker.gz + dz * step]);
      }
      return coords;
    }
    return [[gx, gz]];
  }

  // Deterministic tactical damage / heal preview (used by both Hover Forecast & actual combat!)
  computeCombatOutcome(attacker, skill, target, { isSplash = false } = {}) {
    if (skill.target === 'ally') {
      const heal = Math.round(attacker.stats.mag * skill.power + 10);
      const tags = [skill.grantBuff === 'aegis' ? 'AEGIS -25% DMG' : skill.cleanse ? 'CLEANSE' : 'HEAL'];
      if (attacker.passive?.id === 'lantern_grace') {
        tags.push('✦ LANTERN +4 MP');
      }
      return {
        isHeal: true,
        amount: heal,
        critChance: 0,
        tags,
      };
    }

    const aCell = this.world.getCell(attacker.gx, attacker.gz);
    const tCell = this.world.getCell(target.gx, target.gz);
    const isMagic = skill.scale === 'mag';

    const offStat = isMagic ? attacker.stats.mag : attacker.stats.atk;
    let defStat = isMagic ? target.stats.res : target.stats.def;
    if (skill.pierceDef) defStat = Math.round(defStat * (1 - skill.pierceDef));

    // Terrain defense bonus
    let terrainMult = 1.0;
    if (tCell?.t === 'stone' || tCell?.t === 'shrine') terrainMult = 0.9;
    else if (tCell?.t === 'bridge') terrainMult = 0.95;

    let raw = Math.max(6, offStat * 1.48 * skill.power - defStat * 0.72) * terrainMult;
    if (isSplash) raw *= 0.76;

    const tags = [];
    let critChance = attacker.stats.crit + (skill.bonusCrit || 0);

    // Elevation modifier
    const elevDiff = (aCell?.h || 0) - (tCell?.h || 0);
    if (elevDiff > 0 && !isMagic) {
      raw *= 1.2;
      tags.push('▲ HIGH GROUND +20%');
    } else if (elevDiff < 0 && !isMagic && !skill.ignoreLowGround) {
      raw *= 0.85;
      tags.push('▼ LOW GROUND -15%');
    }

    // === HERO PASSIVE TRAITS ===
    // 1. Tala — Highland Gale (+15% DMG, +10% CRIT from high ground or Elev 3+)
    if (attacker.passive?.id === 'highland_gale' && (elevDiff > 0 || (aCell?.h || 0) >= 3)) {
      raw *= 1.15;
      critChance += 10;
      tags.push('✦ HIGHLAND GALE +15%');
    }

    // 2. Lucian — Skyward Momentum (+20% DMG after moving 3+ tiles this turn)
    if (attacker.passive?.id === 'skyward_momentum' && (attacker.tilesMovedThisTurn || 0) >= 3) {
      raw *= 1.2;
      tags.push('✦ MOMENTUM +20%');
    }

    // 3. Corvus — Forbidden Resonance (+25% spell DMG vs Marked or Burning targets)
    if (
      attacker.passive?.id === 'forbidden_resonance' &&
      isMagic &&
      (target.statuses.marked > 0 || target.statuses.burn > 0)
    ) {
      raw *= 1.25;
      tags.push('✦ RESONANCE +25%');
    }

    // 4. Astrid — Bulwark of the Rose (-15% DMG to orthogonally adjacent allies)
    const hasRoseBulwark = this.units.some(
      (ally) =>
        ally.alive &&
        ally.team === target.team &&
        ally.id !== target.id &&
        ally.passive?.id === 'rose_bulwark' &&
        Math.abs(ally.gx - target.gx) + Math.abs(ally.gz - target.gz) === 1
    );
    if (hasRoseBulwark) {
      raw *= 0.85;
      tags.push('🛡 ROSE BULWARK -15%');
    }

    // 5. Vaan — Sky-Pirate's Fortune (+12% CRIT + Gold pilfer on hit/KO!)
    if (attacker.passive?.id === 'sky_pirate_fortune') {
      critChance += 12;
      tags.push('✦ SKY-PIRATE +12% CRIT');
    }
    if (skill.stealGold) {
      tags.push(`🪙 PILFER +${skill.stealGold}G`);
    }

    // Flanking / Backstab facing bonus (physical & melee/close-range attacks!)
    if (!isMagic && !skill.aoe) {
      const toAtkX = attacker.gx - target.gx;
      const toAtkZ = attacker.gz - target.gz;
      const len = Math.hypot(toAtkX, toAtkZ) || 1;
      const dot = (toAtkX / len) * target.dir.x + (toAtkZ / len) * target.dir.z;
      if (dot < -0.35) {
        raw *= 1.3;
        critChance += 15;
        tags.push('✦ BACKSTAB +30%');
      } else if (Math.abs(dot) <= 0.35) {
        raw *= 1.15;
        critChance += 6;
        tags.push('✦ FLANK +15%');
      }
    }

    // Status modifiers
    if (target.statuses.marked > 0) {
      raw *= 1.25;
      tags.push('MARKED +25%');
    }
    if (target.statuses.aegis > 0) {
      raw *= 0.75;
      tags.push('AEGIS -25%');
    }
    if (skill.inflict === 'marked') tags.push('INFLICTS MARK');
    if (skill.inflict === 'burn') tags.push('INFLICTS BURN');
    if (skill.knockback) tags.push('KNOCKBACK');
    if (skill.delayCt) tags.push('DELAY TURN');

    const dmg = Math.max(4, Math.round(raw));
    return {
      isHeal: false,
      amount: dmg,
      critChance: Math.min(95, Math.max(5, Math.round(critChance))),
      tags,
    };
  }

  // =========================================================================
  // TILE OVERLAYS & ENEMY DANGER ZONE
  // =========================================================================
  clearOverlays() {
    this.disposeGroupChildren(this.overlayGroup);
    this.tileOverlays = [];
  }

  clearDangerOverlays() {
    this.disposeGroupChildren(this.dangerGroup);
    this.dangerOverlays = [];
  }

  computeDangerTiles() {
    const dangerSet = new Set();
    if (!this.world) return dangerSet;
    const enemies = this.units.filter((u) => u.alive && u.team === 'enemy');
    for (const enemy of enemies) {
      const usableSkills = [
        ...enemy.skills.map((id) => SKILLS[id]).filter((s) => s && s.target === 'enemy' && enemy.mp >= s.mpCost),
        SKILLS[enemy.basicSkill],
      ].filter(Boolean);
      const reach = this.computeReachable(enemy);
      const positions = [
        { gx: enemy.gx, gz: enemy.gz },
        ...Array.from(reach.keys()).map((k) => {
          const [gx, gz] = k.split(',').map(Number);
          return { gx, gz };
        }),
      ];
      const origGx = enemy.gx, origGz = enemy.gz;
      for (const pos of positions) {
        enemy.gx = pos.gx;
        enemy.gz = pos.gz;
        for (const sk of usableSkills) {
          const tiles = this.computeSkillTiles(enemy, sk);
          for (const key of tiles) dangerSet.add(key);
        }
      }
      enemy.gx = origGx;
      enemy.gz = origGz;
    }
    return dangerSet;
  }

  renderDangerOverlays() {
    this.clearDangerOverlays();
    if (!this.showDangerZone || !this.world || this.screen !== 'battle') return;
    const dangerSet = this.computeDangerTiles();
    for (const key of dangerSet) {
      const [gx, gz] = key.split(',').map(Number);
      const cell = this.world.getCell(gx, gz);
      if (!cell) continue;
      const p = this.world.gridToWorld(gx, gz, cell.h);
      const stairBoost = cell.stair ? 0.22 : 0;
      const mat = new THREE.MeshBasicMaterial({
        map: this.textures.dangerTile,
        transparent: true,
        opacity: 0.78,
        toneMapped: false,
        depthWrite: false,
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.98), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(p.x, p.y + 0.018 + stairBoost, p.z);
      this.dangerGroup.add(m);
      this.dangerOverlays.push(m);
    }
  }

  toggleDangerZone() {
    if (this.screen !== 'battle') return false;
    this.showDangerZone = !this.showDangerZone;
    sfx.select();
    this.renderDangerOverlays();
    this.ui.updateBattleHUD();
    return this.showDangerZone;
  }

  toggleBattleSpeed() {
    this.speedMult = this.speedMult === 1 ? 2 : 1;
    sfx.select();
    this.ui.updateBattleHUD();
    return this.speedMult;
  }

  scaledMs(ms) {
    return Math.max(35, Math.round(ms / this.speedMult));
  }

  addTileOverlay(gx, gz, tex, opacity = 0.9, yOff = 0.025) {
    const cell = this.world.getCell(gx, gz);
    if (!cell) return;
    const p = this.world.gridToWorld(gx, gz, cell.h);
    const stairBoost = cell.stair ? 0.22 : 0;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity,
      toneMapped: false,
      depthWrite: false,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.98), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(p.x, p.y + yOff + stairBoost, p.z);
    this.overlayGroup.add(m);
    this.tileOverlays.push({ mesh: m, baseOpacity: opacity });
  }

  renderOverlays() {
    this.clearOverlays();
    const u = this.activeUnit;
    if (!u || !u.alive || u.team !== 'player' || this.screen !== 'battle' || this.dialogueActive) return;

    const op = this.styleConfig.gridOpacity;
    const isUO = this.styleConfig.artMode === 'uo';
    const moveTex = isUO ? this.textures.uoMoveTile : this.textures.moveTile;
    const atkTex = isUO ? this.textures.uoAttackTile : this.textures.attackTile;
    const aoeTex = isUO ? this.textures.uoAoeTile : this.textures.aoeTile;
    const healTex = isUO ? this.textures.uoHealTile : this.textures.healTile;

    if (this.commandMode === 'move' && !u.moved) {
      for (const key of this.reachableMap.keys()) {
        const [gx, gz] = key.split(',').map(Number);
        this.addTileOverlay(gx, gz, moveTex, op, 0.026);
      }
      // Also highlight immediately strikeable enemies in gold so quick-attack works effortlessly!
      if (!u.acted) {
        const basic = SKILLS[u.basicSkill];
        const basicTiles = this.computeSkillTiles(u, basic);
        for (const key of basicTiles) {
          const [gx, gz] = key.split(',').map(Number);
          const occ = this.getUnitAt(gx, gz);
          if (occ && occ.team === 'enemy') {
            this.addTileOverlay(gx, gz, atkTex, op, 0.034);
          }
        }
      }
    } else if (this.commandMode === 'skill' && !u.acted) {
      const sk = SKILLS[this.selectedSkillId || u.basicSkill];
      const baseTex = sk.target === 'ally' ? healTex : atkTex;
      for (const key of this.skillTargetSet) {
        const [gx, gz] = key.split(',').map(Number);
        this.addTileOverlay(gx, gz, baseTex, op, 0.028);
      }

      // Live AoE / Line-Pierce splash preview on hover!
      if ((sk.aoe || sk.linePierce) && this.hoveredTile && this.skillTargetSet.has(`${this.hoveredTile.gx},${this.hoveredTile.gz}`)) {
        const splash = this.getSkillAffectedCoords(u, sk, this.hoveredTile.gx, this.hoveredTile.gz);
        splash.forEach(([sx, sz]) => {
          if (this.world.isWalkable(sx, sz)) {
            this.addTileOverlay(sx, sz, sk.target === 'ally' ? healTex : aoeTex, Math.min(1, op + 0.1), 0.04);
          }
        });
      }
    }
  }

  // =========================================================================
  // FLUID ANIMATIONS, COMBAT EXECUTION & PROGRESSION
  // =========================================================================
  faceUnitToward(unit, tx, tz) {
    const dx = tx - unit.gx;
    const dz = tz - unit.gz;
    if (Math.abs(dx) >= Math.abs(dz) && dx !== 0) {
      unit.dir = { x: Math.sign(dx), z: 0 };
    } else if (dz !== 0) {
      unit.dir = { x: 0, z: Math.sign(dz) };
    }
    this.updateFacingChevron(unit);

    const uPos = this.world.gridToWorld(unit.gx, unit.gz, 0);
    const tPos = this.world.gridToWorld(tx, tz, 0);
    const camRight = new THREE.Vector3(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw));
    const dot = tPos.sub(uPos).dot(camRight);
    if (Math.abs(dot) > 0.01) unit.facing = dot >= 0 ? 'right' : 'left';
  }

  async moveUnitAlongPath(unit, path, saveUndo = false) {
    this.busy = true;
    this.clearOverlays();
    this.ui.hideForecast();

    if (saveUndo) {
      this.moveSnapshot = {
        gx: unit.gx,
        gz: unit.gz,
        dir: { ...unit.dir },
        pos: unit.group.position.clone(),
      };
    }

    for (let i = 1; i < path.length; i++) {
      const from = path[i - 1], to = path[i];
      const fromCell = this.world.getCell(from.gx, from.gz);
      const toCell = this.world.getCell(to.gx, to.gz);
      const p0 = this.world.gridToWorld(from.gx, from.gz, fromCell.h);
      if (fromCell.stair) p0.y += 0.2;
      const p1 = this.world.gridToWorld(to.gx, to.gz, toCell.h);
      if (toCell.stair) p1.y += 0.2;

      this.faceUnitToward(unit, to.gx, to.gz);
      sfx.step();

      const dur = this.scaledMs(165);
      const start = performance.now();
      await new Promise((resolve) => {
        const anim = (now) => {
          const t = Math.min(1, (now - start) / dur);
          // Smooth ease-in-out hop across elevation
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          unit.group.position.lerpVectors(p0, p1, ease);
          const hopH = 0.34 + Math.abs(toCell.h - fromCell.h) * 0.16;
          unit.group.position.y += Math.sin(t * Math.PI) * hopH;
          const air = Math.sin(t * Math.PI);
          unit.spriteMesh.scale.set(1 - air * 0.06, 1 + air * 0.08, 1);
          if (t < 1) requestAnimationFrame(anim);
          else resolve();
        };
        requestAnimationFrame(anim);
      });

      unit.gx = to.gx;
      unit.gz = to.gz;
      unit.group.position.copy(p1);
      unit.spriteMesh.scale.set(1, 1, 1);
    }

    unit.moved = true;
    unit.tilesMovedThisTurn = Math.max(0, path.length - 1);
    if (this.showDangerZone) this.renderDangerOverlays();
    this.focusCameraOnUnit(unit);
    this.busy = false;
  }

  async slideUnitTo(unit, gx, gz) {
    const cell = this.world.getCell(gx, gz);
    const p0 = unit.group.position.clone();
    const p1 = this.world.gridToWorld(gx, gz, cell.h);
    if (cell.stair) p1.y += 0.2;
    unit.gx = gx;
    unit.gz = gz;
    const start = performance.now();
    const dur = this.scaledMs(210);
    await new Promise((resolve) => {
      const anim = (now) => {
        const t = Math.min(1, (now - start) / dur);
        const ease = 1 - Math.pow(1 - t, 3);
        unit.group.position.lerpVectors(p0, p1, ease);
        unit.group.position.y += Math.sin(t * Math.PI) * 0.22;
        if (t < 1) requestAnimationFrame(anim);
        else resolve();
      };
      requestAnimationFrame(anim);
    });
    unit.group.position.copy(p1);
  }

  async executeSkill(attacker, skill, targetGx, targetGz, session) {
    this.busy = true;
    this.moveSnapshot = null; // once you act, move is committed!
    this.clearOverlays();
    this.ui.hideForecast();
    this.faceUnitToward(attacker, targetGx, targetGz);

    attacker.mp = Math.max(0, attacker.mp - skill.mpCost);
    attacker.animState = 'action';

    const atkCell = this.world.getCell(attacker.gx, attacker.gz);
    const tgtCell = this.world.getCell(targetGx, targetGz);
    const startPos = this.world.gridToWorld(attacker.gx, attacker.gz, atkCell.h);
    if (atkCell.stair) startPos.y += 0.2;
    const tgtPos = this.world.gridToWorld(targetGx, targetGz, tgtCell.h);
    if (tgtCell.stair) tgtPos.y += 0.2;

    // Dramatic Fire Emblem-Inspired Special Ability Cut-In Banner + Camera Zoom Punch!
    const prevZoom = this.targetZoom;
    if (skill.mpCost > 0 && CUTIN_SPRITE_KEYS.has(attacker.spriteKey)) {
      this.focusCameraOnUnit(attacker);
      this.targetZoom = Math.min(1.42, prevZoom + 0.16);
      await this.ui.playSkillCutIn({
        spriteKey: attacker.spriteKey,
        unitName: attacker.name,
        skillName: skill.name,
        quote: skill.cutinQuote || (attacker.barks?.[0] || ''),
        accent: skill.cutinColor || (attacker.team === 'enemy' ? '#ff6257' : '#ffe066'),
        isEnemy: attacker.team === 'enemy',
        speedMult: this.speedMult,
      });
      if (this.battleSessionId !== session) {
        this.targetZoom = prevZoom;
        return;
      }
      // Shift camera toward impact area for maximum cinematic punch!
      this.targetFocus.set(
        THREE.MathUtils.clamp(tgtPos.x * 0.35, -2.0, 2.0),
        0.95 + Math.max(0, (tgtPos.y - 0.8) * 0.25),
        THREE.MathUtils.clamp(tgtPos.z * 0.35, -1.6, 1.6)
      );
    } else {
      this.spawnBattleBark(attacker);
    }

    // Signature VFX choreography per skill
    await this.playSkillVFX(attacker, skill, startPos, tgtPos);
    this.targetZoom = prevZoom;
    if (this.battleSessionId !== session) return;

    const coords = this.getSkillAffectedCoords(attacker, skill, targetGx, targetGz);
    const damaged = [];
    let expEarned = 0;

    // Astrid's Oath Cleave adjacent ally splash heal
    if (skill.allySplashHeal) {
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => {
        const ally = this.getUnitAt(attacker.gx + dx, attacker.gz + dz);
        if (ally && ally.team === attacker.team && ally.hp < ally.stats.maxHp) {
          ally.hp = Math.min(ally.stats.maxHp, ally.hp + skill.allySplashHeal);
          this.updateUnitHpBar(ally);
          this.spawnFloatingText(ally.group.position.clone().add(new THREE.Vector3(0, 1.45, 0)), `+${skill.allySplashHeal}`, 'ROSE OATH', 'heal');
        }
      });
    }

    if (skill.selfBuff === 'aegis') {
      attacker.statuses.aegis = 2;
      this.spawnFloatingText(attacker.group.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 'AEGIS', 'GUARD UP', 'buff');
    }

    for (let idx = 0; idx < coords.length; idx++) {
      const [hx, hz] = coords[idx];
      const uHere = this.getUnitAt(hx, hz);
      if (!uHere) continue;

      if (skill.target === 'ally') {
        if (uHere.team !== attacker.team) continue;
        const preview = this.computeCombatOutcome(attacker, skill, uHere);
        uHere.hp = Math.min(uHere.stats.maxHp, uHere.hp + preview.amount);
        if (skill.cleanse) {
          uHere.statuses.burn = 0;
          uHere.statuses.marked = 0;
        }
        if (skill.grantBuff === 'aegis') uHere.statuses.aegis = 2;
        let healSub = skill.grantBuff === 'aegis' ? 'AEGIS WARD' : 'SANCTUARY';
        if (attacker.passive?.id === 'lantern_grace') {
          uHere.mp = Math.min(uHere.stats.maxMp, uHere.mp + 4);
          healSub = 'LANTERN +4 MP';
        }
        this.updateUnitHpBar(uHere);
        this.spawnFloatingText(
          uHere.group.position.clone().add(new THREE.Vector3(0, 1.45, 0)),
          `+${preview.amount}`,
          healSub,
          'heal'
        );
        expEarned = Math.max(expEarned, 26);
        continue;
      }

      if (uHere.team === attacker.team) continue;

      const preview = this.computeCombatOutcome(attacker, skill, uHere, { isSplash: skill.aoe && idx > 0 });
      const isCrit = Math.random() * 100 < preview.critChance;
      const finalDmg = isCrit ? Math.round(preview.amount * 1.4) : preview.amount;

      uHere.hp = Math.max(0, uHere.hp - finalDmg);
      uHere.animState = 'hit';
      uHere.hitTiltTimer = 0.28;
      uHere.hitTiltDir = uHere.facing === 'right' ? -1 : 1;
      this.updateUnitHpBar(uHere);

      if (uHere.statuses.marked > 0 && skill.inflict !== 'marked') uHere.statuses.marked = 0;
      if (skill.inflict === 'marked') uHere.statuses.marked = 2;
      if (skill.inflict === 'burn') uHere.statuses.burn = 2;
      if (skill.delayCt) uHere.ct = Math.max(0, uHere.ct - skill.delayCt);

      const tag = isCrit
        ? '★ CRITICAL!'
        : preview.tags.length > 0
        ? preview.tags[0]
        : '';
      this.spawnFloatingText(
        uHere.group.position.clone().add(new THREE.Vector3(0, 1.45, 0)),
        `-${finalDmg}`,
        tag,
        isCrit ? 'crit' : 'dmg'
      );

      if (isCrit) {
        sfx.crit();
        this.hitStopTimer = 0.055;
        this.triggerCritFlash();
        this.triggerShake(0.18, 0.22);
        this.spawnShockwaveRing(uHere.group.position, 0xffe478, 1.65);
        // Kaelen Passive — Corsair's Gambit (+8 MP & +20 CT on Critical Hit!)
        if (attacker.passive?.id === 'corsair_gambit') {
          attacker.mp = Math.min(attacker.stats.maxMp, attacker.mp + 8);
          attacker.ct = Math.min(95, attacker.ct + 20);
          this.spawnFloatingText(
            attacker.group.position.clone().add(new THREE.Vector3(0, 1.75, 0)),
            '+8 MP · +20 CT',
            '✦ CORSAIR GAMBIT',
            'buff'
          );
        }
      } else {
        sfx.hit();
      }

      // Smooth knockback slide if applicable and tile behind is open!
      if (uHere.hp > 0 && skill.knockback) {
        const kx = uHere.gx + Math.sign(uHere.gx - attacker.gx);
        const kz = uHere.gz + Math.sign(uHere.gz - attacker.gz);
        const tCell = this.world.getCell(uHere.gx, uHere.gz);
        if (this.world.isWalkable(kx, kz) && !this.getUnitAt(kx, kz)) {
          const destCell = this.world.getCell(kx, kz);
          if (destCell.h <= tCell.h + 1) {
            await this.slideUnitTo(uHere, kx, kz);
          }
        }
      }

      damaged.push(uHere);
      expEarned += uHere.hp <= 0 ? 48 : 24;

      // Vaan Passive (Sky-Pirate's Fortune) + Pilfer Strike Gold Theft!
      if (attacker.team === 'player') {
        let stolen = 0;
        if (attacker.passive?.id === 'sky_pirate_fortune') {
          stolen += uHere.hp <= 0 ? 35 : 15;
        }
        if (skill.stealGold) stolen += skill.stealGold;
        if (stolen > 0) {
          this.campaign.gold += stolen;
          this.campaign.save();
          sfx.buy();
          this.spawnFloatingText(
            uHere.group.position.clone().add(new THREE.Vector3(0, 1.85, 0)),
            `+${stolen} G`,
            '🪙 PILFERED!',
            'levelup'
          );
        }
      }
    }

    await this.sleep(240);
    if (this.battleSessionId !== session) return;

    attacker.animState = 'idle';
    damaged.forEach((v) => {
      v.animState = 'idle';
      if (v.hp <= 0) this.handleUnitKO(v);
    });

    // Grant EXP & check for celebratory in-battle Level-Up!
    if (attacker.team === 'player' && attacker.heroId && expEarned > 0) {
      const res = this.campaign.grantExp(attacker.heroId, Math.min(75, expEarned));
      if (res.leveledUp) {
        sfx.levelUp();
        const { total } = this.campaign.getHeroComputedStats(attacker.heroId);
        const hpGain = total.maxHp - attacker.stats.maxHp;
        attacker.level = res.newLevel;
        attacker.stats = { ...total };
        attacker.hp = Math.min(attacker.stats.maxHp, attacker.hp + Math.max(15, hpGain));
        attacker.mp = attacker.stats.maxMp;
        this.updateUnitHpBar(attacker);
        this.spawnPixelBurst(attacker.group.position.clone().add(new THREE.Vector3(0, 0.85, 0)), [0xffe478, 0xffffff, 0x78f5ff], 26, 0.9);
        this.spawnFloatingText(
          attacker.group.position.clone().add(new THREE.Vector3(0, 1.85, 0)),
          `LEVEL ${res.newLevel}!`,
          '★ LEVEL UP',
          'levelup'
        );
        await this.sleep(480);
      }
    }

    attacker.acted = true;
    this.busy = false;
    this.ui.updateBattleHUD();

    if (this.checkBattleOutcome(session)) return;

    // If hero both moved & acted, auto-advance to next unit smoothly!
    if (attacker.team === 'player') {
      if (attacker.moved && attacker.acted) {
        await this.sleep(200);
        this.advanceTurn(session);
      } else {
        this.setCommandMode('move');
      }
    }
  }

  handleUnitKO(v) {
    v.alive = false;
    v.hpGroup.visible = false;
    v.ring.visible = false;
    v.facingMesh.visible = false;
    const vp = v.group.position.clone().add(new THREE.Vector3(0, 0.65, 0));
    this.spawnPixelBurst(vp, [0xffdf85, 0xffffff, v.team === 'enemy' ? 0xe65045 : 0x5ef0e4], 28, 1.05);
    this.spawnShockwaveRing(v.group.position, v.team === 'enemy' ? 0xff7060 : 0x5ef0e4, 1.65);
    if (this.showDangerZone) this.renderDangerOverlays();

    // Smooth JRPG spirit-dissolve ascend animation before removing the sprite!
    const startY = v.group.position.y;
    const start = performance.now();
    const dur = this.scaledMs(360);
    v.spriteMat.transparent = true;
    const anim = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const ease = 1 - Math.pow(1 - t, 3);
      v.group.position.y = startY + ease * 0.52;
      v.spriteMesh.scale.set(1 - ease * 0.45, 1 + ease * 0.35, 1);
      v.spriteMat.opacity = Math.max(0, 1 - t);
      if (t < 1) requestAnimationFrame(anim);
      else v.group.visible = false;
    };
    requestAnimationFrame(anim);
  }

  async playSkillVFX(attacker, skill, startPos, tgtPos) {
    const vfx = skill.vfx;
    if (vfx === 'red_spiral') {
      sfx.redSpiral();
      const origY = attacker.group.position.y;
      attacker.group.position.y = origY + 0.28;
      this.flashSpellLight(startPos, 0xff5a38, 5.4);
      const runeDone = this.spawnGroundRune(tgtPos, this.textures.fireRuneTex);
      const vortexDone = this.spawnRedSpiralVortex(tgtPos);
      await this.sleep(190);
      this.flashSpellLight(tgtPos, 0xff4228, 8.6);
      this.triggerShake(0.22, 0.3);
      this.spawnShockwaveRing(tgtPos, 0xff4838, 2.6);
      this.spawnShockwaveRing(tgtPos, 0xffe478, 2.0);
      this.spawnPixelBurst(
        tgtPos.clone().add(new THREE.Vector3(0, 0.85, 0)),
        [0xff3b2e, 0xff8838, 0xffe478, 0xffffff],
        36,
        1.3
      );
      await Promise.all([runeDone, vortexDone]);
      attacker.group.position.y = origY;
    } else if (vfx === 'flare') {
      sfx.spell();
      this.flashSpellLight(startPos, 0xff6b3d, 4.6);
      const runeDone = this.spawnGroundRune(tgtPos, this.textures.fireRuneTex);
      await this.spawnCrimsonMeteor(tgtPos);
      sfx.meteorCrash();
      this.flashSpellLight(tgtPos, 0xff4e24, 8.5);
      this.triggerShake(0.22, 0.28);
      this.spawnShockwaveRing(tgtPos, 0xff5a2e, 2.45);
      this.spawnShockwaveRing(tgtPos, 0xffe478, 1.75);
      this.spawnPixelBurst(
        tgtPos.clone().add(new THREE.Vector3(0, 0.78, 0)),
        [0xff3b24, 0xff9838, 0xffe885, 0xffffff],
        34,
        1.22
      );
      await runeDone;
    } else if (vfx === 'frost') {
      sfx.spell();
      this.flashSpellLight(startPos, 0x6ef8ff, 4.4);
      const runeDone = this.spawnGroundRune(tgtPos, this.textures.runeCircleTex);
      const spikesDone = this.spawnFrostSpikes(tgtPos);
      await this.sleep(150);
      sfx.iceShatter();
      this.flashSpellLight(tgtPos, 0x5ef8ff, 7.6);
      this.triggerShake(0.14, 0.18);
      this.spawnShockwaveRing(tgtPos, 0x7ef8ff, 2.1);
      this.spawnPixelBurst(
        tgtPos.clone().add(new THREE.Vector3(0, 0.72, 0)),
        [0x6ef8ff, 0xffffff, 0x9bc8ff, 0xd8f8ff],
        30,
        1.1
      );
      await Promise.all([runeDone, spikesDone]);
    } else if (vfx === 'sanctuary') {
      sfx.heal();
      this.flashSpellLight(startPos, 0xffe999, 4.2);
      const runeDone = this.spawnGroundRune(tgtPos, this.textures.sanctuaryRuneTex);
      const domeDone = this.spawnSanctuaryDome(tgtPos, skill.grantBuff === 'aegis' ? 0xffe278 : 0x7cf2ba);
      this.spawnRosePetalStorm(tgtPos, skill.grantBuff === 'aegis' ? [0xffe066, 0xffb86c, 0xfff5d4] : [0x7cf2ba, 0xfff4b0, 0xffffff]);
      await this.sleep(170);
      this.flashSpellLight(tgtPos, 0xffe88c, 6.2);
      this.spawnShockwaveRing(tgtPos, 0x7ef5d8, 1.9);
      this.spawnPixelBurst(tgtPos.clone().add(new THREE.Vector3(0, 0.72, 0)), [0xfff4b0, 0x7ef5d8, 0xffffff], 24, 0.9);
      await Promise.all([runeDone, domeDone]);
    } else if (vfx === 'holy_ray') {
      sfx.heal();
      this.flashSpellLight(startPos, 0xffe999, 4.4);
      const runeDone = this.spawnGroundRune(tgtPos, this.textures.sanctuaryRuneTex);
      const pillarDone = this.spawnCelestialLightPillar(tgtPos, 0xffe88c);
      await this.sleep(170);
      this.flashSpellLight(tgtPos, 0xfff2a6, 7.8);
      this.triggerShake(0.14, 0.18);
      this.spawnShockwaveRing(tgtPos, 0xffe88c, 2.0);
      this.spawnPixelBurst(tgtPos.clone().add(new THREE.Vector3(0, 0.78, 0)), [0xfff4b0, 0xffe278, 0xffffff], 28, 0.95);
      await Promise.all([runeDone, pillarDone]);
    } else if (vfx === 'hawk') {
      sfx.hawk();
      this.flashSpellLight(startPos, 0x5ef0e0, 4.0);
      await this.spawnHaribonEagleDive(startPos, tgtPos);
      this.flashSpellLight(tgtPos, 0xffe28a, 5.8);
      this.triggerShake(0.14, 0.18);
      this.spawnShockwaveRing(tgtPos, 0xffe48a, 1.75);
      this.spawnShockwaveRing(tgtPos, 0x5ef0e0, 1.3);
      this.spawnPixelBurst(tgtPos.clone().add(new THREE.Vector3(0, 0.72, 0)), [0xffe48a, 0xc88a48, 0x5ef0e0, 0xffffff], 24, 0.85);
    } else if (vfx === 'dragoon_jump') {
      sfx.jump();
      const origPos = attacker.group.position.clone();
      const skyHigh = origPos.clone().add(new THREE.Vector3(0, 5.6, 0));
      const tAscend = performance.now();
      const durUp = this.scaledMs(190);
      // 1. Vanishing Dragoon Sky-Ascent!
      await new Promise((resolve) => {
        const anim = (now) => {
          const k = Math.min(1, (now - tAscend) / durUp);
          const ease = k * k;
          attacker.group.position.lerpVectors(origPos, skyHigh, ease);
          attacker.spriteMesh.scale.set(1 - k * 0.35, 1 + k * 0.55, 1);
          if (k < 1) requestAnimationFrame(anim);
          else resolve();
        };
        requestAnimationFrame(anim);
      });
      // 2. Sapphire Target Lock-On Beam before meteoric dive!
      this.spawnLightPillar(tgtPos, 0x66c8ff);
      await this.sleep(110);
      const tDive = performance.now();
      const durDown = this.scaledMs(160);
      const highDrop = tgtPos.clone().add(new THREE.Vector3(0, 5.4, 0));
      const impactPos = tgtPos.clone().add(new THREE.Vector3(0, 0.25, 0));
      await new Promise((resolve) => {
        const anim = (now) => {
          const k = Math.min(1, (now - tDive) / durDown);
          attacker.group.position.lerpVectors(highDrop, impactPos, k * k);
          attacker.spriteMesh.scale.set(0.82, 1.35, 1);
          if (k < 1) requestAnimationFrame(anim);
          else resolve();
        };
        requestAnimationFrame(anim);
      });
      attacker.spriteMesh.scale.set(1, 1, 1);
      sfx.iceShatter();
      this.spawnLightningBolts(tgtPos, 0x78e4ff);
      this.spawnSlashArc(tgtPos);
      this.spawnShockwaveRing(tgtPos, 0x78d4ff, 2.3);
      this.spawnShockwaveRing(tgtPos, 0xffffff, 1.55);
      this.flashSpellLight(tgtPos, 0x6ec6ff, 7.6);
      this.triggerShake(0.22, 0.26);
      this.spawnPixelBurst(tgtPos.clone().add(new THREE.Vector3(0, 0.65, 0)), [0x78d4ff, 0xffffff, 0xffe48a], 30, 1.05);
      await this.sleep(140);
      attacker.group.position.copy(origPos);
    } else if (vfx === 'gunblade') {
      sfx.gunblade();
      await this.lungeUnit(attacker, tgtPos, 0.22, 110, () => {
        this.spawnMuzzleCone(startPos.clone().add(new THREE.Vector3(0, 0.72, 0)), tgtPos.clone().add(new THREE.Vector3(0, 0.68, 0)));
      });
      this.spawnSlashArc(tgtPos);
      await this.launchProjectile(
        startPos.clone().add(new THREE.Vector3(0, 0.74, 0)),
        tgtPos.clone().add(new THREE.Vector3(0, 0.66, 0)),
        0xff8848,
        0.38,
        0.11
      );
      this.flashSpellLight(tgtPos, 0xff6247, 6.2);
      this.triggerShake(0.15, 0.18);
      this.spawnShockwaveRing(tgtPos, 0xff7848, 1.65);
      this.spawnPixelBurst(tgtPos.clone().add(new THREE.Vector3(0, 0.65, 0)), [0xff6b4a, 0xffe478, 0xffffff, 0xc8ccd6], 24, 0.85);
    } else if (vfx === 'wind_slash') {
      sfx.windDash();
      if (skill.id === 'pilfer_strike') {
        await this.playPhantomDashBlitz(attacker, tgtPos);
      } else {
        await this.playWhirlwindStrike(attacker, tgtPos);
      }
    } else if (vfx === 'holy_slash') {
      sfx.slash();
      await this.lungeUnit(attacker, tgtPos, 0.34, 150, () => {
        this.spawnSlashArc(tgtPos);
        this.spawnRosePetalStorm(tgtPos, [0xffe066, 0xffa6b8, 0xfff5d4]);
        this.flashSpellLight(tgtPos, 0xffe278, 6.0);
        this.spawnShockwaveRing(tgtPos, 0xffe278, 1.85);
        this.triggerShake(0.13, 0.16);
        this.spawnPixelBurst(tgtPos.clone().add(new THREE.Vector3(0, 0.7, 0)), [0xffe478, 0x7cf2ba, 0xffffff], 22, 0.8);
      });
    } else if (vfx === 'solar_slash') {
      sfx.windDash();
      const origY = attacker.group.position.y;
      attacker.group.position.y = origY + 0.32;
      this.flashSpellLight(startPos, 0xffe066, 6.2);
      await this.sleep(110);
      await this.spawnSolarCrescentWave(startPos, tgtPos);
      attacker.group.position.y = origY;
      this.spawnSlashArc(tgtPos);
      this.flashSpellLight(tgtPos, 0xffe066, 7.2);
      this.spawnShockwaveRing(tgtPos, 0xffe066, 2.2);
      this.triggerShake(0.18, 0.22);
      this.spawnPixelBurst(tgtPos.clone().add(new THREE.Vector3(0, 0.72, 0)), [0xffe066, 0xffaa38, 0xffffff], 28, 0.95);
    } else if (skill.linePierce) {
      sfx.windDash();
      await this.lungeUnit(attacker, tgtPos, 0.26, 130, () => {
        this.spawnPiercingLanceBeam(startPos, tgtPos);
        this.flashSpellLight(tgtPos, 0x78d8ff, 6.2);
        this.spawnShockwaveRing(tgtPos, 0x78d8ff, 1.75);
        this.triggerShake(0.13, 0.16);
        this.spawnPixelBurst(tgtPos.clone().add(new THREE.Vector3(0, 0.68, 0)), [0x78d8ff, 0xffffff, 0xffe48a], 22, 0.8);
      });
    } else if (vfx === 'arrow' || vfx === 'bolt') {
      sfx.select();
      await this.launchProjectile(
        startPos.clone().add(new THREE.Vector3(0, 0.78, 0)),
        tgtPos.clone().add(new THREE.Vector3(0, 0.65, 0)),
        vfx === 'bolt' ? 0x7ef5ff : 0xffe699,
        0.95,
        0.075
      );
      this.spawnPixelBurst(tgtPos.clone().add(new THREE.Vector3(0, 0.65, 0)), [0xfff2a6, 0xffffff], 14, 0.58);
    } else {
      sfx.slash();
      await this.lungeUnit(attacker, tgtPos, 0.32, 130, () => {
        this.spawnSlashArc(tgtPos);
        this.flashSpellLight(tgtPos, 0xffe494, 5.0);
        this.triggerShake(0.11, 0.15);
        this.spawnPixelBurst(tgtPos.clone().add(new THREE.Vector3(0, 0.68, 0)), [0xffffff, 0xffe48a, 0x78e8ff], 18, 0.72);
      });
    }
  }

  async lungeUnit(attacker, tgtPos, fraction = 0.3, totalMs = 140, onPeak = null) {
    const orig = attacker.group.position.clone();
    const peak = orig.clone().lerp(tgtPos, fraction);
    peak.y = orig.y + 0.06;
    const dur = this.scaledMs(totalMs);
    const t0 = performance.now();
    let firedPeak = false;
    await new Promise((resolve) => {
      const anim = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        if (k < 0.45) {
          const easeOut = 1 - Math.pow(1 - k / 0.45, 3);
          attacker.group.position.lerpVectors(orig, peak, easeOut);
        } else {
          if (!firedPeak) {
            firedPeak = true;
            if (onPeak) onPeak();
          }
          const back = (k - 0.45) / 0.55;
          attacker.group.position.lerpVectors(peak, orig, back * back);
        }
        if (k < 1) requestAnimationFrame(anim);
        else resolve();
      };
      requestAnimationFrame(anim);
    });
    attacker.group.position.copy(orig);
  }

  triggerCritFlash() {
    const el = document.getElementById('crit-flash');
    if (!el) return;
    el.classList.remove('active');
    void el.offsetWidth;
    el.classList.add('active');
  }

  spawnShockwaveRing(pos, colorHex = 0xffe478, maxScale = 1.7) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.34, 28),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, pos.y + 0.07, pos.z);
    this.vfxGroup.add(ring);
    const start = performance.now();
    const dur = this.scaledMs(320);
    const anim = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const ease = 1 - Math.pow(1 - t, 3);
      ring.scale.setScalar(0.5 + ease * maxScale);
      ring.material.opacity = (1 - t) * 0.88;
      if (t < 1) requestAnimationFrame(anim);
      else {
        this.vfxGroup.remove(ring);
        ring.geometry.dispose();
        ring.material.dispose();
      }
    };
    requestAnimationFrame(anim);
  }

  spawnLightPillar(pos, colorHex = 0xffe88c) {
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.44, 5.2, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.82,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    pillar.position.set(pos.x, pos.y + 2.6, pos.z);
    this.vfxGroup.add(pillar);
    const start = performance.now();
    const dur = this.scaledMs(420);
    const anim = (now) => {
      const t = Math.min(1, (now - start) / dur);
      pillar.scale.set(1 - t * 0.55, 1, 1 - t * 0.55);
      pillar.material.opacity = t < 0.3 ? (t / 0.3) * 0.85 : (1 - (t - 0.3) / 0.7) * 0.85;
      if (t < 1) requestAnimationFrame(anim);
      else {
        this.vfxGroup.remove(pillar);
        pillar.geometry.dispose();
        pillar.material.dispose();
      }
    };
    requestAnimationFrame(anim);
  }

  // Vaan's signature FFXII Quickening: rising 3D helical crimson-and-gold cyclone!
  spawnRedSpiralVortex(pos) {
    const group = new THREE.Group();
    group.position.copy(pos);
    const colors = [0xff3224, 0xff6e32, 0xffcc48, 0xfff5c4];
    const shards = [];
    for (let i = 0; i < 34; i++) {
      const sz = 0.08 + (i % 4) * 0.032;
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(sz, sz * 1.4, sz),
        new THREE.MeshBasicMaterial({
          color: colors[i % colors.length],
          toneMapped: false,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      group.add(m);
      shards.push({
        mesh: m,
        baseAngle: (i / 34) * Math.PI * 6,
        yOff: (i / 34) * 2.2,
        rad: 0.35 + (i / 34) * 0.85,
      });
    }
    this.vfxGroup.add(group);
    const start = performance.now();
    const dur = this.scaledMs(520);
    return new Promise((resolve) => {
      const anim = (now) => {
        const t = Math.min(1, (now - start) / dur);
        for (const s of shards) {
          const a = s.baseAngle + t * Math.PI * 4.5;
          const r = s.rad * (0.65 + t * 0.65);
          s.mesh.position.set(Math.cos(a) * r, 0.1 + s.yOff * (0.4 + t * 0.95), Math.sin(a) * r);
          s.mesh.rotation.y = -a;
          s.mesh.rotation.z = t * 6;
          s.mesh.material.opacity = t < 0.7 ? 0.95 : (1 - t) / 0.3;
        }
        if (t < 1) requestAnimationFrame(anim);
        else {
          shards.forEach((s) => {
            s.mesh.geometry.dispose();
            s.mesh.material.dispose();
          });
          this.vfxGroup.remove(group);
          resolve();
        }
      };
      requestAnimationFrame(anim);
    });
  }

  // =========================================================================
  // BESPOKE 3D SIGNATURE SKILL CHOREOGRAPHIES (JRPG / FIRE EMBLEM OVERHAUL)
  // =========================================================================

  // Tala — Haribon Dive: Articulated 3D flapping Philippine Eagle swooping diagonally from high sky!
  spawnHaribonEagleDive(startPos, tgtPos) {
    const eagle = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.52, 6),
      new THREE.MeshBasicMaterial({ color: 0xb67b3c, toneMapped: false })
    );
    body.rotation.x = Math.PI / 2;
    const crest = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xfff5dc, toneMapped: false })
    );
    crest.position.set(0, 0.05, 0.24);
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.14, 4),
      new THREE.MeshBasicMaterial({ color: 0xffd24c, toneMapped: false })
    );
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.02, 0.36);

    const wingGeo = new THREE.BoxGeometry(0.56, 0.04, 0.24);
    wingGeo.translate(0.28, 0, 0);
    const wingMat = new THREE.MeshBasicMaterial({ color: 0xd9a156, toneMapped: false });
    const leftWing = new THREE.Mesh(wingGeo, wingMat);
    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.scale.x = -1;
    eagle.add(body, crest, beak, leftWing, rightWing);
    this.vfxGroup.add(eagle);

    const p0 = startPos.clone().add(new THREE.Vector3(0, 2.9, 0));
    const pMid = startPos.clone().lerp(tgtPos, 0.55).add(new THREE.Vector3(0, 3.8, 0));
    const pHit = tgtPos.clone().add(new THREE.Vector3(0, 0.68, 0));
    const pExit = tgtPos.clone().add(tgtPos.clone().sub(startPos).normalize().multiplyScalar(2.4)).add(new THREE.Vector3(0, 3.2, 0));

    const start = performance.now();
    const dur = this.scaledMs(370);
    let hitFlashed = false;
    return new Promise((resolve) => {
      const anim = (now) => {
        const t = Math.min(1, (now - start) / dur);
        let pos;
        if (t < 0.72) {
          const u = t / 0.72;
          // Quadratic Bezier high-arc stoop straight through target!
          const a = p0.clone().lerp(pMid, u);
          const b = pMid.clone().lerp(pHit, u);
          pos = a.lerp(b, u);
        } else {
          if (!hitFlashed) {
            hitFlashed = true;
            this.spawnSlashArc(tgtPos);
          }
          const u = (t - 0.72) / 0.28;
          pos = pHit.clone().lerp(pExit, u);
        }
        const prev = eagle.position.clone();
        eagle.position.copy(pos);
        if (t > 0.02) eagle.lookAt(pos.clone().add(pos.clone().sub(prev)));
        const flap = Math.sin(t * Math.PI * 10) * 0.62;
        leftWing.rotation.z = flap;
        rightWing.rotation.z = -flap;
        if (t < 1) requestAnimationFrame(anim);
        else {
          eagle.traverse((o) => {
            if (o.geometry) o.geometry.dispose();
            if (o.material) o.material.dispose();
          });
          this.vfxGroup.remove(eagle);
          resolve();
        }
      };
      requestAnimationFrame(anim);
    });
  }

  // Tala — Gale Kampilan: Full 360° spinning whirlwind lunge with rising turquoise wind ribbons!
  async playWhirlwindStrike(attacker, tgtPos) {
    const orig = attacker.group.position.clone();
    const near = orig.clone().lerp(tgtPos, 0.55);
    near.y = orig.y + 0.14;
    const dur = this.scaledMs(310);
    const start = performance.now();
    let hitDone = false;
    await new Promise((resolve) => {
      const anim = (now) => {
        const t = Math.min(1, (now - start) / dur);
        if (t < 0.52) {
          const u = t / 0.52;
          attacker.group.position.lerpVectors(orig, near, 1 - Math.pow(1 - u, 3));
          attacker.spinAngle = u * Math.PI * 2;
        } else {
          if (!hitDone) {
            hitDone = true;
            this.spawnSlashArc(tgtPos);
            this.spawnShockwaveRing(tgtPos, 0x5ef0e0, 2.0);
            this.spawnShockwaveRing(tgtPos, 0xffe478, 1.45);
            this.flashSpellLight(tgtPos, 0x5ef0e0, 6.2);
            this.triggerShake(0.14, 0.18);
            this.spawnPixelBurst(tgtPos.clone().add(new THREE.Vector3(0, 0.72, 0)), [0x5ef0e0, 0xffe478, 0xffffff], 26, 0.92);
          }
          const u = (t - 0.52) / 0.48;
          attacker.group.position.lerpVectors(near, orig, u * u);
          attacker.spinAngle = (1 - u) * Math.PI * 0.4;
        }
        if (t < 1) requestAnimationFrame(anim);
        else resolve();
      };
      requestAnimationFrame(anim);
    });
    attacker.spinAngle = 0;
    attacker.group.position.copy(orig);
  }

  // Vaan — Pilfer Strike: Blinding 3-point phantom afterimage triangle blitz + stolen gold burst!
  async playPhantomDashBlitz(attacker, tgtPos) {
    const orig = attacker.group.position.clone();
    const offsets = [
      new THREE.Vector3(0.62, 0.12, -0.45),
      new THREE.Vector3(-0.62, 0.16, 0.35),
      new THREE.Vector3(0.18, 0.1, 0.55),
    ];
    for (let i = 0; i < offsets.length; i++) {
      // Leave a shimmering turquoise-gold ghost silhouette behind!
      const ghostMat = attacker.spriteMat.clone();
      ghostMat.transparent = true;
      ghostMat.opacity = 0.55;
      ghostMat.color = new THREE.Color(i % 2 === 0 ? 0x6ef8e8 : 0xffe478);
      const ghost = new THREE.Mesh(attacker.spriteMesh.geometry.clone(), ghostMat);
      ghost.position.copy(attacker.group.position).add(new THREE.Vector3(0, 0.02, 0));
      ghost.rotation.copy(attacker.spriteMesh.rotation);
      this.vfxGroup.add(ghost);
      const gStart = performance.now();
      const fadeGhost = (now) => {
        const k = Math.min(1, (now - gStart) / this.scaledMs(220));
        ghostMat.opacity = (1 - k) * 0.52;
        if (k < 1) requestAnimationFrame(fadeGhost);
        else {
          this.vfxGroup.remove(ghost);
          ghost.geometry.dispose();
          ghostMat.dispose();
        }
      };
      requestAnimationFrame(fadeGhost);

      attacker.group.position.copy(tgtPos).add(offsets[i]);
      this.spawnSlashArc(tgtPos);
      if (i === 1) {
        this.flashSpellLight(tgtPos, 0xffe066, 6.4);
        this.triggerShake(0.14, 0.18);
        this.spawnShockwaveRing(tgtPos, 0xffe066, 1.8);
        this.spawnPixelBurst(tgtPos.clone().add(new THREE.Vector3(0, 0.78, 0)), [0xffe066, 0xffd038, 0x5ef0e0, 0xffffff], 28, 0.96);
      }
      await this.sleep(82);
    }
    attacker.group.position.copy(orig);
  }

  // Kaelen — Flintlock Muzzle Flash Cone + Powder Smoke!
  spawnMuzzleCone(from, to) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.78, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffb848,
        transparent: true,
        opacity: 0.92,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    cone.position.copy(from);
    cone.lookAt(to);
    cone.rotateX(Math.PI / 2);
    this.vfxGroup.add(cone);
    const start = performance.now();
    const dur = this.scaledMs(160);
    const anim = (now) => {
      const t = Math.min(1, (now - start) / dur);
      cone.scale.set(1 + t * 0.6, 1 + t * 0.4, 1 + t * 0.6);
      cone.material.opacity = (1 - t) * 0.92;
      if (t < 1) requestAnimationFrame(anim);
      else {
        this.vfxGroup.remove(cone);
        cone.geometry.dispose();
        cone.material.dispose();
      }
    };
    requestAnimationFrame(anim);
  }

  // Astrid & Elowen — Swirling Golden Rose Petal Storm!
  spawnRosePetalStorm(pos, colors = [0xffe066, 0xffa6b8, 0xfff5d4]) {
    const group = new THREE.Group();
    group.position.copy(pos);
    const petals = [];
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.14, 0.08),
        new THREE.MeshBasicMaterial({
          color: colors[i % colors.length],
          transparent: true,
          opacity: 0.92,
          toneMapped: false,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      group.add(m);
      petals.push({
        mesh: m,
        angle: (i / 20) * Math.PI * 4,
        rad: 0.3 + (i % 5) * 0.2,
        yOff: (i / 20) * 1.4,
      });
    }
    this.vfxGroup.add(group);
    const start = performance.now();
    const dur = this.scaledMs(480);
    const anim = (now) => {
      const t = Math.min(1, (now - start) / dur);
      for (const p of petals) {
        const a = p.angle + t * Math.PI * 2.8;
        p.mesh.position.set(Math.cos(a) * p.rad * (0.7 + t * 0.5), 0.15 + p.yOff + t * 1.1, Math.sin(a) * p.rad * (0.7 + t * 0.5));
        p.mesh.rotation.set(t * 5, a, t * 4);
        p.mesh.material.opacity = t < 0.65 ? 0.92 : (1 - t) / 0.35;
      }
      if (t < 1) requestAnimationFrame(anim);
      else {
        petals.forEach((p) => {
          p.mesh.geometry.dispose();
          p.mesh.material.dispose();
        });
        this.vfxGroup.remove(group);
      }
    };
    requestAnimationFrame(anim);
  }

  // Astrid & Elowen — Expanding Translucent 3D Sanctuary Dome!
  spawnSanctuaryDome(pos, colorHex = 0x7cf2ba) {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.42,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    dome.position.set(pos.x, pos.y + 0.04, pos.z);
    this.vfxGroup.add(dome);
    const start = performance.now();
    const dur = this.scaledMs(440);
    return new Promise((resolve) => {
      const anim = (now) => {
        const t = Math.min(1, (now - start) / dur);
        const ease = 1 - Math.pow(1 - t, 3);
        dome.scale.setScalar(0.3 + ease * 1.15);
        dome.material.opacity = t < 0.4 ? (t / 0.4) * 0.44 : (1 - (t - 0.4) / 0.6) * 0.44;
        if (t < 1) requestAnimationFrame(anim);
        else {
          this.vfxGroup.remove(dome);
          dome.geometry.dispose();
          dome.material.dispose();
          resolve();
        }
      };
      requestAnimationFrame(anim);
    });
  }

  // Elowen — Hallowed Ray: Triple-Layered Concentric Spinning Celestial Pillar!
  spawnCelestialLightPillar(pos, colorHex = 0xffe88c) {
    const group = new THREE.Group();
    group.position.set(pos.x, pos.y, pos.z);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 6.0, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
    );
    core.position.y = 3.0;
    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.62, 6.0, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.55, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
    );
    outer.position.y = 3.0;
    const rings = [0, 1, 2].map((idx) => {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(0.55 + idx * 0.12, 0.045, 8, 24),
        new THREE.MeshBasicMaterial({ color: idx === 1 ? 0xffffff : colorHex, transparent: true, opacity: 0.9, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      r.rotation.x = Math.PI / 2;
      r.position.y = 2.6 + idx * 0.85;
      group.add(r);
      return r;
    });
    group.add(core, outer);
    this.vfxGroup.add(group);

    const start = performance.now();
    const dur = this.scaledMs(460);
    return new Promise((resolve) => {
      const anim = (now) => {
        const t = Math.min(1, (now - start) / dur);
        outer.rotation.y = t * 5;
        core.scale.set(1 - t * 0.45, 1, 1 - t * 0.45);
        outer.scale.set(0.8 + Math.sin(t * Math.PI) * 0.4, 1, 0.8 + Math.sin(t * Math.PI) * 0.4);
        const fade = t < 0.25 ? t / 0.25 : (1 - (t - 0.25) / 0.75);
        core.material.opacity = fade * 0.92;
        outer.material.opacity = fade * 0.56;
        rings.forEach((r, idx) => {
          r.position.y = Math.max(0.15, (2.6 + idx * 0.85) * (1 - t * 0.88));
          r.material.opacity = fade * 0.9;
        });
        if (t < 1) requestAnimationFrame(anim);
        else {
          group.traverse((o) => {
            if (o.geometry) o.geometry.dispose();
            if (o.material) o.material.dispose();
          });
          this.vfxGroup.remove(group);
          resolve();
        }
      };
      requestAnimationFrame(anim);
    });
  }

  // Lucian — Jagged 3D Electric Lightning Bolts on Dragoon Slam!
  spawnLightningBolts(pos, colorHex = 0x78e4ff) {
    const group = new THREE.Group();
    group.position.copy(pos);
    for (let b = 0; b < 3; b++) {
      const ang = (b / 3) * Math.PI * 2 + 0.4;
      for (let seg = 0; seg < 4; seg++) {
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(0.07, 0.9, 0.07),
          new THREE.MeshBasicMaterial({ color: seg % 2 === 0 ? 0xffffff : colorHex, transparent: true, opacity: 0.95, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        const jitter = (seg % 2 === 0 ? 1 : -1) * 0.18;
        m.position.set(Math.cos(ang) * 0.28 + jitter, 0.45 + seg * 0.75, Math.sin(ang) * 0.28);
        m.rotation.z = jitter * 1.6;
        group.add(m);
      }
    }
    this.vfxGroup.add(group);
    const start = performance.now();
    const dur = this.scaledMs(240);
    const anim = (now) => {
      const t = Math.min(1, (now - start) / dur);
      group.children.forEach((m) => (m.material.opacity = (1 - t) * 0.95));
      if (t < 1) requestAnimationFrame(anim);
      else {
        group.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) o.material.dispose();
        });
        this.vfxGroup.remove(group);
      }
    };
    requestAnimationFrame(anim);
  }

  // Lucian — Wyvern Pierce: Piercing Sapphire 3D Energy Lance Beam!
  spawnPiercingLanceBeam(from, to) {
    const dir = to.clone().sub(from);
    const dist = Math.max(1.2, dir.length() + 1.0);
    const mid = from.clone().add(dir.clone().normalize().multiplyScalar(dist * 0.5));
    mid.y += 0.68;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.16, dist, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x78dcff, transparent: true, opacity: 0.92, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.copy(mid);
    beam.lookAt(to.clone().add(new THREE.Vector3(0, 0.68, 0)));
    beam.rotateX(Math.PI / 2);
    this.vfxGroup.add(beam);
    const start = performance.now();
    const dur = this.scaledMs(260);
    const anim = (now) => {
      const t = Math.min(1, (now - start) / dur);
      beam.scale.set(1 + t * 0.5, 1, 1 + t * 0.5);
      beam.material.opacity = (1 - t) * 0.92;
      if (t < 1) requestAnimationFrame(anim);
      else {
        this.vfxGroup.remove(beam);
        beam.geometry.dispose();
        beam.material.dispose();
      }
    };
    requestAnimationFrame(anim);
  }

  // Corvus — Crimson Flare: Blazing 3D Descending Meteor!
  spawnCrimsonMeteor(tgtPos) {
    const meteor = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.36, 1),
      new THREE.MeshBasicMaterial({ color: 0xff5a28, toneMapped: false })
    );
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.52, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xffc848, transparent: true, opacity: 0.5, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    meteor.add(core, halo);
    const from = tgtPos.clone().add(new THREE.Vector3(1.8, 5.4, -1.2));
    const impact = tgtPos.clone().add(new THREE.Vector3(0, 0.45, 0));
    meteor.position.copy(from);
    this.vfxGroup.add(meteor);
    const start = performance.now();
    const dur = this.scaledMs(250);
    return new Promise((resolve) => {
      const anim = (now) => {
        const t = Math.min(1, (now - start) / dur);
        const ease = t * t;
        meteor.position.lerpVectors(from, impact, ease);
        core.rotation.x += 0.25;
        core.rotation.y += 0.22;
        if (t < 1) requestAnimationFrame(anim);
        else {
          meteor.traverse((o) => {
            if (o.geometry) o.geometry.dispose();
            if (o.material) o.material.dispose();
          });
          this.vfxGroup.remove(meteor);
          resolve();
        }
      };
      requestAnimationFrame(anim);
    });
  }

  // Corvus — Ashen Frost: 6 Erupting Translucent Crystalline 3D Ice Spikes!
  spawnFrostSpikes(tgtPos) {
    const group = new THREE.Group();
    group.position.copy(tgtPos);
    const spikes = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const h = 0.85 + (i % 2) * 0.35;
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, h, 5),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0x7ef8ff : 0xd8f8ff,
          transparent: true,
          opacity: 0.88,
          toneMapped: false,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      spike.position.set(Math.cos(ang) * 0.44, -0.2, Math.sin(ang) * 0.44);
      spike.rotation.z = -Math.cos(ang) * 0.28;
      spike.rotation.x = Math.sin(ang) * 0.28;
      group.add(spike);
      spikes.push({ mesh: spike, targetY: h * 0.46 });
    }
    this.vfxGroup.add(group);
    const start = performance.now();
    const dur = this.scaledMs(440);
    return new Promise((resolve) => {
      const anim = (now) => {
        const t = Math.min(1, (now - start) / dur);
        const rise = t < 0.35 ? 1 - Math.pow(1 - t / 0.35, 3) : 1;
        const fade = t < 0.7 ? 0.9 : (1 - (t - 0.7) / 0.3) * 0.9;
        for (const s of spikes) {
          s.mesh.position.y = -0.2 + rise * (s.targetY + 0.2);
          s.mesh.material.opacity = fade;
        }
        if (t < 1) requestAnimationFrame(anim);
        else {
          spikes.forEach((s) => {
            s.mesh.geometry.dispose();
            s.mesh.material.dispose();
          });
          this.vfxGroup.remove(group);
          resolve();
        }
      };
      requestAnimationFrame(anim);
    });
  }

  // Prince Alaric — Radiant Sunder: Sweeping Giant Golden Crescent Wave!
  spawnSolarCrescentWave(from, to) {
    const arc = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.96, 20, 1, -Math.PI * 0.45, Math.PI * 0.9),
      new THREE.MeshBasicMaterial({
        color: 0xffe066,
        transparent: true,
        opacity: 0.96,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    arc.rotation.x = -Math.PI / 2;
    const p0 = from.clone().add(new THREE.Vector3(0, 0.72, 0));
    const p1 = to.clone().add(new THREE.Vector3(0, 0.72, 0));
    arc.position.copy(p0);
    this.vfxGroup.add(arc);
    const start = performance.now();
    const dur = this.scaledMs(220);
    return new Promise((resolve) => {
      const anim = (now) => {
        const t = Math.min(1, (now - start) / dur);
        arc.position.lerpVectors(p0, p1, 1 - Math.pow(1 - t, 2));
        arc.scale.setScalar(0.85 + t * 0.85);
        arc.rotation.z = t * 1.4;
        arc.material.opacity = 1 - t * 0.65;
        if (t < 1) requestAnimationFrame(anim);
        else {
          this.vfxGroup.remove(arc);
          arc.geometry.dispose();
          arc.material.dispose();
          resolve();
        }
      };
      requestAnimationFrame(anim);
    });
  }

  // Synced Hero Victory Hop Celebration with Golden Confetti!
  playVictoryCelebration() {
    const winners = this.units.filter((u) => u.alive && u.team === 'player');
    const origins = winners.map((u) => u.group.position.y);
    winners.forEach((u) => {
      this.spawnPixelBurst(u.group.position.clone().add(new THREE.Vector3(0, 1.15, 0)), [0xffe478, 0x5ef0e0, 0xffffff], 18, 0.85);
    });
    const start = performance.now();
    const dur = this.scaledMs(440);
    return new Promise((resolve) => {
      const anim = (now) => {
        const t = Math.min(1, (now - start) / dur);
        const hop = Math.sin(t * Math.PI) * 0.45;
        winners.forEach((u, idx) => {
          u.group.position.y = origins[idx] + hop;
        });
        if (t < 1) requestAnimationFrame(anim);
        else {
          winners.forEach((u, idx) => (u.group.position.y = origins[idx]));
          resolve();
        }
      };
      requestAnimationFrame(anim);
    });
  }

  // =========================================================================
  // SMART ENEMY AI
  // =========================================================================
  async runEnemyTurn(enemy, session) {
    try {
      await this.sleep(360);
      if (this.battleSessionId !== session || !enemy.alive) return;

      const heroes = this.units.filter((u) => u.alive && u.team === 'player');
      if (heroes.length === 0) return;

      // Choose usable skills (prefer special if MP allows!)
      const usableSkills = [
        ...enemy.skills.map((id) => SKILLS[id]).filter((s) => s && enemy.mp >= s.mpCost),
        SKILLS[enemy.basicSkill],
      ];

      const reach = this.computeReachable(enemy);
      const candidatePositions = [
        { gx: enemy.gx, gz: enemy.gz, path: [{ gx: enemy.gx, gz: enemy.gz }] },
        ...Array.from(reach.entries()).map(([k, path]) => {
          const [gx, gz] = k.split(',').map(Number);
          return { gx, gz, path };
        }),
      ];

      let bestPlan = null;
      let bestScore = -9999;

      for (const pos of candidatePositions) {
        const origGx = enemy.gx, origGz = enemy.gz;
        enemy.gx = pos.gx;
        enemy.gz = pos.gz;
        const posCell = this.world.getCell(pos.gx, pos.gz);

        for (const sk of usableSkills) {
          const tiles = this.computeSkillTiles(enemy, sk);
          for (const key of tiles) {
            const [tx, tz] = key.split(',').map(Number);
            const coords = this.getSkillAffectedCoords(enemy, sk, tx, tz);
            let totalDmg = 0;
            let kills = 0;
            coords.forEach(([cx, cz], i) => {
              const h = this.getUnitAt(cx, cz);
              if (h && h.team === 'player') {
                const prev = this.computeCombatOutcome(enemy, sk, h, { isSplash: sk.aoe && i > 0 });
                totalDmg += prev.amount;
                if (prev.amount >= h.hp) kills++;
              }
            });
            if (totalDmg > 0) {
              const score = totalDmg + kills * 45 + (posCell?.h || 0) * 4 + (sk.mpCost > 0 ? 8 : 0);
              if (score > bestScore) {
                bestScore = score;
                bestPlan = { path: pos.path, skill: sk, tx, tz };
              }
            }
          }
        }
        enemy.gx = origGx;
        enemy.gz = origGz;
      }

      if (bestPlan) {
        if (bestPlan.path.length > 1) {
          await this.moveUnitAlongPath(enemy, bestPlan.path, false);
          await this.sleep(140);
        }
        if (this.battleSessionId !== session) return;
        await this.executeSkill(enemy, bestPlan.skill, bestPlan.tx, bestPlan.tz, session);
      } else {
        // March smartly toward nearest hero (seeking high ground along the way!)
        heroes.sort(
          (a, b) =>
            Math.abs(a.gx - enemy.gx) + Math.abs(a.gz - enemy.gz) -
            (Math.abs(b.gx - enemy.gx) + Math.abs(b.gz - enemy.gz))
        );
        const target = heroes[0];
        let bestPath = null;
        let bestDist = Math.abs(target.gx - enemy.gx) + Math.abs(target.gz - enemy.gz);
        for (const [, path] of reach.entries()) {
          const end = path[path.length - 1];
          const d = Math.abs(end.gx - target.gx) + Math.abs(end.gz - target.gz);
          if (d < bestDist) {
            bestDist = d;
            bestPath = path;
          }
        }
        if (bestPath) {
          await this.moveUnitAlongPath(enemy, bestPath, false);
        }
      }

      if (this.battleSessionId !== session || this.battleEnded) return;
      await this.sleep(220);
      this.advanceTurn(session);
    } finally {
      this.busy = false;
    }
  }

  checkBattleOutcome(session) {
    if (this.battleEnded) return true;
    const enemiesLeft = this.units.some((u) => u.alive && u.team === 'enemy');
    const heroesLeft = this.units.some((u) => u.alive && u.team === 'player');
    if (!enemiesLeft) {
      this.battleEnded = true;
      this.showDangerZone = false;
      this.clearOverlays();
      this.clearDangerOverlays();
      this.ui.hideForecast();
      sfx.victory();
      const ch = this.activeChapter;
      const rewardInfo = this.campaign.completeChapter(ch.id);
      const showVictory = () => {
        if (this.battleSessionId !== session) return;
        this.ui.showVictoryModal(ch, rewardInfo);
      };
      this.playVictoryCelebration().then(() => {
        if (this.battleSessionId !== session) return;
        if (ch.victoryDialogue && ch.victoryDialogue.length > 0) {
          this.dialogueActive = true;
          this.ui.playDialogue(ch.victoryDialogue, () => {
            this.dialogueActive = false;
            showVictory();
          });
        } else {
          showVictory();
        }
      });
      return true;
    }
    if (!heroesLeft) {
      this.battleEnded = true;
      this.clearOverlays();
      this.ui.hideForecast();
      this.ui.showDefeatModal(this.activeChapter);
      return true;
    }
    return false;
  }

  // =========================================================================
  // VFX HELPERS
  // =========================================================================
  updateUnitHpBar(u) {
    const ratio = Math.max(0, u.hp / u.stats.maxHp);
    u.fillBar.scale.x = Math.max(0.001, ratio);
    u.fillBar.position.x = -0.29 * (1 - ratio);
  }

  flashSpellLight(pos, colorHex, intensity = 5.0) {
    this.spellLight.position.set(pos.x, pos.y + 0.85, pos.z);
    this.spellLight.color.setHex(colorHex);
    this.spellLight.intensity = intensity;
  }

  triggerShake(intensity = 0.12, duration = 0.16) {
    this.shakeIntensity = intensity;
    this.shakeTime = duration;
  }

  spawnPixelBurst(origin, colors, count, spread) {
    for (let i = 0; i < count; i++) {
      const sz = 0.075 + Math.random() * 0.085;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(sz, sz, sz),
        new THREE.MeshBasicMaterial({ color: colors[i % colors.length], toneMapped: false, transparent: true, opacity: 1 })
      );
      mesh.position.copy(origin);
      this.vfxGroup.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const spd = (0.85 + Math.random() * 1.9) * spread;
      this.vfxList.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(a) * spd, 1.35 + Math.random() * 2.1, Math.sin(a) * spd),
        life: 0,
        maxLife: 0.45 + Math.random() * 0.3,
        gravity: 4.8,
      });
    }
  }

  async launchProjectile(from, to, colorHex, arcHeight = 1.0, thickness = 0.08) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(thickness, thickness, 0.46),
      new THREE.MeshBasicMaterial({ color: colorHex, toneMapped: false })
    );
    this.vfxGroup.add(mesh);
    const dur = this.scaledMs(260);
    const start = performance.now();
    await new Promise((resolve) => {
      const step = (now) => {
        const t = Math.min(1, (now - start) / dur);
        const pos = new THREE.Vector3().lerpVectors(from, to, t);
        pos.y += Math.sin(t * Math.PI) * arcHeight;
        mesh.position.copy(pos);
        const nt = Math.min(1, t + 0.05);
        const npos = new THREE.Vector3().lerpVectors(from, to, nt);
        npos.y += Math.sin(nt * Math.PI) * arcHeight;
        mesh.lookAt(npos);
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
    this.vfxGroup.remove(mesh);
    mesh.geometry.dispose();
    mesh.material.dispose();
  }

  async spawnGroundRune(pos, tex) {
    const rune = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 1.75),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.95,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    rune.rotation.x = -Math.PI / 2;
    rune.position.set(pos.x, pos.y + 0.055, pos.z);
    this.vfxGroup.add(rune);
    const dur = this.scaledMs(400);
    const start = performance.now();
    await new Promise((resolve) => {
      const step = (now) => {
        const t = Math.min(1, (now - start) / dur);
        rune.scale.setScalar(0.35 + Math.sin(t * Math.PI * 0.65) * 0.85);
        rune.rotation.z = t * Math.PI * 1.4;
        rune.material.opacity = t < 0.7 ? 0.95 : (1 - t) / 0.3;
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
    this.vfxGroup.remove(rune);
    rune.geometry.dispose();
    rune.material.dispose();
  }

  spawnSlashArc(pos) {
    const slash = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.15),
      new THREE.MeshBasicMaterial({
        map: this.textures.slashArcTex,
        transparent: true,
        opacity: 0.96,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    slash.position.set(pos.x, pos.y + 0.72, pos.z);
    slash.rotation.set(-0.2, this.cameraYaw, -0.6);
    this.vfxGroup.add(slash);
    const start = performance.now();
    const anim = (now) => {
      const t = Math.min(1, (now - start) / 210);
      slash.rotation.z = -0.8 + t * 2.1;
      slash.scale.setScalar(0.75 + t * 0.55);
      slash.material.opacity = 1 - t;
      if (t < 1) requestAnimationFrame(anim);
      else {
        this.vfxGroup.remove(slash);
        slash.geometry.dispose();
        slash.material.dispose();
      }
    };
    requestAnimationFrame(anim);
  }

  spawnFloatingText(worldPos, text, subtag = '', kind = 'dmg') {
    const proj = worldPos.clone().project(this.camera);
    const x = (proj.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-proj.y * 0.5 + 0.5) * window.innerHeight;
    const el = document.createElement('div');
    el.className = `dmg-float ${kind}`;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.innerHTML = `${subtag ? `<span class="dmg-tag">${subtag}</span>` : ''}<span>${text}</span>`;
    this.floatLayer.appendChild(el);
    setTimeout(() => el.remove(), kind === 'levelup' ? 1400 : 980);
  }

  spawnBattleBark(unit) {
    if (!unit.barks || unit.barks.length === 0) return;
    const text = unit.barks[Math.floor(Math.random() * unit.barks.length)];
    const proj = unit.group.position.clone().add(new THREE.Vector3(0, 1.65, 0)).project(this.camera);
    const el = document.createElement('div');
    el.className = 'bark-float';
    el.style.left = `${(proj.x * 0.5 + 0.5) * window.innerWidth}px`;
    el.style.top = `${(-proj.y * 0.5 + 0.5) * window.innerHeight}px`;
    el.textContent = `"${text}"`;
    this.floatLayer.appendChild(el);
    setTimeout(() => el.remove(), 1260);
  }

  // =========================================================================
  // INPUT HANDLING & BOARD PICKING
  // =========================================================================
  pickTileFromPointer(clientX, clientY) {
    if (!this.world) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.world.pickableMeshes, false);
    if (hits.length > 0 && hits[0].object.userData.isTile) {
      return { gx: hits[0].object.userData.gx, gz: hits[0].object.userData.gz };
    }
    return null;
  }

  async handleBoardClick(tile) {
    if (this.screen !== 'battle' || this.dialogueActive || this.busy || this.battleEnded || !tile) return;
    const u = this.activeUnit;
    if (!u || u.team !== 'player') return;

    const key = `${tile.gx},${tile.gz}`;
    const clickedUnit = this.getUnitAt(tile.gx, tile.gz);

    // 1. In Skill mode -> fire selected skill on any valid highlighted tile!
    if (this.commandMode === 'skill' && !u.acted && this.skillTargetSet.has(key)) {
      const sk = SKILLS[this.selectedSkillId || u.basicSkill];
      const validClick =
        sk.aoe ||
        sk.linePierce ||
        (sk.target === 'ally' && clickedUnit && clickedUnit.team === 'player') ||
        (sk.target === 'enemy' && clickedUnit && clickedUnit.team === 'enemy');
      if (validClick) {
        await this.executeSkill(u, sk, tile.gx, tile.gz, this.battleSessionId);
        return;
      }
    }

    // 2. Quick-attack an adjacent/in-range enemy even while in Move mode!
    if (this.commandMode === 'move' && !u.acted && clickedUnit && clickedUnit.team === 'enemy') {
      const basic = SKILLS[u.basicSkill];
      if (this.computeSkillTiles(u, basic).has(key)) {
        await this.executeSkill(u, basic, tile.gx, tile.gz, this.battleSessionId);
        return;
      }
    }

    // 3. Move along BFS path when clicking a teal Move tile!
    if (this.commandMode === 'move' && !u.moved && this.reachableMap.has(key)) {
      const path = this.reachableMap.get(key);
      await this.moveUnitAlongPath(u, path, true);
      if (!u.acted) {
        this.setCommandMode('skill', u.basicSkill);
      } else {
        this.advanceTurn(this.battleSessionId);
      }
      return;
    }

    // 4. Inspect any other unit on click (without losing active turn!)
    if (clickedUnit) {
      sfx.select();
      this.inspectedUnit = clickedUnit;
      this.ui.updateBattleHUD();
    }
  }

  bindInputEvents() {
    window.addEventListener('resize', () => {
      const aspect = window.innerWidth / window.innerHeight;
      this.camera.left = (-this.frustumSize * aspect) / 2;
      this.camera.right = (this.frustumSize * aspect) / 2;
      this.camera.top = this.frustumSize / 2;
      this.camera.bottom = -this.frustumSize / 2;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.composer.setSize(window.innerWidth, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio, 2);
      this.inkPass.setSize(Math.floor(window.innerWidth * dpr), Math.floor(window.innerHeight * dpr));
    });

    this.renderer.domElement.addEventListener('pointermove', (e) => {
      if (this.screen !== 'battle' || this.dialogueActive) {
        this.cursorMesh.visible = false;
        this.ui.hideForecast();
        return;
      }
      const tile = this.pickTileFromPointer(e.clientX, e.clientY);
      const changed = tile?.gx !== this.hoveredTile?.gx || tile?.gz !== this.hoveredTile?.gz;
      this.hoveredTile = tile;
      if (tile && this.world) {
        const cell = this.world.getCell(tile.gx, tile.gz);
        const p = this.world.gridToWorld(tile.gx, tile.gz, cell.h);
        this.cursorMesh.position.set(p.x, p.y + 0.042 + (cell.stair ? 0.22 : 0), p.z);
        this.cursorMesh.visible = true;
        this.ui.updateTerrainBadge(tile);
      } else {
        this.cursorMesh.visible = false;
      }
      if (changed && this.commandMode === 'skill') {
        this.renderOverlays();
      }
      this.ui.updateForecast(tile, e.clientX, e.clientY);
    });

    this.renderer.domElement.addEventListener('click', (e) => {
      if (this.screen !== 'battle') return;
      const tile = this.pickTileFromPointer(e.clientX, e.clientY);
      this.handleBoardClick(tile);
    });

    // Right-click in battle acts as quick Undo Move or switch back to Move mode!
    this.renderer.domElement.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.screen !== 'battle' || this.busy || this.dialogueActive) return;
      if (this.moveSnapshot && !this.activeUnit?.acted) {
        this.undoMove();
      } else if (this.commandMode === 'skill' && !this.activeUnit?.moved) {
        this.setCommandMode('move');
      }
    });

    this.renderer.domElement.addEventListener(
      'wheel',
      (e) => {
        if (this.screen === 'camp') return;
        e.preventDefault();
        this.targetZoom = Math.max(0.75, Math.min(1.6, this.targetZoom - e.deltaY * 0.0008));
      },
      { passive: false }
    );

    window.addEventListener('keydown', (e) => {
      this.keys.add(e.key.toLowerCase());
      if (this.ui.cutscene?.active) {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          this.ui.cutscene.advance();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          this.ui.cutscene.finish();
        }
        return;
      }
      if (this.dialogueActive) {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          const recruitModal = document.getElementById('recruit-modal');
          if (recruitModal?.classList.contains('show')) {
            document.getElementById('btn-recruit-continue')?.click();
          } else {
            this.ui.advanceDialogue();
          }
        }
        return;
      }
      if (this.screen !== 'battle') return;
      if (e.key === 'q' || e.key === 'Q') this.rotateCamera(-1);
      if (e.key === 'e' || e.key === 'E') this.rotateCamera(1);
      if (e.key === 't' || e.key === 'T') this.toggleDangerZone();
      if (e.key === 'f' || e.key === 'F') this.toggleBattleSpeed();
      if (e.key === 'c' || e.key === 'C') {
        sfx.select();
        if (this.activeUnit) this.focusCameraOnUnit(this.activeUnit);
        else this.targetFocus.set(0, 0.95, 0);
      }
      if (e.key === '1') this.setCommandMode('move');
      if (e.key === '2' && this.activeUnit) this.setCommandMode('skill', this.activeUnit.basicSkill);
      if (e.key === '3' && this.activeUnit?.skills[0]) this.setCommandMode('skill', this.activeUnit.skills[0]);
      if (e.key === '4' && this.activeUnit?.skills[1]) this.setCommandMode('skill', this.activeUnit.skills[1]);
      if (e.key === 'z' || e.key === 'Z') this.undoMove();
      if (e.key === 'Escape') {
        const lab = document.getElementById('lab-drawer');
        if (lab?.classList.contains('open')) {
          lab.classList.remove('open');
          document.getElementById('btn-lab-toggle')?.classList.remove('active');
        } else if (this.moveSnapshot && !this.activeUnit?.acted) {
          this.undoMove();
        } else if (this.commandMode === 'skill' && !this.activeUnit?.moved) {
          this.setCommandMode('move');
        }
      }
      if (e.key === ' ') {
        e.preventDefault();
        this.endActiveUnitTurn();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
  }

  // =========================================================================
  // CAMERA & ART STYLE LAB CONTROLS
  // =========================================================================
  rotateCamera(deltaQuarterTurns) {
    sfx.rotate();
    this.targetYaw += deltaQuarterTurns * (Math.PI / 2);
  }

  updateCameraTransform() {
    const cosP = Math.cos(this.cameraPitch);
    const sinP = Math.sin(this.cameraPitch);
    let sx = 0, sy = 0;
    if (this.shakeTime > 0) {
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sy = (Math.random() - 0.5) * this.shakeIntensity;
    }
    this.camera.position.set(
      this.cameraTarget.x + Math.sin(this.cameraYaw) * cosP * this.cameraDist + sx,
      this.cameraTarget.y + sinP * this.cameraDist + sy,
      this.cameraTarget.z + Math.cos(this.cameraYaw) * cosP * this.cameraDist
    );
    this.camera.lookAt(this.cameraTarget);
    this.camera.zoom = this.zoom;
    this.camera.updateProjectionMatrix();
  }

  applyLighting(presetKey) {
    this.styleConfig.lighting = presetKey;
    const p = LIGHTING_PRESETS[presetKey] || LIGHTING_PRESETS.day;
    this.scene.background = this.skyTextures[presetKey] || this.skyTextures.day;
    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.sunLight.position.set(...p.sunPos);
    this.fillLight.color.setHex(p.fillColor);
    this.fillLight.intensity = p.fillIntensity;
    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;
    this.bloomPass.strength = p.bloomStrength;
    this.units.forEach((u) => u.spriteMat.color.setHex(p.spriteTint));
    document.querySelectorAll('[data-light]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.light === presetKey);
    });
  }

  applyArtMode(modeKey, silent = false) {
    this.styleConfig.artMode = modeKey;
    const isHybrid = modeKey === 'hybrid';
    const isUO = modeKey === 'uo';
    if (this.spriteBanks) this.spriteBank = this.spriteBanks[modeKey];

    document.body.classList.toggle('theme-uo', isHybrid || isUO);
    if (this.world) this.world.foliageGroup.visible = isUO;
    this.inkPass.canvasGrain = isUO ? 0.03 : 0.0;
    this.inkPass.vignetteStrength = isUO ? 0.26 : isHybrid ? 0.08 : 0.0;
    this.inkPass.painterlyGrade = isUO ? 1.0 : isHybrid ? 0.16 : 0.0;
    this.inkPass.tiltShift = this.styleConfig.tiltShift ? (isUO ? 0.45 : 1.0) : 0.0;
    this.inkPass.inkStrength = this.styleConfig.inkOutlines ? (isUO ? 0.65 : 0.72) : 0.0;

    this.applyLighting(isUO ? 'storybook' : this.activeChapter?.map?.defaultLighting || 'day');

    this.units.forEach((u) => {
      if (this.spriteBank?.[u.spriteKey]) {
        u.spriteMat.map = this.spriteBank[u.spriteKey][u.facing].idle0;
        u.spriteMat.needsUpdate = true;
      }
    });

    const quickBtn = document.getElementById('btn-style-quick');
    if (quickBtn) {
      quickBtn.textContent = isHybrid ? '⚜ Hybrid HD-2D' : isUO ? '⚔ Overlord' : '✦ Classic HD-2D';
    }
    document.querySelectorAll('[data-art]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.art === modeKey);
    });

    this.renderOverlays();
    this.ui.updateBattleHUD();
    if (!silent) sfx.select();
  }

  applySpriteScale(scale) {
    this.styleConfig.spriteScale = scale;
    const pitchComp = 1 / Math.cos(this.cameraPitch * 0.72);
    this.units.forEach((u) => {
      const bossBoost = u.isBoss ? 1.1 : u.id === 'astrid' || u.id === 'lucian' ? 1.03 : 1.0;
      const baseSize = 1.06 * scale * bossBoost;
      const spriteH = baseSize * pitchComp;
      u.spriteMesh.geometry.dispose();
      const geo = new THREE.PlaneGeometry(baseSize, spriteH);
      geo.translate(0, spriteH * 0.5, 0);
      u.spriteMesh.geometry = geo;
      u.hpGroup.position.y = spriteH + 0.08;
    });
  }

  sleep(ms) {
    return new Promise((r) => setTimeout(r, this.scaledMs(ms)));
  }

  // =========================================================================
  // MAIN RENDER LOOP
  // =========================================================================
  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(0.05, this.clock.getDelta());

    // Pause heavy 3D WebGL & Post-Processing passes while in 2D Walkable Cities / Triad (saves ~80% GPU!)
    if (this.screen === 'camp') {
      return;
    }

    // Crisp impact hit-stop freeze on Critical Hits (keeps camera shake live!)
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
      this.updateCameraTransform();
      this.composer.render();
      return;
    }

    this.elapsed += dt;

    // Gentle idle orbit on Title Screen so the floating diorama looks magical behind the logo!
    if (this.screen === 'title') {
      this.targetYaw += dt * 0.1;
    }

    // Free WASD / Arrow camera pan during 3D Tactical Battles!
    if (this.screen === 'battle' && !this.dialogueActive) {
      let panX = 0, panZ = 0;
      if (this.keys.has('w') || this.keys.has('arrowup')) panZ -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) panZ += 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) panX -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) panX += 1;
      if (panX !== 0 || panZ !== 0) {
        const speed = 5.4 * dt;
        const cosY = Math.cos(this.cameraYaw);
        const sinY = Math.sin(this.cameraYaw);
        const worldDx = (panX * cosY + panZ * sinY) * speed;
        const worldDz = (-panX * sinY + panZ * cosY) * speed;
        this.targetFocus.x = THREE.MathUtils.clamp(this.targetFocus.x + worldDx, -4.4, 4.4);
        this.targetFocus.z = THREE.MathUtils.clamp(this.targetFocus.z + worldDz, -3.8, 3.8);
      }
    }

    // Smooth camera yaw, zoom & target focus interpolation
    const yawDiff = this.targetYaw - this.cameraYaw;
    this.cameraYaw += Math.abs(yawDiff) > 0.0005 ? yawDiff * Math.min(1, dt * 8.0) : yawDiff;
    this.zoom += (this.targetZoom - this.zoom) * Math.min(1, dt * 10);
    this.cameraTarget.lerp(this.targetFocus, Math.min(1, dt * 4.5));

    if (this.spellLight.intensity > 0.02) {
      this.spellLight.intensity = Math.max(0, this.spellLight.intensity - dt * 11.0);
    }
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

    this.updateCameraTransform();
    if (this.world) this.world.update(this.elapsed, dt, this.cameraYaw);

    const pulse = 0.86 + Math.sin(this.elapsed * 3.6) * 0.14;
    this.tileOverlays.forEach((o) => (o.mesh.material.opacity = o.baseOpacity * pulse));

    const spriteTint = new THREE.Color(LIGHTING_PRESETS[this.styleConfig.lighting].spriteTint);
    const hitFlashColor = new THREE.Color(0xffb8a8);
    this.units.forEach((u) => {
      if (!u.alive) return;
      const isActive = u === this.activeUnit;
      const aimingSkill = isActive && this.commandMode === 'skill' && !this.busy && !this.dialogueActive;

      let tiltZ = 0;
      if (u.hitTiltTimer > 0) {
        u.hitTiltTimer = Math.max(0, u.hitTiltTimer - dt);
        tiltZ = u.hitTiltDir * Math.sin((u.hitTiltTimer / 0.28) * Math.PI) * 0.24;
      } else if (aimingSkill) {
        tiltZ = (u.facing === 'right' ? -1 : 1) * (0.045 + Math.sin(this.elapsed * 7.5) * 0.015);
      }

      u.spriteMesh.rotation.set(-0.18, this.cameraYaw + (u.spinAngle || 0), tiltZ);
      u.hpGroup.rotation.set(-0.18, this.cameraYaw, 0);

      const frameKey = u.animState === 'hit' ? 'hit' : 'idle0';
      const tex = this.spriteBank[u.spriteKey]?.[u.facing]?.[frameKey];
      if (tex && u.spriteMat.map !== tex) {
        u.spriteMat.map = tex;
        u.spriteMat.needsUpdate = true;
      }

      u.spriteMat.color.copy(spriteTint);
      if (u.hitTiltTimer > 0) {
        u.spriteMat.color.lerp(hitFlashColor, Math.min(1, (u.hitTiltTimer / 0.28) * 0.72));
      }

      const breath = Math.sin(this.elapsed * 3.8 + u.animPhase);
      if (u.animState === 'action') u.spriteMesh.scale.set(1.08, 1.08, 1);
      else if (u.animState === 'hit') u.spriteMesh.scale.set(0.92, 1.08, 1);
      else if (aimingSkill) {
        const readyPulse = Math.sin(this.elapsed * 7.5);
        u.spriteMesh.scale.set(1.04 + readyPulse * 0.025, 0.97 - readyPulse * 0.02, 1);
      } else if (!this.busy) u.spriteMesh.scale.set(1 - breath * 0.015, 1 + breath * 0.025, 1);

      u.ring.scale.setScalar(isActive ? 1.18 + Math.sin(this.elapsed * 6) * 0.08 : 0.92);
      u.ring.material.opacity = isActive ? 0.96 : 0.36;
      u.ring.material.color.setHex(
        isActive ? 0xffe478 : u.team === 'player' ? 0x56f0e4 : u.isBoss ? 0xffcf4d : 0xff6257
      );

      if (u.auraCubes.length > 0) {
        u.auraCubes.forEach((ac, idx) => {
          const a = ac.angle + this.elapsed * ac.speed;
          ac.mesh.position.set(
            Math.cos(a) * ac.radius,
            ac.yBase + Math.sin(this.elapsed * 2.8 + idx) * 0.14,
            Math.sin(a) * ac.radius
          );
          ac.mesh.rotation.x = this.elapsed * 1.4 + idx;
          ac.mesh.rotation.y = this.elapsed * 1.8 + idx;
        });
      }
    });

    for (let i = this.vfxList.length - 1; i >= 0; i--) {
      const v = this.vfxList[i];
      v.life += dt;
      if (v.life >= v.maxLife) {
        this.vfxGroup.remove(v.mesh);
        v.mesh.geometry.dispose();
        v.mesh.material.dispose();
        this.vfxList.splice(i, 1);
        continue;
      }
      v.vel.y -= v.gravity * dt;
      v.mesh.position.addScaledVector(v.vel, dt);
      v.mesh.rotation.x += dt * 4;
      v.mesh.rotation.y += dt * 5;
      const k = 1 - v.life / v.maxLife;
      v.mesh.material.opacity = k;
      v.mesh.scale.setScalar(0.5 + k * 0.7);
    }

    this.composer.render();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__tactics = new SunkenCrownsGame();
});
