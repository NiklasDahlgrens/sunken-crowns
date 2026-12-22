// Crisp Synthesized Retro-Tactical SFX via Web Audio API

class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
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
  cutin(isBoss = false) {
    // Crisp Fire Emblem metallic blade "SHING!" + dramatic rising hero/boss chord
    this.tone(isBoss ? 740 : 980, 0.11, 'sawtooth', 0.055, isBoss ? 1480 : 1960, 0);
    this.tone(isBoss ? 1480 : 1860, 0.22, 'triangle', 0.06, isBoss ? 1120 : 2480, 0.04);
    const chord = isBoss ? [220, 261.6, 329.6, 440] : [293.7, 440, 587.3, 880];
    chord.forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.05, f * 1.02, 0.03 + i * 0.025));
  }
  redSpiral() {
    // Iconic FFXII Red Spiral Quickening ascending flame cyclone + impact roar!
    [220, 293.7, 370, 440, 587.3, 740, 880].forEach((f, i) => {
      this.tone(f, 0.16, 'sawtooth', 0.048, f * 1.18, i * 0.038);
    });
    this.tone(140, 0.28, 'square', 0.075, 58, 0.24);
  }
  chapterCard() {
    // Resonant JRPG Chapter Title Card harp + warm brass swell
    [293.7, 440, 587.3, 740, 880].forEach((f, i) => {
      this.tone(f, 0.42, 'triangle', 0.055, f * 1.005, i * 0.065);
    });
    this.tone(146.8, 0.65, 'sine', 0.065, 146.8, 0);
  }
  windDash() {
    this.tone(680, 0.11, 'sine', 0.045, 1280);
    this.tone(440, 0.14, 'triangle', 0.04, 880, 0.03);
  }
  iceShatter() {
    [1320, 1760, 2093, 1568].forEach((f, i) => {
      this.tone(f, 0.12, 'triangle', 0.045, f * 0.85, i * 0.035);
    });
  }
  meteorCrash() {
    this.tone(420, 0.22, 'sawtooth', 0.05, 95, 0);
    this.tone(130, 0.34, 'square', 0.075, 42, 0.18);
  }
  // Fire Emblem / Triangle Strategy-inspired character vocal-cadence dialogue blips
  voiceBlip(spriteKey = 'tala', mood = 'neutral') {
    const profiles = {
      tala:   { base: 520, wave: 'sine',     vol: 0.032 },
      kaelen: { base: 295, wave: 'triangle', vol: 0.035 },
      astrid: { base: 440, wave: 'triangle', vol: 0.032 },
      lucian: { base: 265, wave: 'triangle', vol: 0.033 },
      elowen: { base: 590, wave: 'sine',     vol: 0.030 },
      corvus: { base: 215, wave: 'sawtooth', vol: 0.022 },
      vaan:   { base: 465, wave: 'triangle', vol: 0.034 },
      alaric: { base: 250, wave: 'triangle', vol: 0.038 },
      soldier:{ base: 225, wave: 'square',   vol: 0.022 },
      enemy_archer: { base: 340, wave: 'triangle', vol: 0.028 },
      enemy_mage:   { base: 235, wave: 'sawtooth', vol: 0.022 },
    };
    const p = profiles[spriteKey] || profiles.tala;
    const moodMult =
      mood === 'fierce' ? 1.12 : mood === 'happy' ? 1.07 : mood === 'surprised' ? 1.18 : mood === 'thoughtful' ? 0.92 : 1.0;
    const jitter = 0.93 + Math.random() * 0.14;
    const f = p.base * moodMult * jitter;
    this.tone(f, 0.048, p.wave, p.vol, f * (mood === 'surprised' ? 1.12 : 0.96));
  }
}

export const sfx = new SoundFX();
