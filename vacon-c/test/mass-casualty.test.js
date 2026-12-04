// server/massCasualty.js — task #183, "mass-casualty aversion norm +
// real environmental/community word-of-mouth consequence of mass
// death." See that file's own header: a mass-casualty event is more
// than one real death from the same real event (the plain,
// uninvented reading of "mass"), and the real community consequence
// reuses `crime.WITNESS_STRESS` directly rather than inventing a
// second number for the same underlying fact.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const massCasualty = require('../server/massCasualty.js');

function world() {
  return {
    tick: 1000,
    npcs: [],
    entityState: [],
    entityKnowledge: [],
    relationships: [],
    entityTraits: [],
  };
}

function person(w, id, communityId) {
  w.npcs.push({ id, status: 'active', communityId });
  return id;
}

test('recordMassCasualtyEvent is a no-op for fewer than two real deaths', () => {
  const w = world();
  person(w, 1, 10);
  const event = massCasualty.recordMassCasualtyEvent(w, { communityId: 10, deathIds: [99], tick: 1000 });
  assert.equal(event, null);
  assert.deepEqual(w.massCasualtyEvents, []);
});

test('recordMassCasualtyEvent is a no-op with no real community to attribute it to', () => {
  const w = world();
  const event = massCasualty.recordMassCasualtyEvent(w, { communityId: null, deathIds: [1, 2], tick: 1000 });
  assert.equal(event, null);
});

test('recordMassCasualtyEvent records a real event for two or more real deaths in a real community', () => {
  const w = world();
  person(w, 1, 10);
  const event = massCasualty.recordMassCasualtyEvent(w, { communityId: 10, deathIds: [50, 51], tick: 1000 });
  assert.ok(event);
  assert.equal(event.communityId, 10);
  assert.deepEqual(event.deathIds, [50, 51]);
  assert.equal(w.massCasualtyEvents.length, 1);
});

test('every real, living, non-dead resident of the community gets real stress and a real knowledge row', () => {
  const w = world();
  person(w, 1, 10);
  person(w, 2, 10);
  person(w, 3, 20); // a different real community — must not be touched

  massCasualty.recordMassCasualtyEvent(w, { communityId: 10, deathIds: [50, 51], tick: 1000 });

  const state1 = w.entityState.find((s) => s.entity_id === 1);
  const state2 = w.entityState.find((s) => s.entity_id === 2);
  assert.ok(state1 && state1.stress_level > 0);
  assert.ok(state2 && state2.stress_level > 0);
  assert.equal(w.entityState.find((s) => s.entity_id === 3), undefined,
    'a resident of a different real community must not be touched');

  assert.ok(w.entityKnowledge.some((k) => k.entity_id === 1 && k.fact_content.includes('2 dead')));
  assert.ok(w.entityKnowledge.some((k) => k.entity_id === 2 && k.fact_content.includes('2 dead')));
});

test('a dead entity never receives its own real stress or knowledge row about its own death', () => {
  const w = world();
  person(w, 50, 10);
  person(w, 51, 10);
  person(w, 52, 10);
  // 50 and 51 are the real dead -- only 52 is a real living resident.
  massCasualty.recordMassCasualtyEvent(w, { communityId: 10, deathIds: [50, 51], tick: 1000 });

  assert.equal(w.entityState.find((s) => s.entity_id === 50), undefined);
  assert.equal(w.entityState.find((s) => s.entity_id === 51), undefined);
  assert.ok(w.entityState.find((s) => s.entity_id === 52));
});

test('aversionFor is 0 for a real community with no mass-casualty history', () => {
  const w = world();
  person(w, 1, 10);
  assert.equal(massCasualty.aversionFor(w, 10), 0);
  assert.equal(massCasualty.aversionFor(w, null), 0);
});

test('aversionFor is the real share of this community\'s own current population lost, never an invented absolute', () => {
  const w = world();
  for (let i = 1; i <= 10; i += 1) person(w, i, 10);
  massCasualty.recordMassCasualtyEvent(w, { communityId: 10, deathIds: [90, 91], tick: 1000 });

  // 2 real deaths against 10 real living residents -- 0.2, not an
  // invented constant.
  assert.equal(massCasualty.aversionFor(w, 10), 0.2);
});

test('aversionFor accumulates across more than one real event in the same real community', () => {
  const w = world();
  for (let i = 1; i <= 10; i += 1) person(w, i, 10);
  massCasualty.recordMassCasualtyEvent(w, { communityId: 10, deathIds: [90, 91], tick: 1000 });
  massCasualty.recordMassCasualtyEvent(w, { communityId: 10, deathIds: [92, 93], tick: 1100 });

  assert.equal(massCasualty.aversionFor(w, 10), 0.4);
});

test('aversionFor stays capped at 1 even if real deaths exceed the current real population', () => {
  const w = world();
  person(w, 1, 10);
  massCasualty.recordMassCasualtyEvent(w, { communityId: 10, deathIds: [90, 91, 92, 93, 94], tick: 1000 });
  assert.equal(massCasualty.aversionFor(w, 10), 1);
});

test('reseedIds derives the next id from the real rows present, never resetting to 1 against existing data', () => {
  const w = world();
  person(w, 1, 10);
  massCasualty.recordMassCasualtyEvent(w, { communityId: 10, deathIds: [90, 91], tick: 1000 });
  const { nextMassCasualtyEventId } = massCasualty.reseedIds(w);
  assert.equal(nextMassCasualtyEventId, w.massCasualtyEvents[0].id + 1);
});
