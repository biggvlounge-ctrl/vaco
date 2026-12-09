// server/agribusiness.js
//
// Closes task #190: "seedless/patented-seed agribusiness control
// restricting real farming + fishing restriction/taxation."
//
// ---------------------------------------------------------------------
// Two real, separately-sourced restrictions, bundled in one task --
// kept as two real holders (a corporation, a government) rather than
// one invented "restriction" abstraction
// ---------------------------------------------------------------------
// "Seedless/patented-seed" is a real, documented agricultural practice
// -- Bowman v. Monsanto Co. (569 U.S. 278, 2013) reached the U.S.
// Supreme Court over exactly this: a patented, genetically-modified
// soybean's own licence terms forbid a farmer from saving and
// replanting its seed, so continued planting requires buying fresh,
// licensed seed every season rather than the ordinary practice of
// saving some of a harvest to plant the next one. A seedless variety
// (seedless watermelon, grapes) is the same real shape from the
// cultivation side: it cannot reliably be propagated from its own
// seed at all, so a grower depends on the breeder for every cycle.
// Both are real; this file models the SHAPE they share -- continued
// access to a crop requires either real employment at the patent
// holder, or a real, paid licence -- never the literal genetics.
//
// "Fishing restriction/taxation" is the other real, documented shape:
// essentially every U.S. state requires a real fishing licence, and
// licence-fee revenue is a real, substantial funding source for state
// fish-and-wildlife management (the federal Dingell-Johnson Act since
// 1950 ties federal aid to it). A government's own real jurisdiction
// restricting who may fish, and taxing that access, is the ordinary
// real-world mechanism -- not an invented post-collapse novelty.
//
// ---------------------------------------------------------------------
// What is genuinely new, and what is reused
// ---------------------------------------------------------------------
// `produce.js#canHarvest`/`.harvest` already gate every primary-
// produce item on a real occupation, tier and skill -- this file adds
// exactly one more real gate on top, for exactly the two items the
// task names (a `category: 'crops'` item for a seed patent, `raw_fish`
// for a fishing restriction), and never duplicates `canHarvest`'s own
// checks: `canHarvestCrop`/`canHarvestFish` both call it first and
// only add their own gate once the base check already passed.
//
// The real payment is the identical claim-before-pay, shortfall-
// becomes-debt ledger shape `fiscalPolicy.issueTicket` already
// established for an unpaid civil fine -- `purchaseSeedLicense` pays
// the patent-holding CORPORATION's own real `assets`/`income` instead
// of a government's, and `purchaseFishingLicense` pays the licensing
// GOVERNMENT's, but the ledger write itself is the same shape, not a
// third invented one.
//
// ---------------------------------------------------------------------
// No new opt-in flag needed
// ---------------------------------------------------------------------
// Unlike `eliteCorporations.js`'s own `config.eliteCorporations`
// flag, this file needs none: `worldState.seedPatents`/
// `.fishingRestrictions` simply do not exist in any world until
// something explicitly calls `patentSeed`/`restrictFishing` --
// `seedPatentHolderOf`/`fishingRestrictionFor` both return `null` on
// an absent or empty array, so `canHarvestCrop`/`canHarvestFish`
// return exactly `produce.canHarvest`'s own unchanged result for
// every world that never calls either, which is every existing test
// and every world generated before this file existed.

'use strict';

const produce = require('./produce.js');
const economy = require('./economy.js');
const politics = require('./politics.js');

//: Flagged interpretive, the same order of magnitude every
//: `*_FEE`/`*_FINE` constant in this engine already uses
//: (`fiscalPolicy.TICKET_FINE`) -- no document gives a real collapse-
//: era seed-royalty or fishing-licence price.
const SEED_LICENSE_FEE = 50;
const FISHING_LICENSE_FEE = 50;

function requireCorporation(worldState, organizationId) {
  const organization = (worldState.organizations || []).find((o) => o.id === organizationId);
  if (!organization || organization.type !== 'corporation') {
    throw new Error(`agribusiness: ${organizationId} is not a real corporation.`);
  }
  return organization;
}

function requireGovernment(worldState, governmentOrganizationId) {
  const government = politics.getGovernment(worldState, Number(governmentOrganizationId));
  if (!government) {
    throw new Error(`agribusiness: ${governmentOrganizationId} is not a real government organization.`);
  }
  return government;
}

// A real claim-before-pay ledger write, identical shape to
// `fiscalPolicy.issueTicket`'s own fine: paid from real current
// savings first, any shortfall becomes real debt rather than
// vanishing or being refused outright.
function payLicenseFee(worldState, { entityId, fee, payeeOrganization, tick }) {
  const previous = economy.getLatestFinances(worldState, entityId);
  const savings = Number(previous?.savings) || 0;
  const paidFromSavings = Math.min(fee, Math.max(0, savings));
  const addedToDebt = fee - paidFromSavings;

  worldState.individualFinances.push({
    entity_id: entityId,
    income: 0,
    savings: savings - paidFromSavings,
    debt: (Number(previous?.debt) || 0) + addedToDebt,
    assets: Number(previous?.assets) || 0,
    tick,
  });

  payeeOrganization.assets = (Number(payeeOrganization.assets) || 0) + fee;
  payeeOrganization.income = (Number(payeeOrganization.income) || 0) + fee;

  return { paidFromSavings, addedToDebt };
}

// ---------------------------------------------------------------------
// Seed patents -- corporation-held, over one real `category: 'crops'`
// produce.js name
// ---------------------------------------------------------------------

// Idempotent by crop name -- re-patenting an already-patented crop
// simply reassigns the holder, the honest real-world equivalent of one
// company's patent being bought out by another.
function patentSeed(worldState, options = {}) {
  const { corporationId, cropName } = options;
  requireCorporation(worldState, corporationId);

  const definition = produce.PRIMARY_PRODUCE[cropName];
  if (!definition || definition.category !== 'crops') {
    throw new Error(`agribusiness.patentSeed: "${cropName}" is not a real crop produce.js tracks.`);
  }

  if (!Array.isArray(worldState.seedPatents)) worldState.seedPatents = [];
  let row = worldState.seedPatents.find((p) => p.cropName === cropName);
  if (row) {
    row.corporationId = corporationId;
  } else {
    row = { cropName, corporationId };
    worldState.seedPatents.push(row);
  }
  return row;
}

// Live, computed (standing rule 3) -- `null` for a crop nothing has
// ever patented, which is every crop in every world that never calls
// `patentSeed` at all.
function seedPatentHolderOf(worldState, cropName) {
  return (worldState.seedPatents || []).find((p) => p.cropName === cropName) || null;
}

function hasSeedLicense(worldState, entityId, cropName) {
  return (worldState.seedLicenses || []).some(
    (l) => l.entityId === entityId && l.cropName === cropName,
  );
}

// Composes `produce.canHarvest` directly -- never a second copy of its
// real occupation/tier/skill gates. The one gate this file adds: a
// patented crop requires real employment AT the patent holder, or a
// real, already-purchased licence. No patent on this crop at all (the
// default, for every world that never calls `patentSeed`) returns the
// base result unchanged.
function canHarvestCrop(worldState, entityId, cropName) {
  const base = produce.canHarvest(worldState, entityId, cropName);
  if (!base.ok) return base;

  const patent = seedPatentHolderOf(worldState, cropName);
  if (!patent) return base;

  const record = economy.getEmployment(worldState, entityId);
  if (record?.employer_organization_id === patent.corporationId) return base;
  if (hasSeedLicense(worldState, entityId, cropName)) return base;

  return {
    ok: false,
    reason: `"${cropName}" seed is patented by organization ${patent.corporationId} -- `
      + 'a real seed licence, or employment there, is required to plant it',
    patentHolderOrganizationId: patent.corporationId,
  };
}

// The real royalty payment. Throws for a crop with no real patent --
// there is nobody real to pay.
function purchaseSeedLicense(worldState, options = {}) {
  const { entityId, cropName, tick = worldState.tick ?? 0 } = options;
  const patent = seedPatentHolderOf(worldState, cropName);
  if (!patent) {
    throw new Error(`agribusiness.purchaseSeedLicense: "${cropName}" has no real patent holder.`);
  }
  const organization = requireCorporation(worldState, patent.corporationId);

  const { paidFromSavings, addedToDebt } = payLicenseFee(worldState, {
    entityId, fee: SEED_LICENSE_FEE, payeeOrganization: organization, tick,
  });

  if (!Array.isArray(worldState.seedLicenses)) worldState.seedLicenses = [];
  if (!hasSeedLicense(worldState, entityId, cropName)) {
    worldState.seedLicenses.push({ entityId, cropName, corporationId: organization.id, tick });
  }

  return {
    entityId, cropName, corporationId: organization.id,
    fee: SEED_LICENSE_FEE, paidFromSavings, addedToDebt,
  };
}

// ---------------------------------------------------------------------
// Fishing restriction + taxation -- government-held, over the one
// real `category: 'fish'` produce.js name
// ---------------------------------------------------------------------

// Idempotent per government -- enacting it twice is a no-op, not a
// second row.
function restrictFishing(worldState, options = {}) {
  const { governmentOrganizationId } = options;
  const government = requireGovernment(worldState, governmentOrganizationId);

  if (!Array.isArray(worldState.fishingRestrictions)) worldState.fishingRestrictions = [];
  let row = worldState.fishingRestrictions.find(
    (r) => r.governmentOrganizationId === government.organization_id,
  );
  if (!row) {
    row = { governmentOrganizationId: government.organization_id };
    worldState.fishingRestrictions.push(row);
  }
  return row;
}

// Live, computed -- the first real restriction whose own government
// jurisdiction (`politics.scopePopulationOf`) actually covers this
// entity, never a world-wide assumption about which government
// applies. `null` for every world that never calls `restrictFishing`.
function fishingRestrictionFor(worldState, entityId) {
  for (const row of worldState.fishingRestrictions || []) {
    const government = politics.getGovernment(worldState, row.governmentOrganizationId);
    if (!government) continue;
    const inJurisdiction = politics.scopePopulationOf(worldState, government)
      .some((n) => n.id === entityId);
    if (inJurisdiction) return row;
  }
  return null;
}

function hasFishingLicense(worldState, entityId, governmentOrganizationId) {
  return (worldState.fishingLicenses || []).some(
    (l) => l.entityId === entityId && l.governmentOrganizationId === governmentOrganizationId,
  );
}

// Same composition discipline as `canHarvestCrop`: `produce.canHarvest`
// runs first, and the one gate added here is a real, already-purchased
// licence once a real restriction covers this entity's own real
// jurisdiction.
function canHarvestFish(worldState, entityId) {
  const base = produce.canHarvest(worldState, entityId, 'raw_fish');
  if (!base.ok) return base;

  const restriction = fishingRestrictionFor(worldState, entityId);
  if (!restriction) return base;
  if (hasFishingLicense(worldState, entityId, restriction.governmentOrganizationId)) return base;

  return {
    ok: false,
    reason: `fishing requires a real licence from government ${restriction.governmentOrganizationId}`,
    governmentOrganizationId: restriction.governmentOrganizationId,
  };
}

// The real licence fee, paid to the restricting government's own real
// `assets`/`income` -- "taxation" is this payment, the identical
// ledger shape `fiscalPolicy.collectTax`/`issueTicket` already uses
// for a government's own treasury, not a second scheme.
function purchaseFishingLicense(worldState, options = {}) {
  const { entityId, governmentOrganizationId, tick = worldState.tick ?? 0 } = options;
  const government = requireGovernment(worldState, governmentOrganizationId);
  const organization = (worldState.organizations || [])
    .find((o) => o.id === government.organization_id);
  if (!organization) {
    throw new Error(`agribusiness: government ${governmentOrganizationId}'s own organization no longer exists.`);
  }

  const { paidFromSavings, addedToDebt } = payLicenseFee(worldState, {
    entityId, fee: FISHING_LICENSE_FEE, payeeOrganization: organization, tick,
  });

  if (!Array.isArray(worldState.fishingLicenses)) worldState.fishingLicenses = [];
  if (!hasFishingLicense(worldState, entityId, organization.id)) {
    worldState.fishingLicenses.push({ entityId, governmentOrganizationId: organization.id, tick });
  }

  return {
    entityId, governmentOrganizationId: organization.id,
    fee: FISHING_LICENSE_FEE, paidFromSavings, addedToDebt,
  };
}

module.exports = {
  SEED_LICENSE_FEE,
  FISHING_LICENSE_FEE,
  patentSeed,
  seedPatentHolderOf,
  canHarvestCrop,
  purchaseSeedLicense,
  restrictFishing,
  fishingRestrictionFor,
  canHarvestFish,
  purchaseFishingLicense,
};
