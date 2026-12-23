import { createCanvas } from './fill.js';

// The sheet is a town painting with a mirrored margin, so that the camera finds something beyond its edges. Shapes in
// the scenes are percent of the painting; the pictures in assets/towns lie on the sheet.

export const MARGIN = 8; // percent of the painting that continues beyond each edge
export const SPAN = 100 + 2 * MARGIN;

/** Percent of the painting to percent of the sheet. */
export const toSheet = ([x, y]) => [((x + MARGIN) / SPAN) * 100, ((y + MARGIN) / SPAN) * 100];

/** A place on a sheet of `size` pixels to percent of the painting. */
export const toPercent = (pixels, size) => (pixels / size) * SPAN - MARGIN;

/** The painting with its mirrored margin, as a canvas context. */
export function layOut(painting) {
  const { naturalWidth: w, naturalHeight: h } = painting;
  const canvas = createCanvas((w * SPAN) / 100, (h * SPAN) / 100);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.translate(Math.round((w * MARGIN) / 100), Math.round((h * MARGIN) / 100)); // half a pixel off would blur it
  for (const [column, flipX] of [[-1, -1], [1, -1], [0, 1]]) {
    for (const [row, flipY] of [[-1, -1], [1, -1], [0, 1]]) {
      ctx.save();
      ctx.translate((column + (flipX < 0 ? 1 : 0)) * w, (row + (flipY < 0 ? 1 : 0)) * h);
      ctx.scale(flipX, flipY);
      ctx.drawImage(painting, 0, 0);
      ctx.restore();
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return ctx;
}

/** The part of an outline on one side of a border: `axis` 0 or 1, `sign` 1 keeps what is below `limit`, -1 what is above. */
function clip(shape, axis, limit, sign) {
  const isIn = (p) => (limit - p[axis]) * sign >= 0;
  return shape.flatMap((p, i) => {
    const q = shape[(i + 1) % shape.length];
    const kept = isIn(p) ? [p] : [];
    if (isIn(p) === isIn(q)) return kept;
    const t = (limit - p[axis]) / (q[axis] - p[axis]);
    const crossing = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    crossing[axis] = limit;
    return [...kept, crossing];
  });
}

/** Outlines that reach the edge of the painting go on in the mirrored margin, like the picture itself. */
export function continued(shapes) {
  let all = shapes;
  for (const axis of [0, 1]) {
    const inside = all.map((shape) => clip(clip(shape, axis, 0, -1), axis, 100, 1)).filter((shape) => shape.length > 2);
    const mirrored = [0, 100].flatMap((limit) => inside
      .filter((shape) => shape.some((p) => Math.abs(p[axis] - limit) < 0.05))
      .map((shape) => shape.map((p) => p.map((v, i) => (i === axis ? 2 * limit - v : v)))));
    all = [...inside, ...mirrored];
  }
  return all;
}

/** One outline or a list of them: always a list. */
export const asList = (shape) => (Array.isArray(shape[0][0]) ? shape : [shape]);
