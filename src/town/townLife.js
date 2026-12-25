import { Figure, getPlaceKey, getStops } from '../cityWalkEngine.js';
import { findPath, groundDistance, nearestGround } from '../data/cityLayouts.js';
import { HOME_AT_NIGHT } from '../data/routines.js';
import { prefersReducedMotion } from '../settings.js';
import { sfx } from '../sfx.js';
import { decorate } from '../storyProgress.js';
import { createCanvas } from './fill.js';
import { getPeopleFactor } from './figureModel.js';
import { CELL } from './particles.js';
import { groundPoint } from './perspective.js';

// What goes on in a living town besides the townsfolk and their errands: people at work, children at play, and birds
// that take off when somebody comes too close. A town describes it in its scene, as `life`. Everything is optional.
// Workers and children may have `hours` as in data/routines.js; children are in bed at night, and birds sleep then.
//
// life = {
//   dress,    { personId: spriteKey } somebody of data/townsfolk.js wears another figure of data/spriteCast.js here
//   workers,  [{
//     id, name, spriteKey, x, y,
//     facing,   'left' or 'right' (default)
//     scale,    how tall, next to Tala's 1 (0.94)
//     job,      'hammer'  strikes sparks at `anvil: [x, y]`; made for the sprite 'smith'
//               'wave'    waves when Tala comes near
//               'sweep'   sweeps the ground with the foot of a staff: arcanists, sages and sorceresses
//               'guard'   stands upright, looks left and right, salutes when Tala passes
//               'chat'    talks to the worker whose id is `with`, who needs the job as well; they stand 5 to 7 percent
//                         apart, take turns, and say their `lines` alternately while Tala is close enough to hear
//               'haggle'  the same with more temper
//               'study'   looks up at the sky or an instrument, then takes a note
//               'pray'    bows slowly
//               'rest'    leans back, and looks about now and then (default)
//     call,     said once, when Tala comes near for the first time
//     lines,    [text, ...] muttered now and then while she is near
//     sound,    false: the job makes no noise
//     route,    [[x, y], ...] the worker walks from stop to stop and does the job at each, starting at the first
//     pause,    seconds at each stop (6)
//     pace,     walking speed in percent per second (6.5)
//     load,     { shape: [[x, y], ...], width, at } something carried on the way to every second stop, and set down
//               there: an outline around it on this town's painting (a crate, a basket), its width (30) and the place of
//               its foot (`at`, [52, 64]) in percent of the figure's picture
//   }],
//   children, { spriteKeys: [one or two], names, route: [[x, y], ...], shouts: [text, ...] } they chase each other
//             along the route, and stop to stare at a real eagle
//             People without weapons: 'villager_blue', '_russet', '_slate', '_plum', 'child_red' and 'child_gold' share one
//             figure and suit both ages; 'townsman_green' and 'townsman_wine' are grown-ups. Nobody should have a twin
//   flocks,   [{ x, y, count, spread, kind }] birds on the ground; `kind`: 'sparrow' (default), 'gull', 'crow', 'dove'
// }
//
// Stories send workers and children to other places, bring other people here to work, and change what is said and who picks
// at the ground; see data/stories.js and gather().

const HAMMER_BEAT = 1.25; // seconds per blow
const WALK = 6.5; // percent per second
const NEAR = 15; // percent: close enough to be greeted
const EARSHOT = 21;
const HURRY = 10; // percent per second, of a worker whom a story calls
const CHILD_SPEED = 12.5;
const CHILD_GAP = 5.5;
const CHILD_NAMES = ['Isko', 'Luz'];
const BIRD_FEAR = 7.5;
const BIRD_FLIGHT = 2.3; // seconds
const BIRD_REST = [9, 16];
const BROWN = [CELL.birdSit, CELL.birdUp, CELL.birdDown];
const WHITE = [CELL.whiteSit, CELL.whiteUp, CELL.whiteDown];
const BIRDS = {
  sparrow: { cells: BROWN, tint: [1, 1, 1], size: 1.15 },
  gull: { cells: WHITE, tint: [1, 1, 1], size: 1.5 },
  crow: { cells: WHITE, tint: [0.2, 0.18, 0.24], size: 1.4 },
  dove: { cells: WHITE, tint: [0.86, 0.84, 0.92], size: 1.1 },
};

const random = (from, to) => from + Math.random() * (to - from);
const ease = (t) => t * t * (3 - 2 * t);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Moves a figure along its `path` of points by `distance` percent. */
function advance(figure, distance) {
  const [goal] = figure.path;
  const length = groundDistance(figure.x, figure.y, goal.x, goal.y);
  const share = Math.min(1, distance / Math.max(0.001, length));
  figure.x += (goal.x - figure.x) * share;
  figure.y += (goal.y - figure.y) * share;
  if (share === 1) figure.path.shift();
}

// =========================================================================
// WORK
// =========================================================================
// Every job sets how the worker holds arm, tool (`held`), head (`nod`) and back (`bend`) at this moment. `worker.clock`
// counts the seconds since the job began; `scene` is what TownLife.update() knows: { tala, air, distance, isQuiet }.
const JOBS = {
  /** Up slowly, down fast. He goes on while people talk to him: iron does not wait. */
  hammer(worker, dt, { air, distance }) {
    const before = worker.beat;
    worker.beat = (worker.beat + dt / HAMMER_BEAT) % 1;
    const { beat, plan } = worker;
    const lift = beat < 0.62 ? ease(beat / 0.62) : beat < 0.74 ? 1 - ((beat - 0.62) / 0.12) ** 2 : 0;
    worker.arm = -0.95 - lift * 1.35;
    worker.nod = 0.05 - lift * 0.09;
    if (before >= 0.74 || beat < 0.74) return;
    if (plan.anvil) air.strike(...plan.anvil, 1.7);
    if (distance < NEAR && plan.sound !== false) sfx.anvil();
  },

  wave(worker, dt, { distance, tala, hasCome }) {
    if (distance < NEAR) worker.lookAt(tala.x);
    if (hasCome) {
      worker.effort = 1;
      worker.greetingLeft = 0.38;
    }
    worker.effort = Math.max(0, (worker.effort ?? 0) - dt / 3.4);
    const { effort } = worker;
    const raised = effort > 0 ? ease(Math.min(1, effort * 5, (1 - effort) * 9)) : 0;
    worker.arm = raised * (2.25 + Math.sin(worker.clock * 9) * 0.24);
    worker.nod = raised * -0.04;
  },

  /** A dozen strokes, then a breather on the broomstick. */
  sweep(worker, dt, { air }) {
    const time = worker.clock % 15;
    if (time > 11) {
      worker.held = 0;
      worker.bend = 0.03;
      worker.nod = -0.05 + Math.sin(time * 1.3) * 0.03;
      return;
    }
    const before = Math.sin((worker.clock - dt) * 3.4);
    const stroke = Math.sin(worker.clock * 3.4);
    worker.held = 0.12 + stroke * 0.3;
    worker.bend = 0.07 - stroke * 0.03;
    worker.nod = 0.07;
    if (before < 0.55 && stroke >= 0.55) {
      const side = worker.facing === 'right' ? 1 : -1;
      air.raiseDust(worker.x + side * 0.6, worker.y + 0.3, worker.facing);
    }
  },

  guard(worker, dt, { distance, tala, hasCome }) {
    if (hasCome) worker.salute = 2.2;
    worker.salute = Math.max(0, (worker.salute ?? 0) - dt);
    if (distance < NEAR) worker.lookAt(tala.x);
    else if ((worker.turnIn = (worker.turnIn ?? random(2, 6)) - dt) < 0) {
      worker.turnIn = random(3.5, 8);
      worker.look(worker.facing === 'right' ? 'left' : 'right');
    }
    const raised = ease(Math.min(1, worker.salute * 3, (2.2 - worker.salute) * 5));
    worker.held = raised * -0.16;
    worker.nod = raised * 0.1;
    worker.bend = raised * 0.05;
  },

  chat: (worker, dt, scene) => converse(worker, dt, scene, 1),
  haggle: (worker, dt, scene) => converse(worker, dt, scene, 2),

  study(worker) {
    const time = worker.clock % 11;
    const up = ease(Math.min(1, Math.max(0, time / 1.2, 0)) * Math.min(1, Math.max(0, (7.4 - time) / 0.9)));
    const writing = time > 8 && time < 10.4 ? Math.sin(time * 13) * 0.5 + 0.5 : 0;
    worker.nod = up * -0.15 + (1 - up) * 0.08 + writing * 0.02;
    worker.bend = up * -0.04 + (1 - up) * 0.03;
    worker.arm = -(1 - up) * 0.25 - writing * 0.12;
  },

  pray(worker) {
    const depth = 0.5 - 0.5 * Math.cos(worker.clock * 0.8);
    worker.nod = 0.1 + ease(depth) * 0.1;
    worker.bend = 0.03 + ease(depth) * 0.1;
  },

  rest(worker, dt, { distance, tala }) {
    worker.bend = -0.05 + Math.sin(worker.clock * 0.7) * 0.012;
    worker.nod = Math.sin(worker.clock * 0.43) > 0.6 ? -0.07 : 0.03;
    if (distance < NEAR) worker.lookAt(tala.x);
  },
};

/** Two people who take turns. Who comes first in the scene keeps the time for both. */
function converse(worker, dt, scene, temper) {
  const { friend, distance, isQuiet } = scene;
  if (!friend) return JOBS.rest(worker, dt, scene);
  worker.lookAt(friend.x);
  if (worker.leads) {
    worker.turnIn = (worker.turnIn ?? 1) - dt;
    if (worker.turnIn < 0 && !worker.speech && !friend.speech) {
      const turn = (worker.turn ?? -1) + 1;
      const count = Math.max(worker.lines.length, friend.lines.length) * 2;
      worker.turn = count > 0 ? turn % count : turn % 2;
      const speaker = worker.turn % 2 === 0 ? worker : friend;
      const line = speaker.lines[Math.floor(worker.turn / 2)];
      worker.turnIn = random(2.4, 4) + (worker.turn === count - 1 ? 9 : 0);
      if (temper > 1) speaker.greetingLeft = 0.38;
      if (line && isQuiet && distance < EARSHOT) speaker.say(line);
    }
  }
  const lead = worker.leads ? worker : friend;
  const isSpeaking = (lead.turn ?? 0) % 2 === (worker.leads ? 0 : 1);
  const { clock } = worker;
  worker.bend = (isSpeaking ? 0.045 : 0.01) * temper;
  worker.nod = isSpeaking ? Math.sin(clock * 5.2) * 0.035 * temper : Math.max(0, Math.sin(clock * 2.1)) ** 6 * 0.12;
  worker.arm = isSpeaking ? -(0.45 + Math.sin(clock * 3.1) * 0.22) * temper : 0;
  worker.held = isSpeaking && temper > 1 ? Math.sin(clock * 7) * 0.05 : 0;
}

/** Someone with a job, at one place or on a beat between several. */
class Worker extends Figure {
  constructor(plan, layout) {
    const [start] = getStops(plan);
    const { x, y } = nearestGround(layout, start.x, start.y);
    super(plan.spriteKey, x, y, { id: plan.id, name: plan.name, facing: plan.facing, scale: plan.scale ?? 0.94 });
    Object.assign(this, { kind: 'worker', layout, clock: random(0, 9), beat: 0, path: [], muttersIn: random(3, 8), talkLeft: 0 });
    this.take(plan);
  }

  /** Begins with other work. */
  take(plan) {
    Object.assign(this, { work: JOBS[plan.job] ?? JOBS.rest, stops: getStops(plan), stop: 0, stayLeft: plan.pause ?? 6, isLoaded: false });
    this.placeKey = getPlaceKey(plan);
    this.learn(plan);
  }

  /** The same work, but perhaps other words. */
  learn(plan) {
    if (this.plan?.call !== plan.call) this.hasCalled = false;
    this.plan = plan;
    this.lines = plan.storyLines ?? plan.lines ?? [];
    this.data = { id: plan.id, name: plan.name, role: plan.role ?? '', lines: this.lines, spriteKey: plan.spriteKey };
  }

  /** A story calls: over to the new place first. */
  moveTo(plan) {
    this.take(plan);
    this.path = findPath(this.layout, this, this.stops[0]);
    this.isHurrying = true;
  }

  /** In the middle of a scene: over to the others. */
  comeTo({ x, y }) {
    this.path = findPath(this.layout, this, { x, y });
    this.isHurrying = true;
  }

  attend() {
    this.attends = true;
    if (!this.isHurrying) this.path = [];
  }

  /** Whoever is spoken to puts his work aside. A smith does not: iron does not wait. */
  get isListening() {
    if (this.attends) return !this.isHurrying;
    return this.isAwaited || (this.talkLeft > 0 && this.work !== JOBS.hammer);
  }

  update(dt, scene) {
    const { tala, isQuiet, people } = scene;
    const [fromX, fromY] = [this.x, this.y];
    const distance = groundDistance(this.x, this.y, tala.x, tala.y);
    const isNear = distance < NEAR;
    const hasCome = isNear && !this.wasNear;
    this.wasNear = distance < NEAR + 4 && (isNear || this.wasNear);
    if (hasCome && this.plan.call && !this.hasCalled) {
      this.say(this.plan.call);
      this.hasCalled = true;
    }
    Object.assign(this, { arm: 0, held: 0, nod: 0, bend: 0 });
    this.talkLeft -= dt;
    if (this.isListening) {
      if (!this.attends) this.lookAt(tala.x);
    } else if (this.path.length > 0) {
      const pace = this.isHurrying ? HURRY : (this.plan.pace ?? WALK);
      advance(this, pace * getPeopleFactor(people, this.y) * dt);
      if (this.path.length === 0) this.arrive();
    } else if (!scene.isCalm) {
      this.clock += dt;
      this.work(this, dt, { ...scene, distance, hasCome });
      this.stayLeft -= dt;
      if (this.stops.length > 1 && this.stayLeft < 0 && !this.speech) this.leave();
    }
    if (!this.plan.with && !this.attends) this.mutter(dt, distance, isQuiet);
    this.animate(dt, this.x - fromX, this.y - fromY);
  }

  leave() {
    this.stop = (this.stop + 1) % this.stops.length;
    this.path = findPath(this.layout, this, this.stops[this.stop]);
    this.stayLeft = this.stops[this.stop].wait ?? this.plan.pause ?? 6;
    this.isLoaded = this.stop % 2 === 1;
  }

  arrive() {
    this.clock = 0;
    this.isHurrying = false;
    if (this.stop === 0 && this.plan.facing) this.look(this.plan.facing);
  }

  mutter(dt, distance, isQuiet) {
    if (this.lines.length === 0 || distance > NEAR) return;
    this.muttersIn -= dt;
    if (this.muttersIn > 0 || !isQuiet) return;
    this.muttersIn = random(12, 22);
    this.nextLine = ((this.nextLine ?? -1) + 1) % this.lines.length;
    this.say(this.lines[this.nextLine]);
  }
}

// =========================================================================
// PLAY
// =========================================================================
/** True if a way leads through a part of the ground. */
function isCrossing(path, isInside) {
  return path.slice(1).some((to, i) => [0.2, 0.4, 0.6, 0.8, 1].some((t) =>
    isInside({ x: path[i].x + (to.x - path[i].x) * t, y: path[i].y + (to.y - path[i].y) * t })));
}

/** The part of the ground where somebody of a child's size would cover those who talk at these places: (x, y) => boolean. */
function getStageOf(talk) {
  const [xs, ys] = [talk.map(({ x }) => x), talk.map(({ y }) => y)];
  const [left, right, top, bottom] = [Math.min(...xs) - 5, Math.max(...xs) + 5, Math.min(...ys) - 2, Math.max(...ys) + 9];
  return ({ x, y }) => x > left && x < right && y > top && y < bottom;
}

/** A child that runs along a loop, after a friend if there is one, and stops to stare at a real eagle. */
class Child extends Figure {
  constructor(plan, order, layout) {
    const [x, y] = plan.route[0];
    const name = (plan.names ?? CHILD_NAMES)[order];
    super(plan.spriteKeys[order], x, y, { id: `child_${order}`, name, scale: order === 0 ? 0.6 : 0.64 });
    Object.assign(this, { order, layout, route: plan.route, stop: 0, path: [], stare: 0, courage: random(3, 7), talk: null, listenLeft: 0 });
    Object.assign(this, { kind: 'worker', isChild: true, talkLeft: 0, post: null, lines: plan.shouts ?? [] });
    this.data = { id: this.id, name, role: '', lines: this.lines, spriteKey: this.spriteKey };
  }

  /** `post`: { x, y, facing }, where a story wants the child to stay, or null for playing. */
  sendTo(post) {
    if (post?.x === this.post?.x && post?.y === this.post?.y) return;
    this.post = post;
    this.path = post ? findPath(this.layout, this, post) : [];
  }

  attend() {
    this.attends = true;
    if (!this.post) this.path = [];
  }

  /** At its post, or on the way there; true as long as that is all it does. */
  stayAtPost(dt, people) {
    if (!this.post) return false;
    if (this.path.length > 0) advance(this, CHILD_SPEED * getPeopleFactor(people, this.y) * dt);
    else if (!this.attends && this.post.facing) this.look(this.post.facing);
    return true;
  }

  update(dt, { tala, people, isCalm, talk }, friend) {
    const [fromX, fromY] = [this.x, this.y];
    const distance = groundDistance(this.x, this.y, tala.x, tala.y);
    this.courage -= dt;
    this.talkLeft -= dt;
    if (this.isAwaited || (this.talkLeft > 0 && !this.attends)) this.lookAt(tala.x);
    else if (this.stayAtPost(dt, people) || this.attends) this.stare = 0;
    else if (this.stare > 0) {
      this.stare -= dt;
      this.lookAt(tala.x);
      if (this.stare <= 0) this.courage = random(14, 24);
    } else if (distance < 8 && this.courage <= 0) {
      this.stare = random(2.4, 3.4);
      this.greetingLeft = 0.38;
    } else if (!isCalm) {
      this.keepClearOf(talk);
      this.listenLeft -= dt;
      if (this.listenLeft > 0) this.lookAt(tala.x);
      else this.run(CHILD_SPEED * getPeopleFactor(people, this.y) * this.getHurry(friend) * dt);
    }
    this.animate(dt, this.x - fromX, this.y - fromY);
  }

  /** The second child runs a little faster while behind, so the chase never ends. */
  getHurry(friend) {
    if (!friend) return 0.85;
    const gap = groundDistance(this.x, this.y, friend.x, friend.y);
    if (this.order === 0) return gap > CHILD_GAP * 2.4 ? 0.45 : 1;
    return gap > CHILD_GAP ? 1.12 : 0.82;
  }

  /** While Tala talks to somebody nobody plays tag in front of them. `talk` are the places of all who talk, or null. */
  keepClearOf(talk) {
    if (talk === this.talk) return;
    this.talk = talk;
    this.path = [];
    this.listenLeft = 0;
  }

  run(distance) {
    if (this.path.length === 0 && !this.findWay()) this.listenLeft = 1.5; // no room to run: stand still and listen
    if (this.path.length > 0) advance(this, distance);
  }

  /** The way to the next place of the loop, or to the next one that does not lead through the middle of a conversation. */
  findWay() {
    const isOnStage = this.talk ? getStageOf(this.talk) : () => false;
    const isLeaving = isOnStage(this);
    for (let i = 1; i <= this.route.length; i++) {
      const stop = (this.stop + i) % this.route.length;
      const [x, y] = this.route[stop];
      if (isOnStage({ x, y })) continue;
      const path = findPath(this.layout, this, { x, y });
      if (this.talk && !isLeaving && isCrossing([this, ...path], isOnStage)) continue;
      Object.assign(this, { stop, path });
      return true;
    }
    return false;
  }
}

/** Birds that pick at the ground, fly off together and come back when it is quiet. */
class Flock {
  constructor({ x, y, count = 4, spread = 2.8, kind }, layout, stage, people) {
    Object.assign(this, { x, y, look: BIRDS[kind] ?? BIRDS.sparrow, factor: getPeopleFactor(people, y) });
    this.group = stage.particles.createGroup(stage.scene, count, y);
    this.state = 'sitting';
    this.clock = 0;
    this.birds = Array.from({ length: count }, (_, i) => {
      const angle = i * 2.4;
      const reach = Math.sqrt((i + 0.4) / count) * spread;
      const spot = nearestGround(layout, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach * 0.8);
      this.group.dress(i, this.look.cells[0], this.look.tint, 0);
      return {
        home: groundPoint(spot.x, spot.y), delay: random(0, 0.32), side: random(0.7, 1.3), hop: random(0, 6),
        size: this.look.size * this.factor * random(0.88, 1.1), flip: Math.random() < 0.5 ? -1 : 1,
      };
    });
  }

  update(dt, walkers) {
    this.clock += dt;
    const { x, y } = this;
    const isDisturbed = walkers.some((w) => groundDistance(x, y, w.x, w.y) < BIRD_FEAR);
    if (this.state === 'sitting' && isDisturbed) this.enter('leaving');
    else if (this.state === 'leaving' && this.clock > BIRD_FLIGHT + 0.4) this.enter('away');
    else if (this.state === 'away' && this.clock > this.rest && !isDisturbed) this.enter('returning');
    else if (this.state === 'returning' && this.clock > BIRD_FLIGHT + 0.4) this.enter('sitting');
    this.birds.forEach((bird, i) => this.drawBird(bird, i));
    this.group.commit();
  }

  enter(state) {
    this.state = state;
    this.clock = 0;
    this.rest = random(...BIRD_REST);
    this.group.points.renderOrder = state === 'sitting' ? this.y : 140;
    if (state === 'leaving') sfx.wings();
  }

  drawBird({ home, delay, side, hop, size, flip }, i) {
    const { clock, state, group, look: { cells: [sit, up, down] } } = this;
    if (state === 'away') return group.hide(i);
    if (state === 'sitting') {
      const beat = (clock * 0.55 + hop) % 3;
      const jump = beat < 0.3 ? Math.sin((beat / 0.3) * Math.PI) * 0.3 * size : 0;
      const peck = beat > 1.4 && beat < 2.2 ? Math.abs(Math.sin(beat * 12)) * 0.5 : 0;
      group.shape.setW(i, sit);
      return group.move(i, home[0], 0.34 * size + jump, home[2], 1, flip * size, -peck);
    }
    const passed = Math.min(1, Math.max(0, (clock - delay) / BIRD_FLIGHT));
    const t = state === 'leaving' ? passed : 1 - passed;
    const away = t * t;
    const wing = t < 0.02 ? sit : Math.floor((clock + delay * 3) * 15) % 2 === 0 ? up : down;
    const alpha = Math.min(1, (1 - t) * 5);
    group.shape.setW(i, wing);
    return group.move(
      i,
      home[0] + away * 34 * side,
      0.5 + t * 11 + away * 17 * side,
      home[2] - away * 22,
      alpha,
      (state === 'leaving' ? 1.12 : -1.12) * size,
      state === 'leaving' ? 0.25 : -0.25
    );
  }
}

// =========================================================================
// THE TOWN
// =========================================================================
const loadCutCache = new Map();

/** Cuts what somebody carries out of the town's painting (cached across visits). */
function cutLoad(file, { shape, width = 30, at = [52, 64] }) {
  const key = `${file}:${width}:${at.join(',')}:${shape[0]?.join(',')}`;
  if (loadCutCache.has(key)) return loadCutCache.get(key);
  const promise = (async () => {
    const painting = new Image();
    painting.src = file;
    await painting.decode();
    const [w, h] = [painting.naturalWidth / 100, painting.naturalHeight / 100];
    const xs = shape.map(([x]) => x * w);
    const ys = shape.map(([, y]) => y * h);
    const [left, top] = [Math.min(...xs), Math.min(...ys)];
    const picture = createCanvas((Math.max(...xs) - left) * 2, (Math.max(...ys) - top) * 2);
    const ctx = picture.getContext('2d');
    ctx.scale(2, 2);
    ctx.beginPath();
    shape.forEach((_, i) => ctx.lineTo(xs[i] - left, ys[i] - top));
    ctx.clip();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(painting, -left, -top);
    return { picture, width, at };
  })().catch((err) => {
    loadCutCache.delete(key);
    throw err;
  });
  loadCutCache.set(key, promise);
  return promise;
}

export class TownLife {
  /** `people` is the scene's size curve, see getPeopleFactor(). */
  constructor(plan = {}, layout, people = null) {
    const { workers = [], children, flocks = [] } = plan;
    Object.assign(this, { layout, people, flockPlans: flocks, workerPlans: workers, childrenPlan: children });
    this.helpers = []; // people of spots whom a story has given something to do: the town talks to them as before
    this.shouts = children?.shouts ?? [];
    this.workers = [];
    this.children = [];
    this.shoutIn = 5;
    this.flocks = [];
  }

  /**
   * Who works and plays now. `findPlace(plan)` says what somebody does at this hour and in the stories, or null; `guests` are
   * plans of people who only work here because of a story, and `changes` what stories have changed in this scene, see
   * getChanges(). Whoever does the same as before simply goes on; somebody with another place walks there, unless the hour
   * `isNew`.
   */
  gather({ findPlace, guests, changes, isNew }) {
    const known = new Map(this.workers.map((worker) => [worker.id, worker]));
    const plans = [...this.workerPlans.map(findPlace).filter(Boolean), ...guests];
    this.workers = plans.map((plan) => this.employ(this.findLoad(plan), known.get(plan.id), isNew));
    this.gatherChildren(findPlace);
    this.shouts = decorate(this.childrenPlan?.shouts, 'shouts', changes);
    for (const child of this.children) Object.assign(child, { lines: child.post ? [] : this.shouts }); // no game, no shouts
    this.gatherFlocks(decorate(this.flockPlans, 'flocks', changes));
  }

  employ(plan, worker, isNew) {
    if (!worker || worker.spriteKey !== plan.spriteKey) return new Worker(plan, this.layout);
    if (worker.placeKey === getPlaceKey(plan)) worker.learn(plan);
    else if (isNew) return new Worker(plan, this.layout);
    else worker.moveTo(plan);
    return worker;
  }

  /** `load` may be the id of the worker who usually carries it. */
  findLoad(plan) {
    return typeof plan.load === 'string' ? { ...plan, load: this.workerPlans.find(({ id }) => id === plan.load)?.load } : plan;
  }

  /** Somebody of a spot with something to do. He stays who he is for the town, with his table, his shop or his errand. */
  hire(spot) {
    return new Worker(this.findLoad(spot), this.layout);
  }

  /** Whoever talks to somebody finds him, and whoever carries something gets it. */
  introduce(helpers) {
    this.helpers = helpers;
    const everybody = [...this.workers, ...helpers];
    everybody.forEach((worker, i) => {
      const { plan } = worker;
      worker.friend = everybody.find(({ id }) => id === plan.with);
      worker.leads = plan.leads ?? (!worker.friend?.plan.leads && everybody.indexOf(worker.friend) > i);
      if (!plan.load) worker.load = null;
      else if (!worker.load) cutLoad(this.layout.image, plan.load).then((load) => (worker.load = load), () => {});
    });
  }

  gatherChildren(findPlace) {
    const { childrenPlan: play, layout } = this;
    const isPlaying = this.children.length > 0;
    const known = new Map(this.children.map((child) => [child.id, child]));
    this.children = (play?.spriteKeys ?? []).slice(0, 2).flatMap((_, i) => {
      const id = `child_${i}`;
      const place = findPlace({ id, hours: play.hours ?? HOME_AT_NIGHT });
      if (!place) return [];
      const child = known.get(id) ?? new Child(play, i, layout);
      child.sendTo(place.x === undefined ? null : place);
      return [child];
    });
    if (!isPlaying && !this.children[0]?.post) this.children[0]?.run(CHILD_GAP * 1.5);
  }

  get figures() {
    return [...this.workers, ...this.children];
  }

  /** Birds and sparks are drawn by the stage, which arrives after the painting has loaded. */
  settle(stage) {
    this.stage = stage;
    this.gatherFlocks(this.wantedFlocks);
  }

  gatherFlocks(plans) {
    this.wantedFlocks = plans;
    if (!this.stage) return;
    const known = (this.knownFlocks ??= new Map());
    for (const plan of plans) if (!known.has(plan)) known.set(plan, new Flock(plan, this.layout, this.stage, this.people));
    this.flocks = plans.map((plan) => known.get(plan));
    for (const flock of known.values()) if (!this.flocks.includes(flock)) flock.group.setLevel(0);
  }

  /** `birds`: 0..1, how many of them are awake. `talk`: where everybody stands who has a conversation with Tala, or null. */
  update(dt, tala, companions, air, isQuiet, birds, talk = null) {
    const scene = { tala, air, isQuiet, talk, people: this.people, isCalm: prefersReducedMotion() };
    for (const worker of [...this.workers, ...this.helpers]) worker.update(dt, { ...scene, friend: worker.friend });
    for (const child of this.children) child.update(dt, scene, this.children.find((other) => other !== child));
    const walkers = [tala, ...companions, ...this.children];
    for (const flock of this.flocks) {
      flock.group.setLevel(birds);
      if (birds > 0) flock.update(dt, walkers);
    }
    const { shouts } = this;
    this.shoutIn -= dt;
    if (this.shoutIn > 0 || !isQuiet || shouts.length === 0) return;
    this.shoutIn = random(9, 16);
    this.children.find((c) => !c.post && groundDistance(c.x, c.y, tala.x, tala.y) < 24)?.say(pick(shouts));
  }
}
