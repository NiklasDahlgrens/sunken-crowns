// The areas of the game only meet through ids: a sprite key in a contract, a sound name in a screen, a card in a
// prize list. A typo in one of them fails silently or late in the browser, so every id is looked up here.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installStorage } from './helpers/browserless.mjs';

installStorage();
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = (file) => readFile(path.join(root, file), 'utf8');

const { CHAPTERS } = await import('../src/data/chapters.js');
const { CONTRACTS } = await import('../src/data/contracts.js');
const { ITEMS } = await import('../src/data/items.js');
const { ENEMY_ARCHETYPES, HERO_DEFS, SKILLS } = await import('../src/data/roster.js');
const { TOWNSFOLK } = await import('../src/data/townsfolk.js');
const { BOOSTER_PACKS, TRIAD_CARDS, TRIAD_CHALLENGERS, TRIAD_TOURNAMENTS } = await import('../src/data/triad.js');
const { ACHIEVEMENTS, QUESTS, WORLD_CITIES, WORLD_SHOPS } = await import('../src/data/worldData.js');

const AREAS = {
  ACHIEVEMENTS, BOOSTER_PACKS, CHAPTERS, CONTRACTS, ENEMY_ARCHETYPES, HERO_DEFS, ITEMS, QUESTS, SKILLS, TOWNSFOLK,
  TRIAD_CARDS, TRIAD_CHALLENGERS, TRIAD_TOURNAMENTS, WORLD_CITIES, WORLD_SHOPS,
};

/** Every value stored under `field`, anywhere in the content, with the place it was found. */
function valuesOf(field) {
  const found = [];
  const walk = (value, place, seen) => {
    if (!value || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    for (const [key, child] of Object.entries(value)) {
      const where = `${place}.${Array.isArray(value) ? child?.id || key : key}`;
      if (key === field) found.push(...[child].flat().filter(Boolean).map((id) => ({ id, where })));
      else walk(child, where, seen);
    }
  };
  for (const [name, content] of Object.entries(AREAS)) walk(content, name, new Set());
  return found;
}

function assertAllKnown(references, isKnown) {
  assert.ok(references.length > 0, 'the content uses this kind of id');
  const unknown = references.filter(({ id }) => !isKnown(id)).map(({ id, where }) => `${id} (${where})`);
  assert.deepEqual([...new Set(unknown)], []);
}

async function gameSources() {
  const files = await readdir(path.join(root, 'src'), { recursive: true });
  return Promise.all(files.filter((file) => file.endsWith('.js')).map((file) => source(path.join('src', file))));
}

/** The files of the battle engine as one text. */
async function battleSources() {
  const files = await readdir(path.join(root, 'src/battle'));
  return (await Promise.all(files.map((file) => source(path.join('src/battle', file))))).join('\n');
}

const mentions = (text, id) => new RegExp(`(['"\`])${id}\\1|\\b${id}\\s*:`).test(text);

test('every sprite the content asks for is cut from the art', async () => {
  const { CAST } = await import('../src/data/spriteCast.js');
  assertAllKnown(valuesOf('spriteKey'), (id) => Object.hasOwn(CAST, id));
});

test('every skill effect has a picture', async () => {
  const battle = await battleSources();
  assertAllKnown(valuesOf('vfx'), (id) => mentions(battle, id) || id === 'slash');
});

test('every sound that is played exists', async () => {
  const { sfx } = await import('../src/sfx.js');
  const played = (await gameSources()).flatMap((text) => [...text.matchAll(/\bsfx\??\.(\w+)\??\.?\(/g)].map((m) => m[1]));
  assert.ok(played.length > 0);
  assert.deepEqual([...new Set(played)].filter((name) => typeof sfx[name] !== 'function'), []);
});

test('rewards, shops and prizes only name things that exist', () => {
  const exists = {
    item: ITEMS,
    items: ITEMS,
    firstWinItem: ITEMS,
    card: TRIAD_CARDS,
    prizeCard: TRIAD_CARDS,
    deck: TRIAD_CARDS,
    prizePack: BOOSTER_PACKS,
    questId: QUESTS,
    shopId: WORLD_SHOPS,
    recruitHeroId: HERO_DEFS,
    archetype: ENEMY_ARCHETYPES,
    challengerId: Object.fromEntries(TRIAD_CHALLENGERS.map((c) => [c.id, c])),
    tournamentId: Object.fromEntries(TRIAD_TOURNAMENTS.map((t) => [t.id, t])),
    chapterId: Object.fromEntries(CHAPTERS.map((c) => [c.id, c])),
    cityId: Object.fromEntries(WORLD_CITIES.map((c) => [c.id, c])),
  };
  for (const [field, known] of Object.entries(exists)) {
    const references = valuesOf(field).map(({ id, where }) => ({ id: id.id ?? id, where: `${where}, ${field}` }));
    assertAllKnown(references, (id) => Object.hasOwn(known, id));
  }
});

test('ids are unique, so saves can rely on them', () => {
  const spots = WORLD_CITIES.flatMap((city) => city.spots);
  const secrets = WORLD_CITIES.flatMap((city) => [city.secretSpot, ...(city.extraSecrets || [])]).filter(Boolean);
  const people = Object.values(TOWNSFOLK).flat();
  const lists = { ACHIEVEMENTS, CHAPTERS, CONTRACTS, TRIAD_CHALLENGERS, TRIAD_TOURNAMENTS, WORLD_CITIES, spots, secrets, people };
  for (const [name, list] of Object.entries(lists)) {
    const ids = list.map((entry) => entry.id);
    assert.ok(ids.every((id) => id !== undefined), `${name}: every entry has an id`);
    assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], `${name}: no id is used twice`);
  }
  for (const [name, table] of Object.entries({ BOOSTER_PACKS, ITEMS, QUESTS, SKILLS, TRIAD_CARDS, WORLD_SHOPS })) {
    for (const [key, entry] of Object.entries(table)) assert.equal(entry.id, key, `${name}.${key} carries its own id`);
  }
});
