// server/statistics.js
//
// One catalogue of statistics, every area answering all of it.
//
// **The requirement this is built to.** Every category, everywhere, in
// the same shape — so the same measurement can be taken of any area in
// any world and the numbers line up against each other and against the
// environment those areas sit in. That is a stronger requirement than
// "compute some statistics", and three properties follow from it that
// would not follow from the weaker one:
//
//   **1. Every area returns every key.** `profileFor` is a fixed
//   vector. A statistic that cannot be computed for an area comes back
//   as `value: null` with `known: false` and a reason — it is never
//   omitted. An object built only from the statistics that happened to
//   be computable gives a quiet block nine keys and a violent one
//   twenty, and no comparison across them lines up. This is the same
//   rule `crime.countsByCategory` follows for the eight crime
//   categories, applied to the whole catalogue.
//
//   **2. Unknown is never zero.** `Number(null)` is 0 and 0 is finite —
//   CLAUDE.md's own corollary, and the defect that shipped in
//   `moodFor()`. An area with no residents has no poverty rate; saying
//   0 says nobody there is poor, which is the opposite of what an
//   empty area means. Every statistic below returns null rather than a
//   plausible number, and `compare` drops nulls from a denominator
//   rather than averaging them in as zeroes.
//
//   **3. Counts do not compare; rates do.** A 40-person block and a
//   4,000-person district cannot be ranked on totals. Every statistic
//   carries a `unit`, and only `share`, `rate_per_1k`, `index` and
//   `years` are marked `comparable` — a `count` or a `currency` figure
//   is reported and excluded from z-scores and correlations. The test
//   asserts that split rather than trusting this comment.
//
// ---------------------------------------------------------------------
// Scope, and the honest asterisk on half the environment
//
// Each statistic declares the scope it is really measured at:
//
//   community  measured from this area's own residents, properties,
//              incidents and blocks. Genuinely local.
//   city       measured from the city this area is in, and therefore
//              **identical for every community in that city**.
//              `resources` is city-scoped in the schema, so resource
//              scarcity cannot vary block to block no matter how much a
//              neighbourhood statistic would like it to.
//   world      one number for the whole simulation — disease pressure,
//              survival scarcity, the active-condition count.
//
// This matters for exactly the use this file exists for. Correlating a
// community-scoped statistic against a city-scoped one across
// communities in one city is correlating a variable against a
// constant; do it across cities and it is real. `correlate` reports
// the scopes of both inputs so a caller can see which it got, and
// refuses outright when either side has no variance.
//
// ---------------------------------------------------------------------
// Nothing here invents a number
//
// Every `compute` reads a real record — residents, `individual_finances`,
// `employmentRecords`, `crimeIncidents`, `entityOrganizationMemberships`,
// `properties`, `ownershipRecords`, `territoryBlocks`, `resources`,
// `entityState`. A statistic with no substrate is declared with
// `unavailable` and a named reason, which makes it a first-class entry
// in the catalogue instead of a missing key: a caller asking for the
// surveillance block gets four entries saying what surveillance would
// need, not an empty object that reads as "no surveillance here".
//
// **Sixteen of the fifty-seven are declared that way, and three of
// those were written as computations first.** School capacity, clinic
// capacity and infrastructure condition all read the `infrastructure`
// table, which has the right columns and no WorldState array at all —
// nothing ever creates a row. Each summed an empty list, `per1k`
// turned that into 0.0, and every area in every world would have
// reported "no schools" as a measurement. That is the exact defect
// this catalogue exists to prevent, made by the catalogue itself
// before it was checked against the engine.
//
// §9's own constraint is carried through as one of those: the spec
// permits demographic modelling and forbids demographics determining
// "morality, criminality, intelligence, or worth", so demographic
// COMPOSITION is a legitimate area statistic and a demographic that
// predicts behaviour is not. The entry says so.

'use strict';

const areaStats = require('./areaStats.js');
const births = require('./births.js');
const households = require('./households.js');
const migration = require('./migration.js');
const crime = require('./crime.js');
const demographics = require('./demographics.js');
const enclaves = require('./enclaves.js');
const bunkerPrep = require('./bunkerPrep.js');
const massCasualty = require('./massCasualty.js');
const companions = require('./companions.js');
const gifts = require('./gifts.js');
const economy = require('./economy.js');
const health = require('./health.js');
const competition = require('./competition.js');
const justice = require('./justice.js');
const authority = require('./authority.js');
const geo = require('./geo.js');
const environment = require('./environment.js');
const motivation = require('./motivation.js');
const membership = require('./membership.js');
const infrastructure = require('./infrastructure.js');
const mortality = require('./mortality.js');
const policing = require('./policing.js');
const capacityRatings = require('./capacityRatings.js');
const property = require('./property.js');
const workforceNativityPacks = require('./workforceNativityPacks.js');
const statecraft = require('./statecraft.js');
const tierTraits = require('./tierTraits.js');
const media = require('./media.js');
const trade = require('./trade.js');
const politics = require('./politics.js');
const eliteOperations = require('./eliteOperations.js');
const occupations = require('./occupations.js');
const familyTraits = require('./familyTraits.js');
const control = require('./control.js');
const knowledge = require('./knowledge.js');
const landmarks = require('./landmarks.js');
const salvage = require('./salvage.js');
const discovery = require('./discovery.js');
const inventory = require('./inventory.js');
const recruitment = require('./recruitment.js');

// §9's MASTER BLOCK KEY, in its order. Every statistic belongs to one.
const CATEGORIES = [
  'population', 'demographic', 'economics', 'housing', 'crime',
  'organization', 'territory', 'surveillance', 'community',
  'environment', 'psychological',
];

// Units, and which of them can be compared across areas at all.
//
//   share        0..1
//   rate_per_1k  incidents or people per 1,000 residents
//   index        0..100, the schema's own scale for its NUMERIC columns
//   years        an age
//   count        a raw total — reported, never compared
//   currency     `individual_finances` has no denomination anywhere, so
//                a value is meaningful within one world and meaningless
//                between two
//   tier         a position on §25's seven knowledge tiers, 1..7.
//                Added rather than folded into `index`, which this file
//                documents as the schema's 0..100 scale: rescaling a
//                tier to 0..100 would make 3.44 read as 49 and lose the
//                one thing the number is for, which is that you can
//                look it up in §25 and read what it means.
//   ratio        a location quotient: this community's share of a real
//                group divided by that SAME group's share of the city
//                around it (`enclaves.js`, task #179). 1.0 means
//                exactly the city's own proportion; unbounded above.
//                The same reasoning as `tier` -- squeezing this onto
//                `index`'s 0..100 scale would lose the one thing the
//                number means, which is its distance from 1.0.
const UNITS = {
  share: { comparable: true },
  rate_per_1k: { comparable: true },
  index: { comparable: true },
  tier: { comparable: true },
  years: { comparable: true },
  ratio: { comparable: true },
  count: { comparable: false },
  currency: { comparable: false },
};

const SCOPES = ['community', 'city', 'world'];

function round(value, places = 4) {
  if (value === null || !Number.isFinite(value)) return null;
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

function mean(values) {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function share(part, whole) {
  if (whole === 0) return null;
  return round(part / whole);
}

function per1k(count, population) {
  if (population === 0) return null;
  return round((count / population) * 1000, 2);
}

// -- the context every statistic reads ----------------------------------
//
// Built once per area rather than per statistic. The poverty line is a
// sweep of the whole world's net worth; computing it inside each of
// four economic statistics would make a profile of 30 areas do it 120
// times for one answer.
function contextFor(worldState, communityId, shared = {}) {
  const tick = shared.tick ?? worldState.tick ?? 0;
  const residents = areaStats.residentsOf(worldState, communityId);
  const community = worldState.communities.find((c) => c.id === communityId) || null;
  const cityId = community?.city_id ?? null;
  const ids = new Set(residents.map((n) => n.id));

  return {
    worldState,
    communityId,
    community,
    cityId,
    tick,
    residents,
    ids,
    population: residents.length,
    line: shared.line !== undefined ? shared.line : areaStats.povertyLine(worldState),
    // **The already-known `cityId` above, not a world-wide read.** The
    // same bug `runMortality`/`runBirths`/`runDeprivationCrime`/
    // `runMarket`/`runTraitDrift` each had: a famine in one city used
    // to describe the environment of every area's profile, because
    // this read `survivalScarcity`/`diseasePressure` with no city at
    // all. `cityId` was already sitting three lines up.
    scarcity: shared.scarcity !== undefined ? shared.scarcity : mortality.survivalScarcity(worldState, cityId),
    pressure: shared.pressure !== undefined ? shared.pressure : mortality.diseasePressure(worldState, cityId),
  };
}

// Properties this area contains.
//
// **This is the read that makes `properties.community_id` load-bearing.**
// `schema-extensions.sql` has carried a note since it was written
// saying that column is "set by property.js#generateProperty and read
// by nothing", with `test/restore.test.js` holding it as a
// self-checking exemption: the moment anything reads it, the exemption
// stops being true. That moment is here — every housing statistic in
// this file needs to know which properties are in an area, and no
// other path exists, because the base schema gives a property no city,
// community or block.
function propertiesIn(ctx) {
  return (ctx.worldState.properties || []).filter((p) => p.community_id === ctx.communityId);
}

function ageValues(ctx) {
  return ctx.residents
    .map((n) => mortality.ageInYears(ctx.worldState, n, ctx.tick))
    .filter((a) => a !== null);
}

// -- the catalogue ------------------------------------------------------

const CATALOGUE = [
  // ---- population ----------------------------------------------------
  {
    key: 'population', category: 'population', unit: 'count', scope: 'community',
    compute: (ctx) => ctx.population,
  },
  {
    key: 'population_share_of_world', category: 'population', unit: 'share', scope: 'community',
    compute: (ctx) => share(ctx.population, ctx.worldState.npcs.length),
  },
  {
    key: 'mean_age', category: 'population', unit: 'years', scope: 'community',
    compute: (ctx) => round(mean(ageValues(ctx)), 2),
  },
  {
    key: 'median_age', category: 'population', unit: 'years', scope: 'community',
    compute: (ctx) => round(median(ageValues(ctx)), 2),
  },
  {
    key: 'minor_share', category: 'population', unit: 'share', scope: 'community',
    compute: (ctx) => {
      const ages = ageValues(ctx);
      //: Flagged interpretive. No document sets an age of majority;
      //: 18 is the conventional one and is used only to slice a
      //: distribution, never to gate a behaviour.
      return share(ages.filter((a) => a < 18).length, ages.length);
    },
  },
  {
    key: 'elder_share', category: 'population', unit: 'share', scope: 'community',
    compute: (ctx) => {
      const ages = ageValues(ctx);
      return share(ages.filter((a) => a >= 65).length, ages.length);
    },
  },
  // Task #173, by direct instruction: "you need to look at the
  // youth's age range and how many they account for and how many
  // adults account for in that area." `crime.IDLE_YOUTH_AGE_RANGE`
  // (14-29) is reused directly -- the real, already-established age
  // band every one of this engine's youth mechanics (idle-youth
  // mischief, chaos recruitment, youth programs, youth cliques) is
  // already gated on, not a second, disagreeing "youth" definition
  // invented here. `minor_share` (above) already answers "under 18"
  // for the separate real question of legal minority; this answers
  // the recruitment-age question instead, and the two bands
  // deliberately overlap (ages 18-29 count toward BOTH `youth_share`
  // and `adult_share` below) rather than being forced into a false
  // partition neither real cutoff actually describes.
  {
    key: 'youth_share', category: 'population', unit: 'share', scope: 'community',
    compute: (ctx) => {
      const ages = ageValues(ctx);
      const [lo, hi] = crime.IDLE_YOUTH_AGE_RANGE;
      return share(ages.filter((a) => a >= lo && a <= hi).length, ages.length);
    },
  },
  // The real complement the user's own words ask for in the same
  // breath -- adults, using the same real age-of-majority cutoff
  // `minor_share` already uses (18), not a second invented threshold.
  {
    key: 'adult_share', category: 'population', unit: 'share', scope: 'community',
    compute: (ctx) => {
      const ages = ageValues(ctx);
      return share(ages.filter((a) => a >= 18).length, ages.length);
    },
  },
  {
    key: 'death_rate', category: 'population', unit: 'share', scope: 'community',
    compute: (ctx) => areaStats.statsFor(ctx.worldState, ctx.communityId, {
      tick: ctx.tick, line: ctx.line,
    }).deathRate,
  },
  {
    key: 'mean_household_size', category: 'population', unit: 'count', scope: 'community',
    // **This measured FAMILY size and called it household size**, which
    // is a different quantity rather than an approximation of the same
    // one. Somebody living alone next door to their brother is one
    // family and two households; a lodger is a household member and no
    // relation at all. `households` had no store at the time, so family
    // membership was the only grouping available and the entry said so.
    // `server/households.js` made the real thing available.
    compute: (ctx) => households.meanSizeIn(ctx.worldState, ctx.communityId),
  },
  {
    // What family membership could not produce at all: somebody with a
    // large family who lives by themselves is a one-person household.
    key: 'solo_household_share', category: 'population', unit: 'share', scope: 'community',
    compute: (ctx) => households.soloShareIn(ctx.worldState, ctx.communityId),
  },
  {
    key: 'family_cohesion', category: 'population', unit: 'share', scope: 'community',
    // **The measurement that would have caught two constants.**
    // `families.unity` was 50 and `families.conflict` 0 on every family
    // in every world ever generated, and no statistic anywhere said so
    // — a catalogue of 101 entries and not one of them read either
    // field. `familyTraits.cohesionOf` composes them with the
    // `cooperation` trait into the multiplier
    // COMPOSITION_REQUIREMENTS_TRIBE_COHESION.md asks a takeover to
    // pass, and this is its spread across the families living here.
    //
    // A family counts as living here if ANY living member does. Two
    // branches in two neighbourhoods are one family with one unity, so
    // splitting it between them would invent a number neither branch
    // has.
    compute: (ctx) => {
      const scores = [];
      for (const family of ctx.worldState.families || []) {
        const members = familyTraits.livingMembers(ctx.worldState, family.id);
        if (!members.some((n) => ctx.ids.has(n.id))) continue;
        const score = familyTraits.cohesionOf(ctx.worldState, family.id);
        if (score !== null) scores.push(score);
      }
      if (scores.length === 0) return null;
      return round(scores.reduce((sum, s) => sum + s, 0) / scores.length, 4);
    },
  },
  // **Both of these were declared unavailable and are now computed.**
  // The reason given was the same for each — "there is no birth
  // driver" — and `server/births.js` is that driver. Nothing about
  // the entries changed except that they can answer.
  {
    key: 'birth_rate', category: 'population', unit: 'rate_per_1k', scope: 'community',
    compute: (ctx) => per1k(births.birthsIn(ctx.worldState, ctx.communityId).length, ctx.population),
  },
  {
    key: 'teenage_birth_rate', category: 'population', unit: 'rate_per_1k', scope: 'community',
    // Births to a parent under 20, per 1,000 residents. **Named
    // `teenage_birth_rate` rather than `teenage_pregnancy_rate`**
    // because that is what it measures: this engine records births,
    // not pregnancies, and the two differ by every pregnancy that does
    // not end in one. A name that promised the wider figure would
    // report the narrower one under it forever.
    compute: (ctx) => {
      const born = births.birthsIn(ctx.worldState, ctx.communityId);
      const teenage = born.filter((n) => {
        const age = births.bearerAgeAt(ctx.worldState, n.id);
        return age !== null && age < 20;
      });
      return per1k(teenage.length, ctx.population);
    },
  },
  {
    key: 'teenage_birth_share', category: 'population', unit: 'share', scope: 'community',
    // The same count against births rather than against population,
    // which is the figure that actually compares across areas of
    // different age structure — a block of forty-year-olds has few
    // births of any kind and would otherwise read as having solved
    // something.
    compute: (ctx) => {
      const born = births.birthsIn(ctx.worldState, ctx.communityId);
      if (born.length === 0) return null;
      const teenage = born.filter((n) => {
        const age = births.bearerAgeAt(ctx.worldState, n.id);
        return age !== null && age < 20;
      });
      return share(teenage.length, born.length);
    },
  },
  {
    key: 'mean_generation', category: 'population', unit: 'count', scope: 'community',
    // `npcs.generation` was 1 for every NPC in every world because
    // nothing could advance it. It moves now, and how far a population
    // has moved from its founders is the thing §51's legacy is about.
    compute: (ctx) => round(mean(ctx.residents
      .map((n) => Number(n.generation))
      .filter((g) => Number.isFinite(g))), 2),
  },
  {
    key: 'migration_rate', category: 'population', unit: 'rate_per_1k', scope: 'community',
    // **Declared unavailable and now computed**, and the declaration
    // was exactly right about why: "`runMigrationPhase` computes a
    // migration RISK signal and nobody moves — no destination is chosen
    // and no residency is rewritten, so there is no arrival or
    // departure to count." `server/migration.js` chooses destinations
    // and rewrites residency, so there is.
    //
    // NET, and over a rolling year: positive means people are arriving.
    // A cumulative count is not a rate, which is the same reasoning
    // `crime.dangerByCommunity` records.
    compute: (ctx) => migration.netRatePer1k(ctx.worldState, ctx.communityId, { tick: ctx.tick }),
  },

  // ---- population: health --------------------------------------------
  // **The `health` trait family had exactly one reader in the whole
  // engine** — `mortality.vitalityOf`, which folds all four traits into
  // a single multiplier on the chance of dying. Generated on every NPC
  // since traits existed, migrated, restored, and visible nowhere. The
  // eleventh standing rule's shape: a generator that nothing reads is
  // indistinguishable from one that does not exist.
  //
  // These live in `population` rather than in a category of their own
  // because §9's block key is fixed at its eleven and these are facts
  // about the people in an area, siblings of the death rate. See
  // server/health.js — in particular its header on why obesity is
  // declared below rather than computed here.
  {
    key: 'mean_nutrition_status', category: 'population', unit: 'index', scope: 'community',
    compute: (ctx) => health.meanHealthTrait(ctx.worldState, ctx.residents, 'Nutrition Status'),
  },
  {
    key: 'mean_sleep_quality', category: 'population', unit: 'index', scope: 'community',
    compute: (ctx) => health.meanHealthTrait(ctx.worldState, ctx.residents, 'Sleep Quality'),
  },
  {
    key: 'mean_immune_response', category: 'population', unit: 'index', scope: 'community',
    compute: (ctx) => health.meanHealthTrait(ctx.worldState, ctx.residents, 'Immune Response'),
  },
  {
    key: 'chronic_condition_rate', category: 'population', unit: 'share', scope: 'community',
    compute: (ctx) => health.chronicConditionShare(ctx.worldState, ctx.residents),
  },
  {
    key: 'mean_athleticism', category: 'population', unit: 'index', scope: 'community',
    // **The caveat this carried was that nothing ever held a contest.**
    // `server/contest.js` was a complete, tested resolver the tick
    // pipeline never called, so the `sports` family had a reader on
    // paper and no world had ever used it. `server/competition.js` is
    // the occasion, and the caveat below is the one that is true now.
    caveat: 'settlements hold games and competing does grow Speed and Coordination, but the '
      + 'drift is slow by design — the same world run twice off one seed, differing only in '
      + 'whether games are held, moved this from 48.92 to 49.10 over 600 ticks. Over runs of '
      + 'that length this is still mostly a reading of what a population was born with. '
      + 'contests_per_1k and competitor_share are the readings of what it does',
    compute: (ctx) => health.meanAthleticism(ctx.worldState, ctx.residents),
  },
  {
    key: 'contests_per_1k', category: 'population', unit: 'rate_per_1k', scope: 'community',
    // Over a rolling year, the same window `crime.dangerByCommunity`
    // uses and for the same reason: a rate over all time only ever
    // rises, so a place that held games a decade ago and none since
    // would read as sporting forever.
    compute: (ctx) => competition.contestRatePer1k(ctx.worldState, ctx.communityId,
      { tick: ctx.tick }),
  },
  {
    key: 'competitor_share', category: 'population', unit: 'share', scope: 'community',
    // The participation half. A hundred games between the same two
    // people is a different settlement from a hundred games across a
    // hundred, and the rate above cannot tell them apart.
    compute: (ctx) => competition.competitorShare(ctx.worldState, ctx.communityId,
      { tick: ctx.tick }),
  },
  {
    key: 'mean_physical_exertion', category: 'population', unit: 'index', scope: 'community',
    // How much physical work a population's life contains: a kept
    // `work` routine and what the `sports` traits say about moving.
    // Reported under its own name and not folded into a body reading —
    // 50 of 127 people hold a work routine, so this splits a population
    // at the same line employment does, which is honest when it is
    // called exertion and misleading when it is called anything else.
    compute: (ctx) => health.meanExertion(ctx.worldState, ctx.residents),
  },
  {
    key: 'health_measured_share', category: 'population', unit: 'share', scope: 'community',
    // What the six readings above actually speak for. `observed_share`
    // does the same job for `mean_stress` and for the same reason.
    compute: (ctx) => health.measuredShare(ctx.worldState, ctx.residents),
  },
  {
    key: 'body_composition', category: 'population', unit: 'index', scope: 'community',
    unavailable: 'no weight, height or body-composition column exists anywhere in the schema, '
      + 'and the two sides of the balance that could stand in for one do not support it. '
      + 'Intake comes from `motivation`\'s food need, which converges on the CITY\'s food '
      + 'availability — a real reading of a place, not of a person. Exertion comes from '
      + 'holding a `work` routine, which 50 of 127 people do, so it splits a population at '
      + 'the employment line: an index built on it reports "not employed" in medical '
      + 'language, which §9\'s demographic clause is there to prevent. Measured across '
      + 'several worlds, the obese band held nobody and could not be reached. What would '
      + 'close it: a per-person consumption record. `inventory.js` can already hold food and '
      + 'nothing consumes it — the moment somebody eats from a holding rather than from a '
      + 'city average, intake becomes a fact about a person.',
  },

  // ---- demographic ---------------------------------------------------
  // **This block said "no demographic fields exist on an NPC at all",
  // which was true of the fields people usually mean and not true of
  // three the schema already carried**: `languages` + `entity_languages`
  // (two tables with zero lines of code), `npcs.religion` and
  // `npcs.education`. See server/demographics.js — and note what is
  // deliberately still absent: race and ethnicity have no column, no
  // document asks for one, and §9's clause makes inventing one a
  // decision to take explicitly rather than as a side effect of
  // wanting a composition statistic.
  //
  // A distribution cannot be z-scored, so each attribute contributes
  // two comparable scalars: Simpson diversity and the dominant share.
  // `demographics.compositionOf` returns the full distribution for
  // anything that wants to show it.
  {
    key: 'linguistic_diversity', category: 'demographic', unit: 'share', scope: 'community',
    compute: (ctx) => demographics.compositionOf(ctx.worldState, ctx.residents).language.diversity,
  },
  {
    key: 'dominant_language_share', category: 'demographic', unit: 'share', scope: 'community',
    compute: (ctx) => demographics.compositionOf(ctx.worldState, ctx.residents).language.dominantShare,
  },
  {
    key: 'religious_diversity', category: 'demographic', unit: 'share', scope: 'community',
    compute: (ctx) => demographics.compositionOf(ctx.worldState, ctx.residents).religion.diversity,
  },
  {
    key: 'dominant_religion_share', category: 'demographic', unit: 'share', scope: 'community',
    compute: (ctx) => demographics.compositionOf(ctx.worldState, ctx.residents).religion.dominantShare,
  },
  {
    key: 'educational_attainment', category: 'demographic', unit: 'index', scope: 'community',
    // The one composition here whose values have a direction, so a
    // mean is meaningful in a way a mean religion would not be.
    // Reported on 0..100 rather than as a band index so it shares a
    // scale with every other `index` statistic.
    compute: (ctx) => {
      const mean = demographics.compositionOf(ctx.worldState, ctx.residents).education.meanLevel;
      if (mean === null) return null;
      return round((mean / (demographics.EDUCATION_LEVELS.length - 1)) * 100, 2);
    },
  },
  {
    key: 'demographics_recorded_share', category: 'demographic', unit: 'share', scope: 'community',
    // **How much of the area the three statistics above speak for.**
    // A diversity index drawn from four residents out of four hundred
    // is not wrong, it is thin, and the difference is invisible unless
    // something reports it — the same reason `observed_share` sits
    // beside `mean_stress`.
    compute: (ctx) => {
      if (ctx.population === 0) return null;
      const recorded = ctx.residents.filter(
        (n) => demographics.primaryLanguageOf(ctx.worldState, n.id) !== null
          || n.religion || n.education,
      ).length;
      return share(recorded, ctx.population);
    },
  },
  // **Real, national workforce-nativity context, by direct
  // instruction ("the nationalities of the schools... and the
  // hospital workers"). A derived ESTIMATE over this community's own
  // real, already-generated occupation headcount — never a per-NPC
  // field, never a claim about any one person's own origin.** See
  // `workforceNativityPacks.js`'s own header for the real sources and
  // the §9 posture this stays inside.
  {
    key: 'estimated_foreign_born_physicians', category: 'demographic', unit: 'count', scope: 'community',
    compute: (ctx) => workforceNativityPacks
      .estimatedForeignBornWorkers(ctx.worldState, ctx.communityId, 'physician')?.estimatedForeignBorn ?? null,
  },
  {
    key: 'estimated_foreign_born_teachers', category: 'demographic', unit: 'count', scope: 'community',
    compute: (ctx) => workforceNativityPacks
      .estimatedForeignBornWorkers(ctx.worldState, ctx.communityId, 'teacher')?.estimatedForeignBorn ?? null,
  },
  {
    // **Declared deliberately absent, and now built — because the
    // declaration named exactly what it was waiting for.** It read:
    // "§9 permits demographic modelling while forbidding demographics
    // determining an NPC's morality, criminality, intelligence or worth
    // — which makes adding one a decision to take explicitly, not a
    // side effect of wanting a composition statistic." The owner took
    // that decision on 17 Sep 2026.
    //
    // Measured exactly like language, religion and education. The
    // forbidden half is enforced by `test/ethnicity.test.js` rather
    // than by intention: no generator of crime, policing, employment,
    // wages, mortality or trait values may read the field.
    key: 'ethnic_diversity', category: 'demographic', unit: 'share', scope: 'community',
    compute: (ctx) => demographics.compositionOf(ctx.worldState, ctx.residents).ethnicity.diversity,
  },
  {
    key: 'dominant_ethnicity_share', category: 'demographic', unit: 'share', scope: 'community',
    compute: (ctx) => demographics.compositionOf(ctx.worldState, ctx.residents)
      .ethnicity.dominantShare,
  },
  // **Task #207: "every nationality/religion/ethnicity represented
  // among the real elite class."** `eliteOperations.eliteMembersOf`
  // is the real population — every real leader or member of a real
  // government or corporation — and `demographics.compositionOf` is
  // the same real composition machinery every community already gets,
  // never a second reader of `ethnicity`/`religion` (both stay read
  // only by `demographics.js`, same as every community's own figures
  // above; `eliteOperations.js` only selects WHO is elite, which needs
  // no demographic field at all). World-scoped because elite status
  // spans whole cities and the whole civilization, never one
  // community's own resident list.
  {
    key: 'elite_ethnic_diversity', category: 'demographic', unit: 'share', scope: 'world',
    compute: (ctx) => demographics
      .compositionOf(ctx.worldState, eliteOperations.eliteMembersOf(ctx.worldState))
      .ethnicity.diversity,
  },
  {
    key: 'elite_dominant_ethnicity_share', category: 'demographic', unit: 'share', scope: 'world',
    compute: (ctx) => demographics
      .compositionOf(ctx.worldState, eliteOperations.eliteMembersOf(ctx.worldState))
      .ethnicity.dominantShare,
  },
  {
    key: 'elite_religious_diversity', category: 'demographic', unit: 'share', scope: 'world',
    compute: (ctx) => demographics
      .compositionOf(ctx.worldState, eliteOperations.eliteMembersOf(ctx.worldState))
      .religion.diversity,
  },
  {
    key: 'elite_dominant_religion_share', category: 'demographic', unit: 'share', scope: 'world',
    compute: (ctx) => demographics
      .compositionOf(ctx.worldState, eliteOperations.eliteMembersOf(ctx.worldState))
      .religion.dominantShare,
  },
  // **Task #179: "enclave-area reporting."** Not how concentrated this
  // community is on its own (`dominant_ethnicity_share` already
  // answers that) -- how much MORE concentrated it is than the real
  // city around it. `enclaves.js`'s own header has the full real
  // comparison; this is its one scalar, ethnicity only (the other two
  // real dimensions it measures, religion and language, are
  // categorical-leaning enough to stay out of this numeric catalogue,
  // the same posture `dominantPathway`/`landCoverClass` already hold —
  // reachable through `enclaves.enclaveProfileFor` directly).
  {
    key: 'ethnic_concentration_ratio', category: 'demographic', unit: 'ratio', scope: 'community',
    compute: (ctx) => enclaves.enclaveProfileFor(ctx.worldState, ctx.communityId)
      ?.ethnicity.concentrationRatio ?? null,
  },
  // **Task #179: "displaced/out-of-place population."** `migration.js`'s
  // own header has the full real comparison -- a resident whose real
  // birth community disagrees with where they live now. Reusing
  // `ctx.residents`/`ctx.communityId` the same way every sibling
  // statistic in this block already does, rather than recomputing the
  // resident list a second way.
  {
    key: 'displaced_resident_share', category: 'demographic', unit: 'share', scope: 'community',
    compute: (ctx) => migration.displacedResidentShareFor(ctx.worldState, ctx.communityId),
  },
  // **Task #181: "returning members who become targets."** A real,
  // structural fact -- every one of this community's own residents
  // whose most recent real employment record at one of the five real
  // military branches (task #180) has ended, counted here rather than
  // only reachable through `bunkerPrep.returningMembersOf`'s own
  // world-wide list, the same per-community framing every sibling
  // demographic statistic in this block already uses.
  {
    key: 'returning_military_members', category: 'demographic', unit: 'count', scope: 'community',
    compute: (ctx) => {
      const returning = new Set(bunkerPrep.returningMembersOf(ctx.worldState));
      return ctx.residents.filter((n) => returning.has(n.id)).length;
    },
  },
  // **Task #186: "animal companions... for defense/companionship."**
  // The real share of this community's own residents who currently
  // hold a real equipped companion animal (`companions.hasCompanion`)
  // — never, and companions.js's own §9-style discipline rather than a
  // raw count, so this reads the same whether a community has ten
  // residents or ten thousand.
  {
    key: 'companion_animal_ownership_rate', category: 'demographic', unit: 'share', scope: 'community',
    compute: (ctx) => {
      if (ctx.residents.length === 0) return null;
      const owners = ctx.residents.filter((n) => companions.hasCompanion(ctx.worldState, n.id)).length;
      return owners / ctx.residents.length;
    },
  },

  // ---- economics -----------------------------------------------------
  {
    key: 'poverty_rate', category: 'economics', unit: 'share', scope: 'community',
    compute: (ctx) => areaStats.statsFor(ctx.worldState, ctx.communityId, {
      tick: ctx.tick, line: ctx.line,
    }).povertyRate,
  },
  {
    key: 'employment_rate', category: 'economics', unit: 'share', scope: 'community',
    compute: (ctx) => areaStats.statsFor(ctx.worldState, ctx.communityId, {
      tick: ctx.tick, line: ctx.line,
    }).employmentRate,
  },
  {
    key: 'median_net_worth', category: 'economics', unit: 'currency', scope: 'community',
    compute: (ctx) => median(ctx.residents
      .map((n) => economy.getNetWorth(ctx.worldState, n.id))
      .filter((w) => Number.isFinite(w))),
  },
  {
    // **What an area is good at**, which §9 asks for nowhere and is the
    // most useful single thing to know about a population you are about
    // to take, trade with or recruit from. The modal gift: the skill
    // more residents are born for than any other.
    //
    // Null rather than a tie-break where the area is empty — an area
    // with nobody in it has no aptitude, and naming one would be the
    // unknown-is-not-zero failure in a new field.
    key: 'dominant_gift', category: 'demographic', unit: 'tier', scope: 'community',
    compute: (ctx) => {
      const counts = new Map();
      for (const npc of ctx.residents) {
        const gift = gifts.giftOf(ctx.worldState, npc.id);
        if (!gift) continue;
        counts.set(gift.skill, (counts.get(gift.skill) ?? 0) + 1);
      }
      if (counts.size === 0) return null;
      // Ties broken by name so a world reads the same way twice (§88).
      return [...counts.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
    },
  },
  {
    // How far the average resident has got with what they were given.
    // Distinct from `dominant_gift`: one says what an area is for, this
    // says whether it has made anything of it.
    key: 'median_mastery', category: 'demographic', unit: 'share', scope: 'community',
    compute: (ctx) => {
      const values = ctx.residents
        .map((n) => gifts.giftOf(ctx.worldState, n.id))
        .filter((g) => g && g.mastery !== null)
        .map((g) => g.mastery)
        .sort((a, b) => a - b);
      return values.length === 0 ? null : values[Math.floor(values.length / 2)];
    },
  },
  {
    key: 'median_wage', category: 'economics', unit: 'currency', scope: 'community',
    compute: (ctx) => median((ctx.worldState.employmentRecords || [])
      .filter((r) => r.status === 'active' && ctx.ids.has(r.entity_id))
      .map((r) => Number(r.wage))
      .filter((w) => Number.isFinite(w))),
  },
  {
    key: 'landmark_count', category: 'housing', unit: 'count', scope: 'community',
    // **`properties.type` enumerates ten kinds and worldgen made two**,
    // so no world this engine built ever contained a monument, a
    // historic site or a government building. This counts what THE
    // KEY's twenty-three hero-tier categories and the retail list's ten
    // actually put in an area.
    compute: (ctx) => propertiesIn(ctx).filter((p) => p.landmark_category).length,
  },
  {
    key: 'mean_historical_significance', category: 'housing', unit: 'index', scope: 'community',
    // What the places here are worth remembering, on
    // `historical_records.significance`'s own 0-100. Null where nothing
    // has a history, which is different from everything here being
    // forgettable — `history_ref` was hard-coded null on every property
    // in every world until `landmarks.designate` existed, so a restored
    // world from before it answers null and says so.
    compute: (ctx) => {
      const scores = propertiesIn(ctx)
        .map((p) => landmarks.significanceOf(ctx.worldState, p.id))
        .filter((s) => s !== null && s > 0);
      if (scores.length === 0) return null;
      return round(scores.reduce((a, b) => a + b, 0) / scores.length, 2);
    },
  },
  {
    key: 'mean_bedrooms', category: 'housing', unit: 'count', scope: 'community',
    // How big the homes are. `units` is how many dwellings a building
    // holds and was 1 on every residential property ever generated;
    // bedrooms is how many rooms one dwelling has and had no column at
    // all. Homes only — a monument has no bedrooms, and averaging its
    // null in as a zero is the `Number(null)` corollary.
    compute: (ctx) => {
      const counts = propertiesIn(ctx)
        .filter((p) => p.bedrooms !== null && p.bedrooms !== undefined)
        .map((p) => Number(p.bedrooms))
        .filter((n) => Number.isFinite(n));
      if (counts.length === 0) return null;
      return round(counts.reduce((a, b) => a + b, 0) / counts.length, 2);
    },
  },
  // -- salvage: what an area is made of, and what anybody has made ------
  //
  // Three statistics rather than one, because they answer three
  // different questions a player would actually ask about a
  // neighbourhood, and because a single "salvage index" would hide
  // exactly the case that matters: an area rich in materials where
  // nobody has ever made anything.
  {
    key: 'salvageable_stock', category: 'territory', unit: 'share', scope: 'community',
    // **What share of this area's buildings can be stripped.** Empty, no
    // organization working out of them, and not already taken down to
    // nothing — `salvage.stripProperty`'s own three refusals, asked of a
    // whole neighbourhood. This is a material supply and a warning in
    // the same number: a street of empty houses is where glass, timber
    // and cloth come from, and it is also a street nobody lives on.
    compute: (ctx) => {
      const here = propertiesIn(ctx);
      if (here.length === 0) return null;
      const open = here.filter((p) => (
        (!Array.isArray(p.occupants) || p.occupants.length === 0)
        && (p.operating_organization_id === null || p.operating_organization_id === undefined)
        && Number(p.condition ?? 0) > 0
      )).length;
      return round(open / here.length, 4);
    },
  },
  {
    key: 'unsearched_finds', category: 'territory', unit: 'count', scope: 'community',
    // **What is still inside this area's landmarks.** The other half of
    // `salvageable_stock`: that counts buildings worth taking apart,
    // this counts what is worth carrying out of the ones worth keeping.
    // A neighbourhood with a library and a hospital in it is richer in
    // a way no property value expresses, and until `discovery.js` the
    // 33 pools those two documents specify were prose read by nothing.
    //
    // Null where the area has no landmarks, which is different from an
    // area whose landmarks have been picked clean — the first has no
    // answer, the second answers zero.
    compute: (ctx) => {
      const marks = propertiesIn(ctx).filter((p) => p.landmark_category);
      if (marks.length === 0) return null;
      return marks.reduce((total, p) => total + (discovery.remainingAt(ctx.worldState, p.id) ?? 0), 0);
    },
  },
  {
    key: 'materials_held', category: 'economics', unit: 'count', scope: 'community',
    // Materials in the hands of the people who live here, per person.
    // **Zero is a real and expected answer**, not a gap: nobody is born
    // holding scrap, and worldgen deliberately hands out none — every
    // unit of this had to be taken out of something. So this rises only
    // where salvage is actually being done, which makes it the honest
    // reader for whether the system is reached rather than merely built.
    compute: (ctx) => {
      if (ctx.residents.length === 0) return null;
      let total = 0;
      for (const npc of ctx.residents) {
        for (const holding of inventory.holdingsOf(ctx.worldState, npc.id)) {
          if (!salvage.MATERIALS[holding.item_name]) continue;
          total += Number(holding.quantity) || 0;
        }
      }
      return round(total / ctx.residents.length, 3);
    },
  },
  {
    key: 'things_made', category: 'economics', unit: 'count', scope: 'community',
    // How many made things are in this area's hands — blades, tools,
    // furniture, bandages. A product cannot be generated, inherited or
    // bought into existence: `salvage.make` is the only writer, so a
    // non-zero here is proof somebody in this neighbourhood took
    // something apart and built something out of it.
    compute: (ctx) => {
      let total = 0;
      for (const npc of ctx.residents) {
        for (const holding of inventory.holdingsOf(ctx.worldState, npc.id)) {
          if (!salvage.PRODUCTS[holding.item_name]) continue;
          total += Number(holding.quantity) || 0;
        }
      }
      return total;
    },
  },
  {
    key: 'maintenance_shortfall', category: 'territory', unit: 'share', scope: 'community',
    // **What share of this area's buildings have fewer people than they
    // need.** The maintain key's whole point: a neglected place decays
    // faster AND its takeover requirement has fallen with its headcount,
    // so it is cheap to seize and expensive to keep. Before
    // `control.maintenanceFor`, `property.upkeepFor` was two flat
    // constants and a cathedral was as easy to keep up as a shed.
    compute: (ctx) => {
      const here = propertiesIn(ctx);
      if (here.length === 0) return null;
      const short = here.filter((p) => {
        const upkeep = control.upkeepOf(ctx.worldState, {
          scale: 'property', locationId: p.id, tick: ctx.tick,
        });
        return upkeep !== null && upkeep.neglected;
      }).length;
      return round(short / here.length, 4);
    },
  },
  {
    key: 'control_key_force', category: 'territory', unit: 'count', scope: 'community',
    // **What it would take to hold this block**, per
    // `COMPOSITION_REQUIREMENTS_TRIBE_COHESION.md`'s Control Key.
    // `control.compositionFor` scales the document's own 5:10:1 ratio
    // by how many people are holding the place now, so this is a count
    // of people and is reported rather than compared — a bigger
    // neighbourhood needing more people is not a finding.
    //
    // Cheap on purpose: one composition, not the full
    // `viableTargetsFor` sweep, which is quadratic in tribes × targets
    // and has no business inside a per-area profile.
    compute: (ctx) => {
      const composition = control.compositionFor(ctx.worldState, {
        scale: 'community', locationId: ctx.communityId, tick: ctx.tick,
      });
      return composition === null ? null : composition.total;
    },
  },
  {
    key: 'titled_employment', category: 'economics', unit: 'share', scope: 'community',
    // **The measurement that would have caught an empty column.**
    // `employment_records.position` was accepted by `hireEntity`, named
    // in its signature, migrated and restored — and written by nothing,
    // so every job in every world this engine ran was untitled and no
    // statistic anywhere said so. This is that statistic. It stays in
    // the catalogue after the fix rather than being retired, because a
    // restored world from before `occupations.js` answers it honestly
    // at 0 and a caller can tell the two apart.
    compute: (ctx) => {
      const held = (ctx.worldState.employmentRecords || [])
        .filter((r) => r.status === 'active' && ctx.ids.has(r.entity_id));
      if (held.length === 0) return null;
      const titled = held.filter((r) => occupations.definitionOf(r.position ?? '')).length;
      return round(titled / held.length, 2);
    },
  },
  {
    key: 'occupation_variety', category: 'economics', unit: 'count', scope: 'community',
    // How many distinct trades an area contains. A count, not a share:
    // §25's taxonomy has 34 positions and most of them require an
    // employer type a recovering settlement does not have, so a share
    // of the whole taxonomy would read as a failure rather than as a
    // description. It is also what the takeover key reads — a
    // composition requirement is met by variety, not by headcount.
    compute: (ctx) => {
      const names = new Set();
      for (const record of ctx.worldState.employmentRecords || []) {
        if (record.status !== 'active' || !ctx.ids.has(record.entity_id)) continue;
        if (occupations.definitionOf(record.position ?? '')) names.add(record.position);
      }
      return names.size;
    },
  },
  {
    key: 'knowledge_sources', category: 'community', unit: 'count', scope: 'community',
    // **§24 KNOWLEDGE RECOVERY's own list of ten**, and how many of
    // them anybody here can actually reach. A count rather than a
    // share, for `media_channels`' reason: the ten are not
    // interchangeable and a settlement with a library is not "40% as
    // learned" as one with all ten.
    //
    // Measured across the residents rather than per person, because
    // "experienced NPCs" and the places are shared and the holdings
    // are not — what an area can reach is the union.
    compute: (ctx) => {
      if (ctx.population === 0) return null;
      const found = new Set();
      for (const npc of ctx.residents) {
        for (const source of knowledge.sourcesFor(ctx.worldState, npc.id, { tick: ctx.tick })) {
          found.add(source.source);
        }
      }
      return found.size;
    },
  },
  {
    key: 'self_taught_share', category: 'demographic', unit: 'share', scope: 'community',
    // Who has taught themselves anything at all. Before
    // `server/knowledge.js`, `statecraft.runSchooling` was the only
    // writer of `npcs.education` and it refuses anybody outside 5-30 or
    // in a city whose schools are unfunded — so an adult in a collapsed
    // settlement could never learn anything again for the rest of their
    // life, however many books were lying around.
    compute: (ctx) => {
      if (ctx.population === 0) return null;
      const taught = ctx.residents.filter((n) => knowledge.sessionsOf(n) > 0).length;
      return round(taught / ctx.population, 4);
    },
  },
  {
    key: 'knowledge_stock', category: 'economics', unit: 'count', scope: 'city',
    // **Declared, and the measurement that killed it is in
    // `knowledge.js`'s header.** §28 lists `knowledge` among thirteen
    // resource types and `economy.generateResource` would make one
    // happily — but `advanceResourceTick` computes
    // `supply + production - consumption`, and knowledge is not
    // consumed by being used. A `consumption_rate` for it would be a
    // number with no referent, and `refreshDemand` would then drift
    // demand toward a population times that number. The countable
    // thing is `knowledge_sources` above, which is what this entry
    // points at.
    unavailable: 'knowledge is a §28 resource type with no consumption: a resource row needs '
      + 'a consumption_rate and using knowledge does not use it up. knowledge_sources counts '
      + 'what an area can reach instead. Closing this needs a resource whose stock changes by '
      + 'discovery and loss rather than by production and consumption.',
  },
  {
    key: 'mean_knowledge_tier', category: 'demographic', unit: 'tier', scope: 'community',
    // Where this area's work sits on §25's seven knowledge tiers. Null
    // rather than zero when nobody holds a titled job, because an area
    // with no work is not an area doing Tier 0 work — §25 has no Tier 0,
    // and `Number(null)` is exactly the corollary in CLAUDE.md.
    compute: (ctx) => {
      const tiers = (ctx.worldState.employmentRecords || [])
        .filter((r) => r.status === 'active' && ctx.ids.has(r.entity_id))
        .map((r) => occupations.tierOf(r.position ?? ''))
        .filter((t) => t !== null);
      if (tiers.length === 0) return null;
      return round(tiers.reduce((sum, t) => sum + t, 0) / tiers.length, 2);
    },
  },
  {
    key: 'home_ownership_rate', category: 'economics', unit: 'share', scope: 'community',
    compute: (ctx) => {
      if (ctx.population === 0) return null;
      let owners = 0;
      for (const npc of ctx.residents) {
        if (npc.home_property_id === null || npc.home_property_id === undefined) continue;
        const owner = property.getCurrentOwner(ctx.worldState, npc.home_property_id);
        if (owner && owner.owner_entity_id === npc.id) owners += 1;
      }
      return share(owners, ctx.population);
    },
  },
  {
    key: 'business_density_per_1k', category: 'economics', unit: 'rate_per_1k', scope: 'community',
    compute: (ctx) => per1k(
      membership.organizationPresence(ctx.worldState, ctx.communityId)
        .filter((o) => o.type === 'business' || o.type === 'corporation').length,
      ctx.population,
    ),
  },
  {
    key: 'informal_economy_share', category: 'economics', unit: 'share', scope: 'community',
    unavailable: 'every movement of value is recorded the same way — payroll, production and '
      + 'barter.exchange all write individual_finances or organizations. Nothing is off the '
      + 'books, because there are no books to be off: an informal economy needs a formal one '
      + 'to be outside of, and a way to transact without being recorded. Not the same question '
      + 'as `countryPacks.js`\'s `informalEconomyPctGDP` on France — that is a real-world, '
      + 'country-level reference figure reported on the region, not a statistic this engine\'s '
      + 'own simulated economy computes.',
  },
  {
    key: 'resource_stock', category: 'economics', unit: 'count', scope: 'city',
    // **Declared, with the measurement, and it is a design decision
    // rather than an omission.**
    //
    // `resources` offers two models of the same thing. This engine uses
    // LEVELS — a `supply` and a `demand` whose ratio `getScarcity`
    // returns — and the schema also offers a STOCK (`quantity`) with
    // flows into and out of it (`production_rate`,
    // `consumption_rate`). Running both would give every reading two
    // disagreeing answers, which is the mistake standing rule 3 exists
    // to prevent.
    //
    // Measured: `production_rate` and `consumption_rate` were 0 on
    // every resource in every world, so `advanceResourceTick` computed
    // `max(0, 0 + 0 - 0)` on every tick and `quantity` was 0 everywhere
    // — the Resource phase, one of the locked eleven, did nothing at
    // all. `consumption_rate` is live now, read as units per person per
    // tick so `demand` tracks the population that wants the thing
    // (economy.js#refreshDemand), which was the missing link: scarcity
    // returned the same number for 400 ticks straight.
    //
    // What would close THIS: deciding that supply is drawn from the
    // stock, so production and consumption become the only writers of
    // both. That changes what a drought does to a world, and the
    // drought cascade is this project's stated Definition of Done —
    // a decision with a test in front of it, not a defect with one
    // right answer.
    unavailable: 'resources.quantity is 0 in every world and read by nothing but the migration. '
      + 'The engine models a resource as supply/demand LEVELS; the stock-and-flow columns are '
      + 'the schema\'s second model of the same thing, and running both would give scarcity '
      + 'two disagreeing answers. Closing it means supply being drawn from the stock, which '
      + 'changes the drought cascade that is the Definition of Done.',
  },

  // ---- housing -------------------------------------------------------
  {
    key: 'housing_condition', category: 'housing', unit: 'index', scope: 'community',
    compute: (ctx) => round(mean(propertiesIn(ctx)
      .map((p) => Number(p.condition))
      .filter((c) => Number.isFinite(c))), 2),
  },
  {
    key: 'mean_property_value', category: 'housing', unit: 'currency', scope: 'community',
    compute: (ctx) => round(mean(propertiesIn(ctx)
      .map((p) => property.currentValue(p))
      .filter((v) => Number.isFinite(v))), 2),
  },
  {
    key: 'vacancy_rate', category: 'housing', unit: 'share', scope: 'community',
    compute: (ctx) => {
      // A standing home nobody lives in. `properties.lifecycle_stage`
      // has no 'abandoned' value, so vacancy is read from occupancy —
      // a residential property in `operation` that no living resident
      // calls home. `!p.landmark_category` excludes the real
      // `apartment-complex` hero category — also `type: 'residential'`
      // — which this engine's ordinary home-assignment mechanism never
      // populates, so counting it here would read every one as
      // permanently vacant regardless of whether it is.
      const standing = propertiesIn(ctx).filter(
        (p) => p.lifecycle_stage === 'operation' && p.type === 'residential' && !p.landmark_category,
      );
      if (standing.length === 0) return null;
      const lived = new Set(ctx.worldState.npcs
        .map((n) => n.home_property_id)
        .filter((id) => id !== null && id !== undefined));
      return share(standing.filter((p) => !lived.has(p.id)).length, standing.length);
    },
  },
  {
    key: 'residential_share', category: 'housing', unit: 'share', scope: 'community',
    compute: (ctx) => {
      const all = propertiesIn(ctx);
      return share(all.filter((p) => p.type === 'residential').length, all.length);
    },
  },
  {
    key: 'mean_land_size', category: 'housing', unit: 'count', scope: 'community',
    compute: (ctx) => round(mean(propertiesIn(ctx)
      .map((p) => Number(p.land_size))
      .filter((s) => Number.isFinite(s))), 2),
  },

  // ---- crime ---------------------------------------------------------
  // Not the same question as `countryPacks.js`'s `crime` field on
  // France -- that is a real-world, country-level SSMSI reference
  // figure reported on the region; everything below is this engine's
  // own simulated per-community crime, generated by `crime.js`.
  {
    key: 'crime_rate_per_1k', category: 'crime', unit: 'rate_per_1k', scope: 'community',
    compute: (ctx) => crime.ratePer1k(ctx.worldState, ctx.communityId),
  },
  // One entry per category, generated from crime.js's own list so the
  // two can never disagree about what the categories are.
  ...crime.CRIME_CATEGORIES.map((category) => ({
    key: `${category}_crime_per_1k`,
    category: 'crime',
    unit: 'rate_per_1k',
    scope: 'community',
    compute: (ctx) => per1k(
      crime.countsByCategory(ctx.worldState, ctx.communityId)[category],
      ctx.population,
    ),
    // A category nothing generates still reports a real 0 — no
    // incidents of it were recorded — and the note says why that 0
    // cannot be read as a measurement.
    caveat: crime.CATEGORIES[category].generated
      ? undefined
      : `nothing in the engine generates this category: ${crime.CATEGORIES[category].substrate}`,
  })),

  {
    key: 'incarceration_rate', category: 'crime', unit: 'share', scope: 'community',
    // **The share of an area's own residents who are inside.** §7's
    // Prison system was `absent` and `npcs.status = 'imprisoned'`
    // appeared nowhere in the schema or under server/ — so a settlement
    // could name the person who committed a crime, clear the case, and
    // nothing whatever happened to them. server/justice.js.
    compute: (ctx) => justice.incarcerationRate(ctx.worldState, ctx.communityId),
  },
  {
    key: 'conviction_rate', category: 'crime', unit: 'share', scope: 'community',
    // Of the cases an area has brought, the share that ended in one.
    // Null where it has brought none, which is a different fact from an
    // area that tried and convicted nobody.
    compute: (ctx) => justice.convictionRate(ctx.worldState, ctx.communityId),
  },
  {
    key: 'unlegislated_crime_share', category: 'crime', unit: 'share', scope: 'community',
    // **The reading that makes `laws` load-bearing.** Until
    // server/justice.js, no code anywhere read that table when deciding
    // anything — a government could legislate into a void. A case is
    // dismissed when the city has no active law of the matching
    // category, so a settlement that never legislated against theft
    // lets every thief walk, and this number says so.
    compute: (ctx) => justice.unlegislatedShare(ctx.worldState, ctx.communityId),
  },
  {
    key: 'police_station_distance_m', category: 'surveillance', unit: 'count', scope: 'community',
    // **§9's GEOGRAPHIC DATA block asks for this by name** — "police
    // station distance" — along with hospital distance, highway
    // distance and water proximity, and the engine answered none of
    // them because nothing anywhere had a position. `server/geo.js` is
    // the format, the resolver and haversine metres;
    // `dev-docs/LAND_AND_MAP_DATA.md` §7 step 1 called writing it "the
    // single most important thing to fix before importing anything".
    //
    // `count` rather than a comparable unit, deliberately: metres
    // compare fine between two areas, but this reads a SYNTHETIC
    // position in every generated world and z-scoring a made-up
    // geography across areas would dress it as a finding.
    caveat: 'measured from a synthetic position — `geo_source` on every row says so, and a '
      + 'real import replaces both the reference and the coordinates',
    compute: (ctx) => {
      const nearest = geo.nearestInfrastructure(ctx.worldState, ctx.communityId, 'public_safety');
      return nearest === null ? null : nearest.metres;
    },
  },
  {
    key: 'hospital_distance_m', category: 'surveillance', unit: 'count', scope: 'community',
    // The other distance §9 names. Same synthetic caveat.
    caveat: 'measured from a synthetic position — see police_station_distance_m',
    compute: (ctx) => {
      const nearest = geo.nearestInfrastructure(ctx.worldState, ctx.communityId, 'hospitals');
      return nearest === null ? null : nearest.metres;
    },
  },
  {
    key: 'state_authority', category: 'crime', unit: 'share', scope: 'community',
    // **How far government rule actually reaches here, 0..1.** Law was
    // a city-wide absolute in this engine until 17 Sep 2026: a city with
    // a property statute convicted every thief in every block. The
    // owner's model is a scale of trust that holds in some places and
    // fails in others, and `server/authority.js` computes it from four
    // measured readings — residents' trust in their police, how much
    // policing reaches them, the grip of whatever faction holds the
    // ground, and the government's standing.
    //
    // Null where none of the four can be measured, because a place the
    // engine knows nothing about is unobserved rather than ungoverned.
    compute: (ctx) => authority.writOf(ctx.worldState, ctx.communityId).writ,
  },
  {
    key: 'control_government', category: 'crime', unit: 'share', scope: 'community',
    // **Task #215.** `state_authority` above blends four real terms
    // into one scalar on purpose; these six expose three of them named
    // and separate, for both sides. CONTROL is physical possession of
    // the ground — `authority.controlOf`'s government half is the same
    // territorial complement `gripTerm` already folds into the writ.
    compute: (ctx) => authority.controlOf(ctx.worldState, ctx.communityId).government,
  },
  {
    key: 'control_faction', category: 'crime', unit: 'share', scope: 'community',
    // The other half of the same real reading — whoever actually holds
    // the ground, not the state's complement of it. Null where no
    // faction holds any real territory here.
    compute: (ctx) => authority.controlOf(ctx.worldState, ctx.communityId).faction,
  },
  {
    key: 'authority_government', category: 'crime', unit: 'share', scope: 'community',
    // AUTHORITY is capacity to make compliance happen, independent of
    // who holds the ground — trust in the police and policing that
    // actually reaches, averaged. A faction holding every block here
    // does not change how much the state's own police are trusted.
    compute: (ctx) => authority.authorityOf(ctx.worldState, ctx.communityId).government,
  },
  {
    key: 'authority_faction', category: 'crime', unit: 'share', scope: 'community',
    // The faction's own coercive capacity — the same organization.power
    // trait `gripTerm`/`holderOf` already read, reported on its own.
    compute: (ctx) => authority.authorityOf(ctx.worldState, ctx.communityId).faction,
  },
  {
    key: 'legitimacy_government', category: 'crime', unit: 'share', scope: 'community',
    // LEGITIMACY is the normative belief this holder's rule is right,
    // not just effective — real public opinion for the state.
    compute: (ctx) => authority.legitimacyOf(ctx.worldState, ctx.communityId).government,
  },
  {
    key: 'legitimacy_faction', category: 'crime', unit: 'share', scope: 'community',
    // A faction has no polling and no election; its real equivalent is
    // residents' own `keys.feelingToward` it, built from their actual
    // memories. Null where nobody here has ever formed one — unmeasured,
    // never a zero standing in for an opinion nobody holds.
    compute: (ctx) => authority.legitimacyOf(ctx.worldState, ctx.communityId).faction,
  },
  {
    key: 'state_declined_share', category: 'crime', unit: 'share', scope: 'community',
    // Of everything that reached a decision here, the share the state
    // declined to prosecute — because it does not reach, or because the
    // offence was beneath what a contested area answers.
    compute: (ctx) => justice.stateDeclinedShare(ctx.worldState, ctx.communityId),
  },
  {
    key: 'group_answered_share', category: 'crime', unit: 'share', scope: 'community',
    // Of what the state declined, the share somebody else answered
    // anyway — restitution, expulsion or a feud, from whichever faction
    // holds the ground. Null where the state declined nothing, which is
    // a different fact from a place where nobody stepped in.
    compute: (ctx) => justice.groupAnsweredShare(ctx.worldState, ctx.communityId),
  },
  {
    key: 'clearance_rate', category: 'crime', unit: 'share', scope: 'community',
    // **Over INVESTIGATED cases, not over all of them.** A case
    // committed yesterday has not been solved and has not been failed;
    // counting it as unsolved would make an area's clearance rate a
    // function of how recently somebody looked.
    compute: (ctx) => policing.clearanceRate(ctx.worldState, ctx.communityId),
  },
  {
    key: 'open_cases_per_1k', category: 'crime', unit: 'rate_per_1k', scope: 'community',
    compute: (ctx) => per1k(
      policing.caseload(ctx.worldState, ctx.communityId).open, ctx.population,
    ),
  },
  // **Task #183's own real aversion norm.** The real share of this
  // community's own current population lost to every real
  // mass-casualty event it has ever had — see `massCasualty
  // .aversionFor`'s own header for why this is relative to real
  // population rather than an invented absolute. 0 for the
  // overwhelming majority of communities, which have had none.
  {
    key: 'mass_casualty_aversion', category: 'crime', unit: 'share', scope: 'community',
    compute: (ctx) => massCasualty.aversionFor(ctx.worldState, ctx.communityId),
  },

  // ---- organization --------------------------------------------------
  {
    key: 'organizations_present', category: 'organization', unit: 'count', scope: 'community',
    compute: (ctx) => membership.organizationPresence(ctx.worldState, ctx.communityId).length,
  },
  {
    key: 'gang_membership_rate', category: 'organization', unit: 'share', scope: 'community',
    compute: (ctx) => membership.gangMembershipRate(ctx.worldState, ctx.communityId),
  },
  {
    key: 'max_organization_influence', category: 'organization', unit: 'index', scope: 'community',
    compute: (ctx) => {
      const values = membership.organizationPresence(ctx.worldState, ctx.communityId)
        .map((o) => Number(o.influence))
        .filter((v) => Number.isFinite(v));
      return values.length === 0 ? null : Math.max(...values);
    },
  },
  // "These things should be put into our statistics as organizations,
  // gangs, tribes, families grow" — the real, all-time count of
  // `recruitment.js`'s own chaos-driven recruitment events for this
  // community, computed from that file's real log (standing rule 3),
  // never a second stored counter. Covers the one real group shape
  // this engine actually lets a stranger JOIN after the fact — see
  // `recruitment.js`'s own header for why tribes and families are the
  // next entry, not this one.
  {
    key: 'chaos_recruitment_events', category: 'organization', unit: 'count', scope: 'community',
    compute: (ctx) => recruitment.recruitmentEventsFor(ctx.worldState, ctx.communityId).length,
  },
  // No longer `unavailable` — `recruitment.js`'s own "Families/tribes"
  // section closes the real, narrower version of this: kinship
  // absorbing an already-orphaned child (a real birth record, both
  // real parents no longer living) into a different real family under
  // local danger, picked by that family's own real `unity`. A
  // stranger-joins-as-a-peer mechanism, the thing this key's own
  // comment used to decline building, still does not exist — see
  // `recruitment.js`'s own header for exactly where that line sits.
  {
    key: 'tribe_family_recruitment_growth', category: 'organization', unit: 'count', scope: 'community',
    compute: (ctx) => recruitment.familyAbsorptionEventsFor(ctx.worldState, ctx.communityId).length,
  },

  // ---- territory -----------------------------------------------------
  {
    key: 'blocks_held', category: 'territory', unit: 'count', scope: 'community',
    compute: (ctx) => (ctx.worldState.territoryBlocks || [])
      .filter((b) => b.community_id === ctx.communityId).length,
  },
  {
    key: 'contested_block_share', category: 'territory', unit: 'share', scope: 'community',
    compute: (ctx) => {
      const blocks = (ctx.worldState.territoryBlocks || [])
        .filter((b) => b.community_id === ctx.communityId);
      return share(blocks.filter((b) => b.status === 'contested').length, blocks.length);
    },
  },
  {
    key: 'factions_holding_territory', category: 'territory', unit: 'count', scope: 'community',
    compute: (ctx) => new Set((ctx.worldState.territoryBlocks || [])
      .filter((b) => b.community_id === ctx.communityId)
      .map((b) => b.faction_id)).size,
  },

  // ---- surveillance --------------------------------------------------
  {
    key: 'camera_coverage', category: 'surveillance', unit: 'share', scope: 'community',
    unavailable: 'no camera, sensor or observation device exists anywhere in the schema.',
  },
  {
    key: 'patrol_frequency', category: 'surveillance', unit: 'rate_per_1k', scope: 'community',
    // **This was the reason the whole SURVEILLANCE block read zero.**
    // The declared gap said "the policing half of runSecurityPhase does
    // nothing", and server/policing.js is that half. Read from the
    // public_safety capacity that actually does the investigating,
    // rather than from a second number that could disagree with it.
    compute: (ctx) => policing.patrolsPer1k(ctx.worldState, ctx.communityId),
  },
  {
    key: 'street_lighting', category: 'surveillance', unit: 'index', scope: 'community',
    unavailable: '`infrastructure.type` enumerates ten kinds and lighting is not one. The '
      + 'nearest is `electricity`, which is supply rather than street-level coverage.',
  },
  {
    key: 'private_security_presence', category: 'surveillance', unit: 'share', scope: 'community',
    unavailable: 'organizations have a `security` NUMERIC trait, which is an organization\'s '
      + 'own defensive capacity, not a service it sells into an area. Nothing sells one.',
  },

  // ---- community facilities ------------------------------------------
  // **These three were declared unavailable and are now computed.**
  // The reason was the same for each — `infrastructure` is a
  // schema-only table with no WorldState array, so nothing ever
  // created a row, summing an empty list gave 0 capacity, and every
  // area in every world reported "no schools" as a measurement.
  // `server/infrastructure.js` is the array and the generator.
  //
  // `capacityOf` returns null rather than 0 both when nothing of a
  // type exists and when it exists with no stated capacity, which is
  // the distinction the original defect collapsed.
  {
    key: 'school_capacity_per_1k', category: 'community', unit: 'rate_per_1k', scope: 'city',
    compute: (ctx) => {
      if (ctx.cityId === null) return null;
      const capacity = infrastructure.capacityOf(ctx.worldState, ctx.cityId, 'schools');
      return capacity === null ? null : per1k(capacity, ctx.population);
    },
  },
  {
    key: 'hospital_capacity_per_1k', category: 'community', unit: 'rate_per_1k', scope: 'city',
    compute: (ctx) => {
      if (ctx.cityId === null) return null;
      const capacity = infrastructure.capacityOf(ctx.worldState, ctx.cityId, 'hospitals');
      return capacity === null ? null : per1k(capacity, ctx.population);
    },
  },
  {
    key: 'public_safety_capacity_per_1k', category: 'community', unit: 'rate_per_1k', scope: 'city',
    compute: (ctx) => {
      if (ctx.cityId === null) return null;
      const capacity = infrastructure.capacityOf(ctx.worldState, ctx.cityId, 'public_safety');
      return capacity === null ? null : per1k(capacity, ctx.population);
    },
  },
  // Task #214 -- a real capacity RATING, distinct from the three raw
  // per-1k counts immediately above. "Does the infrastructure exist"
  // (what `_capacity_per_1k` already reports) is a different claim
  // from "is there enough of it, in real condition, for who actually
  // lives here" -- the condition-weighted, 0..1 reading
  // `policing.js#policingCapacity` already computes for clearance, now
  // reported as its own statistic for the first time, plus the
  // identical formula read for `hospitals`
  // (`capacityRatings.medicalCapacityOf`). Null -- never zero -- with
  // no real infrastructure of that type at all, the same distinction
  // `_capacity_per_1k` already holds.
  {
    key: 'law_enforcement_capacity_rating', category: 'community', unit: 'share', scope: 'city',
    compute: (ctx) => (ctx.cityId === null
      ? null
      : policing.policingCapacity(ctx.worldState, ctx.cityId, ctx.population)),
  },
  {
    key: 'medical_capacity_rating', category: 'community', unit: 'share', scope: 'city',
    compute: (ctx) => (ctx.cityId === null
      ? null
      : capacityRatings.medicalCapacityOf(ctx.worldState, ctx.cityId)),
  },
  // Task #214's own coroner half -- no real occupation or
  // infrastructure type for death investigation exists anywhere in
  // this schema, so `coronerCapacityOf` generalizes across the two
  // real U.S. models (an elected coroner under law enforcement, or an
  // appointed medical examiner under health) rather than inventing a
  // third. See `capacityRatings.js`'s own header for the full
  // reasoning. Report-only, same posture `political_lean` already
  // holds -- no consumer in this engine reads death-investigation
  // reliability yet.
  {
    key: 'coroner_capacity_rating', category: 'community', unit: 'share', scope: 'city',
    compute: (ctx) => (ctx.cityId === null
      ? null
      : capacityRatings.coronerCapacityOf(ctx.worldState, ctx.cityId)),
  },
  {
    key: 'infrastructure_condition', category: 'community', unit: 'index', scope: 'city',
    compute: (ctx) => (ctx.cityId === null
      ? null
      : infrastructure.cityCondition(ctx.worldState, ctx.cityId)),
  },
  {
    key: 'political_lean', category: 'community', unit: 'share', scope: 'city',
    // **A real county's two-party Democratic vote share, reported —
    // deliberately the only kind of reading this statistic gets.**
    // `politicalPacks.js`'s own header explains why this is not wired
    // to any behavioral mechanism: there is no existing invented
    // political-lean constant to replace, and inventing a causal link
    // from a real vote share to crime, policing or law-strictness
    // would be fabricating a political claim rather than closing a
    // gap. Null for a world built with no political pack, same as
    // `terrain_and_water` is null with no terrain reader — a
    // genuinely absent fact, not an invented default.
    compute: (ctx) => {
      if (ctx.cityId === null) return null;
      const city = (ctx.worldState.cities || []).find((c) => c.id === ctx.cityId);
      const value = Number(city?.politicalLean);
      return Number.isFinite(value) ? value : null;
    },
  },
  {
    key: 'utilities_down', category: 'community', unit: 'count', scope: 'city',
    // **`failureRisk` was computed, crossed and read by nothing.** A
    // grid at risk 0.95 behaved exactly like one at 0.05 — §7's Energy
    // and Waste were both `slot`, which that file defines as "storage
    // exists and nothing reads it". Systems fail now, and what a city
    // currently has down is the reading that says so.
    compute: (ctx) => (ctx.cityId === null
      ? null
      : infrastructure.failedIn(ctx.worldState, ctx.cityId).length),
  },
  {
    key: 'distress_sales_per_1k', category: 'economics', unit: 'rate_per_1k', scope: 'community',
    // **`barter.exchange` had never executed in a generated world.** A
    // complete, conservative, tested trade — §27's barter key, local
    // scarcity, both sides' Barter Skill, the seller's Trustworthiness,
    // affordability from savings rather than net worth, the object
    // itself moving through `inventory.transfer` — with no caller
    // anywhere outside its own module. The `contest.js` shape exactly.
    //
    // `server/trade.js` is the occasion, and it invents no motive:
    // `crime.deprivationPressure` already turns being below the
    // poverty line into a theft, and somebody under that pressure who
    // owns something can sell it instead. This is how often they do.
    compute: (ctx) => per1k(
      trade.tradesIn(ctx.worldState, ctx.communityId, { tick: ctx.worldState.tick }).length,
      ctx.population,
    ),
  },
  {
    key: 'trade_volume', category: 'economics', unit: 'currency', scope: 'community',
    // Value traded per resident over the same window. `currency`
    // rather than a comparable unit, deliberately, for the reason
    // `UNITS` gives: `individual_finances` has no denomination
    // anywhere, so a value is meaningful within one world and
    // meaningless between two.
    compute: (ctx) => trade.tradeVolumeIn(
      ctx.worldState, ctx.communityId, ctx.population, { tick: ctx.worldState.tick },
    ),
  },
  {
    key: 'public_awareness', category: 'psychological', unit: 'share', scope: 'city',
    // **§7's systems 23 and 24, and the term §63's revolution mechanic
    // could never read.** `politics.broadcastGovernmentKnowledge` wrote
    // one knowledge row per NPC unconditionally, so the share of a
    // population who had heard of their own government was a constant
    // 1.0 — measured, 153 of 153 — and `assessRevolutions`, which needs
    // approval below 35 AND spread at or above 0.25, had one condition
    // that could never fail.
    //
    // `server/media.js` gives information a channel: word of mouth in a
    // collapsed settlement, a bulletin or a printed sheet once writing
    // is recovered, radio at electricity, networks at computing. A
    // government now announces from the building it operates and the
    // news travels. Measured on the same world: 0.2 at founding, still
    // 0.2 fifty ticks later, 1.0 once radio came back.
    compute: (ctx) => {
      const governments = ctx.worldState.governments || [];
      if (governments.length === 0) return null;
      const shares = governments
        .map((g) => media.awarenessOf(
          ctx.worldState, politics.topicForGovernment(g.organization_id),
        ))
        .filter((v) => v !== null);
      return shares.length === 0
        ? null
        : Math.round((shares.reduce((a, b) => a + b, 0) / shares.length) * 10000) / 10000;
    },
  },
  {
    key: 'media_channels', category: 'community', unit: 'count', scope: 'city',
    // How many of §61's channels this city can actually use. A count
    // rather than a share on purpose: the five are not interchangeable
    // and a city with radio is not "40% as informed" as one with all
    // five — `describeMedia` says which, and why the rest are shut.
    compute: (ctx) => (ctx.cityId === null
      ? null
      : media.availableChannels(ctx.worldState, ctx.cityId).length),
  },
  {
    key: 'tourism', category: 'economics', unit: 'index', scope: 'city',
    // **§7's system 36, and a CITY tier-level dimension the package
    // already named.** `VACANCY_TRAIT_DATABASE_ATTACHMENT.md`'s
    // CITY_TRAIT_FAMILIES lists `tourism` among twelve; the engine
    // built neither that sheet nor the CIVILIZATION one, so
    // thirty-three named dimensions existed only in a document.
    //
    // A STOCK, not a rollup — `statecraft.tourismAppeal` is what the
    // city currently deserves and this is what it currently has, and
    // the gap between them is the whole point. A city that cleans
    // itself up does not have visitors the same afternoon.
    //
    // Not the same question as `countryPacks.js`'s `tourism` field on
    // France (real 2025 international-visitor/receipts figures
    // reported on the region) — this is the generated city's own
    // simulated trait.
    compute: (ctx) => (ctx.cityId === null
      ? null
      : tierTraits.traitOf(
        (ctx.worldState.cities || []).find((c) => c.id === ctx.cityId), 'tourism',
      )),
  },
  {
    key: 'tourism_appeal', category: 'economics', unit: 'index', scope: 'city',
    // What the city offers a visitor right now — safety, what is
    // standing, and whether there is a culture here to come for, with
    // §49's CITY DNA as the bias. Reported beside the stock so the two
    // can be compared; a city whose appeal is far above its tourism is
    // one on the way up.
    compute: (ctx) => (ctx.cityId === null
      ? null
      : statecraft.tourismAppeal(ctx.worldState, ctx.cityId)),
  },
  {
    key: 'service_funding', category: 'community', unit: 'index', scope: 'city',
    // **§7's system 20, Government Services.** What this city's
    // hospitals, schools and stations were actually given at the last
    // budget, averaged — which is the state's means times its priority
    // times **how far its writ reaches here**. That last factor is the
    // owner's model made arithmetic: "some cities will maintain govt
    // rule but it is not a guarantee". A lawless city is not
    // under-served because a rule says so; it is under-served because
    // the number it is multiplied by is near zero.
    compute: (ctx) => {
      if (ctx.cityId === null) return null;
      const plan = statecraft.fundingFor(ctx.worldState, ctx.cityId);
      if (plan === null) return null;
      const values = Object.values(plan.funding);
      return values.length === 0
        ? null
        : Math.round(values.reduce((a, b) => a + b, 0) / values.length);
    },
  },
  {
    key: 'garrison', category: 'crime', unit: 'share', scope: 'city',
    // **§7's system 35, Military / National Guard**, as the
    // CIVILIZATION dimension `military` — 0..1, the share of a
    // faction's hold on any block here that the state's force
    // contests. Zero when the state spends nothing on soldiers, which
    // is what makes it safe to fold into `authority.gripTerm` without
    // recalibrating every world that has none.
    compute: (ctx) => (ctx.cityId === null
      ? null
      : statecraft.garrisonOf(ctx.worldState, ctx.cityId)),
  },
  {
    key: 'neighborhood_stability', category: 'community', unit: 'index', scope: 'community',
    // **§48 NEIGHBORHOOD STABILITY**, whose bands the spec gives to the
    // number — 0-30 COLLAPSING, 30-50 STRUGGLING, 50-70 STABLE, 70-85
    // THRIVING, 85-100 ELITE — and which nothing in the engine had ever
    // calculated, although §48 says in its own text that it is
    // "dynamically calculated".
    //
    // Computed, never stored: how well the area is doing and whether
    // anybody is in charge of it. `statecraft.stabilityBand` turns it
    // back into the spec's word.
    compute: (ctx) => statecraft.communityStability(ctx.worldState, ctx.communityId),
  },
  {
    key: 'infrastructure_failure_risk', category: 'community', unit: 'share', scope: 'city',
    // The worst thing standing, not the average — a city whose water
    // system is about to fail is not reassured by its roads. Same
    // reasoning `mortality.survivalScarcity` uses for essentials.
    compute: (ctx) => {
      if (ctx.cityId === null) return null;
      const risks = infrastructure.infrastructureIn(ctx.worldState, ctx.cityId)
        .map((row) => infrastructure.failureRisk(row))
        .filter((r) => r !== null);
      return risks.length === 0 ? null : Math.max(...risks);
    },
  },
  // ---- environment ---------------------------------------------------
  {
    key: 'resource_scarcity', category: 'environment', unit: 'index', scope: 'city',
    compute: (ctx) => {
      if (ctx.cityId === null) return null;
      const local = (ctx.worldState.resources || []).filter((r) => r.city_id === ctx.cityId);
      if (local.length === 0) return null;
      return round(mean(local.map((r) => economy.getScarcity(r))), 2);
    },
  },
  {
    // **`scope: 'city'`, not `'world'`.** `ctx.scarcity` now reads
    // `mortality.survivalScarcity(worldState, ctx.cityId)` — the same
    // city-scoping fix every other reader of it got — so this is no
    // longer the same number everywhere, and the old `'world'` label
    // would be describing behaviour this statistic no longer has.
    key: 'survival_scarcity', category: 'environment', unit: 'share', scope: 'city',
    compute: (ctx) => round(ctx.scarcity),
  },
  {
    // Same correction, same reason: `ctx.pressure` reads
    // `mortality.diseasePressure(worldState, ctx.cityId)`.
    key: 'disease_pressure', category: 'environment', unit: 'index', scope: 'city',
    compute: (ctx) => round(ctx.pressure, 3),
  },
  {
    key: 'active_conditions', category: 'environment', unit: 'count', scope: 'world',
    compute: (ctx) => (ctx.worldState.activeConditions || []).length,
  },
  // **A column `environment.js` has carried since the weather table was
  // built, read by zero statistics.** `environment_state.weather` and
  // `.climate` are real, per-city, and were simply never wired into
  // this catalogue — the eleventh standing rule's exact shape: a
  // mechanism that works and nothing downstream of it reads.
  {
    // `environment.harshnessIn` already existed and already answers
    // this (1 when the city's current weather is in `SEVERE`, 0
    // otherwise, null when the city has no weather yet) — wiring it in
    // rather than re-deriving it a second way.
    key: 'severe_weather', category: 'environment', unit: 'share', scope: 'city',
    compute: (ctx) => {
      if (ctx.cityId === null) return null;
      return round(environment.harshnessIn(ctx.worldState, ctx.cityId));
    },
  },
  {
    // Same shape as `linguistic_diversity`/`dominant_language_share`:
    // a distribution cannot be z-scored, so it contributes two
    // comparable scalars via the same Simpson-diversity helper, over
    // `environmentState[].climate` instead of a resident attribute.
    // World-scoped because climate is a per-CITY fact here, not a
    // per-resident one — there is no community-level breakdown to take.
    key: 'climate_diversity', category: 'environment', unit: 'share', scope: 'world',
    compute: (ctx) => {
      const states = ctx.worldState.environmentState || [];
      if (states.length === 0) return null;
      return demographics.diversityOf(demographics.distributionOf(states, (e) => e.climate));
    },
  },
  {
    key: 'dominant_climate_share', category: 'environment', unit: 'share', scope: 'world',
    compute: (ctx) => {
      const states = ctx.worldState.environmentState || [];
      if (states.length === 0) return null;
      return demographics.dominantShareOf(demographics.distributionOf(states, (e) => e.climate));
    },
  },
  {
    key: 'pollution', category: 'environment', unit: 'index', scope: 'community',
    unavailable: '`environment_state` is a schema-only table with weather, climate and '
      + 'disasters and no pollution column; `cities` has none either. Nothing emits.',
  },
  {
    key: 'terrain_and_water', category: 'environment', unit: 'share', scope: 'community',
    unavailable: '§9 asks for woods, rivers, lakes and flood zones. Re-read a second time '
      + '(17 Oct 2026) for the same reason the first re-read happened — the twenty-first '
      + 'standing rule, about a declared gap going stale in one direction because nothing '
      + 'prompts a re-check. **`regions.climate_key` is no longer written by nothing**: '
      + '`climatePacks.js` (built this pass) writes a real NOAA-derived Köppen key through '
      + '`migration.generateRegion`, so the first re-read\'s "both TEXT, both written by '
      + 'nothing" is now true only of `geography_key`. **A real hazard reader also exists '
      + 'now** — `riskPacks.js` closes the second re-read\'s point (2), and FEMA NRI weights '
      + 'reach `environment.drawWeather` directly rather than sitting on `geographyData` '
      + 'unconsumed. **Terrain itself is still the one piece with no engine-side reader at '
      + 'all** — `usgsImport.js` classifies real 3DEP elevation and writes '
      + '`locations.terrainType`, and nothing in this engine decides anything from a terrain '
      + 'fact today, so building a reader with nothing to feed would be the eleventh rule '
      + 'read backwards (see CLAUDE.md\'s thirtieth standing rule). What is genuinely left: '
      + '(1) the National Hydrography Dataset and NLCD have no importer, so rivers, lakes '
      + 'and woodland specifically are still unsourced; (2) terrain needs a design decision '
      + 'about what it should DO before it needs a reader; and (3) nothing has actually been '
      + 'imported, because every source host is blocked at this environment\'s proxy '
      + '(`world-layer/sources.realisedCoverage()` reports zero). The statistic stays '
      + 'unavailable, and what it is waiting on changed shape rather than closed.',
  },

  // ---- psychological -------------------------------------------------
  {
    key: 'mean_stress', category: 'psychological', unit: 'index', scope: 'community',
    compute: (ctx) => {
      // Only people who have actually been observed. An unobserved
      // resident counted as 0 would report a calm neighbourhood
      // because nothing has happened to anybody in it yet — the
      // unknown-is-not-a-zero rule, in the exact place it shipped
      // wrong once already.
      const levels = ctx.residents
        .map((n) => (ctx.worldState.entityState || []).find((s) => s.entity_id === n.id))
        .filter((s) => s && s.stress_level !== null && s.stress_level !== undefined)
        .map((s) => Number(s.stress_level))
        .filter((v) => Number.isFinite(v));
      return round(mean(levels), 2);
    },
  },
  {
    key: 'observed_share', category: 'psychological', unit: 'share', scope: 'community',
    compute: (ctx) => {
      // How much of the area `mean_stress` is actually speaking for.
      // A mood figure drawn from 3 of 400 residents is not wrong, it
      // is thin, and the difference is invisible unless something
      // reports it.
      const observed = ctx.residents.filter(
        (n) => (ctx.worldState.entityState || []).some((s) => s.entity_id === n.id),
      ).length;
      return share(observed, ctx.population);
    },
  },
  {
    key: 'public_safety_trust', category: 'psychological', unit: 'index', scope: 'community',
    // The declared gap said `beliefs` could carry this attitude and
    // the institution it would be about did not exist. It does now,
    // and this reads the belief rather than deriving one: a formula
    // over the clearance rate would be the clearance rate under a name
    // promising something else. Null where nothing has happened yet —
    // unknown, not neutral.
    compute: (ctx) => policing.trustIn(ctx.worldState, ctx.communityId),
  },
  {
    key: 'harmful_habit_share', category: 'psychological', unit: 'share', scope: 'community',
    // Substance use, as this engine actually models it. `habits.harmful`
    // is the schema's own flag — the architecture document's "addiction
    // = harmful habit, not a separate table" — and `behavior.js` forms
    // one out of sustained stress.
    //
    // **Psychological rather than crime**, because that is where it
    // comes from here: nothing in this engine makes a harmful habit an
    // offence, and filing it under crime would import a claim the model
    // does not make. It sits beside `mean_stress`, which is what
    // produces it.
    caveat: 'formed from sustained stress in server/behavior.js, which peaks near 55 against a '
      + 'threshold of 60 — so a settled world produces very few (4.9% measured) and this '
      + 'reading is bounded by the stress model rather than by anything about substances',
    compute: (ctx) => health.harmfulHabitShare(ctx.worldState, ctx.residents),
  },
  {
    key: 'mean_need_satisfaction', category: 'psychological', unit: 'index', scope: 'community',
    // How well this settlement is meeting what its people actually
    // want, across all fifteen needs. `server/motivation.js` built the
    // needs, the values and the goals, and nothing measured any of them
    // — the same shape the health family was in.
    compute: (ctx) => motivation.meanNeedLevel(ctx.worldState, ctx.residents.map((n) => n.id)),
  },
  {
    key: 'mean_food_security', category: 'psychological', unit: 'index', scope: 'community',
    // Singled out from the fifteen because it is the one need with a
    // resource behind it, and because it is the closest this engine can
    // honestly come to the nutrition question `body_composition`
    // declines to answer. It moves with both halves: the city's food
    // supply, and whether this person keeps the routine.
    compute: (ctx) => {
      const levels = ctx.residents
        .map((n) => motivation.needOf(ctx.worldState, n.id, 'food'))
        .filter((row) => row !== null)
        .map((row) => Number(row.current_level))
        .filter(Number.isFinite);
      return round(mean(levels), 2);
    },
  },
];

const KEYS = CATALOGUE.map((s) => s.key);
const BY_KEY = new Map(CATALOGUE.map((s) => [s.key, s]));

// -- the profile --------------------------------------------------------

// Every statistic for one area, in a fixed shape. Same keys, always,
// in the same order — that is the property that makes two areas
// comparable and makes this catalogue portable to any world.
function profileFor(worldState, communityId, shared = {}) {
  const ctx = contextFor(worldState, communityId, shared);
  const statistics = {};

  for (const definition of CATALOGUE) {
    if (definition.unavailable) {
      statistics[definition.key] = {
        value: null,
        known: false,
        unit: definition.unit,
        category: definition.category,
        scope: definition.scope,
        reason: definition.unavailable,
      };
      continue;
    }
    const value = definition.compute(ctx);
    statistics[definition.key] = {
      // `undefined` would serialise away entirely and read as a
      // missing key rather than an unknown value, so it is normalised.
      value: value === undefined ? null : value,
      known: value !== null && value !== undefined,
      unit: definition.unit,
      category: definition.category,
      scope: definition.scope,
      ...(definition.caveat ? { caveat: definition.caveat } : {}),
    };
  }

  return { communityId, tick: ctx.tick, population: ctx.population, statistics };
}

// Every area, with the world-level work done once — **per city**, not
// once for the whole world. A single shared `scarcity`/`pressure` here
// used to describe every community's profile with the world-wide
// reading, the same bug every other `survivalScarcity`/`diseasePressure`
// caller in the tick pipeline had. Cached per city rather than
// recomputed per community, so communities sharing a city still cost
// one read each, not one per community.
function profileAll(worldState, options = {}) {
  const tick = options.tick ?? worldState.tick ?? 0;
  const line = areaStats.povertyLine(worldState);
  const scarcityByCity = new Map();
  const scarcityFor = (cityId) => {
    if (scarcityByCity.has(cityId)) return scarcityByCity.get(cityId);
    const value = mortality.survivalScarcity(worldState, cityId);
    scarcityByCity.set(cityId, value);
    return value;
  };
  const pressureByCity = new Map();
  const pressureFor = (cityId) => {
    if (pressureByCity.has(cityId)) return pressureByCity.get(cityId);
    const value = mortality.diseasePressure(worldState, cityId);
    pressureByCity.set(cityId, value);
    return value;
  };
  return worldState.communities.map((c) => profileFor(worldState, c.id, {
    tick,
    line,
    scarcity: scarcityFor(c.city_id ?? null),
    pressure: pressureFor(c.city_id ?? null),
  }));
}

// -- comparison ---------------------------------------------------------

function standardDeviation(values, m) {
  if (values.length < 2) return null;
  const variance = values.reduce((a, v) => a + (v - m) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

// Where each area sits against every other, per statistic.
//
// **Nulls are dropped, never zeroed.** An area with no residents has
// no poverty rate; folding it in as 0 would drag the world mean down
// and make every inhabited area look poorer by comparison than it is.
// `n` reports how many areas each statistic could actually be computed
// for, so a z-score drawn from three areas is visibly not one drawn
// from three hundred.
//
// A `count` or `currency` statistic is reported with its values and no
// z-scores: totals cannot rank areas of different sizes, and this
// world's currency has no denomination.
function compare(worldState, options = {}) {
  const profiles = options.profiles ?? profileAll(worldState, options);
  const keys = options.keys ?? KEYS;
  const rows = {};

  for (const key of keys) {
    const definition = BY_KEY.get(key);
    if (!definition) throw new Error(`compare: no statistic "${key}"`);

    const values = [];
    for (const profile of profiles) {
      const cell = profile.statistics[key];
      if (cell && cell.known) values.push({ communityId: profile.communityId, value: cell.value });
    }

    const numbers = values.map((v) => v.value);
    const m = mean(numbers);
    const sd = standardDeviation(numbers, m ?? 0);
    const comparable = UNITS[definition.unit].comparable;

    rows[key] = {
      unit: definition.unit,
      category: definition.category,
      scope: definition.scope,
      comparable,
      n: numbers.length,
      mean: round(m, 4),
      median: round(median(numbers), 4),
      min: numbers.length ? Math.min(...numbers) : null,
      max: numbers.length ? Math.max(...numbers) : null,
      stdev: round(sd, 4),
      areas: values.map((v) => ({
        communityId: v.communityId,
        value: v.value,
        // **Null rather than 0 when there is nothing to compare
        // against.** A z of 0 says "exactly average"; one area, or a
        // world where every area is identical, has no average to be at.
        z: comparable && sd !== null && sd > 0 ? round((v.value - m) / sd, 3) : null,
        percentile: comparable && numbers.length > 1
          ? round(numbers.filter((x) => x < v.value).length / (numbers.length - 1), 3)
          : null,
      })),
    };
  }

  return rows;
}

// Pearson correlation between two statistics across areas.
//
// **This is the "compare the stats to the environment" read.** Ask
// whether poverty tracks violent crime, whether resource scarcity
// tracks the death rate, whether school capacity tracks employment —
// across every area in the world, from the same catalogue, so the
// answer is about the world rather than about two hand-picked blocks.
//
// Three refusals, each of which would otherwise produce a number that
// looks like evidence:
//
//   * a non-comparable unit on either side — a raw count against a
//     share is a comparison between an area's size and its character;
//   * fewer than three areas with both values known;
//   * zero variance on either side, where the correlation is undefined
//     and the naive formula divides by zero.
//
// And it reports both scopes. Correlating a community-scoped statistic
// against a city-scoped one across communities in ONE city is
// correlating a variable against a constant — which the zero-variance
// refusal catches — but across several cities it is real, and the
// caller should be able to see which situation they are in.
function correlate(worldState, keyA, keyB, options = {}) {
  const a = BY_KEY.get(keyA);
  const b = BY_KEY.get(keyB);
  if (!a) throw new Error(`correlate: no statistic "${keyA}"`);
  if (!b) throw new Error(`correlate: no statistic "${keyB}"`);

  const base = {
    a: keyA, b: keyB, scopeA: a.scope, scopeB: b.scope, n: 0, r: null,
  };

  if (!UNITS[a.unit].comparable || !UNITS[b.unit].comparable) {
    return { ...base, refused: `${keyA} is ${a.unit} and ${keyB} is ${b.unit}; only `
      + `${Object.keys(UNITS).filter((u) => UNITS[u].comparable).join('/')} statistics compare` };
  }

  const profiles = options.profiles ?? profileAll(worldState, options);
  const pairs = [];
  for (const profile of profiles) {
    const cellA = profile.statistics[keyA];
    const cellB = profile.statistics[keyB];
    if (cellA?.known && cellB?.known) pairs.push([cellA.value, cellB.value]);
  }

  if (pairs.length < 3) {
    return { ...base, n: pairs.length, refused: 'fewer than three areas have both values' };
  }

  const xs = pairs.map((p) => p[0]);
  const ys = pairs.map((p) => p[1]);
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < pairs.length; i += 1) {
    num += (xs[i] - mx) * (ys[i] - my);
    dx += (xs[i] - mx) ** 2;
    dy += (ys[i] - my) ** 2;
  }
  if (dx === 0 || dy === 0) {
    return {
      ...base,
      n: pairs.length,
      refused: `${dx === 0 ? keyA : keyB} is the same in every area, so there is no `
        + 'variance to correlate against',
    };
  }

  return { ...base, n: pairs.length, r: round(num / Math.sqrt(dx * dy), 4) };
}

// The environment an area sits in, beside its statistics.
//
// Separate from the profile on purpose: these are conditions rather
// than measurements of the area, and most of them are shared with
// every other area in the same city or world. Presenting them inside
// the profile would invite exactly the mistake the scope field exists
// to prevent.
function environmentFor(worldState, communityId) {
  const ctx = contextFor(worldState, communityId);
  const city = ctx.cityId === null
    ? null
    : (worldState.cities || []).find((c) => c.id === ctx.cityId) || null;

  return {
    communityId,
    cityId: ctx.cityId,
    cityName: city?.name ?? null,
    // The only real-world geographic reference the schema carries. It
    // is set by `territory.generateCity` from an option and is null in
    // every generated world — which is the honest state of geography
    // here and the reason the land/map document exists.
    realWorldGeoRef: city?.real_world_geo_ref ?? null,
    reemergenceIndex: city?.reemergence_index ?? null,
    survivalScarcity: round(ctx.scarcity),
    diseasePressure: round(ctx.pressure, 3),
    activeConditions: (worldState.activeConditions || []).map((c) => ({
      type: c.type, resourceType: c.resourceType, ticksRemaining: c.ticksRemaining,
    })),
    resources: (worldState.resources || [])
      .filter((r) => ctx.cityId !== null && r.city_id === ctx.cityId)
      .map((r) => ({
        type: r.resource_type,
        scarcity: round(economy.getScarcity(r), 2),
        supply: r.supply,
        demand: r.demand,
      })),
  };
}

// What this catalogue cannot answer and why, as one list rather than
// scattered through the entries. Useful to a dashboard that wants to
// show the gaps as gaps.
function unavailable() {
  return CATALOGUE
    .filter((s) => s.unavailable)
    .map((s) => ({ key: s.key, category: s.category, reason: s.unavailable }));
}

module.exports = {
  CATEGORIES,
  UNITS,
  SCOPES,
  CATALOGUE,
  KEYS,
  profileFor,
  profileAll,
  compare,
  correlate,
  environmentFor,
  unavailable,
};
