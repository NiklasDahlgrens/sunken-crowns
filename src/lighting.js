import { drawCloud } from './world/clouds.js';
import { createRng, dab, paintTexture } from './world/paint.js';

// Lighting moods for the 3D dioramas. Maps pick one with `defaultLighting`; the Style Lab can override it.
//
// skyStops     gradient top, middle, bottom
// clouds       colour of painted clouds in the sun and in the shade, [r, g, b]
// ambience     light on clouds, spray and distant isles
// beamColor, beamStrength   sunbeams
// cloudShade   how dark the shadows of passing clouds are, 0..1
// caustics     light that dances on the ground under water
// stars, rays  what the painted sky shows besides clouds
export const LIGHTING_PRESETS = {
  storybook: {
    skyStops: ['#477eb8', '#9ec9e8', '#f5e8cc'],
    clouds: { light: [255, 250, 236], shade: [186, 208, 230] },
    sunColor: 0xffe4ad, sunIntensity: 2.35, sunPos: [12, 13, 5],
    fillColor: 0x82a4e8, fillIntensity: 0.42,
    hemiSky: 0xd6e6ff, hemiGround: 0x5c4430, hemiIntensity: 0.56,
    spriteTint: 0xfffaf0, bloomStrength: 0.2,
    ambience: 0xfff6e6, beamColor: 0xffe9b8, beamStrength: 0.13, cloudShade: 0.55,
  },
  day: {
    skyStops: ['#3592de', '#6dbff5', '#cbeeff'],
    clouds: { light: [255, 255, 255], shade: [176, 214, 242] },
    sunColor: 0xfff0c4, sunIntensity: 2.3, sunPos: [10, 16, 6],
    fillColor: 0x6cb5ff, fillIntensity: 0.34,
    hemiSky: 0xaadfff, hemiGround: 0x5c4634, hemiIntensity: 0.56,
    spriteTint: 0xffffff, bloomStrength: 0.22,
    ambience: 0xffffff, beamColor: 0xfff3cf, beamStrength: 0.12, cloudShade: 0.55,
  },
  golden: {
    skyStops: ['#3d639e', '#c97f5c', '#ffd48a'],
    clouds: { light: [255, 238, 206], shade: [214, 150, 132] },
    sunColor: 0xffbc5e, sunIntensity: 2.6, sunPos: [14, 10, 4],
    fillColor: 0x8294de, fillIntensity: 0.34,
    hemiSky: 0xffd096, hemiGround: 0x4f3636, hemiIntensity: 0.52,
    spriteTint: 0xfff0db, bloomStrength: 0.26,
    ambience: 0xffe0bc, beamColor: 0xffc873, beamStrength: 0.17, cloudShade: 0.5,
  },
  dawn: {
    skyStops: ['#385898', '#7aa4de', '#f2dfd4'],
    clouds: { light: [255, 246, 240], shade: [182, 190, 226] },
    sunColor: 0xffe2ea, sunIntensity: 2.15, sunPos: [-9, 14, 8],
    fillColor: 0x9ac6ff, fillIntensity: 0.4,
    hemiSky: 0xcce4ff, hemiGround: 0x504c68, hemiIntensity: 0.62,
    spriteTint: 0xf4f7ff, bloomStrength: 0.22,
    ambience: 0xf4f2ff, beamColor: 0xffe6e0, beamStrength: 0.13, cloudShade: 0.5,
  },
  dusk: {
    skyStops: ['#4a3f7a', '#c96f7c', '#f7b98a'],
    clouds: { light: [255, 214, 190], shade: [176, 104, 142] },
    sunColor: 0xffb07c, sunIntensity: 2.6, sunPos: [14, 11, 4],
    fillColor: 0x8f86e6, fillIntensity: 0.62,
    hemiSky: 0xecc0d6, hemiGround: 0x5e3e50, hemiIntensity: 0.8,
    spriteTint: 0xffe9dc, bloomStrength: 0.28,
    ambience: 0xffc9b4, beamColor: 0xffa46c, beamStrength: 0.17, cloudShade: 0.4,
  },
  mist: {
    skyStops: ['#8fc4bd', '#cfe3d4', '#f6efd9'],
    clouds: { light: [255, 255, 248], shade: [196, 218, 208] },
    sunColor: 0xfff3d2, sunIntensity: 1.75, sunPos: [8, 16, 7],
    fillColor: 0xb8e2dc, fillIntensity: 0.52,
    hemiSky: 0xe6f6ea, hemiGround: 0x6b7a64, hemiIntensity: 0.86,
    spriteTint: 0xfafff6, bloomStrength: 0.24,
    ambience: 0xfbfff4, beamColor: 0xfff6d8, beamStrength: 0.17, cloudShade: 0.35,
  },
  starlight: {
    skyStops: ['#1f2a63', '#5a4b9c', '#c79ccb'],
    clouds: { light: [222, 206, 252], shade: [128, 104, 178] },
    sunColor: 0xd3dcff, sunIntensity: 2.05, sunPos: [-10, 15, 7],
    fillColor: 0xb58cf0, fillIntensity: 0.55,
    hemiSky: 0x9fa8f0, hemiGround: 0x5a4a78, hemiIntensity: 0.88,
    spriteTint: 0xe9eaff, bloomStrength: 0.32,
    ambience: 0xb9b4ee, beamColor: 0xb7c4ff, beamStrength: 0.1, cloudShade: 0.3, stars: true,
  },
  abyss: {
    skyStops: ['#5cc7c9', '#1c7487', '#0d3350'],
    clouds: { light: [64, 166, 174], shade: [12, 62, 90] },
    sunColor: 0xcffff0, sunIntensity: 2.0, sunPos: [3, 20, 5],
    fillColor: 0x4fa9e0, fillIntensity: 0.6,
    hemiSky: 0x8fe6e0, hemiGround: 0x2b5266, hemiIntensity: 0.86,
    spriteTint: 0xe6fffa, bloomStrength: 0.3,
    ambience: 0x8fdcd8, beamColor: 0xa6fff0, beamStrength: 0.2, cloudShade: 0, caustics: 0.42, rays: true,
  },
};

/** Shafts of light that fall from far above, each built up from thin layers so that its edges stay soft. */
function paintRays(ctx, w, h, rnd) {
  const layers = 9;
  const fade = ctx.createLinearGradient(0, 0, 0, h * 0.85);
  fade.addColorStop(0, `rgba(190, 255, 240, ${0.26 / layers})`);
  fade.addColorStop(1, 'rgba(190, 255, 240, 0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = fade;
  for (let i = 0; i < 9; i++) {
    const [x, width] = [w * (0.08 + i * 0.11 + rnd() * 0.05), 12 + rnd() * 26];
    for (let layer = 1; layer <= layers; layer++) {
      const half = (width * layer) / layers;
      ctx.beginPath();
      ctx.moveTo(x - half, 0);
      ctx.lineTo(x + half, 0);
      ctx.lineTo(x + half * 2.6 - w * 0.12, h * 0.85);
      ctx.lineTo(x - half * 2.6 - w * 0.12, h * 0.85);
      ctx.fill();
    }
  }
  ctx.restore();
}

function paintSky(ctx, w, h, { skyStops: [top, middle, bottom], clouds, stars, rays }) {
  const rnd = createRng(77);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, top);
  sky.addColorStop(0.5, middle);
  sky.addColorStop(1, bottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  if (stars) {
    for (let i = 0; i < 260; i++) {
      const [x, y, r] = [rnd() * w, rnd() ** 1.4 * h * 0.8, 0.5 + rnd() ** 3 * 1.7];
      ctx.globalAlpha = (0.35 + rnd() * 0.65) * (1 - y / h);
      dab(ctx, x, y, r, r, 0, i % 4 ? '#ffffff' : '#ffe9c0');
    }
    ctx.globalAlpha = 1;
  }
  if (rays) paintRays(ctx, w, h, rnd);

  const glow = ctx.createRadialGradient(w * 0.84, h * 0.12, 10, w * 0.84, h * 0.12, w * 0.62);
  glow.addColorStop(0, 'rgba(255, 252, 224, 0.36)');
  glow.addColorStop(0.5, 'rgba(255, 246, 206, 0.12)');
  glow.addColorStop(1, 'rgba(255, 246, 206, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Small clouds far up, then a sea of them below the island that grows toward the viewer
  const kinds = [0, 1, 2].map((kind) => drawCloud(kind, clouds.light, clouds.shade));
  const place = (x, y, width, alpha) => {
    const cloud = kinds[Math.floor(rnd() * kinds.length)];
    ctx.globalAlpha = alpha;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rnd() > 0.5 ? 1 : -1, 1);
    ctx.drawImage(cloud, -width / 2, 0, width, (width * cloud.height) / cloud.width);
    ctx.restore();
  };
  for (let i = 0; i < 7; i++) {
    place(rnd() * w, h * (0.06 + rnd() * 0.4), w * (0.08 + rnd() * 0.1), 0.35 + rnd() * 0.3);
  }
  for (let row = 0; row < 5; row++) {
    const [y, width, alpha] = [h * (0.6 + row * 0.075), w * (0.2 + row * 0.055), 0.42 + row * 0.12];
    for (let i = 0; i < 7; i++) {
      const x = ((i + (row % 2) * 0.5 + rnd() * 0.5) / 6.5) * w;
      place(x, y, width * (0.8 + rnd() * 0.4), alpha);
    }
  }
  ctx.globalAlpha = 1;
}

const skyCache = new Map();

/** Sky backdrops are painted on first use and then shared by every map. */
export function getSkyTexture(presetKey) {
  if (!skyCache.has(presetKey)) {
    const paint = (ctx, w, h) => paintSky(ctx, w, h, LIGHTING_PRESETS[presetKey]);
    skyCache.set(presetKey, paintTexture(1024, 640, paint));
  }
  return skyCache.get(presetKey);
}
