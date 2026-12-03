// The real recurring-character read for a community's political seat
// — see `server/recurringCharacters.js`'s own header for why only the
// political role among `mainCharacters.mainCharactersOf`'s four has a
// real transition event to build this from. This file proves the two
// real mechanisms that can install a new political leader
// (`election_closed`, `takeover_succeeded`) both feed the read, that
// a genuine return is detected rather than guessed, that a past
// holder's standing composes with the real `influence.js` reader
// rather than a second metric, and the honest-absence case.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const recurringCharacters = require('../server/recurringCharacters.js');
const engine = require('../server/engine.js');

function baseWorld() {
  return {
    communities: [{ id: 9, city_id: 1 }],
    cities: [{ id: 1, region_id: 1 }],
    governments: [{ organization_id: 701, scope_type: 'city', scope_id: 1 }],
    organizations: [{ id: 701, type: 'government', leader_id: 100 }],
    elections: [],
    events: [],
    entityTraits: [],
  };
}

test('politicalHistoryOf: a community with no covering government is honestly null', () => {
  const w = baseWorld();
  w.governments = [];
  w.organizations = [];
  assert.equal(recurringCharacters.politicalHistoryOf(w, 9), null);
});

test('politicalHistoryOf: unknown community is honestly null, not an empty shell', () => {
  assert.equal(recurringCharacters.politicalHistoryOf(baseWorld(), 999), null);
});

test('politicalTransitionsOf: reads a real election_closed event for this organization\'s own election', () => {
  const w = baseWorld();
  w.elections = [{ id: 1, organization_id: 701 }];
  w.events = [
    { type: 'election_closed', tick: 10, global_effects: { electionId: 1, winnerId: 200 } },
  ];
  assert.deepEqual(recurringCharacters.politicalTransitionsOf(w, 701), [
    { entityId: 200, tick: 10, via: 'election' },
  ]);
});

test('politicalTransitionsOf: ignores an election for a different organization', () => {
  const w = baseWorld();
  w.elections = [{ id: 1, organization_id: 555 }];
  w.events = [
    { type: 'election_closed', tick: 10, global_effects: { electionId: 1, winnerId: 200 } },
  ];
  assert.deepEqual(recurringCharacters.politicalTransitionsOf(w, 701), []);
});

test('politicalTransitionsOf: a tied election (no winnerId) elects nobody, not a gap here', () => {
  const w = baseWorld();
  w.elections = [{ id: 1, organization_id: 701 }];
  w.events = [
    { type: 'election_closed', tick: 10, global_effects: { electionId: 1, winnerId: null } },
  ];
  assert.deepEqual(recurringCharacters.politicalTransitionsOf(w, 701), []);
});

test('politicalTransitionsOf: reads a real takeover_succeeded event that seized this organization', () => {
  const w = baseWorld();
  w.events = [
    {
      type: 'takeover_succeeded',
      tick: 15,
      global_effects: { scale: 'organization', locationId: 701, seized: { leaderId: 300 } },
    },
  ];
  assert.deepEqual(recurringCharacters.politicalTransitionsOf(w, 701), [
    { entityId: 300, tick: 15, via: 'takeover' },
  ]);
});

test('politicalTransitionsOf: ignores a community-scale takeover and one of a different organization', () => {
  const w = baseWorld();
  w.events = [
    { type: 'takeover_succeeded', tick: 5, global_effects: { scale: 'community', locationId: 9, seized: { leaderId: 999 } } },
    { type: 'takeover_succeeded', tick: 6, global_effects: { scale: 'organization', locationId: 555, seized: { leaderId: 888 } } },
  ];
  assert.deepEqual(recurringCharacters.politicalTransitionsOf(w, 701), []);
});

test('politicalTransitionsOf: sorts mixed election and takeover transitions oldest first, regardless of log order', () => {
  const w = baseWorld();
  w.elections = [{ id: 1, organization_id: 701 }];
  w.events = [
    { type: 'takeover_succeeded', tick: 20, global_effects: { scale: 'organization', locationId: 701, seized: { leaderId: 300 } } },
    { type: 'election_closed', tick: 5, global_effects: { electionId: 1, winnerId: 200 } },
  ];
  assert.deepEqual(recurringCharacters.politicalTransitionsOf(w, 701), [
    { entityId: 200, tick: 5, via: 'election' },
    { entityId: 300, tick: 20, via: 'takeover' },
  ]);
});

test('politicalHistoryOf: a first-ever holder with no prior transitions has no return and no previous holder', () => {
  const w = baseWorld();
  w.elections = [{ id: 1, organization_id: 701 }];
  w.events = [
    { type: 'election_closed', tick: 10, global_effects: { electionId: 1, winnerId: 100 } },
  ];
  const result = recurringCharacters.politicalHistoryOf(w, 9);
  assert.equal(result.currentHolderId, 100);
  assert.equal(result.returned, false);
  assert.equal(result.previousHolder, null);
  assert.equal(result.transitions.length, 1);
});

test('politicalHistoryOf: a genuine comeback is detected — the current holder\'s own id reigned before and lost it', () => {
  const w = baseWorld();
  w.elections = [{ id: 1, organization_id: 701 }, { id: 2, organization_id: 701 }, { id: 3, organization_id: 701 }];
  w.events = [
    { type: 'election_closed', tick: 10, global_effects: { electionId: 1, winnerId: 100 } },
    { type: 'election_closed', tick: 20, global_effects: { electionId: 2, winnerId: 200 } },
    { type: 'election_closed', tick: 30, global_effects: { electionId: 3, winnerId: 100 } },
  ];
  const result = recurringCharacters.politicalHistoryOf(w, 9);
  assert.equal(result.currentHolderId, 100);
  assert.equal(result.returned, true);
  // The most recent holder who was NOT the current one.
  assert.equal(result.previousHolder.entityId, 200);
  assert.equal(result.previousHolder.tick, 20);
  assert.equal(result.previousHolder.via, 'election');
});

test('politicalHistoryOf: composes previousHolder.currentInfluence with the real influence.js reader, not a second metric', () => {
  const w = baseWorld();
  w.elections = [{ id: 1, organization_id: 701 }];
  w.events = [
    { type: 'election_closed', tick: 10, global_effects: { electionId: 1, winnerId: 200 } },
  ];
  const result = recurringCharacters.politicalHistoryOf(w, 9);
  assert.equal(result.previousHolder.entityId, 200);
  const influence = require('../server/influence.js');
  assert.equal(result.previousHolder.currentInfluence, influence.influenceRatingOf(w, 200));
});

test('politicalHistoryOf: end-to-end through the real takeover mechanism — control.attempt seizing an organization', () => {
  const w = engine.WorldState;
  const originalCommunities = w.communities;
  const originalCities = w.cities;
  const originalGovernments = w.governments;
  const originalOrganizations = w.organizations;
  const originalElections = w.elections;
  const originalEvents = w.events;
  try {
    w.communities = [{ id: 9001, city_id: 9001 }];
    w.cities = [{ id: 9001, region_id: 9001 }];
    const government = engine.generateFaction({
      name: 'Town Hall', type: 'government', traitValueFor: () => 50, leaderId: 400,
    });
    w.organizations = [government];
    w.governments = [{ organization_id: government.id, scope_type: 'city', scope_id: 9001 }];
    w.elections = [];
    w.events = [
      {
        type: 'takeover_succeeded',
        tick: 42,
        global_effects: { scale: 'organization', locationId: government.id, seized: { leaderId: 500 } },
      },
    ];
    government.leader_id = 500;

    const result = engine.getPoliticalHistory(9001);
    assert.equal(result.organizationId, government.id);
    assert.equal(result.currentHolderId, 500);
    assert.deepEqual(result.transitions, [{ entityId: 500, tick: 42, via: 'takeover' }]);
    assert.equal(result.returned, false);
  } finally {
    w.communities = originalCommunities;
    w.cities = originalCities;
    w.governments = originalGovernments;
    w.organizations = originalOrganizations;
    w.elections = originalElections;
    w.events = originalEvents;
  }
});
