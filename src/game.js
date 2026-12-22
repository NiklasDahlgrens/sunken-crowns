import * as THREE from 'three';
import { CHAPTERS } from './data/chapters.js';
import { VETERAN_LEVELS, getContract } from './data/contracts.js';
import { SKILLS } from './data/roster.js';
import { planEnemyTurn } from './battle/ai.js';
import { BattleEffects } from './battle/effects.js';
import { TileOverlays } from './battle/overlays.js';
import * as rules from './battle/rules.js';
import { Timeline } from './battle/timeline.js';
import { UnitView } from './battle/unitView.js';
import { LIGHTING_PRESETS } from './lighting.js';
import { music } from './music.js';
import { BATTLE_SPEEDS, prefersReducedMotion, settings } from './settings.js';
import { sfx } from './sfx.js';
import { loadAllSpriteBanks } from './sprites.js';
import { Stage } from './stage.js';
import { CampaignState } from './state.js';
import { createTextures } from './textures.js';
import { GameUI } from './ui.js';
import { DioramaWorld } from './world.js';

const FULL_COMPANY = ['tala', 'kaelen', 'astrid', 'lucian', 'elowen', 'corvus'];

// ?preview=<route> jumps straight to a scene with a throwaway campaign. Preview sessions never autosave.
const PREVIEW_ROUTES = {
  ch2: { chapters: [1], heroes: FULL_COMPANY.slice(0, 5), open: (game) => game.startChapter(2) },
  ch3: { chapters: [1, 2], heroes: FULL_COMPANY, open: (game) => game.startChapter(3) },
  ch4: { chapters: [1, 2, 3], heroes: FULL_COMPANY, level: 8, open: (game) => game.startChapter(7) },
  bounty1: { chapters: [1], heroes: FULL_COMPANY, level: 3, open: (game) => game.startChapter(4) },
  trial: {
    chapters: [1, 2, 3], heroes: FULL_COMPANY, level: 5, keyItems: ['mist_hollow_chart'],
    open: (game) => game.startChapter(6),
  },
  // ?preview=contract&id=<contractId>[&veteran=1]
  contract: {
    chapters: [1, 2, 3], heroes: FULL_COMPANY, level: 6, reputation: 600, keyItems: ['mist_hollow_chart'],
    open: (game, params) =>
      game.startContract(params.get('id'), { veteran: params.has('veteran'), force: true }) || game.openCamp(),
  },
  world_banaue: { city: 'banaue_aerie', heroes: ['tala', 'kaelen', 'astrid'], chapters: [1], gold: 340, shards: 3, reputation: 120 },
  world_solis: { city: 'port_solis', heroes: ['tala', 'kaelen', 'astrid'], chapters: [1], gold: 340, shards: 3, reputation: 120 },
  world_watchtower: { city: 'watchtower_outpost', heroes: FULL_COMPANY.slice(0, 5), chapters: [1, 2], gold: 460, shards: 4, reputation: 210 },
  world_observatory: { city: 'observatory_quarter', heroes: FULL_COMPANY, chapters: [1, 2, 3], gold: 560, shards: 5, reputation: 320 },
  world_mist: {
    city: 'mist_hollow', heroes: FULL_COMPANY, chapters: [1, 2, 3], gold: 680, shards: 6, reputation: 360, keyItems: ['mist_hollow_chart'],
  },
};

// Keys that slide the battle camera, as [right, back].
const PAN_KEYS = {
  w: [0, -1], arrowup: [0, -1],
  s: [0, 1], arrowdown: [0, 1],
  a: [-1, 0], arrowleft: [-1, 0],
  d: [1, 0], arrowright: [1, 0],
};

const TITLE_ORBIT = 0.1; // radians per second
const VICTORY_ORBIT = 0.07;

export class SunkenCrownsGame {
  constructor() {
    this.campaign = new CampaignState();
    this.screen = 'title'; // 'title' | 'camp' | 'battle'

    this.stage = new Stage(document.getElementById('viewport'));
    this.timeline = new Timeline();
    this.textures = createTextures();
    this.effects = new BattleEffects({
      stage: this.stage,
      textures: this.textures,
      timeline: this.timeline,
      floatLayer: document.getElementById('float-layer'),
      critFlash: document.getElementById('crit-flash'),
    });
    this.overlays = new TileOverlays(this.stage.scene);
    this.dangerOverlays = new TileOverlays(this.stage.scene);
    this.unitsGroup = new THREE.Group();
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
    this.stage.scene.add(this.unitsGroup, this.cursorMesh);

    this.spriteBanks = null; // art mode -> sprite bank
    this.spriteBank = null;
    this.world = null;

    this.styleConfig = {
      artMode: 'hybrid',
      lighting: 'day',
      spriteScale: 1.0,
      gridOpacity: 0.9,
      tiltShift: true,
      atmosphere: true,
      inkOutlines: true,
    };

    // Battle state
    this.encounter = null; // { kind: 'chapter' | 'contract', def, party, veteran }
    this.activeChapter = CHAPTERS[0]; // definition of the battle on screen (chapter or contract)
    this.battleSessionId = 0; // changes whenever a battle starts or is left; UI callbacks compare it
    this.units = [];
    this.playerTurns = 0;
    this.activeUnit = null;
    this.inspectedUnit = null;
    this.commandMode = 'move'; // 'move' | 'skill'
    this.selectedSkillId = null;
    this.moveSnapshot = null; // where the active hero stood before moving, for Undo
    this.reachableMap = new Map();
    this.skillTargetSet = new Set();
    this.hoveredTile = null;
    this.showDangerZone = false;
    this.heldKeys = new Set(); // camera pan keys currently down
    this.busy = false;
    this.battleEnded = false;
    this.dialogueActive = false;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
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

  async initAsync() {
    this.spriteBanks = await loadAllSpriteBanks((ratio) => this.ui.setBootProgress(ratio * 0.9));
    this.spriteBank = this.spriteBanks[this.styleConfig.artMode];
    this.loadMap(CHAPTERS[0].map); // the title screen floats over the first battlefield
    this.applyArtMode(this.styleConfig.artMode, true);
    const params = new URLSearchParams(window.location.search);
    if (!this.openPreview(params.get('preview'), params)) {
      this.ui.showTitle();
      music.play('title');
    }
    this.ui.setBootProgress(1);
    requestAnimationFrame((now) => this.animate(now));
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
    if (preview.level) preview.heroes.forEach((id) => (camp.heroes[id].level = preview.level));
    if (preview.city) camp.world.currentCityId = preview.city;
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
        this.overlays.group,
        this.dangerOverlays.group,
        this.cursorMesh,
        this.effects.group,
        ...this.world.getNonTerrainGroups(),
      ]);
    }
    const { artMode, atmosphere } = this.styleConfig;
    this.world.foliageGroup.visible = artMode === 'uo';
    this.world.cloudGroup.visible = atmosphere;
    this.world.sunbeams.visible = atmosphere;
    this.world.dustGroup.visible = atmosphere;
    this.applyLighting(this.getDefaultLighting());
    this.stage.rig.frame(this.world);
    this.stage.rig.reset();
  }

  startNewCampaign(slot = this.campaign.activeSlot) {
    this.campaign.startNewGame(slot);
    this.openCamp();
    // Brief atmospheric opening story beat welcoming Tala to Banaue Aerie!
    this.dialogueActive = true;
    this.ui.playDialogue(
      [
        {
          speaker: 'Tala',
          title: 'Sky-Falconer · Banaue Aerie',
          spriteKey: 'tala',
          side: 'left',
          line: 'Dawn over Banaue Aerie… Imperial banners were spotted near the South Bridge, and my pouch is nearly empty.',
        },
        {
          speaker: 'Tala',
          title: 'Sky-Falconer · Banaue Aerie',
          spriteKey: 'tala',
          side: 'left',
          line: 'Let’s explore the village first—talk to Kaelen, challenge Old Tomas to Aerie Triad to earn better cards, and visit Mina’s Stall before we march!',
        },
      ],
      () => {
        this.dialogueActive = false;
      }
    );
  }

  continueCampaign() {
    this.campaign.load();
    this.openCamp();
  }

  openCamp(initialMode = 'city') {
    this.leaveBattle();
    this.screen = 'camp';
    this.stage.rig.reset();
    this.stage.needsRender = true;
    this.ui.showCamp(initialMode);
  }

  /** Stops everything that is still running in a battle: turns, tweens, effects and pending UI callbacks. */
  leaveBattle() {
    this.battleSessionId++;
    this.timeline.cancelAll();
    this.effects.clear();
    this.overlays.clear();
    this.setDangerZone(false);
    this.heldKeys.clear();
    this.cursorMesh.visible = false;
    this.busy = false;
    this.dialogueActive = false;
    this.ui.hideForecast();
  }

  startChapter(chapterId) {
    const def = this.campaign.getChapter(chapterId);
    if (!def.isBounty) this.campaign.currentChapterId = def.id;
    this.campaign.unlockChapterHeroes(def.id);
    this.startEncounter({ kind: 'chapter', def });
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

  restartEncounter() {
    if (this.encounter) this.startEncounter(this.encounter);
  }

  startEncounter(encounter) {
    this.leaveBattle();
    const session = this.battleSessionId;
    const { def } = encounter;
    this.encounter = encounter;
    this.activeChapter = def;
    this.playerTurns = 0;
    this.screen = 'battle';
    this.battleEnded = false;
    this.activeUnit = null;
    this.inspectedUnit = null;
    this.moveSnapshot = null;

    this.units.forEach((u) => u.view.dispose());
    this.units = [];
    this.loadMap(def.map);
    this.spawnUnits(encounter);
    this.ui.showBattleHUD(def);
    const boss = this.units.find((u) => u.isBoss);
    music.play(boss ? 'boss' : 'battle');
    this.stage.rig.establish((boss || this.units.at(-1)).view.group.position);

    const ifCurrent = (fn) => () => {
      if (this.battleSessionId === session) fn();
    };
    const startGameplay = ifCurrent(() => {
      this.dialogueActive = false;
      this.advanceTurn();
    });

    // Newly joined heroes are celebrated the first time their chapter is played.
    const recruits =
      encounter.kind === 'chapter' && !this.campaign.seenRecruitChapters.includes(def.id)
        ? def.newlyRecruited || []
        : [];
    if (recruits.length > 0) {
      this.campaign.seenRecruitChapters.push(def.id);
      this.campaign.save();
    }
    const afterIntro =
      recruits.length > 0 ? ifCurrent(() => this.ui.showRecruitBanner(recruits, startGameplay)) : startGameplay;
    if (def.introDialogue?.length > 0) {
      this.dialogueActive = true;
      this.ui.playDialogue(def.introDialogue, afterIntro);
    } else {
      afterIntro();
    }
  }

  spawnUnits({ def, party, veteran }) {
    // Chapters place each hero on a fixed tile; contracts fill their deploy tiles with the chosen party.
    const heroSpawns = party ? party.map((id, i) => ({ id, ...def.deploySpots[i] })) : def.heroSpawns;
    heroSpawns
      .filter(({ id }) => this.campaign.unlockedHeroes.includes(id))
      .forEach(({ id, gx, gz }) => {
        const { total: stats } = this.campaign.getHeroComputedStats(id);
        this.addUnit(rules.createHeroUnit(id, { level: this.campaign.heroes[id].level, stats, gx, gz }));
      });
    def.enemies.forEach((spawn, i) => this.addUnit(rules.createEnemyUnit(spawn, i, veteran ? VETERAN_LEVELS : 0)));
  }

  addUnit(unit) {
    unit.view = new UnitView(unit, {
      position: this.world.standPosition(unit.gx, unit.gz),
      sprites: this.spriteBank,
      textures: this.textures,
      tint: LIGHTING_PRESETS[this.styleConfig.lighting].spriteTint,
      scale: this.styleConfig.spriteScale,
      cameraPitch: this.stage.rig.pitch,
    });
    this.unitsGroup.add(unit.view.group);
    this.units.push(unit);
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
    const unit = rules.advanceClock(this.units);
    if (!unit) return;
    this.activeUnit = unit;
    this.inspectedUnit = unit;
    this.moveSnapshot = null;
    this.focusCameraOnUnit(unit);

    const events = rules.startTurn(this.world, unit);
    this.refreshDangerZone();
    await this.playEvents(events);
    if (!unit.alive) {
      await this.timeline.wait(0.28);
      this.advanceTurn();
      return;
    }

    if (unit.team === 'player') {
      this.playerTurns++;
      this.busy = false;
      this.setCommandMode('move');
    } else {
      this.overlays.clear();
      this.ui.updateBattleHUD();
      await this.runEnemyTurn(unit);
    }
  }

  async runEnemyTurn(enemy) {
    await this.timeline.wait(0.36);
    const plan = planEnemyTurn({ grid: this.world, units: this.units, unit: enemy });
    if (plan?.path.length > 1) {
      await this.moveUnitAlongPath(enemy, plan.path);
      await this.timeline.wait(0.14);
    }
    if (plan?.skill) await this.executeSkill(enemy, plan.skill, plan.tx, plan.tz);
    if (this.battleEnded) return;
    await this.timeline.wait(0.22);
    this.advanceTurn();
  }

  focusCameraOnUnit(unit) {
    if (unit) this.stage.rig.focusOn(unit.view.group.position);
  }

  checkBattleOutcome() {
    if (this.battleEnded) return true;
    const result = rules.getBattleResult(this.units);
    if (!result) return false;
    this.battleEnded = true;
    this.busy = false;
    this.overlays.clear();
    this.setDangerZone(false);
    this.ui.hideForecast();
    music.play(result);
    if (result === 'victory') this.finishVictory();
    else this.ui.showDefeatModal(this.activeChapter);
    return true;
  }

  finishVictory() {
    const { def, kind, veteran } = this.encounter;
    const session = this.battleSessionId;
    sfx.victory();
    this.setOrbit(VICTORY_ORBIT);
    const rewardInfo =
      kind === 'contract'
        ? this.campaign.completeContract(def.id, { turns: this.playerTurns, veteran })
        : this.campaign.completeChapter(def.id);
    const showRewards = () => {
      if (this.battleSessionId !== session) return;
      this.dialogueActive = false;
      this.ui.showVictoryModal(def, rewardInfo);
    };
    if (def.victoryDialogue?.length > 0) {
      this.dialogueActive = true;
      this.ui.playDialogue(def.victoryDialogue, showRewards);
    } else {
      showRewards();
    }
  }

  // =========================================================================
  // PLAYER COMMANDS
  // =========================================================================
  /** The hero whose turn it is, when the player may give orders right now. */
  getCommandableUnit() {
    const u = this.activeUnit;
    const ready = u?.team === 'player' && u.alive && !this.busy && !this.dialogueActive && !this.battleEnded;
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
      const skill = SKILLS[skillId || u.basicSkill];
      if (!skill || u.acted || u.mp < skill.mpCost) return;
      this.selectedSkillId = skill.id;
    } else {
      this.selectedSkillId = null;
    }
    this.commandMode = mode;
    this.inspectedUnit = u;
    this.reachableMap = u.moved ? new Map() : rules.computeReachable(this.world, this.units, u);
    this.skillTargetSet = u.acted ? new Set() : this.computeSkillTiles(u, this.getSelectedSkill());
    this.renderOverlays();
    this.ui.updateBattleHUD();
  }

  getSelectedSkill() {
    return SKILLS[this.selectedSkillId || this.activeUnit.basicSkill];
  }

  undoMove() {
    const u = this.getCommandableUnit();
    if (!u || !this.moveSnapshot || u.acted) return;
    sfx.undo();
    const { gx, gz, dir } = this.moveSnapshot;
    Object.assign(u, { gx, gz, dir, moved: false, tilesMovedThisTurn: 0 });
    this.moveSnapshot = null;
    u.view.group.position.copy(this.world.standPosition(gx, gz));
    u.view.updateChevron();
    this.focusCameraOnUnit(u);
    this.setCommandMode('move');
  }

  endActiveUnitTurn() {
    const u = this.getCommandableUnit();
    if (!u) return;
    sfx.select();
    rules.applyWaitBonus(u);
    this.moveSnapshot = null;
    this.overlays.clear();
    this.ui.hideForecast();
    this.advanceTurn();
  }

  renderOverlays() {
    this.overlays.clear();
    const u = this.getCommandableUnit();
    if (!u) return;
    const opacity = this.styleConfig.gridOpacity;
    const painted = this.styleConfig.artMode === 'uo';
    const tex = {
      move: painted ? this.textures.uoMoveTile : this.textures.moveTile,
      attack: painted ? this.textures.uoAttackTile : this.textures.attackTile,
      splash: painted ? this.textures.uoAoeTile : this.textures.aoeTile,
      heal: painted ? this.textures.uoHealTile : this.textures.healTile,
    };
    const addKeys = (keys, texture, yOffset) => {
      for (const key of keys) {
        const [gx, gz] = rules.parseTileKey(key);
        this.overlays.add(this.world, gx, gz, texture, opacity, yOffset);
      }
    };

    if (this.commandMode === 'move' && !u.moved) {
      addKeys(this.reachableMap.keys(), tex.move, 0.026);
      // Foes the basic attack already reaches glow too, so they can be struck without leaving move mode.
      if (!u.acted) {
        const strikeable = [...this.computeSkillTiles(u, SKILLS[u.basicSkill])].filter(
          (key) => this.getUnitAt(...rules.parseTileKey(key))?.team === 'enemy'
        );
        addKeys(strikeable, tex.attack, 0.034);
      }
    } else if (this.commandMode === 'skill' && !u.acted) {
      const skill = this.getSelectedSkill();
      const isHeal = skill.target === 'ally';
      addKeys(this.skillTargetSet, isHeal ? tex.heal : tex.attack, 0.028);
      const hover = this.hoveredTile;
      if ((skill.aoe || skill.linePierce) && hover && this.skillTargetSet.has(rules.tileKey(hover.gx, hover.gz))) {
        for (const [gx, gz] of rules.getSkillAffectedCoords(u, skill, hover.gx, hover.gz)) {
          if (!this.world.isWalkable(gx, gz)) continue;
          this.overlays.add(this.world, gx, gz, isHeal ? tex.heal : tex.splash, Math.min(1, opacity + 0.1), 0.04);
        }
      }
    }
  }

  // =========================================================================
  // DANGER ZONE & BATTLE SPEED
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

  /** Marks every tile an enemy could hit next turn. Call whenever a unit moved, fell or paid MP. */
  refreshDangerZone() {
    this.dangerOverlays.clear();
    if (!this.showDangerZone) return;
    for (const key of rules.computeTeamThreat(this.world, this.units, 'enemy')) {
      const [gx, gz] = rules.parseTileKey(key);
      this.dangerOverlays.add(this.world, gx, gz, this.textures.dangerTile, 0.78, 0.018);
    }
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
  faceUnitToward(unit, gx, gz) {
    rules.faceToward(unit, gx, gz);
    unit.view.updateChevron();
    const offset = this.world.gridToWorld(gx, gz).sub(this.world.gridToWorld(unit.gx, unit.gz));
    unit.view.faceScreen(this.stage.rig.screenRightness(offset));
  }

  async moveUnitAlongPath(unit, path) {
    this.busy = true;
    this.overlays.clear();
    this.ui.hideForecast();
    for (let i = 1; i < path.length; i++) {
      const from = path[i - 1];
      const to = path[i];
      this.faceUnitToward(unit, to.gx, to.gz);
      sfx.step();
      const rise = Math.abs(this.world.getCell(to.gx, to.gz).h - this.world.getCell(from.gx, from.gz).h);
      await this.effects.hop(
        unit.view,
        this.world.standPosition(from.gx, from.gz),
        this.world.standPosition(to.gx, to.gz),
        rise
      );
      unit.gx = to.gx;
      unit.gz = to.gz;
    }
    unit.moved = true;
    unit.tilesMovedThisTurn = path.length - 1;
    this.refreshDangerZone();
    this.focusCameraOnUnit(unit);
  }

  async executeSkill(attacker, skill, gx, gz) {
    this.busy = true;
    this.moveSnapshot = null; // acting commits the move
    this.overlays.clear();
    this.ui.hideForecast();
    this.faceUnitToward(attacker, gx, gz);
    attacker.view.setPose('action');
    this.effects.bark(attacker);
    await this.effects.playSkill(
      attacker,
      skill,
      this.world.standPosition(attacker.gx, attacker.gz),
      this.world.standPosition(gx, gz)
    );

    const { events, exp } = rules.resolveSkill({ grid: this.world, units: this.units, attacker, skill, gx, gz });
    await this.playEvents(events);
    attacker.view.setPose('idle');
    if (exp > 0 && attacker.heroId) await this.grantExp(attacker, exp);

    this.ui.updateBattleHUD();
    if (this.checkBattleOutcome()) return;
    if (attacker.team !== 'player') return; // runEnemyTurn() carries on
    if (attacker.moved) {
      await this.timeline.wait(0.2);
      this.advanceTurn();
    } else {
      this.busy = false;
      this.setCommandMode('move');
    }
  }

  /** Shows what the rules decided: numbers, HP bars, knockback and knock-outs. */
  async playEvents(events) {
    if (events.length === 0) return;
    const struck = new Set();
    for (const event of events) {
      const { unit } = event;
      const head = unit.view.group.position.clone();
      head.y += 1.45;
      if (event.type === 'heal') {
        const skillLabel = event.mp ? `LANTERN +${event.mp} MP` : event.buff ? 'AEGIS WARD' : 'SANCTUARY';
        const label = { shrine: 'SHRINE', splash: 'ROSE OATH' }[event.source] || skillLabel;
        this.showHp(unit, event.hp);
        this.effects.floatText(head, `+${event.amount}`, label, 'heal');
      } else if (event.type === 'passive') {
        head.y += 0.3;
        this.effects.floatText(head, event.text, event.tag, 'buff');
      } else if (event.type === 'buff') {
        this.effects.floatText(head, 'AEGIS', 'GUARD UP', 'buff');
      } else if (event.type === 'damage') {
        const tag = event.source === 'burn' ? 'BURN' : event.crit ? '★ CRITICAL!' : event.tags[0];
        this.showHp(unit, event.hp);
        unit.view.setPose('hit');
        this.effects.floatText(head, `-${event.amount}`, tag, event.crit ? 'crit' : 'dmg');
        if (event.crit) {
          sfx.crit();
          this.effects.critImpact(unit.view.group.position);
        } else {
          sfx.hit();
        }
        struck.add(event);
      } else if (event.type === 'knockback') {
        await this.effects.knockback(unit.view, this.world.standPosition(event.to.gx, event.to.gz));
      }
    }
    await this.timeline.wait(0.24);
    for (const { unit, killed } of struck) {
      unit.view.setPose('idle');
      if (killed) this.effects.knockOut(unit);
    }
    this.refreshDangerZone();
  }

  showHp(unit, hp) {
    unit.view.showHp(hp);
    this.ui.showHpChange(unit, hp);
  }

  async grantExp(hero, exp) {
    const { leveledUp, newLevel } = this.campaign.grantExp(hero.heroId, exp);
    if (!leveledUp) return;
    sfx.levelUp();
    const { total } = this.campaign.getHeroComputedStats(hero.heroId);
    const hpGain = Math.max(15, total.maxHp - hero.stats.maxHp);
    hero.level = newLevel;
    hero.stats = { ...total };
    hero.hp = Math.min(total.maxHp, hero.hp + hpGain);
    hero.mp = total.maxMp;
    this.showHp(hero, hero.hp);
    const chest = hero.view.group.position.clone();
    chest.y += 0.85;
    this.effects.burst(chest, [0xffe478, 0xffffff, 0x78f5ff], 26, 0.9);
    chest.y += 1;
    this.effects.floatText(chest, `LEVEL ${newLevel}!`, '★ LEVEL UP', 'levelup');
    await this.timeline.wait(0.48);
  }

  // =========================================================================
  // INPUT
  // =========================================================================
  pickTileFromPointer(clientX, clientY) {
    if (!this.world) return null;
    const rect = this.stage.renderer.domElement.getBoundingClientRect();
    this.pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((clientY - rect.top) / rect.height) * 2
    );
    this.raycaster.setFromCamera(this.pointer, this.stage.rig.camera);
    return this.world.pickTile(this.raycaster);
  }

  async handleBoardClick(tile) {
    const u = this.getCommandableUnit();
    if (!u || !tile) return;
    const key = rules.tileKey(tile.gx, tile.gz);
    const clicked = this.getUnitAt(tile.gx, tile.gz);
    const hits = (skill) => rules.getSkillTargets(this.units, u, skill, tile.gx, tile.gz).length > 0;

    // Skill mode: fire at any highlighted tile that would affect someone.
    if (this.commandMode === 'skill' && !u.acted && this.skillTargetSet.has(key)) {
      const skill = this.getSelectedSkill();
      if (hits(skill)) return this.executeSkill(u, skill, tile.gx, tile.gz);
    }
    // Move mode: striking a foe in reach of the basic attack needs no extra click.
    if (this.commandMode === 'move' && !u.acted && clicked?.team === 'enemy') {
      const basic = SKILLS[u.basicSkill];
      if (this.computeSkillTiles(u, basic).has(key)) return this.executeSkill(u, basic, tile.gx, tile.gz);
    }
    if (this.commandMode === 'move' && !u.moved && this.reachableMap.has(key)) {
      this.moveSnapshot = { gx: u.gx, gz: u.gz, dir: { ...u.dir } };
      await this.moveUnitAlongPath(u, this.reachableMap.get(key));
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
    const u = this.getCommandableUnit();
    if (!u) return;
    if (this.moveSnapshot && !u.acted) this.undoMove();
    else if (this.commandMode === 'skill' && !u.moved) this.setCommandMode('move');
  }

  updateHover(clientX, clientY) {
    if (this.screen !== 'battle' || this.dialogueActive) {
      this.cursorMesh.visible = false;
      this.ui.hideForecast();
      return;
    }
    const tile = this.pickTileFromPointer(clientX, clientY);
    const changed = tile?.gx !== this.hoveredTile?.gx || tile?.gz !== this.hoveredTile?.gz;
    this.hoveredTile = tile;
    this.cursorMesh.visible = !!tile;
    if (tile) {
      const cell = this.world.getCell(tile.gx, tile.gz);
      this.cursorMesh.position.copy(this.world.gridToWorld(tile.gx, tile.gz, cell.h));
      this.cursorMesh.position.y += 0.042 + (cell.stair ? 0.22 : 0);
      if (changed) this.ui.updateTerrainBadge(tile);
    }
    if (changed && this.commandMode === 'skill') this.renderOverlays();
    this.ui.updateForecast(tile, clientX, clientY);
  }

  bindInputEvents() {
    const canvas = this.stage.renderer.domElement;
    canvas.addEventListener('pointermove', (e) => this.updateHover(e.clientX, e.clientY));
    canvas.addEventListener('click', (e) => this.handleBoardClick(this.pickTileFromPointer(e.clientX, e.clientY)));
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.stepBack();
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.screen === 'camp') return;
        e.preventDefault();
        this.stage.rig.zoomBy(-e.deltaY * 0.0008);
      },
      { passive: false }
    );
    window.addEventListener('keydown', (e) => this.handleKey(e));
    window.addEventListener('keyup', (e) => this.heldKeys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.heldKeys.clear());
  }

  handleKey(e) {
    if (e.target.closest?.('dialog')) return;
    if (this.dialogueActive) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (document.getElementById('recruit-modal')?.classList.contains('show')) {
        document.getElementById('btn-recruit-continue')?.click();
      } else {
        this.ui.advanceDialogue();
      }
      return;
    }
    if (this.screen !== 'battle') return;
    const u = this.activeUnit;
    const key = e.key.toLowerCase();
    if (PAN_KEYS[key]) this.heldKeys.add(key);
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
      case 'z':
        this.undoMove();
        break;
      case ' ':
        e.preventDefault();
        this.endActiveUnitTurn();
        break;
      case 'escape': {
        const lab = document.getElementById('lab-drawer');
        if (lab?.classList.contains('open')) {
          lab.classList.remove('open');
          document.getElementById('btn-lab-toggle')?.classList.remove('active');
        } else {
          this.stepBack();
        }
        break;
      }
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
    if (right || back) this.stage.rig.pan(Math.sign(right), Math.sign(back), dt);
  }

  getDefaultLighting() {
    if (this.styleConfig.artMode === 'uo') return 'storybook';
    return this.world.mapDef.defaultLighting || 'day';
  }

  applyLighting(presetKey) {
    if (!LIGHTING_PRESETS[presetKey]) presetKey = 'day';
    this.styleConfig.lighting = presetKey;
    this.stage.applyLighting(presetKey);
    this.units.forEach((u) => u.view.setTint(LIGHTING_PRESETS[presetKey].spriteTint));
    document.querySelectorAll('[data-light]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.light === presetKey);
    });
  }

  applyArtMode(modeKey, silent = false) {
    this.styleConfig.artMode = modeKey;
    const isHybrid = modeKey === 'hybrid';
    const isUO = modeKey === 'uo';
    this.spriteBank = this.spriteBanks[modeKey];

    document.body.classList.toggle('theme-uo', isHybrid || isUO);
    this.world.foliageGroup.visible = isUO;
    this.inkPass.canvasGrain = isUO ? 0.03 : 0.0;
    this.inkPass.vignetteStrength = isUO ? 0.26 : isHybrid ? 0.08 : 0.0;
    this.inkPass.painterlyGrade = isUO ? 1.0 : isHybrid ? 0.16 : 0.0;
    this.inkPass.tiltShift = this.styleConfig.tiltShift ? (isUO ? 0.45 : 1.0) : 0.0;
    this.inkPass.inkStrength = this.styleConfig.inkOutlines ? (isUO ? 0.65 : 0.72) : 0.0;

    this.applyLighting(this.getDefaultLighting());
    this.units.forEach((u) => u.view.setSprites(this.spriteBank));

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
    this.units.forEach((u) => u.view.setScale(scale));
  }

  // =========================================================================
  // MAIN LOOP
  // =========================================================================
  animate(now) {
    requestAnimationFrame((next) => this.animate(next));
    const dt = Math.min(0.05, (now - this.lastFrameAt) / 1000);
    this.lastFrameAt = now;
    // The camp covers the diorama with a blurred panel, so one still frame behind it is enough.
    if (this.screen === 'camp' && !this.stage.needsRender) return;
    this.elapsed += dt;

    if (this.screen === 'title') this.setOrbit(TITLE_ORBIT);
    if (this.screen === 'battle' && !this.dialogueActive) this.panCamera(dt);
    this.effects.update(this.timeline.update(dt));
    this.stage.update(dt);
    this.world.update(this.elapsed, dt, this.stage.rig.yaw);
    this.overlays.update(this.elapsed);
    this.units.forEach((u) =>
      u.view.update(this.elapsed, {
        yaw: this.stage.rig.yaw,
        isActive: u === this.activeUnit,
        isIdle: !this.busy,
      })
    );
    this.stage.render();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__tactics = new SunkenCrownsGame();
});
