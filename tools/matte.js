// Finds the exact edge of a painted thing near a roughly drawn outline.
//
// Close to the outline every pixel asks: do I look like what lies further inside, or like what lies further outside?
// Neighbours of the same colour then agree with each other, so the edge settles on the ink line around the thing.

import { fillHoles } from '../src/town/fill.js';

/** Distance of every pixel to the nearest pixel where `mask` is not 0 (or, with `inverse`, is 0), up to `limit`. */
export function distanceTo(mask, width, height, inverse = false) {
  const far = width + height;
  const d = new Float32Array(width * height);
  for (let i = 0; i < d.length; i++) d[i] = (mask[i] !== 0) !== inverse ? 0 : far;
  const relax = (i, j, step) => {
    if (d[j] + step < d[i]) d[i] = d[j] + step;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (x > 0) relax(i, i - 1, 1);
      if (y > 0) relax(i, i - width, 1);
      if (x > 0 && y > 0) relax(i, i - width - 1, 1.414);
      if (x < width - 1 && y > 0) relax(i, i - width + 1, 1.414);
    }
  }
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      const i = y * width + x;
      if (x < width - 1) relax(i, i + 1, 1);
      if (y < height - 1) relax(i, i + width, 1);
      if (x < width - 1 && y < height - 1) relax(i, i + width + 1, 1.414);
      if (x > 0 && y < height - 1) relax(i, i + width - 1, 1.414);
    }
  }
  return d;
}

const REACH = 26; // pixels: only what is painted nearby is compared
const NEAREST = 5;
const LESSONS = 3;

/** How far the colour of pixel `i` is from the most similar samples around it. */
function unlikeness(i, { data, width, height }, isSample) {
  const [x, y] = [i % width, (i / width) | 0];
  const [r, g, b] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
  const best = new Array(NEAREST).fill(Infinity);
  for (let sy = Math.max(0, y - REACH) + (y % 2); sy <= Math.min(height - 1, y + REACH); sy += 2) {
    for (let sx = Math.max(0, x - REACH) + (sy % 4 < 2 ? 0 : 1); sx <= Math.min(width - 1, x + REACH); sx += 2) {
      const j = sy * width + sx;
      if (!isSample[j]) continue;
      const [dr, dg, db] = [data[j * 4] - r, data[j * 4 + 1] - g, data[j * 4 + 2] - b];
      const way = Math.hypot(sx - x, sy - y) / REACH;
      const d = dr * dr * 0.8 + dg * dg + db * db * 0.7 + way * 260;
      if (d >= best[NEAREST - 1]) continue;
      let k = NEAREST - 1;
      while (k > 0 && best[k - 1] > d) {
        best[k] = best[k - 1];
        k--;
      }
      best[k] = d;
    }
  }
  const known = best.filter(Number.isFinite);
  return known.length ? known.reduce((sum, d) => sum + d, 0) / known.length : Infinity;
}

/** Removes crumbs: islands of `value` smaller than `least` pixels become the opposite, if `isCrumb` agrees. */
function sweepCrumbs(alpha, width, height, isValue, least, becomes, isCrumb = () => true) {
  const seen = new Uint8Array(alpha.length);
  const sizes = [];
  for (let start = 0; start < alpha.length; start++) {
    if (seen[start] || !isValue(alpha[start])) continue;
    const island = [start];
    seen[start] = 1;
    for (let k = 0; k < island.length; k++) {
      const i = island[k];
      const x = i % width;
      for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (j < 0 || j >= alpha.length || seen[j] || !isValue(alpha[j])) continue;
        seen[j] = 1;
        island.push(j);
      }
    }
    sizes.push(island);
  }
  for (const island of sizes) if (island.length < least && isCrumb(island)) for (const i of island) alpha[i] = becomes;
}

const NOISE = 14; // differences in colour up to this are the grain of the painting
const [FAINT, CLEAR] = [30, 72]; // the difference that counts as fully covered lies between these
const NEARBY = 3; // pixels around it among which the darkest ink sets that measure

/**
 * The cover of twigs, vines, roots, blades and ropes: things too thin to have an inside, in front of a plain backdrop.
 * Inside a generous outline (3 to 8 pixels around them) the backdrop is guessed from what lies around the outline, and
 * only what differs from it belongs to the thing.
 */
export function findFine(image, rough, taken) {
  const { width, height, data } = image;
  const nearTaken = distanceTo(taken, width, height);
  const backdrop = new ImageData(new Uint8ClampedArray(data), width, height);
  fillHoles(backdrop, (i) => rough[i] > 0 || nearTaken[i] <= NEARBY);
  const contrast = rough.map((is, i) => (is && !taken[i]
    ? Math.hypot(...[0, 1, 2].map((c) => data[i * 4 + c] - backdrop.data[i * 4 + c]))
    : 0));
  const alpha = new Float32Array(rough.length);
  for (let i = 0; i < alpha.length; i++) {
    if (contrast[i] <= NOISE) continue;
    const [x, y] = [i % width, (i / width) | 0];
    let strongest = 0;
    for (let ny = Math.max(0, y - NEARBY); ny <= Math.min(height - 1, y + NEARBY); ny++) {
      for (let nx = Math.max(0, x - NEARBY); nx <= Math.min(width - 1, x + NEARBY); nx++) {
        strongest = Math.max(strongest, contrast[ny * width + nx]);
      }
    }
    const full = Math.min(CLEAR, Math.max(FAINT, strongest * 0.8));
    alpha[i] = Math.min(1, (contrast[i] - NOISE) / (full - NOISE));
  }
  sweepCrumbs(alpha, width, height, (a) => a > 0.3, 8, 0);
  // Leaves and pale petals are filled inside their ink line; gaps between blades, where the backdrop shows, are not.
  const middle = (island) => island.map((i) => contrast[i]).sort((a, b) => a - b)[island.length >> 1];
  sweepCrumbs(alpha, width, height, (a) => a < 0.6, 60, 1, (island) => middle(island) > NOISE * 0.7);
  return alpha;
}

/** Rounds off the staircase of pixels along an edge. */
function smoothSteps(alpha, width, height) {
  const next = new Float32Array(alpha);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const [up, down] = [i - width, i + width];
      const beside = alpha[i - 1] + alpha[i + 1] + alpha[up] + alpha[down];
      const across = alpha[up - 1] + alpha[up + 1] + alpha[down - 1] + alpha[down + 1];
      next[i] = (alpha[i] * 4 + beside * 2 + across) / 16;
    }
  }
  return next;
}

const RIM = 2.6; // pixels beside a found edge on which the ink line around a thing may lie
const INK = 38; // how much darker than the backdrop that line is at least

/**
 * Painted things end in a thin ink line, and an edge found pixel by pixel runs through the middle of it: half of the
 * line would stay behind, in dashes. Here the thing gets the whole line. Pixels that the line covers only in part get
 * that cover and, in `image`, the full colour of the ink. Returns the cover and which pixels are ink.
 */
function takeInk(image, alpha, taken) {
  const { width, height, data } = image;
  const body = Uint8Array.from(alpha, (a) => (a >= 0.5 ? 1 : 0));
  const away = distanceTo(body, width, height);
  const deep = distanceTo(body, width, height, true);
  const nearTaken = distanceTo(taken, width, height);
  const backdrop = new ImageData(new Uint8ClampedArray(data), width, height);
  fillHoles(backdrop, (i) => away[i] <= RIM + 1 || nearTaken[i] <= 2);
  const light = (from, i) => from[i * 4] * 0.3 + from[i * 4 + 1] * 0.59 + from[i * 4 + 2] * 0.11;
  const darker = new Float32Array(alpha.length);
  const isRim = (i) => away[i] <= RIM && deep[i] <= RIM && !taken[i];
  for (let i = 0; i < alpha.length; i++) if (isRim(i)) darker[i] = light(backdrop.data, i) - light(data, i);

  const cover = new Float32Array(alpha.length); // of the ink, where there is any
  for (let i = 0; i < alpha.length; i++) {
    if (!isRim(i) || darker[i] < 10) continue;
    const [x, y] = [i % width, (i / width) | 0];
    let strongest = 0;
    for (let ny = Math.max(0, y - 2); ny <= Math.min(height - 1, y + 2); ny++) {
      for (let nx = Math.max(0, x - 2); nx <= Math.min(width - 1, x + 2); nx++) strongest = Math.max(strongest, darker[ny * width + nx]);
    }
    if (strongest >= INK) cover[i] = Math.min(1, (darker[i] - 8) / (strongest * 0.8 - 8));
  }
  // Only ink that touches the thing: what lies apart from it belongs to the ground.
  const whole = Float32Array.from(body);
  for (let step = 0; step < 3; step++) {
    const before = whole.slice();
    for (let i = 0; i < alpha.length; i++) {
      if (before[i] > 0 || cover[i] < 0.15) continue;
      const x = i % width;
      const beside = Math.max(x > 0 ? before[i - 1] : 0, x < width - 1 ? before[i + 1] : 0, before[i - width] ?? 0, before[i + width] ?? 0);
      if (beside > 0.45) whole[i] = cover[i];
    }
  }
  const smooth = smoothSteps(Float32Array.from(whole, (a, i) => Math.max(a, body[i] ? alpha[i] : 0)), width, height);
  const isInk = new Uint8Array(alpha.length);
  for (let i = 0; i < alpha.length; i++) {
    if (cover[i] < 0.15 || whole[i] === 0) continue;
    isInk[i] = 1;
    smooth[i] = body[i] ? Math.max(smooth[i], cover[i]) : cover[i];
    const share = Math.max(0.3, smooth[i]);
    if (share < 1) for (let c = 0; c < 3; c++) data[i * 4 + c] = backdrop.data[i * 4 + c] + (data[i * 4 + c] - backdrop.data[i * 4 + c]) / share;
  }
  return { alpha: smooth, isInk };
}

/**
 * The cover (0..1) of a thing on `image`, as { alpha, isInk }; see takeInk. `rough` is 1 inside the drawn outline; `taken` marks pixels where something
 * nearer hides it; the true edge is searched up to `edge` pixels from the drawn one.
 */
export function findEdge(image, rough, taken, edge) {
  const { width, height, data } = image;
  const count = width * height;
  const inside = distanceTo(rough, width, height, true); // 0 outside, grows inward
  const outside = distanceTo(rough, width, height);
  const alpha = new Float32Array(count);
  const isInner = new Uint8Array(count);
  const isOuter = new Uint8Array(count);
  const open = [];
  for (let i = 0; i < count; i++) {
    alpha[i] = rough[i];
    if (taken[i]) continue;
    if (inside[i] > 1.6) isInner[i] = 1;
    if (outside[i] > 2.2 && outside[i] < edge + 14) isOuter[i] = 1;
    if (inside[i] <= edge && outside[i] <= edge) open.push(i);
  }
  if (edge <= 0 || open.length === 0) return { alpha };

  const difference = (i, j) => {
    const [r, g, b] = [data[i * 4] - data[j * 4], data[i * 4 + 1] - data[j * 4 + 1], data[i * 4 + 2] - data[j * 4 + 2]];
    return r * r + g * g + b * b;
  };
  let contrast = 0;
  for (const i of open) contrast += difference(i, i + 1 < count ? i + 1 : i - 1);
  const beta = 1 / (1.2 * (contrast / open.length) + 40);
  const links = open.map((i) => {
    const x = i % width;
    const found = [];
    for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
      if (j < 0 || j >= count || taken[j]) continue;
      found.push(j, Math.exp(-difference(i, j) * beta) + 0.004);
    }
    return found;
  });

  const guess = new Float32Array(count);
  const trust = new Float32Array(count);
  for (let lesson = 0; lesson < LESSONS; lesson++) {
    for (const i of open) {
      // A pixel is no witness for itself.
      const own = [isInner[i], isOuter[i]];
      isInner[i] = 0;
      isOuter[i] = 0;
      const near = unlikeness(i, image, isInner);
      const far = unlikeness(i, image, isOuter);
      [isInner[i], isOuter[i]] = own;
      const drawn = (inside[i] - outside[i]) / edge; // -1..1: how much the drawn outline speaks for the thing
      let likely = (far + 40) / (near + far + 80);
      if (!Number.isFinite(far)) likely = 1;
      else if (!Number.isFinite(near)) likely = 0;
      // Ink belongs to the thing it goes around.
      const dark = 1 - (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) / 255;
      likely += Math.max(0, dark - 0.62) * 0.5 * (drawn > -0.7 ? 1 : 0);
      guess[i] = Math.min(1, Math.max(0, likely + drawn * 0.16));
      trust[i] = 0.008 + (guess[i] - 0.5) ** 2 * 0.5 + Math.max(0, Math.abs(drawn) - 0.75) * 0.8;
    }
    if (lesson === 0) for (const i of open) alpha[i] = guess[i];
    for (let round = 0; round < 110; round++) {
      const isBack = round % 2 === 1;
      for (let k = 0; k < open.length; k++) {
        const at = isBack ? open.length - 1 - k : k;
        const i = open[at];
        let sum = guess[i] * trust[i];
        let weight = trust[i];
        const near = links[at];
        for (let n = 0; n < near.length; n += 2) {
          sum += alpha[near[n]] * near[n + 1];
          weight += near[n + 1];
        }
        alpha[i] += (sum / weight - alpha[i]) * 1.6;
      }
    }
    // What has just been told apart teaches the next lesson.
    for (const i of open) {
      isInner[i] = alpha[i] > 0.72 ? 1 : 0;
      isOuter[i] = alpha[i] < 0.34 ? 1 : 0;
    }
  }
  for (const i of open) alpha[i] = Math.min(1, Math.max(0, (alpha[i] - 0.5) * 3.2 + 0.5));
  sweepCrumbs(alpha, width, height, (a) => a > 0.3, 60, 0);
  sweepCrumbs(alpha, width, height, (a) => a < 0.7, 14, 1);
  return takeInk(image, alpha, taken);
}
