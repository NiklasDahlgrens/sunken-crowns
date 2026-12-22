// Battle clock. Every wait and tween in a battle runs on game time fed by the main loop, so battle speed, hit-stop
// and slow motion affect all of them at once. cancelAll() drops them without settling their promises: the async
// flows waiting on them simply end, so nothing from an abandoned battle can act on the next one.

const BACK = 1.70158;

export const EASE = {
  linear: (k) => k,
  in: (k) => k * k,
  out: (k) => 1 - (1 - k) * (1 - k),
  inCubic: (k) => k ** 3,
  outCubic: (k) => 1 - (1 - k) ** 3,
  inOut: (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2),
  outBack: (k) => 1 + (BACK + 1) * (k - 1) ** 3 + BACK * (k - 1) ** 2, // overshoots a little, then settles
};

export class Timeline {
  constructor() {
    this.speed = 1;
    this.freeze = 0;
    this.slowTime = 0;
    this.slowRate = 1;
    this.tasks = new Set();
  }

  /** Advances the clock by real seconds. Returns the game time that passed (0 during hit-stop). */
  update(realDt) {
    const dt = this.toGameTime(realDt * this.speed);
    if (dt <= 0) return 0;
    for (const task of [...this.tasks]) {
      if (!this.tasks.has(task)) continue; // cancelled by an earlier task in this frame
      task.elapsed += dt;
      const k = task.duration > 0 ? Math.min(1, task.elapsed / task.duration) : 1;
      task.onUpdate?.(task.ease(k));
      if (k >= 1) {
        this.tasks.delete(task);
        task.resolve();
      }
    }
    return dt;
  }

  /** Takes hit-stop and slow motion out of a stretch of time. */
  toGameTime(dt) {
    const frozen = Math.min(this.freeze, dt);
    this.freeze -= frozen;
    dt -= frozen;
    const slowed = Math.min(this.slowTime, dt);
    this.slowTime -= slowed;
    return dt - slowed * (1 - this.slowRate);
  }

  /** Resolves after `seconds` of game time. */
  wait(seconds) {
    return this.tween(seconds, null);
  }

  /** Calls `onUpdate(easedProgress)` every frame, ending on exactly 1, then resolves. */
  tween(seconds, onUpdate, ease = EASE.linear) {
    return new Promise((resolve) => {
      this.tasks.add({ elapsed: 0, duration: seconds, onUpdate, ease, resolve });
    });
  }

  /** Freezes all battle motion for a moment to sell a heavy impact. Shorter at higher battle speeds. */
  hitStop(seconds) {
    this.freeze = Math.max(this.freeze, seconds);
  }

  /** Runs everything at `rate` (0..1) of its normal pace for `seconds`. */
  slowMo(rate, seconds) {
    this.slowRate = rate;
    this.slowTime = Math.max(this.slowTime, seconds);
  }

  cancelAll() {
    this.tasks.clear();
    this.freeze = 0;
    this.slowTime = 0;
  }
}
