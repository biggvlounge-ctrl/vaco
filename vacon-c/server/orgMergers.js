// server/orgMergers.js
//
// Task #242 — "groups, tribes, gangs joining each other and
// negotiating the terms from assets to everything business or
// whatever their terms are."
//
// ---------------------------------------------------------------------
// The real gap, checked directly against both existing real
// mechanisms before writing anything
// ---------------------------------------------------------------------
// `meetings.js`'s own `'form alliance'` purpose is real, but it is not
// contested (`PURPOSES['form alliance']` carries no `contested: true`
// the way `'negotiate'` does) — it always "succeeds" as a flat +2
// trust bump between whichever two individuals attend, with no real
// chance of refusal and no structural change to either organization.
// `control.js#coalitionAllies` is real too, but it is a one-shot
// pooling of roster/materiel for a single joint takeover attempt —
// the initiator keeps the prize, nothing merges, and the pooling does
// not outlive that one attempt.
//
// Neither is a real MERGER: two organizations actually combining,
// with real negotiated terms over what each side keeps. This file is
// that merger, composed from real, already-existing mechanisms —
// never a parallel membership or asset system.
//
// ---------------------------------------------------------------------
// The negotiation reuses the exact real shape task #229's
// `negotiateMissionReward` already established
// ---------------------------------------------------------------------
// `meetings.hold(..., purpose: 'negotiate')` + `keys.feelingToward` —
// never `'form alliance'`, specifically because that purpose has no
// real failure branch (checked directly: `PURPOSES['form alliance']`
// carries no `contested` flag at all), and a merger with no real
// chance of refusal would not be a negotiation. The counterpart's own
// real feeling toward the initiator (built from real, already-existing
// `entity_knowledge`-adjacent memory, the same function
// `negotiateMissionReward` already reads) decides whether the terms
// stick.
//
// ---------------------------------------------------------------------
// The terms: a real, numeric split of the counterpart's own real
// assets — never an invented "everything or nothing"
// ---------------------------------------------------------------------
// `counterpartAssetShare` (0..1) is what the counterpart keeps for
// itself; the rest transfers to the initiator. A proposal naming 1.0
// ("you keep everything, just join me") and one naming 0 ("I take it
// all") are both real, honest terms a player can actually offer —
// this file decides nothing about which is fair, only whether the
// counterpart's own real relationship history makes them say yes.
//
// ---------------------------------------------------------------------
// What actually moves on acceptance — composed, not invented
// ---------------------------------------------------------------------
//   members     every real member of the counterpart organization
//               (`membership.membersOf`), including its own former
//               leader, actually leaves and actually joins the
//               initiator — `membership.leaveOrganization`/
//               `joinOrganization`, the real functions every ordinary
//               join/leave already goes through, called once per real
//               person rather than a second bulk-transfer mechanism.
//   assets      a real, numeric split of `organizations.assets` — the
//               real resource already on both rows, never a second
//               ledger.
//   territory   ONLY when BOTH organizations are real factions
//               (`organization.isFaction`) — `territory_blocks
//               .faction_id` can only ever name a real
//               `isFaction: true` organization (`redZone.js`'s own
//               header, task #228), so reassigning a non-faction's
//               blocks, or reassigning TO a non-faction, would create
//               a row that FK's own semantics cannot honestly support.
//
// `organizations.members` is NOT written here — that stored column is
// already a known, documented drift against the real, computed
// `membership.memberCount` (`recruitment.js#describeMemberDrift`'s own
// finding), and writing a second guess at it here would just add a
// third disagreeing number. The counterpart's own `leader_id` is set
// to `null` once its members are gone — the real, already-established
// vocabulary for "no real leader" (`succession.js` clears it the same
// way on death), not a new "dissolved" flag the schema has no column
// for.

'use strict';

const meetings = require('./meetings.js');
const keys = require('./keys.js');
const membership = require('./membership.js');

function proposeMerger(worldState, options = {}) {
  const {
    initiatorOrganizationId, counterpartOrganizationId, entityId,
    counterpartAssetShare = 0, note = null, tick = worldState.tick ?? 0,
  } = options;

  const initiator = (worldState.organizations || []).find((o) => o.id === Number(initiatorOrganizationId));
  if (!initiator) throw new Error(`orgMergers: no real organization ${initiatorOrganizationId}.`);
  const counterpart = (worldState.organizations || []).find((o) => o.id === Number(counterpartOrganizationId));
  if (!counterpart) throw new Error(`orgMergers: no real organization ${counterpartOrganizationId}.`);
  if (initiator.id === counterpart.id) {
    throw new Error('orgMergers: proposeMerger needs two real, distinct organizations.');
  }
  if (initiator.leader_id == null) {
    throw new Error(`orgMergers: organization ${initiator.id} has no real leader to propose this.`);
  }
  if (counterpart.leader_id == null) {
    throw new Error(`orgMergers: organization ${counterpart.id} has no real leader to negotiate with.`);
  }
  const actor = Number(entityId);
  if (actor !== Number(initiator.leader_id)) {
    throw new Error(`orgMergers: entity ${actor} does not really lead organization ${initiator.id}.`);
  }
  const share = Number(counterpartAssetShare);
  if (!Number.isFinite(share) || share < 0 || share > 1) {
    throw new Error('orgMergers: counterpartAssetShare must be a real number between 0 and 1.');
  }

  const counterpartLeaderId = Number(counterpart.leader_id);
  const meeting = meetings.hold(worldState, {
    attendeeIds: [actor, counterpartLeaderId], purpose: 'negotiate', topic: note ?? 'organization merger', calledBy: actor, tick,
  });
  const feeling = keys.feelingToward(worldState, counterpartLeaderId, actor);
  const accepted = feeling !== null && feeling > 0;

  const counterpartAssets = Number(counterpart.assets) || 0;
  if (!accepted) {
    return {
      accepted: false, feeling, meeting,
      initiatorOrganizationId: initiator.id, counterpartOrganizationId: counterpart.id,
      transferredMembers: [], transferredAssets: 0, counterpartKeptAssets: counterpartAssets,
      territoryTransferred: 0,
    };
  }

  const counterpartMembers = membership.membersOf(worldState, counterpart.id);
  const transferredMembers = [];
  for (const member of counterpartMembers) {
    membership.leaveOrganization(worldState, member.id, counterpart.id);
    membership.joinOrganization(worldState, { entityId: member.id, organizationId: initiator.id, tick });
    transferredMembers.push(member.id);
  }
  // The counterpart's own leader may hold no separate membership row
  // (not every generator writes one) — joining/leaving is idempotent,
  // so this never double-transfers them.
  membership.leaveOrganization(worldState, counterpartLeaderId, counterpart.id);
  membership.joinOrganization(worldState, { entityId: counterpartLeaderId, organizationId: initiator.id, tick });
  if (!transferredMembers.includes(counterpartLeaderId)) transferredMembers.push(counterpartLeaderId);
  counterpart.leader_id = null;

  const counterpartKeptAssets = Math.round(counterpartAssets * share * 100) / 100;
  const transferredAssets = Math.round((counterpartAssets - counterpartKeptAssets) * 100) / 100;
  counterpart.assets = counterpartKeptAssets;
  initiator.assets = Math.round(((Number(initiator.assets) || 0) + transferredAssets) * 100) / 100;

  let territoryTransferred = 0;
  if (initiator.isFaction && counterpart.isFaction) {
    for (const block of worldState.territoryBlocks || []) {
      if (block.faction_id === counterpart.id) {
        block.faction_id = initiator.id;
        territoryTransferred += 1;
      }
    }
  }

  return {
    accepted: true, feeling, meeting,
    initiatorOrganizationId: initiator.id, counterpartOrganizationId: counterpart.id,
    transferredMembers, transferredAssets, counterpartKeptAssets, territoryTransferred,
  };
}

module.exports = { proposeMerger };
