// server/politicalElites.js — task #188, the politician/elite
// collapse narrative. See that file's own header: disappearance
// reuses `media.broadcast` for the public cover story and
// `worldStore.addKnowledge` directly for the true fact told only to
// the entity's own real family, a family split reuses
// `migration.relocate` with a lightweight seeded destination pick,
// and re-integration reuses `membership.joinOrganization` directly.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const politicalElites = require('../server/politicalElites.js');
const worldStore = require('../server/worldStore.js');

function world() {
  return {
    tick: 10,
    seed: 'political-elites-test',
    npcs: [],
    organizations: [],
    communities: [],
    cities: [],
    regions: [],
    civilizations: [],
    governments: [],
    employmentRecords: [],
    familyMemberships: [],
    entityKnowledge: [],
    entityOrganizationMemberships: [],
    migrationEvents: [],
  };
}

function person(w, id, extra = {}) {
  w.npcs.push({ id, status: 'active', communityId: null, name: `Person ${id}`, ...extra });
  return id;
}

test('isPolitician: true for a real organization leader, false for an ordinary resident', () => {
  const w = world();
  person(w, 1);
  person(w, 2);
  w.organizations.push({ id: 50, type: 'government', leader_id: 1 });
  assert.equal(politicalElites.isPolitician(w, 1), true);
  assert.equal(politicalElites.isPolitician(w, 2), false);
});

test('isPolitician: true for a real politician employment record with no org seat', () => {
  const w = world();
  person(w, 3);
  w.employmentRecords.push({
    entity_id: 3, status: 'active', position: 'politician', employer_organization_id: 50,
  });
  assert.equal(politicalElites.isPolitician(w, 3), true);
});

test('disappear: refuses an entity that holds no real political standing', () => {
  const w = world();
  person(w, 1);
  assert.throws(() => politicalElites.disappear(w, { entityId: 1 }), /holds no government seat/);
});

test('disappear: refuses an entity that does not exist among the living', () => {
  const w = world();
  assert.throws(() => politicalElites.disappear(w, { entityId: 999 }), /no living entity/);
});

test('disappear: sets status missing, vacates every real leader seat held, leaves no second disappearance', () => {
  const w = world();
  person(w, 1);
  w.organizations.push({ id: 50, type: 'government', leader_id: 1 });
  w.communities.push({ id: 9, city_id: 1, leadership_npc_id: 1 });
  w.cities.push({ id: 1, region_id: 1, mayor_npc_id: null });

  const report = politicalElites.disappear(w, { entityId: 1, tick: 20 });

  const npc = w.npcs.find((n) => n.id === 1);
  assert.equal(npc.status, 'missing');
  assert.equal(w.organizations[0].leader_id, null);
  assert.equal(w.communities[0].leadership_npc_id, null);
  assert.deepEqual(
    report.postsVacated.sort((a, b) => a.kind.localeCompare(b.kind)),
    [{ kind: 'community', id: 9 }, { kind: 'organization', id: 50 }],
  );
  assert.ok(politicalElites.COVER_STORIES.includes(report.coverStory));

  assert.throws(() => politicalElites.disappear(w, { entityId: 1 }), /already missing/);
});

test('disappear: the public cover story and the family\'s true fact are two distinct facts, never the same one', () => {
  const w = world();
  person(w, 1);
  person(w, 2, { communityId: 5 });
  w.organizations.push({ id: 50, type: 'government', leader_id: 1 });
  w.familyMemberships.push(
    { entity_id: 1, family_id: 100, role: 'head' },
    { entity_id: 2, family_id: 100, role: 'child' },
  );

  politicalElites.disappear(w, { entityId: 1, tick: 30 });

  const publicFacts = w.entityKnowledge.filter((k) => k.entity_id === 2 && k.source_entity_id == null);
  const trueFacts = w.entityKnowledge.filter((k) => k.entity_id === 2 && k.source_entity_id === 1);
  // No community placed for entity 1 and the world has no `communities`
  // entries other than a placed resident, so the public broadcast
  // reaches whoever word-of-mouth's audience includes; what matters is
  // that the family's own true-fact row exists and disagrees with any
  // public row sharing the same entity.
  assert.equal(trueFacts.length, 1);
  assert.match(trueFacts[0].fact_content, /hiding, not missing/);
  assert.equal(trueFacts[0].confidence_level, 1);
  for (const fact of publicFacts) {
    assert.notEqual(fact.fact_content, trueFacts[0].fact_content);
  }
});

test('disappear: with no family on file, nobody is told the true fact and nothing throws', () => {
  const w = world();
  person(w, 1);
  w.organizations.push({ id: 50, type: 'government', leader_id: 1 });
  const report = politicalElites.disappear(w, { entityId: 1, tick: 40 });
  assert.deepEqual(report.familyInformed, []);
});

test('familySplitFor: every real family member independently rolls fleeing, never the politician themself', () => {
  const w = world();
  person(w, 1);
  person(w, 2);
  person(w, 3);
  w.communities.push({ id: 9 }, { id: 10 }, { id: 11 });
  w.familyMemberships.push(
    { entity_id: 1, family_id: 1, role: 'head' },
    { entity_id: 2, family_id: 1, role: 'spouse' },
    { entity_id: 3, family_id: 1, role: 'child' },
  );

  const result = politicalElites.familySplitFor(w, { entityId: 1, tick: 50 });

  assert.equal(result.familyId, 1);
  const ids = result.members.map((m) => m.entityId).sort();
  assert.deepEqual(ids, [2, 3]);
  for (const member of result.members) {
    if (member.fled) {
      assert.ok([9, 10, 11].includes(member.toCommunityId));
      const npc = w.npcs.find((n) => n.id === member.entityId);
      assert.equal(npc.communityId, member.toCommunityId);
      assert.ok(w.migrationEvents.some((e) => e.entity_id === member.entityId));
    }
  }
});

test('familySplitFor: an entity with no family on file splits nobody', () => {
  const w = world();
  person(w, 1);
  const result = politicalElites.familySplitFor(w, { entityId: 1, tick: 60 });
  assert.deepEqual(result, { entityId: 1, familyId: null, members: [] });
});

test('joinCommunityOrg: reuses membership.joinOrganization directly', () => {
  const w = world();
  person(w, 1);
  w.organizations.push({ id: 70, type: 'community', leader_id: null });
  const membership = politicalElites.joinCommunityOrg(w, {
    entityId: 1, organizationId: 70, role: 'volunteer', tick: 70,
  });
  assert.equal(membership.entity_id, 1);
  assert.equal(membership.organization_id, 70);
  assert.equal(membership.role_in_org, 'volunteer');
  assert.equal(w.entityOrganizationMemberships.length, 1);
});
