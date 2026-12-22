import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EASE, Timeline } from '../src/battle/timeline.js';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);

/** Resolves pending promise callbacks. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('a tween reports eased progress, ends on exactly 1 and then resolves', async () => {
  const timeline = new Timeline();
  const seen = [];
  let done = false;
  timeline.tween(0.2, (k) => seen.push(k), EASE.in).then(() => (done = true));
  timeline.update(0.1);
  await settle();
  assert.equal(done, false);
  timeline.update(0.5);
  await settle();
  close(seen[0], 0.25);
  assert.equal(seen.at(-1), 1);
  assert.equal(done, true);
  assert.equal(timeline.tasks.size, 0);
});

test('every easing curve starts at 0 and lands on 1', () => {
  for (const [name, ease] of Object.entries(EASE)) {
    assert.ok(Math.abs(ease(0)) < 1e-9, `${name} starts at 0`);
    assert.ok(Math.abs(ease(1) - 1) < 1e-9, `${name} ends at 1`);
  }
});

test('a wait of zero seconds resolves on the next update', async () => {
  const timeline = new Timeline();
  let done = false;
  timeline.wait(0).then(() => (done = true));
  timeline.update(0.016);
  await settle();
  assert.equal(done, true);
});

test('battle speed scales game time', () => {
  const timeline = new Timeline();
  timeline.speed = 2;
  close(timeline.update(0.1), 0.2);
});

test('hit-stop freezes tweens and gives back what is left of the frame', () => {
  const timeline = new Timeline();
  let progress = 0;
  timeline.tween(1, (k) => (progress = k));
  timeline.hitStop(0.05);
  assert.equal(timeline.update(0.03), 0);
  assert.equal(progress, 0);
  close(timeline.update(0.03), 0.01);
  close(progress, 0.01);
});

test('the longest hit-stop wins, and high battle speed shortens it', () => {
  const timeline = new Timeline();
  timeline.hitStop(0.1);
  timeline.hitStop(0.02);
  assert.equal(timeline.freeze, 0.1);
  timeline.speed = 2;
  assert.equal(timeline.update(0.05), 0);
  close(timeline.update(0.05), 0.1);
});

test('slow motion slows game time for its duration, then normal pace returns', () => {
  const timeline = new Timeline();
  timeline.slowMo(0.25, 0.2);
  close(timeline.update(0.1), 0.025);
  close(timeline.update(0.2), 0.025 + 0.1);
  close(timeline.update(0.1), 0.1);
});

test('a tween that starts another one lets it begin on the following update', () => {
  const timeline = new Timeline();
  const order = [];
  timeline.tween(0.1, (k) => {
    order.push('first');
    if (k === 1) timeline.tween(0.1, () => order.push('second'));
  });
  timeline.update(0.2);
  assert.deepEqual(order, ['first']);
  timeline.update(0.2);
  assert.deepEqual(order, ['first', 'second']);
});

test('cancelAll drops every task without settling it, even in the middle of an update', async () => {
  const timeline = new Timeline();
  let settled = false;
  let ranAfterCancel = false;
  timeline.tween(1, () => timeline.cancelAll()).then(() => (settled = true));
  timeline.tween(1, () => (ranAfterCancel = true)).then(() => (settled = true));
  timeline.hitStop(0.01);
  timeline.slowMo(0.5, 3);
  timeline.update(0.1);
  await settle();
  assert.equal(ranAfterCancel, false);
  assert.equal(timeline.tasks.size, 0);
  close(timeline.update(0.1), 0.1);
  await settle();
  assert.equal(settled, false);
});
