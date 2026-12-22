import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePainterlyTexture(w, h, drawFn, { repeat = false, anisotropy = 8 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

// Painterly soft rounded dab helper
function dab(ctx, x, y, rx, ry, rot, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Hand-inked slightly organic rounded rectangle for painterly stone blocks
function handStoneRect(ctx, x, y, w, h, r, fill, hi, lo, ink, rnd) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();

  // Warm sunlit top-left painterly bevel gradient
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, hi);
  grad.addColorStop(0.55, 'rgba(255,255,255,0)');
  grad.addColorStop(1, lo);
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle surface weathering dabs inside the stone
  ctx.clip();
  for (let i = 0; i < 6; i++) {
    dab(
      ctx,
      x + rnd() * w,
      y + rnd() * h,
      6 + rnd() * 14,
      3 + rnd() * 7,
      rnd() * Math.PI,
      rnd() > 0.5 ? 'rgba(255, 248, 224, 0.16)' : 'rgba(128, 102, 72, 0.12)'
    );
  }
  // Occasional delicate hairline crack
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

  // Crisp hand-drawn dark sepia outline
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, r);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.stroke();
}

export function createTextures() {
  // 4 organic painterly grass tile variants so the meadow never tiles repetitively
  const grassVariants = [101, 202, 303, 404].map((seed) =>
    makePainterlyTexture(256, 256, (ctx, w, h) => {
      const rnd = mulberry32(seed);
      // Warm sunlit meadow gradient base
      const base = ctx.createLinearGradient(0, 0, w, h);
      base.addColorStop(0, '#96d457');
      base.addColorStop(0.55, '#7cc048');
      base.addColorStop(1, '#63a63b');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);

      // Soft painterly gouache patches
      const patches = [
        'rgba(176, 226, 96, 0.35)',
        'rgba(104, 174, 62, 0.32)',
        'rgba(78, 146, 52, 0.28)',
        'rgba(210, 236, 128, 0.24)',
      ];
      for (let i = 0; i < 42; i++) {
        dab(
          ctx,
          rnd() * w,
          rnd() * h,
          14 + rnd() * 34,
          10 + rnd() * 24,
          rnd() * Math.PI,
          patches[Math.floor(rnd() * patches.length)]
        );
      }

      // Crisp hand-painted grass tufts
      for (let i = 0; i < 55; i++) {
        const gx = 10 + rnd() * (w - 20);
        const gy = 14 + rnd() * (h - 20);
        const isLight = rnd() > 0.48;
        ctx.strokeStyle = isLight ? '#c2ed79' : '#427c2e';
        ctx.lineWidth = 2.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx - 3, gy - 8, gx - 5 + rnd() * 3, gy - 12);
        ctx.moveTo(gx + 1, gy);
        ctx.quadraticCurveTo(gx + 3, gy - 7, gx + 5, gy - 10);
        ctx.stroke();
      }

      // Occasional tiny sunlit clover / wildflower speck
      if (seed % 2 === 1) {
        for (let i = 0; i < 5; i++) {
          const fx = 24 + rnd() * (w - 48);
          const fy = 24 + rnd() * (h - 48);
          dab(ctx, fx, fy, 3.2, 3.2, 0, rnd() > 0.5 ? '#fff7c2' : '#ffffff');
        }
      }

      // Very soft ambient-occlusion edge framing so isometric tiles read cleanly without looking boxy
      ctx.strokeStyle = 'rgba(48, 86, 30, 0.22)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.strokeStyle = 'rgba(242, 255, 196, 0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(4, h - 4);
      ctx.lineTo(4, 4);
      ctx.lineTo(w - 4, 4);
      ctx.stroke();
    })
  );

  // 4 weathered warm sandstone flagstone top variants (hand-inked pavers + mossy seams)
  const stoneVariants = [501, 602, 703, 804].map((seed) =>
    makePainterlyTexture(256, 256, (ctx, w, h) => {
      const rnd = mulberry32(seed);
      // Warm earthy mortar base
      ctx.fillStyle = '#7e6a4e';
      ctx.fillRect(0, 0, w, h);

      // Vary paver layout subtly per variant
      const splitX = 114 + Math.floor((rnd() - 0.5) * 28);
      const splitY1 = 118 + Math.floor((rnd() - 0.5) * 24);
      const splitY2 = 128 + Math.floor((rnd() - 0.5) * 24);
      const rects = [
        [4, 4, splitX - 7, splitY1 - 7],
        [splitX + 3, 4, w - splitX - 7, splitY2 - 7],
        [4, splitY1 + 3, splitX - 7, h - splitY1 - 7],
        [splitX + 3, splitY2 + 3, w - splitX - 7, h - splitY2 - 7],
      ];

      const tones = ['#eadcbf', '#e2d2b0', '#f0e4ca', '#d8c59e'];
      rects.forEach(([x, y, rw, rh], idx) => {
        handStoneRect(
          ctx,
          x,
          y,
          rw,
          rh,
          8,
          tones[(idx + seed) % tones.length],
          'rgba(255, 251, 236, 0.45)',
          'rgba(130, 106, 74, 0.34)',
          'rgba(78, 60, 42, 0.72)',
          rnd
        );
      });

      // Soft mossy green tufts tucked along stone cracks
      for (let i = 0; i < 6; i++) {
        const mx = i % 2 === 0 ? splitX + (rnd() - 0.5) * 10 : rnd() * w;
        const my = i % 2 === 1 ? splitY1 + (rnd() - 0.5) * 10 : rnd() * h;
        dab(ctx, mx, my, 9 + rnd() * 10, 5 + rnd() * 7, rnd() * Math.PI, 'rgba(102, 166, 62, 0.52)');
        dab(ctx, mx - 2, my - 1, 5 + rnd() * 6, 3 + rnd() * 4, rnd() * Math.PI, 'rgba(154, 210, 86, 0.48)');
      }
    })
  );

  // Hand-painted weathered sandstone masonry wall (curved/stacked bricks + mossy base)
  const stoneWall = makePainterlyTexture(
    256,
    256,
    (ctx, w, h) => {
      const rnd = mulberry32(909);
      ctx.fillStyle = '#6c5840';
      ctx.fillRect(0, 0, w, h);

      const rows = 5;
      const rowH = h / rows;
      const tones = ['#e4d5b4', '#d8c59e', '#ecdcc0', '#cbb48c', '#dfcea9'];

      for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        let x = r % 2 === 0 ? 0 : -38;
        while (x < w) {
          const bw = 62 + Math.floor(rnd() * 34);
          handStoneRect(
            ctx,
            x + 2,
            y + 2,
            bw - 4,
            rowH - 4,
            6,
            tones[Math.floor(rnd() * tones.length)],
            'rgba(255, 250, 234, 0.42)',
            'rgba(104, 82, 58, 0.38)',
            'rgba(66, 50, 34, 0.76)',
            rnd
          );
          x += bw;
        }
      }

      // Warm subtle vertical AO near top & bottom seams
      const aoTop = ctx.createLinearGradient(0, 0, 0, 32);
      aoTop.addColorStop(0, 'rgba(54, 40, 26, 0.25)');
      aoTop.addColorStop(1, 'rgba(54, 40, 26, 0)');
      ctx.fillStyle = aoTop;
      ctx.fillRect(0, 0, w, 32);

      // Soft moss creeping along lower edge
      for (let i = 0; i < 18; i++) {
        dab(
          ctx,
          rnd() * w,
          h - 6 - rnd() * 14,
          10 + rnd() * 14,
          6 + rnd() * 8,
          rnd() * Math.PI,
          rnd() > 0.4 ? 'rgba(92, 152, 54, 0.55)' : 'rgba(136, 192, 72, 0.45)'
        );
      }
    },
    { repeat: true }
  );

  // Sculpted warm cliffside rock + lush overhanging painted grass lip
  const grassCliffSide = makePainterlyTexture(256, 256, (ctx, w, h) => {
    const rnd = mulberry32(1111);
    const rockGrad = ctx.createLinearGradient(0, 0, 0, h);
    rockGrad.addColorStop(0, '#aa8058');
    rockGrad.addColorStop(0.55, '#8c6543');
    rockGrad.addColorStop(1, '#61432b');
    ctx.fillStyle = rockGrad;
    ctx.fillRect(0, 0, w, h);

    // Sculpted painterly faceted rock ledges & crevices
    for (let i = 0; i < 26; i++) {
      const rx = rnd() * w;
      const ry = 36 + rnd() * (h - 40);
      const rw = 26 + rnd() * 58;
      const rh = 18 + rnd() * 34;
      handStoneRect(
        ctx,
        rx - rw / 2,
        ry - rh / 2,
        rw,
        rh,
        8,
        rnd() > 0.45 ? '#9c734d' : '#7d593a',
        'rgba(222, 184, 134, 0.32)',
        'rgba(52, 34, 22, 0.42)',
        'rgba(58, 38, 24, 0.58)',
        rnd
      );
    }

    // Lush painterly overhanging emerald turf lip with scalloped grass blades
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, 34);
    for (let x = w; x >= 0; x -= 16) {
      const dip = 32 + Math.sin(x * 0.08) * 10 + rnd() * 14;
      ctx.quadraticCurveTo(x - 8, dip + 10, x - 16, 30 + rnd() * 10);
    }
    ctx.closePath();

    // Drop shadow under overhanging grass lip
    ctx.shadowColor = 'rgba(42, 26, 16, 0.65)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 6;
    const turfGrad = ctx.createLinearGradient(0, 0, 0, 52);
    turfGrad.addColorStop(0, '#a4de62');
    turfGrad.addColorStop(0.55, '#72b844');
    turfGrad.addColorStop(1, '#48822e');
    ctx.fillStyle = turfGrad;
    ctx.fill();
    ctx.restore();

    // Crisp hand-drawn outline along grass fringe
    ctx.strokeStyle = 'rgba(38, 66, 24, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  });

  // Painterly floating-island cliff rock underside
  const rockUnderside = makePainterlyTexture(
    256,
    256,
    (ctx, w, h) => {
      const rnd = mulberry32(1313);
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#9d744f');
      grad.addColorStop(0.5, '#7a573a');
      grad.addColorStop(1, '#4f3829');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 34; i++) {
        const rx = rnd() * w;
        const ry = rnd() * h;
        const rw = 24 + rnd() * 54;
        const rh = 24 + rnd() * 64;
        handStoneRect(
          ctx,
          rx - rw / 2,
          ry - rh / 2,
          rw,
          rh,
          10,
          rnd() > 0.5 ? '#8e6745' : '#6f4e34',
          'rgba(218, 178, 128, 0.28)',
          'rgba(38, 28, 36, 0.44)',
          'rgba(48, 32, 22, 0.55)',
          rnd
        );
      }
    },
    { repeat: true }
  );

  // Warm hand-painted timber planks for wooden bridge
  const woodPlanks = makePainterlyTexture(256, 256, (ctx, w, h) => {
    const rnd = mulberry32(1515);
    ctx.fillStyle = '#472c18';
    ctx.fillRect(0, 0, w, h);
    const plankCount = 5;
    const ph = h / plankCount;
    for (let i = 0; i < plankCount; i++) {
      const y = i * ph;
      handStoneRect(
        ctx,
        3,
        y + 3,
        w - 6,
        ph - 6,
        5,
        i % 2 === 0 ? '#a87242' : '#966136',
        'rgba(232, 184, 122, 0.35)',
        'rgba(66, 38, 18, 0.4)',
        'rgba(52, 30, 14, 0.85)',
        rnd
      );
      // Wood grain strokes
      ctx.strokeStyle = 'rgba(72, 42, 20, 0.32)';
      ctx.lineWidth = 1.6;
      for (let g = 0; g < 4; g++) {
        const gy = y + 10 + g * 9;
        ctx.beginPath();
        ctx.moveTo(10, gy);
        ctx.bezierCurveTo(w * 0.35, gy + (rnd() - 0.5) * 6, w * 0.7, gy + (rnd() - 0.5) * 6, w - 10, gy);
        ctx.stroke();
      }
      // Rivet heads
      [18, w - 18].forEach((nx) => {
        dab(ctx, nx, y + ph / 2, 3.5, 3.5, 0, '#3e2d24');
        dab(ctx, nx - 1, y + ph / 2 - 1, 1.5, 1.5, 0, '#8d7a6c');
      });
    }
  });

  // Shimmering painterly crystal turquoise river surface
  const waterSurface = makePainterlyTexture(
    256,
    256,
    (ctx, w, h) => {
      const rnd = mulberry32(1717);
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#378ec0');
      grad.addColorStop(0.5, '#4ba8d4');
      grad.addColorStop(1, '#317fae');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Soft sunlit turquoise currents
      for (let i = 0; i < 24; i++) {
        dab(
          ctx,
          rnd() * w,
          rnd() * h,
          28 + rnd() * 44,
          6 + rnd() * 10,
          0,
          rnd() > 0.45 ? 'rgba(128, 222, 245, 0.28)' : 'rgba(28, 92, 138, 0.24)'
        );
      }

      // Crisp painterly whitewater ripples & sparkles
      for (let i = 0; i < 18; i++) {
        const rx = rnd() * w;
        const ry = rnd() * h;
        const rl = 24 + rnd() * 46;
        ctx.strokeStyle = 'rgba(225, 250, 255, 0.72)';
        ctx.lineWidth = 2.5 + rnd() * 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.quadraticCurveTo(rx + rl * 0.5, ry + (rnd() - 0.5) * 8, rx + rl, ry);
        ctx.stroke();
      }
    },
    { repeat: true }
  );

  // Flowing painted waterfall curtain with white foam ribbons
  const waterfallTex = makePainterlyTexture(
    256,
    256,
    (ctx, w, h) => {
      const rnd = mulberry32(1919);
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, 'rgba(180, 238, 255, 0.85)');
      grad.addColorStop(0.2, 'rgba(72, 174, 218, 0.94)');
      grad.addColorStop(0.5, 'rgba(116, 208, 242, 0.96)');
      grad.addColorStop(0.8, 'rgba(72, 174, 218, 0.94)');
      grad.addColorStop(1, 'rgba(180, 238, 255, 0.85)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Vertical surging foam streams
      for (let i = 0; i < 30; i++) {
        const x = rnd() * w;
        const y = rnd() * h;
        const len = 45 + rnd() * 90;
        ctx.strokeStyle = rnd() > 0.35 ? 'rgba(255, 255, 255, 0.78)' : 'rgba(186, 240, 255, 0.65)';
        ctx.lineWidth = 3 + rnd() * 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rnd() - 0.5) * 6, y + len);
        ctx.stroke();
      }
    },
    { repeat: true }
  );

  // Weathered medieval crest banner
  const bannerTex = makePainterlyTexture(128, 192, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    ctx.moveTo(14, 6);
    ctx.lineTo(w - 14, 6);
    ctx.lineTo(w - 16, h - 18);
    ctx.lineTo(w * 0.5, h - 46);
    ctx.lineTo(16, h - 18);
    ctx.closePath();

    const cloth = ctx.createLinearGradient(0, 0, w, h);
    cloth.addColorStop(0, '#eee2c4');
    cloth.addColorStop(0.6, '#d9c79e');
    cloth.addColorStop(1, '#baa47a');
    ctx.fillStyle = cloth;
    ctx.fill();
    ctx.strokeStyle = '#533e2b';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Decorative gold & crimson crest emblem
    ctx.fillStyle = '#a8342d';
    ctx.beginPath();
    ctx.moveTo(w / 2, 34);
    ctx.lineTo(w / 2 + 24, 66);
    ctx.lineTo(w / 2, 108);
    ctx.lineTo(w / 2 - 24, 66);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d9a43b';
    ctx.lineWidth = 4;
    ctx.stroke();
  });

  // Luminous soft-glowing tactical grid tiles (matching Option A's radiant cyan & warm gold frames!)
  function makeGlowTile(coreRgba, edgeColor, innerGlow) {
    return makePainterlyTexture(128, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const pad = 9;
      const r = 10;

      // Soft translucent luminous fill
      ctx.beginPath();
      ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, r);
      const grad = ctx.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w * 0.52);
      grad.addColorStop(0, coreRgba);
      grad.addColorStop(1, innerGlow);
      ctx.fillStyle = grad;
      ctx.fill();

      // Radiant neon-storybook glowing rim
      ctx.save();
      ctx.shadowColor = edgeColor;
      ctx.shadowBlur = 12;
      ctx.strokeStyle = edgeColor;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(pad + 2, pad + 2, w - (pad + 2) * 2, h - (pad + 2) * 2, r);
      ctx.stroke();

      // Crisp inner highlight line
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(pad + 4, pad + 4, w - (pad + 4) * 2, h - (pad + 4) * 2, r - 2);
      ctx.stroke();
      ctx.restore();
    });
  }

  const moveTile = makeGlowTile(
    'rgba(78, 246, 232, 0.14)',
    '#4ef6e8',
    'rgba(78, 246, 232, 0.38)'
  );
  const attackTile = makeGlowTile(
    'rgba(255, 210, 88, 0.18)',
    '#ffd45c',
    'rgba(255, 186, 52, 0.44)'
  );
  const aoeTile = makeGlowTile(
    'rgba(255, 128, 66, 0.24)',
    '#ff8847',
    'rgba(255, 114, 48, 0.52)'
  );
  const cursorTile = makeGlowTile(
    'rgba(255, 255, 255, 0.14)',
    '#ffffff',
    'rgba(255, 248, 200, 0.34)'
  );

  // Soft painterly cloud texture for dreamy cumulus backdrop puffs
  const cloudPuffTex = makePainterlyTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const puffs = [
      [128, 134, 68, 52],
      [76, 146, 50, 38],
      [182, 148, 52, 38],
      [104, 108, 48, 44],
      [152, 112, 46, 40],
    ];
    // Soft cool blue-lavender underside
    puffs.forEach(([x, y, rx, ry]) => {
      dab(ctx, x, y + 10, rx, ry, 0, 'rgba(188, 218, 245, 0.85)');
    });
    // Pure sunlit white cloud tops
    puffs.forEach(([x, y, rx, ry]) => {
      const g = ctx.createRadialGradient(x - 10, y - 14, 4, x, y, rx);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      g.addColorStop(0.75, 'rgba(248, 253, 255, 0.92)');
      g.addColorStop(1, 'rgba(220, 238, 252, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  const shadowTex = makePainterlyTexture(128, 128, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 54);
    grad.addColorStop(0, 'rgba(24, 34, 48, 0.56)');
    grad.addColorStop(0.6, 'rgba(24, 34, 48, 0.32)');
    grad.addColorStop(1, 'rgba(24, 34, 48, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });

  // Vanillaware-style ornate gilded filigree tactical grid tiles (warm antique gold & royal sapphire-teal)
  function makeFiligreeTile(fillRgba, borderHex, cornerHex) {
    return makePainterlyTexture(128, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const pad = 10;

      // Soft painterly translucent tint
      ctx.fillStyle = fillRgba;
      ctx.beginPath();
      ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, 6);
      ctx.fill();

      // Ornate double-line illuminated frame
      ctx.save();
      ctx.shadowColor = borderHex;
      ctx.shadowBlur = 8;
      ctx.strokeStyle = borderHex;
      ctx.lineWidth = 3.5;
      ctx.strokeRect(pad + 2, pad + 2, w - (pad + 2) * 2, h - (pad + 2) * 2);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 246, 214, 0.72)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(pad + 7, pad + 7, w - (pad + 7) * 2, h - (pad + 7) * 2);

      // Gilded diamond filigree corners
      const pts = [
        [pad + 2, pad + 2],
        [w - pad - 2, pad + 2],
        [pad + 2, h - pad - 2],
        [w - pad - 2, h - pad - 2],
      ];
      pts.forEach(([cx, cy]) => {
        ctx.fillStyle = cornerHex;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 5);
        ctx.lineTo(cx + 5, cy);
        ctx.lineTo(cx, cy + 5);
        ctx.lineTo(cx - 5, cy);
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();
    });
  }

  const uoMoveTile = makeFiligreeTile(
    'rgba(58, 148, 216, 0.22)',
    '#7ad4ff',
    '#fff2b8'
  );
  const uoAttackTile = makeFiligreeTile(
    'rgba(218, 142, 42, 0.26)',
    '#f5c85c',
    '#fff4c2'
  );
  const uoAoeTile = makeFiligreeTile(
    'rgba(214, 72, 52, 0.30)',
    '#ff8b66',
    '#ffe4a8'
  );

  // Hand-painted Vanillaware storybook medieval oak tree cutout (fine sepia ink + layered gouache crown!)
  const paintedTreeTex = makePainterlyTexture(256, 256, (ctx, w, h) => {
    const rnd = mulberry32(4141);
    ctx.clearRect(0, 0, w, h);

    // Gnarled storybook trunk & roots
    ctx.save();
    ctx.fillStyle = '#5e412c';
    ctx.strokeStyle = '#261810';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(108, 244);
    ctx.quadraticCurveTo(116, 195, 114, 145);
    ctx.lineTo(142, 145);
    ctx.quadraticCurveTo(140, 196, 152, 244);
    ctx.quadraticCurveTo(128, 238, 108, 244);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Warm sunlit bark edge highlight
    ctx.strokeStyle = '#8c6442';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(120, 236);
    ctx.quadraticCurveTo(124, 190, 122, 148);
    ctx.stroke();

    // Layered hand-painted leafy canopy clusters (deep pine shadow -> olive mid -> sunlit gold-green crown!)
    const clusters = [
      [128, 128, 72, 46, '#2b5225'],
      [82, 122, 48, 36, '#335f2a'],
      [174, 124, 48, 36, '#2d5426'],
      [128, 96, 68, 48, '#467a32'],
      [88, 92, 44, 34, '#548c38'],
      [168, 96, 44, 34, '#3e6e2d'],
      [124, 68, 56, 38, '#73ad44'],
      [104, 60, 34, 24, '#a6d45e'],
      [146, 66, 30, 22, '#92c450'],
    ];

    // Ink silhouette backdrop for canopy
    clusters.forEach(([x, y, rx, ry]) => {
      dab(ctx, x, y, rx + 4, ry + 4, 0, '#241a12');
    });
    clusters.forEach(([x, y, rx, ry, col]) => {
      dab(ctx, x, y, rx, ry, (rnd() - 0.5) * 0.2, col);
    });

    // Fine hand-painted leaf brushstrokes & sunlit gold leaf flecks
    for (let i = 0; i < 65; i++) {
      const lx = 58 + rnd() * 140;
      const ly = 42 + rnd() * 105;
      const dist = Math.hypot((lx - 128) / 80, (ly - 96) / 60);
      if (dist > 0.95) continue;
      const isTop = ly < 84;
      dab(
        ctx,
        lx,
        ly,
        5 + rnd() * 7,
        3 + rnd() * 4,
        rnd() * Math.PI,
        isTop ? 'rgba(206, 235, 118, 0.72)' : 'rgba(34, 62, 24, 0.45)'
      );
    }
    ctx.restore();
  });

  // Hand-painted Vanillaware flowering storybook shrub cutout
  const paintedShrubTex = makePainterlyTexture(128, 128, (ctx, w, h) => {
    const rnd = mulberry32(4343);
    ctx.clearRect(0, 0, w, h);
    const blobs = [
      [64, 86, 44, 28, '#2b5224'],
      [38, 86, 26, 22, '#3a6b2e'],
      [90, 88, 26, 22, '#2d5426'],
      [62, 68, 36, 26, '#568f38'],
      [52, 58, 22, 16, '#8fc44f'],
      [78, 66, 20, 15, '#72ab42'],
    ];
    blobs.forEach(([x, y, rx, ry]) => dab(ctx, x, y, rx + 3, ry + 3, 0, '#241911'));
    blobs.forEach(([x, y, rx, ry, col]) => dab(ctx, x, y, rx, ry, 0, col));
    // Little warm cream/gold meadow blossoms
    for (let i = 0; i < 7; i++) {
      const fx = 34 + rnd() * 60;
      const fy = 56 + rnd() * 34;
      dab(ctx, fx, fy, 3.2, 3.2, 0, i % 2 === 0 ? '#fff5c4' : '#f2c25c');
    }
  });

  // Luminous arcane magic rune circle projected onto target tiles during spells
  const runeCircleTex = makePainterlyTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;

    // Soft radial cyan/gold arcane glow
    const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, 118);
    g.addColorStop(0, 'rgba(130, 252, 255, 0.36)');
    g.addColorStop(0.55, 'rgba(255, 224, 112, 0.22)');
    g.addColorStop(1, 'rgba(80, 230, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = '#5ef8ff';
    ctx.shadowBlur = 14;

    // Outer & inner luminous rings
    ctx.strokeStyle = '#ffe588';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 102, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#8efaff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 84, 0, Math.PI * 2);
    ctx.stroke();

    // 6-pointed arcane star geometry
    ctx.strokeStyle = '#fff3b8';
    ctx.lineWidth = 2.6;
    for (let s = 0; s < 2; s++) {
      ctx.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = (i * Math.PI * 2) / 3 + (s * Math.PI) / 3;
        const x = Math.cos(a) * 82;
        const y = Math.sin(a) * 82;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Glowing rune pips around outer ring
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#ffe27a';
      ctx.fillRect(Math.cos(a) * 93 - 3, Math.sin(a) * 93 - 3, 6, 6);
    }
    ctx.restore();
  });

  // Crisp glowing steel/gold sword slash arc texture
  const slashArcTex = makePainterlyTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.shadowColor = '#ffe48a';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 48, -Math.PI * 0.72, Math.PI * 0.22);
    ctx.arc(4, 4, 34, Math.PI * 0.22, -Math.PI * 0.72, true);
    ctx.closePath();
    const grad = ctx.createLinearGradient(-48, -48, 48, 48);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    grad.addColorStop(0.55, 'rgba(255, 232, 138, 0.92)');
    grad.addColorStop(1, 'rgba(128, 224, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  });

  // Sanctuary / Shrine stone tile (carved golden-emerald sigil signaling +8 HP/turn regen!)
  const shrineTop = makePainterlyTexture(256, 256, (ctx, w, h) => {
    const rnd = mulberry32(888);
    ctx.fillStyle = '#7c6a4f';
    ctx.fillRect(0, 0, w, h);
    handStoneRect(
      ctx,
      6,
      6,
      w - 12,
      h - 12,
      12,
      '#ebe0c4',
      'rgba(255, 252, 236, 0.5)',
      'rgba(128, 108, 76, 0.3)',
      'rgba(78, 60, 42, 0.75)',
      rnd
    );
    // Subtle luminous engraved sanctuary circle in center
    ctx.save();
    ctx.translate(w / 2, h / 2);
    const g = ctx.createRadialGradient(0, 0, 12, 0, 0, 88);
    g.addColorStop(0, 'rgba(126, 245, 200, 0.32)');
    g.addColorStop(0.65, 'rgba(245, 212, 112, 0.16)');
    g.addColorStop(1, 'rgba(126, 245, 200, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 88, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(196, 152, 62, 0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(92, 204, 168, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.moveTo(Math.cos(a) * 26, Math.sin(a) * 26);
      ctx.lineTo(Math.cos(a) * 64, Math.sin(a) * 64);
    }
    ctx.stroke();
    ctx.restore();
  });

  const healTile = makeGlowTile(
    'rgba(78, 232, 164, 0.18)',
    '#5ef2b0',
    'rgba(78, 232, 164, 0.42)'
  );

  const uoHealTile = makeFiligreeTile(
    'rgba(62, 196, 134, 0.24)',
    '#7cf2ba',
    '#fff5c4'
  );

  // Subtle crimson diagonal-hatched enemy Threat / Danger Zone tile
  const dangerTile = makePainterlyTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(220, 42, 60, 0.22)';
    ctx.fillRect(4, 4, w - 8, h - 8);
    ctx.save();
    ctx.beginPath();
    ctx.rect(5, 5, w - 10, h - 10);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 92, 108, 0.48)';
    ctx.lineWidth = 4;
    for (let d = -w; d < w * 2; d += 22) {
      ctx.beginPath();
      ctx.moveTo(d, 0);
      ctx.lineTo(d + h, h);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255, 110, 120, 0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(5, 5, w - 10, h - 10);
  });

  // Crisp directional facing chevron for tactical flanking/backstab clarity
  const facingChevronTex = makePainterlyTexture(64, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.fillStyle = '#fff5cc';
    ctx.strokeStyle = '#2a1d13';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(14, -8);
    ctx.lineTo(5, -10);
    ctx.lineTo(0, -16);
    ctx.lineTo(-5, -10);
    ctx.lineTo(-14, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });

  // Fiery Crimson Flare rune circle
  const fireRuneTex = makePainterlyTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, 118);
    g.addColorStop(0, 'rgba(255, 112, 56, 0.42)');
    g.addColorStop(0.55, 'rgba(255, 196, 68, 0.25)');
    g.addColorStop(1, 'rgba(255, 68, 36, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = '#ff5c2e';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = '#ff9848';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 102, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffe48a';
    ctx.lineWidth = 2.6;
    for (let s = 0; s < 2; s++) {
      ctx.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = (i * Math.PI * 2) / 3 + (s * Math.PI) / 3;
        const x = Math.cos(a) * 84;
        const y = Math.sin(a) * 84;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  });

  // Warm Golden-Emerald Sanctuary Cure rune circle
  const sanctuaryRuneTex = makePainterlyTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, 118);
    g.addColorStop(0, 'rgba(138, 255, 206, 0.4)');
    g.addColorStop(0.55, 'rgba(255, 234, 138, 0.26)');
    g.addColorStop(1, 'rgba(110, 240, 185, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = '#84ffc8';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = '#ffe994';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 100, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#9effd6';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 76, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.fillStyle = '#fff9d6';
      ctx.fillRect(Math.cos(a) * 88 - 3, Math.sin(a) * 88 - 3, 6, 6);
    }
    ctx.restore();
  });

  return {
    grassVariants,
    stoneVariants,
    shrineTop,
    stoneWall,
    grassCliffSide,
    rockUnderside,
    woodPlanks,
    waterSurface,
    waterfallTex,
    bannerTex,
    moveTile,
    attackTile,
    aoeTile,
    healTile,
    uoMoveTile,
    uoAttackTile,
    uoAoeTile,
    uoHealTile,
    dangerTile,
    cursorTile,
    facingChevronTex,
    cloudPuffTex,
    shadowTex,
    paintedTreeTex,
    paintedShrubTex,
    runeCircleTex,
    fireRuneTex,
    sanctuaryRuneTex,
    slashArcTex,
  };
}
