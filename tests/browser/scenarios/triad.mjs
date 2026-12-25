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

  /** A hand too heavy for a table: to the deck hall and back, out of a running match, and away on a journey. */
  async deckHall({ page, url, shot }) {
    await openPreview(page, url, 'world_solis');
    const table = await page.eval(() => {
      const { campaign, ui } = window.__tactics;
      const heavy = ['sky_queen_card', 'prince_alaric_card', 'corvus_card', 'lucian_card', 'elowen_card'];
      for (const id of heavy) if (campaign.canGainCard(id)) campaign.gainCard(id);
      campaign.selectTriadDeckSlot(0);
      campaign.setTriadDeck(heavy);
      const spot = campaign.getCurrentCity().spots.find((s) => s.challengerId === 'nando_pier');
      ui.worldUI.handleSpotInteraction(spot);
      return spot.name;
    });
    assert.equal(await page.eval(() => document.querySelectorAll('[data-duel-npc]').length), 0, 'no duel with a heavy hand');
    const banner = () => page.eval(() => document.querySelector('.deck-target-banner')?.className ?? null);
    await page.click('[data-edit-deck-for]');
    await page.waitFor(`!!document.querySelector('.deck-target-banner')`);
    assert.match(await banner(), /over/);
    await page.click('[data-loadout-slot="1"]');
    assert.match(await banner(), /legal/);
    await shot('deck-hall-for-a-table');
    await page.click('[data-return-table]');
    await page.waitFor(`!!document.querySelector('[data-duel-npc]')`);

    await page.click('[data-duel-npc]');
    await page.waitFor(`(() => { const m = window.__tactics.ui.triad.match; return m && m.turn === 'player' && !m.busy; })()`);
    await page.click('[data-pick-hand]');
    await page.click('[data-place-cell]');
    const losses = () => page.eval(() => window.__tactics.campaign.triad.losses);
    const before = await losses();
    await page.click('[data-camp-tab="deck"]');
    await page.waitFor(`!!document.querySelector('.deck-builder')`);
    assert.equal(await page.eval(() => window.__tactics.ui.triad.match), null, 'the deck hall opens only once the match is given up');
    assert.equal(await losses(), before + 1);

    await page.eval((id) => window.__tactics.ui.worldUI.openDeckBuilderForTable(id), 'npc:spot_nando_pier');
    assert.ok(await banner(), `a hand for ${table}`);
    await page.eval(() => window.__tactics.campaign.travelToCity('banaue_aerie'));
    await page.click('[data-camp-tab="deck"]');
    assert.equal(await banner(), null, 'nobody is sent back to a table in another town');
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
