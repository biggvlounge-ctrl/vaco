// server/incarceratedFamily.js -- task #234's real family/associate
// support mission for a currently incarcerated person. Read that
// file's own header first, especially why no new release mechanic or
// new resource/evidence model is invented.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const incarceratedFamily = require('../server/incarceratedFamily.js');
const worldStore = require('../server/worldStore.js');
const missions = require('../server/missions.js');

let nextId = 970000;
let nextFamilyId = 1;

function world() {
  return {
    tick: 50,
    seed: 'incarcerated-family-test',
    npcs: [],
    families: [],
    familyMemberships: [],
    relationships: [],
    employmentRecords: [],
    individualFinances: [],
    properties: [],
    missions: [],
    memories: [],
  };
}

function person(w, { status = 'active' } = {}) {
  const id = nextId++;
  w.npcs.push({ id, status, name: `npc-${id}` });
  return id;
}

function prison(w) {
  const id = nextId++;
  w.properties.push({ id, landmark_category: 'prison', name: `prison-${id}` });
  return id;
}

function caseFixture(w, { defendantId, prisonPropertyId = null }) {
  return {
    defendant_entity_id: defendantId, category: 'theft', prison_property_id: prisonPropertyId,
  };
}

function putInFamily(w, { aId, bId }) {
  const familyId = nextFamilyId++;
  w.families.push({ id: familyId, surname: 'Test' });
  w.familyMemberships.push({ entity_id: aId, family_id: familyId, role: 'child' });
  w.familyMemberships.push({ entity_id: bId, family_id: familyId, role: 'sibling' });
}

let nextFinanceTick = 10000;
function setSavings(w, entityId, amount) {
  w.individualFinances.push({
    entity_id: entityId, savings: amount, income: 0, debt: 0, assets: 0, tick: nextFinanceTick++,
  });
}

// ---------------------------------------------------------------------------
// notifyFamilyOfImprisonment
// ---------------------------------------------------------------------------

test('notifyFamilyOfImprisonment writes a real memory to every living real family member', () => {
  const w = world();
  const inmate = person(w);
  const sibling = person(w);
  putInFamily(w, { aId: inmate, bId: sibling });

  incarceratedFamily.notifyFamilyOfImprisonment(w, caseFixture(w, { defendantId: inmate }), w.tick);

  const memory = w.memories.find((m) => m.entity_id === sibling);
  assert.ok(memory);
  assert.ok(memory.related_entity_ids.includes(inmate));
  assert.ok(memory.description.includes('sentenced'));
});

test('notifyFamilyOfImprisonment writes nothing for a person with no real family at all', () => {
  const w = world();
  const inmate = person(w);
  incarceratedFamily.notifyFamilyOfImprisonment(w, caseFixture(w, { defendantId: inmate }), w.tick);
  assert.deepEqual(w.memories, []);
});

// ---------------------------------------------------------------------------
// maybeOfferSupportMission
// ---------------------------------------------------------------------------

test('maybeOfferSupportMission does nothing when the conviction named no real prison', () => {
  const w = world();
  const inmate = person(w);
  setSavings(w, inmate, 0);
  const result = incarceratedFamily.maybeOfferSupportMission(w, caseFixture(w, { defendantId: inmate }), { tick: w.tick });
  assert.equal(result, null);
  assert.deepEqual(w.missions, []);
});

test('maybeOfferSupportMission does nothing while the inmate still has real savings', () => {
  const w = world();
  const inmate = person(w);
  const prisonId = prison(w);
  setSavings(w, inmate, 25);
  const result = incarceratedFamily.maybeOfferSupportMission(
    w, caseFixture(w, { defendantId: inmate, prisonPropertyId: prisonId }), { tick: w.tick },
  );
  assert.equal(result, null);
});

test('maybeOfferSupportMission generates a real mission once the inmate\'s real savings run out', () => {
  const w = world();
  const inmate = person(w);
  const prisonId = prison(w);
  setSavings(w, inmate, 0);
  const mission = incarceratedFamily.maybeOfferSupportMission(
    w, caseFixture(w, { defendantId: inmate, prisonPropertyId: prisonId }), { tick: w.tick },
  );
  assert.ok(mission);
  assert.equal(mission.location_property_id, prisonId);
  assert.ok(mission.objective.includes(`entity ${inmate}`));
});

test('maybeOfferSupportMission refuses to double up on an already-open mission for the same inmate', () => {
  const w = world();
  const inmate = person(w);
  const prisonId = prison(w);
  setSavings(w, inmate, 0);
  const caseRow = caseFixture(w, { defendantId: inmate, prisonPropertyId: prisonId });
  const first = incarceratedFamily.maybeOfferSupportMission(w, caseRow, { tick: w.tick });
  assert.ok(first);
  const second = incarceratedFamily.maybeOfferSupportMission(w, caseRow, { tick: w.tick + 1 });
  assert.equal(second, null);
});

// ---------------------------------------------------------------------------
// resolveViaSupport -- real family/associate gating, real transfer
// ---------------------------------------------------------------------------

function openSupportMission(w, { inmate, prisonId }) {
  setSavings(w, inmate, 0);
  const caseRow = caseFixture(w, { defendantId: inmate, prisonPropertyId: prisonId });
  const mission = incarceratedFamily.maybeOfferSupportMission(w, caseRow, { tick: w.tick });
  w.npcs.find((n) => n.id === inmate).status = 'imprisoned';
  return mission;
}

test('resolveViaSupport refuses a sender with no real family or associate tie to the inmate', () => {
  const w = world();
  const inmate = person(w);
  const prisonId = prison(w);
  const mission = openSupportMission(w, { inmate, prisonId });
  const stranger = person(w);
  setSavings(w, stranger, 1000);
  missions.acceptMission(w, mission.id, stranger);

  assert.throws(
    () => incarceratedFamily.resolveViaSupport(w, mission.id, stranger, { tick: w.tick }),
    /no real family or associate tie/,
  );
});

test('resolveViaSupport refuses once the inmate is no longer really imprisoned', () => {
  const w = world();
  const inmate = person(w);
  const sibling = person(w);
  putInFamily(w, { aId: inmate, bId: sibling });
  const prisonId = prison(w);
  const mission = openSupportMission(w, { inmate, prisonId });
  w.npcs.find((n) => n.id === inmate).status = 'active'; // released since
  setSavings(w, sibling, 1000);
  missions.acceptMission(w, mission.id, sibling);

  assert.throws(
    () => incarceratedFamily.resolveViaSupport(w, mission.id, sibling, { tick: w.tick }),
    /not currently, really imprisoned/,
  );
});

test('resolveViaSupport moves real money from a real family member to the real inmate, and bumps real trust', () => {
  const w = world();
  const inmate = person(w);
  const sibling = person(w);
  putInFamily(w, { aId: inmate, bId: sibling });
  const prisonId = prison(w);
  const mission = openSupportMission(w, { inmate, prisonId });
  setSavings(w, sibling, 1000);
  missions.acceptMission(w, mission.id, sibling);

  const result = incarceratedFamily.resolveViaSupport(w, mission.id, sibling, { tick: w.tick });
  assert.equal(result.mission.status, 'completed');

  const senderFinances = w.individualFinances.filter((f) => f.entity_id === sibling).pop();
  const inmateFinances = w.individualFinances.filter((f) => f.entity_id === inmate).pop();
  assert.equal(senderFinances.savings, 1000 - incarceratedFamily.SUPPORT_AMOUNT);
  assert.equal(inmateFinances.savings, incarceratedFamily.SUPPORT_AMOUNT);

  const relationship = worldStore.findRelationship(w, sibling, inmate);
  assert.ok(relationship.trust > 0);
});

test('resolveViaSupport allows a real associate -- any existing relationship -- not only family', () => {
  const w = world();
  const inmate = person(w);
  const associate = person(w);
  worldStore.getOrCreateRelationship(w, associate, inmate, 'friend');
  const prisonId = prison(w);
  const mission = openSupportMission(w, { inmate, prisonId });
  setSavings(w, associate, 1000);
  missions.acceptMission(w, mission.id, associate);

  const result = incarceratedFamily.resolveViaSupport(w, mission.id, associate, { tick: w.tick });
  assert.equal(result.mission.status, 'completed');
});

test('resolveViaSupport refuses a sender who cannot really afford the real support amount', () => {
  const w = world();
  const inmate = person(w);
  const sibling = person(w);
  putInFamily(w, { aId: inmate, bId: sibling });
  const prisonId = prison(w);
  const mission = openSupportMission(w, { inmate, prisonId });
  setSavings(w, sibling, 1);
  missions.acceptMission(w, mission.id, sibling);

  assert.throws(
    () => incarceratedFamily.resolveViaSupport(w, mission.id, sibling, { tick: w.tick }),
    /cannot afford/,
  );
});

// ---------------------------------------------------------------------------
// recheckSupportMissions -- the ongoing half
// ---------------------------------------------------------------------------

test('recheckSupportMissions offers a fresh mission once a prior one resolves and real savings run out again', () => {
  const w = world();
  const inmate = person(w, { status: 'imprisoned' });
  const sibling = person(w);
  putInFamily(w, { aId: inmate, bId: sibling });
  const prisonId = prison(w);
  const caseRow = caseFixture(w, { defendantId: inmate, prisonPropertyId: prisonId });
  w.servingCaseFixture = caseRow;
  // eslint-disable-next-line global-require
  const justice = require('../server/justice.js');
  const originalServingCase = justice.servingCase;
  justice.servingCase = (worldState, entityId) => (entityId === inmate ? caseRow : originalServingCase(worldState, entityId));

  setSavings(w, inmate, 0);
  incarceratedFamily.recheckSupportMissions(w, { tick: w.tick });
  const first = w.missions[0];
  assert.ok(first);

  setSavings(w, sibling, 1000);
  missions.acceptMission(w, first.id, sibling);
  incarceratedFamily.resolveViaSupport(w, first.id, sibling, { tick: w.tick });

  setSavings(w, inmate, 0);
  incarceratedFamily.recheckSupportMissions(w, { tick: w.tick + 1 });
  const second = w.missions.find((m) => m.id !== first.id);
  assert.ok(second, 'a fresh mission should be offered once the inmate\'s real savings run out again');

  justice.servingCase = originalServingCase;
});
