// server/enclaves.js
//
// Task #179: "enclave-area reporting."
//
// ---------------------------------------------------------------------
// Checked directly first: almost all of the number this needs already
// existed, under a different name
// ---------------------------------------------------------------------
// `demographics.compositionOf` already computes a full ethnicity (and
// religion, and language) distribution for any resident set, plus a
// Simpson diversity and a dominant SHARE — `statistics.js` already
// exposes `ethnic_diversity`/`dominant_ethnicity_share` per community
// from exactly that. What neither one answers is the actual, real
// definition of an enclave: not "how concentrated is this one
// community" but "how much MORE concentrated is this community than
// the city it sits inside" — the real distinction between a community
// that is simply homogeneous and one whose dominant group is a small
// minority citywide, clustered here. That comparison, not a new
// number, is this file's entire job.
//
// ---------------------------------------------------------------------
// The real statistic is a location quotient, not an invented cutoff
// ---------------------------------------------------------------------
// A location quotient — this community's share of a group, divided by
// that SAME group's share of the surrounding city — is the standard,
// real way urban geography measures ethnic concentration (the same
// shape the Census Bureau's own dissimilarity-index literature uses
// for segregation). 1.0 means this community has exactly the city's
// own proportion of that group; above 1.0 means the group clusters
// here more than its citywide weight would predict. No threshold is
// declared for "this community IS an enclave" — the seventeenth
// standing rule's own lesson about a calibrated cutoff needing real
// measurement applies here too, and there is nothing to calibrate
// against. The ratio is reported; what counts as high is left to
// whoever reads it, the same posture `dominant_ethnicity_share` and
// `ethnic_diversity` already take with no bucketed label of their own.
//
// ---------------------------------------------------------------------
// Three real dimensions, not only ethnicity
// ---------------------------------------------------------------------
// A real enclave is not always ethnic — Hasidic Jewish neighborhoods
// and Vietnamese-language business districts are both real, documented
// patterns of the identical shape. `compositionOf` already measures
// ethnicity, religion AND language in one pass, so this reports a
// concentration ratio for all three rather than inventing a reason to
// keep two of them out. `definingDimension` names whichever of the
// three has the highest real ratio for this community, so a single
// community profile can be labelled with the one dimension that
// actually sets it apart from its city — never a claim that all three
// matter equally everywhere.
//
// ---------------------------------------------------------------------
// Read-only, never stored -- the same posture every derived rollup in
// this engine already holds (standing rule 3)
// ---------------------------------------------------------------------
// Nothing here writes a new `communities` column or a cached flag. A
// community that stops looking like an enclave (its own dominant group
// thins out, or the city around it changes) simply reports a lower
// ratio the next time anything asks.

'use strict';

const areaStats = require('./areaStats.js');
const demographics = require('./demographics.js');

const DIMENSIONS = ['ethnicity', 'religion', 'language'];

// Every resident of every community in this city, live — the
// "surrounding area" half of the comparison. `areaStats.residentsOf`
// is reused per community rather than re-filtering `worldState.npcs`
// a second, disagreeing way.
function cityResidentsOf(worldState, cityId) {
  const communities = (worldState.communities || []).filter((c) => c.city_id === cityId);
  const residents = [];
  for (const community of communities) {
    residents.push(...areaStats.residentsOf(worldState, community.id));
  }
  return residents;
}

// This one group's real share of a distribution `demographics
// .distributionOf` already produced — `dominantShareOf` only ever
// answers for the distribution's OWN largest row, which is not
// necessarily the same group a different, smaller area is dominated
// by.
function shareOf(distribution, value) {
  if (value === null || value === undefined) return null;
  const total = distribution.rows
    .filter((r) => r.value !== 'unknown')
    .reduce((a, r) => a + r.count, 0);
  if (total === 0) return null;
  const row = distribution.rows.find((r) => r.value === value);
  return row ? Math.round((row.count / total) * 10000) / 10000 : 0;
}

function dimensionProfile(communityComposition, cityComposition, dimension) {
  const communityDist = communityComposition[dimension].distribution;
  const cityDist = cityComposition[dimension].distribution;
  const dominantGroup = demographics.dominantValueOf(communityDist);
  const communityShare = demographics.dominantShareOf(communityDist);
  const cityShare = dominantGroup === null ? null : shareOf(cityDist, dominantGroup);
  const concentrationRatio = (communityShare === null || cityShare === null || cityShare === 0)
    ? null
    : Math.round((communityShare / cityShare) * 10000) / 10000;
  return {
    dominantGroup, communityShare, cityShare, concentrationRatio,
  };
}

// The real comparison: this community's own dominant group in each of
// three real dimensions, against that SAME group's weight in the city
// around it. `null` throughout for a community with no real city or
// no residents to measure — unknown is not a zero (the corollary on
// `Number()`), and a ratio computed from an empty population would be
// a fabricated certainty about nothing.
function enclaveProfileFor(worldState, communityId) {
  const community = (worldState.communities || []).find((c) => c.id === communityId);
  if (!community || community.city_id === undefined || community.city_id === null) return null;

  const residents = areaStats.residentsOf(worldState, communityId);
  if (residents.length === 0) return null;
  const cityResidents = cityResidentsOf(worldState, community.city_id);

  const communityComposition = demographics.compositionOf(worldState, residents);
  const cityComposition = demographics.compositionOf(worldState, cityResidents);

  const profile = {};
  for (const dimension of DIMENSIONS) {
    profile[dimension] = dimensionProfile(communityComposition, cityComposition, dimension);
  }

  let definingDimension = null;
  let highest = -Infinity;
  for (const dimension of DIMENSIONS) {
    const ratio = profile[dimension].concentrationRatio;
    if (ratio !== null && ratio > highest) {
      highest = ratio;
      definingDimension = dimension;
    }
  }

  return { ...profile, definingDimension };
}

module.exports = {
  DIMENSIONS,
  cityResidentsOf,
  enclaveProfileFor,
};
