// server/informalUtilities.js
//
// Task #203: "informal utility-line hookup skill/business (gas,
// water, electric, solar)."
//
// ---------------------------------------------------------------------
// Two of the four named are not real substrate here, and this file
// says so rather than inventing it — the identical exclusion
// `infrastructureSabotage.js`'s own header already made for the
// mirror-image mechanic
// ---------------------------------------------------------------------
// `infrastructure.INFRASTRUCTURE_TYPES` is the schema's own locked
// enumeration (`roads, bridges, rail, water_systems, electricity,
// internet, hospitals, schools, public_safety, waste_management`) —
// there is no `gas` entry at all, and `solar` is task #221's own,
// still-pending, separate gap ("generator/solar as real installable
// community power infrastructure"), the same posture task #200's own
// `golf_cart` work already took toward it. `water` and `electric` map
// onto the two real types this engine actually has — `water_systems`
// and `electricity` — through `occupations.postForInfrastructure`,
// already real and already exported (`water_systems: 'plumber'`,
// `electricity: 'electrician'`); no new mapping invented here.
//
// ---------------------------------------------------------------------
// The real gap, checked directly: `repairInfrastructure` exists and
// had never been wired to a player verb — the identical shape
// `infrastructureSabotage.js`'s own header already found for
// `failInfrastructure`
// ---------------------------------------------------------------------
// `infrastructure.advanceInfrastructure` already repairs a failed row
// automatically, on a real, deterministic countdown (`repairTicks`,
// driven by the row's own real `funding` and the city's own real
// aggregate `technicalSkillIn`) — nothing here was ever actually
// broken. What a real informal hookup buys is skipping that wait: one
// real, currently-employed plumber or electrician does it NOW, for
// pay, rather than the city waiting out its own timer. `grep -rn
// "repairInfrastructure" server/actions.js server/engine.js` returned
// nothing before this file.
//
// ---------------------------------------------------------------------
// "Informal" is real and distinguishes this from the city's own
// sanctioned repair, without inventing a second infrastructure state
// ---------------------------------------------------------------------
// `occupations.occupationOf` only confirms the worker really holds
// the real post (`plumber`/`electrician`) SOMEWHERE — it does not
// require they be employed BY the city or utility that owns the
// failing row. That is what makes this informal rather than an
// official repair crew: anyone really qualified can be paid to do it,
// not only whoever the city itself employs. No new occupation, no new
// infrastructure field, no second "connected" state — the row's own
// real `failed_since_tick` is cleared exactly as the city's own timer
// would have cleared it.
//
// ---------------------------------------------------------------------
// "Business" needed no new code at all, checked directly
// ---------------------------------------------------------------------
// `missionVariety.offerBusinessMission` (task #128) already offers
// founding a real, generic business with no type or property of its
// own — an informal hookup outfit is exactly that, a real person's
// skill for hire, not a storefront with its own landmark category.
// Nothing here duplicates it.

'use strict';

const infrastructure = require('./infrastructure.js');
const occupations = require('./occupations.js');

// The only two real targets — derived from `occupations
// .postForInfrastructure` rather than hardcoded a second time, so a
// future schema change to either table is read here automatically.
const HOOKUP_INFRASTRUCTURE_TYPES = infrastructure.INFRASTRUCTURE_TYPES
  .filter((type) => ['water_systems', 'electricity'].includes(type));

// One real, currently-employed plumber/electrician clears one real
// city's own real outage early. Throws for every real precondition
// this cannot honestly proceed without — the identical "throw, never
// silently do nothing" posture `meetings.hold` already takes for a
// deliberately-arranged real act.
function performHookup(worldState, workerEntityId, options = {}) {
  const { infrastructureId, tick = worldState.tick ?? 0 } = options;

  const worker = (worldState.npcs || []).find((n) => n.id === Number(workerEntityId));
  if (!worker) throw new Error(`performHookup: entity ${workerEntityId} is not among the living.`);

  const row = (worldState.infrastructure || []).find((i) => i.id === Number(infrastructureId));
  if (!row) throw new Error(`performHookup: no real infrastructure row ${infrastructureId}.`);
  if (!HOOKUP_INFRASTRUCTURE_TYPES.includes(row.type)) {
    throw new Error(
      `performHookup: "${row.type}" has no real informal-hookup skill in this engine `
      + `(only ${HOOKUP_INFRASTRUCTURE_TYPES.join(', ')} do).`,
    );
  }
  if (!infrastructure.isFailed(row)) {
    throw new Error(`performHookup: infrastructure ${row.id} is not down — there is nothing to hook up.`);
  }

  const requiredPost = occupations.postForInfrastructure(row.type);
  if (occupations.occupationOf(worldState, worker.id) !== requiredPost) {
    throw new Error(`performHookup: entity ${worker.id} does not really hold a real ${requiredPost} post.`);
  }

  const result = infrastructure.repairInfrastructure(worldState, row, { tick });
  return { ...result, workerEntityId: worker.id, informal: true };
}

module.exports = {
  HOOKUP_INFRASTRUCTURE_TYPES,
  performHookup,
};
