import { createRng, dab, paintBlock, paintCrag, paintTexture, wrapped } from './paint.js';

// The painted surfaces of one theme. Tops cover one tile; walls, cliffs and rock tile over a larger area, so that
// the painting keeps the same scale on low steps and high towers.

export const TOP_VARIANTS = 4;
/** World units covered by one repeat, as [width, height]. */
export const MASONRY_SIZE = [2, 2.76]; // 12 courses, two per height step, so every ledge ends on a joint
export const CLIFF_SIZE = [2, 3];
export const ROCK_SIZE = [2, 2];
export const CARVED_SIZE = [1, 1];

const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

function fillGradient(ctx, x1, y1, colors, w, h) {
  const gradient = ctx.createLinearGradient(0, 0, x1, y1);
  colors.forEach((color, i) => gradient.addColorStop(i === 0 ? 0 : i === colors.length - 1 ? 1 : 0.55, color));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
}

function paintMeadow(ctx, w, h, seed, { base, patches, blades, blossoms, frame }) {
  const rnd = createRng(seed);
  fillGradient(ctx, w, h, base, w, h);
  for (let i = 0; i < 42; i++) {
    const [x, y] = [rnd() * w, rnd() * h];
    const [rx, ry] = [14 + rnd() * 34, 10 + rnd() * 24];
    dab(ctx, x, y, rx, ry, rnd() * Math.PI, pick(patches, rnd));
  }

  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 55; i++) {
    const x = 10 + rnd() * (w - 20);
    const y = 14 + rnd() * (h - 20);
    ctx.strokeStyle = rnd() > 0.48 ? blades[0] : blades[1];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - 3, y - 8, x - 5 + rnd() * 3, y - 12);
    ctx.moveTo(x + 1, y);
    ctx.quadraticCurveTo(x + 3, y - 7, x + 5, y - 10);
    ctx.stroke();
  }

  if (seed % 2 === 1) {
    for (let i = 0; i < 5; i++) {
      const x = 24 + rnd() * (w - 48);
      const y = 24 + rnd() * (h - 48);
      dab(ctx, x, y, 3.2, 3.2, 0, rnd() > 0.5 ? blossoms[0] : blossoms[1]);
    }
  }

  // A soft frame keeps isometric tiles countable without making them look boxy.
  ctx.strokeStyle = frame[0];
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
  ctx.strokeStyle = frame[1];
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, h - 4);
  ctx.lineTo(4, 4);
  ctx.lineTo(w - 4, 4);
  ctx.stroke();
}

/** Four broad flagstones with plants in the joints. */
function paintFlagstones(ctx, w, h, seed, stone) {
  const rnd = createRng(seed);
  ctx.fillStyle = stone.mortar;
  ctx.fillRect(0, 0, w, h);

  const splitX = 114 + Math.floor((rnd() - 0.5) * 28);
  const splitY1 = 118 + Math.floor((rnd() - 0.5) * 24);
  const splitY2 = 128 + Math.floor((rnd() - 0.5) * 24);
  const slabs = [
    [4, 4, splitX - 7, splitY1 - 7],
    [splitX + 3, 4, w - splitX - 7, splitY2 - 7],
    [4, splitY1 + 3, splitX - 7, h - splitY1 - 7],
    [splitX + 3, splitY2 + 3, w - splitX - 7, h - splitY2 - 7],
  ];
  slabs.forEach(([x, y, bw, bh], i) => {
    paintBlock(ctx, x, y, bw, bh, 8, stone.tones[(i + seed) % stone.tones.length], stone, rnd);
  });

  for (let i = 0; i < stone.growthCount; i++) {
    const x = i % 2 === 0 ? splitX + (rnd() - 0.5) * 10 : rnd() * w;
    const y = i % 2 === 1 ? splitY1 + (rnd() - 0.5) * 10 : rnd() * h;
    paintSprout(ctx, x, y, stone, rnd);
  }
}

function paintSprout(ctx, x, y, { growth }, rnd) {
  const [rx, ry] = [9 + rnd() * 10, 5 + rnd() * 7];
  dab(ctx, x, y, rx, ry, rnd() * Math.PI, growth[0]);
  const [tx, ty] = [5 + rnd() * 6, 3 + rnd() * 4];
  dab(ctx, x - 2, y - 1, tx, ty, rnd() * Math.PI, growth[1]);
}

/** Rows of rounded quay stones. */
function paintCobbles(ctx, w, h, seed, stone) {
  const rnd = createRng(seed);
  ctx.fillStyle = stone.mortar;
  ctx.fillRect(0, 0, w, h);
  const rows = 4;
  const rowHeight = (h - 6) / rows;
  for (let row = 0; row < rows; row++) {
    const widths = Array.from({ length: 3 }, () => 0.8 + rnd() * 0.5);
    const scale = (w - 6) / widths.reduce((sum, width) => sum + width, 0);
    const y = 3 + row * rowHeight;
    let x = 3;
    for (const width of widths) {
      const bw = width * scale;
      paintBlock(ctx, x + 2, y + 2, bw - 4, rowHeight - 4, 17, pick(stone.tones, rnd), stone, rnd);
      x += bw;
    }
  }
  for (let i = 0; i < stone.growthCount; i++) {
    paintSprout(ctx, rnd() * w, Math.round(rnd() * rows) * (h / rows), stone, rnd);
  }
}

/** One polished slab with fine veins and a metal inlay: a star on every fourth tile, a frame on the others. */
function paintMarble(ctx, w, h, seed, stone) {
  const rnd = createRng(seed);
  ctx.fillStyle = stone.mortar;
  ctx.fillRect(0, 0, w, h);
  paintBlock(ctx, 4, 4, w - 8, h - 8, 7, pick(stone.tones, rnd), stone, rnd);
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    let [x, y] = [rnd() * w, rnd() * h];
    ctx.strokeStyle = i % 3 ? stone.shade : stone.lit;
    ctx.lineWidth = 0.8 + rnd() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let step = 0; step < 5; step++) {
      x += 8 + rnd() * 22;
      y += (rnd() - 0.35) * 26;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.strokeStyle = stone.inlay;
  ctx.fillStyle = stone.inlay;
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 3;
  if (seed % 4 === 2) {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const [angle, reach] = [(i / 16) * Math.PI * 2, i % 2 ? 16 : i % 4 ? 42 : 66];
      ctx.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
    }
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 80, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const edge = w / 2 - 26;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(sx * (edge - 40), sy * edge);
      ctx.lineTo(sx * edge, sy * edge);
      ctx.lineTo(sx * edge, sy * (edge - 40));
      ctx.stroke();
    }
  }
  ctx.restore();
  for (let i = 0; i < stone.growthCount; i++) {
    const along = rnd() * w;
    paintSprout(ctx, i % 2 ? along : (i % 4) * 0.5 * w, i % 2 ? (i % 4 === 1 ? 4 : h - 4) : along, stone, rnd);
  }
}

const PAVING = { flagstone: paintFlagstones, cobble: paintCobbles, marble: paintMarble };

/** Sanctuary slab: a carved sigil in a pool of soft light marks the healing tiles. */
function paintShrine(ctx, w, h, { slab, glow, ring, rune }, stone) {
  ctx.fillStyle = stone.mortar;
  ctx.fillRect(0, 0, w, h);
  paintBlock(ctx, 6, 6, w - 12, h - 12, 12, slab, stone, createRng(888));

  ctx.save();
  ctx.translate(w / 2, h / 2);
  const light = ctx.createRadialGradient(0, 0, 12, 0, 0, 88);
  light.addColorStop(0, `rgba(${glow}, 0.32)`);
  light.addColorStop(0.65, 'rgba(245, 212, 112, 0.16)');
  light.addColorStop(1, `rgba(${glow}, 0)`);
  dab(ctx, 0, 0, 88, 88, 0, light);

  ctx.strokeStyle = ring;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = rune;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    ctx.moveTo(Math.cos(angle) * 26, Math.sin(angle) * 26);
    ctx.lineTo(Math.cos(angle) * 64, Math.sin(angle) * 64);
  }
  ctx.stroke();
  ctx.restore();
}

function paintMasonry(ctx, w, h, stone) {
  const rnd = createRng(909);
  const { mortar, tones } = stone.masonry;
  ctx.fillStyle = mortar;
  ctx.fillRect(0, 0, w, h);

  const courses = 12;
  const courseHeight = h / courses;
  for (let course = 0; course < courses; course++) {
    const widths = Array.from({ length: 6 + Math.floor(rnd() * 2) }, () => 0.75 + rnd() * 0.5);
    const scale = w / widths.reduce((sum, width) => sum + width, 0);
    let x = (course % 2) * 42 - rnd() * 16;
    for (const width of widths) {
      const [bw, tone, seed] = [width * scale, pick(tones, rnd), rnd() * 1e9];
      for (const dx of x < 0 ? [0, w] : x + bw > w ? [0, -w] : [0]) {
        const y = course * courseHeight;
        paintBlock(ctx, x + dx + 2, y + 2, bw - 4, courseHeight - 4, 6, tone, stone, createRng(seed));
      }
      x += bw;
    }
  }

  // Plants find a hold along the joints.
  for (let i = 0; i < stone.growthCount * 4; i++) {
    const [x, y] = [rnd() * w, Math.round(rnd() * courses) * courseHeight];
    const [rx, ry] = [7 + rnd() * 12, 4 + rnd() * 6];
    const color = pick(stone.growth, rnd);
    wrapped(x, y, rx, ry, w, h, (dx, dy) => dab(ctx, x + dx, y + dy + 2, rx, ry, 0, color));
  }
}

function paintCrags(ctx, w, h, rock, rnd, { columns, rows, top = 0, wrapRows = false }) {
  const [cellW, cellH] = [w / columns, (h - top) / rows];
  for (let row = rows - 1; row >= 0; row--) {
    for (let column = 0; column < columns; column++) {
      const x = (column + 0.5 * (row % 2) + 0.25 + rnd() * 0.5) * cellW;
      const y = top + (row + 0.25 + rnd() * 0.5) * cellH;
      const [rx, ry] = [cellW * (0.66 + rnd() * 0.24), cellH * (0.68 + rnd() * 0.3)];
      const [fill, seed] = [pick(rock.faces, rnd), rnd() * 1e9];
      wrapped(x, wrapRows ? y : h / 2, rx * 1.2, ry * 1.3, w, h, (dx, dy) =>
        paintCrag(ctx, x + dx, y + dy, rx, ry, fill, rock, createRng(seed))
      );
    }
  }
}

/** Rock face with turf hanging over its upper edge. */
function paintCliff(ctx, w, h, rock, { turf, fringe }) {
  const rnd = createRng(1111);
  fillGradient(ctx, 0, h, rock.base, w, h);
  paintCrags(ctx, w, h, rock, rnd, { columns: 7, rows: 13, top: 20 });
  const depth = ctx.createLinearGradient(0, 0, 0, h);
  depth.addColorStop(0.1, 'rgba(255, 255, 255, 0)');
  depth.addColorStop(1, rock.shade);
  ctx.fillStyle = depth;
  ctx.fillRect(0, 0, w, h);

  const lip = new Path2D();
  const scallops = 32;
  const drops = Array.from({ length: scallops }, () => 30 + rnd() * 10);
  lip.moveTo(0, -20);
  lip.lineTo(w, -20);
  lip.lineTo(w, drops[0]);
  for (let i = scallops - 1; i >= 0; i--) {
    const x = (i * w) / scallops;
    const swing = 32 + Math.sin((i / scallops) * Math.PI * 12) * 9 + rnd() * 13;
    lip.quadraticCurveTo(x + w / scallops / 2, swing + 10, x, drops[i]);
  }
  lip.closePath();

  ctx.save();
  ctx.shadowColor = 'rgba(42, 26, 16, 0.65)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 6;
  const grass = ctx.createLinearGradient(0, 0, 0, 52);
  turf.forEach((color, i) => grass.addColorStop([0, 0.55, 1][i], color));
  ctx.fillStyle = grass;
  ctx.fill(lip);
  ctx.restore();
  ctx.strokeStyle = fringe;
  ctx.lineWidth = 2.2;
  ctx.stroke(lip);
}

function paintRock(ctx, w, h, rock) {
  fillGradient(ctx, 0, h, [rock.base[1], rock.base[1]], w, h);
  paintCrags(ctx, w, h, rock, createRng(1313), { columns: 5, rows: 5, wrapRows: true });
}

const WOOD_INK = {
  lit: 'rgba(232, 184, 122, 0.35)',
  shade: 'rgba(66, 38, 18, 0.4)',
  ink: 'rgba(52, 30, 14, 0.85)',
};

/** Five boards, one per fifth of the height, with grain and nail heads. */
function paintPlanks(ctx, w, h, wood) {
  const rnd = createRng(1515);
  ctx.fillStyle = wood.gap;
  ctx.fillRect(0, 0, w, h);
  const board = h / 5;
  for (let i = 0; i < 5; i++) {
    const y = i * board;
    paintBlock(ctx, 3, y + 3, w - 6, board - 6, 5, wood.planks[i % wood.planks.length], WOOD_INK, rnd);
    ctx.strokeStyle = 'rgba(72, 42, 20, 0.32)';
    ctx.lineWidth = 1.6;
    for (let line = 0; line < 4; line++) {
      const ly = y + 10 + line * 9;
      ctx.beginPath();
      ctx.moveTo(10, ly);
      ctx.bezierCurveTo(w * 0.35, ly + (rnd() - 0.5) * 6, w * 0.7, ly + (rnd() - 0.5) * 6, w - 10, ly);
      ctx.stroke();
    }
    for (const x of [18, w - 18]) {
      dab(ctx, x, y + board / 2, 3.5, 3.5, 0, '#3e2d24');
      dab(ctx, x - 1, y + board / 2 - 1, 1.5, 1.5, 0, '#8d7a6c');
    }
  }
}

/** Dressed stone without joints, for columns, steps and statues. */
function paintCarved(ctx, w, h, stone) {
  const rnd = createRng(2121);
  ctx.fillStyle = stone.tones[1];
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    const [x, y] = [rnd() * w, rnd() * h];
    const [rx, ry, turn] = [10 + rnd() * 30, 5 + rnd() * 14, (rnd() - 0.5) * 1.2];
    const color = pick([stone.lit, stone.shade, 'rgba(255, 252, 240, 0.2)', 'rgba(120, 96, 70, 0.12)'], rnd);
    ctx.globalAlpha = 0.5;
    wrapped(x, y, rx, rx, w, h, (dx, dy) => dab(ctx, x + dx, y + dy, rx, ry, turn, color));
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = 'rgba(92, 72, 50, 0.28)';
  for (let i = 0; i < 7; i++) {
    const [x, y] = [30 + rnd() * (w - 60), 30 + rnd() * (h - 60)];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rnd() - 0.5) * 24, y + 10 + rnd() * 12);
    ctx.lineTo(x + (rnd() - 0.5) * 34, y + 22 + rnd() * 14);
    ctx.stroke();
  }
}

/** Paints every surface of a theme. */
export function paintTerrain({ grass, stone, shrine, rock, wood }) {
  const tops = (paint, firstSeed, palette) =>
    Array.from({ length: TOP_VARIANTS }, (_, i) =>
      paintTexture(256, 256, (ctx, w, h) => paint(ctx, w, h, firstSeed + i * 101, palette))
    );
  return {
    grass: tops(paintMeadow, 101, grass),
    stone: tops(PAVING[stone.paving], 501, stone),
    shrine: paintTexture(256, 256, (ctx, w, h) => paintShrine(ctx, w, h, shrine, stone)),
    masonry: paintTexture(512, 704, (ctx, w, h) => paintMasonry(ctx, w, h, stone), { repeat: true }),
    cliff: paintTexture(512, 768, (ctx, w, h) => paintCliff(ctx, w, h, rock, grass), { repeat: true }),
    rock: paintTexture(512, 512, (ctx, w, h) => paintRock(ctx, w, h, rock), { repeat: true }),
    planks: paintTexture(256, 256, (ctx, w, h) => paintPlanks(ctx, w, h, wood)),
    carved: paintTexture(256, 256, (ctx, w, h) => paintCarved(ctx, w, h, stone), { repeat: true }),
  };
}
