import { isWalkable } from '../data/cityLayouts.js';
import { CELL } from './particles.js';
import { groundPoint, uprightPoint } from './perspective.js';
import { windAt } from './wind.js';

// What floats around in a town: petals, leaves, snow, embers, motes of light, fireflies, fog, glitter on the water
// and the sparkles around a crystal.

const random = (from, to) => from + Math.random() * (to - from);
const pick = (list, i) => list[i % list.length];

// `fall`, `carry`: units per second downward and with the wind; `flutter`: how fast it turns over.
const FLYERS = {
  petal: { cell: CELL.petal, colors: [[1, 0.8, 0.86], [1, 0.95, 0.96]], size: 0.5, fall: 1.1, carry: 3.4, sway: 1.3, spin: 1.5, flutter: 2.3 },
  leaf: { cell: CELL.leaf, colors: [[0.85, 0.5, 0.2], [0.76, 0.33, 0.17], [0.92, 0.7, 0.3]], size: 0.85, fall: 1.5, carry: 3, sway: 2.2, spin: 0.9, flutter: 1.9 },
  blossom: { cell: CELL.blossom, colors: [[1, 0.84, 0.87], [1, 0.96, 0.94]], size: 0.72, fall: 0.8, carry: 2.6, sway: 1, spin: 0.7, flutter: 1.1 },
  snow: { cell: CELL.spark, colors: [[1, 1, 1]], size: 0.36, fall: 0.8, carry: 1.3, sway: 0.9, spin: 0, flutter: 0 },
  ember: { cell: CELL.spark, colors: [[1, 0.58, 0.22], [1, 0.78, 0.42]], size: 0.34, fall: -2, carry: 2.2, sway: 1.1, spin: 0, flutter: 0, light: 1 },
};
const CEILING = 17; // units above the ground

/** Things the wind carries across `area`, [left, top, right, bottom] of the ground. */
export class Flyers {
  constructor(stage, { area = [0, 30, 100, 96], kind = 'petal', amount = 24, colors, size = 1 }) {
    const look = FLYERS[kind];
    this.look = look;
    this.size = look.size * size;
    this.group = stage.particles.createGroup(stage.scene, amount, 150);
    const [left, top, right, bottom] = area;
    this.all = Array.from({ length: amount }, (_, i) => {
      this.group.dress(i, look.cell, pick(colors ?? look.colors, i), look.light ?? 0);
      // Each keeps to its own lane, so its depth never changes.
      const lane = random(top, bottom);
      const [from, , z] = groundPoint(left, lane);
      const [to] = groundPoint(right, lane);
      return { from, to, z, x: random(from, to), up: random(0, CEILING), age: random(0, 9), seed: random(0, 6) };
    });
  }

  update(time, dt, strength) {
    const { group, look } = this;
    this.all.forEach((one, i) => {
      const { seed } = one;
      const wind = windAt(strength, one.x, time);
      one.age += dt;
      one.x += (look.carry * wind + Math.sin(time * 0.8 + seed) * look.sway) * dt;
      one.up -= look.fall * (1 + Math.sin(time * 1.9 + seed) * 0.6) * dt;
      if (one.up < 0 || one.up > CEILING || one.x > one.to + 6 || one.x < one.from - 6) {
        one.x = random(one.from, one.to);
        one.up = look.fall > 0 ? random(CEILING * 0.6, CEILING) : 0;
        one.age = 0;
      }
      const alpha = Math.min(0.95, one.age, one.up * 0.8, (CEILING - one.up) * 0.5 + (look.fall > 0 ? 1 : 0));
      const stretch = look.flutter ? 0.35 + 0.65 * Math.abs(Math.cos(time * look.flutter + seed * 3)) : 1;
      group.move(i, one.x, one.up, one.z, alpha, this.size, seed + Math.sin(time * 0.9 + seed) * look.spin, stretch);
    });
    group.commit();
  }
}

const MOTES = {
  mote: { colors: [[1, 0.86, 0.5]], size: 0.55, alpha: 0.7, wander: 2.4, blink: 1.1, pause: 3 },
  firefly: { colors: [[0.86, 1, 0.42], [1, 0.92, 0.45]], size: 0.8, alpha: 1, wander: 4.5, blink: 0.75, pause: 5 },
};

/** Points of light that hang in the air and fade in and out. */
export class Motes {
  constructor(stage, { area = [2, 38, 98, 96], kind = 'mote', amount = 30, colors, size = 1 }) {
    this.look = MOTES[kind];
    this.size = this.look.size * size;
    this.group = stage.particles.createGroup(stage.scene, amount, 150);
    const [left, top, right, bottom] = area;
    this.all = Array.from({ length: amount }, (_, i) => {
      this.group.dress(i, CELL.spark, pick(colors ?? this.look.colors, i), 1);
      const [x, , z] = groundPoint(random(left, right), random(top, bottom));
      return { x, z, up: random(1, 8), seed: random(0, 9) };
    });
  }

  update(time, dt, strength) {
    const { group, look } = this;
    this.all.forEach(({ x, z, up, seed }, i) => {
      const lean = windAt(strength, x, time) * 0.8;
      const across = x + lean + Math.sin(time * 0.17 + seed) * look.wander + Math.sin(time * 0.41 + seed * 2.2) * look.wander * 0.4;
      const height = up + Math.sin(time * 0.37 + seed) * look.wander * 0.4;
      const alpha = (0.5 + 0.5 * Math.sin(time * look.blink + seed * 4)) ** look.pause * look.alpha;
      group.move(i, across, Math.max(0.3, height), z, alpha, this.size);
    });
    group.commit();
  }
}

/** Long wisps of fog that glide over the ground of `area` with the wind. */
export class Fog {
  constructor(stage, { area, amount = 6, size = 20, alpha = 0.3, color = [0.95, 0.96, 1], up = 1, base = area[3] }) {
    this.strength = alpha;
    this.up = up;
    this.group = stage.particles.createGroup(stage.scene, amount, base + 0.3);
    const [left, top, right, bottom] = area;
    this.all = Array.from({ length: amount }, (_, i) => {
      this.group.dress(i, CELL.wisp, color);
      const lane = top + ((bottom - top) * (i + 0.5)) / amount;
      const [from, , z] = groundPoint(left, lane);
      const [to] = groundPoint(right, lane);
      return { from, to, z, start: (i * 0.618) % 1, size: size * random(0.75, 1.25), pace: random(0.8, 1.2), seed: random(0, 6) };
    });
  }

  update(time, dt, strength) {
    this.all.forEach(({ from, to, z, start, size, pace, seed }, i) => {
      const way = (((start + (time * strength * pace) / (to - from)) % 1) + 1) % 1;
      const breath = 0.8 + 0.2 * Math.sin(time * 0.31 + seed);
      const height = this.up + Math.sin(time * 0.23 + seed) * 0.6;
      const alpha = Math.sin(way * Math.PI) * this.strength * breath;
      this.group.move(i, from + (to - from) * way, height, z, alpha, size * (0.9 + way * 0.3), 0, 0.3 * breath);
    });
    this.group.commit();
  }
}

/** Points inside an outline, in space. */
function scatter(shape, count) {
  const water = { ground: [shape], holes: [] };
  const xs = shape.map(([x]) => x);
  const ys = shape.map(([, y]) => y);
  const points = [];
  for (let tries = 0; points.length < count && tries < count * 40; tries++) {
    const x = random(Math.min(...xs), Math.max(...xs));
    const y = random(Math.min(...ys), Math.max(...ys));
    if (isWalkable(water, x, y)) points.push(groundPoint(x, y));
  }
  return points;
}

/** The sun, the moon or lamps that glitter on the water inside `shape`. */
export class Glitter {
  constructor(stage, { shape, amount = 16, color = [1, 0.96, 0.82], size = 1 }) {
    this.points = scatter(shape, amount * 5);
    this.amount = this.points.length ? amount : 0; // an outline can be too thin to hold any
    this.size = size;
    this.group = stage.particles.createGroup(stage.scene, this.amount, 2.4);
    for (let i = 0; i < this.amount; i++) this.group.dress(i, CELL.star, color, 1);
  }

  update(time) {
    const { group, points, amount } = this;
    for (let i = 0; i < amount; i++) {
      const beat = time * (0.45 + (i % 5) * 0.06) + i * 0.618;
      const turn = Math.floor(beat);
      const [x, , z] = points[(i + turn * amount * 2 + turn) % points.length];
      const shine = Math.sin((beat - turn) * Math.PI) ** 3;
      group.move(i, x, 0.1, z, shine * 0.9, (0.8 + (i % 3) * 0.45) * this.size, 0, 0.55);
    }
    group.commit();
  }
}

/** Sparkles that rise around a crystal: `x`, `y` is its middle, `w` and `h` the space they fill, all in percent. */
export class Sparkles {
  constructor(stage, { x, y, base, w = 8, h = 20, amount = 16, color = [0.62, 1, 1], size = 1 }) {
    this.middle = uprightPoint(x, y, base);
    this.wide = uprightPoint(x + w / 2, y, base)[0] - this.middle[0];
    this.high = uprightPoint(x, y - h / 2, base)[1] - this.middle[1];
    this.size = size;
    this.amount = amount;
    this.group = stage.particles.createGroup(stage.scene, amount, base + 0.2);
    for (let i = 0; i < amount; i++) this.group.dress(i, i % 3 ? CELL.spark : CELL.star, color, 1);
  }

  update(time) {
    const { group, middle, wide, high, size } = this;
    for (let i = 0; i < this.amount; i++) {
      const age = (time * (0.07 + (i % 4) * 0.012) + i * 0.618) % 1;
      const turn = i * 2.4 + time * 0.35;
      const twinkle = 0.65 + 0.35 * Math.sin(time * 3.1 + i * 1.9);
      const alpha = Math.sin(age * Math.PI) * twinkle;
      const x = middle[0] + Math.cos(turn) * wide * (0.55 + ((i * 0.37) % 0.45));
      const y = middle[1] + (age * 2 - 1) * high;
      group.move(i, x, y, middle[2] + Math.sin(turn) * wide * 0.5, alpha, (i % 3 ? 0.6 : 1.5) * size);
    }
    group.commit();
  }
}
