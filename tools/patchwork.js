// Paints over holes with patches of the same picture, so that grass goes on as grass and cloud as cloud. Too slow for
// the game: tools/cutter.js uses it once per town, and the result is saved.
//
// From coarse to fine, every patch that touches the hole looks for the known patch it resembles most; the hole then
// takes on what those patches propose. Pixels near the rim are trusted more than those deep inside, so structures
// grow inward from what is really painted.

import { fillHoles } from '../src/town/fill.js';
import { distanceTo } from './matte.js';

const RADIUS = 3; // patches are 7 x 7 pixels
const SIDE = 2 * RADIUS + 1;
const NEARBY = 0.3; // how much better a patch from far away has to be, in squared colour steps per pixel of distance
const ROUNDS = [1, 2, 4, 8, 14, 14]; // from fine to coarse
const REACH = [5, 14, 60]; // pixels in which fine levels still search; they start from a good guess

function shrink({ width, height, rgb, zone, hole, target }) {
  const [w, h] = [Math.floor(width / 2), Math.floor(height / 2)];
  const next = {
    width: w, height: h, rgb: new Float32Array(w * h * 3),
    zone: new Uint8Array(w * h), hole: new Uint8Array(w * h), target: new Uint8Array(w * h),
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const to = y * w + x;
      const first = 2 * y * width + 2 * x;
      const four = [first, first + 1, first + width, first + width + 1];
      const known = four.filter((i) => !hole[i]);
      const isMixed = new Set(known.map((i) => zone[i])).size > 1;
      next.zone[to] = known.length && !isMixed ? zone[known[0]] : 0;
      next.hole[to] = known.length < 2 ? Math.max(...four.map((i) => hole[i])) : 0;
      for (const i of four) next.target[to] ||= target[i];
      const from = known.length ? known : four;
      for (let c = 0; c < 3; c++) next.rgb[to * 3 + c] = from.reduce((sum, i) => sum + rgb[i * 3 + c], 0) / from.length;
    }
  }
  return next;
}

/** Pixels whose whole patch is known and lies in one zone. Zone 0 is never copied from. */
function findSources({ width, height, zone, hole }) {
  const usable = new Uint8Array(width * height);
  for (let y = RADIUS; y < height - RADIUS; y++) {
    for (let x = RADIUS; x < width - RADIUS; x++) {
      const own = zone[y * width + x];
      let isGood = own > 0;
      for (let dy = -RADIUS; isGood && dy <= RADIUS; dy++) {
        for (let dx = -RADIUS; dx <= RADIUS; dx++) {
          const i = (y + dy) * width + x + dx;
          if (hole[i] || zone[i] !== own) {
            isGood = false;
            break;
          }
        }
      }
      if (isGood) usable[y * width + x] = own;
    }
  }
  return usable;
}

function fillLevel(level, match, rounds, random, { step, reach: farthest, isCoarsest, isFinest }) {
  const { width, height, rgb, zone, hole, target } = level;
  const usable = findSources(level);
  const pools = {};
  for (let i = 0; i < usable.length; i++) if (usable[i]) (pools[usable[i]] ??= []).push(i);
  const wanted = (i) => target[i] || zone[i];

  const holes = []; // a hole whose zone has hardly anything to copy keeps its smooth fill
  for (let y = RADIUS; y < height - RADIUS; y++) {
    for (let x = RADIUS; x < width - RADIUS; x++) {
      const i = y * width + x;
      if (hole[i] === 1 && pools[wanted(i)]?.length > 24) holes.push(i);
    }
  }
  const deep = distanceTo(hole, width, height, true);
  const trust = new Float32Array(width * height);
  for (let i = 0; i < trust.length; i++) trust[i] = hole[i] === 0 ? 1 : hole[i] === 2 ? 0.01 : Math.max(0.04, 1.35 ** -deep[i]);

  const distance = (a, b, limit) => {
    const [ax, ay, bx, by] = [a % width, (a / width) | 0, b % width, (b / width) | 0];
    let sum = 0;
    let weight = 0;
    for (let dy = -RADIUS; dy <= RADIUS; dy++) {
      let i = a + dy * width - RADIUS;
      let q = (b + dy * width - RADIUS) * 3;
      for (let k = 0; k < SIDE; k++, i++, q += 3) {
        const t = trust[i];
        const [r, g, bl] = [rgb[i * 3] - rgb[q], rgb[i * 3 + 1] - rgb[q + 1], rgb[i * 3 + 2] - rgb[q + 2]];
        sum += (r * r + g * g + bl * bl) * t;
        weight += t;
      }
    }
    const result = sum / weight + Math.hypot(ax - bx, ay - by) * NEARBY * step;
    return result < limit ? result : Infinity;
  };
  const cost = new Float32Array(width * height);
  const tryMatch = (i, candidate) => {
    if (candidate < 0 || candidate >= usable.length || candidate === match[i] || usable[candidate] !== wanted(i)) return;
    const d = distance(i, candidate, cost[i]);
    if (d < cost[i]) {
      cost[i] = d;
      match[i] = candidate;
    }
  };

  for (const i of holes) {
    if (match[i] > 0 && usable[match[i]] === wanted(i)) continue;
    const pool = pools[wanted(i)];
    match[i] = pool[Math.floor(random() * pool.length)];
  }
  if (isCoarsest) holes.sort((a, b) => deep[a] - deep[b]);
  const vote = (i, sum, weight, isLast) => {
    const share = Math.sqrt(trust[i]) / (1 + (cost[i] / 90) ** 2);
    const spread = isLast ? 1.1 : 3;
    for (let dy = -RADIUS; dy <= RADIUS; dy++) {
      for (let dx = -RADIUS; dx <= RADIUS; dx++) {
        const to = i + dy * width + dx;
        if (!hole[to]) continue;
        const from = (match[i] + dy * width + dx) * 3;
        const w = share * Math.exp(-(dx * dx + dy * dy) / spread);
        weight[to] += w;
        for (let c = 0; c < 3; c++) sum[to * 3 + c] += rgb[from + c] * w;
      }
    }
  };
  for (let round = 0; round < rounds; round++) {
    for (const i of holes) cost[i] = distance(i, match[i], Infinity);
    for (let pass = 0; pass < 2; pass++) {
      const isForward = pass % 2 === 0;
      const back = isForward ? -1 : 1;
      for (let k = 0; k < holes.length; k++) {
        const i = holes[isForward ? k : holes.length - 1 - k];
        if (hole[i + back] === 1) tryMatch(i, match[i + back] - back);
        if (hole[i + back * width] === 1) tryMatch(i, match[i + back * width] - back * width);
        for (let reach = farthest; reach >= 1; reach /= 2.4) {
          const x = (match[i] % width) + Math.round((random() * 2 - 1) * reach);
          const y = ((match[i] / width) | 0) + Math.round((random() * 2 - 1) * reach);
          if (x >= 0 && x < width && y >= 0 && y < height) tryMatch(i, y * width + x);
        }
      }
    }
    const sum = new Float32Array(width * height * 3);
    const weight = new Float32Array(width * height);
    for (const i of holes) vote(i, sum, weight, isFinest && round === rounds - 1);
    for (const i of holes) if (weight[i] > 0) for (let c = 0; c < 3; c++) rgb[i * 3 + c] = sum[i * 3 + c] / weight[i];
  }
}

/**
 * Fills `image` (ImageData) where `hole` is not 0: 1 with patches, 2 only smoothly (nobody will see it). `zone` tells
 * which pixels belong together (1, 2, …; 0 is no source); `target` says from which zone each hole is filled.
 */
export function patchHoles(image, hole, zone, target, random = Math.random) {
  const { width, height, data } = image;
  const wantedZones = new Set();
  for (let i = 0; i < hole.length; i++) if (hole[i]) wantedZones.add(target[i]);
  for (const own of wantedZones) {
    const start = new ImageData(new Uint8ClampedArray(data), width, height);
    fillHoles(start, (i) => hole[i] !== 0 || zone[i] !== own);
    for (let i = 0; i < hole.length; i++) {
      if (hole[i] && target[i] === own) for (let c = 0; c < 3; c++) data[i * 4 + c] = start.data[i * 4 + c];
    }
  }
  const rgb = new Float32Array(width * height * 3);
  for (let i = 0; i < width * height; i++) for (let c = 0; c < 3; c++) rgb[i * 3 + c] = data[i * 4 + c];
  const levels = [{ width, height, rgb, zone, hole, target }];
  while (levels.length < ROUNDS.length && Math.min(levels.at(-1).width, levels.at(-1).height) > 56) levels.push(shrink(levels.at(-1)));
  let match = null;
  for (let k = levels.length - 1; k >= 0; k--) {
    const level = levels[k];
    const own = new Int32Array(level.width * level.height).fill(-1);
    const above = levels[k + 1];
    for (let y = 0; match && y < level.height; y++) {
      for (let x = 0; x < level.width; x++) {
        const i = y * level.width + x;
        const from = Math.min(above.height - 1, y >> 1) * above.width + Math.min(above.width - 1, x >> 1);
        if (level.hole[i] !== 1 || match[from] < 0) continue;
        const [mx, my] = [(match[from] % above.width) * 2 + (x & 1), ((match[from] / above.width) | 0) * 2 + (y & 1)];
        own[i] = Math.min(level.height - 1, my) * level.width + Math.min(level.width - 1, mx);
        // Start from what the match shows at this size: sharper than the enlarged guess.
        const source = level.hole[own[i]] ? from * 3 : own[i] * 3;
        const colours = level.hole[own[i]] ? above.rgb : level.rgb;
        for (let c = 0; c < 3; c++) level.rgb[i * 3 + c] = colours[source + c];
      }
    }
    fillLevel(level, own, ROUNDS[k], random, {
      step: 2 ** k, reach: REACH[k] ?? Math.max(level.width, level.height) / 2, isCoarsest: k === levels.length - 1, isFinest: k === 0,
    });
    match = own;
  }
  for (let i = 0; i < width * height; i++) if (hole[i]) for (let c = 0; c < 3; c++) data[i * 4 + c] = rgb[i * 3 + c];
}
