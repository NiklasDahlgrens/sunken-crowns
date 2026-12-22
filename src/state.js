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
import { getAllTownsfolk } from './data/townsfolk.js';
import {
  WORLD_CITIES,
  WORLD_SHOPS,
  QUESTS,
  WORLD_EVENTS,
  ACHIEVEMENTS,
  getReputationRank,
} from './data/worldData.js';

const SAVE_SLOTS = [1, 2, 3];
const SLOT_PREFIX = 'sunken_crowns_save_slot_';
const ACTIVE_SLOT_KEY = 'sunken_crowns_active_slot';
const LEGACY_SAVE_KEY = 'sunken_crowns_poc_save_v1'; // read as slot 1 while that slot is empty
const SAVE_VERSION = 2;

const LEVEL_CAP = 12;
const EXP_PER_LEVEL = 100;
const START_LEVELS = { lucian: 2, elowen: 2, corvus: 3 }; // everyone else starts at level 1
const START_GOLD = 65;
const EQUIP_SLOTS = ['weapon', 'armor', 'accessory'];
const MAX_UPGRADE = 3;
const DECK_SIZE = 5;
const COUNT_LIMIT = 999_999_999;

const emptyStats = () => ({ maxHp: 0, maxMp: 0, atk: 0, mag: 0, def: 0, res: 0, spd: 0, mov: 0, jmp: 0, crit: 0 });

// =========================================================================
// A FRESH CAMPAIGN: everything that is stored in a save slot
// =========================================================================
function createFreshHeroProgress(heroId) {
  return { id: heroId, level: START_LEVELS[heroId] || 1, exp: 0, equip: { ...HERO_DEFS[heroId].defaultEquip } };
}

function createFreshTriadState() {
  return {
    ownedCards: Object.fromEntries(STARTER_TRIAD_CARDS.map((id) => [id, 1])),
    deck: [...DEFAULT_TRIAD_DECK],
    beatenChallengers: [],
    wins: 0,
    losses: 0,
    draws: 0,
    heroStatBonuses: {}, // heroId -> { stat: amount } from elixirs and blessings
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

function createFreshCampaign() {
  return {
    gold: START_GOLD,
    unlockedHeroes: ['tala'],
    completedChapters: [],
    seenRecruitChapters: [],
    currentChapterId: 1,
    heroes: Object.fromEntries(HERO_ORDER.map((id) => [id, createFreshHeroProgress(id)])),
    inventory: [],
    triad: createFreshTriadState(),
    world: createFreshWorldState(),
  };
}

// =========================================================================
// SAVE REPAIR: a save can be old, edited by hand or damaged, so nothing in it is taken on trust
// =========================================================================
const isRecord = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const asRecord = (v) => (isRecord(v) ? v : {});
const asList = (v) => (Array.isArray(v) ? v : []);
const isCount = (v) => Number.isFinite(v) && v >= 0;
const asCount = (v, fallback = 0) => (isCount(v) ? Math.min(COUNT_LIMIT, Math.floor(v)) : fallback);
const has = (catalog, id) => typeof id === 'string' && Object.hasOwn(catalog, id);
const isIdIn = (list) => (id) => list.some((entry) => entry.id === id);
const knownOnly = (list, isKnown) => [...new Set(asList(list))].filter(isKnown);

const listSecrets = (city) => [city.secretSpot, ...(city.extraSecrets || [])].filter(Boolean);
const ALL_SECRETS = WORLD_CITIES.flatMap(listSecrets);
const KEY_ITEMS = Object.values(WORLD_SHOPS).flatMap((shop) => shop.specialKeyItem || []);

function isWearable(heroId, itemId) {
  const item = ITEMS[itemId];
  const def = HERO_DEFS[heroId];
  if (!item || !def) return false;
  if (item.slot === 'weapon') return def.weaponTypes.includes(item.itemType);
  if (item.slot === 'armor') return def.armorTypes.includes(item.itemType);
  return true;
}

/** Gear a hero may not wear goes back into the pack, and the hero gets the default for that slot. */
function repairHero(heroId, raw, inventory) {
  const fresh = createFreshHeroProgress(heroId);
  const saved = asRecord(raw);
  const level = Math.min(LEVEL_CAP, Math.max(1, asCount(saved.level, fresh.level)));
  const exp = level < LEVEL_CAP ? Math.min(EXP_PER_LEVEL - 1, asCount(saved.exp)) : EXP_PER_LEVEL;
  const equip = {};
  for (const slot of EQUIP_SLOTS) {
    const itemId = asRecord(saved.equip)[slot];
    const isKnown = has(ITEMS, itemId);
    if (isKnown && ITEMS[itemId].slot === slot && isWearable(heroId, itemId)) {
      equip[slot] = itemId;
      continue;
    }
    if (isKnown) inventory.push(itemId);
    equip[slot] = itemId === null && slot !== 'weapon' ? null : fresh.equip[slot];
  }
  return { id: heroId, level, exp, equip };
}

const cardStrength = (cardId) => TRIAD_CARDS[cardId].ranks.reduce((sum, rank) => sum + rank, 0);

/** Keeps every deck card the player still owns and fills the gaps with the strongest spare cards. */
function repairDeck(deck, ownedCards) {
  const spare = { ...ownedCards };
  const take = (cardId) => {
    if (!has(spare, cardId) || spare[cardId] < 1) return null;
    spare[cardId] -= 1;
    return cardId;
  };
  const takeStrongest = () => {
    const free = Object.keys(spare).filter((id) => spare[id] > 0);
    return take(free.sort((a, b) => cardStrength(b) - cardStrength(a))[0]);
  };
  const kept = Array.from({ length: DECK_SIZE }, (_, i) => take(asList(deck)[i]));
  return kept.map((cardId) => cardId ?? takeStrongest());
}

function getMasteryTiers(ownedCards) {
  const uniqueCount = Object.values(ownedCards).filter((count) => count > 0).length;
  return { uniqueCount, unlockedTiers: DECK_MASTERY_TIERS.filter((tier) => uniqueCount >= tier.needed) };
}

function repairTriad(raw) {
  const saved = asRecord(raw);
  const ownedCards = {};
  for (const [id, count] of Object.entries(asRecord(saved.ownedCards))) {
    if (has(TRIAD_CARDS, id) && asCount(count) > 0) ownedCards[id] = asCount(count);
  }
  if (Object.values(ownedCards).reduce((sum, n) => sum + n, 0) < DECK_SIZE) {
    for (const id of STARTER_TRIAD_CARDS) ownedCards[id] ??= 1;
  }
  const heroStatBonuses = {};
  for (const heroId of HERO_ORDER) {
    const stats = Object.entries(asRecord(asRecord(saved.heroStatBonuses)[heroId]));
    const valid = stats.filter(([stat, amount]) => has(emptyStats(), stat) && asCount(amount) > 0);
    if (valid.length > 0) heroStatBonuses[heroId] = Object.fromEntries(valid);
  }
  return {
    ownedCards,
    deck: repairDeck(saved.deck, ownedCards),
    beatenChallengers: knownOnly(saved.beatenChallengers, isIdIn(TRIAD_CHALLENGERS)),
    wins: asCount(saved.wins),
    losses: asCount(saved.losses),
    draws: asCount(saved.draws),
    heroStatBonuses,
  };
}

function repairContracts(raw) {
  const records = {};
  for (const { id } of CONTRACTS) {
    const saved = asRecord(raw)[id];
    if (!isRecord(saved)) continue;
    records[id] = {
      clears: asCount(saved.clears),
      veteranClears: asCount(saved.veteranClears),
      bestTurns: asCount(saved.bestTurns) || null,
    };
  }
  return records;
}

function repairTournamentRun(raw) {
  const { id, round } = asRecord(raw);
  const cup = TRIAD_TOURNAMENTS.find((t) => t.id === id);
  return cup && Number.isInteger(round) && cup.rounds[round] ? { id, round } : null;
}

function repairWorld(raw, unlockedHeroes) {
  const fresh = createFreshWorldState();
  const saved = asRecord(raw);
  const completedQuests = knownOnly(saved.completedQuests, (id) => has(QUESTS, id));
  const activeQuests = Array.isArray(saved.activeQuests) ? saved.activeQuests : fresh.activeQuests;
  const upgrades = Object.entries(asRecord(saved.itemUpgrades))
    .filter(([id, level]) => has(ITEMS, id) && asCount(level) > 0)
    .map(([id, level]) => [id, Math.min(MAX_UPGRADE, asCount(level))]);
  return {
    currentCityId: isIdIn(WORLD_CITIES)(saved.currentCityId) ? saved.currentCityId : fresh.currentCityId,
    reputation: asCount(saved.reputation),
    shards: asCount(saved.shards),
    discoveredSecrets: knownOnly(saved.discoveredSecrets, isIdIn(ALL_SECRETS)),
    keyItems: knownOnly(saved.keyItems, isIdIn(KEY_ITEMS)),
    cardModUnlocked: saved.cardModUnlocked === true,
    itemUpgrades: Object.fromEntries(upgrades),
    activeQuests: knownOnly(activeQuests, (id) => has(QUESTS, id) && !completedQuests.includes(id)),
    completedQuests,
    achievements: knownOnly(saved.achievements, isIdIn(ACHIEVEMENTS)),
    tournamentsWon: knownOnly(saved.tournamentsWon, isIdIn(TRIAD_TOURNAMENTS)),
    packsOpened: asCount(saved.packsOpened),
    cardsModded: asCount(saved.cardsModded),
    activeEventId: isIdIn(WORLD_EVENTS)(saved.activeEventId) ? saved.activeEventId : fresh.activeEventId,
    travelCount: asCount(saved.travelCount),
    contracts: repairContracts(saved.contracts),
    contractParty: knownOnly(saved.contractParty, (id) => unlockedHeroes.includes(id)),
    townsfolkMet: knownOnly(saved.townsfolkMet, isIdIn(getAllTownsfolk())),
    tournamentRun: repairTournamentRun(saved.tournamentRun),
  };
}

/** Makes any parsed save playable: gaps get defaults, unknown ids go, broken numbers are repaired. */
function repairCampaign(save) {
  const isHero = (id) => has(HERO_DEFS, id);
  const unlockedHeroes = [...new Set(['tala', ...knownOnly(save.unlockedHeroes, isHero)])];
  const inventory = asList(save.inventory).filter((id) => has(ITEMS, id));
  return {
    gold: asCount(save.gold, START_GOLD),
    unlockedHeroes,
    completedChapters: knownOnly(save.completedChapters, isIdIn(CHAPTERS)),
    seenRecruitChapters: knownOnly(save.seenRecruitChapters, isIdIn(CHAPTERS)),
    currentChapterId: isIdIn(CHAPTERS)(save.currentChapterId) ? save.currentChapterId : 1,
    heroes: Object.fromEntries(HERO_ORDER.map((id) => [id, repairHero(id, asRecord(save.heroes)[id], inventory)])),
    inventory,
    triad: repairTriad(save.triad),
    world: repairWorld(save.world, unlockedHeroes),
  };
}

const slotKey = (slot) => `${SLOT_PREFIX}${slot}`;

/** null for an empty slot, { problem } for one that cannot be opened, else { campaign, savedAt }. */
function readSlot(slot) {
  let raw = null;
  try {
    raw = localStorage.getItem(slotKey(slot)) || (slot === 1 ? localStorage.getItem(LEGACY_SAVE_KEY) : null);
  } catch {}
  if (!raw) return null;
  try {
    const save = JSON.parse(raw);
    if (!isRecord(save)) return { problem: 'Unreadable save' };
    if (save.version > SAVE_VERSION) return { problem: 'Save from a newer version' };
    return { campaign: repairCampaign(save), savedAt: Number.isFinite(save.savedAt) ? save.savedAt : 0 };
  } catch {
    return { problem: 'Unreadable save' };
  }
}

function readActiveSlot() {
  try {
    const slot = Number(localStorage.getItem(ACTIVE_SLOT_KEY));
    return SAVE_SLOTS.includes(slot) ? slot : null;
  } catch {
    return null;
  }
}

function rememberActiveSlot(slot) {
  try {
    localStorage.setItem(ACTIVE_SLOT_KEY, String(slot));
  } catch {}
}

function countCleared(completedChapters, filter) {
  return CHAPTERS.filter((c) => filter(c) && completedChapters.includes(c.id)).length;
}

function summarizeSlot({ campaign, savedAt }) {
  const { gold, unlockedHeroes, completedChapters, triad, world } = campaign;
  return {
    exists: true,
    loadable: true,
    savedAt,
    cityName: WORLD_CITIES.find((c) => c.id === world.currentCityId).name,
    gold,
    rep: world.reputation,
    repTitle: getReputationRank(world.reputation).current.title,
    cardsCount: getMasteryTiers(triad.ownedCards).uniqueCount,
    heroesCount: unlockedHeroes.length,
    chaptersCleared: countCleared(completedChapters, (c) => !c.isBounty),
    bountiesCleared: countCleared(completedChapters, (c) => c.isBounty),
    contractsCleared: Object.values(world.contracts).filter((r) => r.clears > 0).length,
  };
}

function summarizeUnreadableSlot({ problem }) {
  return {
    exists: true,
    loadable: false,
    savedAt: 0,
    cityName: problem,
    gold: 0,
    rep: 0,
    repTitle: 'Kept as it is',
    cardsCount: 0,
    heroesCount: 0,
    chaptersCleared: 0,
    bountiesCleared: 0,
    contractsCleared: 0,
  };
}

export class CampaignState {
  constructor() {
    this.autosaveFailed = false;
    this.activeSlot = readActiveSlot() ?? 1;
    this.reset(false);
  }

  // =========================================================================
  // 3-SLOT SAVE SYSTEM + AUTO-SAVE
  // =========================================================================
  hasSave() {
    return this.getSaveSlotsSummary().some((s) => s.loadable);
  }

  /** The slot that Continue opens: the one played last, or the newest save when that one is gone. */
  getMostRecentSlot() {
    const slots = this.getSaveSlotsSummary().filter((s) => s.loadable);
    const playedLast = slots.find((s) => s.slot === readActiveSlot());
    return (playedLast || slots.sort((a, b) => b.savedAt - a.savedAt)[0])?.slot ?? null;
  }

  /**
   * One entry per slot. A slot whose content cannot be opened (damaged, or written by a newer version) still
   * `exists`, so it is never treated as free, but it is not `loadable`; `cityName` then says what is wrong.
   */
  getSaveSlotsSummary() {
    return SAVE_SLOTS.map((slot) => {
      const stored = readSlot(slot);
      const slotIsActive = slot === this.activeSlot;
      if (!stored) return { slot, slotIsActive, exists: false, loadable: false };
      const summary = stored.problem ? summarizeUnreadableSlot(stored) : summarizeSlot(stored);
      return { slot, slotIsActive, ...summary };
    });
  }

  /** Without a slot this is an autosave, which preview sessions skip. Naming a slot saves and moves play there. */
  save(slot = null) {
    if (slot === null && !this.persist) return false;
    const target = slot ?? this.activeSlot;
    if (!this.writeSlot(target)) {
      if (slot === null) this.reportFailedAutosave();
      return false;
    }
    this.autosaveFailed = false;
    this.persist = true;
    this.activeSlot = target;
    rememberActiveSlot(target);
    return true;
  }

  /** Writes a backup into another slot. Play carries on, and autosaves stay, in the active slot. */
  saveCopy(slot) {
    return this.writeSlot(slot);
  }

  writeSlot(slot) {
    const { gold, unlockedHeroes, completedChapters, seenRecruitChapters, currentChapterId } = this;
    const { heroes, inventory, triad, world } = this;
    try {
      localStorage.setItem(
        slotKey(slot),
        JSON.stringify({
          version: SAVE_VERSION,
          savedAt: Date.now(),
          gold,
          unlockedHeroes,
          completedChapters,
          seenRecruitChapters,
          currentChapterId,
          heroes,
          inventory,
          triad,
          world,
        })
      );
      return true;
    } catch {
      return false;
    }
  }

  /** Says it once, not after every purchase, and again only if saving worked in between. */
  reportFailedAutosave() {
    if (this.autosaveFailed) return;
    this.autosaveFailed = true;
    this.pushNote('⚠ Your progress could not be saved. Allow site data or free some space, then save again.');
  }

  /** Opens a slot, or the one Continue points to. Returns false, and changes nothing, when it cannot be opened. */
  load(slot = null) {
    const target = slot ?? this.getMostRecentSlot();
    const stored = readSlot(target);
    if (!stored?.campaign) return false;
    this.reset(false, target);
    Object.assign(this, stored.campaign);
    rememberActiveSlot(target);
    return true;
  }

  deleteSlot(slot) {
    try {
      localStorage.removeItem(slotKey(slot));
      if (slot === 1) localStorage.removeItem(LEGACY_SAVE_KEY);
      return true;
    } catch {
      return false;
    }
  }

  // Start with almost nothing — earn everything through exploration, quests & Triad!
  reset(clearStorage = true, slot = this.activeSlot) {
    this.activeSlot = slot;
    this.persist = true; // preview routes switch autosave off so they can never overwrite a real slot
    this.pendingNotifications = [];
    Object.assign(this, createFreshCampaign());
    if (clearStorage) this.deleteSlot(slot);
  }

  /** Starts a fresh campaign in a slot, replacing whatever was saved there. */
  startNewGame(slot = this.activeSlot) {
    this.reset(false, slot);
    return this.save();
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
