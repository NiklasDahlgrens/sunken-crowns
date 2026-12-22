// Sunken Crowns — Full-Screen Illustrated JRPG Cutscene Theater, Chapter Title Cards & Screen Transitions

import { STORY_CUTSCENES } from './data/cutscenes.js';
import { sfx } from './sfx.js';
import { music } from './music.js';

export class CutsceneEngine {
  constructor(ui) {
    this.ui = ui;
    this.game = ui.game;
    this.active = false;
    this.beats = [];
    this.beatIdx = 0;
    this.onComplete = null;
    this.typingTimer = null;
    this.fullText = '';
    this.charIdx = 0;
    this.leftActor = null;
    this.rightActor = null;
    this.preloadCGs();
    this.bindEvents();
  }

  preloadCGs() {
    Object.values(STORY_CUTSCENES).forEach((cs) => {
      const img = new Image();
      img.src = cs.cgUrl;
    });
  }

  get els() {
    if (!this._els) {
      this._els = {
        theater: document.getElementById('cutscene-theater'),
        cgImg: document.getElementById('cs-cg-img'),
        particles: document.getElementById('cs-particles'),
        headerKicker: document.getElementById('cs-header-kicker'),
        headerTitle: document.getElementById('cs-header-title'),
        portLeft: document.getElementById('cs-port-left'),
        portRight: document.getElementById('cs-port-right'),
        speaker: document.getElementById('cs-speaker'),
        role: document.getElementById('cs-role'),
        counter: document.getElementById('cs-counter'),
        text: document.getElementById('cs-text'),
        btnNext: document.getElementById('btn-cs-next'),
        btnSkip: document.getElementById('btn-cs-skip'),
        titleCard: document.getElementById('chapter-title-card'),
        tcCode: document.getElementById('tc-code'),
        tcTitle: document.getElementById('tc-title'),
        tcSub: document.getElementById('tc-sub'),
        wipe: document.getElementById('scene-transition-wipe'),
        wipeLabel: document.getElementById('wipe-label'),
      };
    }
    return this._els;
  }

  bindEvents() {
    window.addEventListener('DOMContentLoaded', () => {});
    // Delegated click handlers bound lazily on first use or immediately if DOM ready
    const wire = () => {
      const e = this.els;
      if (!e.theater || e.theater.dataset.wired) return;
      e.theater.dataset.wired = '1';
      e.btnNext?.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.advance();
      });
      e.btnSkip?.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.finish();
      });
      e.theater.addEventListener('click', (ev) => {
        if (ev.target.closest('button')) return;
        this.advance();
      });
    };
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', wire);
    } else {
      wire();
    }
  }

  spawnParticles(theme = 'dawn') {
    const host = this.els.particles;
    if (!host) return;
    host.innerHTML = '';
    const colors =
      theme === 'embers'
        ? ['#ff6b3d', '#ffd466', '#ff3b2e']
        : theme === 'crystal'
        ? ['#6ef8ff', '#ffe48a', '#9bf7e4']
        : theme === 'sparks'
        ? ['#ffe478', '#ff9b48', '#ffffff']
        : ['#fff7d4', '#ffe48a', '#b6f2ff'];
    for (let i = 0; i < 20; i++) {
      const dot = document.createElement('span');
      dot.className = 'cs-mote';
      dot.style.left = `${Math.random() * 100}%`;
      dot.style.top = `${15 + Math.random() * 80}%`;
      const sz = 3 + Math.random() * 5;
      dot.style.width = `${sz}px`;
      dot.style.height = `${sz}px`;
      dot.style.background = colors[i % colors.length];
      dot.style.animationDelay = `${(Math.random() * 4).toFixed(2)}s`;
      dot.style.animationDuration = `${(3.5 + Math.random() * 4).toFixed(2)}s`;
      host.appendChild(dot);
    }
  }

  playCutscene(cutsceneId) {
    const cs = STORY_CUTSCENES[cutsceneId];
    if (!cs || !this.els.theater) return Promise.resolve();
    this.stopTyping();

    this.active = true;
    this.game.dialogueActive = true;
    this.beats = cs.beats || [];
    this.beatIdx = 0;
    this.leftActor = null;
    this.rightActor = null;

    const e = this.els;
    e.cgImg.src = cs.cgUrl;
    e.cgImg.classList.remove('pan-anim');
    void e.cgImg.offsetWidth;
    e.cgImg.classList.add('pan-anim');

    e.headerKicker.textContent = cs.chapterCode;
    e.headerTitle.textContent = cs.title;
    e.portLeft.className = 'cs-portrait left hidden';
    e.portRight.className = 'cs-portrait right hidden';
    this.spawnParticles(cs.particleTheme);

    if (cs.musicTheme) music.playTheme(cs.musicTheme);
    e.theater.classList.add('show');
    this.renderBeat();

    return new Promise((resolve) => {
      this.onComplete = resolve;
    });
  }

  stopTyping() {
    if (this.typingTimer) {
      clearInterval(this.typingTimer);
      this.typingTimer = null;
    }
  }

  renderBeat() {
    this.stopTyping();
    const beat = this.beats[this.beatIdx];
    if (!beat) {
      this.finish();
      return;
    }

    const e = this.els;
    const isRight = beat.side === 'right';
    const mood = beat.mood || 'neutral';
    const portUrl = this.ui.getPortraitUrl(beat.spriteKey, mood);

    if (isRight) {
      this.rightActor = { spriteKey: beat.spriteKey, url: portUrl };
      if (portUrl) e.portRight.src = portUrl;
      e.portRight.className = 'cs-portrait right active';
      e.portLeft.className = this.leftActor ? 'cs-portrait left dimmed' : 'cs-portrait left hidden';
    } else {
      this.leftActor = { spriteKey: beat.spriteKey, url: portUrl };
      if (portUrl) e.portLeft.src = portUrl;
      e.portLeft.className = 'cs-portrait left active';
      e.portRight.className = this.rightActor ? 'cs-portrait right dimmed' : 'cs-portrait right hidden';
    }

    e.speaker.textContent = beat.speaker;
    e.role.textContent = beat.title || '';
    e.counter.textContent = `${this.beatIdx + 1} / ${this.beats.length}`;
    e.btnNext.textContent = this.beatIdx === this.beats.length - 1 ? 'Continue ⚔' : 'Next ▸';

    // Dramatic screen cues
    if (beat.fx === 'shake') {
      e.theater.classList.remove('fx-shake');
      void e.theater.offsetWidth;
      e.theater.classList.add('fx-shake');
    } else if (beat.fx === 'flash') {
      e.theater.classList.remove('fx-flash');
      void e.theater.offsetWidth;
      e.theater.classList.add('fx-flash');
      sfx.cutin(isRight);
    }

    this.fullText = beat.line;
    this.charIdx = 0;
    e.text.textContent = '';

    let blipTick = 0;
    this.typingTimer = setInterval(() => {
      this.charIdx += 2;
      blipTick++;
      if (blipTick % 3 === 1) {
        sfx.voiceBlip(beat.spriteKey, mood);
      }
      if (this.charIdx >= this.fullText.length) {
        e.text.textContent = this.fullText;
        this.stopTyping();
      } else {
        e.text.textContent = this.fullText.slice(0, this.charIdx);
      }
    }, 18);
  }

  advance() {
    if (!this.active) return;
    if (this.typingTimer) {
      this.stopTyping();
      this.els.text.textContent = this.fullText;
      return;
    }
    sfx.select();
    this.beatIdx++;
    if (this.beatIdx >= this.beats.length) {
      this.finish();
    } else {
      this.renderBeat();
    }
  }

  finish() {
    this.stopTyping();
    this.active = false;
    this.game.dialogueActive = false;
    this.els.theater?.classList.remove('show', 'fx-shake', 'fx-flash');
    const cb = this.onComplete;
    this.onComplete = null;
    if (cb) cb();
  }

  // Sweeping Fire Emblem / Final Fantasy Tactics Chapter Opening Title Card!
  playChapterTitleCard(chapter) {
    const e = this.els;
    if (!e.titleCard || !chapter) return Promise.resolve();
    e.tcCode.textContent = chapter.code;
    e.tcTitle.textContent = chapter.title;
    e.tcSub.textContent = chapter.subtitle || '';
    e.titleCard.classList.remove('show');
    void e.titleCard.offsetWidth;
    e.titleCard.classList.add('show');
    sfx.chapterCard();

    return new Promise((resolve) => {
      let done = false;
      const close = () => {
        if (done) return;
        done = true;
        clearTimeout(t);
        e.titleCard.removeEventListener('pointerdown', close);
        e.titleCard.classList.remove('show');
        resolve();
      };
      e.titleCard.addEventListener('pointerdown', close, { once: true });
      const t = setTimeout(close, 1650);
    });
  }

  // Silky stylized golden-curtain screen wipe between cities, map & battles!
  async playScreenTransition(label = '', onMidpoint = null) {
    const e = this.els;
    if (!e.wipe) {
      if (onMidpoint) onMidpoint();
      return;
    }
    e.wipeLabel.textContent = label || '';
    e.wipe.classList.remove('active');
    void e.wipe.offsetWidth;
    e.wipe.classList.add('active');
    await new Promise((r) => setTimeout(r, 175));
    if (onMidpoint) onMidpoint();
    await new Promise((r) => setTimeout(r, 225));
    e.wipe.classList.remove('active');
  }
}
