// server/capacityRatings.js -- task #214, "real medical/coroner/
// law-enforcement capacity rating, distinct from presence." Read that
// file's own header first.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const capacityRatings = require('../server/capacityRatings.js');
const infrastructure = require('../server/infrastructure.js');
const policing = require('../server/policing.js');
const economy = require('../server/economy.js');
const territory = require('../server/territory.js');

let nextId = 970000;

function world({ tick = 1000 } = {}) {
  const worldState = {
    tick,
    npcs: [],
    deceased: [],
    communities: [],
    cities: [],
    organizations: [],
    families: [],
    familyMemberships: [],
    entityOrganizationMemberships: [],
    entityTraits: [],
    entityKnowledge: [],
    entityState: [],
    memories: [],
    relationships: [],
    historicalRecords: [],
    activeConditions: [],
    employmentRecords: [],
    individualFinances: [],
    crimeIncidents: [],
    territoryBlocks: [],
    properties: [],
    ownershipRecords: [],
    resources: [],
    marketListings: [],
    infrastructure: [],
    languages: [],
    entityLanguages: [],
    beliefs: [],
    nextEntityId: 1,
  };
  territory.reseedIds(worldState);
  economy.reseedIds(worldState);
  infrastructure.reseedIds(worldState);
  return worldState;
}

function person(worldState, communityId = null) {
  const npc = { id: nextId++, status: 'active', communityId, home_property_id: null };
  worldState.npcs.push(npc);
  return npc;
}

// A city, a community, residents, and whichever real infrastructure
// types the caller names.
function place(worldState, { residents = 10, types = [] } = {}) {
  const city = territory.generateCity(worldState, { name: `City ${nextId++}` });
  const community = territory.generateCommunity(worldState, { cityId: city.id });
  for (let i = 0; i < residents; i += 1) person(worldState, community.id);
  for (const { type, capacity, condition = 100 } of types) {
    infrastructure.generateInfrastructure(worldState, { cityId: city.id, type, capacity, condition });
  }
  return { city, community };
}

// -- infrastructure.capacityRatingFor -- the shared formula ------------

test('capacityRatingFor refuses a type it has no real calibration for', () => {
  const w = world();
  const { city } = place(w, { residents: 10 });
  assert.throws(
    () => infrastructure.capacityRatingFor(w, city.id, 10, 'schools'),
    /no real per-resident calibration/,
  );
});

test('policingCapacity reads exactly the same value through the shared formula as before', () => {
  // Task #214 moved this function's own body into
  // infrastructure.capacityRatingFor -- confirms the refactor changed
  // nothing a caller can observe.
  const w = world();
  const { city } = place(w, { residents: 100, types: [{ type: 'public_safety', capacity: 2 }] });
  assert.equal(
    policing.policingCapacity(w, city.id, 100),
    infrastructure.capacityRatingFor(w, city.id, 100, 'public_safety'),
  );
});

// -- medicalCapacityOf ---------------------------------------------------

test('medicalCapacityOf is unknown with no real hospital infrastructure, not zero', () => {
  const w = world();
  const { city } = place(w, { residents: 100 });
  assert.equal(capacityRatings.medicalCapacityOf(w, city.id), null);
});

test('medicalCapacityOf is a real, bounded 0..1 reading once real hospitals exist, scaled by condition and residents', () => {
  const w = world();
  const full = place(w, { residents: 1000, types: [{ type: 'hospitals', capacity: 2, condition: 100 }] });
  const decayed = place(w, { residents: 1000, types: [{ type: 'hospitals', capacity: 2, condition: 50 }] });
  const stretched = place(w, { residents: 10000, types: [{ type: 'hospitals', capacity: 2, condition: 100 }] });

  const a = capacityRatings.medicalCapacityOf(w, full.city.id);
  const b = capacityRatings.medicalCapacityOf(w, decayed.city.id);
  const c = capacityRatings.medicalCapacityOf(w, stretched.city.id);

  assert.equal(a, 0.8, '2 beds for 1,000 residents against the real 2.5-per-1,000 anchor');
  assert.ok(b < a, 'a decayed hospital should provide less');
  assert.ok(c < a, 'the same hospital stretched over ten times the people should provide less');
});

// -- coronerCapacityOf -- generalizes across the two real models -------

test('coronerCapacityOf is unknown when neither real model exists here', () => {
  const w = world();
  const { city } = place(w, { residents: 100 });
  assert.equal(capacityRatings.coronerCapacityOf(w, city.id), null);
});

test('coronerCapacityOf reads whichever real model this city actually has', () => {
  const w = world();
  const sheriffOnly = place(w, {
    residents: 1000, types: [{ type: 'public_safety', capacity: 20, condition: 100 }],
  });
  const examinerOnly = place(w, {
    residents: 1000, types: [{ type: 'hospitals', capacity: 2, condition: 100 }],
  });

  assert.equal(
    capacityRatings.coronerCapacityOf(w, sheriffOnly.city.id),
    policing.policingCapacity(w, sheriffOnly.city.id, 1000),
  );
  assert.equal(
    capacityRatings.coronerCapacityOf(w, examinerOnly.city.id),
    capacityRatings.medicalCapacityOf(w, examinerOnly.city.id),
  );
});

test('coronerCapacityOf reads the STRONGER of the two real models when a city has both, never an average', () => {
  const w = world();
  const { city } = place(w, {
    residents: 1000,
    types: [
      { type: 'public_safety', capacity: 2, condition: 100 },   // weaker real reading
      { type: 'hospitals', capacity: 2, condition: 100 },        // stronger real reading
    ],
  });

  const lawEnforcement = policing.policingCapacity(w, city.id, 1000);
  const medical = capacityRatings.medicalCapacityOf(w, city.id);
  assert.ok(medical > lawEnforcement, 'the fixture is supposed to make medical the stronger real reading');

  const coroner = capacityRatings.coronerCapacityOf(w, city.id);
  assert.equal(coroner, medical);
  assert.notEqual(coroner, (lawEnforcement + medical) / 2, 'coroner capacity is never an average of the two');
});
