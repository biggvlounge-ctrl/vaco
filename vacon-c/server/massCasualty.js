// server/massCasualty.js
//
// Task #183: "mass-casualty aversion norm + real environmental/
// community word-of-mouth consequence of mass death."
//
// ---------------------------------------------------------------------
// Checked directly first: multiple real deaths from one event already
// happen, and nothing aggregates them
// ---------------------------------------------------------------------
// `groupFights.js#resolveGroupFight` already loops over a fight's real
// losers and calls `mortality.killEntity` once per death — a single
// real fight genuinely can and does kill more than one person in one
// function call. But the crime incident it records names only
// `losingIds[0]` as the victim, and the full per-person `outcomes`
// array (which holds every real death) was computed and discarded.
// `mortality.recordDeath` itself writes one `historical_records` row
// per death with no `community_id` and no link to any other death
// from the same real event — there was no real way to ask "did more
// than one person die here at once" from the data this engine already
// stores.
//
// ---------------------------------------------------------------------
// "Mass-casualty" is the plain, uninvented reading of the words
// ---------------------------------------------------------------------
// `MASS_CASUALTY_MINIMUM_DEATHS` is 2. "Mass" already means "more than
// one" — choosing 3, 5, or any higher figure would be asserting a real
// number nobody measured, the seventeenth standing rule's own
// warning. The caller (`groupFights.resolveGroupFight`) is the one
// real place in this engine that can observe several deaths from a
// single event at the moment they happen, so this file is called from
// there rather than trying to infer clustering after the fact from
// `historical_records` alone, which carries no incident id to group
// on.
//
// ---------------------------------------------------------------------
// The real community consequence — reusing, not re-inventing, the
// bystander mechanism `crime.js` already built for a narrower case
// ---------------------------------------------------------------------
// `crime.js#recordCrime` already gives a community's own real
// bystanders a knowledge row and `WITNESS_STRESS`, but only for
// `category === 'gun'` incidents — "an ordinary theft or a quiet
// domestic dispute does not alarm a whole neighbourhood the way a gun
// being fired does," in that file's own words. Multiple real deaths
// from one event is at least as alarming as a gun being fired, so
// this file applies the IDENTICAL real stress magnitude
// (`crime.WITNESS_STRESS`, reused rather than re-guessed) to every
// real resident of the real community the deaths happened in — never
// a new, uncited number for what is honestly the same underlying real
// fact (a community member witnessing real violence) at a wider real
// reach (the whole community, since several deaths at once is the one
// real event in this engine's own data that plausibly reaches an
// entire neighbourhood rather than only those standing nearby).
//
// ---------------------------------------------------------------------
// "Aversion norm" — modelled as a real cost to feeling safe, never a
// second, invented weight on `crime.resolveAggression`'s own
// calibrated escalation
// ---------------------------------------------------------------------
// This engine's violence-escalation threshold
// (`crime.resolveAggression`) was calibrated across four measured
// attempts (the seventeenth standing rule's own case study), and the
// fortieth standing rule already declined to graft
// `crimeHotspotWeight` onto it for the identical reason: "grafting an
// external weight onto it without equivalent measurement would risk
// re-breaking exactly the balance those four attempts fixed." The
// identical caution applies here. Instead, `aversionFor` is read by
// `motivation.js`'s own `safety` need satisfier — the same real seam
// `heat.worstHeat` already uses (the fifty-third standing rule) — as a
// real, bounded cost to how safe a resident of an affected community
// feels, never a feedback into whether anyone actually fights.
//
// `aversionFor` is relative, not an invented absolute, the same
// discipline `areaStats.povertyLine` and `membership
// .gangMembershipRate` already hold: the real total death count from
// every real mass-casualty event this community has ever had, divided
// by its own real CURRENT population, capped at 1. A community that
// lost a real third of its people to mass-casualty events reads at
// 0.33 real aversion; one untouched by any reads at a real, honest 0.
// No decay over time is invented either — `heat.js`'s own header
// already declines to invent a decay nobody measured for the
// identical reason.

'use strict';

const crime = require('./crime.js');
const behavior = require('./behavior.js');
const policing = require('./policing.js');
const perception = require('./perception.js');
const worldStore = require('./worldStore.js');
const { nextAfter } = require('./nextAfter.js');

const MASS_CASUALTY_MINIMUM_DEATHS = 2;

let nextMassCasualtyEventId = 1;

// **In-memory only, same declared posture `city.hazardRisk`/
// `.healthBaseline` already hold** — no schema column, so a restored
// world loses its own real mass-casualty history and starts clean,
// same as those two. Registered in `idSequences.js` regardless, per
// that file's own rule that every module owning an id counter exposes
// one, so a long-running process never collides an id even though
// nothing here survives a restore today.
function reseedIds(worldState) {
  nextMassCasualtyEventId = nextAfter(worldState.massCasualtyEvents);
  return { nextMassCasualtyEventId };
}

// A real community's own real deaths-to-population share across every
// real mass-casualty event it has ever had — 0 for a community none
// has touched, never null, because "no real event here" is a known
// fact, not an unmeasured one.
function aversionFor(worldState, communityId) {
  if (communityId === null || communityId === undefined) return 0;
  const events = (worldState.massCasualtyEvents || []).filter((e) => e.communityId === communityId);
  if (events.length === 0) return 0;

  const totalDeaths = events.reduce((sum, e) => sum + e.deathIds.length, 0);
  const population = (worldState.npcs || []).filter(
    (n) => n.status === 'active' && n.communityId === communityId,
  ).length;
  if (population <= 0) return 1;
  return Math.max(0, Math.min(1, totalDeaths / population));
}

// Records a real mass-casualty event and its real community
// consequence. `null` for fewer than `MASS_CASUALTY_MINIMUM_DEATHS`
// real deaths, or no real community to attribute it to — this file
// never guesses a community for an event that was not given one.
function recordMassCasualtyEvent(worldState, options = {}) {
  const {
    communityId = null, deathIds = [], perpetratorId = null, tick = worldState.tick ?? 0,
  } = options;

  // Always a real array once this has been called at all -- the same
  // "False, not null" shape this engine's own `property.locked`
  // already holds, so a caller never has to guard against `undefined`
  // on the common no-op path.
  worldState.massCasualtyEvents = worldState.massCasualtyEvents || [];

  if (!Array.isArray(deathIds) || deathIds.length < MASS_CASUALTY_MINIMUM_DEATHS) return null;
  if (communityId === null || communityId === undefined) return null;

  const event = {
    id: nextMassCasualtyEventId++,
    communityId,
    deathIds: [...deathIds],
    tick,
  };
  worldState.massCasualtyEvents.push(event);

  // Every real, living resident other than the dead -- the same
  // "whole community, not just who was standing there" reach this
  // file's own header explains, since several deaths at once is
  // honestly a community-wide fact in a way one isolated death is
  // not.
  const residents = (worldState.npcs || []).filter(
    (n) => n.status === 'active' && n.communityId === communityId && !deathIds.includes(n.id),
  );
  if (residents.length === 0) return event;

  const identifiable = perpetratorId === null ? null : 1 - policing.evasionOf(worldState, perpetratorId);
  const factContent = `mass casualty event in community ${communityId} at tick ${tick}: `
    + `${deathIds.length} dead`;

  for (const resident of residents) {
    behavior.applyStress(worldState, resident.id, crime.WITNESS_STRESS);

    const confidence = identifiable === null
      ? 1
      : perception.receivedConfidence(worldState, resident.id, identifiable);
    worldStore.addKnowledge(worldState, {
      entityId: resident.id,
      subjectEntityId: perpetratorId,
      factType: confidence >= 0.5 ? 'known' : 'assumption',
      factContent,
      confidenceLevel: confidence,
      sourceEntityId: perpetratorId,
      // Word of mouth, the same real rate `crime.js`'s own bystander
      // knowledge already spreads at — not a faster "everyone already
      // knows" broadcast this engine's own `media.js` channels do not
      // license for an unannounced event.
      spreadRate: 0.08,
      distortionLevel: 1 - confidence,
      tick,
    });
  }

  return event;
}

module.exports = {
  MASS_CASUALTY_MINIMUM_DEATHS,
  reseedIds,
  aversionFor,
  recordMassCasualtyEvent,
};
