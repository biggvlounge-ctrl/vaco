// server/collapseMarkets.js
//
// Task #177: "open-air drug markets + illegal gambling houses as
// emergent collapse-era landmarks/activity."
//
// ---------------------------------------------------------------------
// Emergent, not a data pack -- checked before deciding, not assumed
// ---------------------------------------------------------------------
// Real open-air drug markets (Philadelphia's Kensington Avenue is the
// most documented current US example) and real illegal gambling
// houses/back-room casinos are both well-attested phenomena, but
// neither has a per-city register this project could import the way
// `landmarkPacks.js`'s real sources cover schools or hospitals — this
// is hyperlocal, often-temporary street-level activity, not a
// standing civic institution with a public address list. The two-city
// exception `crimeHotspotPacks.js` already drew for LA/Chicago crime
// data (the thirty-fourth standing rule) is the honest precedent: no
// national source exists at this grain, so this is EMERGENT, derived
// live from substrate this engine already has, never an invented
// per-city count.
//
// ---------------------------------------------------------------------
// "Collapse-era" is `authority.js`'s own real lawless regime, not a
// second invented chaos threshold
// ---------------------------------------------------------------------
// The seventeenth standing rule's own lesson, applied before the
// mistake rather than after: `authority.writOf`'s real, already-
// measured `regime` is exactly what "collapse-era" means elsewhere in
// this engine (`tick.js`'s own `DAILY_COLLAPSE_STRESS`,
// `corruption.runCollapseLooting`) — a governed or merely contested
// area does not get one of these sites, because the state's reach
// still answers for what happens there.
//
// ---------------------------------------------------------------------
// The site is a real vacant/condemned property, the honest setting for
// either phenomenon -- not an ordinary occupied home or business
// ---------------------------------------------------------------------
// `property.isCondemned` and "nobody lives here"
// (`properties.occupants`) are both real, already-built conditions
// from task #47's own vacant/abandoned/condemned work — the real urban
// setting both phenomena are actually documented in (an abandoned
// rowhouse, a vacant lot), not a lived-in home or a licensed business
// quietly reused as a cover. Several real candidates in one community
// are resolved by worst real condition first (the most visibly
// abandoned is the most plausible real site), tied on the lower real
// id — the identical deterministic-pick shape
// `justice.js#ensurePrisonGang`'s own leader draw already uses.
//
// ---------------------------------------------------------------------
// Gated on a real operator actually being there, never an empty
// building standing in for activity nobody is doing
// ---------------------------------------------------------------------
// An abandoned building in a lawless area with no real criminal
// operator present is just an abandoned building. `drugTrade.gangOf`/
// `membership.gangTierFor`'s own real soldier/associate floor (the
// same real population `runStreetDealing` and `loanSharking
// .operatorGangFor` already require) is reused unchanged — a real
// person, of a real gang, actually holding a real substance for the
// drug-market reading, actually a qualifying street-level operator for
// the gambling-house reading, resident in the same community as the
// candidate property.
//
// ---------------------------------------------------------------------
// Read-only designation, never stored -- the same posture
// `influence.influenceRatingOf`/`characterCreation.describeFamilyTree`
// already hold
// ---------------------------------------------------------------------
// Nothing here writes a new landmark row or a new property type.
// `openAirDrugMarketIn`/`illegalGamblingHouseIn` are real, live reads —
// a site that stops qualifying (the state's writ returns, every real
// operator leaves, the building is rebuilt) simply stops being
// reported the next time either is called, with no stale flag to clear
// anywhere.

'use strict';

const authority = require('./authority.js');
const membership = require('./membership.js');
const property = require('./property.js');
const drugTrade = require('./drugTrade.js');

function isLawless(worldState, communityId) {
  return authority.writOf(worldState, communityId)?.regime === 'lawless';
}

// Real vacant-or-condemned properties in this community, worst real
// condition first (most visibly abandoned), tied on the lower real id.
function candidatePropertiesIn(worldState, communityId) {
  return (worldState.properties || [])
    .filter((p) => p.community_id === communityId
      && (property.isCondemned(p) || !(Array.isArray(p.occupants) && p.occupants.length > 0)))
    .sort((a, b) => (Number(a.condition) || 0) - (Number(b.condition) || 0) || a.id - b.id);
}

// Found while building task #178's own turf-war trigger on top of
// this: an imprisoned or hospitalized real resident is not available
// to deal or book anything, the identical real exclusion
// `recruitment.eligibleCandidates` and `groupFights.isHospitalized`
// already hold — `worldState.npcs` carries both states on `status`
// rather than removing the row, unlike death, so this has to be
// checked rather than assumed. Fixed here, at the one real source
// both presence checks below already share.
function residentsOf(worldState, communityId) {
  return (worldState.npcs || []).filter(
    (n) => n.communityId === communityId && n.status !== 'imprisoned' && n.status !== 'hospitalized',
  );
}

// The real population `drugTrade.runStreetDealing` already iterates —
// here a PRESENCE check, not a sale: is anyone actually dealing in
// this community right now.
function realDealerPresentIn(worldState, communityId) {
  const substanceSet = new Set(drugTrade.SUBSTANCE_NAMES);
  for (const npc of residentsOf(worldState, communityId)) {
    const org = drugTrade.gangOf(worldState, npc.id);
    if (!org) continue;
    const tier = membership.gangTierFor(worldState, org.id, npc.id, worldState.tick ?? 0);
    if (tier !== 'soldier' && tier !== 'associate') continue;
    const holding = (worldState.inventory || []).some(
      (h) => h.holder_entity_id === npc.id && substanceSet.has(h.item_name) && Number(h.quantity) > 0,
    );
    if (holding) return true;
  }
  return false;
}

// The real population `loanSharking.operatorGangFor` already gates —
// here a PRESENCE check, the identical real soldier/associate floor.
function realBookmakerPresentIn(worldState, communityId) {
  for (const npc of residentsOf(worldState, communityId)) {
    const org = drugTrade.gangOf(worldState, npc.id);
    if (!org) continue;
    const tier = membership.gangTierFor(worldState, org.id, npc.id, worldState.tick ?? 0);
    if (tier === 'soldier' || tier === 'associate') return true;
  }
  return false;
}

// Real, live, never stored — the vacant/condemned property a real
// dealer is actually working out of in a real lawless community, or
// `null`. See this file's own header for the full real gating.
function openAirDrugMarketIn(worldState, communityId) {
  if (!isLawless(worldState, communityId)) return null;
  if (!realDealerPresentIn(worldState, communityId)) return null;
  const candidates = candidatePropertiesIn(worldState, communityId);
  return candidates.length > 0 ? candidates[0] : null;
}

// The identical real shape, for a real street-level bookmaker instead
// of a real dealer.
function illegalGamblingHouseIn(worldState, communityId) {
  if (!isLawless(worldState, communityId)) return null;
  if (!realBookmakerPresentIn(worldState, communityId)) return null;
  const candidates = candidatePropertiesIn(worldState, communityId);
  return candidates.length > 0 ? candidates[0] : null;
}

module.exports = {
  candidatePropertiesIn,
  realDealerPresentIn,
  realBookmakerPresentIn,
  openAirDrugMarketIn,
  illegalGamblingHouseIn,
};
