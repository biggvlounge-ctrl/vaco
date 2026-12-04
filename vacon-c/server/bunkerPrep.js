// server/bunkerPrep.js
//
// Task #181: "collapse-era military/elite bunker-prep lore + returning
// members who become targets."
//
// ---------------------------------------------------------------------
// Checked directly first, the same discipline task #131's own
// `dev-docs/GOVERNMENT_RETURN_LORE.md` already held for its five
// beats: what does "bunker-prep" actually compose, out of substrate
// this engine already has, rather than a new invented mechanic?
// ---------------------------------------------------------------------
// A real person getting ready to hole up during a collapse does three
// real things this engine already models separately, and nothing
// ties them together: secures the building (`property.js`'s own real
// `locked` field, task #100), stockpiles survival goods
// (`inventory.holdingsOf`, against the real `food`/`water`/`medicine`/
// `protection` categories `items.js`'s own §26 `TRADE_CATEGORIES`
// already enumerates — `protection` covers the real firearm/ammo
// items `weapons.js` registers), and is the kind of person with a
// real reason to expect trouble before anyone announces it — a
// serving or formerly-serving member of a real military branch
// (`employment_records.position` `officer`/`enlisted` at an
// organization whose `archetype` is one of `militaryRanks.BRANCHES`,
// task #180's own substrate). `bunkerProfileFor` reports all three as
// real, never-stored facts about one property, the same posture every
// other derived rollup in this engine already holds (standing rule
// 3) — never a new `is_bunker` flag, and never an invented "how
// prepared is prepared enough" cutoff (the seventeenth standing
// rule's own warning against a threshold nobody measured): the
// numbers are reported, and whoever reads them decides what counts.
//
// ---------------------------------------------------------------------
// "Returning members" — a real fact this engine could already derive
// and had never been asked to
// ---------------------------------------------------------------------
// `economy.endEmployment`'s own header says plainly why there is no
// `end_tick` column: "the engine must READ it, and nothing does." This
// file does not add one, for the identical reason — a returning
// member is identified structurally, from facts the schema already
// carries: the MOST RECENT employment record a living entity ever
// held at a real military-branch organization, as `officer` or
// `enlisted`, with `status: 'ended'`. No new field, no new timestamp,
// no guess at how long "recently" means.
//
// ---------------------------------------------------------------------
// "Who become targets" — confirmed against the real mechanism that
// already exists, not a second one invented beside it
// ---------------------------------------------------------------------
// `crime.js#runDeprivationCrime` already picks, per community, "the"
// real target worth stealing from — whoever's real net worth
// (`economy.getNetWorth`) is highest and clears the real poverty line.
// A returning member who comes home with real savings, a real held
// firearm, or a real bunker-prepped property is already exactly the
// kind of person that existing, generic mechanism would pick, with no
// new selection logic needed — see `test/bunker-prep.test.js`'s own
// proof of this composition. This file adds the one real fact that
// mechanism had no way to ask for before now (who actually just came
// home from real service), not a second, competing notion of
// "target."

'use strict';

const items = require('./items.js');
const inventory = require('./inventory.js');
const militaryRanks = require('./militaryRanks.js');

// The real categories a person actually preparing to hole up draws
// from — §26's own `food`/`water`/`medicine`, plus `protection` (the
// real firearm/ammunition category `weapons.js` registers everything
// armed under). Never a fifth, invented "bunker supplies" category.
const STOCKPILE_CATEGORIES = ['food', 'water', 'medicine', 'protection'];

function isRealBranchEmploymentRecord(worldState, record) {
  if (record.position !== 'officer' && record.position !== 'enlisted') return false;
  const org = (worldState.organizations || []).find((o) => o.id === record.employer_organization_id);
  return militaryRanks.isRealBranch(org?.archetype);
}

// Whether this entity has ever really held a real `officer`/`enlisted`
// post at one of the five real branches — active or ended, service
// past or present, same single real fact `membership.militaryRankFor`
// already reads the CURRENT half of.
function isRealMilitaryMember(worldState, entityId) {
  return (worldState.employmentRecords || []).some(
    (r) => r.entity_id === entityId && isRealBranchEmploymentRecord(worldState, r),
  );
}

// Real, unequipped survival-category holdings, summed by quantity —
// never a value or a readiness score, just the real count a caller
// can judge for themselves.
function stockpileQuantityOf(worldState, entityId) {
  return inventory.holdingsOf(worldState, entityId)
    .filter((h) => !h.equipped)
    .reduce((sum, holding) => {
      const category = items.findItem(worldState, holding.item_name)?.category;
      return STOCKPILE_CATEGORIES.includes(category) ? sum + (Number(holding.quantity) || 0) : sum;
    }, 0);
}

// A real property's own bunker-prep facts, composed from three
// substrates that already existed and had never been read together.
// `null` for no real property — never a zero that would read as "an
// unprepared bunker" instead of "not a real property at all."
function bunkerProfileFor(worldState, propertyId) {
  const property = (worldState.properties || []).find((p) => p.id === propertyId);
  if (!property) return null;

  const occupants = Array.isArray(property.occupants) ? property.occupants : [];
  const stockpileQuantity = occupants.reduce(
    (sum, entityId) => sum + stockpileQuantityOf(worldState, entityId), 0,
  );
  const militaryOccupantIds = occupants.filter((entityId) => isRealMilitaryMember(worldState, entityId));

  return {
    propertyId,
    locked: !!property.locked,
    stockpileQuantity,
    militaryOccupantIds,
    preparedByMilitaryMember: militaryOccupantIds.length > 0,
  };
}

// Every living entity whose MOST RECENT real employment record at one
// of the five real branches has `status: 'ended'` — a returning
// member, structurally, from facts the schema already carries. Never
// a time window: "how long ago" is not asked, the same way
// `membership.gangTierFor`'s own `enforcer` check never asks how long
// somebody has held that position, only whether they hold it now.
function returningMembersOf(worldState) {
  const latestByEntity = new Map();
  for (const record of worldState.employmentRecords || []) {
    if (!isRealBranchEmploymentRecord(worldState, record)) continue;
    const existing = latestByEntity.get(record.entity_id);
    if (!existing || record.id > existing.id) latestByEntity.set(record.entity_id, record);
  }

  const livingIds = new Set((worldState.npcs || []).map((n) => n.id));
  return [...latestByEntity.values()]
    .filter((record) => record.status === 'ended' && livingIds.has(record.entity_id))
    .map((record) => record.entity_id);
}

module.exports = {
  STOCKPILE_CATEGORIES,
  isRealMilitaryMember,
  stockpileQuantityOf,
  bunkerProfileFor,
  returningMembersOf,
};
