import assert from 'node:assert/strict';
import { openPreview } from '../steps.mjs';

/** Gives the player the strongest card and the opponent the weakest, then plays the match to its end. */
const winMatch = (page) =>
  page.eval(async () => {
    const { triad } = window.__tactics.ui;
    const { match } = triad;
    match.playerHand = match.playerHand.map(() => 'sky_queen_card');
    match.opponentHand = match.opponentHand.map(() => 'village_sparrow');
    match.rules = { same: false, plus: false, elemental: false };
    for (let i = 0; i < 800 && !match.finished; i++) {
      if (match.turn === 'player' && !match.busy) {
        triad.playCardAt('player', 0, match.board.findIndex((cell) => !cell));
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    return match.outcome;
  });

export default {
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

  /** A whole cup: entry fee, the question before forfeiting, a friendly duel in between, a reload, the title. */
  async cup({ page, url, shot }) {
    await openPreview(page, url, 'world_solis');
    const run = () => page.eval(() => window.__tactics.campaign.world.tournamentRun);
    const cup = await page.eval(() => {
      const { campaign, ui } = window.__tactics;
      campaign.gold = 500;
      campaign.world.reputation = 100;
      const spot = campaign.getCurrentCity().spots.find((s) => s.kind === 'tournament');
      ui.worldUI.handleSpotInteraction(spot);
      return spot.tournamentId;
    });
    await page.click('[data-enter-tourney]');
    await page.waitFor(`!!window.__tactics.ui.triad.match`);
    assert.ok((await page.eval(() => window.__tactics.campaign.gold)) < 500, 'the entry fee is paid');
    assert.deepEqual(await run(), { id: cup, round: 0 });

    await page.click('[data-camp-tab="map"]');
    await page.waitFor(`!!document.querySelector('dialog[open]')`);
    await shot('cup-forfeit-question');
    await page.click('dialog [value="cancel"]');
    await page.sleep(100);
    assert.ok(await page.eval(() => !!window.__tactics.ui.triad.match), 'Cancel keeps the match going');

    const leaveMatch = () => page.eval(() => window.__tactics.ui.triad.closeMatch());
    assert.equal(await winMatch(page), 'win');
    await leaveMatch();
    assert.deepEqual(await run(), { id: cup, round: 1 });

    await page.eval(() => window.__tactics.ui.worldUI.launchTriadFromWorld('astrid_table'));
    await winMatch(page);
    await leaveMatch();
    assert.deepEqual(await run(), { id: cup, round: 1 }, 'a friendly duel does not touch the cup');

    for (let round = 1; round < 3; round++) {
      await page.eval(() => window.__tactics.ui.worldUI.playCupRound());
      await page.waitFor(`!!window.__tactics.ui.triad.match`);
      assert.equal(await winMatch(page), 'win');
      await page.sleep(200);
      if (round === 2) await shot('cup-champion');
      await leaveMatch();
    }
    assert.equal(await run(), null);
    assert.deepEqual(await page.eval(() => window.__tactics.campaign.world.tournamentsWon), [cup]);
  },
};
