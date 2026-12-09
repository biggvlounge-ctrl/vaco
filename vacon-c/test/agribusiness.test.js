// server/agribusiness.js -- task #190: "seedless/patented-seed
// agribusiness control restricting real farming + fishing
// restriction/taxation." See that file's own header for the real,
// cited shape both halves take (Bowman v. Monsanto Co.'s own real
// seed-patent licensing restriction; the real, documented U.S. state
// fishing-licence-fee-funds-wildlife-management shape) and why no new
// opt-in flag is needed: both gates are no-ops until something
// explicitly calls `patentSeed`/`restrictFishing`.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const produce = require('../server/produce.js');
const economy = require('../server/economy.js');
const occupations = require('../server/occupations.js');
const engine = require('../server/engine.js');
const politics = require('../server/politics.js');
const agribusiness = require('../server/agribusiness.js');

const SKILL_DEFINITIONS = engine.TRAIT_DEFINITIONS.filter((d) => d.family === 'skills');

// -- the lightweight fixture, same shape produce.test.js's own `world`/
// `person`/`employer` already use -- this file composes produce.js
// directly and needs nothing heavier for the seed-patent half.
function world(options = {}) {
  const { tick = 10000 } = options;
  const w = {
    tick,
    npcs: [],
    entityTraits: [],
    inventory: [],
    barterItems: [],
    employmentRecords: [],
    organizations: [],
    individualFinances: [],
    events: [],
    nextEntityId: 1,
  };
  economy.reseedIds(w);
  return w;
}

function person(w, { id, skills = {} } = {}) {
  const npc = { id, status: 'active', education: 'secondary', createdTick: w.tick - 30 * 365, traits: {} };
  w.npcs.push(npc);
  for (const [name, value] of Object.entries(skills)) {
    const definition = SKILL_DEFINITIONS.find((d) => d.name === name);
    w.entityTraits.push({
      entity_id: id,
      trait_id: definition.trait_id,
      base_value: value,
      current_value: value,
      key_modifier: 0,
      temporary_modifier: 0,
      permanent_modifier: 0,
      experience_modifier: 0,
      environmental_modifier: 0,
      relationship_modifier: 0,
    });
  }
  return npc;
}

function business(w) {
  const org = { id: w.organizations.length + 1, type: 'business' };
  w.organizations.push(org);
  return org;
}

function corporation(w) {
  const org = { id: w.organizations.length + 1, type: 'corporation' };
  w.organizations.push(org);
  return org;
}

function farmer(w, id) {
  return person(w, { id, skills: { Agriculture: 90 } });
}

// ---------------------------------------------------------------------
// Seed patents -- validation
// ---------------------------------------------------------------------

test('patentSeed: throws for an organization that is not a real corporation', () => {
  const w = world();
  const notACorp = business(w);
  assert.throws(() => agribusiness.patentSeed(w, { corporationId: notACorp.id, cropName: 'wheat' }), /not a real corporation/);
});

test('patentSeed: throws for a name that is not a real §26 crop', () => {
  const w = world();
  const corp = corporation(w);
  assert.throws(() => agribusiness.patentSeed(w, { corporationId: corp.id, cropName: 'raw_fish' }), /not a real crop/);
  assert.throws(() => agribusiness.patentSeed(w, { corporationId: corp.id, cropName: 'not-a-real-item' }), /not a real crop/);
});

test('patentSeed: idempotent by crop, and re-patenting reassigns the real holder', () => {
  const w = world();
  const first = corporation(w);
  const second = corporation(w);
  agribusiness.patentSeed(w, { corporationId: first.id, cropName: 'wheat' });
  assert.equal(agribusiness.seedPatentHolderOf(w, 'wheat').corporationId, first.id);

  agribusiness.patentSeed(w, { corporationId: second.id, cropName: 'wheat' });
  assert.equal(agribusiness.seedPatentHolderOf(w, 'wheat').corporationId, second.id);
  assert.equal(w.seedPatents.length, 1, 'reassigning the same crop never adds a second row');
});

test('seedPatentHolderOf: null for a crop nobody has ever patented', () => {
  const w = world();
  assert.equal(agribusiness.seedPatentHolderOf(w, 'wheat'), null);
});

// ---------------------------------------------------------------------
// canHarvestCrop -- the real gate, composed on top of produce.canHarvest
// ---------------------------------------------------------------------

test('canHarvestCrop: with no real patent at all, behaves exactly like produce.canHarvest (the default, every existing world)', () => {
  const w = world();
  const grower = farmer(w, 1);
  const org = business(w);
  economy.hireEntity(w, { entityId: grower.id, employerOrganizationId: org.id, wage: 20, position: 'farmer', tick: w.tick });

  assert.deepEqual(agribusiness.canHarvestCrop(w, grower.id, 'wheat'), produce.canHarvest(w, grower.id, 'wheat'));

  const unemployed = farmer(w, 2);
  assert.deepEqual(agribusiness.canHarvestCrop(w, unemployed.id, 'wheat'), produce.canHarvest(w, unemployed.id, 'wheat'));
});

test('canHarvestCrop: a patented crop refuses a farmer employed elsewhere, with no real licence', () => {
  const w = world();
  const corp = corporation(w);
  agribusiness.patentSeed(w, { corporationId: corp.id, cropName: 'wheat' });

  const independentOrg = business(w);
  const grower = farmer(w, 1);
  economy.hireEntity(w, { entityId: grower.id, employerOrganizationId: independentOrg.id, wage: 20, position: 'farmer', tick: w.tick });

  const check = agribusiness.canHarvestCrop(w, grower.id, 'wheat');
  assert.equal(check.ok, false);
  assert.match(check.reason, /patented/);
  assert.equal(check.patentHolderOrganizationId, corp.id);
});

test('canHarvestCrop: real employment AT the patent holder itself needs no separate licence', () => {
  const w = world();
  const corp = corporation(w);
  agribusiness.patentSeed(w, { corporationId: corp.id, cropName: 'wheat' });

  const grower = farmer(w, 1);
  economy.hireEntity(w, { entityId: grower.id, employerOrganizationId: corp.id, wage: 20, position: 'farmer', tick: w.tick });

  assert.equal(agribusiness.canHarvestCrop(w, grower.id, 'wheat').ok, true);
});

test('canHarvestCrop: a real, purchased licence lets an independently-employed farmer plant the patented crop', () => {
  const w = world();
  const corp = corporation(w);
  agribusiness.patentSeed(w, { corporationId: corp.id, cropName: 'wheat' });

  const independentOrg = business(w);
  const grower = farmer(w, 1);
  w.individualFinances.push({ entity_id: grower.id, income: 0, savings: 500, debt: 0, assets: 0, tick: w.tick });
  economy.hireEntity(w, { entityId: grower.id, employerOrganizationId: independentOrg.id, wage: 20, position: 'farmer', tick: w.tick });

  assert.equal(agribusiness.canHarvestCrop(w, grower.id, 'wheat').ok, false);
  agribusiness.purchaseSeedLicense(w, { entityId: grower.id, cropName: 'wheat', tick: w.tick });
  assert.equal(agribusiness.canHarvestCrop(w, grower.id, 'wheat').ok, true);
});

test('canHarvestCrop: the real occupation/tier/skill gate still applies underneath the patent -- a patent never waives it', () => {
  const w = world();
  const corp = corporation(w);
  agribusiness.patentSeed(w, { corporationId: corp.id, cropName: 'wheat' });
  const weakGrower = person(w, { id: 1, skills: { Agriculture: 5 } });
  economy.hireEntity(w, { entityId: weakGrower.id, employerOrganizationId: corp.id, wage: 20, position: 'farmer', tick: w.tick });

  const check = agribusiness.canHarvestCrop(w, weakGrower.id, 'wheat');
  assert.equal(check.ok, false);
  assert.match(check.reason, /Agriculture/, 'the real skill-floor refusal, not the patent one, since employment at the holder already clears the patent gate');
});

// ---------------------------------------------------------------------
// purchaseSeedLicense -- the real royalty, claim-before-pay
// ---------------------------------------------------------------------

test('purchaseSeedLicense: throws for a crop with no real patent holder', () => {
  const w = world();
  const grower = farmer(w, 1);
  assert.throws(() => agribusiness.purchaseSeedLicense(w, { entityId: grower.id, cropName: 'wheat' }), /has no real patent holder/);
});

test('purchaseSeedLicense: pays the real fee out of real savings, crediting the corporation\'s own real assets', () => {
  const w = world();
  const corp = corporation(w);
  agribusiness.patentSeed(w, { corporationId: corp.id, cropName: 'wheat' });
  const grower = farmer(w, 1);
  w.individualFinances.push({ entity_id: grower.id, income: 0, savings: 500, debt: 0, assets: 0, tick: w.tick });

  const before = corp.assets;
  const result = agribusiness.purchaseSeedLicense(w, { entityId: grower.id, cropName: 'wheat', tick: w.tick });

  assert.equal(result.fee, agribusiness.SEED_LICENSE_FEE);
  assert.equal(result.paidFromSavings, agribusiness.SEED_LICENSE_FEE);
  assert.equal(result.addedToDebt, 0);
  assert.equal(corp.assets, (before || 0) + agribusiness.SEED_LICENSE_FEE);
  assert.equal(economy.getLatestFinances(w, grower.id).savings, 500 - agribusiness.SEED_LICENSE_FEE);
});

test('purchaseSeedLicense: an unaffordable fee becomes real debt rather than vanishing or being refused', () => {
  const w = world();
  const corp = corporation(w);
  agribusiness.patentSeed(w, { corporationId: corp.id, cropName: 'wheat' });
  const grower = farmer(w, 1);
  w.individualFinances.push({ entity_id: grower.id, income: 0, savings: 10, debt: 0, assets: 0, tick: w.tick });

  const result = agribusiness.purchaseSeedLicense(w, { entityId: grower.id, cropName: 'wheat', tick: w.tick });
  assert.equal(result.paidFromSavings, 10);
  assert.equal(result.addedToDebt, agribusiness.SEED_LICENSE_FEE - 10);
  assert.equal(economy.getLatestFinances(w, grower.id).debt, agribusiness.SEED_LICENSE_FEE - 10);
});

// ---------------------------------------------------------------------
// Fishing restriction + taxation -- government-held, needs a real
// politics.js government, so this half uses the full engine fixture
// (the identical shape fiscalPolicy.test.js/conscription.test.js
// already use).
// ---------------------------------------------------------------------

const w = engine.WorldState;

function resident(savings = 0) {
  const npc = engine.generateNPC();
  engine.generateIndividualFinances(npc.id, { income: 0, savings, debt: 0, assets: 0 });
  return npc;
}

function civilizationGovernment(leaderId) {
  const org = engine.generateOrganization({ name: `Fishery Authority ${w.nextEntityId}`, type: 'government', leaderId });
  const government = politics.foundGovernment(w, { organizationId: org.id, systemType: 'council' });
  return { org, government };
}

// A city-SCOPED government, its own real community, and a resident
// actually placed inside it -- the identical real jurisdiction
// boundary `conscription.test.js`'s own "outsider" test already
// relies on. Each test builds its own city, so one test's real
// restriction can never leak into another's "nobody is restricted
// yet" assertion the way a shared civilization-wide scope would.
function scopedFishery(leaderId) {
  const org = engine.generateOrganization({ name: `Fishery Authority ${w.nextEntityId}`, type: 'government', leaderId });
  const city = { id: w.nextEntityId + 1, name: `Fishing City ${w.nextEntityId}` };
  w.cities = w.cities || [];
  w.cities.push(city);
  const government = politics.foundGovernment(w, {
    organizationId: org.id, systemType: 'council', scopeType: 'city', scopeId: city.id,
  });
  w.communities = w.communities || [];
  const community = { id: w.communities.length + 1, city_id: city.id };
  w.communities.push(community);
  return { org, government, city, community };
}

function residentIn(communityId, savings = 0) {
  const npc = resident(savings);
  npc.communityId = communityId;
  return npc;
}

test('restrictFishing: throws for an organization that is not a real government', () => {
  const notGov = engine.generateOrganization({ name: 'Not A Government', type: 'business' });
  assert.throws(() => agribusiness.restrictFishing(w, { governmentOrganizationId: notGov.id }), /not a real government/);
});

test('restrictFishing: idempotent per government', () => {
  const leader = resident();
  const { org } = scopedFishery(leader.id);
  agribusiness.restrictFishing(w, { governmentOrganizationId: org.id });
  agribusiness.restrictFishing(w, { governmentOrganizationId: org.id });
  const rows = w.fishingRestrictions.filter((r) => r.governmentOrganizationId === org.id);
  assert.equal(rows.length, 1);
});

test('fishingRestrictionFor: null for a resident outside any restricted government\'s own real jurisdiction', () => {
  const leader = resident();
  const { org } = scopedFishery(leader.id);
  agribusiness.restrictFishing(w, { governmentOrganizationId: org.id });

  const outsider = resident(); // never placed in this government's own real community
  assert.equal(agribusiness.fishingRestrictionFor(w, outsider.id), null);
});

test('fishingRestrictionFor: the real restriction, for a resident actually inside the restricting government\'s own real jurisdiction', () => {
  const leader = resident();
  const { org, community } = scopedFishery(leader.id);
  agribusiness.restrictFishing(w, { governmentOrganizationId: org.id });

  const insider = residentIn(community.id);
  assert.equal(agribusiness.fishingRestrictionFor(w, insider.id)?.governmentOrganizationId, org.id);
});

test('canHarvestFish: with no real restriction at all, behaves exactly like produce.canHarvest', () => {
  const unemployed = resident();
  assert.deepEqual(agribusiness.canHarvestFish(w, unemployed.id), produce.canHarvest(w, unemployed.id, 'raw_fish'));
});

test('canHarvestFish: a real restriction refuses an unlicensed fisher within the restricting government\'s own jurisdiction', () => {
  const leader = resident();
  const { org, community } = scopedFishery(leader.id);
  agribusiness.restrictFishing(w, { governmentOrganizationId: org.id });

  const fisherOrg = engine.generateOrganization({ name: 'Dock Co-op', type: 'business' });
  const fisher = residentIn(community.id);
  engine.applyKeyModifier(fisher.id, 'skills', 'Agriculture', 100, w.tick);
  economy.hireEntity(w, { entityId: fisher.id, employerOrganizationId: fisherOrg.id, wage: 20, position: 'fisher', tick: w.tick });

  const check = agribusiness.canHarvestFish(w, fisher.id);
  assert.equal(check.ok, false);
  assert.match(check.reason, /real licence/);
  assert.equal(check.governmentOrganizationId, org.id);
});

test('purchaseFishingLicense: pays the real fee to the government\'s own real treasury, then canHarvestFish clears', () => {
  const leader = resident();
  const { org, community } = scopedFishery(leader.id);
  agribusiness.restrictFishing(w, { governmentOrganizationId: org.id });

  const fisherOrg = engine.generateOrganization({ name: 'Riverside Co-op', type: 'business' });
  const fisher = residentIn(community.id, 500);
  engine.applyKeyModifier(fisher.id, 'skills', 'Agriculture', 100, w.tick);
  economy.hireEntity(w, { entityId: fisher.id, employerOrganizationId: fisherOrg.id, wage: 20, position: 'fisher', tick: w.tick });

  const refused = agribusiness.canHarvestFish(w, fisher.id);
  assert.equal(refused.ok, false);
  assert.match(refused.reason, /real licence/, 'the licence refusal specifically, not a real occupation/skill gate');

  const before = org.assets;
  const result = agribusiness.purchaseFishingLicense(w, { entityId: fisher.id, governmentOrganizationId: org.id, tick: w.tick });
  assert.equal(result.fee, agribusiness.FISHING_LICENSE_FEE);
  assert.equal(org.assets, (before || 0) + agribusiness.FISHING_LICENSE_FEE);

  assert.equal(agribusiness.canHarvestFish(w, fisher.id).ok, true);
});

test('purchaseFishingLicense: throws for an organization that is not a real government', () => {
  const notGov = engine.generateOrganization({ name: 'Not A Government Either', type: 'business' });
  const someone = resident(100);
  assert.throws(() => agribusiness.purchaseFishingLicense(w, { entityId: someone.id, governmentOrganizationId: notGov.id }), /not a real government/);
});

// ---------------------------------------------------------------------
// The real dispatcher -- POST /api/players/:id/action, the choke
// point an actual player goes through
// ---------------------------------------------------------------------

test('patent-seed reaches agribusiness.js#patentSeed through the real dispatcher, leader-only', () => {
  const founder = resident();
  const corp = engine.generateOrganization({ name: 'AgriCorp', type: 'corporation', founderId: founder.id, leaderId: founder.id });
  const leaderPlayer = engine.generatePlayer({ linkedEntityId: founder.id });
  engine.promoteToLeader(leaderPlayer.id);

  const out = engine.dispatchAction(leaderPlayer.id, {
    action: 'patent-seed', corporationId: corp.id, cropName: 'vegetables',
  });
  assert.equal(out.result.corporationId, corp.id);
  assert.equal(agribusiness.seedPatentHolderOf(w, 'vegetables').corporationId, corp.id);
});

test('patent-seed is refused through the real dispatcher for an entity who does not lead the corporation', () => {
  const founder = resident();
  const corp = engine.generateOrganization({ name: 'Another AgriCorp', type: 'corporation', founderId: founder.id, leaderId: founder.id });
  const impostor = resident();
  // A real leader of a DIFFERENT organization -- promoteToLeader's own
  // real gate requires actually holding SOME seat, so the impostor
  // needs one, just not this corporation's.
  engine.generateOrganization({ name: 'Impostor\'s Own Shop', type: 'business', leaderId: impostor.id });
  const impostorPlayer = engine.generatePlayer({ linkedEntityId: impostor.id });
  engine.promoteToLeader(impostorPlayer.id);

  assert.throws(() => engine.dispatchAction(impostorPlayer.id, {
    action: 'patent-seed', corporationId: corp.id, cropName: 'oranges',
  }), /does not lead organization/);
});

test('restrict-fishing reaches agribusiness.js#restrictFishing through the real dispatcher, leader-only', () => {
  const leader = resident();
  const { org } = civilizationGovernment(leader.id);
  const leaderPlayer = engine.generatePlayer({ linkedEntityId: leader.id });
  engine.promoteToLeader(leaderPlayer.id);

  const out = engine.dispatchAction(leaderPlayer.id, {
    action: 'restrict-fishing', governmentOrganizationId: org.id,
  });
  assert.equal(out.result.governmentOrganizationId, org.id);
});

test('restrict-fishing is refused through the real dispatcher in citizen mode', () => {
  const leader = resident();
  const { org } = civilizationGovernment(leader.id);
  const citizenPlayer = engine.generatePlayer({ linkedEntityId: leader.id });

  assert.throws(
    () => engine.dispatchAction(citizenPlayer.id, { action: 'restrict-fishing', governmentOrganizationId: org.id }),
    /leader/,
  );
});

test('the real "harvest" dispatcher verb becomes patent-aware once a crop is patented -- and stays byte-identical for every item that is not', () => {
  const founder = resident();
  const corp = engine.generateOrganization({ name: 'Harvest Test Corp', type: 'corporation', founderId: founder.id, leaderId: founder.id });
  const leaderPlayer = engine.generatePlayer({ linkedEntityId: founder.id });
  engine.promoteToLeader(leaderPlayer.id);
  engine.dispatchAction(leaderPlayer.id, { action: 'patent-seed', corporationId: corp.id, cropName: 'wheat' });

  const independentOrg = engine.generateOrganization({ name: 'Independent Farm', type: 'business' });
  const grower = resident(500);
  engine.applyKeyModifier(grower.id, 'skills', 'Agriculture', 100, w.tick);
  economy.hireEntity(w, { entityId: grower.id, employerOrganizationId: independentOrg.id, wage: 20, position: 'farmer', tick: w.tick });
  const growerPlayer = engine.generatePlayer({ linkedEntityId: grower.id });

  // An unaffordable/ungated real item (salt) is completely unaffected
  // by the patent on wheat -- the gate is per-crop, not world-wide.
  const saltResult = engine.dispatchAction(growerPlayer.id, { action: 'harvest', name: 'salt' });
  assert.equal(saltResult.result.name, 'salt');

  // The real skill/tier gate is already cleared (boosted above), so
  // the ONLY reason this can fail is the real patent -- asserted
  // unconditionally rather than branched on, per this file's own
  // discipline against a test whose assertion depends on an accident
  // of setup.
  const wheatCheck = engine.dispatchAction(growerPlayer.id, { action: 'harvest', name: 'wheat', check: true });
  assert.equal(wheatCheck.result.check.ok, false);
  assert.match(wheatCheck.result.check.reason, /patented/);

  // A real licence purchase, through the real dispatcher, clears it.
  engine.dispatchAction(growerPlayer.id, { action: 'purchase-seed-license', cropName: 'wheat' });
  const rechecked = engine.dispatchAction(growerPlayer.id, { action: 'harvest', name: 'wheat', check: true });
  assert.equal(rechecked.result.check.ok, true);

  const harvested = engine.dispatchAction(growerPlayer.id, { action: 'harvest', name: 'wheat' });
  assert.equal(harvested.result.name, 'wheat');
});
