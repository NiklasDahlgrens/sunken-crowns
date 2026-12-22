// Adaptive quality: which share of the full resolution the scene is drawn at.

const SCALES = [1, 0.9, 0.8, 0.7, 0.6];
const LOWEST = SCALES.length - 1;
const COMFORTABLE_PIXELS = 3.2e6; // larger pictures start lower and work their way up
const WINDOW = 1.5; // seconds of frames that are judged together
const LONGEST_FRAME = 1; // anything above is a pause, such as a hidden tab
const SLOW = 1 / 45; // average seconds per frame
const SMOOTH = 1 / 49;
const WORTHWHILE = 0.93; // lower steps have to shorten the frames at least this much, otherwise they are undone
const RAISE_PAUSE = { first: 9, longest: 576 }; // seconds of smooth frames before the next higher step is tried
const LOWER_PAUSE = { first: 120, longest: 960 }; // seconds until the next try after lower steps did not help

/**
 * Lowers the resolution in small steps while frames stay slow and raises it again when they stay smooth. A step
 * that did no good is undone and waits twice as long for its next try, so the picture settles.
 */
export class ResolutionGovernor {
  constructor() {
    this.pixels = 0;
    this.reset(0);
  }

  reset(level) {
    this.level = level;
    this.trial = null; // { level, average } ahead of the steps down that are being judged
    this.raisePause = RAISE_PAUSE.first;
    this.lowerPause = LOWER_PAUSE.first;
    this.truce = 0; // seconds left without another try
    this.smoothTime = 0;
    this.slowWindows = 0;
    this.hasRaised = false;
    this.justRaised = false;
    this.startWindow();
  }

  get scale() {
    return SCALES[this.level];
  }

  startWindow() {
    this.elapsed = 0;
    this.frames = 0;
  }

  /** Takes a first guess for a picture of `pixels` at full resolution. Small changes of size keep the scale. */
  begin(pixels) {
    if (Math.abs(pixels / this.pixels - 1) < 0.25) return;
    this.pixels = pixels;
    const fits = SCALES.findIndex((scale) => pixels * scale * scale <= COMFORTABLE_PIXELS);
    this.reset(fits < 0 ? LOWEST : fits);
  }

  /** Counts one drawn frame. Returns true when `scale` has changed. */
  frame(seconds) {
    if (seconds > LONGEST_FRAME) {
      this.startWindow();
      return false;
    }
    this.elapsed += seconds;
    this.frames++;
    if (this.elapsed < WINDOW) return false;

    const { level } = this;
    this.judge(this.elapsed / this.frames);
    this.startWindow();
    return this.level !== level;
  }

  judge(average) {
    this.truce = Math.max(0, this.truce - this.elapsed);
    const isSlow = average > SLOW;
    if (this.trial && isSlow && average > this.trial.average * WORTHWHILE) {
      // No gain so far. Displays that wait for whole frames can need several steps at once.
      if (this.level < LOWEST) this.level++;
      else this.giveUp();
      return;
    }
    this.trial = null;
    if (isSlow) this.judgeSlow(average);
    else this.judgeSteady(average < SMOOTH);
  }

  judgeSlow(average) {
    this.slowWindows++;
    this.smoothTime = 0;
    const isSure = this.slowWindows > 1 || this.justRaised;
    if (!isSure || this.truce > 0 || this.level === LOWEST) return;
    if (this.hasRaised) this.raisePause = Math.min(RAISE_PAUSE.longest, this.raisePause * 2);
    this.justRaised = false;
    this.trial = { level: this.level, average };
    this.level++;
  }

  judgeSteady(isSmooth) {
    this.slowWindows = 0;
    this.justRaised = false;
    this.smoothTime = isSmooth ? this.smoothTime + this.elapsed : 0;
    if (this.smoothTime < this.raisePause || this.level === 0) return;
    this.smoothTime = 0;
    this.hasRaised = true;
    this.justRaised = true;
    this.level--;
  }

  /** Something else is slow, and a softer picture would not make it faster. */
  giveUp() {
    this.level = this.trial.level;
    this.trial = null;
    this.slowWindows = 0;
    this.truce = this.lowerPause;
    this.lowerPause = Math.min(LOWER_PAUSE.longest, this.lowerPause * 2);
  }
}
