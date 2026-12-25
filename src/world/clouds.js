import { valueNoise } from './noise.js';
import { createRng } from './paint.js';

// Cumulus clouds, modelled as heaps of spheres: coverage and light per pixel. The sky paints them in the colours
// of its preset, the clouds around the island take theirs from the theme.

// Halved generation resolution (192x88, smoothly upscaled via WebGL linear filtering) = 4x faster map load.
const WIDTH = 192;
const HEIGHT = 88;
const SUN = [-0.42, 0.72, 0.55]; // x right, y up, z toward the viewer

const smoothstep = (from, to, value) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Spheres stacked over a flat base, highest in the middle. */
function heapSpheres(rnd) {
  const spheres = [];
  const columns = 9;
  for (let i = 0; i < columns; i++) {
    const t = ((i + 0.25 + rnd() * 0.5) / columns) * 2 - 1;
    const swell = 1 - Math.abs(t) ** 1.7;
    let y = 0;
    for (let floor = 0; floor <= swell * 2.9 + rnd() * 0.6; floor++) {
      const r = HEIGHT * (0.12 + swell * 0.13) * (1 - floor * 0.13) * (0.85 + rnd() * 0.3);
      y += r * (floor === 0 ? 0.75 : 1.05);
      spheres.push({ x: WIDTH * (0.5 + t * 0.4) + (rnd() - 0.5) * r * 0.9, y: 4 + y, r });
    }
  }
  return spheres;
}

function shapeCloud(seed) {
  const rnd = createRng(seed);
  const spheres = heapSpheres(rnd);
  const [coarse, fine] = [valueNoise(9, 5, seed + 1), valueNoise(31, 15, seed + 2)];
  const cover = new Float32Array(WIDTH * HEIGHT);
  const light = new Float32Array(WIDTH * HEIGHT);
  for (let row = 0; row < HEIGHT; row++) {
    for (let column = 0; column < WIDTH; column++) {
      const [u, v] = [column / WIDTH, row / HEIGHT];
      const curl = (coarse(u, v) - 0.5) * 10 + (fine(u, v) - 0.5) * 5.5; // ragged, wind-blown edges
      const [px, py] = [column + curl, HEIGHT - row + curl * 0.6];
      let [weights, lit, reach] = [0, 0, 0];
      for (const { x, y, r } of spheres) {
        const [dx, dy] = [(px - x) / r, (py - y) / r];
        const inside = 1 - dx * dx - dy * dy;
        if (inside <= 0) continue;
        const depth = Math.sqrt(inside);
        const weight = Math.exp(depth * r * 0.22); // scaled proportionally for WIDTH=192
        weights += weight;
        lit += weight * (dx * SUN[0] + dy * SUN[1] + depth * SUN[2]);
        reach = Math.max(reach, inside);
      }
      const i = row * WIDTH + column;
      const height = (HEIGHT - row) / HEIGHT;
      cover[i] = smoothstep(0, 0.3, reach) * smoothstep(0.02, 0.2, height);
      const crown = 0.45 + 0.55 * smoothstep(0.05, 0.6, height); // the base lies in shade
      light[i] = weights === 0 ? 0 : smoothstep(-0.25, 0.95, lit / weights) * crown;
    }
  }
  return { cover, light };
}

let shapes = null;

/** A canvas with one cloud, coloured from `shade` to `light`, both [r, g, b] from 0 to 255. */
export function drawCloud(kind, light, shade) {
  shapes ??= [shapeCloud(5), shapeCloud(29), shapeCloud(71)];
  const shape = shapes[kind % shapes.length];
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(WIDTH, HEIGHT);
  for (let i = 0; i < shape.cover.length; i++) {
    for (let c = 0; c < 3; c++) image.data[i * 4 + c] = shade[c] + (light[c] - shade[c]) * shape.light[i];
    image.data[i * 4 + 3] = shape.cover[i] * 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export const CLOUD_KINDS = 3;
