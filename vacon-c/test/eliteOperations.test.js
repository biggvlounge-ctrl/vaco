// server/eliteOperations.js -- task #192: "discovery of elite secret
// meetings/bunkers + elite NPCs running their own internal missions."
// See that file's own header: every mechanism this composes
// (meetings.hold, leadership.directMission, bunkerPrep.
// bunkerProfileFor, espionage.sendSpy) already existed and needed no
// change -- this file is only the autonomous/elite-scoped caller.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const property = require('../server/property.js');
const membership = require('../server/membership.js');
const produce = require('../server/produce.js');
const inventory = require('../server/inventory.js');
const worldStore = require('../server/worldStore.js');
const eliteOperations = require('../server/eliteOperations.js');

const w = engine.WorldState;

function resident() {
  return engine.generateNPC();
}

function stockpiledBunker(organizationId, occupantId) {
  produce.registerItems(w);
  const prop = property.generateProperty(w, {
    type: 'residential', value: 100, locked: true, operatingOrganizationId: organizationId,
    occupants: [occupantId],
  });
  inventory.give(w, { entityId: occupantId, itemName: 'canned_food', quantity: 5 });
  return prop;
}

function eliteOrg(type, leaderId) {
  return engine.generateOrganization({ name: `Elite ${type} ${w.nextEntityId}`, type, leaderId });
}

function joinOrg(entityId, organizationId) {
  membership.joinOrganization(w, { entityId, organizationId });
}

test('isEliteOrganization / eliteOrganizationsOf: government and corporation only, not business', () => {
  const leader = resident();
  const gov = eliteOrg('government', leader.id);
  const corp = eliteOrg('corporation', leader.id);
  const biz = engine.generateOrganization({ name: 'Ordinary Biz', type: 'business', leaderId: leader.id });

  assert.equal(eliteOperations.isEliteOrganization(w, gov.id), true);
  assert.equal(eliteOperations.isEliteOrganization(w, corp.id), true);
  assert.equal(eliteOperations.isEliteOrganization(w, biz.id), false);

  const all = eliteOperations.eliteOrganizationsOf(w).map((o) => o.id);
  assert.ok(all.includes(gov.id));
  assert.ok(all.includes(corp.id));
  assert.ok(!all.includes(biz.id));
});

test('isEliteMember: true for the real leader and a real member, false for an outsider', () => {
  const leader = resident();
  const member = resident();
  const outsider = resident();
  const corp = eliteOrg('corporation', leader.id);
  joinOrg(member.id, corp.id);

  assert.equal(eliteOperations.isEliteMember(w, leader.id), true);
  assert.equal(eliteOperations.isEliteMember(w, member.id), true);
  assert.equal(eliteOperations.isEliteMember(w, outsider.id), false);
});

// ---------------------------------------------------------------------------
// Task #207 — "every nationality/religion/ethnicity represented among the
// real elite class." eliteMembersOf is the real population that reporting
// is measured over.
// ---------------------------------------------------------------------------

test('eliteMembersOf includes the real leader and a real member of every real elite organization, never an outsider', () => {
  const leader = resident();
  const member = resident();
  const outsider = resident();
  const corp = eliteOrg('corporation', leader.id);
  joinOrg(member.id, corp.id);

  const ids = eliteOperations.eliteMembersOf(w).map((n) => n.id);
  assert.ok(ids.includes(leader.id));
  assert.ok(ids.includes(member.id));
  assert.ok(!ids.includes(outsider.id));
});

test('eliteMembersOf never lists the same real person twice when they lead one org and belong to another', () => {
  const both = resident();
  const corpA = eliteOrg('corporation', both.id);
  const corpB = eliteOrg('government', resident().id);
  joinOrg(both.id, corpB.id);

  const ids = eliteOperations.eliteMembersOf(w).map((n) => n.id);
  assert.equal(ids.filter((id) => id === both.id).length, 1,
    'leading one real elite org and belonging to another counted the same person twice');
  void corpA;
});

test('secretBunkerOf: null with no property, null when unlocked, null when locked but unstocked, real once both hold', () => {
  const leader = resident();
  const occupant = resident();
  const corp = eliteOrg('corporation', leader.id);
  assert.equal(eliteOperations.secretBunkerOf(w, corp.id), null, 'no real property at all');

  const unlocked = property.generateProperty(w, {
    type: 'residential', value: 100, locked: false, operatingOrganizationId: corp.id, occupants: [occupant.id],
  });
  produce.registerItems(w);
  inventory.give(w, { entityId: occupant.id, itemName: 'canned_food', quantity: 5 });
  assert.equal(eliteOperations.secretBunkerOf(w, corp.id), null, 'unlocked is not a real bunker, however stocked');

  const anotherCorp = eliteOrg('corporation', resident().id);
  const lockedEmpty = property.generateProperty(w, {
    type: 'residential', value: 100, locked: true, operatingOrganizationId: anotherCorp.id,
  });
  assert.equal(eliteOperations.secretBunkerOf(w, anotherCorp.id), null, 'locked but genuinely unstocked is not a real bunker');
  void lockedEmpty;

  const thirdCorp = eliteOrg('corporation', resident().id);
  const thirdOccupant = resident();
  const bunker = stockpiledBunker(thirdCorp.id, thirdOccupant.id);
  assert.equal(eliteOperations.secretBunkerOf(w, thirdCorp.id)?.id, bunker.id);
});

test('holdSecretMeeting: throws for an organization that is not a real elite organization', () => {
  const leader = resident();
  const biz = engine.generateOrganization({ name: 'Not Elite', type: 'business', leaderId: leader.id });
  assert.throws(
    () => eliteOperations.holdSecretMeeting(w, { organizationId: biz.id, attendeeEntityIds: [] }),
    /not a real government or corporation/,
  );
});

test('holdSecretMeeting: throws with no real, secured bunker', () => {
  const leader = resident();
  const corp = eliteOrg('corporation', leader.id);
  const member = resident();
  joinOrg(member.id, corp.id);
  assert.throws(
    () => eliteOperations.holdSecretMeeting(w, { organizationId: corp.id, attendeeEntityIds: [member.id] }),
    /no real, secured bunker to meet in/,
  );
});

test('holdSecretMeeting: refuses an attendee who is not a real member of this organization', () => {
  const leader = resident();
  const occupant = resident();
  const corp = eliteOrg('corporation', leader.id);
  stockpiledBunker(corp.id, occupant.id);
  const outsider = resident();

  assert.throws(
    () => eliteOperations.holdSecretMeeting(w, { organizationId: corp.id, attendeeEntityIds: [outsider.id] }),
    /is not a real member of organization/,
  );
});

test('holdSecretMeeting: a real meeting among real members, at the real bunker, recorded for later discovery', () => {
  const leader = resident();
  const occupant = resident();
  const corp = eliteOrg('corporation', leader.id);
  const bunker = stockpiledBunker(corp.id, occupant.id);
  const memberA = resident();
  const memberB = resident();
  joinOrg(memberA.id, corp.id);
  joinOrg(memberB.id, corp.id);

  const before = (w.secretMeetings || []).length;
  const result = eliteOperations.holdSecretMeeting(w, {
    organizationId: corp.id, attendeeEntityIds: [memberA.id, memberB.id], tick: w.tick,
  });

  assert.equal(result.organizationId, corp.id);
  assert.equal(result.propertyId, bunker.id);
  assert.ok(result.attendees.includes(leader.id));
  assert.ok(result.attendees.includes(memberA.id));
  assert.ok(result.attendees.includes(memberB.id));
  assert.equal((w.secretMeetings || []).length, before + 1);
  const record = w.secretMeetings[w.secretMeetings.length - 1];
  assert.equal(record.organizationId, corp.id);
  assert.equal(record.propertyId, bunker.id);
});

test('assignInternalMission: throws with no real, secured bunker', () => {
  const leader = resident();
  const corp = eliteOrg('corporation', leader.id);
  const member = resident();
  joinOrg(member.id, corp.id);
  assert.throws(
    () => eliteOperations.assignInternalMission(w, { organizationId: corp.id, subordinateEntityId: member.id }),
    /no real, secured bunker to anchor this mission at/,
  );
});

test('assignInternalMission: a direct reuse of leadership.directMission, anchored at the real bunker', () => {
  const leader = resident();
  const occupant = resident();
  const corp = eliteOrg('corporation', leader.id);
  const bunker = stockpiledBunker(corp.id, occupant.id);
  const member = resident();
  joinOrg(member.id, corp.id);
  // Pinned to full loyalty so compliance is guaranteed and this test
  // is deterministic -- the same real pattern `leadership.test.js`'s
  // own compliance tests already use.
  worldStore.getOrCreateRelationship(w, leader.id, member.id, 'social').loyalty = 100;

  const result = eliteOperations.assignInternalMission(w, {
    organizationId: corp.id, subordinateEntityId: member.id, objective: 'internal business', tick: w.tick,
  });

  assert.equal(result.complied, true);
  assert.equal(result.mission.location_property_id, bunker.id);
  assert.equal(result.mission.issuing_organization_id, corp.id);
  assert.equal(result.mission.issued_by_entity_id, leader.id);
  assert.equal(result.mission.assigned_entity_id, member.id);
});

test('runEliteOperations: never acts on an organization with no real, secured bunker, regardless of the seeded draw', () => {
  const leader = resident();
  const corp = eliteOrg('corporation', leader.id);
  const member = resident();
  joinOrg(member.id, corp.id);

  for (let tick = 0; tick < 50; tick += 1) {
    const result = eliteOperations.runEliteOperations(w, { tick });
    assert.ok(!result.meetingsHeld.some((m) => m.organizationId === corp.id));
    assert.ok(!result.missionsAssigned.some((m) => m.issuing_organization_id === corp.id));
  }
});

test('runEliteOperations: a real elite organization with a real bunker and real members eventually holds a meeting or runs a mission', () => {
  const leader = resident();
  const occupant = resident();
  const corp = eliteOrg('corporation', leader.id);
  stockpiledBunker(corp.id, occupant.id);
  const memberA = resident();
  const memberB = resident();
  joinOrg(memberA.id, corp.id);
  joinOrg(memberB.id, corp.id);

  let sawMeeting = false;
  let sawMission = false;
  for (let tick = 0; tick < 400 && !(sawMeeting && sawMission); tick += 1) {
    const result = eliteOperations.runEliteOperations(w, { tick });
    if (result.meetingsHeld.some((m) => m.organizationId === corp.id)) sawMeeting = true;
    if (result.missionsAssigned.some((m) => m.issuing_organization_id === corp.id)) sawMission = true;
  }
  assert.ok(sawMeeting, 'a real secret meeting happened over 400 real ticks');
  assert.ok(sawMission, 'a real internal mission was assigned over 400 real ticks');
});

test('discoverSecretActivity: throws for a target that is not a real elite organization', () => {
  const sponsor = resident();
  const sponsorOrg = engine.generateOrganization({ name: 'Sponsor Org', type: 'business', leaderId: sponsor.id });
  const spy = resident();
  joinOrg(spy.id, sponsorOrg.id);
  const notElite = engine.generateOrganization({ name: 'Not Elite Target', type: 'business', leaderId: resident().id });

  assert.throws(
    () => eliteOperations.discoverSecretActivity(w, {
      targetOrganizationId: notElite.id, sponsorEntityId: sponsor.id,
      organizationId: sponsorOrg.id, spyEntityId: spy.id, targetCommunityId: 1,
    }),
    /not a real government or corporation/,
  );
});

test('discoverSecretActivity: composes espionage.sendSpy directly, and reveals recent real secret activity once not detected', () => {
  const leader = resident();
  const occupant = resident();
  const corp = eliteOrg('corporation', leader.id);
  const bunker = stockpiledBunker(corp.id, occupant.id);
  const member = resident();
  joinOrg(member.id, corp.id);
  eliteOperations.holdSecretMeeting(w, { organizationId: corp.id, attendeeEntityIds: [member.id], tick: w.tick });

  const community = { id: (w.communities?.length || 0) + 1000, city_id: 1 };
  w.communities = w.communities || [];
  w.communities.push(community);
  bunker.community_id = community.id;

  const sponsor = resident();
  const sponsorOrg = engine.generateOrganization({ name: 'Discovery Sponsor Org', type: 'business', leaderId: sponsor.id });
  const spy = resident();
  joinOrg(spy.id, sponsorOrg.id);
  // Pinned to full loyalty so the spy always complies, isolating the
  // one real variable this test is actually about: detection.
  worldStore.getOrCreateRelationship(w, sponsor.id, spy.id, 'social').loyalty = 100;

  // Run the real call enough times to land a real, undetected roll --
  // the same "search for a representative draw" shape this engine's
  // own seeded mechanics are tested with elsewhere, never a stubbed
  // draw.
  let foundUndetected = false;
  for (let tick = 0; tick < 200 && !foundUndetected; tick += 1) {
    const result = eliteOperations.discoverSecretActivity(w, {
      targetOrganizationId: corp.id, sponsorEntityId: sponsor.id,
      organizationId: sponsorOrg.id, spyEntityId: spy.id, tick,
    });
    assert.equal(result.complied, true, 'full loyalty must always comply');
    assert.equal(result.report.communityId, community.id);
    if (!result.detected) {
      foundUndetected = true;
      assert.ok(result.report.secretActivity, 'the real secret activity field was added to the real spy report');
      assert.equal(result.report.secretActivity.recentMeeting.organizationId, corp.id);
    }
  }
  assert.ok(foundUndetected, 'at least one of 200 real spy attempts went undetected');
});

// ---------------------------------------------------------------------
// The real dispatcher -- POST /api/players/:id/action
// ---------------------------------------------------------------------

test('hold-secret-meeting reaches eliteOperations.js#holdSecretMeeting through the real dispatcher, leader-only', () => {
  const leader = resident();
  const occupant = resident();
  const corp = eliteOrg('corporation', leader.id);
  const bunker = stockpiledBunker(corp.id, occupant.id);
  const member = resident();
  joinOrg(member.id, corp.id);
  const player = engine.generatePlayer({ linkedEntityId: leader.id });
  engine.promoteToLeader(player.id);

  const out = engine.dispatchAction(player.id, {
    action: 'hold-secret-meeting', organizationId: corp.id, attendeeEntityIds: [member.id],
  });
  assert.equal(out.result.propertyId, bunker.id);
});

test('hold-secret-meeting is refused through the real dispatcher for an entity who does not lead the organization', () => {
  const leader = resident();
  const occupant = resident();
  const corp = eliteOrg('corporation', leader.id);
  stockpiledBunker(corp.id, occupant.id);
  const member = resident();
  joinOrg(member.id, corp.id);

  const impostor = resident();
  engine.generateOrganization({ name: 'Impostor Biz', type: 'business', leaderId: impostor.id });
  const impostorPlayer = engine.generatePlayer({ linkedEntityId: impostor.id });
  engine.promoteToLeader(impostorPlayer.id);

  assert.throws(() => engine.dispatchAction(impostorPlayer.id, {
    action: 'hold-secret-meeting', organizationId: corp.id, attendeeEntityIds: [member.id],
  }), /does not lead organization/);
});

test('assign-internal-mission reaches eliteOperations.js#assignInternalMission through the real dispatcher', () => {
  const leader = resident();
  const occupant = resident();
  const corp = eliteOrg('corporation', leader.id);
  const bunker = stockpiledBunker(corp.id, occupant.id);
  const member = resident();
  joinOrg(member.id, corp.id);
  worldStore.getOrCreateRelationship(w, leader.id, member.id, 'social').loyalty = 100;
  const player = engine.generatePlayer({ linkedEntityId: leader.id });
  engine.promoteToLeader(player.id);

  const out = engine.dispatchAction(player.id, {
    action: 'assign-internal-mission', organizationId: corp.id, subordinateEntityId: member.id,
  });
  assert.equal(out.result.mission.location_property_id, bunker.id);
});

test('discover-secret-activity reaches eliteOperations.js#discoverSecretActivity through the real dispatcher', () => {
  const leader = resident();
  const occupant = resident();
  const corp = eliteOrg('corporation', leader.id);
  stockpiledBunker(corp.id, occupant.id);

  const community = { id: (w.communities?.length || 0) + 2000, city_id: 1 };
  w.communities = w.communities || [];
  w.communities.push(community);

  const sponsor = resident();
  const sponsorOrg = engine.generateOrganization({ name: 'Dispatched Sponsor Org', type: 'business', leaderId: sponsor.id });
  const spy = resident();
  joinOrg(spy.id, sponsorOrg.id);
  worldStore.getOrCreateRelationship(w, sponsor.id, spy.id, 'social').loyalty = 100;
  const sponsorPlayer = engine.generatePlayer({ linkedEntityId: sponsor.id });

  const out = engine.dispatchAction(sponsorPlayer.id, {
    action: 'discover-secret-activity', targetOrganizationId: corp.id,
    spyEntityId: spy.id, organizationId: sponsorOrg.id, targetCommunityId: community.id,
  });
  assert.equal(out.result.complied, true, 'full loyalty must always comply');
  assert.equal(out.result.report.communityId, community.id);
});
