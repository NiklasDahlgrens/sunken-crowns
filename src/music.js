// Zero-Dependency Procedural Web Audio JRPG Soundtrack Engine
// 4 Distinct Themes: 'town' (Pastoral Harp & Flute), 'triad' (Upbeat Groove), 'battle' (Heroic Tactical March), 'mystic' (Starlit Celesta)

const NOTE_FREQ = {
  C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.00, A2: 110.00, Bb2: 116.54, B2: 123.47,
  C3: 130.81, Cs3: 138.59, D3: 146.83, E3: 164.81, F3: 174.61, Fs3: 185.00, G3: 196.00, Gs3: 207.65, A3: 220.00, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, Ds4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Gs4: 415.30, A4: 440.00, As4: 466.16, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.00, B5: 987.77,
};

const THEMES = {
  // Warm FF8 Balamb-style Acoustic Harp & Flute Pastoral Waltz (D Major)
  town: {
    bpm: 102,
    stepsPerBar: 16,
    bass: ['D3', null, null, null, 'A2', null, null, null, 'B2', null, null, null, 'G2', null, 'A2', null],
    arp:  ['D4', 'Fs4', 'A4', 'D5', 'A3', 'E4', 'A4', 'Cs5', 'B3', 'D4', 'Fs4', 'B4', 'G3', 'B3', 'D4', 'A4'],
    lead: ['Fs5', null, 'E5', 'D5', 'E5', null, null, 'A4', 'D5', null, 'Cs5', 'B4', 'A4', null, 'Fs4', null],
    leadWave: 'sine',
    arpWave: 'triangle',
    perc: false,
  },
  // Upbeat "Shuffle or Boogie"-inspired Triple Triad Groove! (E Minor Funky Shuffle)
  triad: {
    bpm: 124,
    stepsPerBar: 16,
    bass: ['E2', null, 'G2', 'A2', 'B2', null, 'A2', 'G2', 'E2', null, 'D2', 'E2', 'G2', null, 'A2', 'B2'],
    arp:  ['E4', null, 'B4', null, 'G4', 'E4', null, 'D4', 'E4', null, 'B4', 'D5', 'B4', null, 'A4', 'G4'],
    lead: ['E5', null, 'D5', 'B4', null, 'A4', 'G4', 'A4', 'B4', null, 'E5', null, 'D5', 'B4', 'A4', null],
    leadWave: 'triangle',
    arpWave: 'triangle',
    perc: true,
  },
  // Heroic FFT-style Orchestral Tactical March (D Minor)
  battle: {
    bpm: 118,
    stepsPerBar: 16,
    bass: ['D2', null, 'D2', 'A2', 'D2', null, 'F2', 'G2', 'Bb2', null, 'Bb2', 'F2', 'A2', null, 'G2', 'A2'],
    arp:  ['D4', 'F4', 'A4', 'D4', 'D4', 'F4', 'A4', 'C5', 'Bb3', 'D4', 'F4', 'Bb4', 'A3', 'Cs4', 'E4', 'A4'],
    lead: ['A4', null, 'D5', null, 'F5', 'E5', 'D5', 'C5', 'D5', null, 'Bb4', 'A4', 'A4', null, 'E4', null],
    leadWave: 'sawtooth',
    arpWave: 'triangle',
    perc: true,
  },
  // Ethereal Starlit Observatory / Mist-Hollow Celesta & Pads (F# Lydian)
  mystic: {
    bpm: 82,
    stepsPerBar: 16,
    bass: ['Fs3', null, null, null, 'Cs3', null, null, null, 'B2', null, null, null, 'Gs3', null, null, null],
    arp:  ['Fs4', 'Cs5', 'As4', 'Fs5', 'E4', 'B4', 'Gs4', 'E5', 'B3', 'Fs4', 'Ds4', 'B4', 'Cs4', 'Gs4', 'E4', 'Cs5'],
    lead: ['Cs5', null, null, 'B4', 'Gs4', null, 'Fs4', null, 'B4', null, 'Cs5', null, 'Gs4', null, null, null],
    leadWave: 'sine',
    arpWave: 'sine',
    perc: false,
  },
};

class MusicEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.enabled = true;
    this.muted = false;
    this.currentTheme = null;
    this.stepIdx = 0;
    this.timer = null;
    this.startedByUser = false;

    // Unlock audio cleanly on very first user gesture so browsers never throw autoplay warnings
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.startedByUser = true;
        if (this.currentTheme && this.enabled && !this.muted && !this.timer) {
          this.startLoop();
        }
      };
      window.addEventListener('pointerdown', unlock, { once: true });
      window.addEventListener('keydown', unlock, { once: true });
    }
  }

  ensureCtx() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.13;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTheme(themeKey) {
    if (!THEMES[themeKey]) return;
    if (this.currentTheme === themeKey && this.timer) return;
    this.currentTheme = themeKey;
    this.stepIdx = 0;
    this.stopLoop();
    if (this.enabled && !this.muted && this.startedByUser) {
      this.startLoop();
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.muted || !this.enabled) {
      this.stopLoop();
    } else if (this.currentTheme && this.startedByUser) {
      this.startLoop();
    }
  }

  toggleEnabled() {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.stopLoop();
    } else if (this.currentTheme && !this.muted) {
      this.startedByUser = true;
      this.startLoop();
    }
    return this.enabled;
  }

  stopLoop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  startLoop() {
    this.stopLoop();
    const theme = THEMES[this.currentTheme];
    if (!theme) return;
    const stepMs = Math.round((60 / theme.bpm / 4) * 1000);
    this.timer = setInterval(() => this.tick(), stepMs);
  }

  playVoice(freq, dur, wave, vol, filterHz = 2200) {
    if (!freq || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  playPerc(isAccent) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isAccent ? 135 : 92, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.08);
    gain.gain.setValueAtTime(isAccent ? 0.24 : 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  tick() {
    if (!this.enabled || this.muted || !this.currentTheme) return;
    const ctx = this.ensureCtx();
    if (!ctx || ctx.state !== 'running') return;
    const theme = THEMES[this.currentTheme];
    const i = this.stepIdx % theme.stepsPerBar;
    const stepSec = 60 / theme.bpm / 4;

    const bassNote = theme.bass[i];
    if (bassNote && NOTE_FREQ[bassNote]) {
      this.playVoice(NOTE_FREQ[bassNote], stepSec * 2.4, 'triangle', 0.32, 650);
    }

    const arpNote = theme.arp[i];
    if (arpNote && NOTE_FREQ[arpNote]) {
      this.playVoice(NOTE_FREQ[arpNote], stepSec * 1.4, theme.arpWave, 0.16, 1800);
    }

    const leadNote = theme.lead[i];
    if (leadNote && NOTE_FREQ[leadNote]) {
      const filt = theme.leadWave === 'sawtooth' ? 1150 : 2400;
      const vol = theme.leadWave === 'sawtooth' ? 0.13 : 0.22;
      this.playVoice(NOTE_FREQ[leadNote], stepSec * 2.1, theme.leadWave, vol, filt);
    }

    if (theme.perc && i % 4 === 0) {
      this.playPerc(i === 0 || i === 8);
    }

    this.stepIdx = (this.stepIdx + 1) % 64;
  }
}

export const music = new MusicEngine();
