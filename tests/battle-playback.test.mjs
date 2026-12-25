// How the game shows what the rules decided, without a page: only the calls that the interface and the effects get.

import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';

import { createFighter } from './helpers/battle.mjs';
import { installStorage } from './helpers/browserless.mjs';

let SunkenCrownsGame;

before(async () => {
  installStorage();
  // The game starts itself once the page has loaded, which here it never does.
  globalThis.window ??= { addEventListener() {} };
  globalThis.document ??= { addEventListener() {} };
  ({ SunkenCrownsGame } = await import('../src/game.js'));
});

/** Just enough of a game to play events on, and a list of what it was asked to show. */
function createShow() {
  const shown = [];
  const note = (name) => (...details) => void shown.push([name, ...details]);
  const effects = { mend: note('mend'), guard: note('guard'), say: note('say'), bark: note('bark') };
  const show = Object.create(SunkenCrownsGame.prototype);
  Object.assign(show, {
    effects, shown, campaign: {}, units: [], battleStats: {}, valor: 0, heroKoCount: 0,
    prepareArrivals() {}, refreshDangerZone() {}, showHp: note('hp'),
  });
  return show;
}

describe('a healing skill', () => {
  const heal = async (casterId) => {
    const show = createShow();
    const tala = Object.assign(createFighter({ team: 'player', id: 'tala' }), { heroId: 'tala', view: { showStatuses() {} } });
    const caster = casterId === 'tala' ? tala : Object.assign(createFighter({ team: 'player', id: casterId }), { heroId: casterId });
    show.battleStats = { [casterId]: { damage: 0, healing: 0, kills: 0 } };
    const event = { type: 'heal', unit: tala, amount: 15, hp: 90, source: 'skill' };
    await show.playEvents([event], { attacker: caster, skill: {}, beats: new Map() });
    return { show, barks: show.shown.filter(([name]) => name === 'bark').map(([, unit]) => unit.heroId) };
  };

  test('is shown to its end, and the healed hero says thank you', async () => {
    const { show, barks } = await heal('elowen');
    assert.ok(show.shown.some(([name, , text]) => name === 'say' && text === '+15'));
    assert.deepEqual(barks, ['tala']);
    assert.equal(show.battleStats.elowen.healing, 15);
  });

  test('gets no thanks from a hero who heals herself', async () => {
    assert.deepEqual((await heal('tala')).barks, []);
  });
});
