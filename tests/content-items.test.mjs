import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACCESSORY_TYPES, ARMOR_TYPES, ITEMS, WEAPON_TYPES, scoreItemForHero } from '../src/data/items.js';
import { HERO_DEFS } from '../src/data/roster.js';

const TYPES = { weapon: WEAPON_TYPES, armor: ARMOR_TYPES, accessory: ACCESSORY_TYPES };
const PRICES = { common: [45, 165], rare: [190, 280], epic: [310, 620] };
const RARITIES = Object.keys(PRICES);
const STATS = ['maxHp', 'maxMp', 'atk', 'mag', 'def', 'res', 'spd', 'mov', 'jmp', 'crit'];

const itemsOfType = (type, rarity) =>
  Object.values(ITEMS).filter((item) => item.itemType === type && item.rarity === rarity);

test('every item has a slot, a type, a fair price, real stats and a line of text', () => {
  for (const [id, item] of Object.entries(ITEMS)) {
    assert.equal(item.id, id);
    assert.ok(TYPES[item.slot]?.[item.itemType], `${id}: ${item.slot}/${item.itemType}`);
    const [lowest, highest] = PRICES[item.rarity];
    assert.ok(item.price >= lowest && item.price <= highest, `${id}: ${item.rarity} for ${item.price} G`);
    assert.ok(Object.keys(item.stats).length > 0, id);
    for (const [stat, value] of Object.entries(item.stats)) {
      assert.ok(STATS.includes(stat) && Number.isInteger(value) && value > 0, `${id}: ${stat} ${value}`);
    }
    assert.ok(item.name && item.desc, id);
    assert.doesNotMatch(item.name + item.desc, /['"]/, `${id}: use typographic quotes`);
  }
});

test('every weapon type and armor class comes in common, rare and epic', () => {
  for (const type of [...Object.keys(WEAPON_TYPES), ...Object.keys(ARMOR_TYPES)]) {
    for (const rarity of RARITIES) assert.ok(itemsOfType(type, rarity).length > 0, `no ${rarity} ${type}`);
  }
});

test('a rarer weapon is always an upgrade for the heroes who can wield it', () => {
  for (const hero of Object.values(HERO_DEFS)) {
    for (const type of hero.weaponTypes) {
      const [common, rare, epic] = RARITIES.map((rarity) =>
        itemsOfType(type, rarity).map((item) => scoreItemForHero(item.id, hero))
      );
      assert.ok(Math.max(...common) < Math.min(...rare), `${hero.id}: rare ${type}`);
      assert.ok(Math.max(...rare) < Math.min(...epic), `${hero.id}: epic ${type}`);
    }
  }
});
