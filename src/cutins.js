// The painted Fire Emblem-style banners that fire on high-impact combat moments:
// Critical Hits, Finishing Blows, Boss Vanquishes, Promoted Master / Relic / Boss Ultimate Arts, and Sovereign Union.
import { ITEMS } from './data/items.js';
import { HERO_DEFS } from './data/roster.js';
import { voice } from './voice.js';

const PAINTED = new Set(['tala', 'vaan', 'kaelen', 'astrid', 'lucian', 'elowen', 'corvus', 'dorian', 'alaric']);

const MASTER_SKILL_IDS = new Set(
  Object.values(HERO_DEFS).flatMap((def) => [
    def.promotion?.masterSkill,
    ...(def.promotionBranches || []).map((b) => b.masterSkill),
  ]).filter(Boolean)
);

const RELIC_SKILL_IDS = new Set(Object.values(ITEMS).map((item) => item.relicSkill).filter(Boolean));

// Iconic signature ultimates & boss Sovereign Arts that always deserve full dramatic presentation.
const SIGNATURE_ULTIMATE_IDS = new Set([
  'red_spiral',
  'radiant_sunder',
  'valerius_judgment',
  'eclipse_seal',
  'crown_decree',
]);

export const getCutInUrl = (spriteKey) => `./assets/cutin_${spriteKey}.jpg`;

/** True when this unit has painted cut-in art ready to show. */
export const hasPaintedCutIn = (unit) => Boolean(unit && PAINTED.has(unit.spriteKey));

/** True when this skill is a Lv.5 Master Promotion Art, Legendary Relic Art, Quickening, or Boss Ultimate. */
export const isSignatureUltimate = (skill) =>
  Boolean(skill && (MASTER_SKILL_IDS.has(skill.id) || RELIC_SKILL_IDS.has(skill.id) || SIGNATURE_ULTIMATE_IDS.has(skill.id)));

/** Compatibility check: painted units can present MP abilities with cut-in art. */
export const hasCutIn = (unit, skill) => Boolean(skill?.mpCost > 0) && hasPaintedCutIn(unit);

/**
 * Decides whether a resolved strike deserves a full Fire Emblem portrait banner.
 * Routine basic attacks and routine MP combat arts stay fast & fluid on the battlefield;
 * dramatic moments (Boss Vanquish, Finishing Blow, Critical Strike, Master/Relic/Boss Ultimates) trigger the banner!
 */
export function getCutInMoment(unit, skill, events = [], { enemiesAliveAfter = 1 } = {}) {
  if (!hasPaintedCutIn(unit) || !skill) return null;

  const hits = events.filter((e) => e.type === 'damage' && e.source !== 'burn');
  const bossKill = hits.find((e) => e.killed && e.unit?.isBoss);
  const anyKill = hits.find((e) => e.killed);
  const anyCrit = hits.find((e) => e.crit);

  if (bossKill) {
    return { kind: 'boss_kill', kicker: '👑 BOSS VANQUISHED', accent: '#ffe066', voiceCategory: 'kill' };
  }
  if (anyKill && enemiesAliveAfter === 0) {
    return { kind: 'finisher', kicker: '⚔ FINISHING BLOW', accent: '#ff7854', voiceCategory: 'kill' };
  }
  if (anyCrit) {
    return { kind: 'crit', kicker: '★ CRITICAL STRIKE', accent: '#ffe066', voiceCategory: 'crit' };
  }
  if (anyKill && skill.mpCost > 0) {
    return { kind: 'finisher', kicker: '⚔ FINISHING BLOW', accent: '#ff7854', voiceCategory: 'kill' };
  }
  if (skill.mpCost > 0 && isSignatureUltimate(skill)) {
    if (unit.team === 'enemy') {
      return { kind: 'boss_art', kicker: '♛ SOVEREIGN ART', accent: skill.cutinColor || '#ff6257' };
    }
    if (RELIC_SKILL_IDS.has(skill.id)) {
      return { kind: 'relic', kicker: '★ RELIC ART', accent: skill.cutinColor || '#ffe066' };
    }
    return { kind: 'master', kicker: '✦ MASTER ART', accent: skill.cutinColor || '#ffe066' };
  }
  return null;
}

const loaded = new Map(); // spriteKey -> { image, ready, blobUrl }

function startLoad(spriteKey) {
  if (!PAINTED.has(spriteKey)) return null;
  let entry = loaded.get(spriteKey);
  if (entry) return entry;
  const url = getCutInUrl(spriteKey);
  if (typeof Image !== 'function') {
    entry = { image: null, ready: Promise.resolve(false), blobUrl: null };
    loaded.set(spriteKey, entry);
    return entry;
  }
  const image = new Image();
  image.decoding = 'async';
  entry = { image, ready: null, blobUrl: null };
  const decodeImage = (src) =>
    new Promise((resolve) => {
      const finish = () => {
        if (typeof image.decode === 'function') image.decode().then(() => resolve(true), () => resolve(image.naturalWidth > 0));
        else resolve(image.naturalWidth > 0);
      };
      image.onload = finish;
      image.onerror = () => resolve(false);
      image.src = src;
      if (image.complete && image.naturalWidth > 0) finish();
    });
  // Fetch once as a Blob URL so repeated cut-ins never re-fetch or blink under strict cache headers.
  entry.ready =
    typeof fetch === 'function' && typeof URL?.createObjectURL === 'function'
      ? fetch(url)
          .then((res) => (res.ok ? res.blob() : null))
          .then((blob) => {
            if (blob) {
              entry.blobUrl = URL.createObjectURL(blob);
              return decodeImage(entry.blobUrl);
            }
            return decodeImage(url);
          })
          .catch(() => decodeImage(url))
      : decodeImage(url);
  loaded.set(spriteKey, entry);
  return entry;
}

/** Returns an in-memory blob URL when preloaded, else the canonical asset URL. */
export const getCutInDisplaySrc = (spriteKey) => loaded.get(spriteKey)?.blobUrl || getCutInUrl(spriteKey);

/** Awaits pre-decoding of the cut-in artwork (with a short timeout cap) so the banner never opens blank. */
export function ensureCutInReady(spriteKey, timeoutMs = 280) {
  const entry = startLoad(spriteKey);
  if (!entry) return Promise.resolve(false);
  if (entry.image?.complete && entry.image.naturalWidth > 0) return Promise.resolve(true);
  return Promise.race([
    entry.ready,
    new Promise((resolve) => setTimeout(() => resolve(false), timeoutMs)),
  ]);
}

/** Fetches and pre-decodes the banners and voice clips of these units ahead of their first use. */
export function preloadCutIns(units) {
  const voiceIds = [];
  for (const unit of units) {
    for (const skillId of unit.skills || []) {
      voiceIds.push(`cutin_${skillId}`, `cutin_${skillId}_v2`, `cutin_${skillId}_v3`);
    }
    startLoad(unit.spriteKey);
  }
  voice.preload(voiceIds);
}
