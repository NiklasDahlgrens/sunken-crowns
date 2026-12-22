import * as THREE from 'three';

// Lighting moods for the 3D dioramas. Maps pick one with `defaultLighting`; the Style Lab can override it.
// skyStops: gradient top, middle, bottom, cloud tint.
export const LIGHTING_PRESETS = {
  storybook: {
    skyStops: ['#477eb8', '#9ec9e8', '#f5e8cc', 'rgba(255, 248, 232, 0.82)'],
    sunColor: 0xffe4ad, sunIntensity: 2.35, sunPos: [12, 13, 5],
    fillColor: 0x82a4e8, fillIntensity: 0.42,
    hemiSky: 0xd6e6ff, hemiGround: 0x5c4430, hemiIntensity: 0.56,
    spriteTint: 0xfffaf0, bloomStrength: 0.2,
  },
  day: {
    skyStops: ['#3592de', '#6dbff5', '#cbeeff', 'rgba(255, 255, 255, 0.78)'],
    sunColor: 0xfff0c4, sunIntensity: 2.3, sunPos: [10, 16, 6],
    fillColor: 0x6cb5ff, fillIntensity: 0.34,
    hemiSky: 0xaadfff, hemiGround: 0x5c4634, hemiIntensity: 0.56,
    spriteTint: 0xffffff, bloomStrength: 0.22,
  },
  golden: {
    skyStops: ['#3d639e', '#c97f5c', '#ffd48a', 'rgba(255, 236, 198, 0.75)'],
    sunColor: 0xffbc5e, sunIntensity: 2.6, sunPos: [14, 10, 4],
    fillColor: 0x8294de, fillIntensity: 0.34,
    hemiSky: 0xffd096, hemiGround: 0x4f3636, hemiIntensity: 0.52,
    spriteTint: 0xfff0db, bloomStrength: 0.26,
  },
  dawn: {
    skyStops: ['#385898', '#7aa4de', '#f2dfd4', 'rgba(255, 244, 236, 0.74)'],
    sunColor: 0xffe2ea, sunIntensity: 2.15, sunPos: [-9, 14, 8],
    fillColor: 0x9ac6ff, fillIntensity: 0.4,
    hemiSky: 0xcce4ff, hemiGround: 0x504c68, hemiIntensity: 0.62,
    spriteTint: 0xf4f7ff, bloomStrength: 0.22,
  },
};

function makeSkyTexture(topHex, midHex, botHex, cloudRgba) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, topHex);
  g.addColorStop(0.5, midHex);
  g.addColorStop(1, botHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  const sunGlow = ctx.createRadialGradient(430, 60, 10, 430, 60, 320);
  sunGlow.addColorStop(0, 'rgba(255, 252, 224, 0.36)');
  sunGlow.addColorStop(0.5, 'rgba(255, 246, 206, 0.12)');
  sunGlow.addColorStop(1, 'rgba(255, 246, 206, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, 512, 512);

  [
    [60, 460, 140, 70], [160, 490, 120, 60], [450, 460, 150, 75],
    [370, 495, 110, 55], [40, 170, 95, 45], [475, 230, 95, 45],
  ].forEach(([x, y, rx, ry]) => {
    const cg = ctx.createRadialGradient(x, y - 10, 8, x, y, rx);
    cg.addColorStop(0, cloudRgba);
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const skyCache = new Map();

/** Sky backdrops are painted on first use and then shared by every map. */
export function getSkyTexture(presetKey) {
  if (!skyCache.has(presetKey)) {
    skyCache.set(presetKey, makeSkyTexture(...LIGHTING_PRESETS[presetKey].skyStops));
  }
  return skyCache.get(presetKey);
}
