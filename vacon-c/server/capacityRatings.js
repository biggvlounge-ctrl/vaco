// server/capacityRatings.js
//
// Task #214: "real medical/coroner/law-enforcement capacity rating,
// distinct from presence."
//
// ---------------------------------------------------------------------
// Law enforcement was already real -- this closes the other two
// ---------------------------------------------------------------------
// `policing.js#policingCapacity` already answers "does this city have
// a real police station, condition-weighted, per real resident" and
// already has a real mechanical consequence: it is one of the two real
// sources `policing.investigate` reads for a case's clearance chance.
// That is exactly what "distinct from presence" means -- a station
// existing (presence) is a different claim from a station actually
// having enough real capacity for who lives here (capacity) -- and it
// was already built before this task, just never generalized or
// reported as its own statistic. See `infrastructure
// .capacityRatingFor`'s own header for where that formula now lives.
//
// ---------------------------------------------------------------------
// Medical: the identical real gap, closed the identical real way
// ---------------------------------------------------------------------
// `'hospitals'` is a real `infrastructure.INFRASTRUCTURE_TYPES` entry,
// generated on every city, and `statistics.js#hospital_capacity_per_1k`
// already reports its raw per-1,000 capacity -- but nothing anywhere
// read a condition-weighted, per-resident RATING the way `public_safety`
// already had one, and nothing treated "a hospital building exists" as
// a different claim from "this city's hospitals can actually serve its
// real population." `medicalCapacityOf` is `policingCapacity`'s own
// formula, reused unchanged through `infrastructure.capacityRatingFor`,
// read against `hospitals` instead of `public_safety`. It gets a real
// mechanical consequence too: see `mortality.diseasePressure`'s own
// header for how a low real medical capacity now compounds mortality,
// the identical bounded-multiplier shape that file's own real
// `healthBaseline`/`overdoseBaseline`/technology-era terms already use.
//
// ---------------------------------------------------------------------
// Coroner: there is no real substrate to rate, because there is no
// real occupation or infrastructure type for it anywhere in this
// schema -- so this generalizes across the two real US models rather
// than inventing a third
// ---------------------------------------------------------------------
// Checked directly first: `grep -rln "coroner\|medical examiner"
// server/*.js` returned nothing anywhere in this engine before this
// file. Unlike `public_safety`/`hospitals`, there is no landmark
// category, infrastructure type, or occupation named for death
// investigation at all -- so there is no real presence to measure a
// capacity against, the precondition every other entry in this file's
// own registry (CLAUDE.md) requires before rating anything.
//
// The real, documented fact this engine CAN model without inventing a
// third occupation: every U.S. jurisdiction's death-investigation
// authority is housed in one of exactly two real systems -- an
// ELECTED CORONER (commonly, though not universally, attached to the
// sheriff's office -- the same `public_safety` infrastructure
// `policingCapacity` already rates) or an APPOINTED MEDICAL EXAMINER
// (a physician, housed under public health -- the same `hospitals`
// infrastructure `medicalCapacityOf` already rates). Rather than
// picking one model as universal (which would misdescribe the other
// real half of the country) or averaging the two (which would
// understate a jurisdiction that routes death investigation entirely
// through whichever one it actually has), `coronerCapacityOf` reads
// whichever of the two real capacities this city has the STRONGER
// real reading of -- the honest "this jurisdiction's own death
// investigation goes through whichever real institution actually
// provides it here" answer, not a claim about which model any
// specific real city uses.
//
// **Report-only, on purpose, same posture `political_lean` already
// holds.** No consumer in this engine currently reads cause-of-death
// reliability, body identification, or delayed discovery -- that is
// task #218's ("real attribution tiers") and task #219's ("undiscovered
// deaths") own separate, future scope, named here rather than
// fabricated early. A capacity rating with no consumer yet is exactly
// as declared and honest as `statistics.js`'s own `terrain_and_water`
// entry already is for a real import nothing reads.

'use strict';

const infrastructure = require('./infrastructure.js');

function medicalCapacityOf(worldState, cityId) {
  const residents = infrastructure.residentsOfCity(worldState, cityId);
  return infrastructure.capacityRatingFor(worldState, cityId, residents, 'hospitals');
}

// Lazily required -- `policing.js` requires `crime.js`, which requires
// `mortality.js`, and `mortality.js#diseasePressure` lazily requires
// THIS file for its own medical-capacity term (see that function's
// header), so a top-level require here would close the identical
// cycle this engine's own lazy-require idiom already exists to break.
function coronerCapacityOf(worldState, cityId) {
  // eslint-disable-next-line global-require
  const policing = require('./policing.js');
  const residents = infrastructure.residentsOfCity(worldState, cityId);
  const lawEnforcement = policing.policingCapacity(worldState, cityId, residents);
  const medical = medicalCapacityOf(worldState, cityId);
  if (lawEnforcement === null && medical === null) return null;
  return Math.max(lawEnforcement ?? 0, medical ?? 0);
}

module.exports = {
  medicalCapacityOf,
  coronerCapacityOf,
};
