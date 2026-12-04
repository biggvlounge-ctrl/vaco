// server/membership.js
//
// Who belongs to which organization — the join table that was in the
// schema from the start and had no code.
//
// **What this unlocks, and why it is worth its own file.**
// `entity_organization_memberships` has been in
// `VACANCY_POSTGRESQL_SCHEMA.sql` since the first version, and
// `server/urbanSystems.js` listed it as `schemaOnly` — the label for a
// table the engine names as evidence and never touches. It is the
// missing link behind two whole §9 statistic blocks:
//
//   **GANG** — `territory_blocks.faction_id` says which faction holds
//   a block, so faction CONTROL of an area is real. Gang MEMBERSHIP
//   per area was not derivable at all, because nothing connected a
//   resident to a faction. `areaStats.UNAVAILABLE.gangMembership` said
//   exactly that. A membership row plus a resident's community is the
//   whole answer.
//
//   **ORGANIZATION** — §9 asks for "organization presence, leadership,
//   members, influence, territory" per area. Leadership, influence and
//   territory were readable from `organizations` and
//   `territory_blocks`; presence and members were not, because an
//   organization has no location and its people had no way to be
//   counted in one.
//
// ---------------------------------------------------------------------
// `organizations.members` is a stored rollup, and this does not write
// to it
//
// The column exists, defaults to 0, and is set by
// `generateOrganization` from its options. It is the same class of
// field as `communities.employment` — a seed placeholder that nothing
// updates, which reads as a measurement.
//
// Standing rule 3 forbids duplicating a computable rollup, so
// `memberCount` computes it from the rows and `describeMemberDrift`
// reports the stored figure beside the computed one, exactly as
// `areaStats.describeDrift` does for a community. Nothing here writes
// the answer back into the column.
//
// ---------------------------------------------------------------------
// A gang is an organization type, not a separate thing
//
// Standing rule 4: Organization is the parent table and Faction,
// Business and Government are subtypes. `organizations.type` lists
// `gang` among its values and `factions` is the territorial-conflict
// subtype, and the two are not the same claim — a gang that holds no
// territory is still a gang, and a faction can be a militia or a
// company town.
//
// So `isGang` reads BOTH: an organization whose `type` is 'gang', or
// one that is a faction. Reading only `type` would miss every faction
// the engine generates (`generateFaction` sets `isFaction`, and the
// type it is given varies); reading only `isFaction` would miss a gang
// with no blocks. Which one matched is reported rather than collapsed,
// because "criminal organizations present" and "armed factions
// present" are different statistics that happen to overlap.

'use strict';

const { getLiveEntity } = require('./entityTraits.js');
const militaryRanks = require('./militaryRanks.js');

// `role_in_org` is open TEXT with no comment at all in the schema, and
// this file's own first version said "inventing a role enum here would
// be inventing design." **That was wrong — a document does name one.**
// `VACANCY_CONSOLIDATED_MASTER_SPEC.md` §14 GANG / ORGANIZATION
// STRUCTURE: "roles can include shot callers, leaders, lieutenants,
// enforcers, recruiters, soldiers, associates, juveniles" — verbatim,
// the same miss `server/urbanSystems.js`'s Gang entry independently
// made ("no document names the tiers"). Any OTHER organization's
// membership still stores whatever role its own caller passes — this
// enum applies only where §14 says it does, a gang or a faction.
const GANG_HIERARCHY = [
  'leader', 'shot_caller', 'lieutenant', 'enforcer', 'recruiter',
  'soldier', 'associate', 'juvenile',
];

// Which §14 tier a real gang member actually fits — from facts this
// engine already has about them, never a guess:
//
//   leader    - `organizations.leader_id`, the schema's own column.
//   juvenile  - real age under 18. Age comes from `createdTick`
//               directly rather than through `mortality.ageInYears`,
//               because `mortality.js` already requires this file —
//               requiring it back would close a cycle.
//   enforcer  - already on this org's payroll in that position
//               (`employment_records.position`, written at hire —
//               see worldgen.js's "a faction pays somebody").
//
// Below that, whichever of the four `faction` trait-family dimensions
// this PERSON actually carries most strongly decides their tier —
// Ideological Alignment (lieutenant), Recruitment Draw (recruiter),
// Territorial Instinct (soldier), or the inverse of Defection Risk
// (shot_caller, the rank most trusted with command). **No threshold is
// chosen here**: the comparison is relative, among traits every NPC
// already carries, so there is nothing to tune and nothing to defend
// as a cutoff. `associate` is the floor — nobody who stands out on none
// of the four.
function gangTierFor(worldState, organizationId, entityId, tick = worldState.tick ?? 0) {
  const organization = (worldState.organizations || []).find((o) => o.id === organizationId);
  if (organization?.leader_id === entityId) return 'leader';

  const npc = (worldState.npcs || []).find((n) => n.id === entityId);
  if (npc) {
    const age = (tick - (npc.createdTick ?? 0)) / 365;
    if (age < 18) return 'juvenile';
  }

  const employed = (worldState.employmentRecords || []).some(
    (r) => r.status === 'active' && r.entity_id === entityId
      && r.employer_organization_id === organizationId && r.position === 'enforcer',
  );
  if (employed) return 'enforcer';

  const faction = getLiveEntity(worldState, entityId)?.traits?.faction ?? {};
  const scores = {
    lieutenant: Number(faction['Ideological Alignment']) || 0,
    recruiter: Number(faction['Recruitment Draw']) || 0,
    soldier: Number(faction['Territorial Instinct']) || 0,
    shot_caller: 100 - (Number(faction['Defection Risk']) || 100),
  };
  // A strict max, not just the highest seen — a tie (every member
  // starts all four at the same neutral draw until drift moves them
  // apart) must not single one tier out by accident of key order.
  let tier = 'associate';
  let best = -Infinity;
  let tied = 0;
  for (const [candidate, score] of Object.entries(scores)) {
    if (score > best) { best = score; tier = candidate; tied = 1; } else if (score === best) tied += 1;
  }
  return tied === 1 ? tier : 'associate';
}

// Re-derives every current member's tier for one gang or faction.
// Idempotent by construction — `gangTierFor` reads live facts and
// writes nothing itself, so running this twice on an unchanged world
// assigns the same tiers both times (standing rule 15).
function assignGangTiers(worldState, organizationId, tick = worldState.tick ?? 0) {
  const assigned = [];
  for (const m of worldState.entityOrganizationMemberships || []) {
    if (m.organization_id !== organizationId) continue;
    m.role_in_org = gangTierFor(worldState, organizationId, m.entity_id, tick);
    assigned.push(m);
  }
  return assigned;
}

// Task #180's own assignment half, mirroring `gangTierFor`'s shape
// immediately above: a real rank for a real person at a real
// military-branch organization, read live every call rather than
// stored, exactly as `gangTierFor` itself is never cached onto
// `role_in_org` except by `assignGangTiers`' own explicit re-derive
// pass.
//
// `organization.archetype` IS the real branch key
// (`orgArchetypes.found()` sets it, `militaryRanks.BRANCHES` and this
// file's five new archetype keys are the identical five strings) —
// see `militaryRanks.js`'s own header for why no second `branch`
// field was invented. Returns `null` for any organization that is not
// one of the five real branches, and for anyone not really employed
// there as `officer` or `enlisted` (`occupations.js`'s own two
// military posts, `employment_records.position`) — same two real
// substrates `gangTierFor`'s own `enforcer` check already reads.
//
// **Grade is flagged interpretive, the same posture `travel.js`'s
// historical pace constant already holds**: no document in this
// project gives a real promotion timeline, and the real DoD time-in-
// grade rules are complex and waiver-dependent — asserting an exact
// replica would be a false claim of precision this file has no
// citation for. `YEARS_PER_GRADE` is a declared, stated scale rather
// than a hidden one: one grade per two years of real, continuous
// tenure in that position at that organization
// (`employment_records.start_tick`, the real field `hireEntity`
// writes), capped at the tier's own real ceiling
// (`militaryRanks.highestGradeFor`) so nobody is ever promoted past a
// grade their own branch actually has.
const YEARS_PER_GRADE = 2;

function militaryRankFor(worldState, organizationId, entityId, tick = worldState.tick ?? 0) {
  const organization = (worldState.organizations || []).find((o) => o.id === organizationId);
  if (!organization || !militaryRanks.isRealBranch(organization.archetype)) return null;

  const record = (worldState.employmentRecords || []).find(
    (r) => r.status === 'active' && r.entity_id === entityId
      && r.employer_organization_id === organizationId
      && (r.position === 'officer' || r.position === 'enlisted'),
  );
  if (!record) return null;

  const branch = organization.archetype;
  const tier = record.position;
  const tenureYears = Math.max(0, (tick - (record.start_tick ?? tick)) / 365);
  const grade = Math.min(
    militaryRanks.highestGradeFor(branch, tier),
    1 + Math.floor(tenureYears / YEARS_PER_GRADE),
  );
  return militaryRanks.rankTitleFor(branch, tier, grade);
}

function findMembership(worldState, entityId, organizationId) {
  return (worldState.entityOrganizationMemberships || []).find(
    (m) => m.entity_id === entityId && m.organization_id === organizationId,
  ) || null;
}

function joinOrganization(worldState, options = {}) {
  const { entityId, organizationId, role = null, tick = worldState.tick ?? 0 } = options;

  const organization = worldState.organizations.find((o) => o.id === organizationId);
  if (!organization) throw new Error(`joinOrganization: no organization ${organizationId}`);

  // The living only. A membership held by a corpse would be counted
  // by every "members per area" statistic forever — the exact class of
  // thing `mortality.js` moved the dead out of `npcs` to make
  // structurally impossible.
  const npc = worldState.npcs.find((n) => n.id === entityId);
  if (!npc) throw new Error(`joinOrganization: ${entityId} is not among the living`);

  const existing = findMembership(worldState, entityId, organizationId);
  if (existing) {
    // Not an error and not a second row: the schema's primary key
    // forbids the duplicate, so a re-join updates the role instead.
    if (role !== null) existing.role_in_org = role;
    return existing;
  }

  const membership = {
    entity_id: entityId,
    organization_id: organizationId,
    role_in_org: role,
    joined_tick: tick,
  };
  worldState.entityOrganizationMemberships.push(membership);
  return membership;
}

function leaveOrganization(worldState, entityId, organizationId) {
  const rows = worldState.entityOrganizationMemberships || [];
  const index = rows.findIndex(
    (m) => m.entity_id === entityId && m.organization_id === organizationId,
  );
  if (index === -1) return null;
  return rows.splice(index, 1)[0];
}

// **Membership does not survive death, and this is the call that has
// to be made explicitly.** `recordDeath` moves the row out of `npcs`,
// which stops a corpse being iterated — it does not reach into other
// tables. Leaving the membership row behind would leave a dead person
// counted in every organization headcount.
function releaseDeceased(worldState, entityId) {
  const rows = worldState.entityOrganizationMemberships || [];
  const released = rows.filter((m) => m.entity_id === entityId);
  worldState.entityOrganizationMemberships = rows.filter((m) => m.entity_id !== entityId);
  return released;
}

// -- reading ------------------------------------------------------------

function membersOf(worldState, organizationId) {
  const ids = new Set((worldState.entityOrganizationMemberships || [])
    .filter((m) => m.organization_id === organizationId)
    .map((m) => m.entity_id));
  return worldState.npcs.filter((n) => ids.has(n.id));
}

function organizationsOf(worldState, entityId) {
  const ids = new Set((worldState.entityOrganizationMemberships || [])
    .filter((m) => m.entity_id === entityId)
    .map((m) => m.organization_id));
  return worldState.organizations.filter((o) => ids.has(o.id));
}

function memberCount(worldState, organizationId) {
  return (worldState.entityOrganizationMemberships || [])
    .filter((m) => m.organization_id === organizationId).length;
}

// See the header: `organizations.members` is a stored placeholder and
// this reports the gap rather than closing it by writing back.
function describeMemberDrift(worldState, organizationId) {
  const organization = worldState.organizations.find((o) => o.id === organizationId);
  if (!organization) throw new Error(`describeMemberDrift: no organization ${organizationId}`);
  const stored = organization.members ?? null;
  const computed = memberCount(worldState, organizationId);
  return {
    organizationId,
    stored,
    computed,
    drifted: stored !== null && Number(stored) !== computed,
  };
}

// Both readings, reported separately — see the header.
function isGang(organization) {
  if (!organization) return false;
  return organization.type === 'gang' || organization.isFaction === true;
}

// §7 system 16, Organized Crime: "not distinguished from Gang in the
// model." The distinction is a command structure — §14's own named
// tiers — not a second, invented signal: an organized operation has a
// `leader` AND at least one `shot_caller` or `lieutenant` actually
// filled by a real member; a loose street gang is `leader`-less, or a
// leader with nobody but soldiers, associates and juveniles under
// them. Read straight off the tiers `gangTierFor`/`assignGangTiers`
// already assign, never a second classification.
function isOrganized(worldState, organizationId) {
  const roles = new Set((worldState.entityOrganizationMemberships || [])
    .filter((m) => m.organization_id === organizationId)
    .map((m) => m.role_in_org));
  return roles.has('leader') && (roles.has('shot_caller') || roles.has('lieutenant'));
}

// -- the per-area statistics this exists for ----------------------------

// Every organization with at least one resident member in this
// community, with how many. **Presence is defined by people, not by
// address**, because an organization has no location column anywhere in
// the schema — and defining it by people is the more useful definition
// anyway: an organization with forty members on a block is present
// there whatever its registered office says.
function organizationPresence(worldState, communityId) {
  const residents = new Set(worldState.npcs
    .filter((n) => n.communityId === communityId)
    .map((n) => n.id));

  const byOrg = new Map();
  for (const m of worldState.entityOrganizationMemberships || []) {
    if (!residents.has(m.entity_id)) continue;
    byOrg.set(m.organization_id, (byOrg.get(m.organization_id) || 0) + 1);
  }

  const rows = [];
  for (const [organizationId, members] of byOrg) {
    const organization = worldState.organizations.find((o) => o.id === organizationId);
    rows.push({
      organizationId,
      type: organization?.type ?? null,
      members,
      isGang: isGang(organization),
      // §7 system 16, Organized Crime: null for anything that is not a
      // gang/faction in the first place, because "is this an organized
      // criminal operation" is not a question a hospital or a business
      // answers either way.
      organized: isGang(organization) ? isOrganized(worldState, organizationId) : null,
      // `influence` is a real organization column with a real value,
      // unlike `members`. Reported as-is rather than scaled by local
      // headcount, which would be inventing a model of local influence
      // that no document describes.
      influence: organization?.influence ?? null,
    });
  }
  return rows.sort((a, b) => b.members - a.members || a.organizationId - b.organizationId);
}

// The share of an area's residents who belong to a gang or faction.
// **A share, not a count** — the same normalisation every cross-area
// statistic in this project uses, because a 40-person block and a
// 4,000-person district cannot be ranked on totals. An area with no
// residents returns null, not 0.
function gangMembershipRate(worldState, communityId) {
  const residents = worldState.npcs.filter((n) => n.communityId === communityId);
  if (residents.length === 0) return null;

  const gangIds = new Set(worldState.organizations.filter(isGang).map((o) => o.id));
  const ids = new Set(residents.map((n) => n.id));
  const affiliated = new Set();
  for (const m of worldState.entityOrganizationMemberships || []) {
    if (gangIds.has(m.organization_id) && ids.has(m.entity_id)) affiliated.add(m.entity_id);
  }
  // Counted per PERSON, not per membership: somebody in two factions
  // is one gang member, and counting rows would let a rate exceed 1.
  return Math.round((affiliated.size / residents.length) * 10000) / 10000;
}

module.exports = {
  findMembership,
  joinOrganization,
  leaveOrganization,
  releaseDeceased,
  membersOf,
  organizationsOf,
  memberCount,
  describeMemberDrift,
  isGang,
  isOrganized,
  organizationPresence,
  gangMembershipRate,
  GANG_HIERARCHY,
  gangTierFor,
  assignGangTiers,
  militaryRankFor,
};
