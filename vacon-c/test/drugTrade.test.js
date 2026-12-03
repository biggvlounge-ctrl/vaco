// server/drugTrade.js — drug organization hierarchy, real production/
// import chains, street-level dealing, and the prison-pipeline tie-in.
// See that file's own header for the full design and its real,
// DEA/DOJ-cited research.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const drugTrade = require('../server/drugTrade.js');
const membership = require('../server/membership.js');
const inventory = require('../server/inventory.js');
const economy = require('../server/economy.js');
const territory = require('../server/territory.js');
const justice = require('../server/justice.js');
const heat = require('../server/heat.js');
const crime = require('../server/crime.js');
const { seededDraw } = require('../server/seeded.js');

const w = engine.WorldState;

let nextId = 980001;

function flatTraits(value) {
  return () => value;
}

function adult(traitValueFor, communityId = null) {
  const npc = engine.generateNPC({ traitValueFor, communityId });
  npc.createdTick = w.tick - 30 * 365;
  return npc;
}

function gang(leaderId) {
  return engine.generateOrganization({ name: `Gang ${nextId += 1}`, type: 'gang', leaderId });
}

// A real gang member whose own live gang tier reads deterministically
// (never a tie, which `membership.gangTierFor` resolves to
// `associate` on purpose). Territorial Instinct strictly highest of
// the four real faction dimensions -> `soldier`.
function soldierIn(gangOrg) {
  const npc = adult((def) => {
    if (def.family !== 'faction') return 50;
    if (def.name === 'Territorial Instinct') return 95;
    if (def.name === 'Defection Risk') return 50; // shot_caller score = 100 - this
    return 5;
  }, nextId += 1); // a real communityId -- runStreetDealing skips anyone with none
  membership.joinOrganization(w, { entityId: npc.id, organizationId: gangOrg.id });
  return npc;
}

// ---------------------------------------------------------------------
// registerDrugItems
// ---------------------------------------------------------------------

test('registerDrugItems registers all seven real substances, idempotently', () => {
  drugTrade.registerDrugItems(w);
  for (const name of drugTrade.SUBSTANCE_NAMES) {
    assert.ok(w.barterItems.some((it) => it.name === name));
  }
  const second = drugTrade.registerDrugItems(w);
  assert.equal(second, 0, 'a second real call registers nothing new');
});

// ---------------------------------------------------------------------
// gangOf
// ---------------------------------------------------------------------

test('gangOf: the real gang an entity actually belongs to, null otherwise', () => {
  const leader = adult(flatTraits(50));
  const org = gang(leader.id);
  const member = adult(flatTraits(50));
  membership.joinOrganization(w, { entityId: member.id, organizationId: org.id });
  assert.equal(drugTrade.gangOf(w, member.id)?.id, org.id);

  const business = engine.generateOrganization({ name: `Biz ${nextId += 1}`, type: 'business', leaderId: null });
  const employee = adult(flatTraits(50));
  membership.joinOrganization(w, { entityId: employee.id, organizationId: business.id });
  assert.equal(drugTrade.gangOf(w, employee.id), null, 'membership in a non-gang organization does not count');

  const stranger = adult(flatTraits(50));
  assert.equal(drugTrade.gangOf(w, stranger.id), null);
});

// ---------------------------------------------------------------------
// cartelConnectionEligible / grantCartelConnection
// ---------------------------------------------------------------------

test('cartelConnectionEligible: true only for a real gang whose real leader clears the real threshold', () => {
  const highTies = adult((def) => (def.family === 'criminal' && def.name === 'Black Market Ties' ? 90 : 50));
  const connectedOrg = gang(highTies.id);
  assert.equal(drugTrade.cartelConnectionEligible(w, connectedOrg.id), true);

  const lowTies = adult((def) => (def.family === 'criminal' && def.name === 'Black Market Ties' ? 5 : 50));
  const unconnectedOrg = gang(lowTies.id);
  assert.equal(drugTrade.cartelConnectionEligible(w, unconnectedOrg.id), false);

  const business = engine.generateOrganization({ name: `Biz ${nextId += 1}`, type: 'business', leaderId: highTies.id });
  assert.equal(drugTrade.cartelConnectionEligible(w, business.id), false, 'not a real gang at all');

  const leaderless = engine.generateOrganization({ name: `Gang ${nextId += 1}`, type: 'gang', leaderId: null });
  assert.equal(drugTrade.cartelConnectionEligible(w, leaderless.id), false);
});

test('grantCartelConnection: real validation, and refuses an ineligible organization', () => {
  const highTies = adult((def) => (def.family === 'criminal' && def.name === 'Black Market Ties' ? 90 : 50));
  const org = gang(highTies.id);

  assert.throws(
    () => drugTrade.grantCartelConnection(w, org.id, 'russian'),
    /not a real region/,
  );
  assert.throws(
    () => drugTrade.grantCartelConnection(w, 999999, 'mexican'),
    /no organization with id/,
  );

  const lowTies = adult((def) => (def.family === 'criminal' && def.name === 'Black Market Ties' ? 5 : 50));
  const ineligible = gang(lowTies.id);
  assert.throws(
    () => drugTrade.grantCartelConnection(w, ineligible.id, 'mexican'),
    /has no real leader whose/,
  );

  const granted = drugTrade.grantCartelConnection(w, org.id, 'colombian');
  assert.equal(granted.cartelConnection, 'colombian');
});

// ---------------------------------------------------------------------
// kingpinScaleOf
// ---------------------------------------------------------------------

test('kingpinScaleOf: null with no real territory, "local" in one city, "regional" across two or more', () => {
  const leader = adult(flatTraits(50));
  const org = engine.generateFaction({ name: `Faction ${nextId += 1}`, type: 'gang', leaderId: leader.id });
  assert.equal(drugTrade.kingpinScaleOf(w, org.id), null);

  territory.generateTerritoryBlock(w, { factionId: org.id, cityId: 1, communityId: 1 });
  assert.equal(drugTrade.kingpinScaleOf(w, org.id), 'local');

  territory.generateTerritoryBlock(w, { factionId: org.id, cityId: 2, communityId: 2 });
  assert.equal(drugTrade.kingpinScaleOf(w, org.id), 'regional');
});

// ---------------------------------------------------------------------
// produceMarijuana / convertCrack / importSubstance
// ---------------------------------------------------------------------

test('produceMarijuana: a real gang member grows a real bounded batch; a non-member is refused', () => {
  const leader = adult(flatTraits(50));
  const org = gang(leader.id);
  const grower = adult(flatTraits(50));
  membership.joinOrganization(w, { entityId: grower.id, organizationId: org.id });

  drugTrade.produceMarijuana(w, grower.id, { tick: 0 });
  assert.equal(inventory.quantityOf(w, grower.id, 'marijuana'), drugTrade.BATCH_SIZE);

  const stranger = adult(flatTraits(50));
  assert.throws(() => drugTrade.produceMarijuana(w, stranger.id, { tick: 0 }), /not a real member of any real gang/);
});

test('convertCrack: real held cocaine converts to real crack; refuses with none held', () => {
  const leader = adult(flatTraits(50));
  const org = gang(leader.id);
  const cook = adult(flatTraits(50));
  membership.joinOrganization(w, { entityId: cook.id, organizationId: org.id });

  assert.throws(() => drugTrade.convertCrack(w, cook.id, { tick: 0 }), /holds no real cocaine/);

  drugTrade.registerDrugItems(w);
  inventory.give(w, { entityId: cook.id, itemName: 'cocaine', quantity: 4, tick: 0 });
  drugTrade.convertCrack(w, cook.id, { tick: 0 });
  assert.equal(inventory.quantityOf(w, cook.id, 'crack_cocaine'), 4);
  assert.equal(inventory.quantityOf(w, cook.id, 'cocaine'), 0);
});

test('importSubstance: refuses a non-import-required substance, refuses with no real cartel connection, refuses a region mismatch, succeeds when connected', () => {
  const highTies = adult((def) => (def.family === 'criminal' && def.name === 'Black Market Ties' ? 90 : 50));
  const org = gang(highTies.id);
  const importer = adult(flatTraits(50));
  membership.joinOrganization(w, { entityId: importer.id, organizationId: org.id });

  assert.throws(
    () => drugTrade.importSubstance(w, importer.id, 'marijuana', { tick: 0 }),
    /is not import-required/,
  );
  assert.throws(
    () => drugTrade.importSubstance(w, importer.id, 'cocaine', { tick: 0 }),
    /has no real cartel connection/,
  );

  drugTrade.grantCartelConnection(w, org.id, 'mexican');
  assert.throws(
    () => drugTrade.importSubstance(w, importer.id, 'cocaine', { tick: 0 }),
    /does not supply cocaine/,
  );

  drugTrade.importSubstance(w, importer.id, 'methamphetamine', { tick: 0 });
  assert.equal(inventory.quantityOf(w, importer.id, 'methamphetamine'), drugTrade.BATCH_SIZE);

  // synthetic_cannabinoids has no required region -- any real
  // connection works.
  drugTrade.importSubstance(w, importer.id, 'synthetic_cannabinoids', { tick: 0 });
  assert.equal(inventory.quantityOf(w, importer.id, 'synthetic_cannabinoids'), drugTrade.BATCH_SIZE);
});

// ---------------------------------------------------------------------
// runStreetDealing
// ---------------------------------------------------------------------

test('runStreetDealing: a real street-level dealer (soldier/associate tier) holding a real substance eventually sells it, crediting real money and recording a real drug-category crime', () => {
  const leader = adult(flatTraits(50));
  const org = gang(leader.id);
  const dealer = soldierIn(org);
  drugTrade.produceMarijuana(w, dealer.id, { tick: 0 });

  const tier = membership.gangTierFor(w, org.id, dealer.id, 0);
  assert.ok(['soldier', 'associate'].includes(tier), `fixture must produce a real street-level tier, got ${tier}`);

  let sold = null;
  for (let tick = 0; tick < 30000 && !sold; tick += 1) {
    const incidents = drugTrade.runStreetDealing(w, tick);
    if (incidents.length) sold = incidents[0];
  }
  assert.ok(sold, 'a real street-level dealer holding a real substance must sell within 30000 real ticks');
  assert.equal(sold.category, 'drug');
  assert.equal(sold.perpetrator_entity_id, dealer.id);
  assert.equal(sold.victim_entity_id, null, 'a drug sale has no real victim');
  assert.ok(inventory.quantityOf(w, dealer.id, 'marijuana') < drugTrade.BATCH_SIZE, 'the real sale actually reduced real held inventory');
  assert.ok(Number(economy.getLatestFinances(w, dealer.id)?.savings) > 0, 'the real sale actually credited real money');
});

test('runStreetDealing never sells for a real gang\'s own leader/lieutenant/shot_caller tier, or for someone holding nothing', () => {
  const leader = adult((def) => (def.family === 'faction' && def.name === 'Territorial Instinct' ? 95 : 5));
  const org = gang(leader.id);
  membership.joinOrganization(w, { entityId: leader.id, organizationId: org.id });
  drugTrade.produceMarijuana(w, leader.id, { tick: 0 });
  // The real org leader's own tier is always 'leader', never a
  // street-level one -- membership.gangTierFor's own first, real
  // check.
  assert.equal(membership.gangTierFor(w, org.id, leader.id, 0), 'leader');

  for (let tick = 0; tick < 2000; tick += 1) {
    const incidents = drugTrade.runStreetDealing(w, tick);
    assert.equal(incidents.filter((i) => i.perpetrator_entity_id === leader.id).length, 0);
  }
});

// ---------------------------------------------------------------------
// dealDrugs — task #129, the real player-facing half of this
// mechanism, sharing resolveSale with runStreetDealing's own sweep.
// ---------------------------------------------------------------------

test('dealDrugs sells a real held substance RIGHT NOW for a real soldier/associate, crediting real money and recording a real drug-category crime', () => {
  const leader = adult(flatTraits(50));
  const org = gang(leader.id);
  const dealer = soldierIn(org);
  drugTrade.produceMarijuana(w, dealer.id, { tick: 0 });

  const sold = drugTrade.dealDrugs(w, dealer.id, { itemName: 'marijuana', tick: 0 });
  assert.equal(sold.category, 'drug');
  assert.equal(sold.perpetrator_entity_id, dealer.id);
  assert.equal(sold.victim_entity_id, null, 'a drug sale has no real victim');
  assert.equal(inventory.quantityOf(w, dealer.id, 'marijuana'), 0, 'dealing the full held amount leaves none behind');
  assert.ok(Number(economy.getLatestFinances(w, dealer.id)?.savings) > 0, 'the real sale actually credited real money');
});

test('dealDrugs respects an explicit quantity, bounded to what is actually held', () => {
  const leader = adult(flatTraits(50));
  const org = gang(leader.id);
  const dealer = soldierIn(org);
  drugTrade.produceMarijuana(w, dealer.id, { tick: 0 });
  const held = inventory.quantityOf(w, dealer.id, 'marijuana');

  drugTrade.dealDrugs(w, dealer.id, { itemName: 'marijuana', quantity: 3, tick: 0 });
  assert.equal(inventory.quantityOf(w, dealer.id, 'marijuana'), held - 3);

  // Asking for more than held is bounded down, never an overdraw.
  drugTrade.dealDrugs(w, dealer.id, { itemName: 'marijuana', quantity: 999, tick: 0 });
  assert.equal(inventory.quantityOf(w, dealer.id, 'marijuana'), 0);
});

test('dealDrugs throws for a substance name that is not real', () => {
  const leader = adult(flatTraits(50));
  const org = gang(leader.id);
  const dealer = soldierIn(org);
  assert.throws(() => drugTrade.dealDrugs(w, dealer.id, { itemName: 'fairy_dust', tick: 0 }), /not a real substance/);
});

test('dealDrugs throws for an entity who is not a real member of any real gang', () => {
  const loner = adult(flatTraits(50), nextId += 1);
  assert.throws(
    () => drugTrade.dealDrugs(w, loner.id, { itemName: 'marijuana', tick: 0 }),
    /not a real member of any real gang/,
  );
});

test('dealDrugs throws for a real gang leader/lieutenant/shot_caller tier, never a street-level-only verb bypassed', () => {
  const leader = adult((def) => (def.family === 'faction' && def.name === 'Territorial Instinct' ? 95 : 5));
  const org = gang(leader.id);
  membership.joinOrganization(w, { entityId: leader.id, organizationId: org.id });
  drugTrade.produceMarijuana(w, leader.id, { tick: 0 });
  assert.equal(membership.gangTierFor(w, org.id, leader.id, 0), 'leader');

  assert.throws(
    () => drugTrade.dealDrugs(w, leader.id, { itemName: 'marijuana', tick: 0 }),
    /does not deal street-level/,
  );
});

test('dealDrugs throws when the real soldier/associate holds none of the named substance', () => {
  const leader = adult(flatTraits(50));
  const org = gang(leader.id);
  const dealer = soldierIn(org);
  assert.throws(
    () => drugTrade.dealDrugs(w, dealer.id, { itemName: 'cocaine', tick: 0 }),
    /holds no real cocaine/,
  );
});

test('mutation check: dealDrugs and runStreetDealing credit the identical real price for the identical substance and quantity', () => {
  const leaderA = adult(flatTraits(50));
  const orgA = gang(leaderA.id);
  const dealerA = soldierIn(orgA);
  drugTrade.produceMarijuana(w, dealerA.id, { tick: 0 });
  drugTrade.dealDrugs(w, dealerA.id, { itemName: 'marijuana', quantity: 4, tick: 0 });
  const creditedByDealDrugs = Number(economy.getLatestFinances(w, dealerA.id)?.savings ?? 0);

  const leaderB = adult(flatTraits(50));
  const orgB = gang(leaderB.id);
  const dealerB = soldierIn(orgB);
  const resolved = drugTrade.resolveSale(w, {
    entityId: dealerB.id, itemName: 'marijuana', quantity: 4, tick: 0,
  });
  const creditedByResolveSale = Number(economy.getLatestFinances(w, dealerB.id)?.savings ?? 0);

  assert.equal(creditedByDealDrugs, creditedByResolveSale, 'the two real callers must compute the identical price');
  assert.equal(creditedByDealDrugs, Math.round(drugTrade.SUBSTANCES.marijuana.baseValue * 4 * 100) / 100);
  assert.equal(resolved.category, 'drug');
});

// ---------------------------------------------------------------------
// runPrisonSmuggling
// ---------------------------------------------------------------------

function prisonWithGang() {
  const cityId = nextId += 1;
  const communityId = nextId += 1;
  w.cities.push({ id: cityId, name: `Smuggle City ${cityId}`, region_id: null });
  w.communities.push({ id: communityId, city_id: cityId, name: `Smuggle Community ${communityId}`, population: 10 });
  const gov = engine.generateOrganization({ name: `Gov ${cityId}`, type: 'government' });
  w.governments.push({ organization_id: gov.id, scope_type: 'city', scope_id: cityId });
  const prison = engine.generateProperty({
    type: 'government', value: 1000000, landmarkCategory: 'prison',
  });
  prison.city_id = cityId;
  prison.community_id = communityId;
  prison.operating_organization_id = gov.id;

  const inmate1 = adult((def) => (def.family === 'criminal' && def.name === 'Black Market Ties' ? 95 : 50));
  const inmate2 = adult(flatTraits(50));
  for (const inmate of [inmate1, inmate2]) {
    inmate.status = 'imprisoned';
    w.courtCases.push({
      id: w.courtCases.length + 1, defendant_entity_id: inmate.id, status: 'convicted', released_tick: null,
      prison_property_id: prison.id, city_id: cityId, community_id: communityId, category: 'theft',
      sentence_ticks: 999999, charged_tick: 0, incident_id: 1, law_id: 100,
    });
  }
  const prisonGang = justice.ensurePrisonGang(w, prison.id, 0);
  return { prison, gov, prisonGang };
}

test('runPrisonSmuggling: no real cartel-connected prison gang, no real corrupt staff -> nothing happens', () => {
  const { prison, gov } = prisonWithGang();
  const clean = adult((def) => (def.family === 'leadership' && def.name === 'Corruption Risk' ? 5 : 50));
  economy.hireEntity(w, { entityId: clean.id, employerOrganizationId: gov.id, wage: 50, position: 'guard', tick: 0 });

  for (let tick = 0; tick < 2000; tick += 1) {
    const incidents = drugTrade.runPrisonSmuggling(w, { tick });
    assert.equal(incidents.length, 0);
  }
  void prison;
});

test('runPrisonSmuggling: a real cartel-connected prison gang with only real CLEAN staff never smuggles', () => {
  const { prison, gov, prisonGang } = prisonWithGang();
  drugTrade.grantCartelConnection(w, prisonGang.id, 'mexican');
  const clean = adult((def) => (def.family === 'leadership' && def.name === 'Corruption Risk' ? 5 : 50));
  economy.hireEntity(w, { entityId: clean.id, employerOrganizationId: gov.id, wage: 50, position: 'guard', tick: 0 });

  for (let tick = 0; tick < 5000; tick += 1) {
    const incidents = drugTrade.runPrisonSmuggling(w, { tick });
    assert.equal(incidents.length, 0);
  }
  void prison;
});

test('runPrisonSmuggling: a real corrupt guard/warden smuggles a real substance into a real cartel-connected prison gang\'s own real leader', () => {
  const { prison, gov, prisonGang } = prisonWithGang();
  drugTrade.grantCartelConnection(w, prisonGang.id, 'mexican');
  const dirty = adult((def) => (def.family === 'leadership' && def.name === 'Corruption Risk' ? 90 : 50));
  economy.hireEntity(w, { entityId: dirty.id, employerOrganizationId: gov.id, wage: 50, position: 'guard', tick: 0 });

  let smuggled = null;
  for (let tick = 0; tick < 30000 && !smuggled; tick += 1) {
    const incidents = drugTrade.runPrisonSmuggling(w, { tick });
    if (incidents.length) smuggled = incidents[0];
  }
  assert.ok(smuggled, 'a real corrupt guard at a real cartel-connected prison gang must smuggle within 30000 real ticks');
  assert.equal(smuggled.category, 'drug');
  assert.equal(smuggled.perpetrator_entity_id, dirty.id);

  const leaderHolding = (w.inventory || []).find(
    (h) => h.holder_entity_id === prisonGang.leader_id && drugTrade.SUBSTANCE_NAMES.includes(h.item_name),
  );
  assert.ok(leaderHolding, 'the real prison gang\'s own real inside leader actually received the real substance');
  void prison;
});

// ---------------------------------------------------------------------
// Task #174: idle-population-driven ramp-up (cityPopulationOf /
// idleDealingMultiplierFor)
// ---------------------------------------------------------------------

function idleYouth(communityId) {
  const npc = adult(flatTraits(50), communityId);
  npc.createdTick = w.tick - 20 * 365; // real age inside IDLE_YOUTH_AGE_RANGE
  return npc;
}

function employedYouth(communityId) {
  const npc = idleYouth(communityId);
  w.employmentRecords.push({
    id: nextId += 1, entity_id: npc.id, employer_organization_id: null, wage: 10, position: 'clerk', status: 'active',
  });
  return npc;
}

test('cityPopulationOf: 0 for a cityId with no real backing community', () => {
  assert.equal(drugTrade.cityPopulationOf(w, nextId += 1), 0);
});

test('idleDealingMultiplierFor: 1 for a communityId with no real backing community', () => {
  assert.equal(drugTrade.idleDealingMultiplierFor(w, nextId += 1, w.tick), 1);
});

test('idleDealingMultiplierFor scales between 1 and the real IDLE_YOUTH_WEIGHT by the real idle share of the dealer\'s own city', () => {
  const cityId = nextId += 1;
  const communityId = nextId += 1;
  w.cities.push({ id: cityId });
  w.communities.push({ id: communityId, city_id: cityId });

  const idleOne = idleYouth(communityId);
  const idleTwo = idleYouth(communityId);
  const tooOld = adult(flatTraits(50), communityId); // 30 -- outside IDLE_YOUTH_AGE_RANGE
  const workingYouth = employedYouth(communityId);

  assert.equal(crime.isIdleYouth(w, idleOne, w.tick), true);
  assert.equal(crime.isIdleYouth(w, idleTwo, w.tick), true);
  assert.equal(crime.isIdleYouth(w, tooOld, w.tick), false);
  assert.equal(crime.isIdleYouth(w, workingYouth, w.tick), false);
  assert.equal(drugTrade.cityPopulationOf(w, cityId), 4);

  const idleShare = 2 / 4;
  const expected = 1 + (crime.IDLE_YOUTH_WEIGHT - 1) * idleShare;
  assert.equal(drugTrade.idleDealingMultiplierFor(w, communityId, w.tick), expected);
});

test('mutation check: the identical real dealer, at the identical real tick and seeded draw, sells only once moved into the real high-idle city -- never in the real zero-idle one', () => {
  // Two real cities: one with no idle population at all (the dealer
  // plus one employed youth of the identical age band), one where
  // most of the real population is genuinely idle
  // (`crime.isIdleYouth`). The dealer itself can never read as idle --
  // real gang membership is itself a real organisation membership,
  // which `isIdleYouth` excludes by its own definition -- so this is
  // a real test of the SURROUNDING population, not of the dealer.
  const zeroIdleCityId = nextId += 1;
  const zeroIdleCommunityId = nextId += 1;
  w.cities.push({ id: zeroIdleCityId });
  w.communities.push({ id: zeroIdleCommunityId, city_id: zeroIdleCityId });
  employedYouth(zeroIdleCommunityId);

  const highIdleCityId = nextId += 1;
  const highIdleCommunityId = nextId += 1;
  w.cities.push({ id: highIdleCityId });
  w.communities.push({ id: highIdleCommunityId, city_id: highIdleCityId });
  for (let i = 0; i < 20; i += 1) idleYouth(highIdleCommunityId);

  const leader = adult(flatTraits(50));
  const org = gang(leader.id);
  const dealer = soldierIn(org);
  dealer.communityId = zeroIdleCommunityId;
  drugTrade.produceMarijuana(w, dealer.id, { tick: 0 });
  const tier = membership.gangTierFor(w, org.id, dealer.id, 0);
  assert.ok(['soldier', 'associate'].includes(tier), `fixture must produce a real street-level tier, got ${tier}`);

  assert.equal(drugTrade.idleDealingMultiplierFor(w, zeroIdleCommunityId, w.tick), 1);
  const highMultiplier = drugTrade.idleDealingMultiplierFor(w, highIdleCommunityId, w.tick);
  assert.ok(highMultiplier > 1, 'fixture must produce a real idle-inflated multiplier above 1');

  // The real, seeded draw this dealer's own id produces is identical
  // at the same tick regardless of which community they live in --
  // `runStreetDealing`'s own `seededDraw` key never reads community.
  // Find a real tick where it falls strictly between the real base
  // risk and the real idle-inflated one, the same "boundary draw
  // rather than a statistical trial" technique this project's own
  // fiftieth standing rule already used for GUN_CHAOS_MULTIPLIER.
  const lowRisk = drugTrade.BASE_DEALING_RISK;
  const highRisk = drugTrade.BASE_DEALING_RISK * highMultiplier;
  let boundaryTick = null;
  for (let t = 0; t < 2000000; t += 1) {
    const draw = seededDraw([w.seed ?? 'world', dealer.id, t, 'crime:drug']);
    if (draw > lowRisk && draw < highRisk) { boundaryTick = t; break; }
  }
  assert.ok(boundaryTick !== null,
    'fixture must find a real tick where the seeded draw falls strictly between the base and idle-inflated risk');

  const beforeHolding = inventory.quantityOf(w, dealer.id, 'marijuana');
  const noSale = drugTrade.runStreetDealing(w, boundaryTick)
    .filter((i) => i.perpetrator_entity_id === dealer.id);
  assert.equal(noSale.length, 0, 'the identical dealer, at the identical boundary tick, must NOT sell in the real zero-idle city');
  assert.equal(inventory.quantityOf(w, dealer.id, 'marijuana'), beforeHolding, 'a non-sale must not have touched real held inventory');

  dealer.communityId = highIdleCommunityId;
  const sold = drugTrade.runStreetDealing(w, boundaryTick)
    .filter((i) => i.perpetrator_entity_id === dealer.id);
  assert.equal(sold.length, 1, 'the identical dealer, at the identical boundary tick, must sell once moved into the real high-idle city');
});

// ---------------------------------------------------------------------
// Task #175: antiCrimePatrolSuppressionFor
// ---------------------------------------------------------------------

test('antiCrimePatrolSuppressionFor: 0 for a community with no real anti-crime patrol organization', () => {
  const org = gang(null);
  assert.equal(drugTrade.antiCrimePatrolSuppressionFor(w, nextId += 1, org.id), 0);
});

test('antiCrimePatrolSuppressionFor is the real power ratio -- patrol over patrol-plus-gang -- never a flat or guaranteed number', () => {
  const communityId = nextId += 1;
  const patrol = engine.generateOrganization({
    name: `Patrol ${nextId += 1}`, type: 'club',
    traitValueFor: (def) => (def.family === 'organization' && def.name === 'power' ? 60 : 50),
  });
  patrol.archetype = 'community anti-crime patrol';
  patrol.community_id = communityId;

  const weakGang = engine.generateOrganization({
    name: `Gang ${nextId += 1}`, type: 'gang',
    traitValueFor: (def) => (def.family === 'organization' && def.name === 'power' ? 20 : 50),
  });

  const suppression = drugTrade.antiCrimePatrolSuppressionFor(w, communityId, weakGang.id);
  assert.equal(suppression, 60 / (60 + 20));

  // A gang far stronger than the patrol suppresses little -- "variable
  // success," never a guaranteed win for the patrol.
  const strongGang = engine.generateOrganization({
    name: `Gang ${nextId += 1}`, type: 'gang',
    traitValueFor: (def) => (def.family === 'organization' && def.name === 'power' ? 95 : 50),
  });
  const weakerSuppression = drugTrade.antiCrimePatrolSuppressionFor(w, communityId, strongGang.id);
  assert.ok(weakerSuppression < suppression,
    'a stronger gang must suppress less than a weaker one against the identical real patrol');
  assert.ok(weakerSuppression > 0, 'even a strong gang faces some real, nonzero suppression');
});

test('mutation check: a real anti-crime patrol that genuinely outweighs the gang suppresses street dealing to nothing over many ticks', () => {
  const { getTraitId } = require('../server/traitDefinitions.js');

  function setOrgPower(organizationId, value) {
    const traitId = getTraitId('organization', 'power');
    const row = engine.WorldState.entityTraits.find(
      (r) => r.entity_id === organizationId && r.trait_id === traitId,
    );
    if (!row) throw new Error(`organization ${organizationId} carries no organization.power row`);
    row.current_value = value;
    row.base_value = value;
  }

  const communityId = nextId += 1;
  const dominantPatrol = engine.generateOrganization({ name: `Patrol ${nextId += 1}`, type: 'club' });
  setOrgPower(dominantPatrol.id, 99);
  dominantPatrol.archetype = 'community anti-crime patrol';
  dominantPatrol.community_id = communityId;

  const leader = adult((def) => (def.family === 'faction' && def.name === 'Territorial Instinct' ? 95 : 5));
  const org = gang(leader.id);
  // A near-powerless gang, so the ratio reads close to 1 -- the real
  // "the patrol overwhelms this particular gang" case, not merely a
  // coin flip.
  setOrgPower(org.id, 1);
  const dealer = soldierIn(org);
  dealer.communityId = communityId;
  drugTrade.produceMarijuana(w, dealer.id, { tick: 0 });

  const suppression = drugTrade.antiCrimePatrolSuppressionFor(w, communityId, org.id);
  assert.ok(suppression > 0.9, 'fixture must produce a real, dominant anti-crime suppression ratio');

  for (let tick = 0; tick < 3000; tick += 1) {
    const incidents = drugTrade.runStreetDealing(w, tick);
    assert.equal(incidents.filter((i) => i.perpetrator_entity_id === dealer.id).length, 0);
  }
});
