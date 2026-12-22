import { HERO_DEFS, HERO_ORDER, SKILLS } from './data/roster.js';
import {
  ITEMS,
  WEAPON_TYPES,
  ARMOR_TYPES,
  getItemTypeMeta,
  getUpgradedItemStats,
  scoreItemForHero,
} from './data/items.js';
import { CHAPTERS, getNextStoryChapter } from './data/chapters.js';
import { CONTRACTS } from './data/contracts.js';
import { TRIAD_CARDS, TRIAD_CARD_ORDER } from './data/triad.js';
import { WORLD_CITIES } from './data/worldData.js';
import { TriadController } from './triadUI.js';
import { WorldExplorerUI } from './worldExplorerUI.js';
import { BATTLE_SPEEDS, settings } from './settings.js';
import { music } from './music.js';
import { sfx } from './sfx.js';

const STAT_META = [
  ['maxHp', 'HP'],
  ['maxMp', 'MP'],
  ['atk', 'ATK'],
  ['mag', 'MAG'],
  ['def', 'DEF'],
  ['res', 'RES'],
  ['spd', 'SPD'],
  ['mov', 'MOV'],
  ['jmp', 'JMP'],
  ['crit', 'CRIT'],
];

const CONTENT_COUNTS = {
  islands: WORLD_CITIES.length,
  battles: CHAPTERS.length + CONTRACTS.length,
  cards: TRIAD_CARD_ORDER.length,
};

const MAX_TOASTS = 4;

const KEY_HELP = [
  ['In battle', [
    ['WASD', 'Slide the view, like the arrow keys'],
    ['Q / E', 'Turn the view; the mouse wheel zooms'],
    ['C', 'Centre on the hero whose turn it is'],
    ['T', 'Show every tile your foes can strike'],
    ['F', 'Change the battle speed'],
    ['1 – 4', 'Move, strike and use skills'],
    ['Space', 'Wait, or go on with a conversation'],
    ['Z', 'Take back a move, like a right-click'],
  ]],
  ['In the cities', [
    ['WASD', 'Walk, like the arrow keys or a click'],
    ['Shift', 'Run'],
    ['E', 'Talk, enter and inspect'],
    ['M', 'Open the sky map'],
  ]],
];

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function formatStatChips(stats = {}) {
  const order = [
    ['atk', 'ATK'],
    ['mag', 'MAG'],
    ['def', 'DEF'],
    ['res', 'RES'],
    ['maxHp', 'HP'],
    ['maxMp', 'MP'],
    ['spd', 'SPD'],
    ['mov', 'MOV'],
    ['jmp', 'JMP'],
    ['crit', 'CRIT'],
  ];
  return order
    .filter(([k]) => stats[k])
    .map(([k, label]) => {
      const v = stats[k];
      const suffix = k === 'crit' ? '%' : '';
      return `<span class="stat-chip">${v > 0 ? '+' : ''}${v}${suffix} ${label}</span>`;
    })
    .join('');
}

/** One line about a save slot; `save` comes from campaign.getSaveSlotsSummary(). */
function describeSave({ cityName, repTitle, cardsCount, gold, loadable = true }) {
  if (!loadable) return `${cityName} · ${repTitle}`;
  return `${cityName} · ${repTitle} · 🃏 ${cardsCount}/${TRIAD_CARD_ORDER.length} · ${gold} G`;
}

export class GameUI {
  constructor(game) {
    this.game = game;

    // Party & Gear state
    this.selectedHeroId = 'tala';
    this.selectedEquipSlot = 'all'; // 'all' | 'weapon' | 'armor' | 'accessory'

    // Dialogue state
    this.dialogueLines = [];
    this.dialogueIndex = 0;
    this.dialogueCallback = null;
    this.typingTimer = null;
    this.typingFullText = '';
    this.typingCharIdx = 0;

    this.recruitCallback = null;

    this.cacheEls();
    this.triad = new TriadController(this);
    this.worldUI = new WorldExplorerUI(this);
    this.bindStaticEvents();
  }

  cacheEls() {
    this.elTitle = document.getElementById('screen-title');
    this.elBtnNew = document.getElementById('btn-new-campaign');
    this.elBtnContinue = document.getElementById('btn-continue-campaign');
    this.elContinueMeta = document.getElementById('continue-meta');
    this.elBtnChooseSave = document.getElementById('btn-choose-save');

    this.elCamp = document.getElementById('screen-camp');
    this.elCampGold = document.getElementById('camp-gold');
    this.elCampProgress = document.getElementById('camp-progress');
    this.elCampBody = document.getElementById('camp-body');

    this.elHud = document.getElementById('battle-hud');
    this.elChapterBadge = document.getElementById('hud-chapter-badge');
    this.elObjective = document.getElementById('hud-objective');
    this.elTurnStrip = document.getElementById('turn-strip');
    this.elTerrainBadge = document.getElementById('terrain-badge');
    this.elUnitCard = document.getElementById('unit-card');
    this.elCommandDock = document.getElementById('command-dock');
    this.elSkillInfo = document.getElementById('skill-info-bar');
    this.elActionRow = document.getElementById('action-buttons');
    this.elForecast = document.getElementById('forecast-tip');

    this.elLabDrawer = document.getElementById('lab-drawer');
    this.elBtnLab = document.getElementById('btn-lab-toggle');
    this.elBtnStyleQuick = document.getElementById('btn-style-quick');
    this.elBtnDanger = document.getElementById('btn-danger');
    this.elBtnSpeed = document.getElementById('btn-speed');
    this.elTiltOverlay = document.getElementById('tilt-shift');

    this.elDialogue = document.getElementById('story-dialogue');
    this.elDlgPortrait = document.getElementById('dlg-portrait');
    this.elDlgSpeaker = document.getElementById('dlg-speaker');
    this.elDlgTitle = document.getElementById('dlg-title');
    this.elDlgCounter = document.getElementById('dlg-counter');
    this.elDlgText = document.getElementById('dlg-text');
    this.elDlgNext = document.getElementById('btn-dlg-next');
    this.elDlgSkip = document.getElementById('btn-dlg-skip');

    this.elRecruitModal = document.getElementById('recruit-modal');
    this.elRecruitList = document.getElementById('recruit-list');
    this.elRecruitContinue = document.getElementById('btn-recruit-continue');

    this.elResultModal = document.getElementById('result-modal');
    this.elResultBox = document.getElementById('result-box');

    this.elToast = document.getElementById('toast');
  }

  getPortraitUrl(spriteKey) {
    return this.game.spriteBank?.[spriteKey]?.portraitUrl || '';
  }

  // =========================================================================
  // TOASTS, DIALOGS & MODAL PANELS
  // =========================================================================
  /** Shows a short message. Messages stack, and a longer one stays longer. */
  showToast(message) {
    for (const note of [...this.elToast.children]) {
      if (note.textContent === message) note.remove();
    }
    const note = document.createElement('div');
    note.className = 'toast-note';
    note.textContent = message;
    this.elToast.append(note);
    if (this.elToast.children.length > MAX_TOASTS) this.elToast.firstElementChild.remove();
    setTimeout(() => {
      note.classList.add('leaving');
      setTimeout(() => note.remove(), 200);
    }, Math.min(7000, 1700 + message.length * 45));
  }

  /**
   * Opens a modal <dialog> and resolves with the value of the button that closed it, or '' after Escape or a press
   * outside. The browser keeps focus inside and gives it back afterwards.
   */
  openDialog(className, html) {
    const dialog = document.createElement('dialog');
    dialog.className = `game-dialog ${className}`;
    dialog.innerHTML = `<form method="dialog">${html}</form>`;
    dialog.setAttribute('aria-label', dialog.querySelector('h2').textContent);
    dialog.addEventListener('pointerdown', (e) => {
      if (e.target === dialog) dialog.close();
    });
    document.body.append(dialog);
    sfx.open();
    dialog.showModal();
    return new Promise((resolve) => {
      dialog.addEventListener('close', () => {
        setTimeout(() => dialog.remove(), 200); // after the closing transition
        resolve(dialog.returnValue);
      });
    });
  }

  /** Asks a yes/no question in the game's own dialog. Resolves to true only when the player confirms. */
  async confirm({ title, text, confirmLabel = 'Yes', cancelLabel = 'Cancel' }) {
    const answer = await this.openDialog(
      'confirm-dialog',
      `<h2>${esc(title)}</h2>
      <p>${esc(text)}</p>
      <div class="dialog-actions">
        <button class="btn-ghost" value="cancel">${esc(cancelLabel)}</button>
        <button class="btn-primary" value="confirm">${esc(confirmLabel)}</button>
      </div>`
    );
    if (answer === 'confirm') sfx.select();
    else sfx.close();
    return answer === 'confirm';
  }

  /** Shows a modal panel of the page. The screens behind it become inert, so focus cannot leave it. */
  openPanel(panel) {
    panel.classList.add('show');
    this.setScreensInert(true);
    panel.querySelector('.btn-primary').focus();
  }

  closePanel(panel) {
    panel.classList.remove('show');
    this.setScreensInert(false);
  }

  setScreensInert(inert) {
    for (const screen of [this.elTitle, this.elCamp, this.elHud]) screen.inert = inert;
  }

  // =========================================================================
  // AUDIO BUTTONS & SETTINGS
  // =========================================================================
  /** Every [data-audio-toggle="music" | "mute"] button, on any screen, shows and switches the shared settings. */
  bindAudioButtons() {
    const buttons = [...document.querySelectorAll('[data-audio-toggle]')];
    const sync = () => {
      const sound = !settings.get('muted');
      const isOn = { mute: sound, music: sound && settings.get('music') };
      for (const btn of buttons) {
        const kind = btn.dataset.audioToggle;
        btn.setAttribute('aria-pressed', isOn[kind]);
        btn.title = `${kind === 'music' ? 'Music' : 'Sound'} is ${isOn[kind] ? 'on' : 'off'}`;
      }
    };
    for (const btn of buttons) {
      btn.addEventListener('click', () => {
        if (btn.dataset.audioToggle === 'mute') {
          settings.toggle('muted');
        } else if (settings.get('muted')) {
          // Asking for music while everything is silent means: let me hear it.
          settings.set('music', true);
          settings.set('muted', false);
        } else {
          settings.toggle('music');
        }
        sfx.select();
      });
    }
    settings.onChange(sync);
    sync();
  }

  async openSettings() {
    const switchRow = (key, label, checked) => `
      <label class="set-row">
        <span>${label}</span>
        <input type="checkbox" role="switch" data-setting="${key}" ${checked ? 'checked' : ''} />
      </label>`;
    const volumeRow = (key, label) => {
      const percent = Math.round(settings.get(key) * 100);
      return `
        <label class="set-row">
          <span>${label}</span>
          <input type="range" min="0" max="100" step="5" value="${percent}" data-setting="${key}" />
          <output>${percent}%</output>
        </label>`;
    };
    const speedPills = BATTLE_SPEEDS.map(
      (speed) => `
        <label class="set-pill">
          <input type="radio" name="battle-speed" value="${speed}" data-setting="battleSpeed"
            ${settings.get('battleSpeed') === speed ? 'checked' : ''} />
          <span>${speed}×</span>
        </label>`
    ).join('');
    const keyList = ([place, keys]) => `
      <section>
        <h3>${place}</h3>
        <dl>${keys.map(([key, what]) => `<dt>${key}</dt><dd>${what}</dd>`).join('')}</dl>
      </section>`;

    const closed = this.openDialog(
      'settings-dialog',
      `<h2>Settings</h2>
      <div class="set-columns">
        <section>
          <h3>Sound</h3>
          ${switchRow('muted', 'Sound', !settings.get('muted'))}
          ${switchRow('music', 'Music', settings.get('music'))}
          ${volumeRow('musicVolume', 'Music volume')}
          ${volumeRow('sfxVolume', 'Effects volume')}
        </section>
        <section>
          <h3>Battle</h3>
          <div class="set-row" role="radiogroup" aria-label="Battle speed">
            <span>Battle speed</span>
            <span class="set-pills">${speedPills}</span>
          </div>
          ${switchRow('screenShake', 'Screen shake', settings.get('screenShake'))}
        </section>
      </div>
      <div class="set-columns set-keys">${KEY_HELP.map(keyList).join('')}</div>
      <div class="dialog-actions">
        <button class="btn-primary" value="done">Done</button>
      </div>`
    );
    const dialog = document.querySelector('.settings-dialog[open]');
    dialog.addEventListener('input', ({ target }) => {
      const key = target.dataset.setting;
      if (target.type === 'range') {
        settings.set(key, Number(target.value) / 100);
        target.nextElementSibling.textContent = `${target.value}%`;
      } else if (target.type === 'radio') {
        settings.set(key, Number(target.value));
      } else {
        // The switch reads "Sound", the setting is `muted`.
        settings.set(key, key === 'muted' ? !target.checked : target.checked);
      }
    });
    dialog.addEventListener('change', () => sfx.select()); // also lets the player hear the chosen volume
    await closed;
    sfx.close();
  }

  bindStaticEvents() {
    this.bindAudioButtons();
    document.querySelectorAll('[data-open-settings]').forEach((btn) => {
      btn.addEventListener('click', () => this.openSettings());
    });

    document.querySelectorAll('[data-count]').forEach((el) => {
      el.textContent = CONTENT_COUNTS[el.dataset.count];
    });
    this.elBtnNew.addEventListener('click', async () => {
      sfx.select();
      const slot = await this.findSlotForNewGame();
      if (slot) this.game.startNewCampaign(slot);
    });
    this.elBtnContinue.addEventListener('click', () => {
      sfx.select();
      this.game.continueCampaign();
    });
    this.elBtnChooseSave.addEventListener('click', () => this.openAnotherSave());
    // Camp / World Explorer top tab navigation
    document.querySelectorAll('[data-camp-tab]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        sfx.select();
        if (!(await this.triad.confirmLeave())) return;
        this.triad.leaveMatch();
        this.worldUI.destroyWalkEngine();
        const tab = btn.dataset.campTab;
        this.worldUI.modal = null;
        this.worldUI.mode = tab;
        this.worldUI.render();
      });
    });

    document.getElementById('btn-camp-title')?.addEventListener('click', async () => {
      sfx.select();
      if (!(await this.triad.confirmLeave())) return;
      this.triad.leaveMatch();
      this.worldUI.destroyWalkEngine();
      this.showTitle();
    });

    // Battle top controls
    document.getElementById('btn-camp')?.addEventListener('click', () => {
      sfx.select();
      this.game.openCamp();
    });
    document.getElementById('btn-rot-l')?.addEventListener('click', () => this.game.rotateCamera(-1));
    document.getElementById('btn-rot-r')?.addEventListener('click', () => this.game.rotateCamera(1));
    document.getElementById('btn-reset')?.addEventListener('click', () => {
      sfx.select();
      this.game.restartEncounter();
    });

    this.elBtnDanger?.addEventListener('click', () => this.game.toggleDangerZone());
    this.elBtnSpeed?.addEventListener('click', () => this.game.toggleBattleSpeed());

    // In a battle Space means Wait, so a clicked button must not keep the focus (captured: before it opens a dialog)…
    this.elHud.addEventListener('click', (e) => {
      if (e.detail > 0) document.activeElement.blur();
    }, true);
    // …while on a button that was reached with Tab, Space presses that button.
    this.elHud.addEventListener('keydown', (e) => {
      if (e.key === ' ') e.stopPropagation();
    });
    this.elResultModal.addEventListener('keydown', (e) => e.stopPropagation());

    // Quick Art Style cycle
    this.elBtnStyleQuick?.addEventListener('click', () => {
      const order = ['hybrid', 'uo', 'pixel'];
      const next = order[(order.indexOf(this.game.styleConfig.artMode) + 1) % order.length];
      this.game.applyArtMode(next);
    });

    // Art Style Lab drawer
    this.elBtnLab?.addEventListener('click', () => {
      sfx.select();
      this.toggleLab(!this.elLabDrawer.classList.contains('open'));
    });

    document.querySelectorAll('[data-art]').forEach((btn) => {
      btn.addEventListener('click', () => this.game.applyArtMode(btn.dataset.art));
    });

    document.querySelectorAll('[data-light]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        this.game.applyLighting(btn.dataset.light);
      });
    });

    document.querySelectorAll('[data-scale]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        const scale = parseFloat(btn.dataset.scale);
        this.game.applySpriteScale(scale);
        document.querySelectorAll('[data-scale]').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
      });
    });

    document.getElementById('chk-ink')?.addEventListener('change', (e) => {
      this.game.styleConfig.inkOutlines = e.target.checked;
      const isUO = this.game.styleConfig.artMode === 'uo';
      this.game.inkPass.inkStrength = e.target.checked ? (isUO ? 0.65 : 0.72) : 0.0;
    });

    document.getElementById('chk-tiltshift')?.addEventListener('change', (e) => {
      this.game.styleConfig.tiltShift = e.target.checked;
      const isUO = this.game.styleConfig.artMode === 'uo';
      this.game.inkPass.tiltShift = e.target.checked ? (isUO ? 0.45 : 1.0) : 0.0;
      if (this.elTiltOverlay) this.elTiltOverlay.style.opacity = e.target.checked ? '1' : '0';
    });

    document.getElementById('chk-atmo')?.addEventListener('change', (e) => {
      this.game.styleConfig.atmosphere = e.target.checked;
      if (this.game.world) {
        this.game.world.cloudGroup.visible = e.target.checked;
        this.game.world.sunbeams.visible = e.target.checked;
        this.game.world.dustGroup.visible = e.target.checked;
      }
    });

    document.getElementById('chk-gridglow')?.addEventListener('change', (e) => {
      this.game.styleConfig.gridOpacity = e.target.checked ? 0.9 : 0.35;
      this.game.renderOverlays();
    });

    // Dialogue controls
    this.elDlgNext?.addEventListener('click', () => this.advanceDialogue());
    this.elDlgSkip?.addEventListener('click', () => this.skipDialogue());
    this.elDialogue?.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      this.advanceDialogue();
    });

    this.elRecruitContinue.addEventListener('click', () => {
      sfx.select();
      this.closePanel(this.elRecruitModal);
      this.elHud.classList.remove('cutscene-mode');
      const cb = this.recruitCallback;
      this.recruitCallback = null;
      cb?.();
    });
  }

  toggleLab(open) {
    this.elLabDrawer.classList.toggle('open', open);
    this.elBtnLab.classList.toggle('active', open);
  }

  // =========================================================================
  // START-UP (the screen itself lives in index.html, because it has to work without any module)
  // =========================================================================
  /** `ratio` runs from 0 to 1 while the sprites are prepared; 1 opens the title menu. */
  setBootProgress(ratio) {
    window.bootScreen.progress(ratio);
  }

  showBootError(error) {
    window.bootScreen.fail(error);
  }

  // =========================================================================
  // SCREEN TRANSITIONS
  // =========================================================================
  /** Closes whatever lies over the screens. A conversation that was running ends here without its follow-up. */
  hideAllModals() {
    this.stopTyping();
    this.dialogueCallback = null;
    this.recruitCallback = null;
    this.elDialogue.classList.remove('show', 'rival');
    this.elHud.classList.remove('cutscene-mode');
    this.closePanel(this.elRecruitModal);
    this.closePanel(this.elResultModal);
    this.toggleLab(false);
    this.hideForecast();
  }

  showTitle() {
    this.hideAllModals();
    this.game.screen = 'title';
    this.game.dialogueActive = false;
    this.elCamp.classList.remove('show');
    this.elHud.classList.remove('show');
    this.elTitle.classList.add('show');
    music.play('title');
    this.renderTitleMenu();
  }

  renderTitleMenu() {
    const saves = this.getLoadableSaves();
    const latest = saves.find((save) => save.slot === this.game.campaign.getMostRecentSlot());
    // Whoever has an adventure to go on with finds that button first.
    const [first, second] = latest ? [this.elBtnContinue, this.elBtnNew] : [this.elBtnNew, this.elBtnContinue];
    first.className = 'btn-primary';
    second.className = 'btn-secondary';
    first.after(second);
    this.elBtnContinue.disabled = !latest;
    this.elContinueMeta.textContent = latest
      ? `Slot ${latest.slot} · ${describeSave(latest)}`
      : 'No saved adventure yet';
    this.elBtnChooseSave.hidden = saves.length < 2;
  }

  getLoadableSaves() {
    return this.game.campaign.getSaveSlotsSummary().filter(({ exists, loadable = true }) => exists && loadable);
  }

  /** The first free slot. When all are taken, the player decides which adventure makes room, and says so twice. */
  async findSlotForNewGame() {
    const slots = this.game.campaign.getSaveSlotsSummary();
    const free = slots.find((save) => !save.exists);
    if (free) return free.slot;
    const slot = await this.pickSlot({
      title: 'Every save slot is taken',
      text: 'Which adventure should make room for a new one?',
      saves: slots,
    });
    if (!slot) return null;
    const isSure = await this.confirm({
      title: `Write over Slot ${slot}?`,
      text: `${describeSave(slots.find((save) => save.slot === slot))}. This adventure will be gone for good.`,
      confirmLabel: 'Write Over',
      cancelLabel: 'Keep It',
    });
    return isSure ? slot : null;
  }

  async openAnotherSave() {
    const slot = await this.pickSlot({
      title: 'Which adventure calls?',
      text: 'The sky-islands remember every one of them.',
      saves: this.getLoadableSaves(),
    });
    if (!slot) return;
    if (this.game.campaign.load(slot)) this.game.openCamp();
    else this.showToast(`Slot ${slot} could not be opened.`);
  }

  /** Resolves to the number of the chosen save slot, or to null. */
  async pickSlot({ title, text, saves }) {
    const slotButton = (save) => `
      <button class="slot-card" value="${save.slot}">
        <strong>Slot ${save.slot}</strong>
        <span>${esc(describeSave(save))}</span>
        ${save.savedAt ? `<small>Saved ${new Date(save.savedAt).toLocaleString()}</small>` : ''}
      </button>`;
    const answer = await this.openDialog(
      'slot-dialog',
      `<h2>${esc(title)}</h2>
      <p>${esc(text)}</p>
      <div class="slot-list">${saves.map(slotButton).join('')}</div>
      <div class="dialog-actions"><button class="btn-ghost" value="">Back</button></div>`
    );
    if (answer) sfx.select();
    else sfx.close();
    return Number(answer) || null;
  }

  showCamp(initialMode = 'city') {
    this.worldUI.openWorld(initialMode);
  }

  showBattleHUD(chapter) {
    this.worldUI?.destroyWalkEngine();
    this.hideAllModals();
    this.elTitle.classList.remove('show');
    this.elCamp.classList.remove('show');
    this.elHud.classList.add('show');

    this.elChapterBadge.textContent = `${chapter.code} · ${chapter.title}`;
    this.elObjective.textContent = chapter.objective;
    this.elTerrainBadge.innerHTML = `<span class="tb-loc">Hover a tile to inspect terrain</span>`;
    this.updateBattleHUD();
  }

  // =========================================================================
  // PARTY & GEAR
  // =========================================================================
  renderCampParty() {
    const camp = this.game.campaign;
    if (!camp.unlockedHeroes.includes(this.selectedHeroId)) {
      this.selectedHeroId = camp.unlockedHeroes[0] || 'tala';
    }
    const selId = this.selectedHeroId;
    const def = HERO_DEFS[selId];
    const prog = camp.heroes[selId];
    const { base, bonus, triadBonus, total } = camp.getHeroComputedStats(selId);
    const triadBonusChips = formatStatChips(triadBonus);

    // 1. Left Column: Full 6-Hero Roster with Locked Progressive Cards
    const rosterHtml = HERO_ORDER.map((hid) => {
      const h = HERO_DEFS[hid];
      const isUnlocked = camp.unlockedHeroes.includes(hid);
      const hp = camp.heroes[hid];
      const url = this.getPortraitUrl(h.spriteKey);
      if (!isUnlocked) {
        return `
          <div class="roster-card locked">
            <div class="roster-avatar locked-avatar">?</div>
            <div class="roster-info">
              <div class="roster-name">Unrecruited Ally</div>
              <div class="roster-sub">${hid === 'kaelen' ? 'Meet in Banaue Aerie' : `Joins in Chapter ${h.unlockChapter}`}</div>
            </div>
          </div>
        `;
      }
      return `
        <button class="roster-card ${hid === selId ? 'selected' : ''}" data-select-hero="${hid}">
          <img class="roster-avatar" src="${url}" alt="${esc(h.name)}" />
          <div class="roster-info">
            <div class="roster-name">${esc(h.name)}</div>
            <div class="roster-sub">${esc(h.role)} · Lv.${hp.level}</div>
          </div>
          <span class="roster-exp-tag">${hp.exp}%</span>
        </button>
      `;
    }).join('');

    // Hero Proficiencies Strip (Clear Weapon Types & Cloth/Leather/Mail/Plate Armor Types!)
    const wepProfHtml = (def.weaponTypes || [])
      .map((wt) => {
        const m = WEAPON_TYPES[wt];
        return m ? `<span class="type-pill type-weapon">${m.icon} ${esc(m.label)}</span>` : '';
      })
      .join('');
    const armProfHtml = (def.armorTypes || [])
      .map((at) => {
        const m = ARMOR_TYPES[at];
        return m ? `<span class="type-pill type-armor-${at}">${m.icon} ${esc(m.label)}</span>` : '';
      })
      .join('');

    // 2. Center Column: Dossier, Stats & Signature Skills
    const statsHtml = STAT_META.map(([key, label]) => {
      const bVal = bonus[key] || 0;
      const suffix = key === 'crit' ? '%' : '';
      return `
        <div class="stat-box" data-stat-box="${key}">
          <span class="stat-k">${label}</span>
          <span class="stat-v">
            ${total[key]}${suffix}
            ${bVal > 0 ? `<em class="stat-plus">+${bVal}</em>` : ''}
          </span>
          <span class="stat-preview" data-stat-delta="${key}"></span>
        </div>
      `;
    }).join('');

    const skillsHtml = [def.basicSkill, ...def.skills]
      .map((skId) => {
        const sk = SKILLS[skId];
        if (!sk) return '';
        const rangeTxt = sk.minRange === sk.maxRange ? `Rng ${sk.maxRange}` : `Rng ${sk.minRange}–${sk.maxRange}`;
        return `
          <div class="dossier-skill">
            <div class="ds-top">
              <strong>${esc(sk.name)}</strong>
              <span class="ds-meta">${sk.mpCost > 0 ? `${sk.mpCost} MP` : 'Basic'} · ${rangeTxt}${sk.aoe ? ' · Cross AoE' : ''}</span>
            </div>
            <div class="ds-desc">${esc(sk.desc)}</div>
          </div>
        `;
      })
      .join('');

    // 3. Right Column: Clickable 3-Slot Equipment + Clear Type-Tagged Filtered Locker!
    const slots = [
      ['weapon', '⚔ Weapon'],
      ['armor', '🛡 Armor'],
      ['accessory', '💍 Accessory'],
    ];

    const equipSlotsHtml = slots
      .map(([slotKey, slotLabel]) => {
        const itemId = prog.equip[slotKey];
        const item = itemId ? ITEMS[itemId] : null;
        const upgLvl = itemId ? camp.getItemUpgradeLevel(itemId) : 0;
        const effStats = itemId ? getUpgradedItemStats(itemId, upgLvl) : {};
        const typeMeta = item ? getItemTypeMeta(item) : null;
        const isSlotSelected = this.selectedEquipSlot === slotKey;
        const countForSlot = camp.inventory.filter(
          (id) => ITEMS[id]?.slot === slotKey && camp.canEquip(selId, id)
        ).length;

        return `
          <div class="equip-slot interactive-slot ${item ? `rarity-${item.rarity}` : 'empty'} ${isSlotSelected ? 'slot-focused' : ''}" data-focus-slot="${slotKey}">
            <div class="es-head">
              <span class="es-label">${slotLabel} ${countForSlot > 0 ? `<em class="slot-avail-count">(${countForSlot} in pack)</em>` : ''}</span>
              ${
                item && slotKey !== 'weapon'
                  ? `<button class="btn-mini" data-unequip="${slotKey}">Unequip</button>`
                  : ''
              }
            </div>
            ${
              item
                ? `
                  <div class="es-name">
                    <span>${esc(item.name)}${upgLvl > 0 ? ` <span class="badge badge-open">+${upgLvl}</span>` : ''}</span>
                    <span class="type-pill ${item.slot === 'armor' ? `type-armor-${item.itemType}` : 'type-weapon'}">${typeMeta.icon} ${esc(typeMeta.label)}</span>
                  </div>
                  <div class="es-stats">${formatStatChips(effStats)}</div>
                `
                : `<div class="es-empty">Empty — click to filter pack for ${slotLabel}</div>`
            }
          </div>
        `;
      })
      .join('');

    const allCompatInv = camp.inventory
      .map((itemId, invIdx) => ({ itemId, invIdx, item: ITEMS[itemId] }))
      .filter((entry) => entry.item && camp.canEquip(selId, entry.itemId));

    const filteredInv =
      this.selectedEquipSlot === 'all'
        ? allCompatInv
        : allCompatInv.filter((e) => e.item.slot === this.selectedEquipSlot);

    const otherHeroGearCount = camp.inventory.length - allCompatInv.length;

    const invHtml =
      filteredInv.length === 0
        ? `<div class="empty-note">No ${this.selectedEquipSlot === 'all' ? 'compatible' : this.selectedEquipSlot} gear for ${esc(def.name)} in your pack.${
            otherHeroGearCount > 0 ? ` (${otherHeroGearCount} item${otherHeroGearCount > 1 ? 's' : ''} in pack belong to other weapon/armor classes.)` : ' Visit city Smithies or Specialty Shops to buy upgrades!'
          }</div>`
        : filteredInv
            .map(({ item, invIdx }) => {
              const currentId = prog.equip[item.slot];
              const curStats = currentId ? getUpgradedItemStats(currentId, camp.getItemUpgradeLevel(currentId)) : {};
              const newUpg = camp.getItemUpgradeLevel(item.id);
              const newStats = getUpgradedItemStats(item.id, newUpg);
              const curScore = currentId ? scoreItemForHero(currentId, def, camp.getItemUpgradeLevel(currentId)) : -1;
              const newScore = scoreItemForHero(item.id, def, newUpg);
              const isUpgrade = newScore > curScore + 0.5;
              const typeMeta = getItemTypeMeta(item);

              const keys = new Set([...Object.keys(newStats), ...Object.keys(curStats)]);
              const diffObj = {};
              const diffChips = Array.from(keys)
                .map((k) => {
                  const delta = (newStats[k] || 0) - (curStats[k] || 0);
                  if (!delta) return '';
                  diffObj[k] = delta;
                  const label = STAT_META.find(([mk]) => mk === k)?.[1] || k.toUpperCase();
                  const suffix = k === 'crit' ? '%' : '';
                  const cls = delta > 0 ? 'diff-up' : 'diff-down';
                  return `<span class="diff-chip ${cls}">${delta > 0 ? '+' : ''}${delta}${suffix} ${label}</span>`;
                })
                .filter(Boolean)
                .join('');

              return `
                <div class="inv-item rarity-${item.rarity} ${isUpgrade ? 'is-upgrade' : ''}" data-preview-diff='${esc(JSON.stringify(diffObj))}'>
                  <div class="inv-main">
                    <div class="inv-title">
                      <span>${esc(item.name)}${newUpg > 0 ? ` +${newUpg}` : ''}</span>
                      <span class="type-pill ${item.slot === 'armor' ? `type-armor-${item.itemType}` : 'type-weapon'}">${typeMeta.icon} ${esc(typeMeta.label)}</span>
                      ${isUpgrade ? `<span class="upgrade-tag">▲ UPGRADE</span>` : ''}
                    </div>
                    <div class="inv-diff">${diffChips || '<span class="muted">Same stats as equipped</span>'}</div>
                  </div>
                  <button class="btn-equip" data-equip-idx="${invIdx}">Equip</button>
                </div>
              `;
            })
            .join('');

    this.elCampBody.innerHTML = `
      <div class="party-layout">
        <aside class="party-roster-col">
          <div class="panel-heading">Company Roster</div>
          <div class="roster-list">${rosterHtml}</div>
        </aside>

        <section class="party-dossier-col">
          <div class="dossier-hero-head">
            <img class="dossier-portrait" src="${this.getPortraitUrl(def.spriteKey)}" alt="${esc(def.name)}" />
            <div class="dossier-title-block">
              <div class="dossier-kicker">${esc(def.title)}</div>
              <h2 class="dossier-name">${esc(def.name)}</h2>
              <div class="dossier-lvl-row">
                <span class="lvl-pill">Level ${prog.level}</span>
                <div class="exp-track"><div class="exp-fill" style="width:${prog.exp}%"></div></div>
                <span class="exp-label">${prog.exp} / 100 EXP</span>
              </div>
            </div>
          </div>
          <div class="prof-bar">
            <span class="prof-lbl">Can Equip:</span>
            ${wepProfHtml}
            ${armProfHtml}
            <span class="type-pill type-acc">💍 Any Accessory</span>
          </div>
          <p class="dossier-bio">${esc(def.bio)}</p>
          ${
            def.passive
              ? `<div class="passive-card">
                  <div class="pc-top"><span class="pc-badge">✦ PASSIVE TRAIT</span> <strong>${esc(def.passive.name)}</strong></div>
                  <div class="pc-desc">${esc(def.passive.desc)}</div>
                </div>`
              : ''
          }
          <div class="panel-heading">Combat Attributes <span class="muted">(Hover pack gear to preview stat changes!)</span></div>
          <div class="stats-grid">${statsHtml}</div>
          ${
            triadBonusChips
              ? `<div class="triad-bonus-banner"><span>🃏 Aerie Triad Blessings &amp; Card-Mod:</span> <span class="chip-row">${triadBonusChips}</span></div>`
              : ''
          }
          <div class="panel-heading">Abilities</div>
          <div class="dossier-skills">${skillsHtml}</div>
        </section>

        <aside class="party-equip-col">
          <div class="equip-col-head">
            <div class="panel-heading" style="margin-bottom:0;">Equipped Gear</div>
            <button class="btn-mini" id="btn-auto-equip" title="Automatically equip strongest compatible Weapon, Armor & Accessory from pack">✦ Auto-Equip Best</button>
          </div>
          <div class="equip-slots">${equipSlotsHtml}</div>
          <div class="locker-filter-bar">
            ${[
              ['all', `All (${allCompatInv.length})`],
              ['weapon', '⚔'],
              ['armor', '🛡'],
              ['accessory', '💍'],
            ]
              .map(
                ([k, lbl]) =>
                  `<button class="locker-pill ${this.selectedEquipSlot === k ? 'active' : ''}" data-slot-filter="${k}">${lbl}</button>`
              )
              .join('')}
          </div>
          <div class="inv-list">${invHtml}</div>
        </aside>
      </div>
    `;

    this.elCampBody.querySelectorAll('[data-select-hero]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        this.selectedHeroId = btn.dataset.selectHero;
        this.renderCampParty();
      });
    });

    this.elCampBody.querySelector('#btn-auto-equip')?.addEventListener('click', () => {
      const equipped = camp.autoEquipBest(selId);
      if (equipped.length > 0) {
        sfx.levelUp();
        this.showToast(`✦ Auto-equipped on ${def.name}: ${equipped.join(', ')}`);
        this.worldUI.render();
      } else {
        sfx.select();
        this.showToast(`${def.name} is already wearing the strongest gear in your pack!`);
      }
    });

    this.elCampBody.querySelectorAll('[data-focus-slot]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        sfx.select();
        const sl = el.dataset.focusSlot;
        this.selectedEquipSlot = this.selectedEquipSlot === sl ? 'all' : sl;
        this.renderCampParty();
      });
    });

    this.elCampBody.querySelectorAll('[data-slot-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        this.selectedEquipSlot = btn.dataset.slotFilter;
        this.renderCampParty();
      });
    });

    // Live stat preview inside hero's Attribute Grid when hovering any pack item!
    this.elCampBody.querySelectorAll('[data-preview-diff]').forEach((row) => {
      row.addEventListener('mouseenter', () => {
        try {
          const diff = JSON.parse(row.dataset.previewDiff || '{}');
          this.elCampBody.querySelectorAll('[data-stat-delta]').forEach((sp) => {
            const k = sp.dataset.statDelta;
            const d = diff[k];
            if (d) {
              sp.textContent = `${d > 0 ? '+' : ''}${d}${k === 'crit' ? '%' : ''}`;
              sp.className = `stat-preview show ${d > 0 ? 'up' : 'down'}`;
            } else {
              sp.textContent = '';
              sp.className = 'stat-preview';
            }
          });
        } catch {}
      });
      row.addEventListener('mouseleave', () => {
        this.elCampBody.querySelectorAll('[data-stat-delta]').forEach((sp) => {
          sp.textContent = '';
          sp.className = 'stat-preview';
        });
      });
    });

    this.elCampBody.querySelectorAll('[data-equip-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.equipIdx);
        const item = ITEMS[camp.inventory[idx]];
        if (camp.equipItem(selId, idx)) {
          sfx.buy();
          this.showToast(`Equipped ${item?.name || 'item'} on ${def.name}`);
          this.worldUI.render();
        }
      });
    });

    this.elCampBody.querySelectorAll('[data-unequip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = btn.dataset.unequip;
        if (camp.unequipSlot(selId, slot)) {
          sfx.undo();
          this.worldUI.render();
        }
      });
    });
  }

  // =========================================================================
  // STORY CUTSCENE DIALOGUE & RECRUITMENT BANNER
  // =========================================================================
  playDialogue(lines, onComplete) {
    this.stopTyping();
    this.dialogueLines = lines || [];
    this.dialogueIndex = 0;
    this.dialogueCallback = onComplete;
    if (this.dialogueLines.length === 0) {
      if (onComplete) onComplete();
      return;
    }
    this.elHud?.classList.add('cutscene-mode');
    this.elDialogue.classList.add('show');
    this.renderDialogueBeat();
  }

  stopTyping() {
    if (this.typingTimer) {
      clearInterval(this.typingTimer);
      this.typingTimer = null;
    }
  }

  renderDialogueBeat() {
    this.stopTyping();
    const beat = this.dialogueLines[this.dialogueIndex];
    if (!beat) return;

    const isRival = beat.side === 'right';
    this.elDialogue.classList.toggle('rival', isRival);
    this.elDlgSpeaker.textContent = beat.speaker;
    this.elDlgTitle.textContent = beat.title || '';
    this.elDlgCounter.textContent = `${this.dialogueIndex + 1} / ${this.dialogueLines.length}`;
    this.elDlgNext.textContent =
      this.dialogueIndex === this.dialogueLines.length - 1 ? 'Continue ⚔' : 'Next ▸';

    const pUrl = this.getPortraitUrl(beat.spriteKey);
    if (pUrl) this.elDlgPortrait.src = pUrl;

    this.typingFullText = beat.line;
    this.typingCharIdx = 0;
    this.elDlgText.textContent = '';

    this.typingTimer = setInterval(() => {
      this.typingCharIdx += 2;
      if (this.typingCharIdx >= this.typingFullText.length) {
        this.elDlgText.textContent = this.typingFullText;
        this.stopTyping();
      } else {
        this.elDlgText.textContent = this.typingFullText.slice(0, this.typingCharIdx);
      }
    }, 18);
  }

  advanceDialogue() {
    if (!this.elDialogue.classList.contains('show')) return;
    sfx.select();
    // If still typing, reveal the full line first!
    if (this.typingTimer) {
      this.stopTyping();
      this.elDlgText.textContent = this.typingFullText;
      return;
    }
    this.dialogueIndex++;
    if (this.dialogueIndex >= this.dialogueLines.length) {
      this.skipDialogue(true);
    } else {
      this.renderDialogueBeat();
    }
  }

  skipDialogue(silent = false) {
    if (!silent) sfx.select();
    this.stopTyping();
    this.elDialogue.classList.remove('show', 'rival');
    this.elHud?.classList.remove('cutscene-mode');
    const cb = this.dialogueCallback;
    this.dialogueCallback = null;
    if (cb) cb();
  }

  showRecruitBanner(recruits, onContinue) {
    this.recruitCallback = onContinue;
    this.elHud?.classList.add('cutscene-mode');
    this.elRecruitList.innerHTML = recruits
      .map((r) => {
        const def = HERO_DEFS[r.id];
        if (!def) return '';
        const url = this.getPortraitUrl(def.spriteKey);
        const skillNames = def.skills.map((sid) => SKILLS[sid]?.name).filter(Boolean).join(' · ');
        return `
          <div class="recruit-card">
            <img class="recruit-portrait" src="${url}" alt="${esc(def.name)}" />
            <div class="recruit-info">
              <div class="recruit-role">${esc(def.title)}</div>
              <div class="recruit-name">${esc(def.name)}</div>
              <p class="recruit-note">${esc(r.note)}</p>
              <div class="recruit-skills">✦ Signature Skills: ${esc(skillNames)}</div>
            </div>
          </div>
        `;
      })
      .join('');
    this.openPanel(this.elRecruitModal);
    sfx.levelUp();
  }

  // =========================================================================
  // BATTLE HUD: TURN TIMELINE, UNIT CARD, COMMAND DOCK & FORECAST
  // =========================================================================
  updateBattleHUD() {
    if (this.game.screen !== 'battle') return;
    if (this.elBtnDanger) {
      this.elBtnDanger.classList.toggle('danger-on', !!this.game.showDangerZone);
      this.elBtnDanger.textContent = this.game.showDangerZone ? '⚠ Threat ON' : '⚠ Threat';
    }
    if (this.elBtnSpeed) {
      const speed = settings.get('battleSpeed');
      this.elBtnSpeed.classList.toggle('speed-on', speed > 1);
      this.elBtnSpeed.textContent = `⏩ ${speed}×`;
    }
    this.renderTurnTimeline();
    this.renderUnitCard();
    this.renderCommandDock();
  }

  /** Announces that a boss entered a new phase ({ name, line }). */
  showPhaseBanner() {}

  /** Called for every HP change while a hit or heal plays out; `hp` is what the bars should show now. */
  showHpChange() {}

  renderTurnTimeline() {
    const queue = this.game.getUpcomingTurnQueue(8);
    this.elTurnStrip.innerHTML =
      `<span class="timeline-label">TURN ORDER</span>` +
      queue
        .map((u, idx) => {
          const url = this.getPortraitUrl(u.spriteKey);
          const cls = [
            'turn-pip',
            u.team === 'enemy' ? 'enemy' : 'player',
            u.isBoss ? 'boss' : '',
            idx === 0 ? 'active' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return `
            <button class="${cls}" data-inspect-id="${esc(u.id)}" title="${esc(u.name)} (${esc(u.role)}) · SPD ${u.stats.spd} · HP ${u.hp}/${u.stats.maxHp}">
              ${url ? `<img src="${url}" alt="${esc(u.name)}" />` : ''}
              ${idx === 0 ? `<span class="now-tag">NOW</span>` : `<span class="spd-tag">${u.stats.spd}</span>`}
            </button>
          `;
        })
        .join('');

    this.elTurnStrip.querySelectorAll('[data-inspect-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const unit = this.game.units.find((u) => u.id === btn.dataset.inspectId && u.alive);
        if (unit) {
          sfx.select();
          this.game.inspectedUnit = unit;
          this.game.focusCameraOnUnit(unit);
          this.renderUnitCard();
        }
      });
    });
  }

  renderUnitCard() {
    const u = this.game.inspectedUnit?.alive ? this.game.inspectedUnit : this.game.activeUnit;
    if (!u) {
      this.elUnitCard.innerHTML = '';
      this.elUnitCard.classList.add('empty');
      return;
    }
    this.elUnitCard.classList.remove('empty');

    const url = this.getPortraitUrl(u.spriteKey);
    const hpPct = Math.round((u.hp / u.stats.maxHp) * 100);
    const mpPct = Math.round((u.mp / Math.max(1, u.stats.maxMp)) * 100);
    const isInspectingOther = this.game.activeUnit && u !== this.game.activeUnit;
    const heroProg = u.heroId ? this.game.campaign.heroes[u.heroId] : null;

    const statusChips = [];
    if (u.statuses.aegis > 0) statusChips.push(`<span class="status-chip st-aegis">AEGIS (${u.statuses.aegis})</span>`);
    if (u.statuses.marked > 0) statusChips.push(`<span class="status-chip st-mark">MARKED (${u.statuses.marked})</span>`);
    if (u.statuses.burn > 0) statusChips.push(`<span class="status-chip st-burn">BURN (${u.statuses.burn})</span>`);

    this.elUnitCard.className = `unit-card ${u.team === 'enemy' ? 'enemy' : 'player'} ${u.isBoss ? 'boss' : ''}`;
    this.elUnitCard.innerHTML = `
      <div class="uc-portrait-wrap">
        ${url ? `<img class="uc-portrait" src="${url}" alt="${esc(u.name)}" />` : ''}
        <span class="uc-lvl">Lv.${u.level}</span>
      </div>
      <div class="uc-main">
        <div class="uc-head">
          <div>
            <div class="uc-name">${esc(u.name)}</div>
            <div class="uc-role">${esc(u.role)}</div>
          </div>
          ${
            isInspectingOther
              ? `<button class="btn-mini" id="btn-refocus-active">Active Unit ▸</button>`
              : `<span class="uc-turn-pill ${u.team}">${u.team === 'player' ? 'YOUR TURN' : 'ENEMY TURN'}</span>`
          }
        </div>
        <div class="uc-bars">
          <div class="bar-row">
            <span class="bar-lbl">HP</span>
            <div class="bar-track"><div class="bar-fill hp" style="width:${hpPct}%"></div></div>
            <span class="bar-num">${u.hp}/${u.stats.maxHp}</span>
          </div>
          <div class="bar-row">
            <span class="bar-lbl">MP</span>
            <div class="bar-track"><div class="bar-fill mp" style="width:${mpPct}%"></div></div>
            <span class="bar-num">${u.mp}/${u.stats.maxMp}</span>
          </div>
          ${
            heroProg
              ? `<div class="bar-row exp-row">
                  <span class="bar-lbl">EXP</span>
                  <div class="bar-track"><div class="bar-fill exp" style="width:${heroProg.exp}%"></div></div>
                  <span class="bar-num">${heroProg.exp}%</span>
                </div>`
              : ''
          }
        </div>
        <div class="uc-stats-strip">
          <span><b>ATK</b> ${u.stats.atk}</span>
          <span><b>MAG</b> ${u.stats.mag}</span>
          <span><b>DEF</b> ${u.stats.def}</span>
          <span><b>RES</b> ${u.stats.res}</span>
          <span><b>SPD</b> ${u.stats.spd}</span>
          <span><b>MOV</b> ${u.stats.mov}</span>
        </div>
        ${
          u.passive
            ? `<div class="uc-passive" title="${esc(u.passive.desc)}">✦ <b>${esc(u.passive.name)}:</b> ${esc(u.passive.desc)}</div>`
            : ''
        }
        ${statusChips.length ? `<div class="uc-statuses">${statusChips.join('')}</div>` : ''}
      </div>
    `;

    this.elUnitCard.querySelector('#btn-refocus-active')?.addEventListener('click', () => {
      sfx.select();
      this.game.inspectedUnit = this.game.activeUnit;
      this.game.focusCameraOnUnit(this.game.activeUnit);
      this.renderUnitCard();
    });
  }

  renderCommandDock() {
    const u = this.game.activeUnit;
    if (!u || this.game.battleEnded || this.game.dialogueActive) {
      this.elCommandDock.classList.add('hidden');
      return;
    }
    this.elCommandDock.classList.remove('hidden');

    if (u.team !== 'player') {
      this.elSkillInfo.innerHTML = `<span class="enemy-acting-msg">⚔ ${esc(u.name)} is planning their move…</span>`;
      this.elActionRow.innerHTML = '';
      return;
    }

    const mode = this.game.commandMode;
    const selSk = mode === 'skill' ? SKILLS[this.game.selectedSkillId || u.basicSkill] : null;

    // Context Info Strip
    if (mode === 'move') {
      this.elSkillInfo.innerHTML = `
        <span class="si-badge move">MOVE</span>
        <span class="si-text">Click a glowing <b>teal tile</b> to move (MOV ${u.stats.mov}, JMP ${u.stats.jmp}) — or click an adjacent gold-lit enemy to strike!</span>
      `;
    } else if (selSk) {
      const rangeTxt = selSk.minRange === selSk.maxRange ? `Rng ${selSk.maxRange}` : `Rng ${selSk.minRange}–${selSk.maxRange}`;
      this.elSkillInfo.innerHTML = `
        <span class="si-badge ${selSk.target === 'ally' ? 'heal' : 'skill'}">${esc(selSk.name)}</span>
        <span class="si-text">${esc(selSk.desc)} <em>(${rangeTxt}${selSk.aoe ? ' · Cross AoE' : selSk.linePierce ? ' · Line Pierce' : ''})</em></span>
      `;
    }

    const basic = SKILLS[u.basicSkill];
    const sk1 = SKILLS[u.skills[0]];
    const sk2 = SKILLS[u.skills[1]];
    const canUndo = !!(this.game.moveSnapshot && !u.acted && !this.game.busy);

    const makeSkillBtn = (hotkey, sk, extraClass = '') => {
      if (!sk) return '';
      const active = mode === 'skill' && this.game.selectedSkillId === sk.id;
      const disabled = u.acted || u.mp < sk.mpCost || this.game.busy;
      return `
        <button class="cmd-btn ${extraClass} ${active ? 'active' : ''}" data-cmd-skill="${sk.id}" ${disabled ? 'disabled' : ''}>
          <span class="cmd-key">${hotkey}</span>
          <span class="cmd-lbl">${esc(sk.name)}</span>
          ${sk.mpCost > 0 ? `<span class="cmd-mp">${sk.mpCost} MP</span>` : `<span class="cmd-mp free">0 MP</span>`}
        </button>
      `;
    };

    this.elActionRow.innerHTML = `
      <button class="cmd-btn cmd-move ${mode === 'move' ? 'active' : ''}" data-cmd-move="1" ${u.moved || this.game.busy ? 'disabled' : ''}>
        <span class="cmd-key">1</span>
        <span class="cmd-lbl">${u.moved ? 'Moved ✓' : 'Move'}</span>
      </button>
      ${makeSkillBtn('2', basic, 'cmd-atk')}
      ${makeSkillBtn('3', sk1, sk1?.target === 'ally' ? 'cmd-heal' : 'cmd-sp')}
      ${makeSkillBtn('4', sk2, sk2?.target === 'ally' ? 'cmd-heal' : 'cmd-sp')}
      <button class="cmd-btn cmd-undo" data-cmd-undo="1" ${canUndo ? '' : 'disabled'} title="Undo Move (Z or Right-Click)">
        <span class="cmd-key">Z</span>
        <span class="cmd-lbl">Undo</span>
      </button>
      <button class="cmd-btn cmd-wait" data-cmd-wait="1" ${this.game.busy ? 'disabled' : ''} title="End turn early to gain +CT initiative">
        <span class="cmd-key">␣</span>
        <span class="cmd-lbl">Wait</span>
      </button>
    `;

    this.elActionRow.querySelector('[data-cmd-move]')?.addEventListener('click', () => {
      sfx.select();
      this.game.setCommandMode('move');
    });
    this.elActionRow.querySelectorAll('[data-cmd-skill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        this.game.setCommandMode('skill', btn.dataset.cmdSkill);
      });
    });
    this.elActionRow.querySelector('[data-cmd-undo]')?.addEventListener('click', () => this.game.undoMove());
    this.elActionRow.querySelector('[data-cmd-wait]')?.addEventListener('click', () => this.game.endActiveUnitTurn());
  }

  updateTerrainBadge(tile) {
    if (!tile || !this.game.world) return;
    const cell = this.game.world.getCell(tile.gx, tile.gz);
    if (!cell) return;
    const info = this.game.world.getTerrainInfo(tile.gx, tile.gz);
    const isShrine = cell.t === 'shrine';
    this.elTerrainBadge.innerHTML = `
      <span class="tb-loc ${isShrine ? 'shrine' : ''}">${isShrine ? '✦ ' : ''}${esc(info.label)}</span>
      <span class="tb-sep">·</span>
      <span class="tb-elev">Elev ${cell.h}</span>
      ${info.bonus ? `<span class="tb-sep">·</span><span class="tb-bonus">${esc(info.bonus)}</span>` : ''}
    `;
  }

  updateForecast(tile, clientX, clientY) {
    const u = this.game.activeUnit;
    if (
      !tile ||
      !u ||
      u.team !== 'player' ||
      u.acted ||
      this.game.busy ||
      this.game.dialogueActive ||
      this.game.screen !== 'battle'
    ) {
      this.hideForecast();
      return;
    }

    const key = `${tile.gx},${tile.gz}`;
    let sk = null;
    if (this.game.commandMode === 'skill' && this.game.skillTargetSet.has(key)) {
      sk = SKILLS[this.game.selectedSkillId || u.basicSkill];
    } else if (this.game.commandMode === 'move') {
      const occ = this.game.getUnitAt(tile.gx, tile.gz);
      const basic = SKILLS[u.basicSkill];
      if (occ && occ.team === 'enemy' && this.game.computeSkillTiles(u, basic).has(key)) {
        sk = basic;
      }
    }

    if (!sk) {
      this.hideForecast();
      return;
    }

    const coords = this.game.getSkillAffectedCoords(u, sk, tile.gx, tile.gz);
    const targets = [];
    coords.forEach(([cx, cz], idx) => {
      const t = this.game.getUnitAt(cx, cz);
      if (!t) return;
      if (sk.target === 'ally' && t.team === 'player') targets.push({ unit: t, isSplash: sk.aoe && idx > 0 });
      if (sk.target === 'enemy' && t.team === 'enemy') targets.push({ unit: t, isSplash: sk.aoe && idx > 0 });
    });

    if (targets.length === 0) {
      this.hideForecast();
      return;
    }

    const primary = targets[0];
    const outcome = this.game.computeCombatOutcome(u, sk, primary.unit, { isSplash: primary.isSplash });
    const afterHp = outcome.isHeal
      ? Math.min(primary.unit.stats.maxHp, primary.unit.hp + outcome.amount)
      : Math.max(0, primary.unit.hp - outcome.amount);
    const isKO = !outcome.isHeal && afterHp === 0;

    const tagsHtml = outcome.tags
      .slice(0, 3)
      .map((t) => `<span class="fc-tag">${esc(t)}</span>`)
      .join('');

    this.elForecast.innerHTML = `
      <div class="fc-head">
        <span class="fc-skill">${esc(sk.name)}</span>
        <span class="fc-target">→ ${esc(primary.unit.name)}${targets.length > 1 ? ` +${targets.length - 1}` : ''}</span>
      </div>
      <div class="fc-numbers">
        <span class="fc-val ${outcome.isHeal ? 'heal' : 'dmg'}">${outcome.isHeal ? '+' : '-'}${outcome.amount}</span>
        ${!outcome.isHeal ? `<span class="fc-crit">CRIT ${outcome.critChance}%</span>` : ''}
        ${isKO ? `<span class="fc-ko">★ KO!</span>` : ''}
      </div>
      <div class="fc-hp">HP ${primary.unit.hp} → ${afterHp} / ${primary.unit.stats.maxHp}</div>
      ${tagsHtml ? `<div class="fc-tags">${tagsHtml}</div>` : ''}
    `;

    const clampedX = Math.max(130, Math.min(window.innerWidth - 130, clientX));
    const clampedY = Math.max(115, Math.min(window.innerHeight - 160, clientY - 14));
    this.elForecast.style.left = `${clampedX}px`;
    this.elForecast.style.top = `${clampedY}px`;
    this.elForecast.classList.add('show');
  }

  hideForecast() {
    this.elForecast?.classList.remove('show');
  }

  // =========================================================================
  // VICTORY & DEFEAT MODALS
  // =========================================================================
  showVictoryModal(chapter, rewardInfo) {
    const nextCh = getNextStoryChapter(chapter.id);

    const lootHtml = (rewardInfo.lootItems || [])
      .map((id) => {
        const it = ITEMS[id];
        if (!it) return '';
        return `
          <div class="res-loot-item rarity-${it.rarity}">
            <div class="rli-name">${esc(it.name)}</div>
            <div class="rli-stats">${formatStatChips(it.stats)}</div>
          </div>
        `;
      })
      .join('');

    let note = '';
    if (nextCh && rewardInfo.firstClear) {
      note = `<div class="res-unlock-note">✦ Unlocked <b>${esc(nextCh.code)}: ${esc(nextCh.title)}</b> — Return to the Open World to explore new islands, Bounties &amp; gear!</div>`;
    } else if (chapter.victoryNote) {
      note = `<div class="res-unlock-note finale">${esc(chapter.victoryNote)}</div>`;
    }

    const trophyCard = rewardInfo.trophyCard ? TRIAD_CARDS[rewardInfo.trophyCard] : null;
    this.elResultBox.className = 'result-box victory';
    this.elResultBox.innerHTML = `
      <div class="res-kicker">${esc(chapter.code)} COMPLETE</div>
      <h2 class="res-title">${esc(chapter.victoryTitle || 'Victory Achieved')}</h2>
      <p class="res-sub">${esc(chapter.title)}</p>
      <div class="res-rewards">
        <div class="res-gold">🪙 +${rewardInfo.goldEarned} Gold${rewardInfo.shardsEarned ? ` · 💎 +${rewardInfo.shardsEarned} Shards` : ''} ${rewardInfo.firstClear ? '' : '(Replay Bonus)'}</div>
        ${trophyCard ? `<div class="res-trophy-card">🃏 Trophy Triad Card Won: <b>${esc(trophyCard.name)}</b> (Lv.${trophyCard.level})</div>` : ''}
        ${lootHtml ? `<div class="res-loot-grid">${lootHtml}</div>` : ''}
      </div>
      ${note}
      <div class="res-actions">
        <button class="btn-primary" id="btn-res-camp">🗺 Return to Open World</button>
        ${
          nextCh
            ? `<button class="btn-secondary" id="btn-res-next">⚔ Next Battle: ${esc(nextCh.code)}</button>`
            : `<button class="btn-secondary" id="btn-res-replay">↺ Replay Battle</button>`
        }
      </div>
    `;
    this.openPanel(this.elResultModal);

    this.elResultBox.querySelector('#btn-res-camp')?.addEventListener('click', () => {
      sfx.select();
      this.closePanel(this.elResultModal);
      this.game.openCamp();
    });
    this.elResultBox.querySelector('#btn-res-next')?.addEventListener('click', () => {
      sfx.select();
      this.closePanel(this.elResultModal);
      this.game.startChapter(nextCh.id);
    });
    this.elResultBox.querySelector('#btn-res-replay')?.addEventListener('click', () => {
      sfx.select();
      this.closePanel(this.elResultModal);
      this.game.restartEncounter();
    });
  }

  showDefeatModal(chapter) {
    this.elResultBox.className = 'result-box defeat';
    this.elResultBox.innerHTML = `
      <div class="res-kicker">${esc(chapter.code)}</div>
      <h2 class="res-title">Company Fallen</h2>
      <p class="res-sub">Use Sanctuary Shrines (+8 HP/turn), flank bonuses, and War-Room equipment upgrades to turn the tide.</p>
      <div class="res-actions">
        <button class="btn-primary" id="btn-res-retry">↺ Retry Battle</button>
        <button class="btn-secondary" id="btn-res-camp">⛺ War-Room Camp</button>
      </div>
    `;
    this.openPanel(this.elResultModal);

    this.elResultBox.querySelector('#btn-res-retry')?.addEventListener('click', () => {
      sfx.select();
      this.closePanel(this.elResultModal);
      this.game.restartEncounter();
    });
    this.elResultBox.querySelector('#btn-res-camp')?.addEventListener('click', () => {
      sfx.select();
      this.closePanel(this.elResultModal);
      this.game.openCamp();
    });
  }
}
