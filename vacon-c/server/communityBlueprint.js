// server/communityBlueprint.js
//
// Task #224, first half — "community blueprint replication." No
// document names this phrase (`grep -rln "blueprint" *.md` turns up
// only `discovery.js`/`knowledge.js`'s own unrelated "technology
// blueprint" knowledge category), so this is the same real-gap-
// finding discipline as tasks #220-#223, not a literal citation.
//
// `territory.generateCommunity` has exactly one real caller in this
// engine, `worldgen.js`, at world creation — nothing has ever founded
// a SECOND community once a world is running, and every community a
// world will ever have is drawn from `generateCommunity`'s own flat
// defaults (`housing: 50`, `crime: 0`, `safety: 50`, ...) rather than
// from anything about the world that already exists. The real,
// minimal, reuse-first form of "replication" is letting a NEW
// community be seeded from an EXISTING one's own real, already-
// generated profile instead of those defaults — never a second
// generator disagreeing with the one that exists.
//
// ---------------------------------------------------------------------
// What this deliberately does NOT do
// ---------------------------------------------------------------------
// **It does not place any landmark or business.** `worldgen.js`'s
// landmark/shop pipeline is a large, deeply-nested per-city loop with
// no standalone per-community step to call — re-deriving it here
// would be a second landmark generator that could disagree with the
// one that exists, the third standing rule's shape at the level of a
// whole pipeline rather than a single rollup. `landmarkMix`/
// `organizationMix` below are real, reported facts about the SOURCE
// community — what a caller could build toward — never used to
// silently conjure a building nobody placed.
//
// **It does not decide who may found a community, or what makes one
// worth copying.** `territory.generateCommunity` carries no authority
// gate of its own, and inventing one here — a government seat, a real
// jurisdiction check, some new population threshold — would be
// deciding gameplay no document asks for. `engine.generateCommunity`
// is already the real, callable primitive this reuses; a player verb
// over it is left for whoever eventually answers that question, named
// here rather than silently assumed away.
//
// **It does not copy population.** A `community.population` field is
// a fact about who lives there NOW, not a structural property of the
// place — a freshly founded community has nobody in it yet, and
// claiming otherwise would be the eleventh standing rule's own
// mistake in reverse: a number that looks real and was never earned.

'use strict';

const territory = require('./territory.js');
const landmarks = require('./landmarks.js');

// The real, structural `communities` columns `generateCommunity`
// itself accepts and that are facts about the PLACE rather than about
// a moment in its history — explicitly excluding `population` (see
// header) and `reputation`/`culture`/`tier` (handled separately below,
// since `culture` and `tier` are not numeric bands to average).
const BLUEPRINT_CORE_FIELDS = ['housing', 'crime', 'safety', 'employment', 'education', 'reputation'];

// ---------------------------------------------------------------------
// communityBlueprintOf — read-only, captures what is already real
// ---------------------------------------------------------------------
// Null for a community that does not exist, the same "unknown is not
// a zero" treatment every other `*Of` reader in this registry gives a
// missing real entity.
function communityBlueprintOf(worldState, communityId) {
  const community = (worldState.communities || []).find((c) => c.id === communityId);
  if (!community) return null;

  const properties = (worldState.properties || [])
    .filter((p) => p.community_id === communityId);

  // Real landmark categories already sitting on this community's own
  // properties — `landmarks.categoryOf` is null for an ordinary,
  // non-landmark property, so only the real landmarks this community
  // actually has are counted.
  const landmarkMix = {};
  for (const property of properties) {
    const category = landmarks.categoryOf(worldState, property.id);
    if (!category) continue;
    landmarkMix[category] = (landmarkMix[category] ?? 0) + 1;
  }

  // Real organization TYPES actually operating a property here —
  // `properties.operating_organization_id` is the schema's own link,
  // the same one `control.js`'s own `property` scale already reads.
  const organizationMix = {};
  for (const property of properties) {
    if (property.operating_organization_id == null) continue;
    const organization = (worldState.organizations || [])
      .find((o) => o.id === property.operating_organization_id);
    if (!organization) continue;
    organizationMix[organization.type] = (organizationMix[organization.type] ?? 0) + 1;
  }

  const coreStats = {};
  for (const field of BLUEPRINT_CORE_FIELDS) {
    coreStats[field] = community[field] ?? null;
  }

  return {
    sourceCommunityId: communityId,
    sourceCommunityName: community.name,
    tier: community.tier,
    culture: community.culture,
    coreStats,
    propertyCount: properties.length,
    landmarkMix,
    organizationMix,
  };
}

// ---------------------------------------------------------------------
// foundCommunityFromBlueprint — the one real write, and it is exactly
// `territory.generateCommunity` with a different set of options
// ---------------------------------------------------------------------
// Throws on no real blueprint, the same "a bad pack is refused
// outright, never half-applied" discipline every real-data pack in
// this registry already holds, applied to an in-world source instead
// of an external one.
function foundCommunityFromBlueprint(worldState, blueprint, options = {}) {
  if (!blueprint) {
    throw new Error('foundCommunityFromBlueprint requires a real blueprint, not null.');
  }
  const { cityId = null, name = null, tick = worldState.tick ?? 0 } = options;

  const community = territory.generateCommunity(worldState, {
    cityId,
    name,
    tier: blueprint.tier,
    culture: blueprint.culture,
    ...blueprint.coreStats,
  });

  // In-memory only, no schema column — the same declared-limitation
  // posture `city.healthBaseline`/`organization.archetype` already
  // take for a fact worth keeping that the schema was never asked to
  // hold. A world restored from Postgres loses this one line, same as
  // those two.
  community.blueprintSourceCommunityId = blueprint.sourceCommunityId;
  community.updatedTick = tick;

  return community;
}

module.exports = {
  BLUEPRINT_CORE_FIELDS,
  communityBlueprintOf,
  foundCommunityFromBlueprint,
};
