// Sunken Crowns — Open-World Sky-Archipelago Map, Living City Scenes, NPCs, Shops, Packs, Anvil, Quests & Save Manager

import {
  WORLD_CITIES,
  WORLD_SHOPS,
  QUESTS,
  ACHIEVEMENTS,
  REPUTATION_RANKS,
  getReputationRank,
} from './data/worldData.js';
import {
  TRIAD_CARDS,
  TRIAD_CARD_ORDER,
  TRIAD_CHALLENGERS,
  BOOSTER_PACKS,
  TRIAD_TOURNAMENTS,
} from './data/triad.js';
import { ITEMS, getItemTypeMeta, getUpgradedItemStats, getUpgradeCost } from './data/items.js';
import { HERO_DEFS, HERO_ORDER } from './data/roster.js';
import { CHAPTERS } from './data/chapters.js';
import { STORY_CUTSCENES, CUTSCENE_ORDER } from './data/cutscenes.js';
import { CityWalkEngine } from './cityWalkEngine.js';
import { sfx } from './sfx.js';
import { music } from './music.js';

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function formatStatsInline(stats = {}) {
  const order = [
    ['atk', 'ATK'], ['mag', 'MAG'], ['def', 'DEF'], ['res', 'RES'],
    ['maxHp', 'HP'], ['maxMp', 'MP'], ['spd', 'SPD'], ['mov', 'MOV'], ['crit', 'CRIT'],
  ];
  return order
    .filter(([k]) => stats[k])
    .map(([k, lbl]) => `<span class="stat-chip">+${stats[k]}${k === 'crit' ? '%' : ''} ${lbl}</span>`)
    .join('');
}

const CITY_BACKDROP_IMAGES = {
  banaue_aerie: './assets/city_banaue.jpg',
  port_solis: './assets/city_solis.jpg',
  watchtower_outpost: './assets/city_watchtower.jpg',
  observatory_quarter: './assets/city_observatory.jpg',
  mist_hollow: './assets/city_mist_hollow.jpg',
};

function getCityBackdropHTML(cityId) {
  const url = CITY_BACKDROP_IMAGES[cityId];
  return `<img src="${url}" alt="" class="city-art-bg" draggable="false" /><div class="city-art-vignette"></div>`;
}

export class WorldExplorerUI {
  constructor(ui) {
    this.ui = ui;
    this.game = ui.game;

    this.mode = 'city'; // 'city' | 'map' | 'triad_match' | 'party' | 'deck'
    this.selectedMapCityId = 'banaue_aerie';
    this.modal = null; // { kind: 'npc' | 'shop' | 'secret' | 'quests' | 'saves' | 'pack' | 'tournament', data }
    this.activeTournament = null; // { tournament, roundIdx }
    this.walkEngine = null;
  }

  destroyWalkEngine() {
    if (this.walkEngine) {
      this.walkEngine.destroy();
      this.walkEngine = null;
    }
  }

  getPortrait(spriteKey, mood = 'neutral') {
    return this.ui.getPortraitUrl(spriteKey, mood);
  }

  flushNotifications() {
    const notes = this.game.campaign.popNotifications();
    if (notes.length > 0) {
      // Show the most impactful notification cleanly via toast
      this.ui.showToast(notes.map((n) => n.text).join('  ·  '));
    }
  }

  // Launch directly into Open-World City Exploration!
  openWorld(initialMode = 'city') {
    this.ui.hideAllModals();
    this.ui.elTitle.classList.remove('show');
    this.ui.elHud.classList.remove('show');
    this.ui.elCamp.classList.add('show');
    this.mode = initialMode;
    this.modal = null;
    this.selectedMapCityId = this.game.campaign.world.currentCityId;
    this.render();
  }

  // Start a Triad match from an NPC or Tournament and return cleanly to the City/Tournament when done!
  launchTriadFromWorld(challengerId, tournamentCtx = null) {
    this.destroyWalkEngine();
    this.modal = null;
    this.activeTournament = tournamentCtx;
    this.mode = 'triad_match';
    music.playTheme('triad');
    this.ui.triad.onMatchExit = (outcome) => {
      if (this.activeTournament) {
        this.handleTournamentMatchEnd(outcome);
      } else {
        this.mode = 'city';
        this.flushNotifications();
        this.render();
      }
    };
    this.render();
    const host = document.getElementById('world-triad-host');
    if (host) {
      this.ui.triad.container = host;
      this.ui.triad.startMatch(challengerId, tournamentCtx ? tournamentCtx.tournament.rules : null);
    }
  }

  handleTournamentMatchEnd(outcome) {
    const tCtx = this.activeTournament;
    if (!tCtx) return;
    if (outcome === 'win') {
      tCtx.roundIdx += 1;
      if (tCtx.roundIdx >= tCtx.tournament.rounds.length) {
        // CHAMPION!!
        const prize = this.game.campaign.recordTournamentWin(tCtx.tournament.id);
        this.activeTournament = null;
        this.mode = 'city';
        sfx.victory();
        this.modal = {
          kind: 'pack',
          data: {
            title: `🏆 ${tCtx.tournament.name} Champion!`,
            subtitle: `Earned +${tCtx.tournament.prizeGold} G · +${tCtx.tournament.prizeRep} Rep · +${tCtx.tournament.prizeShards} Sky-Shards + Trophy Card & Collector Pack!`,
            results: [
              { cardId: tCtx.tournament.prizeCard, isNew: true },
              ...(prize?.packPulls || []).map((cid) => ({ cardId: cid, isNew: false })),
            ],
          },
        };
        this.flushNotifications();
        this.render();
      } else {
        // Advance to next bracket round!
        this.mode = 'city';
        this.modal = { kind: 'tournament', data: { tournamentId: tCtx.tournament.id } };
        this.render();
      }
    } else if (outcome === 'draw') {
      // Allow replaying same round on draw
      this.mode = 'city';
      this.modal = { kind: 'tournament', data: { tournamentId: tCtx.tournament.id } };
      this.ui.showToast('Draw! Replay this tournament round.');
      this.render();
    } else {
      // Eliminated cleanly
      this.activeTournament = null;
      this.mode = 'city';
      this.ui.showToast('Eliminated from the tournament! Upgrade your deck and try again.');
      this.render();
    }
  }

  // =========================================================================
  // MAIN SHELL RENDERER
  // =========================================================================
  render() {
    const camp = this.game.campaign;
    const city = camp.getCurrentCity();
    if (this.mode !== 'triad_match') {
      const theme = city.id === 'observatory_quarter' || city.id === 'mist_hollow' ? 'mystic' : 'town';
      music.playTheme(theme);
    }
    const { current: repRank, next: nextRank } = getReputationRank(camp.world.reputation);
    const activeMain = camp.world.activeQuests
      .map((id) => QUESTS[id])
      .find((q) => q && q.kind === 'main');
    const uniqueCards = camp.getUniqueTriadCardCount();

    // Update top Camp shell header readouts
    this.ui.elCampGold.textContent = `${camp.gold} G`;
    this.ui.elCampProgress.textContent = `${city.name} · ${repRank.title} (${camp.world.reputation} Rep) · 💎 ${camp.world.shards} Shards · 🃏 ${uniqueCards}/${TRIAD_CARD_ORDER.length}`;

    // Sync top navigation buttons inside Camp shell
    document.querySelectorAll('[data-camp-tab]').forEach((btn) => {
      const tab = btn.dataset.campTab;
      const isActive =
        (tab === 'city' && this.mode === 'city') ||
        (tab === 'map' && this.mode === 'map') ||
        (tab === 'party' && this.mode === 'party') ||
        (tab === 'deck' && (this.mode === 'deck' || this.mode === 'triad_match'));
      btn.classList.toggle('active', isActive);
    });

    const body = this.ui.elCampBody;
    this.destroyWalkEngine();
    if (this.mode === 'triad_match') {
      body.innerHTML = `<div id="world-triad-host"></div>`;
      return;
    }
    if (this.mode === 'party') {
      this.ui.renderCampParty();
      return;
    }
    if (this.mode === 'deck') {
      this.ui.triad.view = 'hall';
      this.ui.triad.hallTab = this.ui.triad.hallTab === 'challengers' ? 'deck' : this.ui.triad.hallTab;
      this.ui.triad.render(body);
      return;
    }

    const activeEvt = camp.getActiveWorldEvent();
    const utilityStrip = `
      <div class="world-hud-strip">
        <div class="wh-objective">
          <span class="wh-kicker">${activeMain ? 'MAIN QUEST' : 'FREE ROAM'}</span>
          <span class="wh-goal">${
            activeMain
              ? `<b>${esc(activeMain.title)}:</b> ${esc(activeMain.objectiveText)}`
              : `Explore all 5 islands, conquer Bounties & the Mythic Trial, collect all ${TRIAD_CARD_ORDER.length} cards & challenge The Sky-Queen!`
          }</span>
        </div>
        <div class="wh-actions">
          <button class="hud-pill-btn" id="btn-open-chronicle" title="Replay Illustrated Story Cutscenes">🎬 Story</button>
          <button class="hud-pill-btn" id="btn-open-quests">📜 Quests (${camp.world.activeQuests.length})</button>
          <button class="hud-pill-btn" id="btn-open-feats">🏆 Feats (${camp.world.achievements.length}/${ACHIEVEMENTS.length})</button>
          <button class="hud-pill-btn" id="btn-open-saves">💾 Save (Slot ${camp.activeSlot})</button>
        </div>
      </div>
    `;

    const mainContent =
      this.mode === 'map'
        ? this.buildOverworldMapHTML(activeEvt, repRank, nextRank)
        : this.buildCitySceneHTML(city, activeEvt);

    const modalHtml = this.modal ? this.buildModalHTML() : '';

    body.innerHTML = `
      <div class="world-explorer-wrap">
        ${utilityStrip}
        ${mainContent}
        ${modalHtml}
      </div>
    `;

    this.bindExplorerEvents();

    // Mount live 60 FPS Walkable HD-2D City Engine when in City mode!
    if (this.mode === 'city') {
      const cvs = document.getElementById('city-walk-canvas');
      if (cvs) {
        this.walkEngine = new CityWalkEngine({
          canvas: cvs,
          game: this.game,
          city,
          isPaused: () => !!this.modal || this.game.dialogueActive || this.mode !== 'city',
          onInteractSpot: (spot) => this.handleSpotInteraction(spot),
          onInteractSecret: (cid) => this.handleSecretDiscovery(cid),
          onOpenMap: () => {
            sfx.select();
            this.mode = 'map';
            this.selectedMapCityId = camp.world.currentCityId;
            this.render();
          },
        });
      }
    }
  }

  handleSpotInteraction(spot) {
    const camp = this.game.campaign;
    if (!spot) return;
    if (spot.isUnlocked && !spot.isUnlocked(camp)) {
      sfx.undo();
      this.ui.showToast(spot.lockText || 'This area is not yet accessible!');
      return;
    }
    sfx.select();
    if (spot.kind === 'npc') {
      this.modal = { kind: 'npc', data: { spot } };
      this.render();
    } else if (spot.kind === 'shop') {
      if (spot.questId) camp.acceptQuest(spot.questId);
      this.flushNotifications();
      this.modal = { kind: 'shop', data: { shopId: spot.shopId, tab: 'buy' } };
      this.render();
    } else if (spot.kind === 'battle') {
      this.destroyWalkEngine();
      const ch = camp.getChapter(spot.chapterId);
      this.ui.cutscene.playScreenTransition(`Marching to ${ch?.title || spot.name}`, () => {
        this.game.startChapter(spot.chapterId);
      });
    } else if (spot.kind === 'tournament') {
      this.modal = { kind: 'tournament', data: { tournamentId: spot.tournamentId } };
      this.render();
    }
  }

  handleSecretDiscovery(cityId) {
    const sec = this.game.campaign.discoverSecret(cityId);
    if (sec) {
      sfx.levelUp();
      this.modal = { kind: 'secret', data: { sec } };
      this.flushNotifications();
      this.render();
    }
  }

  // =========================================================================
  // INTERACTIVE WALKABLE HD-2D CITY SCENE VIEW
  // =========================================================================
  buildCitySceneHTML(city, activeEvt) {
    const camp = this.game.campaign;
    const isEvtHere = activeEvt && activeEvt.cityId === city.id;
    const sec = city.secretSpot;
    const secretFound = sec && camp.world.discoveredSecrets.includes(sec.id);

    return `
      <div class="city-scene-stage walkable-stage" style="background:${city.skyGradient};">
        <canvas id="city-walk-canvas" class="city-walk-canvas"></canvas>

        <div class="city-header-overlay">
          <div class="city-title-pill">
            <div class="ct-name">${esc(city.name)} <span class="ct-sub">· ${esc(city.subtitle)}</span></div>
            <div class="ct-rules">🃏 Regional Rules: <b>${esc(city.regionRules)}</b>${secretFound ? ' · ✦ Secret Found' : ' · ✦ 1 Hidden Secret Nearby'}</div>
          </div>
          <div class="city-header-right">
            ${
              isEvtHere
                ? `<div class="event-pill active-here">✦ EVENT HERE: ${esc(activeEvt.title)}</div>`
                : activeEvt
                ? `<button class="event-pill" id="btn-event-map">✦ Event: ${esc(activeEvt.title)} ▸</button>`
                : ''
            }
            <button class="btn-primary btn-sm" id="btn-goto-map">🗺 Sky World Map (M)</button>
          </div>
        </div>

        <div class="city-controls-bar">
          <span><b>WASD / Arrows</b> Run</span>
          <span><b>Shift</b> Sprint</span>
          <span><b>E / Space</b> Interact</span>
          <span><b>Click Ground / NPC</b> Walk &amp; Talk</span>
          <span><b>M</b> World Map</span>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // INTERACTIVE SKY-ARCHIPELAGO OVERWORLD MAP
  // =========================================================================
  buildOverworldMapHTML(activeEvt, repRank, nextRank) {
    const camp = this.game.campaign;
    const selCity = WORLD_CITIES.find((c) => c.id === this.selectedMapCityId) || camp.getCurrentCity();
    const selUnlocked = camp.isCityUnlocked(selCity.id);
    const isHere = camp.world.currentCityId === selCity.id;

    // Sky-lane wind routes SVG between islands
    const routes = [
      ['banaue_aerie', 'port_solis'],
      ['port_solis', 'watchtower_outpost'],
      ['watchtower_outpost', 'observatory_quarter'],
      ['port_solis', 'mist_hollow'],
      ['observatory_quarter', 'mist_hollow'],
    ];
    const linesSvg = routes
      .map(([aId, bId]) => {
        const a = WORLD_CITIES.find((c) => c.id === aId);
        const b = WORLD_CITIES.find((c) => c.id === bId);
        const bothOpen = camp.isCityUnlocked(aId) && camp.isCityUnlocked(bId);
        return `<line x1="${a.mapPos.x}%" y1="${a.mapPos.y}%" x2="${b.mapPos.x}%" y2="${b.mapPos.y}%"
          stroke="${bothOpen ? '#ffe38a' : 'rgba(255,255,255,0.22)'}"
          stroke-width="${bothOpen ? '3' : '2'}"
          stroke-dasharray="${bothOpen ? '8 6' : '4 8'}" />`;
      })
      .join('');

    const nodesHtml = WORLD_CITIES.map((c) => {
      const unlocked = camp.isCityUnlocked(c.id);
      const current = camp.world.currentCityId === c.id;
      const selected = selCity.id === c.id;
      const hasEvt = activeEvt && activeEvt.cityId === c.id;
      const unbeatenHere = TRIAD_CHALLENGERS.filter(
        (ch) => ch.cityId === c.id && !camp.triad.beatenChallengers.includes(ch.id)
      ).length;

      return `
        <button class="map-island-node ${unlocked ? 'unlocked' : 'locked'} ${current ? 'current' : ''} ${selected ? 'selected' : ''}"
          style="left:${c.mapPos.x}%; top:${c.mapPos.y}%;" data-map-city="${c.id}">
          ${hasEvt && unlocked ? `<span class="map-evt-ping">✦ EVENT</span>` : ''}
          <div class="island-orb">
            ${
              current
                ? `<img class="map-tala-pin" src="${this.getPortrait('tala')}" alt="You" />`
                : unlocked
                ? `<span class="island-icon">${c.isSecretCity ? '✨' : '🏝'}</span>`
                : `<span class="island-icon">☁</span>`
            }
          </div>
          <div class="island-caption">
            <strong>${unlocked ? esc(c.name) : c.isSecretCity ? '??? (Shrouded Isle)' : `🔒 ${esc(c.name)}`}</strong>
            ${unlocked ? `<span>${unbeatenHere > 0 ? `🃏 ${unbeatenHere} Duel${unbeatenHere > 1 ? 's' : ''}` : '✓ Cleared'}</span>` : ''}
          </div>
        </button>
      `;
    }).join('');

    const unbeatenList = TRIAD_CHALLENGERS.filter((ch) => ch.cityId === selCity.id);
    const beatenCount = unbeatenList.filter((ch) => camp.triad.beatenChallengers.includes(ch.id)).length;
    const secretFound = selCity.secretSpot && camp.world.discoveredSecrets.includes(selCity.secretSpot.id);

    return `
      <div class="overworld-layout">
        <div class="overworld-canvas">
          <img src="./assets/world_map_sky.jpg" alt="" class="world-map-art-bg" draggable="false" />
          <svg class="map-routes-svg" width="100%" height="100%">
            ${linesSvg}
          </svg>
          <div class="map-compass">N ✦</div>
          <div class="map-legend">Sky-Archipelago Overworld · Select an Island to Travel</div>
          ${nodesHtml}
        </div>

        <aside class="map-detail-panel">
          <div class="panel-heading">${selUnlocked ? 'Selected Island' : 'Locked Destination'}</div>
          <h2 class="md-title">${selUnlocked || !selCity.isSecretCity ? esc(selCity.name) : '??? Secret Floating Isle'}</h2>
          <div class="md-sub">${selUnlocked ? esc(selCity.subtitle) : 'Shrouded in Sky-Mist'}</div>
          <p class="md-desc">${
            selUnlocked
              ? esc(selCity.description)
              : `<b>How to Unlock:</b> ${esc(selCity.unlockHint)}`
          }</p>

          ${
            selUnlocked
              ? `
                <div class="md-stats">
                  <div><span>Regional Rules</span><b>${esc(selCity.regionRules)}</b></div>
                  <div><span>Triad Opponents</span><b>${beatenCount} / ${unbeatenList.length} Defeated</b></div>
                  <div><span>Hidden Secret</span><b>${secretFound ? '✦ Discovered' : '❓ Unexplored'}</b></div>
                </div>
                <div class="md-actions">
                  ${
                    isHere
                      ? `<button class="btn-primary" id="btn-enter-current-city">🏘 Enter ${esc(selCity.name)}</button>`
                      : `<button class="btn-primary" data-travel-to="${selCity.id}">⛵ Fly to ${esc(selCity.name)}</button>`
                  }
                </div>
              `
              : `<div class="empty-note">Complete quests, win Triad matches, or hunt down secret charts to open this sky-route!</div>`
          }

          <div class="rep-card">
            <div class="panel-heading" style="margin-bottom:4px;">Reputation · ${esc(repRank.title)}</div>
            <div class="rep-perk">${esc(repRank.perk)}</div>
            <div class="rep-meter">
              <div class="exp-track" style="flex:1;"><div class="exp-fill" style="width:${
                nextRank ? Math.min(100, Math.round(((camp.world.reputation - repRank.minRep) / (nextRank.minRep - repRank.minRep)) * 100)) : 100
              }%"></div></div>
              <span class="exp-label">${camp.world.reputation}${nextRank ? ` / ${nextRank.minRep}` : ' MAX'}</span>
            </div>
          </div>
        </aside>
      </div>
    `;
  }

  // =========================================================================
  // INTERACTIVE MODALS (NPC · SHOPS + PACKS + ANVIL · SECRETS · QUESTS · SAVES)
  // =========================================================================
  buildModalHTML() {
    const { kind, data } = this.modal;
    let inner = '';

    if (kind === 'npc') inner = this.buildNpcModalInner(data.spot);
    else if (kind === 'shop') inner = this.buildShopModalInner(data.shopId, data.tab || 'buy');
    else if (kind === 'secret') inner = this.buildSecretModalInner(data.sec);
    else if (kind === 'pack') inner = this.buildPackRevealInner(data);
    else if (kind === 'tournament') inner = this.buildTournamentModalInner(data.tournamentId);
    else if (kind === 'quests') inner = this.buildQuestsModalInner(data.tab || 'quests');
    else if (kind === 'saves') inner = this.buildSavesModalInner();
    else if (kind === 'chronicle') inner = this.buildChronicleModalInner();

    return `
      <div class="world-modal-backdrop" id="world-modal-backdrop">
        <div class="world-modal-box kind-${kind}">
          <button class="modal-close-x" id="btn-close-world-modal" title="Close">✕</button>
          ${inner}
        </div>
      </div>
    `;
  }

  buildNpcModalInner(spot) {
    const camp = this.game.campaign;
    const ch = spot.challengerId ? TRIAD_CHALLENGERS.find((c) => c.id === spot.challengerId) : null;
    const duelUnlocked = ch && (!spot.challengerRequires || spot.challengerRequires(camp));
    const beaten = ch && camp.triad.beatenChallengers.includes(ch.id);
    const canRecruit =
      spot.recruitHeroId &&
      !camp.unlockedHeroes.includes(spot.recruitHeroId) &&
      (!spot.recruitRequires || spot.recruitRequires(camp));
    const recruitLocked =
      spot.recruitHeroId &&
      !camp.unlockedHeroes.includes(spot.recruitHeroId) &&
      spot.recruitRequires &&
      !spot.recruitRequires(camp);
    const quest = spot.questId ? QUESTS[spot.questId] : null;
    const canAcceptQuest =
      quest && !camp.world.activeQuests.includes(quest.id) && !camp.world.completedQuests.includes(quest.id);

    const duelPreview = ch
      ? `
        <div class="npc-duel-box">
          <div class="ndb-top">
            <strong>🃏 Aerie Triad Challenge · ${'★'.repeat(ch.difficulty)}${'☆'.repeat(4 - ch.difficulty)}</strong>
            <span class="ndb-rules">${esc(ch.rulesLabel)}</span>
          </div>
          <div class="ndb-rewards">
            ${
              beaten
                ? `<span class="gold-pill">🪙 ${ch.repeatWinGold} G + Pick 1 Card</span>`
                : `<span class="gold-pill">🪙 ${ch.firstWinGold} G · +${ch.firstWinRep} Rep</span>
                   ${ch.firstWinItem ? `<span class="loot-pill rarity-rare">🎁 ${esc(ITEMS[ch.firstWinItem]?.name)}</span>` : ''}`
            }
          </div>
          <div class="chip-row" style="margin-top:6px;">
            ${ch.deck
              .map((cid) => {
                const owned = camp.triad.ownedCards[cid] > 0;
                return `<span class="chall-card-chip ${owned ? 'owned' : 'new'}">${owned ? '' : '✦ '}${esc(TRIAD_CARDS[cid]?.name)}</span>`;
              })
              .join('')}
          </div>
        </div>
      `
      : '';

    const npcMood = beaten ? 'happy' : spot.recruitHeroId && canRecruit ? 'happy' : 'neutral';
    return `
      <div class="npc-dialog-head">
        <img class="npc-dialog-portrait" src="${this.getPortrait(spot.spriteKey, npcMood)}" alt="${esc(spot.name)}" />
        <div>
          <div class="modal-kicker">${esc(spot.role)}</div>
          <h2 class="npc-dialog-name">${esc(spot.name)}</h2>
        </div>
      </div>
      <p class="npc-dialog-line">${esc(spot.getDialogue(camp))}</p>
      ${duelPreview}
      <div class="npc-dialog-actions">
        ${
          canRecruit
            ? `<button class="btn-primary" data-recruit-hero="${spot.recruitHeroId}">⚔ Invite ${esc(HERO_DEFS[spot.recruitHeroId]?.name)} to Company</button>`
            : recruitLocked
            ? `<button class="btn-ghost" disabled>🔒 ${esc(spot.recruitLockText || 'Complete challenge to recruit')}</button>`
            : ''
        }
        ${
          canAcceptQuest
            ? `<button class="btn-secondary" data-accept-quest="${quest.id}">📜 Accept Quest: ${esc(quest.title)}</button>`
            : ''
        }
        ${
          ch
            ? duelUnlocked
              ? `<button class="btn-primary" data-duel-npc="${ch.id}">🃏 Challenge to Aerie Triad</button>`
              : `<button class="btn-ghost" disabled>🔒 ${esc(spot.challengerLockText || 'Locked')}</button>`
            : ''
        }
      </div>
    `;
  }

  buildShopModalInner(shopId, tab) {
    const camp = this.game.campaign;
    const shop = WORLD_SHOPS[shopId];
    if (!shop) return '';
    const rep = camp.world.reputation;

    const tabsHtml = shop.hasUpgradeAnvil
      ? `
        <div class="shop-modal-tabs">
          <button class="filter-pill ${tab === 'buy' ? 'active' : ''}" data-shop-tab="buy">🛒 Merchant Goods</button>
          <button class="filter-pill ${tab === 'anvil' ? 'active' : ''}" data-shop-tab="anvil">⚒ Upgrade Anvil (💎 ${camp.world.shards} Shards)</button>
        </div>
      `
      : '';

    let contentHtml = '';
    if (tab === 'anvil' && shop.hasUpgradeAnvil) {
      contentHtml = this.buildAnvilHTML();
    } else {
      const blocks = [];

      // Special Secret Key Item (e.g., Mist-Hollow Chart!)
      if (shop.specialKeyItem) {
        const ki = shop.specialKeyItem;
        const owned = camp.world.keyItems.includes(ki.id);
        blocks.push(`
          <div class="shop-section-title">🗝 Rare Secret Chart</div>
          <div class="shop-row-card secret-row">
            <div class="sr-main">
              <div class="sr-title">${esc(ki.name)}</div>
              <div class="sr-desc">${esc(ki.desc)}</div>
            </div>
            ${
              owned
                ? `<span class="badge badge-clear">✓ Owned</span>`
                : `<button class="btn-primary btn-sm" data-buy-key="${shop.id}" ${camp.gold >= ki.price ? '' : 'disabled'}>🪙 ${ki.price} G · Buy</button>`
            }
          </div>
        `);
      }

      // Booster Packs!
      if (shop.packs?.length) {
        const packCards = shop.packs
          .map(({ id, minRep }) => {
            const p = BOOSTER_PACKS[id];
            const unlocked = rep >= minRep;
            return `
              <div class="shop-row-card rarity-${p.rarity} ${unlocked ? '' : 'locked-row'}">
                <div class="sr-main">
                  <div class="sr-title">🎴 ${esc(p.name)} <span class="rarity-tag rarity-${p.rarity}">${p.count} Cards</span></div>
                  <div class="sr-desc">${unlocked ? esc(p.desc) : `🔒 Requires ${minRep} Reputation`}</div>
                </div>
                <button class="btn-primary btn-sm" data-buy-pack="${p.id}" ${unlocked && camp.gold >= p.price ? '' : 'disabled'}>
                  🪙 ${p.price} G · Open Pack
                </button>
              </div>
            `;
          })
          .join('');
        blocks.push(`<div class="shop-section-title">🎴 Triple Triad Booster Packs</div><div class="shop-rows">${packCards}</div>`);
      }

      // Single Cards!
      if (shop.cards?.length) {
        const cardRows = shop.cards
          .map(({ id, minRep }) => {
            const c = TRIAD_CARDS[id];
            const unlocked = rep >= minRep;
            const owned = camp.triad.ownedCards[id] || 0;
            const uniqueOwned = !!c.unique && owned >= 1;
            const [t, r, b, l] = c.ranks.map((v) => (v >= 10 ? 'A' : v));
            return `
              <div class="shop-row-card ${unlocked ? '' : 'locked-row'}">
                <div class="sr-main">
                  <div class="sr-title">🃏 ${esc(c.name)} ${c.unique ? `<span class="badge badge-open">★ UNIQUE</span>` : ''} <span class="muted">Lv.${c.level} · [${t}/${r}/${b}/${l}]</span></div>
                  <div class="sr-desc">${unlocked ? `${esc(c.flavor)} · ${uniqueOwned ? '1 of 1 Owned' : `Owned: ${owned}`}` : `🔒 Requires ${minRep} Reputation`}</div>
                </div>
                ${
                  uniqueOwned
                    ? `<span class="badge badge-clear">✓ Unique Owned</span>`
                    : `<button class="btn-buy" data-buy-card="${c.id}" ${unlocked && camp.gold >= c.price ? '' : 'disabled'}>
                        🪙 ${c.price} G · Buy
                      </button>`
                }
              </div>
            `;
          })
          .join('');
        blocks.push(`<div class="shop-section-title">🃏 Single Triad Cards</div><div class="shop-rows">${cardRows}</div>`);
      }

      // Equipment & Relics (with Clear Weapon/Armor Type Pills + Live Upgrade Advice!)
      if (shop.items?.length) {
        const itemRows = shop.items
          .map(({ id, minRep }) => {
            const it = ITEMS[id];
            const unlocked = rep >= minRep;
            const typeMeta = getItemTypeMeta(it);
            const advice = camp.getItemUpgradeAdvice(id);
            const whoNames =
              advice.allEligible.length === HERO_ORDER.length
                ? 'All Heroes'
                : advice.allEligible.map((hid) => HERO_DEFS[hid]?.name).join(', ');
            const bestUpg = advice.upgradedFor[0];
            return `
              <div class="shop-row-card rarity-${it.rarity} ${unlocked ? '' : 'locked-row'}">
                <div class="sr-main">
                  <div class="sr-title">
                    <span>${esc(it.name)}</span>
                    <span class="type-pill ${it.slot === 'armor' ? `type-armor-${it.itemType}` : it.slot === 'weapon' ? 'type-weapon' : 'type-acc'}">${typeMeta.icon} ${esc(typeMeta.label)}</span>
                    ${unlocked && bestUpg ? `<span class="upgrade-tag">▲ Upgrade for ${esc(bestUpg.name)}</span>` : ''}
                  </div>
                  <div class="sr-desc">${unlocked ? `${esc(it.desc)} · <b>Usable by:</b> ${esc(whoNames)}` : `🔒 Requires ${minRep} Reputation`}</div>
                  ${unlocked ? `<div class="chip-row" style="margin-top:4px;">${formatStatsInline(it.stats)}</div>` : ''}
                </div>
                <div class="shop-buy-col">
                  <button class="btn-buy" data-buy-item="${it.id}" ${unlocked && camp.gold >= it.price ? '' : 'disabled'}>
                    🪙 ${it.price} G · Buy
                  </button>
                  ${
                    unlocked && bestUpg
                      ? `<button class="btn-mini" data-buy-equip="${it.id}" data-equip-hero="${bestUpg.heroId}" ${camp.gold >= it.price ? '' : 'disabled'}>Buy &amp; Equip</button>`
                      : ''
                  }
                </div>
              </div>
            `;
          })
          .join('');
        blocks.push(`<div class="shop-section-title">⚔ Equipment &amp; Relics</div><div class="shop-rows">${itemRows}</div>`);
      }

      contentHtml = `<div class="shop-scroll">${blocks.join('')}</div>`;
    }

    return `
      <div class="npc-dialog-head">
        <img class="npc-dialog-portrait" src="${this.getPortrait(shop.spriteKey)}" alt="${esc(shop.keeper)}" />
        <div style="flex:1;">
          <div class="modal-kicker">${esc(shop.kindLabel)} · ${esc(shop.keeper)}</div>
          <h2 class="npc-dialog-name">${esc(shop.name)}</h2>
        </div>
        <div class="gold-readout">🪙 ${camp.gold} G</div>
      </div>
      <p class="npc-dialog-line" style="margin-bottom:10px;">${esc(shop.greeting)}</p>
      ${tabsHtml}
      ${contentHtml}
    `;
  }

  buildAnvilHTML() {
    const camp = this.game.campaign;
    // Collect all unique upgradeable weapons & armor currently equipped on unlocked heroes or in inventory
    const ownedGearIds = new Set();
    for (const hid of camp.unlockedHeroes) {
      const eq = camp.heroes[hid]?.equip || {};
      if (eq.weapon) ownedGearIds.add(eq.weapon);
      if (eq.armor) ownedGearIds.add(eq.armor);
    }
    for (const id of camp.inventory) {
      const it = ITEMS[id];
      if (it && (it.slot === 'weapon' || it.slot === 'armor')) ownedGearIds.add(id);
    }

    const rows = Array.from(ownedGearIds)
      .map((id) => {
        const it = ITEMS[id];
        const lvl = camp.getItemUpgradeLevel(id);
        const curStats = getUpgradedItemStats(id, lvl);
        const nextStats = lvl < 3 ? getUpgradedItemStats(id, lvl + 1) : null;
        const cost = getUpgradeCost(lvl);
        const canAfford = lvl < 3 && camp.gold >= cost.gold && camp.world.shards >= cost.shards;
        return `
          <div class="shop-row-card">
            <div class="sr-main">
              <div class="sr-title">${esc(it.name)} ${lvl > 0 ? `<span class="badge badge-open">+${lvl}</span>` : ''}</div>
              <div class="chip-row" style="margin-top:4px;">${formatStatsInline(curStats)}</div>
              ${
                nextStats
                  ? `<div class="sr-desc" style="margin-top:4px; color:#96f7c2;">Next (+${lvl + 1}): ${Object.entries(nextStats)
                      .map(([k, v]) => `+${v} ${k.toUpperCase()}`)
                      .join(' · ')}</div>`
                  : `<div class="sr-desc" style="color:var(--gold-bright);">★ Masterwork Maximum (+3)</div>`
              }
            </div>
            ${
              lvl < 3
                ? `<button class="btn-primary btn-sm" data-upgrade-item="${id}" ${canAfford ? '' : 'disabled'}>
                    ⚒ ${cost.gold} G · 💎 ${cost.shards}
                  </button>`
                : `<span class="badge badge-clear">MAX</span>`
            }
          </div>
        `;
      })
      .join('');

    return `
      <div class="shop-section-title">⚒ Reinforce Weapons &amp; Armor (Sky-Shards: 💎 ${camp.world.shards})</div>
      <div class="shop-scroll"><div class="shop-rows">${rows}</div></div>
    `;
  }

  buildChronicleModalInner() {
    const camp = this.game.campaign;
    const cards = CUTSCENE_ORDER.map((id) => {
      const cs = STORY_CUTSCENES[id];
      const unlocked = !cs.unlockCheck || cs.unlockCheck(camp);
      return `
        <div class="chronicle-card ${unlocked ? 'unlocked' : 'locked'}">
          <div class="cc-thumb">
            <img class="cc-img ${unlocked ? '' : 'is-locked'}" src="${cs.cgUrl}" alt="${esc(cs.title)}" loading="eager" />
            ${unlocked ? '' : `<div class="cc-locked-ph">🔒 Advance Story to Unlock</div>`}
            <span class="cc-badge">${esc(cs.chapterCode)}</span>
          </div>
          <div class="cc-body">
            <div class="cc-meta">
              <strong>${esc(cs.title)}</strong>
              <span>${esc(cs.subtitle)}</span>
            </div>
            ${
              unlocked
                ? `<button class="btn-primary btn-sm" data-play-cutscene="${id}">▶ Watch</button>`
                : `<button class="btn-ghost btn-sm" disabled>Locked</button>`
            }
          </div>
        </div>
      `;
    }).join('');
    return `
      <div class="modal-kicker">🎬 STORY CHRONICLE &amp; EVENT GALLERY</div>
      <h2 class="npc-dialog-name" style="margin:4px 0 12px;">Illustrated Story Cutscenes</h2>
      <div class="shop-scroll"><div class="chronicle-grid">${cards}</div></div>
    `;
  }

  buildSecretModalInner(sec) {
    const r = sec.rewards || {};
    return `
      <div class="secret-discovery-box">
        <div class="modal-kicker">✦ HIDDEN DISCOVERY ✦</div>
        <h2 class="res-title">${esc(sec.discoveryTitle)}</h2>
        <p class="npc-dialog-line">${esc(sec.discoveryText)}</p>
        <div class="tr-claimed-summary">
          ${r.gold ? `<span class="gold-pill">🪙 +${r.gold} G</span>` : ''}
          ${r.shards ? `<span class="loot-pill rarity-rare">💎 +${r.shards} Sky-Shard${r.shards > 1 ? 's' : ''}</span>` : ''}
          ${r.rep ? `<span class="loot-pill">★ +${r.rep} Reputation</span>` : ''}
          ${r.card ? `<span class="loot-pill rarity-epic">🃏 Card: ${esc(TRIAD_CARDS[r.card]?.name)}</span>` : ''}
          ${r.unlockCardMod ? `<span class="loot-pill rarity-epic">✦ FF8 Card-Mod Forge Unlocked!</span>` : ''}
        </div>
        <button class="btn-primary" id="btn-secret-ok">✦ Awesome!</button>
      </div>
    `;
  }

  buildPackRevealInner(data) {
    const cardsHtml = (data.results || [])
      .map(({ cardId, isNew }) =>
        this.ui.triad.renderCardHTML(cardId, {
          owner: 'player',
          flipped: true,
          badgeText: isNew ? 'NEW!' : 'DUP',
        })
      )
      .join('');

    return `
      <div class="secret-discovery-box">
        <div class="modal-kicker">🎴 BOOSTER PACK OPENED 🎴</div>
        <h2 class="res-title">${esc(data.title || data.pack?.name || 'Cards Acquired!')}</h2>
        ${data.subtitle ? `<p class="muted" style="margin-bottom:14px;">${esc(data.subtitle)}</p>` : ''}
        <div class="pack-reveal-row">${cardsHtml}</div>
        <div class="res-actions" style="margin-top:18px;">
          <button class="btn-primary" id="btn-pack-ok">Collect Cards</button>
        </div>
      </div>
    `;
  }

  buildTournamentModalInner(tournamentId) {
    const camp = this.game.campaign;
    const t = TRIAD_TOURNAMENTS.find((x) => x.id === tournamentId);
    if (!t) return '';
    const repOk = camp.world.reputation >= t.minRep;
    const active = this.activeTournament && this.activeTournament.tournament.id === t.id;
    const roundIdx = active ? this.activeTournament.roundIdx : 0;

    const roundsHtml = t.rounds
      .map((cid, idx) => {
        const opp = TRIAD_CHALLENGERS.find((c) => c.id === cid);
        const stateCls = active && idx < roundIdx ? 'done' : active && idx === roundIdx ? 'current' : '';
        return `
          <div class="tourney-round ${stateCls}">
            <span class="tr-num">Round ${idx + 1}</span>
            <img src="${this.getPortrait(opp?.spriteKey)}" alt="${esc(opp?.name)}" />
            <div>
              <strong>${esc(opp?.name)}</strong>
              <span>${'★'.repeat(opp?.difficulty || 1)}</span>
            </div>
            <span class="tr-status">${active && idx < roundIdx ? '✓ Won' : active && idx === roundIdx ? 'NEXT' : ''}</span>
          </div>
        `;
      })
      .join('');

    return `
      <div class="secret-discovery-box">
        <div class="modal-kicker">🏆 3-ROUND KNOCKOUT TOURNAMENT 🏆</div>
        <h2 class="res-title">${esc(t.name)}</h2>
        <p class="muted" style="margin:6px 0 12px;">${esc(t.desc)} (Rules: <b>${esc(t.rulesLabel)}</b>)</p>
        <div class="tourney-bracket">${roundsHtml}</div>
        <div class="tr-claimed-summary" style="margin-top:12px;">
          <span class="gold-pill">🏆 Prize: ${t.prizeGold} G</span>
          <span class="loot-pill rarity-rare">💎 +${t.prizeShards} Shards</span>
          <span class="loot-pill rarity-epic">🃏 ${esc(TRIAD_CARDS[t.prizeCard]?.name)} + Booster Pack</span>
        </div>
        <div class="res-actions">
          ${
            active
              ? `<button class="btn-primary" data-play-tourney-round="${t.id}">⚔ Play Round ${roundIdx + 1} vs. ${esc(TRIAD_CHALLENGERS.find((c) => c.id === t.rounds[roundIdx])?.name)}</button>`
              : repOk
              ? `<button class="btn-primary" data-enter-tourney="${t.id}" ${camp.gold >= t.entryFee ? '' : 'disabled'}>🏆 Enter Tournament (🪙 ${t.entryFee} G)</button>`
              : `<button class="btn-ghost" disabled>🔒 Requires ${t.minRep} Reputation (Current: ${camp.world.reputation})</button>`
          }
        </div>
      </div>
    `;
  }

  buildQuestsModalInner(tab) {
    const camp = this.game.campaign;
    let body = '';
    if (tab === 'quests') {
      const activeList = camp.world.activeQuests
        .map((qid) => {
          const q = QUESTS[qid];
          if (!q) return '';
          return `
            <div class="quest-row active">
              <div class="qr-top">
                <span class="badge ${q.kind === 'main' ? 'badge-open' : 'badge-clear'}">${q.kind === 'main' ? 'MAIN' : 'SIDE'}</span>
                <strong>${esc(q.title)}</strong>
              </div>
              <p class="qr-summary">${esc(q.summary)}</p>
              <div class="qr-obj">▸ Objective: <b>${esc(q.objectiveText)}</b></div>
            </div>
          `;
        })
        .join('');

      const doneList = camp.world.completedQuests
        .map((qid) => {
          const q = QUESTS[qid];
          if (!q) return '';
          return `<div class="quest-row done"><span>✓ ${esc(q.title)}</span><span class="muted">${q.kind.toUpperCase()}</span></div>`;
        })
        .join('');

      body = `
        <div class="shop-section-title">Active Quests (${camp.world.activeQuests.length})</div>
        <div class="shop-scroll">
          ${activeList || '<div class="empty-note">Explore cities and talk to NPCs to discover new quests!</div>'}
          ${doneList ? `<div class="shop-section-title" style="margin-top:14px;">Completed (${camp.world.completedQuests.length})</div>${doneList}` : ''}
        </div>
      `;
    } else {
      const achRows = ACHIEVEMENTS.map((a) => {
        const done = camp.world.achievements.includes(a.id);
        return `
          <div class="ach-row ${done ? 'done' : ''}">
            <div class="ach-icon">${done ? '🏆' : '🔒'}</div>
            <div class="sr-main">
              <div class="sr-title">${esc(a.name)}</div>
              <div class="sr-desc">${esc(a.desc)}</div>
            </div>
            <span class="gold-pill">${esc(a.rewardText)}</span>
          </div>
        `;
      }).join('');
      const ranksHtml = REPUTATION_RANKS.map((r) => {
        const reached = camp.world.reputation >= r.minRep;
        return `<span class="chall-card-chip ${reached ? 'new' : ''}">${reached ? '★ ' : ''}${r.title} (${r.minRep})</span>`;
      }).join('');
      body = `
        <div class="chip-row" style="margin-bottom:10px;">${ranksHtml}</div>
        <div class="shop-scroll"><div class="shop-rows">${achRows}</div></div>
      `;
    }

    return `
      <div class="modal-kicker">JOURNAL &amp; MILESTONES</div>
      <h2 class="npc-dialog-name" style="margin-bottom:10px;">Sky-Archipelago Log</h2>
      <div class="shop-modal-tabs">
        <button class="filter-pill ${tab === 'quests' ? 'active' : ''}" data-log-tab="quests">📜 Quests</button>
        <button class="filter-pill ${tab === 'feats' ? 'active' : ''}" data-log-tab="feats">🏆 Achievements (${camp.world.achievements.length}/${ACHIEVEMENTS.length})</button>
      </div>
      ${body}
    `;
  }

  buildSavesModalInner() {
    const camp = this.game.campaign;
    const slots = camp.getSaveSlotsSummary();
    const rows = slots
      .map((s) => {
        const timeStr = s.savedAt ? new Date(s.savedAt).toLocaleString() : '';
        return `
          <div class="save-slot-row ${s.slot === camp.activeSlot ? 'active-slot' : ''}">
            <div class="sr-main">
              <div class="sr-title">
                Slot ${s.slot} ${s.slot === camp.activeSlot ? '<span class="badge badge-open">Active</span>' : ''}
              </div>
              ${
                s.exists
                  ? `<div class="sr-desc"><b>${esc(s.cityName)}</b> · ${esc(s.repTitle)} · 🪙 ${s.gold} G · 🃏 ${s.cardsCount}/${TRIAD_CARD_ORDER.length} Cards · ${s.heroesCount} Heroes</div>
                     <div class="muted" style="font-size:10.5px;">Saved ${esc(timeStr)}</div>`
                  : `<div class="sr-desc muted">Empty Save Slot</div>`
              }
            </div>
            <div class="save-slot-btns">
              <button class="btn-primary btn-sm" data-save-slot="${s.slot}">💾 Save</button>
              ${s.exists ? `<button class="btn-secondary btn-sm" data-load-slot="${s.slot}">📂 Load</button>` : ''}
              ${s.exists ? `<button class="btn-ghost btn-sm" data-del-slot="${s.slot}">🗑</button>` : ''}
            </div>
          </div>
        `;
      })
      .join('');

    return `
      <div class="modal-kicker">3-SLOT CAMPAIGN SAVE SYSTEM</div>
      <h2 class="npc-dialog-name" style="margin-bottom:10px;">Save &amp; Load Journal</h2>
      <p class="muted" style="font-size:12.5px; margin:0 0 12px;">Your progress auto-saves to your active slot after every battle, Triad match, quest, and purchase. You can also create manual backups across 3 slots anytime!</p>
      <div class="shop-rows">${rows}</div>
    `;
  }

  // =========================================================================
  // EVENT BINDING
  // =========================================================================
  bindExplorerEvents() {
    const body = this.ui.elCampBody;
    const camp = this.game.campaign;
    const city = camp.getCurrentCity();
    if (this.mode !== 'triad_match') {
      const theme = city.id === 'observatory_quarter' || city.id === 'mist_hollow' ? 'mystic' : 'town';
      music.playTheme(theme);
    }

    // Top bar utility buttons
    body.querySelector('#btn-open-quests')?.addEventListener('click', () => {
      sfx.select();
      this.modal = { kind: 'quests', data: { tab: 'quests' } };
      this.render();
    });
    body.querySelector('#btn-open-feats')?.addEventListener('click', () => {
      sfx.select();
      this.modal = { kind: 'quests', data: { tab: 'feats' } };
      this.render();
    });
    body.querySelector('#btn-open-saves')?.addEventListener('click', () => {
      sfx.select();
      this.modal = { kind: 'saves', data: {} };
      this.render();
    });

    // City -> World Map & Event shortcut
    body.querySelector('#btn-goto-map')?.addEventListener('click', () => {
      sfx.select();
      this.mode = 'map';
      this.selectedMapCityId = camp.world.currentCityId;
      this.render();
    });
    body.querySelector('#btn-event-map')?.addEventListener('click', () => {
      sfx.select();
      this.mode = 'map';
      this.selectedMapCityId = camp.getActiveWorldEvent()?.cityId || camp.world.currentCityId;
      this.render();
    });

    // Interactive City Landmarks / NPCs / Shops / Battles / Tournaments
    body.querySelectorAll('[data-spot-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const spot = city.spots.find((s) => s.id === btn.dataset.spotId);
        if (!spot) return;
        if (spot.isUnlocked && !spot.isUnlocked(camp)) {
          sfx.undo();
          this.ui.showToast(spot.lockText || 'This area is not yet accessible!');
          return;
        }
        sfx.select();
        if (spot.kind === 'npc') {
          this.modal = { kind: 'npc', data: { spot } };
          this.render();
        } else if (spot.kind === 'shop') {
          if (spot.questId) camp.acceptQuest(spot.questId);
          this.flushNotifications();
          this.modal = { kind: 'shop', data: { shopId: spot.shopId, tab: 'buy' } };
          this.render();
        } else if (spot.kind === 'battle') {
          this.destroyWalkEngine();
          const ch = camp.getChapter(spot.chapterId);
          this.ui.cutscene.playScreenTransition(`Marching to ${ch?.title || spot.name}`, () => {
            this.game.startChapter(spot.chapterId);
          });
        } else if (spot.kind === 'tournament') {
          this.modal = { kind: 'tournament', data: { tournamentId: spot.tournamentId } };
          this.render();
        }
      });
    });

    // Hidden Secret Discovery Sparkle!
    body.querySelector('[data-discover-secret]')?.addEventListener('click', (e) => {
      const cid = e.currentTarget.dataset.discoverSecret;
      const sec = camp.discoverSecret(cid);
      if (sec) {
        sfx.levelUp();
        this.modal = { kind: 'secret', data: { sec } };
        this.flushNotifications();
        this.render();
      }
    });

    body.querySelector('#btn-open-chronicle')?.addEventListener('click', () => {
      sfx.select();
      this.modal = { kind: 'chronicle', data: {} };
      this.render();
    });
    body.querySelectorAll('[data-play-cutscene]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.playCutscene;
        sfx.select();
        this.modal = null;
        this.render();
        await this.ui.cutscene.playCutscene(id);
        this.render();
      });
    });

    // World Map Node selection & Flying!
    body.querySelectorAll('[data-map-city]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        this.selectedMapCityId = btn.dataset.mapCity;
        this.render();
      });
    });
    body.querySelector('[data-travel-to]')?.addEventListener('click', (e) => {
      const targetId = e.currentTarget.dataset.travelTo;
      if (camp.travelToCity(targetId)) {
        sfx.hawk();
        const dest = camp.getCurrentCity();
        this.ui.cutscene.playScreenTransition(`Sailing to ${dest.name}`, () => {
          this.mode = 'city';
          this.ui.showToast(`⛵ Arrived at ${dest.name}!`);
          this.flushNotifications();
          this.render();
        });
      }
    });
    body.querySelector('#btn-enter-current-city')?.addEventListener('click', () => {
      sfx.select();
      this.mode = 'city';
      this.render();
    });

    // Modal close handlers
    body.querySelector('#btn-close-world-modal')?.addEventListener('click', () => {
      sfx.select();
      this.modal = null;
      this.render();
    });
    body.querySelector('#world-modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'world-modal-backdrop') {
        sfx.select();
        this.modal = null;
        this.render();
      }
    });
    body.querySelector('#btn-secret-ok')?.addEventListener('click', () => {
      sfx.select();
      this.modal = null;
      this.render();
    });
    body.querySelector('#btn-pack-ok')?.addEventListener('click', () => {
      sfx.select();
      this.modal = null;
      this.render();
    });

    // NPC Actions
    body.querySelector('[data-recruit-hero]')?.addEventListener('click', (e) => {
      const hid = e.currentTarget.dataset.recruitHero;
      if (camp.recruitHero(hid)) {
        sfx.levelUp();
        this.flushNotifications();
        this.render();
      }
    });
    body.querySelector('[data-accept-quest]')?.addEventListener('click', (e) => {
      const qid = e.currentTarget.dataset.acceptQuest;
      if (camp.acceptQuest(qid)) {
        sfx.select();
        this.flushNotifications();
        this.render();
      }
    });
    body.querySelector('[data-duel-npc]')?.addEventListener('click', (e) => {
      const chId = e.currentTarget.dataset.duelNpc;
      sfx.cardPick();
      this.launchTriadFromWorld(chId, null);
    });

    // Shop tabs & purchases
    body.querySelectorAll('[data-shop-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        this.modal.data.tab = btn.dataset.shopTab;
        this.render();
      });
    });
    body.querySelectorAll('[data-buy-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.buyItem;
        if (camp.buyItem(id)) {
          sfx.buy();
          this.ui.showToast(`Purchased ${ITEMS[id].name}! Equip it in Party & Gear.`);
          this.render();
        }
      });
    });
    body.querySelectorAll('[data-buy-equip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.buyEquip;
        const heroId = btn.dataset.equipHero;
        if (camp.buyItem(id)) {
          const invIdx = camp.inventory.lastIndexOf(id);
          if (invIdx >= 0) camp.equipItem(heroId, invIdx);
          sfx.levelUp();
          this.ui.showToast(`⚔ Bought & Equipped ${ITEMS[id].name} on ${HERO_DEFS[heroId]?.name}!`);
          this.render();
        }
      });
    });
    body.querySelectorAll('[data-buy-card]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.buyCard;
        const res = camp.buyCard(id);
        if (res) {
          sfx.buy();
          this.ui.showToast(`Acquired ${res.card.name}${res.isNew ? ' (NEW!)' : ''}!`);
          this.flushNotifications();
          this.render();
        }
      });
    });
    body.querySelectorAll('[data-buy-pack]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const packId = btn.dataset.buyPack;
        const res = camp.buyBoosterPack(packId);
        if (res) {
          sfx.cardCombo();
          this.modal = { kind: 'pack', data: res };
          this.flushNotifications();
          this.render();
        }
      });
    });
    body.querySelector('[data-buy-key]')?.addEventListener('click', (e) => {
      const shop = WORLD_SHOPS[e.currentTarget.dataset.buyKey];
      if (shop?.specialKeyItem && camp.buyKeyItem(shop.specialKeyItem)) {
        sfx.levelUp();
        this.flushNotifications();
        this.render();
      }
    });
    body.querySelectorAll('[data-upgrade-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.upgradeItem;
        const nextLvl = camp.upgradeItem(id);
        if (nextLvl) {
          sfx.levelUp();
          this.ui.showToast(`⚒ Forged ${ITEMS[id].name} +${nextLvl}!`);
          this.flushNotifications();
          this.render();
        }
      });
    });

    // Tournament controls
    body.querySelector('[data-enter-tourney]')?.addEventListener('click', (e) => {
      const tid = e.currentTarget.dataset.enterTourney;
      const t = TRIAD_TOURNAMENTS.find((x) => x.id === tid);
      if (!t || camp.gold < t.entryFee) return;
      camp.gold -= t.entryFee;
      camp.save();
      sfx.cardPick();
      const ctx = { tournament: t, roundIdx: 0 };
      this.launchTriadFromWorld(t.rounds[0], ctx);
    });
    body.querySelector('[data-play-tourney-round]')?.addEventListener('click', () => {
      if (!this.activeTournament) return;
      const t = this.activeTournament.tournament;
      const oppId = t.rounds[this.activeTournament.roundIdx];
      sfx.cardPick();
      this.launchTriadFromWorld(oppId, this.activeTournament);
    });

    // Quests / Achievements tabs
    body.querySelectorAll('[data-log-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        this.modal.data.tab = btn.dataset.logTab;
        this.render();
      });
    });

    // 3-Slot Save Manager!
    body.querySelectorAll('[data-save-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = Number(btn.dataset.saveSlot);
        if (camp.save(slot)) {
          sfx.buy();
          this.ui.showToast(`💾 Saved campaign to Slot ${slot}!`);
          this.render();
        }
      });
    });
    body.querySelectorAll('[data-load-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = Number(btn.dataset.loadSlot);
        if (camp.load(slot)) {
          sfx.select();
          this.modal = null;
          this.mode = 'city';
          this.ui.showToast(`📂 Loaded Save Slot ${slot}!`);
          this.render();
        }
      });
    });
    body.querySelectorAll('[data-del-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = Number(btn.dataset.delSlot);
        camp.deleteSlot(slot);
        sfx.undo();
        this.ui.showToast(`Deleted Save Slot ${slot}.`);
        this.render();
      });
    });
  }
}
