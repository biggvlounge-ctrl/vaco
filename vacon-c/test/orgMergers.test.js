// server/orgMergers.js -- task #242's real org/tribe/gang merger,
// negotiated through the identical real machinery task #229's
// negotiateMissionReward already established. Read that file's own
// header first, especially why 'negotiate' is used rather than 'form
// alliance'.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const orgMergers = require('../server/orgMergers.js');
const membership = require('../server/membership.js');

const w = engine.WorldState;

function flatTraits(value) {
  return () => value;
}

function person(traitValueFor) {
  return engine.generateNPC({ traitValueFor });
}

function gangWithLeaderAndMember(assets = 100) {
  const leader = person(flatTraits(50));
  const org = engine.generateFaction({ name: `Merger Gang ${leader.id}`, type: 'gang', leaderId: leader.id });
  org.assets = assets;
  const member = person(flatTraits(50));
  membership.joinOrganization(w, { entityId: member.id, organizationId: org.id });
  return { leader, org, member };
}

test('proposeMerger: two strangers reach a positive feeling and real members/assets transfer', () => {
  const { leader: initiatorLeader, org: initiator } = gangWithLeaderAndMember(50);
  const { leader: counterpartLeader, org: counterpart, member: counterpartMember } = gangWithLeaderAndMember(200);

  const result = orgMergers.proposeMerger(w, {
    initiatorOrganizationId: initiator.id, counterpartOrganizationId: counterpart.id,
    entityId: initiatorLeader.id, counterpartAssetShare: 0.25, tick: 5,
  });

  assert.ok(result.feeling > 0, `expected a positive feeling, got ${result.feeling}`);
  assert.equal(result.accepted, true);
  assert.ok(result.transferredMembers.includes(counterpartMember.id));
  assert.ok(result.transferredMembers.includes(counterpartLeader.id));
  assert.equal(result.counterpartKeptAssets, 50);
  assert.equal(result.transferredAssets, 150);
  assert.equal(counterpart.assets, 50);
  assert.equal(initiator.assets, 200);
  assert.equal(counterpart.leader_id, null);

  // The real membership rows actually moved -- never a second,
  // invented transfer ledger.
  assert.ok(membership.membersOf(w, initiator.id).some((m) => m.id === counterpartMember.id));
  assert.ok(membership.membersOf(w, initiator.id).some((m) => m.id === counterpartLeader.id));
  assert.equal(membership.membersOf(w, counterpart.id).length, 0);
});

test('proposeMerger: a real, hostile prior memory sours the ask and it is refused, leaving everything unchanged', () => {
  const { leader: initiatorLeader, org: initiator } = gangWithLeaderAndMember(50);
  const { leader: counterpartLeader, org: counterpart, member: counterpartMember } = gangWithLeaderAndMember(200);
  w.memories.push({
    id: `om-hostile-${initiatorLeader.id}`,
    entity_id: counterpartLeader.id,
    memory_type: 'negative',
    category: 'conflict',
    description: 'tried to muscle in on their territory once before',
    importance: 90,
    emotion_level: -90,
    related_entity_ids: [initiatorLeader.id],
    tick: w.tick,
    reinforcement_count: 0,
  });

  const result = orgMergers.proposeMerger(w, {
    initiatorOrganizationId: initiator.id, counterpartOrganizationId: counterpart.id,
    entityId: initiatorLeader.id, counterpartAssetShare: 0, tick: 6,
  });

  assert.ok(result.feeling < 0, `expected a negative feeling, got ${result.feeling}`);
  assert.equal(result.accepted, false);
  assert.equal(counterpart.assets, 200, 'a refused merger must never move real assets');
  assert.equal(counterpart.leader_id, counterpartLeader.id, 'a refused merger must never clear the real leader');
  assert.ok(membership.membersOf(w, counterpart.id).some((m) => m.id === counterpartMember.id));
});

test('proposeMerger: refuses two organizations that are the same real organization', () => {
  const { leader, org } = gangWithLeaderAndMember(50);
  assert.throws(
    () => orgMergers.proposeMerger(w, { initiatorOrganizationId: org.id, counterpartOrganizationId: org.id, entityId: leader.id }),
    /two real, distinct organizations/,
  );
});

test('proposeMerger: refuses an actor who does not really lead the initiating organization', () => {
  const { org: initiator } = gangWithLeaderAndMember(50);
  const { org: counterpart } = gangWithLeaderAndMember(50);
  const stranger = person(flatTraits(50));
  assert.throws(
    () => orgMergers.proposeMerger(w, { initiatorOrganizationId: initiator.id, counterpartOrganizationId: counterpart.id, entityId: stranger.id }),
    /does not really lead/,
  );
});

test('proposeMerger: refuses a counterpart organization with no real leader', () => {
  const { leader, org: initiator } = gangWithLeaderAndMember(50);
  const counterpart = engine.generateOrganization({ name: 'Leaderless Org', type: 'gang' });
  assert.throws(
    () => orgMergers.proposeMerger(w, { initiatorOrganizationId: initiator.id, counterpartOrganizationId: counterpart.id, entityId: leader.id }),
    /no real leader to negotiate with/,
  );
});

test('proposeMerger: refuses a counterpartAssetShare outside the real 0..1 range', () => {
  const { leader, org: initiator } = gangWithLeaderAndMember(50);
  const { org: counterpart } = gangWithLeaderAndMember(50);
  assert.throws(
    () => orgMergers.proposeMerger(w, {
      initiatorOrganizationId: initiator.id, counterpartOrganizationId: counterpart.id, entityId: leader.id, counterpartAssetShare: 1.5,
    }),
    /real number between 0 and 1/,
  );
});

test('proposeMerger: territory transfers only when both organizations are real factions', () => {
  const { leader: initiatorLeader, org: initiator } = gangWithLeaderAndMember(50);
  const { org: counterpart } = gangWithLeaderAndMember(50);
  w.territoryBlocks.push({ id: w.territoryBlocks.length + 1, faction_id: counterpart.id, city_id: 1, community_id: 1, status: 'controlled' });

  const result = orgMergers.proposeMerger(w, {
    initiatorOrganizationId: initiator.id, counterpartOrganizationId: counterpart.id, entityId: initiatorLeader.id, tick: 7,
  });
  assert.equal(result.territoryTransferred, 1);
  assert.ok(w.territoryBlocks.some((b) => b.faction_id === initiator.id));
});

test('proposeMerger: never transfers territory into a non-faction initiator', () => {
  const { leader: initiatorLeader, org: initiator } = gangWithLeaderAndMember(50);
  initiator.isFaction = false;
  const { org: counterpart } = gangWithLeaderAndMember(50);
  const blockId = w.territoryBlocks.length + 1;
  w.territoryBlocks.push({ id: blockId, faction_id: counterpart.id, city_id: 1, community_id: 1, status: 'controlled' });

  const result = orgMergers.proposeMerger(w, {
    initiatorOrganizationId: initiator.id, counterpartOrganizationId: counterpart.id, entityId: initiatorLeader.id, tick: 8,
  });
  assert.equal(result.territoryTransferred, 0);
  assert.ok(w.territoryBlocks.some((b) => b.id === blockId && b.faction_id === counterpart.id));
});

test('the real player dispatcher reaches propose-org-merger end to end', () => {
  const { leader: initiatorLeader, org: initiator } = gangWithLeaderAndMember(50);
  const { org: counterpart, member: counterpartMember } = gangWithLeaderAndMember(100);
  const player = engine.generatePlayer({ linkedEntityId: initiatorLeader.id });

  const out = engine.dispatchAction(player.id, {
    action: 'propose-org-merger', initiatorOrganizationId: initiator.id, counterpartOrganizationId: counterpart.id, counterpartAssetShare: 0,
  });
  assert.equal(out.result.accepted, true);
  assert.ok(membership.membersOf(w, initiator.id).some((m) => m.id === counterpartMember.id));
});
