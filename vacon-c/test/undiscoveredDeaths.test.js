// Task #219 -- undiscovered deaths: decomposition, delayed discovery,
// pre-confirmation rumor. See server/undiscoveredDeaths.js's own
// header for the real gap this closes: mortality.recordDeath told a
// family the instant somebody died, which is right for a witnessed
// death and wrong for the one real case nobody modelled -- a person
// who died alone, with nobody there to see it.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const mortality = require('../server/mortality.js');
const undiscoveredDeaths = require('../server/undiscoveredDeaths.js');
const grief = require('../server/grief.js');

function world({ tick = 36500 } = {}) {
  return {
    tick,
    npcs: [],
    deceased: [],
    organizations: [{ id: 100, type: 'government', assets: 10000, expenses: 0 }],
    families: [],
    familyMemberships: [],
    communities: [],
    entityTraits: [],
    entityKnowledge: [],
    beliefs: [],
    memories: [],
    relationships: [],
    historicalRecords: [],
    activeConditions: [],
    employmentRecords: [],
    individualFinances: [],
    resources: [],
    marketListings: [],
    governments: [],
    elections: [],
    votes: [],
    laws: [],
    publicOpinion: [],
    revolutions: [],
    undiscoveredDeaths: [],
  };
}

function person(w, id, { homePropertyId = null } = {}) {
  const npc = {
    id, status: 'active', home_property_id: homePropertyId, generation: 1,
    createdTick: w.tick - 70 * mortality.TICKS_PER_YEAR, updatedTick: w.tick,
  };
  w.npcs.push(npc);
  return npc;
}

function addToFamily(w, familyId, entityId, role) {
  w.familyMemberships.push({ id: w.familyMemberships.length + 1, family_id: familyId, entity_id: entityId, role });
}

// -- livesAlone -----------------------------------------------------------

test('livesAlone is not modelled at all without a real home', () => {
  const w = world();
  person(w, 1);
  assert.equal(undiscoveredDeaths.livesAlone(w, 1, null), null);
});

test('livesAlone is real and checkable once a real home exists', () => {
  const w = world();
  person(w, 1, { homePropertyId: 50 });
  assert.equal(undiscoveredDeaths.livesAlone(w, 1, 50), true);

  person(w, 2, { homePropertyId: 50 });
  assert.equal(undiscoveredDeaths.livesAlone(w, 1, 50), false);
});

// -- recordDeath's real branch ---------------------------------------------

test('a person who dies alone is not told about -- family notification is deferred', () => {
  const w = world();
  const victim = person(w, 1, { homePropertyId: 50 });
  const parent = person(w, 2);
  addToFamily(w, 10, victim.id, 'member');
  addToFamily(w, 10, parent.id, 'parent');

  mortality.recordDeath(w, { entityId: victim.id, cause: 'age', tick: 100 });

  assert.equal(w.undiscoveredDeaths.length, 1);
  assert.equal(w.undiscoveredDeaths[0].entityId, victim.id);
  assert.equal(w.undiscoveredDeaths[0].discoveredTick, null);

  // No grief memory yet -- nobody in the world knows they are dead.
  const griefMemories = w.memories.filter((m) => m.category === grief.GRIEF_CATEGORY);
  assert.equal(griefMemories.length, 0);

  // But the family DOES hold a real, certain "hasn't been seen" fact.
  const belief = w.entityKnowledge.find((k) => k.entity_id === parent.id && k.subject_entity_id === victim.id);
  assert.ok(belief, 'the family should already hold a real belief about the absence');
  assert.equal(belief.fact_type, 'known');
  assert.equal(belief.confidence_level, 1);
  assert.ok(!belief.fact_content.includes('died'), 'the belief must never claim death outright');
});

test('a death inside a shared household is told immediately -- somebody was there', () => {
  const w = world();
  const victim = person(w, 1, { homePropertyId: 50 });
  const cohabitant = person(w, 2, { homePropertyId: 50 });
  const parent = person(w, 3);
  addToFamily(w, 10, victim.id, 'member');
  addToFamily(w, 10, parent.id, 'parent');

  mortality.recordDeath(w, { entityId: victim.id, cause: 'age', tick: 100 });

  assert.equal(w.undiscoveredDeaths.length, 0);
  const griefMemories = w.memories.filter(
    (m) => m.entity_id === parent.id && m.category === grief.GRIEF_CATEGORY,
  );
  assert.equal(griefMemories.length, 1, 'the family should already know, the same tick');
  // The cohabitant is not family here and gets nothing from grief.js --
  // confirmed separately; this test is only about the parent's timing.
  void cohabitant;
});

test('a violent death is never undiscovered, even for somebody who lived alone', () => {
  const w = world();
  const victim = person(w, 1, { homePropertyId: 50 });
  const killer = person(w, 2);
  const parent = person(w, 3);
  addToFamily(w, 10, victim.id, 'member');
  addToFamily(w, 10, parent.id, 'parent');

  mortality.killEntity(w, { entityId: victim.id, killerId: killer.id, tick: 100 });

  assert.equal(w.undiscoveredDeaths.length, 0, 'the killer is a real witness');
  const griefMemories = w.memories.filter(
    (m) => m.entity_id === parent.id && m.category === grief.GRIEF_CATEGORY,
  );
  assert.equal(griefMemories.length, 1);
});

test('no real home at all falls back to immediate notification, the safe default', () => {
  const w = world();
  const victim = person(w, 1, { homePropertyId: null });
  const parent = person(w, 2);
  addToFamily(w, 10, victim.id, 'member');
  addToFamily(w, 10, parent.id, 'parent');

  mortality.recordDeath(w, { entityId: victim.id, cause: 'disease', tick: 100 });

  assert.equal(w.undiscoveredDeaths.length, 0);
  assert.equal(
    w.memories.filter((m) => m.entity_id === parent.id && m.category === grief.GRIEF_CATEGORY).length,
    1,
  );
});

// -- runDiscovery -----------------------------------------------------------

test('runDiscovery does nothing before the real delay has passed', () => {
  const w = world();
  const victim = person(w, 1, { homePropertyId: 50 });
  const parent = person(w, 2);
  addToFamily(w, 10, victim.id, 'member');
  addToFamily(w, 10, parent.id, 'parent');
  mortality.recordDeath(w, { entityId: victim.id, cause: 'age', tick: 100 });

  const events = undiscoveredDeaths.runDiscovery(w, 100 + undiscoveredDeaths.UNDISCOVERED_DEATH_DELAY_TICKS - 1);
  assert.deepEqual(events, []);
  assert.equal(w.undiscoveredDeaths[0].discoveredTick, null);
  assert.equal(
    w.memories.filter((m) => m.entity_id === parent.id && m.category === grief.GRIEF_CATEGORY).length,
    0,
  );
});

test('runDiscovery notifies the family for real, exactly once the delay has passed', () => {
  const w = world();
  const victim = person(w, 1, { homePropertyId: 50 });
  const parent = person(w, 2);
  addToFamily(w, 10, victim.id, 'member');
  addToFamily(w, 10, parent.id, 'parent');
  mortality.recordDeath(w, { entityId: victim.id, cause: 'age', tick: 100 });

  const discoveryTick = 100 + undiscoveredDeaths.UNDISCOVERED_DEATH_DELAY_TICKS;
  const events = undiscoveredDeaths.runDiscovery(w, discoveryTick);

  assert.equal(events.length, 1);
  assert.equal(events[0].type, 'death_discovered');
  assert.equal(events[0].entityId, victim.id);
  assert.equal(events[0].daysUndiscovered, undiscoveredDeaths.UNDISCOVERED_DEATH_DELAY_TICKS);

  assert.equal(w.undiscoveredDeaths[0].discoveredTick, discoveryTick);
  const griefMemories = w.memories.filter(
    (m) => m.entity_id === parent.id && m.category === grief.GRIEF_CATEGORY,
  );
  assert.equal(griefMemories.length, 1, 'the family is told once discovery actually happens');
  assert.equal(griefMemories[0].importance, 30, 'age-cause significance, unchanged by the delay');

  // Re-running does not notify a second time -- the seventh standing
  // rule's own shape.
  const again = undiscoveredDeaths.runDiscovery(w, discoveryTick + 1);
  assert.deepEqual(again, []);
  assert.equal(
    w.memories.filter((m) => m.entity_id === parent.id && m.category === grief.GRIEF_CATEGORY).length,
    1,
  );
});
