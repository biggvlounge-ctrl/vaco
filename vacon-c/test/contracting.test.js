// Task #218 -- contracting/outsourcing + real attribution tiers. See
// server/contracting.js's own header for why these two belong in one
// task: attribution tiers only matter because an "actual" perpetrator
// and the person truly responsible can be two different people, and
// commissionHit is the one real mechanism that makes that possible.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const economy = require('../server/economy.js');
const worldStore = require('../server/worldStore.js');
const contracting = require('../server/contracting.js');
const crime = require('../server/crime.js');
const { getTraitId } = require('../server/traitDefinitions.js');

function world({ tick = 0 } = {}) {
  const w = {
    tick,
    seed: 'contracting-test',
    npcs: [],
    deceased: [],
    organizations: [],
    families: [],
    familyMemberships: [],
    entityOrganizationMemberships: [],
    communities: [],
    cities: [],
    entityTraits: [],
    entityState: [],
    habits: [],
    scheduleEvents: [],
    memories: [],
    relationships: [],
    historicalRecords: [],
    individualFinances: [],
    employmentRecords: [],
    crimeIncidents: [],
    inventory: [],
    properties: [],
    ownershipRecords: [],
    resources: [],
    marketListings: [],
    players: [],
    events: [],
    entityKnowledge: [],
    nextEntityId: 1,
  };
  economy.reseedIds(w);
  return w;
}

function person(w, id) {
  const npc = { id, status: 'active', communityId: null, home_property_id: null, traits: {} };
  w.npcs.push(npc);
  return npc;
}

function giveTrait(w, id, family, name, value) {
  w.entityTraits.push({
    id: w.entityTraits.length + 1, entity_id: id, trait_id: getTraitId(family, name), current_value: value,
  });
}

// A real, lopsided fight: the agent wins and the target's loserOutcome
// is deterministically 'defeated' at every tick checked (0-19) --
// confirmed directly rather than assumed, since contest.js's own
// pickWinner is a probability, not a guarantee.
function stackFight(w, agentId, targetId) {
  giveTrait(w, agentId, 'combat', 'Melee Skill', 90);
  giveTrait(w, agentId, 'physical', 'Strength', 90);
  giveTrait(w, targetId, 'combat', 'Melee Skill', 10);
  giveTrait(w, targetId, 'physical', 'Strength', 10);
  giveTrait(w, targetId, 'mental', 'Composure Under Fire', 10);
  giveTrait(w, targetId, 'physical', 'Pain Tolerance', 10);
}

// -- commissionHit ----------------------------------------------------

test('commissionHit refuses three real, distinct entities collapsed into fewer', () => {
  const w = world();
  person(w, 1); person(w, 2);
  assert.throws(
    () => contracting.commissionHit(w, {
      principalEntityId: 1, agentEntityId: 1, targetEntityId: 2, payment: 10,
    }),
    /three different entities/,
  );
});

test('commissionHit refuses a principal who cannot afford the payment', () => {
  const w = world();
  person(w, 1); person(w, 2); person(w, 3);
  economy.generateIndividualFinances(w, 1, { savings: 10, tick: 0 });
  assert.throws(
    () => contracting.commissionHit(w, {
      principalEntityId: 1, agentEntityId: 2, targetEntityId: 3, payment: 100,
    }),
    /cannot afford/,
  );
  // Refused before anything happens -- no money moved, no fight.
  assert.equal(w.crimeIncidents.length, 0);
});

test('a zero-influence stranger never complies, the identical deterministic shape directMission already has', () => {
  const w = world();
  person(w, 1); person(w, 2); person(w, 3);
  economy.generateIndividualFinances(w, 1, { savings: 1000, tick: 0 });
  worldStore.getOrCreateRelationship(w, 1, 2, 'social').influence = 0;

  for (let tick = 0; tick < 10; tick += 1) {
    const result = contracting.commissionHit(w, {
      principalEntityId: 1, agentEntityId: 2, targetEntityId: 3, payment: 100, tick,
    });
    assert.equal(result.complied, false);
    assert.equal(result.paid, false);
  }
  // A refusal costs nothing real -- the principal's savings are untouched.
  assert.equal(economy.getLatestFinances(w, 1).savings, 1000);
  assert.equal(w.crimeIncidents.length, 0);
});

test('a complied, won contract hit pays the agent, kills the target, and records the principal separately from the perpetrator', () => {
  const w = world();
  person(w, 1); person(w, 2); person(w, 3);
  economy.generateIndividualFinances(w, 1, { savings: 1000, tick: 0 });
  worldStore.getOrCreateRelationship(w, 1, 2, 'social').influence = 100;
  stackFight(w, 2, 3);

  const result = contracting.commissionHit(w, {
    principalEntityId: 1, agentEntityId: 2, targetEntityId: 3, payment: 100, tick: 0,
  });

  assert.equal(result.complied, true);
  assert.equal(result.paid, true);
  assert.equal(result.killed, true);
  assert.equal(result.contestResult.winnerId, 2);

  // The real, two-sided transfer.
  assert.equal(economy.getLatestFinances(w, 1).savings, 900, 'the principal paid the real price');
  assert.equal(economy.getLatestFinances(w, 2).savings, 100, 'the agent was really paid');

  // The target is really dead, through the real mortality path.
  assert.equal(w.deceased.some((n) => n.id === 3), true);
  assert.equal(w.npcs.some((n) => n.id === 3), false);

  assert.equal(w.crimeIncidents.length, 1);
  const incident = w.crimeIncidents[0];
  assert.equal(incident.perpetrator_entity_id, 2, 'the agent is who actually did it');
  assert.equal(incident.principal_entity_id, 1, 'the principal is a separate, real fact');
  assert.equal(incident.category, 'violent');
});

test('a hired hand who loses the fight kills nobody, and no crime is ever recorded', () => {
  const w = world();
  person(w, 1); person(w, 2); person(w, 3);
  economy.generateIndividualFinances(w, 1, { savings: 1000, tick: 0 });
  worldStore.getOrCreateRelationship(w, 1, 2, 'social').influence = 100;
  // The fight is stacked the OTHER way -- the target beats the agent.
  stackFight(w, 3, 2);

  const result = contracting.commissionHit(w, {
    principalEntityId: 1, agentEntityId: 2, targetEntityId: 3, payment: 100, tick: 0,
  });

  assert.equal(result.complied, true, 'the agent still agreed to try');
  assert.equal(result.paid, true, 'paid for trying, not for succeeding');
  assert.equal(result.killed, false);
  assert.equal(w.crimeIncidents.length, 0, 'a failed hit is not a crime');
  assert.equal(w.npcs.some((n) => n.id === 3), true, 'the target survives');
});

// -- attributionOf ------------------------------------------------------

test('attributionOf always exposes the real ground truth, regardless of tier', () => {
  const w = world();
  person(w, 1); person(w, 2); person(w, 3);
  economy.generateIndividualFinances(w, 1, { savings: 1000, tick: 0 });
  worldStore.getOrCreateRelationship(w, 1, 2, 'social').influence = 100;
  stackFight(w, 2, 3);
  contracting.commissionHit(w, {
    principalEntityId: 1, agentEntityId: 2, targetEntityId: 3, payment: 100, tick: 0,
  });

  const reading = crime.attributionOf(w, w.crimeIncidents[0].id);
  assert.deepEqual(reading.actual, { perpetratorId: 2, principalId: 1 });
});

test('attributionOf reads "known" only from a real state clearance, never from the victim\'s own belief', () => {
  const w = world();
  const incident = crime.recordCrime(w, {
    category: 'violent', perpetratorId: 10, victimId: 11, communityId: null, tick: 0,
  });
  incident.cleared = true;
  const reading = crime.attributionOf(w, incident.id);
  assert.equal(reading.tier, 'known');
  assert.equal(reading.believedPerpetratorId, 10);
});

test('attributionOf reads "suspected" from the real entity_knowledge row recordCrime already writes, when nobody has confirmed it', () => {
  const w = world();
  const incident = crime.recordCrime(w, {
    category: 'violent', perpetratorId: 10, victimId: 11, communityId: null, tick: 0,
  });
  // Not cleared -- recordCrime's own victim-knowledge block already
  // wrote a real belief for entity 11, which is what makes this
  // "suspected" rather than "unknown".
  assert.equal(incident.cleared, null);
  const reading = crime.attributionOf(w, incident.id);
  assert.equal(reading.tier, 'suspected');
  assert.equal(reading.believedPerpetratorId, 10);
  assert.ok(reading.belief);
});

test('attributionOf reads "unknown" when neither the state nor anybody else has a real answer', () => {
  const w = world();
  // perpetratorId null -- recordCrime's own victim-knowledge block
  // never fires (the real gate is perpetratorId !== null), so no
  // belief is ever written, which is the honest "truly nobody knows"
  // case rather than a contrived one.
  const incident = crime.recordCrime(w, {
    category: 'property', perpetratorId: null, victimId: 11, communityId: null, tick: 0,
  });
  const reading = crime.attributionOf(w, incident.id);
  assert.equal(reading.tier, 'unknown');
  assert.equal(reading.believedPerpetratorId, null);
});

test('an ordinary, uncontracted crime still has no principal at all', () => {
  const w = world();
  const incident = crime.recordCrime(w, {
    category: 'violent', perpetratorId: 10, victimId: 11, communityId: null, tick: 0,
  });
  assert.equal(incident.principal_entity_id, null);
  assert.equal(crime.attributionOf(w, incident.id).actual.principalId, null);
});
