// server/prisonLabor.js -- task #140, part (2): "prison labor
// producing a real product." Real UNICOR/state prison industries
// furniture production, reusing salvage.PRODUCTS.furniture directly
// rather than a second crafting system. See that file's own header.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const prisonLabor = require('../server/prisonLabor.js');
const economy = require('../server/economy.js');
const inventory = require('../server/inventory.js');

let nextId = 880000;

function world() {
  const w = {
    tick: 10000,
    seed: 'prison-labor-test',
    npcs: [],
    deceased: [],
    properties: [],
    organizations: [],
    employmentRecords: [],
    entityTraits: [],
    individualFinances: [],
    inventory: [],
    barterItems: [],
    courtCases: [],
    communities: [{ id: 1, city_id: 1 }],
    families: [],
    familyMemberships: [],
    relationships: [],
  };
  economy.reseedIds(w);
  return w;
}

function person(w, options = {}) {
  const { id = nextId++, status = 'active' } = options;
  w.npcs.push({ id, status, traits: {} });
  return w.npcs[w.npcs.length - 1];
}

function organization(w, { assets = 0 } = {}) {
  const id = nextId++;
  const org = { id, name: `Org ${id}`, type: 'government', leader_id: null, assets };
  w.organizations.push(org);
  return org;
}

function prison(w, { operatingOrganizationId = null } = {}) {
  const id = nextId++;
  const property = {
    id, name: `Prison ${id}`, landmark_category: 'prison', community_id: 1,
    operating_organization_id: operatingOrganizationId, condition: 100,
  };
  w.properties.push(property);
  return property;
}

function inmate(w, prisonProperty) {
  const npc = person(w, { status: 'imprisoned' });
  w.courtCases.push({
    id: nextId++, defendant_entity_id: npc.id, status: 'convicted', released_tick: null,
    prison_property_id: prisonProperty.id,
  });
  return npc;
}

function staffed(w, prisonProperty, position) {
  const npc = person(w);
  w.employmentRecords.push({
    entity_id: npc.id, employer_organization_id: prisonProperty.operating_organization_id,
    position, status: 'active', wage: 0,
  });
  return npc;
}

test('produceInPrison: a real guard assigning a real, currently serving inmate credits the real warden with a real unit of furniture', () => {
  const w = world();
  const org = organization(w);
  const prisonProperty = prison(w, { operatingOrganizationId: org.id });
  const warden = staffed(w, prisonProperty, 'warden');
  const guard = staffed(w, prisonProperty, 'guard');
  const prisoner = inmate(w, prisonProperty);

  const result = prisonLabor.produceInPrison(w, guard.id, prisoner.id, prisonProperty.id);

  assert.equal(result.wardenEntityId, warden.id);
  assert.equal(result.inmateEntityId, prisoner.id);
  const holding = inventory.holdingsOf(w, warden.id)
    .find((h) => h.item_name === prisonLabor.PRISON_LABOR_PRODUCT);
  assert.ok(holding, 'the warden actually holds the real produced furniture');
  assert.equal(Number(holding.quantity), 1);
});

test('produceInPrison: refuses an assigner with no real guard/warden post at THIS prison', () => {
  const w = world();
  const org = organization(w);
  const prisonProperty = prison(w, { operatingOrganizationId: org.id });
  staffed(w, prisonProperty, 'warden');
  const prisoner = inmate(w, prisonProperty);
  const outsider = person(w);

  assert.throws(
    () => prisonLabor.produceInPrison(w, outsider.id, prisoner.id, prisonProperty.id),
    /no real, active guard\/warden post/,
  );
});

test('produceInPrison: refuses a target who is not a real, currently serving inmate here', () => {
  const w = world();
  const org = organization(w);
  const prisonProperty = prison(w, { operatingOrganizationId: org.id });
  staffed(w, prisonProperty, 'warden');
  const guard = staffed(w, prisonProperty, 'guard');
  const freePerson = person(w);

  assert.throws(
    () => prisonLabor.produceInPrison(w, guard.id, freePerson.id, prisonProperty.id),
    /not a real, currently serving inmate/,
  );
});

test('produceInPrison: refuses a prison with no real, active warden to credit', () => {
  const w = world();
  const org = organization(w);
  const prisonProperty = prison(w, { operatingOrganizationId: org.id });
  const guard = staffed(w, prisonProperty, 'guard');
  const prisoner = inmate(w, prisonProperty);

  assert.throws(
    () => prisonLabor.produceInPrison(w, guard.id, prisoner.id, prisonProperty.id),
    /no real, active warden/,
  );
});

test('produceInPrison: refuses a nonexistent prison property', () => {
  const w = world();
  const org = organization(w);
  const prisonProperty = prison(w, { operatingOrganizationId: org.id });
  const guard = staffed(w, prisonProperty, 'guard');
  const prisoner = inmate(w, prisonProperty);

  assert.throws(
    () => prisonLabor.produceInPrison(w, guard.id, prisoner.id, 999999),
    /no real prison property/,
  );
});

test('an inmate serving at a DIFFERENT prison is not a real inmate here', () => {
  const w = world();
  const org = organization(w);
  const prisonA = prison(w, { operatingOrganizationId: org.id });
  const prisonB = prison(w, { operatingOrganizationId: org.id });
  staffed(w, prisonB, 'warden');
  const guardAtB = staffed(w, prisonB, 'guard');
  const prisonerAtA = inmate(w, prisonA);

  assert.throws(
    () => prisonLabor.produceInPrison(w, guardAtB.id, prisonerAtA.id, prisonB.id),
    /not a real, currently serving inmate/,
  );
});
