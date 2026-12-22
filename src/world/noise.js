import * as THREE from 'three';
import { createRng } from './paint.js';

const SIZE = 256;

const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

/** Smooth noise on a lattice of `columns` × `rows` that repeats at its edges. */
export function valueNoise(columns, rows, seed) {
  const rnd = createRng(seed);
  const lattice = Array.from({ length: columns * rows }, rnd);
  const at = (x, y) => lattice[(y % rows) * columns + (x % columns)];
  return (u, v) => {
    const [x, y] = [u * columns, v * rows];
    const [ix, iy] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [smooth(x - ix), smooth(y - iy)];
    return mix(mix(at(ix, iy), at(ix + 1, iy), fx), mix(at(ix, iy + 1), at(ix + 1, iy + 1), fx), fy);
  };
}

/** Bright web between scattered points, like light on the bottom of a pool. */
function webNoise(cells, seed) {
  const rnd = createRng(seed);
  const points = Array.from({ length: cells * cells }, () => [rnd(), rnd()]);
  return (u, v) => {
    const [x, y] = [u * cells, v * cells];
    const [ix, iy] = [Math.floor(x), Math.floor(y)];
    let [nearest, second] = [9, 9];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const [px, py] = points[((iy + dy + cells) % cells) * cells + ((ix + dx + cells) % cells)];
        const distance = Math.hypot(ix + dx + px - x, iy + dy + py - y);
        if (distance < nearest) [nearest, second] = [distance, nearest];
        else if (distance < second) second = distance;
      }
    }
    return Math.max(0, 1 - (second - nearest) * 2.6) ** 2;
  };
}

/** One tiling texture for everything that drifts: r broad clouds, g web of light, b fine grain, a long streaks. */
export function createNoiseTexture() {
  const broad = [valueNoise(4, 4, 11), valueNoise(9, 9, 12), valueNoise(21, 21, 13)];
  const fine = [valueNoise(24, 24, 21), valueNoise(61, 61, 22)];
  const streaks = [valueNoise(4, 32, 31), valueNoise(7, 61, 32)];
  const web = webNoise(7, 41);
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [u, v] = [x / SIZE, y / SIZE];
      const offset = (y * SIZE + x) * 4;
      data[offset] = 255 * (broad[0](u, v) * 0.6 + broad[1](u, v) * 0.28 + broad[2](u, v) * 0.12);
      data[offset + 1] = 255 * web(u, v);
      data[offset + 2] = 255 * (fine[0](u, v) * 0.6 + fine[1](u, v) * 0.4);
      data[offset + 3] = 255 * (streaks[0](u, v) * 0.6 + streaks[1](u, v) * 0.4);
    }
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
