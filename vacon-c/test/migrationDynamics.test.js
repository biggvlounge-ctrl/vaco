// server/migrationDynamics.js -- task #144, parts 2 and 3: real
// reports over already-real mechanics (control.js's community/
// organization takeover, nomadic.js's real journey/camp status),
// never a new takeover or leadership system. See that file's own
// header.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const migration = require('../server/migration.js');
const membership = require('../server/membership.js');
const camps = require('../server/camps.js');
const migrationDynamics = require('../server/migrationDynamics.js');

const w = engine.WorldState;

function resident() {
  return engine.generateNPC();
}

function freshCommunity() {
  const city = engine.generateCity({ name: `Driftburg ${w.nextEntityId}` });
  return engine.generateCommunity({ cityId: city.id, name: `${city.name} Block` });
}

// -- contestedByMigrationOf ------------------------------------------

test('contestedByMigrationOf: false for a community nobody ever migrated into', () => {
  const community = freshCommunity();
  const result = migrationDynamics.contestedByMigrationOf(w, community.id);
  assert.equal(result.contested, false);
  assert.deepEqual(result.recentArrivalFamilyIds, []);
});

test('contestedByMigrationOf: true once two real families both arrive', () => {
  const community = freshCommunity();
  const a1 = resident();
  const a2 = resident();
  const b1 = resident();
  w.families.push({ id: 101, head_npc_id: a1.id, surname: 'Alpha' });
  w.families.push({ id: 102, head_npc_id: b1.id, surname: 'Beta' });
  w.familyMemberships.push(
    { entity_id: a1.id, family_id: 101, role: 'head' },
    { entity_id: a2.id, family_id: 101, role: 'sibling' },
    { entity_id: b1.id, family_id: 102, role: 'head' },
  );

  migration.relocate(w, {
    entityId: a1.id, toCommunityId: community.id, toPropertyId: null, migrationType: 'economic', tick: 10,
  });
  migration.relocate(w, {
    entityId: b1.id, toCommunityId: community.id, toPropertyId: null, migrationType: 'economic', tick: 11,
  });

  const result = migrationDynamics.contestedByMigrationOf(w, community.id, { tick: 20 });
  assert.equal(result.contested, true);
  assert.equal(result.recentArrivalFamilyIds.length, 2);
});

test('contestedByMigrationOf: false for a single real family arriving alone', () => {
  const community = freshCommunity();
  const a1 = resident();
  w.families.push({ id: 103, head_npc_id: a1.id, surname: 'Gamma' });
  w.familyMemberships.push({ entity_id: a1.id, family_id: 103, role: 'head' });

  migration.relocate(w, {
    entityId: a1.id, toCommunityId: community.id, toPropertyId: null, migrationType: 'economic', tick: 10,
  });

  const result = migrationDynamics.contestedByMigrationOf(w, community.id, { tick: 20 });
  assert.equal(result.contested, false);
  assert.deepEqual(result.recentArrivalFamilyIds, [103]);
});

// -- largeMigratingGroups ---------------------------------------------

test('largeMigratingGroups: a nomadic organization with enough real members appears, a settled or small one does not', () => {
  const community = freshCommunity();
  const nomadLeader = resident();
  const settledLeader = resident();
  camps.establishCamp(w, nomadLeader.id, { communityId: community.id, campType: 'woods', tick: 0 });

  const bigNomadOrg = engine.generateOrganization({ name: `Caravan ${w.nextEntityId}`, type: 'gang', leaderId: nomadLeader.id });
  const smallNomadOrg = engine.generateOrganization({ name: `Duo ${w.nextEntityId}`, type: 'gang', leaderId: nomadLeader.id });
  const settledOrg = engine.generateOrganization({ name: `Townsfolk ${w.nextEntityId}`, type: 'gang', leaderId: settledLeader.id });

  for (let i = 0; i < 6; i += 1) {
    membership.joinOrganization(w, { entityId: resident().id, organizationId: bigNomadOrg.id });
    membership.joinOrganization(w, { entityId: resident().id, organizationId: settledOrg.id });
  }
  membership.joinOrganization(w, { entityId: resident().id, organizationId: smallNomadOrg.id });

  const groups = migrationDynamics.largeMigratingGroups(w);
  const ids = groups.map((g) => g.organizationId);
  assert.ok(ids.includes(bigNomadOrg.id), 'a real nomadic organization with enough members should appear');
  assert.ok(!ids.includes(smallNomadOrg.id), 'a nomadic organization too small should not appear');
  assert.ok(!ids.includes(settledOrg.id), 'a settled (non-nomadic) organization should not appear, however large');
});

// -- join-organization through the real dispatcher ----------------------

test('join-organization reaches membership.js#joinOrganization through the real dispatcher', () => {
  const org = engine.generateOrganization({ name: `Open Door ${w.nextEntityId}`, type: 'business' });
  const joiner = resident();
  const player = engine.generatePlayer({ linkedEntityId: joiner.id });

  const out = engine.dispatchAction(player.id, { action: 'join-organization', organizationId: org.id });
  assert.equal(out.result.entity_id, joiner.id);
  assert.equal(out.result.organization_id, org.id);
  assert.ok(membership.findMembership(w, joiner.id, org.id), 'the real membership row should now exist');
});
