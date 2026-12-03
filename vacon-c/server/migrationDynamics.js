// server/migrationDynamics.js
//
// Task #144, the second and third parts: "territorial conflict among
// migrants" and "joining a large migrating group for its leadership."
//
// ---------------------------------------------------------------------
// Checked first: both are already real mechanics, not gaps
// ---------------------------------------------------------------------
// "Territorial conflict" over a neighbourhood is `control.js#SCALES.
// community` -- task #48/#49's own real, probabilistic takeover,
// already reachable by any player through the real, generic
// `attempt-takeover`/`assess-takeover` verbs (`scale: 'community'`).
// "Joining a group for its leadership" is the same real takeover
// mechanic one SCALE over (`SCALES.organization`), reachable the
// identical way (`scale: 'organization'`). Neither needed a new
// takeover system -- `control.attempt` already runs a real family
// (`tribeId`) against a real composition requirement regardless of
// what kind of group it is contesting.
//
// What was genuinely missing on each side, closed here:
//
//   1. **Nothing surfaced WHICH communities are actually contested by
//      migration**, so a player would have to notice it themselves.
//      `contestedByMigrationOf` is a real, computed-never-stored
//      report (standing rule 3) over `migration.movesIn` (who really
//      arrived, and when) and `familyDominance.familyHolderOf`/
//      `dominantFamilyOf` (who really holds the ground already) --
//      three already-real reads, joined, never a fourth "tension"
//      field invented and stored.
//   2. **Nothing surfaced WHICH organizations are real, large,
//      currently-migrating groups worth joining.** `largeMigratingGroups`
//      is `nomadic.isNomadicOrganization` (real: the leader is on a
//      real active journey or at a real active camp) filtered by
//      `membership.memberCount`, the identical real roster count
//      `membership.organizationPresence` already uses elsewhere.
//   3. **There was no way to actually join one at all.** `grep -rn
//      "joinOrganization" server/engine.js` returned nothing before
//      this round -- `membership.joinOrganization` (real, free, no
//      consent gate of its own, same posture `economy.hireEntity`
//      already carries per the two-hundred-and-twenty-ninth standing
//      rule) had never been wired to a player verb. `server/engine.js`
//      and `server/actions.js` close that, generically -- joining any
//      real organization, not only a migrating one, because the
//      underlying function draws no such distinction and this file's
//      own house rule is never to invert a looser real gate into a
//      narrower invented one.

'use strict';

const migration = require('./migration.js');
const nomadic = require('./nomadic.js');
const membership = require('./membership.js');
const familyDominance = require('./familyDominance.js');
const characterCreation = require('./characterCreation.js');

//: Flagged interpretive. No document sizes "large" for a migrating
//: group. Five is the same order of magnitude `control.
//: SPECIALISTS_REQUIRED`-style thresholds in this registry already
//: use for "enough people that joining means something," never a
//: single person's own one-man band.
const LARGE_GROUP_MIN_MEMBERS = 5;

// Which communities migration has actually made contested, over the
// identical real window `migration.netRatePer1k` already measures a
// rate against -- never a second, disagreeing window.
function contestedByMigrationOf(worldState, communityId, options = {}) {
  const { tick = worldState.tick ?? 0, windowTicks = migration.RATE_WINDOW_TICKS } = options;

  const arrivals = migration.movesIn(worldState, communityId, { sinceTick: tick - windowTicks })
    .filter((row) => row.to_location_id === communityId);

  const byFamily = new Map();
  for (const row of arrivals) {
    const familyId = characterCreation.familyIdFor(worldState, row.entity_id);
    if (familyId == null) continue;
    if (!byFamily.has(familyId)) byFamily.set(familyId, []);
    byFamily.get(familyId).push(row.entity_id);
  }

  const arrivedFamilyIds = [...byFamily.keys()];
  const holderFamilyId = familyDominance.familyHolderOf(worldState, communityId);

  // Contested if real migration brought in more than one real family,
  // or brought in a family that is not the one already really holding
  // this ground — the real setup `control.attempt('community', ...)`
  // already resolves; this only reports that the setup exists.
  const contested = arrivedFamilyIds.length > 1
    || (holderFamilyId != null && arrivedFamilyIds.some((id) => id !== holderFamilyId));

  return {
    communityId,
    recentArrivalFamilyIds: arrivedFamilyIds,
    recentArrivalsByFamily: Object.fromEntries(byFamily),
    holderFamilyId,
    contested,
  };
}

// Real, currently-nomadic organizations with a real roster worth
// joining — the discovery step `trainingAdvisor.recommendTrainingPartner`
// and every other "AI advisor" in this registry already take, pointed
// at the real `join-organization`/`attempt-takeover` verbs rather than
// a new mechanic of its own.
function largeMigratingGroups(worldState, options = {}) {
  const { minMembers = LARGE_GROUP_MIN_MEMBERS } = options;

  return (worldState.organizations || [])
    .filter((org) => nomadic.isNomadicOrganization(worldState, org.id))
    .map((org) => ({
      organizationId: org.id,
      name: org.name ?? null,
      leaderId: org.leader_id,
      memberCount: membership.memberCount(worldState, org.id),
    }))
    .filter((group) => group.memberCount >= minMembers)
    .sort((a, b) => b.memberCount - a.memberCount);
}

module.exports = {
  LARGE_GROUP_MIN_MEMBERS,
  contestedByMigrationOf,
  largeMigratingGroups,
};
