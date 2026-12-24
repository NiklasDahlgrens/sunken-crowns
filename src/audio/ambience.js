// Quiet loops of wind, water and animals behind the music. Their lengths differ, so together they never repeat.

import { SAMPLE_RATE, scaleToPower } from './synth.js';

const TURN = 2 * Math.PI;

/** Noise around a wandering pitch. `hertz(t)` and `level(t)` take the place in the loop, 0 to 1, and repeat. */
function renderAir({ seconds, hertz, level, narrow = 0.8 }, random) {
  const length = seconds * SAMPLE_RATE;
  const blend = SAMPLE_RATE; // the last second runs into the first one, so the loop has no seam
  const total = length + blend;
  const out = new Float32Array(length);
  const BLOCK = 64; // control-rate update interval (0.00145s — imperceptible for slow wind/wave LFOs)
  let low = 0;
  let band = 0;
  let speed = 0;
  let curLevel = 0;
  for (let i = 0; i < total; i++) {
    const idx = i < length ? i : i - length;
    if ((i & (BLOCK - 1)) === 0) {
      const t = idx / length;
      speed = 2 * Math.sin((Math.PI * hertz(t)) / SAMPLE_RATE);
      curLevel = level(t);
    }
    low += speed * band;
    band += speed * (random() * 2 - 1 - low - narrow * band);
    if (i < blend) {
      out[idx] += band * curLevel * Math.sqrt(i / blend);
    } else if (i < length) {
      out[idx] += band * curLevel;
    } else {
      out[idx] += band * curLevel * Math.sqrt(1 - (i - length) / blend);
    }
  }
  return scaleToPower(out, 0.1);
}

/** Adds a whistled tone. `overtones` makes it harsher; it may run over the end of the loop into its beginning. */
function addCall(out, at, { from, to = from, seconds, level = 1, overtones = 0 }) {
  const length = Math.round(seconds * SAMPLE_RATE);
  const start = Math.round(at * SAMPLE_RATE);
  let phase = 0;
  for (let i = 0; i < length; i++) {
    const t = i / length;
    phase += (TURN * (from + (to - from) * t)) / SAMPLE_RATE;
    const wave = Math.sin(phase) + overtones * (Math.sin(2 * phase) + 0.6 * Math.sin(3 * phase));
    out[(start + i) % out.length] += wave * level * Math.sin(Math.PI * t) ** 1.5;
  }
}

/** A loop of `count` calls at irregular times; `call(out, at, random)` sings one of them. */
function renderCalls(seconds, count, call, random) {
  const out = new Float32Array(seconds * SAMPLE_RATE);
  for (let i = 0; i < count; i++) call(out, ((i + 0.1 + 0.8 * random()) * seconds) / count, random);
  return scaleToPower(out, 0.02);
}

const wave = (t, times, shift = 0) => Math.sin(TURN * (t * times + shift));

function singBird(out, at, random) {
  const pitch = 2600 + 1500 * random();
  const level = 0.4 + 0.6 * random();
  if (random() < 0.5) {
    const chirp = { from: pitch * 1.25, to: pitch, seconds: 0.055, level };
    for (let i = 0; i < 7; i++) addCall(out, at + i * 0.085, chirp);
    return;
  }
  [1, 1.26, 0.94, 1.12].forEach((step, i) => {
    addCall(out, at + i * 0.17, { from: pitch * step, to: pitch * (step + 0.2 * random()), seconds: 0.13, level });
  });
}

function cryGull(out, at, random) {
  const level = 0.4 + 0.6 * random();
  for (let i = 0; i < 3 + random() * 2; i++) {
    addCall(out, at + i * 0.36, { from: 1650 - 90 * i, to: 1080 - 60 * i, seconds: 0.3, level, overtones: 0.5 });
  }
}

function hootOwl(out, at) {
  for (const [delay, seconds] of [[0, 0.38], [0.62, 0.16], [0.86, 0.5]]) {
    addCall(out, at + delay, { from: 395, to: 365, seconds, overtones: 0.06 });
  }
}

function dripWater(out, at, random) {
  const pitch = 900 + 900 * random();
  addCall(out, at, { from: pitch, to: pitch * 1.7, seconds: 0.07 });
  addCall(out, at + 0.12, { from: pitch * 1.2, to: pitch * 1.9, seconds: 0.05, level: 0.4 });
}

function chirpCricket(out, at) {
  for (let i = 0; i < 4; i++) addCall(out, at + i * 0.034, { from: 4350, seconds: 0.026 });
}

export const AMBIENCE = {
  wind: (random) =>
    renderAir(
      {
        seconds: 13,
        hertz: (t) => 380 * 2 ** (0.6 * wave(t, 2) + 0.35 * wave(t, 5, 0.3)),
        level: (t) => 1 + 0.45 * wave(t, 2, 0.1) + 0.3 * wave(t, 3, 0.6),
        narrow: 0.5,
      },
      random
    ),
  waves: (random) =>
    renderAir(
      {
        seconds: 16,
        hertz: (t) => 520 + 260 * wave(t, 3),
        level: (t) => 0.25 + (0.5 + 0.5 * wave(t, 3, -0.1)) ** 2.5,
        narrow: 1.4,
      },
      random
    ),
  birds: (random) => renderCalls(14, 5, singBird, random),
  gulls: (random) => renderCalls(17, 3, cryGull, random),
  owl: (random) => renderCalls(18, 1, hootOwl, random),
  drips: (random) => renderCalls(11, 6, dripWater, random),
  crickets: (random) => renderCalls(7, 10, chirpCricket, random),
};
