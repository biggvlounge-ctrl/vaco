// server/bunkerPrep.js — task #181, "collapse-era military/elite
// bunker-prep lore + returning members who become targets." See that
// file's own header: a real property's bunker-prep facts are three
// real substrates composed (locked, real survival-category stockpile,
// real military-branch employment history), never a new invented
// field; a "returning member" is a structural fact (most recent real
// employment record at a real branch is `ended`), never a new
// timestamp.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const bunkerPrep = require('../server/bunkerPrep.js');

let nextId = 600000;

function world() {
  return {
    tick: 0,
    npcs: [],
    organizations: [],
    employmentRecords: [],
    properties: [],
    inventory: [],
    barterItems: [],
  };
}

function person(w, fields = {}) {
  const id = nextId += 1;
  w.npcs.push({ id, status: 'active', ...fields });
  return id;
}

function org(w, archetype) {
  const id = nextId += 1;
  w.organizations.push({ id, name: `Org ${id}`, archetype });
  return id;
}

function employmentRecord(w, { entityId, organizationId, position, status = 'active' }) {
  const id = nextId += 1;
  w.employmentRecords.push({ id, entity_id: entityId, employer_organization_id: organizationId, position, status });
  return id;
}

function property(w, fields = {}) {
  const id = nextId += 1;
  w.properties.push({ id, locked: false, occupants: [], ...fields });
  return id;
}

function give(w, entityId, itemName, category, quantity) {
  w.barterItems.push({ name: itemName, category, origin: 'remnant' });
  w.inventory.push({
    id: nextId += 1, holder_entity_id: entityId, item_name: itemName,
    quantity, condition: 100, equipped: false,
  });
}

test('isRealMilitaryMember is true for a real officer/enlisted post at one of the five real branches, active or ended', () => {
  const w = world();
  const army = org(w, 'army');
  const officer = person(w);
  employmentRecord(w, { entityId: officer, organizationId: army, position: 'officer', status: 'ended' });
  assert.equal(bunkerPrep.isRealMilitaryMember(w, officer), true);
});

test('isRealMilitaryMember is false for a non-military-branch organization, even in a real officer-named post', () => {
  const w = world();
  const paramilitary = org(w, 'paramilitary');
  const npc = person(w);
  employmentRecord(w, { entityId: npc, organizationId: paramilitary, position: 'officer' });
  assert.equal(bunkerPrep.isRealMilitaryMember(w, npc), false);
});

test('isRealMilitaryMember is false for a real branch organization in a non-officer/enlisted post', () => {
  const w = world();
  const navy = org(w, 'navy');
  const npc = person(w);
  employmentRecord(w, { entityId: npc, organizationId: navy, position: 'engineer' });
  assert.equal(bunkerPrep.isRealMilitaryMember(w, npc), false);
});

test('stockpileQuantityOf sums real food/water/medicine/protection holdings, never an unrelated category', () => {
  const w = world();
  const npc = person(w);
  give(w, npc, 'Canned Food', 'food', 10);
  give(w, npc, 'Bottled Water', 'water', 6);
  give(w, npc, 'Bandages', 'medicine', 3);
  give(w, npc, 'Hammer', 'tools', 99);
  assert.equal(bunkerPrep.stockpileQuantityOf(w, npc), 19);
});

test('stockpileQuantityOf never counts an equipped holding -- that is worn, not stockpiled', () => {
  const w = world();
  const npc = person(w);
  give(w, npc, 'Canned Food', 'food', 10);
  w.inventory.find((h) => h.item_name === 'Canned Food').equipped = true;
  assert.equal(bunkerPrep.stockpileQuantityOf(w, npc), 0);
});

test('bunkerProfileFor is null for no real property', () => {
  const w = world();
  assert.equal(bunkerPrep.bunkerProfileFor(w, 999999), null);
});

test('bunkerProfileFor composes the three real substrates: locked, stockpile, and a real military occupant', () => {
  const w = world();
  const army = org(w, 'army');
  const veteran = person(w);
  employmentRecord(w, { entityId: veteran, organizationId: army, position: 'enlisted', status: 'ended' });
  give(w, veteran, 'Canned Food', 'food', 25);
  const propertyId = property(w, { locked: true, occupants: [veteran] });

  const profile = bunkerPrep.bunkerProfileFor(w, propertyId);
  assert.equal(profile.locked, true);
  assert.equal(profile.stockpileQuantity, 25);
  assert.equal(profile.preparedByMilitaryMember, true);
  assert.deepEqual(profile.militaryOccupantIds, [veteran]);
});

test('bunkerProfileFor reports an ordinary, unprepared property honestly -- never defaulting to "prepared"', () => {
  const w = world();
  const civilian = person(w);
  const propertyId = property(w, { occupants: [civilian] });

  const profile = bunkerPrep.bunkerProfileFor(w, propertyId);
  assert.equal(profile.locked, false);
  assert.equal(profile.stockpileQuantity, 0);
  assert.equal(profile.preparedByMilitaryMember, false);
  assert.deepEqual(profile.militaryOccupantIds, []);
});

test('returningMembersOf names a living entity whose most recent real branch employment record has ended', () => {
  const w = world();
  const airForce = org(w, 'air force');
  const veteran = person(w);
  employmentRecord(w, { entityId: veteran, organizationId: airForce, position: 'enlisted', status: 'ended' });
  assert.deepEqual(bunkerPrep.returningMembersOf(w), [veteran]);
});

test('returningMembersOf excludes anyone currently still serving', () => {
  const w = world();
  const navy = org(w, 'navy');
  const activeMember = person(w);
  employmentRecord(w, { entityId: activeMember, organizationId: navy, position: 'officer', status: 'active' });
  assert.deepEqual(bunkerPrep.returningMembersOf(w), []);
});

test('returningMembersOf reads the MOST RECENT real branch record, not an earlier ended one a later active one supersedes', () => {
  const w = world();
  const marines = org(w, 'marine corps');
  const reenlisted = person(w);
  employmentRecord(w, { entityId: reenlisted, organizationId: marines, position: 'enlisted', status: 'ended' });
  employmentRecord(w, { entityId: reenlisted, organizationId: marines, position: 'officer', status: 'active' });
  assert.deepEqual(bunkerPrep.returningMembersOf(w), []);
});

test('returningMembersOf never names a deceased entity -- "living" is read off worldState.npcs directly', () => {
  const w = world();
  const coastGuard = org(w, 'coast guard');
  const deceased = person(w);
  employmentRecord(w, { entityId: deceased, organizationId: coastGuard, position: 'officer', status: 'ended' });
  w.npcs = w.npcs.filter((n) => n.id !== deceased);
  assert.deepEqual(bunkerPrep.returningMembersOf(w), []);
});

test('returningMembersOf never picks up ordinary civilian employment, even when it ends', () => {
  const w = world();
  const business = org(w, 'business');
  const npc = person(w);
  employmentRecord(w, { entityId: npc, organizationId: business, position: 'manager', status: 'ended' });
  assert.deepEqual(bunkerPrep.returningMembersOf(w), []);
});

// -- the real composition with crime.js's own existing targeting -------
//
// The real claim task #181 makes is not a new targeting mechanism --
// it is that a returning member who comes home with real net worth is
// already exactly who `crime.runDeprivationCrime`'s own per-community
// "somebody worth stealing from" selection picks, with zero new
// selection logic. Proven directly against that real function, not
// asserted as a comment.
test('a real returning member with real net worth is exactly who crime.runDeprivationCrime already selects as a target', () => {
  const crime = require('../server/crime.js');
  const economy = require('../server/economy.js');
  const territory = require('../server/territory.js');
  const w = world();
  territory.reseedIds(w);
  w.communities = [{ id: 1, city_id: 10 }];
  w.deceased = [];
  w.families = [];
  w.familyMemberships = [];
  w.entityTraits = [];
  w.entityKnowledge = [];
  w.memories = [];
  w.relationships = [];
  w.historicalRecords = [];
  w.activeConditions = [];
  w.individualFinances = [];
  w.entityState = [];
  w.crimeIncidents = [];
  w.resources = [];
  w.marketListings = [];

  const army = org(w, 'army');
  const veteran = person(w, { communityId: 1, createdTick: -40 * 365, home_property_id: null });
  employmentRecord(w, { entityId: veteran, organizationId: army, position: 'officer', status: 'ended' });
  w.individualFinances.push({ id: 1, entity_id: veteran, savings: 5000, assets: 0, debt: 0, tick: 0 });

  const offender = person(w, { communityId: 1, createdTick: -40 * 365, home_property_id: null });
  w.individualFinances.push({ id: 2, entity_id: offender, savings: 0, assets: 0, debt: 0, tick: 0 });

  assert.deepEqual(bunkerPrep.returningMembersOf(w), [veteran]);
  assert.equal(economy.getNetWorth(w, veteran), 5000);

  // Run deprivation crime enough ticks for the offender's own real
  // pressure/seeded draw to fire at least once, and confirm any real
  // theft it records names the real returning member as the victim.
  let sawTheft = false;
  for (let tick = 0; tick < 2000; tick += 1) {
    const incidents = crime.runDeprivationCrime(w, tick);
    for (const incident of incidents) {
      if (incident.category === 'theft') {
        assert.equal(incident.victim_entity_id, veteran, 'the only real candidate above the poverty line is the veteran');
        sawTheft = true;
      }
    }
    if (sawTheft) break;
  }
  assert.ok(sawTheft, 'a 0-tick ceiling with no real draw ever firing would prove nothing');
});
