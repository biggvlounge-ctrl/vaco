// server/eliteOperations.js
//
// Closes task #192: "discovery of elite secret meetings/bunkers +
// elite NPCs running their own internal missions."
//
// ---------------------------------------------------------------------
// Checked directly first: every real mechanism this needs already
// exists, and had simply never been called autonomously, for an
// elite organization specifically
// ---------------------------------------------------------------------
// `meetings.js`'s own header names the exact gap this closes, in so
// many words: "a meeting is called — by a player through actions.js,
// or by `control.noteRecruitment`'s successor when NPC tribes get
// their own agency. Until something calls it for an NPC, this is a
// player verb." `leadership.js#directMission` is even more directly
// reusable — its own real authority check is "does `leaderEntityId`
// lead `organizationId`," never "is the caller a player," so it is
// already callable autonomously exactly as written. Neither file
// needed a single line changed; this file is the autonomous caller
// both were waiting for, scoped to the one class of organization the
// request names.
//
// ---------------------------------------------------------------------
// "Elite" — the identical real classification task #191's own
// `wiretapping.js` already established, reused rather than reinvented
// ---------------------------------------------------------------------
// `organizations.type === 'government'` or `'corporation'` is the
// real, schema-level distinction every other elite-scoped file in
// this registry (`eliteCorporations.js`, `politicalElites.js`,
// `wiretapping.js`) already keys on. No new vocabulary.
//
// ---------------------------------------------------------------------
// "Bunkers" — `bunkerPrep.js`'s own real measure, never a second
// "is this a bunker" flag
// ---------------------------------------------------------------------
// A secret meeting or an internal mission needs a real, secured site
// to anchor at. `secretBunkerOf` asks exactly the two real facts
// `bunkerPrep.bunkerProfileFor` already measures about a property an
// elite organization actually operates: is it locked
// (`property.locked`, task #100), and do its own real occupants
// actually hold real survival-category goods (`stockpileQuantity`,
// task #181)? A property that fails either is not a bunker, no
// matter who operates it — the same honest "report it, do not invent
// a cutoff" discipline `bunkerProfileFor` itself already holds.
//
// ---------------------------------------------------------------------
// "Secret meetings" — `meetings.hold` directly, with exactly one new
// real record so a later discovery check has something real to find
// ---------------------------------------------------------------------
// `meetings.js` itself models no location at all ("Not a table...
// a meeting leaves exactly the traces a meeting leaves"), which is
// the right scope for an ordinary sit-down and the wrong one for a
// meeting the request specifically calls SECRET and ties to a real
// bunker. `holdSecretMeeting` is the one new real record this file
// adds — `worldState.secretMeetings`, `{organizationId, propertyId,
// attendeeEntityIds, tick}` — never a second trust/relationship
// mechanic layered on top of what `meetings.hold` already returns.
//
// ---------------------------------------------------------------------
// "Elite NPCs running their own internal missions" — a direct,
// zero-new-mechanism reuse of `leadership.directMission`
// ---------------------------------------------------------------------
// `assignInternalMission` composes it exactly as any other real
// caller would: the organization's own real leader directs one of
// its own real OTHER members, anchored at the organization's own real
// bunker (`locationId`) rather than an invented site. The real
// compliance draw, the real influence growth/decay on both outcomes,
// and the real mission state machine are all `leadership.
// directMission`'s own, untouched.
//
// ---------------------------------------------------------------------
// Discovery — the identical real spy mechanism this engine already
// has for learning what ANY organization is up to, never a second,
// parallel intel system
// ---------------------------------------------------------------------
// `espionage.sendSpy`'s own `deep_infiltration` stance already
// produces a real `report.targetOrganization` when the spy is not
// detected. `discoverSecretActivity` is a thin wrapper around that
// exact call, adding one real field to that same report — the most
// recent real secret meeting and internal mission this organization
// has actually run — rather than a competing detection formula.
//
// ---------------------------------------------------------------------
// Autonomous, but still not a twelfth tick phase
// ---------------------------------------------------------------------
// `runEliteOperations` is the same cross-cutting shape
// `recruitment.runChaosRecruitment`/`youthPrograms.js` already hold
// inside the locked Security phase (standing rule: the pipeline is
// locked at eleven) — a function `advanceTick` calls, never a new
// phase.

'use strict';

const meetings = require('./meetings.js');
const leadership = require('./leadership.js');
const membership = require('./membership.js');
const bunkerPrep = require('./bunkerPrep.js');
const espionage = require('./espionage.js');
const { seededDraw } = require('./seeded.js');

const ELITE_ORG_TYPES = ['government', 'corporation'];

function isEliteOrganization(worldState, organizationId) {
  const org = (worldState.organizations || []).find((o) => o.id === organizationId);
  return Boolean(org && ELITE_ORG_TYPES.includes(org.type));
}

function eliteOrganizationsOf(worldState) {
  return (worldState.organizations || []).filter((o) => ELITE_ORG_TYPES.includes(o.type));
}

function isEliteMember(worldState, entityId) {
  return eliteOrganizationsOf(worldState).some(
    (o) => o.leader_id === entityId || membership.findMembership(worldState, entityId, o.id),
  );
}

// Task #207: "every nationality/religion/ethnicity represented among
// the real elite class." The real, living residents who hold `elite`
// status by this file's own definition — the exact population a real
// demographic composition (`demographics.compositionOf`) is measured
// over. Every real distinct leader AND member of every real government
// or corporation, deduplicated (a leader who is also a listed member
// counts once), and filtered to the living — the identical "the dead
// hold no membership" posture `membership.releaseDeceased` already
// enforces elsewhere, applied here because this file reads
// `entityOrganizationMemberships` directly rather than through that
// module's own already-filtered helpers.
function eliteMembersOf(worldState) {
  const ids = new Set();
  for (const organization of eliteOrganizationsOf(worldState)) {
    if (organization.leader_id != null) ids.add(organization.leader_id);
    for (const m of worldState.entityOrganizationMemberships || []) {
      if (m.organization_id === organization.id) ids.add(m.entity_id);
    }
  }
  return (worldState.npcs || []).filter((n) => ids.has(n.id));
}

function requireEliteOrganization(worldState, organizationId) {
  const org = (worldState.organizations || []).find((o) => o.id === Number(organizationId));
  if (!org || !ELITE_ORG_TYPES.includes(org.type)) {
    throw new Error(`eliteOperations: ${organizationId} is not a real government or corporation.`);
  }
  return org;
}

// The real bunker, or `null` — see this file's own header for why
// both checks are `bunkerPrep.js`'s own, never invented here.
function secretBunkerOf(worldState, organizationId) {
  const candidates = (worldState.properties || []).filter(
    (p) => p.operating_organization_id === organizationId && p.locked,
  );
  for (const property of candidates) {
    const profile = bunkerPrep.bunkerProfileFor(worldState, property.id);
    if (profile && profile.stockpileQuantity > 0) return property;
  }
  return null;
}

// A real secret meeting — `meetings.hold` directly, restricted to
// this organization's own real leader/members, anchored at its own
// real, secured bunker.
function holdSecretMeeting(worldState, options = {}) {
  const {
    organizationId, attendeeEntityIds = [], purpose = 'plan', tick = worldState.tick ?? 0,
  } = options;
  const organization = requireEliteOrganization(worldState, organizationId);

  const bunker = secretBunkerOf(worldState, organization.id);
  if (!bunker) {
    throw new Error(`holdSecretMeeting: organization ${organization.id} has no real, secured bunker to meet in.`);
  }

  const allAttendees = [organization.leader_id, ...attendeeEntityIds].filter((id) => id != null);
  for (const entityId of allAttendees) {
    const belongs = entityId === organization.leader_id
      || membership.findMembership(worldState, entityId, organization.id);
    if (!belongs) {
      throw new Error(
        `holdSecretMeeting: entity ${entityId} is not a real member of organization ${organization.id} `
        + '— an outsider cannot attend.',
      );
    }
  }

  const result = meetings.hold(worldState, {
    attendeeIds: allAttendees, purpose, tick, calledBy: organization.leader_id,
  });

  if (!Array.isArray(worldState.secretMeetings)) worldState.secretMeetings = [];
  worldState.secretMeetings.push({
    organizationId: organization.id, propertyId: bunker.id, attendeeEntityIds: result.attendees, tick,
  });

  return { ...result, organizationId: organization.id, propertyId: bunker.id };
}

// "Elite NPCs running their own internal missions" — direct reuse of
// `leadership.directMission`, anchored at the organization's own real
// bunker.
function assignInternalMission(worldState, options = {}) {
  const {
    organizationId, subordinateEntityId, objective = null, reward = null, tick = worldState.tick ?? 0,
  } = options;
  const organization = requireEliteOrganization(worldState, organizationId);
  const bunker = secretBunkerOf(worldState, organization.id);
  if (!bunker) {
    throw new Error(`assignInternalMission: organization ${organization.id} has no real, secured bunker to anchor this mission at.`);
  }
  return leadership.directMission(worldState, organization.leader_id, {
    organizationId: organization.id, subordinateEntityId, objective, reward, locationId: bunker.id, tick,
  });
}

//: Flagged interpretive, the same order of magnitude every other
//: per-tick chance constant in this engine already uses
//: (`recruitment.BASE_RECRUITMENT_RISK`-class figures) — no document
//: gives a real rate for how often an elite organization meets or
//: tasks its own people.
const ELITE_OPERATION_CHANCE = 0.05;

// The real autonomous pass — every real elite organization with a
// real leader, at least one real OTHER member, and a real secured
// bunker gets one real, seeded chance to either hold a real secret
// meeting or direct a real internal mission this tick, never both —
// so one organization cannot run its whole roster through both
// mechanisms in the same pass.
function runEliteOperations(worldState, options = {}) {
  const { tick = worldState.tick ?? 0 } = options;
  const meetingsHeld = [];
  const missionsAssigned = [];

  for (const organization of eliteOrganizationsOf(worldState)) {
    if (organization.leader_id == null) continue;
    const otherMembers = membership.membersOf(worldState, organization.id)
      .filter((n) => n.id !== organization.leader_id)
      .map((n) => n.id);
    if (otherMembers.length === 0) continue;

    const bunker = secretBunkerOf(worldState, organization.id);
    if (!bunker) continue;

    const draw = seededDraw([worldState.seed ?? 'world', 'elite-operations', organization.id, tick]);
    if (draw >= ELITE_OPERATION_CHANCE) continue;

    if (draw < ELITE_OPERATION_CHANCE / 2) {
      const result = assignInternalMission(worldState, {
        organizationId: organization.id,
        subordinateEntityId: otherMembers[0],
        objective: `internal business of organization ${organization.id}`,
        tick,
      });
      if (result.complied) missionsAssigned.push(result.mission);
    } else {
      const attendeeCount = Math.min(otherMembers.length, meetings.MAXIMUM_ATTENDANCE - 1);
      const result = holdSecretMeeting(worldState, {
        organizationId: organization.id,
        attendeeEntityIds: otherMembers.slice(0, attendeeCount),
        tick,
      });
      meetingsHeld.push(result);
    }
  }

  return { meetingsHeld, missionsAssigned };
}

// Discovery — a thin wrapper over `espionage.sendSpy`'s own real
// detection math; see this file's own header for why nothing here
// competes with it.
function discoverSecretActivity(worldState, options = {}) {
  // Deliberately `targetOrganizationId`, never `organizationId` — the
  // real elite org being discovered is a different real entity from
  // the sponsor's own `organizationId`/`familyId` in `spyOptions`
  // below, the same two-sided shape `espionage.sendSpy` itself already
  // takes, never conflated under one name.
  const { targetOrganizationId, ...spyOptions } = options;
  const organization = requireEliteOrganization(worldState, targetOrganizationId);

  let targetCommunityId = spyOptions.targetCommunityId ?? null;
  if (targetCommunityId == null) {
    const bunker = secretBunkerOf(worldState, organization.id);
    targetCommunityId = bunker?.community_id ?? null;
  }
  if (targetCommunityId == null) {
    throw new Error(`discoverSecretActivity: organization ${organization.id} has no real community to send a spy into.`);
  }

  const result = espionage.sendSpy(worldState, spyOptions.sponsorEntityId, {
    ...spyOptions, targetCommunityId, targetOrganizationId: organization.id, stance: 'deep_infiltration',
  });

  if (result.complied && !result.detected) {
    const recentMeeting = (worldState.secretMeetings || [])
      .filter((m) => m.organizationId === organization.id)
      .sort((a, b) => b.tick - a.tick)[0] ?? null;
    const recentMission = (worldState.missions || [])
      .filter((m) => m.issuing_organization_id === organization.id)
      .sort((a, b) => (b.tick_generated ?? 0) - (a.tick_generated ?? 0))[0] ?? null;
    result.report.secretActivity = { recentMeeting, recentMission };
  }

  return result;
}

module.exports = {
  ELITE_ORG_TYPES,
  ELITE_OPERATION_CHANCE,
  isEliteOrganization,
  eliteOrganizationsOf,
  isEliteMember,
  eliteMembersOf,
  secretBunkerOf,
  holdSecretMeeting,
  assignInternalMission,
  runEliteOperations,
  discoverSecretActivity,
};
