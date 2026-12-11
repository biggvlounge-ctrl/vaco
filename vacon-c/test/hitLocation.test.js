// server/hitLocation.js -- task #226, first half: "hit-location
// damage." Read that file's own header first: this never touches
// groupFights.js#severityFor's own calibrated death/injury chances --
// it only decides WHERE an already-decided hit landed, and whether
// real, equipped, undamaged protection covering that spot softens it
// by exactly one step.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const hitLocation = require('../server/hitLocation.js');
const inventory = require('../server/inventory.js');
const salvage = require('../server/salvage.js');
const economy = require('../server/economy.js');

let nextId = 960000;

function world() {
  const w = {
    tick: 10,
    seed: 'hit-location-test',
    npcs: [],
    inventory: [],
    barterItems: [],
  };
  economy.reseedIds(w);
  return w;
}

function person(w) {
  const id = nextId += 1;
  w.npcs.push({ id, status: 'active' });
  return id;
}

function equip(w, entityId, itemName, condition = inventory.NEW_CONDITION) {
  salvage.registerItems(w);
  return inventory.give(w, { entityId, itemName, condition, equipped: true });
}

test('hitLocationFor always returns one of the three real locations, and is deterministic for the same occasion', () => {
  const w = world();
  const id = person(w);
  const first = hitLocation.hitLocationFor(w, { entityId: id, tick: 5, contestId: 'fixed' });
  const second = hitLocation.hitLocationFor(w, { entityId: id, tick: 5, contestId: 'fixed' });
  assert.ok(hitLocation.HIT_LOCATIONS.includes(first));
  assert.equal(first, second, 'the same real occasion must draw the same location');
});

test('hitLocationFor varies across many distinct occasions -- not a constant', () => {
  const w = world();
  const id = person(w);
  const seen = new Set();
  for (let tick = 0; tick < 200; tick += 1) {
    seen.add(hitLocation.hitLocationFor(w, { entityId: id, tick, contestId: 'varying' }));
  }
  assert.ok(seen.size > 1, 'two hundred distinct occasions drew only one real location');
});

test('downgradeForLocation never touches an already-unharmed outcome, and draws no location for it', () => {
  const w = world();
  const id = person(w);
  const result = hitLocation.downgradeForLocation(w, { entityId: id, severity: 'unharmed', tick: 1 });
  assert.deepEqual(result, { severity: 'unharmed', hitLocation: null, absorbedBy: null });
});

test('downgradeForLocation leaves severity unchanged when nothing real is equipped', () => {
  const w = world();
  const id = person(w);
  const result = hitLocation.downgradeForLocation(w, { entityId: id, severity: 'dead', tick: 1, contestId: 'bare' });
  assert.equal(result.severity, 'dead');
  assert.ok(hitLocation.HIT_LOCATIONS.includes(result.hitLocation));
  assert.equal(result.absorbedBy, null);
});

test('downgradeForLocation softens dead to injured when a real equipped shield covers the drawn torso hit, and degrades it', () => {
  const w = world();
  const id = person(w);
  equip(w, id, 'shield', 100);

  // Find a real tick where this entity's own draw lands on 'torso' --
  // deterministic by construction, never retried past finding one.
  let tick = 0;
  while (hitLocation.hitLocationFor(w, { entityId: id, tick, contestId: 'torso-search' }) !== 'torso') {
    tick += 1;
  }

  const result = hitLocation.downgradeForLocation(w, { entityId: id, severity: 'dead', tick, contestId: 'torso-search' });
  assert.equal(result.severity, 'injured', 'real torso coverage never softened a dead outcome');
  assert.equal(result.hitLocation, 'torso');
  assert.equal(result.absorbedBy, 'shield');

  const holding = inventory.findHolding(w, id, 'shield');
  assert.equal(holding.condition, 100 - hitLocation.WEAR_PER_HIT_ABSORBED, 'absorbing a real hit never wore the shield down');
});

test('downgradeForLocation never softens a hit to a location the equipped item does not cover', () => {
  const w = world();
  const id = person(w);
  equip(w, id, 'shield', 100); // shield covers torso only

  let tick = 0;
  while (hitLocation.hitLocationFor(w, { entityId: id, tick, contestId: 'head-search' }) !== 'head') {
    tick += 1;
  }

  const result = hitLocation.downgradeForLocation(w, { entityId: id, severity: 'dead', tick, contestId: 'head-search' });
  assert.equal(result.severity, 'dead', 'a shield protected a head hit it does not real-world cover');
  assert.equal(result.absorbedBy, null);
  assert.equal(inventory.findHolding(w, id, 'shield').condition, 100, 'an uninvolved shield still degraded');
});

test('downgradeForLocation never lets a shield at zero condition absorb a real hit', () => {
  const w = world();
  const id = person(w);
  equip(w, id, 'shield', 0);

  let tick = 0;
  while (hitLocation.hitLocationFor(w, { entityId: id, tick, contestId: 'broken-shield' }) !== 'torso') {
    tick += 1;
  }

  const result = hitLocation.downgradeForLocation(w, { entityId: id, severity: 'injured', tick, contestId: 'broken-shield' });
  assert.equal(result.severity, 'injured', 'a real shield with zero condition left absorbed a real hit');
  assert.equal(result.absorbedBy, null);
});
