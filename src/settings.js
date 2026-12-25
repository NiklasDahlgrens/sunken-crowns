// Player preferences (audio, motion, battle speed). They live in their own localStorage key,
// so changing them never touches the three campaign save slots.

const SETTINGS_KEY = 'sunken_crowns_settings_v1';

export const BATTLE_SPEEDS = [1, 1.5, 2];

const DEFAULTS = {
  muted: false, // master mute: SFX and music
  music: true, // background music & ambience on/off (independent of the master mute)
  sfxVolume: 0.9,
  musicVolume: 0.55,
  battleSpeed: 1,
  screenShake: true,
};

const SANITIZERS = {
  muted: (v) => v === true,
  music: (v) => v !== false,
  sfxVolume: (v) => clamp01(v, DEFAULTS.sfxVolume),
  musicVolume: (v) => clamp01(v, DEFAULTS.musicVolume),
  battleSpeed: (v) => (BATTLE_SPEEDS.includes(v) ? v : DEFAULTS.battleSpeed),
  screenShake: (v) => v !== false,
};

function clamp01(v, fallback) {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
}

class Settings {
  constructor() {
    this.values = { ...DEFAULTS };
    this.listeners = new Set();
    this.load();
  }

  load() {
    let stored = {};
    try {
      stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {};
    } catch {
      // Missing or corrupt preferences fall back to the defaults.
    }
    for (const key of Object.keys(DEFAULTS)) {
      this.values[key] = key in stored ? SANITIZERS[key](stored[key]) : DEFAULTS[key];
    }
  }

  get(key) {
    return this.values[key];
  }

  set(key, value) {
    if (!(key in DEFAULTS)) return;
    const next = SANITIZERS[key](value);
    if (this.values[key] === next) return;
    this.values[key] = next;
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.values));
    } catch {
      // Private mode or a full quota: the preference still applies to this session.
    }
    this.listeners.forEach((fn) => fn(key, next));
  }

  toggle(key) {
    this.set(key, !this.values[key]);
    return this.values[key];
  }

  /** Calls `fn(key, value)` after every change. Returns a function that unsubscribes. */
  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}

export const settings = new Settings();

/** True when the operating system asks for less motion (cached via a single MediaQueryList listener). */
let reducedMotionQuery = null;
let reducedMotionCached = false;
if (typeof matchMedia === 'function') {
  reducedMotionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  reducedMotionCached = reducedMotionQuery.matches;
  const syncReducedMotion = (e) => {
    reducedMotionCached = e.matches;
  };
  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', syncReducedMotion);
  } else if (typeof reducedMotionQuery.addListener === 'function') {
    reducedMotionQuery.addListener(syncReducedMotion);
  }
}

export function prefersReducedMotion() {
  return reducedMotionCached;
}
