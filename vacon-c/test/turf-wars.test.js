// server/turfWars.js — turf wars over drug markets/gambling/taxation
// (task #178). See that file's own header for why this is the FIRST
// real caller of `groupFights.resolveGroupFight` rather than an
// extension of an existing one.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const turfWars = require('../server/turfWars.js');
const drugTrade = require('../server/drugTrade.js');
const { INDIVIDUAL_DEFINITIONS } = require('../server/traitDefinitions.js');
const { generateEntityTraits } = require('../server/entityTraits.js');

let nextId = 960000;

function world() {
  return {
    tick: 10,
    npcs: [],
    deceased: [],
    organizations: [],
    entityOrganizationMemberships: [],
    communities: [],
    cities: [],
    infrastructure: [],
    properties: [],
    territoryBlocks: [],
    entityTraits: [],
    employmentRecords: [],
    inventory: [],
    barterItems: [],
    crimeIncidents: [],
    historicalRecords: [],
    entityKnowledge: [],
    entityState: [],
    memories: [],
    relationships: [],
    habits: [],
    scheduleEvents: [],
    beliefs: [],
    publicOpinion: [],
    governments: [],
    hospitalStays: [],
    families: [],
    familyMemberships: [],
    individualFinances: [],
    resources: [],
    marketListings: [],
    courtCases: [],
    groupSanctions: [],
  };
}

function lawlessCommunity(w) {
  const communityId = (w.communities.length ? Math.max(...w.communities.map((c) => c.id)) : 0) + 1;
  const cityId = (w.cities.length ? Math.max(...w.cities.map((c) => c.id)) : 0) + 1;
  w.cities.push({ id: cityId });
  w.communities.push({ id: communityId, city_id: cityId, name: 'Hollow Row' });
  w.infrastructure.push({
    id: nextId++, city_id: cityId, type: 'public_safety', capacity: 1, condition: 0, maintenance_level: 0, age: 0,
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

function person(w, communityId) {
  const id = nextId++;
  const rows = generateEntityTraits(id, w.tick, INDIVIDUAL_DEFINITIONS, () => 50);
  w.entityTraits.push(...rows);
  w.npcs.push({ id, communityId, status: 'active', createdTick: w.tick - 30 * 365 });
  return id;
}

// A real gang with one real resident member, holding a real substance
// -- the identical soldier/associate floor (via the real tie-break to
// 'associate' with no faction traits) `collapseMarkets.test.js` already
// verified.
function gangIn(w, communityId, power = 50) {
  const orgId = (w.organizations.length ? Math.max(...w.organizations.map((o) => o.id)) : 0) + 1;
  w.organizations.push({ id: orgId, name: `Gang ${orgId}`, type: 'gang', leader_id: null });
  // organization.power, flat, so the fixture decides who is stronger.
  const { getTraitId } = require('../server/traitDefinitions.js');
  w.entityTraits.push({
    entity_id: orgId, trait_id: getTraitId('organization', 'power'),
    current_value: power, base_value: power, key_modifier: 0,
  });
  const memberId = person(w, communityId);
  w.entityOrganizationMemberships.push({ entity_id: memberId, organization_id: orgId });
  return { orgId, memberId };
}

function holdSubstance(w, entityId) {
  w.inventory.push({ holder_entity_id: entityId, item_name: drugTrade.SUBSTANCE_NAMES[0], quantity: 5, condition: 100 });
}

// ---------------------------------------------------------------------
// contestedStakesIn
// ---------------------------------------------------------------------

test('contestedStakesIn finds nothing with only one real gang present', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  vacantProperty(w, communityId);
  const a = gangIn(w, communityId);
  holdSubstance(w, a.memberId);
  assert.deepEqual(turfWars.contestedStakesIn(w, communityId), []);
});

test('contestedStakesIn finds a real drug-market stake once two distinct real gangs both deal there', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  const target = vacantProperty(w, communityId);
  const a = gangIn(w, communityId, 80);
  const b = gangIn(w, communityId, 50);
  holdSubstance(w, a.memberId);
  holdSubstance(w, b.memberId);

  const stakes = turfWars.contestedStakesIn(w, communityId);
  const market = stakes.find((s) => s.stake === 'drug market');
  assert.ok(market, 'no real drug-market stake was found');
  assert.equal(market.propertyId, target.id);
  assert.deepEqual(new Set(market.contestants), new Set([a.orgId, b.orgId]));
});

test('contestedStakesIn finds a real gambling-house stake with no substance required', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  const target = vacantProperty(w, communityId);
  const a = gangIn(w, communityId);
  const b = gangIn(w, communityId);

  const stakes = turfWars.contestedStakesIn(w, communityId);
  const house = stakes.find((s) => s.stake === 'gambling house');
  assert.ok(house, 'no real gambling-house stake was found');
  assert.equal(house.propertyId, target.id);
  assert.deepEqual(new Set(house.contestants), new Set([a.orgId, b.orgId]));
});

test('contestedStakesIn finds a real taxation stake once two distinct real factions each hold a real block here', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  const a = gangIn(w, communityId);
  const b = gangIn(w, communityId);
  w.territoryBlocks.push({ id: 1, community_id: communityId, faction_id: a.orgId, status: 'controlled' });
  w.territoryBlocks.push({ id: 2, community_id: communityId, faction_id: b.orgId, status: 'controlled' });

  const stakes = turfWars.contestedStakesIn(w, communityId);
  const taxation = stakes.find((s) => s.stake === 'taxation rights');
  assert.ok(taxation, 'no real taxation stake was found');
  assert.equal(taxation.propertyId, null);
  assert.deepEqual(new Set(taxation.contestants), new Set([a.orgId, b.orgId]));
});

test('a contested real block is excluded, the identical real filter authority.holderOf already applies', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  const a = gangIn(w, communityId);
  const b = gangIn(w, communityId);
  w.territoryBlocks.push({ id: 1, community_id: communityId, faction_id: a.orgId, status: 'controlled' });
  w.territoryBlocks.push({ id: 2, community_id: communityId, faction_id: b.orgId, status: 'contested' });

  const stakes = turfWars.contestedStakesIn(w, communityId);
  assert.equal(stakes.find((s) => s.stake === 'taxation rights'), undefined);
});

// ---------------------------------------------------------------------
// topTwoByPower
// ---------------------------------------------------------------------

test('topTwoByPower picks the two real strongest contestants by live organization.power', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  const a = gangIn(w, communityId, 30);
  const b = gangIn(w, communityId, 90);
  const c = gangIn(w, communityId, 60);
  const top = turfWars.topTwoByPower(w, [a.orgId, b.orgId, c.orgId]);
  assert.deepEqual(top, [b.orgId, c.orgId]);
});

// ---------------------------------------------------------------------
// runTurfWars
// ---------------------------------------------------------------------

test('runTurfWars never fights in a governed community, however contested the real stakes', () => {
  const w = world();
  const communityId = (w.communities.length ? Math.max(...w.communities.map((c) => c.id)) : 0) + 1;
  const cityId = (w.cities.length ? Math.max(...w.cities.map((c) => c.id)) : 0) + 1;
  w.cities.push({ id: cityId });
  w.communities.push({ id: communityId, city_id: cityId });
  w.infrastructure.push({
    id: nextId++, city_id: cityId, type: 'public_safety', capacity: 100, condition: 100, maintenance_level: 100, age: 0,
  });
  vacantProperty(w, communityId);
  const a = gangIn(w, communityId);
  const b = gangIn(w, communityId);
  holdSubstance(w, a.memberId);
  holdSubstance(w, b.memberId);

  let any = false;
  for (let t = w.tick; t < w.tick + 600; t += 1) {
    if (turfWars.runTurfWars(w, { tick: t }).length > 0) { any = true; break; }
  }
  assert.equal(any, false, 'a turf war happened in a real governed community');
});

test('runTurfWars never fights with only one real gang present, however dangerous the community', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  for (let i = 0; i < 3; i += 1) w.crimeIncidents.push({ id: i + 1, community_id: communityId, category: 'theft', tick: w.tick - 20 });
  vacantProperty(w, communityId);
  const a = gangIn(w, communityId);
  holdSubstance(w, a.memberId);

  let any = false;
  for (let t = w.tick; t < w.tick + 600; t += 1) {
    if (turfWars.runTurfWars(w, { tick: t }).length > 0) { any = true; break; }
  }
  assert.equal(any, false, 'a turf war happened with only one real gang present');
});

test('with two real rival gangs, a real dangerous lawless community, and a real contested market, a turf war eventually fights through groupFights.resolveGroupFight', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  for (let i = 0; i < 3; i += 1) w.crimeIncidents.push({ id: i + 1, community_id: communityId, category: 'theft', tick: w.tick - 20 });
  vacantProperty(w, communityId);
  const a = gangIn(w, communityId, 80);
  const b = gangIn(w, communityId, 50);
  holdSubstance(w, a.memberId);
  holdSubstance(w, b.memberId);

  let fight = null;
  for (let t = w.tick; t < w.tick + 3000 && fight === null; t += 1) {
    const results = turfWars.runTurfWars(w, { tick: t });
    if (results.length > 0) [fight] = results;
  }

  assert.ok(fight, 'no real turf war happened in 3000 ticks with every real condition met');
  // Both real stakes are simultaneously contested here -- any gang
  // member defaults to the real 'associate' tier floor with no
  // faction traits set (the same default `collapseMarkets.test.js`
  // already verified), so holding a real substance for the drug-market
  // reading ALSO qualifies as a real bookmaker for the gambling-house
  // reading. Whichever stake's own independent seeded draw hits first
  // is a real, valid outcome, not a bug -- asserting one specific stake
  // here would assert an accident of the seed, the twenty-fourth
  // standing rule's own lesson.
  assert.ok(['drug market', 'gambling house'].includes(fight.stake), `unexpected stake: ${fight.stake}`);
  assert.deepEqual(new Set([fight.orgA, fight.orgB]), new Set([a.orgId, b.orgId]));
  assert.ok(['dead', 'injured', 'unharmed'].includes(fight.result.outcomes[0]?.severity) || fight.result.intervened);
  assert.ok(
    w.historicalRecords.some((r) => r.event_type === 'turf_war' && r.where_location_id === fight.propertyId),
    'no real historical record was written for the turf war',
  );
});
