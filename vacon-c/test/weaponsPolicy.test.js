// server/weaponsPolicy.js -- task #142: "government gun-ban policy
// conflict." Enacting the ban reuses politics.enactLaw directly (real
// jurisdiction, real favourability-driven belief shift); enforcement
// reuses the real crime/justice chain via crime.recordCrime('gun').
// See that file's own header for why neither needed a new mechanism.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const politics = require('../server/politics.js');
const beliefs = require('../server/beliefs.js');
const weapons = require('../server/weapons.js');
const inventory = require('../server/inventory.js');
const weaponsPolicy = require('../server/weaponsPolicy.js');

const w = engine.WorldState;

function resident() {
  return engine.generateNPC();
}

function civilizationGovernment(leaderId) {
  const org = engine.generateOrganization({ name: `Assembly ${w.nextEntityId}`, type: 'government', leaderId });
  const government = politics.foundGovernment(w, { organizationId: org.id, systemType: 'council' });
  return { org, government };
}

function cityWithProperty() {
  const city = engine.generateCity({ name: `Banville ${w.nextEntityId}` });
  const prop = engine.generateProperty({ type: 'commercial', value: 500, cityId: city.id });
  return { city, prop };
}

function armedResident() {
  weapons.registerItems(w);
  const person = resident();
  inventory.give(w, { entityId: person.id, itemName: 'pistol', equipped: true });
  return person;
}

function officer(orgId) {
  const person = resident();
  w.employmentRecords.push({
    entity_id: person.id, employer_organization_id: orgId, position: 'officer', status: 'active', wage: 0,
  });
  return person;
}

test('enactGunBan: marks the real law with the gun-ban policy and moves population belief down', () => {
  const leader = resident();
  const { org } = civilizationGovernment(leader.id);
  const { city } = cityWithProperty();

  const topic = politics.topicForGovernment(org.id);
  const target = resident();
  assert.equal(beliefs.beliefStrength(w, target.id, topic), null, 'no prior view before the ban');

  const law = weaponsPolicy.enactGunBan(w, leader.id, {
    governmentOrganizationId: org.id, jurisdictionCityId: city.id,
  });

  assert.equal(law.policy, weaponsPolicy.GUN_BAN_POLICY);
  assert.equal(law.status, 'active');
  assert.equal(
    beliefs.beliefStrength(w, target.id, topic),
    50 + weaponsPolicy.GUN_BAN_FAVOURABILITY,
  );
});

test('enactGunBan: throws for an actor who does not lead the named government', () => {
  const leader = resident();
  const { org } = civilizationGovernment(leader.id);
  const impostor = resident();

  assert.throws(
    () => weaponsPolicy.enactGunBan(w, impostor.id, { governmentOrganizationId: org.id }),
    /does not lead government/,
  );
});

test('enactGunBan: throws for a nonexistent government organization', () => {
  const leader = resident();

  assert.throws(
    () => weaponsPolicy.enactGunBan(w, leader.id, { governmentOrganizationId: 999999995 }),
    /not a real government organization/,
  );
});

test('isGunBanActiveIn: true only for the city a scoped law actually names, false for an unrelated city', () => {
  const leader = resident();
  const { org } = civilizationGovernment(leader.id);
  const { city: bannedCity } = cityWithProperty();
  const { city: otherCity } = cityWithProperty();

  assert.equal(weaponsPolicy.isGunBanActiveIn(w, bannedCity.id), false);
  assert.equal(weaponsPolicy.isGunBanActiveIn(w, otherCity.id), false);

  weaponsPolicy.enactGunBan(w, leader.id, {
    governmentOrganizationId: org.id, jurisdictionCityId: bannedCity.id,
  });

  assert.equal(weaponsPolicy.isGunBanActiveIn(w, bannedCity.id), true);
  assert.equal(weaponsPolicy.isGunBanActiveIn(w, otherCity.id), false);
});

test('enforceGunBan: a real officer catching a real equipped firearm in a banned city records a real gun-category incident', () => {
  const leader = resident();
  const { org } = civilizationGovernment(leader.id);
  const { city, prop } = cityWithProperty();
  weaponsPolicy.enactGunBan(w, leader.id, {
    governmentOrganizationId: org.id, jurisdictionCityId: city.id,
  });

  const theOfficer = officer(org.id);
  const violator = armedResident();

  const before = w.crimeIncidents ? w.crimeIncidents.length : 0;
  const result = weaponsPolicy.enforceGunBan(w, theOfficer.id, {
    targetEntityId: violator.id,
    propertyId: prop.id,
  });

  assert.equal(result.cityId, city.id);
  assert.equal(result.itemName, 'pistol');
  assert.equal(result.incident.category, 'gun');
  assert.equal(result.incident.perpetrator_entity_id, violator.id);
  assert.equal(result.incident.victim_entity_id, null);
  assert.equal(w.crimeIncidents.length, before + 1);
});

test('enforceGunBan: throws for a non-officer actor', () => {
  const leader = resident();
  const { org } = civilizationGovernment(leader.id);
  const { city, prop } = cityWithProperty();
  weaponsPolicy.enactGunBan(w, leader.id, {
    governmentOrganizationId: org.id, jurisdictionCityId: city.id,
  });

  const bystander = resident();
  const violator = armedResident();

  assert.throws(
    () => weaponsPolicy.enforceGunBan(w, bystander.id, { targetEntityId: violator.id, propertyId: prop.id }),
    /holds no real, active officer post/,
  );
});

test('enforceGunBan: throws for a city with no real gun-ban law', () => {
  const leader = resident();
  const { org } = civilizationGovernment(leader.id);
  const { prop } = cityWithProperty(); // no ban enacted at all

  const theOfficer = officer(org.id);
  const violator = armedResident();

  assert.throws(
    () => weaponsPolicy.enforceGunBan(w, theOfficer.id, { targetEntityId: violator.id, propertyId: prop.id }),
    /no real gun-ban law covers city/,
  );
});

test('enforceGunBan: throws for a target with no visibly equipped firearm', () => {
  const leader = resident();
  const { org } = civilizationGovernment(leader.id);
  const { city, prop } = cityWithProperty();
  weaponsPolicy.enactGunBan(w, leader.id, {
    governmentOrganizationId: org.id, jurisdictionCityId: city.id,
  });

  const theOfficer = officer(org.id);
  const unarmed = resident();

  assert.throws(
    () => weaponsPolicy.enforceGunBan(w, theOfficer.id, { targetEntityId: unarmed.id, propertyId: prop.id }),
    /not visibly carrying a real firearm/,
  );
});

test('enact-gun-ban and enforce-gun-ban reach weaponsPolicy.js through the real dispatcher', () => {
  const leader = resident();
  const { org } = civilizationGovernment(leader.id);
  const { city, prop } = cityWithProperty();
  const player = engine.generatePlayer({ linkedEntityId: leader.id });
  engine.promoteToLeader(player.id);

  const lawOut = engine.dispatchAction(player.id, {
    action: 'enact-gun-ban', governmentOrganizationId: org.id, jurisdictionCityId: city.id,
  });
  assert.equal(lawOut.result.policy, weaponsPolicy.GUN_BAN_POLICY);

  const theOfficer = officer(org.id);
  const violator = armedResident();
  const officerPlayer = engine.generatePlayer({ linkedEntityId: theOfficer.id });

  const enforceOut = engine.dispatchAction(officerPlayer.id, {
    action: 'enforce-gun-ban', targetEntityId: violator.id, propertyId: prop.id,
  });
  assert.equal(enforceOut.result.incident.category, 'gun');
});

test('enact-gun-ban is refused through the real dispatcher in citizen mode', () => {
  const leader = resident();
  const { org } = civilizationGovernment(leader.id);
  const player = engine.generatePlayer({ linkedEntityId: leader.id });

  assert.throws(
    () => engine.dispatchAction(player.id, { action: 'enact-gun-ban', governmentOrganizationId: org.id }),
    /leader/,
  );
});
