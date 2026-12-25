// The days of the people in the towns: where everybody is at every hour, how they come and go, and the lamplighters.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { CITY_LAYOUTS, findPath, groundDistance, isWalkable, nearestGround } from '../src/data/cityLayouts.js';
import { atHour, whoIsOut } from '../src/data/routines.js';
import { CAST } from '../src/data/spriteCast.js';
import { HOURS } from '../src/data/townHours.js';
import { TOWN_SCENES } from '../src/data/townScenes.js';
import { TOWNSFOLK } from '../src/data/townsfolk.js';
import { WORLD_CITIES } from '../src/data/worldData.js';
import { Passage, findWay } from '../src/town/comings.js';
import { LampRound, findLamp, isRound, readStops } from '../src/town/lampRound.js';

const GAP = 3.2; // how far apart two people stand at least; what lies behind counts less, as on the painting
const gapOf = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 0.6);
const lifeOf = (id) => TOWN_SCENES[id].life ?? {};
const getPeople = (id) => [...TOWNSFOLK[id], ...(lifeOf(id).workers ?? [])];
const getChildren = (id, hour) => {
  const { children } = lifeOf(id);
  return children && atHour({ hours: { night: null }, ...children }, hour);
};
const getPlaces = ({ x, y, route = [{ x, y }] }) => readStops(route);
/** Where a quest giver or card player stands at an hour. */
const getPost = (id, spot, hour) => ({ ...spot, ...lifeOf(id).regulars?.[spot.id]?.hours[hour] });
const forEveryHour = (visit) => {
  for (const city of WORLD_CITIES) for (const hour of HOURS) visit(city, hour, CITY_LAYOUTS[city.id], `${city.id}, ${hour}`);
};

describe('everybody has a place', () => {
  test('on ground that carries them, at every hour', () => {
    forEveryHour(({ id }, hour, layout, when) => {
      for (const person of whoIsOut(getPeople(id), hour)) {
        // Whoever stands at an anvil or a counter may lean over the edge of the ground a little; nobody else.
        const reach = person.route ? 0.8 : 2.5;
        for (const { x, y } of getPlaces(person)) {
          const ground = isWalkable(layout, x, y) ? { x, y } : nearestGround(layout, x, y);
          assert.ok(Math.hypot(ground.x - x, ground.y - y) < reach, `${when}: ${person.id} at ${x}, ${y}, ground at ${ground.x}, ${ground.y}`);
        }
      }
      const { route = [] } = getChildren(id, hour) ?? {};
      for (const [x, y] of route) assert.ok(isWalkable(layout, x, y), `${when}: children at ${x}, ${y}`);
    });
  });

  test('of their own: nobody stands in somebody else, whoever is there', () => {
    const crowded = [];
    forEveryHour((city, hour, layout, when) => {
      const posts = city.spots.filter(({ kind }) => kind === 'npc');
      const regulars = posts.flatMap((spot) => {
        const now = getPost(city.id, spot, hour);
        return now.x === spot.x && now.y === spot.y ? [spot] : [spot, now]; // on the flat stage they stay
      });
      const out = whoIsOut(getPeople(city.id), hour);
      const places = [
        ...regulars.map(({ id, x, y }) => ({ id, x, y })),
        ...out.flatMap((person) => getPlaces(person).map(({ x, y, wait }) => ({ id: person.id, x, y, isPassing: person.route?.length > 2 && wait === undefined && !Array.isArray(person.route[0]) }))),
      ].filter(({ isPassing }) => !isPassing);
      places.forEach((a, i) => places.slice(i + 1).forEach((b) => {
        if (a.id !== b.id && gapOf(a, b) < GAP) crowded.push(`${when}: ${a.id} (${a.x}, ${a.y}) and ${b.id} (${b.x}, ${b.y}): ${gapOf(a, b).toFixed(1)}`);
      }));
    });
    assert.deepEqual(crowded, []);
  });

  test('and strollers keep clear of what there is to find or to enter, at the other hours as well', () => {
    const hiding = [];
    forEveryHour((city, hour, layout, when) => {
      const places = [...city.spots, city.secretSpot, ...city.extraSecrets];
      for (const { id, route } of whoIsOut(TOWNSFOLK[city.id], hour)) {
        for (const { x, y, wait } of route) {
          for (const place of places) if (wait > 0 && gapOf({ x, y }, place) < GAP) hiding.push(`${when}: ${id} at ${x}, ${y} hides ${place.id}`);
        }
      }
    });
    assert.deepEqual(hiding, []);
  });

  test('and nobody is there twice, or looks like somebody else', () => {
    forEveryHour((city, hour, layout, when) => {
      const { dress = {} } = lifeOf(city.id);
      const people = whoIsOut(getPeople(city.id), hour);
      const looks = [
        ...people.map(({ id, spriteKey }) => dress[id] ?? spriteKey),
        ...city.spots.filter(({ kind }) => kind === 'npc').map(({ spriteKey }) => spriteKey),
        ...(getChildren(city.id, hour)?.spriteKeys ?? []),
      ];
      const twice = looks.filter((key, i) => looks.indexOf(key) !== i);
      // Dorian and other rivals have one spot for every chapter; the engine shows one of them.
      assert.deepEqual(twice.filter((key) => people.some((person) => (dress[person.id] ?? person.spriteKey) === key)), [], when);
      assert.ok(people.every(({ spriteKey }) => CAST[spriteKey]), when);
    });
  });
});

describe('nobody who is needed is ever missing', () => {
  test('quest givers and card players are moved, never taken away, and stand where Tala can reach them', () => {
    for (const { id, spots } of WORLD_CITIES) {
      const layout = CITY_LAYOUTS[id];
      for (const [spotId, { hours }] of Object.entries(lifeOf(id).regulars ?? {})) {
        assert.equal(spots.find((spot) => spot.id === spotId)?.kind, 'npc', `${id}: ${spotId}`);
        for (const [hour, change] of Object.entries(hours)) {
          assert.ok(HOURS.includes(hour) && change, `${id}: ${spotId}, ${hour}`);
          if (change.x === undefined) continue;
          assert.ok(isWalkable(layout, change.x, change.y), `${id}: ${spotId}, ${hour}`);
          assert.ok(findPath(layout, layout.spawn, change).length > 0, `${id}: ${spotId}, ${hour}`);
        }
      }
    }
  });

  test('who talks to somebody finds them, and three people at least have a day of their own', () => {
    for (const { id } of WORLD_CITIES) {
      const people = getPeople(id);
      for (const hour of HOURS) {
        const out = whoIsOut(people, hour);
        for (const person of out) if (person.with) assert.ok(out.some((other) => other.id === person.with), `${id}: ${person.id}, ${hour}`);
      }
      const isElsewhere = ({ hours = {} }) => Object.values(hours).some((change) => change && (change.route || change.x !== undefined || change.lines));
      assert.ok(people.filter(isElsewhere).length >= 3, id);
    }
  });

  test('what they say fits into a bubble', () => {
    for (const { life = {} } of WORLD_CITIES.map(({ id }) => TOWN_SCENES[id])) {
      const said = [...(life.workers ?? []), life.children ?? {}].flatMap((person) => [person, ...Object.values(person.hours ?? {})]).filter(Boolean)
        .flatMap(({ lines = [], shouts = [], call, bye }) => [...lines, ...shouts, call, bye]).filter(Boolean);
      const greetings = Object.values(life.regulars ?? {}).flatMap(({ hours }) => Object.values(hours).map(({ greeting }) => greeting)).filter(Boolean);
      for (const line of [...said, ...greetings]) assert.ok(line.length <= 110 && !/['"]/.test(line), line);
    }
  });
});

describe('coming and going', () => {
  test('every town has ways out: a step on the ground, and one behind it that nobody can walk to', () => {
    for (const { id } of WORLD_CITIES) {
      const { ways } = lifeOf(id);
      assert.ok(Object.keys(ways).length >= 3, id);
      for (const [name, [[x, y], [beyondX, beyondY]]] of Object.entries(ways)) {
        assert.ok(isWalkable(CITY_LAYOUTS[id], x, y), `${id}: ${name}`);
        assert.ok(!isWalkable(CITY_LAYOUTS[id], beyondX, beyondY), `${id}: ${name}`);
        assert.ok(groundDistance(x, y, beyondX, beyondY) < 9, `${id}: ${name}`);
      }
      for (const { id: personId, home } of getPeople(id)) assert.ok(!home || ways[home], `${id}: ${personId}`);
    }
  });

  test('everybody can reach one from wherever they are, within half a minute', () => {
    const FAR = 7.4 * 30;
    forEveryHour(({ id }, hour, layout, when) => {
      const { ways } = lifeOf(id);
      const everybody = [...whoIsOut(getPeople(id), hour), { id: 'children', ...getChildren(id, hour) }];
      for (const person of everybody) {
        if (person.id === 'children' && !person.route) continue;
        for (const place of getPlaces(person)) {
          const way = findWay(layout, ways, person.home, place);
          assert.ok(way.path.length > 0 && way.length < FAR, `${when}: ${person.id} needs ${way.length}`);
          const end = way.path.at(-1);
          assert.ok(groundDistance(end.x, end.y, way.at.x, way.at.y) < 0.6, `${when}: ${person.id}`);
        }
      }
    });
  });

  const createFigure = (x, y) => ({ x, y, path: [], shownAs: 1, lookAt() {}, animate(dt, dx, dy) { this.moved = Math.hypot(dx, dy); } });
  const layout = CITY_LAYOUTS.port_solis;
  const { ways } = lifeOf('port_solis');

  test('whoever leaves can be seen until they are in the door, and gets there without a jump', () => {
    const figure = createFigure(28, 57);
    const way = findWay(layout, ways, undefined, figure);
    assert.deepEqual([way.at.x, way.at.y], ways.inn[0]);
    const passage = new Passage(figure, () => way, { isLeaving: true, delay: 0.5 });
    let steps = 0;
    while (!passage.update(1 / 30)) {
      assert.ok(figure.moved < 1.2, `a step of ${figure.moved}`);
      if (figure.shownAs < 1) assert.ok(groundDistance(figure.x, figure.y, way.at.x, way.at.y) < 4, 'faded in the street');
      assert.ok(++steps < 1000);
    }
    assert.equal(figure.shownAs, 0);
    assert.ok(Math.abs(figure.x - way.into.x) + Math.abs(figure.y - way.into.y) < 1e-6);
  });

  test('whoever comes steps out of the door, and one with a home comes from there', () => {
    const figure = createFigure(50, 60);
    const way = findWay(layout, ways, 'ship', { x: 50, y: 60 });
    const passage = new Passage(figure, () => way, {});
    assert.equal(figure.shownAs, 0);
    passage.update(1e-6);
    assert.ok(groundDistance(figure.x, figure.y, ...ways.ship[1]) < 0.01);
    while (!passage.update(1 / 30));
    assert.deepEqual([figure.x, figure.y, figure.shownAs], [...ways.ship[0], 1]);
  });
});

describe('the lamplighters', () => {
  const rounds = WORLD_CITIES.flatMap(({ id }) => {
    const lighters = whoIsOut(getPeople(id), 'evening').filter(({ route }) => isRound(route));
    return lighters.map((person) => ({ id, person, stops: readStops(person.route) }));
  });

  test('there is one in every town with lamps on posts or walls, only in the evening', () => {
    assert.deepEqual(rounds.map(({ id }) => id), ['port_solis', 'observatory_quarter', 'mist_hollow', 'stormwall_bastion']);
    for (const { id } of WORLD_CITIES) {
      for (const hour of ['morning', 'day', 'night']) assert.ok(!whoIsOut(getPeople(id), hour).some(({ route }) => isRound(route)), id);
    }
  });

  test('each lamp of a round is one of the scene, close to its stop, and is lit once', () => {
    for (const { id, stops } of rounds) {
      const lit = [];
      for (const { x, y, lights = [] } of stops) {
        for (const spot of lights) {
          const lamp = findLamp(TOWN_SCENES[id].windows, spot);
          assert.ok(Math.hypot(lamp.x - spot[0], lamp.y - spot[1]) < 0.05, `${id}: ${spot}`);
          assert.ok(['lantern', 'hearth'].includes(lamp.kind), `${id}: ${spot}`);
          assert.ok(Math.abs(lamp.x - x) < 12, `${id}: ${spot} is too far from ${x}, ${y}`);
          assert.ok(!lit.includes(lamp), `${id}: ${spot} twice`);
          // Out, its glass is dulled and nothing around it: a lamp has to say how large that is.
          const [glassX, glassY, w, h] = lamp.glass ?? [lamp.x, lamp.y, lamp.w, lamp.h];
          assert.ok(w > 0 && h > 0, `${id}: the glass of ${spot}`);
          if (lamp.on) assert.ok(TOWN_SCENES[id].things.some(({ name, float }) => name === lamp.on && float), `${id}: ${lamp.on}`);
          assert.ok(Math.abs(glassX - lamp.x) < 0.3 && Math.abs(glassY - lamp.y) < 0.6, `${id}: the glass of ${spot}`);
          lit.push(lamp);
        }
      }
    }
  });

  const windows = [{ x: 10, y: 10 }, { x: 20, y: 10 }, { x: 30, y: 10 }];
  const route = [[10, 50, { lights: [[10, 10]] }], [20, 50, { lights: [[20, 10], [30, 10]] }]];
  const follow = (done) => {
    const shares = new Map(windows.map((lamp) => [lamp, 1]));
    const figure = { x: 10, y: 50, path: [], moving: false, lookAt() {} };
    const round = new LampRound(figure, route, windows, (lamp, share) => shares.set(lamp, share), done);
    const wait = (seconds) => { for (let t = 0; t < seconds; t += 0.05) round.update(0.05); };
    return { figure, round, wait, getShares: () => windows.map((lamp) => shares.get(lamp)) };
  };

  test('the lamps go out, and catch one by one where somebody stands below them', () => {
    const { figure, round, wait, getShares } = follow(null);
    assert.deepEqual(getShares(), [1, 1, 1]);
    figure.moving = true;
    wait(1.2);
    assert.deepEqual(getShares(), [0, 0, 0], 'nobody has come to stand yet');
    figure.moving = false;
    wait(3);
    assert.deepEqual(getShares(), [1, 0, 0]);
    assert.equal(round.done, 1);
    figure.x = 20;
    wait(0.8);
    assert.ok(getShares()[1] > 0 && getShares()[2] === 0, 'one after the other');
    wait(3);
    assert.deepEqual(getShares(), [1, 1, 1]);
  });

  test('a round that was begun goes on, and when the evening is over nothing stays dark', () => {
    const { round, wait, getShares } = follow(1);
    assert.deepEqual(getShares(), [1, 0, 0]);
    round.finish();
    wait(4);
    assert.deepEqual(getShares(), [1, 1, 1]);
    assert.ok(round.isOver);
    assert.deepEqual(follow(2).getShares(), [1, 1, 1], 'all of it done');
  });
});
