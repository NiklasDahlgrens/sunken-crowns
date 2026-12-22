import * as THREE from 'three';

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = url;
  });
}

function magentaScore(r, g, b) {
  return Math.min(r, b) - g;
}

// Crop a crisp hand-painted sepia-ink & watercolor portrait directly from a concept sheet!
async function loadCroppedPortrait(url, rx0, ry0, rx1, ry1) {
  const img = await loadImage(url);
  const sx = Math.round(rx0 * img.width);
  const sy = Math.round(ry0 * img.height);
  const sw = Math.round((rx1 - rx0) * img.width);
  const sh = Math.round((ry1 - ry0) * img.height);

  const size = 160;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Cover-fit nicely into the circular gilded portrait medallion
  const scale = Math.max(size / sw, size / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  ctx.drawImage(img, sx, sy, sw, sh, (size - dw) / 2, (size - dh) / 2, dw, dh);
  return c.toDataURL();
}

function extractCleanSprite(sheetCanvas, spec, { targetSize = 128, smooth = false } = {}) {
  const W = sheetCanvas.width;
  const H = sheetCanvas.height;
  const x0 = Math.round(spec.x0 * W);
  const x1 = Math.round(spec.x1 * W);
  const sw = x1 - x0;
  const sh = H;

  const tmp = document.createElement('canvas');
  tmp.width = sw;
  tmp.height = sh;
  const tctx = tmp.getContext('2d', { willReadFrequently: true });
  tctx.drawImage(sheetCanvas, x0, 0, sw, sh, 0, 0, sw, sh);

  const imgData = tctx.getImageData(0, 0, sw, sh);
  const d = imgData.data;
  const isBg = new Uint8Array(sw * sh);

  if (spec.excludeFn) {
    for (let y = 0; y < sh; y++) {
      const ny = y / H;
      for (let x = 0; x < sw; x++) {
        const nx = (x0 + x) / W;
        const idx = y * sw + x;
        const o = idx * 4;
        if (spec.excludeFn(nx, ny, d[o], d[o + 1], d[o + 2])) {
          isBg[idx] = 1;
        }
      }
    }
  }

  // Pass 1: Border flood-fill through pure #FF00FF magenta background
  const stack = [];
  const tryPush = (px, py) => {
    const idx = py * sw + px;
    if (isBg[idx]) return;
    const o = idx * 4;
    const m = magentaScore(d[o], d[o + 1], d[o + 2]);
    if (m > 38 && d[o] > 95 && d[o + 2] > 90) {
      isBg[idx] = 1;
      stack.push(px, py);
    }
  };

  for (let x = 0; x < sw; x++) {
    tryPush(x, 0);
    tryPush(x, sh - 1);
  }
  for (let y = 0; y < sh; y++) {
    tryPush(0, y);
    tryPush(sw - 1, y);
  }
  if (spec.excludeFn) {
    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        if (isBg[y * sw + x]) {
          tryPush(x - 1, y);
          tryPush(x + 1, y);
          tryPush(x, y - 1);
          tryPush(x, y + 1);
        }
      }
    }
  }

  while (stack.length > 0) {
    const py = stack.pop();
    const px = stack.pop();
    if (px > 0) tryPush(px - 1, py);
    if (px < sw - 1) tryPush(px + 1, py);
    if (py > 0) tryPush(px, py - 1);
    if (py < sh - 1) tryPush(px, py + 1);
  }

  // Pass 2: Enclosed interior magenta pockets (between limbs, staff crook, bowstring, crown loops)
  for (let i = 0; i < sw * sh; i++) {
    if (isBg[i]) continue;
    const o = i * 4;
    const r = d[o], g = d[o + 1], b = d[o + 2];
    const m = magentaScore(r, g, b);
    if (m > 68 && r > 135 && b > 130) {
      isBg[i] = 1;
    }
  }

  // Pass 3: Zero-halo edge despill (3 rings)
  const isBgCopy = new Uint8Array(isBg);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        const idx = y * sw + x;
        if (isBg[idx]) continue;
        const touchesBg =
          isBgCopy[idx - 1] ||
          isBgCopy[idx + 1] ||
          isBgCopy[idx - sw] ||
          isBgCopy[idx + sw];
        if (!touchesBg) continue;

        const o = idx * 4;
        const r = d[o], g = d[o + 1], b = d[o + 2];
        const m = magentaScore(r, g, b);

        if (m > 28 && r > 110 && b > 105) {
          isBg[idx] = 1;
        } else if (m > 8) {
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          if (lum < 128) {
            d[o] = 32;
            d[o + 1] = 23;
            d[o + 2] = 18;
          } else {
            d[o] = Math.min(r, g + 30);
            d[o + 2] = Math.min(b, g + 10);
          }
        }
      }
    }
    isBgCopy.set(isBg);
  }

  // Connected-component filter: keep main character AND floating ornaments >= 40px (like Prince Alaric's floating halo crown!)
  const visited = new Uint8Array(sw * sh);
  const keep = new Uint8Array(sw * sh);
  for (let i = 0; i < sw * sh; i++) {
    if (isBg[i] || visited[i]) continue;
    const comp = [];
    const q = [i];
    visited[i] = 1;
    while (q.length > 0) {
      const cur = q.pop();
      comp.push(cur);
      const cx = cur % sw;
      const cy = (cur - cx) / sw;
      if (cx > 0 && !isBg[cur - 1] && !visited[cur - 1]) { visited[cur - 1] = 1; q.push(cur - 1); }
      if (cx < sw - 1 && !isBg[cur + 1] && !visited[cur + 1]) { visited[cur + 1] = 1; q.push(cur + 1); }
      if (cy > 0 && !isBg[cur - sw] && !visited[cur - sw]) { visited[cur - sw] = 1; q.push(cur - sw); }
      if (cy < sh - 1 && !isBg[cur + sw] && !visited[cur + sw]) { visited[cur + sw] = 1; q.push(cur + sw); }
    }
    if (comp.length >= 40) {
      for (const idx of comp) keep[idx] = 1;
    }
  }

  let minX = sw, maxX = 0, minY = sh, maxY = 0;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const idx = y * sw + x;
      const o = idx * 4;
      if (!keep[idx]) {
        d[o + 3] = 0;
      } else {
        d[o + 3] = 255;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  tctx.putImageData(imgData, 0, 0);

  const bw = Math.max(1, maxX - minX + 1);
  const bh = Math.max(1, maxY - minY + 1);

  const out = document.createElement('canvas');
  out.width = targetSize;
  out.height = targetSize;
  const octx = out.getContext('2d');
  octx.imageSmoothingEnabled = smooth;
  if (smooth) octx.imageSmoothingQuality = 'high';

  const pad = smooth ? 8 : 4;
  const avail = targetSize - pad * 2;
  const scale = Math.min(avail / bw, avail / bh);
  const dw = Math.round(bw * scale);
  const dh = Math.round(bh * scale);
  const dx = Math.round((targetSize - dw) / 2);
  const dy = targetSize - pad - dh;
  octx.drawImage(tmp, minX, minY, bw, bh, dx, dy, dw, dh);

  // Fallback portrait cropped from sprite (overridden with real hand-painted portraits for official cast!)
  const port = document.createElement('canvas');
  port.width = 128;
  port.height = 128;
  const pctx = port.getContext('2d');
  pctx.imageSmoothingEnabled = smooth;
  if (smooth) pctx.imageSmoothingQuality = 'high';
  const cropH = Math.round(bh * 0.58);
  const pScale = Math.min(116 / (bw * 0.82), 116 / cropH);
  const pdw = Math.round(bw * pScale);
  const pdh = Math.round(cropH * pScale);
  pctx.drawImage(tmp, minX, minY, bw, cropH, Math.round((128 - pdw) / 2), Math.round((128 - pdh) / 2) + 4, pdw, pdh);

  return { canvas: out, portraitUrl: port.toDataURL() };
}

function pixelizeSpriteCanvas(srcCanvas, pixelSize = 68) {
  const small = document.createElement('canvas');
  small.width = pixelSize;
  small.height = pixelSize;
  const sctx = small.getContext('2d', { willReadFrequently: true });
  sctx.imageSmoothingEnabled = true;
  sctx.imageSmoothingQuality = 'medium';
  sctx.drawImage(srcCanvas, 0, 0, pixelSize, pixelSize);

  const id = sctx.getImageData(0, 0, pixelSize, pixelSize);
  const d = id.data;
  const solid = new Uint8Array(pixelSize * pixelSize);

  for (let i = 0; i < pixelSize * pixelSize; i++) {
    const o = i * 4;
    if (d[o + 3] < 130) {
      d[o + 3] = 0;
    } else {
      solid[i] = 1;
      d[o + 3] = 255;
      const r = d[o], g = d[o + 1], b = d[o + 2];
      const avg = (r + g + b) / 3;
      const sr = Math.max(0, Math.min(255, avg + (r - avg) * 1.1));
      const sg = Math.max(0, Math.min(255, avg + (g - avg) * 1.1));
      const sb = Math.max(0, Math.min(255, avg + (b - avg) * 1.1));
      d[o] = Math.round(sr / 14) * 14;
      d[o + 1] = Math.round(sg / 14) * 14;
      d[o + 2] = Math.round(sb / 14) * 14;
    }
  }

  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let y = 1; y < pixelSize - 1; y++) {
    for (let x = 1; x < pixelSize - 1; x++) {
      const idx = y * pixelSize + x;
      if (solid[idx]) continue;
      for (const [dx, dy] of dirs) {
        if (solid[(y + dy) * pixelSize + (x + dx)]) {
          const o = idx * 4;
          d[o] = 31;
          d[o + 1] = 22;
          d[o + 2] = 18;
          d[o + 3] = 255;
          break;
        }
      }
    }
  }

  sctx.putImageData(id, 0, 0);
  return small;
}

function makeTexFromCanvas(srcCanvas, { flipX = false, flashWhite = false, smooth = false } = {}) {
  const c = document.createElement('canvas');
  c.width = srcCanvas.width;
  c.height = srcCanvas.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = smooth;

  if (flipX) {
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(srcCanvas, 0, 0);

  if (flashWhite) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < id.data.length; i += 4) {
      if (id.data[i + 3] > 20) {
        id.data[i] = 255;
        id.data[i + 1] = 255;
        id.data[i + 2] = 255;
      }
    }
    ctx.putImageData(id, 0, 0);
  }

  const tex = new THREE.CanvasTexture(c);
  if (smooth) {
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
  } else {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function tintGarmentToImperialCrimson(srcCanvas, mode = 'green') {
  const c = document.createElement('canvas');
  c.width = srcCanvas.width;
  c.height = srcCanvas.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(srcCanvas, 0, 0);
  const id = ctx.getImageData(0, 0, c.width, c.height);
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 20) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (mode === 'green' && g > r + 14 && g > b + 12) {
      // Shift Ranger's emerald hood & tunic into dark Imperial Crimson-Burgundy!
      d[i] = Math.min(255, Math.round(g * 1.18 + 18));
      d[i + 1] = Math.round(r * 0.62);
      d[i + 2] = Math.round(b * 0.68);
    } else if (mode === 'indigo' && b > r + 10 && b > g + 8) {
      // Shift Arcanist's indigo robe into dark Synod Crimson-Charcoal!
      d[i] = Math.min(255, Math.round(b * 1.24 + 16));
      d[i + 1] = Math.round(g * 0.56);
      d[i + 2] = Math.round(r * 0.72);
    }
  }
  ctx.putImageData(id, 0, 0);
  return c;
}

async function extractSheetEntries(url, specs, { targetSize, smooth, pixelizeTo = 0 }) {
  const img = await loadImage(url);
  const sheet = document.createElement('canvas');
  sheet.width = img.width;
  sheet.height = img.height;
  const sctx = sheet.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(img, 0, 0);

  const bank = {};
  for (const s of specs) {
    const extracted = extractCleanSprite(sheet, s, { targetSize, smooth: smooth || pixelizeTo > 0 });
    const baseCanvas = s.recolor ? tintGarmentToImperialCrimson(extracted.canvas, s.recolor) : extracted.canvas;
    const canvas = pixelizeTo > 0 ? pixelizeSpriteCanvas(baseCanvas, pixelizeTo) : baseCanvas;
    const useSmooth = pixelizeTo > 0 ? false : smooth;

    let portraitUrl = extracted.portraitUrl;
    if (s.recolor) {
      const p = document.createElement('canvas');
      p.width = 128;
      p.height = 128;
      const pctx = p.getContext('2d');
      pctx.imageSmoothingEnabled = true;
      pctx.drawImage(baseCanvas, 18, 4, baseCanvas.width - 36, Math.round(baseCanvas.height * 0.6), 4, 4, 120, 120);
      portraitUrl = p.toDataURL();
    }

    const normalTex = makeTexFromCanvas(canvas, { flipX: false, smooth: useSmooth });
    const flippedTex = makeTexFromCanvas(canvas, { flipX: true, smooth: useSmooth });
    const hitNormal = makeTexFromCanvas(canvas, { flipX: false, flashWhite: true, smooth: useSmooth });
    const hitFlipped = makeTexFromCanvas(canvas, { flipX: true, flashWhite: true, smooth: useSmooth });

    const rightTex = s.defaultFacing === 'right' ? normalTex : flippedTex;
    const leftTex = s.defaultFacing === 'left' ? normalTex : flippedTex;
    const rightHit = s.defaultFacing === 'right' ? hitNormal : hitFlipped;
    const leftHit = s.defaultFacing === 'left' ? hitNormal : hitFlipped;

    bank[s.key] = {
      right: { idle0: rightTex, idle1: rightTex, action: rightTex, hit: rightHit },
      left: { idle0: leftTex, idle1: leftTex, action: leftTex, hit: leftHit },
      portraitUrl,
    };
  }
  return bank;
}

export async function loadAllSpriteBanks() {
  // Official 6-Hero + Prince Alaric magenta sprite sheets (clean wide gaps!)
  const sheetASpecs = [
    { key: 'tala', x0: 0.0, x1: 0.27, defaultFacing: 'right' },
    { key: 'kaelen', x0: 0.27, x1: 0.49, defaultFacing: 'right' },
    { key: 'astrid', x0: 0.49, x1: 0.745, defaultFacing: 'right' },
    { key: 'lucian', x0: 0.745, x1: 1.0, defaultFacing: 'right' },
  ];
  const sheetBSpecs = [
    { key: 'corvus', x0: 0.0, x1: 0.34, defaultFacing: 'right' },
    { key: 'elowen', x0: 0.34, x1: 0.66, defaultFacing: 'right' },
    { key: 'alaric', x0: 0.66, x1: 1.0, defaultFacing: 'left' },
  ];
  const sheetVaanSpecs = [
    { key: 'vaan', x0: 0.25, x1: 0.75, defaultFacing: 'right' },
  ];
  // Imperial Vanguard + Crimson Marksman + Synod Pyromancer from studio-illustrated hybrid sheet!
  const enemyHybridSpecs = [
    { key: 'soldier', x0: 0.71, x1: 1.0, defaultFacing: 'left', excludeFn: (nx, ny) => nx < 0.755 && ny > 0.52 },
    { key: 'enemy_archer', x0: 0.515, x1: 0.752, defaultFacing: 'right', recolor: 'green', excludeFn: (nx, ny) => nx > 0.712 && ny < 0.5 },
    { key: 'enemy_mage', x0: 0.258, x1: 0.515, defaultFacing: 'right', recolor: 'indigo', excludeFn: (nx, ny) => nx < 0.295 && ny < 0.56 },
  ];
  const enemyPixelSpecs = [
    { key: 'soldier', x0: 0.73, x1: 1.0, defaultFacing: 'left' },
    { key: 'enemy_archer', x0: 0.51, x1: 0.73, defaultFacing: 'right', recolor: 'green' },
    { key: 'enemy_mage', x0: 0.27, x1: 0.51, defaultFacing: 'right', recolor: 'indigo' },
  ];

  // Load real hand-painted sepia-ink & watercolor dialogue portraits straight from your concept sheets!
  const [
    pTala,
    pKaelen,
    pAstrid,
    pLucian,
    pCorvus,
    pElowen,
    pAlaric,
    pVaan,
    // Hybrid mode: crisp 68px HD-2D pixel-quantized official cast
    hybA,
    hybB,
    hybVaan,
    hybSold,
    // Overlord mode: smooth high-res 256px living-painting official cast
    uoA,
    uoB,
    uoVaan,
    uoSold,
    // Classic HD-2D mode: chunkier 56px retro pixel official cast
    pxA,
    pxB,
    pxVaan,
    pxSold,
  ] = await Promise.all([
    loadCroppedPortrait('./assets/art_tala.jpg', 0.57, 0.02, 0.94, 0.54),
    loadCroppedPortrait('./assets/art_kaelen.jpg', 0.58, 0.03, 0.90, 0.57),
    loadCroppedPortrait('./assets/art_astrid_lucian.jpg', 0.21, 0.06, 0.39, 0.38),
    loadCroppedPortrait('./assets/art_astrid_lucian.jpg', 0.62, 0.04, 0.80, 0.36),
    loadCroppedPortrait('./assets/art_corvus_elowen.jpg', 0.19, 0.02, 0.39, 0.36),
    loadCroppedPortrait('./assets/art_corvus_elowen.jpg', 0.61, 0.08, 0.79, 0.40),
    loadCroppedPortrait('./assets/art_alaric.jpg', 0.58, 0.01, 0.89, 0.54),
    loadCroppedPortrait('./assets/art_vaan.jpg', 0.58, 0.03, 0.87, 0.54),
    extractSheetEntries('./assets/party_sprites_a.jpg', sheetASpecs, { targetSize: 256, smooth: true, pixelizeTo: 68 }),
    extractSheetEntries('./assets/party_sprites_b.jpg', sheetBSpecs, { targetSize: 256, smooth: true, pixelizeTo: 68 }),
    extractSheetEntries('./assets/party_sprite_vaan.jpg', sheetVaanSpecs, { targetSize: 256, smooth: true, pixelizeTo: 68 }),
    extractSheetEntries('./assets/spritesheet_hybrid.jpg', enemyHybridSpecs, { targetSize: 256, smooth: true, pixelizeTo: 62 }),
    extractSheetEntries('./assets/party_sprites_a.jpg', sheetASpecs, { targetSize: 256, smooth: true }),
    extractSheetEntries('./assets/party_sprites_b.jpg', sheetBSpecs, { targetSize: 256, smooth: true }),
    extractSheetEntries('./assets/party_sprite_vaan.jpg', sheetVaanSpecs, { targetSize: 256, smooth: true }),
    extractSheetEntries('./assets/spritesheet_hybrid.jpg', enemyHybridSpecs, { targetSize: 256, smooth: true }),
    extractSheetEntries('./assets/party_sprites_a.jpg', sheetASpecs, { targetSize: 256, smooth: true, pixelizeTo: 54 }),
    extractSheetEntries('./assets/party_sprites_b.jpg', sheetBSpecs, { targetSize: 256, smooth: true, pixelizeTo: 54 }),
    extractSheetEntries('./assets/party_sprite_vaan.jpg', sheetVaanSpecs, { targetSize: 256, smooth: true, pixelizeTo: 54 }),
    extractSheetEntries('./assets/spritesheet.jpg', enemyPixelSpecs, { targetSize: 128, smooth: false }),
  ]);

  const safeCrop = (url, x0, y0, x1, y1) =>
    loadCroppedPortrait(url, x0, y0, x1, y1).catch(() => null);

  // Load multi-expression Fire Emblem-style portrait variants for the entire main cast!
  const [
    talaHappy, talaFierce, talaSurprised, talaThoughtful,
    kaelenHappy, kaelenFierce, kaelenSurprised, kaelenThoughtful,
    astridFierce, astridHappy, lucianFierce, lucianHappy,
    vaanHappy, vaanFierce, corvusFierce, corvusHappy,
    elowenFierce, alaricFierce,
  ] = await Promise.all([
    safeCrop('./assets/expr_tala.jpg', 0.04, 0.03, 0.48, 0.48),
    safeCrop('./assets/expr_tala.jpg', 0.52, 0.03, 0.96, 0.48),
    safeCrop('./assets/expr_tala.jpg', 0.04, 0.51, 0.48, 0.97),
    safeCrop('./assets/expr_tala.jpg', 0.52, 0.51, 0.96, 0.97),
    safeCrop('./assets/expr_kaelen.jpg', 0.04, 0.03, 0.48, 0.48),
    safeCrop('./assets/expr_kaelen.jpg', 0.52, 0.03, 0.96, 0.48),
    safeCrop('./assets/expr_kaelen.jpg', 0.04, 0.51, 0.48, 0.97),
    safeCrop('./assets/expr_kaelen.jpg', 0.52, 0.51, 0.96, 0.97),
    safeCrop('./assets/expr_astrid_lucian.jpg', 0.02, 0.03, 0.48, 0.49),
    safeCrop('./assets/expr_astrid_lucian.jpg', 0.52, 0.03, 0.98, 0.49),
    safeCrop('./assets/expr_astrid_lucian.jpg', 0.02, 0.52, 0.48, 0.98),
    safeCrop('./assets/expr_astrid_lucian.jpg', 0.52, 0.52, 0.98, 0.98),
    safeCrop('./assets/expr_vaan_corvus.jpg', 0.03, 0.03, 0.48, 0.49),
    safeCrop('./assets/expr_vaan_corvus.jpg', 0.52, 0.03, 0.97, 0.49),
    safeCrop('./assets/expr_vaan_corvus.jpg', 0.03, 0.51, 0.48, 0.98),
    safeCrop('./assets/expr_vaan_corvus.jpg', 0.52, 0.51, 0.97, 0.98),
    safeCrop('./assets/cutin_elowen.jpg', 0.48, 0.06, 0.78, 0.58),
    safeCrop('./assets/cutin_alaric.jpg', 0.36, 0.02, 0.66, 0.58),
  ]);

  const portraits = {
    tala: pTala,
    kaelen: pKaelen,
    astrid: pAstrid,
    lucian: pLucian,
    corvus: pCorvus,
    elowen: pElowen,
    alaric: pAlaric,
    vaan: pVaan,
  };

  const expressions = {
    tala:   { neutral: pTala,   happy: talaHappy,   fierce: talaFierce,   surprised: talaSurprised,   thoughtful: talaThoughtful },
    kaelen: { neutral: pKaelen, happy: kaelenHappy, fierce: kaelenFierce, surprised: kaelenSurprised, thoughtful: kaelenThoughtful },
    astrid: { neutral: pAstrid, happy: astridHappy, fierce: astridFierce },
    lucian: { neutral: pLucian, happy: lucianHappy, fierce: lucianFierce },
    vaan:   { neutral: pVaan,   happy: vaanHappy,   fierce: vaanFierce },
    corvus: { neutral: pCorvus, happy: corvusHappy, fierce: corvusFierce },
    elowen: { neutral: pElowen, fierce: elowenFierce },
    alaric: { neutral: pAlaric, fierce: alaricFierce },
  };

  function assemble(a, b, v, sold) {
    const merged = { ...a, ...b, ...v, ...sold };
    for (const [k, url] of Object.entries(portraits)) {
      if (merged[k]) {
        merged[k].portraitUrl = url;
        merged[k].expressions = expressions[k] || { neutral: url };
      }
    }
    return merged;
  }

  return {
    hybrid: assemble(hybA, hybB, hybVaan, hybSold),
    uo: assemble(uoA, uoB, uoVaan, uoSold),
    pixel: assemble(pxA, pxB, pxVaan, pxSold),
  };
}
