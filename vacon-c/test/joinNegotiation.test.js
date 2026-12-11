// server/joinNegotiation.js -- task #243's real individual
// join-organization term negotiation, the person-scale half of task
// #242's org-to-org merger. Read that file's own header first,
// especially why 'negotiate' is used rather than 'recruit'.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const joinNegotiation = require('../server/joinNegotiation.js');
const membership = require('../server/membership.js');
const economy = require('../server/economy.js');

const w = engine.WorldState;

function flatTraits(value) {
  return () => value;
}

function person(traitValueFor) {
  return engine.generateNPC({ traitValueFor });
}

function orgWithLeader(assets = 100) {
  const leader = person(flatTraits(50));
  const org = engine.generateFaction({ name: `Join Org ${leader.id}`, type: 'gang', leaderId: leader.id });
  org.assets = assets;
  return { leader, org };
}

function setSavings(entityId, amount) {
  economy.generateIndividualFinances(w, entityId, { savings: amount, income: 0, debt: 0, assets: 0, tick: w.tick });
}

test('proposeJoin: two strangers reach a positive feeling and the applicant really joins with real terms', () => {
  const { org } = orgWithLeader(50);
  const applicant = person(flatTraits(50));
  setSavings(applicant.id, 1000);

  const result = joinNegotiation.proposeJoin(w, {
    entityId: applicant.id, organizationId: org.id, contributionAmount: 200, requestedRole: 'enforcer', tick: 5,
  });

  assert.ok(result.feeling > 0, `expected a positive feeling, got ${result.feeling}`);
  assert.equal(result.accepted, true);
  assert.equal(result.role, 'enforcer');
  assert.equal(result.contributed, 200);
  assert.equal(org.assets, 250);

  const membershipRow = membership.findMembership(w, applicant.id, org.id);
  assert.ok(membershipRow);
  assert.equal(membershipRow.role_in_org, 'enforcer');
});

test('proposeJoin: a real, hostile prior memory sours the ask and it is refused -- no join, no transfer', () => {
  const { leader, org } = orgWithLeader(50);
  const applicant = person(flatTraits(50));
  setSavings(applicant.id, 1000);
  w.memories.push({
    id: `jn-hostile-${applicant.id}`,
    entity_id: leader.id,
    memory_type: 'negative',
    category: 'conflict',
    description: 'caused real trouble for this organization once before',
    importance: 90,
    emotion_level: -90,
    related_entity_ids: [applicant.id],
    tick: w.tick,
    reinforcement_count: 0,
  });

  const result = joinNegotiation.proposeJoin(w, {
    entityId: applicant.id, organizationId: org.id, contributionAmount: 200, tick: 6,
  });

  assert.ok(result.feeling < 0, `expected a negative feeling, got ${result.feeling}`);
  assert.equal(result.accepted, false);
  assert.equal(org.assets, 50, 'a refused proposal must never move real assets');
  assert.equal(membership.findMembership(w, applicant.id, org.id), null);
});

test('proposeJoin: refuses an organization with no real leader', () => {
  const org = engine.generateOrganization({ name: 'Leaderless Join Org', type: 'gang' });
  const applicant = person(flatTraits(50));
  assert.throws(
    () => joinNegotiation.proposeJoin(w, { entityId: applicant.id, organizationId: org.id }),
    /no real leader to negotiate with/,
  );
});

test('proposeJoin: refuses the organization\'s own leader proposing to join themselves', () => {
  const { leader, org } = orgWithLeader(50);
  assert.throws(
    () => joinNegotiation.proposeJoin(w, { entityId: leader.id, organizationId: org.id }),
    /other than yourself/,
  );
});

test('proposeJoin: refuses an entity who is already a real member', () => {
  const { org } = orgWithLeader(50);
  const applicant = person(flatTraits(50));
  membership.joinOrganization(w, { entityId: applicant.id, organizationId: org.id });
  assert.throws(
    () => joinNegotiation.proposeJoin(w, { entityId: applicant.id, organizationId: org.id }),
    /already a real member/,
  );
});

test('proposeJoin: refuses a negative or non-numeric contributionAmount', () => {
  const { org } = orgWithLeader(50);
  const applicant = person(flatTraits(50));
  assert.throws(
    () => joinNegotiation.proposeJoin(w, { entityId: applicant.id, organizationId: org.id, contributionAmount: -5 }),
    /real number of at least 0/,
  );
});

test('proposeJoin: refuses a contribution the applicant cannot really afford', () => {
  const { org } = orgWithLeader(50);
  const applicant = person(flatTraits(50));
  setSavings(applicant.id, 10);
  assert.throws(
    () => joinNegotiation.proposeJoin(w, { entityId: applicant.id, organizationId: org.id, contributionAmount: 200 }),
    /cannot afford/,
  );
});

test('proposeJoin: a zero contribution is a real, honest term -- joining with nothing to give', () => {
  const { org } = orgWithLeader(50);
  const applicant = person(flatTraits(50));

  const result = joinNegotiation.proposeJoin(w, { entityId: applicant.id, organizationId: org.id, tick: 7 });
  assert.equal(result.accepted, true);
  assert.equal(result.contributed, 0);
  assert.equal(org.assets, 50);
  assert.ok(membership.findMembership(w, applicant.id, org.id));
});

test('the real player dispatcher reaches propose-join end to end', () => {
  const { org } = orgWithLeader(50);
  const applicant = person(flatTraits(50));
  setSavings(applicant.id, 1000);
  const player = engine.generatePlayer({ linkedEntityId: applicant.id });

  const out = engine.dispatchAction(player.id, {
    action: 'propose-join', organizationId: org.id, contributionAmount: 100, requestedRole: 'member',
  });
  assert.equal(out.result.accepted, true);
  assert.ok(membership.findMembership(w, applicant.id, org.id));
});
