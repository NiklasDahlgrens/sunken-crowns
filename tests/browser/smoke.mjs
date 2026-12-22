// Optional walkthrough in a real browser: npm run test:browser
// Opens every screen, presses the real buttons, plays every battle, and fails on any console error or failed request.
//
// Usage: node tests/browser/smoke.mjs [scenario ...] [--shots=<folder>] [--list]
// Needs Node 22+ and an installed Chrome, Edge or Chromium (or BROWSER_BIN=<path to one>).

import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { serve } from '../../tools/serve.mjs';
import { launchBrowser } from './driver.mjs';

const PARALLEL = 3;
const CITY_ROUTES = ['world_banaue', 'world_solis', 'world_watchtower', 'world_observatory', 'world_mist'];

// ---------------------------------------------------------------------------
// Steps shared by the scenarios
// ---------------------------------------------------------------------------
const onScreen = (screen) => `window.__tactics?.screen === '${screen}'`;

async function openPreview(page, url, route) {
  await page.goto(`${url}/?preview=${route}`);
  await page.waitFor(onScreen(/^world_/.test(route) ? 'camp' : 'battle'));
}

/** The modal of the open-world screens, or null. */
const worldModal = `document.querySelector('#world-modal-backdrop')`;

async function closeWorldModal(page) {
  await page.press('Escape');
  await page.waitFor(`!${worldModal}`);
}

/** Lets both sides play with the game's own planner, through the same calls a click makes, until the result screen. */
async function playBattle(page) {
  await page.eval(async () => {
    const { planEnemyTurn } = await import('/src/battle/ai.js');
    const game = window.__tactics;
    game.timeline.speed = 8;
    clearInterval(window.__autoplay);
    window.__autoplay = setInterval(() => {
      if (game.dialogueActive) return game.ui.skipDialogue();
      const unit = game.getCommandableUnit();
      if (!unit) return undefined;
      const planned = unit.moved ? { ...unit, stats: { ...unit.stats, mov: 0 } } : unit;
      const plan = planEnemyTurn({ grid: game.world, units: game.units, unit: planned });
      const goal = plan?.path?.at(-1);
      if (goal && !unit.moved && (goal.gx !== unit.gx || goal.gz !== unit.gz)) return game.handleBoardClick(goal);
      if (plan?.skill && !unit.acted) {
        game.setCommandMode('skill', plan.skill.id);
        return game.handleBoardClick({ gx: plan.tx, gz: plan.tz });
      }
      return game.endActiveUnitTurn();
    }, 30);
  });
  await page.waitFor(
    `window.__tactics.battleEnded && document.querySelector('#result-modal').classList.contains('show')`,
    { timeout: 60000 }
  );
  return page.eval(() => {
    clearInterval(window.__autoplay);
    const game = window.__tactics;
    return {
      won: document.querySelector('#result-box').classList.contains('victory'),
      heroes: game.units.filter((u) => u.team === 'player' && u.alive).length,
      foes: game.units.filter((u) => u.team !== 'player' && u.alive).length,
    };
  });
}

// ---------------------------------------------------------------------------
// Scenarios
// ---------------------------------------------------------------------------
const SCENARIOS = {
  async title({ page, url, shot }) {
    await page.goto(`${url}/`);
    await page.waitFor(`${onScreen('title')} && !document.querySelector('#btn-new-campaign').disabled`);
    await shot('title');
    assert.equal(await page.eval(`document.querySelector('#btn-continue-campaign').disabled`), true);

    await page.click('#btn-new-campaign');
    await page.waitFor(onScreen('camp'));
    await page.eval(() => window.__tactics.ui.skipDialogue());
    await page.waitFor(`!window.__tactics.dialogueActive`);
    const state = () =>
      page.eval(() => {
        const { gold, unlockedHeroes, activeSlot, world } = window.__tactics.campaign;
        return { gold, unlockedHeroes, activeSlot, city: world.currentCityId };
      });
    const started = await state();
    assert.deepEqual(started.unlockedHeroes, ['tala'], 'a new story starts with Tala alone');

    await page.goto(`${url}/`);
    await page.waitFor(`${onScreen('title')} && !document.querySelector('#btn-continue-campaign').disabled`);
    await page.click('#btn-continue-campaign');
    await page.waitFor(onScreen('camp'));
    assert.deepEqual(await state(), started, 'Continue restores the saved story');
  },

  /** A player of the first public version comes back: their save opens and every screen works with it. */
  async oldSaves({ page, url, shot }) {
    for (const name of ['before-slots', 'midgame', 'finished']) {
      const raw = await readFile(new URL(`../fixtures/saves/${name}.json`, import.meta.url), 'utf8');
      const key = name === 'before-slots' ? 'sunken_crowns_poc_save_v1' : 'sunken_crowns_save_slot_1';
      await page.goto(`${url}/`);
      await page.waitFor(onScreen('title'));
      await page.eval((slot, data) => {
        localStorage.clear();
        localStorage.setItem(slot, data);
      }, key, raw);
      await page.goto(`${url}/`);
      await page.waitFor(`${onScreen('title')} && !document.querySelector('#btn-continue-campaign').disabled`);
      await page.click('#btn-continue-campaign');
      await page.waitFor(onScreen('camp'));
      const { gold, completedChapters } = JSON.parse(raw);
      const opened = await page.eval(() => {
        const { campaign } = window.__tactics;
        return { gold: campaign.gold, completedChapters: campaign.completedChapters };
      });
      assert.deepEqual(opened, { gold, completedChapters });
      for (const tab of ['map', 'party', 'deck', 'city']) {
        await page.click(`[data-camp-tab="${tab}"]`);
        await page.sleep(150);
        await shot(`save-${name}-${tab}`);
      }
    }
  },

  async cities({ page, url, shot }) {
    for (const route of CITY_ROUTES) {
      await openPreview(page, url, route);
      await page.waitFor(`!!document.querySelector('#city-walk-canvas')`);
      const position = () => page.eval(() => ({ ...window.__tactics.ui.worldUI.walkEngine.player }));
      const before = await position();
      for (const key of ['d', 'a', 'w', 's']) {
        await page.keyDown(key);
        await page.sleep(160);
        await page.keyUp(key);
      }
      const after = await position();
      assert.notDeepEqual([after.x, after.y], [before.x, before.y], `${route}: Tala walks`);
      await shot(route);

      const spots = await page.eval(() => {
        const { campaign } = window.__tactics;
        return campaign.getCurrentCity().spots
          .filter((s) => s.kind !== 'battle' && !(s.isHiddenUntil && !s.isHiddenUntil(campaign)))
          .filter((s) => !s.isUnlocked || s.isUnlocked(campaign))
          .map((s) => s.id);
      });
      for (const id of spots) {
        await page.eval((spotId) => {
          const { campaign, ui } = window.__tactics;
          ui.worldUI.handleSpotInteraction(campaign.getCurrentCity().spots.find((s) => s.id === spotId));
        }, id);
        await page.waitFor(`${worldModal}?.innerText.trim().length > 20`);
        await closeWorldModal(page);
      }
      for (const button of ['#btn-open-quests', '#btn-open-feats', '#btn-open-saves']) {
        await page.click(button);
        await page.waitFor(`!!${worldModal}`);
        await closeWorldModal(page);
      }
    }
  },

  async map({ page, url, shot }) {
    await openPreview(page, url, 'world_mist');
    const cities = await page.eval(async () => (await import('/src/data/worldData.js')).WORLD_CITIES.map((c) => c.id));
    for (const id of cities) {
      await page.click('[data-camp-tab="map"]');
      await page.waitFor(`!!document.querySelector('[data-map-city="${id}"]')`);
      await page.click(`[data-map-city="${id}"]`);
      if (id === cities[0]) await shot('map');
      await page.click('[data-travel-to], #btn-enter-current-city');
      await page.waitFor(
        `window.__tactics.campaign.world.currentCityId === '${id}' && !!document.querySelector('#city-walk-canvas')`
      );
    }
  },

  async shops({ page, url, shot }) {
    await openPreview(page, url, 'world_mist');
    const shops = await page.eval(async () => {
      const { campaign } = window.__tactics;
      campaign.gold = 90000;
      campaign.world.reputation = 900;
      campaign.world.shards = 90;
      return Object.keys((await import('/src/data/worldData.js')).WORLD_SHOPS);
    });
    // Gold alone proves nothing here, because a purchase can complete a quest that pays more than it cost.
    const owned = () => page.eval(() => {
      const { inventory, triad, world } = window.__tactics.campaign;
      const cards = Object.values(triad.ownedCards).reduce((sum, n) => sum + n, 0);
      return inventory.length + cards + world.keyItems.length;
    });
    const openShop = (shopId, tab = 'buy') =>
      page.eval((data) => {
        const { worldUI } = window.__tactics.ui;
        worldUI.modal = { kind: 'shop', data };
        worldUI.render();
      }, { shopId, tab });

    for (const shopId of shops) {
      for (const goods of ['[data-buy-pack]', '[data-buy-card]', '[data-buy-item]', '[data-buy-key]']) {
        await openShop(shopId);
        await page.waitFor(`!!${worldModal}`);
        if (!(await page.eval(`!!document.querySelector('${goods}:not([disabled])')`))) continue;
        const before = await owned();
        await page.click(`${goods}:not([disabled])`);
        assert.ok((await owned()) > before, `${shopId}: ${goods} delivers`);
      }
      await shot(`shop-${shopId}`);
    }

    const smithy = await page.eval(async () => {
      const { WORLD_SHOPS } = await import('/src/data/worldData.js');
      return Object.values(WORLD_SHOPS).find((s) => s.hasUpgradeAnvil).id;
    });
    await openShop(smithy, 'anvil');
    await page.click('[data-upgrade-item]:not([disabled])');
    await page.waitFor(`Object.values(window.__tactics.campaign.world.itemUpgrades).some((level) => level > 0)`);
    await shot('anvil');
  },

  async party({ page, url, shot }) {
    await openPreview(page, url, 'world_observatory');
    await page.eval(async () => {
      const { ITEMS } = await import('/src/data/items.js');
      window.__tactics.campaign.inventory = Object.keys(ITEMS);
    });
    await page.click('[data-camp-tab="party"]');
    const heroes = await page.eval(() => window.__tactics.campaign.unlockedHeroes);
    for (const id of heroes) {
      await page.click(`[data-select-hero="${id}"]`);
      const gear = () => page.eval((hero) => ({ ...window.__tactics.campaign.heroes[hero].equip }), id);
      await page.click('#btn-auto-equip');
      const best = await gear();
      assert.ok(best.weapon && best.armor, `${id} wears a weapon and armor`);
      await page.click('[data-unequip]');
      assert.notDeepEqual(await gear(), best, `${id} takes a piece off`);
      await page.click('[data-equip-idx]:not([disabled])');
    }
    await shot('party');
  },

  async triad({ page, url, shot }) {
    await openPreview(page, url, 'world_banaue');
    await page.click('[data-camp-tab="deck"]');
    const tabs = await page.eval(() => [...document.querySelectorAll('[data-triad-sub]')].map((b) => b.dataset.triadSub));
    for (const tab of tabs) {
      await page.click(`[data-triad-sub="${tab}"]`);
      await shot(`triad-${tab}`);
    }
    await page.click('[data-camp-tab="city"]');
    await page.eval(() => {
      const { campaign, ui } = window.__tactics;
      ui.worldUI.handleSpotInteraction(campaign.getCurrentCity().spots.find((s) => s.challengerId && s.kind === 'npc'));
    });
    await page.click('[data-duel-npc]');
    await page.waitFor(`!!window.__tactics.ui.triad.match`);
    const played = () => page.eval(() => {
      const { wins, losses, draws } = window.__tactics.campaign.triad;
      return wins + losses + draws;
    });
    const before = await played();
    while (!(await page.eval(`window.__tactics.ui.triad.match.finished`))) {
      await page.waitFor(`(() => { const m = window.__tactics.ui.triad.match; return m.finished || (m.turn === 'player' && !m.busy); })()`);
      if (await page.eval(`window.__tactics.ui.triad.match.finished`)) break;
      await page.click('[data-pick-hand]');
      await page.click('[data-place-cell]');
      await page.sleep(80);
    }
    await page.waitFor(`!!document.querySelector('[data-claim-card], #btn-triad-hall')`);
    await shot('triad-result');
    assert.equal(await played(), before + 1, 'the match is recorded once');
    if (await page.eval(`!!document.querySelector('[data-claim-card]')`)) await page.click('[data-claim-card]');
    await page.waitFor(`!!document.querySelector('#btn-triad-hall')`);
    await page.click('#btn-triad-hall');
    await page.waitFor(`!window.__tactics.ui.triad.match`);
  },

  story: battles((c) => !c.isBounty),
  bounties: battles((c) => c.isBounty),
  contracts1: contracts(0),
  contracts2: contracts(1),
};

/** Plays every matching chapter one after the other in the same page, which also shows whether anything piles up. */
function battles(matches) {
  return async ({ page, url, shot }) => {
    await openPreview(page, url, 'ch3');
    const chapters = await page.eval(async () =>
      (await import('/src/data/chapters.js')).CHAPTERS.map(({ id, isBounty }) => ({ id, isBounty: !!isBounty }))
    );
    for (const { id } of chapters.filter(matches)) {
      await page.eval((chapterId) => {
        const { campaign } = window.__tactics;
        campaign.unlockedHeroes.forEach((hero) => (campaign.heroes[hero].level = 8));
        window.__tactics.startChapter(chapterId);
      }, id);
      await page.sleep(400);
      await shot(`chapter-${id}`);
      const result = await playBattle(page);
      assert.ok(result.won ? result.foes === 0 : result.heroes === 0, `chapter ${id} ends cleanly`);
      await page.click('#btn-res-camp');
      await page.waitFor(onScreen('camp'));
    }
  };
}

function contracts(half) {
  return async ({ page, url, shot }) => {
    await openPreview(page, url, 'world_mist');
    const ids = await page.eval(async () => (await import('/src/data/contracts.js')).CONTRACTS.map((c) => c.id));
    for (const id of ids.filter((_, i) => i % 2 === half)) {
      await page.eval((contractId) => {
        const { campaign } = window.__tactics;
        campaign.unlockedHeroes.forEach((hero) => (campaign.heroes[hero].level = 8));
        window.__tactics.startContract(contractId, { force: true });
      }, id);
      await page.waitFor(onScreen('battle'));
      await page.sleep(400);
      await shot(id);
      const result = await playBattle(page);
      assert.ok(result.won ? result.foes === 0 : result.heroes === 0, `${id} ends cleanly`);
      await page.click('#btn-res-camp');
      await page.waitFor(onScreen('camp'));
    }
  };
}

// ---------------------------------------------------------------------------
// Runner
// ---------------------------------------------------------------------------
async function run(browser, name, shotsDir) {
  const server = await serve(0); // its own port, so its own origin and its own save slots
  const page = await browser.newPage();
  const shot = (label) => shotsDir && page.screenshot(path.join(shotsDir, `${label}.jpg`));
  const started = Date.now();
  let failure = null;
  try {
    await SCENARIOS[name]({ page, url: server.url, shot });
    assert.deepEqual(page.log.errors, [], 'no console errors');
    assert.deepEqual(page.log.failed, [], 'no failed requests');
  } catch (error) {
    failure = [error.message, ...page.log.errors, ...page.log.failed].join('\n    ');
    await Promise.resolve(shot(`failed-${name}`)).catch(() => {});
  }
  await page.close();
  await server.close();
  console.log(`${failure ? 'FAIL' : ' ok '} ${name} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
  if (failure) console.log(`    ${failure}`);
  return !failure;
}

const args = process.argv.slice(2);
const names = args.filter((arg) => !arg.startsWith('--'));
const shotsDir = args.find((arg) => arg.startsWith('--shots='))?.slice('--shots='.length);
const unknown = names.filter((name) => !Object.hasOwn(SCENARIOS, name));

if (args.includes('--list') || unknown.length > 0) {
  if (unknown.length > 0) console.error(`Unknown scenario: ${unknown.join(', ')}`);
  console.log(`Scenarios: ${Object.keys(SCENARIOS).join(', ')}`);
  process.exit(unknown.length > 0 ? 1 : 0);
}

if (shotsDir) await mkdir(shotsDir, { recursive: true });
const browser = await launchBrowser();
const queue = names.length > 0 ? names : Object.keys(SCENARIOS);
let passed = true;
try {
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      while (queue.length > 0) passed = (await run(browser, queue.shift(), shotsDir)) && passed;
    })
  );
} finally {
  await browser.close();
}
process.exitCode = passed ? 0 : 1;
