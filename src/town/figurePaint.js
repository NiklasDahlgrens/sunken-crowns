import { createCanvas } from './fill.js';

// Prepares the picture of a figure for close-ups: twice as large, with calm outlines. Colours are averaged along the
// lines of the picture, never across them, so the stairs of a cut-out or of pixel art become strokes of a brush.

export const ENLARGED = 2;
const PAINTED = { window: 1, reach: 1 }; // pixels: how far lines are traced, and how long a stroke is to either side
const PIXEL_ART = { window: 3, reach: 5 };
const EDGE = [0.2, 0.8]; // the part of a soft outline that stays soft

/** From which to which column each row holds paint, with `margin` pixels of air around it: the rest needs no work. */
function findSpans(paint, width, height, margin) {
  const spans = new Int32Array(height * 2);
  for (let y = 0; y < height; y++) spans[y * 2] = width;
  for (let y = 0; y < height; y++) {
    let left = 0;
    let right = width - 1;
    while (left < width && paint[(y * width + left) * 4 + 3] === 0) left++;
    while (right > left && paint[(y * width + right) * 4 + 3] === 0) right--;
    if (left === width) continue;
    for (let near = Math.max(margin, y - margin); near <= Math.min(height - 1 - margin, y + margin); near++) {
      spans[near * 2] = Math.min(spans[near * 2], Math.max(margin, left - margin));
      spans[near * 2 + 1] = Math.max(spans[near * 2 + 1], Math.min(width - margin, right + margin + 1));
    }
  }
  return spans;
}

/** Averages `field` (three numbers per pixel) over a small window, first along the rows, then along the columns. */
function soften(field, spans, width, reach) {
  let from = field;
  for (const step of [3, width * 3]) {
    const to = new Float32Array(from.length);
    for (let y = 0; y < spans.length / 2; y++) {
      for (let o = (y * width + spans[y * 2]) * 3; o < (y * width + spans[y * 2 + 1]) * 3; o += 3) {
        for (let k = -reach; k <= reach; k++) {
          const weight = reach + 1 - Math.abs(k);
          const at = o + k * step;
          to[o] += from[at] * weight;
          to[o + 1] += from[at + 1] * weight;
          to[o + 2] += from[at + 2] * weight;
        }
      }
    }
    from = to;
  }
  return from;
}

/** The direction of the line through each pixel, as pairs (x, y). */
function traceLines(paint, spans, width, height, reach) {
  const slopes = new Float32Array(width * height * 3);
  const row = width * 4;
  for (let y = 0; y < height; y++) {
    for (let x = spans[y * 2]; x < spans[y * 2 + 1]; x++) {
      const i = (y * width + x) * 4;
      const o = (y * width + x) * 3;
      for (let k = i; k < i + 4; k++) {
        const falling = paint[k + row + 4] - paint[k - row - 4];
        const rising = paint[k - row + 4] - paint[k + row - 4];
        const across = falling + rising + 2 * (paint[k + 4] - paint[k - 4]);
        const down = falling - rising + 2 * (paint[k + row] - paint[k - row]);
        slopes[o] += across * across;
        slopes[o + 1] += across * down;
        slopes[o + 2] += down * down;
      }
    }
  }
  const smooth = soften(slopes, spans, width, reach);
  const lines = new Float32Array(width * height * 2);
  for (let y = 0; y < height; y++) {
    for (let i = y * width + spans[y * 2]; i < y * width + spans[y * 2 + 1]; i++) {
      // At right angles to the steepest slope. An upright line has no `down`, so both ways of writing it are needed.
      const lean = smooth[i * 3] - smooth[i * 3 + 2];
      const both = 2 * smooth[i * 3 + 1];
      const size = Math.sqrt(lean * lean + both * both);
      const [dx, dy] = lean > 0 ? [-both, size + lean] : [lean - size, both];
      const length = Math.sqrt(dx * dx + dy * dy);
      if (length < 1e-6) continue;
      lines[i * 2] = dx / length;
      lines[i * 2 + 1] = dy / length;
    }
  }
  return lines;
}

/** Follows the line through each pixel both ways and averages the paint on it. */
function strokeAlong(paint, lines, spans, width, height, reach) {
  const result = paint.slice();
  const row = width * 4;
  for (let y = 0; y < height; y++) {
    for (let x = spans[y * 2]; x < spans[y * 2 + 1]; x++) {
      const i = y * width + x;
      const o = i * 4;
      if (paint[o + 3] + paint[o - 1] + paint[o + 7] + paint[o + 3 - row] + paint[o + 3 + row] === 0) continue;
      let total = 1;
      for (let way = -1; way <= 1; way += 2) {
        let px = x;
        let py = y;
        let dx = lines[i * 2] * way;
        let dy = lines[i * 2 + 1] * way;
        for (let k = 1; k <= reach; k++) {
          px += dx;
          py += dy;
          if (px < 1 || py < 1 || px >= width - 2 || py >= height - 2) break;
          const weight = 1 - (k / (reach + 1)) ** 2;
          const left = Math.floor(px);
          const top = Math.floor(py);
          const fx = px - left;
          const fy = py - top;
          const at = (top * width + left) * 4;
          for (let c = 0; c < 4; c++) {
            const above = paint[at + c] * (1 - fx) + paint[at + 4 + c] * fx;
            const below = paint[at + row + c] * (1 - fx) + paint[at + row + 4 + c] * fx;
            result[o + c] += (above * (1 - fy) + below * fy) * weight;
          }
          total += weight;
          const next = (Math.round(py) * width + Math.round(px)) * 2;
          const turn = lines[next] * dx + lines[next + 1] * dy < 0 ? -1 : 1;
          dx = lines[next] * turn;
          dy = lines[next + 1] * turn;
        }
      }
      for (let c = 0; c < 4; c++) result[o + c] /= total;
    }
  }
  return result;
}

/** The picture of a figure, a square canvas, at ENLARGED times its size. */
export function enlargeFigure(source, isPixelArt = false) {
  const { width, height } = source;
  const { window, reach } = isPixelArt ? PIXEL_ART : PAINTED;
  const small = createCanvas(width, height);
  const ctx = small.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0);
  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;
  let paint = new Float32Array(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3] / 255;
    for (let c = 0; c < 3; c++) paint[i + c] = data[i + c] * alpha;
    paint[i + 3] = data[i + 3];
  }
  const spans = findSpans(paint, width, height, window + 1);
  paint = strokeAlong(paint, traceLines(paint, spans, width, height, window), spans, width, height, reach);
  for (let i = 0; i < data.length; i += 4) {
    const alpha = paint[i + 3] / 255;
    for (let c = 0; c < 3; c++) data[i + c] = alpha > 0.004 ? paint[i + c] / alpha : 0;
    data[i + 3] = paint[i + 3];
  }
  ctx.putImageData(image, 0, 0);

  const large = createCanvas(width * ENLARGED, height * ENLARGED);
  const largeCtx = large.getContext('2d', { willReadFrequently: true });
  largeCtx.imageSmoothingQuality = 'high';
  largeCtx.drawImage(small, 0, 0, large.width, large.height);
  const result = largeCtx.getImageData(0, 0, large.width, large.height);
  const firm = Uint8ClampedArray.from({ length: 256 }, (_, alpha) => {
    const t = Math.min(1, Math.max(0, (alpha / 255 - EDGE[0]) / (EDGE[1] - EDGE[0])));
    return t * t * (3 - 2 * t) * 255;
  });
  for (let i = 3; i < result.data.length; i += 4) result.data[i] = firm[result.data[i]];
  return result;
}
