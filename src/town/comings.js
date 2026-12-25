import { findPath, groundDistance } from '../data/cityLayouts.js';
import { getPeopleFactor } from './figureModel.js';

// How people come and go when the hour changes while the player watches: through a door, up a stair or over the edge of
// the picture, and on foot all the way. Nobody appears or fades in the middle of the street.
//
// A town names these ways in its scene, as `life.ways`: { name: [[x, y], [x, y]] }, the last step on the ground, and the
// spot behind it where nobody can see them any more: in the dark of a doorway, where they fade, or so far beyond the edge
// that not even a hat is left in the picture. Everybody takes the way that is closest on foot, or the one that their
// `home` names.

const PACE = 7.4; // percent per second, of somebody on the way home
const THROUGH = 0.55; // seconds that the step through a door takes
const NEXT = 0.45; // seconds between one who sets off and the next
const LAST = 2.6; // seconds until the last one has set off

/** How long a path is on foot. */
export function lengthOf(path, { x, y }) {
  let length = 0;
  for (const point of path) {
    length += groundDistance(x, y, point.x, point.y);
    ({ x, y } = point);
  }
  return length;
}

/**
 * The way that somebody takes from (or to) a place: { at, into, path, length }. `path` leads from the place to `at`,
 * around `people` who stand there.
 */
export function findWay(layout, ways, home, place, people) {
  const names = ways[home] ? [home] : Object.keys(ways);
  const all = names.map((name) => {
    const [at, into] = ways[name].map(([x, y]) => ({ x, y }));
    return { at, into, straight: groundDistance(place.x, place.y, at.x, at.y) };
  }).sort((a, b) => a.straight - b.straight);
  let best = null;
  for (const { at, into, straight } of all) {
    if (best && straight >= best.length) break; // finding a path takes time, and this one cannot be shorter
    const path = findPath(layout, place, at, people);
    const length = lengthOf(path, place);
    if (!best || length < best.length) best = { at, into, path, length };
  }
  return best;
}

/** Whether a way leads out of the picture, and not into a house. */
export const isOverEdge = ({ into }) => into.x < 0 || into.x > 100 || into.y > 100;

/** When the one who sets off as number `i` does so, in seconds. */
export const getDelay = (i) => Math.min(LAST, i * NEXT) + Math.random() * NEXT;

/**
 * Moves a figure along its `path` for one moment and lets it walk. Returns false once it has arrived. `pace` in percent
 * per second, at the size people have where the figure is.
 */
export function goAlong(figure, dt, pace, people) {
  const [fromX, fromY] = [figure.x, figure.y];
  let left = pace * getPeopleFactor(people, figure.y) * dt;
  while (figure.path.length > 0 && left > 0) {
    const [goal] = figure.path;
    const length = groundDistance(figure.x, figure.y, goal.x, goal.y);
    const share = Math.min(1, left / Math.max(length, 0.001));
    figure.x += (goal.x - figure.x) * share;
    figure.y += (goal.y - figure.y) * share;
    left -= length;
    if (share === 1) figure.path.shift();
  }
  figure.animate(dt, figure.x - fromX, figure.y - fromY);
  return figure.path.length > 0;
}

/** Somebody on the way into the town or out of it. `figure.shownAs` says how much of them can be seen. */
export class Passage {
  /**
   * `getWay` returns a way as findWay() does. It is asked as soon as somebody sets off, so that the paths of a whole town
   * are not looked for in one frame. Whoever comes starts in the doorway, whoever leaves where they are.
   */
  constructor(figure, getWay, { isLeaving = false, delay = 0, pace = PACE, people = null } = {}) {
    Object.assign(this, { figure, getWay, isLeaving, delay, pace, people, age: 0 });
    // Whatever somebody was doing, they do it no longer.
    Object.assign(figure, { path: [], arm: 0, held: 0, nod: 0, bend: 0 });
    if (!isLeaving) figure.shownAs = 0;
  }

  setOff() {
    const { figure, isLeaving } = this;
    this.way = this.getWay();
    const { at, into, path } = this.way;
    this.hasDoor = !isOverEdge(this.way);
    if (isLeaving) {
      figure.path = this.hasDoor ? [...path] : [...path, into];
      return;
    }
    Object.assign(figure, this.hasDoor ? into : { ...into, path: [at], shownAs: 1 });
    figure.lookAt(at.x);
  }

  /** One moment. True as soon as they are through: gone, or standing on the first step inside the town. */
  update(dt) {
    const { figure, isLeaving } = this;
    this.delay -= dt;
    if (this.delay > 0) {
      figure.animate(dt, 0, 0);
      return false;
    }
    if (!this.way) this.setOff();
    const { way } = this;
    if (figure.path.length > 0) {
      figure.shownAs = Math.min(1, (figure.shownAs ?? 1) + dt * 2); // of somebody who turned back in a doorway
      const isOnTheWay = goAlong(figure, dt, this.pace, this.people);
      return !isOnTheWay && !this.hasDoor;
    }
    this.start ??= { x: figure.x, y: figure.y };
    // The step through the door. The doorway belongs to a house, but whoever stands in it is not behind the house.
    const [from, to] = isLeaving ? [this.start, way.into] : [way.into, way.at];
    const seconds = Math.max(THROUGH, groundDistance(from.x, from.y, to.x, to.y) / this.pace);
    this.age = Math.min(1, this.age + dt / seconds);
    const [x, y] = [from.x + (to.x - from.x) * this.age, from.y + (to.y - from.y) * this.age];
    figure.isInFront = this.age < 1;
    figure.shownAs = isLeaving ? 1 - this.age : this.age;
    figure.animate(dt, x - figure.x, y - figure.y);
    Object.assign(figure, { x, y });
    return this.age === 1;
  }
}
