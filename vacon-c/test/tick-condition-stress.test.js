// Task #174, the "addiction relapse during collapse" half. Read
// `server/tick.js`'s own `applyConditionStress` header (the fifth
// condition, `DAILY_COLLAPSE_STRESS`) before this file.
//
// Poverty, unemployment and homelessness were all CIRCUMSTANCES a
// person's own record carries; nothing in `applyConditionStress` read
// what AREA they live in, so a resident of a real `lawless` community
// (`authority.writOf`'s own regime — the identical real "collapse"
// `corruption.runCollapseLooting` already reads) got no ambient
// stress at all for that chronic fact, only whoever a specific
// discrete event happened to name. These tests hold every other
// contributor fixed and isolate the collapse term by difference, the
// same way `test/corruption.test.js#lawlessCommunity` constructs a
// real, measured lawless regime rather than asserting against one
// that reads `null` for lack of any measured term.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const tick = require('../server/tick.js');
const behavior = require('../server/behavior.js');
const authority = require('../server/authority.js');
const economy = require('../server/economy.js');
const { INDIVIDUAL_DEFINITIONS } = require('../server/traitDefinitions.js');
const { generateEntityTraits } = require('../server/entityTraits.js');

let nextId = 980000;

function world() {
  const w = {
    tick: 0,
    nextEntityId: 1,
    npcs: [],
    deceased: [],
    organizations: [],
    families: [],
    communities: [],
    cities: [],
    infrastructure: [],
    properties: [],
    entityTraits: [],
    individualFinances: [],
    employmentRecords: [],
    entityState: [],
    habits: [],
    scheduleEvents: [],
    pendingObservations: [],
    governments: [],
    territoryBlocks: [],
  };
  economy.reseedIds(w);
  return w;
}

// Every trait at the neutral 50 -- Resilience and Sleep Quality
// included, so `behavior.recoveryRate`'s own documented "about 5" and
// `loadMultiplier`'s own neutral 1 both hold exactly, and the
// equilibrium arithmetic in `tick.js`'s own header is exact rather
// than approximate. No `createdTick` set, so `mortality.ageInYears`
// reads null and the unemployment term never engages -- isolating the
// collapse term from a second contributor this file does not own.
function person(w, overrides = {}) {
  const id = nextId++;
  const rows = generateEntityTraits(id, w.tick, INDIVIDUAL_DEFINITIONS, () => 50);
  w.entityTraits.push(...rows);
  w.npcs.push({
    id, status: 'active', traits: {},
    // `?? 1` would silently turn an explicit `home_property_id: null`
    // (deliberately homeless) back into 1 (housed) -- `??` treats
    // both as equally "nullish". `in` is the only check that tells
    // "not passed" apart from "passed as null".
    home_property_id: 'home_property_id' in overrides ? overrides.home_property_id : 1,
    communityId: overrides.communityId ?? null,
  });
  return w.npcs[w.npcs.length - 1];
}

// The identical real fixture `test/corruption.test.js#lawlessCommunity`
// already uses: a destroyed `public_safety` station gives `reachTerm`
// a real, low, non-null value, so `authority.writOf` reads a genuine
// `lawless` regime rather than `null` for lack of any measured term.
function lawlessCommunity(w) {
  const communityId = 700;
  w.cities.push({ id: 70 });
  w.communities.push({ id: communityId, city_id: 70 });
  w.infrastructure.push({
    id: 1, city_id: 70, type: 'public_safety', capacity: 1, condition: 0, maintenance_level: 0, age: 0,
  });
  return communityId;
}

test('a real lawless community reads lawless, not null, with this fixture', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  person(w, { communityId });
  const writ = authority.writOf(w, communityId);
  assert.equal(writ.regime, 'lawless', `test setup must produce a real lawless regime, got ${writ.regime}`);
});

test('applyConditionStress loads a real resident of a real lawless community by exactly DAILY_COLLAPSE_STRESS more than an identical resident with no community', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  // Both homeless (`home_property_id: null`), so both carry the
  // identical real `DAILY_HOMELESS_STRESS` term and both net loads
  // stay positive -- a housed (-0.5) pair would partly cancel against
  // the real stress floor at 0 and understate the difference.
  const collapseResident = person(w, { communityId, home_property_id: null });
  const elsewhereResident = person(w, { communityId: null, home_property_id: null });

  tick.applyConditionStress(w, { line: null, tick: w.tick });

  const collapseStress = behavior.getEntityState(w, collapseResident.id).stressLevel;
  const elsewhereStress = behavior.getEntityState(w, elsewhereResident.id).stressLevel;

  // Both residents carry the identical homeless term, so it cancels in
  // the difference -- what remains is the collapse term alone.
  assert.equal(
    Math.round((collapseStress - elsewhereStress) * 10) / 10,
    tick.DAILY_COLLAPSE_STRESS,
  );
});

test('applyConditionStress adds nothing extra for a resident of a community that is not lawless', () => {
  const w = world();
  // A city with NO infrastructure, NO government and NO faction grip
  // measures no term at all -- `authority.writOf` reads `regime: null`,
  // which must not be treated as lawless.
  w.cities.push({ id: 71 });
  w.communities.push({ id: 701, city_id: 71 });
  const unmeasured = person(w, { communityId: 701, home_property_id: 1 });
  const noCommunity = person(w, { communityId: null, home_property_id: 1 });

  const writ = authority.writOf(w, 701);
  assert.equal(writ.regime, null);

  tick.applyConditionStress(w, { line: null, tick: w.tick });

  assert.equal(
    behavior.getEntityState(w, unmeasured.id).stressLevel,
    behavior.getEntityState(w, noCommunity.id).stressLevel,
  );
});

test('over many ticks, a real homeless lawless resident settles well over the real self-medicating threshold, while an identical homeless resident outside collapse settles well under it', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  const collapseResident = person(w, { communityId, home_property_id: null });
  const settledResident = person(w, { communityId: null, home_property_id: null });

  for (let t = 0; t < 400; t += 1) {
    w.tick = t;
    tick.applyConditionStress(w, { line: null, tick: t });
    behavior.runBehavior(w);
  }

  const collapseStress = behavior.getEntityState(w, collapseResident.id).stressLevel;
  const settledStress = behavior.getEntityState(w, settledResident.id).stressLevel;

  // `tick.js`'s own header: a homeless lawless resident nets 4.5
  // (DAILY_HOMELESS_STRESS 1.5 + DAILY_COLLAPSE_STRESS 3) and settles
  // near 90 -- well over `HARMFUL_HABIT_STRESS` (60), the real,
  // pre-existing self-medicating gate. A homeless resident OUTSIDE
  // collapse nets 1.5 alone and settles near 30 -- well under it.
  // Asserted as bands, not exact floats, since decay runs in discrete
  // ticks rather than reaching the continuous asymptote.
  assert.ok(collapseStress >= 80 && collapseStress <= 100,
    `a chronic homeless lawless resident should settle near 90, got ${collapseStress}`);
  assert.ok(collapseStress >= behavior.HARMFUL_HABIT_STRESS,
    'the real collapse-era stress load should be enough to cross the real self-medicating threshold');
  assert.ok(settledStress >= 20 && settledStress <= 40,
    `an identical homeless resident outside collapse should settle near 30, got ${settledStress}`);
  assert.ok(settledStress < behavior.HARMFUL_HABIT_STRESS,
    'homelessness alone, outside a real lawless collapse, should not cross the self-medicating threshold here');
});

test('the real, pre-existing self-medicating habit pass actually reinforces for a chronic homeless lawless resident', () => {
  const w = world();
  const communityId = lawlessCommunity(w);
  const resident = person(w, { communityId, home_property_id: null });

  for (let t = 0; t < 400; t += 1) {
    w.tick = t;
    tick.applyConditionStress(w, { line: null, tick: t });
    behavior.runBehavior(w);
  }

  const habit = behavior.listHabits(w, resident.id).find((h) => h.habit_name === behavior.HARMFUL_HABIT);
  assert.ok(habit, 'a chronic homeless lawless resident never formed the real self-medicating habit in 400 ticks');
  assert.ok(habit.harmful === true || habit.harmful === 1);
});
