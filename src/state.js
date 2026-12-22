import { HERO_DEFS, HERO_ORDER } from './data/roster.js';
import { ITEMS, getUpgradedItemStats, getUpgradeCost, scoreItemForHero } from './data/items.js';
import { CHAPTERS, getNextStoryChapter } from './data/chapters.js';
import { CONTRACTS, VETERAN_REWARD_MULT, getContract } from './data/contracts.js';
import {
  TRIAD_CARDS,
  STARTER_TRIAD_CARDS,
  DEFAULT_TRIAD_DECK,
  DECK_MASTERY_TIERS,
  CARD_MOD_ELIXIRS,
  TRIAD_CHALLENGERS,
  BOOSTER_PACKS,
  TRIAD_TOURNAMENTS,
  rollBoosterPack,
} from './data/triad.js';
import {
  WORLD_CITIES,
  QUESTS,
  WORLD_EVENTS,
  ACHIEVEMENTS,
  getReputationRank,
} from './data/worldData.js';

const SLOT_PREFIX = 'sunken_crowns_save_slot_';
const ACTIVE_SLOT_KEY = 'sunken_crowns_active_slot';
const LEGACY_SAVE_KEY = 'sunken_crowns_poc_save_v1';

function createFreshHeroProgress(heroId, startLevel = 1) {
  const def = HERO_DEFS[heroId];
  return {
    id: heroId,
    level: startLevel,
    exp: 0,
    equip: { ...def.defaultEquip },
  };
}

function createFreshTriadState() {
  const ownedCards = {};
  for (const id of STARTER_TRIAD_CARDS) {
    ownedCards[id] = 1;
  }
  return {
    ownedCards,
    deck: [...DEFAULT_TRIAD_DECK],
    beatenChallengers: [],
    wins: 0,
    losses: 0,
    draws: 0,
    heroStatBonuses: {},
  };
}

function createFreshWorldState() {
  return {
    currentCityId: 'banaue_aerie',
    reputation: 0,
    shards: 0,
    discoveredSecrets: [],
    keyItems: [],
    cardModUnlocked: false,
    itemUpgrades: {},
    activeQuests: ['mq_first_steps'],
    completedQuests: [],
    achievements: [],
    tournamentsWon: [],
    packsOpened: 0,
    cardsModded: 0,
    activeEventId: 'evt_aerie_festival',
    travelCount: 0,
    contracts: {}, // contractId -> { clears, veteranClears, bestTurns }
    contractParty: [], // heroes picked for the last contract
    townsfolkMet: [],
    tournamentRun: null, // the paid cup in progress: { id, round }
  };
}

function sanitizeTournamentRun(raw) {
  const cup = TRIAD_TOURNAMENTS.find((t) => t.id === raw?.id);
  return cup && Number.isInteger(raw.round) && cup.rounds[raw.round] ? { id: cup.id, round: raw.round } : null;
}

function countCleared(completedChapters, filter) {
  return CHAPTERS.filter((c) => filter(c) && (completedChapters || []).includes(c.id)).length;
}

function sanitizeContractRecords(raw) {
  const count = (v) => (Number.isInteger(v) && v > 0 ? v : 0);
  const records = {};
  for (const { id } of CONTRACTS) {
    const r = raw?.[id];
    if (!r) continue;
    records[id] = {
      clears: count(r.clears),
      veteranClears: count(r.veteranClears),
      bestTurns: count(r.bestTurns) || null,
    };
  }
  return records;
}

export class CampaignState {
  constructor() {
    this.activeSlot = 1;
    this.persist = true; // preview routes switch autosave off so they can never overwrite a real slot
    this.pendingNotifications = [];
    this.reset(false);
    try {
      const savedSlot = Number(localStorage.getItem(ACTIVE_SLOT_KEY));
      if (savedSlot >= 1 && savedSlot <= 3) this.activeSlot = savedSlot;
    } catch {}
  }

  // =========================================================================
  // 3-SLOT SAVE SYSTEM + AUTO-SAVE
  // =========================================================================
  getSlotKey(slot = this.activeSlot) {
    return `${SLOT_PREFIX}${slot}`;
  }

  hasSave() {
    return this.getSaveSlotsSummary().some((s) => s.exists);
  }

  getMostRecentSlot() {
    const slots = this.getSaveSlotsSummary().filter((s) => s.exists);
    if (slots.length === 0) return null;
    slots.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
    return slots[0].slot;
  }

  getSaveSlotsSummary() {
    const summaries = [];
    for (let slot = 1; slot <= 3; slot++) {
      try {
        let raw = localStorage.getItem(this.getSlotKey(slot));
        if (!raw && slot === 1) raw = localStorage.getItem(LEGACY_SAVE_KEY);
        if (!raw) {
          summaries.push({ slot, exists: false });
          continue;
        }
        const data = JSON.parse(raw);
        const cityId = data.world?.currentCityId || 'banaue_aerie';
        const city = WORLD_CITIES.find((c) => c.id === cityId);
        const rep = data.world?.reputation || 0;
        const ownedObj = data.triad?.ownedCards || {};
        const cardsCount = Object.entries(ownedObj).filter(([id, n]) => TRIAD_CARDS[id] && n > 0).length;
        summaries.push({
          slot,
          exists: true,
          slotIsActive: slot === this.activeSlot,
          savedAt: data.savedAt || 0,
          cityName: city?.name || 'Banaue Aerie',
          gold: data.gold ?? 65,
          rep,
          repTitle: getReputationRank(rep).current.title,
          cardsCount,
          heroesCount: (data.unlockedHeroes || ['tala']).length,
          chaptersCleared: countCleared(data.completedChapters, (c) => !c.isBounty),
          bountiesCleared: countCleared(data.completedChapters, (c) => c.isBounty),
          contractsCleared: Object.values(sanitizeContractRecords(data.world?.contracts)).filter((r) => r.clears > 0).length,
        });
      } catch {
        summaries.push({ slot, exists: false });
      }
    }
    return summaries;
  }

  /** Without a slot this is an autosave, which preview sessions skip. Naming a slot always saves. */
  save(slot = null) {
    if (slot === null && !this.persist) return false;
    this.persist = true;
    if (slot !== null) this.activeSlot = slot;
    return this.writeSlot(this.activeSlot) && this.rememberActiveSlot();
  }

  /** Writes a backup into another slot. Play carries on, and autosaves stay, in the active slot. */
  saveCopy(slot) {
    return this.writeSlot(slot);
  }

  rememberActiveSlot() {
    try {
      localStorage.setItem(ACTIVE_SLOT_KEY, String(this.activeSlot));
      return true;
    } catch {
      return false;
    }
  }

  writeSlot(slot) {
    try {
      const payload = {
        version: 2,
        savedAt: Date.now(),
        gold: this.gold,
        unlockedHeroes: this.unlockedHeroes,
        completedChapters: this.completedChapters,
        seenRecruitChapters: this.seenRecruitChapters,
        currentChapterId: this.currentChapterId,
        heroes: this.heroes,
        inventory: this.inventory,
        triad: this.triad,
        world: this.world,
      };
      localStorage.setItem(this.getSlotKey(slot), JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  load(slot = null) {
    const targetSlot = slot || this.getMostRecentSlot() || this.activeSlot;
    try {
      let raw = localStorage.getItem(this.getSlotKey(targetSlot));
      if (!raw && targetSlot === 1) raw = localStorage.getItem(LEGACY_SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      this.activeSlot = targetSlot;
      this.persist = true;

      this.gold = typeof data.gold === 'number' ? data.gold : 65;
      this.unlockedHeroes = Array.isArray(data.unlockedHeroes) && data.unlockedHeroes.length > 0
        ? data.unlockedHeroes
        : ['tala'];
      this.completedChapters = Array.isArray(data.completedChapters) ? data.completedChapters : [];
      this.seenRecruitChapters = Array.isArray(data.seenRecruitChapters) ? data.seenRecruitChapters : [];
      this.currentChapterId = data.currentChapterId || 1;
      this.heroes = {};
      for (const id of HERO_ORDER) {
        const startLvl = id === 'corvus' ? 3 : id === 'lucian' || id === 'elowen' ? 2 : 1;
        this.heroes[id] = data.heroes?.[id] || createFreshHeroProgress(id, startLvl);
      }
      this.inventory = Array.isArray(data.inventory) ? data.inventory : [];

      const freshTriad = createFreshTriadState();
      if (data.triad) {
        const mergedOwned = { ...(data.triad.ownedCards || {}) };
        // Ensure at least 5 cards exist even if migrating from v1 save
        if (Object.values(mergedOwned).reduce((a, b) => a + b, 0) < 5) {
          for (const cid of STARTER_TRIAD_CARDS) {
            mergedOwned[cid] = Math.max(1, mergedOwned[cid] || 0);
          }
        }
        const validDeck =
          Array.isArray(data.triad.deck) &&
          data.triad.deck.length === 5 &&
          data.triad.deck.every((cid) => TRIAD_CARDS[cid] && (mergedOwned[cid] || 0) > 0)
            ? [...data.triad.deck]
            : Object.keys(mergedOwned).filter((k) => mergedOwned[k] > 0).slice(0, 5);
        this.triad = {
          ownedCards: mergedOwned,
          deck: validDeck.length === 5 ? validDeck : [...freshTriad.deck],
          beatenChallengers: Array.isArray(data.triad.beatenChallengers) ? [...data.triad.beatenChallengers] : [],
          wins: data.triad.wins || 0,
          losses: data.triad.losses || 0,
          draws: data.triad.draws || 0,
          heroStatBonuses: data.triad.heroStatBonuses || {},
        };
      } else {
        this.triad = freshTriad;
      }

      const freshWorld = createFreshWorldState();
      this.world = data.world
        ? {
            ...freshWorld,
            ...data.world,
            discoveredSecrets: Array.isArray(data.world.discoveredSecrets) ? [...data.world.discoveredSecrets] : [],
            keyItems: Array.isArray(data.world.keyItems) ? [...data.world.keyItems] : [],
            itemUpgrades: { ...(data.world.itemUpgrades || {}) },
            activeQuests: Array.isArray(data.world.activeQuests) ? [...data.world.activeQuests] : ['mq_first_steps'],
            completedQuests: Array.isArray(data.world.completedQuests) ? [...data.world.completedQuests] : [],
            achievements: Array.isArray(data.world.achievements) ? [...data.world.achievements] : [],
            tournamentsWon: Array.isArray(data.world.tournamentsWon) ? [...data.world.tournamentsWon] : [],
            contracts: sanitizeContractRecords(data.world.contracts),
            contractParty: Array.isArray(data.world.contractParty) ? data.world.contractParty.filter((id) => HERO_DEFS[id]) : [],
            townsfolkMet: Array.isArray(data.world.townsfolkMet) ? [...data.world.townsfolkMet] : [],
            tournamentRun: sanitizeTournamentRun(data.world.tournamentRun),
          }
        : freshWorld;

      localStorage.setItem(ACTIVE_SLOT_KEY, String(targetSlot));
      return true;
    } catch {
      return false;
    }
  }

  deleteSlot(slot) {
    try {
      localStorage.removeItem(this.getSlotKey(slot));
      if (slot === 1) localStorage.removeItem(LEGACY_SAVE_KEY);
      return true;
    } catch {
      return false;
    }
  }

  // Start with almost nothing — earn everything through exploration, quests & Triad!
  reset(clearStorage = true, slot = this.activeSlot) {
    this.activeSlot = slot;
    this.persist = true;
    this.gold = 65;
    this.unlockedHeroes = ['tala'];
    this.completedChapters = [];
    this.seenRecruitChapters = [];
    this.currentChapterId = 1;
    this.heroes = {};
    for (const id of HERO_ORDER) {
      const startLvl = id === 'corvus' ? 3 : id === 'lucian' || id === 'elowen' ? 2 : 1;
      this.heroes[id] = createFreshHeroProgress(id, startLvl);
    }
    this.inventory = [];
    this.triad = createFreshTriadState();
    this.world = createFreshWorldState();
    this.pendingNotifications = [];
    if (clearStorage) {
      this.deleteSlot(slot);
    }
  }

  /** Starts a fresh campaign in a slot, replacing whatever was saved there. */
  startNewGame(slot = this.activeSlot) {
    this.reset(true, slot);
    this.save();
  }

  popNotifications() {
    const out = [...this.pendingNotifications];
    this.pendingNotifications = [];
    return out;
  }

  pushNote(text, kind = 'info') {
    this.pendingNotifications.push({ text, kind });
  }

  // =========================================================================
  // OPEN-WORLD EXPLORATION, QUESTS, SECRETS, REPUTATION & ACHIEVEMENTS
  // =========================================================================
  getCurrentCity() {
    return WORLD_CITIES.find((c) => c.id === this.world.currentCityId) || WORLD_CITIES[0];
  }

  isCityUnlocked(cityId) {
    const city = WORLD_CITIES.find((c) => c.id === cityId);
    return !!(city && city.isUnlocked(this));
  }

  getActiveWorldEvent() {
    const evt = WORLD_EVENTS.find((e) => e.id === this.world.activeEventId);
    if (evt && this.isCityUnlocked(evt.cityId)) return evt;
    return WORLD_EVENTS[0];
  }

  rotateWorldEvent() {
    const unlockedEvents = WORLD_EVENTS.filter((e) => this.isCityUnlocked(e.cityId));
    if (unlockedEvents.length === 0) return;
    const pool = unlockedEvents.filter((e) => e.id !== this.world.activeEventId);
    const next = pool.length > 0
      ? pool[Math.floor(Math.random() * pool.length)]
      : unlockedEvents[0];
    this.world.activeEventId = next.id;
  }

  travelToCity(cityId) {
    if (!this.isCityUnlocked(cityId)) return false;
    if (this.world.currentCityId !== cityId) {
      this.world.currentCityId = cityId;
      this.world.travelCount = (this.world.travelCount || 0) + 1;
      if (this.world.travelCount % 2 === 0) {
        this.rotateWorldEvent();
      }
      // Auto-accept city main & featured bounty quests on arrival
      if (cityId === 'port_solis') {
        this.acceptQuest('mq_solis_leads', true);
        this.acceptQuest('sq_corsair_bounty', true);
      }
      if (cityId === 'watchtower_outpost') this.acceptQuest('mq_watchtower_siege', true);
      if (cityId === 'observatory_quarter') this.acceptQuest('mq_observatory_summit', true);
      if (cityId === 'mist_hollow') {
        this.acceptQuest('sq_mist_hollow_legend', true);
        this.acceptQuest('sq_first_falconer_trial', true);
      }
      this.evaluateProgressionEvents();
      this.save();
    }
    return true;
  }

  addReputation(amount) {
    if (!amount) return;
    const prevRank = getReputationRank(this.world.reputation).current.rank;
    this.world.reputation += amount;
    const newRank = getReputationRank(this.world.reputation).current;
    if (newRank.rank > prevRank) {
      this.pushNote(`★ Reputation Rank Up: ${newRank.title}! (${newRank.perk})`, 'rank');
    }
    if (this.world.reputation >= 110 && !this.world.cardModUnlocked) {
      this.world.cardModUnlocked = true;
      this.pushNote('✦ Unlocked FF8 Card-Mod Forge via Silver Tactician Reputation!', 'unlock');
    }
  }

  recruitHero(heroId) {
    if (!HERO_DEFS[heroId] || this.unlockedHeroes.includes(heroId)) return false;
    this.unlockedHeroes.push(heroId);
    this.pushNote(`⚔ ${HERO_DEFS[heroId].name} joined your company!`, 'recruit');
    this.evaluateProgressionEvents();
    this.save();
    return true;
  }

  acceptQuest(questId, silent = false) {
    if (!QUESTS[questId]) return false;
    if (this.world.completedQuests.includes(questId) || this.world.activeQuests.includes(questId)) {
      return false;
    }
    this.world.activeQuests.push(questId);
    if (!silent) {
      this.pushNote(`📜 Quest Accepted: ${QUESTS[questId].title}`, 'quest');
    }
    this.evaluateProgressionEvents();
    this.save();
    return true;
  }

  /** Every secret hidden in a city: the original `secretSpot` first, then any `extraSecrets`. */
  getCitySecrets(cityId) {
    const city = WORLD_CITIES.find((c) => c.id === cityId);
    return city ? [city.secretSpot, ...(city.extraSecrets || [])].filter(Boolean) : [];
  }

  discoverSecret(cityId, secretId = null) {
    const secrets = this.getCitySecrets(cityId);
    const sec = secretId ? secrets.find((s) => s.id === secretId) : secrets[0];
    if (!sec || this.world.discoveredSecrets.includes(sec.id)) return null;

    this.world.discoveredSecrets.push(sec.id);
    const r = sec.rewards || {};
    if (r.gold) this.gold += r.gold;
    if (r.shards) this.world.shards += r.shards;
    if (r.rep) this.addReputation(r.rep);
    if (r.card && TRIAD_CARDS[r.card]) {
      this.triad.ownedCards[r.card] = (this.triad.ownedCards[r.card] || 0) + 1;
    }
    if (r.item && ITEMS[r.item]) this.inventory.push(r.item);
    if (r.unlockCardMod) {
      this.world.cardModUnlocked = true;
    }
    if (r.heroBlessing) {
      const { heroId, ...stats } = r.heroBlessing;
      if (!this.triad.heroStatBonuses[heroId]) this.triad.heroStatBonuses[heroId] = {};
      for (const [k, v] of Object.entries(stats)) {
        this.triad.heroStatBonuses[heroId][k] = (this.triad.heroStatBonuses[heroId][k] || 0) + v;
      }
    }
    this.evaluateProgressionEvents();
    this.save();
    return sec;
  }

  /** Records the first chat with a townsperson. Returns true when it was the first one. */
  meetTownsfolk(personId) {
    if (this.world.townsfolkMet.includes(personId)) return false;
    this.world.townsfolkMet.push(personId);
    this.evaluateProgressionEvents();
    this.save();
    return true;
  }

  evaluateProgressionEvents() {
    // 1. Auto-progress main quest chain
    if (this.world.completedQuests.includes('mq_first_steps')) {
      if (!this.world.completedQuests.includes('mq_bridge_liberation') && !this.world.activeQuests.includes('mq_bridge_liberation')) {
        this.world.activeQuests.push('mq_bridge_liberation');
      }
    }
    if (this.completedChapters.includes(1)) {
      if (!this.world.completedQuests.includes('mq_solis_leads') && !this.world.activeQuests.includes('mq_solis_leads')) {
        this.world.activeQuests.push('mq_solis_leads');
      }
    }
    if (this.world.completedQuests.includes('mq_solis_leads')) {
      if (!this.world.completedQuests.includes('mq_watchtower_siege') && !this.world.activeQuests.includes('mq_watchtower_siege')) {
        this.world.activeQuests.push('mq_watchtower_siege');
      }
    }
    if (this.completedChapters.includes(2)) {
      if (!this.world.completedQuests.includes('mq_observatory_summit') && !this.world.activeQuests.includes('mq_observatory_summit')) {
        this.world.activeQuests.push('mq_observatory_summit');
      }
    }

    // 2. Complete any satisfied active quests!
    let changed = true;
    let guard = 0;
    while (changed && guard < 10) {
      changed = false;
      guard++;
      for (const qid of [...this.world.activeQuests]) {
        const q = QUESTS[qid];
        if (!q || this.world.completedQuests.includes(qid)) continue;
        if (q.checkComplete(this)) {
          this.world.activeQuests = this.world.activeQuests.filter((id) => id !== qid);
          this.world.completedQuests.push(qid);
          const rw = q.rewards || {};
          if (rw.gold) this.gold += rw.gold;
          if (rw.shards) this.world.shards += rw.shards;
          if (rw.rep) this.addReputation(rw.rep);
          if (rw.card && TRIAD_CARDS[rw.card]) {
            this.triad.ownedCards[rw.card] = (this.triad.ownedCards[rw.card] || 0) + 1;
          }
          if (rw.item && ITEMS[rw.item]) {
            this.inventory.push(rw.item);
          }
          this.pushNote(`✓ Quest Complete: ${q.title}! (+${rw.gold || 0} G${rw.rep ? `, +${rw.rep} Rep` : ''})`, 'quest');
          changed = true;
        }
      }
    }

    // 3. Check all 14 Achievements & auto-award rewards!
    for (const ach of ACHIEVEMENTS) {
      if (this.world.achievements.includes(ach.id)) continue;
      if (ach.check(this)) {
        this.world.achievements.push(ach.id);
        const rw = ach.rewards || {};
        if (rw.gold) this.gold += rw.gold;
        if (rw.shards) this.world.shards += rw.shards;
        if (rw.rep) this.addReputation(rw.rep);
        this.pushNote(`🏆 Achievement: ${ach.name} (${ach.rewardText})`, 'achievement');
      }
    }
  }

  // =========================================================================
  // CHAPTERS, STATS, LEVELING & EQUIPMENT UPGRADES
  // =========================================================================
  getChapter(chapterId) {
    return CHAPTERS.find((c) => c.id === chapterId) || CHAPTERS[0];
  }

  isChapterUnlocked(chapterId) {
    const ch = CHAPTERS.find((c) => c.id === chapterId);
    return !!ch && (ch.isUnlocked?.(this) ?? true);
  }

  unlockChapterHeroes(chapterId) {
    const ch = this.getChapter(chapterId);
    const newlyAdded = [];
    for (const hid of ch.unlocksOnStart) {
      if (!this.unlockedHeroes.includes(hid)) {
        this.unlockedHeroes.push(hid);
        newlyAdded.push(hid);
      }
    }
    if (newlyAdded.length > 0) this.save();
    return newlyAdded;
  }

  getUniqueTriadCardCount() {
    return Object.entries(this.triad.ownedCards).filter(([id, cnt]) => TRIAD_CARDS[id] && cnt > 0).length;
  }

  getTriadMasteryBonuses() {
    const uniqueCount = this.getUniqueTriadCardCount();
    const totals = { maxHp: 0, maxMp: 0, atk: 0, mag: 0, def: 0, res: 0, spd: 0, mov: 0, jmp: 0, crit: 0 };
    const unlockedTiers = [];
    for (const tier of DECK_MASTERY_TIERS) {
      if (uniqueCount >= tier.needed) {
        unlockedTiers.push(tier);
        for (const [k, v] of Object.entries(tier.stats)) {
          if (totals[k] !== undefined) totals[k] += v;
        }
      }
    }
    return { uniqueCount, unlockedTiers, totals };
  }

  getItemUpgradeLevel(itemId) {
    return this.world.itemUpgrades?.[itemId] || 0;
  }

  upgradeItem(itemId) {
    const item = ITEMS[itemId];
    if (!item || (item.slot !== 'weapon' && item.slot !== 'armor')) return false;
    const lvl = this.getItemUpgradeLevel(itemId);
    if (lvl >= 3) return false;
    const cost = getUpgradeCost(lvl);
    if (this.gold < cost.gold || this.world.shards < cost.shards) return false;
    this.gold -= cost.gold;
    this.world.shards -= cost.shards;
    this.world.itemUpgrades[itemId] = lvl + 1;
    this.addReputation(15);
    this.evaluateProgressionEvents();
    this.save();
    return lvl + 1;
  }

  // Compute full effective stats (Base + Level Growths + Upgraded Gear + Triad Mastery + Card-Mod Elixirs!)
  getHeroComputedStats(heroId) {
    const def = HERO_DEFS[heroId];
    const prog = this.heroes[heroId];
    const lvlUps = Math.max(0, (prog?.level || 1) - 1);

    const base = {
      maxHp: def.baseStats.maxHp + def.growth.maxHp * lvlUps,
      maxMp: def.baseStats.maxMp + def.growth.maxMp * lvlUps,
      atk: def.baseStats.atk + def.growth.atk * lvlUps,
      mag: def.baseStats.mag + def.growth.mag * lvlUps,
      def: def.baseStats.def + def.growth.def * lvlUps,
      res: def.baseStats.res + def.growth.res * lvlUps,
      spd: def.baseStats.spd + def.growth.spd * lvlUps,
      mov: def.baseStats.mov,
      jmp: def.baseStats.jmp,
      crit: def.baseStats.crit,
    };

    const bonus = { maxHp: 0, maxMp: 0, atk: 0, mag: 0, def: 0, res: 0, spd: 0, mov: 0, jmp: 0, crit: 0 };
    if (prog?.equip) {
      for (const slot of ['weapon', 'armor', 'accessory']) {
        const itemId = prog.equip[slot];
        if (!itemId || !ITEMS[itemId]) continue;
        const upgStats = getUpgradedItemStats(itemId, this.getItemUpgradeLevel(itemId));
        for (const [k, v] of Object.entries(upgStats)) {
          if (bonus[k] !== undefined) bonus[k] += v;
        }
      }
    }

    const triadBonus = { maxHp: 0, maxMp: 0, atk: 0, mag: 0, def: 0, res: 0, spd: 0, mov: 0, jmp: 0, crit: 0 };
    const mastery = this.getTriadMasteryBonuses();
    for (const [k, v] of Object.entries(mastery.totals)) {
      triadBonus[k] += v;
      bonus[k] += v;
    }
    const elixirMap = this.triad?.heroStatBonuses?.[heroId];
    if (elixirMap) {
      for (const [k, v] of Object.entries(elixirMap)) {
        if (triadBonus[k] !== undefined) {
          triadBonus[k] += v;
          bonus[k] += v;
        }
      }
    }

    const total = {};
    for (const k of Object.keys(base)) {
      total[k] = base[k] + bonus[k];
    }
    return { base, bonus, triadBonus, total };
  }

  grantExp(heroId, amount) {
    const prog = this.heroes[heroId];
    const def = HERO_DEFS[heroId];
    if (!prog || !def) return { leveledUp: false };
    prog.exp += amount;
    let leveledUp = false;
    while (prog.exp >= 100 && prog.level < 12) {
      prog.exp -= 100;
      prog.level += 1;
      leveledUp = true;
    }
    this.save();
    return { leveledUp, newLevel: prog.level, gains: def.growth };
  }

  completeChapter(chapterId) {
    const ch = this.getChapter(chapterId);
    const firstClear = !this.completedChapters.includes(chapterId);
    if (firstClear) {
      this.completedChapters.push(chapterId);
    }
    const goldEarned = firstClear ? ch.rewards.gold : Math.round(ch.rewards.gold * 0.45);
    const shardsEarned = firstClear ? ch.rewards.shards : 1;
    const repEarned = firstClear ? ch.rewards.rep : 15;
    this.gold += goldEarned;
    this.world.shards += shardsEarned;
    this.addReputation(repEarned);

    const lootItems = [];
    let trophyCard = null;
    if (firstClear) {
      for (const itemId of ch.rewards.items) {
        this.inventory.push(itemId);
        lootItems.push(itemId);
      }
      if (TRIAD_CARDS[ch.rewards.card]) {
        trophyCard = ch.rewards.card;
        this.triad.ownedCards[trophyCard] = (this.triad.ownedCards[trophyCard] || 0) + 1;
      }
    }

    const nextChapter = getNextStoryChapter(chapterId);
    if (nextChapter) this.currentChapterId = nextChapter.id;
    this.rotateWorldEvent();
    this.evaluateProgressionEvents();
    this.save();
    return { firstClear, goldEarned, shardsEarned, repEarned, lootItems, trophyCard };
  }

  // =========================================================================
  // CONTRACTS (OPTIONAL BATTLES FROM THE BOUNTY BOARDS)
  // =========================================================================
  getContractRecord(contractId) {
    return this.world.contracts[contractId] || { clears: 0, veteranClears: 0, bestTurns: null };
  }

  isContractCleared(contractId) {
    return this.getContractRecord(contractId).clears > 0;
  }

  isContractUnlocked(contractId) {
    const contract = getContract(contractId);
    return !!contract && (this.isContractCleared(contractId) || contract.isUnlocked(this));
  }

  getClearedContractCount() {
    return CONTRACTS.filter((c) => this.isContractCleared(c.id)).length;
  }

  setContractParty(heroIds) {
    this.world.contractParty = heroIds.filter((id) => this.unlockedHeroes.includes(id));
    this.save();
  }

  completeContract(contractId, { turns = null, veteran = false } = {}) {
    const contract = getContract(contractId);
    if (!contract) return null;
    const record = { ...this.getContractRecord(contractId) };
    const firstClear = veteran ? record.veteranClears === 0 : record.clears === 0;
    record[veteran ? 'veteranClears' : 'clears'] += 1;
    if (turns && (!record.bestTurns || turns < record.bestTurns)) record.bestTurns = turns;
    this.world.contracts[contractId] = record;

    const base = firstClear ? contract.rewards : contract.repeatRewards;
    const mult = veteran ? VETERAN_REWARD_MULT : 1;
    const eventMult = this.getActiveWorldEvent()?.bonusType === 'contract_boost' ? 1.5 : 1;
    const goldEarned = Math.round((base.gold || 0) * mult * eventMult);
    const shardsEarned = Math.round((base.shards || 0) * mult);
    const repEarned = Math.round((base.rep || 0) * mult);
    this.gold += goldEarned;
    this.world.shards += shardsEarned;
    this.addReputation(repEarned);

    // Unique gear and trophy cards are one-time rewards of the regular contract.
    const lootItems = [];
    let trophyCard = null;
    if (firstClear && !veteran) {
      for (const itemId of contract.rewards.items || []) {
        if (!ITEMS[itemId]) continue;
        this.inventory.push(itemId);
        lootItems.push(itemId);
      }
      if (TRIAD_CARDS[contract.rewards.card]) {
        trophyCard = contract.rewards.card;
        this.triad.ownedCards[trophyCard] = (this.triad.ownedCards[trophyCard] || 0) + 1;
      }
    }

    this.rotateWorldEvent();
    this.evaluateProgressionEvents();
    this.save();
    return { firstClear, veteran, goldEarned, shardsEarned, repEarned, lootItems, trophyCard };
  }

  canEquip(heroId, itemId) {
    const item = ITEMS[itemId];
    const def = HERO_DEFS[heroId];
    if (!item || !def) return false;
    if (item.slot === 'weapon') {
      return Array.isArray(def.weaponTypes) ? def.weaponTypes.includes(item.itemType) : true;
    }
    if (item.slot === 'armor') {
      return Array.isArray(def.armorTypes) ? def.armorTypes.includes(item.itemType) : true;
    }
    return true;
  }

  getEligibleHeroes(itemId, onlyUnlocked = false) {
    const pool = onlyUnlocked ? this.unlockedHeroes : HERO_ORDER;
    return pool.filter((hid) => this.canEquip(hid, itemId));
  }

  // Returns clear upgrade advice for shops & locker rows ("▲ Upgrade for Tala" / "Best for Astrid")
  getItemUpgradeAdvice(itemId) {
    const item = ITEMS[itemId];
    if (!item) return null;
    const upgLvl = this.getItemUpgradeLevel(itemId);
    const unlockedEligible = this.getEligibleHeroes(itemId, true);
    const upgradedFor = [];
    for (const hid of unlockedEligible) {
      const def = HERO_DEFS[hid];
      const curId = this.heroes[hid]?.equip?.[item.slot];
      const curScore = curId ? scoreItemForHero(curId, def, this.getItemUpgradeLevel(curId)) : -1;
      const newScore = scoreItemForHero(itemId, def, upgLvl);
      if (newScore > curScore + 0.5) {
        upgradedFor.push({ heroId: hid, name: def.name, gain: newScore - curScore });
      }
    }
    upgradedFor.sort((a, b) => b.gain - a.gain);
    return {
      unlockedEligible,
      allEligible: this.getEligibleHeroes(itemId, false),
      upgradedFor,
    };
  }

  autoEquipBest(heroId) {
    const def = HERO_DEFS[heroId];
    const prog = this.heroes[heroId];
    if (!def || !prog) return [];
    const changed = [];

    for (const slot of ['weapon', 'armor', 'accessory']) {
      const curId = prog.equip[slot];
      let bestScore = curId ? scoreItemForHero(curId, def, this.getItemUpgradeLevel(curId)) : -1;
      let bestInvIdx = -1;

      this.inventory.forEach((invItemId, idx) => {
        const it = ITEMS[invItemId];
        if (!it || it.slot !== slot || !this.canEquip(heroId, invItemId)) return;
        const sc = scoreItemForHero(invItemId, def, this.getItemUpgradeLevel(invItemId));
        if (sc > bestScore + 0.01) {
          bestScore = sc;
          bestInvIdx = idx;
        }
      });

      if (bestInvIdx !== -1) {
        const chosenId = this.inventory[bestInvIdx];
        this.equipItem(heroId, bestInvIdx);
        changed.push(ITEMS[chosenId].name);
      }
    }
    return changed;
  }

  equipItem(heroId, invIndex) {
    const itemId = this.inventory[invIndex];
    const item = ITEMS[itemId];
    if (!item || !this.canEquip(heroId, itemId)) return false;

    const prog = this.heroes[heroId];
    const prevId = prog.equip[item.slot];
    this.inventory.splice(invIndex, 1);
    if (prevId) this.inventory.push(prevId);
    prog.equip[item.slot] = itemId;
    this.save();
    return true;
  }

  unequipSlot(heroId, slot) {
    const prog = this.heroes[heroId];
    const prevId = prog.equip[slot];
    if (!prevId || slot === 'weapon') return false;
    prog.equip[slot] = null;
    this.inventory.push(prevId);
    this.save();
    return true;
  }

  // =========================================================================
  // SHOPS: EQUIPMENT, CARDS, BOOSTER PACKS & SECRET KEY ITEMS
  // =========================================================================
  buyItem(itemId) {
    const item = ITEMS[itemId];
    if (!item || this.gold < item.price) return false;
    this.gold -= item.price;
    this.inventory.push(itemId);
    this.save();
    return true;
  }

  buyCard(cardId) {
    const card = TRIAD_CARDS[cardId];
    if (!card || !card.price || this.gold < card.price) return false;
    this.gold -= card.price;
    const isNew = !(this.triad.ownedCards[cardId] > 0);
    this.triad.ownedCards[cardId] = (this.triad.ownedCards[cardId] || 0) + 1;
    this.evaluateProgressionEvents();
    this.save();
    return { isNew, card };
  }

  buyBoosterPack(packId) {
    const pack = BOOSTER_PACKS[packId];
    if (!pack || this.gold < pack.price) return null;
    this.gold -= pack.price;
    const pulls = rollBoosterPack(packId);
    const results = pulls.map((cid) => {
      const isNew = !(this.triad.ownedCards[cid] > 0);
      this.triad.ownedCards[cid] = (this.triad.ownedCards[cid] || 0) + 1;
      return { cardId: cid, isNew };
    });
    this.world.packsOpened = (this.world.packsOpened || 0) + 1;
    this.evaluateProgressionEvents();
    this.save();
    return { pack, results };
  }

  buyKeyItem(keyItemSpec) {
    if (!keyItemSpec || this.world.keyItems.includes(keyItemSpec.id)) return false;
    if (this.gold < keyItemSpec.price) return false;
    this.gold -= keyItemSpec.price;
    this.world.keyItems.push(keyItemSpec.id);
    this.addReputation(25);
    this.pushNote(`🗺 Obtained ${keyItemSpec.name}! Check the World Map!`, 'unlock');
    this.evaluateProgressionEvents();
    this.save();
    return true;
  }

  // =========================================================================
  // AERIE TRIAD DECK, CHALLENGERS, TOURNAMENTS & CARD-MOD
  // =========================================================================
  addTriadCard(cardId) {
    if (!TRIAD_CARDS[cardId]) return false;
    this.triad.ownedCards[cardId] = (this.triad.ownedCards[cardId] || 0) + 1;
    this.evaluateProgressionEvents();
    this.save();
    return true;
  }

  setTriadDeck(cardIds) {
    if (!Array.isArray(cardIds) || cardIds.length !== 5) return false;
    const needed = {};
    for (const id of cardIds) {
      if (!TRIAD_CARDS[id]) return false;
      needed[id] = (needed[id] || 0) + 1;
      if ((this.triad.ownedCards[id] || 0) < needed[id]) return false;
    }
    this.triad.deck = [...cardIds];
    this.save();
    return true;
  }

  /**
   * Records a finished match and pays its rewards. Call it once, when the last card lands; the spoil card of a win is
   * claimed separately with addTriadCard(). World-event bonuses follow `cityId`, the city where the match is played.
   */
  recordTriadMatch(challengerId, outcome, { cityId } = {}) {
    const ch = TRIAD_CHALLENGERS.find((c) => c.id === challengerId);
    if (!ch) return { goldEarned: 0, repEarned: 0, shardsEarned: 0, itemEarned: null, cardEarned: null, firstWin: false };

    if (outcome === 'draw') {
      this.triad.draws += 1;
      this.gold += 20;
      this.addReputation(5);
      this.save();
      return { goldEarned: 20, repEarned: 5, shardsEarned: 0, itemEarned: null, cardEarned: null, firstWin: false };
    }

    if (outcome === 'lose') {
      this.triad.losses += 1;
      this.save();
      return { goldEarned: 0, repEarned: 0, shardsEarned: 0, itemEarned: null, cardEarned: null, firstWin: false };
    }

    this.triad.wins += 1;
    const firstWin = !this.triad.beatenChallengers.includes(challengerId);
    const activeEvt = this.getActiveWorldEvent();
    const inEventCity = activeEvt && activeEvt.cityId === (cityId || ch.cityId);

    let goldEarned = firstWin ? ch.firstWinGold : ch.repeatWinGold;
    let repEarned = firstWin ? (ch.firstWinRep || 25) : 10;
    let shardsEarned = firstWin ? (ch.firstWinShards || 1) : 0;

    if (inEventCity) {
      if (activeEvt.bonusType === 'gold_boost' || activeEvt.bonusType === 'all_boost') {
        goldEarned = Math.round(goldEarned * 1.4);
      }
      if (activeEvt.bonusType === 'rep_boost') {
        repEarned = Math.round(repEarned * 1.5);
      }
      if (activeEvt.bonusType === 'shard_boost' || activeEvt.bonusType === 'all_boost') {
        shardsEarned += 1;
      }
    }

    this.gold += goldEarned;
    this.world.shards += shardsEarned;

    let itemEarned = null;
    if (firstWin) {
      this.triad.beatenChallengers.push(challengerId);
      if (ch.firstWinItem && ITEMS[ch.firstWinItem]) {
        this.inventory.push(ch.firstWinItem);
        itemEarned = ch.firstWinItem;
      }
    }

    this.addReputation(repEarned);
    this.evaluateProgressionEvents();
    this.save();
    return { goldEarned, repEarned, shardsEarned, itemEarned, cardEarned: null, firstWin };
  }

  // Cups. A paid run lives in the save, so a friendly duel or a reload between rounds never loses it.

  /** The cup in progress as { tournament, round }, or null. */
  getTournamentRun() {
    const run = this.world.tournamentRun;
    if (!run) return null;
    return { tournament: TRIAD_TOURNAMENTS.find((t) => t.id === run.id), round: run.round };
  }

  enterTournament(tournamentId) {
    const t = TRIAD_TOURNAMENTS.find((x) => x.id === tournamentId);
    if (!t || (t.isUnlocked && !t.isUnlocked(this))) return { ok: false, reason: 'locked' };
    if (this.world.reputation < t.minRep) return { ok: false, reason: 'rep' };
    if (this.gold < t.entryFee) return { ok: false, reason: 'gold' };
    this.gold -= t.entryFee;
    this.world.tournamentRun = { id: t.id, round: 0 };
    this.save();
    return { ok: true };
  }

  /** Advances the cup after a match ('win' | 'draw' | 'lose'). `prize` comes with the 'champion' status. */
  finishTournamentRound(outcome) {
    const run = this.getTournamentRun();
    if (!run) return null;
    const { tournament, round } = run;
    if (outcome === 'draw') return { status: 'replay', tournament, round };
    if (outcome === 'win' && round + 1 < tournament.rounds.length) {
      this.world.tournamentRun = { id: tournament.id, round: round + 1 };
      this.save();
      return { status: 'advanced', tournament, round: round + 1 };
    }
    this.world.tournamentRun = null;
    if (outcome === 'win') {
      return { status: 'champion', tournament, round, prize: this.recordTournamentWin(tournament.id) };
    }
    this.save();
    return { status: 'eliminated', tournament, round };
  }

  recordTournamentWin(tournamentId) {
    const t = TRIAD_TOURNAMENTS.find((x) => x.id === tournamentId);
    if (!t) return null;
    const ownedBefore = new Set(Object.keys(this.triad.ownedCards).filter((id) => this.triad.ownedCards[id] > 0));
    if (!this.world.tournamentsWon.includes(tournamentId)) {
      this.world.tournamentsWon.push(tournamentId);
    }
    this.gold += t.prizeGold;
    this.world.shards += t.prizeShards;
    if (t.prizeCard && TRIAD_CARDS[t.prizeCard]) {
      this.triad.ownedCards[t.prizeCard] = (this.triad.ownedCards[t.prizeCard] || 0) + 1;
    }
    const packPulls = t.prizePack ? rollBoosterPack(t.prizePack) : [];
    for (const cid of packPulls) {
      this.triad.ownedCards[cid] = (this.triad.ownedCards[cid] || 0) + 1;
    }
    this.addReputation(t.prizeRep);
    this.evaluateProgressionEvents();
    this.save();
    const newCards = [...new Set([t.prizeCard, ...packPulls])].filter((id) => id && !ownedBefore.has(id));
    return { tournament: t, packPulls, newCards };
  }

  modCardToGold(cardId) {
    if (!this.world.cardModUnlocked) return false;
    const card = TRIAD_CARDS[cardId];
    const count = this.triad.ownedCards[cardId] || 0;
    if (!card || count <= 1) return false;
    this.triad.ownedCards[cardId] = count - 1;
    this.ensureDeckValidAfterMod(cardId);
    this.gold += card.modGold;
    this.world.cardsModded = (this.world.cardsModded || 0) + 1;
    this.evaluateProgressionEvents();
    this.save();
    return card.modGold;
  }

  modCardToElixir(cardId, heroId) {
    if (!this.world.cardModUnlocked) return null;
    const card = TRIAD_CARDS[cardId];
    const count = this.triad.ownedCards[cardId] || 0;
    if (!card || count <= 1 || !HERO_DEFS[heroId]) return null;
    const elixir = CARD_MOD_ELIXIRS[card.modElixir];
    if (!elixir) return null;

    this.triad.ownedCards[cardId] = count - 1;
    this.ensureDeckValidAfterMod(cardId);

    if (!this.triad.heroStatBonuses[heroId]) this.triad.heroStatBonuses[heroId] = {};
    this.triad.heroStatBonuses[heroId][elixir.stat] =
      (this.triad.heroStatBonuses[heroId][elixir.stat] || 0) + elixir.amount;
    this.world.cardsModded = (this.world.cardsModded || 0) + 1;
    this.evaluateProgressionEvents();
    this.save();
    return elixir;
  }

  ensureDeckValidAfterMod(cardId) {
    const maxAllowed = this.triad.ownedCards[cardId] || 0;
    let seen = 0;
    this.triad.deck = this.triad.deck.map((id) => {
      if (id !== cardId) return id;
      seen++;
      if (seen <= maxAllowed) return id;
      const alt = Object.keys(this.triad.ownedCards).find((k) => {
        const used = this.triad.deck.filter((d) => d === k).length;
        return (this.triad.ownedCards[k] || 0) > used;
      });
      return alt || id;
    });
  }
}
