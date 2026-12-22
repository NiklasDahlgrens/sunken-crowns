import { STORY_CUTSCENES } from './data/cutscenes.js';
import { music } from './music.js';
import { prefersReducedMotion } from './settings.js';
import { sfx } from './sfx.js';
import { voice } from './voice.js';

// The story theater: painted scenes with two speakers, the title card of a chapter and the curtain between places.

const MS_PER_LETTER = 9;
const LETTERS_PER_BLIP = 6;
const CARD_MS = 1650;
const CURTAIN_MS = 175; // until the curtain is closed
const MOTES = 20;
const MOTE_COLORS = {
  dawn: ['#fff7d4', '#ffe48a', '#b6f2ff'],
  embers: ['#ff6b3d', '#ffd466', '#ff3b2e'],
  crystal: ['#6ef8ff', '#ffe48a', '#9bf7e4'],
  sparks: ['#ffe478', '#ff9b48', '#ffffff'],
};
const SCENE_TRACKS = {
  town: 'city:banaue_aerie',
  port_solis: 'city:port_solis',
  mystic: 'city:observatory_quarter',
  title: 'title',
  battle: 'battle',
};

const byId = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Starts a CSS animation again from its beginning. */
function replay(element, name) {
  element.classList.remove(name);
  void element.offsetWidth;
  element.classList.add(name);
}

export class CutsceneEngine {
  constructor(ui) {
    this.ui = ui;
    this.game = ui.game;
    this.scene = null; // { beats, index, onStage: { left, right }, trackBefore, resolve }
    this.closeCard = null; // while a title card is shown
    this.isCurtainMoving = false;
    this.typingTimer = null;

    this.theater = byId('cutscene-theater');
    this.portraits = { left: byId('cs-port-left'), right: byId('cs-port-right') };
    this.text = byId('cs-text');
    this.card = byId('chapter-title-card');
    this.curtain = byId('scene-transition-wipe');
    this.theater.addEventListener('click', (e) => {
      if (e.target.closest('#btn-cs-skip')) this.finish();
      else this.advance();
    });
    this.card.addEventListener('pointerdown', () => this.closeCard?.());
  }

  get active() {
    return !!(this.scene || this.closeCard);
  }

  // =========================================================================
  // PAINTED SCENES
  // =========================================================================
  /** Resolves when the scene is over, also when it was skipped or its screen was left. */
  playCutscene(id) {
    if (!Object.hasOwn(STORY_CUTSCENES, id)) return Promise.resolve();
    this.cancel();
    const { beats, cgUrl, chapterCode, title, particleTheme, musicTheme } = STORY_CUTSCENES[id];
    this.game.dialogueActive = true;
    const picture = byId('cs-cg-img');
    picture.src = cgUrl;
    replay(picture, 'pan-anim');
    byId('cs-header-kicker').textContent = chapterCode;
    byId('cs-header-title').textContent = title;
    this.scatterMotes(MOTE_COLORS[particleTheme] || MOTE_COLORS.dawn);
    const trackBefore = music.current;
    if (SCENE_TRACKS[musicTheme]) music.play(SCENE_TRACKS[musicTheme]);
    voice.preload(beats.map((_, i) => `cs_${id}_${i}`));
    this.theater.classList.add('show');
    return new Promise((resolve) => {
      this.scene = { id, beats, index: 0, onStage: {}, trackBefore, resolve };
      this.renderBeat();
    });
  }

  scatterMotes(colors) {
    byId('cs-particles').innerHTML = Array.from({ length: MOTES }, (_, i) => {
      const size = 3 + Math.random() * 5;
      return `<span class="cs-mote" style="left:${Math.random() * 100}%;top:${15 + Math.random() * 80}%;
        width:${size}px;height:${size}px;background:${colors[i % colors.length]};
        animation-delay:${Math.random() * 4}s;animation-duration:${3.5 + Math.random() * 4}s"></span>`;
    }).join('');
  }

  renderBeat() {
    const { beats, index, onStage } = this.scene;
    const beat = beats[index];
    const side = beat.side === 'right' ? 'right' : 'left';
    const mood = beat.mood || 'neutral';
    onStage[side] = true;
    this.portraits[side].src = this.ui.getPortraitUrl(beat.spriteKey, mood);
    for (const [place, portrait] of Object.entries(this.portraits)) {
      const look = place === side ? 'active' : onStage[place] ? 'dimmed' : 'hidden';
      portrait.className = `cs-portrait ${place} ${look}`;
    }
    byId('cs-speaker').textContent = beat.speaker;
    byId('cs-role').textContent = beat.title || '';
    byId('cs-counter').textContent = `${index + 1} / ${beats.length}`;
    byId('btn-cs-next').textContent = index === beats.length - 1 ? 'Continue ⚔' : 'Next ▸';
    if (beat.fx) replay(this.theater, `fx-${beat.fx}`);
    if (beat.fx === 'flash') sfx.cutin();
    const voiced = voice.play(`cs_${this.scene.id}_${index}`);
    this.type(beat, mood, voiced);
  }

  type({ line, spriteKey }, mood, voiced = false) {
    this.stopTyping();
    if (prefersReducedMotion()) {
      this.text.textContent = line;
      return;
    }
    this.text.textContent = '';
    const start = performance.now();
    let blips = 0;
    this.typingTimer = setInterval(() => {
      const shown = (performance.now() - start) / MS_PER_LETTER;
      this.text.textContent = line.slice(0, shown);
      if (shown >= line.length) {
        this.stopTyping();
      } else if (!voiced && shown > blips * LETTERS_PER_BLIP) {
        blips = Math.ceil(shown / LETTERS_PER_BLIP);
        sfx.speak(spriteKey, mood);
      }
    }, 18);
  }

  stopTyping() {
    clearInterval(this.typingTimer);
    this.typingTimer = null;
  }

  /** Completes the line that is being typed, or goes on to the next one. */
  advance() {
    const { scene } = this;
    if (!scene) return;
    sfx.select();
    if (this.typingTimer) {
      this.stopTyping();
      this.text.textContent = scene.beats[scene.index].line;
      return;
    }
    scene.index++;
    if (scene.index < scene.beats.length) this.renderBeat();
    else this.finish();
  }

  finish() {
    if (!this.scene) return;
    music.play(this.scene.trackBefore);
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
    if (this.isCurtainMoving) return;
    this.isCurtainMoving = true;
    byId('wipe-label').textContent = label;
    this.curtain.classList.add('active');
    await sleep(CURTAIN_MS);
    try {
      onClosed();
    } finally {
      await sleep(CURTAIN_MS);
      this.curtain.classList.remove('active');
      this.isCurtainMoving = false;
    }
  }

  // =========================================================================
  // CONTROL
  // =========================================================================
  /** Ends whatever is on stage. False when there was nothing. */
  skip() {
    if (!this.active) return false;
    this.closeCard?.();
    this.finish();
    return true;
  }

  /** Clears the stage and leaves the music to whoever takes over. */
  cancel() {
    this.closeCard?.();
    const { scene } = this;
    if (!scene) return;
    this.scene = null;
    this.stopTyping();
    voice.stop();
    this.theater.classList.remove('show', 'fx-shake', 'fx-flash');
    this.game.dialogueActive = false;
    scene.resolve();
  }

  /** True when the key belonged to the theater. */
  handleKey(e) {
    if (!this.active) return false;
    if (e.key === 'Escape') this.skip();
    else if (e.key === ' ' || e.key === 'Enter') this.closeCard ? this.closeCard() : this.advance();
    else return true;
    e.preventDefault();
    return true;
  }
}
