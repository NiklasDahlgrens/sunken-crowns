// Crisp Synthesized Retro-Tactical SFX via Web Audio API

import { settings } from './settings.js';

class SoundFX {
  constructor() {
    this.ctx = null;
  }

  get muted() {
    return settings.get('muted');
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, dur, type = 'triangle', vol = 0.075, slideTo = null, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  select() { this.tone(540, 0.065, 'triangle', 0.065, 760); }
  undo() { this.tone(480, 0.08, 'sine', 0.06, 310); }
  step() { this.tone(240, 0.055, 'sine', 0.055, 340); }
  rotate() { this.tone(360, 0.055, 'sine', 0.04, 470); }
  buy() {
    this.tone(660, 0.07, 'triangle', 0.07, 880, 0);
    this.tone(990, 0.12, 'triangle', 0.07, 1180, 0.06);
  }
  slash() {
    this.tone(330, 0.11, 'sawtooth', 0.055, 110);
    this.tone(700, 0.08, 'square', 0.035, 250, 0.025);
  }
  gunblade() {
    this.tone(280, 0.09, 'sawtooth', 0.07, 90);
    this.tone(180, 0.16, 'square', 0.07, 55, 0.06);
    this.tone(920, 0.07, 'triangle', 0.05, 320, 0.06);
  }
  hawk() {
    this.tone(1240, 0.14, 'triangle', 0.06, 780);
    this.tone(860, 0.12, 'sine', 0.05, 1340, 0.07);
  }
  jump() {
    this.tone(240, 0.16, 'triangle', 0.065, 680);
    this.tone(520, 0.18, 'sawtooth', 0.06, 110, 0.22);
  }
  spell() {
    [523, 659, 784, 1046].forEach((n, i) => this.tone(n, 0.18, 'triangle', 0.06, n * 1.08, i * 0.045));
  }
  heal() {
    [587, 740, 880, 1175].forEach((n, i) => this.tone(n, 0.22, 'sine', 0.065, n * 1.03, i * 0.055));
  }
  hit() { this.tone(165, 0.13, 'square', 0.055, 72); }
  crit() {
    this.tone(210, 0.14, 'square', 0.07, 80);
    this.tone(880, 0.14, 'triangle', 0.06, 1320, 0.03);
  }
  levelUp() {
    [523, 659, 784, 1046, 1318].forEach((n, i) => this.tone(n, 0.22, 'triangle', 0.075, null, i * 0.075));
  }
  victory() {
    [523, 659, 784, 1046, 987, 1046].forEach((n, i) => this.tone(n, 0.26, 'triangle', 0.08, null, i * 0.1));
  }
  cardPick() { this.tone(620, 0.05, 'triangle', 0.055, 820); }
  cardPlace() {
    this.tone(190, 0.06, 'sine', 0.08, 120);
    this.tone(420, 0.05, 'triangle', 0.04, 520, 0.015);
  }
  cardFlip() {
    this.tone(540, 0.075, 'triangle', 0.065, 920);
  }
  cardCombo() {
    [587, 784, 987, 1175].forEach((n, i) => this.tone(n, 0.14, 'triangle', 0.07, n * 1.04, i * 0.05));
  }
  cardDraw() {
    this.tone(440, 0.12, 'sine', 0.06, 392);
    this.tone(392, 0.18, 'sine', 0.06, 349, 0.1);
  }

  // Final names of the richer sound set. They fall back to the classic sounds until each one is synthesized.
  bow() { this.select(); }
  bolt() { this.select(); }
  fire() { this.spell(); }
  frost() { this.spell(); }
  holy() { this.heal(); }
  wind() { this.hawk(); }
  thunder() { this.spell(); }
  tide() { this.spell(); }
  charge() { this.rotate(); }
  impact(heavy = false) { if (heavy) this.crit(); else this.hit(); }
  guard() { this.cardPlace(); }
  burn() { this.hit(); }
  land() { this.step(); }
  knockOut() { this.crit(); }
  bossPhase() { this.levelUp(); }
  turnStart() { this.rotate(); }
  defeat() { this.cardDraw(); }
  hover() {}
  open() { this.select(); }
  close() { this.undo(); }
  error() { this.undo(); }
  coin() { this.buy(); }
  equip() { this.cardPlace(); }
  anvil() { this.crit(); }
  packOpen() { this.cardCombo(); }
  cardReveal(rarity = 'common') { if (rarity === 'common') this.cardFlip(); else this.cardCombo(); }
  cardWin() { this.victory(); }
  cardLose() { this.cardDraw(); }
  footstep() {}
  quest() { this.buy(); }
  achievement() { this.levelUp(); }
  secret() { this.heal(); }
}

export const sfx = new SoundFX();
