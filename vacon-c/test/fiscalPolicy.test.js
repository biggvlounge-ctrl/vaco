// server/fiscalPolicy.js -- task #140, parts (1) and (2): a real
// treasury (a government's own already-real organizations.assets),
// a real tax levy against a government's own real jurisdiction, and
// a real civil "ticket" fine delivered through a real camera and a
// real media.sendMessage. See that file's own header for the full
// design, including why this is not a crime.js category.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const politics = require('../server/politics.js');
const property = require('../server/property.js');
const media = require('../server/media.js');
const inventory = require('../server/inventory.js');
const economy = require('../server/economy.js');
const fiscalPolicy = require('../server/fiscalPolicy.js');

const w = engine.WorldState;

function resident(savings) {
  const npc = engine.generateNPC();
  engine.generateIndividualFinances(npc.id, { income: 0, savings, debt: 0, assets: 0 });
  return npc;
}

function civilizationGovernment(leaderId) {
  const org = engine.generateOrganization({ name: `Assembly ${w.nextEntityId}`, type: 'government', leaderId });
  const government = politics.foundGovernment(w, { organizationId: org.id, systemType: 'council' });
  return { org, government };
}

test('collectTax: levies the real rate against every real resident with real savings, crediting the government\'s own real assets', () => {
  const leader = resident(0);
  const { org } = civilizationGovernment(leader.id);
  const rich = resident(1000);
  const poor = resident(0);
  const inDebt = resident(-50);

  const before = org.assets;
  const result = fiscalPolicy.collectTax(w, org.id);

  assert.ok(result.taxed >= 1);
  assert.equal(org.assets, before + result.totalCollected);
  assert.ok(result.totalCollected > 0);

  // The rich resident was actually taxed; the poor and in-debt
  // residents were skipped outright rather than pushed deeper into
  // debt.
  const richFinances = economy.getLatestFinances(w, rich.id);
  assert.ok(richFinances.savings < 1000);
  const poorFinances = engine.WorldState.individualFinances
    .filter((r) => r.entity_id === poor.id);
  assert.equal(poorFinances.length, 1, 'a resident with nothing is never taxed into a second finances row');
  const debtFinances = engine.WorldState.individualFinances
    .filter((r) => r.entity_id === inDebt.id);
  assert.equal(debtFinances.length, 1, 'a resident already in debt is never taxed deeper');
});

test('collectTax: throws for an organization that is not a real government', () => {
  const notGov = engine.generateOrganization({ name: 'Not A Government', type: 'business' });
  assert.throws(() => fiscalPolicy.collectTax(w, notGov.id), /not a real government/);
});

test('issueTicket: a real officer, a real camera-covered property, and a real fine moving to the government\'s own assets', () => {
  const leader = resident(0);
  const { org } = civilizationGovernment(leader.id);

  const officer = resident(0);
  w.employmentRecords.push({
    entity_id: officer.id, employer_organization_id: org.id, position: 'officer', status: 'active', wage: 0,
  });

  const violator = resident(200);
  const prop = property.generateProperty(w, { type: 'commercial', value: 500, hasCamera: true });

  // A real channel: both parties carry a real, equipped walkie-talkie
  // -- the one addressed channel this engine's own media.js gives
  // that needs no era/infrastructure state, so the "digital ticket"
  // can genuinely be delivered here.
  media.registerWalkieTalkie(w);
  inventory.give(w, { entityId: officer.id, itemName: 'walkie_talkie', equipped: true });
  inventory.give(w, { entityId: violator.id, itemName: 'walkie_talkie', equipped: true });

  const before = org.assets;
  const result = fiscalPolicy.issueTicket(w, {
    issuerEntityId: officer.id,
    violatorEntityId: violator.id,
    governmentOrganizationId: org.id,
    propertyId: prop.id,
    infraction: 'loitering',
  });

  assert.equal(result.fine, fiscalPolicy.TICKET_FINE);
  assert.equal(org.assets, before + fiscalPolicy.TICKET_FINE);
  assert.equal(result.addedToDebt, 0, 'the violator could afford the fine out of real savings');
  assert.equal(result.messageSent, true, 'a real digital ticket was actually sent over the real walkie-talkie channel');
});

test('issueTicket: an unaffordable fine becomes real debt rather than vanishing', () => {
  const leader = resident(0);
  const { org } = civilizationGovernment(leader.id);
  const officer = resident(0);
  w.employmentRecords.push({
    entity_id: officer.id, employer_organization_id: org.id, position: 'officer', status: 'active', wage: 0,
  });
  const violator = resident(10);
  const prop = property.generateProperty(w, { type: 'commercial', value: 500, hasCamera: true });

  const result = fiscalPolicy.issueTicket(w, {
    issuerEntityId: officer.id,
    violatorEntityId: violator.id,
    governmentOrganizationId: org.id,
    propertyId: prop.id,
    infraction: 'curfew-violation',
  });

  assert.equal(result.paidFromSavings, 10);
  assert.equal(result.addedToDebt, fiscalPolicy.TICKET_FINE - 10);
});

test('issueTicket: refuses an issuer with no real, active officer post', () => {
  const leader = resident(0);
  const { org } = civilizationGovernment(leader.id);
  const notAnOfficer = resident(0);
  const violator = resident(200);
  const prop = property.generateProperty(w, { type: 'commercial', value: 500, hasCamera: true });

  assert.throws(() => fiscalPolicy.issueTicket(w, {
    issuerEntityId: notAnOfficer.id,
    violatorEntityId: violator.id,
    governmentOrganizationId: org.id,
    propertyId: prop.id,
    infraction: 'loitering',
  }), /no real, active officer post/);
});

test('issueTicket: refuses a property with no real camera', () => {
  const leader = resident(0);
  const { org } = civilizationGovernment(leader.id);
  const officer = resident(0);
  w.employmentRecords.push({
    entity_id: officer.id, employer_organization_id: org.id, position: 'officer', status: 'active', wage: 0,
  });
  const violator = resident(200);
  const prop = property.generateProperty(w, { type: 'commercial', value: 500, hasCamera: false });

  assert.throws(() => fiscalPolicy.issueTicket(w, {
    issuerEntityId: officer.id,
    violatorEntityId: violator.id,
    governmentOrganizationId: org.id,
    propertyId: prop.id,
    infraction: 'loitering',
  }), /no real camera/);
});

test('issueTicket: refuses an infraction outside the real, bounded vocabulary', () => {
  const leader = resident(0);
  const { org } = civilizationGovernment(leader.id);
  const officer = resident(0);
  w.employmentRecords.push({
    entity_id: officer.id, employer_organization_id: org.id, position: 'officer', status: 'active', wage: 0,
  });
  const violator = resident(200);
  const prop = property.generateProperty(w, { type: 'commercial', value: 500, hasCamera: true });

  assert.throws(() => fiscalPolicy.issueTicket(w, {
    issuerEntityId: officer.id,
    violatorEntityId: violator.id,
    governmentOrganizationId: org.id,
    propertyId: prop.id,
    infraction: 'jaywalking',
  }), /not a real civil infraction/);
});
