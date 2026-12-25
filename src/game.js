import * as THREE from 'three';
import { AREAS } from './data/areas.js';
import { findStepPlace, getCityOf, openStoryAt } from './storyProgress.js';
import { CHAPTERS } from './data/chapters.js';
import { BOND_THRESHOLDS } from './data/bonds.js';
import { findRivalClash, getBossPhaseMoment } from './data/rivalDialogues.js';
import { CONTRACTS, VETERAN_LEVELS, getContract } from './data/contracts.js';
import { SKILLS, getHeroRole, getHeroSkills } from './data/roster.js';
import { CAPTAIN_AURAS } from './data/skillTrees.js';
import { CONSUMABLES } from './data/runes.js';
import { TRIAD_CARDS } from './data/triad.js';
import { LAID_CARDS } from './data/voyage/laidCards.js';
import { getSkillElement, getWeatherDef } from './data/battleWeather.js';
import { HOURS, getPaintedHour } from './data/townHours.js';
import { planEnemyTurn } from './battle/ai.js';
import { BattleEffects, HIT_BEAT } from './battle/effects.js';
import { createEffectTextures } from './battle/effectTextures.js';
import { TileOverlays } from './battle/overlays.js';
import { pickBodies } from './battle/picking.js';
import * as rules from './battle/rules.js';
import { Timeline } from './battle/timeline.js';
import { cheer, dropIn, knockBack, land, rise, walkPath } from './battle/unitMotion.js';
import { UnitView } from './battle/unitView.js';
import { ensureCutInReady, getCutInMoment, hasPaintedCutIn, preloadCutIns } from './cutins.js';
import { LIGHTING_PRESETS } from './lighting.js';
import { music } from './music.js';
import { BATTLE_SPEEDS, prefersReducedMotion, settings } from './settings.js';
import { sfx } from './sfx.js';
import { voice } from './voice.js';
import { loadOverlordSprites } from './sprites.js';
import { Stage } from './stage.js';
import { ALL_SECRETS, CampaignState } from './state.js';
import { createTextures } from './textures.js';
import { openGuestPreview } from './triadUI.js';
import { GameUI } from './ui.js';
import { buildBattle, openBattleDice } from './voyage/battleBuilder.js';
import { suggestDuelHand } from './voyage/cargo.js';
import { listDuelDeeds, setFalconerTable } from './voyage/duels.js';
import { VoyageLedger } from './voyage/ledger.js';
import { createPreviewRun } from './voyage/preview.js';
import { beginBattle } from './voyage/run.js';
import { DioramaWorld } from './world.js';

const FULL_COMPANY = ['tala', 'kaelen', 'astrid', 'lucian', 'elowen', 'corvus'];

// ?preview=<route> jumps straight to a scene with a throwaway campaign. Preview sessions never autosave.
const PREVIEW_ROUTES = {
  ch2: { chapters: [1], heroes: FULL_COMPANY.slice(0, 5), open: (game) => game.startChapter(2) },
  ch3: { chapters: [1, 2], heroes: FULL_COMPANY, open: (game) => game.startChapter(3) },
  ch4: { chapters: [1, 2, 3], heroes: FULL_COMPANY, level: 8, open: (game) => game.startChapter(7) },
  ch5: { chapters: [1, 2, 3, 7], heroes: [...FULL_COMPANY, 'vaan', 'dorian'], level: 9, open: (game) => game.startChapter(8) },
  ch6: { chapters: [1, 2, 3, 7, 8], heroes: [...FULL_COMPANY, 'vaan', 'dorian'], level: 10, open: (game) => game.startChapter(9) },
  ch7: { chapters: [1, 2, 3, 7, 8, 9], heroes: [...FULL_COMPANY, 'vaan', 'dorian'], level: 11, open: (game) => game.startChapter(10) },
  vaan: { chapters: [1], heroes: [...FULL_COMPANY, 'vaan'], level: 4, open: (game) => game.startChapter(4) },
  dorian: {
    chapters: [1, 2, 3, 7], heroes: [...FULL_COMPANY, 'vaan', 'dorian'], level: 9,
    open: (game) => game.startChapter(8, { party: ['tala', 'dorian', 'kaelen', 'astrid', 'elowen'] }),
  },
  bounty1: { chapters: [1], heroes: FULL_COMPANY, level: 3, open: (game) => game.startChapter(4) },
  trial: {
    chapters: [1, 2, 3], heroes: [...FULL_COMPANY, 'vaan'], level: 5, keyItems: ['mist_hollow_chart'],
    open: (game) => game.startChapter(6),
  },
  // ?preview=cutscene&scene=<cutsceneId>
  cutscene: {
    chapters: [1, 2, 3, 7, 8, 9, 10], heroes: [...FULL_COMPANY, 'vaan', 'dorian'],
    open: (game, params) => {
      game.openCamp();
      game.ui.cutscene.playCutscene(params.get('scene') || 'prologue_dawn');
    },
  },
  // ?preview=bond[&pair=kaelen+tala][&rank=A]
  bond: {
    chapters: [1, 2, 3], heroes: [...FULL_COMPANY, 'vaan', 'dorian'], level: 7,
    open: (game, params) => {
      const pair = (params.get('pair') || 'kaelen+tala').trim().replace(/\s+/g, '+');
      const rank = (params.get('rank') || 'A').toUpperCase();
      const [a, b] = pair.split('+');
      game.campaign.addBondPoints(a, b, BOND_THRESHOLDS[rank] || BOND_THRESHOLDS.A);
      game.openCamp('party');
      game.ui.selectedHeroId = a;
      game.ui.dossierTab = 'bonds';
      game.ui.renderCampParty();
      game.ui.playBondScene(pair, rank);
    },
  },
  // ?preview=ending[&credits=1]
  ending: {
    chapters: [1, 2, 3, 4, 6, 7, 8, 9, 10], heroes: [...FULL_COMPANY, 'vaan', 'dorian'], level: 11, reputation: 720,
    keyItems: ['mist_hollow_chart'],
    open: async (game, params) => {
      game.campaign.addBondPoints('tala', 'kaelen', 18);
      game.campaign.addBondPoints('astrid', 'lucian', 16);
      game.campaign.addBondPoints('corvus', 'elowen', 16);
      game.campaign.addBondPoints('dorian', 'vaan', 16);
      game.campaign.world.mvpCounts = { tala: 4, astrid: 2, corvus: 2, dorian: 1 };
      game.openCamp();
      if (!params.has('credits')) {
        await game.ui.cutscene.playCutscene('finale_sovereign_dawn', { keepMusicOnExit: true });
      }
      await game.ui.cutscene.playEndingSequence(game.campaign, { startOnCredits: params.has('creditsOnly') });
    },
  },
  // ?preview=contract&id=<contractId>[&veteran=1]
  contract: {
    chapters: [1, 2, 3], heroes: FULL_COMPANY, level: 6, reputation: 600, keyItems: ['mist_hollow_chart'],
    open: (game, params) =>
      game.startContract(params.get('id'), { veteran: params.has('veteran'), force: true }) || game.openCamp(),
  },
  // ?preview=guest_match[&rules=same+nailed+threads][&stars=3][&in=page]: a card match as a voyage opens it
  guest_match: { chapters: [1, 2, 3], heroes: FULL_COMPANY, open: (game, params) => openGuestPreview(game, params) },
  // ?preview=voyage&seed=7&region=1&column=5[&wind=][&step=][&keepsakes=][&cards=]: any place of The Endless Sky, see voyage/preview.js
  voyage: {
    chapters: [1, 2, 3], heroes: FULL_COMPANY,
    open: (game, params) => {
      game.campaign.world.voyage.run = createPreviewRun(params);
      if (!game.startVoyageBattle()) game.openVoyage();
    },
  },
  world_banaue: { city: 'banaue_aerie', heroes: ['tala', 'kaelen', 'astrid'], chapters: [1], gold: 340, shards: 3, reputation: 120 },
  // ?preview=area&id=<areaId>
  area: {
    chapters: [1, 2, 3, 6, 7, 8], heroes: [...FULL_COMPANY, 'vaan', 'dorian'], level: 9, gold: 980, shards: 9, reputation: 520,
    keyItems: ['mist_hollow_chart'],
    open: (game, params) => {
      const area = AREAS[params.get('id')];
      if (area) Object.assign(game.campaign.world, { currentCityId: area.cityId, currentAreaId: area.id, visitedAreas: [area.id] });
      game.openCamp('city');
    },
  },
  // ?preview=story&id=<storyId>[&step=<stepId>|end][&chosen=<a,b>][&hour=<hour>], beside whoever goes on with it
  story: {
    chapters: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], heroes: [...FULL_COMPANY, 'vaan', 'dorian'], level: 11, gold: 980, shards: 9, reputation: 720,
    keyItems: ['mist_hollow_chart'],
    open: (game, params) => {
      const { campaign, ui } = game;
      const chosen = (params.get('chosen') ?? '').split(',').filter(Boolean);
      // Whoever takes part in a story, or opens it, may be there only after a battle or a find.
      campaign.world.contracts = Object.fromEntries(CONTRACTS.map(({ id }) => [id, { clears: 1, veteranClears: 0, bestTurns: 9 }]));
      campaign.world.discoveredSecrets = ALL_SECRETS.map(({ id }) => id);
      campaign.commit(); // whatever so much progress has earned is paid before, not in the middle of the story
      campaign.popNotifications();
      const opened = openStoryAt(campaign, params.get('id'), params.get('step'), chosen);
      if (!opened) return game.openCamp('city');
      const { story, step, sceneId } = opened;
      const area = AREAS[sceneId];
      const cityId = getCityOf(sceneId);
      Object.assign(campaign.world, { currentCityId: cityId, currentAreaId: area?.id ?? null, visitedAreas: area ? [area.id] : [] });
      campaign.world.visitedCities = [...new Set([...campaign.world.visitedCities, story.cityId, cityId])];
      if (HOURS.includes(params.get('hour'))) campaign.world.hour = params.get('hour');
      const { x, y } = findStepPlace(story, step) ?? {};
      if (x !== undefined) ui.worldUI.placeTala(sceneId, { x: x + (x < 50 ? 8 : -8), y });
      game.openCamp('city');
      if (step.at?.roomId) ui.worldUI.enterInterior(step.at.roomId);
      return undefined;
    },
  },
  interior_mina: {
    city: 'banaue_aerie', heroes: ['tala', 'kaelen', 'astrid'], chapters: [1], gold: 340, shards: 3, reputation: 120,
    open: (game) => {
      game.openCamp('city');
      game.ui.worldUI.enterInterior('mina_curios');
    },
  },
  world_solis: { city: 'port_solis', heroes: ['tala', 'kaelen', 'astrid'], chapters: [1, 4], gold: 340, shards: 3, reputation: 120 },
  world_watchtower: { city: 'watchtower_outpost', heroes: FULL_COMPANY.slice(0, 5), chapters: [1, 2], gold: 460, shards: 4, reputation: 210 },
  world_observatory: { city: 'observatory_quarter', heroes: FULL_COMPANY, chapters: [1, 2, 3], gold: 560, shards: 5, reputation: 320 },
  world_mist: {
    city: 'mist_hollow', heroes: FULL_COMPANY, chapters: [1, 2, 3], gold: 680, shards: 6, reputation: 360, keyItems: ['mist_hollow_chart'],
  },
  world_stormwall: {
    city: 'stormwall_bastion', heroes: [...FULL_COMPANY, 'vaan', 'dorian'], level: 9, chapters: [1, 2, 3, 7], gold: 980, shards: 9, reputation: 520, keyItems: ['mist_hollow_chart'],
  },
};

// The painted scene that opens a chapter the first time it is played.
const CHAPTER_CUTSCENES = {
  1: 'ch1_bridge',
  2: 'ch2_watchtower',
  3: 'ch3_citadel',
  4: 'ch4_corsair',
  6: 'ch6_mist_sanctum',
  7: 'ch4_drowned_crown',
  8: 'ch5_stormwall',
  9: 'ch6_sky_vault',
  10: 'ch7_sovereign_dawn',
};

const ARENA_ROSTERS = [
  ['crimson_lancer', 'imperial_archer', 'imperial_mage', 'crimson_lancer'],
  ['storm_halberdier', 'imperial_archer', 'synod_acolyte', 'dock_reaver', 'imperial_mage'],
  ['imperial_captain', 'storm_halberdier', 'imperial_archer', 'synod_acolyte', 'tempest_harpy'],
  ['watchtower_warden', 'anchor_golem', 'aether_valkyrie', 'sky_alchemist', 'chrono_monk'],
  ['archon_valerius', 'aether_valkyrie', 'storm_forge_captain', 'imperial_sapper', 'chrono_monk'],
  ['inquisitor_vespera', 'anchor_golem', 'chrono_monk', 'aether_valkyrie', 'sky_alchemist', 'tempest_harpy'],
];

// Keys that slide the battle camera, as [right, back].
const PAN_KEYS = {
  w: [0, -1], arrowup: [0, -1],
  s: [0, 1], arrowdown: [0, 1],
  a: [-1, 0], arrowleft: [-1, 0],
  d: [1, 0], arrowright: [1, 0],
};

const TITLE_ORBIT = 0.1; // radians per second
const VICTORY_ORBIT = 0.07;

const TELEGRAPH_TIME = 0.42; // how long an enemy's target tiles show before it strikes, in battle seconds
const FALL_PAUSE = 0.7; // between the last knock-out and the end of the battle
const PHASE_PAUSE = 0.9; // for the banner of a boss phase
const INVITATION_PAUSE = 2.4; // on top of it, to read what the First Falconer says before her table covers it
const TALE_PAUSE = 1.6; // between the end of a battle in a voyage and the chart
const CUTIN_TIME = 0.94; // the painted banner of a special ability; a click ends it early
const STORY_GRACE = 350; // milliseconds after a story in which Space does not end the turn yet

const WATER_THEMES = new Set(['mist', 'drowned']); // reinforcements rise from the water here and drop in elsewhere
const AILMENTS = {
  marked: { text: 'MARKED', color: '#ff9adf' },
  burn: { text: 'BURNING', color: '#ffb066' },
  chill: { text: 'CHILLED', color: '#a8ecff' },
};

/** What the voyage calls a heal that is neither a skill nor a shrine. */
const TALE_HEALS = {
  warmth: 'FRIENDLY FLAME', scarves: 'MATCHING SCARVES', take_back: 'THAT IS NOT HOW IT WENT', card: 'LAID CARD',
};
const PHASE_DUEL_STAKES = {
  win: 'She loses 15% of her health and her turn, and is marked.', draw: 'Everybody gets Aegis.', lose: 'She strikes harder, and a friend of hers comes.',
};

export class SunkenCrownsGame {
  constructor() {
    this.campaign = new CampaignState();
    this.screen = 'title'; // 'title' | 'camp' | 'battle'

    this.stage = new Stage(document.getElementById('viewport'));
    this.timeline = new Timeline();
    this.textures = createTextures();
    this.art = createEffectTextures();
    this.effects = new BattleEffects({
      stage: this.stage,
      textures: this.textures,
      art: this.art,
      timeline: this.timeline,
      floatLayer: document.getElementById('float-layer'),
      critFlash: document.getElementById('crit-flash'),
    });
    const { scene } = this.stage;
    // In a voyage: what the goal is about, and what will burn. Drawn after puddles, which would hide it.
    this.taleOverlays = new TileOverlays(scene, { order: 20.5, pulse: 2.2 });
    this.overlays = new TileOverlays(scene); // where the active hero can go or strike
    this.dangerOverlays = new TileOverlays(scene, { order: 1 }); // every tile the enemies can reach
    this.threatOverlays = new TileOverlays(scene, { order: 2 }); // the reach of one enemy
    this.targetOverlays = new TileOverlays(scene, { order: 3, pulse: 11 }); // what an enemy is about to strike
    this.cursorOverlays = new TileOverlays(scene, { order: 4 });
    this.tileLayers = [
      this.taleOverlays, this.overlays, this.dangerOverlays, this.threatOverlays, this.targetOverlays, this.cursorOverlays,
    ];
    this.unitsGroup = new THREE.Group();
    scene.add(this.unitsGroup);

    this.spriteBank = null;
    this.world = null;

    this.styleConfig = {
      lighting: 'storybook',
      spriteScale: 1.0,
      gridOpacity: 0.9,
    };

    // Battle state
    this.encounter = null; // { kind: 'chapter' | 'contract' | 'arena' | 'voyage', def, party, veteran, ledger, rng }
    this.activeChapter = CHAPTERS[0]; // definition of the battle on screen (chapter or contract)
    this.battleSessionId = 0; // changes whenever a battle starts or is left; UI callbacks compare it
    this.units = [];
    this.playerTurns = 0;
    this.battleExpTotal = 0;
    this.valor = 0; // Shared Squad Valor Gauge (0..100)
    this.valorUsedCount = 0;
    this.squadCaptainId = 'tala';
    this.battleStats = {}; // heroId -> { damage, healing, kills }
    this.heroKoCount = 0;
    this.activeUnit = null;
    this.inspectedUnit = null;
    this.commandMode = 'move'; // 'move' | 'skill' | 'item'
    this.selectedSkillId = null;
    this.selectedConsumableId = null;
    this.moveSnapshot = null; // where the active hero stood before moving, for Undo
    this.reachableMap = new Map();
    this.skillTargetSet = new Set();
    this.itemTargetSet = new Set();
    this.showDangerZone = false;
    this.dangerKeys = new Set(); // tiles any enemy can hit next turn, while the danger zone is on
    this.threat = { unit: null, keys: new Set() }; // the single enemy whose reach is shown
    this.busy = false;
    this.battleEnded = false;
    this.dialogueActive = false;
    this.formationMode = false;
    this.formationSelectedHero = null;
    this.roundActors = new Set();
    this.triggeredRivalries = new Set();
    this.triggeredBossPhases = new Set();

    // Input
    this.raycaster = new THREE.Raycaster();
    this.pointer = null; // CSS pixels of the pointer over the board, null while it is elsewhere
    this.hoveredTile = null;
    this.forecastKey = '';
    this.heldKeys = new Set(); // camera pan keys currently down
    this.pendingPanKeys = new Set(); // ensures brief camera pan taps aren’t dropped between slow frames
    this.storyEndedAt = 0; // on the clock of performance.now()
    this.elapsed = 0;
    this.lastFrameAt = 0;

    this.timeline.speed = settings.get('battleSpeed');
    settings.onChange((key, value) => {
      if (key === 'battleSpeed') this.timeline.speed = value;
    });

    this.ui = new GameUI(this);
    this.bindInputEvents();
    this.initAsync().catch((error) => {
      console.error(error);
      this.ui.showBootError(error);
    });
  }

  get inkPass() {
    return this.stage.inkPass;
  }

  /**
   * Where a battle reads its heroes from and writes what they earn: the campaign, or the voyage under way (src/voyage/ledger.js).
   * Whatever a battle of a voyage can reach asks here and never `this.campaign`; a test counts who still does.
   */
  get ledger() {
    return this.encounter?.ledger ?? this.campaign;
  }

  get isVoyage() {
    return this.encounter?.kind === 'voyage';
  }

  async initAsync() {
    this.spriteBank = await loadOverlordSprites((ratio) => this.ui.setBootProgress(ratio * 0.9));
    this.applyOverlordStyle();
    this.loadMap(CHAPTERS[0].map); // the title screen floats over the first battlefield
    const params = new URLSearchParams(window.location.search);
    if (!this.openPreview(params.get('preview'), params)) {
      this.ui.showTitle();
    }
    this.stage.setOccluded(this.is3DViewportOccluded());
    if (!this.stage.occluded) this.stage.render();
    this.lastFrameAt = performance.now();
    this.ui.setBootProgress(1);
    requestAnimationFrame((now) => this.animate(now));
  }

  /** True when the 3D battle canvas is completely hidden behind an opaque overlay (Camp, Prologue, Cutscene, Credits). */
  is3DViewportOccluded() {
    return (
      this.screen === 'camp' ||
      this.screen === 'prologue' ||
      Boolean(this.ui?.cutscene?.isFullscreenActive)
    );
  }

  openPreview(route, params) {
    const preview = Object.hasOwn(PREVIEW_ROUTES, route ?? '') ? PREVIEW_ROUTES[route] : null;
    if (!preview) return false;
    const camp = this.campaign;
    camp.reset(false);
    camp.persist = false;
    camp.unlockedHeroes = [...preview.heroes];
    camp.completedChapters = [...preview.chapters];
    camp.seenRecruitChapters = CHAPTERS.map((c) => c.id);
    camp.gold = preview.gold ?? camp.gold;
    camp.world.shards = preview.shards ?? 0;
    camp.world.reputation = preview.reputation ?? 0;
    camp.world.cardModUnlocked = camp.world.reputation >= 110;
    camp.world.keyItems = [...(preview.keyItems || [])];
    if (preview.level) {
      preview.heroes.forEach((id) => {
        camp.heroes[id].level = preview.level;
        if (preview.level >= 5) camp.heroes[id].sp = 160;
      });
    }
    if (preview.level >= 8) {
      camp.world.consumables = {
        healing_draught: 3,
        remedy_herb: 2,
        aether_phial: 2,
        gale_draught: 2,
        phoenix_feather: 1,
        starlight_elixir: 1,
      };
      camp.world.defeatedEnemies = { crimson_lancer: 6, imperial_archer: 4, imperial_captain: 1, watchtower_warden: 1, prince_alaric: 1 };
      camp.triad.ownedCards.sky_queen_card = 1;
      camp.triad.ownedCards.tala_card = 1;
      camp.triad.ownedCards.lucian_card = 1;
    }
    camp.syncDiscoveredItems();
    if (preview.city) camp.world.currentCityId = preview.city;
    camp.world.hour = HOURS.includes(params.get('hour')) ? params.get('hour') : getPaintedHour(camp.world.currentCityId);
    if (preview.open) preview.open(this, params);
    else this.openCamp();
    return true;
  }

  // =========================================================================
  // SCREENS & ENCOUNTERS
  // =========================================================================
  loadMap(mapDef) {
    if (this.world?.mapDef !== mapDef) {
      this.world?.dispose();
      this.world = new DioramaWorld(this.stage.scene, this.textures, mapDef);
      this.stage.setUnoutlinedGroups([
        this.unitsGroup,
        ...this.tileLayers.map((layer) => layer.group),
        this.effects.group,
        ...this.world.getNonTerrainGroups(),
      ]);
    } else {
      this.world.surfaces.clear();
      this.world.objects = rules.createBattleObjects(mapDef);
      this.world.syncObjects();
      this.world.syncSurfaces();
      this.world.setWeather(mapDef.weather || 'clear');
    }
    this.world.foliageGroup.visible = true;
    this.world.cloudGroup.visible = true;
    this.world.sunbeams.visible = true;
    this.world.dustGroup.visible = true;
    this.applyLighting(this.getDefaultLighting());
    this.syncWeatherWind();
    this.stage.rig.frame(this.world);
    this.stage.rig.reset();
  }

  async startNewCampaign(slot = this.campaign.activeSlot) {
    this.campaign.startNewGame(slot);
    this.campaign.world.seenCutscenes = ['prologue_dawn'];
    this.screen = 'prologue';
    this.ui.elTitle.classList.remove('show');
    await this.ui.cutscene.playCutscene('prologue_dawn', { keepMusicOnExit: true });
    if (this.screen === 'prologue') this.openCamp();
  }

  continueCampaign() {
    if (!this.campaign.load()) {
      this.ui.showToast('This save could not be opened.');
      return;
    }
    this.openCamp();
  }

  openCamp(initialMode = 'city') {
    this.leaveBattle();
    this.unitsGroup.visible = false; // the camp and the title look at an empty battlefield
    this.screen = 'camp';
    this.stage.rig.reset();
    this.stage.setOccluded(true);
    this.ui.showCamp(initialMode);
  }

  /** Stops everything that is still running in a battle: turns, tweens, effects and pending UI callbacks. */
  leaveBattle() {
    if (this.isVoyage && this.screen === 'battle' && !this.battleEnded) this.ledger.interrupt();
    this.battleSessionId++;
    this.battleEnded = true;
    this.timeline.cancelAll();
    this.effects.clear();
    this.overlays.clear();
    this.taleOverlays.clear();
    this.targetOverlays.clear();
    this.cursorOverlays.clear();
    this.setDangerZone(false);
    this.units.forEach((u) => u.view?.dispose?.());
    this.units = [];
    this.activeUnit = null;
    this.inspectedUnit = null;
    this.hoveredTile = null;
    this.hoverStateKey = '';
    this.heldKeys.clear();
    this.pendingPanKeys.clear();
    this.pointer = null;
    this.busy = false;
    this.formationMode = false;
    this.formationSelectedHero = null;
    this.roundActors.clear();
    this.ui.pouchOpen = false;
    this.ui.cutscene.cancel();
    this.introPending = false;
    this.introSkipRequested = false;
    this.dialogueActive = false;
    this.ui.hideForecast();
    this.ui.tooltips?.hide();
    this.ui.renderFormationBar();
  }

  startChapter(chapterId, { party = null } = {}) {
    const def = this.campaign.getChapter(chapterId);
    if (!def.isBounty) this.campaign.currentChapterId = def.id;
    this.campaign.unlockChapterHeroes(def.id);
    const cap = def.maxParty || def.heroSpawns.length;
    const chosen = party?.length
      ? [...new Set(party)].filter((id) => this.campaign.unlockedHeroes.includes(id)).slice(0, cap)
      : this.campaign.getDefaultBattleParty(def);
    if (party?.length) this.campaign.setBattleParty(chosen);
    this.startEncounter({ kind: 'chapter', def, party: chosen }, { isAnnounced: this.campaign.persist });
  }

  /**
   * Starts an optional battle from a bounty board. `party` is a list of hero ids; without one, the last contract
   * party is used, then the whole company. Returns false when the contract is unknown, locked or has no party.
   */
  startContract(contractId, { party = null, veteran = false, force = false } = {}) {
    const def = getContract(contractId);
    if (!def || (!force && !this.campaign.isContractUnlocked(contractId))) return false;
    const wanted = party?.length ? party : [...this.campaign.world.contractParty, ...this.campaign.unlockedHeroes];
    const picked = [...new Set(wanted)]
      .filter((id) => this.campaign.unlockedHeroes.includes(id))
      .slice(0, def.deploySpots.length);
    if (picked.length === 0) return false;
    if (party) this.campaign.setContractParty(picked);
    this.startEncounter({ kind: 'contract', def, party: picked, veteran });
    return true;
  }

  /** Launches an escalating wave in the Endless Sky-Arena Gauntlet (unlocked after Chapter III). */
  startArenaWave(wave = 1, { party = null } = {}) {
    const safeWave = Math.max(1, Math.floor(wave));
    const arenaMaps = [CHAPTERS[0], CHAPTERS[1], CHAPTERS[2], CHAPTERS[5]].filter(Boolean);
    const template = arenaMaps[(safeWave - 1) % arenaMaps.length];
    const pool = ARENA_ROSTERS[(safeWave - 1) % ARENA_ROSTERS.length];
    const baseLevel = 4 + Math.floor(safeWave * 1.3);
    const usedSpawnKeys = new Set((template.heroSpawns || []).map((s) => `${s.gx},${s.gz}`));
    const isCellOpen = (gx, gz) => {
      const cell = template.map.cells[gz]?.[gx];
      return Boolean(cell && cell.t !== 'void' && cell.t !== 'water' && !cell.blocked && !usedSpawnKeys.has(`${gx},${gz}`));
    };
    const pickFreeSlot = (base) => {
      if (isCellOpen(base.gx, base.gz)) {
        usedSpawnKeys.add(`${base.gx},${base.gz}`);
        return { gx: base.gx, gz: base.gz };
      }
      for (let r = 1; r <= 6; r++) {
        for (let dz = -r; dz <= r; dz++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.abs(dx) + Math.abs(dz) !== r) continue;
            if (isCellOpen(base.gx + dx, base.gz + dz)) {
              usedSpawnKeys.add(`${base.gx + dx},${base.gz + dz}`);
              return { gx: base.gx + dx, gz: base.gz + dz };
            }
          }
        }
      }
      return { gx: base.gx, gz: base.gz };
    };
    const enemies = pool.map((archetype, i) => {
      const baseSlot = template.enemies[i % template.enemies.length];
      const pos = pickFreeSlot(baseSlot);
      return { archetype, gx: pos.gx, gz: pos.gz, level: baseLevel + (i === 0 && safeWave % 3 === 0 ? 1 : 0) };
    });
    const def = {
      id: `arena_wave_${safeWave}`,
      code: `SKY-ARENA · WAVE ${safeWave}`,
      title: safeWave % 3 === 0 ? `Champion Wave ${safeWave}` : `Sky-Arena Trial — Wave ${safeWave}`,
      subtitle: `Escalating Gauntlet · Enemy Lv. ${baseLevel}`,
      objective: `Defeat all ${enemies.length} arena challengers to advance to Wave ${safeWave + 1}`,
      map: template.map,
      heroSpawns: template.heroSpawns,
      maxParty: Math.min(5, template.heroSpawns.length),
      enemies,
      introDialogue: [],
      victoryDialogue: [],
    };
    const chosen = party?.length
      ? [...new Set(party)].filter((id) => this.campaign.unlockedHeroes.includes(id)).slice(0, def.maxParty)
      : this.campaign.getDefaultBattleParty(def);
    if (party?.length) this.campaign.setBattleParty(chosen);
    this.startEncounter({ kind: 'arena', def, party: chosen, wave: safeWave }, { isAnnounced: false });
    return true;
  }

  /**
   * The battle for which `beginBattle` (src/voyage/run.js) has just been called on the voyage in the save. `kind` is 'tale' or
   * 'daily'. Returns false if that voyage is not at a battle.
   */
  startVoyageBattle(kind = 'tale') {
    const ledger = new VoyageLedger(this.campaign, kind);
    const { run } = ledger;
    if (run?.step !== 'battle') return false;
    const def = buildBattle(run);
    const encounter = { kind: 'voyage', def, party: def.party, ledger, rng: openBattleDice(run) };
    this.startEncounter(encounter, { isAnnounced: def.isAnnounced });
    return true;
  }

  /** Back to the chart, or wherever the voyage goes on. Without the screens of a voyage (`ui.voyage`) that is the city. */
  openVoyage() {
    this.openCamp(this.ui.voyage ? 'voyage' : 'city');
  }

  restartEncounter() {
    if (!this.encounter) return;
    if (this.isVoyage) this.restartVoyageBattle();
    else this.startEncounter(this.encounter);
  }

  /** As if the player had left and laid the same cards again. It counts as one interruption. */
  restartVoyageBattle() {
    const { ledger } = this.encounter;
    this.leaveBattle();
    if (ledger.run.step === 'prepare' && ledger.run.choices) ledger.change(beginBattle(ledger.run, ledger.run.choices));
    if (!this.startVoyageBattle(ledger.run.kind)) this.openVoyage();
  }

  /** `isAnnounced`: with the title card and, the first time, the painted scene of a chapter. */
  startEncounter(encounter, { isAnnounced = false } = {}) {
    this.leaveBattle();
    const session = this.battleSessionId;
    const { def } = encounter;
    this.encounter = encounter;
    this.activeChapter = def;
    this.playerTurns = 0;
    this.battleExpTotal = 0;
    this.valorUsedCount = 0;
    this.heroKoCount = 0;
    this.battleStats = {};
    this.triggeredRivalries.clear();
    this.triggeredBossPhases.clear();
    this.selectedConsumableId = null;
    this.screen = 'battle';
    this.battleEnded = false;
    this.activeUnit = null;
    this.inspectedUnit = null;
    this.moveSnapshot = null;

    this.units.forEach((u) => u.view.dispose());
    this.units = [];
    this.loadMap(def.map);
    this.world.tale = def.tale ? rules.createTale(def.tale) : null; // also for the campaign, so that nothing is left over
    this.spawnUnits(encounter);
    this.syncWeatherWind();
    this.unitsGroup.visible = true;
    this.stage.setOccluded(false);
    this.stage.warmUp();
    this.ui.showBattleHUD(def);
    const boss = this.units.find((u) => u.isBoss);
    const battleTrack = def.musicTrack || (boss ? 'boss' : 'battle');
    const pendingIntroCutscene =
      isAnnounced &&
      CHAPTER_CUTSCENES[def.id] &&
      !this.ledger.completedChapters.includes(def.id) &&
      !this.ledger.world.seenCutscenes.includes(CHAPTER_CUTSCENES[def.id]);
    if (!pendingIntroCutscene) music.play(battleTrack);
    this.stage.rig.establish((boss || this.units.at(-1)).view.group.position);

    const ifCurrent = (fn) => () => {
      if (this.battleSessionId === session) fn();
    };
    const startGameplay = ifCurrent(() => {
      this.introPending = false;
      this.introSkipRequested = false;
      this.dialogueActive = false;
      this.ui.elHud.classList.remove('cutscene-mode');
      this.storyEndedAt = performance.now();
      const playerCount = this.units.filter((u) => u.team === 'player' && u.alive).length;
      if (playerCount > 1) this.enterFormationMode();
      else this.advanceTurn();
    });

    // Newly joined heroes are celebrated the first time their chapter is played.
    const recruits =
      encounter.kind === 'chapter' && !this.ledger.seenRecruitChapters.includes(def.id)
        ? def.newlyRecruited || []
        : [];
    const celebrateRecruits = ifCurrent(() => {
      this.dialogueActive = true;
      this.ledger.seenRecruitChapters.push(def.id);
      this.ledger.save();
      this.ui.showRecruitBanner(recruits, startGameplay);
    });
    const finishIntro = recruits.length > 0 ? celebrateRecruits : startGameplay;
    const playTacticalIntro = ifCurrent(() => {
      music.play(battleTrack);
      this.dialogueActive = true;
      this.ui.playDialogue(def.introDialogue, finishIntro);
    });
    const tellStory = ifCurrent(() => {
      const { completedChapters, world } = this.ledger;
      const scene = isAnnounced && CHAPTER_CUTSCENES[def.id];
      if (scene && !completedChapters.includes(def.id) && !world.seenCutscenes.includes(scene)) {
        world.seenCutscenes.push(scene);
        this.ledger.save();
        this.ui.cutscene.playCutscene(scene, { exitTrack: battleTrack }).then(playTacticalIntro);
      } else {
        playTacticalIntro();
      }
    });
    const neededSprites = [
      ...new Set([
        ...this.units.map((u) => u.spriteKey),
        ...(def.introDialogue || []).map((b) => b.spriteKey),
        ...(def.victoryDialogue || []).map((b) => b.spriteKey),
      ].filter(Boolean)),
    ];
    const beginIntro = ifCurrent(() => {
      this.introPending = false;
      if (this.introSkipRequested) {
        this.introSkipRequested = false;
        music.play(battleTrack);
        startGameplay();
        return;
      }
      if (isAnnounced) this.ui.cutscene.playChapterTitleCard(def).then(tellStory);
      else tellStory();
    });
    const hasIntro = Boolean(isAnnounced || def.introDialogue?.length || recruits.length > 0);
    if (hasIntro) {
      this.introPending = true;
      this.introSkipRequested = false;
      this.dialogueActive = true;
      this.ui.elHud.classList.add('cutscene-mode');
    }
    if (this.spriteBank?.ensureReady) this.spriteBank.ensureReady(neededSprites).then(beginIntro);
    else beginIntro();
  }

  spawnUnits({ def, party, veteran }) {
    // Contracts fill deploySpots; chapters place the chosen squad (up to maxParty) onto heroSpawns tiles.
    let heroSpawns;
    if (def.deploySpots) {
      heroSpawns = party.map((id, i) => ({ id, ...def.deploySpots[i] }));
    } else {
      const cap = def.maxParty || def.heroSpawns.length;
      const chosen = (party?.length ? party : this.ledger.getDefaultBattleParty(def))
        .filter((id) => this.ledger.unlockedHeroes.includes(id))
        .slice(0, cap);
      const usedIdx = new Set();
      heroSpawns = chosen.map((id) => {
        let idx = def.heroSpawns.findIndex((s, i) => s.id === id && !usedIdx.has(i));
        if (idx < 0) idx = def.heroSpawns.findIndex((_, i) => !usedIdx.has(i));
        usedIdx.add(idx);
        return { id, gx: def.heroSpawns[idx].gx, gz: def.heroSpawns[idx].gz };
      });
    }
    const { ledger } = this;
    const deployed = heroSpawns.filter(({ id }) => ledger.unlockedHeroes.includes(id));
    const deployedIds = deployed.map(({ id }) => id);
    this.squadCaptainId = ledger.getSquadCaptain(deployedIds);
    const captainAura = def.captainAura ?? CAPTAIN_AURAS[this.squadCaptainId] ?? null;
    this.valor = captainAura?.startValor || 0;
    for (const id of deployedIds) this.battleStats[id] = { damage: 0, healing: 0, kills: 0 };

    const heroes = deployed.map(({ id, gx, gz }) => this.createHero(id, { gx, gz, captainAura }));
    const difficulty = ledger.getDifficulty();
    const extraLevels = (veteran ? VETERAN_LEVELS : 0) + (ledger.world.ngPlusCount || 0) * 2;
    const enemies = def.enemies.map((spawn, i) => rules.createEnemyUnit(spawn, i, extraLevels, difficulty));
    this.units = [...heroes, ...enemies];
    if (this.world.tale) this.openTale(captainAura);
    this.units.forEach((unit) => this.createView(unit));
    preloadCutIns(this.units);
  }

  createHero(id, { gx, gz, captainAura }) {
    const { ledger } = this;
    const { total: stats } = ledger.getHeroComputedStats(id);
    const { hp, mp } = ledger.getHeroVitals(id, captainAura);
    const bonds = ledger.getHeroBondsMap(id);
    const loadout = ledger.getHeroBattleLoadout(id);
    return rules.createHeroUnit(id, { level: ledger.heroes[id].level, stats, gx, gz, hp, mp, bonds, loadout, captainAura });
  }

  /**
   * Everything that is true when a battle of a voyage begins: laid figures join the units, and a foe who comes late leaves them.
   * The hero who rests is made ready as well, in case The Understudy calls.
   */
  openTale(captainAura) {
    const { tale } = this.world;
    const restingId = this.ledger.getRestingHero();
    if (restingId) tale.understudy = this.createHero(restingId, { gx: -1, gz: -1, captainAura });
    tale.phaseDuel = 'table';
    const { valor } = rules.openBattle({ grid: this.world, units: this.units, random: this.encounter.rng, valor: this.valor });
    this.valor = valor;
    this.world.syncSurfaces();
  }

  createView(unit) {
    unit.view = new UnitView(unit, {
      footing: this.getFooting(unit.gx, unit.gz),
      sprites: this.spriteBank,
      shadowTexture: this.textures.shadowTex,
      art: this.art,
      tint: LIGHTING_PRESETS[this.styleConfig.lighting].spriteTint,
      scale: this.styleConfig.spriteScale * (unit.size ?? 1),
      cameraPitch: this.stage.rig.pitch,
    });
    unit.view.setWindStrength(this.getWeatherWindScale());
    this.unitsGroup.add(unit.view.group);
  }

  /** Scales cape/hair ripple strength on articulated battle figures to match live 3D weather. */
  getWeatherWindScale() {
    return { clear: 1.0, rain: 1.65, gale: 2.8, ashfall: 1.45, eclipse: 1.25 }[this.world?.weather || 'clear'] || 1.0;
  }

  syncWeatherWind() {
    const scale = this.getWeatherWindScale();
    for (const u of this.units) u.view?.setWindStrength(scale);
  }

  /** Pre-Battle 3D Formation Swapping: highlights hero spawn tiles so players can swap starting positions before Turn 1. */
  enterFormationMode() {
    this.formationMode = true;
    this.formationSelectedHero = null;
    this.busy = false;
    const lead = this.units.find((u) => u.team === 'player' && u.alive) || null;
    this.inspectedUnit = lead;
    if (lead) this.focusCameraOnUnit(lead);
    this.paintFormationOverlays();
    this.paintTale();
    this.ui.updateBattleHUD();
  }

  paintFormationOverlays() {
    this.overlays.clear();
    if (!this.formationMode) return;
    const opacity = Math.max(0.72, this.styleConfig.gridOpacity);
    for (const hero of this.units) {
      if (hero.team !== 'player' || !hero.alive) continue;
      const isSelected = hero === this.formationSelectedHero;
      const tex = isSelected ? this.textures.uoHealTile : this.textures.uoMoveTile;
      this.overlays.add(this.world, hero.gx, hero.gz, tex, { opacity, lift: isSelected ? 0.044 : 0.032 });
    }
  }

  handleFormationClick(tile) {
    if (!tile) return;
    const clicked = this.getUnitAt(tile.gx, tile.gz);
    if (!clicked) {
      if (this.formationSelectedHero) {
        this.formationSelectedHero = null;
        this.paintFormationOverlays();
        this.ui.renderFormationBar();
      }
      return;
    }
    if (clicked.team === 'enemy') {
      sfx.select();
      this.inspectedUnit = clicked;
      this.showThreatOf(clicked);
      this.ui.updateBattleHUD();
      return;
    }
    this.showThreatOf(null);
    if (!this.formationSelectedHero) {
      sfx.select();
      this.formationSelectedHero = clicked;
      this.inspectedUnit = clicked;
      this.paintFormationOverlays();
      this.ui.updateBattleHUD();
      return;
    }
    if (this.formationSelectedHero === clicked) {
      sfx.undo();
      this.formationSelectedHero = null;
      this.paintFormationOverlays();
      this.ui.renderFormationBar();
      return;
    }
    // Swap the two heroes' starting tiles in 3D space!
    const a = this.formationSelectedHero;
    const b = clicked;
    const ax = a.gx;
    const az = a.gz;
    a.gx = b.gx;
    a.gz = b.gz;
    b.gx = ax;
    b.gz = az;
    a.view.standAt(this.getFooting(a.gx, a.gz));
    b.view.standAt(this.getFooting(b.gx, b.gz));
    land(this.effects, a.view, 0.72);
    land(this.effects, b.view, 0.72);
    sfx.step();
    this.formationSelectedHero = null;
    this.inspectedUnit = a;
    this.paintFormationOverlays();
    this.ui.updateBattleHUD();
  }

  confirmFormation() {
    if (!this.formationMode) return;
    sfx.select();
    this.formationMode = false;
    this.formationSelectedHero = null;
    this.overlays.clear();
    this.showThreatOf(null);
    this.ui.renderFormationBar();
    this.advanceTurn();
  }

  /** Grants gold, sky-shards, or pouch consumables from a battlefield treasure chest. */
  grantBattleChestLoot(unit, loot = {}) {
    const parts = this.isVoyage ? this.ledger.takeLoot(loot) : this.takeCampaignLoot(loot);
    const summary = parts.join(' · ') || (this.isVoyage ? 'Nothing but dust' : '+45 G');
    if (this.isVoyage) this.syncTaleButtons();
    sfx.coin();
    this.effects.levelUp(unit.view);
    this.effects.say(unit.view, summary, { tag: '🎁 CHEST', kind: 'levelup' });
    this.ui.showToast(`Treasure Chest opened: ${summary}`);
    this.ui.updateBattleHUD();
  }

  /** What the chest adds to the campaign, in a few words each. */
  takeCampaignLoot(loot) {
    const parts = [];
    if (loot.gold > 0) {
      this.campaign.gold += loot.gold;
      parts.push(`+${loot.gold} G`);
    }
    if (loot.shards > 0) {
      this.campaign.world.shards = (this.campaign.world.shards || 0) + loot.shards;
      parts.push(`+${loot.shards} Sky-Shard${loot.shards > 1 ? 's' : ''}`);
    }
    if (loot.consumable && CONSUMABLES[loot.consumable]) {
      const item = CONSUMABLES[loot.consumable];
      const res = this.campaign.grantConsumable(loot.consumable, 1, { save: false });
      if (res.added > 0) parts.push(`+1 ${item.name}`);
      else if (res.overflowGold > 0) parts.push(`+${res.overflowGold} G`);
    }
    if (loot.item) {
      this.campaign.grantRewards({ item: loot.item });
      parts.push(`+${loot.item}`);
    }
    this.campaign.save();
    return parts;
  }

  /** The Miser's Bell counts the buttons that were found a moment ago as well. */
  syncTaleButtons() {
    this.world.tale.buttons = this.ledger.run.buttons;
  }

  /** Where and on what a unit stands on a tile. */
  getFooting(gx, gz) {
    return { position: this.world.standPosition(gx, gz), stair: !!this.world.getCell(gx, gz)?.stair };
  }

  // =========================================================================
  // BATTLE QUERIES (shared by the HUD, the forecast and input handling)
  // =========================================================================
  getUnitAt(gx, gz) {
    return rules.getUnitAt(this.units, gx, gz);
  }

  getUpcomingTurnQueue(count = 8) {
    return rules.forecastTurnOrder(this.units, this.activeUnit, count);
  }

  computeSkillTiles(unit, skill) {
    return rules.computeSkillTiles(this.world, unit, skill);
  }

  getSkillAffectedCoords(attacker, skill, gx, gz) {
    return rules.getSkillAffectedCoords(attacker, skill, gx, gz);
  }

  computeCombatOutcome(attacker, skill, target, options) {
    return rules.computeCombatOutcome(this.world, this.units, attacker, skill, target, options);
  }

  // =========================================================================
  // TURN FLOW
  // =========================================================================
  /** Hands the turn to the next unit. Controls stay locked (`busy`) until the player really is in charge. */
  async advanceTurn() {
    this.busy = true;
    if (this.checkBattleOutcome()) return;
    if (this.world.tale) this.leaveTrail();
    const unit = rules.advanceClock(this.units);
    if (!unit) return;
    // Tick dynamic elemental tile surfaces (burning/frozen/wet) once per full battle round.
    if (this.roundActors.has(unit.id)) {
      this.roundActors.clear();
      if (rules.tickSurfaces(this.world, this.units)) this.world.syncSurfaces();
      if (this.world.tale) {
        await this.turnTaleRound();
        if (this.checkBattleOutcome()) return; // holding out may be all that was asked
      }
    }
    this.roundActors.add(unit.id);
    this.activeUnit = unit;
    this.inspectedUnit = unit;
    this.moveSnapshot = null;
    this.focusCameraOnUnit(unit);

    const events = rules.startTurn(this.world, unit, this.units);
    unit.view.showStatuses();
    await this.playEvents(events);
    if (!unit.alive) {
      await this.timeline.wait(0.28);
      this.advanceTurn();
      return;
    }

    if (unit.team === 'player') {
      sfx.turnStart();
      this.playerTurns++;
      this.busy = false;
      this.setCommandMode('move');
      const isLow = unit.hp <= unit.stats.maxHp * 0.35;
      this.effects.bark(unit, isLow ? 'lowHp' : 'turnStart', {
        mood: isLow ? 'surprised' : 'neutral',
        cooldownMs: isLow ? 4500 : 8500,
      });
    } else {
      this.overlays.clear();
      this.ui.updateBattleHUD();
      await this.runEnemyTurn(unit);
    }
  }

  /** The Painter's Boots leave fire behind the hero whose turn is over. */
  leaveTrail() {
    const unit = this.activeUnit;
    if (!unit?.alive || !rules.leaveTrail({ grid: this.world, units: this.units, unit })) return;
    this.world.syncSurfaces();
    this.ui.pulseKeepsake('painters_boots');
  }

  /** A new round of a voyage battle: late foes arrive, and the floor that was marked catches fire. */
  async turnTaleRound() {
    const { events, groundChanged } = rules.turnRound({ grid: this.world, units: this.units, random: this.encounter.rng });
    if (groundChanged) this.world.syncSurfaces();
    this.paintTale();
    await this.playEvents(events);
  }

  /** Marks what the goal of a voyage battle is about, and the tiles that catch fire next round. */
  paintTale() {
    this.taleOverlays.clear();
    if (!this.world.tale) return;
    const style = { opacity: 1, lift: 0.03 };
    const { tiles, unitId } = rules.describeGoal(this.units, this.world);
    const wanted = this.units.filter((u) => u.alive && u.id === unitId);
    for (const { gx, gz } of [...tiles, ...wanted]) this.taleOverlays.add(this.world, gx, gz, this.textures.goalTile, style);
    for (const { gx, gz } of this.world.tale.forecastTiles) this.taleOverlays.add(this.world, gx, gz, this.textures.emberTile, style);
  }

  async runEnemyTurn(enemy) {
    if (enemy.isBoss && voice.hasBossBank(enemy.archetype || enemy.spriteKey)) {
      const isLow = enemy.hp <= enemy.stats.maxHp * 0.35;
      this.effects.bark(enemy, isLow ? 'lowHp' : 'turnStart', {
        mood: isLow ? 'fierce' : 'neutral',
        cooldownMs: isLow ? 5000 : 8500,
      });
    }
    await this.timeline.wait(0.36);
    const plan = planEnemyTurn({ grid: this.world, units: this.units, unit: enemy });
    if (plan?.path?.length > 1) {
      await this.moveUnitAlongPath(enemy, plan.path);
      if (this.checkBattleOutcome()) return;
      if (!enemy.alive) {
        await this.timeline.wait(0.24);
        this.advanceTurn();
        return;
      }
      await this.timeline.wait(0.14);
    }
    if (plan?.skill) {
      await this.executeSkill(enemy, plan.skill, plan.tx, plan.tz);
    } else {
      const { mpGain } = rules.applyWaitBonus(enemy, { grid: this.world, units: this.units });
      if (mpGain > 0 && enemy.skills.length > 0) {
        this.effects.say(enemy.view, `+${mpGain} MP`, { tag: 'FOCUS', kind: 'buff', color: '#78d8ff' });
      }
    }
    if (this.battleEnded) return;
    if (enemy.alive && plan?.face) rules.faceToward(enemy, plan.face.gx, plan.face.gz);
    await this.timeline.wait(0.12);
    this.advanceTurn();
  }

  focusCameraOnUnit(unit) {
    if (unit) this.stage.rig.focusOn(unit.view.group.position);
  }

  checkBattleOutcome() {
    if (this.battleEnded) return true;
    const result = rules.getBattleResult(this.units, this.world);
    if (!result) return false;
    this.battleEnded = true;
    this.busy = false;
    this.overlays.clear();
    this.taleOverlays.clear();
    this.setDangerZone(false);
    this.ui.hideForecast();
    music.play(result);
    if (this.isVoyage) this.finishVoyageBattle(result);
    else if (result === 'victory') this.finishVictory();
    else this.finishDefeat();
    return true;
  }

  /** The voyage takes what the battle has left, and goes on. What was won is shown on its own screens. */
  async finishVoyageBattle(outcome) {
    const isWon = outcome === 'victory';
    const { ledger, battleSessionId } = this;
    const { def, party } = this.encounter;
    const lastWords = isWon ? def.victoryDialogue : def.defeatDialogue;
    this.ui.updateBattleHUD();
    ledger.settle(outcome, { units: this.units, turns: this.world.tale.heroTurns, valor: this.valor, tale: this.world.tale });
    const standing = this.units.filter((u) => u.alive && u.team === 'player');
    if (isWon) sfx.victory();
    else sfx.defeat();
    const speakers = standing.map((u) => u.heroId).filter(Boolean);
    const line = lastWords?.length ? null : voice.pickCompanyReaction(speakers.length ? speakers : party, outcome); // a boss is not interrupted
    if (line) this.ui.showVoiceBark(line, { mood: isWon ? 'happy' : 'surprised', durationMs: 3600 });
    if (isWon) {
      this.setOrbit(VICTORY_ORBIT);
      standing.forEach((u, i) => cheer(this.effects, u.view, 0.2 + i * 0.13));
    }
    await this.timeline.wait(TALE_PAUSE);
    if (this.battleSessionId !== battleSessionId) return;
    this.ui.hidePhaseBanner(); // the last phase may have been short
    await this.playBattleBanter(lastWords, { isOver: true });
    if (this.battleSessionId === battleSessionId) this.openVoyage();
  }

  async finishVictory() {
    const { def, kind, veteran } = this.encounter;
    const deployedHeroes = this.units.filter((u) => u.heroId);
    const runRewards = () => {
      this.campaign.recordBattleVitals(deployedHeroes);
      if (kind !== 'arena') this.campaign.passTime(); // ten waves in the arena are one long afternoon
      // Award Skill Points (SP) to every deployed hero + evaluate MVP & Bonus Objective!
      for (const u of deployedHeroes) {
        const st = this.battleStats[u.heroId] || { damage: 0, healing: 0, kills: 0 };
        const earnedSp = 20 + st.kills * 10 + (u.alive ? 5 : 0);
        this.campaign.grantSp(u.heroId, earnedSp);
        spGrants[u.heroId] = earnedSp;
      }
      for (const u of deployedHeroes) {
        const st = this.battleStats[u.heroId] || { damage: 0, healing: 0, kills: 0 };
        const score = st.damage + st.healing * 1.15 + st.kills * 35;
        if (score > bestScore) {
          bestScore = score;
          mvp = { heroId: u.heroId, name: u.name, ...st, bonusSp: 25, bonusExp: 25 };
        }
      }
      if (mvp) this.campaign.recordBattleMvp(mvp.heroId);

      if (bonusCleared) {
        this.campaign.grantRewards({ gold: bonusTarget.gold || 65, shards: bonusTarget.shards || 1, rep: 15 });
        for (const u of deployedHeroes) this.campaign.grantSp(u.heroId, bonusTarget.sp || 25);
        bonusObjective = { label: bonusTarget.label, gold: bonusTarget.gold || 65, shards: bonusTarget.shards || 1, sp: bonusTarget.sp || 25 };
      }

      reserveUpdates = this.campaign.grantReserveExp(
        deployedHeroes.map((u) => u.heroId),
        reserveExp
      );
      baseReward =
        kind === 'arena'
          ? { ...this.campaign.recordArenaWave(this.encounter.wave), arenaWave: this.encounter.wave }
          : kind === 'contract'
            ? this.campaign.completeContract(def.id, { turns: this.playerTurns, veteran })
            : this.campaign.completeChapter(def.id);
      if (captainAura?.goldMult && baseReward?.goldEarned > 0) {
        const extraGold = Math.round(baseReward.goldEarned * (captainAura.goldMult - 1));
        if (extraGold > 0) {
          this.campaign.gold += extraGold;
          baseReward.goldEarned += extraGold;
          this.campaign.save();
        }
      }
    };
    const spGrants = {};
    let mvp = null;
    let bestScore = -1;
    const bonusTarget = def.bonusObjective || {
      label: this.heroKoCount === 0 ? 'Unbroken Line (Zero Hero KOs)' : 'Swift Command (≤ 14 Hero Turns)',
      check: () => this.heroKoCount === 0,
      gold: 65,
      shards: 1,
      sp: 25,
    };
    const bonusCleared = typeof bonusTarget.check === 'function'
      ? bonusTarget.check({ turns: this.playerTurns, koCount: this.heroKoCount, valorUsed: this.valorUsedCount })
      : this.heroKoCount === 0;
    let bonusObjective = null;
    const captainAura = CAPTAIN_AURAS[this.squadCaptainId];
    const reserveExp = Math.max(12, Math.round((this.battleExpTotal / Math.max(1, deployedHeroes.length)) * 0.5));
    let reserveUpdates = [];
    let baseReward = null;
    if (typeof this.campaign.batch === 'function') this.campaign.batch(runRewards);
    else runRewards();
    const rewardInfo = {
      ...baseReward,
      reserveUpdates,
      spGrants,
      mvp,
      bonusObjective,
    };
    sfx.victory();
    const survivors = deployedHeroes.filter((u) => u.alive).map((u) => u.heroId);
    const cheerLine = voice.pickCompanyReaction(survivors.length ? survivors : this.campaign.unlockedHeroes, 'victory');
    if (cheerLine) this.ui.showVoiceBark(cheerLine, { mood: 'happy', durationMs: 3600 });
    this.setOrbit(VICTORY_ORBIT);
    this.units.filter((u) => u.alive).forEach((u, i) => cheer(this.effects, u.view, 0.2 + i * 0.13));
    await this.timeline.wait(FALL_PAUSE);

    const session = this.battleSessionId;
    this.dialogueActive = true;
    const showFinalModal = () => {
      if (this.battleSessionId !== session) return;
      this.dialogueActive = false;
      this.ui.showVictoryModal(def, rewardInfo);
    };
    this.ui.playDialogue(def.victoryDialogue, async () => {
      if (this.battleSessionId !== session) return;
      if (kind === 'chapter' && def.id === 3 && !this.campaign.world.seenCutscenes.includes('epilogue_lanterns')) {
        this.campaign.world.seenCutscenes.push('epilogue_lanterns');
        this.campaign.save();
        await this.ui.cutscene.playCutscene('epilogue_lanterns');
        showFinalModal();
      } else if (kind === 'chapter' && def.id === 10) {
        if (!this.campaign.world.seenCutscenes.includes('finale_sovereign_dawn')) {
          this.campaign.world.seenCutscenes.push('finale_sovereign_dawn');
          this.campaign.save();
        }
        await this.ui.cutscene.playCutscene('finale_sovereign_dawn', { keepMusicOnExit: true });
        if (this.battleSessionId !== session) return;
        await this.ui.cutscene.playEndingSequence(this.campaign, { exitTrack: 'wings_free_sky' });
        showFinalModal();
      } else {
        showFinalModal();
      }
    });
  }

  async finishDefeat() {
    this.campaign.restAtCity(this.campaign.world.currentCityId, { free: true, until: 'morning' });
    sfx.defeat();
    const defeatLine = voice.pickCompanyReaction(this.campaign.unlockedHeroes, 'defeat', 'tala');
    if (defeatLine) this.ui.showVoiceBark(defeatLine, { mood: 'surprised', durationMs: 3600 });
    await this.timeline.wait(FALL_PAUSE);
    this.ui.showDefeatModal(this.activeChapter);
  }

  // =========================================================================
  // PLAYER COMMANDS
  // =========================================================================
  /** The hero whose turn it is, when the player may give orders right now. */
  getCommandableUnit() {
    const u = this.activeUnit;
    const ready =
      u?.team === 'player' && u.alive && !this.busy && !this.dialogueActive && !this.battleEnded && !this.formationMode;
    return ready && this.screen === 'battle' ? u : null;
  }

  setCommandMode(mode, skillId = null) {
    const u = this.getCommandableUnit();
    if (!u) return;
    if (mode === 'move' && u.moved) {
      mode = 'skill';
      skillId = u.basicSkill;
    }
    if (mode === 'skill') {
      const skill = rules.getEffectiveSkill(u, skillId || u.basicSkill, this.world);
      if (!skill || u.acted || u.mp < skill.mpCost) return;
      this.selectedSkillId = skill.id;
      this.selectedConsumableId = null;
    } else if (mode === 'item') {
      const cid = skillId;
      if (!cid || !CONSUMABLES[cid] || u.acted || !(this.ledger.world.consumables?.[cid] > 0)) return;
      this.selectedConsumableId = cid;
      this.selectedSkillId = null;
    } else {
      this.selectedSkillId = null;
      this.selectedConsumableId = null;
    }
    if (mode !== 'item') this.ui.pouchOpen = false;
    this.commandMode = mode;
    this.inspectedUnit = u;
    this.reachableMap = u.moved ? new Map() : rules.computeReachable(this.world, this.units, u);
    this.skillTargetSet = u.acted ? new Set() : this.computeSkillTiles(u, this.getSelectedSkill());
    this.itemTargetSet =
      mode === 'item' && !u.acted && this.selectedConsumableId
        ? rules.computeConsumableTiles(this.world, this.units, u, this.selectedConsumableId)
        : new Set();
    this.renderOverlays();
    this.ui.updateBattleHUD();
  }

  /** The skills in the command row, in the order of the number keys from 2 on. A borrowed one stands last. */
  listCommandSkills(unit) {
    const own = [unit.basicSkill, ...unit.skills.slice(0, 5)];
    return unit.borrowed && !own.includes(unit.borrowed) ? [...own, unit.borrowed] : own;
  }

  getSelectedSkill() {
    return rules.getEffectiveSkill(this.activeUnit, this.selectedSkillId || this.activeUnit.basicSkill, this.world);
  }

  /** Uses a Shared Squad Valor Order (40/60/100 Valor) without spending the active hero's turn! */
  async triggerValorOrder(orderId) {
    const u = this.getCommandableUnit();
    const order = rules.getValorOrder(orderId, this.world);
    if (!u || !order || this.valor < order.cost) return false;
    this.busy = true;
    this.overlays.clear();
    this.ui.hideForecast();
    this.valor = Math.max(0, this.valor - order.cost);
    this.valorUsedCount += 1;
    if (orderId === 'sovereign_union' && hasPaintedCutIn(u)) {
      await this.playCutIn(
        u,
        { id: 'sovereign_union', name: order.name, mpCost: 0, cutinColor: '#ffe066', bannerQuote: 'Unite the banners—Sovereign Union!!' },
        { kind: 'valor', kicker: '☀ SOVEREIGN UNION', accent: '#ffe066', voiceCategory: 'victory' }
      );
    }
    sfx.levelUp();
    await this.effects.surge(u.view, orderId === 'sovereign_union' ? 0xffe066 : 0x56f0e4);
    const { events } = rules.resolveValorOrder({ grid: this.world, units: this.units, activeUnit: u, orderId });
    await this.playEvents(events);
    this.ui.updateBattleHUD();
    if (rules.getBattleResult(this.units, this.world)) await this.timeline.wait(FALL_PAUSE / 2);
    if (this.checkBattleOutcome()) return true;
    this.busy = false;
    this.setCommandMode(u.moved ? 'skill' : 'move');
    return true;
  }

  async executeConsumable(actor, consumableId, gx, gz) {
    const item = CONSUMABLES[consumableId];
    if (!item || !this.ledger.useConsumable(consumableId)) return;
    this.busy = true;
    this.moveSnapshot = null;
    this.ui.pouchOpen = false;
    this.overlays.clear();
    this.ui.hideForecast();
    rules.faceToward(actor, gx, gz);
    sfx.heal();
    const { events } = rules.resolveConsumable({ grid: this.world, units: this.units, actor, consumableId, gx, gz });
    await this.playEvents(events);
    this.selectedConsumableId = null;
    this.ui.updateBattleHUD();
    if (actor.moved) {
      await this.timeline.wait(0.2);
      this.advanceTurn();
    } else {
      this.busy = false;
      this.setCommandMode('move');
    }
  }

  undoMove() {
    const u = this.getCommandableUnit();
    if (!u || !this.moveSnapshot || u.acted) return;
    sfx.undo();
    const { gx, gz, dir } = this.moveSnapshot;
    Object.assign(u, { gx, gz, dir, moved: false, tilesMovedThisTurn: 0, walkedPath: null });
    this.moveSnapshot = null;
    u.view.standAt(this.getFooting(gx, gz));
    this.refreshDangerZone();
    this.focusCameraOnUnit(u);
    this.setCommandMode('move');
  }

  async endActiveUnitTurn() {
    const u = this.getCommandableUnit();
    if (!u) return;
    sfx.select();
    const { mpGain, events = [] } = rules.applyWaitBonus(u, { grid: this.world, units: this.units });
    if (mpGain > 0) {
      this.effects.mend(u.view);
      this.effects.say(u.view, `+${mpGain} MP`, { tag: '✦ FOCUS', kind: 'buff', color: '#78d8ff' });
      this.effects.bark(u, 'focus', { mood: 'thoughtful', cooldownMs: 3500 });
    }
    this.moveSnapshot = null;
    this.ui.pouchOpen = false;
    this.overlays.clear();
    this.ui.hideForecast();
    if (events.length > 0) {
      this.busy = true;
      await this.playEvents(events);
    }
    this.advanceTurn();
  }

  renderOverlays() {
    this.overlays.clear();
    const u = this.getCommandableUnit();
    if (u) this.paintRanges(u);
    this.paintDanger();
    this.paintThreat();
  }

  paintRanges(u) {
    const opacity = this.styleConfig.gridOpacity;
    const tex = {
      move: this.textures.uoMoveTile,
      attack: this.textures.uoAttackTile,
      splash: this.textures.uoAoeTile,
      heal: this.textures.uoHealTile,
    };
    const addKeys = (keys, texture, lift) => {
      for (const key of keys) {
        const [gx, gz] = rules.parseTileKey(key);
        const delay = 0.018 * (Math.abs(gx - u.gx) + Math.abs(gz - u.gz)); // the range opens from the hero outward
        this.overlays.add(this.world, gx, gz, texture, { opacity, lift, delay });
      }
    };

    if (this.commandMode === 'move' && !u.moved) {
      addKeys(this.reachableMap.keys(), tex.move, 0.026);
      // Foes & explosive kegs the basic attack already reaches glow too, so they can be struck without leaving move mode.
      if (!u.acted) {
        const basic = rules.getEffectiveSkill(u, u.basicSkill, this.world);
        const strikeable = [...this.computeSkillTiles(u, basic)].filter((key) => {
          const [gx, gz] = rules.parseTileKey(key);
          return this.getUnitAt(gx, gz)?.team === 'enemy' || !!rules.getObjectAt(this.world, gx, gz, 'keg');
        });
        addKeys(strikeable, tex.attack, 0.034);
      }
    } else if (this.commandMode === 'item' && !u.acted) {
      addKeys(this.itemTargetSet, tex.heal, 0.032);
    } else if (this.commandMode === 'skill' && !u.acted) {
      const skill = this.getSelectedSkill();
      const isHeal = skill.target === 'ally';
      addKeys(this.skillTargetSet, isHeal ? tex.heal : tex.attack, 0.028);
      if (skill.allySplashHeal) {
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            const hx = u.gx + dx;
            const hz = u.gz + dz;
            if (!this.world.isWalkable(hx, hz) || this.skillTargetSet.has(rules.tileKey(hx, hz))) continue;
            this.overlays.add(this.world, hx, hz, tex.heal, { opacity: Math.max(0.28, opacity * 0.6), lift: 0.024 });
          }
        }
      }
      const hover = this.hoveredTile;
      if ((skill.aoe || skill.linePierce) && hover && this.skillTargetSet.has(rules.tileKey(hover.gx, hover.gz))) {
        for (const [gx, gz] of rules.getSkillAffectedCoords(u, skill, hover.gx, hover.gz)) {
          if (!this.world.getCell(gx, gz)) continue;
          const style = { opacity: Math.min(1, opacity + 0.1), lift: 0.04 };
          this.overlays.add(this.world, gx, gz, isHeal ? tex.heal : tex.splash, style);
        }
      }
    }
  }

  // =========================================================================
  // DANGER ZONE, THREAT RANGES & BATTLE SPEED
  // =========================================================================
  toggleDangerZone() {
    if (this.screen !== 'battle' || this.battleEnded) return;
    sfx.select();
    this.setDangerZone(!this.showDangerZone);
    this.ui.updateBattleHUD();
  }

  setDangerZone(visible) {
    this.showDangerZone = visible;
    this.refreshDangerZone();
  }

  /** Works out again which tiles the enemies can hit. Call whenever a unit moved, fell, arrived or paid MP. */
  refreshDangerZone() {
    this.dangerKeys = this.showDangerZone ? rules.computeTeamThreat(this.world, this.units, 'enemy') : new Set();
    this.paintDanger();
    this.showThreatOf(null); // updateThreat() asks for it again in the next frame
  }

  paintDanger() {
    this.paintHatch(this.dangerOverlays, this.dangerKeys, 0.78);
  }

  paintThreat() {
    this.paintHatch(this.threatOverlays, this.threat.keys, 1);
  }

  /** Red hatching on free tiles; tiles that already show a range get red corners instead, so both can be read. */
  paintHatch(layer, keys, opacity) {
    layer.clear();
    for (const key of keys) {
      const [gx, gz] = rules.parseTileKey(key);
      const texture = this.overlays.has(gx, gz) ? this.art.dangerCorners : this.textures.dangerTile;
      layer.add(this.world, gx, gz, texture, { opacity, lift: 0.02 });
    }
  }

  showThreatOf(unit) {
    this.threat = { unit, keys: unit ? rules.computeThreat(this.world, this.units, unit) : new Set() };
    this.paintThreat();
  }

  /** While the player decides, the enemy under the pointer, or else the inspected one, shows its own reach. */
  updateThreat() {
    if (this.formationMode) return;
    const { hoveredTile, inspectedUnit } = this;
    const pointedAt = hoveredTile && this.getUnitAt(hoveredTile.gx, hoveredTile.gz);
    const isAimedAt = (u) => this.commandMode === 'skill' && this.skillTargetSet.has(rules.tileKey(u.gx, u.gz));
    const isShown = (u) => u?.team === 'enemy' && u.alive && !isAimedAt(u);
    const unit = (this.getCommandableUnit() && [pointedAt, inspectedUnit].find(isShown)) || null;
    if (unit !== this.threat.unit) this.showThreatOf(unit);
  }

  toggleBattleSpeed() {
    const next = (BATTLE_SPEEDS.indexOf(settings.get('battleSpeed')) + 1) % BATTLE_SPEEDS.length;
    settings.set('battleSpeed', BATTLE_SPEEDS[next]);
    sfx.select();
    this.ui.updateBattleHUD();
  }

  // =========================================================================
  // CARRYING OUT MOVES & SKILLS
  // =========================================================================
  async moveUnitAlongPath(unit, path) {
    this.busy = true;
    this.overlays.clear();
    this.ui.hideForecast();
    const footings = path.map((step) => this.getFooting(step.gx, step.gz));
    await walkPath(this.effects, unit.view, footings, {
      onStep: (idx, footing) => {
        rules.faceToward(unit, path[idx].gx, path[idx].gz);
        sfx.step();
        this.stage.rig.focusOn(footing.position);
      },
    });
    const dest = path.at(-1);
    unit.gx = dest.gx;
    unit.gz = dest.gz;
    land(this.effects, unit.view, 0.85);
    unit.moved = true;
    unit.tilesMovedThisTurn = path.length - 1;
    if (this.world.tale) unit.walkedPath = path;
    // Open battlefield Treasure Chests when a hero steps onto one.
    const chestEv = rules.collectChestAt(this.world, unit);
    if (chestEv) {
      this.moveSnapshot = null; // opening a chest commits the move
      this.world.openChestMesh(chestEv.chest);
      this.grantBattleChestLoot(unit, chestEv.loot);
    }
    // Scorch units that step into active Burning ground.
    const stepEv = rules.applyStepSurface(this.world, unit, this.units);
    if (stepEv) {
      this.moveSnapshot = null; // triggering a tile hazard commits the move
      await this.playEvents([stepEv, ...(stepEv.phaseEvents || [])]);
    }
    this.refreshDangerZone();
    if (this.world.tale) this.paintTale(); // a chest may be open now, or the one with the hat somewhere else
  }

  async executeSkill(attacker, skill, gx, gz) {
    const session = this.battleSessionId;
    this.busy = true;
    this.moveSnapshot = null; // acting commits the move
    this.overlays.clear();
    this.ui.hideForecast();
    rules.faceToward(attacker, gx, gz);
    const tiles = rules
      .getSkillAffectedCoords(attacker, skill, gx, gz)
      .filter(([x, z]) => !!this.world.getCell(x, z));
    const target = this.world.standPosition(gx, gz);
    this.stage.rig.focusOn(target.clone().lerp(attacker.view.group.position, 0.5));

    // Trigger contextual once-per-battle Rival Conversations right as hero & boss first cross blades!
    if (skill.target === 'enemy' && !this.battleEnded && !this.isVoyage) {
      const potentialTargets = tiles.map(([x, z]) => this.getUnitAt(x, z)).filter(Boolean);
      const clash = findRivalClash(attacker, potentialTargets, this.triggeredRivalries);
      if (clash) {
        this.triggeredRivalries.add(clash.id);
        await this.playBattleBanter(clash.beats);
        if (this.battleEnded || this.battleSessionId !== session) return;
      }
    }

    // Freeze displayed HP bars and record tile hit order BEFORE resolving rules so nothing spoils before impact!
    this.ui.shownHp = new Map(this.units.map((u) => [u.id, u.hp]));
    const beats = new Map(tiles.map(([x, z], i) => [this.getUnitAt(x, z), i]));
    const { events, exp, surfaceChanges } = rules.resolveSkill({
      grid: this.world, units: this.units, attacker, skill, gx, gz, rng: this.encounter.rng,
    });
    this.prepareArrivals(events); // the cut-in and the wind-up come before the blow
    const enemiesAliveAfter = this.units.filter((u) => u.alive && u.team !== attacker.team).length;
    const cutInMoment = getCutInMoment(attacker, skill, events, { enemiesAliveAfter });

    if (cutInMoment) {
      this.stage.rig.dramaPush(cutInMoment.kind === 'boss_kill' ? 0.12 : 0.085);
      await this.playCutIn(attacker, skill, cutInMoment);
      if (this.battleEnded || this.battleSessionId !== session) return;
    } else if (skill.mpCost > 0) {
      // Routine Combat Arts stay snappy & readable on-field with floating title + studio voice cry (no full-screen pause).
      this.effects.say(attacker.view, skill.name, {
        tag: skill.target === 'ally' ? '✦ BLESSING' : '✦ ART',
        kind: 'buff',
        color: skill.cutinColor || '#ffe066',
      });
      const voiceSkillId = skill.cutinVoiceSkill || skill.id;
      const picked = voiceSkillId ? voice.pickSkillCutIn(voiceSkillId, skill.bannerQuote || skill.cutinQuote || '') : null;
      if (picked?.clipId) voice.play(picked.clipId, { duckMusic: false });
      else if (attacker.isBoss && picked?.text) {
        this.effects.text.bark(() => attacker.view.getPoint(1.5), picked.text);
        voice.speakReaction({ ...picked, spriteKey: attacker.spriteKey }, { mood: 'fierce', duckMusic: false });
      } else this.effects.bark(attacker, skill.target === 'ally' ? 'healCast' : 'basicAttack', { mood: 'fierce' });
    } else {
      this.effects.bark(attacker, skill.target === 'ally' ? 'healCast' : 'basicAttack', { mood: 'fierce' });
    }
    if (attacker.team === 'enemy') await this.telegraph(tiles);

    // The rules speak visually when the blow lands and not before, so HP bars & reactions fire right on impact.
    const earned = exp;
    const strike = () => {
      this.targetOverlays.clear();
      this.world.scatterBirds(target);
      if (surfaceChanges?.length > 0) this.world.syncSurfaces();
      const valorGain = rules.getValorGainFromEvents(attacker, events);
      if (valorGain > 0) this.valor = Math.min(100, this.valor + valorGain);
      return this.playEvents(events, { attacker, skill, beats, hadCutIn: Boolean(cutInMoment) });
    };
    let playback = null;
    const contact = () => (playback ??= strike());
    await this.effects.playSkill(attacker, skill, {
      target,
      tiles: tiles.map(([x, z]) => this.world.standPosition(x, z)),
      contact,
    });
    await contact();

    if (earned > 0 && attacker.heroId) {
      this.battleExpTotal += earned;
      await this.grantExp(attacker, earned);
    }
    this.ui.updateBattleHUD();
    if (rules.getBattleResult(this.units, this.world)) await this.timeline.wait(FALL_PAUSE / 2);
    if (this.checkBattleOutcome()) return;
    if (attacker.team !== 'player') return; // runEnemyTurn() carries on
    if (attacker.moved || !attacker.alive) {
      await this.timeline.wait(0.08);
      this.advanceTurn();
    } else {
      this.busy = false;
      this.setCommandMode('move');
    }
  }

  async playCutIn(attacker, skill, moment = null) {
    const session = this.battleSessionId;
    await ensureCutInReady(attacker.spriteKey);
    if (this.battleEnded || this.battleSessionId !== session) return;
    const cutIn = this.ui.showCutIn(attacker, skill, moment);
    await Promise.race([this.timeline.wait(CUTIN_TIME), cutIn.skipPromise]);
    if (this.battleSessionId !== session) return;
    this.ui.hideCutIn();
  }

  /** Shows the player which tiles an enemy is about to strike. */
  telegraph(tiles) {
    sfx.hover();
    const style = { opacity: 1, lift: 0.05 };
    for (const [gx, gz] of tiles) this.targetOverlays.add(this.world, gx, gz, this.art.targetTile, style);
    return this.timeline.wait(TELEGRAPH_TIME);
  }

  // =========================================================================
  // PLAYING BACK WHAT THE RULES DECIDED
  // =========================================================================
  /** Whoever the rules call in is in `units` at once, so it needs a view before the next frame, long before it is seen. */
  prepareArrivals(events) {
    for (const { type, unit } of events) {
      if (type !== 'summon' || unit.view) continue;
      this.createView(unit);
      unit.view.group.visible = false;
    }
  }

  /**
   * Plays a list of rule events: numbers, HP bars, pushes, knock-outs, boss phases and arrivals. For a skill, `cast`
   * is { attacker, skill, beats }, where `beats` maps its targets to the beat they are hit on.
   */
  async playEvents(events, cast = null) {
    this.prepareArrivals(events);
    let running = [];
    let beat = 0;
    let challenger = null;
    for (const event of events) {
      const due = (event.unit ? cast?.beats.get(event.unit) : null) ?? beat;
      if (due > beat) await this.timeline.wait((due - beat) * HIT_BEAT);
      beat = Math.max(beat, due);
      if (event.keepsake) this.ui.pulseKeepsake(event.keepsake);
      if (event.type === 'phase') {
        await Promise.all(running); // a boss answers only when the blow itself is over
        running = [];
        await this.playPhase(event);
        if (event.phase.trick === 'duel') challenger = event.unit;
      } else {
        running.push(this.playEvent(event, cast));
      }
      if (event.unit?.view) event.unit.view.showStatuses();
    }
    await Promise.all(running);
    if (events.length > 0) this.refreshDangerZone();
    if (events.length > 0 && this.world.tale) this.paintTale();
    if (challenger) await this.playPhaseDuel(challenger); // only now is the picture where the rules are
  }

  /** Starts showing one event. The promise settles when its motion is over. */
  playEvent(event, cast) {
    const { effects } = this;
    if (event.type === 'keg') {
      this.world.detonateKegMesh(event.id);
      const pos = this.world.standPosition(event.gx, event.gz);
      this.world.scatterBirds(pos);
      this.world.syncSurfaces();
      sfx.crit();
      this.stage.rig.shake(0.28);
      effects.burst(pos.clone().add(new THREE.Vector3(0, 0.45, 0)), 0xff6a24, {
        size: 4.2,
        seconds: 0.46,
        light: 1.6,
        glow: 0.85,
      });
      effects.ring(pos, 0xffb342, { size: 3.9 });
      return null;
    }
    const { unit } = event;
    const { view } = unit;
    switch (event.type) {
      case 'damage':
        return this.playDamage(event, cast);
      case 'heal':
        return this.playHeal(event, cast);
      case 'mp':
        if (event.amount > 0) {
          const mpTag = { shrine: 'SHRINE', item: 'POUCH', ward: 'ARCANE WARD' }[event.source] || 'MOMENTUM';
          effects.say(view, `+${event.amount} MP`, {
            tag: mpTag,
            kind: 'buff',
            color: '#78d8ff',
          });
        }
        break;
      case 'buff':
        sfx.guard();
        effects.guard(view);
        if (event.status === 'taunt') {
          effects.ring(view.group.position, 0xffbe54, { size: 2.9 });
          effects.say(view, 'TAUNT!', {
            tag: event.ct ? `⚔ PROVOKE · +${event.ct} CT` : '⚔ PROVOKE',
            kind: 'levelup',
          });
        } else {
          effects.say(view, 'AEGIS', { tag: 'GUARD UP', kind: 'buff' });
        }
        break;
      case 'status':
        if (event.status === 'burn') sfx.burn();
        effects.say(view, AILMENTS[event.status].text, { kind: 'buff', color: AILMENTS[event.status].color });
        break;
      case 'passive':
        effects.say(view, event.text, { tag: event.tag, kind: 'buff' });
        break;
      case 'steal':
        sfx.coin();
        effects.say(view, this.pocketGold(event.amount), { tag: '🪙 PILFERED!', kind: 'levelup' });
        break;
      case 'bond': {
        const res = this.ledger.addBondPoints(event.a, event.b, event.amount);
        if (res?.leveledUp) {
          effects.say(view, `BOND RANK ${res.rank}!`, { tag: '♥ FELLOWSHIP', kind: 'levelup' });
          // Refresh live bond maps on active units so Rank A Chain Assist unlocks right away!
          for (const u of this.units) if (u.heroId) u.bonds = this.ledger.getHeroBondsMap(u.heroId);
        }
        break;
      }
      case 'assist':
        return this.playAssist(event);
      case 'reaction':
        return this.playReaction(event);
      case 'valor':
        this.valor = Math.min(100, this.valor + event.amount);
        break;
      case 'revive':
        return this.playRevive(event);
      case 'knockback':
        return knockBack(effects, view, this.getFooting(event.to.gx, event.to.gz));
      case 'summon':
        return this.playArrival(unit);
      case 'weather':
        this.changeWeather(event);
        break;
      default:
    }
    return null;
  }

  /** Somebody has laid hands on gold. Returns what to call it. */
  pocketGold(amount) {
    if (!this.isVoyage) {
      this.campaign.gold += amount;
      this.campaign.save();
      return `+${amount} G`;
    }
    const buttons = this.ledger.addGold(amount);
    if (buttons === 0) return `+${amount} coins`;
    this.ledger.save();
    this.syncTaleButtons();
    return `+${buttons} ${buttons === 1 ? 'BUTTON' : 'BUTTONS'}`;
  }

  /** The storm turns her wheel, or the First Falconer lays a card. The rules know the new weather already. */
  changeWeather({ weather, next }) {
    this.world.setWeather(weather);
    this.syncWeatherWind();
    this.ui.renderWeatherBadge();
    const { icon, name, shortDesc } = getWeatherDef(weather);
    const outlook = next ? ` Next: ${getWeatherDef(next).name}.` : '';
    this.ui.showToast(`${icon} The sky shifts: ${name} (${shortDesc}).${outlook}`);
  }

  playDamage({ unit, amount, hp, crit, tags, killed, source }, cast) {
    const isBurn = source === 'burn' || source === 'surface';
    const isChain = source === 'chain';
    const isValor = source === 'valor';
    const isKeg = source === 'keg';
    const isImpactHazard = source === 'crush' || source === 'fall';
    if (cast?.attacker?.heroId && this.battleStats[cast.attacker.heroId]) {
      this.battleStats[cast.attacker.heroId].damage += amount;
      if (killed) this.battleStats[cast.attacker.heroId].kills += 1;
    }
    if (killed && unit.team === 'enemy' && unit.archetype) {
      this.ledger.recordDefeatedEnemy(unit.archetype);
    }
    if (killed && unit.heroId) this.heroKoCount += 1;
    this.showHp(unit, hp);
    if (crit || isValor || isKeg) sfx.crit();
    else if (isBurn) sfx.burn();
    else sfx.impact(killed);
    if (killed) sfx.knockOut();
    this.effects.say(unit.view, `-${amount}`, {
      tag: source === 'burn'
        ? 'BURN'
        : source === 'surface'
          ? tags?.[0] || '🔥 SCORCHED'
          : isKeg || isImpactHazard
            ? tags?.[0] || '💥 IMPACT'
            : isChain
              ? tags?.[0] || '⚡ CHAIN LIGHTNING'
              : isValor
                ? tags?.[0] || '☀ SOVEREIGN UNION'
                : crit
                  ? '★ CRITICAL!'
                  : tags?.[0],
      kind: crit || isValor || isKeg || isImpactHazard ? 'crit' : 'dmg',
    });
    const attackerHasBank = Boolean(
      cast?.attacker?.heroId || (cast?.attacker?.isBoss && voice.hasBossBank(cast.attacker.archetype || cast.attacker.spriteKey))
    );
    const targetHasBank = Boolean(
      unit.heroId || (unit.isBoss && voice.hasBossBank(unit.archetype || unit.spriteKey))
    );
    if (killed && attackerHasBank && !cast?.hadCutIn) {
      this.effects.bark(cast.attacker, 'kill', { mood: cast.attacker.heroId ? 'happy' : 'fierce', cooldownMs: 1400 });
    } else if (crit && attackerHasBank && !cast?.hadCutIn) {
      this.effects.bark(cast.attacker, 'crit', { mood: 'fierce', cooldownMs: 1600 });
    } else if (targetHasBank && !killed) {
      if (hp <= unit.stats.maxHp * 0.35) {
        this.effects.bark(unit, 'lowHp', { mood: unit.heroId ? 'surprised' : 'fierce', cooldownMs: 3500 });
      } else if (amount >= unit.stats.maxHp * 0.22) {
        this.effects.bark(unit, 'hurt', { mood: unit.heroId ? 'surprised' : 'fierce', cooldownMs: 2800 });
      }
    } else if (targetHasBank && killed) {
      this.effects.bark(unit, 'defeat', { mood: 'surprised', cooldownMs: 1200 });
    }
    return this.effects.landHit(unit.view, {
      source: cast?.attacker?.view?.group?.position || null,
      vfx: isBurn || isKeg ? 'flare' : isChain ? 'wind_slash' : isValor ? 'holy_ray' : cast?.skill?.vfx,
      crit: crit || isValor || isKeg,
      killed,
    });
  }

  /** Plays a Bond-A adjacent Chain Assist follow-up strike! */
  playAssist({ unit, ally, amount, hp, killed }) {
    if (ally?.heroId && this.battleStats[ally.heroId]) {
      this.battleStats[ally.heroId].damage += amount;
      if (killed) this.battleStats[ally.heroId].kills += 1;
    }
    if (killed && unit.team === 'enemy' && unit.archetype) {
      this.ledger.recordDefeatedEnemy(unit.archetype);
    }
    if (killed && unit.heroId) this.heroKoCount += 1;
    this.showHp(unit, hp);
    sfx.crit();
    if (killed) sfx.knockOut();
    this.effects.chainAssist(ally.view, unit.view);
    this.effects.say(unit.view, `-${amount}`, { tag: `♥ CHAIN ASSIST · ${ally.name.split(' ')[0]}!`, kind: 'crit' });
    if (ally.heroId) this.effects.bark(ally, killed ? 'kill' : 'crit', { mood: 'fierce', cooldownMs: 1200 });
    return this.effects.landHit(unit.view, {
      source: ally.view.group.position,
      vfx: 'slash',
      crit: true,
      killed,
    });
  }

  /** Plays a Reaction Skill counter-strike (Counter-Strike or Trump Counter)! */
  playReaction({ unit, actor, amount, hp, killed, tags }) {
    if (actor?.heroId && this.battleStats[actor.heroId]) {
      this.battleStats[actor.heroId].damage += amount;
      if (killed) this.battleStats[actor.heroId].kills += 1;
    }
    if (killed && unit.team === 'enemy' && unit.archetype) {
      this.ledger.recordDefeatedEnemy(unit.archetype);
    }
    if (killed && unit.heroId) this.heroKoCount += 1;
    this.showHp(unit, hp);
    sfx.impact(killed);
    if (killed) sfx.knockOut();
    this.effects.chainAssist(actor.view, unit.view);
    this.effects.say(unit.view, `-${amount}`, { tag: tags?.[0] || '⚔ COUNTER!', kind: 'crit' });
    return this.effects.landHit(unit.view, {
      source: actor.view.group.position,
      vfx: 'slash',
      crit: false,
      killed,
    });
  }

  /** Revives a fallen hero back onto the battlefield with golden Haribon Plume light! */
  playRevive({ unit, hp, to = null }) {
    if (to) unit.view.standAt(this.getFooting(to.gx, to.gz)); // somebody was pushed onto the old tile
    unit.view.fade = 1;
    unit.view.uniforms.dissolve.value = 0;
    unit.view.group.visible = true;
    unit.view.settle();
    this.showHp(unit, hp);
    sfx.levelUp();
    this.effects.mend(unit.view);
    this.effects.say(unit.view, `+${hp} HP`, { tag: '🪶 REVIVED!', kind: 'levelup' });
    if (unit.heroId) this.effects.bark(unit, 'healed', { mood: 'happy', cooldownMs: 1200 });
  }

  /** A heal may also ward, cleanse or restore MP, and an amount of 0 means that it only did that. */
  playHeal({ unit, amount, hp, source, buff, mp, ct, cleansed }, cast = null) {
    if (cast?.attacker?.heroId && amount > 0 && this.battleStats[cast.attacker.heroId]) {
      this.battleStats[cast.attacker.heroId].healing += amount;
    }
    const { effects } = this;
    const extra = mp
      ? `${source === 'shrine' ? 'SHRINE' : 'LANTERN'} +${mp} MP`
      : ct
        ? `+${ct} CT`
        : cleansed
          ? 'CLEANSED'
          : buff
            ? 'AEGIS WARD'
            : 'SANCTUARY';
    const tag = { shrine: mp ? `SHRINE +${mp} MP` : 'SHRINE', splash: 'ROSE OATH', drain: 'DRAINED', regen: 'REGEN', item: 'POUCH', valor: 'VALOR', ...TALE_HEALS }[source] || extra;
    this.showHp(unit, hp);
    effects.mend(unit.view);
    if (source !== 'skill') sfx.heal(); // a healing skill has already sounded
    if (buff) effects.guard(unit.view);
    if (amount > 0) effects.say(unit.view, `+${amount}`, { tag, kind: 'heal' });
    else effects.say(unit.view, extra, { kind: 'heal' });
    if (source === 'skill' && amount > 0 && unit.heroId && cast?.attacker?.id !== unit.id) {
      effects.bark(unit, 'healed', { mood: 'happy', cooldownMs: 2500 });
    }
  }

  /** Plays a short mid-battle rival clash or boss phase exchange without breaking tactical state, or the last words after it. */
  playBattleBanter(beats, { isOver = false } = {}) {
    if (!beats?.length || this.battleEnded !== isOver) return Promise.resolve();
    const session = this.battleSessionId;
    const spriteKeys = [...new Set(beats.map((b) => b.spriteKey).filter(Boolean))];
    return Promise.resolve(this.spriteBank?.ensureReady?.(spriteKeys)).then(
      () =>
        new Promise((resolve) => {
          if (this.battleSessionId !== session || this.battleEnded !== isOver) {
            resolve();
            return;
          }
          this.dialogueActive = true;
          this.ui.playDialogue(beats, () => {
            if (this.battleSessionId === session) {
              this.dialogueActive = false;
              this.storyEndedAt = performance.now();
            }
            resolve();
          });
        })
    );
  }

  async playPhase({ unit, phase }) {
    this.focusCameraOnUnit(unit);
    this.ui.showPhaseBanner(unit, phase);
    if (unit.spriteKey) sfx.speak(unit.spriteKey, 'fierce');
    if (this.isVoyage) {
      sfx.dramaticBoom();
      await this.effects.surge(unit.view, 0xffc53a);
      await this.timeline.wait(PHASE_PAUSE);
      return;
    }
    const phaseMoment = getBossPhaseMoment(unit, this.units);
    if (phaseMoment) sfx.dramaticBoom();
    if (phaseMoment?.escalateTrack && music.current !== phaseMoment.escalateTrack) {
      music.play(phaseMoment.escalateTrack, { fadeSeconds: 0.9 });
    }
    // Boss phase shift dynamically stirs clear skies into Highland Gale or Astral Eclipse!
    if (this.world.weather === 'clear') {
      const nextWeather = ['highland', 'canyon', 'harbor'].includes(this.world.mapDef.theme) ? 'gale' : 'eclipse';
      this.world.setWeather(nextWeather);
      this.syncWeatherWind();
      this.ui.renderWeatherBadge();
      const wDef = getWeatherDef(nextWeather);
      this.ui.showToast(`${wDef.icon} The sky shifts: ${wDef.name} (${wDef.shortDesc})`);
    }
    await this.effects.surge(unit.view, 0xffc53a);
    await this.timeline.wait(PHASE_PAUSE);
    const phaseKey = `${unit.id}:${phase.name || 'p2'}`;
    if (phaseMoment?.beats?.length && !this.triggeredBossPhases.has(phaseKey) && !this.battleEnded) {
      this.triggeredBossPhases.add(phaseKey);
      await this.playBattleBanter(phaseMoment.beats);
    }
  }

  /** The First Falconer sits down at a card table in the middle of the battle. Everybody waits, and then something comes of it. */
  async playPhaseDuel(unit) {
    const { run } = this.ledger;
    const session = this.battleSessionId;
    if (!unit.alive || rules.getBattleResult(this.units, this.world)) return; // nobody is left to sit down
    await this.timeline.wait(INVITATION_PAUSE);
    if (this.battleSessionId !== session) return;
    this.ui.hidePhaseBanner();
    this.dialogueActive = true;
    music.play('wings_free_sky', { fadeSeconds: 0.9 });
    const table = setFalconerTable(run, suggestDuelHand(run));
    const { outcome, captures, lastLaid } = await new Promise((resolve) => {
      this.ui.triad.startGuestMatch({ ...table, stakes: PHASE_DUEL_STAKES, backLabel: 'Back to the battle', onExit: resolve });
    });
    if (this.battleSessionId !== session) return;
    this.dialogueActive = false;
    this.storyEndedAt = performance.now();
    this.ledger.noteDeeds(listDuelDeeds(captures));
    const cardId = lastLaid.opponent ?? table.deck[0]; // at the hardest wind she lays it once more
    const card = { cardId, name: TRIAD_CARDS[cardId].name, ...LAID_CARDS[cardId] };
    await this.playEvents(rules.settlePhaseDuel({ grid: this.world, units: this.units, unit, outcome, card }));
    this.ui.updateBattleHUD();
  }

  /** Reinforcements rise from the water or drop out of the sky. */
  async playArrival(unit) {
    await this.timeline.wait(0.2 * this.units.filter((u) => !u.view.group.visible && u.alive).indexOf(unit));
    unit.view.group.visible = true;
    const enter = WATER_THEMES.has(this.world.mapDef.theme) ? rise : dropIn;
    sfx.land();
    await enter(this.effects, unit.view);
  }

  showHp(unit, hp) {
    unit.view.showHp(hp);
    this.ui.showHpChange(unit, hp);
  }

  async grantExp(hero, exp) {
    if (this.isVoyage) return; // in a tale everybody is as strong as it says
    const { leveledUp, promotedNow, promotion, newLevel } = this.campaign.grantExp(hero.heroId, exp);
    if (!leveledUp) return;
    sfx.levelUp();
    const { total } = this.campaign.getHeroComputedStats(hero.heroId);
    const hpGain = Math.max(15, total.maxHp - hero.stats.maxHp);
    hero.level = newLevel;
    const loadout = this.campaign.getHeroBattleLoadout(hero.heroId);
    hero.role = getHeroRole(hero.heroId, newLevel, loadout.branch);
    hero.skills = loadout.skills;
    hero.skillRanks = loadout.skillRanks;
    hero.stats = { ...total };
    hero.hp = Math.min(total.maxHp, hero.hp + hpGain);
    hero.mp = total.maxMp;
    this.showHp(hero, hero.hp);
    if (promotedNow && promotion) {
      hero.promoted = true;
      this.effects.promote(hero.view);
      this.effects.say(hero.view, `${promotion.className.toUpperCase()}!`, {
        tag: `👑 PROMOTION · ${SKILLS[promotion.masterSkill]?.name || ''}`,
        kind: 'levelup',
      });
    } else {
      this.effects.levelUp(hero.view);
      this.effects.say(hero.view, `LEVEL ${newLevel}!`, { tag: '★ LEVEL UP', kind: 'levelup' });
    }
    this.effects.bark(hero, 'levelUp', { mood: 'happy', cooldownMs: 1000 });
    await this.timeline.wait(promotedNow ? 0.95 : 0.6);
  }

  // =========================================================================
  // INPUT
  // =========================================================================
  /** The tile the pointer means: the ground under it, or the tile of the character whose body covers it. */
  pickTile(clientX, clientY) {
    const rect = this.stage.getRect();
    if (!rect.width || !rect.height) return null;
    const x = ((clientX - rect.left) / rect.width) * 2 - 1;
    const y = 1 - ((clientY - rect.top) / rect.height) * 2;
    this._pickNdc ??= new THREE.Vector2();
    this._pickNdc.set(x, y);
    this.raycaster.setFromCamera(this._pickNdc, this.stage.rig.camera);
    const allowWater =
      Boolean(this.activeUnit) &&
      this.commandMode === 'skill' &&
      getSkillElement(this.getSelectedSkill()) === 'frost';
    const ground = this.world.pickTile(this.raycaster, { allowWater });
    const height = ground && this.world.getCell(ground.gx, ground.gz).h;
    const position = ground && this.world.gridToWorld(ground.gx, ground.gz, height);
    const bodies = pickBodies(this.raycaster, this.units, position);
    const isTarget = ({ unit, isHidden }) =>
      !isHidden && (this.formationMode || unit.team === 'enemy' || this.canStrike(unit.gx, unit.gz));
    const meant = bodies.find(isTarget) || (this.isOrder(ground) ? null : bodies[0]);
    return meant ? { gx: meant.unit.gx, gz: meant.unit.gz } : ground;
  }

  /** Whether a click on the tile would carry out the selected skill. */
  canStrike(gx, gz) {
    const u = this.getCommandableUnit();
    if (!u || u.acted) return false;
    if (this.commandMode === 'item') return this.itemTargetSet.has(rules.tileKey(gx, gz));
    if (this.commandMode !== 'skill') return false;
    if (!this.skillTargetSet.has(rules.tileKey(gx, gz))) return false;
    const skill = this.getSelectedSkill();
    if (rules.getSkillTargets(this.units, u, skill, gx, gz).length > 0) return true;
    if (skill.target === 'enemy') {
      const coords = rules.getSkillAffectedCoords(u, skill, gx, gz);
      if (coords.some(([tx, tz]) => !!rules.getObjectAt(this.world, tx, tz, 'keg'))) return true;
      if (getSkillElement(skill) === 'frost' && coords.some(([tx, tz]) => this.world.getCell(tx, tz)?.t === 'water')) {
        return true;
      }
    }
    return false;
  }

  /** Whether a click on the tile would move or strike. */
  isOrder(tile) {
    if (this.formationMode && tile) return this.getUnitAt(tile.gx, tile.gz)?.team === 'player';
    const u = this.getCommandableUnit();
    if (!u || !tile) return false;
    if (this.commandMode === 'skill' || this.commandMode === 'item') return this.canStrike(tile.gx, tile.gz);
    return !u.moved && this.reachableMap.has(rules.tileKey(tile.gx, tile.gz));
  }

  async handleBoardClick(tile) {
    if (this.formationMode && !this.dialogueActive && !this.battleEnded) {
      return this.handleFormationClick(tile);
    }
    const u = this.getCommandableUnit();
    if (!u || !tile) return;
    const key = rules.tileKey(tile.gx, tile.gz);
    const clicked = this.getUnitAt(tile.gx, tile.gz);

    if (this.commandMode === 'item' && this.itemTargetSet.has(key) && this.selectedConsumableId) {
      return this.executeConsumable(u, this.selectedConsumableId, tile.gx, tile.gz);
    }
    if (this.canStrike(tile.gx, tile.gz)) return this.executeSkill(u, this.getSelectedSkill(), tile.gx, tile.gz);
    // Move mode: striking a foe or explosive keg in reach of the basic attack needs no extra click.
    if (
      this.commandMode === 'move' &&
      !u.acted &&
      (clicked?.team === 'enemy' || !!rules.getObjectAt(this.world, tile.gx, tile.gz, 'keg'))
    ) {
      const basic = rules.getEffectiveSkill(u, u.basicSkill, this.world);
      if (this.computeSkillTiles(u, basic).has(key)) return this.executeSkill(u, basic, tile.gx, tile.gz);
    }
    if (this.commandMode === 'move' && !u.moved && this.reachableMap.has(key)) {
      this.moveSnapshot = { gx: u.gx, gz: u.gz, dir: { ...u.dir } };
      await this.moveUnitAlongPath(u, this.reachableMap.get(key));
      if (this.checkBattleOutcome()) return;
      if (!u.alive) {
        await this.timeline.wait(0.24);
        this.advanceTurn();
        return;
      }
      if (u.acted) {
        this.advanceTurn();
      } else {
        this.busy = false;
        this.setCommandMode('skill', u.basicSkill);
      }
      return;
    }
    if (clicked) {
      sfx.select();
      this.inspectedUnit = clicked;
      this.ui.updateBattleHUD();
    }
  }

  /** Right-click and Escape: take back the move, or leave skill mode. */
  stepBack() {
    if (this.formationMode && this.formationSelectedHero) {
      sfx.undo();
      this.formationSelectedHero = null;
      this.paintFormationOverlays();
      this.ui.renderFormationBar();
      return;
    }
    const u = this.getCommandableUnit();
    if (!u) return;
    if (this.ui.pouchOpen && this.commandMode !== 'item') {
      this.ui.pouchOpen = false;
      this.ui.updateBattleHUD();
      return;
    }
    if (this.moveSnapshot && !u.acted) this.undoMove();
    else if ((this.commandMode === 'skill' || this.commandMode === 'item') && !u.moved) this.setCommandMode('move');
    else if (this.commandMode === 'item' && u.moved) this.setCommandMode('skill', u.basicSkill);
  }

  /**
   * Follows the pointer. Only re-raycasts when pointer, camera, mode, or busy state changes so resting pointers cost 0.
   */
  updateHover() {
    const canHover = Boolean(this.pointer && this.screen === 'battle' && !this.dialogueActive && !this.battleEnded);
    const { rig } = this.stage;
    const stateKey = canHover
      ? `${this.pointer.x},${this.pointer.y}|${Math.round(rig.yaw * 1000)},${Math.round(rig.zoom * 1000)},${Math.round((rig.focus?.x || 0) * 100)},${Math.round((rig.focus?.z || 0) * 100)}|${this.commandMode},${this.selectedSkillId},${this.busy ? 1 : 0}`
      : 'off';
    if (stateKey === this.hoverStateKey && !this.busy) return;
    this.hoverStateKey = stateKey;
    const tile = canHover ? this.pickTile(this.pointer.x, this.pointer.y) : null;
    if (tile?.gx !== this.hoveredTile?.gx || tile?.gz !== this.hoveredTile?.gz) {
      this.hoveredTile = tile;
      this.cursorOverlays.clear();
      if (tile) {
        this.cursorOverlays.add(this.world, tile.gx, tile.gz, this.textures.cursorTile, { opacity: 1, lift: 0.045 });
        this.ui.updateTerrainBadge(tile);
      }
      if (this.commandMode === 'skill' && this.activeUnit) {
        const sk = this.getSelectedSkill();
        if (sk?.aoe || sk?.linePierce) this.renderOverlays();
      }
    }
    const { x, y } = this.pointer || {};
    const isReady = !!this.getCommandableUnit();
    const key = [tile?.gx, tile?.gz, x, y, this.commandMode, this.selectedSkillId, isReady].join();
    if (key === this.forecastKey) return;
    this.forecastKey = key;
    this.ui.updateForecast(tile, x, y);
  }

  bindInputEvents() {
    const canvas = this.stage.renderer.domElement;
    canvas.addEventListener('pointermove', (e) => (this.pointer = { x: e.clientX, y: e.clientY }));
    canvas.addEventListener('pointerleave', () => (this.pointer = null));
    canvas.addEventListener('click', (e) => {
      if (this.screen === 'battle') this.handleBoardClick(this.pickTile(e.clientX, e.clientY));
    });
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.stepBack();
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.screen !== 'battle') return;
        e.preventDefault();
        this.stage.rig.zoomBy(-e.deltaY * 0.0008);
      },
      { passive: false }
    );
    const releaseKeys = () => {
      this.heldKeys.clear();
      this.pendingPanKeys.clear();
    };
    window.addEventListener('keydown', (e) => this.handleKey(e));
    window.addEventListener('keyup', (e) => this.heldKeys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', releaseKeys);
    document.addEventListener('visibilitychange', releaseKeys);
  }

  handleKey(e) {
    if (
      e.target.closest?.('dialog, input') ||
      document.querySelector('dialog:modal') ||
      this.ui.cutscene?.isCurtainMoving ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    ) {
      return;
    }
    if (this.dialogueActive) {
      if (e.repeat && !this.ui.cutscene?.isEndingActive) return;
      if (this.ui.cutscene.handleKey(e)) return;
      if (e.key === ' ') e.preventDefault();
      if (e.repeat) return;
      const dKey = e.key.toLowerCase();
      if (e.key === 'Escape') {
        e.preventDefault();
        this.ui.skipStory();
        return;
      }
      if (e.key !== ' ' && e.key !== 'Enter' && e.key !== 'ArrowRight' && dKey !== 'e') return;
      e.preventDefault();
      if (document.getElementById('recruit-modal')?.classList.contains('show')) {
        document.getElementById('btn-recruit-continue')?.click();
      } else {
        this.ui.advanceDialogue();
      }
      return;
    }
    // Whoever leaves for the title in the middle of a story still needs the keys for its buttons.
    if (this.screen === 'title' || this.screen === 'camp' || this.screen === 'prologue' || this.battleEnded) return;
    if (e.key === ' ') e.preventDefault(); // or it would press the button that was clicked last
    if (e.repeat) return;
    if (this.formationMode) {
      const key = e.key.toLowerCase();
      if (PAN_KEYS[key]) {
      if (!this.heldKeys.has(key)) this.stage.rig.pan(PAN_KEYS[key][0], PAN_KEYS[key][1], 0.05);
      this.heldKeys.add(key);
      this.pendingPanKeys.add(key);
    }
      else if (key === 'q') this.rotateCamera(-1);
      else if (key === 'e') this.rotateCamera(1);
      else if (key === 't') this.toggleDangerZone();
      else if (key === 'escape') this.stepBack();
      else if (key === 'enter' || (key === ' ' && performance.now() - this.storyEndedAt > STORY_GRACE)) {
        e.preventDefault();
        this.confirmFormation();
      }
      return;
    }
    const u = this.activeUnit;
    const key = e.key.toLowerCase();
    if (PAN_KEYS[key]) {
      if (!this.heldKeys.has(key)) this.stage.rig.pan(PAN_KEYS[key][0], PAN_KEYS[key][1], 0.05);
      this.heldKeys.add(key);
      this.pendingPanKeys.add(key);
    }
    if (u?.borrowed && key === String(this.listCommandSkills(u).indexOf(u.borrowed) + 2)) {
      this.setCommandMode('skill', u.borrowed);
      return;
    }
    switch (key) {
      case 'q':
        this.rotateCamera(-1);
        break;
      case 'e':
        this.rotateCamera(1);
        break;
      case 'c':
        this.focusCameraOnUnit(u);
        break;
      case 't':
        this.toggleDangerZone();
        break;
      case 'f':
        this.toggleBattleSpeed();
        break;
      case '1':
        this.setCommandMode('move');
        break;
      case '2':
        if (u) this.setCommandMode('skill', u.basicSkill);
        break;
      case '3':
        if (u?.skills[0]) this.setCommandMode('skill', u.skills[0]);
        break;
      case '4':
        if (u?.skills[1]) this.setCommandMode('skill', u.skills[1]);
        break;
      case '5':
        if (u?.skills[2]) this.setCommandMode('skill', u.skills[2]);
        break;
      case '6':
        if (u?.skills[3]) this.setCommandMode('skill', u.skills[3]);
        break;
      case '7':
        if (u?.skills[4]) this.setCommandMode('skill', u.skills[4]);
        break;
      case 'i': {
        if (this.commandMode === 'item' || this.ui.pouchOpen) {
          this.ui.pouchOpen = false;
          if (this.commandMode === 'item' && u) this.setCommandMode(u.moved ? 'skill' : 'move', u.basicSkill);
          else this.ui.updateBattleHUD();
        } else {
          const firstItem = Object.keys(CONSUMABLES).find(
            (cid) => this.ledger.isConsumableUnlocked(cid) && (this.ledger.world.consumables?.[cid] || 0) > 0
          );
          if (firstItem) {
            this.ui.pouchOpen = true;
            this.setCommandMode('item', firstItem);
          }
        }
        break;
      }
      case 'z':
        this.undoMove();
        break;
      case ' ':
        // Whoever taps through the story does not mean to skip the first turn with the last tap.
        if (performance.now() - this.storyEndedAt > STORY_GRACE) this.endActiveUnitTurn();
        break;
      case 'escape':
        this.stepBack();
        break;
      default:
    }
  }

  // =========================================================================
  // CAMERA & ART STYLE LAB
  // =========================================================================
  rotateCamera(quarterTurns) {
    sfx.rotate();
    this.stage.rig.rotate(quarterTurns);
  }

  /** Lets the view circle the island slowly, unless the player prefers less motion. */
  setOrbit(speed) {
    this.stage.rig.orbitSpeed = prefersReducedMotion() ? 0 : speed;
  }

  panCamera(dt) {
    let right = 0;
    let back = 0;
    for (const key of this.heldKeys) {
      right += PAN_KEYS[key][0];
      back += PAN_KEYS[key][1];
    }
    if (this.pendingPanKeys.size > 0) {
      for (const key of this.pendingPanKeys) {
        if (!this.heldKeys.has(key)) {
          right += PAN_KEYS[key][0];
          back += PAN_KEYS[key][1];
        }
      }
      this.pendingPanKeys.clear();
    }
    if (right || back) this.stage.rig.pan(Math.sign(right), Math.sign(back), dt);
  }

  getDefaultLighting() {
    const mood = this.world.mapDef.defaultLighting || 'day';
    return mood === 'day' ? 'storybook' : mood;
  }

  applyOverlordStyle() {
    document.body.classList.add('theme-uo');
    this.inkPass.canvasGrain = 0.03;
    this.inkPass.vignetteStrength = 0.25;
    this.inkPass.painterlyGrade = 1.0;
    this.inkPass.tiltShift = 0.45;
    this.inkPass.inkStrength = 0.65;
  }

  applyLighting(presetKey) {
    if (!LIGHTING_PRESETS[presetKey]) presetKey = 'storybook';
    this.styleConfig.lighting = presetKey;
    this.stage.applyLighting(presetKey);
    this.units.forEach((u) => u.view.setTint(LIGHTING_PRESETS[presetKey].spriteTint));
  }

  // =========================================================================
  // MAIN LOOP
  // =========================================================================
  animate(now) {
    requestAnimationFrame((next) => this.animate(next));
    const wallDt = Math.max(0.0005, (now - this.lastFrameAt) / 1000);
    const rawDt = Math.min(0.1, wallDt);
    const cameraDt = Math.min(1.0, wallDt);
    this.lastFrameAt = now;
    if (document.hidden) return; // the battle stands still until the player comes back
    const occluded = this.is3DViewportOccluded();
    this.stage.setOccluded(occluded);
    if (occluded) return;
    // Gentle EMA smoothing filters single-frame timer jitter while keeping fast response
    this.smoothDt = this.smoothDt ? this.smoothDt * 0.25 + rawDt * 0.75 : rawDt;
    const dt = Math.min(0.1, this.smoothDt);
    this.elapsed += dt;

    if (this.screen === 'title') this.setOrbit(TITLE_ORBIT);
    if (this.screen === 'battle' && !this.dialogueActive) this.panCamera(rawDt);
    // The battle waits while one of the game's own dialogs asks something.
    const dialogOpen = this.ui?.openDialogCount > 0;
    const battleDt = dialogOpen ? 0 : this.timeline.update(dt);
    this.stage.update(cameraDt);
    this.updateHover();
    this.updateThreat();
    this.tileLayers.forEach((layer) => layer.update(dt));
    this.updateUnits(battleDt, dt);
    this.effects.update(battleDt, dt);
    this.world.update(this.elapsed, dt, this.stage.rig.yaw);
    this.stage.render(wallDt);
  }

  updateUnits(battleDt, realDt = battleDt) {
    if (!this.unitsGroup.visible || this.units.length === 0) return;
    const { rig } = this.stage;
    const hovered = this.hoveredTile && this.getUnitAt(this.hoveredTile.gx, this.hoveredTile.gz);
    for (const unit of this.units) {
      unit.view.update(battleDt, {
        rig,
        realDt,
        isActive: unit === this.activeUnit && !this.battleEnded,
        isHovered: unit === hovered,
        isResting: !this.busy,
      });
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__tactics = new SunkenCrownsGame();
});
