// Battle clock. Every wait and tween in a battle runs on game time fed by the main loop, so battle speed and
// hit-stop affect all of them at once. cancelAll() drops them without settling their promises: the async flows
// waiting on them simply end, so nothing from an abandoned battle can act on the next one.

export const EASE = {
  linear: (k) => k,
  in: (k) => k * k,
  out: (k) => 1 - (1 - k) * (1 - k),
  outCubic: (k) => 1 - (1 - k) ** 3,
  inOut: (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2),
};

export class Timeline {
  constructor() {
    this.speed = 1;
    this.freeze = 0;
    this.tasks = new Set();
  }

  /** Advances the clock by real seconds. Returns the game time that passed (0 during hit-stop). */
  update(realDt) {
    if (this.freeze > 0) {
      this.freeze = Math.max(0, this.freeze - realDt);
      return 0;
    }
    const dt = realDt * this.speed;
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

  /** Freezes all battle motion for a moment to sell a heavy impact. */
  hitStop(seconds) {
    this.freeze = Math.max(this.freeze, seconds);
  }

  cancelAll() {
    this.tasks.clear();
    this.freeze = 0;
  }
}
