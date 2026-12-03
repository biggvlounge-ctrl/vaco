// server/prisonLabor.js
//
// Task #140, part (2): "prison labor producing a real product."
// `justice.imprison`/`inmatesOf` are real (task #43's penitentiary
// inventory already reads them); nothing had inmates PRODUCE anything.
//
// ---------------------------------------------------------------------
// The real product, and why it is institutional rather than personal
// ---------------------------------------------------------------------
// U.S. Federal Prison Industries (UNICOR) and most state prison
// industries programs are real, documented, and their best-known
// output is office/institutional furniture (along with license
// plates, which has no item in this engine's catalogue).
// `salvage.PRODUCTS.furniture` already exists, category `materials`,
// `origin: 'producible'` -- no new item is invented, the same
// direct-reuse move `weapons.js` already made pointing at
// `salvage.js`'s own `zip_gun` recipe rather than a second crafting
// system.
//
// This is deliberately NOT routed through `salvage.canMake`/`make`,
// which consumes materials from the CRAFTER's own personal inventory
// -- an incarcerated person realistically holds none of the raw
// materials a furniture recipe calls for. Real prison industries
// supply the materials and the workshop; the labor is the inmate's
// own. `produceInPrison` is therefore closer in shape to
// `produce.js#harvest` (an occupation-gated give with no personal
// material cost) than to `salvage.make`, which is exactly the
// precedent this task's own description points at.
//
// ---------------------------------------------------------------------
// The gate is real incarceration, not a second occupation record
// ---------------------------------------------------------------------
// `justice.inmatesOf(worldState, prisonPropertyId)` is the real,
// already-existing roster of who is actually, currently serving time
// at one real prison property -- the honest gate, rather than
// inventing a parallel "inmate worker" employment record the way a
// free civilian's job already has one. The inmate is never this
// verb's own actor, though: `actions.js`'s dispatcher already refuses
// every action from an imprisoned player outright, so a real guard or
// warden assigns the labor instead -- see `produceInPrison`'s own
// header below.
//
// ---------------------------------------------------------------------
// The product belongs to the institution, not the inmate -- and
// moving it onward reuses the real market, never a second one
// ---------------------------------------------------------------------
// The produced furniture is given to the prison's own real operating
// organization (`properties.operating_organization_id`, already read
// by `justice.js` to staff a prison's own CO posts) rather than to the
// inmate personally -- `inventory.give` requires a LIVING entity
// holder (`assertLiving`), and an organization is not one, so crediting
// the institution means crediting whichever real, living staff member
// currently holds that prison's own warden post, the identical
// resolution `penitentiary.js` already uses to name who runs a prison.
// Selling the result is real, existing `trade.js`/`barter.js` market
// machinery once it is held -- this file adds no second economy.

'use strict';

const justice = require('./justice.js');
const inventory = require('./inventory.js');
const salvage = require('./salvage.js');

const PRISON_LABOR_PRODUCT = 'furniture';

// The real, living person who currently holds this prison's own
// warden post -- the identical resolution `penitentiary.js#describe
// Prison` already uses, not a second lookup for the same fact.
function wardenOf(worldState, prisonProperty) {
  if (!prisonProperty.operating_organization_id) return null;
  const record = (worldState.employmentRecords || []).find(
    (r) => r.status === 'active' && r.position === 'warden'
      && r.employer_organization_id === prisonProperty.operating_organization_id,
  );
  if (!record) return null;
  return (worldState.npcs || []).find((n) => n.id === record.entity_id && n.status === 'active') || null;
}

// **Assigned, never self-initiated.** `actions.js`'s own player
// dispatcher already refuses every action from an imprisoned player
// outright ("a player serving a sentence cannot act") -- the inmate
// cannot be this verb's own actor. Real prison labor is staff-assigned
// too, so `assignerEntityId` must hold a real, active `guard` or
// `warden` post at this same prison -- the identical two real
// positions `justice.js`'s own `['guard', 'warden']` CO-trust check
// already names, reused rather than a third invented post.
function produceInPrison(worldState, assignerEntityId, inmateEntityId, prisonPropertyId, options = {}) {
  const { tick = worldState.tick ?? 0 } = options;

  const prisonProperty = (worldState.properties || [])
    .find((p) => p.id === Number(prisonPropertyId) && p.landmark_category === 'prison');
  if (!prisonProperty) {
    throw new Error(`prisonLabor.produceInPrison: no real prison property ${prisonPropertyId}.`);
  }

  const isStaff = (worldState.employmentRecords || []).some(
    (r) => r.status === 'active' && ['guard', 'warden'].includes(r.position)
      && r.entity_id === assignerEntityId
      && r.employer_organization_id === prisonProperty.operating_organization_id,
  );
  if (!isStaff) {
    throw new Error(`prisonLabor.produceInPrison: entity ${assignerEntityId} holds no real, active guard/warden post at this prison.`);
  }

  const inmateIds = justice.inmatesOf(worldState, prisonProperty.id);
  if (!inmateIds.includes(Number(inmateEntityId))) {
    throw new Error(`prisonLabor.produceInPrison: entity ${inmateEntityId} is not a real, currently serving inmate at this prison.`);
  }

  const warden = wardenOf(worldState, prisonProperty);
  if (!warden) {
    throw new Error(`prisonLabor.produceInPrison: prison ${prisonPropertyId} has no real, active warden to credit the output to.`);
  }

  salvage.registerItems(worldState);
  const given = inventory.give(worldState, {
    entityId: warden.id, itemName: PRISON_LABOR_PRODUCT, quantity: 1, tick,
  });

  return {
    prisonPropertyId: prisonProperty.id, inmateEntityId: Number(inmateEntityId), wardenEntityId: warden.id, given,
  };
}

module.exports = {
  PRISON_LABOR_PRODUCT,
  wardenOf,
  produceInPrison,
};
