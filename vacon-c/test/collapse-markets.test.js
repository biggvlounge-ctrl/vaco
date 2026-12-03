// server/collapseMarkets.js — open-air drug markets + illegal
// gambling houses as emergent collapse-era landmarks/activity (task
// #177). See that file's own header for the full real gating.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const collapseMarkets = require('../server/collapseMarkets.js');
const drugTrade = require('../server/drugTrade.js');

let nextId = 970000;

function world() {
  const w = {
    tick: 10,
    npcs: [],
    organizations: [],
    entityOrganizationMemberships: [],
    communities: [],
    cities: [],
    infrastructure: [],
    properties: [],
    entityTraits: [],
    employmentRecords: [],
    inventory: [],
    barterItems: [],
  };
  return w;
}

// Same real recipe `test/corruption.test.js`'s own `lawlessCommunity`
// already verified: no real infrastructure, trust, approval or faction
// grip anywhere -- `authority.writOf` reads a real `lawless` regime
// rather than the unmeasured `null` every term being absent produces.
function lawlessCommunity(w) {
  const communityId = (w.communities.length ? Math.max(...w.communities.map((c) => c.id)) : 0) + 1;
  const cityId = (w.cities.length ? Math.max(...w.cities.map((c) => c.id)) : 0) + 1;
  w.cities.push({ id: cityId });
  w.communities.push({ id: communityId, city_id: cityId });
  w.infrastructure.push({
    id: nextId++, city_id: cityId, type: 'public_safety', capacity: 1, condition: 0, maintenance_level: 0, age: 0,
  });
  return communityId;
}

function governedCommunity(w) {
  const communityId = (w.communities.length ? Math.max(...w.communities.map((c) => c.id)) : 0) + 1;
  const cityId = (w.cities.length ? Math.max(...w.cities.map((c) => c.id)) : 0) + 1;
  w.cities.push({ id: cityId });
  w.communities.push({ id: communityId, city_id: cityId });
  w.infrastructure.push({
    id: nextId++, city_id: cityId, type: 'public_safety', capacity: 100, condition: 100, maintenance_level: 100, age: 0,
  });
  return communityId;
}

function vacantProperty(w, communityId, condition = 100) {
  const id = nextId++;
  w.properties.push({
    id, community_id: communityId, occupants: [], operating_organization_id: null, condition, value: 1000,
  });
  return w.properties.find((p) => p.id === id);
}

function occupiedProperty(w, communityId, occupantId) {
  const id = nextId++;
  w.properties.push({
    id, community_id: communityId, occupants: [occupantId], operating_organization_id: null, condition: 90, value: 1000,
  });
  return w.properties.find((p) => p.id === id);
}

// A real gang with one real resident member -- with no entityTraits at
// all, `membership.gangTierFor` ties every faction score at 0 and
// resolves to `associate`, the real soldier/associate floor both
// `runStreetDealing` and `loanSharking.operatorGangFor` already
// require, with zero fixture traits needed.
function gangMemberIn(w, communityId) {
  const orgId = (w.organizations.length ? Math.max(...w.organizations.map((o) => o.id)) : 0) + 1;
  w.organizations.push({ id: orgId, name: `Gang ${orgId}`, type: 'gang', leader_id: null });
  const npcId = (w.npcs.length ? Math.max(...w.npcs.map((n) => n.id)) : 0) + 1;
  w.npcs.push({ id: npcId, communityId, status: 'active', createdTick: w.tick - 30 * 365 });
  w.entityOrganizationMemberships.push({ entity_id: npcId, organization_id: orgId });
  return npcId;
}

function holdSubstance(w, entityId, quantity = 5) {
  const name = drugTrade.SUBSTANCE_NAMES[0];
  w.inventory.push({ holder_entity_id: entityId, item_name: name, quantity, condition: 100 });
}

// ---------------------------------------------------------------------
// The lawless gate
// ---------------------------------------------------------------------

test('openAirDrugMarketIn is null in a governed community, even with a vacant property and a real dealer', () => {
  const w = world();
  const communityId = governedCommunity(w);
  vacantProperty(w, communityId);
  const dealer = gangMemberIn(w, communityId);
  holdSubstance(w, dealer);
  assert.equal(collapseMarkets.openAirDrugMarketIn(w, communityId), null);
});

test('illegalGamblingHouseIn is null in a governed community, even with a vacant property and a real operator', () => {
  const w = world();
  const communityId = governedCommunity(w);
  vacantProperty(w, communityId);
  gangMemberIn(w, communityId);
  assert.equal(collapseMarkets.illegalGamblingHouseIn(w, communityId), null);
});

// ---------------------------------------------------------------------
// The real vacant/condemned property gate
// ---------------------------------------------------------------------

test('openAirDrugMarketIn is null in a lawless community with no real vacant or condemned property', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  const dealer = gangMemberIn(w, communityId);
  occupiedProperty(w, communityId, dealer); // lived-in, not vacant
  holdSubstance(w, dealer);
  assert.equal(collapseMarkets.openAirDrugMarketIn(w, communityId), null);
});

test('candidatePropertiesIn finds a real condemned property even though it is occupied', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  const condemned = occupiedProperty(w, communityId, 1);
  condemned.condition = 5; // at or below the real CONDEMNED_CONDITION_FLOOR
  const ids = collapseMarkets.candidatePropertiesIn(w, communityId).map((p) => p.id);
  assert.deepEqual(ids, [condemned.id]);
});

// ---------------------------------------------------------------------
// The real operator-presence gate
// ---------------------------------------------------------------------

test('openAirDrugMarketIn is null in a lawless community with a real vacant property but no real dealer', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  vacantProperty(w, communityId);
  assert.equal(collapseMarkets.openAirDrugMarketIn(w, communityId), null);
});

test('openAirDrugMarketIn is null when a real gang member is present but holds no real substance', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  vacantProperty(w, communityId);
  gangMemberIn(w, communityId); // present, holding nothing
  assert.equal(collapseMarkets.openAirDrugMarketIn(w, communityId), null);
});

test('illegalGamblingHouseIn needs no substance -- a real gang operator\'s presence alone is enough', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  const target = vacantProperty(w, communityId);
  gangMemberIn(w, communityId);
  assert.equal(collapseMarkets.illegalGamblingHouseIn(w, communityId)?.id, target.id);
});

// ---------------------------------------------------------------------
// With every real condition met
// ---------------------------------------------------------------------

test('openAirDrugMarketIn designates the real vacant property once a real dealer is actually there', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  const target = vacantProperty(w, communityId);
  const dealer = gangMemberIn(w, communityId);
  holdSubstance(w, dealer);
  assert.equal(collapseMarkets.openAirDrugMarketIn(w, communityId)?.id, target.id);
});

test('among several real candidates, the worst real condition is picked first', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  vacantProperty(w, communityId, 80);
  const worst = vacantProperty(w, communityId, 20);
  vacantProperty(w, communityId, 50);
  const dealer = gangMemberIn(w, communityId);
  holdSubstance(w, dealer);
  assert.equal(collapseMarkets.openAirDrugMarketIn(w, communityId)?.id, worst.id);
});

test('a site that stops qualifying is no longer reported -- real and live, never a stale flag', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  const target = vacantProperty(w, communityId);
  const dealer = gangMemberIn(w, communityId);
  holdSubstance(w, dealer);
  assert.equal(collapseMarkets.openAirDrugMarketIn(w, communityId)?.id, target.id);

  w.inventory = []; // the real dealer no longer holds anything
  assert.equal(collapseMarkets.openAirDrugMarketIn(w, communityId), null);
});

test('open-air drug markets and illegal gambling houses are read independently -- one real condition does not imply the other', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  const target = vacantProperty(w, communityId);
  gangMemberIn(w, communityId); // a real operator, but holding no substance
  assert.equal(collapseMarkets.openAirDrugMarketIn(w, communityId), null,
    'no real substance held -- this should not read as a drug market');
  assert.equal(collapseMarkets.illegalGamblingHouseIn(w, communityId)?.id, target.id,
    'a real operator\'s mere presence is enough for the gambling-house reading');
});
