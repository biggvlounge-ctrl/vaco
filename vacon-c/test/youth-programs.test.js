// server/youthPrograms.js — community leaders/orgs/tribe gangs
// reopening real youth-program sites (schools, parks, stadiums) when
// idle youth are present in a dangerous community. By direct
// instruction (task #169); see that file's own header for why this
// reuses `control.attempt` and `recruitment.BASE_RECRUITMENT_RISK`
// rather than inventing a second takeover mechanism or a second rate.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const youthPrograms = require('../server/youthPrograms.js');
const property = require('../server/property.js');
const membership = require('../server/membership.js');
const { getTraitId } = require('../server/traitDefinitions.js');

// Same real helper shape `test/recruitment.test.js`/`test/influence.test.js`
// already use.
function setTrait(w, entityId, family, name, value) {
  const traitId = getTraitId(family, name);
  if (!traitId) throw new Error(`fixture names a trait that does not exist: ${family}.${name}`);
  w.entityTraits.push({
    entity_id: entityId, trait_id: traitId, current_value: value, base_value: value, key_modifier: 0,
  });
}

// A real gang with one real, resident member and a real, live
// `organization.power` trait — the same signal
// `recruitment.leadershipGrowthMultiplierFor` already reads one gang
// at a time, summed across every gang actually present.
function gang(w, options = {}) {
  const { id = 700, communityId = 1, power = 50 } = options;
  w.organizations.push({
    id, name: 'Hollow Row Crew', type: 'gang', leader_id: null, assets: 0, income: 0, expenses: 0,
  });
  const memberId = (w.npcs.length ? Math.max(...w.npcs.map((n) => n.id)) : 0) + 1;
  w.npcs.push({
    id: memberId, communityId, status: 'active', home_property_id: null, createdTick: w.tick - 20 * YEAR,
  });
  w.entityOrganizationMemberships.push({ entity_id: memberId, organization_id: id });
  setTrait(w, id, 'organization', 'power', power);
  return id;
}

function ownBy(w, propertyId, ownerEntityId, tick) {
  w.ownershipRecords.push({
    entity_id: propertyId, owner_entity_id: ownerEntityId, owner_type: 'family',
    acquired_method: 'given', acquired_tick: tick ?? w.tick - 10,
  });
}

const YEAR = 365;

// Same recipe `test/control.test.js` and `test/recruitment.test.js`
// already use for their own fixtures — constructed, not generated
// (standing rule 8), so every assertion is about a specific real
// condition rather than whatever a seed happens to produce.
function world(options = {}) {
  const { tick = 10000 } = options;
  const age = (years) => tick - Math.round(years * YEAR);
  return {
    tick,
    seed: 'youth-programs-test',
    families: [],
    familyMemberships: [],
    npcs: [],
    relationships: [],
    memories: [],
    employmentRecords: [],
    organizations: [],
    entityOrganizationMemberships: [],
    properties: [],
    ownershipRecords: [],
    infrastructure: [],
    communities: [{ id: 1, name: 'Hollow Row' }],
    cities: [],
    civilizations: [],
    entityTraits: [],
    crimeIncidents: [],
    historicalRecords: [],
    events: [],
    inventory: [],
    barterItems: [],
    age,
  };
}

// A real, measurable danger score for community 1 — the same recipe
// `test/recruitment.test.js` already verified against
// `crime.dangerByCommunity`.
function makeDangerous(w) {
  for (let i = 0; i < 3; i += 1) {
    w.crimeIncidents.push({ id: i + 1, community_id: 1, category: 'theft', tick: w.tick - 20 });
  }
}

// A real, idle, resident 19-year-old — `crime.isIdleYouth`'s own real
// age-band/school/employment/membership gate, built for task #166.
function idleYouth(w, communityId = 1) {
  const id = (w.npcs.length ? Math.max(...w.npcs.map((n) => n.id)) : 0) + 1;
  w.npcs.push({
    id, communityId, status: 'active', home_property_id: null,
    createdTick: w.tick - 19 * YEAR, schoolEnrolled: false, enrolledUniversityId: null,
  });
  return id;
}

function kit(w, entityId, quantity = 10) {
  w.inventory.push({
    id: w.inventory.length + 1, holder_entity_id: entityId, item_name: 'Hammer', quantity, condition: 80,
  });
}

// A real tribe with one real, fielded (`youth-labor`) adult resident
// in the given community, carrying the one real tool `compositionFor`
// would otherwise fault it for lacking.
function tribe(w, options = {}) {
  const { id = 900, communityId = 1 } = options;
  w.families.push({
    id, surname: 'Vance', unity: 50, conflict: 0, head_npc_id: null,
  });
  const memberId = (w.npcs.length ? Math.max(...w.npcs.map((n) => n.id)) : 0) + 1;
  w.npcs.push({
    id: memberId, communityId, status: 'alive', home_property_id: null, createdTick: w.tick - 30 * YEAR,
  });
  w.familyMemberships.push({ entity_id: memberId, family_id: id, role: 'sibling', generation_number: 1 });
  kit(w, memberId);
  return id;
}

function school(w, options = {}) {
  const { id = 1, communityId = 1, category = 'school' } = options;
  const p = {
    id, community_id: communityId, landmark_category: category,
    operating_organization_id: null, occupants: [], condition: 80, value: 1000,
  };
  w.properties.push(p);
  return p;
}

test('idleYouthPresent is false with no idle youth resident in the community', () => {
  const w = world();
  assert.equal(youthPrograms.idleYouthPresent(w, 1, w.tick), false);
});

test('idleYouthPresent is true once a real idle youth lives there', () => {
  const w = world();
  idleYouth(w);
  assert.equal(youthPrograms.idleYouthPresent(w, 1, w.tick), true);
});

test('familiesResidentIn finds a real tribe by its living resident member, not by family id order', () => {
  const w = world();
  tribe(w, { id: 42 });
  const found = youthPrograms.familiesResidentIn(w, 1).map((f) => f.id);
  assert.deepEqual(found, [42]);
});

test('youthFacilityTargetsIn offers a real school/park/stadium and refuses a plain business', () => {
  const w = world();
  tribe(w);
  school(w, { id: 1, category: 'school' });
  school(w, { id: 2, category: 'grocery-store' });
  const targets = youthPrograms.youthFacilityTargetsIn(w, 1, 900).map((p) => p.id);
  assert.deepEqual(targets, [1]);
});

test('youthFacilityTargetsIn excludes a facility this same tribe already owns', () => {
  const w = world();
  tribe(w);
  const target = school(w);
  w.ownershipRecords.push({
    entity_id: target.id, owner_entity_id: 900, owner_type: 'family',
    acquired_method: 'stolen', acquired_tick: w.tick - 10,
  });
  const targets = youthPrograms.youthFacilityTargetsIn(w, 1, 900);
  assert.equal(targets.length, 0, 'a school this tribe already holds was offered again');
});

test('runYouthProgramTakeovers never attempts anything with no real danger measured', () => {
  const w = world(); // no crimeIncidents at all — genuinely unmeasured
  tribe(w);
  idleYouth(w);
  school(w);
  let any = false;
  for (let t = w.tick; t < w.tick + 600; t += 1) {
    if (youthPrograms.runYouthProgramTakeovers(w, { tick: t }).length > 0) { any = true; break; }
  }
  assert.equal(any, false, 'an attempt happened in a community with no real measured danger');
});

test('runYouthProgramTakeovers never attempts anything with no idle youth present', () => {
  const w = world();
  makeDangerous(w);
  tribe(w);
  school(w);
  let any = false;
  for (let t = w.tick; t < w.tick + 600; t += 1) {
    if (youthPrograms.runYouthProgramTakeovers(w, { tick: t }).length > 0) { any = true; break; }
  }
  assert.equal(any, false, 'an attempt happened with no real idle youth in the community');
});

test('runYouthProgramTakeovers never attempts anything with no real tribe resident there', () => {
  const w = world();
  makeDangerous(w);
  idleYouth(w);
  school(w); // a school exists, but no family lives here to take it
  let any = false;
  for (let t = w.tick; t < w.tick + 600; t += 1) {
    if (youthPrograms.runYouthProgramTakeovers(w, { tick: t }).length > 0) { any = true; break; }
  }
  assert.equal(any, false, 'an attempt happened with no real tribe resident in the community');
});

test('with real danger, real idle youth and a real resident tribe, a real takeover attempt eventually happens and the result is recorded', () => {
  const w = world();
  makeDangerous(w);
  idleYouth(w);
  tribe(w);
  const target = school(w);

  let attempt = null;
  for (let t = w.tick; t < w.tick + 2000 && attempt === null; t += 1) {
    const results = youthPrograms.runYouthProgramTakeovers(w, { tick: t });
    if (results.length > 0) attempt = results[0];
  }

  assert.ok(attempt, 'no real attempt happened in 2000 ticks with every real condition met');
  assert.equal(attempt.familyId, 900);
  assert.equal(attempt.communityId, 1);
  assert.equal(attempt.propertyId, target.id);
  assert.equal(attempt.category, 'school');
  assert.ok(
    w.historicalRecords.some((r) => r.event_type === 'youth_program_takeover' && r.where_location_id === target.id),
    'no real historical record was written for the attempt',
  );
  if (attempt.succeeded) {
    assert.equal(property.getCurrentOwner(w, target.id)?.owner_entity_id, 900);
  }
});

// ---------------------------------------------------------------------
// Task #176 — the real competition
// ---------------------------------------------------------------------

test('youthProgramSuppressionFor is 0 with no real program and no real gang', () => {
  const w = world();
  assert.equal(youthPrograms.youthProgramSuppressionFor(w, 1), 0);
});

test('youthProgramSuppressionFor is 0 while a real gang is present but no family actually holds a program', () => {
  const w = world();
  gang(w, { power: 80 });
  assert.equal(youthPrograms.youthProgramSuppressionFor(w, 1), 0);
});

test('controllingFamiliesIn finds the real family that currently owns a real school here, and no one else', () => {
  const w = world();
  tribe(w, { id: 900 });
  const target = school(w);
  ownBy(w, target.id, 900);
  assert.deepEqual(youthPrograms.controllingFamiliesIn(w, 1), [900]);
});

test('controllingFamiliesIn ignores a real school nobody has ever taken over', () => {
  const w = world();
  tribe(w, { id: 900 });
  school(w); // never owned
  assert.deepEqual(youthPrograms.controllingFamiliesIn(w, 1), []);
});

test('controllingFamiliesIn drops a family that lost the property to a later, real ownership record', () => {
  const w = world();
  tribe(w, { id: 900 });
  tribe(w, { id: 901 });
  const target = school(w);
  ownBy(w, target.id, 900, w.tick - 100);
  ownBy(w, target.id, 901, w.tick - 10); // a later record supersedes it
  assert.deepEqual(youthPrograms.controllingFamiliesIn(w, 1), [901]);
});

test('youthProgramSuppressionFor is 1 once a real family holds every real program here and no gang is present', () => {
  const w = world();
  tribe(w, { id: 900 });
  const target = school(w);
  ownBy(w, target.id, 900);
  assert.equal(youthPrograms.youthProgramSuppressionFor(w, 1), 1);
});

test('youthProgramSuppressionFor splits between the two real forces actually contesting the ground, not an invented constant', () => {
  const w = world();
  tribe(w, { id: 900 }); // unity 50, cooperation defaults to 50 -> cohesionOf 0.5 -> power 50
  const target = school(w);
  ownBy(w, target.id, 900);
  gang(w, { power: 50 });

  const suppression = youthPrograms.youthProgramSuppressionFor(w, 1);
  // programPower 50, gangPower 50 -> an even contest, not a thumb on
  // either side's scale.
  assert.ok(Math.abs(suppression - 0.5) < 1e-6, `expected an even 0.5 split, got ${suppression}`);
});

test('a stronger real gang leaves a weaker real program suppressing less, never to zero while the program still holds the ground', () => {
  const w = world();
  tribe(w, { id: 900 });
  const target = school(w);
  ownBy(w, target.id, 900);
  gang(w, { power: 150 }); // a far stronger real gang

  const suppression = youthPrograms.youthProgramSuppressionFor(w, 1);
  assert.ok(suppression > 0, 'a real, active program should still suppress something');
  assert.ok(suppression < 0.5, `a far stronger gang should leave the program suppressing less than an even split, got ${suppression}`);
});

test('runChaosRecruitment recruits less often in a community a real family actively runs than an identical one with no program at all', () => {
  const recruitment = require('../server/recruitment.js');
  const crime = require('../server/crime.js');

  function dangerousWorld() {
    const w = world();
    makeDangerous(w);
    return w;
  }

  function countRecruits(w, orgId, ticks) {
    let count = 0;
    for (let t = w.tick; t < w.tick + ticks; t += 1) {
      count += recruitment.runChaosRecruitment(w, { tick: t })
        .filter((r) => r.organizationId === orgId).length;
    }
    return count;
  }

  const plain = dangerousWorld();
  const plainGangId = gang(plain, { power: 50 });
  for (let i = 0; i < 20; i += 1) idleYouth(plain);
  const plainCount = countRecruits(plain, plainGangId, 1500);

  const suppressed = dangerousWorld();
  const suppressedGangId = gang(suppressed, { power: 50 });
  for (let i = 0; i < 20; i += 1) idleYouth(suppressed);
  tribe(suppressed, { id: 900 });
  ownBy(suppressed, school(suppressed).id, 900);
  const suppressedCount = countRecruits(suppressed, suppressedGangId, 1500);

  assert.ok(crime.dangerByCommunity(plain, { tick: plain.tick }).get(1) > 0);
  assert.ok(plainCount > 0, 'the unsuppressed community never recruited anybody in 1500 ticks');
  assert.ok(suppressedCount < plainCount,
    `an actively-run real program should suppress recruitment: unsuppressed ${plainCount}, suppressed ${suppressedCount}`);
});
