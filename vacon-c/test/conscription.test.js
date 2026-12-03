// server/conscription.js -- task #141: "government forced farm/
// business conscription + voter opposition." economy.hireEntity has
// never had a consent gate, so the real contribution here is the
// political cost: a conscripted resident's own real belief about the
// government moves, feeding the already-real computeApproval/
// assessRevolutions substrate. See that file's own header.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const politics = require('../server/politics.js');
const beliefs = require('../server/beliefs.js');
const economy = require('../server/economy.js');
const conscription = require('../server/conscription.js');

const w = engine.WorldState;

function resident() {
  return engine.generateNPC();
}

function civilizationGovernment(leaderId) {
  const org = engine.generateOrganization({ name: `Assembly ${w.nextEntityId}`, type: 'government', leaderId });
  const government = politics.foundGovernment(w, { organizationId: org.id, systemType: 'council' });
  return { org, government };
}

test('conscriptLabor: hires the real resident, moves their real belief about the government down, and feeds real approval', () => {
  const leader = resident();
  const { org } = civilizationGovernment(leader.id);
  const farmOrg = engine.generateOrganization({ name: 'Collective Farm', type: 'business' });
  const target = resident();

  const topic = politics.topicForGovernment(org.id);
  assert.equal(beliefs.beliefStrength(w, target.id, topic), null, 'no prior view before conscription');

  const result = conscription.conscriptLabor(w, leader.id, {
    governmentOrganizationId: org.id,
    targetEntityId: target.id,
    employerOrganizationId: farmOrg.id,
  });

  assert.equal(result.record.employer_organization_id, farmOrg.id);
  assert.equal(economy.getEmployment(w, target.id).id, result.record.id);
  assert.equal(
    beliefs.beliefStrength(w, target.id, topic),
    50 + conscription.FORCED_LABOR_BELIEF_DELTA,
  );

  const approval = politics.computeApproval(w, { topic, populationIds: [target.id] });
  assert.ok(approval.approval < 50, 'the conscripted resident now reads as genuinely unhappy with this government');
});

test('conscriptLabor: throws for an actor who does not lead the named government', () => {
  const leader = resident();
  const { org } = civilizationGovernment(leader.id);
  const impostor = resident();
  const farmOrg = engine.generateOrganization({ name: 'Another Farm', type: 'business' });
  const target = resident();

  assert.throws(() => conscription.conscriptLabor(w, impostor.id, {
    governmentOrganizationId: org.id,
    targetEntityId: target.id,
    employerOrganizationId: farmOrg.id,
  }), /does not lead government/);
});

test('conscriptLabor: throws for a target outside this government\'s own real jurisdiction', () => {
  const leader = resident();
  const cityOrg = engine.generateOrganization({ name: `City Hall ${w.nextEntityId}`, type: 'government', leaderId: leader.id });
  const city = { id: (w.nextEntityId ?? 700001) + 1, name: 'Scoped City' };
  w.cities = w.cities || [];
  w.cities.push(city);
  const government = politics.foundGovernment(w, {
    organizationId: cityOrg.id, systemType: 'council', scopeType: 'city', scopeId: city.id,
  });

  const outsider = resident(); // never placed in any community of this city
  const farmOrg = engine.generateOrganization({ name: 'Outside Farm', type: 'business' });

  assert.throws(() => conscription.conscriptLabor(w, leader.id, {
    governmentOrganizationId: cityOrg.id,
    targetEntityId: outsider.id,
    employerOrganizationId: farmOrg.id,
  }), /outside government .* own real jurisdiction/);
  void government;
});

test('conscriptLabor: refuses to conscript someone into the government itself', () => {
  const leader = resident();
  const { org } = civilizationGovernment(leader.id);
  const target = resident();

  assert.throws(() => conscription.conscriptLabor(w, leader.id, {
    governmentOrganizationId: org.id,
    targetEntityId: target.id,
    employerOrganizationId: org.id,
  }), /cannot assign someone into the government itself/);
});

test('conscriptLabor: throws for a nonexistent government organization', () => {
  const leader = resident();
  const target = resident();
  const farmOrg = engine.generateOrganization({ name: 'Nowhere Farm', type: 'business' });

  assert.throws(() => conscription.conscriptLabor(w, leader.id, {
    governmentOrganizationId: 999999996,
    targetEntityId: target.id,
    employerOrganizationId: farmOrg.id,
  }), /not a real government organization/);
});

test('conscript-labor reaches conscription.js#conscriptLabor through the real dispatcher, moving the target\'s real belief', () => {
  const leader = resident();
  const { org } = civilizationGovernment(leader.id);
  const farmOrg = engine.generateOrganization({ name: 'Dispatched Farm', type: 'business' });
  const target = resident();
  const player = engine.generatePlayer({ linkedEntityId: leader.id });
  engine.promoteToLeader(player.id);

  const out = engine.dispatchAction(player.id, {
    action: 'conscript-labor', governmentOrganizationId: org.id,
    targetEntityId: target.id, employerOrganizationId: farmOrg.id,
  });
  assert.equal(out.result.targetEntityId, target.id);
  assert.equal(
    beliefs.beliefStrength(w, target.id, politics.topicForGovernment(org.id)),
    50 + conscription.FORCED_LABOR_BELIEF_DELTA,
  );
});

test('conscript-labor is refused through the real dispatcher in citizen mode', () => {
  const leader = resident();
  const { org } = civilizationGovernment(leader.id);
  const farmOrg = engine.generateOrganization({ name: 'Citizen Farm', type: 'business' });
  const target = resident();
  const player = engine.generatePlayer({ linkedEntityId: leader.id });

  assert.throws(
    () => engine.dispatchAction(player.id, {
      action: 'conscript-labor', governmentOrganizationId: org.id,
      targetEntityId: target.id, employerOrganizationId: farmOrg.id,
    }),
    /leader/,
  );
});
