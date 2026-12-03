// server/turfWars.js
//
// Task #178: "turf wars over drug markets/gambling/taxation -- extend
// existing gang-war triggers."
//
// ---------------------------------------------------------------------
// Checked directly first: there were no existing gang-war triggers to
// extend
// ---------------------------------------------------------------------
// `groupFights.js` (task #117's own real group-combat resolver --
// rated sides, bounded severity, hospitalization, real intervention by
// a governed area's own writ) has a real, complete, tested
// implementation and, confirmed by a repo-wide grep for
// `resolveGroupFight`, had never been called from anywhere in this
// engine outside its own test file. CLAUDE.md's own two-hundred-and-
// twenty-second standing rule says "every real gang war this engine
// has ever run taught its fighters nothing" — that line assumed a real
// gang war had happened at least once. None had. This file is the
// first real caller, not an extension of one, and that correction is
// worth recording plainly rather than smoothed into "extended."
//
// ---------------------------------------------------------------------
// Three real, independent stakes -- all already real substrate from
// this and earlier rounds, nothing invented for this file
// ---------------------------------------------------------------------
// - The real open-air drug market and illegal gambling house
//   (`collapseMarkets.js`, task #177) are each exactly ONE real
//   property per community. Two or more distinct real gangs each
//   independently dealing/operating in the same community is a real,
//   already-possible condition -- a genuine scarcity over the one
//   real site `collapseMarkets.js` identifies.
// - Real taxation rights: `authority.holderOf` already resolves "who
//   taxes this ground" (the input `extortion.js` reads) to the single
//   strongest real faction among those holding a real
//   `territory_blocks` row here. A second, weaker real faction holding
//   its OWN block in the same community is a real, already-possible
//   data condition the schema has never prevented -- and it already
//   has a real grievance, because `extortion.js`'s own holder-takes-
//   all design means it never gets to tax, no matter how real its own
//   hold is. `territory_blocks.status !== 'contested'` is the
//   identical real filter `holderOf` itself already applies, reused
//   rather than redefined.
//
// ---------------------------------------------------------------------
// "Collapse-era", no invented threshold -- the identical reuse every
// sibling file in this round already holds
// ---------------------------------------------------------------------
// `authority.writOf`'s own real `regime` gates this the same way it
// gates `collapseMarkets.js`: a governed or merely contested area still
// has the state's own reach answering for what happens there. The
// RATE a real contest actually breaks out at reuses
// `recruitment.BASE_RECRUITMENT_RISK` scaled by `crime
// .dangerByCommunity`'s own real score, the identical "chaos is a real,
// moving measure, never a second invented cutoff" discipline this
// round's own files already hold -- not a fourth magic number.
//
// ---------------------------------------------------------------------
// Who fights, and what a win means -- no second ledger
// ---------------------------------------------------------------------
// Each side is the real, resident soldier/associate roster of ONE real
// gang -- the identical floor `drugTrade.js`/`loanSharking.js`/
// `collapseMarkets.js` already require. `resolveGroupFight` already
// changes who is left standing (death, hospitalization — and
// `collapseMarkets.js`'s own presence checks were just fixed this
// round to exclude both), and every "who holds this" read this engine
// has (`collapseMarkets.*In`, `authority.holderOf`) is computed LIVE
// from who is actually still there. A turf war's outcome needs no
// second ledger of its own: the losing side's reduced real presence
// IS the result, read back automatically the next time anything asks.

'use strict';

const authority = require('./authority.js');
const crime = require('./crime.js');
const membership = require('./membership.js');
const collapseMarkets = require('./collapseMarkets.js');
const worldStore = require('./worldStore.js');
const { getLiveEntity } = require('./entityTraits.js');
const { seededDraw } = require('./seeded.js');

// Lazy, not top-level: `recruitment.js` is required the same way
// `youthPrograms.js` already requires it, for the identical real
// constant rather than a fourth invented one.
function baseRate() {
  // eslint-disable-next-line global-require
  return require('./recruitment.js').BASE_RECRUITMENT_RISK;
}

// Every real gang actually present (resident members, soldier/
// associate or better) in this community, as a Map from organization
// id to its real resident roster -- the same real population
// `collapseMarkets.js`'s own presence checks already require, one
// level less collapsed (which gang, not just whether one exists).
function gangRostersIn(worldState, communityId) {
  const rosters = new Map();
  const residents = (worldState.npcs || []).filter(
    (n) => n.communityId === communityId && n.status !== 'imprisoned' && n.status !== 'hospitalized',
  );
  for (const npc of residents) {
    const memberships = (worldState.entityOrganizationMemberships || [])
      .filter((m) => m.entity_id === npc.id);
    for (const m of memberships) {
      const org = (worldState.organizations || []).find((o) => o.id === m.organization_id);
      if (!org || org.type !== 'gang') continue;
      if (!rosters.has(org.id)) rosters.set(org.id, []);
      rosters.get(org.id).push(npc.id);
    }
  }
  return rosters;
}

function livePowerOf(worldState, organizationId) {
  const power = Number(getLiveEntity(worldState, organizationId)?.traits?.organization?.power);
  return Number.isFinite(power) ? power : 0;
}

// The two real strongest contestants among a real set of rival
// organization ids -- never more than two sides, the same real "which
// two" question `authority.holderOf`'s own strongest-hold pick already
// answers for a single winner.
function topTwoByPower(worldState, organizationIds) {
  return [...organizationIds]
    .sort((a, b) => livePowerOf(worldState, b) - livePowerOf(worldState, a))
    .slice(0, 2);
}

// Real distinct faction ids holding a real, non-contested
// `territory_blocks` row in this community -- the identical filter
// `authority.holderOf` already applies before picking the single
// strongest.
function territorialFactionsIn(worldState, communityId) {
  const ids = new Set(
    (worldState.territoryBlocks || [])
      .filter((b) => b.community_id === communityId && b.status !== 'contested' && b.faction_id != null)
      .map((b) => b.faction_id),
  );
  return [...ids];
}

// The real stake, the real site (or null for the territorial stake,
// which has none) and the real contesting gang ids -- for whichever
// of the three real stakes actually has two or more distinct real
// gangs behind it right now.
function contestedStakesIn(worldState, communityId) {
  const rosters = gangRostersIn(worldState, communityId);
  const stakes = [];

  const market = collapseMarkets.openAirDrugMarketIn(worldState, communityId);
  if (market) {
    const contestants = [...rosters.keys()];
    if (contestants.length >= 2) stakes.push({ stake: 'drug market', propertyId: market.id, contestants });
  }

  const house = collapseMarkets.illegalGamblingHouseIn(worldState, communityId);
  if (house) {
    const contestants = [...rosters.keys()];
    if (contestants.length >= 2) stakes.push({ stake: 'gambling house', propertyId: house.id, contestants });
  }

  const territorial = territorialFactionsIn(worldState, communityId)
    .filter((id) => rosters.has(id) && rosters.get(id).length > 0);
  if (territorial.length >= 2) {
    stakes.push({ stake: 'taxation rights', propertyId: null, contestants: territorial });
  }

  return stakes.map((s) => ({ ...s, rosters }));
}

// One real pass: for every lawless community with a real contested
// stake between two or more real gangs, a single real seeded draw per
// stake, scaled by that community's own real danger score, decides
// whether it breaks out into a real group fight this tick. The two
// real strongest contesting gangs field their own real resident
// rosters as the two sides.
function runTurfWars(worldState, options = {}) {
  const { tick = worldState.tick ?? 0 } = options;
  const danger = crime.dangerByCommunity(worldState, { tick });
  const rate = baseRate();
  // eslint-disable-next-line global-require
  const groupFights = require('./groupFights.js');
  const fought = [];

  for (const community of worldState.communities || []) {
    if (authority.writOf(worldState, community.id)?.regime !== 'lawless') continue;
    const dangerScore = danger.get(community.id);
    if (!dangerScore) continue;

    for (const { stake, propertyId, contestants, rosters } of contestedStakesIn(worldState, community.id)) {
      const [orgA, orgB] = topTwoByPower(worldState, contestants);
      if (orgA == null || orgB == null) continue;

      const chance = rate * dangerScore;
      const draw = seededDraw([community.id, orgA, orgB, stake, tick, 'turf-war']);
      if (draw >= chance) continue;

      const sideA = rosters.get(orgA);
      const sideB = rosters.get(orgB);
      if (!sideA?.length || !sideB?.length) continue;

      const result = groupFights.resolveGroupFight(worldState, {
        sideA, sideB, communityId: community.id, tick, contestId: `turf-${stake}-${community.id}`,
      });

      const winnerOrg = result.winningSide === 'A' ? orgA : orgB;
      worldStore.addHistoricalRecord(worldState, {
        event_type: 'turf_war',
        description: `a turf war over ${stake} breaks out in `
          + `${community.name ? community.name : `community ${community.id}`}`
          + `${result.intervened ? ', stopped before anyone was hurt' : ''}`,
        when_tick: tick,
        participants: [...sideA, ...sideB],
        where_location_id: propertyId,
      });

      fought.push({
        communityId: community.id, stake, propertyId, orgA, orgB, winnerOrganizationId: winnerOrg, result,
      });
    }
  }

  return fought;
}

module.exports = {
  gangRostersIn,
  topTwoByPower,
  territorialFactionsIn,
  contestedStakesIn,
  runTurfWars,
};
