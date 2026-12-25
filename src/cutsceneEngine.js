import { STORY_CUTSCENES } from './data/cutscenes.js';
import { buildHeroEpilogues, buildJourneySummary } from './data/epilogues.js';
import { HERO_DEFS, HERO_ORDER } from './data/roster.js';
import { WORLD_CITIES } from './data/worldData.js';
import { JUKEBOX_TRACKS, OST_TRACKS, music } from './music.js';
import { prefersReducedMotion, settings } from './settings.js';
import { sfx } from './sfx.js';
import { voice } from './voice.js';

// The JRPG story theater: 16:9 painted CGs with dual crossfading layers, camera & color-grading choreography,
// dark crest portrait medallions, Chronicle narrator mode, Auto-Play Cinema Mode, Dialogue Backlog,
// Campfire Bond Theater, and the Grand Finale Hero Epilogue & Rolling Credits sequence.

const MS_PER_LETTER = 15;
const LETTERS_PER_BLIP = 6;
const NATURAL_TYPE_GRACE_MS = 140;
const CARD_MS = 1650;
const CURTAIN_MS = 180;
const MOTES = 24;

export const MOTE_COLORS = Object.freeze({
  dawn: ['#fff7d4', '#ffe48a', '#b6f2ff'],
  embers: ['#ff7a42', '#ffd466', '#ff4934'],
  crystal: ['#6ef8ff', '#ffe48a', '#9bf7e4'],
  sparks: ['#ffe478', '#ff9b48', '#ffffff'],
  drowned: ['#7ef4e6', '#b8e8ff', '#ffe9a8'],
});

export const SCENE_TRACKS = Object.freeze({
  town: 'city:banaue_aerie',
  port_solis: 'city:port_solis',
  watchtower: 'city:watchtower_outpost',
  mystic: 'city:observatory_quarter',
  mist_hollow: 'city:mist_hollow',
  stormwall: 'city:stormwall_bastion',
  overworld: 'map',
  title: 'title',
  battle: 'battle',
  boss: 'boss',
  act2_boss: 'act2_boss',
  bond_camp: 'bond_camp',
  victory: 'victory',
  omen_crown: 'omen_crown',
  lanterns_remember: 'lanterns_remember',
  wings_free_sky: 'wings_free_sky',
});

const AUTO_MODES = [
  { mult: 0, label: '⏯ Auto' },
  { mult: 1, label: '⏸ Auto 1×' },
  { mult: 1.55, label: '⏸ Auto 1.5×' },
];

const byId = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function replay(element, name) {
  if (!element) return;
  element.classList.remove(name);
  void element.offsetWidth;
  element.classList.add(name);
}

/** Preloads and decodes an image URL so Beat 1 and mid-scene CG transitions never flash blank. */
function preloadImage(url) {
  if (!url || typeof Image !== 'function') return Promise.resolve();
  return new Promise((resolve) => {
    const img = new Image();
    const done = () => resolve();
    img.onload = () => (img.decode ? img.decode().then(done, done) : done());
    img.onerror = done;
    img.src = url;
  });
}

export class CutsceneEngine {
  constructor(ui) {
    this.ui = ui;
    this.game = ui.game;
    this.scene = null;
    this.ending = null;
    this.closeCard = null;
    this.isCurtainMoving = false;
    this.transitionToken = 0;
    this.pausedWalkForScene = false;
    this.typingTimer = null;
    this.typedFinishedAt = 0;
    this.autoTimer = null;
    this.voiceFallbackTimer = null;
    this.autoBarRaf = null;
    this.autoMode = 0; // 0 = off, 1 = 1x, 2 = 1.5x
    this.backlogOpen = false;
    this.activeCgSlot = 0;

    this.theater = byId('cutscene-theater');
    this.backdrop = byId('cs-backdrop');
    this.cgLayers = [byId('cs-cg-img'), byId('cs-cg-img-alt')];
    this.gradeEl = byId('cs-grade');
    this.portraits = { left: byId('cs-port-left'), right: byId('cs-port-right') };
    this.text = byId('cs-text');
    this.backlog = byId('cs-backlog');
    this.backlogList = byId('cs-backlog-list');
    this.speakingWave = byId('cs-speaking-wave');
    this.autoBar = byId('cs-auto-bar');
    this.card = byId('chapter-title-card');
    this.curtain = byId('scene-transition-wipe');
    this.endingStage = byId('ending-credits-stage');

    this.theater.addEventListener('click', (e) => {
      if (e.detail > 0 && document.activeElement instanceof HTMLElement && this.theater.contains(document.activeElement)) {
        document.activeElement.blur();
      }
      if (e.target.closest('#cs-backlog')) {
        const replayBtn = e.target.closest('[data-replay-clip]');
        if (replayBtn) {
          e.stopPropagation();
          voice.play(replayBtn.dataset.replayClip);
        } else if (e.target.closest('#btn-cs-log-close')) {
          e.stopPropagation();
          this.toggleBacklog(false);
        }
        return;
      }
      if (e.target.closest('#btn-cs-skip')) {
        e.stopPropagation();
        this.finish();
      } else if (e.target.closest('#btn-cs-auto')) {
        e.stopPropagation();
        this.cycleAutoMode();
      } else if (e.target.closest('#btn-cs-log')) {
        e.stopPropagation();
        this.toggleBacklog();
      } else if (e.target.closest('#btn-cs-voice')) {
        e.stopPropagation();
        this.replayCurrentVoice();
      } else if (this.backlogOpen) {
        this.toggleBacklog(false);
      } else {
        this.advance();
      }
    });

    this.card.addEventListener('pointerdown', () => this.closeCard?.());
    this.endingStage?.addEventListener('click', (e) => this.handleEndingClick(e));
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.scene) return;
        if (document.hidden) {
          this.clearAutoAdvance();
        } else if (this.autoMode > 0 && !this.typingTimer && !this.backlogOpen && !this.scene.loading) {
          const beat = this.scene.beats[this.scene.index];
          this.onBeatTextComplete(beat, Boolean(this.scene.currentClipId));
        }
      });
    }
  }

  get active() {
    return !!(this.scene || this.closeCard || this.ending);
  }

  get isFullscreenActive() {
    return !!(this.scene || this.ending);
  }

  get isEndingActive() {
    return Boolean(this.ending);
  }

  pauseWalkForScene() {
    const walk = this.ui?.worldUI?.walkEngine;
    if (walk) {
      walk.pause({ render: false });
      this.pausedWalkForScene = true;
    }
  }

  resumeWalkIfNeeded() {
    if (!this.pausedWalkForScene || this.scene || this.ending) return;
    this.pausedWalkForScene = false;
    const worldUI = this.ui?.worldUI;
    if (worldUI?.mode === 'city' && !worldUI.modal && !(this.ui?.openDialogCount > 0)) {
      worldUI.walkEngine?.resume();
    }
  }

  /** Unified clip ID resolver for preloading, live playback, and backlog replay (honors `beat.unvoiced`). */
  getBeatClipId(scene, beat, index) {
    if (!beat || beat.unvoiced || scene?.unvoiced) return null;
    if (beat.voiceClip) return beat.voiceClip;
    if (!beat.narrator && scene?.id) return `cs_${scene.id}_${index}`;
    return null;
  }

  // =========================================================================
  // PAINTED STORY & CAMPFIRE SCENES
  // =========================================================================
  /** Plays a registered story cutscene by ID. */
  playCutscene(id, options = {}) {
    if (!Object.hasOwn(STORY_CUTSCENES, id)) return Promise.resolve();
    return this.playCustomScene({ ...STORY_CUTSCENES[id], id }, options);
  }

  /** Plays any structured scene definition (story cutscene or Campfire Bond scene). */
  playCustomScene(sceneDef, options = {}) {
    if (!sceneDef?.beats?.length) return Promise.resolve();
    this.cancel();
    const {
      id = null,
      beats,
      cgUrl,
      chapterCode = 'CHRONICLE',
      title = '',
      particleTheme = 'dawn',
      grade = 'dawn',
      musicTheme = null,
      unvoiced = false,
    } = sceneDef;

    const token = Symbol('scene');
    const trackBefore = music.current;
    this.game.dialogueActive = true;
    this.pauseWalkForScene();
    this.toggleBacklog(false, true);
    this.syncAutoButton();
    const chip = byId('cs-music-chip');
    if (chip && !musicTheme) chip.hidden = true;

    return new Promise((resolve) => {
      this.scene = {
        token,
        id,
        unvoiced: Boolean(unvoiced),
        loading: true,
        beats,
        index: 0,
        onStage: {},
        activeSide: null,
        currentCgUrl: cgUrl,
        grade,
        trackBefore,
        exitTrack: options.exitTrack,
        keepMusicOnExit: Boolean(options.keepMusicOnExit),
        currentClipId: null,
        resolve,
      };

      const spriteKeys = [...new Set(beats.map((b) => b.spriteKey).filter(Boolean))];
      const cgUrls = [...new Set([cgUrl, ...beats.map((b) => b.cgUrl)].filter(Boolean))];
      const clipIds = beats
        .map((b, i) => this.getBeatClipId(this.scene, b, i))
        .filter((cid) => cid && voice.hasClip(cid));
      if (clipIds.length) voice.preload(clipIds);

      // Put the dark cinema curtain up immediately on frame 0 so underlying towns/HUD never flash while CGs decode.
      byId('cs-header-kicker').textContent = chapterCode;
      byId('cs-header-title').textContent = title;
      this.text.textContent = '';
      byId('cs-speaker').textContent = '';
      byId('cs-role').textContent = '';
      byId('cs-counter').textContent = `1 / ${beats.length}`;
      this.portraits.left.className = 'cs-portrait left hidden';
      this.portraits.right.className = 'cs-portrait right hidden';
      this.theater.classList.add('show', 'is-loading');

      Promise.all([this.game.spriteBank?.ensureReady?.(spriteKeys), ...cgUrls.map(preloadImage)]).then(() => {
        if (this.scene?.token !== token) return;
        this.scene.loading = false;
        this.activeCgSlot = 0;
        if (this.cgLayers[0]) {
          this.cgLayers[0].src = cgUrl;
          this.cgLayers[0].classList.add('is-visible');
        }
        if (this.cgLayers[1]) {
          this.cgLayers[1].removeAttribute('src');
          this.cgLayers[1].classList.remove('is-visible');
        }
        this.scatterMotes(byId('cs-particles'), MOTE_COLORS[particleTheme] || MOTE_COLORS.dawn);
        this.applySceneMusic(musicTheme);
        this.theater.classList.remove('is-loading');
        this.renderBeat();
      });
    });
  }

  applySceneMusic(musicKey, fadeSeconds = null) {
    const chip = byId('cs-music-chip');
    if (!musicKey) {
      if (chip) chip.hidden = true;
      return;
    }
    if (musicKey === 'silence') {
      music.fadeOut(fadeSeconds ?? 0.95);
      if (chip) chip.hidden = true;
      return;
    }
    const trackId = SCENE_TRACKS[musicKey] || (OST_TRACKS[musicKey] ? musicKey : null);
    if (!trackId) return;
    music.play(trackId, fadeSeconds ? { fadeSeconds } : {});
    const meta = OST_TRACKS[trackId];
    const musicAudible = settings.get('music') && !settings.get('muted') && settings.get('musicVolume') > 0;
    if (chip && meta?.title && musicAudible) {
      chip.textContent = `♪ ${meta.title}`;
      chip.hidden = false;
    } else if (chip) {
      chip.hidden = true;
    }
  }

  scatterMotes(host, colors) {
    if (!host) return;
    host.innerHTML = Array.from({ length: MOTES }, (_, i) => {
      const size = 3 + Math.random() * 5;
      return `<span class="cs-mote" style="left:${Math.random() * 100}%;top:${14 + Math.random() * 82}%;
        width:${size}px;height:${size}px;background:${colors[i % colors.length]};
        animation-delay:${Math.random() * 4}s;animation-duration:${3.6 + Math.random() * 4.2}s"></span>`;
    }).join('');
  }

  crossfadeCg(nextUrl) {
    if (!nextUrl || !this.scene || nextUrl === this.scene.currentCgUrl) return;
    this.scene.currentCgUrl = nextUrl;
    const nextSlot = 1 - this.activeCgSlot;
    const incoming = this.cgLayers[nextSlot];
    const outgoing = this.cgLayers[this.activeCgSlot];
    if (!incoming || !outgoing) return;
    incoming.src = nextUrl;
    incoming.classList.add('is-visible');
    outgoing.classList.remove('is-visible');
    this.activeCgSlot = nextSlot;
  }

  renderBeat() {
    if (!this.scene) return;
    this.clearAutoAdvance();
    const { beats, index, onStage } = this.scene;
    const beat = beats[index];
    const isNarrator = Boolean(beat.narrator);
    const mood = beat.mood || 'neutral';

    // Camera choreography, mid-scene CG crossfade & lighting color grade
    const camMode = beat.cam || (index % 2 === 0 ? 'wide' : 'zoom-in');
    const gradeMode = beat.grade || this.scene.grade || 'dawn';
    if (beat.cgUrl) this.crossfadeCg(beat.cgUrl);
    if (this.backdrop) this.backdrop.dataset.cam = camMode;
    if (this.gradeEl) this.gradeEl.dataset.grade = gradeMode;
    this.theater.dataset.cam = camMode;
    this.theater.dataset.grade = gradeMode;
    if (beat.music) this.applySceneMusic(beat.music, beat.musicFade ?? 0.9);
    if (beat.sfx && typeof sfx[beat.sfx] === 'function') sfx[beat.sfx]();

    this.theater.classList.toggle('is-narrator', isNarrator);
    const narratorKicker = byId('cs-narrator-kicker');
    if (narratorKicker) {
      narratorKicker.hidden = !isNarrator;
      if (isNarrator) narratorKicker.textContent = beat.kicker || '✦ CHRONICLE OF THE SKY ✦';
    }

    if (!isNarrator && beat.spriteKey) {
      const side = beat.side === 'right' ? 'right' : 'left';
      onStage[side] = true;
      this.scene.activeSide = side;
      const pUrl = this.ui.getPortraitUrl(beat.spriteKey, mood);
      if (pUrl) this.portraits[side].src = pUrl;
      for (const [place, portrait] of Object.entries(this.portraits)) {
        const look = place === side ? 'active is-speaking' : onStage[place] ? 'dimmed' : 'hidden';
        portrait.className = `cs-portrait ${place} ${look}`;
      }
    } else {
      this.scene.activeSide = null;
      for (const [place, portrait] of Object.entries(this.portraits)) {
        portrait.className = `cs-portrait ${place} ${onStage[place] ? 'dimmed' : 'hidden'}`;
      }
    }

    byId('cs-speaker').textContent = beat.speaker || '';
    byId('cs-role').textContent = beat.title || '';
    byId('cs-counter').textContent = `${index + 1} / ${beats.length}`;
    byId('btn-cs-next').textContent = index === beats.length - 1 ? (beat.endLabel || 'Continue ⚔') : 'Next ▸';

    this.theater.classList.remove('fx-shake', 'fx-flash');
    if (beat.fx) replay(this.theater, `fx-${beat.fx}`);
    if (beat.fx === 'flash' && !beat.sfx) sfx.cutin();

    const clipId = this.getBeatClipId(this.scene, beat, index);
    this.scene.voiceWaiter = null;
    const voiced = clipId
      ? voice.play(clipId, {
          onEnded: () => {
            if (!this.typingTimer) this.setSpeakingState(false);
            this.scene?.voiceWaiter?.();
          },
        })
      : false;
    if (!voiced) voice.stop();
    this.scene.currentClipId = voiced ? clipId : null;
    const voiceBtn = byId('btn-cs-voice');
    if (voiceBtn) voiceBtn.hidden = !voiced;

    this.setSpeakingState(true);
    this.type(beat, mood, voiced);
    if (this.backlogOpen) this.renderBacklog();
  }

  setSpeakingState(speaking) {
    this.speakingWave?.classList.toggle('is-speaking', speaking);
    if (!speaking && this.scene?.activeSide) {
      this.portraits[this.scene.activeSide]?.classList.remove('is-speaking');
    }
  }

  type(beat, mood, voiced = false) {
    const { line, spriteKey } = beat;
    this.stopTyping();
    this.typedFinishedAt = 0;
    if (prefersReducedMotion()) {
      this.text.textContent = line;
      if (!voiced) this.setSpeakingState(false);
      this.onBeatTextComplete(beat, voiced);
      return;
    }
    this.text.textContent = '';
    let elapsed = 0;
    let lastTick = performance.now();
    let blips = 0;
    this.typingTimer = setInterval(() => {
      const now = performance.now();
      if (typeof document !== 'undefined' && document.hidden) {
        lastTick = now;
        return;
      }
      elapsed += Math.min(80, Math.max(0, now - lastTick));
      lastTick = now;
      const shown = Math.floor(elapsed / MS_PER_LETTER);
      this.text.textContent = line.slice(0, shown);
      if (shown >= line.length) {
        this.stopTyping();
        this.typedFinishedAt = now;
        if (!voiced || !voice.isSpeaking) this.setSpeakingState(false);
        this.onBeatTextComplete(beat, voiced);
      } else if (!voiced && !beat.narrator && shown > blips * LETTERS_PER_BLIP) {
        blips = Math.ceil(shown / LETTERS_PER_BLIP);
        sfx.speak(spriteKey, mood);
      }
    }, 18);
  }

  onBeatTextComplete(beat, voiced) {
    if (!this.scene || this.autoMode === 0 || this.backlogOpen) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const { token, index: beatIdx } = this.scene;
    const speedMult = AUTO_MODES[this.autoMode].mult || 1;
    const startCountdown = (ms) => {
      if (this.scene?.token !== token || this.scene.index !== beatIdx || this.autoMode === 0 || this.backlogOpen) return;
      const startAt = performance.now();
      const tickBar = (now) => {
        if (this.scene?.token !== token || this.scene.index !== beatIdx || this.autoMode === 0 || this.backlogOpen) return;
        const pct = Math.min(100, ((now - startAt) / Math.max(1, ms)) * 100);
        if (this.autoBar) this.autoBar.style.width = `${pct}%`;
        if (pct < 100) this.autoBarRaf = requestAnimationFrame(tickBar);
      };
      this.autoBarRaf = requestAnimationFrame(tickBar);
      this.autoTimer = setTimeout(() => {
        if (this.scene?.token === token && this.scene.index === beatIdx && this.autoMode > 0 && !this.backlogOpen && !this.typingTimer) {
          this.advance(true);
        }
      }, ms);
    };

    if (voiced && voice.isSpeaking) {
      const breathMs = Math.round((beat.pauseMs ?? 1150) / speedMult);
      let settled = false;
      const onDone = () => {
        if (settled) return;
        settled = true;
        clearTimeout(this.voiceFallbackTimer);
        this.voiceFallbackTimer = null;
        if (this.scene?.token !== token || this.scene.index !== beatIdx) return;
        this.scene.voiceWaiter = null;
        startCountdown(breathMs);
      };
      clearTimeout(this.voiceFallbackTimer);
      this.voiceFallbackTimer = setTimeout(onDone, 11000);
      this.scene.voiceWaiter = onDone;
    } else {
      const readMs = Math.round((Math.max(2300, beat.line.length * 40) + (beat.pauseMs ?? 0)) / speedMult);
      startCountdown(readMs);
    }
  }

  clearAutoAdvance() {
    clearTimeout(this.autoTimer);
    this.autoTimer = null;
    clearTimeout(this.voiceFallbackTimer);
    this.voiceFallbackTimer = null;
    if (this.scene) this.scene.voiceWaiter = null;
    if (this.autoBarRaf) cancelAnimationFrame(this.autoBarRaf);
    this.autoBarRaf = null;
    if (this.autoBar) this.autoBar.style.width = '0%';
  }

  cycleAutoMode() {
    sfx.select();
    this.autoMode = (this.autoMode + 1) % AUTO_MODES.length;
    this.syncAutoButton();
    this.clearAutoAdvance();
    if (this.autoMode > 0 && this.scene && !this.typingTimer && !this.backlogOpen) {
      const beat = this.scene.beats[this.scene.index];
      this.onBeatTextComplete(beat, Boolean(this.scene.currentClipId));
    }
  }

  syncAutoButton() {
    const btn = byId('btn-cs-auto');
    if (!btn) return;
    btn.textContent = AUTO_MODES[this.autoMode].label;
    btn.setAttribute('aria-pressed', String(this.autoMode > 0));
  }

  replayCurrentVoice() {
    if (!this.scene?.currentClipId) return;
    const started = voice.play(this.scene.currentClipId, {
      onEnded: () => this.setSpeakingState(false),
    });
    if (!started) {
      this.setSpeakingState(false);
      return;
    }
    this.setSpeakingState(true);
    if (this.scene.activeSide) this.portraits[this.scene.activeSide]?.classList.add('is-speaking');
  }

  toggleBacklog(force = !this.backlogOpen, silent = false) {
    if (!silent) sfx.select();
    this.backlogOpen = Boolean(force);
    this.theater.classList.toggle('is-backlog-open', this.backlogOpen);
    if (this.backlog) this.backlog.hidden = !this.backlogOpen;
    byId('btn-cs-log')?.setAttribute('aria-pressed', String(this.backlogOpen));
    if (this.backlogOpen) {
      this.clearAutoAdvance();
      if (this.typingTimer && this.scene) {
        const beat = this.scene.beats[this.scene.index];
        this.stopTyping();
        this.text.textContent = beat.line;
      }
      this.renderBacklog();
    } else if (this.autoMode > 0 && this.scene && !this.typingTimer) {
      const beat = this.scene.beats[this.scene.index];
      this.onBeatTextComplete(beat, Boolean(this.scene.currentClipId));
    }
  }

  renderBacklog() {
    if (!this.scene || !this.backlogList) return;
    const seenBeats = this.scene.beats.slice(0, this.scene.index + 1);
    this.backlogList.innerHTML = seenBeats
      .map((beat, idx) => {
        if (beat.narrator) {
          return `
            <div class="cs-log-entry is-narrator">
              <div class="cs-log-body">
                <div class="cs-log-top"><span class="cs-log-speaker">${esc(beat.kicker || 'Chronicle')}</span></div>
                <p class="cs-log-line">${esc(beat.line)}</p>
              </div>
            </div>`;
        }
        const avatar = beat.spriteKey ? this.ui.getPortraitUrl(beat.spriteKey, beat.mood || 'neutral') : '';
        const clipId = this.getBeatClipId(this.scene, beat, idx) || '';
        const hasVoice = Boolean(clipId && voice.hasClip?.(clipId));
        return `
          <div class="cs-log-entry">
            ${avatar ? `<img class="cs-log-avatar" src="${avatar}" alt="" />` : ''}
            <div class="cs-log-body">
              <div class="cs-log-top">
                <span class="cs-log-speaker">${esc(beat.speaker)}${beat.title ? ` · <small>${esc(beat.title)}</small>` : ''}</span>
                ${hasVoice ? `<button class="cs-ctrl-btn" type="button" data-replay-clip="${esc(clipId)}">🔊</button>` : ''}
              </div>
              <p class="cs-log-line">${esc(beat.line)}</p>
            </div>
          </div>`;
      })
      .join('');
    this.backlogList.scrollTop = this.backlogList.scrollHeight;
  }

  stopTyping() {
    clearInterval(this.typingTimer);
    this.typingTimer = null;
  }

  /** Completes the line that is being typed, or goes on to the next one. */
  advance(fromAuto = false) {
    const { scene } = this;
    if (!scene || scene.loading) return;
    if (!fromAuto && this.typedFinishedAt > 0 && performance.now() - this.typedFinishedAt < NATURAL_TYPE_GRACE_MS) {
      // Player clicked right as the last word naturally finished streaming — absorb the race so the beat isn't skipped unread!
      this.typedFinishedAt = 0;
      return;
    }
    this.typedFinishedAt = 0;
    if (!fromAuto) sfx.select();
    this.clearAutoAdvance();
    if (this.typingTimer) {
      const beat = scene.beats[scene.index];
      this.stopTyping();
      this.text.textContent = beat.line;
      if (!scene.currentClipId || !voice.isSpeaking) {
        this.setSpeakingState(false);
      }
      this.onBeatTextComplete(beat, Boolean(scene.currentClipId));
      return;
    }
    scene.index++;
    if (scene.index < scene.beats.length) this.renderBeat();
    else this.finish();
  }

  finish() {
    if (!this.scene) return;
    const { keepMusicOnExit, exitTrack, trackBefore } = this.scene;
    if (!keepMusicOnExit) {
      const target = exitTrack !== undefined ? exitTrack : trackBefore;
      if (target) music.play(target);
    }
    this.cancel();
  }

  // =========================================================================
  // GRAND FINALE: PERSONALIZED HERO EPILOGUE CARDS & ROLLING CREDITS
  // =========================================================================
  playEndingSequence(campaign = this.game.campaign, { startOnCredits = false, exitTrack } = {}) {
    this.cancel();
    if (!this.endingStage) return Promise.resolve();
    this.game.dialogueActive = true;
    this.pauseWalkForScene();
    const trackBefore = music.current;
    music.play('wings_free_sky');
    this.scatterMotes(byId('ec-particles'), MOTE_COLORS.dawn);

    const epilogues = buildHeroEpilogues(campaign);
    const summary = buildJourneySummary(campaign);
    const spriteKeys = [...new Set([...HERO_ORDER, 'alaric', 'archon_valerius', 'inquisitor_vespera', 'sky_queen', 'drowned_queen'])];

    return new Promise((resolve) => {
      this.ending = {
        phase: startOnCredits || epilogues.length === 0 ? 'credits' : 'epilogue',
        index: 0,
        epilogues,
        summary,
        trackBefore,
        exitTrack,
        resolve,
      };
      Promise.all([
        this.game.spriteBank?.ensureReady?.(spriteKeys),
        preloadImage('./assets/cg_finale_free_skies.jpg'),
      ]).then(() => {
        if (!this.ending) return;
        const bgImg = byId('ec-bg-img');
        if (bgImg && !bgImg.getAttribute('src')) bgImg.src = './assets/cg_finale_free_skies.jpg';
        this.endingStage.classList.add('show');
        this.renderEndingState();
      });
    });
  }

  renderEndingState() {
    if (!this.ending) return;
    const epView = byId('ec-epilogue-view');
    const crView = byId('ec-credits-view');
    const kicker = byId('ec-phase-kicker');
    const title = byId('ec-phase-title');

    if (this.ending.phase === 'epilogue') {
      epView.hidden = false;
      crView.hidden = true;
      const card = this.ending.epilogues[this.ending.index];
      kicker.textContent = `HERO EPILOGUE · ${this.ending.index + 1} OF ${this.ending.epilogues.length}`;
      title.textContent = 'Where the Winds Carried Them';
      const portrait = this.ui.getPortraitUrl(card.spriteKey, 'happy') || this.ui.getPortraitUrl(card.spriteKey);
      const dots = this.ending.epilogues
        .map((_, i) => `<span class="ep-dot ${i === this.ending.index ? 'active' : ''}"></span>`)
        .join('');
      const isLast = this.ending.index === this.ending.epilogues.length - 1;
      epView.innerHTML = `
        <article class="epilogue-card">
          <div class="ep-head">
            <img class="ep-portrait" src="${portrait}" alt="${esc(card.name)}" />
            <div class="ep-meta">
              <div class="ep-kicker">${esc(card.epithet)}</div>
              <h2 class="ep-name">${esc(card.name)}</h2>
              <div class="ep-badges">
                <span class="ep-badge">👑 ${esc(card.classTitle)} · Lv.${card.level}</span>
                ${card.isCaptain ? '<span class="ep-badge">★ Squad Captain</span>' : ''}
                ${card.mvpCount > 0 ? `<span class="ep-badge">🏆 ${card.mvpCount}× Battle MVP</span>` : ''}
                ${card.bondA ? `<span class="ep-badge bond">♥ Rank-A Bond: ${esc(card.bondA.partnerName)}</span>` : ''}
              </div>
            </div>
          </div>
          <div class="ep-body">
            <p>${esc(card.soloText)}</p>
            ${card.pairedText ? `<p class="ep-paired">♥ ${esc(card.pairedText)}</p>` : ''}
            ${card.honorLine ? `<p class="ep-honor">✦ ${esc(card.honorLine)}</p>` : ''}
          </div>
          <div class="ep-foot">
            <div class="ep-dots" aria-hidden="true">${dots}</div>
            <div class="ep-actions">
              ${this.ending.index > 0 ? '<button class="btn-ghost" type="button" data-ec-prev="1">‹ Previous</button>' : ''}
              <button class="btn-primary" type="button" data-ec-next="1">
                ${isLast ? '✦ Roll Sovereign Credits ▸' : 'Next Hero ▸'}
              </button>
            </div>
          </div>
        </article>`;
    } else {
      epView.hidden = true;
      crView.hidden = false;
      kicker.textContent = 'SUNKEN CROWNS · SOVEREIGN EDITION';
      title.textContent = 'Wings of a Free Sky';
      const castHtml = HERO_ORDER.map((heroId) => {
        const def = HERO_DEFS[heroId];
        const p = this.ui.getPortraitUrl(def.spriteKey, 'happy') || this.ui.getPortraitUrl(def.spriteKey);
        return `
          <div class="cr-cast-item">
            <img src="${p}" alt="${esc(def.name)}" />
            <div><strong>${esc(def.name)}</strong><span>${esc(def.title)}</span></div>
          </div>`;
      }).join('');
      const antagonists = [
        ['Prince Alaric Aurelius', 'The Sun-Crowned Usurper', 'alaric'],
        ['Queen Ysolde & The Sky-Queen', 'Keepers of Mist-Hollow', 'drowned_queen'],
        ['Archon Valerius', 'Storm-Marshal of the Eastern Wall', 'archon_valerius'],
        ['High Inquisitor Vespera', 'Warden of the First Sky-Vault', 'inquisitor_vespera'],
      ]
        .map(([name, role, key]) => {
          const p = this.ui.getPortraitUrl(key);
          return `
            <div class="cr-cast-item">
              <img src="${p}" alt="${esc(name)}" />
              <div><strong>${esc(name)}</strong><span>${esc(role)}</span></div>
            </div>`;
        })
        .join('');
      const ostHtml = JUKEBOX_TRACKS.map(
        (t, idx) => `<div><span>${String(idx + 1).padStart(2, '0')}.</span> ${esc(t.title)}</div>`
      ).join('');
      const s = this.ending.summary;
      const statsHtml = [
        [s.chaptersCleared, 'Story Chapters'],
        [s.heroesRecruited, 'Fellowship Heroes'],
        [s.islandsUnited, 'Sky-Islands United'],
        [s.triadAlbum, 'Triad Cards Collected'],
        [s.bondsForged, 'Fellowship Bonds'],
        [s.bountiesAndContracts, 'Bounties & Contracts'],
        [s.featsEarned, 'Feats Earned'],
        [s.totalMvps, 'Battle MVPs'],
      ]
        .map(([val, lbl]) => `<div class="cr-stat"><b>${esc(val)}</b><span>${esc(lbl)}</span></div>`)
        .join('');

      crView.innerHTML = `
        <div class="credits-roll">
          <div class="cr-crest">✦ TALES OF THE MORNING STAR ✦</div>
          <h2 class="cr-logo">SUNKEN CROWNS</h2>
          <p class="cr-sub">An Illustrated Sky-Archipelago Tactical RPG</p>

          <section class="cr-section">
            <h3 class="cr-heading">Fellowship of the Morning Star</h3>
            <div class="cr-cast-grid">${castHtml}</div>
          </section>

          <section class="cr-section">
            <h3 class="cr-heading">Rulers &amp; Wardens of the Old Sky</h3>
            <div class="cr-cast-grid">${antagonists}</div>
          </section>

          <section class="cr-section">
            <h3 class="cr-heading">The Six United Sky-Islands</h3>
            <p class="cr-sub" style="margin:0;">
              ${WORLD_CITIES.map((c) => esc(c.name)).join(' · ')}
            </p>
          </section>

          <section class="cr-section">
            <h3 class="cr-heading">Original ${JUKEBOX_TRACKS.length}-Track Studio Orchestral Soundtrack</h3>
            <div class="cr-ost-list">${ostHtml}</div>
          </section>

          <section class="cr-section">
            <h3 class="cr-heading">Your Sovereign Journey · ${esc(s.reputationTitle)}</h3>
            <div class="cr-journey-grid">${statsHtml}</div>
          </section>

          <p class="cr-thanks">“No single crown holds the clouds—may the Morning Star light every sky you sail.”</p>
          <p class="cr-sub" style="margin-bottom:20px;">Thank You for Playing Sunken Crowns</p>
          <button id="btn-ec-finish" class="btn-primary" type="button" data-ec-finish="1">✦ Complete Finale</button>
        </div>`;
      crView.scrollTop = 0;
    }
  }

  handleEndingClick(e) {
    if (!this.ending) return;
    if (e.target.closest('#btn-ec-skip') || e.target.closest('[data-ec-finish]')) {
      sfx.select();
      this.finishEnding();
    } else if (e.target.closest('[data-ec-prev]')) {
      sfx.select();
      if (this.ending.index > 0) {
        this.ending.index--;
        this.renderEndingState();
      }
    } else if (e.target.closest('[data-ec-next]')) {
      sfx.select();
      if (this.ending.index < this.ending.epilogues.length - 1) {
        this.ending.index++;
        this.renderEndingState();
      } else {
        this.ending.phase = 'credits';
        this.renderEndingState();
      }
    }
  }

  finishEnding() {
    if (!this.ending) return;
    const { exitTrack, trackBefore } = this.ending;
    const target = exitTrack !== undefined ? exitTrack : trackBefore;
    if (target) music.play(target);
    this.cancel();
  }

  // =========================================================================
  // TITLE CARD AND CURTAIN
  // =========================================================================
  playChapterTitleCard({ code, title, subtitle }) {
    this.cancel();
    this.game.dialogueActive = true;
    byId('tc-code').textContent = code;
    byId('tc-title').textContent = title;
    byId('tc-sub').textContent = subtitle || '';
    replay(this.card, 'show');
    sfx.chapterCard();
    return new Promise((resolve) => {
      const timer = setTimeout(() => this.closeCard(), CARD_MS);
      this.closeCard = () => {
        clearTimeout(timer);
        this.closeCard = null;
        this.card.classList.remove('show');
        this.game.dialogueActive = false;
        resolve();
      };
    });
  }

  /** Draws the curtain, calls `onClosed` behind it and opens it again. */
  async playScreenTransition(label, onClosed) {
    if (this.isCurtainMoving) {
      onClosed?.();
      return;
    }
    const token = ++this.transitionToken;
    this.isCurtainMoving = true;
    byId('wipe-label').textContent = label;
    this.curtain.classList.add('active');
    await sleep(CURTAIN_MS);
    try {
      onClosed?.();
    } finally {
      await sleep(CURTAIN_MS);
      if (this.transitionToken === token) {
        this.curtain.classList.remove('active');
        this.isCurtainMoving = false;
      }
    }
  }

  // =========================================================================
  // CONTROL
  // =========================================================================
  skip() {
    if (!this.active) return false;
    this.closeCard?.();
    if (this.ending) this.finishEnding();
    else this.finish();
    return true;
  }

  cancel() {
    this.closeCard?.();
    this.clearAutoAdvance();
    this.stopTyping();
    voice.stop();
    this.transitionToken += 1;
    if (this.curtain) this.curtain.classList.remove('active');
    this.isCurtainMoving = false;
    if (this.ending) {
      const { resolve } = this.ending;
      this.ending = null;
      this.endingStage?.classList.remove('show');
      const ecMotes = byId('ec-particles');
      if (ecMotes) ecMotes.innerHTML = '';
      this.game.dialogueActive = false;
      this.resumeWalkIfNeeded();
      resolve();
      return;
    }
    const { scene } = this;
    if (!scene) return;
    this.scene = null;
    this.toggleBacklog(false, true);
    this.setSpeakingState(false);
    const csMotes = byId('cs-particles');
    if (csMotes) csMotes.innerHTML = '';
    this.theater.classList.remove('show', 'is-loading', 'is-backlog-open', 'is-narrator', 'fx-shake', 'fx-flash');
    this.game.dialogueActive = false;
    this.resumeWalkIfNeeded();
    scene.resolve();
  }

  handleKey(e) {
    if (!this.active) return false;
    const key = e.key.toLowerCase();
    if (this.ending) {
      if (e.key === 'Escape') {
        this.finishEnding();
      } else if (this.ending.phase === 'credits') {
        if (e.key === 'Enter') {
          this.finishEnding();
        } else if ([' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'].includes(e.key)) {
          const crView = byId('ec-credits-view');
          if (crView) {
            const delta =
              e.key === 'ArrowUp' ? -90
              : e.key === 'ArrowDown' ? 90
              : e.key === 'PageUp' ? -Math.max(240, crView.clientHeight * 0.7)
              : Math.max(240, crView.clientHeight * 0.7);
            crView.scrollBy({ top: delta, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
          }
        } else {
          return true;
        }
      } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        sfx.select();
        if (this.ending.index < this.ending.epilogues.length - 1) {
          this.ending.index++;
          this.renderEndingState();
        } else {
          this.ending.phase = 'credits';
          this.renderEndingState();
        }
      } else if (e.key === 'ArrowLeft' && this.ending.index > 0) {
        sfx.select();
        this.ending.index--;
        this.renderEndingState();
      } else {
        return true;
      }
      e.preventDefault();
      return true;
    }

    if (e.key === 'Escape') {
      if (this.backlogOpen) this.toggleBacklog(false);
      else this.skip();
    } else if (key === 'l' && this.scene) {
      this.toggleBacklog();
    } else if (key === 'a' && this.scene) {
      this.cycleAutoMode();
    } else if (key === 'v' && this.scene?.currentClipId) {
      this.replayCurrentVoice();
    } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight' || key === 'e') {
      if (this.backlogOpen) this.toggleBacklog(false);
      else if (this.closeCard) this.closeCard();
      else this.advance();
    } else {
      return true;
    }
    e.preventDefault();
    return true;
  }
}
