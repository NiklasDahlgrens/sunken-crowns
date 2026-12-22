// Aerie Triad — Interactive FF8 Triple Triad Minigame UI, Deck Builder & Card-Mod Forge

import {
  ELEMENTS,
  TRIAD_CARDS,
  TRIAD_CARD_ORDER,
  TRIAD_CHALLENGERS,
  DECK_MASTERY_TIERS,
  CARD_MOD_ELIXIRS,
  formatRank,
  getElementModifier,
  generateElementalBoard,
  evaluateTriadPlacement,
  computeTriadScores,
  chooseTriadAIMove,
  getTournamentRound,
} from './data/triad.js';
import { HERO_DEFS } from './data/roster.js';
import { ITEMS } from './data/items.js';
import { sfx } from './sfx.js';

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

const EMBLEM_SVGS = {
  eagle: `<svg viewBox="0 0 64 64" class="card-emblem-svg"><path d="M32 10 L36 16 L40 13 L38 20 C46 18 55 15 60 19 C54 24 49 27 44 29 C50 30 55 32 57 35 C49 36 43 35 38 34 L36 45 L42 53 L32 49 L22 53 L28 45 L26 34 C21 35 15 36 7 35 C9 32 14 30 20 29 C15 27 10 24 4 19 C9 15 18 18 26 20 L24 13 L28 16 Z" fill="currentColor" opacity="0.94"/><polygon points="32,20 35,25 32,27 29,25" fill="#ffe48a"/></svg>`,
  feather: `<svg viewBox="0 0 64 64" class="card-emblem-svg"><path d="M48 10 C32 14 20 28 14 54 L20 50 C34 44 48 30 52 14 Z" fill="currentColor" opacity="0.92"/><line x1="15" y1="53" x2="46" y2="16" stroke="#fff6d6" stroke-width="2.5"/></svg>`,
  spear: `<svg viewBox="0 0 64 64" class="card-emblem-svg"><line x1="14" y1="54" x2="46" y2="18" stroke="#ffe48a" stroke-width="3.5" stroke-linecap="round"/><polygon points="52,10 46,28 36,18" fill="currentColor"/></svg>`,
  paw: `<svg viewBox="0 0 64 64" class="card-emblem-svg"><ellipse cx="32" cy="40" rx="14" ry="11" fill="currentColor"/><circle cx="18" cy="25" r="5" fill="currentColor"/><circle cx="28" cy="18" r="5" fill="currentColor"/><circle cx="39" cy="18" r="5" fill="currentColor"/><circle cx="48" cy="26" r="5" fill="currentColor"/></svg>`,
  lantern: `<svg viewBox="0 0 64 64" class="card-emblem-svg"><rect x="23" y="20" width="18" height="26" rx="6" fill="currentColor" opacity="0.92"/><rect x="20" y="16" width="24" height="5" rx="2" fill="#c99c42"/><rect x="20" y="45" width="24" height="5" rx="2" fill="#c99c42"/><circle cx="32" cy="33" r="6" fill="#fffbe6"/></svg>`,
  sail: `<svg viewBox="0 0 64 64" class="card-emblem-svg"><path d="M16 40 Q32 10 50 40 Z" fill="currentColor" opacity="0.92"/><path d="M12 43 H52 L44 54 H20 Z" fill="#c99c42"/></svg>`,
  flame: `<svg viewBox="0 0 64 64" class="card-emblem-svg"><path d="M32 8 C44 22 50 32 46 44 C42 54 22 54 18 44 C14 32 22 22 32 8 Z" fill="currentColor"/><path d="M32 24 C38 32 40 39 36 46 C32 50 28 48 26 42 C24 36 28 30 32 24 Z" fill="#fff2a6"/></svg>`,
  moon: `<svg viewBox="0 0 64 64" class="card-emblem-svg"><path d="M40 12 A20 20 0 1 0 50 46 A16 16 0 1 1 40 12 Z" fill="currentColor"/><circle cx="44" cy="22" r="3" fill="#ffe48a"/></svg>`,
  rose: `<svg viewBox="0 0 64 64" class="card-emblem-svg"><circle cx="32" cy="30" r="14" fill="currentColor" opacity="0.92"/><circle cx="32" cy="30" r="7" fill="#fff3c4" opacity="0.55"/><line x1="32" y1="44" x2="32" y2="56" stroke="#59b86b" stroke-width="3.5"/></svg>`,
  compass: `<svg viewBox="0 0 64 64" class="card-emblem-svg"><circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" stroke-width="3.5"/><polygon points="32,12 38,32 32,52 26,32" fill="#ffe48a"/><circle cx="32" cy="32" r="4" fill="#182236"/></svg>`,
  crown: `<svg viewBox="0 0 64 64" class="card-emblem-svg"><polygon points="10,46 14,20 26,32 32,14 38,32 50,20 54,46" fill="currentColor"/><rect x="10" y="46" width="44" height="6" rx="2" fill="#ffe48a"/></svg>`,
  halo: `<svg viewBox="0 0 64 64" class="card-emblem-svg"><circle cx="32" cy="32" r="18" fill="none" stroke="currentColor" stroke-width="4"/><polygon points="32,6 36,24 54,32 36,40 32,58 28,40 10,32 28,24" fill="#ffe48a" opacity="0.9"/></svg>`,
  crystal: `<svg viewBox="0 0 64 64" class="card-emblem-svg"><polygon points="32,6 46,28 32,58 18,28" fill="currentColor" opacity="0.92"/><polygon points="32,6 46,28 32,34" fill="#ffffff" opacity="0.38"/><ellipse cx="32" cy="30" rx="22" ry="6" fill="none" stroke="#ffe48a" stroke-width="2.5"/></svg>`,
  arch: `<svg viewBox="0 0 64 64" class="card-emblem-svg"><path d="M9 52 V23 H55 V52 H43 V37 A11 11 0 0 0 21 37 V52 Z" fill="currentColor" opacity="0.92"/><rect x="7" y="16" width="50" height="7" rx="2" fill="#ffe48a"/><path d="M12 28 H52 M12 36 H20 M44 36 H52 M12 44 H20 M44 44 H52" stroke="#182236" stroke-width="1.8" opacity="0.45"/><path d="M23 50 Q32 46 41 50" stroke="#5ef0e0" stroke-width="2.5" fill="none"/></svg>`,
  halberd: `<svg viewBox="0 0 64 64" class="card-emblem-svg"><line x1="20" y1="54" x2="44" y2="10" stroke="#ffe48a" stroke-width="4" stroke-linecap="round"/><path d="M36 14 L52 22 L40 34 Z" fill="currentColor"/><path d="M24 22 L12 16 L18 32 Z" fill="currentColor" opacity="0.8"/></svg>`,
  shield: `<svg viewBox="0 0 64 64" class="card-emblem-svg"><path d="M32 8 L50 15 V33 C50 45 41 53 32 57 C23 53 14 45 14 33 V15 Z" fill="currentColor" opacity="0.9"/><path d="M32 14 V50 M20 28 H44" stroke="#ffe48a" stroke-width="3.5"/></svg>`,
  star: `<svg viewBox="0 0 64 64" class="card-emblem-svg"><polygon points="32,4 38,24 58,32 38,40 32,60 26,40 6,32 26,24" fill="currentColor"/><circle cx="32" cy="32" r="7" fill="#fff8dc"/></svg>`,
};

export class TriadController {
  constructor(ui) {
    this.ui = ui;
    this.game = ui.game;

    this.view = 'hall'; // 'hall' | 'match'
    this.hallTab = 'deck'; // 'deck' | 'mastery' | 'cardmod'
    this.modHeroId = 'tala';
    this.onMatchExit = null;

    // Active match state
    this.match = null;
    this.matchTimer = null;
    this.previewCell = null;
  }

  getPortrait(spriteKey) {
    return this.ui.getPortraitUrl(spriteKey);
  }

  render(container) {
    this.container = container;
    if (this.view === 'match' && this.match) {
      this.renderMatch();
    } else {
      this.view = 'hall';
      this.renderHall();
    }
  }

  cleanup() {
    if (this.matchTimer) {
      clearTimeout(this.matchTimer);
      this.matchTimer = null;
    }
  }

  // =========================================================================
  // CARD VISUAL RENDERER (FF8 4-WAY COMPASS RANKS + ART + ELEMENT)
  // =========================================================================
  renderCardHTML(cardId, { owner = 'player', selected = false, flipped = false, placed = false, tileEl = null, mini = false, badgeText = '', clickableAttr = '' } = {}) {
    const card = TRIAD_CARDS[cardId];
    if (!card) return '';
    const [rT, rR, rB, rL] = card.ranks;
    const elInfo = card.element ? ELEMENTS[card.element] : null;
    const mod = tileEl ? getElementModifier(cardId, tileEl) : 0;

    let artHtml = '';
    if (card.artType === 'portrait' && card.spriteKey) {
      const url = this.getPortrait(card.spriteKey);
      artHtml = url ? `<img class="tc-art-img" src="${url}" alt="${esc(card.name)}" />` : '';
    } else {
      const svg = EMBLEM_SVGS[card.emblem] || EMBLEM_SVGS.star;
      artHtml = `<div class="tc-emblem" style="color:${card.accent || '#ffe278'}">${svg}</div>`;
    }

    const cls = [
      'triad-card',
      `owner-${owner}`,
      `lvl-${card.level}`,
      selected ? 'selected' : '',
      flipped ? 'just-flipped' : '',
      placed ? 'on-board' : '',
      mini ? 'mini' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return `
      <div class="${cls}" ${clickableAttr}>
        <div class="tc-ranks" title="Top ${formatRank(rT)} · Right ${formatRank(rR)} · Bottom ${formatRank(rB)} · Left ${formatRank(rL)}">
          <span class="rk rk-t ${rT >= 10 ? 'ace' : ''}">${formatRank(rT)}</span>
          <span class="rk rk-l ${rL >= 10 ? 'ace' : ''}">${formatRank(rL)}</span>
          <span class="rk rk-r ${rR >= 10 ? 'ace' : ''}">${formatRank(rR)}</span>
          <span class="rk rk-b ${rB >= 10 ? 'ace' : ''}">${formatRank(rB)}</span>
        </div>
        ${elInfo ? `<span class="tc-elem" style="color:${elInfo.color}" title="${elInfo.label} Element">${elInfo.icon}</span>` : ''}
        ${mod !== 0 ? `<span class="tc-mod ${mod > 0 ? 'up' : 'down'}">${mod > 0 ? '+1' : '-1'}</span>` : ''}
        ${badgeText ? `<span class="tc-badge">${esc(badgeText)}</span>` : ''}
        <div class="tc-art">${artHtml}</div>
        <div class="tc-name">${esc(card.name)}</div>
      </div>
    `;
  }

  // =========================================================================
  // VIEW 1: TRIAD HALL (CHALLENGERS · DECK BUILDER · CARD-MOD FORGE)
  // =========================================================================
  renderHall() {
    const camp = this.game.campaign;
    const mastery = camp.getTriadMasteryBonuses();
    const totalCards = TRIAD_CARD_ORDER.length;
    const dupCount = Object.values(camp.triad.ownedCards).reduce((acc, n) => acc + Math.max(0, n - 1), 0);

    let bodyHtml = '';
    if (this.hallTab === 'mastery') {
      bodyHtml = this.buildMasteryAndRivalsHTML(mastery);
    } else if (this.hallTab === 'cardmod') {
      bodyHtml = this.buildCardModHTML();
    } else {
      bodyHtml = this.buildDeckBuilderHTML();
    }

    this.container.innerHTML = `
      <div class="triad-hall">
        <div class="triad-subbar">
          <div class="triad-subtabs">
            <button class="filter-pill ${this.hallTab === 'deck' ? 'active' : ''}" data-triad-sub="deck">🃏 Deck &amp; Album (${mastery.uniqueCount}/${totalCards})</button>
            <button class="filter-pill ${this.hallTab === 'mastery' ? 'active' : ''}" data-triad-sub="mastery">★ Mastery &amp; Rivals</button>
            <button class="filter-pill ${this.hallTab === 'cardmod' ? 'active' : ''}" data-triad-sub="cardmod">${camp.world.cardModUnlocked ? '✦' : '🔒'} Card-Mod Forge ${dupCount > 0 ? `(${dupCount})` : ''}</button>
          </div>
          <div class="triad-record">
            <span>Record: <b>${camp.triad.wins}W</b> · ${camp.triad.draws}D · ${camp.triad.losses}L</span>
            <span class="tr-sep">|</span>
            <span>Unique Cards: <b>${mastery.uniqueCount} / ${totalCards}</b></span>
          </div>
        </div>
        ${bodyHtml}
      </div>
    `;

    this.bindHallEvents();
  }

  buildMasteryAndRivalsHTML(mastery) {
    const camp = this.game.campaign;
    const pct = Math.round((mastery.uniqueCount / TRIAD_CARD_ORDER.length) * 100);
    const tiersHtml = DECK_MASTERY_TIERS.map((tier) => {
      const active = mastery.uniqueCount >= tier.needed;
      return `
        <div class="mastery-tier ${active ? 'unlocked' : ''}">
          <div class="mt-top">
            <strong>${active ? '✦ ' : '🔒 '}${esc(tier.name)}</strong>
            <span class="mt-req">${tier.needed} Cards</span>
          </div>
          <div class="mt-bonus">${esc(tier.summary)}</div>
        </div>
      `;
    }).join('');

    const opponentsHtml = TRIAD_CHALLENGERS.map((ch) => {
      const cityOpen = camp.isCityUnlocked(ch.cityId);
      const beaten = camp.triad.beatenChallengers.includes(ch.id);
      if (!cityOpen) {
        return `<div class="opp-ledger-row locked"><span>🔒 ??? (Undiscovered Region)</span><span class="muted">${'★'.repeat(ch.difficulty)}</span></div>`;
      }
      return `
        <div class="opp-ledger-row ${beaten ? 'beaten' : ''}">
          <img src="${this.getPortrait(ch.spriteKey)}" alt="${esc(ch.name)}" />
          <div class="olr-main">
            <strong>${esc(ch.name)}</strong>
            <span>${esc(ch.title)} · ${esc(ch.rulesLabel)}</span>
          </div>
          <span class="badge ${beaten ? 'badge-clear' : 'badge-open'}">${beaten ? '✓ Defeated' : 'Find in City'}</span>
        </div>
      `;
    }).join('');

    return `
      <div class="triad-chall-layout">
        <div class="opp-ledger-panel">
          <div class="panel-heading">Archipelago Challengers Ledger (Explore Cities to Duel!)</div>
          <div class="opp-ledger-list">${opponentsHtml}</div>
        </div>
        <aside class="mastery-panel">
          <div class="panel-heading">Company Deck Mastery</div>
          <p class="mastery-desc">Collecting unique Aerie Triad cards grants <b>permanent stat bonuses</b> to every hero in tactical battles!</p>
          <div class="mastery-bar-row">
            <div class="exp-track" style="flex:1; height:8px;"><div class="exp-fill" style="width:${pct}%"></div></div>
            <span class="exp-label">${mastery.uniqueCount} / ${TRIAD_CARD_ORDER.length}</span>
          </div>
          <div class="mastery-list">${tiersHtml}</div>
        </aside>
      </div>
    `;
  }

  buildChallengersHTML(mastery) {
    const camp = this.game.campaign;
    const challengerCards = TRIAD_CHALLENGERS.map((ch) => {
      const beaten = camp.triad.beatenChallengers.includes(ch.id);
      const item = ITEMS[ch.firstWinItem];
      const stars = '★'.repeat(ch.difficulty) + '☆'.repeat(4 - ch.difficulty);
      const url = this.getPortrait(ch.spriteKey);

      const deckPreview = ch.deck
        .map((cid) => {
          const c = TRIAD_CARDS[cid];
          const owned = (camp.triad.ownedCards[cid] || 0) > 0;
          return `<span class="chall-card-chip ${owned ? 'owned' : 'new'}">${owned ? '' : '✦ '}${esc(c?.name || cid)}</span>`;
        })
        .join('');

      return `
        <article class="chall-card ${beaten ? 'beaten' : ''}">
          <div class="chall-head">
            <img class="chall-portrait" src="${url}" alt="${esc(ch.name)}" />
            <div class="chall-title-col">
              <div class="chall-kicker">${esc(ch.title)} · <span class="chall-stars">${stars}</span></div>
              <h3 class="chall-name">${esc(ch.name)}</h3>
              <div class="chall-rules">Rules: <b>${esc(ch.rulesLabel)}</b></div>
            </div>
            ${beaten ? `<span class="badge badge-clear">✓ Defeated</span>` : `<span class="badge badge-open">First-Win Relic</span>`}
          </div>
          <p class="chall-quote">${esc(ch.quote)}</p>
          <div class="chall-meta">
            <div class="meta-label">Winnable Hand (Pick 1 on Victory)</div>
            <div class="chip-row">${deckPreview}</div>
          </div>
          <div class="chall-foot">
            <div class="chall-reward-line">
              ${
                beaten
                  ? `<span class="gold-pill">🪙 ${ch.repeatWinGold} G + 1 Card</span>`
                  : `<span class="gold-pill">🪙 ${ch.firstWinGold} G</span>
                     <span class="loot-pill rarity-${item?.rarity || 'rare'}">🎁 ${esc(item?.name || '')}</span>`
              }
            </div>
            <button class="btn-primary" data-start-match="${ch.id}">🃏 Play Triad</button>
          </div>
        </article>
      `;
    }).join('');

    const pct = Math.round((mastery.uniqueCount / TRIAD_CARD_ORDER.length) * 100);
    const tiersHtml = DECK_MASTERY_TIERS.map((tier) => {
      const active = mastery.uniqueCount >= tier.needed;
      return `
        <div class="mastery-tier ${active ? 'unlocked' : ''}">
          <div class="mt-top">
            <strong>${active ? '✦ ' : '🔒 '}${esc(tier.name)}</strong>
            <span class="mt-req">${tier.needed} Cards</span>
          </div>
          <div class="mt-bonus">${esc(tier.summary)}</div>
        </div>
      `;
    }).join('');

    return `
      <div class="triad-chall-layout">
        <div class="chall-grid">${challengerCards}</div>
        <aside class="mastery-panel">
          <div class="panel-heading">Company Deck Mastery</div>
          <p class="mastery-desc">Collecting unique Aerie Triad cards grants <b>permanent stat bonuses</b> to every hero in tactical battles!</p>
          <div class="mastery-bar-row">
            <div class="exp-track" style="flex:1; height:8px;"><div class="exp-fill" style="width:${pct}%"></div></div>
            <span class="exp-label">${mastery.uniqueCount} / ${TRIAD_CARD_ORDER.length}</span>
          </div>
          <div class="mastery-list">${tiersHtml}</div>
          <div class="triad-tip-box">
            <b>How to Play:</b> Place cards on the 3×3 board. Higher touching edge numbers flip enemy cards (<code>A</code> = 10). Win duplicates to forge permanent <b>Card-Mod Stat Elixirs</b>!
          </div>
        </aside>
      </div>
    `;
  }

  buildDeckBuilderHTML() {
    const camp = this.game.campaign;
    const deck = camp.triad.deck;

    // Count how many times each card is currently used in the 5-card deck
    const usedCounts = {};
    for (const id of deck) usedCounts[id] = (usedCounts[id] || 0) + 1;

    const deckSlotsHtml = deck
      .map((cid, idx) =>
        this.renderCardHTML(cid, {
          owner: 'player',
          mini: true,
          badgeText: `#${idx + 1}`,
          clickableAttr: `data-deck-remove="${idx}" title="Click to swap out"`,
        })
      )
      .join('');

    const albumHtml = TRIAD_CARD_ORDER.map((cid) => {
      const owned = camp.triad.ownedCards[cid] || 0;
      const used = usedCounts[cid] || 0;
      const avail = owned - used;
      if (owned <= 0) {
        const c = TRIAD_CARDS[cid];
        return `
          <div class="triad-card card-back mini">
            <div class="cb-emblem">✦</div>
            <div class="cb-lvl">Lv.${c.level}</div>
            <div class="tc-name">???</div>
          </div>
        `;
      }
      return this.renderCardHTML(cid, {
        owner: avail > 0 ? 'player' : 'muted',
        mini: true,
        badgeText: `×${owned}${used > 0 ? ` (${used} in)` : ''}`,
        clickableAttr: avail > 0 ? `data-album-add="${cid}" title="Click to put in deck"` : '',
      });
    }).join('');

    return `
      <div class="deck-builder">
        <div class="deck-active-strip">
          <div class="deck-strip-head">
            <div>
              <div class="panel-heading" style="margin-bottom:2px;">Active 5-Card Battle Hand</div>
              <div class="muted" style="font-size:12px;">Click a card below in your Album to swap it in (replaces weakest slot), or click Auto-Best 5.</div>
            </div>
            <button class="btn-secondary" id="btn-auto-deck">✦ Auto-Best 5</button>
          </div>
          <div class="deck-five-row">${deckSlotsHtml}</div>
        </div>
        <div class="panel-heading" style="margin-top:14px;">Collector’s Card Album (${camp.getUniqueTriadCardCount()} / ${TRIAD_CARD_ORDER.length} Discovered)</div>
        <div class="album-grid">${albumHtml}</div>
      </div>
    `;
  }

  buildCardModHTML() {
    const camp = this.game.campaign;
    if (!camp.world.cardModUnlocked) {
      return `
        <div class="empty-note" style="padding:26px; text-align:center; max-width:620px; margin:20px auto;">
          <div class="modal-kicker" style="margin-bottom:6px;">🔒 LOCKED SYSTEM — FF8 CARD-MOD FORGE</div>
          <h3 style="margin:4px 0 8px; color:#fff6e0; font-family:var(--font-serif);">Ancient Card Transmutation Awaits</h3>
          <p style="margin:0; line-height:1.55;">
            Discover the hidden <b>Cracked Obelisk Rune</b> at <b>Weeping Watchtower</b> — or reach <b>Silver Tactician Reputation (110 Rep)</b> — to unlock the Card-Mod Forge and refine duplicate cards into permanent Hero Stat Elixirs &amp; Gold!
          </p>
        </div>
      `;
    }
    if (!camp.unlockedHeroes.includes(this.modHeroId)) {
      this.modHeroId = camp.unlockedHeroes[0] || 'tala';
    }

    const heroPills = camp.unlockedHeroes
      .map((hid) => {
        const h = HERO_DEFS[hid];
        const bonuses = camp.triad.heroStatBonuses?.[hid] || {};
        const bText = Object.entries(bonuses)
          .filter(([, v]) => v > 0)
          .map(([k, v]) => `+${v} ${k === 'maxHp' ? 'HP' : k.toUpperCase()}`)
          .join(' · ');
        return `
          <button class="mod-hero-pill ${hid === this.modHeroId ? 'active' : ''}" data-mod-hero="${hid}">
            <img src="${this.getPortrait(h.spriteKey)}" alt="${esc(h.name)}" />
            <div>
              <div class="mhp-name">${esc(h.name)}</div>
              <div class="mhp-sub">${bText || 'No elixirs yet'}</div>
            </div>
          </button>
        `;
      })
      .join('');

    const duplicates = TRIAD_CARD_ORDER.filter((cid) => (camp.triad.ownedCards[cid] || 0) > 1);
    const targetHeroName = HERO_DEFS[this.modHeroId]?.name || 'Tala';

    const dupHtml =
      duplicates.length === 0
        ? `<div class="empty-note" style="padding:18px; text-align:center;">
             No duplicate cards ready to refine yet! Win extra copies of cards at the <b>Table Challengers</b> tab — your last copy of every card is always kept safe for your Collection &amp; Mastery bonuses.
           </div>`
        : duplicates
            .map((cid) => {
              const card = TRIAD_CARDS[cid];
              const count = camp.triad.ownedCards[cid];
              const elixir = CARD_MOD_ELIXIRS[card.modElixir];
              return `
                <div class="cardmod-row">
                  ${this.renderCardHTML(cid, { owner: 'player', mini: true, badgeText: `×${count}` })}
                  <div class="cm-info">
                    <div class="cm-title">${esc(card.name)} <span class="muted">(${count - 1} spare ${count - 1 === 1 ? 'copy' : 'copies'})</span></div>
                    <div class="cm-elixir-desc"><b>${esc(elixir.name)}:</b> ${esc(elixir.desc)}</div>
                    <div class="cm-actions">
                      <button class="btn-primary btn-sm" data-mod-elixir="${cid}">✦ Infuse ${esc(elixir.label)} → ${esc(targetHeroName)}</button>
                      <button class="btn-secondary btn-sm" data-mod-gold="${cid}">🪙 Refine → +${card.modGold} G</button>
                    </div>
                  </div>
                </div>
              `;
            })
            .join('');

    return `
      <div class="cardmod-layout">
        <div class="panel-heading">1. Choose Hero to Receive Permanent Stat Infusions (FF8 Card-Mod)</div>
        <div class="mod-hero-strip">${heroPills}</div>
        <div class="panel-heading" style="margin-top:16px;">2. Transmute Duplicate Cards (${duplicates.length} available)</div>
        <div class="cardmod-list">${dupHtml}</div>
      </div>
    `;
  }

  bindHallEvents() {
    this.container.querySelectorAll('[data-triad-sub]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        this.hallTab = btn.dataset.triadSub;
        this.renderHall();
      });
    });

    this.container.querySelectorAll('[data-start-match]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.cardPick();
        this.startMatch(btn.dataset.startMatch);
      });
    });

    // Deck builder auto-best
    this.container.querySelector('#btn-auto-deck')?.addEventListener('click', () => {
      sfx.cardCombo();
      const camp = this.game.campaign;
      const pool = [];
      for (const cid of TRIAD_CARD_ORDER) {
        const count = camp.triad.ownedCards[cid] || 0;
        const sum = TRIAD_CARDS[cid].ranks.reduce((a, b) => a + b, 0);
        for (let k = 0; k < count; k++) pool.push({ cid, sum, lvl: TRIAD_CARDS[cid].level });
      }
      pool.sort((a, b) => b.sum - a.sum || b.lvl - a.lvl);
      const best5 = pool.slice(0, 5).map((p) => p.cid);
      if (camp.setTriadDeck(best5)) {
        this.ui.showToast('Equipped your 5 strongest Aerie Triad cards!');
        this.renderHall();
      }
    });

    // Album click -> swap into weakest deck slot
    this.container.querySelectorAll('[data-album-add]').forEach((el) => {
      el.addEventListener('click', () => {
        const cid = el.dataset.albumAdd;
        const camp = this.game.campaign;
        const nextDeck = [...camp.triad.deck];
        // Find lowest-total-rank card in current deck to replace cleanly
        let minIdx = 0;
        let minSum = 999;
        nextDeck.forEach((id, i) => {
          const s = TRIAD_CARDS[id].ranks.reduce((a, b) => a + b, 0);
          if (s < minSum) {
            minSum = s;
            minIdx = i;
          }
        });
        nextDeck[minIdx] = cid;
        if (camp.setTriadDeck(nextDeck)) {
          sfx.cardPick();
          this.ui.showToast(`Added ${TRIAD_CARDS[cid].name} to your active hand!`);
          this.renderHall();
        }
      });
    });

    // Card-Mod hero select
    this.container.querySelectorAll('[data-mod-hero]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        this.modHeroId = btn.dataset.modHero;
        this.renderHall();
      });
    });

    // Card-Mod to Gold
    this.container.querySelectorAll('[data-mod-gold]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.modGold;
        const gold = this.game.campaign.modCardToGold(cid);
        if (gold) {
          sfx.buy();
          this.ui.elCampGold.textContent = `${this.game.campaign.gold} G`;
          this.ui.showToast(`Refined ${TRIAD_CARDS[cid].name} into +${gold} Gold!`);
          this.renderHall();
        }
      });
    });

    // Card-Mod to Permanent Stat Elixir!
    this.container.querySelectorAll('[data-mod-elixir]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.modElixir;
        const heroName = HERO_DEFS[this.modHeroId]?.name || this.modHeroId;
        const elixir = this.game.campaign.modCardToElixir(cid, this.modHeroId);
        if (elixir) {
          sfx.levelUp();
          this.ui.showToast(`Card-Mod! ${heroName} permanently gained ${elixir.label}!`);
          this.renderHall();
        }
      });
    });
  }

  // =========================================================================
  // VIEW 2: INTERACTIVE 3x3 TRIPLE TRIAD MATCH ARENA
  // =========================================================================
  /** Asks first when leaving would forfeit a cup round. Resolves to false when the player stays. */
  async confirmLeave() {
    const m = this.match;
    if (!m?.cup || m.finished) return true;
    return this.ui.confirm({
      title: 'Leave the table?',
      text: `Walking away forfeits this round of the ${m.cup.tournament.name}.`,
      confirmLabel: 'Forfeit',
      cancelLabel: 'Keep playing',
    });
  }

  /** Ends the match, if one is open. An unfinished cup round counts as lost. */
  leaveMatch() {
    const m = this.match;
    this.cleanup();
    this.onMatchExit = null;
    this.match = null;
    this.view = 'hall';
    if (m?.cup && !m.finished) m.cupResult = this.game.campaign.finishTournamentRound('lose');
    return m;
  }

  /** Closes the match from its own buttons and tells the host screen how it went. */
  closeMatch() {
    const notifyHost = this.onMatchExit;
    const { finished, outcome, cupResult } = this.leaveMatch();
    if (notifyHost) notifyHost({ outcome: finished ? outcome : 'quit', cupResult });
    else this.renderHall();
  }

  /** `cityId` is where the match is played; `cup` is the run from campaign.getTournamentRun(), if it is a cup match. */
  startMatch(challengerId, { cityId = null, cup = null } = {}) {
    this.cleanup();
    const challenger = TRIAD_CHALLENGERS.find((c) => c.id === challengerId) || TRIAD_CHALLENGERS[0];
    const camp = this.game.campaign;
    const playerFirst = Math.random() < 0.6; // slight edge for player going first
    const ruleSet = cup ? getTournamentRound(cup.tournament, cup.round) : challenger;
    const activeRules = { ...ruleSet.rules };

    this.view = 'match';
    this.previewCell = null;
    this.match = {
      challenger,
      cityId,
      cup,
      cupResult: null,
      rules: activeRules,
      rulesLabel: ruleSet.rulesLabel,
      board: Array(9).fill(null),
      tileElements: generateElementalBoard(activeRules.elemental),
      playerHand: [...camp.triad.deck],
      opponentHand: [...challenger.deck],
      opponentOriginalDeck: [...challenger.deck],
      selectedHandIdx: 0,
      turn: playerFirst ? 'player' : 'opponent',
      busy: false,
      lastFlipped: new Set(),
      callout: playerFirst ? 'COIN FLIP: YOU GO FIRST!' : `COIN FLIP: ${challenger.name.toUpperCase()} GOES FIRST!`,
      finished: false,
      outcome: null, // 'win' | 'lose' | 'draw'
      rewardClaimed: false,
      rewardSummary: null,
    };

    this.renderMatch();

    if (this.match.turn === 'opponent') {
      this.match.busy = true;
      this.matchTimer = setTimeout(() => this.runOpponentTurn(), 820);
    }
  }

  renderMatch() {
    const m = this.match;
    if (!m) return;
    const scores = computeTriadScores(m.board, m.playerHand.length, m.opponentHand.length);
    const selectedCardId = m.turn === 'player' && !m.busy && !m.finished ? m.playerHand[m.selectedHandIdx] : null;

    // Live hover capture preview!
    let previewFlipped = new Set();
    let previewBanner = '';
    if (selectedCardId && this.previewCell !== null && !m.board[this.previewCell]) {
      const sim = evaluateTriadPlacement(m.board, m.tileElements, m.rules, this.previewCell, selectedCardId, 'player');
      previewFlipped = new Set(sim.flippedCells);
      const special = sim.triggers.find((t) => t.kind === 'SAME' || t.kind === 'PLUS');
      if (special) previewBanner = `${special.kind}!`;
      else if (sim.flippedCells.length > 0) previewBanner = `FLIP ×${sim.flippedCells.length}`;
    }

    const playerHandHtml = m.playerHand
      .map((cid, idx) =>
        this.renderCardHTML(cid, {
          owner: 'player',
          selected: m.turn === 'player' && !m.finished && idx === m.selectedHandIdx,
          clickableAttr: !m.finished ? `data-pick-hand="${idx}"` : '',
        })
      )
      .join('');

    const oppHandHtml = m.opponentHand
      .map((cid) => this.renderCardHTML(cid, { owner: 'opponent' }))
      .join('');

    const boardHtml = m.board
      .map((cell, idx) => {
        const elKey = m.tileElements[idx];
        const elInfo = elKey ? ELEMENTS[elKey] : null;
        if (cell) {
          const willFlip = previewFlipped.has(idx);
          return `
            <div class="triad-cell occupied ${willFlip ? 'preview-flip' : ''}" data-cell="${idx}">
              ${this.renderCardHTML(cell.cardId, {
                owner: cell.owner,
                placed: true,
                flipped: m.lastFlipped.has(idx),
                tileEl: elKey,
                badgeText: willFlip ? 'FLIP!' : '',
              })}
            </div>
          `;
        }
        const canPlace = m.turn === 'player' && !m.busy && !m.finished && selectedCardId;
        const isHovered = this.previewCell === idx && canPlace;
        return `
          <button class="triad-cell empty ${canPlace ? 'placeable' : ''} ${isHovered ? 'hovered' : ''}" data-place-cell="${idx}" ${canPlace ? '' : 'disabled'}>
            ${
              elInfo
                ? `<span class="cell-elem" style="color:${elInfo.color}">${elInfo.icon}<small>${elInfo.label}</small></span>`
                : `<span class="cell-dot">·</span>`
            }
            ${isHovered && previewBanner ? `<span class="cell-preview-tag">${previewBanner}</span>` : ''}
          </button>
        `;
      })
      .join('');

    // Post-match Overlay (Win with FF8 Card Pick, Draw, or Loss)
    let resultOverlayHtml = '';
    if (m.finished) {
      resultOverlayHtml = this.buildMatchResultOverlayHTML(scores);
    }

    this.container.innerHTML = `
      <div class="triad-arena">
        <div class="triad-topbar">
          <div class="ta-opp-info">
            <img class="ta-opp-portrait" src="${this.getPortrait(m.challenger.spriteKey)}" alt="${esc(m.challenger.name)}" />
            <div>
              <div class="ta-opp-name">vs. ${esc(m.challenger.name)}</div>
              <div class="ta-rules">${esc(m.rulesLabel)}</div>
            </div>
          </div>

          <div class="ta-scoreboard">
            <span class="score-pill player">YOU <b>${scores.player}</b></span>
            <span class="score-vs">—</span>
            <span class="score-pill opp"><b>${scores.opponent}</b> FOE</span>
          </div>

          <div class="ta-controls">
            <span class="ta-turn-pill ${m.turn}">${
              m.finished
                ? m.outcome === 'win'
                  ? '★ VICTORY'
                  : m.outcome === 'draw'
                  ? 'DRAW'
                  : 'DEFEAT'
                : m.turn === 'player'
                ? 'YOUR TURN'
                : `${esc(m.challenger.name.toUpperCase())}'S TURN`
            }</span>
            <button class="btn-ghost" id="btn-triad-exit">← Hall</button>
          </div>
        </div>

        <div class="triad-table">
          <div class="triad-hand-col player-col">
            <div class="hand-label">YOUR HAND (${m.playerHand.length})</div>
            <div class="hand-stack">${playerHandHtml}</div>
          </div>

          <div class="triad-board-col">
            ${m.callout ? `<div class="triad-callout">${esc(m.callout)}</div>` : ''}
            <div class="triad-board">${boardHtml}</div>
          </div>

          <div class="triad-hand-col opp-col">
            <div class="hand-label">${esc(m.challenger.name.toUpperCase())} (${m.opponentHand.length})</div>
            <div class="hand-stack">${oppHandHtml}</div>
          </div>
        </div>

        ${resultOverlayHtml}
      </div>
    `;

    this.bindMatchEvents();
  }

  buildMatchResultOverlayHTML(scores) {
    const m = this.match;
    const ch = m.challenger;
    const camp = this.game.campaign;

    // Case 1: Victory awaiting player's FF8 "One" Spoil Card pick!
    if (m.outcome === 'win' && !m.rewardClaimed) {
      const firstWin = !camp.triad.beatenChallengers.includes(ch.id);
      const relic = firstWin && ch.firstWinItem ? ITEMS[ch.firstWinItem] : null;
      const gold = firstWin ? ch.firstWinGold : ch.repeatWinGold;

      const pickCardsHtml = m.opponentOriginalDeck
        .map((cid) => {
          const isNew = !(camp.triad.ownedCards[cid] > 0);
          return this.renderCardHTML(cid, {
            owner: 'opponent',
            badgeText: isNew ? 'NEW!' : `Owned ×${camp.triad.ownedCards[cid]}`,
            clickableAttr: `data-claim-card="${cid}"`,
          });
        })
        .join('');

      return `
        <div class="triad-result-overlay">
          <div class="triad-result-box win">
            <div class="res-kicker">★ AERIE TRIAD VICTORY (${scores.player} – ${scores.opponent}) ★</div>
            <h2 class="res-title">Claim 1 Card from ${esc(ch.name)}!</h2>
            <p class="tr-quote">${esc(ch.winQuote)}</p>
            <div class="tr-purse">
              <span class="gold-pill">🪙 +${gold} Gold</span>
              ${relic ? `<span class="loot-pill rarity-${relic.rarity}">🎁 First-Win Relic: ${esc(relic.name)}</span>` : ''}
            </div>
            <div class="tr-pick-grid">${pickCardsHtml}</div>
          </div>
        </div>
      `;
    }

    // Case 2: Claimed Victory / Draw / Loss summary
    const isWin = m.outcome === 'win';
    const isDraw = m.outcome === 'draw';
    const rs = m.rewardSummary;
    const claimedCard = rs?.cardEarned ? TRIAD_CARDS[rs.cardEarned] : null;
    const relicItem = rs?.itemEarned ? ITEMS[rs.itemEarned] : null;

    return `
      <div class="triad-result-overlay">
        <div class="triad-result-box ${m.outcome}">
          <div class="res-kicker">${isWin ? '★ SPOILS CLAIMED' : isDraw ? 'MATCH DRAWN' : 'DEFEAT'} (${scores.player} – ${scores.opponent})</div>
          <h2 class="res-title">${isWin ? 'Victory at the Table!' : isDraw ? 'Deadlocked Board!' : `${esc(ch.name)} Wins`}</h2>
          <p class="tr-quote">${esc(isWin ? ch.winQuote : ch.loseQuote)}</p>
          ${
            rs && (rs.goldEarned > 0 || claimedCard || relicItem)
              ? `<div class="tr-claimed-summary">
                  ${rs.goldEarned > 0 ? `<span class="gold-pill">🪙 +${rs.goldEarned} G</span>` : ''}
                  ${claimedCard ? `<span class="loot-pill rarity-rare">🃏 Won Card: ${esc(claimedCard.name)}</span>` : ''}
                  ${relicItem ? `<span class="loot-pill rarity-${relicItem.rarity}">🎁 Won Gear: ${esc(relicItem.name)}</span>` : ''}
                 </div>`
              : `<div class="muted" style="font-size:12.5px; margin-bottom:14px;">Friendly camp stakes — none of your cards were lost!</div>`
          }
          <div class="res-actions">
            ${this.onMatchExit ? '' : `<button class="btn-primary" id="btn-triad-rematch">↺ Play Again</button>`}
            <button class="${this.onMatchExit ? 'btn-primary' : 'btn-secondary'}" id="btn-triad-hall">${
              this.onMatchExit ? '▸ Continue Adventure' : '← Return to Triad Hall'
            }</button>
          </div>
        </div>
      </div>
    `;
  }

  bindMatchEvents() {
    const m = this.match;
    if (!m) return;

    this.container.querySelector('#btn-triad-exit')?.addEventListener('click', async () => {
      sfx.select();
      if (await this.confirmLeave()) this.closeMatch();
    });

    this.container.querySelectorAll('[data-pick-hand]').forEach((el) => {
      el.addEventListener('click', () => {
        if (m.turn !== 'player' || m.busy || m.finished) return;
        sfx.cardPick();
        m.lastFlipped.clear();
        m.selectedHandIdx = Number(el.dataset.pickHand);
        this.renderMatch();
      });
    });

    this.container.querySelectorAll('[data-place-cell]').forEach((btn) => {
      const idx = Number(btn.dataset.placeCell);
      btn.addEventListener('mouseenter', () => {
        if (m.turn !== 'player' || m.busy || m.finished) return;
        this.applyHoverPreview(idx);
      });
      btn.addEventListener('mouseleave', () => {
        if (this.previewCell === idx) this.applyHoverPreview(null);
      });
      btn.addEventListener('click', () => {
        if (m.turn !== 'player' || m.busy || m.finished) return;
        this.playCardAt('player', m.selectedHandIdx, idx);
      });
    });

    this.container.querySelectorAll('[data-claim-card]').forEach((el) => {
      el.addEventListener('click', () => {
        const cid = el.dataset.claimCard;
        const prevTiers = this.game.campaign.getTriadMasteryBonuses().unlockedTiers.length;
        this.game.campaign.addTriadCard(cid);
        const newMastery = this.game.campaign.getTriadMasteryBonuses();

        m.rewardClaimed = true;
        m.rewardSummary.cardEarned = cid;
        this.ui.elCampGold.textContent = `${this.game.campaign.gold} G`;

        if (newMastery.unlockedTiers.length > prevTiers) {
          const newest = newMastery.unlockedTiers[newMastery.unlockedTiers.length - 1];
          sfx.levelUp();
          this.ui.showToast(`✦ Deck Mastery Unlocked: ${newest.name} (${newest.summary})!`);
        } else {
          sfx.buy();
          this.ui.showToast(`Claimed ${TRIAD_CARDS[cid].name}!`);
        }
        this.renderMatch();
      });
    });

    this.container.querySelector('#btn-triad-rematch')?.addEventListener('click', () => {
      sfx.cardPick();
      this.startMatch(m.challenger.id);
    });

    this.container.querySelector('#btn-triad-hall')?.addEventListener('click', () => {
      sfx.select();
      this.closeMatch();
    });
  }

  // Zero-flicker live DOM capture preview on hover (never destroys buttons or replays flip CSS!)
  applyHoverPreview(cellIdx) {
    const m = this.match;
    this.previewCell = cellIdx;
    if (!this.container || !m) return;

    // Clear previous preview states
    this.container.querySelectorAll('.triad-cell.hovered').forEach((el) => el.classList.remove('hovered'));
    this.container.querySelectorAll('.triad-cell.preview-flip').forEach((el) => el.classList.remove('preview-flip'));
    this.container.querySelectorAll('.cell-preview-tag').forEach((el) => el.remove());

    if (cellIdx === null || m.board[cellIdx]) return;
    const selectedCardId = m.playerHand[m.selectedHandIdx];
    if (!selectedCardId) return;

    const sim = evaluateTriadPlacement(m.board, m.tileElements, m.rules, cellIdx, selectedCardId, 'player');
    const targetBtn = this.container.querySelector(`[data-place-cell="${cellIdx}"]`);
    if (targetBtn) {
      targetBtn.classList.add('hovered');
      const special = sim.triggers.find((t) => t.kind === 'SAME' || t.kind === 'PLUS');
      const label = special ? `${special.kind}!` : sim.flippedCells.length > 0 ? `FLIP ×${sim.flippedCells.length}` : '';
      if (label) {
        const tag = document.createElement('span');
        tag.className = 'cell-preview-tag';
        tag.textContent = label;
        targetBtn.appendChild(tag);
      }
    }

    for (const fIdx of sim.flippedCells) {
      const occ = this.container.querySelector(`[data-cell="${fIdx}"]`);
      if (occ) occ.classList.add('preview-flip');
    }
  }

  playCardAt(owner, handIdx, cellIdx) {
    const m = this.match;
    if (!m || m.board[cellIdx]) return;
    const hand = owner === 'player' ? m.playerHand : m.opponentHand;
    const cardId = hand[handIdx];
    if (!cardId) return;

    m.busy = true;
    this.previewCell = null;
    hand.splice(handIdx, 1);
    if (owner === 'player') {
      m.selectedHandIdx = Math.min(m.selectedHandIdx, Math.max(0, m.playerHand.length - 1));
    }

    const res = evaluateTriadPlacement(m.board, m.tileElements, m.rules, cellIdx, cardId, owner);
    m.board = res.nextBoard;
    m.lastFlipped = new Set(res.flippedCells);

    sfx.cardPlace();
    const specialLabels = res.triggers
      .filter((t) => t.kind === 'SAME' || t.kind === 'PLUS' || t.kind === 'COMBO')
      .map((t) => t.kind);
    if (specialLabels.length > 0) {
      m.callout = `★ ${[...new Set(specialLabels)].join(' + ')}! (${res.flippedCells.length} Flipped)`;
      setTimeout(() => sfx.cardCombo(), 90);
    } else if (res.flippedCells.length > 0) {
      m.callout = `${owner === 'player' ? 'Captured' : 'Lost'} ${res.flippedCells.length} ${res.flippedCells.length === 1 ? 'card' : 'cards'}!`;
      setTimeout(() => sfx.cardFlip(), 90);
    } else {
      m.callout = '';
    }

    // Check if board is completely filled (9 cards placed)
    const filled = m.board.every((c) => c !== null);
    if (filled) {
      const scores = computeTriadScores(m.board, m.playerHand.length, m.opponentHand.length);
      m.finished = true;
      m.busy = false;
      if (scores.player > scores.opponent) {
        m.outcome = 'win';
        setTimeout(() => sfx.victory(), 220);
      } else if (scores.player === scores.opponent) {
        m.outcome = 'draw';
        setTimeout(() => sfx.cardDraw(), 220);
      } else {
        m.outcome = 'lose';
        setTimeout(() => sfx.undo(), 220);
      }
      m.rewardClaimed = m.outcome !== 'win';
      m.rewardSummary = this.game.campaign.recordTriadMatch(m.challenger.id, m.outcome, { cityId: m.cityId });
      if (m.cup) m.cupResult = this.game.campaign.finishTournamentRound(m.outcome);
      this.ui.elCampGold.textContent = `${this.game.campaign.gold} G`;
      this.renderMatch();
      return;
    }

    // Hand off turn
    m.turn = owner === 'player' ? 'opponent' : 'player';
    this.renderMatch();

    if (m.turn === 'opponent') {
      this.matchTimer = setTimeout(() => this.runOpponentTurn(), 680);
    } else {
      m.busy = false;
      // Clear flip animation flags after cards finish flipping so selecting hand cards won't replay them
      setTimeout(() => {
        if (this.match === m) m.lastFlipped.clear();
      }, 480);
      this.renderMatch();
    }
  }

  runOpponentTurn() {
    const m = this.match;
    if (!m || m.finished || m.turn !== 'opponent') return;
    const move = chooseTriadAIMove(m.board, m.tileElements, m.rules, m.opponentHand, m.challenger.difficulty);
    if (!move) return;
    this.playCardAt('opponent', move.handIdx, move.cellIdx);
  }
}
