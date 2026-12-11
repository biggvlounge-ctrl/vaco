// server/hitLocation.js
//
// Task #226, first half -- "hit-location damage." No document names
// this phrase (`grep -rln "hit.location\|hitLocation" *.md` finds
// nothing), so this is the same real-gap-finding discipline as tasks
// #220-#224, not a literal citation.
//
// ---------------------------------------------------------------------
// Deliberately a layer ON TOP of an already-decided severity, never
// an input to it
// ---------------------------------------------------------------------
// `groupFights.js#severityFor` already decides dead/injured/unharmed
// from a real, measured margin-plus-bloodlust model — the seventeenth
// standing rule's own four-measured-attempt case study, calibrated
// against this engine's real distributions. Grafting a new weight
// into `DEATH_MARGIN_WEIGHT`/`INJURED_MARGIN_WEIGHT` to account for
// "where the blow landed" would risk re-breaking exactly the balance
// that work fixed, without equivalent measurement — the same caution
// `crimeHotspotPacks.js`/`countryPacks.js`/`regionalTemperamentPacks
// .js` already name for the identical mechanism, one file over.
//
// So this file never touches whether a fight hurts somebody. It only
// answers, for a hit that has ALREADY been decided to hurt somebody,
// two further real questions: where did it land, and did real,
// equipped, undamaged protection covering that spot turn it aside.
// `downgradeForLocation` can only ever soften an already-decided
// severity by exactly one step (dead -> injured, injured ->
// unharmed) — deterministically, once the location is drawn, never a
// second probability layered on the first.
//
// ---------------------------------------------------------------------
// The anatomical weights are a real, cited convention, not a guess
// ---------------------------------------------------------------------
// There is nothing of THIS engine's own to measure against — a hit
// location has never been drawn here before, so there is no internal
// distribution the seventeenth standing rule's own method could check
// against. The honest reference is the real external one:  Wallace's
// "Rule of Nines", the clinical convention for apportioning an adult
// body's surface area (head+neck 9%, each arm 9%, anterior+posterior
// trunk 36%, each leg 18%, perineum 1%), bucketed into this file's
// three real locations: head 9%, torso 37% (trunk, plus the 1%
// perineum rounding), limbs 54% (both arms, both legs).

'use strict';

const { seededDraw } = require('./seeded.js');
const inventory = require('./inventory.js');

const HIT_LOCATIONS = ['head', 'torso', 'limbs'];
const HIT_LOCATION_WEIGHTS = { head: 9, torso: 37, limbs: 54 };

// Real §26 `protection`-category items that are DEFENSIVE rather than
// offensive — `salvage.js`'s own `blade`/`club`/`zip_gun`/`shank`
// share the category but are weapons, the identical reason
// `weapons.js#FIREARM_NAMES` has to name firearms by NAME within that
// same category rather than by category alone. `shield` is the one
// real defensive item this engine has ever built — held in front of
// the body, so it covers the torso, not the head or limbs.
const PROTECTIVE_COVERAGE = {
  shield: ['torso'],
};

// Flagged interpretive, same posture as every other hand-chosen game-
// balance constant in this registry with nothing of this engine's own
// to measure against (`control.SHARED_UNDERTAKING`,
// `characterCreation.MAX_COUSINS_PER_AUNT_UNCLE`): chosen so a real
// shield survives several real absorbed hits before failing outright,
// never a single one.
const WEAR_PER_HIT_ABSORBED = 5;

// Seeded on the real occasion (§88) — the fight, the tick, and WHICH
// loser — never on identity alone, so two different losers in the
// same fight draw independently.
function hitLocationFor(worldState, { entityId, tick, contestId = null }) {
  const draw = seededDraw([
    worldState.seed ?? 'world', 'hit-location', contestId, tick, entityId,
  ]) * 100;
  let cumulative = 0;
  for (const location of HIT_LOCATIONS) {
    cumulative += HIT_LOCATION_WEIGHTS[location];
    if (draw < cumulative) return location;
  }
  return HIT_LOCATIONS[HIT_LOCATIONS.length - 1];
}

// The one real write: a severity already decided by
// `groupFights.js#severityFor`, softened by exactly one step if real,
// equipped, undamaged protection covers the real location this hit
// drew. `null`/`null` for `hitLocation`/`absorbedBy` on an already-
// unharmed outcome — there was no hit to locate.
function downgradeForLocation(worldState, options = {}) {
  const { entityId, severity, tick, contestId = null } = options;
  if (severity === 'unharmed') return { severity, hitLocation: null, absorbedBy: null };

  const hitLocation = hitLocationFor(worldState, { entityId, tick, contestId });

  const equipped = inventory.equippedItems(worldState, entityId).find((holding) => {
    const coverage = PROTECTIVE_COVERAGE[holding.item_name];
    return coverage && coverage.includes(hitLocation) && Number(holding.condition) > 0;
  });

  if (!equipped) return { severity, hitLocation, absorbedBy: null };

  equipped.condition = Math.max(0, Number(equipped.condition) - WEAR_PER_HIT_ABSORBED);

  const downgraded = severity === 'dead' ? 'injured' : 'unharmed';
  return { severity: downgraded, hitLocation, absorbedBy: equipped.item_name };
}

module.exports = {
  HIT_LOCATIONS,
  HIT_LOCATION_WEIGHTS,
  PROTECTIVE_COVERAGE,
  WEAR_PER_HIT_ABSORBED,
  hitLocationFor,
  downgradeForLocation,
};
