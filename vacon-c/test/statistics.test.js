// One catalogue, every area answering all of it.
//
// **What was asked for, and what follows from it.** Statistics in every
// category, in the same shape everywhere, so the same measurement can
// be taken of any area in any world and the numbers line up against
// each other and against the environment those areas sit in.
//
// That is a stronger requirement than "compute some statistics", and
// the three properties it forces are what most of this file tests:
// every area returns every key, unknown is never a zero, and counts do
// not compare while rates do. A statistic that appears for one area
// and not another, or reports 0 for something it cannot measure, or
// ranks a 40-person block against a 4,000-person district on totals,
// breaks comparability in a way no amount of correct arithmetic
// downstream can repair.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const statistics = require('../server/statistics.js');
const areaStats = require('../server/areaStats.js');
const crime = require('../server/crime.js');
const economy = require('../server/economy.js');
const environment = require('../server/environment.js');
const infrastructure = require('../server/infrastructure.js');
const membership = require('../server/membership.js');
const mortality = require('../server/mortality.js');
const property = require('../server/property.js');
const territory = require('../server/territory.js');

let nextId = 40000;

function world({ tick = 36500 } = {}) {
  const worldState = {
    tick,
    npcs: [],
    deceased: [],
    communities: [],
    cities: [],
    organizations: [],
    families: [],
    familyMemberships: [],
    entityOrganizationMemberships: [],
    entityTraits: [],
    entityKnowledge: [],
    entityState: [],
    memories: [],
    relationships: [],
    historicalRecords: [],
    activeConditions: [],
    employmentRecords: [],
    individualFinances: [],
    crimeIncidents: [],
    territoryBlocks: [],
    properties: [],
    ownershipRecords: [],
    resources: [],
    marketListings: [],
    infrastructure: [],
    languages: [],
    entityLanguages: [],
    // Property ids come from the shared entity counter so a property
    // can be an `ownership_records.entity_id` — property.js refuses to
    // generate one without it.
    beliefs: [],
    nextEntityId: 1,
  };
  territory.reseedIds(worldState);
  economy.reseedIds(worldState);
  crime.reseedIds(worldState);
  property.reseedIds(worldState);
  infrastructure.reseedIds(worldState);
  return worldState;
}

function person(worldState, { communityId = null, savings = 100, age = 30 } = {}) {
  const npc = {
    id: nextId++,
    status: 'active',
    communityId,
    home_property_id: null,
    createdTick: worldState.tick - Math.round(age * mortality.TICKS_PER_YEAR),
    updatedTick: worldState.tick,
    generation: 1,
  };
  worldState.npcs.push(npc);
  economy.generateIndividualFinances(worldState, npc.id, { savings, tick: worldState.tick });
  return npc;
}

// -- the shape that makes areas comparable ------------------------------

test('every area returns every key, whatever is in it', () => {
  // **The property the whole catalogue rests on.** An object built only
  // from the statistics that happened to be computable gives a quiet
  // block nine keys and a violent one twenty, and no comparison across
  // them lines up.
  const w = world();
  const busy = territory.generateCommunity(w, {});
  const empty = territory.generateCommunity(w, {});
  for (let i = 0; i < 5; i += 1) person(w, { communityId: busy.id });

  const a = statistics.profileFor(w, busy.id);
  const b = statistics.profileFor(w, empty.id);

  assert.deepEqual(Object.keys(a.statistics), Object.keys(b.statistics));
  assert.deepEqual(Object.keys(a.statistics), statistics.KEYS);
  assert.ok(statistics.KEYS.length > 40, 'the catalogue looks empty');
});

test('an empty area reports unknown, never zero', () => {
  // Reporting 0 says nobody there is poor and nobody is in a gang,
  // which is the opposite of what an empty area means.
  const w = world();
  const empty = territory.generateCommunity(w, {});
  const profile = statistics.profileFor(w, empty.id);

  for (const key of ['poverty_rate', 'employment_rate', 'mean_age', 'gang_membership_rate',
    'crime_rate_per_1k', 'violent_crime_per_1k']) {
    assert.equal(profile.statistics[key].value, null, `${key} reported a number for nobody`);
    assert.equal(profile.statistics[key].known, false);
  }
  // Population itself is a real zero — there really are no people.
  assert.equal(profile.statistics.population.value, 0);
  assert.equal(profile.statistics.population.known, true);
});

test('every entry declares a category, a unit and a scope that exist', () => {
  for (const definition of statistics.CATALOGUE) {
    assert.ok(statistics.CATEGORIES.includes(definition.category),
      `${definition.key} has category "${definition.category}"`);
    assert.ok(statistics.UNITS[definition.unit], `${definition.key} has unit "${definition.unit}"`);
    assert.ok(statistics.SCOPES.includes(definition.scope),
      `${definition.key} has scope "${definition.scope}"`);
    // Exactly one of the two: a computation or a declared absence.
    const hasCompute = typeof definition.compute === 'function';
    const hasReason = typeof definition.unavailable === 'string';
    assert.notEqual(hasCompute, hasReason,
      `${definition.key} must either compute or say why it cannot, not both or neither`);
  }
});

test('every category §9 names has at least one entry', () => {
  // A category with no entries would read as "we have nothing to say
  // about surveillance here", which is different from "surveillance is
  // unmodelled and here is what it would need".
  const covered = new Set(statistics.CATALOGUE.map((s) => s.category));
  for (const category of statistics.CATEGORIES) {
    assert.ok(covered.has(category), `no statistic belongs to the "${category}" block`);
  }
});

test('no key appears twice', () => {
  assert.equal(new Set(statistics.KEYS).size, statistics.KEYS.length);
});

// -- the honest absences ------------------------------------------------

test('every unavailable statistic names its missing substrate', () => {
  const missing = statistics.unavailable();

  // **This used to assert `> 8`, an arbitrary floor meant to catch an
  // emptied list, and it started failing as gaps were closed** — which
  // is a test punishing the work it exists to support. The real
  // invariant is consistency: `unavailable()` reports exactly the
  // entries the catalogue declares, no more and no fewer, so neither
  // can drift from the other.
  const declaredInCatalogue = statistics.CATALOGUE
    .filter((d) => d.unavailable)
    .map((d) => d.key)
    .sort();
  assert.deepEqual(missing.map((e) => e.key).sort(), declaredInCatalogue);
  for (const entry of missing) {
    assert.ok(entry.reason.length > 60, `${entry.key} has no real explanation`);
  }
  // §9's constraint travels with the entry rather than living only in
  // a header nobody reads at the call site. Two entries have carried it
  // in turn and both are gone: `demographic_composition` first, because
  // language, religion and education are computed now, and then
  // `race_and_ethnicity_composition`, whose own declaration said adding
  // the field was "a decision to take explicitly" — the owner took it
  // on 17 Sep 2026.
  //
  // **So the clause is no longer a reason string at all, and that is
  // the point.** It is `test/ethnicity.test.js`, which asserts that no
  // module deciding whether somebody offends, is caught, works, earns,
  // dies, or is capable of anything reads the field. A declared absence
  // was the weaker guarantee; this is the stronger one.
  assert.equal(missing.some((e) => e.key === 'race_and_ethnicity_composition'), false,
    'the ethnicity gap is declared again — if the field was removed, the §9 firewall in '
    + 'test/ethnicity.test.js needs to go with it');

  // The clause still has to be written down beside something. It is on
  // `body_composition` now, which is the live deliberate absence: the
  // reason it is declared is that the index buildable from this
  // engine's substrate splits a population at the employment line.
  const body = missing.find((e) => e.key === 'body_composition');
  assert.ok(body, 'nothing in the catalogue carries §9\'s demographic clause any more');
  assert.match(body.reason, /demographic clause/);
});

test('infrastructure capacity is null when nothing exists, not zero', () => {
  // **This test used to assert the opposite and the opposite was
  // right.** `infrastructure` was a schema-only table with no
  // WorldState array, so these three summed an empty list, got 0
  // capacity, and every area in every world reported "no schools" as a
  // measurement. server/infrastructure.js is the array; what survives
  // is the distinction the original defect collapsed — a city with no
  // schools and a city whose schools have no stated capacity are both
  // unknown, and neither is zero.
  const w = world();
  const city = territory.generateCity(w, { name: 'Testbed' });
  const c = territory.generateCommunity(w, { cityId: city.id });
  for (let i = 0; i < 10; i += 1) person(w, { communityId: c.id });

  let s = statistics.profileFor(w, c.id).statistics;
  assert.equal(s.school_capacity_per_1k.value, null, 'a city with no schools reported a rate');
  assert.equal(s.infrastructure_condition.value, null);

  // Exists, no capacity recorded: still unknown.
  infrastructure.generateInfrastructure(w, { cityId: city.id, type: 'schools', condition: 80 });
  s = statistics.profileFor(w, c.id).statistics;
  assert.equal(s.school_capacity_per_1k.value, null, 'a school with no stated capacity reported one');
  assert.equal(s.infrastructure_condition.value, 80, 'condition is known even when capacity is not');

  // Stated: a real rate.
  infrastructure.generateInfrastructure(w, {
    cityId: city.id, type: 'schools', capacity: 400, condition: 60,
  });
  s = statistics.profileFor(w, c.id).statistics;
  assert.equal(s.school_capacity_per_1k.value, 40000, '400 places for 10 residents');
  assert.equal(s.infrastructure_condition.value, 70);
});

// Task #214 -- a real capacity RATING, distinct from the raw per-1k
// counts above. "Does the infrastructure exist" is a different claim
// from "is there enough of it, in real condition, for who lives here."
test('law_enforcement/medical/coroner capacity ratings are unknown with no real infrastructure, not zero', () => {
  const w = world();
  const city = territory.generateCity(w, { name: 'No Stations' });
  const c = territory.generateCommunity(w, { cityId: city.id });
  for (let i = 0; i < 10; i += 1) person(w, { communityId: c.id });

  const s = statistics.profileFor(w, c.id).statistics;
  assert.equal(s.law_enforcement_capacity_rating.value, null);
  assert.equal(s.medical_capacity_rating.value, null);
  assert.equal(s.coroner_capacity_rating.value, null);
});

test('law_enforcement/medical capacity ratings are real, bounded 0..1 readings once the real infrastructure exists', () => {
  const w = world();
  const city = territory.generateCity(w, { name: 'Fully Staffed' });
  const c = territory.generateCommunity(w, { cityId: city.id });
  for (let i = 0; i < 100; i += 1) person(w, { communityId: c.id });
  // The identical real capacity/resident ratio (0.002) for both types,
  // so what differs is only the real calibration each is read against.
  infrastructure.generateInfrastructure(w, {
    cityId: city.id, type: 'public_safety', capacity: 0.2, condition: 100,
  });
  infrastructure.generateInfrastructure(w, {
    cityId: city.id, type: 'hospitals', capacity: 0.2, condition: 100,
  });

  const s = statistics.profileFor(w, c.id).statistics;
  assert.ok(s.law_enforcement_capacity_rating.value > 0 && s.law_enforcement_capacity_rating.value < 1);
  assert.ok(s.medical_capacity_rating.value > 0 && s.medical_capacity_rating.value < 1);
  // Reads the SAME formula, not a second one -- `hospitals`' own real
  // calibration (0.0025 per resident, "2.5 beds per 1,000") needs far
  // less capacity to read as full than `public_safety`'s own real
  // 0.02 (1 per 50 residents), so the identical raw ratio reads
  // higher for medical.
  assert.equal(s.law_enforcement_capacity_rating.value, 0.1);
  assert.equal(s.medical_capacity_rating.value, 0.8);
});

test('coroner_capacity_rating generalizes across the two real death-investigation models -- whichever this city has the stronger one of', () => {
  const w = world();
  const city = territory.generateCity(w, { name: 'Sheriff Coroner' });
  const c = territory.generateCommunity(w, { cityId: city.id });
  for (let i = 0; i < 10; i += 1) person(w, { communityId: c.id });
  // Only the law-enforcement (elected-coroner) model is real here.
  infrastructure.generateInfrastructure(w, {
    cityId: city.id, type: 'public_safety', capacity: 2, condition: 100,
  });

  const s = statistics.profileFor(w, c.id).statistics;
  assert.equal(s.coroner_capacity_rating.value, s.law_enforcement_capacity_rating.value);
  assert.equal(s.medical_capacity_rating.value, null, 'no real hospital infrastructure exists here');
});

test('a crime category nothing generates carries a caveat on its zero', () => {
  // The zero is real — no incidents of that category were recorded —
  // and it cannot be read as a measurement, because nothing in the
  // engine could ever produce one. Both facts have to travel together.
  const w = world();
  const c = territory.generateCommunity(w, {});
  person(w, { communityId: c.id });
  const profile = statistics.profileFor(w, c.id);

  // `gun` used to be the example here, then `drug` — both are
  // generated now, so the caveat moved a second time to the one
  // category that stays permanently ungenerated by design
  // (sex_offense — see crime.js's own CATEGORIES entry). The point of
  // the test is unchanged: a zero that means "nobody did it" and a
  // zero that means "we do not model this" have to be distinguishable.
  assert.equal(profile.statistics.sex_offense_crime_per_1k.value, 0);
  assert.match(profile.statistics.sex_offense_crime_per_1k.caveat, /nothing in the engine generates/);
  assert.equal(profile.statistics.violent_crime_per_1k.caveat, undefined,
    'violent crime IS generated and should carry no caveat');
  assert.equal(profile.statistics.gun_crime_per_1k.caveat, undefined,
    'gun crime is generated now that inventory exists');
  assert.equal(profile.statistics.drug_crime_per_1k.caveat, undefined,
    'drug crime is generated now that drugTrade.js exists');
});

test('the crime entries come from crime.js, so the two cannot disagree', () => {
  const fromCatalogue = statistics.CATALOGUE
    .filter((s) => s.category === 'crime' && s.key.endsWith('_crime_per_1k'))
    .map((s) => s.key.replace('_crime_per_1k', ''))
    .sort();
  assert.deepEqual(fromCatalogue, [...crime.CRIME_CATEGORIES].sort());
});

// -- the statistics themselves ------------------------------------------

test('the computed statistics read real records', () => {
  const w = world();
  const city = territory.generateCity(w, { name: 'Riverton' });
  const c = territory.generateCommunity(w, { cityId: city.id });

  const a = person(w, { communityId: c.id, savings: 100, age: 20 });
  const b = person(w, { communityId: c.id, savings: 300, age: 40 });
  const kid = person(w, { communityId: c.id, savings: 0, age: 10 });
  const elder = person(w, { communityId: c.id, savings: 200, age: 70 });

  const employer = { id: nextId++, name: 'Mill', type: 'business', assets: 100000, expenses: 0, influence: 60 };
  w.organizations.push(employer);
  economy.hireEntity(w, { entityId: a.id, employerOrganizationId: employer.id, wage: 10 });
  economy.hireEntity(w, { entityId: b.id, employerOrganizationId: employer.id, wage: 30 });
  membership.joinOrganization(w, { entityId: a.id, organizationId: employer.id });

  crime.recordCrime(w, { category: 'violent', perpetratorId: b.id, victimId: a.id });
  crime.recordCrime(w, { category: 'theft', perpetratorId: kid.id, victimId: elder.id });

  const s = statistics.profileFor(w, c.id).statistics;
  assert.equal(s.population.value, 4);
  assert.equal(s.mean_age.value, 35);
  assert.equal(s.employment_rate.value, 0.5);
  assert.equal(s.median_wage.value, 20);
  assert.equal(s.minor_share.value, 0.25);
  assert.equal(s.elder_share.value, 0.25);
  assert.equal(s.youth_share.value, 0.25, 'only the real 20-year-old falls in the real 14-29 recruitment-age band');
  assert.equal(s.adult_share.value, 0.75, 'the 20/40/70-year-olds are all real adults by the 18+ cutoff');
  assert.equal(s.crime_rate_per_1k.value, 500);
  assert.equal(s.violent_crime_per_1k.value, 250);
  assert.equal(s.theft_crime_per_1k.value, 250);
  assert.equal(s.business_density_per_1k.value, 250);
  assert.equal(s.max_organization_influence.value, 60);
});

test('task #173: youth_share (14-29) and adult_share (18+) deliberately overlap -- a 25-year-old is real in both', () => {
  const w = world();
  const city = territory.generateCity(w, { name: 'Overlap City' });
  const c = territory.generateCommunity(w, { cityId: city.id });

  person(w, { communityId: c.id, savings: 0, age: 25 }); // both youth and adult
  person(w, { communityId: c.id, savings: 0, age: 5 }); // neither
  person(w, { communityId: c.id, savings: 0, age: 50 }); // adult only

  const s = statistics.profileFor(w, c.id).statistics;
  assert.equal(s.youth_share.value, 0.3333, 'the real 25-year-old should be the only one in the real 14-29 band');
  assert.equal(s.adult_share.value, 0.6667, 'the real 25- and 50-year-olds should both clear the real 18+ cutoff');
});

test('housing statistics read a property\'s community, which nothing read before', () => {
  // `properties.community_id` was set by `generateProperty` and read by
  // nothing — `schema-extensions.sql` recorded it as considered and
  // deliberately not added, with the reason stated as a condition: the
  // bar is a field the engine READS. This is the read that spent it.
  const w = world();
  const city = territory.generateCity(w, { name: 'Riverton' });
  const here = territory.generateCommunity(w, { cityId: city.id });
  const there = territory.generateCommunity(w, { cityId: city.id });

  const home = property.generateProperty(w, {
    type: 'residential', value: 1000, condition: 80, landSize: 500,
    lifecycleStage: 'operation', communityId: here.id, cityId: city.id,
  });
  property.generateProperty(w, {
    type: 'residential', value: 1000, condition: 40, landSize: 100,
    lifecycleStage: 'operation', communityId: here.id, cityId: city.id,
  });
  property.generateProperty(w, {
    type: 'commercial', value: 5000, condition: 100,
    lifecycleStage: 'operation', communityId: there.id, cityId: city.id,
  });

  const resident = person(w, { communityId: here.id });
  resident.home_property_id = home.id;
  property.recordOwnership(w, {
    entityId: home.id, ownerEntityId: resident.id, ownerType: 'individual',
    acquiredMethod: 'purchased', tick: w.tick,
  });

  const s = statistics.profileFor(w, here.id).statistics;
  assert.equal(s.housing_condition.value, 60, 'the neighbouring block\'s property leaked in');
  assert.equal(s.residential_share.value, 1);
  assert.equal(s.mean_land_size.value, 300);
  assert.equal(s.vacancy_rate.value, 0.5, 'two standing homes, one lived in');
  assert.equal(s.home_ownership_rate.value, 1);

  assert.equal(statistics.profileFor(w, there.id).statistics.residential_share.value, 0);
});

test('mean stress speaks only for people who have been observed, and says how many', () => {
  // `Number(null)` is 0 and 0 is finite — the corollary that shipped
  // wrong in `moodFor()`. An unobserved resident folded in as 0 reports
  // a calm neighbourhood because nothing has happened to anybody in it.
  const w = world();
  const c = territory.generateCommunity(w, {});
  const watched = person(w, { communityId: c.id });
  for (let i = 0; i < 3; i += 1) person(w, { communityId: c.id });
  w.entityState.push({ entity_id: watched.id, stress_level: 80, tick: w.tick });

  const s = statistics.profileFor(w, c.id).statistics;
  assert.equal(s.mean_stress.value, 80, 'the three unobserved residents were counted as calm');
  assert.equal(s.observed_share.value, 0.25);
});

// -- comparison ---------------------------------------------------------

test('comparison gives each area a z-score against the world, and drops unknowns', () => {
  const w = world();
  const poor = territory.generateCommunity(w, {});
  const middle = territory.generateCommunity(w, {});
  const rich = territory.generateCommunity(w, {});
  const empty = territory.generateCommunity(w, {});

  for (let i = 0; i < 5; i += 1) person(w, { communityId: poor.id, savings: 1 });
  for (let i = 0; i < 5; i += 1) person(w, { communityId: middle.id, savings: 100 });
  for (let i = 0; i < 5; i += 1) person(w, { communityId: rich.id, savings: 1000 });

  const rows = statistics.compare(w, { keys: ['poverty_rate'] });
  const row = rows.poverty_rate;

  assert.equal(row.n, 3, 'the empty area has no poverty rate and must not be counted as 0');
  const byArea = new Map(row.areas.map((a) => [a.communityId, a]));
  assert.equal(byArea.has(empty.id), false);
  assert.equal(byArea.get(poor.id).value, 1);
  assert.equal(byArea.get(rich.id).value, 0);
  assert.ok(byArea.get(poor.id).z > byArea.get(rich.id).z);
  assert.equal(byArea.get(poor.id).percentile, 1);
  assert.equal(byArea.get(rich.id).percentile, 0);
});

test('a count is reported and never given a z-score', () => {
  // **A 40-person block and a 4,000-person district cannot be ranked
  // on totals.** The unit is what carries that rule, not each caller
  // remembering it.
  const w = world();
  for (let i = 0; i < 3; i += 1) {
    const c = territory.generateCommunity(w, {});
    for (let j = 0; j <= i; j += 1) person(w, { communityId: c.id });
  }

  const rows = statistics.compare(w, { keys: ['population', 'population_share_of_world'] });
  assert.equal(rows.population.comparable, false);
  assert.equal(rows.population.areas.every((a) => a.z === null), true);
  assert.equal(rows.population.mean, 2, 'a count is still reported, just not ranked');

  assert.equal(rows.population_share_of_world.comparable, true);
  assert.equal(rows.population_share_of_world.areas.some((a) => a.z !== null), true);
});

test('one area, or a world where every area is identical, has no z-score', () => {
  // A z of 0 says "exactly average". With nothing to be average
  // against, that is a claim the data cannot support.
  const w = world();
  const only = territory.generateCommunity(w, {});
  person(w, { communityId: only.id, savings: 100 });
  const rows = statistics.compare(w, { keys: ['poverty_rate'] });
  assert.equal(rows.poverty_rate.n, 1);
  assert.equal(rows.poverty_rate.areas[0].z, null);
  assert.equal(rows.poverty_rate.areas[0].percentile, null);
});

test('comparing an unknown statistic is refused rather than silently empty', () => {
  const w = world();
  assert.throws(() => statistics.compare(w, { keys: ['literacy_rate'] }),
    /no statistic "literacy_rate"/);
});

// -- correlation, which is the "against the environment" read ------------

test('correlation finds a relationship that is really in the world', () => {
  // Areas built so poverty and theft move together on purpose: the
  // point is that the catalogue can SEE it across areas, from the same
  // keys, without anybody hand-picking two blocks.
  const w = world();
  const areas = [];
  for (let i = 0; i < 6; i += 1) {
    const c = territory.generateCommunity(w, {});
    areas.push(c);
    // **The SHARE of poor residents rises across the six, not
    // everybody's wealth.** The first version of this fixture lowered
    // every resident's savings area by area and got r = 0.65, which
    // looked like a weak correlation and was not: the poverty line is
    // the world median, so a uniform slide leaves five areas at a
    // poverty rate of exactly 0 and one at 1 — a step function, not a
    // gradient. Standing rule 8's shape, in a fixture rather than a
    // random trait: the test was measuring something other than what
    // it claimed.
    for (let j = 0; j < 10; j += 1) {
      person(w, { communityId: c.id, savings: j < i * 2 ? 1 : 1000 });
    }
  }
  // And thefts rise with the poverty, recorded explicitly rather than
  // generated, so the test is about the correlation and not about the
  // generator's rate.
  areas.forEach((c, i) => {
    const residents = areaStats.residentsOf(w, c.id);
    for (let k = 0; k < i; k += 1) {
      crime.recordCrime(w, {
        category: 'theft', perpetratorId: residents[0].id, victimId: residents[1].id,
      });
    }
  });

  const result = statistics.correlate(w, 'poverty_rate', 'theft_crime_per_1k');
  assert.equal(result.n, 6);
  assert.ok(result.r > 0.8, `expected a strong positive correlation, got ${result.r}`);
  assert.equal(result.scopeA, 'community');
  assert.equal(result.scopeB, 'community');
});

test('correlation refuses a count, too few areas, and a constant', () => {
  // Each refusal is a number that would otherwise look like evidence.
  const w = world();
  for (let i = 0; i < 4; i += 1) {
    const c = territory.generateCommunity(w, {});
    for (let j = 0; j < 3; j += 1) person(w, { communityId: c.id, savings: 100 });
  }

  const count = statistics.correlate(w, 'population', 'poverty_rate');
  assert.equal(count.r, null);
  assert.match(count.refused, /is count/);

  // Every area identical: poverty rate is the same everywhere, so
  // there is no variance to correlate against.
  const constant = statistics.correlate(w, 'poverty_rate', 'mean_age');
  assert.equal(constant.r, null);
  assert.match(constant.refused, /same in every area/);

  const thin = world();
  const one = territory.generateCommunity(thin, {});
  person(thin, { communityId: one.id });
  const few = statistics.correlate(thin, 'poverty_rate', 'mean_age');
  assert.equal(few.r, null);
  assert.match(few.refused, /fewer than three areas/);
});

test('correlating an unknown statistic is refused', () => {
  const w = world();
  assert.throws(() => statistics.correlate(w, 'poverty_rate', 'vibes'), /no statistic "vibes"/);
});

// -- the environment an area sits in ------------------------------------

test('the environment is reported beside the statistics, not inside them', () => {
  // Conditions rather than measurements of the area, and most of them
  // are shared with every other area in the same city or world.
  // Presenting them inside the profile would invite exactly the
  // mistake the scope field exists to prevent.
  const w = world();
  const city = territory.generateCity(w, { name: 'Riverton', realWorldGeoRef: 'US-MO-STL' });
  const c = territory.generateCommunity(w, { cityId: city.id });
  person(w, { communityId: c.id });
  economy.generateResource(w, { cityId: city.id, resourceType: 'food', supply: 10, demand: 90 });
  mortality.addDiseaseOutbreak(w, {
    name: 'fever', mortalityMultiplier: 2, ticksRemaining: 5, cityId: city.id,
  });

  const env = statistics.environmentFor(w, c.id);
  assert.equal(env.cityId, city.id);
  assert.equal(env.cityName, 'Riverton');
  assert.equal(env.realWorldGeoRef, 'US-MO-STL');
  assert.equal(env.resources.length, 1);
  assert.equal(env.resources[0].type, 'food');
  assert.ok(env.resources[0].scarcity > 50, 'demand far exceeds supply');
  assert.ok(env.diseasePressure > 1, 'an outbreak should raise pressure above baseline');

  // And none of it leaked into the area's own statistics.
  const profile = statistics.profileFor(w, c.id);
  assert.equal('cityName' in profile.statistics, false);
});

test('a shortage in one city is not reported as every city\'s environment', () => {
  // The same bug `runMortality`/`runBirths`/`runDeprivationCrime`/
  // `runMarket`/`runTraitDrift` each had: `contextFor` used to read
  // `mortality.survivalScarcity(worldState)` with no city at all, even
  // though it had already resolved this exact community's `cityId`
  // three lines up — and `profileAll` compounded it by computing that
  // one world-wide reading ONCE and handing the same number to every
  // community's profile regardless of which city it was in. No seeded
  // draw sits downstream of either reading, so this is an exact
  // comparison rather than a statistical one.
  const w = world();
  const starvingCity = territory.generateCity(w, { name: 'Starving' });
  const fineCity = territory.generateCity(w, { name: 'Fine' });
  const starving = territory.generateCommunity(w, { cityId: starvingCity.id });
  const fine = territory.generateCommunity(w, { cityId: fineCity.id });
  person(w, { communityId: starving.id });
  person(w, { communityId: fine.id });
  economy.generateResource(w, {
    cityId: starvingCity.id, resourceType: 'food', supply: 1, demand: 1000,
  });

  const starvingEnv = statistics.environmentFor(w, starving.id);
  const fineEnv = statistics.environmentFor(w, fine.id);
  assert.ok(starvingEnv.survivalScarcity > 0, 'the real shortage did not register at all');
  assert.equal(fineEnv.survivalScarcity, 0,
    `a city with no shortage of its own reported ${fineEnv.survivalScarcity}`);

  // `profileAll`'s shared world-level work must not share the READING,
  // only the cost of computing it — each community still gets its own
  // city's number back in its own `survival_scarcity` statistic.
  const all = statistics.profileAll(w);
  const starvingProfile = all.find((p) => p.communityId === starving.id);
  const fineProfile = all.find((p) => p.communityId === fine.id);
  assert.equal(
    starvingProfile.statistics.survival_scarcity.value, starvingEnv.survivalScarcity,
  );
  assert.equal(fineProfile.statistics.survival_scarcity.value, 0,
    `profileAll leaked the starving city's reading into the fine one `
    + `(${fineProfile.statistics.survival_scarcity.value})`);
});

test('a community with no city reports what it can and null for the rest', () => {
  const w = world();
  const orphan = territory.generateCommunity(w, {});
  person(w, { communityId: orphan.id });

  const env = statistics.environmentFor(w, orphan.id);
  assert.equal(env.cityId, null);
  assert.equal(env.realWorldGeoRef, null);
  assert.deepEqual(env.resources, []);
  assert.equal(statistics.profileFor(w, orphan.id).statistics.resource_scarcity.value, null);
});

// -- weather and climate, a column read by zero statistics before -------

test('severe_weather reads the city\'s own weather, not a world-wide guess', () => {
  const w = world();
  const calmCity = territory.generateCity(w, { name: 'Calm City' });
  const stormyCity = territory.generateCity(w, { name: 'Stormy City' });
  const calmCommunity = territory.generateCommunity(w, { cityId: calmCity.id });
  const stormyCommunity = territory.generateCommunity(w, { cityId: stormyCity.id });
  person(w, { communityId: calmCommunity.id });
  person(w, { communityId: stormyCommunity.id });

  environment.generateEnvironmentState(w, { cityId: calmCity.id, climate: 'temperate', weather: 'clear' });
  environment.generateEnvironmentState(w, { cityId: stormyCity.id, climate: 'arid', weather: 'drought' });

  const calmProfile = statistics.profileFor(w, calmCommunity.id);
  const stormyProfile = statistics.profileFor(w, stormyCommunity.id);
  assert.equal(calmProfile.statistics.severe_weather.value, 0);
  assert.equal(stormyProfile.statistics.severe_weather.value, 1,
    'a city in drought did not read as severe weather');
});

test('severe_weather is null for a community whose city has no weather yet', () => {
  const w = world();
  const orphan = territory.generateCommunity(w, {});
  person(w, { communityId: orphan.id });
  assert.equal(statistics.profileFor(w, orphan.id).statistics.severe_weather.known, false);
});

test('climate_diversity and dominant_climate_share read the whole world\'s cities, not one', () => {
  const w = world();
  const community = territory.generateCommunity(w, {});
  person(w, { communityId: community.id });

  // Four cities, three climates: one 50% majority and two singles.
  // World-scoped, so these do not need to be the community's own city
  // — the statistic is reading the whole world's climate mix.
  for (const [cityId, climate] of [[101, 'arid'], [102, 'arid'], [103, 'coastal'], [104, 'continental']]) {
    environment.generateEnvironmentState(w, { cityId, climate });
  }

  const profile = statistics.profileFor(w, community.id);
  assert.equal(profile.statistics.dominant_climate_share.value, 0.5,
    'two of four cities share a climate — the dominant share should read 0.5');
  assert.ok(profile.statistics.climate_diversity.value > 0,
    'three different climates across four cities measured as zero diversity');
  assert.ok(profile.statistics.climate_diversity.value < 1);
});

test('a world with no weather yet reports climate statistics as unknown, not zero', () => {
  const w = world();
  const community = territory.generateCommunity(w, {});
  person(w, { communityId: community.id });
  const profile = statistics.profileFor(w, community.id);
  assert.equal(profile.statistics.climate_diversity.known, false);
  assert.equal(profile.statistics.dominant_climate_share.known, false);
});

// -------------------------------------------------------------------------
// Task #207 — "every nationality/religion/ethnicity represented among the
// real elite class." World-scoped, same shape as climate_diversity: the
// real population is eliteOperations.eliteMembersOf, never a second reader
// of ethnicity/religion (demographics.js stays the only one).
// -------------------------------------------------------------------------

test('elite_ethnic_diversity and elite_dominant_ethnicity_share read a real, mixed elite population', () => {
  const w = world();
  const community = territory.generateCommunity(w, {});
  person(w, { communityId: community.id });

  const leaderA = person(w, { communityId: community.id });
  leaderA.ethnicity = 'GroupA';
  const memberA = person(w, { communityId: community.id });
  memberA.ethnicity = 'GroupA';
  const leaderB = person(w, { communityId: community.id });
  leaderB.ethnicity = 'GroupB';

  const gov = { id: 9001, name: 'Test Assembly', type: 'government', leader_id: leaderA.id };
  const corp = { id: 9002, name: 'Test Holdings', type: 'corporation', leader_id: leaderB.id };
  w.organizations.push(gov, corp);
  w.entityOrganizationMemberships.push({ entity_id: memberA.id, organization_id: gov.id, role_in_org: null });

  const profile = statistics.profileFor(w, community.id);
  assert.equal(profile.statistics.elite_ethnic_diversity.known, true);
  assert.ok(profile.statistics.elite_ethnic_diversity.value > 0,
    'a real elite population spanning two groups measured as zero diversity');
  assert.equal(profile.statistics.elite_dominant_ethnicity_share.value, 0.6667,
    'two of the three real elite members (leader + member) share GroupA');
});

test('elite_religious_diversity and elite_dominant_religion_share are unknown with no real elite population yet', () => {
  const w = world();
  const community = territory.generateCommunity(w, {});
  person(w, { communityId: community.id });
  // No government, no corporation -- eliteMembersOf is real but empty.
  const profile = statistics.profileFor(w, community.id);
  assert.equal(profile.statistics.elite_religious_diversity.known, false);
  assert.equal(profile.statistics.elite_dominant_religion_share.known, false);
});

test('a resident with no real elite organization is never counted into the elite composition', () => {
  const w = world();
  const community = territory.generateCommunity(w, {});
  const bystander = person(w, { communityId: community.id });
  bystander.ethnicity = 'Bystander';
  const leader = person(w, { communityId: community.id });
  leader.ethnicity = 'Leader';
  w.organizations.push({ id: 9101, name: 'Test Assembly', type: 'government', leader_id: leader.id });

  const profile = statistics.profileFor(w, community.id);
  assert.equal(profile.statistics.elite_dominant_ethnicity_share.value, 1,
    'the one real elite member is the whole of the elite composition -- the bystander must not count');
});

// -- the whole world at once --------------------------------------------

test('profileAll covers every community and does the world work once', () => {
  const w = world();
  const a = territory.generateCommunity(w, {});
  const b = territory.generateCommunity(w, {});
  person(w, { communityId: a.id, savings: 10 });
  person(w, { communityId: b.id, savings: 1000 });

  const all = statistics.profileAll(w);
  assert.equal(all.length, 2);
  assert.deepEqual(all.map((p) => p.communityId), [a.id, b.id]);
  assert.equal(all[0].statistics.poverty_rate.value, 1);
  assert.equal(all[1].statistics.poverty_rate.value, 0);

  // The same profiles can be handed to compare and correlate rather
  // than recomputed, which is the only reason a 300-area world is
  // affordable to analyse.
  const rows = statistics.compare(w, { profiles: all, keys: ['poverty_rate'] });
  assert.equal(rows.poverty_rate.n, 2);
});

// ---------------------------------------------------------------------
// Task #179 — enclave-area reporting + displaced/out-of-place
// population. See enclaves.js's and migration.js's own headers.
// ---------------------------------------------------------------------

test('ethnic_concentration_ratio is a real location quotient against the real city around this community', () => {
  const w = world();
  const city = territory.generateCity(w, { name: 'Metro' });
  const concentrated = territory.generateCommunity(w, { cityId: city.id });
  const mixed = territory.generateCommunity(w, { cityId: city.id });
  for (let i = 0; i < 8; i += 1) person(w, { communityId: concentrated.id }).ethnicity = 'Riverborn';
  person(w, { communityId: mixed.id }).ethnicity = 'Riverborn';
  person(w, { communityId: mixed.id }).ethnicity = 'Highland';

  const s = statistics.profileFor(w, concentrated.id).statistics;
  assert.equal(s.ethnic_concentration_ratio.known, true);
  assert.equal(s.ethnic_concentration_ratio.category, 'demographic');
  assert.equal(s.ethnic_concentration_ratio.unit, 'ratio');
  assert.ok(s.ethnic_concentration_ratio.value > 1,
    'a community entirely of its own city\'s minority group should read well above the city\'s own proportion');
});

test('ethnic_concentration_ratio is unknown for a community with no real city to compare against', () => {
  const w = world();
  const c = territory.generateCommunity(w, {});
  person(w, { communityId: c.id }).ethnicity = 'Riverborn';

  const s = statistics.profileFor(w, c.id).statistics;
  assert.equal(s.ethnic_concentration_ratio.known, false);
  assert.equal(s.ethnic_concentration_ratio.value, null);
});

test('displaced_resident_share reports the real share of residents whose own birth community was somewhere else', () => {
  const w = world();
  w.migrationEvents = [];
  const home = territory.generateCommunity(w, {});
  const away = territory.generateCommunity(w, {});
  const mover = person(w, { communityId: home.id });
  person(w, { communityId: away.id }); // a real stayer, never displaced
  require('../server/migration.js').relocate(w, {
    entityId: mover.id, toCommunityId: away.id, migrationType: 'economic', tick: w.tick,
  });

  const s = statistics.profileFor(w, away.id).statistics;
  assert.equal(s.displaced_resident_share.known, true);
  assert.equal(s.displaced_resident_share.unit, 'share');
  assert.equal(s.displaced_resident_share.value, 0.5);
});

test('returning_military_members counts this community\'s own real residents whose real branch service has ended', () => {
  const w = world();
  const c = territory.generateCommunity(w, {});
  const army = { id: 9001, name: 'Army Fixture', archetype: 'army' };
  w.organizations.push(army);

  const veteran = person(w, { communityId: c.id });
  w.employmentRecords.push({
    id: 1, entity_id: veteran.id, employer_organization_id: army.id,
    position: 'enlisted', status: 'ended',
  });
  const stillServing = person(w, { communityId: c.id });
  w.employmentRecords.push({
    id: 2, entity_id: stillServing.id, employer_organization_id: army.id,
    position: 'officer', status: 'active',
  });

  const s = statistics.profileFor(w, c.id).statistics;
  assert.equal(s.returning_military_members.known, true);
  assert.equal(s.returning_military_members.unit, 'count');
  assert.equal(s.returning_military_members.value, 1);
});
