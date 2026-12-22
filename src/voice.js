// Sunken Crowns — Lightweight Neural Voice Acting Player (Gemini TTS .mp3 Clips + Mixer Ducking)

import { mixer } from './audio/mixer.js';
import { settings } from './settings.js';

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
