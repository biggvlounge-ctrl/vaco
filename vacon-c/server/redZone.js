// server/redZone.js
//
// Task #228: "comprehensive Red-Zone community/organization rating
// with geographic drill-down." No document in this repository names
// a "Red-Zone" rating verbatim (checked: `grep -rliE "red.?zone" *.md`
// returns nothing), so this is the same shape as #223-#227 — a real,
// honest gap found by investigating what exists, not a citation.
//
// §9's own MASTER BLOCK KEY names the real target this closes:
// REPUTATION — "safe, dangerous, tourist, industrial, luxury,
// organization-controlled" — a categorical read on a block nothing in
// `server/*.js` has ever computed (`grep -rn "'dangerous'\|'luxury'"`
// turns up nothing resembling it). TERRITORY — "territory strength,
// loyalty, conflict pressure, police pressure, takeover risk" — is the
// organization half of the same gap.
//
// **"Comprehensive" does not mean a new invented numeric scale.** This
// project's own standing discipline (the seventeenth rule's four-
// attempt case study, the thirty-fourth rule's crime-hotspot caution)
// is explicit that grafting a freshly-chosen threshold onto an
// already-calibrated model risks re-breaking a balance real measured
// work already fixed. `authority.js#regimeFor` already IS a real,
// three-band classification of exactly this question — "how far does
// order reach here" — with its own floors already measured
// (`GOVERNED_FLOOR`/`CONTESTED_FLOOR`, the same seventeenth rule's own
// case study). A Red-Zone rating does not need a second, competing
// three-band split invented beside it; it needs that one band
// RENAMED into the vocabulary the task asks for (red/yellow/green)
// and surfaced alongside the other real per-community signals that
// make the call legible: crime danger, gang presence, and whichever
// faction's territorial grip is strongest here.
//
// **The geographic drill-down needed no new assembly either.**
// `territory.js#getCityDetail`/`getCommunityDetail` already nest
// city -> communities -> territoryBlocks. This module's own
// `cityRedZoneOf` follows the identical nesting, adding only the real
// zone classification at each level — it does not duplicate that
// query shape, it reuses the real arrays those functions already
// filter from (`worldState.communities`, `worldState.territoryBlocks`).
//
// **The organization half reuses the community half rather than
// inventing a second rating model.** An organization's own Red-Zone
// reading is the worst zone among the real communities where it
// actually holds ground (`territory_blocks.faction_id === this org`)
// — "how dangerous is the territory this organization controls," not
// a second, parallel danger formula scored off the organization's own
// traits. `territory_blocks.faction_id` can only ever name a real
// `isFaction: true` organization (`territory.generateTerritoryBlock`'s
// own hard check), so a non-faction organization (most businesses,
// churches, governments) holds no blocks and reads `zone: null,
// blocksHeld: 0` honestly rather than a guessed default.
'use strict';

const authority = require('./authority.js');
const crime = require('./crime.js');
const membership = require('./membership.js');

// red/yellow/green is this file's own vocabulary for
// `authority.REGIMES` — lawless/contested/governed, unchanged. No new
// floor is introduced; this only renames the existing, already-
// measured bands.
const ZONE_FOR_REGIME = { governed: 'green', contested: 'yellow', lawless: 'red' };

// red is worse than yellow is worse than green, for picking the worst
// zone across several communities (a city, or an organization's held
// ground) without inventing a second ordering.
const ZONE_SEVERITY = { red: 2, yellow: 1, green: 0 };

function worstZone(zones) {
  const real = zones.filter((z) => z !== null && z !== undefined);
  if (real.length === 0) return null;
  return real.reduce((worst, z) => (ZONE_SEVERITY[z] > ZONE_SEVERITY[worst] ? z : worst), real[0]);
}

// One community's real Red-Zone reading. `null` when the community's
// own regime is unmeasured — an unobserved area is not a safe one
// (the fourteenth standing rule's "unknown is not zero"), so it is
// absent rather than defaulted to green.
function communityRedZoneOf(worldState, communityId) {
  const community = (worldState.communities || [])
    .find((c) => c.id === Number(communityId));
  if (!community) return null;

  const writ = authority.writOf(worldState, community.id);
  if (writ.regime === null) return null;

  const dangerMap = crime.dangerByCommunity(worldState);

  return {
    communityId: community.id,
    zone: ZONE_FOR_REGIME[writ.regime],
    regime: writ.regime,
    writ: writ.writ,
    // Each of these is independently real and independently nullable
    // — an area with no crime record, no gang presence measured, or
    // no faction holding real ground here reports that honestly
    // rather than a guessed zero standing in for "none measured".
    crimeDanger: dangerMap.get(community.id) ?? null,
    gangPresence: membership.gangMembershipRate(worldState, community.id),
    territorialGrip: authority.rawFactionHoldOf(worldState, community.id),
  };
}

// The real geographic drill-down: city -> communities -> territory
// blocks, following `territory.js#getCityDetail`'s own nesting
// rather than a second query shape.
function cityRedZoneOf(worldState, cityId) {
  const city = (worldState.cities || []).find((c) => c.id === Number(cityId));
  if (!city) return null;

  const communities = (worldState.communities || [])
    .filter((c) => c.city_id === city.id);
  const blocks = (worldState.territoryBlocks || [])
    .filter((b) => b.city_id === city.id);

  const communityZones = communities.map((c) => ({
    ...communityRedZoneOf(worldState, c.id),
    communityId: c.id,
    blocks: blocks
      .filter((b) => b.community_id === c.id)
      .map((b) => ({ id: b.id, status: b.status, factionId: b.faction_id })),
  }));

  return {
    cityId: city.id,
    zone: worstZone(communityZones.map((z) => z.zone)),
    communities: communityZones,
  };
}

// An organization's own real Red-Zone reading: the worst zone among
// the real communities where it actually holds ground. Reuses
// `communityRedZoneOf` rather than scoring the organization's own
// traits a second, competing way.
function organizationRedZoneOf(worldState, organizationId) {
  const organization = (worldState.organizations || [])
    .find((o) => o.id === Number(organizationId));
  if (!organization) return null;

  const blocks = (worldState.territoryBlocks || [])
    .filter((b) => b.faction_id === organization.id);

  if (blocks.length === 0) {
    return {
      organizationId: organization.id,
      zone: null,
      blocksHeld: 0,
      fortifiedBlocks: 0,
      contestedBlocks: 0,
      communities: [],
      reason: 'holds no real territory (territory_blocks.faction_id names only isFaction organizations)',
    };
  }

  const communityIds = [...new Set(blocks.map((b) => b.community_id).filter((id) => id !== null))];
  const communityZones = communityIds
    .map((id) => communityRedZoneOf(worldState, id))
    .filter((z) => z !== null);

  return {
    organizationId: organization.id,
    zone: worstZone(communityZones.map((z) => z.zone)),
    blocksHeld: blocks.length,
    fortifiedBlocks: blocks.filter((b) => b.status === 'fortified').length,
    contestedBlocks: blocks.filter((b) => b.status === 'contested').length,
    communities: communityZones,
  };
}

module.exports = {
  ZONE_FOR_REGIME,
  ZONE_SEVERITY,
  worstZone,
  communityRedZoneOf,
  cityRedZoneOf,
  organizationRedZoneOf,
};
