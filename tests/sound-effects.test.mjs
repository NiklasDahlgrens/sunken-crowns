import assert from 'node:assert/strict';
import { test } from 'node:test';

import { installStorage } from './helpers/browserless.mjs';

installStorage();
const { settings } = await import('../src/settings.js');
const { RINGS, SOUNDS } = await import('../src/data/sounds.js');
const { sfx } = await import('../src/sfx.js');

const NAMES = [
  'select undo step rotate buy slash gunblade hawk jump spell heal hit crit levelUp victory',
  'cardPick cardPlace cardFlip cardCombo cardDraw cardReveal cardWin cardLose packOpen',
  'bow bolt fire frost holy wind thunder tide charge impact guard burn land knockOut bossPhase turnStart defeat',
  'hover open close error coin equip anvil footstep quest achievement secret',
  'warHorn bellToll crystalCrack swordDraw campfireCrackle crowdCheer dramaticBoom',
].flatMap((line) => line.split(' '));

/** Just enough of Web Audio to count what an effect builds. */
function fakeMixer() {
  const context = { currentTime: 0, sampleRate: 100, built: 0 };
  const param = () => ({
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    setTargetAtTime() {},
  });
  const node = () => {
    context.built += 1;
    return { gain: param(), frequency: param(), Q: param(), connect: (next) => next, start() {}, stop() {} };
  };
  Object.assign(context, {
    createGain: node,
    createOscillator: node,
    createBiquadFilter: node,
    createBufferSource: node,
    createBuffer: (channels, length) => ({ getChannelData: () => new Float32Array(length) }),
  });
  return { audible: true, graph: { context, effects: { input: node(), echo: node() } } };
}

test('every effect the game calls exists and is safe without audio', () => {
  for (const name of NAMES) assert.doesNotThrow(() => sfx[name](), name);
});

test('every effect builds a sound of its own', () => {
  const mixer = fakeMixer();
  const player = new sfx.constructor(mixer);
  for (const name of NAMES) {
    const before = mixer.graph.context.built;
    player[name]();
    assert.ok(mixer.graph.context.built > before, `${name} is silent`);
  }
  const layers = Object.values(SOUNDS).map((sound) => JSON.stringify(sound.layers));
  assert.equal(new Set(layers).size, layers.length);
});

test('sounds stay few: no doubles in the same instant, and the oldest makes room', () => {
  const mixer = fakeMixer();
  const player = new sfx.constructor(mixer);
  player.hit();
  player.hit();
  assert.equal(player.playing.length, 1);
  for (const name of Object.keys(SOUNDS)) player.play(name);
  assert.equal(player.playing.length, 12);
  mixer.graph.context.currentTime = 60;
  player.hit();
  assert.equal(player.playing.length, 1);
});

test('the layers of every sound are playable', () => {
  for (const [name, { layers }] of Object.entries(SOUNDS)) {
    for (const { type, body, fade, level, from = 440, to = 440, pitch = 440 } of layers) {
      assert.ok(['tone', 'noise', 'ring', 'chime'].includes(type), `${name}: ${type}`);
      assert.ok(body === undefined || RINGS[body], `${name}: ${body}`);
      assert.ok(fade > 0 && level > 0, name);
      for (const hertz of [from, to, pitch]) assert.ok(hertz > 20 && hertz < 16000, `${name}: ${hertz} Hz`);
    }
  }
});

test('muted reads and writes the shared setting', () => {
  sfx.muted = true;
  assert.equal(settings.get('muted'), true);
  settings.set('muted', false);
  assert.equal(sfx.muted, false);
});
