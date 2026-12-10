// Direct-reuse gameplay missions (recruit/alliance/spy/barter). See
// server/missionVariety.js's own header for why business/drug/
// extortion are NOT here this round -- each needs a real player verb
// built first.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const inventory = require('../server/inventory.js');
const produce = require('../server/produce.js');
const economy = require('../server/economy.js');
const vehicles = require('../server/vehicles.js');
const salvage = require('../server/salvage.js');
const camps = require('../server/camps.js');
const travel = require('../server/travel.js');
const missionVariety = require('../server/missionVariety.js');
const migration = require('../server/migration.js');
const businesses = require('../server/businesses.js');
const drugTrade = require('../server/drugTrade.js');
const membership = require('../server/membership.js');
const property = require('../server/property.js');
const surveillance = require('../server/surveillance.js');
const eliteCorporations = require('../server/eliteCorporations.js');

const YEAR = 365;

const SKILL_DEFINITIONS = engine.TRAIT_DEFINITIONS.filter((d) => d.family === 'skills');
const FACTION_DEFINITIONS = engine.TRAIT_DEFINITIONS.filter((d) => d.family === 'faction');

// A deterministic real gang `soldier` tier -- `membership.gangTierFor`
// reads the live `faction` trait family (never the birth sheet) and
// picks whichever of its four dimensions is the STRICT max; a fresh
// NPC's random birth draw can land on any of the four, which is why
// this is set explicitly rather than left to chance.
function makeGangSoldier(worldState, npc, gangId) {
  npc.createdTick = worldState.tick - Math.round(25 * YEAR);
  worldState.entityOrganizationMemberships.push({
    id: worldState.entityOrganizationMemberships.length + 1,
    entity_id: npc.id, organization_id: gangId, status: 'active',
  });
  const set = (name, value) => {
    const definition = FACTION_DEFINITIONS.find((d) => d.name === name);
    worldState.entityTraits.push({
      entity_id: npc.id, trait_id: definition.trait_id,
      base_value: value, current_value: value, key_modifier: 0, temporary_modifier: 0,
      permanent_modifier: 0, experience_modifier: 0, environmental_modifier: 0, relationship_modifier: 0,
    });
  };
  set('Territorial Instinct', 90);
  set('Ideological Alignment', 10);
  set('Recruitment Draw', 10);
  set('Defection Risk', 90);
}

// Real employment, the real Combat skill and Tier 2 (hunter's own real
// requirement) -- the same standing-rule-9 discipline `produce.test
// .js`'s own `person()` follows: `npc.traits` is the birth sheet,
// `getLiveEntity` never reads it, only `entity_traits` rows do.
function employAsHunter(worldState, npc) {
  const org = engine.generateOrganization({ name: `Hunting Co ${npc.id}`, type: 'business' });
  economy.hireEntity(worldState, {
    entityId: npc.id, employerOrganizationId: org.id, wage: 20, position: 'hunter', tick: worldState.tick,
  });
  const definition = SKILL_DEFINITIONS.find((d) => d.name === 'Combat');
  worldState.entityTraits.push({
    entity_id: npc.id, trait_id: definition.trait_id,
    base_value: 90, current_value: 90, key_modifier: 0, temporary_modifier: 0,
    permanent_modifier: 0, experience_modifier: 0, environmental_modifier: 0, relationship_modifier: 0,
  });
  return org;
}

function landmark(worldState, id, category, communityId, significance = 80) {
  const record = { id: 95000 + id, significance, where_location_id: id };
  worldState.historicalRecords.push(record);
  worldState.properties.push({
    id,
    type: 'civic',
    landmark_category: category,
    history_ref: record.id,
    condition: 100,
    land_size: 500,
    floors: 1,
    occupants: [],
    community_id: communityId,
    operating_organization_id: null,
    discoveries_taken: 0,
  });
  return worldState.properties[worldState.properties.length - 1];
}

function joinOrg(worldState, entityId, organizationId) {
  worldState.entityOrganizationMemberships.push({
    id: worldState.entityOrganizationMemberships.length + 1,
    entity_id: entityId,
    organization_id: organizationId,
    status: 'active',
  });
}

test('offerRecruitMission names a real eligible non-member resident', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69001;
  engine.WorldState.communities.push({ id: 69001, city_id: 69901 });
  const org = engine.generateOrganization({ name: 'Recruiting Org', type: 'business' });
  joinOrg(engine.WorldState, npc.id, org.id);
  const candidate = engine.generateNPC({ name: 'Eligible Candidate' });
  candidate.communityId = 69001;
  landmark(engine.WorldState, 69101, 'shop', 69001);

  const offer = missionVariety.offerRecruitMission(engine.WorldState, npc.id);
  assert.ok(offer, 'no recruit mission was opened');
  assert.equal(offer.candidateId, candidate.id);
  assert.match(offer.mission.objective, /Eligible Candidate/);
});

test('offerRecruitMission returns null for a citizen with no real organization, even with a real candidate present', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69002;
  engine.WorldState.communities.push({ id: 69002, city_id: 69902 });
  const candidate = engine.generateNPC({ name: 'Unreachable Candidate' });
  candidate.communityId = 69002;
  landmark(engine.WorldState, 69102, 'shop', 69002);
  assert.equal(missionVariety.offerRecruitMission(engine.WorldState, npc.id), null);
});

test('offerAllianceMission names the real OTHER organization with the most real members', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69003;
  engine.WorldState.communities.push({ id: 69003, city_id: 69903 });
  const ownOrg = engine.generateOrganization({ name: 'Own Org', type: 'business' });
  joinOrg(engine.WorldState, npc.id, ownOrg.id);
  const rivalOrg = engine.generateOrganization({ name: 'Rival Crew', type: 'faction' });
  rivalOrg.leader_id = (() => {
    const leader = engine.generateNPC({ name: 'Rival Leader' });
    leader.communityId = 69003;
    joinOrg(engine.WorldState, leader.id, rivalOrg.id);
    return leader.id;
  })();
  landmark(engine.WorldState, 69103, 'shop', 69003);

  const offer = missionVariety.offerAllianceMission(engine.WorldState, npc.id);
  assert.ok(offer, 'no alliance mission was opened');
  assert.equal(offer.organizationId, rivalOrg.id);
  assert.equal(offer.leaderId, rivalOrg.leader_id);
  assert.match(offer.mission.objective, /Rival Crew/);
});

test('offerAllianceMission returns null when no other real organization is present', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69004;
  engine.WorldState.communities.push({ id: 69004, city_id: 69904 });
  landmark(engine.WorldState, 69104, 'shop', 69004);
  assert.equal(missionVariety.offerAllianceMission(engine.WorldState, npc.id), null);
});

test('offerSpyMission names a real family member and a real other community', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69005;
  engine.WorldState.communities.push({ id: 69005, city_id: 69905 });
  engine.WorldState.communities.push({ id: 69006, city_id: 69906 });
  const family = engine.generateFamily({ surname: 'Spyfam' });
  engine.addFamilyMember(family.id, npc.id, 'founder', 1);
  const spy = engine.generateNPC({ name: 'Real Spy' });
  engine.addFamilyMember(family.id, spy.id, 'child', 2);
  landmark(engine.WorldState, 69105, 'shop', 69005);

  const offer = missionVariety.offerSpyMission(engine.WorldState, npc.id);
  assert.ok(offer, 'no spy mission was opened');
  assert.equal(offer.spyEntityId, spy.id);
  assert.notEqual(offer.targetCommunityId, npc.communityId, 'a spy mission must never target the asker\'s own real community');
  assert.match(offer.mission.objective, /Real Spy/);
});

test('offerSpyMission returns null for a citizen with no real family or organization', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69007;
  engine.WorldState.communities.push({ id: 69007, city_id: 69907 });
  landmark(engine.WorldState, 69107, 'shop', 69007);
  assert.equal(missionVariety.offerSpyMission(engine.WorldState, npc.id), null);
});

test('offerSpyMission never names a real deceased family member, and returns null when that was the only one', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69010;
  engine.WorldState.communities.push({ id: 69010, city_id: 69910 });
  engine.WorldState.communities.push({ id: 69011, city_id: 69911 });
  const family = engine.generateFamily({ surname: 'Deceasedfam' });
  engine.addFamilyMember(family.id, npc.id, 'founder', 1);
  const deceasedChild = engine.generateNPC({ name: 'Late Child' });
  deceasedChild.status = 'deceased';
  engine.addFamilyMember(family.id, deceasedChild.id, 'child', 2);
  landmark(engine.WorldState, 69110, 'shop', 69010);

  assert.equal(missionVariety.offerSpyMission(engine.WorldState, npc.id), null);
});

test('offerTravelMission names the real other city with the greatest real fuel shortfall for a held vehicle', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69013;
  engine.WorldState.communities.push({ id: 69013, city_id: 69913 });
  engine.WorldState.cities.push({ id: 69913, name: 'Origin City', latitude: 38.6, longitude: -90.2 });
  engine.WorldState.cities.push({ id: 69914, name: 'Near City', latitude: 38.7, longitude: -90.3 });
  // Pushed BEFORE the real worst city, with a real but SMALLER
  // shortfall -- a "pick the first qualifying city" bug would wrongly
  // land here instead of on the real worst case.
  engine.WorldState.cities.push({ id: 69920, name: 'Medium City', latitude: 41.3, longitude: -90.2 });
  engine.WorldState.cities.push({ id: 69915, name: 'Far City', latitude: 40.7, longitude: -74.0 });
  salvage.registerItems(engine.WorldState);
  vehicles.registerFuelItem(engine.WorldState);
  inventory.give(engine.WorldState, { entityId: npc.id, itemName: 'scooter', quantity: 1, condition: 100 });
  inventory.give(engine.WorldState, { entityId: npc.id, itemName: vehicles.FUEL_ITEM_NAME, quantity: 1 });
  landmark(engine.WorldState, 69113, 'shop', 69013);

  const offer = missionVariety.offerTravelMission(engine.WorldState, npc.id);
  assert.ok(offer, 'no travel mission opened');
  assert.equal(offer.vehicleType, 'scooter');
  assert.equal(offer.destinationCityId, 69915, 'the farther real city has the greater real fuel shortfall');
  assert.ok(offer.totalDays > offer.fuelHeld, 'the whole point is that fuel held is genuinely not enough');
  assert.match(offer.mission.objective, /Far City/);
});

test('offerTravelMission returns null when the citizen genuinely holds enough fuel for every real reachable city', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69014;
  engine.WorldState.communities.push({ id: 69014, city_id: 69916 });
  engine.WorldState.cities.push({ id: 69916, name: 'Origin City 2', latitude: 38.6, longitude: -90.2 });
  engine.WorldState.cities.push({ id: 69917, name: 'Near City 2', latitude: 38.7, longitude: -90.3 });
  salvage.registerItems(engine.WorldState);
  vehicles.registerFuelItem(engine.WorldState);
  inventory.give(engine.WorldState, { entityId: npc.id, itemName: 'scooter', quantity: 1, condition: 100 });
  inventory.give(engine.WorldState, { entityId: npc.id, itemName: vehicles.FUEL_ITEM_NAME, quantity: 1000 });
  landmark(engine.WorldState, 69114, 'shop', 69014);

  assert.equal(missionVariety.offerTravelMission(engine.WorldState, npc.id), null);
});

test('offerTravelMission returns null for a citizen holding no real vehicle at all', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69015;
  engine.WorldState.communities.push({ id: 69015, city_id: 69918 });
  engine.WorldState.cities.push({ id: 69918, name: 'Origin City 3', latitude: 38.6, longitude: -90.2 });
  engine.WorldState.cities.push({ id: 69919, name: 'Far City 3', latitude: 40.7, longitude: -74.0 });
  landmark(engine.WorldState, 69115, 'shop', 69015);

  assert.equal(missionVariety.offerTravelMission(engine.WorldState, npc.id), null);
});

// Direct instruction: "they have to hit the different type of
// towns... small town, country town, lake town, river town... a
// state, a country... different cave." See missionVariety.js's own
// header on the two real merges (small/country town; state/country)
// before writing any of these.
//
// Every one of these functions scans the ENTIRE real world
// (`worldState.cities`, every real population, every real region) by
// design -- the same real shape `offerExpansionMission` already needs
// an isolated `expansionWorld()` for below, rather than the shared
// `engine.WorldState` every narrower, locally-scoped sibling test in
// this file safely mutates. Reusing the shared world here would let a
// stray zero-population or cross-region city left behind by an
// earlier test in this same file answer a "which real city qualifies"
// scan it was never meant to be part of.
function touringWorld() {
  return {
    tick: 0,
    npcs: [],
    communities: [],
    cities: [],
    properties: [],
    historicalRecords: [],
    regions: [],
    missions: [],
  };
}

function touringLandmark(worldState, id, category, communityId, cityId) {
  const record = { id: 95000 + id, significance: 80, where_location_id: id };
  worldState.historicalRecords.push(record);
  const property = {
    id, landmark_category: category, history_ref: record.id, community_id: communityId, city_id: cityId, occupants: [],
  };
  worldState.properties.push(property);
  return property;
}

test('offerLakeTownMission names the real nearest other city with a real lake landmark, not a nearer city with none', () => {
  const w = touringWorld();
  const npc = { id: 1, communityId: 10, status: 'active', createdTick: 0 };
  w.npcs.push(npc);
  w.communities.push({ id: 10, city_id: 810 });
  w.cities.push({ id: 810, name: 'Origin City', latitude: 38.6, longitude: -90.2 });
  // Nearer, but no real lake -- must be skipped in favour of the
  // farther real lake town.
  w.communities.push({ id: 11, city_id: 811 });
  w.cities.push({ id: 811, name: 'Dry Near City', latitude: 38.7, longitude: -90.3 });
  w.communities.push({ id: 12, city_id: 812 });
  w.cities.push({ id: 812, name: 'Lakeview', latitude: 40.7, longitude: -74.0 });
  touringLandmark(w, 913, 'civic', 10, 810);
  touringLandmark(w, 914, 'lake', 12, 812);

  const offer = missionVariety.offerLakeTownMission(w, npc.id);
  assert.ok(offer, 'no lake-town mission opened');
  assert.equal(offer.targetType, 'lake_town');
  assert.equal(offer.destinationCityId, 812);
  assert.match(offer.mission.objective, /Lakeview/);
});

test('offerRiverTownMission names the real nearest other city with a real river landmark', () => {
  const w = touringWorld();
  const npc = { id: 1, communityId: 13, status: 'active', createdTick: 0 };
  w.npcs.push(npc);
  w.communities.push({ id: 13, city_id: 813 });
  w.cities.push({ id: 813, name: 'Origin City 2', latitude: 38.6, longitude: -90.2 });
  w.communities.push({ id: 14, city_id: 814 });
  w.cities.push({ id: 814, name: 'Riverside', latitude: 38.9, longitude: -90.0 });
  touringLandmark(w, 915, 'civic', 13, 813);
  touringLandmark(w, 916, 'river', 14, 814);

  const offer = missionVariety.offerRiverTownMission(w, npc.id);
  assert.ok(offer, 'no river-town mission opened');
  assert.equal(offer.targetType, 'river_town');
  assert.equal(offer.destinationCityId, 814);
});

test('offerCaveMission names the real nearest other city with a real cave-system landmark, and returns null when none exists anywhere', () => {
  const w = touringWorld();
  const npc = { id: 1, communityId: 15, status: 'active', createdTick: 0 };
  w.npcs.push(npc);
  w.communities.push({ id: 15, city_id: 815 });
  w.cities.push({ id: 815, name: 'Origin City 3', latitude: 38.6, longitude: -90.2 });
  w.communities.push({ id: 16, city_id: 816 });
  w.cities.push({ id: 816, name: 'No Cave City', latitude: 38.7, longitude: -90.3 });
  touringLandmark(w, 917, 'civic', 15, 815);

  assert.equal(
    missionVariety.offerCaveMission(w, npc.id), null,
    'a cave mission was opened with no real cave-system landmark anywhere in this world',
  );

  w.communities.push({ id: 17, city_id: 817 });
  w.cities.push({ id: 817, name: 'Cave City', latitude: 40.7, longitude: -74.0 });
  touringLandmark(w, 918, 'cave-system', 17, 817);

  const offer = missionVariety.offerCaveMission(w, npc.id);
  assert.ok(offer, 'no cave mission opened once a real cave-system landmark exists');
  assert.equal(offer.destinationCityId, 817);
});

test("offerSmallTownMission names a real other city below the world's own median city population, not a nearer, bigger one", () => {
  const w = touringWorld();
  const npc = { id: 1, communityId: 18, status: 'active', createdTick: 0 };
  w.npcs.push(npc);
  w.communities.push({ id: 18, city_id: 818 });
  w.cities.push({ id: 818, name: 'Metro', latitude: 38.6, longitude: -90.2 });
  // Nearer, but genuinely above the world's median population.
  w.communities.push({ id: 19, city_id: 819 });
  w.cities.push({ id: 819, name: 'Also Big City', latitude: 38.7, longitude: -90.3 });
  w.communities.push({ id: 20, city_id: 820 });
  w.cities.push({ id: 820, name: 'Hollow', latitude: 40.7, longitude: -74.0 });
  touringLandmark(w, 919, 'civic', 18, 818);
  for (let i = 0; i < 20; i += 1) w.npcs.push({ id: 100 + i, communityId: 18, status: 'active', createdTick: 0 });
  for (let i = 0; i < 20; i += 1) w.npcs.push({ id: 200 + i, communityId: 19, status: 'active', createdTick: 0 });
  w.npcs.push({ id: 300, communityId: 20, status: 'active', createdTick: 0 });

  const offer = missionVariety.offerSmallTownMission(w, npc.id);
  assert.ok(offer, 'no small-town mission opened');
  assert.equal(offer.targetType, 'small_town');
  assert.equal(offer.destinationCityId, 820, 'the real sparsely-populated city should be named, not the nearer big one');
});

test('offerDifferentCountryMission names the real nearest other city whose own real region carries a different countryKey, and returns null between two real cities in the identical real country', () => {
  const w = touringWorld();
  const regionHome = migration.generateRegion(w, { name: 'Home Region', countryKey: 'united-states' });
  const regionForeign = migration.generateRegion(w, { name: 'Foreign Region', countryKey: 'japan' });
  const npc = { id: 1, communityId: 21, status: 'active', createdTick: 0 };
  w.npcs.push(npc);
  w.communities.push({ id: 21, city_id: 821 });
  w.cities.push({ id: 821, name: 'Home City', latitude: 38.6, longitude: -90.2, region_id: regionHome.id });
  // A nearer real city, but the identical real country -- domestic,
  // never "abroad".
  w.communities.push({ id: 22, city_id: 822 });
  w.cities.push({ id: 822, name: 'Domestic City', latitude: 38.7, longitude: -90.3, region_id: regionHome.id });
  w.communities.push({ id: 23, city_id: 823 });
  w.cities.push({ id: 823, name: 'Foreign City', latitude: 35.6, longitude: 139.7, region_id: regionForeign.id });
  touringLandmark(w, 920, 'civic', 21, 821);

  const offer = missionVariety.offerDifferentCountryMission(w, npc.id);
  assert.ok(offer, 'no different-country mission opened');
  assert.equal(offer.targetType, 'different_country');
  assert.equal(offer.destinationCityId, 823, 'the real foreign city should be named, not the nearer domestic one');

  // And the merge this file's own header documents: two real cities in
  // the identical real country never qualify as "abroad", however far
  // apart they are drawn.
  w.cities = w.cities.filter((c) => c.id !== 823);
  assert.equal(
    missionVariety.offerDifferentCountryMission(w, npc.id), null,
    'a domestic-only world should never offer a real "different country" mission',
  );
});

test('offerTouringMission throws on a target type that is not real', () => {
  const w = touringWorld();
  const npc = { id: 1, communityId: 24, status: 'active', createdTick: 0 };
  w.npcs.push(npc);
  w.communities.push({ id: 24, city_id: 824 });
  w.cities.push({ id: 824, name: 'Origin City 4', latitude: 38.6, longitude: -90.2 });
  touringLandmark(w, 921, 'civic', 24, 824);

  assert.throws(() => missionVariety.offerTouringMission(w, npc.id, 'moon_base'));
});

test('offerNomadicMission points at the real nearest other city for a family whose real head is genuinely at a real camp', () => {
  const head = engine.generateNPC();
  head.communityId = 69021;
  engine.WorldState.communities.push({ id: 69021, city_id: 69921 });
  // Deliberately distinct, unused coordinates -- `worldState.cities`
  // accumulates across every test in this file (no reset between
  // them), so reusing an earlier test's exact origin position would
  // put a real, unrelated, zero-distance city into this scan too.
  engine.WorldState.cities.push({ id: 69921, name: 'Camp City', latitude: 25.0, longitude: -80.0 });
  engine.WorldState.cities.push({ id: 69922, name: 'Nearest City', latitude: 25.1, longitude: -80.1 });
  engine.WorldState.cities.push({ id: 69923, name: 'Farther City', latitude: 47.6, longitude: -122.3 });
  const family = engine.generateFamily({ surname: 'Nomadfam', headNpcId: head.id });
  engine.addFamilyMember(family.id, head.id, 'founder', 1);
  const camp = camps.establishCamp(engine.WorldState, head.id, { communityId: 69021, campType: 'lake' });
  landmark(engine.WorldState, 69121, 'shop', 69021);

  const offer = missionVariety.offerNomadicMission(engine.WorldState, head.id);
  assert.ok(offer, 'no nomadic mission was opened');
  assert.equal(offer.campId, camp.id);
  assert.equal(offer.destinationCityId, 69922, 'the real nearest other city, not the farther one');
  assert.match(offer.mission.objective, /Nearest City/);
});

test('offerNomadicMission returns null for a family whose real head is not nomadic at all', () => {
  const head = engine.generateNPC();
  head.communityId = 69024;
  engine.WorldState.communities.push({ id: 69024, city_id: 69924 });
  engine.WorldState.cities.push({ id: 69924, name: 'Settled City', latitude: 38.6, longitude: -90.2 });
  const family = engine.generateFamily({ surname: 'Settledfam', headNpcId: head.id });
  engine.addFamilyMember(family.id, head.id, 'founder', 1);
  landmark(engine.WorldState, 69124, 'shop', 69024);

  assert.equal(missionVariety.offerNomadicMission(engine.WorldState, head.id), null);
});

test('offerNomadicMission returns null for a family whose real head is on a real journey, not a camp -- a journey status carries no real campId to resolve', () => {
  const head = engine.generateNPC();
  head.communityId = 69025;
  engine.WorldState.communities.push({ id: 69025, city_id: 69925 });
  engine.WorldState.cities.push({ id: 69925, name: 'Departure City', latitude: 38.6, longitude: -90.2 });
  engine.WorldState.cities.push({ id: 69926, name: 'Arrival City', latitude: 40.7, longitude: -74.0 });
  const family = engine.generateFamily({ surname: 'Travelfam', headNpcId: head.id });
  engine.addFamilyMember(family.id, head.id, 'founder', 1);
  travel.beginJourney(engine.WorldState, head.id, { destinationCityId: 69926, tick: engine.WorldState.tick });
  landmark(engine.WorldState, 69125, 'shop', 69025);

  assert.equal(missionVariety.offerNomadicMission(engine.WorldState, head.id), null);
});

test('offerNomadicMission returns null for a citizen with no real family or organization at all', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69026;
  engine.WorldState.communities.push({ id: 69026, city_id: 69927 });
  landmark(engine.WorldState, 69126, 'shop', 69026);

  assert.equal(missionVariety.offerNomadicMission(engine.WorldState, npc.id), null);
});

test('offerBarterMission names a real resident holding the real scarcest survival resource', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69008;
  engine.WorldState.communities.push({ id: 69008, city_id: 69908 });
  engine.WorldState.resources.push({
    id: engine.WorldState.resources.length + 1,
    city_id: 69908, resource_type: 'water', supply: 10, demand: 100,
  });
  const holder = engine.generateNPC({ name: 'Water Holder' });
  holder.communityId = 69008;
  produce.registerItems(engine.WorldState);
  inventory.give(engine.WorldState, { entityId: holder.id, itemName: 'clean_water', quantity: 5 });
  landmark(engine.WorldState, 69108, 'shop', 69008);

  const offer = missionVariety.offerBarterMission(engine.WorldState, npc.id);
  assert.ok(offer, 'no barter mission was opened');
  assert.equal(offer.partnerId, holder.id);
  assert.equal(offer.resourceName, 'water');
  assert.equal(offer.itemName, 'clean_water');
  assert.match(offer.mission.objective, /Water Holder/);
});

test('offerHuntMission opens a real mission for a citizen genuinely employed as a hunter with the real skill/tier', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69011;
  npc.education = 'secondary';
  engine.WorldState.communities.push({ id: 69011, city_id: 69911 });
  employAsHunter(engine.WorldState, npc);
  landmark(engine.WorldState, 69111, 'shop', 69011);

  const offer = missionVariety.offerHuntMission(engine.WorldState, npc.id);
  assert.ok(offer, 'no hunt mission was opened');
  assert.match(offer.mission.objective, /raw_meat/);
  assert.equal(offer.mission.reward, missionVariety.MISSION_HUNT_REWARD);
});

test('offerHuntMission returns null for a citizen not really employed as a hunter, even in a community with a real anchor', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69012;
  npc.education = 'secondary';
  engine.WorldState.communities.push({ id: 69012, city_id: 69912 });
  landmark(engine.WorldState, 69112, 'shop', 69012);

  assert.equal(missionVariety.offerHuntMission(engine.WorldState, npc.id), null);
});

test('offerBarterMission returns null when the city is not really short of anything, even with a real holder present', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69009;
  engine.WorldState.communities.push({ id: 69009, city_id: 69909 });
  engine.WorldState.resources.push({
    id: engine.WorldState.resources.length + 1,
    city_id: 69909, resource_type: 'water', supply: 100, demand: 50,
  });
  const holder = engine.generateNPC({ name: 'Unneeded Holder' });
  holder.communityId = 69009;
  produce.registerItems(engine.WorldState);
  inventory.give(engine.WorldState, { entityId: holder.id, itemName: 'clean_water', quantity: 5 });
  landmark(engine.WorldState, 69109, 'shop', 69009);
  assert.equal(missionVariety.offerBarterMission(engine.WorldState, npc.id), null);
});

// ---------------------------------------------------------------------
// Task #124 -- org expansion, the eighth offer*Mission.
//
// A hand-built, ISOLATED world (not `engine.WorldState`) on purpose --
// this function scans EVERY real city in the world, and
// `engine.WorldState` accumulates cities across every test in this
// file with no reset between them (the same convention
// `offerNomadicMission`'s own tests already warn about). Scanning the
// whole shared world would make "the one real candidate" depend on
// which of dozens of leftover cities happens to compare best, which is
// nothing a test should assert on. `control.test.js`'s and
// `build-barricade.test.js`'s own hand-built `world()` fixtures are
// the precedent: neither `missionVariety.js`'s functions nor
// `control.js`'s are bound to `engine.WorldState` at all.
function expansionWorld(tick = 10000) {
  return {
    tick,
    families: [],
    familyMemberships: [],
    npcs: [],
    entityOrganizationMemberships: [],
    organizations: [],
    properties: [],
    communities: [],
    cities: [],
    inventory: [],
    barterItems: [],
    employmentRecords: [],
    entityTraits: [],
    missions: [],
  };
}

function expansionFounder(w, { npcId, familyId, organizationId, tick }) {
  w.npcs.push({ id: npcId, status: 'alive', createdTick: tick - Math.round(30 * 365) });
  w.families.push({ id: familyId, surname: `Expando ${familyId}`, unity: 100, conflict: 0, head_npc_id: npcId });
  w.familyMemberships.push({ entity_id: npcId, family_id: familyId, role: 'founder', generation_number: 1 });
  w.entityOrganizationMemberships.push({
    id: npcId, entity_id: npcId, organization_id: organizationId, status: 'active',
  });
  w.organizations.push({ id: organizationId, type: 'business', leader_id: npcId });
  // §26 `tools`, the real materiel `TOOLS_PER_HAND` requires -- the
  // same real item `control.test.js`'s own `kit()` uses.
  w.inventory.push({
    id: w.inventory.length + 1, holder_entity_id: npcId, item_name: 'Hammer', quantity: 2, condition: 80,
  });
}

function expansionProperty(w, { id, communityId, operatingOrganizationId = null }) {
  w.properties.push({
    id, type: 'commercial', operating_organization_id: operatingOrganizationId,
    community_id: communityId, condition: 100, land_size: 500, floors: 1, occupants: [], discoveries_taken: 0,
  });
}

test('offerExpansionMission points at a real viable property in a real city the organization does not already reach', () => {
  const w = expansionWorld();
  expansionFounder(w, { npcId: 1, familyId: 900, organizationId: 500, tick: w.tick });

  // Home city -- the real property the organization already operates.
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100, name: 'Home City' });
  expansionProperty(w, { id: 1000, communityId: 10, operatingOrganizationId: 500 });

  // A real, different city the organization does not reach yet, with
  // one real, trivially-capturable property (no holders, no operator).
  w.communities.push({ id: 20, city_id: 200 });
  w.cities.push({ id: 200, name: 'New City' });
  expansionProperty(w, { id: 2000, communityId: 20 });

  const offer = missionVariety.offerExpansionMission(w, 1);
  assert.ok(offer, 'no expansion mission was offered');
  assert.equal(offer.destinationCityId, 200, 'the real city the organization does not already reach');
  assert.equal(offer.locationId, 2000);
  assert.match(offer.mission.objective, /New City/);
  assert.ok(offer.finalSuccessProbability > 0);
});

test('offerExpansionMission keeps scanning past a real but genuinely unviable first-found city, rather than stopping there', () => {
  const w = expansionWorld();
  expansionFounder(w, { npcId: 1, familyId: 900, organizationId: 500, tick: w.tick });

  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100, name: 'Home City' });
  expansionProperty(w, { id: 1000, communityId: 10, operatingOrganizationId: 500 });

  // Checked FIRST (lower id) and genuinely NOT viable: three real
  // holders push the real required force past what a one-person
  // tribe can field, so `compositionRequirementMet` is false and
  // `viableTargetsFor` excludes it outright -- a function that
  // stopped at the first non-home city would see nothing here and
  // return null, never reaching the real opportunity below.
  w.communities.push({ id: 20, city_id: 200 });
  w.cities.push({ id: 200, name: 'Overheld City' });
  for (let i = 0; i < 3; i += 1) {
    w.npcs.push({ id: 100 + i, status: 'alive', createdTick: w.tick - Math.round(30 * 365), home_property_id: 2000 });
  }
  expansionProperty(w, { id: 2000, communityId: 20 });

  // Checked SECOND and genuinely viable: nobody holds it at all --
  // the real "a flat with nobody holding it still takes one person" floor.
  w.communities.push({ id: 30, city_id: 300 });
  w.cities.push({ id: 300, name: 'Open City' });
  expansionProperty(w, { id: 3000, communityId: 30 });

  const offer = missionVariety.offerExpansionMission(w, 1);
  assert.ok(offer, 'the real viable city past the unviable one was missed');
  assert.equal(offer.destinationCityId, 300);
  assert.equal(offer.locationId, 3000);
});

// Pins the one real behaviour left once two cities are BOTH
// genuinely viable for the same tribe at once: every such candidate
// ties at the identical `finalSuccessProbability` (the tribe and tick
// are fixed within one call, and `control.assess`'s own `margin` term
// is provably 1 on every candidate it accepts -- see the function's
// own header), so there is no real "better" to rank, and the function
// stops at the first one found rather than scanning needlessly on.
test('offerExpansionMission picks the first real viable city found when more than one genuinely qualifies', () => {
  const w = expansionWorld();
  expansionFounder(w, { npcId: 1, familyId: 900, organizationId: 500, tick: w.tick });

  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100, name: 'Home City' });
  expansionProperty(w, { id: 1000, communityId: 10, operatingOrganizationId: 500 });

  w.communities.push({ id: 20, city_id: 200 });
  w.cities.push({ id: 200, name: 'First Open City' });
  expansionProperty(w, { id: 2000, communityId: 20 });

  w.communities.push({ id: 30, city_id: 300 });
  w.cities.push({ id: 300, name: 'Second Open City' });
  expansionProperty(w, { id: 3000, communityId: 30 });

  const offer = missionVariety.offerExpansionMission(w, 1);
  assert.ok(offer);
  assert.equal(offer.destinationCityId, 200, 'the first real viable city, not the second');
  assert.equal(offer.locationId, 2000);
});

test('offerExpansionMission returns null for a citizen with no real organization at all', () => {
  const w = expansionWorld();
  w.npcs.push({ id: 1, status: 'alive', createdTick: w.tick - Math.round(30 * 365) });
  w.families.push({ id: 900, surname: 'No Org', unity: 100, conflict: 0, head_npc_id: 1 });
  w.familyMemberships.push({ entity_id: 1, family_id: 900, role: 'founder', generation_number: 1 });
  w.inventory.push({
    id: w.inventory.length + 1, holder_entity_id: 1, item_name: 'Hammer', quantity: 2, condition: 80,
  });
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100, name: 'Only City' });
  // A real UNOPERATED property (`operating_organization_id: null`) --
  // present on purpose, so this actually discriminates the org check.
  // `ownOrganizationIdOf` returning null must not be allowed to match
  // this property's own null `operating_organization_id` in the
  // `homeProperties` filter below and get treated as a real "home";
  // without the explicit early return, that coincidence would make
  // city 100 count as reached and this community's own real viable
  // target in a SECOND city would wrongly be offered to someone with
  // no organization at all.
  expansionProperty(w, { id: 1000, communityId: 10 });
  // A real OTHER organization's property, genuinely unoperated by
  // "no organization" (id 999 is unrelated to this citizen entirely)
  // -- without the early return, this city would wrongly read as a
  // real, trivially-capturable expansion opportunity.
  w.organizations.push({ id: 999, type: 'business', leader_id: null });
  w.communities.push({ id: 20, city_id: 200 });
  w.cities.push({ id: 200, name: 'Other City' });
  expansionProperty(w, { id: 2000, communityId: 20, operatingOrganizationId: 999 });

  assert.equal(missionVariety.offerExpansionMission(w, 1), null);
});

// NOT a mutation-guarded check on `tribeId == null` -- there is no
// family row with `id === null` to match, so `control.assess` (and
// `viableTargetsFor` over it) already excludes every candidate for a
// null tribe on its own; removing the explicit early-return changes
// nothing a mutation test can observe. This asserts the real,
// observable behaviour instead: a real organization member with no
// real family gets no expansion mission, full stop, by whichever real
// path produces that -- the explicit check is kept anyway because it
// fails fast and says why, the same documentation role `assessTakeover`
// /`attemptTakeover`'s own (throwing) family check plays one layer up.
test('offerExpansionMission returns null for a real organization member with no real family of their own', () => {
  const w = expansionWorld();
  w.npcs.push({ id: 1, status: 'alive', createdTick: w.tick - Math.round(30 * 365) });
  w.organizations.push({ id: 500, type: 'business', leader_id: 1 });
  w.entityOrganizationMemberships.push({ id: 1, entity_id: 1, organization_id: 500, status: 'active' });
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100, name: 'Only City' });
  expansionProperty(w, { id: 1000, communityId: 10, operatingOrganizationId: 500 });

  assert.equal(missionVariety.offerExpansionMission(w, 1), null);
});

test('offerExpansionMission returns null for a real organization with no real property anywhere yet -- nothing to expand FROM', () => {
  const w = expansionWorld();
  expansionFounder(w, { npcId: 1, familyId: 900, organizationId: 500, tick: w.tick });
  w.communities.push({ id: 20, city_id: 200 });
  w.cities.push({ id: 200, name: 'Only Other City' });
  expansionProperty(w, { id: 2000, communityId: 20 });

  assert.equal(missionVariety.offerExpansionMission(w, 1), null);
});

test('offerExpansionMission returns null for a world with only the organization\'s own home city -- nothing to expand TO', () => {
  const w = expansionWorld();
  expansionFounder(w, { npcId: 1, familyId: 900, organizationId: 500, tick: w.tick });
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100, name: 'Only City' });
  expansionProperty(w, { id: 1000, communityId: 10, operatingOrganizationId: 500 });

  assert.equal(missionVariety.offerExpansionMission(w, 1), null);
});

// ---------------------------------------------------------------------
// Task #189 -- "elite/corporate-owning families restructure and
// retake major markets post-collapse." The mechanism itself
// (`eliteCorporations.displacedFrom`, `control.attempt`'s own generic
// organization-scale takeover) needed no new code at all, checked
// directly before writing this file's own header said so; this is
// only the discoverability half, the identical shape
// `offerExpansionMission` already gives `control.viableTargetsFor`.
// ---------------------------------------------------------------------

function retakeWorld(tick = 10000) {
  const w = {
    tick,
    families: [],
    familyMemberships: [],
    npcs: [],
    entityOrganizationMemberships: [],
    organizations: [],
    properties: [],
    communities: [],
    cities: [],
    inventory: [],
    barterItems: [],
    employmentRecords: [],
    entityTraits: [],
    missions: [],
    individualFinances: [],
    investments: [],
  };
  economy.reseedIds(w);
  return w;
}

function retakeFounder(w, { npcId, familyId, savings = 0 } = {}) {
  w.npcs.push({ id: npcId, status: 'active', createdTick: w.tick - Math.round(30 * 365) });
  w.families.push({ id: familyId, surname: `Retake ${familyId}`, head_npc_id: npcId });
  w.familyMemberships.push({ entity_id: npcId, family_id: familyId, role: 'head' });
  economy.generateIndividualFinances(w, npcId, { savings, tick: w.tick });
}

function stubRetakeGenerateOrganization(w) {
  let nextId = 7000;
  return (options) => {
    const organization = {
      id: nextId++, type: options.type, name: options.name,
      founder_id: options.founderId ?? null, leader_id: options.leaderId ?? null,
      assets: 0, income: 0,
    };
    w.organizations.push(organization);
    return organization;
  };
}

test('offerRetakeMission: null for a founder whose own real corporation has not been displaced', () => {
  const w = retakeWorld();
  retakeFounder(w, { npcId: 1, familyId: 900, savings: 1000 });
  const result = eliteCorporations.foundEliteCorporation(w, {
    name: 'Riverfront Megacorp', ownerEntityId: 1,
    generateOrganization: stubRetakeGenerateOrganization(w), tick: w.tick,
  });
  w.properties.push({
    id: 2000, type: 'commercial', operating_organization_id: result.organization.id,
    community_id: 10, condition: 100, land_size: 500, floors: 1, occupants: [], discoveries_taken: 0,
  });

  assert.equal(missionVariety.offerRetakeMission(w, 1), null);
});

test('offerRetakeMission: points at the real operated property of the family\'s own displaced corporation', () => {
  const w = retakeWorld();
  retakeFounder(w, { npcId: 1, familyId: 900, savings: 1000 });
  const result = eliteCorporations.foundEliteCorporation(w, {
    name: 'Riverfront Megacorp', ownerEntityId: 1,
    generateOrganization: stubRetakeGenerateOrganization(w), tick: w.tick,
  });
  const organization = result.organization;
  w.properties.push({
    id: 2000, type: 'commercial', operating_organization_id: organization.id,
    community_id: 10, condition: 100, land_size: 500, floors: 1, occupants: [], discoveries_taken: 0,
  });

  organization.leader_id = null; // collapse -- the founder is gone, nobody holds it

  const offer = missionVariety.offerRetakeMission(w, 1);
  assert.ok(offer, 'no retake mission was offered');
  assert.equal(offer.organizationId, organization.id);
  assert.equal(offer.locationId, 2000);
  assert.match(offer.mission.objective, /Riverfront Megacorp/);
  assert.equal(offer.mission.location_property_id, 2000);
});

test('offerRetakeMission: returns null for a citizen with no real family of their own', () => {
  const w = retakeWorld();
  w.npcs.push({ id: 1, status: 'active' });
  assert.equal(missionVariety.offerRetakeMission(w, 1), null);
});

test('offerRetakeMission: ignores a displaced corporation that was never this family\'s own', () => {
  const w = retakeWorld();
  retakeFounder(w, { npcId: 1, familyId: 900, savings: 1000 });
  retakeFounder(w, { npcId: 2, familyId: 901, savings: 1000 }); // an unrelated family
  const result = eliteCorporations.foundEliteCorporation(w, {
    name: 'Somebody Else\'s Corp', ownerEntityId: 2,
    generateOrganization: stubRetakeGenerateOrganization(w), tick: w.tick,
  });
  result.organization.leader_id = null;
  w.properties.push({
    id: 2001, type: 'commercial', operating_organization_id: result.organization.id,
    community_id: 10, condition: 100, land_size: 500, floors: 1, occupants: [], discoveries_taken: 0,
  });

  assert.equal(missionVariety.offerRetakeMission(w, 1), null);
});

// ---------------------------------------------------------------------
// Task #130 -- the ninth offer*Mission, closing the extortion verb gap
// this file's own header named when business/drug/extortion were split
// out of task #118. Same hand-built-isolated-world reasoning as
// `offerExpansionMission` above: `authority.writOf`/`holderOf` read
// REAL territory blocks and infrastructure, and the shared
// `engine.WorldState` accumulates both across every earlier test in
// this file.
// ---------------------------------------------------------------------

const { ORGANIZATION_DEFINITIONS } = require('../server/traitDefinitions.js');
const { generateEntityTraits } = require('../server/entityTraits.js');

function extortionWorld(tick = 10000) {
  return {
    tick,
    npcs: [],
    entityOrganizationMemberships: [],
    organizations: [],
    properties: [],
    communities: [],
    cities: [],
    territoryBlocks: [],
    infrastructure: [],
    entityTraits: [],
    missions: [],
  };
}

// A real organization with real, live `organization` traits —
// `authority.holderOf` reads `territory`/`power` through
// `getLiveEntity`, never a static field, the identical real
// substrate `test/extortion.test.js`'s own `organization()` helper
// already builds.
function extortionOrg(w, { id, leaderId = null }) {
  const org = { id, type: 'business', leader_id: leaderId };
  w.organizations.push(org);
  w.entityTraits.push(...generateEntityTraits(id, w.tick, ORGANIZATION_DEFINITIONS, () => 50));
  return org;
}

// A real, fortified territory block this faction holds, with no real
// `public_safety` infrastructure at all — the honest `contested`/
// `lawless` substrate `test/extortion.test.js`'s own `heldCommunity`
// helper already establishes, built again here rather than required
// across test files.
function extortionHeldCommunity(w, factionId, { communityId, cityId }) {
  w.cities.push({ id: cityId });
  w.communities.push({ id: communityId, city_id: cityId });
  w.infrastructure.push({
    id: communityId * 10, city_id: cityId, type: 'public_safety', capacity: 1, condition: 0, maintenance_level: 0, age: 0,
  });
  w.territoryBlocks.push({
    id: communityId * 10 + 1, community_id: communityId, faction_id: factionId, status: 'fortified',
  });
}

function extortionTargetProperty(w, { id, communityId, operatingOrganizationId }) {
  w.properties.push({ id, community_id: communityId, operating_organization_id: operatingOrganizationId, condition: 80 });
}

test('offerExtortionMission points at a real target business in a real community the npc\'s own organization genuinely holds', () => {
  const w = extortionWorld();
  w.npcs.push({ id: 1, status: 'alive' });
  const faction = extortionOrg(w, { id: 500, leaderId: 1 });
  extortionHeldCommunity(w, faction.id, { communityId: 10, cityId: 100 });
  const target = extortionOrg(w, { id: 600 });
  target.assets = 1000;
  extortionTargetProperty(w, { id: 1000, communityId: 10, operatingOrganizationId: target.id });

  const result = missionVariety.offerExtortionMission(w, 1);
  assert.ok(result, 'a real leader with a real held community and a real target returned null');
  assert.equal(result.targetOrganizationId, target.id);
  assert.equal(result.factionOrganizationId, faction.id);
  assert.equal(result.communityId, 10);
  assert.match(result.mission.objective, /Demand tribute/);
});

test('offerExtortionMission returns null for an npc who is a real MEMBER but not the real LEADER of an organization', () => {
  // Membership alone (`ownOrganizationIdOf`) is not enough here --
  // `demandTribute`'s own real authority check requires leadership,
  // and offering a mission a player could never actually resolve
  // would be a mission about nothing, this file's own standing rule.
  const w = extortionWorld();
  w.npcs.push({ id: 1, status: 'alive' });
  const faction = extortionOrg(w, { id: 500, leaderId: 2 });
  w.entityOrganizationMemberships.push({ id: 1, entity_id: 1, organization_id: 500, status: 'active' });
  extortionHeldCommunity(w, faction.id, { communityId: 10, cityId: 100 });
  const target = extortionOrg(w, { id: 600 });
  target.assets = 1000;
  extortionTargetProperty(w, { id: 1000, communityId: 10, operatingOrganizationId: target.id });

  assert.equal(missionVariety.offerExtortionMission(w, 1), null);
});

test('offerExtortionMission returns null when the npc\'s organization holds no real ground anywhere', () => {
  const w = extortionWorld();
  w.npcs.push({ id: 1, status: 'alive' });
  extortionOrg(w, { id: 500, leaderId: 1 });
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100 });
  const target = extortionOrg(w, { id: 600 });
  target.assets = 1000;
  extortionTargetProperty(w, { id: 1000, communityId: 10, operatingOrganizationId: target.id });

  assert.equal(missionVariety.offerExtortionMission(w, 1), null);
});

test('offerExtortionMission returns null when the held community has no real extortable target', () => {
  const w = extortionWorld();
  w.npcs.push({ id: 1, status: 'alive' });
  const faction = extortionOrg(w, { id: 500, leaderId: 1 });
  extortionHeldCommunity(w, faction.id, { communityId: 10, cityId: 100 });
  // A real target with zero assets -- extortion.operatingBusinessesIn
  // finds it, but nothing real to demand.
  const target = extortionOrg(w, { id: 600 });
  target.assets = 0;
  extortionTargetProperty(w, { id: 1000, communityId: 10, operatingOrganizationId: target.id });

  assert.equal(missionVariety.offerExtortionMission(w, 1), null);
});

// ---------------------------------------------------------------------
// Task #128 -- the tenth offer*Mission, closing the business verb gap
// this file's own header named alongside the extortion one. A
// hand-built, isolated world again, for the same reason: `economy
// .goingWage` reads EVERY active employment record in the whole
// world, and the shared `engine.WorldState` accumulates them across
// every earlier test in this file.
// ---------------------------------------------------------------------

function businessMissionWorld(tick = 10000) {
  return {
    tick,
    npcs: [],
    organizations: [],
    properties: [],
    communities: [],
    cities: [],
    employmentRecords: [],
    individualFinances: [],
    missions: [],
  };
}

function businessMissionPerson(w, { id, communityId, savings = 0, createdTick }) {
  w.npcs.push({ id, status: 'active', communityId, createdTick });
  economy.generateIndividualFinances(w, id, { savings, tick: w.tick });
}

// A real going wage for `economy.goingWage` to read -- one other real
// organization with one real employee, the identical minimal shape
// `test/businesses.test.js`'s own `foundBusiness` tests already use.
function businessMissionGoingWage(w, wage) {
  w.organizations.push({ id: 9000, type: 'business', assets: 0, income: 0, expenses: 0 });
  businessMissionPerson(w, { id: 9001, communityId: null, createdTick: w.tick - 10000 });
  w.employmentRecords.push({
    id: 9000, entity_id: 9001, employer_organization_id: 9000, wage, status: 'active', position: null,
  });
}

const BUSINESS_WORKING_AGE_CREATED_TICK = (tick) => tick - Math.round((economy.WORKING_AGE + 5) * 365);

test('offerBusinessMission points at founding a real business for a real citizen with real savings to cover it', () => {
  const w = businessMissionWorld();
  businessMissionGoingWage(w, 50);
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100 });
  w.properties.push({ id: 1000, community_id: 10 });
  const capital = 50 * businesses.STARTUP_CAPITAL_WAGE_MULTIPLE;
  businessMissionPerson(w, {
    id: 1, communityId: 10, savings: capital + 1000, createdTick: BUSINESS_WORKING_AGE_CREATED_TICK(w.tick),
  });

  const result = missionVariety.offerBusinessMission(w, 1);
  assert.ok(result, 'a real eligible citizen with real covering savings returned null');
  assert.equal(result.capital, capital);
  assert.match(result.mission.objective, /Found a real business/);
});

test('offerBusinessMission returns null without enough real savings to cover the real startup capital', () => {
  const w = businessMissionWorld();
  businessMissionGoingWage(w, 50);
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100 });
  w.properties.push({ id: 1000, community_id: 10 });
  businessMissionPerson(w, {
    id: 1, communityId: 10, savings: 10, createdTick: BUSINESS_WORKING_AGE_CREATED_TICK(w.tick),
  });

  assert.equal(missionVariety.offerBusinessMission(w, 1), null);
});

test('offerBusinessMission returns null for a real citizen under working age, however rich', () => {
  const w = businessMissionWorld();
  businessMissionGoingWage(w, 50);
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100 });
  w.properties.push({ id: 1000, community_id: 10 });
  // A real 5-year-old, well under economy.WORKING_AGE (16).
  businessMissionPerson(w, {
    id: 1, communityId: 10, savings: 1000000, createdTick: w.tick - Math.round(5 * 365),
  });

  assert.equal(missionVariety.offerBusinessMission(w, 1), null);
});

test('offerBusinessMission returns null for an imprisoned citizen, however rich and however old', () => {
  const w = businessMissionWorld();
  businessMissionGoingWage(w, 50);
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100 });
  w.properties.push({ id: 1000, community_id: 10 });
  businessMissionPerson(w, {
    id: 1, communityId: 10, savings: 1000000, createdTick: BUSINESS_WORKING_AGE_CREATED_TICK(w.tick),
  });
  w.npcs.find((n) => n.id === 1).status = 'imprisoned';

  assert.equal(missionVariety.offerBusinessMission(w, 1), null);
});

test('offerBusinessMission returns null with no real going wage anywhere (no labour market yet)', () => {
  const w = businessMissionWorld();
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100 });
  w.properties.push({ id: 1000, community_id: 10 });
  businessMissionPerson(w, {
    id: 1, communityId: 10, savings: 1000000, createdTick: BUSINESS_WORKING_AGE_CREATED_TICK(w.tick),
  });

  assert.equal(missionVariety.offerBusinessMission(w, 1), null);
});

// ---------------------------------------------------------------------
// Task #129 -- the eleventh offer*Mission, closing the drug verb gap
// this file's own header named alongside business and extortion.
// Reuses the SHARED `engine.WorldState` directly (the identical
// pattern `offerHuntMission`'s own tests already use), since a real
// gang tier reads live `faction` traits through `getLiveEntity` --
// the same real substrate `engine.generateNPC` already writes,
// never a hand-built isolated world for this one.
// ---------------------------------------------------------------------

function drugGang(leaderId) {
  return engine.generateOrganization({ name: `Drug Gang ${leaderId}`, type: 'gang', leaderId });
}

// A real soldier/associate tier, deterministically -- the identical
// real trait shape `test/drugTrade.test.js`'s own `soldierIn` already
// establishes: Territorial Instinct strictly highest of the four real
// faction dimensions -> `soldier`.
function drugSoldier(gangOrg, communityId) {
  const npc = engine.generateNPC({
    traitValueFor: (def) => {
      if (def.family !== 'faction') return 50;
      if (def.name === 'Territorial Instinct') return 95;
      if (def.name === 'Defection Risk') return 50;
      return 5;
    },
    communityId,
  });
  npc.createdTick = engine.WorldState.tick - 30 * 365;
  membership.joinOrganization(engine.WorldState, { entityId: npc.id, organizationId: gangOrg.id });
  return npc;
}

test('offerDrugMission points at dealing a real held substance for a real gang soldier/associate', () => {
  const leader = engine.generateNPC();
  const org = drugGang(leader.id);
  const dealer = drugSoldier(org, 69021);
  engine.WorldState.communities.push({ id: 69021, city_id: 69921 });
  landmark(engine.WorldState, 69121, 'shop', 69021);
  drugTrade.produceMarijuana(engine.WorldState, dealer.id, { tick: engine.WorldState.tick });

  const offer = missionVariety.offerDrugMission(engine.WorldState, dealer.id);
  assert.ok(offer, 'no drug mission was opened for a real soldier holding a real substance');
  assert.equal(offer.itemName, 'marijuana');
  assert.match(offer.mission.objective, /Deal your real held marijuana/);
  assert.equal(offer.mission.reward, missionVariety.MISSION_DRUG_REWARD);
});

test('offerDrugMission returns null for an entity who is not a real member of any real gang', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69022;
  engine.WorldState.communities.push({ id: 69022, city_id: 69922 });
  landmark(engine.WorldState, 69122, 'shop', 69022);

  assert.equal(missionVariety.offerDrugMission(engine.WorldState, npc.id), null);
});

test('offerDrugMission returns null for a real gang leader/lieutenant/shot_caller tier, holding a real substance notwithstanding', () => {
  const leader = engine.generateNPC({
    traitValueFor: (def) => (def.family === 'faction' && def.name === 'Territorial Instinct' ? 95 : 5),
  });
  leader.communityId = 69023;
  engine.WorldState.communities.push({ id: 69023, city_id: 69923 });
  landmark(engine.WorldState, 69123, 'shop', 69023);
  const org = drugGang(leader.id);
  membership.joinOrganization(engine.WorldState, { entityId: leader.id, organizationId: org.id });
  drugTrade.produceMarijuana(engine.WorldState, leader.id, { tick: engine.WorldState.tick });

  assert.equal(missionVariety.offerDrugMission(engine.WorldState, leader.id), null);
});

test('offerDrugMission returns null for a real soldier/associate holding no real substance at all', () => {
  const leader = engine.generateNPC();
  const org = drugGang(leader.id);
  const dealer = drugSoldier(org, 69024);
  engine.WorldState.communities.push({ id: 69024, city_id: 69924 });
  landmark(engine.WorldState, 69124, 'shop', 69024);

  assert.equal(missionVariety.offerDrugMission(engine.WorldState, dealer.id), null);
});

// ---------------------------------------------------------------------
// offerRailwayMission — task #240, by direct instruction: "the train
// network... getting trains back available... railways back and
// running." See missionVariety.js's own header on this function for
// why this is a real, named override of the Transportation deferral,
// never a silent one, and for why it reuses property.renovateProperty
// (task #239) rather than inventing a second repair mechanic.
// ---------------------------------------------------------------------

test('offerRailwayMission points a real org member at a real degraded train-station in their own city', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69201;
  engine.WorldState.communities.push({ id: 69201, city_id: 69901 });
  const org = engine.generateOrganization({ name: 'Rail Operator', type: 'business' });
  joinOrg(engine.WorldState, npc.id, org.id);
  const station = landmark(engine.WorldState, 69301, 'train-station', 69201);
  station.condition = 40;
  station.operating_organization_id = org.id;

  const offer = missionVariety.offerRailwayMission(engine.WorldState, npc.id);
  assert.ok(offer, 'no railway mission was opened for a real org member at a real degraded station');
  assert.equal(offer.stationPropertyId, station.id);
  assert.match(offer.mission.objective, /railway running again/);
  assert.equal(offer.mission.reward, missionVariety.MISSION_RAILWAY_REWARD);
});

test('offerRailwayMission returns null when the city has no real train-station landmark at all', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69202;
  engine.WorldState.communities.push({ id: 69202, city_id: 69902 });
  landmark(engine.WorldState, 69302, 'shop', 69202);

  assert.equal(missionVariety.offerRailwayMission(engine.WorldState, npc.id), null);
});

test('offerRailwayMission returns null when the city\'s only train-station is already at full condition', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69203;
  engine.WorldState.communities.push({ id: 69203, city_id: 69903 });
  const org = engine.generateOrganization({ name: 'Rail Operator Two', type: 'business' });
  joinOrg(engine.WorldState, npc.id, org.id);
  const station = landmark(engine.WorldState, 69303, 'train-station', 69203);
  station.operating_organization_id = org.id;
  // landmark()'s own default condition is 100 -- left unchanged here.

  assert.equal(missionVariety.offerRailwayMission(engine.WorldState, npc.id), null);
});

test('offerRailwayMission returns null for a citizen with no real stake in the station\'s real operating organization', () => {
  const npc = engine.generateNPC();
  npc.communityId = 69204;
  engine.WorldState.communities.push({ id: 69204, city_id: 69904 });
  const org = engine.generateOrganization({ name: 'Rail Operator Three', type: 'business' });
  const station = landmark(engine.WorldState, 69304, 'train-station', 69204);
  station.condition = 40;
  station.operating_organization_id = org.id;
  // npc is deliberately never joined to `org`.

  assert.equal(missionVariety.offerRailwayMission(engine.WorldState, npc.id), null);
});

// ---------------------------------------------------------------------
// offerGasStationMission — task #194, "gas/fuel restoration mission +
// real gas-station reopening." Unlike `train-station`, a retail
// `gas-station` has no real operator at generation at all, so this
// reads the IDENTICAL real precondition `offerBusinessMission` already
// reads (same `businessMissionWorld`/`businessMissionPerson`/
// `businessMissionGoingWage` fixtures that function's own tests use)
// plus one more real fact: a real, un-operated `gas-station` landmark
// in this citizen's own city.
// ---------------------------------------------------------------------

test('offerGasStationMission points at reopening a real, un-operated gas station in the citizen\'s own city', () => {
  const w = businessMissionWorld();
  businessMissionGoingWage(w, 50);
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100 });
  const capital = 50 * businesses.STARTUP_CAPITAL_WAGE_MULTIPLE;
  w.properties.push({
    id: 2000, landmark_category: 'gas-station', operating_organization_id: null, community_id: 10,
  });
  businessMissionPerson(w, {
    id: 1, communityId: 10, savings: capital + 1000, createdTick: BUSINESS_WORKING_AGE_CREATED_TICK(w.tick),
  });

  const result = missionVariety.offerGasStationMission(w, 1);
  assert.ok(result, 'a real eligible citizen with a real un-operated gas station in their city returned null');
  assert.equal(result.stationPropertyId, 2000);
  assert.equal(result.capital, capital);
  assert.match(result.mission.objective, /Reopen this real gas station/);
  assert.equal(result.mission.reward, missionVariety.MISSION_GAS_STATION_REWARD);
});

test('offerGasStationMission returns null when the city has no real gas-station landmark at all', () => {
  const w = businessMissionWorld();
  businessMissionGoingWage(w, 50);
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100 });
  const capital = 50 * businesses.STARTUP_CAPITAL_WAGE_MULTIPLE;
  businessMissionPerson(w, {
    id: 1, communityId: 10, savings: capital + 1000, createdTick: BUSINESS_WORKING_AGE_CREATED_TICK(w.tick),
  });

  assert.equal(missionVariety.offerGasStationMission(w, 1), null);
});

test('offerGasStationMission returns null when the city\'s only gas station already has a real operator', () => {
  const w = businessMissionWorld();
  businessMissionGoingWage(w, 50);
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100 });
  const capital = 50 * businesses.STARTUP_CAPITAL_WAGE_MULTIPLE;
  w.properties.push({
    id: 2001, landmark_category: 'gas-station', operating_organization_id: 777, community_id: 10,
  });
  businessMissionPerson(w, {
    id: 1, communityId: 10, savings: capital + 1000, createdTick: BUSINESS_WORKING_AGE_CREATED_TICK(w.tick),
  });

  assert.equal(missionVariety.offerGasStationMission(w, 1), null);
});

test('offerGasStationMission returns null without enough real savings to cover the real startup capital', () => {
  const w = businessMissionWorld();
  businessMissionGoingWage(w, 50);
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100 });
  w.properties.push({
    id: 2002, landmark_category: 'gas-station', operating_organization_id: null, community_id: 10,
  });
  businessMissionPerson(w, {
    id: 1, communityId: 10, savings: 10, createdTick: BUSINESS_WORKING_AGE_CREATED_TICK(w.tick),
  });

  assert.equal(missionVariety.offerGasStationMission(w, 1), null);
});

test('offerGasStationMission returns null for a real citizen under working age, however rich', () => {
  const w = businessMissionWorld();
  businessMissionGoingWage(w, 50);
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100 });
  w.properties.push({
    id: 2003, landmark_category: 'gas-station', operating_organization_id: null, community_id: 10,
  });
  businessMissionPerson(w, {
    id: 1, communityId: 10, savings: 1000000, createdTick: w.tick - Math.round(5 * 365),
  });

  assert.equal(missionVariety.offerGasStationMission(w, 1), null);
});

test('offerGasStationMission returns null for an imprisoned citizen, however rich and however old', () => {
  const w = businessMissionWorld();
  businessMissionGoingWage(w, 50);
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100 });
  w.properties.push({
    id: 2004, landmark_category: 'gas-station', operating_organization_id: null, community_id: 10,
  });
  businessMissionPerson(w, {
    id: 1, communityId: 10, savings: 1000000, createdTick: BUSINESS_WORKING_AGE_CREATED_TICK(w.tick),
  });
  w.npcs.find((n) => n.id === 1).status = 'imprisoned';

  assert.equal(missionVariety.offerGasStationMission(w, 1), null);
});

test('offerGasStationMission returns null with no real going wage anywhere (no labour market yet)', () => {
  const w = businessMissionWorld();
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100 });
  w.properties.push({
    id: 2005, landmark_category: 'gas-station', operating_organization_id: null, community_id: 10,
  });
  businessMissionPerson(w, {
    id: 1, communityId: 10, savings: 1000000, createdTick: BUSINESS_WORKING_AGE_CREATED_TICK(w.tick),
  });

  assert.equal(missionVariety.offerGasStationMission(w, 1), null);
});

// ---------------------------------------------------------------------
// offerEncounterMission — task #102, "chance-encounter missions keyed
// on an NPC's real occupation ('bumping into' someone)." Reuses
// knowledge.js#sourcesFor's own real "experienced NPCs" resolution
// directly -- see missionVariety.js's own header on this function for
// why there is no second occupation-to-field mapping invented here.
// ---------------------------------------------------------------------

function employAs(worldState, npc, position, employerType) {
  const org = engine.generateOrganization({ name: `${position} Co ${npc.id}`, type: employerType });
  economy.hireEntity(worldState, {
    entityId: npc.id, employerOrganizationId: org.id, wage: 20, position, tick: worldState.tick,
  });
  return org;
}

test('offerEncounterMission names the real resident with the HIGHEST real occupation tier among those present', () => {
  const citizen = engine.generateNPC();
  citizen.communityId = 69401;
  engine.WorldState.communities.push({ id: 69401, city_id: 69951 });
  landmark(engine.WorldState, 69401, 'shop', 69401);

  const farmer = engine.generateNPC();
  farmer.communityId = 69401;
  employAs(engine.WorldState, farmer, 'farmer', 'business'); // tier 2, skill Agriculture

  const physician = engine.generateNPC();
  physician.communityId = 69401;
  employAs(engine.WorldState, physician, 'physician', 'hospital'); // tier 4, skill Medicine

  const offer = missionVariety.offerEncounterMission(engine.WorldState, citizen.id);
  assert.ok(offer, 'expected a real chance-encounter mission with two real employed residents present');
  assert.equal(offer.teacherEntityId, physician.id, 'the higher-tier physician must win over the lower-tier farmer');
  assert.equal(offer.occupation, 'physician');
  assert.equal(offer.field, 'medicine');
  assert.equal(offer.source, 'experienced NPCs');
  assert.match(offer.mission.objective, /bump into/);
  assert.match(offer.mission.objective, /physician/);
  assert.equal(offer.mission.reward, missionVariety.MISSION_ENCOUNTER_REWARD);
});

test('offerEncounterMission returns null when nobody present holds an occupation whose skill maps to a real knowledge field', () => {
  const citizen = engine.generateNPC();
  citizen.communityId = 69402;
  engine.WorldState.communities.push({ id: 69402, city_id: 69952 });
  landmark(engine.WorldState, 69402, 'shop', 69402);

  // A real occupation (hunter, skill Combat) that knowledge.js's own
  // fieldForSkill genuinely has no mapping for -- checked directly
  // before writing this test, the same honest "nothing of that kind
  // exists" shape this engine's own discovery.js already holds.
  const hunter = engine.generateNPC();
  hunter.communityId = 69402;
  employAsHunter(engine.WorldState, hunter);

  assert.equal(missionVariety.offerEncounterMission(engine.WorldState, citizen.id), null);
});

test('offerEncounterMission returns null when no other real resident of this community is employed at all', () => {
  const citizen = engine.generateNPC();
  citizen.communityId = 69403;
  engine.WorldState.communities.push({ id: 69403, city_id: 69953 });
  landmark(engine.WorldState, 69403, 'shop', 69403);

  assert.equal(missionVariety.offerEncounterMission(engine.WorldState, citizen.id), null);
});

test('offerEncounterMission returns null for a citizen with no real community at all', () => {
  const citizen = engine.generateNPC();
  citizen.communityId = null;
  assert.equal(missionVariety.offerEncounterMission(engine.WorldState, citizen.id), null);
});

test('offerEncounterMission throws for a nonexistent entity', () => {
  assert.throws(() => missionVariety.offerEncounterMission(engine.WorldState, 999999));
});

// ---------------------------------------------------------------------
// Task #120 -- batch 2: community structure/territory/diplomacy/
// policing/betting. See missionVariety.js's own header on this round:
// four of the five route to a verb that was ALREADY real
// (assign-role, attempt-takeover, call-meeting, place-street-bet);
// policing needed a real new verb (investigate-incident), built and
// tested in test/actions.test.js and test/engine.test.js, not here.
// ---------------------------------------------------------------------

// offerTerritoryMission -- an isolated world, for the identical reason
// expansionWorld() above is isolated: this scans every real community
// in the organization's own city, and `engine.WorldState` accumulates
// communities across every test in this file.
test('offerTerritoryMission points at a real, viable community within the organization\'s own home city', () => {
  const w = expansionWorld();
  expansionFounder(w, { npcId: 1, familyId: 900, organizationId: 500, tick: w.tick });
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100, name: 'Home City' });
  expansionProperty(w, { id: 1000, communityId: 10, operatingOrganizationId: 500 });
  // A second, real community in the SAME city, with no real residents
  // at all -- trivially capturable, the identical "no holders, no
  // operator" shape expansionProperty's own target already uses.
  w.communities.push({ id: 11, city_id: 100 });
  expansionProperty(w, { id: 2000, communityId: 11 });

  const offer = missionVariety.offerTerritoryMission(w, 1);
  assert.ok(offer, 'no territory mission was offered');
  assert.equal(offer.communityId, 11, 'the real OTHER community in this city, not the home one');
  assert.match(offer.mission.objective, /community 11/);
  assert.ok(offer.finalSuccessProbability > 0);
});

test('offerTerritoryMission returns null when the organization has no real other community in its own city', () => {
  const w = expansionWorld();
  expansionFounder(w, { npcId: 1, familyId: 900, organizationId: 500, tick: w.tick });
  w.communities.push({ id: 10, city_id: 100 });
  w.cities.push({ id: 100, name: 'Home City' });
  expansionProperty(w, { id: 1000, communityId: 10, operatingOrganizationId: 500 });

  assert.equal(missionVariety.offerTerritoryMission(w, 1), null);
});

test('offerTerritoryMission returns null for a citizen with no real organization or no real family', () => {
  const w = expansionWorld();
  w.npcs.push({ id: 2, status: 'alive' });
  assert.equal(missionVariety.offerTerritoryMission(w, 2), null);
});

test('offerTerritoryMission throws for a nonexistent entity', () => {
  const w = expansionWorld();
  assert.throws(() => missionVariety.offerTerritoryMission(w, 999999));
});

// offerDiplomacyMission
test('offerDiplomacyMission names the real resident with the HIGHEST real conflict against the citizen', () => {
  const citizen = engine.generateNPC();
  citizen.communityId = 69500;
  engine.WorldState.communities.push({ id: 69500, city_id: 69960 });
  landmark(engine.WorldState, 69500, 'shop', 69500);

  const mildRival = engine.generateNPC({ name: 'Mild Rival' });
  mildRival.communityId = 69500;
  const bitterRival = engine.generateNPC({ name: 'Bitter Rival' });
  bitterRival.communityId = 69500;

  engine.WorldState.relationships.push(
    { entity_a_id: citizen.id, entity_b_id: mildRival.id, conflict: 10 },
    { entity_a_id: bitterRival.id, entity_b_id: citizen.id, conflict: 40 },
  );

  const offer = missionVariety.offerDiplomacyMission(engine.WorldState, citizen.id);
  assert.ok(offer, 'no diplomacy mission was offered');
  assert.equal(offer.otherEntityId, bitterRival.id, 'the real HIGHER-conflict resident must win');
  assert.equal(offer.conflict, 40);
  assert.match(offer.mission.objective, /Bitter Rival/);
  assert.match(offer.mission.objective, /negotiate/);
  assert.equal(offer.mission.reward, missionVariety.MISSION_DIPLOMACY_REWARD);
});

test('offerDiplomacyMission returns null when no real relationship in this community carries any real conflict', () => {
  const citizen = engine.generateNPC();
  citizen.communityId = 69501;
  engine.WorldState.communities.push({ id: 69501, city_id: 69961 });
  landmark(engine.WorldState, 69501, 'shop', 69501);

  const neighbor = engine.generateNPC();
  neighbor.communityId = 69501;
  engine.WorldState.relationships.push({ entity_a_id: citizen.id, entity_b_id: neighbor.id, conflict: 0 });

  assert.equal(missionVariety.offerDiplomacyMission(engine.WorldState, citizen.id), null);
});

test('offerDiplomacyMission returns null for a citizen with no real community at all', () => {
  const citizen = engine.generateNPC();
  citizen.communityId = null;
  assert.equal(missionVariety.offerDiplomacyMission(engine.WorldState, citizen.id), null);
});

test('offerDiplomacyMission throws for a nonexistent entity', () => {
  assert.throws(() => missionVariety.offerDiplomacyMission(engine.WorldState, 999999));
});

// offerBettingMission
test('offerBettingMission names a real bookie (a real gang soldier/associate) and two other real residents', () => {
  const citizen = engine.generateNPC();
  citizen.communityId = 69600;
  engine.WorldState.communities.push({ id: 69600, city_id: 69962 });
  landmark(engine.WorldState, 69600, 'shop', 69600);
  economy.generateIndividualFinances(engine.WorldState, citizen.id, {
    income: 10, savings: 50, debt: 0, assets: 0, tick: engine.WorldState.tick,
  });

  const gang = engine.generateOrganization({ name: 'Betting Gang', type: 'gang' });
  const bookie = engine.generateNPC({ name: 'Real Bookie' });
  bookie.communityId = 69600;
  makeGangSoldier(engine.WorldState, bookie, gang.id);

  const contestantA = engine.generateNPC({ name: 'Contestant A' });
  contestantA.communityId = 69600;
  const contestantB = engine.generateNPC({ name: 'Contestant B' });
  contestantB.communityId = 69600;

  const offer = missionVariety.offerBettingMission(engine.WorldState, citizen.id);
  assert.ok(offer, 'no betting mission was offered');
  assert.equal(offer.bookieEntityId, bookie.id);
  assert.deepEqual(new Set(offer.contestantIds), new Set([contestantA.id, contestantB.id]));
  assert.match(offer.mission.objective, /Real Bookie/);
  assert.equal(offer.mission.reward, missionVariety.MISSION_BETTING_REWARD);
});

test('offerBettingMission returns null when the citizen holds no real positive savings', () => {
  const citizen = engine.generateNPC();
  citizen.communityId = 69601;
  engine.WorldState.communities.push({ id: 69601, city_id: 69963 });
  landmark(engine.WorldState, 69601, 'shop', 69601);

  const gang = engine.generateOrganization({ name: 'No-Savings Gang', type: 'gang' });
  const bookie = engine.generateNPC();
  bookie.communityId = 69601;
  makeGangSoldier(engine.WorldState, bookie, gang.id);

  assert.equal(missionVariety.offerBettingMission(engine.WorldState, citizen.id), null);
});

test('offerBettingMission returns null when no real resident of this community is a real gang soldier/associate', () => {
  const citizen = engine.generateNPC();
  citizen.communityId = 69602;
  engine.WorldState.communities.push({ id: 69602, city_id: 69964 });
  landmark(engine.WorldState, 69602, 'shop', 69602);
  economy.generateIndividualFinances(engine.WorldState, citizen.id, {
    income: 10, savings: 50, debt: 0, assets: 0, tick: engine.WorldState.tick,
  });
  const ordinaryNeighbor = engine.generateNPC();
  ordinaryNeighbor.communityId = 69602;

  assert.equal(missionVariety.offerBettingMission(engine.WorldState, citizen.id), null);
});

test('offerBettingMission throws for a nonexistent entity', () => {
  assert.throws(() => missionVariety.offerBettingMission(engine.WorldState, 999999));
});

// offerCommunityStructureMission
test('offerCommunityStructureMission names a real, currently-uncovered sub-leader slot in the citizen\'s own led organization', () => {
  const leader = engine.generateNPC();
  leader.communityId = 69700;
  engine.WorldState.communities.push({ id: 69700, city_id: 69965 });
  landmark(engine.WorldState, 69700, 'shop', 69700);

  const org = engine.generateOrganization({ name: 'Structure Org', type: 'business' });
  // `generateOrganization` ignores a passed `leader_id` entirely
  // (checked directly) -- set it on the real row afterward, the same
  // pattern this file's own `rivalOrg.leader_id = ...` already uses.
  org.leader_id = leader.id;
  joinOrg(engine.WorldState, leader.id, org.id);
  // §88: `MEMBERS_PER_SUBLEADER` is 10, so 10 real members (the leader
  // plus 9 more) genuinely require one real sub-leader -- none exist.
  const member = engine.generateNPC({ name: 'Ordinary Member' });
  joinOrg(engine.WorldState, member.id, org.id);
  for (let i = 0; i < 8; i += 1) {
    joinOrg(engine.WorldState, engine.generateNPC().id, org.id);
  }

  const offer = missionVariety.offerCommunityStructureMission(engine.WorldState, leader.id);
  assert.ok(offer, 'no community-structure mission was offered');
  assert.equal(offer.organizationId, org.id);
  assert.equal(offer.subordinateEntityId, member.id);
  assert.equal(offer.role, 'lieutenant');
  assert.match(offer.mission.objective, /Ordinary Member/);
  assert.equal(offer.mission.reward, missionVariety.MISSION_COMMUNITY_STRUCTURE_REWARD);
});

test('offerCommunityStructureMission returns null for a gang -- assignRole itself refuses one', () => {
  const leader = engine.generateNPC();
  leader.communityId = 69701;
  engine.WorldState.communities.push({ id: 69701, city_id: 69966 });
  landmark(engine.WorldState, 69701, 'shop', 69701);

  const gang = engine.generateOrganization({ name: 'Structure Gang', type: 'gang' });
  gang.leader_id = leader.id;
  joinOrg(engine.WorldState, leader.id, gang.id);
  for (let i = 0; i < 9; i += 1) {
    joinOrg(engine.WorldState, engine.generateNPC().id, gang.id);
  }

  assert.equal(missionVariety.offerCommunityStructureMission(engine.WorldState, leader.id), null);
});

test('offerCommunityStructureMission returns null when the citizen does not lead any real organization', () => {
  const citizen = engine.generateNPC();
  citizen.communityId = 69702;
  engine.WorldState.communities.push({ id: 69702, city_id: 69967 });
  assert.equal(missionVariety.offerCommunityStructureMission(engine.WorldState, citizen.id), null);
});

test('offerCommunityStructureMission throws for a nonexistent entity', () => {
  assert.throws(() => missionVariety.offerCommunityStructureMission(engine.WorldState, 999999));
});

// offerPolicingMission
test('offerPolicingMission names a real, genuinely uninvestigated crime incident, for a real employed officer', () => {
  const officer = engine.generateNPC();
  officer.communityId = 69800;
  engine.WorldState.communities.push({ id: 69800, city_id: 69968 });
  landmark(engine.WorldState, 69800, 'shop', 69800);
  const gov = engine.generateOrganization({ name: 'City Police', type: 'government' });
  economy.hireEntity(engine.WorldState, {
    entityId: officer.id, employerOrganizationId: gov.id, wage: 20, position: 'officer', tick: engine.WorldState.tick,
  });

  engine.WorldState.crimeIncidents.push({
    id: 69800001, community_id: 69800, perpetrator_entity_id: null, victim_entity_id: null,
    tick: engine.WorldState.tick, investigated_tick: null, cleared: null,
  });

  const offer = missionVariety.offerPolicingMission(engine.WorldState, officer.id);
  assert.ok(offer, 'no policing mission was offered');
  assert.equal(offer.incidentId, 69800001);
  assert.match(offer.mission.objective, /69800001/);
  assert.equal(offer.mission.reward, missionVariety.MISSION_POLICING_REWARD);
});

test('offerPolicingMission returns null for a real resident who holds no real officer post', () => {
  const resident = engine.generateNPC();
  resident.communityId = 69801;
  engine.WorldState.communities.push({ id: 69801, city_id: 69969 });
  landmark(engine.WorldState, 69801, 'shop', 69801);
  engine.WorldState.crimeIncidents.push({
    id: 69801001, community_id: 69801, perpetrator_entity_id: null, victim_entity_id: null,
    tick: engine.WorldState.tick, investigated_tick: null, cleared: null,
  });

  assert.equal(missionVariety.offerPolicingMission(engine.WorldState, resident.id), null);
});

test('offerPolicingMission returns null when every real incident in this community is already investigated', () => {
  const officer = engine.generateNPC();
  officer.communityId = 69802;
  engine.WorldState.communities.push({ id: 69802, city_id: 69970 });
  landmark(engine.WorldState, 69802, 'shop', 69802);
  const gov = engine.generateOrganization({ name: 'City Police 2', type: 'government' });
  economy.hireEntity(engine.WorldState, {
    entityId: officer.id, employerOrganizationId: gov.id, wage: 20, position: 'officer', tick: engine.WorldState.tick,
  });
  engine.WorldState.crimeIncidents.push({
    id: 69802001, community_id: 69802, perpetrator_entity_id: null, victim_entity_id: null,
    tick: engine.WorldState.tick, investigated_tick: engine.WorldState.tick, cleared: true,
  });

  assert.equal(missionVariety.offerPolicingMission(engine.WorldState, officer.id), null);
});

test('offerPolicingMission throws for a nonexistent entity', () => {
  assert.throws(() => missionVariety.offerPolicingMission(engine.WorldState, 999999));
});

// offerInstallCameraMission / offerDisableCameraMission / offerExploitCameraMission
test('offerInstallCameraMission names a real property this NPC already controls, only while genuinely holding a real camera', () => {
  const owner = engine.generateNPC();
  const prop = property.generateProperty(engine.WorldState, { type: 'commercial', value: 500 });
  prop.occupants.push(owner.id);

  assert.equal(missionVariety.offerInstallCameraMission(engine.WorldState, owner.id), null);

  surveillance.registerSecurityCamera(engine.WorldState);
  inventory.give(engine.WorldState, { entityId: owner.id, itemName: 'security_camera', quantity: 1 });
  const offer = missionVariety.offerInstallCameraMission(engine.WorldState, owner.id);
  assert.ok(offer, 'no install-camera mission was offered');
  assert.equal(offer.propertyId, prop.id);
  assert.equal(offer.mission.reward, missionVariety.MISSION_INSTALL_CAMERA_REWARD);
});

test('offerInstallCameraMission returns null for an NPC who controls no real camera-less property', () => {
  const stranger = engine.generateNPC();
  surveillance.registerSecurityCamera(engine.WorldState);
  inventory.give(engine.WorldState, { entityId: stranger.id, itemName: 'security_camera', quantity: 1 });
  assert.equal(missionVariety.offerInstallCameraMission(engine.WorldState, stranger.id), null);
});

test('offerInstallCameraMission throws for a nonexistent entity', () => {
  assert.throws(() => missionVariety.offerInstallCameraMission(engine.WorldState, 999999));
});

test('offerDisableCameraMission names a real, installed camera this NPC holds no claim on, in their own community', () => {
  const owner = engine.generateNPC();
  const intruder = engine.generateNPC();
  intruder.communityId = 69900;
  engine.WorldState.communities.push({ id: 69900, city_id: 69901 });
  const prop = property.generateProperty(engine.WorldState, {
    type: 'commercial', value: 500, communityId: 69900,
  });
  prop.occupants.push(owner.id);
  surveillance.registerSecurityCamera(engine.WorldState);
  inventory.give(engine.WorldState, { entityId: owner.id, itemName: 'security_camera', quantity: 1 });
  surveillance.installCamera(engine.WorldState, owner.id, prop.id);

  const offer = missionVariety.offerDisableCameraMission(engine.WorldState, intruder.id);
  assert.ok(offer, 'no disable-camera mission was offered');
  assert.equal(offer.propertyId, prop.id);
  assert.equal(offer.mission.reward, missionVariety.MISSION_DISABLE_CAMERA_REWARD);
});

test('offerDisableCameraMission returns null when the NPC already controls every real camera in their community', () => {
  const owner = engine.generateNPC();
  owner.communityId = 69902;
  engine.WorldState.communities.push({ id: 69902, city_id: 69903 });
  const prop = property.generateProperty(engine.WorldState, {
    type: 'commercial', value: 500, communityId: 69902,
  });
  prop.occupants.push(owner.id);
  surveillance.registerSecurityCamera(engine.WorldState);
  inventory.give(engine.WorldState, { entityId: owner.id, itemName: 'security_camera', quantity: 1 });
  surveillance.installCamera(engine.WorldState, owner.id, prop.id);

  assert.equal(missionVariety.offerDisableCameraMission(engine.WorldState, owner.id), null);
});

test('offerDisableCameraMission throws for a nonexistent entity', () => {
  assert.throws(() => missionVariety.offerDisableCameraMission(engine.WorldState, 999999));
});

test('offerExploitCameraMission names a real, installed camera on a property with a real operating organization', () => {
  const owner = engine.generateNPC();
  const intruder = engine.generateNPC();
  intruder.communityId = 69904;
  engine.WorldState.communities.push({ id: 69904, city_id: 69905 });
  const org = engine.generateOrganization({ type: 'business' });
  const prop = property.generateProperty(engine.WorldState, {
    type: 'commercial', value: 500, communityId: 69904, operatingOrganizationId: org.id,
  });
  prop.occupants.push(owner.id);
  surveillance.registerSecurityCamera(engine.WorldState);
  inventory.give(engine.WorldState, { entityId: owner.id, itemName: 'security_camera', quantity: 1 });
  surveillance.installCamera(engine.WorldState, owner.id, prop.id);

  const offer = missionVariety.offerExploitCameraMission(engine.WorldState, intruder.id);
  assert.ok(offer, 'no exploit-camera mission was offered');
  assert.equal(offer.propertyId, prop.id);
  assert.equal(offer.targetOrganizationId, org.id);
  assert.equal(offer.mission.reward, missionVariety.MISSION_EXPLOIT_CAMERA_REWARD);
});

test('offerExploitCameraMission returns null for a real camera with no real operating organization', () => {
  const owner = engine.generateNPC();
  const intruder = engine.generateNPC();
  intruder.communityId = 69906;
  engine.WorldState.communities.push({ id: 69906, city_id: 69907 });
  const prop = property.generateProperty(engine.WorldState, {
    type: 'commercial', value: 500, communityId: 69906,
  });
  prop.occupants.push(owner.id);
  surveillance.registerSecurityCamera(engine.WorldState);
  inventory.give(engine.WorldState, { entityId: owner.id, itemName: 'security_camera', quantity: 1 });
  surveillance.installCamera(engine.WorldState, owner.id, prop.id);

  assert.equal(missionVariety.offerExploitCameraMission(engine.WorldState, intruder.id), null);
});

test('offerExploitCameraMission throws for a nonexistent entity', () => {
  assert.throws(() => missionVariety.offerExploitCameraMission(engine.WorldState, 999999));
});


// ---------------------------------------------------------------------
// offerInfiltrateEliteMission / offerTechInfiltrationMission /
// offerFoodInfiltrationMission / offerMilitaryInfiltrationMission /
// offerAnyEliteInfiltrationMission -- task #201
//
// An isolated, hand-built world (the identical `businessMissionWorld`
// shape, not the shared `engine.WorldState` singleton every other
// mission test here reuses) -- `eliteOperationPropertyFor` matches the
// FIRST qualifying property across the whole world, so sharing the
// singleton across several tests that each plant their own real
// industrial-plant/military-base would make a later test's assertion
// depend on an earlier test's leftover state, the identical real
// test-order-dependency task #194 already found and fixed once.
// ---------------------------------------------------------------------

function eliteInfiltrationWorld(tick = 10000) {
  return {
    tick,
    npcs: [],
    organizations: [],
    properties: [],
    communities: [],
    cities: [],
    familyMemberships: [],
    entityOrganizationMemberships: [],
    missions: [],
  };
}

function infiltrationPerson(w, { id, communityId = null, status = 'alive', name = null }) {
  w.npcs.push({ id, status, communityId, name });
  return w.npcs[w.npcs.length - 1];
}

function infiltrationOrg(w, { id, type }) {
  w.organizations.push({ id, type });
  return w.organizations[w.organizations.length - 1];
}

function infiltrationProperty(w, { id, communityId, landmarkCategory, operatingOrganizationId = null }) {
  w.properties.push({
    id, community_id: communityId, landmark_category: landmarkCategory, operating_organization_id: operatingOrganizationId,
  });
  return w.properties[w.properties.length - 1];
}

test('offerTechInfiltrationMission and offerFoodInfiltrationMission read the IDENTICAL real industrial-plant substrate -- never two disagreeing categories', () => {
  const w = eliteInfiltrationWorld();
  w.communities.push({ id: 1, city_id: 1 }, { id: 2, city_id: 2 });
  const npc = infiltrationPerson(w, { id: 1, communityId: 1 });
  const spy = infiltrationPerson(w, { id: 2, communityId: 1, name: 'Plant Infiltrator' });
  w.familyMemberships.push({ entity_id: npc.id, family_id: 1 }, { entity_id: spy.id, family_id: 1 });
  infiltrationProperty(w, { id: 100, communityId: 1 }); // the citizen's own real anchor
  const corp = infiltrationOrg(w, { id: 50, type: 'corporation' });
  infiltrationProperty(w, { id: 101, communityId: 2, landmarkCategory: 'industrial-plant', operatingOrganizationId: corp.id });

  const techOffer = missionVariety.offerTechInfiltrationMission(w, npc.id);
  assert.ok(techOffer, 'no tech infiltration mission was offered');
  assert.equal(techOffer.spyEntityId, spy.id);
  assert.equal(techOffer.targetOrganizationId, corp.id);
  assert.equal(techOffer.targetCommunityId, 2);
  assert.equal(techOffer.operationType, 'tech');
  assert.match(techOffer.mission.objective, /Plant Infiltrator/);
  assert.equal(techOffer.mission.reward, missionVariety.MISSION_INFILTRATE_ELITE_REWARD);

  const foodOffer = missionVariety.offerFoodInfiltrationMission(w, npc.id);
  assert.ok(foodOffer, 'no food infiltration mission was offered');
  assert.equal(foodOffer.targetOrganizationId, corp.id);
  assert.equal(foodOffer.operationType, 'food');
});

test('offerMilitaryInfiltrationMission names the real government organization operating a real military-base, never an industrial-plant decoy', () => {
  const w = eliteInfiltrationWorld();
  w.communities.push({ id: 1, city_id: 1 }, { id: 2, city_id: 2 }, { id: 3, city_id: 3 });
  const npc = infiltrationPerson(w, { id: 1, communityId: 1 });
  const spy = infiltrationPerson(w, { id: 2, communityId: 1, name: 'Base Infiltrator' });
  w.familyMemberships.push({ entity_id: npc.id, family_id: 1 }, { entity_id: spy.id, family_id: 1 });
  infiltrationProperty(w, { id: 100, communityId: 1 });

  const decoyCorp = infiltrationOrg(w, { id: 50, type: 'corporation' });
  infiltrationProperty(w, { id: 101, communityId: 2, landmarkCategory: 'industrial-plant', operatingOrganizationId: decoyCorp.id });
  const gov = infiltrationOrg(w, { id: 51, type: 'government' });
  infiltrationProperty(w, { id: 102, communityId: 3, landmarkCategory: 'military-base', operatingOrganizationId: gov.id });

  const offer = missionVariety.offerMilitaryInfiltrationMission(w, npc.id);
  assert.ok(offer, 'no military infiltration mission was offered');
  assert.equal(offer.targetOrganizationId, gov.id);
  assert.equal(offer.targetCommunityId, 3);
  assert.equal(offer.operationType, 'military');
});

test('offerAnyEliteInfiltrationMission names a real elite target regardless of its real operation category', () => {
  const w = eliteInfiltrationWorld();
  w.communities.push({ id: 1, city_id: 1 }, { id: 2, city_id: 2 });
  const npc = infiltrationPerson(w, { id: 1, communityId: 1 });
  const spy = infiltrationPerson(w, { id: 2, communityId: 1 });
  w.familyMemberships.push({ entity_id: npc.id, family_id: 1 }, { entity_id: spy.id, family_id: 1 });
  infiltrationProperty(w, { id: 100, communityId: 1 });

  const corp = infiltrationOrg(w, { id: 50, type: 'corporation' });
  infiltrationProperty(w, { id: 101, communityId: 2, landmarkCategory: 'shop', operatingOrganizationId: corp.id });

  const offer = missionVariety.offerAnyEliteInfiltrationMission(w, npc.id);
  assert.ok(offer, 'no elite infiltration mission was offered');
  assert.equal(offer.targetOrganizationId, corp.id);
  assert.equal(offer.operationType, 'any');
});

test('offerInfiltrateEliteMission never targets the citizen\'s own real organization', () => {
  const w = eliteInfiltrationWorld();
  w.communities.push({ id: 1, city_id: 1 });
  const npc = infiltrationPerson(w, { id: 1, communityId: 1 });
  const spy = infiltrationPerson(w, { id: 2, communityId: 1 });
  const ownCorp = infiltrationOrg(w, { id: 50, type: 'corporation' });
  w.entityOrganizationMemberships.push(
    { entity_id: npc.id, organization_id: ownCorp.id },
    { entity_id: spy.id, organization_id: ownCorp.id },
  );
  infiltrationProperty(w, { id: 100, communityId: 1, landmarkCategory: 'shop', operatingOrganizationId: ownCorp.id });

  assert.equal(missionVariety.offerAnyEliteInfiltrationMission(w, npc.id), null);
});

test('offerInfiltrateEliteMission returns null for a citizen with no real family or organization', () => {
  const w = eliteInfiltrationWorld();
  w.communities.push({ id: 1, city_id: 1 });
  const npc = infiltrationPerson(w, { id: 1, communityId: 1 });
  infiltrationProperty(w, { id: 100, communityId: 1 });
  assert.equal(missionVariety.offerAnyEliteInfiltrationMission(w, npc.id), null);
});

test('offerInfiltrateEliteMission returns null when the real family has no living spy to send', () => {
  const w = eliteInfiltrationWorld();
  w.communities.push({ id: 1, city_id: 1 }, { id: 2, city_id: 2 });
  const npc = infiltrationPerson(w, { id: 1, communityId: 1 });
  w.familyMemberships.push({ entity_id: npc.id, family_id: 1 });
  infiltrationProperty(w, { id: 100, communityId: 1 });
  const corp = infiltrationOrg(w, { id: 50, type: 'corporation' });
  infiltrationProperty(w, { id: 101, communityId: 2, landmarkCategory: 'shop', operatingOrganizationId: corp.id });

  assert.equal(missionVariety.offerAnyEliteInfiltrationMission(w, npc.id), null);
});

test('offerInfiltrateEliteMission returns null when no real elite organization operates any real property', () => {
  const w = eliteInfiltrationWorld();
  w.communities.push({ id: 1, city_id: 1 });
  const npc = infiltrationPerson(w, { id: 1, communityId: 1 });
  const spy = infiltrationPerson(w, { id: 2, communityId: 1 });
  w.familyMemberships.push({ entity_id: npc.id, family_id: 1 }, { entity_id: spy.id, family_id: 1 });
  infiltrationProperty(w, { id: 100, communityId: 1 });

  assert.equal(missionVariety.offerAnyEliteInfiltrationMission(w, npc.id), null);
});

test('offerInfiltrateEliteMission throws for an unreal operation type', () => {
  const w = eliteInfiltrationWorld();
  assert.throws(
    () => missionVariety.offerInfiltrateEliteMission(w, 1, 'cartoon'),
    /is not a real elite-operation type/,
  );
});

test('offerInfiltrateEliteMission throws for a nonexistent entity', () => {
  const w = eliteInfiltrationWorld();
  assert.throws(() => missionVariety.offerAnyEliteInfiltrationMission(w, 999999));
});

// ---------------------------------------------------------------------
// offerTeamUpWithEliteMission / offerTechTeamUpMission /
// offerFoodTeamUpMission / offerMilitaryTeamUpMission /
// offerAnyEliteTeamUpMission -- task #202
// ---------------------------------------------------------------------

test('offerTechTeamUpMission and offerFoodTeamUpMission read the IDENTICAL real industrial-plant substrate, and point at a real alliance meeting with the real leader', () => {
  const w = eliteInfiltrationWorld();
  w.communities.push({ id: 1, city_id: 1 }, { id: 2, city_id: 2 });
  const npc = infiltrationPerson(w, { id: 1, communityId: 1 });
  infiltrationProperty(w, { id: 100, communityId: 1 });
  const leader = infiltrationPerson(w, { id: 2, communityId: 2 });
  const corp = infiltrationOrg(w, { id: 50, type: 'corporation' });
  corp.leader_id = leader.id;
  corp.name = 'Real Tech Corp';
  infiltrationProperty(w, { id: 101, communityId: 2, landmarkCategory: 'industrial-plant', operatingOrganizationId: corp.id });

  const techOffer = missionVariety.offerTechTeamUpMission(w, npc.id);
  assert.ok(techOffer, 'no tech team-up mission was offered');
  assert.equal(techOffer.organizationId, corp.id);
  assert.equal(techOffer.leaderId, leader.id);
  assert.equal(techOffer.operationType, 'tech');
  assert.match(techOffer.mission.objective, /Real Tech Corp/);
  assert.match(techOffer.mission.objective, /form alliance/);
  assert.equal(techOffer.mission.reward, missionVariety.MISSION_TEAMUP_ELITE_REWARD);

  const foodOffer = missionVariety.offerFoodTeamUpMission(w, npc.id);
  assert.ok(foodOffer, 'no food team-up mission was offered');
  assert.equal(foodOffer.organizationId, corp.id);
  assert.equal(foodOffer.operationType, 'food');
});

test('offerMilitaryTeamUpMission names the real government leader operating a real military-base, never an industrial-plant decoy', () => {
  const w = eliteInfiltrationWorld();
  w.communities.push({ id: 1, city_id: 1 }, { id: 2, city_id: 2 }, { id: 3, city_id: 3 });
  const npc = infiltrationPerson(w, { id: 1, communityId: 1 });
  infiltrationProperty(w, { id: 100, communityId: 1 });

  const decoyCorp = infiltrationOrg(w, { id: 50, type: 'corporation' });
  decoyCorp.leader_id = infiltrationPerson(w, { id: 2, communityId: 2 }).id;
  infiltrationProperty(w, { id: 101, communityId: 2, landmarkCategory: 'industrial-plant', operatingOrganizationId: decoyCorp.id });
  const gov = infiltrationOrg(w, { id: 51, type: 'government' });
  const govLeader = infiltrationPerson(w, { id: 3, communityId: 3 });
  gov.leader_id = govLeader.id;
  infiltrationProperty(w, { id: 102, communityId: 3, landmarkCategory: 'military-base', operatingOrganizationId: gov.id });

  const offer = missionVariety.offerMilitaryTeamUpMission(w, npc.id);
  assert.ok(offer, 'no military team-up mission was offered');
  assert.equal(offer.organizationId, gov.id);
  assert.equal(offer.leaderId, govLeader.id);
  assert.equal(offer.operationType, 'military');
});

test('offerAnyEliteTeamUpMission names a real elite leader regardless of its real operation category', () => {
  const w = eliteInfiltrationWorld();
  w.communities.push({ id: 1, city_id: 1 }, { id: 2, city_id: 2 });
  const npc = infiltrationPerson(w, { id: 1, communityId: 1 });
  infiltrationProperty(w, { id: 100, communityId: 1 });
  const leader = infiltrationPerson(w, { id: 2, communityId: 2 });
  const corp = infiltrationOrg(w, { id: 50, type: 'corporation' });
  corp.leader_id = leader.id;
  infiltrationProperty(w, { id: 101, communityId: 2, landmarkCategory: 'shop', operatingOrganizationId: corp.id });

  const offer = missionVariety.offerAnyEliteTeamUpMission(w, npc.id);
  assert.ok(offer, 'no elite team-up mission was offered');
  assert.equal(offer.organizationId, corp.id);
  assert.equal(offer.leaderId, leader.id);
  assert.equal(offer.operationType, 'any');
});

test('offerTeamUpWithEliteMission never targets the citizen\'s own real organization', () => {
  const w = eliteInfiltrationWorld();
  w.communities.push({ id: 1, city_id: 1 });
  const npc = infiltrationPerson(w, { id: 1, communityId: 1 });
  const ownCorp = infiltrationOrg(w, { id: 50, type: 'corporation' });
  ownCorp.leader_id = infiltrationPerson(w, { id: 2, communityId: 1 }).id;
  w.entityOrganizationMemberships.push({ entity_id: npc.id, organization_id: ownCorp.id });
  infiltrationProperty(w, { id: 100, communityId: 1, landmarkCategory: 'shop', operatingOrganizationId: ownCorp.id });

  assert.equal(missionVariety.offerAnyEliteTeamUpMission(w, npc.id), null);
});

test('offerTeamUpWithEliteMission returns null when the real target elite organization has no real leader to meet with', () => {
  const w = eliteInfiltrationWorld();
  w.communities.push({ id: 1, city_id: 1 }, { id: 2, city_id: 2 });
  const npc = infiltrationPerson(w, { id: 1, communityId: 1 });
  infiltrationProperty(w, { id: 100, communityId: 1 });
  const corp = infiltrationOrg(w, { id: 50, type: 'corporation' }); // no real leader_id at all
  infiltrationProperty(w, { id: 101, communityId: 2, landmarkCategory: 'shop', operatingOrganizationId: corp.id });

  assert.equal(missionVariety.offerAnyEliteTeamUpMission(w, npc.id), null);
});

test('offerTeamUpWithEliteMission returns null when no real elite organization operates any real property', () => {
  const w = eliteInfiltrationWorld();
  w.communities.push({ id: 1, city_id: 1 });
  const npc = infiltrationPerson(w, { id: 1, communityId: 1 });
  infiltrationProperty(w, { id: 100, communityId: 1 });

  assert.equal(missionVariety.offerAnyEliteTeamUpMission(w, npc.id), null);
});

test('offerTeamUpWithEliteMission throws for an unreal operation type', () => {
  const w = eliteInfiltrationWorld();
  assert.throws(
    () => missionVariety.offerTeamUpWithEliteMission(w, 1, 'cartoon'),
    /is not a real elite-operation type/,
  );
});

test('offerTeamUpWithEliteMission throws for a nonexistent entity', () => {
  const w = eliteInfiltrationWorld();
  assert.throws(() => missionVariety.offerAnyEliteTeamUpMission(w, 999999));
});

// ---------------------------------------------------------------------
// offerHookupMission -- task #203
// ---------------------------------------------------------------------

function hookupWorld(tick = 10000) {
  return {
    tick,
    npcs: [],
    organizations: [],
    properties: [],
    communities: [],
    cities: [],
    employmentRecords: [],
    infrastructure: [],
    missions: [],
  };
}

function hookupEmployedWorker(w, { id, communityId, position }) {
  w.npcs.push({ id, status: 'alive', communityId });
  const employer = { id: id + 9000, type: 'business' };
  w.organizations.push(employer);
  w.employmentRecords.push({
    id: w.employmentRecords.length + 1, entity_id: id, employer_organization_id: employer.id,
    position, status: 'active', wage: 20,
  });
  return w.npcs[w.npcs.length - 1];
}

function hookupFailedRow(w, { id, cityId, type }) {
  w.infrastructure.push({
    id, city_id: cityId, type, condition: 70, failed_since_tick: 0, repair_ticks: 10,
  });
  return w.infrastructure[w.infrastructure.length - 1];
}

test('offerHookupMission names a real failed electricity row in the real electrician\'s own city', () => {
  const w = hookupWorld();
  w.cities.push({ id: 1 });
  w.communities.push({ id: 1, city_id: 1 });
  const row = hookupFailedRow(w, { id: 100, cityId: 1, type: 'electricity' });
  const worker = hookupEmployedWorker(w, { id: 1, communityId: 1, position: 'electrician' });
  infiltrationProperty(w, { id: 200, communityId: 1, landmarkCategory: 'shop' });

  const offer = missionVariety.offerHookupMission(w, worker.id);
  assert.ok(offer, 'no hookup mission was offered');
  assert.equal(offer.infrastructureId, row.id);
  assert.equal(offer.infrastructureType, 'electricity');
  assert.equal(offer.workerEntityId, worker.id);
  assert.match(offer.mission.objective, /electrician/);
  assert.equal(offer.mission.reward, missionVariety.MISSION_HOOKUP_REWARD);
});

test('offerHookupMission names a real failed water_systems row for a real plumber, never crossing to electricity', () => {
  const w = hookupWorld();
  w.cities.push({ id: 1 });
  w.communities.push({ id: 1, city_id: 1 });
  hookupFailedRow(w, { id: 100, cityId: 1, type: 'electricity' });
  const row = hookupFailedRow(w, { id: 101, cityId: 1, type: 'water_systems' });
  const worker = hookupEmployedWorker(w, { id: 1, communityId: 1, position: 'plumber' });
  infiltrationProperty(w, { id: 200, communityId: 1, landmarkCategory: 'shop' });

  const offer = missionVariety.offerHookupMission(w, worker.id);
  assert.ok(offer, 'no hookup mission was offered');
  assert.equal(offer.infrastructureId, row.id);
  assert.equal(offer.infrastructureType, 'water_systems');
});

test('offerHookupMission returns null for a real resident with no real matching post', () => {
  const w = hookupWorld();
  w.cities.push({ id: 1 });
  w.communities.push({ id: 1, city_id: 1 });
  hookupFailedRow(w, { id: 100, cityId: 1, type: 'electricity' });
  const bystander = hookupEmployedWorker(w, { id: 1, communityId: 1, position: 'teacher' });

  assert.equal(missionVariety.offerHookupMission(w, bystander.id), null);
});

test('offerHookupMission returns null when nothing in the real electrician\'s own city is actually down', () => {
  const w = hookupWorld();
  w.cities.push({ id: 1 });
  w.communities.push({ id: 1, city_id: 1 });
  w.infrastructure.push({ id: 100, city_id: 1, type: 'electricity', condition: 70, failed_since_tick: null, repair_ticks: null });
  const worker = hookupEmployedWorker(w, { id: 1, communityId: 1, position: 'electrician' });

  assert.equal(missionVariety.offerHookupMission(w, worker.id), null);
});

test('offerHookupMission returns null when the only real failed row is in a DIFFERENT city', () => {
  const w = hookupWorld();
  w.cities.push({ id: 1 }, { id: 2 });
  w.communities.push({ id: 1, city_id: 1 }, { id: 2, city_id: 2 });
  hookupFailedRow(w, { id: 100, cityId: 2, type: 'electricity' });
  const worker = hookupEmployedWorker(w, { id: 1, communityId: 1, position: 'electrician' });

  assert.equal(missionVariety.offerHookupMission(w, worker.id), null);
});

test('offerHookupMission throws for a nonexistent entity', () => {
  const w = hookupWorld();
  assert.throws(() => missionVariety.offerHookupMission(w, 999999));
});
