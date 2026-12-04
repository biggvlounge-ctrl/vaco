// server/companions.js — task #186, "animal companions (dogs and
// other controllable animals) for defense/companionship." See that
// file's own header: a companion is an ordinary real item (the same
// shape `vehicles.js`/`media.js#WALKIE_TALKIE_ITEM` already
// established), `dog` is real defense and `cat` is real companionship
// only, and the deterrence check is the individual-scale sibling of
// `heists.targetDefenseOf` rather than a touch to
// `keys.resolveAggression`.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const companions = require('../server/companions.js');
const inventory = require('../server/inventory.js');

function world() {
  return {
    tick: 1000,
    npcs: [],
    inventory: [],
    barterItems: [],
  };
}

function person(w, id) {
  w.npcs.push({ id });
  return id;
}

test('registerCompanionItems registers both real species under the real livestock category, idempotently', () => {
  const w = world();
  companions.registerCompanionItems(w);
  companions.registerCompanionItems(w);
  const dog = w.barterItems.find((i) => i.name === 'dog');
  const cat = w.barterItems.find((i) => i.name === 'cat');
  assert.ok(dog && cat);
  assert.equal(dog.category, 'livestock');
  assert.equal(cat.category, 'livestock');
  assert.equal(w.barterItems.filter((i) => i.name === 'dog').length, 1);
});

test('adoptCompanion refuses an unreal species', () => {
  const w = world();
  person(w, 1);
  assert.throws(() => companions.adoptCompanion(w, 1, 'wolf'), /must be one of/);
});

test('adoptCompanion refuses an entity that is not among the living', () => {
  const w = world();
  assert.throws(() => companions.adoptCompanion(w, 99, 'dog'), /not among the living/);
});

test('adoptCompanion gives a real, already-equipped companion item', () => {
  const w = world();
  person(w, 1);
  const result = companions.adoptCompanion(w, 1, 'dog', { tick: 10 });
  assert.equal(result.adopted, true);
  const holding = inventory.findHolding(w, 1, 'dog');
  assert.ok(holding);
  assert.equal(holding.equipped, true);
  assert.equal(holding.quantity, 1);
});

test('adoptCompanion refuses a second real companion while one is already equipped', () => {
  const w = world();
  person(w, 1);
  companions.adoptCompanion(w, 1, 'dog');
  const second = companions.adoptCompanion(w, 1, 'cat');
  assert.equal(second.adopted, false);
  assert.match(second.reason, /already has/);
});

test('adoptCompanion refuses when carrying too much to take one on (task #34)', () => {
  const w = world();
  person(w, 1);
  // BASE_CAPACITY is 10 — fill it with an ordinary real sourced item.
  inventory.give(w, { entityId: 1, itemName: 'Hammer', quantity: 10 });
  const result = companions.adoptCompanion(w, 1, 'dog');
  assert.equal(result.adopted, false);
  assert.match(result.reason, /carrying too much/);
});

test('equippedCompanionOf and hasCompanion are null/false until a real companion is actually equipped', () => {
  const w = world();
  person(w, 1);
  assert.equal(companions.equippedCompanionOf(w, 1), null);
  assert.equal(companions.hasCompanion(w, 1), false);

  companions.adoptCompanion(w, 1, 'cat');
  assert.equal(companions.equippedCompanionOf(w, 1), 'cat');
  assert.equal(companions.hasCompanion(w, 1), true);
});

test('a companion in a bag, not equipped, provides nothing real', () => {
  const w = world();
  person(w, 1);
  companions.registerCompanionItems(w);
  inventory.give(w, { entityId: 1, itemName: 'dog', quantity: 1, equipped: false });
  assert.equal(companions.hasCompanion(w, 1), false);
  assert.equal(companions.hasDefenseCompanion(w, 1), false);
});

test('only a real equipped dog is defense-capable — a cat never is', () => {
  const w = world();
  person(w, 1);
  person(w, 2);
  companions.adoptCompanion(w, 1, 'dog');
  companions.adoptCompanion(w, 2, 'cat');
  assert.equal(companions.hasDefenseCompanion(w, 1), true);
  assert.equal(companions.hasDefenseCompanion(w, 2), false);
  // Both are real companionship, regardless of defense capability.
  assert.equal(companions.hasCompanion(w, 1), true);
  assert.equal(companions.hasCompanion(w, 2), true);
});

test('deterredByCompanion is false, with no seeded draw at all, for anyone without a real equipped dog', () => {
  const w = world();
  person(w, 1);
  // No `worldState.seed` and no companion at all — if this read a
  // seeded draw unconditionally it would still return a real boolean,
  // but checking `hasDefenseCompanion` first means nothing here can
  // throw even on a minimal fixture.
  assert.equal(companions.deterredByCompanion(w, 1, { tick: 500 }), false);
});

test('deterredByCompanion is deterministic for a real equipped dog, same victim and tick', () => {
  const w = world();
  person(w, 1);
  companions.adoptCompanion(w, 1, 'dog');
  const first = companions.deterredByCompanion(w, 1, { tick: 500 });
  const second = companions.deterredByCompanion(w, 1, { tick: 500 });
  assert.equal(first, second);
});

test('deterredByCompanion varies across real ticks rather than always landing the same way', () => {
  const w = world();
  person(w, 1);
  companions.adoptCompanion(w, 1, 'dog');
  const outcomes = new Set();
  for (let tick = 0; tick < 40; tick += 1) {
    outcomes.add(companions.deterredByCompanion(w, 1, { tick }));
  }
  assert.deepEqual([...outcomes].sort(), [false, true]);
});
