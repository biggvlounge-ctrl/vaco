// server/politicalElites.js
//
// Closes task #188: the collapse-era politician/elite narrative --
// disappearances, a cover story for the public and the true fact for
// the family, a family that scatters rather than stays, and a
// disappeared politician re-emerging inside an ordinary community
// organization.
//
// Three real, already-built systems are reused directly rather than
// re-implemented: `media.broadcast` for the public cover story,
// `worldStore.addKnowledge` for the one the family is actually told,
// and `membership.joinOrganization` for re-integration. The one new
// mechanism is `disappear`'s "vacate posts" loop, which is
// `succession.js#settleEstate`'s identical loop over organizations /
// communities / cities / regions / civilizations -- deliberately
// DUPLICATED here rather than extracted, because the rest of
// `settleEstate` is death-specific (inheritance, generation advance,
// a player's `heirless` flag) in ways that would be factually wrong
// for someone who is merely missing: their property is not inherited,
// they have not died, and the family line does not advance.

'use strict';

const media = require('./media.js');
const worldStore = require('./worldStore.js');
const migration = require('./migration.js');
const membership = require('./membership.js');
const economy = require('./economy.js');
const { seededDraw } = require('./seeded.js');

const FAMILY_SPLIT_FLEE_CHANCE = 0.4;

// `characterCreation.js`'s own local helper, unexported there too --
// replicated rather than cross-imported, same posture as
// `familyIdFor` below.
function seededInt(parts, maxExclusive) {
  if (maxExclusive <= 0) return 0;
  return Math.min(maxExclusive - 1, Math.floor(seededDraw(parts) * maxExclusive));
}

// A small, generic vocabulary -- no real named politician or party,
// same discipline `orgArchetypes.js`'s own ARCHETYPES hold.
const COVER_STORIES = [
  'has resigned to spend more time with family',
  'is on an extended diplomatic trip and unreachable for now',
  'is receiving medical treatment outside the area',
  'has stepped down for personal reasons',
  'is on leave pending a security review',
];

function seedOf(worldState) {
  return worldState.seed ?? 'world';
}

// A real government leader seat (organization / community / city /
// region / civilization) or a real `politician` occupation --
// `economy.getEmployment`'s own `position` field, never a second,
// invented "is this person a politician" flag.
function isPolitician(worldState, entityId) {
  const employment = economy.getEmployment(worldState, entityId);
  if (employment && employment.position === 'politician') return true;
  if ((worldState.organizations || []).some((o) => o.leader_id === entityId)) return true;
  if ((worldState.communities || []).some((c) => c.leadership_npc_id === entityId)) return true;
  if ((worldState.cities || []).some((c) => c.mayor_npc_id === entityId)) return true;
  if ((worldState.regions || []).some((r) => r.governor_npc_id === entityId)) return true;
  if ((worldState.civilizations || []).some((c) => c.head_of_state_npc_id === entityId)) {
    return true;
  }
  return false;
}

// Same loop `succession.js#settleEstate` runs, on purpose duplicated
// rather than shared -- see this file's own header.
function vacatePosts(worldState, entityId) {
  const vacated = [];
  for (const organization of worldState.organizations || []) {
    if (organization.leader_id === entityId) {
      organization.leader_id = null;
      vacated.push({ kind: 'organization', id: organization.id });
    }
  }
  for (const community of worldState.communities || []) {
    if (community.leadership_npc_id === entityId) {
      community.leadership_npc_id = null;
      vacated.push({ kind: 'community', id: community.id });
    }
  }
  for (const city of worldState.cities || []) {
    if (city.mayor_npc_id === entityId) {
      city.mayor_npc_id = null;
      vacated.push({ kind: 'city', id: city.id });
    }
  }
  for (const region of worldState.regions || []) {
    if (region.governor_npc_id === entityId) {
      region.governor_npc_id = null;
      vacated.push({ kind: 'region', id: region.id });
    }
  }
  for (const civilization of worldState.civilizations || []) {
    if (civilization.head_of_state_npc_id === entityId) {
      civilization.head_of_state_npc_id = null;
      vacated.push({ kind: 'civilization', id: civilization.id });
    }
  }
  return vacated;
}

// `characterCreation.js#familyIdFor`'s own two-line read over
// `family_memberships`, replicated directly rather than cross-
// importing an unexported helper -- `familyMembersWithRole` is
// unexported for the same reason, and every OTHER member regardless
// of role is what a family split needs, not one role's worth.
function familyIdFor(worldState, entityId) {
  const row = (worldState.familyMemberships || []).find((m) => m.entity_id === entityId);
  return row ? row.family_id : null;
}

function familyMembersOf(worldState, familyId, excludingEntityId) {
  return (worldState.familyMemberships || [])
    .filter((m) => m.family_id === familyId && m.entity_id !== excludingEntityId)
    .map((m) => m.entity_id);
}

// Disappear a real politician: vacate whatever real posts they held,
// put a cover story into the public record through the real media
// channel system, and separately tell their own real family the true
// fact -- two distinct `fact_content` strings on purpose, so the two
// never dedupe into the same spreading fact (`media.broadcast` and
// `worldStore.addKnowledge` both write `entity_knowledge`, but nobody
// should ever confuse "what the public was told" with "what the
// family actually knows").
function disappear(worldState, options = {}) {
  const { entityId, tick = worldState.tick ?? 0 } = options;

  const npc = (worldState.npcs || []).find((n) => n.id === entityId);
  if (!npc) throw new Error(`politicalElites.disappear: no living entity ${entityId}`);
  if (npc.status === 'missing') {
    throw new Error(`politicalElites.disappear: entity ${entityId} is already missing.`);
  }
  if (!isPolitician(worldState, entityId)) {
    throw new Error(
      `politicalElites.disappear: entity ${entityId} holds no government seat and is not `
      + 'employed as a politician.',
    );
  }

  npc.status = 'missing';
  const postsVacated = vacatePosts(worldState, entityId);

  const name = npc.name || `Entity ${entityId}`;
  const coverStoryIndex = seededInt(
    [seedOf(worldState), 'politicalElites', 'coverStory', entityId, tick],
    COVER_STORIES.length,
  );
  const coverStory = COVER_STORIES[coverStoryIndex];

  const publicKnowledge = media.broadcast(worldState, {
    factContent: `${name} ${coverStory}.`,
    factType: 'known',
    subjectEntityId: entityId,
    communityId: npc.communityId ?? null,
    tick,
  });

  const familyId = familyIdFor(worldState, entityId);
  const familyMembers = familyId == null ? [] : familyMembersOf(worldState, familyId, entityId);
  const trueFact = `${name} did not disappear -- they are hiding, not missing.`;
  const familyInformed = familyMembers.map((memberId) => worldStore.addKnowledge(worldState, {
    entityId: memberId,
    subjectEntityId: entityId,
    factType: 'known',
    factContent: trueFact,
    confidenceLevel: 1,
    sourceEntityId: entityId,
    tick,
  }));

  return {
    entityId,
    status: npc.status,
    postsVacated,
    coverStory,
    publicKnowledgeWritten: publicKnowledge.length,
    familyInformed: familyInformed.map((k) => k.entity_id),
  };
}

// Each real family member of a disappeared entity independently rolls
// whether to flee to a different real community. A seeded destination
// pick across `worldState.communities` -- the same lightweight random
// draw `characterCreation.js#resolveCommunity` already uses for
// cross-world placement, not `migration.destinationFor`'s own
// economic-desirability engine, which needs a precomputed `shared`
// map this one-off reuse has no business building.
function familySplitFor(worldState, options = {}) {
  const { entityId, tick = worldState.tick ?? 0 } = options;

  const familyId = familyIdFor(worldState, entityId);
  if (familyId == null) return { entityId, familyId: null, members: [] };

  const pool = (worldState.communities || []);
  const members = familyMembersOf(worldState, familyId, entityId)
    .filter((memberId) => (worldState.npcs || []).some((n) => n.id === memberId));

  const results = members.map((memberId) => {
    const flees = pool.length > 0 && seededDraw(
      [seedOf(worldState), 'politicalElites', 'familySplit', memberId, tick],
    ) < FAMILY_SPLIT_FLEE_CHANCE;

    if (!flees) return { entityId: memberId, fled: false };

    const destination = pool[seededInt(
      [seedOf(worldState), 'politicalElites', 'destination', memberId, tick],
      pool.length,
    )];

    migration.relocate(worldState, {
      entityId: memberId,
      toCommunityId: destination.id,
      toPropertyId: null,
      migrationType: 'forced',
      reason: `family of a disappeared politician (entity ${entityId})`,
      tick,
    });

    return { entityId: memberId, fled: true, toCommunityId: destination.id };
  });

  return { entityId, familyId, members: results };
}

// A disappeared politician re-emerging inside an ordinary community
// organization -- `membership.joinOrganization` directly, no second
// membership mechanism.
function joinCommunityOrg(worldState, options = {}) {
  const { entityId, organizationId, role = null, tick = worldState.tick ?? 0 } = options;
  return membership.joinOrganization(worldState, { entityId, organizationId, role, tick });
}

module.exports = {
  FAMILY_SPLIT_FLEE_CHANCE,
  COVER_STORIES,
  isPolitician,
  disappear,
  familySplitFor,
  joinCommunityOrg,
};
