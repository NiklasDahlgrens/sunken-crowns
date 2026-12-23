// The living towns: what the camera shows, who stands in front of whom, and where words find room.

import test from 'node:test';
import assert from 'node:assert/strict';

import { TownCamera, fitView, frameOf } from '../src/town/townCamera.js';
import { DepthOrder } from '../src/town/depthOrder.js';
import { findRoom } from '../src/town/townOverlay.js';

const WINDOWS = [[1600, 857], [406, 440], [640, 700], [2400, 857], [640, 320]];
const standing = (x, y) => ({ x, y, vx: 0, vy: 0, moving: false });
const letPass = (camera, player, seconds, now = {}) => {
  for (let i = 0; i < seconds * 60; i++) camera.update(1 / 60, player, now);
};

test('no shot ever shows anything beyond the edge of the painting', () => {
  for (const size of WINDOWS) {
    const view = fitView(...size);
    for (const zoom of [0.1, view.widest, 1, 1.7, 2.5]) {
      for (const [x, y] of [[-5, -5], [0, 50], [50, 100], [104, 104], [50, 58]]) {
        const frame = frameOf({ x, y, zoom }, view);
        assert.ok(frame.x - frame.wide * 50 >= -1e-6 && frame.x + frame.wide * 50 <= 100 + 1e-6, `${size} ${zoom} ${x}`);
        assert.ok(frame.y - frame.high * 50 >= -1e-6 && frame.y + frame.high * 50 <= 100 + 1e-6, `${size} ${zoom} ${y}`);
      }
    }
  }
});

test('the camera draws back when Tala rests, and comes back at once when she walks', () => {
  const camera = new TownCamera();
  const tala = standing(20, 80);
  const quiet = { isIdle: true, isQuiet: true };
  letPass(camera, tala, 1, quiet);
  assert.equal(camera.isWide, false);
  letPass(camera, tala, 5, { isIdle: true, isQuiet: false });
  assert.equal(camera.isWide, false, 'it waits until nobody speaks');
  letPass(camera, tala, 14, quiet);
  const { wide, high } = frameOf(camera.shot, camera.view);
  assert.ok(wide > 0.95 && high > 0.95, 'the whole painting');
  letPass(camera, { ...tala, moving: true }, 1.2);
  assert.ok(Math.abs(camera.shot.zoom - 1) < 0.06 && Math.abs(camera.shot.x - 20) < 2);
  letPass(camera, tala, 20, { ...quiet, isCalm: true });
  assert.equal(camera.isWide, false, 'not for players who asked for reduced motion');
});

test('an arrival waits for the curtain, and any input ends it', () => {
  const camera = new TownCamera();
  const tala = standing(36, 76);
  camera.arrive();
  camera.update(1, tala);
  letPass(camera, tala, 6, { isReady: false });
  assert.equal(camera.mode, 'arrive');
  assert.ok(camera.shot.zoom < 0.7);
  letPass(camera, tala, 5.4);
  assert.equal(camera.mode, 'follow');
  assert.ok(Math.abs(camera.shot.zoom - 1) < 0.05);
  camera.arrive();
  camera.wake();
  assert.equal(camera.isWide, false);
});

test('somebody below the foot of a wall is in front of it, somebody above it behind', () => {
  const depth = new DepthOrder([
    { base: 84, foot: [[0, 90], [14, 78]], shape: [[0, 76], [14, 68], [14, 78], [0, 90]] },
    { base: 50, shape: [[60, 30], [70, 30], [70, 36], [66, 36], [66, 50], [64, 50], [64, 36], [60, 36]] }, // a tree
    { base: 40, shape: [[30, 20], [50, 20], [50, 38.5], [30, 40]] }, // a house
  ]);
  assert.ok(depth.of(12, 82) > 84);
  assert.ok(depth.of(2, 86) < 84);
  assert.equal(depth.of(25, 82), 82);
  assert.ok(depth.of(61, 48) < 50, 'the crown of a tree hangs in the air');
  assert.ok(depth.of(49, 39.2) > 40, 'no legs stick out below the wall of the house');
  assert.ok(depth.of(40, 30, true) > 40, 'who belongs into a stall is seen in it');
  assert.ok(depth.coverAt(65, 49, 39) > 0);
  assert.equal(depth.coverAt(65, 55, 45), 0);
});

test('slips of paper cover neither each other nor the buttons, and stay on the stage', () => {
  const stage = { width: 400, height: 300 };
  const header = { left: 0, top: 0, width: 400, height: 40 };
  const first = findRoom({ left: -20, top: 10, width: 200, height: 60 }, [header], stage);
  assert.ok(first.left >= 0 && first.top > 40);
  const second = findRoom({ left: 10, top: 50, width: 200, height: 60 }, [header, first], stage);
  assert.ok(second.top >= first.top + 60 || second.left >= first.left + 200);
  assert.ok(second.left + 200 <= 400 && second.top + 60 <= 300);
});
