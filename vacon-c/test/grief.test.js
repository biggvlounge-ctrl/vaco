// Task #217 — family notification + grief/justice/revenge reaction
// system. See server/grief.js's own header for the two real gaps this
// closes and the one that turned out not to be a gap at all.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const grief = require('../server/grief.js');
const mortality = require('../server/mortality.js');
const worldStore = require('../server/worldStore.js');

let nextId = 900000;

function world({ tick = 100 } = {}) {
  const worldState = {
    tick,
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
    entityKnowledge: [],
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
    nextEntityId: 1,
  };
  return worldState;
}

function person(id, { communityId = null, familyId = null, role = 'member' } = {}) {
  if (familyId !== null) {
    return { id, status: 'active', communityId, familyMembership: { familyId, role } };
  }
  return { id, status: 'active', communityId };
}

function addToFamily(worldState, familyId, entityId, role) {
  worldState.familyMemberships.push({
    id: nextId += 1, family_id: familyId, entity_id: entityId, role,
  });
}

// -- family notification --------------------------------------------------

test('every living family member is told, regardless of cause', () => {
  const w = world();
  const victim = person(1);
  const sibling = person(2);
  const stranger = person(3);
  w.npcs.push(victim, sibling, stranger);
  addToFamily(w, 10, victim.id, 'member');
  addToFamily(w, 10, sibling.id, 'sibling');

  mortality.recordDeath(w, { entityId: victim.id, cause: 'disease', tick: 50 });

  const siblingMemories = w.memories.filter((m) => m.entity_id === sibling.id);
  assert.equal(siblingMemories.length, 1, 'the sibling should have one real grief memory');
  assert.equal(siblingMemories[0].category, grief.GRIEF_CATEGORY);
  assert.equal(siblingMemories[0].emotion_level, -55, 'disease significance (55), negated');
  assert.equal(siblingMemories[0].importance, 55);
  assert.deepEqual(siblingMemories[0].related_entity_ids, [victim.id]);

  const strangerMemories = w.memories.filter((m) => m.entity_id === stranger.id);
  assert.equal(strangerMemories.length, 0, 'somebody outside the family should learn nothing');
});

test('a violent death carries the killer in the memory, not just the loss', () => {
  const w = world();
  const victim = person(1);
  const parent = person(2);
  const killer = person(3);
  w.npcs.push(victim, parent, killer);
  addToFamily(w, 20, victim.id, 'member');
  addToFamily(w, 20, parent.id, 'parent');

  mortality.killEntity(w, { entityId: victim.id, killerId: killer.id, tick: 60 });

  const parentMemories = w.memories.filter((m) => m.entity_id === parent.id);
  assert.equal(parentMemories.length, 1);
  assert.equal(parentMemories[0].importance, 70, 'violence significance');
  assert.deepEqual(parentMemories[0].related_entity_ids, [victim.id, killer.id]);
});

test('a dead person with no real family notifies nobody, and does not throw', () => {
  const w = world();
  const victim = person(1);
  w.npcs.push(victim);
  assert.doesNotThrow(() => mortality.recordDeath(w, { entityId: victim.id, cause: 'age', tick: 70 }));
  assert.equal(w.memories.length, 0);
});

// -- revenge, gated on real clearance --------------------------------------

test('an uncleared incident raises nobody\'s conflict toward the killer', () => {
  const w = world();
  const parent = person(1);
  w.npcs.push(parent);
  w.familyMemberships.push({ id: nextId += 1, family_id: 30, entity_id: parent.id, role: 'parent' });
  w.deceased.push({ id: 2 });

  const incident = {
    id: 1, category: 'violent', perpetrator_entity_id: 3, victim_entity_id: 2,
    cleared: false, severity: 70, community_id: null, investigated_tick: 70,
  };
  const result = grief.reactToClearance(w, { incident, tick: 70 });
  assert.deepEqual(result, []);
  assert.equal(w.relationships.length, 0);
});

test('a cleared homicide raises the real family\'s conflict toward the known killer', () => {
  const w = world();
  const parent = person(1);
  const killer = person(3);
  w.npcs.push(parent, killer);
  w.familyMemberships.push({ id: nextId += 1, family_id: 30, entity_id: parent.id, role: 'parent' });
  // The victim's own real family_memberships row is what `familyIdFor`
  // reads -- present even though they are dead, removed from `npcs`,
  // only in `deceased`.
  w.familyMemberships.push({ id: nextId += 1, family_id: 30, entity_id: 2, role: 'member' });
  w.deceased.push({ id: 2 });

  const incident = {
    id: 1, category: 'violent', perpetrator_entity_id: killer.id, victim_entity_id: 2,
    cleared: true, severity: 70, community_id: null, investigated_tick: 70,
  };
  grief.reactToClearance(w, { incident, tick: 70 });

  const rel = worldStore.getOrCreateRelationship(w, parent.id, killer.id, 'enemy');
  assert.equal(rel.conflict, 70, 'the real incident severity, not an invented number');

  const revengeMemories = w.memories.filter(
    (m) => m.entity_id === parent.id && m.related_entity_ids.includes(killer.id),
  );
  assert.equal(revengeMemories.length, 1, 'the family now knows who did it');
});

test('a cleared assault whose victim is still alive is left alone', () => {
  const w = world();
  const parent = person(1);
  const victim = person(2);
  const killer = person(3);
  w.npcs.push(parent, victim, killer);
  w.familyMemberships.push({ id: nextId += 1, family_id: 30, entity_id: parent.id, role: 'parent' });
  w.familyMemberships.push({ id: nextId += 1, family_id: 30, entity_id: victim.id, role: 'member' });
  // Not deceased -- an ordinary cleared assault, the kind
  // `recordEscalation` produces every day, where the victim is alive
  // and already has their own real conflict toward the perpetrator.

  const incident = {
    id: 1, category: 'violent', perpetrator_entity_id: killer.id, victim_entity_id: victim.id,
    cleared: true, severity: 70, community_id: null, investigated_tick: 70,
  };
  const result = grief.reactToClearance(w, { incident, tick: 70 });
  assert.deepEqual(result, [], 'a living victim\'s own family should not be dragged into this');
  assert.equal(w.relationships.length, 0);
});

test('a domestic homicide (same family) uses its own real severity, not violent\'s', () => {
  const w = world();
  const parent = person(1);
  w.npcs.push(parent);
  w.familyMemberships.push({ id: nextId += 1, family_id: 30, entity_id: parent.id, role: 'parent' });
  w.familyMemberships.push({ id: nextId += 1, family_id: 30, entity_id: 2, role: 'member' });
  w.deceased.push({ id: 2 });

  const incident = {
    id: 1, category: 'domestic', perpetrator_entity_id: 3, victim_entity_id: 2,
    cleared: true, severity: 65, community_id: null, investigated_tick: 70,
  };
  grief.reactToClearance(w, { incident, tick: 70 });
  const rel = worldStore.getOrCreateRelationship(w, parent.id, 3, 'enemy');
  assert.equal(rel.conflict, 65);
});
