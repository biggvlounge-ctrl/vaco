// server/communityBlueprint.js -- task #224, first half: "community
// blueprint replication." See that file's own header for the real
// gap (no document names this phrase) and what it deliberately does
// not do (no landmark/business placement, no authority gate, no
// copied population).

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const communityBlueprint = require('../server/communityBlueprint.js');
const territory = require('../server/territory.js');
const property = require('../server/property.js');
const landmarks = require('../server/landmarks.js');

let nextId = 950000;

function world() {
  return {
    tick: 10,
    communities: [],
    properties: [],
    organizations: [],
    historicalRecords: [],
    nextEntityId: 1,
  };
}

function organization(w, { type = 'business' } = {}) {
  const id = nextId += 1;
  w.organizations.push({ id, name: `Org ${id}`, type, leader_id: null });
  return id;
}

test('communityBlueprintOf returns null for a community that does not exist', () => {
  const w = world();
  assert.equal(communityBlueprint.communityBlueprintOf(w, 999999), null);
});

test('communityBlueprintOf captures the real core stats, landmark mix and organization mix of an existing community', () => {
  const w = world();
  const source = territory.generateCommunity(w, {
    cityId: 1, name: 'Thriving Block', tier: 'block', culture: 'riverfront',
    housing: 80, crime: 5, safety: 90, employment: 85, education: 75, reputation: 70,
    population: 240,
  });

  const library = property.generateProperty(w, {
    type: 'residential', value: 10000, communityId: source.id,
  });
  landmarks.designate(w, { propertyId: library.id, category: 'library', significance: 40, tick: w.tick });

  const bizId = organization(w, { type: 'retail' });
  property.generateProperty(w, {
    type: 'commercial', value: 20000, communityId: source.id, operatingOrganizationId: bizId,
  });

  // Not part of this community -- must never leak into its blueprint.
  const elsewhere = territory.generateCommunity(w, { cityId: 2, name: 'Elsewhere' });
  property.generateProperty(w, { type: 'residential', value: 5000, communityId: elsewhere.id });

  const blueprint = communityBlueprint.communityBlueprintOf(w, source.id);

  assert.equal(blueprint.sourceCommunityId, source.id);
  assert.equal(blueprint.sourceCommunityName, 'Thriving Block');
  assert.equal(blueprint.tier, 'block');
  assert.equal(blueprint.culture, 'riverfront');
  assert.deepEqual(blueprint.coreStats, {
    housing: 80, crime: 5, safety: 90, employment: 85, education: 75, reputation: 70,
  });
  assert.equal(blueprint.propertyCount, 2);
  assert.deepEqual(blueprint.landmarkMix, { library: 1 });
  assert.deepEqual(blueprint.organizationMix, { retail: 1 });
  // population is deliberately not part of the blueprint -- see the
  // module's own header on why a headcount is not a structural fact.
  assert.ok(!('population' in blueprint));
});

test('communityBlueprintOf reports an ordinary property with no landmark category or operator as neither', () => {
  const w = world();
  const source = territory.generateCommunity(w, { name: 'Ordinary Block' });
  property.generateProperty(w, { type: 'residential', value: 8000, communityId: source.id });

  const blueprint = communityBlueprint.communityBlueprintOf(w, source.id);
  assert.equal(blueprint.propertyCount, 1);
  assert.deepEqual(blueprint.landmarkMix, {});
  assert.deepEqual(blueprint.organizationMix, {});
});

test('foundCommunityFromBlueprint refuses a null blueprint rather than silently founding a generic one', () => {
  const w = world();
  assert.throws(
    () => communityBlueprint.foundCommunityFromBlueprint(w, null),
    /requires a real blueprint/,
  );
});

test('foundCommunityFromBlueprint seeds a new, real community from an existing one\'s own real profile, never territory.generateCommunity\'s flat defaults', () => {
  const w = world();
  const source = territory.generateCommunity(w, {
    name: 'Thriving Block', tier: 'block', culture: 'riverfront',
    housing: 80, crime: 5, safety: 90, employment: 85, education: 75, reputation: 70,
  });
  const blueprint = communityBlueprint.communityBlueprintOf(w, source.id);

  const founded = communityBlueprint.foundCommunityFromBlueprint(w, blueprint, {
    cityId: 3, name: 'New Block Modeled On Thriving Block',
  });

  assert.notEqual(founded.id, source.id, 'a real, separate community -- never a mutation of the source');
  assert.equal(founded.city_id, 3);
  assert.equal(founded.name, 'New Block Modeled On Thriving Block');
  assert.equal(founded.tier, 'block');
  assert.equal(founded.culture, 'riverfront');
  for (const field of communityBlueprint.BLUEPRINT_CORE_FIELDS) {
    assert.equal(founded[field], blueprint.coreStats[field], `${field} carried over from the real source, not a default`);
  }
  // A fresh community has nobody in it yet -- population is never
  // copied, however populous the source community is.
  assert.equal(founded.population, 0);
  assert.equal(founded.blueprintSourceCommunityId, source.id);
  assert.ok(w.communities.includes(founded), 'the founded community is real and retained, not a throwaway object');
});

test('a community with no real landmarks or operating organizations still blueprints and founds cleanly -- zero is a real reading, not a refusal', () => {
  const w = world();
  const source = territory.generateCommunity(w, { name: 'Empty Field' });
  const blueprint = communityBlueprint.communityBlueprintOf(w, source.id);
  assert.deepEqual(blueprint.landmarkMix, {});
  assert.deepEqual(blueprint.organizationMix, {});

  const founded = communityBlueprint.foundCommunityFromBlueprint(w, blueprint, { name: 'Another Empty Field' });
  assert.equal(founded.housing, source.housing);
});
