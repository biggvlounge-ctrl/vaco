// server/eliteCorporations.js
//
// Closes task #193: "generate real elite mega-corporations with
// owning families, stockholders, and security staff."
//
// ---------------------------------------------------------------------
// Three real gaps, checked directly rather than assumed
// ---------------------------------------------------------------------
// `organizations.type`'s own schema comment enumerates `corporation`
// alongside `business` — a real, distinct value, already a valid
// `employers` entry across dozens of `occupations.js` rows — and
// `grep -rn "type: 'corporation'" server/*.js` returned nothing at
// all before this file. Every organization this engine has ever
// generated for a mega-employer landmark (`distribution-center`/
// `industrial-plant`, task #74/#75) is `type: 'business'`, with
// `leader_id` left deliberately null — that branch's own comment in
// `worldgen.js` already names why: "giving every organization in this
// engine a real founding leader at generation... is real, separate,
// future work." This is that work, scoped to the one organization
// type the schema already set aside for it.
//
// "Stockholders" needed no new ledger — `investments.js` is already a
// real stake mechanism (`invest`/`stakeOf`/`totalInvestedIn`), built
// and unused for exactly this. An owning family's controlling stake
// and an outside investor's minority one are the same real call,
// `investments.invest`, at different fractions of what the investor
// actually has — never a number invented out of nothing.
//
// "Security staff" needed one real occupation this taxonomy did not
// have: `guard` (SOC 33-3012) is correctional-officer-specific
// (`employers: ['government']`), `surveillance` (SOC 33-9031) is
// gambling-floor-specific. Neither is the real job a warehouse or
// plant actually employs. `occupations.securityGuard` (SOC 33-9032
// "Security Guards") closes it, and `landmarks.js`'s own `distribution`/
// `plant` crews now ask for it — hired the ordinary way, through
// `config.institutionStaffing`'s existing crew-hiring pass, with no
// new hiring mechanism built here.
//
// ---------------------------------------------------------------------
// Real money moved, never invented
// ---------------------------------------------------------------------
// `investAvailableSavings` invests a FRACTION of what the investor's
// own `individual_finances.savings` actually holds — `investments
// .invest` itself already throws if asked for more than that, so this
// is the same claim-before-pay discipline every ledger call in this
// engine holds. An investor with no real savings yet (common for a
// freshly generated resident) contributes nothing and is honestly
// skipped, never backfilled with a plausible number.
//
// ---------------------------------------------------------------------
// Opt-in, same posture as every other generation-time pack
// ---------------------------------------------------------------------
// `config.eliteCorporations` (default `false`, `worldgen.js`) gates
// every call into this file. Off, `distribution-center`/`industrial-
// plant` landmarks fall straight through to the exact unchanged
// generic `type: 'business'` path every existing test already asserts
// against.
//
// `generateOrganization` is injected (never `require('./engine.js')`
// directly) — the identical reason `orgArchetypes.found`'s own header
// gives: this file does not have to close a cycle with the module
// that already requires it.

'use strict';

const investments = require('./investments.js');
const economy = require('./economy.js');
const characterCreation = require('./characterCreation.js');

const MEGA_EMPLOYER_CATEGORIES = ['distribution-center', 'industrial-plant'];

// Flagged interpretive, same posture as every other invented fraction
// in this engine (`investments.DIVIDEND_RATE_PER_TICK`,
// `businesses.STARTUP_CAPITAL_WAGE_MULTIPLE`): no document gives a
// real founder/family/outside-investor split, so these are a
// controlling owner stake, a smaller family stake, and a smaller
// still outside stake — ordered the way "owning family, stockholders"
// names them, never equal.
const OWNER_STAKE_FRACTION = 0.5;
const FAMILY_MEMBER_STAKE_FRACTION = 0.2;
const OUTSIDE_STOCKHOLDER_STAKE_FRACTION = 0.1;

// Real money moved, bounded by what the investor actually has. `null`
// for no real contribution — a stake of nothing is not a stake of
// zero, the same unknown-is-not-zero rule `investments.stakeOf`
// itself already holds.
function investAvailableSavings(worldState, options = {}) {
  const { investorEntityId, targetEntityId, fraction, tick } = options;
  const finances = economy.getLatestFinances(worldState, investorEntityId);
  const savings = Number(finances?.savings ?? 0);
  const amount = Math.floor(savings * fraction);
  if (amount <= 0) return null;
  return investments.invest(worldState, {
    investorEntityId, targetEntityId, category: 'businesses', amount, tick,
  });
}

// Found a real `type: 'corporation'` organization, owned by a real
// resident (`founder_id`/`leader_id`), with that owner's own real
// family (read off `family_memberships`, never a second roster) each
// independently investing whatever real savings they actually hold,
// plus whichever outside residents were handed in as minority
// stockholders.
function foundEliteCorporation(worldState, options = {}) {
  const {
    name, ownerEntityId, generateOrganization, outsideStockholderIds = [],
    tick = worldState.tick ?? 0,
  } = options;

  if (typeof generateOrganization !== 'function') {
    throw new Error(
      'foundEliteCorporation requires options.generateOrganization (engine.generateOrganization).',
    );
  }
  if (!name) throw new Error('foundEliteCorporation requires a name.');
  if (ownerEntityId == null) throw new Error('foundEliteCorporation requires options.ownerEntityId.');

  const owner = (worldState.npcs || []).find((n) => n.id === ownerEntityId);
  if (!owner) throw new Error(`foundEliteCorporation: no living entity ${ownerEntityId}`);

  const organization = generateOrganization({
    name, type: 'corporation', founderId: ownerEntityId, leaderId: ownerEntityId,
  });

  const stockholders = [];
  const ownerRow = investAvailableSavings(worldState, {
    investorEntityId: ownerEntityId, targetEntityId: organization.id,
    fraction: OWNER_STAKE_FRACTION, tick,
  });
  if (ownerRow) stockholders.push(ownerRow);

  const familyId = characterCreation.familyIdFor(worldState, ownerEntityId);
  if (familyId != null) {
    const members = (worldState.familyMemberships || [])
      .filter((m) => m.family_id === familyId && m.entity_id !== ownerEntityId)
      .map((m) => m.entity_id)
      .filter((id) => (worldState.npcs || []).some((n) => n.id === id));
    for (const memberId of members) {
      const row = investAvailableSavings(worldState, {
        investorEntityId: memberId, targetEntityId: organization.id,
        fraction: FAMILY_MEMBER_STAKE_FRACTION, tick,
      });
      if (row) stockholders.push(row);
    }
  }

  for (const outsiderId of outsideStockholderIds) {
    if (!(worldState.npcs || []).some((n) => n.id === outsiderId)) continue;
    const row = investAvailableSavings(worldState, {
      investorEntityId: outsiderId, targetEntityId: organization.id,
      fraction: OUTSIDE_STOCKHOLDER_STAKE_FRACTION, tick,
    });
    if (row) stockholders.push(row);
  }

  return { organization, ownerEntityId, familyId, stockholders };
}

// The real ownership picture, live — standing rule 3's own "computed,
// never stored" discipline, the same posture `getNetWorth`/
// `influenceRatingOf` hold. `null` for anything that is not really a
// `type: 'corporation'` this file founded (a renamed `business` would
// have no real `founder_id`-anchored family to report).
function ownershipOf(worldState, organizationId) {
  const organization = (worldState.organizations || []).find((o) => o.id === organizationId);
  if (!organization || organization.type !== 'corporation') return null;

  const founderId = organization.founder_id ?? null;
  const familyId = founderId != null ? characterCreation.familyIdFor(worldState, founderId) : null;
  const familyMemberIds = new Set(
    familyId != null
      ? (worldState.familyMemberships || [])
        .filter((m) => m.family_id === familyId)
        .map((m) => m.entity_id)
      : [],
  );

  const total = investments.totalInvestedIn(worldState, organizationId);
  const outsideStockholders = [];
  let familyStake = null;
  if (total > 0) {
    let familyTotal = 0;
    for (const row of investments.investmentsIn(worldState, organizationId)) {
      const stake = Number(row.amount) / total;
      if (familyMemberIds.has(row.investor_entity_id)) {
        familyTotal += stake;
      } else {
        outsideStockholders.push({ entityId: row.investor_entity_id, stake });
      }
    }
    familyStake = familyTotal;
  }

  return { organizationId, founderId, familyId, familyStake, outsideStockholders };
}

// Closes task #189, "elite/corporate-owning families restructure and
// retake major markets post-collapse" — reusing three real,
// already-built mechanisms rather than inventing a fourth:
//
// **The loss.** `succession.js#settleEstate`'s own "vacate posts" loop
// already nulls ANY organization's `leader_id` where it equals the
// entity who died — generic, already wired, no new code — so a
// corporation's founder dying to the same collapse-era mortality risk
// everyone else faces already leaves it leaderless. A rival family can
// also simply take it: `control.attempt`'s own `scale: 'organization'`
// branch (`SCALES.organization.seize`) already overwrites `leader_id`
// unconditionally, for ANY organization type, checked directly before
// writing a line of this — a corporation was never a special case
// `control.js` had to be taught about.
//
// **The retake**, for the identical reason: a player directs their own
// family at the real `attempt-takeover` verb (`scale: 'organization',
// locationId: <this corporation's id>`), and `seize` installs whichever
// family's `head_npc_id` the draw favours — the founding family retakes
// it exactly the way any other family would take anything else, not a
// second, elite-specific takeover mechanic.
//
// **What is genuinely new**: a live way to tell a displaced
// corporation from a held one (`displacedFrom`), and the "restructure"
// half the task names separately from "retake" — the founding family's
// surviving members putting real, fresh capital back in, the identical
// `investAvailableSavings` call `foundEliteCorporation` itself already
// makes, re-run rather than reinvented.

// Live, computed (standing rule 3) — never stored. `null` for anything
// that is not really a `type: 'corporation'` this file's own shape
// applies to, or one with no real founder to measure against.
function displacedFrom(worldState, organizationId) {
  const organization = (worldState.organizations || []).find((o) => o.id === organizationId);
  if (!organization || organization.type !== 'corporation') return null;

  const founderId = organization.founder_id ?? null;
  const familyId = founderId != null ? characterCreation.familyIdFor(worldState, founderId) : null;
  if (familyId == null) return null;

  const currentLeaderId = organization.leader_id ?? null;
  const currentLeaderFamilyId = currentLeaderId != null
    ? characterCreation.familyIdFor(worldState, currentLeaderId)
    : null;

  return {
    organizationId,
    familyId,
    currentLeaderId,
    // No real leader at all (vacated, e.g. by a death) counts as
    // displaced too — "retaking" a vacant corporation is as real a
    // case as dispossessing a rival, and `control.attempt`'s own
    // `seize` handles both identically.
    displaced: currentLeaderId == null || currentLeaderFamilyId !== familyId,
  };
}

// The founding family's surviving members re-invest whatever real
// savings they actually have left, growing (or rebuilding) their real
// stake — never a windfall handed to them, the same claim-before-pay
// discipline `investAvailableSavings` already holds. Works whether the
// family currently holds the corporation or not: restructuring their
// own capital is independent of who the real `leader_id` happens to be
// right now, and a family that has just retaken a corporation with
// nothing left to invest still gets an honest, empty result rather
// than a fabricated one.
function restructure(worldState, options = {}) {
  const { organizationId, tick = worldState.tick ?? 0 } = options;

  const organization = (worldState.organizations || []).find((o) => o.id === organizationId);
  if (!organization || organization.type !== 'corporation') {
    throw new Error(`restructure: ${organizationId} is not a real corporation`);
  }

  const founderId = organization.founder_id ?? null;
  const familyId = founderId != null ? characterCreation.familyIdFor(worldState, founderId) : null;
  if (familyId == null) return { organizationId, familyId: null, stockholders: [] };

  const memberIds = [
    founderId,
    ...(worldState.familyMemberships || [])
      .filter((m) => m.family_id === familyId && m.entity_id !== founderId)
      .map((m) => m.entity_id),
  ].filter((id) => (worldState.npcs || []).some((n) => n.id === id));

  const stockholders = [];
  for (const memberId of memberIds) {
    const fraction = memberId === founderId ? OWNER_STAKE_FRACTION : FAMILY_MEMBER_STAKE_FRACTION;
    const row = investAvailableSavings(worldState, {
      investorEntityId: memberId, targetEntityId: organizationId, fraction, tick,
    });
    if (row) stockholders.push(row);
  }

  return { organizationId, familyId, stockholders };
}

module.exports = {
  MEGA_EMPLOYER_CATEGORIES,
  OWNER_STAKE_FRACTION,
  FAMILY_MEMBER_STAKE_FRACTION,
  OUTSIDE_STOCKHOLDER_STAKE_FRACTION,
  investAvailableSavings,
  foundEliteCorporation,
  ownershipOf,
  displacedFrom,
  restructure,
};
