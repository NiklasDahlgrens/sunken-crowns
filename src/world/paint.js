import * as THREE from 'three';

// Brushes for the hand-painted canvas textures.

/** Seeded random numbers (mulberry32), so every painting looks the same on every visit. */
export function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Runs `draw(ctx, w, h)` on a fresh canvas and returns it as an sRGB texture. */
export function paintTexture(w, h, draw, { repeat = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Soft rounded dab of gouache. */
export function dab(ctx, x, y, rx, ry, rotation, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  ctx.fill();
}

/** Hand-inked block with a sunlit top-left bevel, weathering and now and then a hairline crack. */
export function paintBlock(ctx, x, y, w, h, radius, fill, { lit, shade, ink }, rnd) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();

  const bevel = ctx.createLinearGradient(x, y, x + w, y + h);
  bevel.addColorStop(0, lit);
  bevel.addColorStop(0.55, 'rgba(255,255,255,0)');
  bevel.addColorStop(1, shade);
  ctx.fillStyle = bevel;
  ctx.fill();

  ctx.clip();
  for (let i = 0; i < 6; i++) {
    const px = x + rnd() * w;
    const py = y + rnd() * h;
    const rx = 6 + rnd() * 14;
    const ry = 3 + rnd() * 7;
    const rotation = rnd() * Math.PI;
    dab(ctx, px, py, rx, ry, rotation, rnd() > 0.5 ? 'rgba(255, 248, 224, 0.16)' : 'rgba(128, 102, 72, 0.12)');
  }
  if (rnd() > 0.58) {
    ctx.strokeStyle = 'rgba(92, 72, 50, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const cx = x + w * (0.25 + rnd() * 0.5);
    const cy = y + h * (0.2 + rnd() * 0.5);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + (rnd() - 0.5) * 18, cy + 8 + rnd() * 14);
    ctx.lineTo(cx + (rnd() - 0.5) * 24, cy + 16 + rnd() * 16);
    ctx.stroke();
  }
  ctx.restore();

  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, radius);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.stroke();
}

/** Irregular rock face: a lit upper-left plane, a shaded lower-right one and a broken ink line. */
export function paintCrag(ctx, x, y, rx, ry, fill, { lit, shade, ink }, rnd) {
  const corners = 6 + Math.floor(rnd() * 2);
  const turn = rnd() * Math.PI;
  const points = Array.from({ length: corners }, (_, i) => {
    const angle = turn + (i / corners) * Math.PI * 2;
    const reach = 0.78 + rnd() * 0.34;
    return [x + Math.cos(angle) * rx * reach, y + Math.sin(angle) * ry * reach];
  });
  const outline = new Path2D();
  points.forEach(([px, py], i) => (i === 0 ? outline.moveTo(px, py) : outline.lineTo(px, py)));
  outline.closePath();

  ctx.save();
  ctx.shadowColor = shade;
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = fill;
  ctx.fill(outline);
  ctx.restore();

  const light = ctx.createLinearGradient(x - rx * 0.7, y - ry, x + rx * 0.7, y + ry);
  light.addColorStop(0, lit);
  light.addColorStop(0.5, 'rgba(255,255,255,0)');
  light.addColorStop(1, shade);
  ctx.fillStyle = light;
  ctx.fill(outline);

  ctx.save();
  ctx.clip(outline);
  // One or two broad brush facets inside the face
  for (let i = 0; i < 2; i++) {
    const angle = rnd() * Math.PI * 2;
    ctx.fillStyle = i === 0 ? lit : shade;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(x + (rnd() - 0.5) * rx * 0.5, y + (rnd() - 0.5) * ry * 0.5);
    ctx.lineTo(x + Math.cos(angle) * rx * 1.3, y + Math.sin(angle) * ry * 1.3);
    ctx.lineTo(x + Math.cos(angle + 0.9) * rx * 1.3, y + Math.sin(angle + 0.9) * ry * 1.3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.stroke(outline);
}

/** Calls `draw(dx, dy)` for the original and every wrapped copy that a shape near an edge needs to tile. */
export function wrapped(x, y, rx, ry, w, h, draw) {
  const shifts = (centre, reach, size) =>
    [0, size, -size].filter((shift) => centre + shift > -reach && centre + shift < size + reach);
  for (const dx of shifts(x, rx, w)) for (const dy of shifts(y, ry, h)) draw(dx, dy);
}
