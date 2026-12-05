// server/eliteCorporations.js — task #193, "generate real elite
// mega-corporations with owning families, stockholders, and security
// staff." See that file's own header: a real `type: 'corporation'`
// organization (the schema's own enumerated value, never generated
// before this), owned by a real resident whose own real family
// members and any handed-in outside residents invest real fractions
// of their own real savings through `investments.invest` directly —
// never a second, invented ledger.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const eliteCorporations = require('../server/eliteCorporations.js');
const economy = require('../server/economy.js');
const investments = require('../server/investments.js');
const engine = require('../server/engine.js');

function world() {
  const w = {
    tick: 1000,
    seed: 'elite-corp-test',
    npcs: [],
    organizations: [],
    familyMemberships: [],
    individualFinances: [],
    investments: [],
    entityTraits: [],
  };
  economy.reseedIds(w);
  investments.reseedIds(w);
  return w;
}

function person(w, { id, savings = 0 } = {}) {
  w.npcs.push({ id, status: 'active' });
  economy.generateIndividualFinances(w, id, { savings, tick: w.tick });
  return id;
}

function familyLink(w, { entityId, familyId, role = 'member' } = {}) {
  w.familyMemberships.push({ entity_id: entityId, family_id: familyId, role });
}

// A real engine.generateOrganization, pushing into THIS fixture's own
// `w.organizations` rather than the module-level `engine.WorldState` —
// the same stub shape `orgArchetypes.found`'s own tests use when they
// are not using `engine.WorldState` as `w` directly.
function stubGenerateOrganization(w) {
  let nextId = 9000;
  return (options) => {
    const organization = {
      id: nextId++,
      type: options.type,
      name: options.name,
      founder_id: options.founderId ?? null,
      leader_id: options.leaderId ?? null,
      assets: 0,
      income: 0,
    };
    w.organizations.push(organization);
    return organization;
  };
}

test('foundEliteCorporation requires a real generateOrganization, a name, and a real owner', () => {
  const w = world();
  person(w, { id: 1, savings: 1000 });
  assert.throws(
    () => eliteCorporations.foundEliteCorporation(w, { name: 'X', ownerEntityId: 1 }),
    /requires options\.generateOrganization/,
  );
  assert.throws(
    () => eliteCorporations.foundEliteCorporation(w, {
      ownerEntityId: 1, generateOrganization: stubGenerateOrganization(w),
    }),
    /requires a name/,
  );
  assert.throws(
    () => eliteCorporations.foundEliteCorporation(w, {
      name: 'X', ownerEntityId: 999, generateOrganization: stubGenerateOrganization(w),
    }),
    /no living entity 999/,
  );
});

test('founds a real type: corporation, owned (founder and leader) by the real resident handed in', () => {
  const w = world();
  person(w, { id: 1, savings: 1000 });
  const result = eliteCorporations.foundEliteCorporation(w, {
    name: 'Riverfront Holdings', ownerEntityId: 1, generateOrganization: stubGenerateOrganization(w),
  });
  assert.equal(result.organization.type, 'corporation');
  assert.equal(result.organization.founder_id, 1);
  assert.equal(result.organization.leader_id, 1);
  assert.equal(result.organization.name, 'Riverfront Holdings');
});

test('the owner invests a real fraction of their own real savings, never an invented amount', () => {
  const w = world();
  person(w, { id: 1, savings: 1000 });
  const result = eliteCorporations.foundEliteCorporation(w, {
    name: 'X', ownerEntityId: 1, generateOrganization: stubGenerateOrganization(w),
  });
  const expected = Math.floor(1000 * eliteCorporations.OWNER_STAKE_FRACTION);
  assert.equal(result.stockholders.length, 1);
  assert.equal(result.stockholders[0].amount, expected);
  assert.equal(result.stockholders[0].investor_entity_id, 1);
  const finances = economy.getLatestFinances(w, 1);
  assert.equal(finances.savings, 1000 - expected);
});

test('an owner with zero real savings contributes nothing — an honest skip, not a fabricated stake', () => {
  const w = world();
  person(w, { id: 1, savings: 0 });
  const result = eliteCorporations.foundEliteCorporation(w, {
    name: 'X', ownerEntityId: 1, generateOrganization: stubGenerateOrganization(w),
  });
  assert.deepEqual(result.stockholders, []);
});

test('real family members each invest their own real savings; a member with none contributes nothing', () => {
  const w = world();
  person(w, { id: 1, savings: 1000 });
  person(w, { id: 2, savings: 500 });
  person(w, { id: 3, savings: 0 });
  person(w, { id: 4, savings: 2000 }); // not family — must not be swept in
  familyLink(w, { entityId: 1, familyId: 77, role: 'head' });
  familyLink(w, { entityId: 2, familyId: 77, role: 'spouse' });
  familyLink(w, { entityId: 3, familyId: 77, role: 'child' });

  const result = eliteCorporations.foundEliteCorporation(w, {
    name: 'X', ownerEntityId: 1, generateOrganization: stubGenerateOrganization(w),
  });

  assert.equal(result.familyId, 77);
  const investorIds = result.stockholders.map((s) => s.investor_entity_id).sort();
  assert.deepEqual(investorIds, [1, 2]); // 3 had no savings; 4 is not family
  const memberRow = result.stockholders.find((s) => s.investor_entity_id === 2);
  assert.equal(memberRow.amount, Math.floor(500 * eliteCorporations.FAMILY_MEMBER_STAKE_FRACTION));
});

test('outside stockholders invest at the smaller outside fraction, kept separate from the family', () => {
  const w = world();
  person(w, { id: 1, savings: 1000 });
  person(w, { id: 2, savings: 800 });
  const result = eliteCorporations.foundEliteCorporation(w, {
    name: 'X', ownerEntityId: 1, outsideStockholderIds: [2],
    generateOrganization: stubGenerateOrganization(w),
  });
  const outsideRow = result.stockholders.find((s) => s.investor_entity_id === 2);
  assert.equal(outsideRow.amount, Math.floor(800 * eliteCorporations.OUTSIDE_STOCKHOLDER_STAKE_FRACTION));
});

test('an unreal outside stockholder id is silently skipped, never thrown on', () => {
  const w = world();
  person(w, { id: 1, savings: 1000 });
  const result = eliteCorporations.foundEliteCorporation(w, {
    name: 'X', ownerEntityId: 1, outsideStockholderIds: [999],
    generateOrganization: stubGenerateOrganization(w),
  });
  assert.ok(!result.stockholders.some((s) => s.investor_entity_id === 999));
});

// -- ownershipOf --------------------------------------------------------

test('ownershipOf: null for an organization that is not a real corporation', () => {
  const w = world();
  w.organizations.push({ id: 1, type: 'business', founder_id: null });
  assert.equal(eliteCorporations.ownershipOf(w, 1), null);
  assert.equal(eliteCorporations.ownershipOf(w, 999), null);
});

test('ownershipOf: computes family stake vs. outside stake live, never stored', () => {
  const w = world();
  person(w, { id: 1, savings: 1000 });
  person(w, { id: 2, savings: 500 });
  person(w, { id: 3, savings: 800 });
  familyLink(w, { entityId: 1, familyId: 5, role: 'head' });
  familyLink(w, { entityId: 2, familyId: 5, role: 'spouse' });

  const result = eliteCorporations.foundEliteCorporation(w, {
    name: 'X', ownerEntityId: 1, outsideStockholderIds: [3],
    generateOrganization: stubGenerateOrganization(w),
  });

  const ownership = eliteCorporations.ownershipOf(w, result.organization.id);
  assert.equal(ownership.founderId, 1);
  assert.equal(ownership.familyId, 5);
  assert.ok(ownership.familyStake > 0.5, `family should hold the majority, got ${ownership.familyStake}`);
  assert.equal(ownership.outsideStockholders.length, 1);
  assert.equal(ownership.outsideStockholders[0].entityId, 3);
  assert.ok(ownership.familyStake + ownership.outsideStockholders[0].stake <= 1.0001);
});

test('ownershipOf: nobody has invested yet reads as null stake, not zero', () => {
  const w = world();
  person(w, { id: 1, savings: 0 });
  const result = eliteCorporations.foundEliteCorporation(w, {
    name: 'X', ownerEntityId: 1, generateOrganization: stubGenerateOrganization(w),
  });
  const ownership = eliteCorporations.ownershipOf(w, result.organization.id);
  assert.equal(ownership.familyStake, null);
  assert.deepEqual(ownership.outsideStockholders, []);
});

// -- displacedFrom (task #189) ------------------------------------------

test('displacedFrom: null for a non-corporation organization', () => {
  const w = world();
  w.organizations.push({ id: 1, type: 'business', founder_id: null, leader_id: null });
  assert.equal(eliteCorporations.displacedFrom(w, 1), null);
});

test('displacedFrom: null for a founder with no real family on file', () => {
  const w = world();
  person(w, { id: 1, savings: 1000 });
  const result = eliteCorporations.foundEliteCorporation(w, {
    name: 'X', ownerEntityId: 1, generateOrganization: stubGenerateOrganization(w),
  });
  assert.equal(eliteCorporations.displacedFrom(w, result.organization.id), null);
});

test('displacedFrom: a freshly founded corporation with a real founding family is not displaced', () => {
  const w = world();
  person(w, { id: 1, savings: 1000 });
  w.familyMemberships.push({ entity_id: 1, family_id: 10, role: 'head' });
  const result = eliteCorporations.foundEliteCorporation(w, {
    name: 'X', ownerEntityId: 1, generateOrganization: stubGenerateOrganization(w),
  });
  const status = eliteCorporations.displacedFrom(w, result.organization.id);
  assert.equal(status.displaced, false);
  assert.equal(status.familyId, 10);
  assert.equal(status.currentLeaderId, 1);
});

test('displacedFrom: true once the leader belongs to a different real family than the founder', () => {
  const w = world();
  person(w, { id: 1, savings: 1000 });
  person(w, { id: 2, savings: 0 });
  w.familyMemberships.push({ entity_id: 1, family_id: 10, role: 'head' });
  w.familyMemberships.push({ entity_id: 2, family_id: 20, role: 'head' });
  const result = eliteCorporations.foundEliteCorporation(w, {
    name: 'X', ownerEntityId: 1, generateOrganization: stubGenerateOrganization(w),
  });
  const organization = result.organization;

  assert.equal(eliteCorporations.displacedFrom(w, organization.id).displaced, false);

  organization.leader_id = 2; // simulated rival seizure
  assert.equal(eliteCorporations.displacedFrom(w, organization.id).displaced, true);

  organization.leader_id = null; // simulated vacancy (e.g. the founder died)
  assert.equal(eliteCorporations.displacedFrom(w, organization.id).displaced, true);

  organization.leader_id = 1; // retaken
  assert.equal(eliteCorporations.displacedFrom(w, organization.id).displaced, false);
});

// -- restructure (task #189) ---------------------------------------------

test('restructure: refuses a non-corporation organization', () => {
  const w = world();
  w.organizations.push({ id: 1, type: 'business', founder_id: null });
  assert.throws(() => eliteCorporations.restructure(w, { organizationId: 1 }), /not a real corporation/);
});

test('restructure: the founder and real family members re-invest their own current real savings', () => {
  const w = world();
  person(w, { id: 1, savings: 1000 });
  person(w, { id: 2, savings: 400 });
  w.familyMemberships.push({ entity_id: 1, family_id: 10, role: 'head' });
  w.familyMemberships.push({ entity_id: 2, family_id: 10, role: 'spouse' });
  const result = eliteCorporations.foundEliteCorporation(w, {
    name: 'X', ownerEntityId: 1, generateOrganization: stubGenerateOrganization(w),
  });
  const organization = result.organization;

  // The founding call already invested both the founder's and the real
  // family member's own stake once (`foundEliteCorporation` itself
  // does this), so the savings `restructure` acts on here are already
  // down from the original 1000/400.
  const founderSavingsAfterFounding = economy.getLatestFinances(w, 1).savings;
  const memberSavingsAfterFounding = economy.getLatestFinances(w, 2).savings;
  assert.equal(founderSavingsAfterFounding, 500);
  assert.equal(memberSavingsAfterFounding, 320);

  const restructured = eliteCorporations.restructure(w, { organizationId: organization.id });
  assert.equal(restructured.familyId, 10);
  const founderRow = restructured.stockholders.find((s) => s.investor_entity_id === 1);
  const memberRow = restructured.stockholders.find((s) => s.investor_entity_id === 2);
  assert.equal(founderRow.amount, Math.floor(founderSavingsAfterFounding * eliteCorporations.OWNER_STAKE_FRACTION));
  assert.equal(memberRow.amount, Math.floor(memberSavingsAfterFounding * eliteCorporations.FAMILY_MEMBER_STAKE_FRACTION));
});

test('restructure: an organization with no real founding family restructures nobody, honestly', () => {
  const w = world();
  person(w, { id: 1, savings: 1000 });
  const result = eliteCorporations.foundEliteCorporation(w, {
    name: 'X', ownerEntityId: 1, generateOrganization: stubGenerateOrganization(w),
  });
  const restructured = eliteCorporations.restructure(w, { organizationId: result.organization.id });
  assert.deepEqual(restructured, { organizationId: result.organization.id, familyId: null, stockholders: [] });
});

// -- worldgen integration ------------------------------------------------

test('worldgen: eliteCorporations off leaves the mega-employer landmarks on the unchanged generic business path', () => {
  const worldgen = require('../server/worldgen.js');
  const landmarks = require('../server/landmarks.js');
  const ALL = landmarks.KEY_BUILDING_CATEGORIES.length;
  worldgen.generateWorld({
    seed: 'elite-corp-off', citiesCount: 1, communitiesPerCity: 3, familiesPerCommunity: 4,
    landmarksPerCity: ALL,
  });
  const w = engine.WorldState;
  assert.equal(w.organizations.filter((o) => o.type === 'corporation').length, 0);
});

test('worldgen: eliteCorporations on founds a real corporation with a real majority-owning family', () => {
  const worldgen = require('../server/worldgen.js');
  const landmarks = require('../server/landmarks.js');
  const ALL = landmarks.KEY_BUILDING_CATEGORIES.length;
  worldgen.generateWorld({
    seed: 'elite-corp-on', citiesCount: 1, communitiesPerCity: 5, familiesPerCommunity: 20,
    landmarksPerCity: ALL, eliteCorporations: true,
  });
  const w = engine.WorldState;
  const corporations = w.organizations.filter((o) => o.type === 'corporation');
  assert.ok(corporations.length > 0, 'this seed should found at least one real mega-corporation');
  for (const corporation of corporations) {
    assert.ok(eliteCorporations.MEGA_EMPLOYER_CATEGORIES.some((category) => {
      const property = w.properties.find((p) => p.operating_organization_id === corporation.id);
      return property && property.landmark_category === category;
    }), `${corporation.name} should operate a real mega-employer landmark`);
    assert.ok(corporation.founder_id != null, 'a real owner, never left null');
    const ownership = eliteCorporations.ownershipOf(w, corporation.id);
    assert.ok(ownership.familyId != null, 'the owner should belong to a real family');
  }
});
