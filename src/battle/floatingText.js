import { EASE } from './timeline.js';

// Numbers, tags and barks over the units. Each line follows its unit in world space, and a new line pushes older
// ones up while it grows, so two of them never cover each other. The looks come from .dmg-float and .bark-float.

const GAP = 3; // pixels between two lines
const TOP_MARGIN = 6;
const RISE = 30; // pixels a line drifts up during its life
const POP = 0.16; // seconds it takes to grow to full size
const LIFE = { dmg: 1.1, crit: 1.3, levelup: 1.7, bark: 1.6 }; // seconds on screen

const overlaps = (a, b) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 && Math.abs(a.y - b.y) < (a.height + b.height) / 2 + GAP - 0.5;

export class FloatingText {
  constructor(rig, layer) {
    this.rig = rig;
    this.layer = layer;
    this.lines = [];
  }

  /**
   * A number or word with an optional small `tag` above it. `kind` is a CSS modifier (dmg, crit, heal, buff or
   * levelup), `color` replaces its colour, `getAnchor` returns the world position to follow.
   */
  show(getAnchor, text, { tag = '', kind = 'dmg', color = '' } = {}) {
    const el = document.createElement('div');
    el.className = `dmg-float ${kind}`;
    el.style.color = color;
    if (tag) {
      const tagEl = document.createElement('span');
      tagEl.className = 'dmg-tag';
      tagEl.textContent = tag;
      el.append(tagEl);
    }
    const value = document.createElement('span');
    value.textContent = text;
    el.append(value);
    this.add(el, getAnchor, LIFE[kind] || LIFE.dmg, kind === 'crit' ? 0.7 : 0);
  }

  bark(getAnchor, line) {
    const el = document.createElement('div');
    el.className = 'bark-float';
    el.textContent = `“${line}”`;
    this.add(el, getAnchor, LIFE.bark, 0);
  }

  add(el, getAnchor, life, punch) {
    Object.assign(el.style, { left: '0', top: '0', animation: 'none', opacity: '0', whiteSpace: 'nowrap' });
    this.layer.append(el);
    // Defer offsetWidth/offsetHeight reads to update() so AoE bursts batch reads before writes (zero forced reflows).
    this.lines.push({ el, getAnchor, life, punch, age: 0, width: 0, height: 0, measured: false });
  }

  update(dt) {
    if (this.lines.length === 0) return;
    this.lines = this.lines.filter((line) => {
      line.age += dt;
      if (line.age >= line.life) line.el.remove();
      return line.age < line.life;
    });
    // Batch-measure any newly inserted lines before writing transforms/opacity.
    for (let i = 0; i < this.lines.length; i++) {
      const line = this.lines[i];
      if (!line.measured) {
        line.width = line.el.offsetWidth;
        line.height = line.el.offsetHeight;
        line.measured = true;
      }
    }
    const placed = [];
    for (let i = this.lines.length - 1; i >= 0; i--) placed.push(this.place(this.lines[i], placed)); // newest first
  }

  place({ el, getAnchor, life, punch, age, width, height }, placed) {
    const grown = Math.min(1, age / POP);
    const scale = EASE.outBack(grown) * (1 + punch * (1 - Math.min(1, age / 0.3)));
    const point = this.rig.toScreen(getAnchor());
    const box = { width: width * scale, height: height * scale, x: point.x, y: 0 };
    box.y = Math.max(TOP_MARGIN + box.height / 2, point.y - EASE.out(age / life) * RISE - box.height / 2);
    for (let blocker = this.findBlocker(box, placed); blocker; blocker = this.findBlocker(box, placed)) {
      box.y = blocker.y - (blocker.height + box.height) / 2 - GAP;
    }
    const opacity = Math.min(1, grown * 1.6, ((life - age) / life) * 4);
    el.style.opacity = opacity.toFixed(3);
    const place = `translate(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px)`;
    el.style.transform = `${place} translate(-50%, -50%) scale(${scale.toFixed(3)})`;
    return box;
  }

  findBlocker(box, placed) {
    return placed.find((other) => overlaps(box, other));
  }

  clear() {
    this.lines.length = 0;
    this.layer.replaceChildren();
  }
}
