// server/enclaves.js — task #179, "enclave-area reporting." See that
// file's own header: the real comparison is a location quotient
// (this community's share of a group, divided by that SAME group's
// share of the real city around it), across all three real
// dimensions `demographics.compositionOf` already measures
// (ethnicity, religion, language) — never a single invented "is this
// an enclave" cutoff.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const enclaves = require('../server/enclaves.js');

let nextId = 400000;

function world() {
  return {
    tick: 0,
    npcs: [],
    communities: [],
  };
}

function community(w, id, cityId) {
  w.communities.push({ id, city_id: cityId });
  return id;
}

function person(w, communityId, fields = {}) {
  const id = nextId += 1;
  w.npcs.push({ id, status: 'active', communityId, ...fields });
  return id;
}

test('enclaveProfileFor is null for a community with no real city', () => {
  const w = world();
  w.communities.push({ id: 1, city_id: null });
  person(w, 1, { ethnicity: 'Riverborn' });
  assert.equal(enclaves.enclaveProfileFor(w, 1), null);
});

test('enclaveProfileFor is null for a real community with no real residents', () => {
  const w = world();
  community(w, 1, 10);
  assert.equal(enclaves.enclaveProfileFor(w, 1), null);
});

test('enclaveProfileFor reports a real concentration ratio above 1 for a group overrepresented here versus its own city', () => {
  const w = world();
  community(w, 1, 10);
  community(w, 2, 10);
  for (let i = 0; i < 9; i += 1) person(w, 1, { ethnicity: 'Riverborn' });
  person(w, 1, { ethnicity: 'Highland' });
  for (let i = 0; i < 5; i += 1) person(w, 2, { ethnicity: 'Highland' });
  person(w, 2, { ethnicity: 'Riverborn' });

  const profile = enclaves.enclaveProfileFor(w, 1);
  assert.ok(profile, 'no profile computed');
  assert.equal(profile.ethnicity.dominantGroup, 'Riverborn');
  assert.equal(profile.ethnicity.communityShare, 0.9);
  // City-wide: 10 Riverborn, 6 Highland out of 16 real residents.
  assert.equal(profile.ethnicity.cityShare, Math.round((10 / 16) * 10000) / 10000);
  assert.ok(profile.ethnicity.concentrationRatio > 1,
    'the community\'s own dominant group is a real citywide minority, so this should read above 1');
});

test('enclaveProfileFor reads exactly 1.0 when a community\'s own composition matches the city around it', () => {
  const w = world();
  community(w, 1, 10);
  community(w, 2, 10);
  for (let i = 0; i < 5; i += 1) person(w, 1, { ethnicity: 'Riverborn' });
  for (let i = 0; i < 5; i += 1) person(w, 1, { ethnicity: 'Highland' });
  for (let i = 0; i < 5; i += 1) person(w, 2, { ethnicity: 'Riverborn' });
  for (let i = 0; i < 5; i += 1) person(w, 2, { ethnicity: 'Highland' });

  const profile = enclaves.enclaveProfileFor(w, 1);
  assert.equal(profile.ethnicity.concentrationRatio, 1,
    'a 50/50 community inside an identically 50/50 city is exactly proportional');
});

test('enclaveProfileFor measures religion and language alongside ethnicity, the same real dimensions compositionOf already computes', () => {
  const w = world();
  community(w, 1, 10);
  community(w, 2, 10);
  for (let i = 0; i < 9; i += 1) person(w, 1, { religion: 'minority-faith' });
  person(w, 1, { religion: 'majority-faith' });
  for (let i = 0; i < 9; i += 1) person(w, 2, { religion: 'majority-faith' });
  person(w, 2, { religion: 'minority-faith' });

  const profile = enclaves.enclaveProfileFor(w, 1);
  assert.equal(profile.religion.dominantGroup, 'minority-faith');
  assert.ok(profile.religion.concentrationRatio > 1);
  assert.ok('language' in profile, 'language dimension missing from the profile');
});

test('definingDimension names whichever real dimension has the highest real concentration ratio here', () => {
  const w = world();
  community(w, 1, 10);
  community(w, 2, 10);
  // Ethnicity: a mild real skew.
  for (let i = 0; i < 6; i += 1) person(w, 1, { ethnicity: 'Riverborn', religion: 'common-faith' });
  for (let i = 0; i < 4; i += 1) person(w, 1, { ethnicity: 'Highland', religion: 'common-faith' });
  for (let i = 0; i < 5; i += 1) person(w, 2, { ethnicity: 'Riverborn', religion: 'common-faith' });
  for (let i = 0; i < 5; i += 1) person(w, 2, { ethnicity: 'Highland', religion: 'common-faith' });
  // Religion: no real variation anywhere -- every single resident in
  // both communities shares one real value, so its own ratio is
  // exactly 1 and must never be picked over ethnicity's real skew.

  const profile = enclaves.enclaveProfileFor(w, 1);
  assert.equal(profile.definingDimension, 'ethnicity');
});

test('cityResidentsOf gathers every real resident across every real community of one city, and no other city\'s', () => {
  const w = world();
  community(w, 1, 10);
  community(w, 2, 10);
  community(w, 3, 20);
  const a = person(w, 1);
  const b = person(w, 2);
  const c = person(w, 3);

  const residents = enclaves.cityResidentsOf(w, 10).map((n) => n.id);
  assert.deepEqual(new Set(residents), new Set([a, b]));
  assert.ok(!residents.includes(c), 'a resident of a different real city leaked in');
});
