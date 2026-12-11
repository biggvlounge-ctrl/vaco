// server/reentry.js -- task #233's mass-release neighborhood-impact
// mission. Read that file's own header first, especially why it adds
// no invented prison-capacity model and no new law category.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const reentry = require('../server/reentry.js');

let nextId = 990000;

function world() {
  return {
    tick: 50,
    seed: 'reentry-test',
    npcs: [],
    communities: [],
    cities: [],
    properties: [],
    employmentRecords: [],
    individualFinances: [],
    missions: [],
    deceased: [],
  };
}

function city(w) {
  const id = nextId++;
  w.cities.push({ id, name: `city-${id}` });
  return id;
}

function community(w, cityId) {
  const id = nextId++;
  w.communities.push({ id, city_id: cityId, name: `community-${id}` });
  return id;
}

function person(w, communityId) {
  const id = nextId++;
  w.npcs.push({ id, status: 'active', communityId });
  return id;
}

function releaseEvent(entityId) {
  return {
    type: 'release', severity: 'low', note: `${entityId} released`,
    affected_entity_ids: [entityId], global_effects: {},
  };
}

function governmentBuilding(w, { communityId = null, cityId = null } = {}) {
  const id = nextId++;
  w.properties.push({
    id, landmark_category: 'government-building', community_id: communityId, city_id: cityId,
  });
  return id;
}

// ---------------------------------------------------------------------------
// detectReleaseCohorts
// ---------------------------------------------------------------------------

test('detectReleaseCohorts finds nothing when every release is a lone individual', () => {
  const w = world();
  const cityId = city(w);
  const communityA = community(w, cityId);
  const communityB = community(w, cityId);
  const a = person(w, communityA);
  const b = person(w, communityB);

  const cohorts = reentry.detectReleaseCohorts(w, [releaseEvent(a), releaseEvent(b)]);
  assert.deepEqual(cohorts, []);
});

test('detectReleaseCohorts groups two or more real releases into the same real home community', () => {
  const w = world();
  const cityId = city(w);
  const communityId = community(w, cityId);
  const a = person(w, communityId);
  const b = person(w, communityId);
  const elsewhere = person(w, community(w, cityId));

  const cohorts = reentry.detectReleaseCohorts(
    w, [releaseEvent(a), releaseEvent(b), releaseEvent(elsewhere)],
  );
  assert.equal(cohorts.length, 1);
  assert.equal(cohorts[0].communityId, communityId);
  assert.deepEqual(new Set(cohorts[0].entityIds), new Set([a, b]));
});

test('detectReleaseCohorts ignores non-release events and entities with no real home community', () => {
  const w = world();
  const cityId = city(w);
  const communityId = community(w, cityId);
  const a = person(w, communityId);
  const b = person(w, communityId);
  const homeless = nextId++; // not a real npc at all
  w.npcs.push({ id: 100001, status: 'active', communityId: null });

  const cohorts = reentry.detectReleaseCohorts(w, [
    releaseEvent(a), releaseEvent(b),
    { type: 'conviction', affected_entity_ids: [a] },
    releaseEvent(homeless),
    releaseEvent(100001),
  ]);
  assert.equal(cohorts.length, 1);
  assert.deepEqual(new Set(cohorts[0].entityIds), new Set([a, b]));
});

// ---------------------------------------------------------------------------
// governmentBuildingFor
// ---------------------------------------------------------------------------

test('governmentBuildingFor prefers a real government building inside the affected community itself', () => {
  const w = world();
  const cityId = city(w);
  const communityId = community(w, cityId);
  const inCommunity = governmentBuilding(w, { communityId, cityId });
  governmentBuilding(w, { communityId: community(w, cityId), cityId }); // a different community, same city

  const found = reentry.governmentBuildingFor(w, communityId);
  assert.equal(found.id, inCommunity);
});

test('governmentBuildingFor falls back to the same city when the community itself has none', () => {
  const w = world();
  const cityId = city(w);
  const communityId = community(w, cityId);
  const cityWide = governmentBuilding(w, { communityId: null, cityId });

  const found = reentry.governmentBuildingFor(w, communityId);
  assert.equal(found.id, cityWide);
});

test('governmentBuildingFor honestly reports null when the city has no real government building at all', () => {
  const w = world();
  const cityId = city(w);
  const communityId = community(w, cityId);
  assert.equal(reentry.governmentBuildingFor(w, communityId), null);
});

// ---------------------------------------------------------------------------
// maybeTriggerReentryCohortMission
// ---------------------------------------------------------------------------

test('maybeTriggerReentryCohortMission does nothing when the community has no real government building', () => {
  const w = world();
  const cityId = city(w);
  const communityId = community(w, cityId);
  const a = person(w, communityId);
  const b = person(w, communityId);

  const result = reentry.maybeTriggerReentryCohortMission(
    w, { communityId, entityIds: [a, b] }, { tick: w.tick },
  );
  assert.equal(result, null);
  assert.deepEqual(w.missions, []);
});

test('maybeTriggerReentryCohortMission generates a real mission naming the real cohort size', () => {
  const w = world();
  const cityId = city(w);
  const communityId = community(w, cityId);
  const buildingId = governmentBuilding(w, { communityId, cityId });
  const a = person(w, communityId);
  const b = person(w, communityId);
  const c = person(w, communityId);

  const mission = reentry.maybeTriggerReentryCohortMission(
    w, { communityId, entityIds: [a, b, c] }, { tick: w.tick },
  );
  assert.ok(mission);
  assert.equal(mission.location_property_id, buildingId);
  assert.equal(mission.reward, reentry.MISSION_REENTRY_COHORT_REWARD);
  assert.ok(mission.objective.includes('3 people'));
});

test('maybeTriggerReentryCohortMission refuses to double up on an already-open mission at the same real building', () => {
  const w = world();
  const cityId = city(w);
  const communityId = community(w, cityId);
  governmentBuilding(w, { communityId, cityId });
  const a = person(w, communityId);
  const b = person(w, communityId);

  const first = reentry.maybeTriggerReentryCohortMission(
    w, { communityId, entityIds: [a, b] }, { tick: w.tick },
  );
  assert.ok(first);

  const second = reentry.maybeTriggerReentryCohortMission(
    w, { communityId, entityIds: [a, b] }, { tick: w.tick + 1 },
  );
  assert.equal(second, null);
});

test('maybeTriggerReentryCohortMission reports the real, already-computed employment rate rather than inventing one', () => {
  const w = world();
  const cityId = city(w);
  const communityId = community(w, cityId);
  governmentBuilding(w, { communityId, cityId });
  const employed = person(w, communityId);
  const unemployed = person(w, communityId);
  w.employmentRecords.push({ entity_id: employed, status: 'active' });

  const mission = reentry.maybeTriggerReentryCohortMission(
    w, { communityId, entityIds: [employed, unemployed] }, { tick: w.tick },
  );
  assert.ok(mission.objective.includes('50%'));
});
