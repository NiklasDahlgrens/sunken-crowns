import { WORLD_SHOPS } from '../data/worldData.js';
import { CityWalkEngine, Figure, Trail, getPathArrow } from '../cityWalkEngine.js';
import { findPath, groundDistance, isWalkable, nearestDoorstep, nearestGround } from '../data/cityLayouts.js';
import { getRig } from '../data/figureRigs.js';
import { atHour } from '../data/routines.js';
import { CAST } from '../data/spriteCast.js';
import { TOWN_SCENES } from '../data/townScenes.js';
import { prefersReducedMotion } from '../settings.js';
import { sfx } from '../sfx.js';
import { Passage, findWay, getDelay, goAlong } from './comings.js';
import { DepthOrder } from './depthOrder.js';
import { FigureModel, Puppet, getPeopleFactor } from './figureModel.js';
import { Glimpse } from './glimpse.js';
import { getHoursBetween, getHoursOf, getLight, gradePicture } from './hourLight.js';
import { lampAt } from './lamplight.js';
import { LampRound, isRound } from './lampRound.js';
import { loadCut } from './layers.js';
import { UP, groundPoint, toPainting } from './perspective.js';
import { PolishedFloor } from './polishedFloor.js';
import { Shallows } from './shallows.js';
import { TownAir } from './townAir.js';
import { TownCamera, fitView, frameOf } from './townCamera.js';
import { TownLife } from './townLife.js';
import { TownOverlay } from './townOverlay.js';
import { TownStage } from './townStage.js';

// A living town. Walking, paths, companions, chats and errands are those of CityWalkEngine; this class shows them in
// depth, with figures that really walk, and directs the camera for conversations and doors.

export const PEOPLE_SIZE = 5.4; // the height of a figure's picture, in units of space
const PACE = { walk: 14.5, click: 16, sprint: 22.5 };
const GAPS = [8.5, 16]; // between Tala and her companions, in percent
const CHEST = 2.6; // units above the ground: where lamps are measured for people
const LABEL_REACH = 13; // names appear from this close
const DOOR_REACH = 20;
const TALK_DISTANCE = 6.4;
const TALK_ZOOM = [1, 1.75];
const DOOR_SECONDS = 0.75;
const OUTWARD = { '←': [-5, 0], '→': [5, 0], '↑': [0, -2.5], '↓': [0, 4] }; // the last steps along a path, in percent
const LAST_FIGURE = 2.5; // seconds; whoever is not drawn by then may appear later
const HOUR_SECONDS = 3.2; // for one hour of the day to turn into the next
const COVER_WIDTH = 800; // pixels of the painting that covers the stage at another hour than its own
const RUN = 12; // percent per second, of children who are called in
const REGULAR = 6; // and of quest givers on the way to another place
const POINTER_REST = 2.5; // seconds without a mouse movement until the wide view hides the controls again

const GOLD = [1, 0.85, 0.45];
const TEAL = [0.45, 0.95, 0.88];

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const approach = (from, to, rate) => from + (to - from) * rate;

/** Splits what somebody says into beats of one or two sentences, without the quotation marks. */
export function splitLine(text) {
  const sentences = text.replace(/[“”]/g, '').match(/[^.!?…]+(?:[.!?…]+|$)\s*/g) || [text];
  const beats = [];
  for (const sentence of sentences) {
    const last = beats.at(-1);
    if (last && (last + sentence).length < 74) beats[beats.length - 1] = last + sentence;
    else beats.push(sentence);
  }
  return beats.map((beat) => beat.trim()).filter(Boolean);
}

/** The face that goes with a line. */
export function getMood(line) {
  if (/\?!|!\?|what\?/i.test(line)) return 'surprised';
  if (/imperial|empire|lancer|march|hold the|fight|anchor hums/i.test(line)) return 'fierce';
  if (/\?|…|maybe|remember|by the way/i.test(line)) return 'thoughtful';
  if (line.includes('!')) return 'happy';
  return 'neutral';
}

export class TownEngine extends CityWalkEngine {
  // CityWalkEngine calls refresh() and resize() while it is being constructed, so all state is set up here.
  openContext(canvas) {
    this.plan = TOWN_SCENES[canvas.dataset.city];
    this.overlay = new TownOverlay(canvas.parentElement, {
      onPickPin: (targetId) => {
        if (this.paused || this.isHeld()) return;
        const found = this.targets.find((t) => t.id === targetId);
        if (found) {
          this.camera.wake();
          this.approach(found);
        }
      },
      onUse: () => {
        if (this.paused || this.isHeld() || !this.near) return;
        this.camera.wake();
        this.interact(this.near);
      },
    });
    loadCut(canvas.dataset.city).then((cut) => {
      if (this.isDestroyed) return;
      this.cut = cut;
      this.resize();
    }, (err) => {
      console.warn('Town cut load failed, falling back to 2D:', err);
      if (!this.isDestroyed) this.onFallback?.();
    });
    this.models = new Map(); // sprite image -> FigureModel
    this.puppets = new Map(); // Figure -> Puppet
    this.secrets = [];
    this.hoverKey = '';
    this.lastDpr = window.devicePixelRatio;
    this.scripted = null; // { kind: 'talk' | 'door', target, ... } while the camera has something to show
    this.camera = new TownCamera(this.plan.camera);
    this.depth = new DepthOrder(this.plan.things);
    this.passages = []; // whoever is on the way in or out because the hour changed, see comings.js
    this.moving = []; // quest givers and card players on the way to where they stand at this hour
    this.lampRound = null; // the lamplighter's evening, see lampRound.js
    canvas.classList.add('living-town');
    return null;
  }

  get life() {
    this.townLife ??= new TownLife(this.plan.life, this.layout, this.plan.people, () => this.getStanding());
    return this.townLife;
  }

  bindEvents() {
    super.bindEvents();
    const { signal } = this.listeners;
    // Whatever the player does ends the wide view, also a click on a button.
    for (const input of ['keydown', 'pointerdown', 'wheel']) {
      window.addEventListener(input, () => this.camera.wake(), { capture: true, passive: true, signal });
    }
    window.addEventListener('pointermove', () => (this.pointerRest = 0), { passive: true, signal });
    this.enterTown();
  }

  /** The first sight of a town or an area is the whole of it, with its name; coming back on the same visit is not. */
  enterTown() {
    const { memory, camera, overlay } = this;
    const { travelCount } = this.game.campaign.world;
    if (memory.journey !== travelCount) memory.seen.clear();
    memory.journey = travelCount;
    if (!this.city.isInterior && !memory.seen.has(this.city.id)) camera.arrive();
    memory.seen.add(this.city.id);
    this.pointerRest = Infinity;
    const { clientWidth: width, clientHeight: height } = this.canvas.parentElement;
    camera.view = fitView(Math.max(1, width), Math.max(1, height));
    this.moveCamera(1);
    this.coverStage(frameOf(camera.shot, camera.view));
    overlay.setSilent(camera.isWide);
  }

  /** Until everybody stands on the stage its painting hides it, in the light of the hour. */
  coverStage(frame) {
    const { overlay, layout, city, plan, hour } = this;
    if (hour === getHoursOf(city.id).painted) {
      overlay.showPainting(layout.image, frame);
      return;
    }
    overlay.showPainting(null, frame);
    const painting = new Image(); // the layers do not need the whole painting, so nobody has loaded it yet
    painting.src = layout.image;
    painting.decode().then(() => {
      if (!this.isComplete) overlay.showPainting(gradePicture(painting, getLight(city.id, plan.evening, hour), COVER_WIDTH), frame);
    }, () => {});
  }

  destroy() {
    super.destroy();
    this.glimpse?.dispose();
    this.glimpse = null;
    this.overlay.remove();
    for (const puppet of this.puppets.values()) puppet.dispose();
    for (const model of this.models.values()) model.dispose();
    this.puppets.clear();
    this.models.clear();
    this.stage?.dispose();
    this.stage = null;
  }

  pause(opts) {
    super.pause(opts);
    this.camera.wake();
    this.overlay.hideTitle();
    this.overlay.setSilent(false);
    this.overlay.clear();
  }

  resume() {
    super.resume();
    if (this.isDestroyed || !this.scripted) return;
    if (this.scripted.kind === 'door') {
      this.player.x = this.scripted.target.door.x;
      this.player.y = this.scripted.target.door.y;
      this.player.shownAs = 0;
      if (this.stage) this.stage.indoors = 0;
      sfx.footstep();
    }
    this.endScene();
  }

  endScene() {
    if (this.scripted?.kind === 'talk' && this.scripted.trail?.points?.[0]) {
      const start = this.scripted.trail.points[0];
      if (groundDistance(this.player.x, this.player.y, start.x, start.y) < 3) this.trail = this.scripted.trail;
    }
    this.scripted = null;
  }

  /** People stand still while they listen, while Tala walks through a door, or while the 3D stage is loading. */
  isHeld() {
    return super.isHeld() || !!this.scripted || !this.stage;
  }

  refresh() {
    for (const person of this.people) person.spriteKey = this.plan.life?.dress?.[person.id] ?? person.data.spriteKey;
    for (const { figure } of this.moving) figure.kind = 'npc';
    super.refresh();
    this.pace = PACE;
    this.placeRegulars();
    this.actors.push(...this.life.figures, ...this.passages.map(({ figure }) => figure));
    this.secrets = this.targets.filter((t) => t.kind === 'secret');
    this.game.spriteBank?.ensureReady?.(this.actors.map((a) => a.spriteKey).filter(Boolean));
    this.dropPuppets();
  }

  /** Forgets the puppets of everybody who is not here any more. */
  dropPuppets() {
    for (const [figure, puppet] of this.puppets) {
      if (this.actors.includes(figure)) continue;
      puppet.dispose();
      this.puppets.delete(figure);
    }
  }

  // =========================================================================
  // THE HOUR
  // =========================================================================
  /** The light wanders over the whole town while people go home, come out, or walk to where they are at that hour. */
  changeHour(hour) {
    const before = this.hour;
    const isWatched = Boolean(before && this.stage) && !prefersReducedMotion();
    this.isHourWatched = isWatched;
    if (isWatched) this.sendPeople(hour);
    else {
      super.changeHour(hour);
      this.life.gather(hour);
      this.passages = [];
    }
    this.stage?.daylight.turnTo(hour, isWatched ? HOUR_SECONDS : 0);
    if (isWatched) this.camera.watch(getHoursBetween(before, hour).length * HOUR_SECONDS + 2);
    if (this.stage) this.startLampRound(isWatched);
  }

  /** Everybody goes where they are at an hour, on foot. Whoever is on the way in or out just then may turn back. */
  sendPeople(hour) {
    const { layout, life } = this;
    const onTheWay = this.passages.filter(({ isLeaving, way }) => isLeaving || way).map(({ figure }) => figure);
    const seen = [...this.people, ...life.figures, ...onTheWay];
    const around = new Map(seen.map((figure) => [figure.id, figure]));
    const wereOut = this.people;
    super.changeHour(hour);
    const newcomers = [];
    this.people = this.people.map((person, i) => {
      const figure = around.get(person.id);
      if (wereOut.includes(person)) return person;
      if (figure) return Object.assign(figure, { data: person.data, stop: -1, path: [], waitLeft: getDelay(i) });
      newcomers.push(person);
      return null;
    }).filter(Boolean);
    newcomers.push(...life.gather(hour, around));

    const areOut = [...this.people, ...life.figures];
    for (const figure of areOut) figure.isInFront = undefined; // of somebody who turned back in a doorway
    const leavers = seen.filter((figure) => !areOut.includes(figure));
    const ways = this.getWays();
    const pass = (figure, i, isLeaving) => {
      const { home, route, x, y } = figure.data ?? figure.plan;
      const [first] = route ?? [[x, y]];
      const place = isLeaving ? figure : Array.isArray(first) ? { x: first[0], y: first[1] } : first;
      const pace = figure.order === undefined ? undefined : RUN;
      return new Passage(figure, () => findWay(layout, ways, home, place, this.getStanding()), { isLeaving, delay: getDelay(i), pace, people: this.plan.people });
    };
    this.passages = [...leavers.map((figure, i) => pass(figure, i, true)), ...newcomers.map((figure, i) => pass(figure, i, false))];
    const { bye, figure } = leavers.map((leaver) => ({ bye: (leaver.data ?? leaver.plan).bye, figure: leaver })).find((leaver) => leaver.bye) ?? {};
    figure?.say(bye);
  }

  /** Where people come from and go to. A place that does not say it has at least its doors, or the spot where Tala arrives. */
  getWays() {
    if (this.life.ways) return this.life.ways;
    const { layout, city } = this;
    const doors = city.spots.filter(({ kind }) => kind === 'shop' || kind === 'inn' || kind === 'exit').map(({ id, x, y }) => {
      const step = nearestDoorstep(layout, x, y);
      return [id, [[step.x, step.y], [x, y]]];
    });
    const { x, y } = layout.spawn;
    return doors.length > 0 ? Object.fromEntries(doors) : { spawn: [[x, y], [x, y]] };
  }

  /** Those who come and go do so; the others are fully there again. */
  movePeople(dt) {
    for (const figure of [...this.people, ...this.life.figures]) {
      if (figure.shownAs < 1) figure.shownAs = Math.min(1, figure.shownAs + dt * 2);
    }
    // Nobody sets off before their picture has been cut out, or they would turn up in the middle of the way.
    const through = this.passages.filter((passage) => this.puppets.has(passage.figure) && passage.update(dt));
    if (through.length === 0) return;
    this.passages = this.passages.filter((passage) => !through.includes(passage));
    for (const { figure, isLeaving } of through) {
      figure.isInFront = undefined;
      if (isLeaving) this.actors = this.actors.filter((actor) => actor !== figure);
      else if (figure.kind !== 'person') this.life.welcome(figure);
      else {
        Object.assign(figure, { stop: -1, waitLeft: 0.01 });
        this.people.push(figure);
        this.targets.push(figure);
      }
    }
    this.dropPuppets();
  }

  /** Quest givers and card players are there at every hour, but some of them somewhere else: `regulars` of the scene. */
  placeRegulars() {
    const { hour, layout } = this;
    const { regulars = {} } = this.plan.life ?? {};
    for (const target of this.targets) {
      const change = regulars[target.id]?.hours[hour] ?? {};
      if (!regulars[target.id] || target.settledAt === hour) continue;
      const isWalking = target.settledAt && this.isHourWatched;
      const { x, y, facing = 'left' } = { ...target.data, ...change };
      const isInFront = (change.x === undefined ? target.data.isInFront : undefined) ?? !isWalkable(layout, x, y);
      Object.assign(target, { settledAt: hour, greeting: change.greeting, door: nearestDoorstep(layout, x, y), isInFront });
      this.moving = this.moving.filter(({ figure }) => figure !== target); // the hour may change again on the way
      if (isWalking && groundDistance(target.x, target.y, x, y) > 0.5) {
        target.path = [...findPath(layout, target, { x, y }, this.getStanding()), { x, y }];
        this.moving.push({ figure: target, facing });
      } else {
        Object.assign(target, { x, y });
        target.look(facing);
      }
    }
  }

  /** The way of those who are walking to another place. Whoever is spoken to stops for as long as it takes. */
  moveRegulars(dt) {
    for (const { figure, facing } of this.moving) {
      const isAsked = this.scripted?.target === figure || this.walk?.target === figure;
      // The walking itself is done here: to CityWalkEngine they are people who stand where they are.
      figure.kind = isAsked ? 'npc' : 'walker';
      if (isAsked || goAlong(figure, dt, REGULAR, this.plan.people)) continue;
      figure.kind = 'npc';
      figure.look(facing);
      this.moving = this.moving.filter((other) => other.figure !== figure);
    }
  }

  /** In the evening somebody walks from lamp to lamp. Who comes to town by then finds the first of them burning. */
  startLampRound(isWatched) {
    const { memory, stage, city, hour } = this;
    const { travelCount } = this.game.campaign.world;
    const everybody = [...this.people, ...this.life.figures, ...this.passages.filter((p) => !p.isLeaving).map(({ figure }) => figure)];
    const lighter = hour === 'evening' ? everybody.find((figure) => isRound((figure.data ?? figure.plan).route)) : null;
    // How far the round is, for whoever only goes into a shop. Whoever waits for the next evening in there finds it new.
    if (!memory.lamps || hour !== 'evening') memory.lamps = {};
    if (!lighter) {
      this.lampRound?.finish();
      return;
    }
    const { route } = lighter.data ?? lighter.plan;
    const before = memory.lamps[city.id];
    const headStart = before?.journey === travelCount ? before.done : LampRound.getHeadStart(route);
    const done = isWatched ? null : prefersReducedMotion() ? route.length : headStart;
    this.lampRound = new LampRound(lighter, route, this.plan.windows, (lamp, share) => stage.kindle(lamp, share), done);
    memory.lamps[city.id] = { journey: travelCount, done };
    if (!done) return;
    const stop = this.lampRound.stops[done - 1];
    Object.assign(lighter, nearestGround(this.layout, stop.x, stop.y), { stop: done - 1, path: [], waitLeft: 1.4, stayLeft: 1.4 });
  }

  updateLampRound(dt) {
    const { lampRound, memory, city } = this;
    if (!lampRound) return;
    lampRound.update(dt);
    if (lampRound.isOver) this.lampRound = null;
    else if (memory.lamps[city.id]) memory.lamps[city.id].done = lampRound.done;
  }

  showHour() {
    // The stage does it: see daylight.js.
  }

  // =========================================================================
  // STAGE
  // =========================================================================
  resize() {
    if (this.isDestroyed || !this.canvas.parentElement) return;
    const { clientWidth: width, clientHeight: height } = this.canvas.parentElement;
    if (width < 10 || height < 10) return;
    if (!this.cut) return;
    if (!this.stage) this.openStage();
    if (!this.stage) return;
    this.lastDpr = window.devicePixelRatio;
    const view = `${width}x${height}@${this.lastDpr}`;
    if (view === this.view) return;
    this.view = view;
    this.stage.resize(width, height);
    this.overlay.resize(width, height);
    this.arrangeSigns();
    this.moveCamera(1);
    this.render();
  }

  openStage() {
    try {
      this.stage = new TownStage(this.canvas, this.cut, this.plan, this.city.id, this.hour);
    } catch (err) {
      console.warn('TownStage WebGL init failed, falling back to 2D:', err);
      this.stage = null;
      this.onFallback?.();
      return;
    }
    this.stage.shot = this.camera.shot;
    this.air = new TownAir(this.stage, this.cut.sky, this.city.id);
    this.floor = this.plan.floor ? new PolishedFloor(this.stage, this.plan.floor) : null;
    this.water = this.plan.shallows ? new Shallows(this.stage, this.plan.shallows) : null;
    this.life.settle(this.stage);
    this.startLampRound(false);
    this.marks = { hover: this.stage.createRing(), near: this.stage.createRing(), door: this.stage.createRing() };
    this.rippleRings = this.ripples.map(() => this.stage.createRing());
    this.canvas.addEventListener('webglcontextlost', (e) => e.preventDefault(), { signal: this.listeners.signal });
  }

  /** Nothing hangs in the air here: townOverlay.js writes what is close, and has to know where the buttons are. */
  arrangeSigns() {
    const stage = this.canvas.getBoundingClientRect();
    const lids = [...this.header.querySelectorAll('button, .event-pill, .city-sub-meta, .city-quest-chip')];
    const bar = this.canvas.parentElement.querySelector('.city-controls-bar');
    this.overlay.keepClearOf(
      [...lids, bar]
        .filter(Boolean)
        .map((element) => element.getBoundingClientRect())
        .filter(({ width }) => width > 0)
        .map(({ left, top, width, height }) => ({ left: left - stage.left, top: top - stage.top, width, height }))
    );
  }

  raiseDust(figure) {
    if (this.water?.depthAt(figure.x, figure.y)) return;
    this.air?.raiseDust(figure.x, figure.y, figure.facing);
  }

  updateGhosts() {
    // Legs show the running well enough.
  }

  // =========================================================================
  // CAMERA
  // =========================================================================
  /** The shot that a conversation, a door or a chat asks for, or null while the camera simply follows. */
  getCloseShot() {
    const { player, scripted } = this;
    if (scripted?.kind === 'talk') return scripted.shot;
    if (scripted?.kind === 'door') return { x: scripted.target.x, y: scripted.target.y - 1, zoom: 2.5, line: 0.6, pace: 4.6 };
    const { partner } = this;
    if (!partner || player.moving) return null;
    return { x: (player.x + partner.x) / 2, y: (player.y + partner.y) / 2, zoom: 1.28, line: 0.6, pace: 3 };
  }

  /** Who is chatting with Tala right now, as long as she stays close. */
  get partner() {
    const { x, y } = this.player;
    return this.people.find((person) => person.talkLeft > 0 && person.speech && groundDistance(person.x, person.y, x, y) < 14);
  }

  moveCamera(dt) {
    const { player, camera } = this;
    if (this.stage) camera.view = this.stage.view;
    const isIdle = !this.isHeld() && !this.walk && !player.moving && this.keys.size === 0 && !(this.game.ui?.openDialogCount > 0);
    camera.update(dt, player, {
      close: this.getCloseShot(),
      isIdle,
      isQuiet: !this.actors.some((actor) => actor.speech),
      isReady: this.isInSight(),
      isCalm: prefersReducedMotion(),
    });
  }

  /** True as soon as the player can see the town: everybody is there and no curtain or cutscene covers it. */
  isInSight() {
    const { cutscene } = this.game.ui;
    return !!this.isComplete && !cutscene.isCurtainMoving && !cutscene.active;
  }

  /** The painting that covers the stage goes once everybody stands on it, and the name of the town comes and goes. */
  updateArrival(dt) {
    const { camera, overlay, city } = this;
    if (!this.isComplete) {
      this.waited = (this.waited ?? 0) + dt;
      const isEverybodyThere = this.actors.every((actor) => !(actor instanceof Figure) || this.puppets.has(actor));
      if (!isEverybodyThere && this.waited < LAST_FIGURE) return;
      this.isComplete = true;
      overlay.fadePainting();
    }
    const isArriving = camera.mode === 'arrive';
    if (isArriving && !overlay.title && this.isInSight()) overlay.showTitle({ name: city.name, line: city.subtitle, ...this.plan.title });
    if (!isArriving) overlay.hideTitle();
    this.pointerRest += dt;
    overlay.setSilent(camera.isWide && this.pointerRest > POINTER_REST && !prefersReducedMotion());
  }

  // =========================================================================
  // POINTER
  // =========================================================================
  updateHover() {
    if (!this.pointer || !this.stage) return;
    const { x, y } = this.pointer;
    const { shot } = this.stage;
    const key = `${Math.round(x)},${Math.round(y)}|${Math.round(shot.x * 20)},${Math.round(shot.y * 20)},${Math.round(shot.zoom * 100)}`;
    if (key === this.hoverKey) return;
    this.hoverKey = key;
    this.hovered = this.pickTarget(x, y);
    this.canvas.style.cursor = this.hovered ? 'pointer' : 'crosshair';
    const ground = this.stage.toGround(x, y);
    this.hover = nearestGround(this.layout, ground.x, ground.y);
  }

  pickTarget(px, py) {
    let best = null;
    let bestRank = -Infinity;
    for (const target of this.targets) {
      const foot = this.stage.toScreen(groundPoint(target.x, target.y), (this.foot ??= {}));
      const unit = this.stage.scaleAt(target.x, target.y);
      const isFigure = target instanceof Figure;
      const size = isFigure ? this.sizeOf(target) : 0;
      const [half, height] = isFigure ? [size * 0.3 * unit, size * 0.95 * unit] : [2.6 * unit, 4.4 * unit];
      if (Math.abs(px - foot.x) > half || py > foot.y + unit || py < foot.y - height) continue;
      const rank = target.y + (isFigure ? 100 : 0);
      if (rank > bestRank) [best, bestRank] = [target, rank];
    }
    return best;
  }

  // =========================================================================
  // CONVERSATIONS AND DOORS
  // =========================================================================
  /** Nobody speaks up while the whole town is in view. */
  updateVoices(dt) {
    if (!this.camera.isWide) super.updateVoices(dt);
  }

  interact(target) {
    if (this.scripted) return;
    if (target.kind === 'npc' || target.kind === 'walker') this.converse(target);
    else if (
      target.kind === 'beacon' &&
      (target.data.kind === 'shop' || target.data.kind === 'inn' || target.data.kind === 'exit') &&
      !target.locked
    ) {
      this.enterDoor(target);
    } else if (target.data?.kind === 'path' && !target.locked) this.leaveBy(target);
    else super.interact(target);
  }

  /** A chat in passing. If Tala stands too close she takes a step back, and companions do not stand in between. */
  talkTo(person) {
    super.talkTo(person);
    const { player, layout } = this;
    if (!this.partner) return;
    const isTooClose = Math.abs(player.x - person.x) < TALK_DISTANCE * 0.55;
    const spot = isTooClose ? this.getTalkSpot(person) : { x: player.x, y: player.y };
    this.walk = isTooClose ? { path: findPath(layout, player, spot), target: null } : null;
    const facing = person.x > spot.x ? 'right' : 'left';
    this.chat = { target: person, facing, trail: Trail.leadingTo(layout, spot, facing), ways: new Map(), walk: this.walk };
  }

  /** The chat is over as soon as nobody speaks any more or Tala goes her own way. */
  updateChat() {
    if (!this.chat) return;
    const { player, partner } = this;
    if (partner && this.keys.size === 0 && (!this.walk || this.walk === this.chat.walk)) {
      if (!player.moving) player.lookAt(partner.x);
      return;
    }
    const start = this.chat.trail?.points?.[0];
    if (start && groundDistance(player.x, player.y, start.x, start.y) < 3) this.trail = this.chat.trail;
    this.chat = null;
  }

  /** The camera moves in, both turn to each other, and the face changes with every line. */
  converse(target) {
    if (!this.stage) return;
    const { ui, campaign } = this.game;
    this.keys.clear();
    this.walk = null;
    this.hush();
    sfx.select();
    const { name, role, spriteKey } = target.data;
    const words = [target.greeting, ...splitLine(target.data.getDialogue(campaign))].filter(Boolean);
    const lines = words.map((line) => ({
      speaker: name, title: role, spriteKey, line, mood: getMood(line),
    }));
    if (lines.length === 0) {
      this.onInteractSpot(target.data, { fromConverse: true });
      return;
    }
    this.scripted = this.stageTalk(target);
    this.game.dialogueActive = true;
    ui.playDialogue(lines, () => {
      this.game.dialogueActive = false;
      if (this.isDestroyed) return;
      this.onInteractSpot(target.data, { fromConverse: true });
      if (!this.paused) this.endScene(); // nothing opened
    });
  }

  /** Gives everybody a place for a conversation: Tala beside the other, her companions behind her back. */
  stageTalk(target) {
    const { layout, player } = this;
    const spot = this.getTalkSpot(target);
    const facing = target.x > spot.x ? 'right' : 'left';
    const trail = Trail.leadingTo(layout, spot, facing);
    const ways = new Map([[player, this.goAround(target, spot)]]);
    target.look(facing === 'right' ? 'left' : 'right');
    return { kind: 'talk', target, facing, trail, ways, shot: this.getTalkShot(spot, target) };
  }

  /**
   * Where Tala stands to talk: an arm's length to the side, where neither hides the other and nothing hides her.
   * The side she comes from is best, and a little in front or behind does no harm.
   */
  getTalkSpot(target) {
    const { player, layout, depth } = this;
    const { x, y } = target;
    if (target.data?.talkSpot) return nearestGround(layout, target.data.talkSpot.x, target.data.talkSpot.y);
    const ownSide = player.x < x ? -1 : 1;
    const others = this.actors.filter((actor) => actor.kind === 'npc' || actor.kind === 'person');
    let best = null;
    let lowest = Infinity;
    for (const side of [ownSide, -ownSide]) {
      for (const [away, down] of [[1, 0.6], [1, -1.6], [1, 2.6], [1.3, 0.6], [1.3, -2.6], [1.3, 3.6], [0.8, 4.4], [0.8, -4]]) {
        const spot = nearestGround(layout, x + side * TALK_DISTANCE * away, y + down);
        const across = (spot.x - x) * side;
        if (across < TALK_DISTANCE * 0.62) continue;
        const crowd = others.filter((actor) => groundDistance(actor.x, actor.y, spot.x, spot.y) < 3.4).length;
        const cost = Math.abs(spot.y - y - 0.6) + Math.abs(across - TALK_DISTANCE) + crowd * 4 + (side === ownSide ? 0 : 5)
          + depth.coverAt(spot.x, spot.y, this.headOf(spot)) * 9;
        if (cost < lowest) [best, lowest] = [spot, cost];
      }
    }
    return best ?? { x: player.x, y: player.y };
  }

  /** The y of the top of the head of somebody who stands at a spot. */
  headOf({ x, y }) {
    const [px, , pz] = groundPoint(x, y);
    const size = this.sizeOf({ y });
    return toPainting([px, UP[1] * size, pz + UP[2] * size])[1];
  }

  /** The way to the other side of somebody leads past the front, not through the middle. */
  goAround({ x, y }, spot) {
    const { player, layout } = this;
    const isOtherSide = (player.x - x) * (spot.x - x) < 0;
    const front = isOtherSide ? nearestGround(layout, x, y + 5) : null;
    return front ? [...findPath(layout, player, front), ...findPath(layout, front, spot)] : findPath(layout, player, spot);
  }

  /** Both of them, as large as fits between the header and the text of the conversation. */
  getTalkShot(spot, target) {
    const { view } = this.stage;
    const stage = this.canvas.getBoundingClientRect();
    const text = this.game.ui.elDialogue.getBoundingClientRect();
    const top = 0.1;
    const bottom = text.height > 0 ? clamp((text.top - stage.top) / stage.height, 0.3, 0.9) : 0.75;
    const feet = Math.max(spot.y, target.y);
    const tall = feet - Math.min(this.headOf(spot), this.headOf(target));
    const wide = Math.abs(spot.x - target.x) + 12;
    const zoom = Math.min(((bottom - top) * 0.62 * view.high * 100) / tall, (0.8 * view.wide * 100) / wide);
    const near = clamp(zoom, ...TALK_ZOOM);
    const share = (tall / 100 / view.high) * near; // of the stage's height
    const line = Math.min(bottom - 0.03, (top + bottom) / 2 + share / 2);
    const covered = text.width > stage.width * 0.85 ? 1 - bottom : 0; // on a phone the text hides the whole lower part
    return { x: (spot.x + target.x) / 2, y: feet, zoom: near, line, covered, pace: 3.1 };
  }

  /** The last steps to the place of the conversation, while the camera moves in. */
  walkInTalk(figure, dt) {
    const { target, facing, ways } = this.gathering;
    const way = ways.get(figure);
    const [fromX, fromY] = [figure.x, figure.y];
    let left = PACE.walk * dt;
    while (way.length > 0 && left > 0) {
      const [goal] = way;
      const length = groundDistance(figure.x, figure.y, goal.x, goal.y);
      const share = Math.min(1, left / Math.max(length, 0.001));
      figure.x += (goal.x - figure.x) * share;
      figure.y += (goal.y - figure.y) * share;
      left -= length;
      if (share === 1) way.shift();
    }
    figure.animate(dt, figure.x - fromX, figure.y - fromY);
    if (way.length > 0) return;
    if (figure === this.player) figure.lookAt(target.x);
    else figure.look(facing);
  }

  updateTalk(dt) {
    if (this.scripted?.kind === 'talk') this.walkInTalk(this.player, dt);
  }

  /** The conversation or chat that is going on. */
  get gathering() {
    return this.scripted?.kind === 'talk' ? this.scripted : this.chat;
  }

  /** While somebody talks with Tala, companions wait behind her, out of the picture's middle. */
  moveCompanion(companion, gap, dt) {
    const { gathering } = this;
    if (!gathering) return super.moveCompanion(companion, gap, dt);
    const { trail, ways } = gathering;
    if (!ways.has(companion)) ways.set(companion, findPath(this.layout, companion, trail.sample(trail.points[0], gap)));
    Object.assign(companion, { vx: 0, vy: 0 });
    return this.walkInTalk(companion, dt);
  }

  /** Tala walks in, the view closes in on the door, and the shop opens behind the curtain. */
  enterDoor(target) {
    this.keys.clear();
    this.walk = null;
    this.hush();
    this.player.lookAt(target.x);
    this.scripted = { kind: 'door', target, age: 0, from: { x: this.player.x, y: this.player.y } };
    sfx.select();
  }

  /** Tala walks on out of the picture, and the next area opens behind the curtain. */
  leaveBy(target) {
    this.keys.clear();
    this.walk = null;
    this.hush();
    const [right, down] = OUTWARD[getPathArrow(target)];
    const { x, y } = this.player;
    this.scripted = { kind: 'path', target, age: 0, from: { x, y }, to: { x: target.x + right, y: target.y + down } };
    sfx.select();
  }

  updateLeaving(dt) {
    const { scripted, player } = this;
    if (scripted?.kind !== 'path' || scripted.isOpen) return;
    const { from, to, target } = scripted;
    scripted.age += (dt * PACE.walk) / Math.max(4, groundDistance(from.x, from.y, to.x, to.y));
    const share = Math.min(1, scripted.age);
    const [fromX, fromY] = [player.x, player.y];
    player.x = approach(from.x, to.x, share);
    player.y = approach(from.y, to.y, share);
    player.animate(dt, player.x - fromX, player.y - fromY);
    if (share < 1) return;
    scripted.isOpen = true;
    const open = () => {
      if (!this.isDestroyed) this.onInteractSpot(target.data);
    };
    const { cutscene } = this.game.ui;
    if (cutscene.isCurtainMoving) open();
    else cutscene.playScreenTransition(target.data.name, open);
  }

  updateDoor(dt) {
    const { scripted, player } = this;
    if (scripted?.kind !== 'door' || scripted.isOpen) return;
    scripted.age += dt / DOOR_SECONDS;
    const share = Math.min(1, scripted.age);
    const { from, target } = scripted;
    const step = { x: approach(from.x, target.x, share) - player.x, y: approach(from.y, target.y, share) - player.y };
    player.x += step.x;
    player.y += step.y;
    player.animate(dt, step.x, step.y);
    player.shownAs = 1 - clamp((share - 0.55) / 0.45, 0, 1);
    if (share < 1) return;
    scripted.isOpen = true;
    const open = () => {
      if (this.isDestroyed) return;
      if (this.stage) this.stage.indoors = 1;
      player.x = target.door.x;
      player.y = target.door.y;
      this.onInteractSpot(target.data);
      if (this.paused || this.isDestroyed) return;
      if (this.stage) this.stage.indoors = 0;
      player.shownAs = 1;
      this.endScene();
    };
    const { cutscene } = this.game.ui;
    if (cutscene.isCurtainMoving) open();
    else cutscene.playScreenTransition(target.data.name, open);
  }

  // =========================================================================
  // ONE MOMENT
  // =========================================================================
  /** In a painting with a long view, whoever is far away looks small, and takes small steps. */
  fitStride() {
    const { cityId, isInterior } = this.city;
    if (!cityId || isInterior) return;
    const size = getPeopleFactor(this.plan.people, this.player.y);
    const stride = Math.max(0.42, Math.min(1.3, size));
    this.pace = Object.fromEntries(Object.entries(PACE).map(([name, speed]) => [name, speed * stride]));
    this.companionGaps = GAPS.map((gap) => gap * Math.max(0.36, Math.min(1.45, size)));
  }

  update(dt) {
    this.fitStride();
    super.update(dt);
    if (!this.stage) return;
    this.updateDoor(dt);
    this.updateLeaving(dt);
    this.updateTalk(dt);
    this.updateChat();
    // Whoever stands still for a while gets to see the whole town, so nobody starts to talk just then.
    const isQuiet = !this.isHeld() && !this.camera.isWide && this.camera.idle < 3.5 && !this.actors.some((actor) => actor.speech);
    this.life.update(dt, this.player, this.companions, this.air, isQuiet, this.stage.daylight.now.birds);
    this.movePeople(dt);
    this.moveRegulars(dt);
    this.updateLampRound(dt);
    this.air.glints = this.secrets;
    this.air.update(dt);
    this.player.shownAs = Math.min(1, (this.player.shownAs ?? 1) + (this.scripted ? 0 : dt * 2.4));
    this.updateArrival(dt);
    this.frameSeconds = dt;
  }

  render() {
    if (!this.stage || this.isDestroyed) return;
    if (window.devicePixelRatio !== this.lastDpr) this.resize();
    if (!this.stage) return;
    const now = performance.now();
    const frameTime = this.paused ? 0 : now - (this.renderedAt ?? now);
    this.renderedAt = now;
    const dt = this.paused ? 0 : (this.frameSeconds ?? 0);
    this.hasBuiltModel = false;
    this.poseFigure(this.player, dt); // she is there before anybody else
    for (const actor of this.actors) if (actor instanceof Figure && actor !== this.player) this.poseFigure(actor, dt);
    this.placeMarks();
    this.stage.render(dt, frameTime, { skipSpeedWatch: this.hasBuiltModel || !this.isComplete });
    this.writeLabels();
  }

  /** The puppet of a figure, made as soon as its picture has been cut out of the sheet. */
  getPuppet(figure) {
    const image = this.game.spriteBank[figure.spriteKey]?.right.idle0.image;
    let puppet = this.puppets.get(figure);
    if (puppet?.image === image && puppet.load === figure.load) return puppet;
    if (!image || image.width < 2) return null;
    if (figure.plan?.load && !figure.load) return puppet ?? null; // wait for worker load so we only build one FigureModel
    const { load } = figure; // a worker with a basket has a sheet of their own
    let model = this.models.get(load ?? image);
    if (!model) {
      if (this.hasBuiltModel) return puppet ?? null; // one per frame, or a town would open with a long pause
      this.hasBuiltModel = true;
      model = new FigureModel(image, getRig(figure.spriteKey, CAST[figure.spriteKey].figure), this.stage.anisotropy, load);
      this.models.set(load ?? image, model);
    }
    puppet?.dispose();
    puppet = new Puppet(model, this.sizeOf(figure), this.stage.light);
    Object.assign(puppet, { image, load });
    puppet.shadow.renderOrder = 3.5;
    Glimpse.keepOut(puppet);
    if (figure === this.player) {
      this.glimpse?.dispose();
      this.glimpse = new Glimpse(puppet, this.stage.scene);
    }
    this.stage.scene.add(puppet.shadow, puppet.body);
    this.puppets.set(figure, puppet);
    return puppet;
  }

  poseFigure(figure, dt) {
    const puppet = this.getPuppet(figure);
    if (!puppet) return;
    const size = this.sizeOf(figure);
    puppet.follow(figure, dt, size);
    this.floor?.reflect(puppet, figure.y);
    this.water?.wade(puppet, figure, size);
    const { uGlow } = puppet.uniforms;
    uGlow.value = approach(uGlow.value, this.isLit(figure) ? 0.09 : 0, Math.min(1, dt * 10));
    this.lightUp(puppet);
    puppet.body.renderOrder = this.depth.of(figure.x, figure.y, figure.isInFront);
    if (figure === this.player) {
      const covered = this.depth.coverAt(figure.x, figure.y, Math.max(0, figure.y - 12)) > 0;
      this.glimpse.follow(covered);
    }
  }

  /** The lamps that somebody passes shine on them. */
  lightUp({ body: { position }, uniforms }) {
    if (this.stage.daylight.now.lamplight === 0) return;
    const [r, g, b] = lampAt(this.stage.lamps, [position.x, CHEST, position.z + 1], (this.lampSum ??= [0, 0, 0]));
    uniforms.uLamp.value.set(Math.min(r, 1), Math.min(g, 1), Math.min(b, 1));
  }

  /** The height of a figure's picture in units of space. */
  sizeOf(figure) {
    return PEOPLE_SIZE * (figure.scale ?? 1) * getPeopleFactor(this.plan.people, figure.y);
  }

  // =========================================================================
  // MARKS AND WORDS
  // =========================================================================
  placeMarks() {
    const { hover, near, door } = this.marks;
    const isPointing = this.hover && !this.hovered && !this.isHeld() && this.pointerRest < POINTER_REST;
    if (isPointing) hover.set(this.hover.x, this.hover.y, 1.1, TEAL, 0.42);
    else hover.hide();
    const target = this.isHeld() ? null : this.near;
    if (target instanceof Figure) near.set(target.x, target.y, 2.1, GOLD, 0.6, 0.35);
    else near.hide();
    const entry = this.isHeld() ? null : this.findDoor();
    if (entry) {
      const distance = groundDistance(entry.door.x, entry.door.y, this.player.x, this.player.y);
      door.set(entry.door.x, entry.door.y, 1.9, GOLD, clamp((DOOR_REACH - distance) / 8, 0, 1) * 0.6, 0.6);
    } else {
      door.hide();
    }
    this.ripples.forEach(({ x, y, age, color }, i) => {
      if (age >= 1) this.rippleRings[i].hide();
      else this.rippleRings[i].set(x, y, 0.7 + age * 2, color === '#ffe066' ? GOLD : TEAL, (1 - age) * 0.8);
    });
  }

  /** The nearest door or signpost within sight. */
  findDoor() {
    const { x, y } = this.player;
    let nearest = null;
    let shortest = DOOR_REACH;
    for (const target of this.targets) {
      if (target.kind !== 'beacon') continue;
      const distance = groundDistance(target.door.x, target.door.y, x, y);
      if (distance < shortest) [nearest, shortest] = [target, distance];
    }
    return nearest;
  }

  /** Whose name is written right now: what the mouse points at, or else what [E] would use. */
  findLabelled() {
    if (this.isHeld()) return null;
    if (this.hovered) return this.hovered;
    const { near } = this;
    return near && this.distanceTo(near) < LABEL_REACH ? near : null;
  }

  aboveHead(figure) {
    const [x, , z] = groundPoint(figure.x, figure.y);
    const height = figure instanceof Figure ? this.sizeOf(figure) * 0.98 : 4.6;
    return this.stage.toScreen([x, UP[1] * height, z + UP[2] * height]);
  }

  /** The box around somebody's head on the stage: no words are written across a face. */
  faceOf(figure) {
    const head = this.aboveHead(figure);
    const tall = this.stage.toScreen(groundPoint(figure.x, figure.y)).y - head.y;
    return { left: head.x - tall * 0.2, top: head.y, width: tall * 0.4, height: tall * 0.5 };
  }

  writeLabels() {
    const target = this.paused ? null : this.findLabelled();
    let label = null;
    if (target && !target.speech) {
      const { x, y } = this.aboveHead(target);
      const { name, role } = target.data;
      const line = role || target.data.hint;
      const isRepeated = target.tag?.text?.toLowerCase() === line?.toLowerCase();
      const tag = target.kind === 'secret' || isRepeated ? null : target.tag;
      label = { key: `${target.id} ${tag?.text}`, name, role: line, tag, x, y: y - 8 };
    }
    let prompt = null;
    if (this.near && !this.paused && !this.isHeld()) {
      const { x, y } = this.stage.toScreen(groundPoint(this.player.x, this.player.y));
      prompt = { button: 'E', text: this.getPromptFor(this.near), x, y: y + 14 };
    }
    const voices = [];
    const faces = [this.faceOf(this.player)];
    if (label && target instanceof Figure) faces.push(this.faceOf(target)); // a speech bubble may push the label down
    if (!this.paused) {
      for (const actor of this.actors) {
        if (!actor.speech) continue;
        if (actor !== this.player) faces.push(this.faceOf(actor));
        const { x, y } = this.aboveHead(actor);
        voices.push({ name: actor.name, speech: actor.speech, x, y: y - 10 });
      }
    }
    const pins = [];
    if (!this.paused && !this.isHeld() && !this.camera.isWide) {
      // Whoever walks past a badge has it before the face for a moment. Those who always stand there may keep it.
      const passing = [this.player, ...this.companions, ...this.people].map((figure) => this.faceOf(figure));
      const isOnFace = (x, y, reach) => passing.some(({ left, top, width, height }) =>
        x > left - reach && x < left + width + reach && y > top && y < top + height + 20);
      for (const item of this.targets) {
        if (item === target || item.speech) continue;
        const pin = this.describePin(item);
        if (!pin) continue;
        const pos = this.aboveHead(item);
        if (pos.x < -40 || pos.x > this.stage.width + 40 || pos.y < -40 || pos.y > this.stage.height + 40) continue;
        const y = pos.y + (item.kind === 'beacon' ? 14 : -4);
        const { x, reach } = this.overlay.fitPin(item.id, pos.x);
        if (!isOnFace(x, y, reach)) pins.push({ ...pin, id: item.id, x, y });
      }
    }
    this.overlay.update(label, prompt, voices, this.frameSeconds ?? 0, pins, faces);
  }

  /** Compact storybook waypoint badge for shops, bounties, battles, cups, exits, and actionable NPCs. */
  describePin(item) {
    if (item.kind === 'person' || item.kind === 'secret') return null;
    if (item.kind === 'npc') {
      if (item.data?.opensShopId) {
        const shop = WORLD_SHOPS[item.data.opensShopId];
        const icon = { card: '🃏', equipment: '⚒', specialty: '🧪', secret: '🕯' }[shop?.kind] || '⚒';
        return { icon, label: 'Shop', title: item.data.name, tone: 'shop' };
      }
      if (item.data?.opensInnCityId) return { icon: '🛏', label: 'Rest', title: item.data.name, tone: 'shop' };
      if (!item.tag) return null;
      const text = item.tag.text.replace(/^[!✓]\s*/, '');
      const tone = item.tag.text.startsWith('!') ? 'urgent' : item.tag.text.includes('DUEL') ? 'duel' : 'done';
      return { icon: item.tag.text.startsWith('!') ? '!' : '', label: text, title: item.data.name, tone };
    }
    const { data, locked, tag } = item;
    if (data.kind === 'shop') {
      const shop = WORLD_SHOPS[data.shopId];
      const short = { card: 'Cards', equipment: 'Smithy', specialty: 'Curios', secret: 'Secret' }[shop?.kind] || 'Shop';
      return {
        icon: locked ? '🔒' : item.icon || '⚒',
        label: locked ? 'Locked' : short,
        title: data.name,
        tone: locked ? 'locked' : shop?.kind === 'secret' ? 'secret' : 'shop',
      };
    }
    if (data.kind === 'board') {
      const urgent = tag?.text?.startsWith('!');
      return {
        icon: '📜',
        label: urgent ? tag.text.replace(/^!\s*/, '') : 'Bounties',
        title: data.name,
        tone: urgent ? 'urgent' : 'board',
      };
    }
    if (data.kind === 'battle') {
      const isFresh = !locked && tag?.text === '⚔ BATTLE';
      return {
        icon: locked ? '🔒' : '⚔',
        label: locked ? 'Locked' : isFresh ? 'Battle' : 'Replay',
        title: data.name,
        tone: locked ? 'locked' : isFresh ? 'battle' : 'done',
      };
    }
    if (data.kind === 'tournament') {
      return {
        icon: locked ? '🔒' : '🏆',
        label: locked ? 'Locked' : 'Cup',
        title: data.name,
        tone: locked ? 'locked' : 'cup',
      };
    }
    if (data.kind === 'inn') {
      return {
        icon: locked ? '🔒' : '🛏',
        label: locked ? 'Locked' : 'Inn',
        title: data.name,
        tone: locked ? 'locked' : 'shop',
      };
    }
    if (data.kind === 'rest') return { icon: data.icon ?? '🔥', label: 'Rest', title: data.name, tone: 'shop' };
    if (data.kind === 'path') {
      return {
        icon: locked ? '🔒' : item.icon,
        label: data.name,
        title: locked ? data.lockText : `Walk to ${data.name}`,
        tone: locked ? 'locked' : 'path',
      };
    }
    if (data.kind === 'exit') return { icon: '🚪', label: 'Exit', title: `Leave to ${data.name}`, tone: 'exit' };
    if (data.kind === 'examine') return { icon: data.icon || '✦', label: '', title: `Examine ${data.name}`, tone: 'examine' };
    return null;
  }

  getPromptFor({ kind, data, locked }) {
    if (locked) return 'Locked';
    if (kind === 'secret') return 'Look closer';
    if (kind === 'person' || kind === 'npc' || kind === 'walker') return 'Talk';
    return { shop: 'Enter', inn: 'Enter', rest: 'Rest', battle: 'March', board: 'Read', exit: 'Leave', examine: 'Examine', path: 'Go' }[data.kind] || 'Join';
  }
}
