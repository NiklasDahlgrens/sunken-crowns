// The one audio graph of the game. Effects and music have a bus each (volume and echo) and share a compressor.
// The first gesture of the player creates the context. It sleeps while nothing may be heard, that is while the
// game is muted or its tab is hidden: the audio clock stops, so the music goes on later exactly where it was.

import { settings } from '../settings.js';
import { createRandom } from './synth.js';

const GESTURES = ['pointerdown', 'pointerup', 'keydown'];
const FADE = 0.015; // seconds: immediate to the ear, but without a click
const FULL = 0.72; // level behind the compressor: even three heavy blows at once must not clip
const HALL = 1.5; // seconds of echo behind the music
const ROOM = 0.7; // and behind the effects

/** Stereo noise that fades, the high frequencies first: the echo of a room. */
function createEcho(context, seconds) {
  const length = Math.ceil(seconds * context.sampleRate);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  const decay = Math.exp(-6.9 / length);
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    const random = createRandom(channel + 1);
    let [smooth, level] = [0, 1];
    for (let i = 0; i < length; i++) {
      smooth += (random() * 2 - 1 - smooth) * (0.03 + 0.6 * (1 - i / length) ** 3);
      samples[i] = smooth * level;
      level *= decay;
    }
  }
  return buffer;
}

function createBus(context, echoSeconds, { lazyEcho = false } = {}) {
  const input = context.createGain();
  if (!lazyEcho) {
    const echo = context.createConvolver();
    echo.buffer = createEcho(context, echoSeconds);
    echo.connect(input);
    return { input, echo };
  }
  let echoNode = null;
  return {
    input,
    get echo() {
      if (!echoNode) {
        echoNode = context.createConvolver();
        echoNode.buffer = createEcho(context, echoSeconds);
        echoNode.connect(input);
      }
      return echoNode;
    },
  };
}

/** The ear hears level as a curve, so half the slider is a quarter of the gain. */
const volumeOf = (setting) => settings.get(setting) ** 2;

/** Builds the graph in any audio context, so that a check can also render it offline. */
export function createGraph(context) {
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.knee.value = 12;
  compressor.ratio.value = 8;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.2;
  const output = context.createGain();
  output.gain.value = FULL;
  compressor.connect(output).connect(context.destination);

  const effects = createBus(context, ROOM);
  effects.input.gain.value = volumeOf('sfxVolume');
  effects.input.connect(compressor);
  const music = createBus(context, HALL, { lazyEcho: true });
  music.input.gain.value = volumeOf('musicVolume');
  music.input.connect(compressor);
  return { context, compressor, output, effects, music };
}

class Mixer {
  constructor() {
    this.graph = null; // see createGraph; null until the first gesture
    this.ready = new Promise((resolve) => (this.announce = resolve)); // settles when the graph exists
    this.unlocked = false;
    this.ducked = false;
    this.sleepTimer = null;
    this.listeners = [];
    if (typeof window === 'undefined') return;
    for (const type of GESTURES) {
      window.addEventListener(type, () => this.unlock(), { capture: true, passive: true });
    }
    document.addEventListener('visibilitychange', () => this.update());
    settings.onChange(() => this.update());
  }

  get audible() {
    return Boolean(this.graph) && !settings.get('muted') && !document.hidden;
  }

  /** Calls `fn` whenever the graph appears or a setting changes. */
  onUpdate(fn) {
    this.listeners.push(fn);
  }

  unlock() {
    this.unlocked = true;
    if (!this.graph) {
      if (!settings.get('muted')) this.update();
    } else if (this.audible && this.graph.context.state !== 'running') {
      this.update();
    }
  }

  /** Ducks music gently while a voiced line is playing. */
  setDuck(ducked) {
    const next = Boolean(ducked);
    if (this.ducked === next) return;
    this.ducked = next;
    this.update();
  }

  update() {
    if (!this.graph && this.unlocked && !settings.get('muted')) this.open();
    if (!this.graph) return;
    const { context, output, effects, music } = this.graph;
    const fadeTo = (param, value) => param.setTargetAtTime(value, context.currentTime, FADE);
    fadeTo(output.gain, this.audible ? FULL : 0);
    fadeTo(effects.input.gain, volumeOf('sfxVolume'));
    fadeTo(music.input.gain, volumeOf('musicVolume') * (this.ducked ? 0.34 : 1));
    clearTimeout(this.sleepTimer);
    if (this.audible) context.resume().catch(() => {});
    else this.sleepTimer = setTimeout(() => context.suspend().catch(() => {}), FADE * 6000);
    this.listeners.forEach((fn) => fn());
  }

  open() {
    this.unlocked = false; // if there is no audio, only the next gesture tries again
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    try {
      if (!AudioCtx) return;
      this.graph = createGraph(new AudioCtx());
      this.announce();
    } catch {
      // No audio device: the game stays silent.
    }
  }
}

export const mixer = new Mixer();
