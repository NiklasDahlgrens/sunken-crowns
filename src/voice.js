// Sunken Crowns — Multi-Variant Neural Voice Acting & Non-Repeating Bark System
//
// Combines studio-recorded Gemini TTS .mp3 clips (with mixer music ducking) and a Fisher-Yates shuffle bag
// across 200+ personality-rich character lines so players never hear or see the same reaction back-to-back.

import { mixer } from './audio/mixer.js';
import { settings } from './settings.js';
import { sfx } from './sfx.js';
import { CITY_ARRIVAL_REMARKS, HERO_VOICE_BANKS, SKILL_VOICE_VARIANTS } from './data/voiceBarks.js';

export const VOICE_CLIPS = new Set([
  // 15 Special Ability Cut-In Battle Cries
  'cutin_haribon_dive',
  'cutin_gale_kampilan',
  'cutin_trigger_draw',
  'cutin_concussion_shot',
  'cutin_oath_cleave',
  'cutin_rose_aegis',
  'cutin_sky_jump',
  'cutin_dragon_sweep',
  'cutin_crimson_flare',
  'cutin_frost_bind',
  'cutin_sanctuary_cure',
  'cutin_hallowed_ray',
  'cutin_pilfer_strike',
  'cutin_red_spiral',
  'cutin_radiant_sunder',

  // 16 Illustrated Story Event Cutscene Lines (Prologue + Chapters I–III)
  'cs_prologue_dawn_0',
  'cs_prologue_dawn_1',
  'cs_prologue_dawn_2',
  'cs_prologue_dawn_3',
  'cs_ch1_bridge_0',
  'cs_ch1_bridge_1',
  'cs_ch1_bridge_2',
  'cs_ch1_bridge_3',
  'cs_ch2_watchtower_0',
  'cs_ch2_watchtower_1',
  'cs_ch2_watchtower_2',
  'cs_ch2_watchtower_3',
  'cs_ch3_citadel_0',
  'cs_ch3_citadel_1',
  'cs_ch3_citadel_2',
  'cs_ch3_citadel_3',
]);

class VoicePlayer {
  constructor() {
    this.cache = new Map();
    this.activeAudio = null;
    this.bags = new Map(); // bagKey -> { remaining: number[], lastIndex: number }
    this.lastBarkAt = new Map(); // throttleKey -> timestamp ms
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.stop();
      });
    }
    settings.onChange((key) => {
      if (key === 'muted' && settings.get('muted')) {
        this.stop();
      } else if (key === 'sfxVolume' && this.activeAudio) {
        this.activeAudio.volume = this.computeVolume();
      }
    });
  }

  hasClip(clipId) {
    return VOICE_CLIPS.has(clipId);
  }

  /** Registers extra recorded clip IDs dynamically (e.g. variant MP3s). */
  registerClips(clipIds = []) {
    for (const id of clipIds) VOICE_CLIPS.add(id);
  }

  /**
   * Non-repeating shuffle-bag picker: exhausts every item in `list` before reshuffling,
   * and never repeats the same entry back-to-back across reshuffle boundaries.
   */
  pickFromBag(bagKey, list) {
    if (!Array.isArray(list) || list.length === 0) return null;
    if (list.length === 1) return list[0];
    let bag = this.bags.get(bagKey);
    if (!bag || bag.size !== list.length) {
      bag = { size: list.length, remaining: [], lastIndex: -1 };
      this.bags.set(bagKey, bag);
    }
    if (bag.remaining.length === 0) {
      const indices = Array.from({ length: list.length }, (_, i) => i);
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      // Prevent back-to-back repeat across reshuffle!
      if (indices[indices.length - 1] === bag.lastIndex && indices.length > 1) {
        [indices[0], indices[indices.length - 1]] = [indices[indices.length - 1], indices[0]];
      }
      bag.remaining = indices;
    }
    const idx = bag.remaining.pop();
    bag.lastIndex = idx;
    return list[idx];
  }

  /** Picks a non-repeating combat or exploration bark `{ text, clipId, speaker, spriteKey }` for a hero & category. */
  pickHeroLine(heroId, category) {
    const bank = HERO_VOICE_BANKS[heroId];
    const pool = bank?.[category];
    if (!pool?.length) return null;
    const entry = this.pickFromBag(`hero:${heroId}:${category}`, pool);
    if (!entry) return null;
    const text = typeof entry === 'string' ? entry : entry.text;
    const clipId = typeof entry === 'string' ? `bark_${heroId}_${category}_${pool.indexOf(entry)}` : entry.clipId;
    return {
      heroId,
      speaker: bank.speaker,
      spriteKey: bank.spriteKey,
      text,
      clipId: VOICE_CLIPS.has(clipId) ? clipId : null,
    };
  }

  /**
   * Picks a non-repeating special-ability cut-in `{ text, clipId }`.
   * If multiple recorded MP3 variants exist for this skill, rotates among recorded clips;
   * otherwise rotates cleanly across all 3 written battle cries and plays the matching MP3 when its line comes up.
   */
  pickSkillCutIn(skillId, fallbackText = '') {
    const variants = SKILL_VOICE_VARIANTS[skillId];
    if (!variants?.length) {
      const baseClip = `cutin_${skillId}`;
      return { text: fallbackText, clipId: VOICE_CLIPS.has(baseClip) ? baseClip : null };
    }
    const recorded = variants.filter((v) => VOICE_CLIPS.has(v.clipId));
    // If multiple audio clips are recorded for this skill, rotate between all recorded audio variants!
    // If only 1 audio clip exists so far, alternate cleanly across all 3 lines (and play the recorded MP3 on its line).
    const pool = recorded.length > 1 ? recorded : variants;
    const chosen = this.pickFromBag(`skill:${skillId}`, pool);
    return {
      text: chosen.text,
      clipId: VOICE_CLIPS.has(chosen.clipId) ? chosen.clipId : null,
    };
  }

  /** Picks a non-repeating city arrival remark from one of the currently unlocked heroes. */
  pickCityArrival(cityId, unlockedHeroes = ['tala']) {
    const unlocked = new Set(unlockedHeroes);
    const citySpecific = (CITY_ARRIVAL_REMARKS[cityId] || []).filter((r) => unlocked.has(r.heroId));
    const general = unlockedHeroes
      .filter((id) => HERO_VOICE_BANKS[id]?.cityArrive?.length)
      .map((heroId) => ({ heroId, general: true }));
    const candidates = [...citySpecific, ...general];
    if (candidates.length === 0) return null;
    const pick = this.pickFromBag(`city_arrive:${cityId}`, candidates);
    if (!pick) return null;
    if (pick.general) return this.pickHeroLine(pick.heroId, 'cityArrive');
    const bank = HERO_VOICE_BANKS[pick.heroId];
    return {
      heroId: pick.heroId,
      speaker: bank.speaker,
      spriteKey: bank.spriteKey,
      text: pick.text,
      clipId: null,
    };
  }

  /** Picks a non-repeating reaction from any unlocked hero (favoring a specific hero when passed). */
  pickCompanyReaction(unlockedHeroes = ['tala'], category, preferredHeroId = null) {
    const eligible = unlockedHeroes.filter((id) => HERO_VOICE_BANKS[id]?.[category]?.length);
    if (eligible.length === 0) return null;
    const heroId =
      preferredHeroId && eligible.includes(preferredHeroId)
        ? preferredHeroId
        : this.pickFromBag(`company_speaker:${category}`, eligible);
    return this.pickHeroLine(heroId, category);
  }

  /** Checks whether a throttle key is ready to bark again. */
  canBark(key, cooldownMs = 1800) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const last = this.lastBarkAt.get(key) || -Infinity;
    if (now - last < cooldownMs) return false;
    this.lastBarkAt.set(key, now);
    return true;
  }

  /** Plays a clip if recorded, or falls back to a crisp character-pitched vocalization cadence. */
  speakReaction(reaction, { mood = 'neutral', duckMusic = true } = {}) {
    if (!reaction) return false;
    if (reaction.clipId && this.play(reaction.clipId, { duckMusic })) return true;
    if (reaction.spriteKey) sfx.speak(reaction.spriteKey, mood);
    return false;
  }

  computeVolume(scale = 0.96) {
    const sfxVol = settings.get('sfxVolume');
    return Math.min(1, Math.max(0, sfxVol * scale));
  }

  getAudio(clipId) {
    if (typeof Audio !== 'function') return null;
    let audio = this.cache.get(clipId);
    if (!audio) {
      audio = new Audio(`./assets/voice/${clipId}.mp3`);
      audio.preload = 'auto';
      this.cache.set(clipId, audio);
    }
    return audio;
  }

  preload(clipIds = []) {
    if (typeof Audio !== 'function') return;
    for (const id of clipIds) {
      if (VOICE_CLIPS.has(id)) this.getAudio(id);
    }
  }

  stop() {
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
      } catch {
        // Ignore media state errors during rapid skip.
      }
      this.activeAudio = null;
    }
    mixer.setDuck(false);
  }

  play(clipId, { volume = 0.96, duckMusic = true } = {}) {
    if (settings.get('muted') || settings.get('sfxVolume') <= 0 || !VOICE_CLIPS.has(clipId)) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    this.stop();
    const audio = this.getAudio(clipId);
    if (!audio) return false;

    audio.volume = this.computeVolume(volume);
    audio.currentTime = 0;
    this.activeAudio = audio;
    if (duckMusic) mixer.setDuck(true);

    const cleanup = () => {
      if (this.activeAudio === audio) {
        this.activeAudio = null;
        mixer.setDuck(false);
      }
    };
    audio.onended = cleanup;
    audio.onerror = cleanup;

    try {
      const result = audio.play();
      if (result && typeof result.catch === 'function') {
        result.catch(() => cleanup());
      }
    } catch {
      cleanup();
      return false;
    }
    return true;
  }
}

export const voice = new VoicePlayer();
