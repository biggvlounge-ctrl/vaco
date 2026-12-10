// server/missionVariety.js
//
// Direct-reuse gameplay missions, by direct instruction ("It should be
// a business mission. It should be a barter mission... recruiting
// mission. It should be a spy mission... collaboration mission with
// another crew or organization"). Checked each one against the real
// engine before writing anything — the nineteenth standing rule's own
// discipline, applied here a third time.
//
// Three of the seven named in that instruction (business, drug,
// extortion) are NOT thin wrappers the way the other four are: checked
// directly, `businesses.foundBusiness`, `drugTrade.produceMarijuana`/
// `convertCrack`/`importSubstance`, and `extortion.runExtortion` all
// have no real player-facing verb at all — `grep -rn "foundBusiness\|
// produceMarijuana\|convertCrack\|importSubstance" server/actions.js
// server/engine.js` returns nothing. A "business mission" or "drug
// mission" that pointed at them would be pointing at a verb a player
// cannot actually call, which is the eleventh standing rule's own
// trap one layer up (a generator nothing calls, here a mission over a
// verb nothing routes to). Those three are left for their own round,
// named rather than silently skipped — see CLAUDE.md's own entry for
// this file.
//
// The four built here each route to a REAL, ALREADY player-facing
// verb, checked one at a time rather than assumed:
//   - recruit    → `call-meeting` with purpose `'recruit'` (real,
//                  `meetings.js`'s own PURPOSES table)
//   - alliance   → `call-meeting` with purpose `'form alliance'`
//                  (same table, same verb)
//   - spy        → `send-spy` (real, `espionage.sendSpy`)
//   - barter     → `trade` (real, `barter.exchange`) — the player's
//                  own existing trade path; this file's only addition
//                  is NAMING a real opportunity to use it on, not a
//                  new trade mechanic.
//
// Every function here follows the identical shape every other
// offer*Mission in this codebase already uses: returns `null` on an
// honest unmet precondition, never throws except for a bad entity id,
// and anchors at a real property via `missions.generateMission`
// (never a mission "about nothing").

const missions = require('./missions.js');
const membership = require('./membership.js');
const recruitment = require('./recruitment.js');
const mortality = require('./mortality.js');
const economy = require('./economy.js');
const inventory = require('./inventory.js');
const items = require('./items.js');
const produce = require('./produce.js');
const travel = require('./travel.js');
const vehicles = require('./vehicles.js');
const geo = require('./geo.js');
const nomadic = require('./nomadic.js');
const camps = require('./camps.js');
const control = require('./control.js');
const authority = require('./authority.js');
const extortion = require('./extortion.js');
const businesses = require('./businesses.js');
const drugTrade = require('./drugTrade.js');
const property = require('./property.js');
const knowledge = require('./knowledge.js');
const occupations = require('./occupations.js');
const subGovernment = require('./subGovernment.js');
const loanSharking = require('./loanSharking.js');
const surveillance = require('./surveillance.js');
const eliteCorporations = require('./eliteCorporations.js');
const eliteOperations = require('./eliteOperations.js');
const infrastructure = require('./infrastructure.js');
const informalUtilities = require('./informalUtilities.js');

const MISSION_RECRUIT_REWARD = 40;
const MISSION_ALLIANCE_REWARD = 40;
const MISSION_SPY_REWARD = 40;
const MISSION_BARTER_REWARD = 40;
const MISSION_HUNT_REWARD = 40;
const MISSION_TRAVEL_REWARD = 40;
const MISSION_NOMADIC_REWARD = 40;
const MISSION_EXPANSION_REWARD = 40;
const MISSION_EXTORTION_REWARD = 40;
const MISSION_BUSINESS_REWARD = 40;
const MISSION_DRUG_REWARD = 40;
const MISSION_RAILWAY_REWARD = 40;
const MISSION_ENCOUNTER_REWARD = 40;
const MISSION_STALLED_VEHICLE_REWARD = 40;
const MISSION_TERRITORY_REWARD = 40;
const MISSION_DIPLOMACY_REWARD = 40;
const MISSION_BETTING_REWARD = 40;
const MISSION_COMMUNITY_STRUCTURE_REWARD = 40;
const MISSION_POLICING_REWARD = 40;
const MISSION_INSTALL_CAMERA_REWARD = 40;
const MISSION_DISABLE_CAMERA_REWARD = 40;
const MISSION_EXPLOIT_CAMERA_REWARD = 40;
const MISSION_ZOO_ESCAPE_REWARD = 40;
const MISSION_TOURING_REWARD = 40;
const MISSION_RETAKE_REWARD = 40;
const MISSION_GAS_STATION_REWARD = 40;
const MISSION_INFILTRATE_ELITE_REWARD = 40;

function communityAnchor(worldState, communityId) {
  return (worldState.properties || []).find((p) => p.community_id === communityId) ?? null;
}

function ownOrganizationIdOf(worldState, npcId) {
  const row = (worldState.entityOrganizationMemberships || [])
    .find((m) => m.entity_id === npcId);
  return row ? row.organization_id : null;
}

function ownFamilyIdOf(worldState, npcId) {
  const row = (worldState.familyMemberships || []).find((m) => m.entity_id === npcId);
  return row ? row.family_id : null;
}

// The real living, non-self member pool a citizen could send as a
// spy — their own organization's members if they have one, otherwise
// their own family's. Shared by every real `sendSpy`-backed mission
// here (`offerSpyMission`, and task #201's `offerInfiltrateEliteMission`
// below) rather than re-derived per caller.
function spyPoolFor(worldState, organizationId, familyId) {
  if (organizationId != null) {
    return (worldState.entityOrganizationMemberships || [])
      .filter((m) => m.organization_id === organizationId)
      .map((m) => (worldState.npcs || []).find((n) => n.id === m.entity_id));
  }
  return (worldState.familyMemberships || [])
    .filter((m) => m.family_id === familyId)
    .map((m) => (worldState.npcs || []).find((n) => n.id === m.entity_id));
}

// Real recruiting — names the single real, eligible, non-member
// resident of the citizen's own community `recruitment
// .eligibleCandidates` already computes (chaos recruitment's own
// candidate pool, read here for naming rather than for an automatic
// draw). Requires the citizen to actually hold a real organization to
// recruit INTO — recruiting for no organization is not a real mission.
function offerRecruitMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerRecruitMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;

  const organizationId = options.organizationId ?? ownOrganizationIdOf(worldState, npcId);
  if (organizationId == null) return null;

  const candidates = recruitment.eligibleCandidates(worldState, organizationId, npc.communityId)
    .filter((n) => n.id !== npcId);
  if (candidates.length === 0) return null;
  const candidate = candidates[0];

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, npc.communityId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Recruit ${candidate.name ?? `entity ${candidate.id}`} — call a meeting with them, purpose recruit`,
    reward: options.reward ?? MISSION_RECRUIT_REWARD,
  });
  return { mission, candidateId: candidate.id, organizationId };
}

// Real alliance-forming — names the single real OTHER organization
// with the most real members present in the citizen's own community
// (`membership.organizationPresence`, the identical real rollup
// `familyDominance.dominantFamilyOf` already established for
// families). Never the citizen's own organization — proposing an
// alliance with yourself is not a real mission.
function offerAllianceMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerAllianceMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;

  const ownOrgId = ownOrganizationIdOf(worldState, npcId);
  const rows = membership.organizationPresence(worldState, npc.communityId)
    .filter((r) => r.organizationId !== ownOrgId)
    .sort((a, b) => b.members - a.members);
  if (rows.length === 0) return null;
  const target = rows[0];
  const organization = (worldState.organizations || [])
    .find((o) => o.id === target.organizationId);
  if (!organization || organization.leader_id == null) return null;

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, npc.communityId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Propose an alliance with ${organization.name ?? `organization ${organization.id}`} — call a meeting with their leader, purpose form alliance`,
    reward: options.reward ?? MISSION_ALLIANCE_REWARD,
  });
  return { mission, organizationId: organization.id, leaderId: organization.leader_id };
}

// Real espionage — names a real spy (the citizen's own living family
// or organization member, `sendSpy`'s own required distinction) and a
// real OTHER community to send them to. `sendSpy` itself refuses a
// sponsor sending themselves and requires exactly one of
// organizationId/familyId — both checked here before naming anything,
// not re-validated a second way.
function offerSpyMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerSpyMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;

  const organizationId = ownOrganizationIdOf(worldState, npcId);
  const familyId = organizationId == null ? ownFamilyIdOf(worldState, npcId) : null;
  if (organizationId == null && familyId == null) return null;

  const spyPool = spyPoolFor(worldState, organizationId, familyId);
  const spy = spyPool.find((n) => n && n.id !== npcId && n.status !== 'deceased');
  if (!spy) return null;

  const targetCommunity = (worldState.communities || [])
    .find((c) => c.id !== npc.communityId);
  if (!targetCommunity) return null;

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, npc.communityId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Send ${spy.name ?? `entity ${spy.id}`} to watch community ${targetCommunity.id} for real`,
    reward: options.reward ?? MISSION_SPY_REWARD,
  });
  return {
    mission, spyEntityId: spy.id, targetCommunityId: targetCommunity.id, organizationId, familyId,
  };
}

// Real bartering — names a real OTHER resident of the citizen's own
// community who actually holds a real unit of the single real survival
// resource (`mortality.SURVIVAL_RESOURCES`) the city is shortest on,
// the identical real `economy.getScarcity` reading `mortality
// .survivalScarcity` already reduces to one worst figure for Chain
// #3's own `offerSurvivalMission` — read per-resource here instead,
// since a barter needs an actual item NAME, not just a severity.
function offerBarterMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerBarterMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;

  const cityId = (worldState.communities || [])
    .find((c) => c.id === npc.communityId)?.city_id ?? null;
  if (cityId == null) return null;

  const cityResources = (worldState.resources || []).filter((r) => r.city_id === cityId
    && mortality.SURVIVAL_RESOURCES.includes(r.resource_type));
  let shortest = null;
  for (const resource of cityResources) {
    const scarcity = economy.getScarcity(resource);
    if (scarcity > 50 && (shortest === null || scarcity > shortest.scarcity)) {
      shortest = { resourceName: resource.resource_type, scarcity };
    }
  }
  if (!shortest) return null;
  const { resourceName } = shortest;

  // The resource type ('water') and the item catalogue ('clean_water',
  // 'bottled_water') are two different real vocabularies — matched
  // here by each item's own real `category`, never assumed to share a
  // literal name.
  const itemNames = items.itemsFor(worldState)
    .filter((i) => i.category === resourceName)
    .map((i) => i.name);
  if (itemNames.length === 0) return null;

  const residents = (worldState.npcs || [])
    .filter((n) => n.communityId === npc.communityId && n.id !== npcId && n.status !== 'deceased');
  const holder = residents.find((n) => itemNames
    .some((name) => inventory.quantityOf(worldState, n.id, name) > 0));
  if (!holder) return null;
  const heldItemName = itemNames
    .find((name) => inventory.quantityOf(worldState, holder.id, name) > 0);

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, npc.communityId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Barter with ${holder.name ?? `entity ${holder.id}`} for their real ${heldItemName} — the city is genuinely short of ${resourceName}`,
    reward: options.reward ?? MISSION_BARTER_REWARD,
  });
  return { mission, partnerId: holder.id, resourceName, itemName: heldItemName };
}

// **Task #133, the fifth and last of this round.** Real hunting --
// requires the citizen to actually be employed as a `hunter` with the
// real Combat skill and Tier 2 `occupations.tierReachable` this
// setting demands (`produce.canHarvest`'s own gate, read here rather
// than duplicated), because a mission "to go hunting" for someone not
// genuinely qualified for the work would be a mission about nothing,
// the same standard every other function in this file already holds.
//
// Points at the real `harvest` verb this same round added to
// `actions.js` -- `engine.js`'s own header on it names exactly the
// trap this closes: a mission over a generator nothing routed to,
// same shape this file's own header already names for business/drug/
// extortion.
function offerHuntMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerHuntMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;

  const check = produce.canHarvest(worldState, npcId, 'raw_meat');
  if (!check.ok) return null;

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, npc.communityId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: 'Hunt -- harvest raw_meat, the real work your own hunter employment already qualifies you for',
    reward: options.reward ?? MISSION_HUNT_REWARD,
  });
  return { mission };
}

// **Task #119 — the real, already-player-facing `begin-journey` verb
// (`travel.beginJourney`) already fully supports a vehicle and real
// fuel: a vehicle journey consumes one real unit of `vehicles
// .FUEL_ITEM_NAME` from the leader every real travelling day
// (`travel.js#advanceJourneys`'s own header), and genuinely running out
// stalls the trip rather than harming anybody. This file's own job is
// naming a real opportunity where that fuel constraint actually bites
// — never a second fuel mechanic beside it.
//
// `totalDays` is recomputed here with the IDENTICAL formula
// `beginJourney` itself uses (distance / speed, `Math.ceil`, floor of
// 1) — not a duplicate mechanism disagreeing with it, the same
// look-before-you-spend relationship `assessTakeover`/`attemptTakeover`
// and `make-thing`'s own check flag already have to their committing
// twin, because `beginJourney` cannot be called just to preview a
// trip without actually starting it.
//
// Scans every real OTHER city the citizen could drive to and offers
// the one with the GREATEST real fuel shortfall — the identical
// "pick the worst real case" shape `offerBarterMission` already uses
// for the scarcest resource — and returns null when the citizen's own
// real fuel is genuinely enough for every one of them.
function offerTravelMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerTravelMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;

  const originCityId = travel.cityOf(worldState, npcId);
  if (originCityId == null) return null;
  const originCity = (worldState.cities || []).find((c) => c.id === originCityId);
  if (!originCity) return null;

  const heldVehicleType = vehicles.VEHICLE_TYPES
    .find((type) => vehicles.kmPerDayFor(worldState, npcId, type) !== null);
  if (!heldVehicleType) return null;
  const kmPerDay = vehicles.kmPerDayFor(worldState, npcId, heldVehicleType);
  const fuelHeld = inventory.quantityOf(worldState, npcId, vehicles.FUEL_ITEM_NAME);

  let worst = null;
  for (const destinationCity of (worldState.cities || [])) {
    if (destinationCity.id === originCityId) continue;
    const distanceMetres = geo.distanceMetres(geo.positionOf(originCity), geo.positionOf(destinationCity));
    if (distanceMetres === null) continue;
    const totalDays = Math.max(1, Math.ceil(distanceMetres / (kmPerDay * 1000)));
    const shortfall = totalDays - fuelHeld;
    if (shortfall > 0 && (worst === null || shortfall > worst.shortfall)) {
      worst = { destinationCity, totalDays, shortfall };
    }
  }
  if (!worst) return null;
  const { destinationCity, totalDays } = worst;

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, npc.communityId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Travel by ${heldVehicleType} to ${destinationCity.name ?? `city ${destinationCity.id}`} — `
      + `the trip needs ${totalDays} real day(s) of fuel and you genuinely hold only ${fuelHeld}`,
    reward: options.reward ?? MISSION_TRAVEL_REWARD,
  });
  return {
    mission, destinationCityId: destinationCity.id, vehicleType: heldVehicleType, totalDays, fuelHeld,
  };
}

// **By direct instruction: "they have to hit the different type of
// towns... small town, country town, lake town, river town... a
// state, a country... different cave. All these things should be
// missions."** Five real, checked-first touring missions, not six —
// two pairs collapse because this engine genuinely has no second real
// dimension to tell them apart, named here rather than silently
// duplicated:
//
//   - A "small town" and a "country town" are the identical real
//     condition in this engine. There is no rural/urban dimension
//     anywhere beyond a city's own real population
//     (`drugTrade.cityPopulationOf`, already real and already
//     exported), so both collapse onto ONE relative classification —
//     below the WORLD's own median city population, the same
//     relative-rather-than-invented-absolute discipline
//     `areaStats.povertyLine` already uses for poverty, never an
//     invented absolute headcount nobody measured.
//   - "A state" and "a country" are the identical real condition
//     too. This engine has no sub-national state layer at all —
//     checked directly against `migration.generateRegion` (task
//     #110): the one real geographic layer beyond a city is a
//     region/country, read here through `travel.isAbroadJourney`
//     (task #179, built in the same round), which this file reuses
//     rather than a second, disagreeing region comparison.
//
// `lake_town`/`river_town`/`cave` are each a real, already-registered
// `properties.landmark_category` — `lake`, `river` and `cave-system`
// respectively (`landmarks.js`, tasks #80/#114; `vehicles
// .WATER_LANDMARK_CATEGORIES` already reads the first two for a
// different real purpose, boat launch/landing, reused by name here
// rather than a second, disagreeing landmark vocabulary).
//
// Every kind shares the identical real "nearest real OTHER city that
// qualifies" scan `offerNomadicMission` (just below) already
// established for a different real reason — getting a nomadic group
// back to the closest honest resettlement — reused here rather than
// a sixth, disagreeing selection rule.
const TOURING_TARGET_TYPES = ['small_town', 'lake_town', 'river_town', 'cave', 'different_country'];

const TOURING_LABELS = {
  small_town: 'small town',
  lake_town: 'lake town',
  river_town: 'river town',
  cave: 'real cave system',
  different_country: 'different country',
};

// The world's own median city population, the real reference
// `small_town` measures against — `null` when no real city anywhere
// in this world has a single real resident yet, the honest
// unmeasurable case rather than a fabricated zero.
function medianCityPopulation(worldState) {
  const populations = (worldState.cities || [])
    .map((c) => drugTrade.cityPopulationOf(worldState, c.id))
    .filter((p) => p > 0)
    .sort((a, b) => a - b);
  if (populations.length === 0) return null;
  const mid = Math.floor(populations.length / 2);
  return populations.length % 2 === 0
    ? (populations[mid - 1] + populations[mid]) / 2
    : populations[mid];
}

function hasLandmarkCategory(worldState, cityId, category) {
  return (worldState.properties || []).some(
    (p) => p.city_id === cityId && p.landmark_category === category,
  );
}

function touringCityQualifies(worldState, targetType, originCityId, median, candidateCity) {
  switch (targetType) {
    case 'small_town':
      return median !== null && drugTrade.cityPopulationOf(worldState, candidateCity.id) < median;
    case 'lake_town':
      return hasLandmarkCategory(worldState, candidateCity.id, 'lake');
    case 'river_town':
      return hasLandmarkCategory(worldState, candidateCity.id, 'river');
    case 'cave':
      return hasLandmarkCategory(worldState, candidateCity.id, 'cave-system');
    case 'different_country':
      return travel.isAbroadJourney(worldState, originCityId, candidateCity.id);
    default:
      throw new Error(`offerTouringMission: "${targetType}" is not a real touring target type.`);
  }
}

// The one real mechanic behind all five named kinds above — find the
// real nearest OTHER city that qualifies and name a real mission at
// it. `null` on every honest unmet precondition: no real qualifying
// city anywhere in this world (most commonly a fresh, single-city,
// single-region world, which correctly returns null for every one of
// these rather than fabricating a destination that was never real).
function offerTouringMission(worldState, npcId, targetType, options = {}) {
  if (!TOURING_TARGET_TYPES.includes(targetType)) {
    throw new Error(`offerTouringMission: "${targetType}" is not a real touring target type.`);
  }
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerTouringMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;

  const originCityId = travel.cityOf(worldState, npcId);
  if (originCityId == null) return null;
  const originCity = (worldState.cities || []).find((c) => c.id === originCityId);
  if (!originCity) return null;

  const median = targetType === 'small_town' ? medianCityPopulation(worldState) : null;

  let nearest = null;
  for (const candidateCity of (worldState.cities || [])) {
    if (candidateCity.id === originCityId) continue;
    if (!touringCityQualifies(worldState, targetType, originCityId, median, candidateCity)) continue;
    const distanceMetres = geo.distanceMetres(geo.positionOf(originCity), geo.positionOf(candidateCity));
    if (distanceMetres === null) continue;
    if (nearest === null || distanceMetres < nearest.distanceMetres) {
      nearest = { destinationCity: candidateCity, distanceMetres };
    }
  }
  if (!nearest) return null;
  const { destinationCity } = nearest;

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, npc.communityId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Travel to ${destinationCity.name ?? `city ${destinationCity.id}`}, a real `
      + `${TOURING_LABELS[targetType]} — hit a different kind of place`,
    reward: options.reward ?? MISSION_TOURING_REWARD,
  });
  return { mission, targetType, destinationCityId: destinationCity.id };
}

function offerSmallTownMission(worldState, npcId, options = {}) {
  return offerTouringMission(worldState, npcId, 'small_town', options);
}

function offerLakeTownMission(worldState, npcId, options = {}) {
  return offerTouringMission(worldState, npcId, 'lake_town', options);
}

function offerRiverTownMission(worldState, npcId, options = {}) {
  return offerTouringMission(worldState, npcId, 'river_town', options);
}

function offerCaveMission(worldState, npcId, options = {}) {
  return offerTouringMission(worldState, npcId, 'cave', options);
}

function offerDifferentCountryMission(worldState, npcId, options = {}) {
  return offerTouringMission(worldState, npcId, 'different_country', options);
}

// **Task #125 — the real nomadic/travel wrapper, reusing
// `nomadic.js` and `travel.js` directly rather than inventing a third
// "becoming nomadic" mechanic beside them.** `nomadic.js`'s own
// header is explicit that this engine already has exactly two real
// nomadic mechanisms — an active real journey (`travel.js`) or an
// active real camp (`camps.js`) — and nothing else. A citizen whose
// own family/organization head is CURRENTLY at a real camp (the
// `reason: 'camp'` half of `nomadic.nomadicStatusOf`) is living the
// nomadic life this round is named for; the real next step is the
// OTHER of the two mechanisms — breaking camp and setting out for a
// real city — which is exactly what `begin-journey` already does.
//
// **Deliberately scoped to the camp case only, not the journey
// case.** A head already on a real journey cannot begin a second one
// (`travel.beginJourney`'s own "already on a real journey" refusal)
// , so there is no real resolution verb to point a journey-in-
// progress mission at — the eleventh standing rule's trap, avoided
// before writing the branch rather than discovered by a failing call.
//
// Picks the real NEAREST other city, not the worst case
// `offerTravelMission` picks — that function is about a real fuel
// shortfall biting; this one is about getting a nomadic group back to
// settled life as soon as honestly possible, a different real
// question even though both scan `worldState.cities` with the same
// real `geo.distanceMetres`.
function offerNomadicMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerNomadicMission: no NPC ${npcId}`);

  const organizationId = ownOrganizationIdOf(worldState, npcId);
  const familyId = organizationId == null ? ownFamilyIdOf(worldState, npcId) : null;
  if (organizationId == null && familyId == null) return null;

  const headId = organizationId != null
    ? (worldState.organizations || []).find((o) => o.id === organizationId)?.leader_id
    : (worldState.families || []).find((f) => f.id === familyId)?.head_npc_id;
  if (headId == null) return null;

  const status = nomadic.nomadicStatusOf(worldState, headId);
  if (!status.nomadic || status.reason !== 'camp') return null;

  const camp = camps.campOf(worldState, status.campId);
  if (!camp) return null;

  const originCityId = (worldState.communities || [])
    .find((c) => c.id === camp.communityId)?.city_id ?? null;
  if (originCityId == null) return null;
  const originCity = (worldState.cities || []).find((c) => c.id === originCityId);
  if (!originCity) return null;

  let nearest = null;
  for (const destinationCity of (worldState.cities || [])) {
    if (destinationCity.id === originCityId) continue;
    const distanceMetres = geo.distanceMetres(geo.positionOf(originCity), geo.positionOf(destinationCity));
    if (distanceMetres === null) continue;
    if (nearest === null || distanceMetres < nearest.distanceMetres) {
      nearest = { destinationCity, distanceMetres };
    }
  }
  if (!nearest) return null;
  const { destinationCity } = nearest;

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, camp.communityId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Break camp and travel to ${destinationCity.name ?? `city ${destinationCity.id}`} — `
      + 'the nearest real place to actually resettle',
    reward: options.reward ?? MISSION_NOMADIC_REWARD,
  });
  return { mission, campId: camp.id, destinationCityId: destinationCity.id };
}

// **Task #124 — org expansion, reusing `control.viableTargetsFor`
// directly rather than scanning for a second, disagreeing notion of
// "what could this tribe take."** `viableTargetsFor(worldState,
// {tribeId, cityId, tick})` is the real, already-tested
// (`control.test.js`) scan over every real candidate in one city;
// this is that identical scan pointed at a city the citizen's own
// organization does not already reach — which is what "expansion"
// has to mean for an organization, since `control.js`'s own
// organization-scale comment already states "organizations have no
// city of their own in the schema."
//
// An organization's HOME city is read the only way the schema
// actually records one: the real properties it operates
// (`properties.operating_organization_id`), never a second, invented
// "headquarters" field. An organization with no real property
// anywhere yet has nowhere to expand FROM; a world with only one real
// city has nowhere to expand TO. Both are honest unmet preconditions
// — the eleventh standing rule's shape — not thrown errors.
//
// **Scans every real non-home city in order and offers the FIRST real
// viable target it finds — not the first non-home CITY**, which can
// hold no viable target at all while a later city does. Checked
// directly rather than assumed: within one call, `tribeId` and
// `tick` are fixed, so `control.assess`'s own `margin` term
// (`min(1, roster.fielded / composition.total)`) is provably exactly 1
// on EVERY candidate `compositionRequirementMet` ever accepts — summing
// a met role's own count across every required role already puts
// `fielded` at or above `total`, and `fielded` only sums MORE than that
// once unrequired roles are folded in. So `finalSuccessProbability`
// (`margin * tribeCohesionScore`) is identical on every real viable
// candidate a single call can ever compare, for the identical tribe —
// there is no real "better" target to rank among them, only a real
// "found one" versus "kept looking." A version of this that compared
// `finalSuccessProbability` across candidates would be comparing a
// constant to itself, the eleventh standing rule's shape one level
// down inside a loop rather than around a whole function.
//
// The resolution verb is the real `attempt-takeover` already exposed
// (tribe-scoped, exactly as `COMPOSITION_REQUIREMENTS_TRIBE_COHESION
// .md` specifies) — this function names a real opportunity for it,
// the same "naming, not a new mechanic" role every sibling function
// in this file plays.
function offerExpansionMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerExpansionMission: no NPC ${npcId}`);

  const organizationId = ownOrganizationIdOf(worldState, npcId);
  if (organizationId == null) return null;
  // A fast, documenting early-exit, not a load-bearing one:
  // `control.assess` already returns null for a `tribeId` no real
  // family matches, so every candidate below would be excluded on its
  // own even without this. Kept anyway for the same reason
  // `tribeIdFor`'s own (thrown) version is kept one layer up --
  // see test/missionVariety.test.js's own note on why this is not
  // mutation-guarded.
  const tribeId = ownFamilyIdOf(worldState, npcId);
  if (tribeId == null) return null;

  const homeProperties = (worldState.properties || [])
    .filter((p) => p.operating_organization_id === organizationId);
  if (homeProperties.length === 0) return null;

  const homeCityIds = new Set();
  for (const property of homeProperties) {
    const community = (worldState.communities || [])
      .find((c) => c.id === property.community_id);
    if (community) homeCityIds.add(community.city_id);
  }

  const tick = options.tick ?? worldState.tick ?? 0;
  let best = null;
  let bestCity = null;
  for (const city of (worldState.cities || [])) {
    if (homeCityIds.has(city.id)) continue;
    const targets = control.viableTargetsFor(worldState, { tribeId, cityId: city.id, tick })
      .filter((t) => t.scale === 'property');
    if (targets.length > 0) {
      [best] = targets;
      bestCity = city;
      break;
    }
  }
  if (!best) return null;

  const anchor = (worldState.properties || []).find((p) => p.id === best.locationId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Take ${anchor.type ?? 'a property'} in `
      + `${bestCity.name ?? `city ${bestCity.id}`} for your own organization — `
      + 'real expansion into a city it does not already reach',
    reward: options.reward ?? MISSION_EXPANSION_REWARD,
  });
  return {
    mission,
    destinationCityId: bestCity.id,
    locationId: anchor.id,
    finalSuccessProbability: best.finalSuccessProbability,
  };
}

// **Task #189, "elite/corporate-owning families restructure and
// retake major markets post-collapse" — closes the discoverability
// half, not the mechanism.** `eliteCorporations.displacedFrom` and
// `control.attempt`'s own generic `scale: 'organization'` branch
// already do everything retaking a corporation needs (see that file's
// own header on why); this is the real "somebody tells the family
// their mega-corporation is gone" moment, the same shape
// `offerExpansionMission` already gives `control.viableTargetsFor`.
//
// Anchored at one of the corporation's own real operated properties —
// `missions.generateMission`'s `locationId` is a real property id,
// never an organization id — while the mission itself still names the
// organization-scale target `attempt-takeover` actually needs.
function offerRetakeMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerRetakeMission: no NPC ${npcId}`);

  const tribeId = ownFamilyIdOf(worldState, npcId);
  if (tribeId == null) return null;

  const corporations = (worldState.organizations || [])
    .filter((o) => o.type === 'corporation');

  let target = null;
  for (const corporation of corporations) {
    const status = eliteCorporations.displacedFrom(worldState, corporation.id);
    if (status && status.displaced && status.familyId === tribeId) {
      target = corporation;
      break;
    }
  }
  if (!target) return null;

  const anchor = (worldState.properties || [])
    .find((p) => p.operating_organization_id === target.id);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Retake ${target.name} — your own family's real mega-corporation, `
      + 'lost in the collapse, for your family to hold again',
    reward: options.reward ?? MISSION_RETAKE_REWARD,
  });
  return {
    mission,
    organizationId: target.id,
    locationId: anchor.id,
  };
}

// **Task #130, closing the extortion verb gap this file's own header
// named when business/drug/extortion were split out of task #118.**
// Same shape task #133 already used for hunting: build the missing
// real verb first (`extortion.demandTribute`), then wrap it.
//
// Requires the npc to actually LEAD a real organization — membership
// alone (`ownOrganizationIdOf`) is not enough, because
// `demandTribute`'s own real authority check requires leadership too,
// and offering a mission a player could never actually resolve would
// be a mission about nothing. Scans every real community this led
// organization genuinely holds (`authority.holderOf`, never
// `governed`) for a real other organization operating a property
// there with positive real assets — the identical real precondition
// `demandTribute` itself re-checks, read here rather than duplicated.
function offerExtortionMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerExtortionMission: no NPC ${npcId}`);

  const ledOrg = (worldState.organizations || []).find((o) => o.leader_id === npcId);
  if (!ledOrg) return null;

  for (const community of (worldState.communities || [])) {
    const writ = authority.writOf(worldState, community.id);
    if (writ.regime === 'governed') continue;
    if (authority.holderOf(worldState, community.id) !== ledOrg.id) continue;

    const target = extortion.operatingBusinessesIn(worldState, community.id, ledOrg.id)
      .find((org) => (Number(org.assets) || 0) > 0);
    if (!target) continue;

    const anchor = options.anchorPropertyId != null
      ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
      : communityAnchor(worldState, community.id);
    if (!anchor) continue;

    const mission = missions.generateMission(worldState, {
      locationId: anchor.id,
      objective: `Demand tribute from organization ${target.id} — your own organization `
        + `${ledOrg.id} genuinely holds this ground`,
      reward: options.reward ?? MISSION_EXTORTION_REWARD,
    });
    return {
      mission, targetOrganizationId: target.id, factionOrganizationId: ledOrg.id, communityId: community.id,
    };
  }
  return null;
}

// **Task #128, closing the business verb gap this file's own header
// named when business/drug/extortion were split out of task #118.**
// Same shape task #130 already used for extortion: build the missing
// real verb first (`engine.js`'s own `foundBusiness`, wired to
// `businesses.foundBusiness`), then wrap it.
//
// Reads the IDENTICAL real precondition `businesses.foundBusiness`
// itself re-checks — a real working-age citizen with real savings at
// or above the real startup capital `economy.goingWage` implies right
// now — so this never offers a mission the real verb would then
// refuse. Does not check `eligibleFounders`' age/imprisoned gate a
// second time with invented logic; it is read directly below instead.
function offerBusinessMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerBusinessMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;
  if (npc.status === 'imprisoned') return null;

  const tick = options.tick ?? worldState.tick ?? 0;
  const age = (tick - (npc.createdTick ?? 0)) / 365;
  if (age < economy.WORKING_AGE) return null;

  const wage = economy.goingWage(worldState, null);
  if (wage === null) return null;
  const capital = Math.round(wage * businesses.STARTUP_CAPITAL_WAGE_MULTIPLE);
  const finances = economy.getLatestFinances(worldState, npcId);
  const savings = Number(finances?.savings ?? 0);
  if (!(capital > 0) || savings < capital) return null;

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, npc.communityId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: 'Found a real business — your own real savings genuinely cover the real '
      + `startup capital this requires (${capital})`,
    reward: options.reward ?? MISSION_BUSINESS_REWARD,
  });
  return { mission, capital };
}

// ---------------------------------------------------------------------
// Task #194 — "gas/fuel restoration mission + real gas-station
// reopening"
// ---------------------------------------------------------------------
// `vehicles.js`'s own header is explicit that `fuel` is deliberately
// `origin: 'remnant'` — no refinery or production chain exists in this
// engine, by design, so this file does not invent one. A derelict
// `gas-station` is already fully searchable for its own real discovery
// pool (`'vehicle repair components, fuel'`, `landmarks.js`'s own
// table) with no mission needed at all. What nothing modeled was
// somebody actually REOPENING one — restoring real access to the real
// site itself, not a fuel-production loop the engine's own design
// deliberately excludes.
//
// Every retail landmark (`gas-station` among them) gets no real
// operator at generation at all, unlike `train-station`/airport/
// art-museum/zoo-aquarium — `worldgen.js`'s own retail round calls
// `landmarks.designate` with no `operatingOrganizationId`. So this
// cannot point at `property.renovateProperty` the way `offerRailwayMission`
// (task #240) does — `renovateProperty`'s own `canLock` gate needs a
// real occupant, staff member or owner, and a vacant gas station has
// none of the three. `businesses.foundBusiness`'s new `propertyId`
// (added this round) is the real missing piece: it anchors a founder's
// new business to a real, currently-unoperated landmark.
//
// Reads the IDENTICAL real precondition `offerBusinessMission` already
// reads (and `foundBusiness` itself re-checks) — never a second,
// looser gate that could offer a mission the real verb would then
// refuse — plus the one additional real fact `offerBusinessMission`
// has no reason to check: a real `gas-station` with no real operator
// yet, in this citizen's own city.
function offerGasStationMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerGasStationMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;
  if (npc.status === 'imprisoned') return null;

  const tick = options.tick ?? worldState.tick ?? 0;
  const age = (tick - (npc.createdTick ?? 0)) / 365;
  if (age < economy.WORKING_AGE) return null;

  const wage = economy.goingWage(worldState, null);
  if (wage === null) return null;
  const capital = Math.round(wage * businesses.STARTUP_CAPITAL_WAGE_MULTIPLE);
  const finances = economy.getLatestFinances(worldState, npcId);
  const savings = Number(finances?.savings ?? 0);
  if (!(capital > 0) || savings < capital) return null;

  const community = (worldState.communities || []).find((c) => c.id === npc.communityId);
  if (!community) return null;

  // Matched by the station's own real community's city, the identical
  // "resolve a city through a property's real community" read
  // `offerRailwayMission` already uses.
  const station = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : (worldState.properties || []).find((p) => {
      if (p.landmark_category !== 'gas-station') return false;
      if (p.operating_organization_id != null) return false;
      const stationCommunity = (worldState.communities || []).find((c) => c.id === p.community_id);
      return stationCommunity && stationCommunity.city_id === community.city_id;
    });
  if (!station) return null;

  const mission = missions.generateMission(worldState, {
    locationId: station.id,
    objective: 'Reopen this real gas station — your own real savings genuinely cover the '
      + `real startup capital it takes (${capital}), restoring real access to the real `
      + 'fuel and repair stock it already holds',
    reward: options.reward ?? MISSION_GAS_STATION_REWARD,
  });
  return { mission, stationPropertyId: station.id, capital };
}

// **Task #129, the eleventh `offer*Mission`, closing the drug verb
// gap this file's own header named alongside business and extortion.**
// Same shape task #130/#128 already used: build the missing real verb
// first (`drugTrade.dealDrugs`, composing the identical `resolveSale`
// code `runStreetDealing`'s own sweep already shares), then wrap it.
//
// Reads the IDENTICAL real precondition `dealDrugs` itself re-checks
// — real soldier/associate gang tier, holding a real substance —
// never a second, looser gate that could offer a mission the real
// verb would then refuse.
function offerDrugMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerDrugMission: no NPC ${npcId}`);

  const org = drugTrade.gangOf(worldState, npcId);
  if (!org) return null;
  const tick = options.tick ?? worldState.tick ?? 0;
  const tier = membership.gangTierFor(worldState, org.id, npcId, tick);
  if (tier !== 'soldier' && tier !== 'associate') return null;

  const substanceSet = new Set(drugTrade.SUBSTANCE_NAMES);
  const holding = (worldState.inventory || []).find(
    (h) => h.holder_entity_id === npcId && substanceSet.has(h.item_name) && Number(h.quantity) > 0,
  );
  if (!holding) return null;

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, npc.communityId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Deal your real held ${holding.item_name} on the street — your own real gang `
      + 'membership already covers this',
    reward: options.reward ?? MISSION_DRUG_REWARD,
  });
  return { mission, itemName: holding.item_name, quantity: holding.quantity };
}

// **The twelfth `offer*Mission`, by direct instruction — "the train
// network... getting trains back available, up and running, railways
// back and running" — and a real, named override of this project's
// own standing Transportation deferral, not a silent bypass of it.**
// Reached from the locked scope list's "Explicitly deferred — do not
// touch: ... Transportation", the identical gate that keeps airport/
// plane travel (task #197) and inter-city road routing (`world-layer/
// imports/overtureTransportationImport.js`'s own header) closed. The
// thirty-second standing rule's own words apply exactly here too:
// "an explicit, binding project policy... the distinction... is worth
// surfacing before writing the reader" — surfaced here, and overridden
// here, on the same footing Leader mode's own reopening ("explicit
// human instruction") already established for a locked scope item,
// never a quiet workaround.
//
// **Deliberately the narrowest real thing the instruction actually
// asked for.** "Getting trains back available... railways back and
// running" is restoring a REAL, already-generated landmark to working
// order — not inter-city train travel, routing, or a new transport
// mechanic, none of which were asked for and all of which the
// Transportation deferral still covers untouched. `train-station` is
// already a real, founding Key landmark category (`landmarks.js`'s own
// twenty-four, staffed by `navigator`), already given a real operating
// business organization by `worldgen.js`'s own landmark-operator pass
// (named explicitly alongside airport/art-museum/zoo-aquarium in that
// pass's own comment) — so "restoring the railway" is exactly
// `property.renovateProperty` (task #239) pointed at a real
// `train-station`, never a second repair mechanic invented beside it.
//
// Reads the IDENTICAL real precondition `renovateProperty` itself
// re-checks — `canLock`'s own real-stake test — via the station's real
// operating organization, never a second, looser gate that could offer
// a mission the real verb would then refuse.
function offerRailwayMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerRailwayMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;

  const community = (worldState.communities || []).find((c) => c.id === npc.communityId);
  if (!community) return null;

  // Matched by the station's own real community's city, never by a
  // property's bare `city_id` alone — the identical "resolve a city
  // through a property's real community" read `offerExpansionMission`
  // already uses, so a hand-built fixture that never set `city_id`
  // directly is read the same honest way a generated world is.
  const station = (worldState.properties || []).find((p) => {
    if (p.landmark_category !== 'train-station') return false;
    if (Number(p.condition) >= 100) return false;
    const stationCommunity = (worldState.communities || []).find((c) => c.id === p.community_id);
    return stationCommunity && stationCommunity.city_id === community.city_id;
  });
  if (!station) return null;
  if (!property.canLock(worldState, station.id, npcId)) return null;

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : station;
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: 'Get the railway running again — restore this real train station, the real '
      + 'work your own stake in its operating organization already qualifies you for',
    reward: options.reward ?? MISSION_RAILWAY_REWARD,
  });
  return { mission, stationPropertyId: station.id };
}

// ---------------------------------------------------------------------
// Task #102 — "chance-encounter missions keyed on an NPC's real
// occupation ('bumping into' someone)"
// ---------------------------------------------------------------------
// `knowledge.js#sourcesFor`'s own §24 "experienced NPCs" loop already
// scans every OTHER real resident of this citizen's own community for
// a real occupation, resolves it to a real knowledge field
// (`fieldForSkill(occupations.skillOf(occupation))`) and names the
// real `teacherId` — the exact substrate "bumping into someone with a
// real occupation" asks for, reused directly rather than a second,
// disagreeing resolution of the identical question. This file's own
// job is naming a real mission around that encounter, the same
// "already built, never pointed to" gap every other `offer*Mission`
// in this file closes.
//
// Unlike every function above, the thing that determines WHAT the
// mission is about is a REAL OTHER PERSON's circumstance, not the
// citizen's own — so this is not a thirteenth variation on "can I
// personally do X," it reads real state the same way `missionTriggers
// .js`'s main-character resolution does. Picks the real encountered
// resident with the HIGHEST real occupation tier among those present
// — "the most notable person you could plausibly bump into" — the
// identical "pick the extreme real case" shape `offerBarterMission`/
// `offerTravelMission` already use for a scarcest resource or a
// greatest fuel shortfall.
//
// Resolves to the real, already-player-facing `study` verb
// (`knowledge.study`, source `'experienced NPCs'`) rather than
// inventing a new resolution action — the mission names exactly the
// `source`/`field`/`teacherId` that verb already validates, so
// accepting this mission and then calling `study` with those same
// values is the real, intended path, never a mission pointing at
// nothing a player can actually do.
function offerEncounterMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerEncounterMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;

  const encounters = knowledge.sourcesFor(worldState, npcId)
    .filter((s) => s.via === 'person');
  if (encounters.length === 0) return null;

  const best = encounters.reduce(
    (a, b) => ((Number(b.tier) || 0) > (Number(a.tier) || 0) ? b : a),
  );
  const teacher = (worldState.npcs || []).find((n) => n.id === best.teacherId);
  const occupation = occupations.occupationOf(worldState, best.teacherId);

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, npc.communityId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `You bump into ${teacher?.name ?? `entity ${best.teacherId}`}, a real `
      + `${occupation ?? 'tradesperson'} — learn ${best.field} from them`,
    reward: options.reward ?? MISSION_ENCOUNTER_REWARD,
  });
  return {
    mission, teacherEntityId: best.teacherId, field: best.field, occupation, source: best.source,
  };
}

// **Task #120, "batch 2": community structure/territory/diplomacy/
// policing/betting.** Checked each one against the real engine first,
// the same discipline this file's own header already names for batch
// 1 — and the result split the same way that round did: four of the
// five route to a verb that was ALREADY real and player-facing
// (`assign-role`, `attempt-takeover`, `call-meeting`, `place-street-
// bet`); the fifth (policing) pointed at a real mechanism,
// `policing.investigate`, with no player verb at all — its own header
// says so directly ("Exported so a scenario or a player action can
// close one directly") — so that verb (`investigate-incident`) is
// built here, the same shape task #128-130 already used for business/
// drug/extortion.
//
//   - community structure → `assign-role` (real, already wired to
//     `leadership.assignRole` — `subGovernment.assignSubLeaders` is a
//     BATCH convenience over the identical primitive, never a second
//     command path)
//   - territory       → `attempt-takeover`, scale `'community'`
//   - diplomacy        → `call-meeting`, purpose `'negotiate'`
//   - policing         → `investigate-incident` (new, below)
//   - betting          → `place-street-bet`

// Real territorial expansion — `control.viableTargetsFor`, scale
// `'community'`, restricted to the organization's OWN home city
// (homeCityIds, read the identical way `offerExpansionMission` already
// derives them) rather than a new one — the real difference between
// this and expansion: growing dominance where the organization
// already has a foothold (tasks #48/#49) instead of reaching a city
// it does not.
function offerTerritoryMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerTerritoryMission: no NPC ${npcId}`);

  const organizationId = ownOrganizationIdOf(worldState, npcId);
  if (organizationId == null) return null;
  const tribeId = ownFamilyIdOf(worldState, npcId);
  if (tribeId == null) return null;

  const homeProperties = (worldState.properties || [])
    .filter((p) => p.operating_organization_id === organizationId);
  if (homeProperties.length === 0) return null;

  const homeCommunity = (worldState.communities || [])
    .find((c) => c.id === homeProperties[0].community_id);
  if (!homeCommunity) return null;

  const tick = options.tick ?? worldState.tick ?? 0;
  const targets = control.viableTargetsFor(worldState, { tribeId, cityId: homeCommunity.city_id, tick })
    .filter((t) => t.scale === 'community' && t.locationId !== homeCommunity.id);
  if (targets.length === 0) return null;
  const [best] = targets;

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, best.locationId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Extend your own organization's real territorial hold into community `
      + `${best.locationId} — a real, viable takeover target in your own city`,
    reward: options.reward ?? MISSION_TERRITORY_REWARD,
  });
  return {
    mission, communityId: best.locationId, finalSuccessProbability: best.finalSuccessProbability,
  };
}

// Real diplomacy — `negotiate` is `meetings.js`'s own one purpose
// whose outcome genuinely depends on real existing history
// (`PURPOSES.negotiate.contested`), so the real opportunity this names
// is the resident of the citizen's own community they have the most
// real tension with — the highest real `relationships.conflict`
// involving them, the identical field `crime.js`'s own escalation
// mechanism reads and moves. Never zero or negative: a relationship
// with no real friction is not a diplomacy opportunity.
function offerDiplomacyMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerDiplomacyMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;

  const residentIds = new Set(
    (worldState.npcs || [])
      .filter((n) => n.communityId === npc.communityId && n.id !== npcId && n.status !== 'deceased')
      .map((n) => n.id),
  );

  let worst = null;
  for (const rel of worldState.relationships || []) {
    let otherId = null;
    if (rel.entity_a_id === npcId && residentIds.has(rel.entity_b_id)) otherId = rel.entity_b_id;
    else if (rel.entity_b_id === npcId && residentIds.has(rel.entity_a_id)) otherId = rel.entity_a_id;
    if (otherId == null) continue;
    const conflict = Number(rel.conflict) || 0;
    if (conflict > 0 && (worst === null || conflict > worst.conflict)) {
      worst = { otherId, conflict };
    }
  }
  if (!worst) return null;
  const other = (worldState.npcs || []).find((n) => n.id === worst.otherId);
  if (!other) return null;

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, npc.communityId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Negotiate with ${other.name ?? `entity ${other.id}`} — call a meeting with `
      + `them, purpose negotiate; real tension between you (conflict ${worst.conflict})`,
    reward: options.reward ?? MISSION_DIPLOMACY_REWARD,
  });
  return { mission, otherEntityId: other.id, conflict: worst.conflict };
}

// Real street betting — names a real bookie (a real gang soldier or
// associate, `loanSharking.operatorGangFor`'s own real tier check,
// read per-candidate inside a try/catch for the same reason
// `subGovernment.assignSubLeaders` tries each subordinate rather than
// re-deriving the gate a second, looser way) and two other real
// residents to bet on — `placeStreetBet`'s own `contest.rateEntity`
// rates any real NPC, so no new selection criterion is invented here,
// only two real, different people. Requires the citizen to actually
// hold positive real savings, the one real precondition a stake of
// any size needs.
function offerBettingMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerBettingMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;

  const finances = economy.getLatestFinances(worldState, npcId);
  const savings = Number(finances?.savings ?? 0);
  if (!(savings > 0)) return null;

  const residents = (worldState.npcs || [])
    .filter((n) => n.communityId === npc.communityId && n.id !== npcId && n.status !== 'deceased');

  let bookie = null;
  for (const resident of residents) {
    try {
      loanSharking.operatorGangFor(worldState, resident.id);
      bookie = resident;
      break;
    } catch {
      // Not a real bookie — the identical real tier check
      // `placeStreetBet` itself would refuse on, read here rather
      // than duplicated.
    }
  }
  if (!bookie) return null;

  const contestants = residents.filter((n) => n.id !== bookie.id);
  if (contestants.length < 2) return null;
  const [contestantA, contestantB] = contestants;

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, npc.communityId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Place a real bet with ${bookie.name ?? `entity ${bookie.id}`}, a real street `
      + `bookie, on ${contestantA.name ?? `entity ${contestantA.id}`} against `
      + `${contestantB.name ?? `entity ${contestantB.id}`}`,
    reward: options.reward ?? MISSION_BETTING_REWARD,
  });
  return {
    mission, bookieEntityId: bookie.id, contestantIds: [contestantA.id, contestantB.id], savings,
  };
}

// Real community/sub-government structure — `assign-role` is already
// a real, player-facing verb (`leadership.assignRole`); this names a
// real UNCOVERED sub-leader slot in the citizen's own LED organization
// (`subGovernment.requiredSubLeadersFor` above `currentSubLeadersOf`'s
// count) and a real ordinary member not already holding one. A gang
// organization is excluded outright — `assignRole` itself refuses one
// ("role_in_org is computed... and would be overwritten immediately"),
// so offering this mission for a gang would be a mission the real verb
// could never actually honour.
function offerCommunityStructureMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerCommunityStructureMission: no NPC ${npcId}`);

  const ledOrg = (worldState.organizations || []).find((o) => o.leader_id === npcId);
  if (!ledOrg) return null;
  if (membership.isGang(ledOrg)) return null;

  const required = subGovernment.requiredSubLeadersFor(worldState, ledOrg.id);
  if (required <= 0) return null;
  const covered = new Set(subGovernment.currentSubLeadersOf(worldState, ledOrg.id));
  if (covered.size >= required) return null;

  const candidate = membership.membersOf(worldState, ledOrg.id)
    .find((n) => n.id !== npcId && n.status !== 'deceased' && !covered.has(n.id));
  if (!candidate) return null;

  const [role] = subGovernment.subLeaderRolesFor(ledOrg);
  if (!role) return null;

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, npc.communityId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Assign ${candidate.name ?? `entity ${candidate.id}`} as ${role} in your own `
      + `organization ${ledOrg.id} — a real, currently uncovered sub-leader slot`,
    reward: options.reward ?? MISSION_COMMUNITY_STRUCTURE_REWARD,
  });
  return {
    mission, organizationId: ledOrg.id, subordinateEntityId: candidate.id, role,
  };
}

// Real policing — `policing.investigate`'s own header already says
// this was "exported so a scenario OR A PLAYER ACTION can close one
// directly"; `investigate-incident` (new verb, `server/actions.js`)
// is that player action, and this names a real, genuinely
// uninvestigated crime incident in the citizen's own community.
// Requires the citizen to actually BE a real, employed officer —
// `employmentRecords.position === 'officer'`, the identical real
// vocabulary `roguePolice.js#localOfficersOf` already reads — because
// "go investigate a crime" for someone with no real law-enforcement
// post would be a mission the new verb's own gate would then refuse.
function offerPolicingMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerPolicingMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;

  const isOfficer = (worldState.employmentRecords || [])
    .some((r) => r.status === 'active' && r.position === 'officer' && r.entity_id === npcId);
  if (!isOfficer) return null;

  const incident = (worldState.crimeIncidents || []).find(
    (i) => i.community_id === npc.communityId
      && (i.investigated_tick === null || i.investigated_tick === undefined),
  );
  if (!incident) return null;

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, npc.communityId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Investigate real crime incident ${incident.id} in your own community — `
      + 'you are a real, employed officer here',
    reward: options.reward ?? MISSION_POLICING_REWARD,
  });
  return { mission, incidentId: incident.id };
}

// Task #123's own three — the camera/surveillance verbs in
// `server/surveillance.js`. Deliberately three functions, not one that
// branches, because each reads the IDENTICAL real precondition its own
// verb re-checks (never a looser gate), and the three verbs have
// genuinely different real preconditions (own-property ownership vs.
// none at all) — exactly the install/disable/exploit split that
// file's own header lays out in full.

// The defensive half: a real opportunity to wire up a property the
// NPC already controls, and only while they are genuinely holding a
// real, uninstalled camera — `installCamera` would refuse this
// otherwise, so the offer reads the same two facts rather than a
// looser one.
function offerInstallCameraMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerInstallCameraMission: no NPC ${npcId}`);

  if (inventory.quantityOf(worldState, npcId, surveillance.SECURITY_CAMERA_ITEM) < 1) return null;

  const target = (worldState.properties || []).find(
    (p) => !p.has_camera && property.canLock(worldState, p.id, npcId),
  );
  if (!target) return null;

  const mission = missions.generateMission(worldState, {
    locationId: target.id,
    objective: `Install your held real security camera at property ${target.id}, which `
      + 'you already really control',
    reward: options.reward ?? MISSION_INSTALL_CAMERA_REWARD,
  });
  return { mission, propertyId: target.id };
}

// Shared by the two intrusion halves below — a real, installed camera
// at a property this NPC does NOT control, in their own community so
// the opportunity is grounded at a real, nearby location. No ownership
// check, matching `disableCamera`/`exploitCamera`'s own real
// preconditions exactly.
function uncontrolledCameraPropertyIn(worldState, npcId, communityId) {
  return (worldState.properties || []).find(
    (p) => p.has_camera && p.community_id === communityId
      && !property.canLock(worldState, p.id, npcId),
  ) ?? null;
}

// The intrusion half: disabling a real camera this NPC holds no claim
// on, same as breaking in.
function offerDisableCameraMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerDisableCameraMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;

  const target = uncontrolledCameraPropertyIn(worldState, npcId, npc.communityId);
  if (!target) return null;

  const mission = missions.generateMission(worldState, {
    locationId: target.id,
    objective: `Disable the real, installed camera at property ${target.id} — you hold no `
      + 'real claim on it',
    reward: options.reward ?? MISSION_DISABLE_CAMERA_REWARD,
  });
  return { mission, propertyId: target.id };
}

// The other intrusion half: hijacking a real camera into a real
// `heists.stakeOut` against whichever organization operates the
// property it watches — so a real operating organization is required
// here on top of `offerDisableCameraMission`'s own precondition,
// matching `exploitCamera`'s own extra check exactly.
function offerExploitCameraMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerExploitCameraMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;

  const target = (worldState.properties || []).find(
    (p) => p.has_camera && p.community_id === npc.communityId
      && p.operating_organization_id != null
      && !property.canLock(worldState, p.id, npcId),
  );
  if (!target) return null;

  const mission = missions.generateMission(worldState, {
    locationId: target.id,
    objective: `Hijack the real camera at property ${target.id} into a real stakeout of the `
      + `organization that operates it (${target.operating_organization_id})`,
    reward: options.reward ?? MISSION_EXPLOIT_CAMERA_REWARD,
  });
  return { mission, propertyId: target.id, targetOrganizationId: target.operating_organization_id };
}

// **Task #201, by direct backlog instruction: "infiltrate-the-elite
// mission (tech/food/military/any elite-linked operation)."** The
// real mechanism already exists — task #192's `eliteOperations
// .discoverSecretActivity` is already a real, player-facing verb
// (`discover-secret-activity`, `actions.js`) wrapping `espionage
// .sendSpy`'s own `deep_infiltration` stance against a named elite
// (`government`/`corporation`) organization. What was missing is the
// one thing every other real verb in this file already gets: a
// mission that NAMES a real target, rather than asking the player to
// already know one.
//
// "tech/food/military/any" maps onto real, already-distinct
// substrate, never an invented taxonomy. `tech` and `food` are the
// SAME real category here — `industrial-plant` (task #75's own
// deliberate "auto, food/beverage, chemical... technology components"
// generalisation, not a gap this file re-splits) — and `military` is
// `military-base` (`propertyType: 'government'`, task #79). `any`
// reads every real elite organization that operates ANY real
// property, filtered by nothing.
const ELITE_OPERATION_TYPES = ['tech', 'food', 'military', 'any'];
const ELITE_OPERATION_LANDMARK_CATEGORIES = {
  tech: ['industrial-plant'],
  food: ['industrial-plant'],
  military: ['military-base'],
};

// The real target: a real property, actually operated by a real
// elite organization (never the citizen's own), whose own real
// `community_id` is where `discoverSecretActivity`'s own `sendSpy`
// call needs to send a spy. `operationType === 'any'` reads any such
// property regardless of landmark category; the other three require
// the SPECIFIC real category that operation is real substrate for.
function eliteOperationPropertyFor(worldState, operationType, excludeOrganizationId) {
  const categories = ELITE_OPERATION_LANDMARK_CATEGORIES[operationType] ?? null;
  return (worldState.properties || []).find((p) => {
    if (p.operating_organization_id == null || p.community_id == null) return false;
    if (p.operating_organization_id === excludeOrganizationId) return false;
    if (categories && !categories.includes(p.landmark_category)) return false;
    return eliteOperations.isEliteOrganization(worldState, p.operating_organization_id);
  });
}

function offerInfiltrateEliteMission(worldState, npcId, operationType, options = {}) {
  if (!ELITE_OPERATION_TYPES.includes(operationType)) {
    throw new Error(`offerInfiltrateEliteMission: "${operationType}" is not a real elite-operation type.`);
  }
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerInfiltrateEliteMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;

  const organizationId = ownOrganizationIdOf(worldState, npcId);
  const familyId = organizationId == null ? ownFamilyIdOf(worldState, npcId) : null;
  if (organizationId == null && familyId == null) return null;

  const spyPool = spyPoolFor(worldState, organizationId, familyId);
  const spy = spyPool.find((n) => n && n.id !== npcId && n.status !== 'deceased');
  if (!spy) return null;

  const targetProperty = eliteOperationPropertyFor(worldState, operationType, organizationId);
  if (!targetProperty) return null;
  const targetOrganizationId = targetProperty.operating_organization_id;

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, npc.communityId);
  if (!anchor) return null;

  const operationLabel = operationType === 'any' ? 'operation' : `${operationType} operation`;
  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Send ${spy.name ?? `entity ${spy.id}`} to infiltrate real elite organization `
      + `${targetOrganizationId}'s own real ${operationLabel}`,
    reward: options.reward ?? MISSION_INFILTRATE_ELITE_REWARD,
  });
  return {
    mission,
    spyEntityId: spy.id,
    targetOrganizationId,
    targetCommunityId: targetProperty.community_id,
    organizationId,
    familyId,
    operationType,
  };
}

function offerTechInfiltrationMission(worldState, npcId, options = {}) {
  return offerInfiltrateEliteMission(worldState, npcId, 'tech', options);
}

function offerFoodInfiltrationMission(worldState, npcId, options = {}) {
  return offerInfiltrateEliteMission(worldState, npcId, 'food', options);
}

function offerMilitaryInfiltrationMission(worldState, npcId, options = {}) {
  return offerInfiltrateEliteMission(worldState, npcId, 'military', options);
}

function offerAnyEliteInfiltrationMission(worldState, npcId, options = {}) {
  return offerInfiltrateEliteMission(worldState, npcId, 'any', options);
}

// **Task #202, by direct backlog instruction: "real teaming-with-the-
// elite path, alongside infiltrating them."** The identical real
// target resolution task #201 above already built
// (`eliteOperationPropertyFor`, the same tech/food/military/any
// vocabulary), pointed at a cooperative real verb instead of a covert
// one. `meetings.js`'s own `'form alliance'` purpose is the real,
// already-built, already-player-facing mechanism for exactly this —
// `call-meeting` is real and player-facing (the same real verb
// `offerAllianceMission` above already wraps), and this file invents
// no second one. Requires the target elite organization to have a
// real `leader_id` to meet with — the IDENTICAL real requirement
// `offerAllianceMission` itself already checks, never a looser gate
// that could offer a meeting with nobody at the other end.
const MISSION_TEAMUP_ELITE_REWARD = 40;
const MISSION_HOOKUP_REWARD = 40;

function offerTeamUpWithEliteMission(worldState, npcId, operationType, options = {}) {
  if (!ELITE_OPERATION_TYPES.includes(operationType)) {
    throw new Error(`offerTeamUpWithEliteMission: "${operationType}" is not a real elite-operation type.`);
  }
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerTeamUpWithEliteMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;

  const organizationId = ownOrganizationIdOf(worldState, npcId);
  const targetProperty = eliteOperationPropertyFor(worldState, operationType, organizationId);
  if (!targetProperty) return null;
  const organization = (worldState.organizations || [])
    .find((o) => o.id === targetProperty.operating_organization_id);
  if (!organization || organization.leader_id == null) return null;

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, npc.communityId);
  if (!anchor) return null;

  const operationLabel = operationType === 'any' ? 'operation' : `${operationType} operation`;
  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Propose an alliance with ${organization.name ?? `organization ${organization.id}`} `
      + `— call a meeting with their leader, purpose form alliance, over their real ${operationLabel}`,
    reward: options.reward ?? MISSION_TEAMUP_ELITE_REWARD,
  });
  return {
    mission,
    organizationId: organization.id,
    leaderId: organization.leader_id,
    operationType,
  };
}

function offerTechTeamUpMission(worldState, npcId, options = {}) {
  return offerTeamUpWithEliteMission(worldState, npcId, 'tech', options);
}

function offerFoodTeamUpMission(worldState, npcId, options = {}) {
  return offerTeamUpWithEliteMission(worldState, npcId, 'food', options);
}

function offerMilitaryTeamUpMission(worldState, npcId, options = {}) {
  return offerTeamUpWithEliteMission(worldState, npcId, 'military', options);
}

function offerAnyEliteTeamUpMission(worldState, npcId, options = {}) {
  return offerTeamUpWithEliteMission(worldState, npcId, 'any', options);
}

// **Task #203, by direct backlog instruction: "informal utility-line
// hookup skill/business (gas, water, electric, solar)."** The real
// mechanism already exists — `informalUtilities.performHookup` (new
// this round) is already a real, player-facing verb
// (`informal-hookup`, `actions.js`) wrapping `infrastructure
// .repairInfrastructure` for a real, currently-qualified plumber or
// electrician. What was missing is the one thing every other real
// verb in this file already gets: a mission that NAMES a real
// target.
//
// "gas"/"solar" are not real substrate here — see
// `informalUtilities.js`'s own header for why — so this reads only
// the two real matching types, `water_systems`/`electricity`, via the
// IDENTICAL real `occupations.postForInfrastructure` mapping the verb
// itself uses, never a second lookup that could disagree with it.
function offerHookupMission(worldState, npcId, options = {}) {
  const npc = (worldState.npcs || []).find((n) => n.id === npcId);
  if (!npc) throw new Error(`offerHookupMission: no NPC ${npcId}`);
  if (npc.communityId == null) return null;

  const post = occupations.occupationOf(worldState, npcId);
  const infrastructureType = informalUtilities.HOOKUP_INFRASTRUCTURE_TYPES
    .find((type) => occupations.postForInfrastructure(type) === post);
  if (!infrastructureType) return null;

  const cityId = (worldState.communities || [])
    .find((c) => c.id === npc.communityId)?.city_id ?? null;
  if (cityId == null) return null;

  const row = (worldState.infrastructure || []).find(
    (i) => i.city_id === cityId && i.type === infrastructureType && infrastructure.isFailed(i),
  );
  if (!row) return null;

  const anchor = options.anchorPropertyId != null
    ? (worldState.properties || []).find((p) => p.id === options.anchorPropertyId)
    : communityAnchor(worldState, npc.communityId);
  if (!anchor) return null;

  const mission = missions.generateMission(worldState, {
    locationId: anchor.id,
    objective: `Hook real infrastructure ${row.id} (${infrastructureType}) back up informally — `
      + `you genuinely hold the real ${post} post this takes`,
    reward: options.reward ?? MISSION_HOOKUP_REWARD,
  });
  return { mission, infrastructureId: row.id, infrastructureType, workerEntityId: npc.id };
}

module.exports = {
  MISSION_RECRUIT_REWARD,
  MISSION_ALLIANCE_REWARD,
  MISSION_SPY_REWARD,
  MISSION_BARTER_REWARD,
  MISSION_HUNT_REWARD,
  MISSION_TRAVEL_REWARD,
  MISSION_NOMADIC_REWARD,
  MISSION_EXPANSION_REWARD,
  MISSION_EXTORTION_REWARD,
  MISSION_BUSINESS_REWARD,
  MISSION_DRUG_REWARD,
  MISSION_RAILWAY_REWARD,
  MISSION_ENCOUNTER_REWARD,
  MISSION_STALLED_VEHICLE_REWARD,
  MISSION_TERRITORY_REWARD,
  MISSION_DIPLOMACY_REWARD,
  MISSION_BETTING_REWARD,
  MISSION_COMMUNITY_STRUCTURE_REWARD,
  MISSION_POLICING_REWARD,
  MISSION_INSTALL_CAMERA_REWARD,
  MISSION_DISABLE_CAMERA_REWARD,
  MISSION_EXPLOIT_CAMERA_REWARD,
  MISSION_ZOO_ESCAPE_REWARD,
  MISSION_TOURING_REWARD,
  MISSION_RETAKE_REWARD,
  MISSION_GAS_STATION_REWARD,
  MISSION_INFILTRATE_ELITE_REWARD,
  MISSION_TEAMUP_ELITE_REWARD,
  MISSION_HOOKUP_REWARD,
  TOURING_TARGET_TYPES,
  ELITE_OPERATION_TYPES,
  offerRecruitMission,
  offerAllianceMission,
  offerSpyMission,
  offerBarterMission,
  offerHuntMission,
  offerTravelMission,
  offerTouringMission,
  offerSmallTownMission,
  offerLakeTownMission,
  offerRiverTownMission,
  offerCaveMission,
  offerDifferentCountryMission,
  offerNomadicMission,
  offerExpansionMission,
  offerExtortionMission,
  offerBusinessMission,
  offerDrugMission,
  offerRailwayMission,
  offerEncounterMission,
  offerTerritoryMission,
  offerDiplomacyMission,
  offerBettingMission,
  offerCommunityStructureMission,
  offerPolicingMission,
  offerInstallCameraMission,
  offerDisableCameraMission,
  offerExploitCameraMission,
  offerRetakeMission,
  offerGasStationMission,
  offerInfiltrateEliteMission,
  offerTechInfiltrationMission,
  offerFoodInfiltrationMission,
  offerMilitaryInfiltrationMission,
  offerAnyEliteInfiltrationMission,
  offerTeamUpWithEliteMission,
  offerTechTeamUpMission,
  offerFoodTeamUpMission,
  offerMilitaryTeamUpMission,
  offerAnyEliteTeamUpMission,
  offerHookupMission,
};
