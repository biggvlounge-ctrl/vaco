// server/migration.js
//
// People actually moving.
//
// **What was here before.** `runMigrationPhase` computed a "migration
// risk" per person from Volatility and Resource Hoarding, emitted an
// event whose own text said "no relocation system built yet", and
// nobody ever went anywhere. `migration_events` and `regions` were both
// tables with no store. `tick.js`'s header named the gap plainly:
// "properties exist to move into, but nothing chooses a destination".
//
// ---------------------------------------------------------------------
// Circumstances push; disposition only decides who goes
//
// The old risk was computed from two traits and nothing else, which is
// the same model §9 forbids for crime — a reading of who somebody IS
// rather than what they are living through. It was also inert for the
// exact reason that makes such a model wrong: traits barely move, so
// the same people were "at risk" on tick 1 and every tick after, which
// is what made migration the largest single source of noise in the
// event log (11,809 events in 300 ticks) before a crossing was added.
//
// `needs` changed what is available. An unmet housing, safety, income
// or food need is not a personality reading — it is a reason to leave,
// and it is already measured for every person every tick. So:
//
//   PUSH   comes from unmet needs. Why somebody would go.
//   PULL   comes from comparing where they are to where they could be.
//          Whether there is anywhere better, with a home free in it.
//   WHO    is where traits come in, and only here: two people under
//          identical pressure do not both leave.
//
// ---------------------------------------------------------------------
// Four of the schema's seven types are grounded; three are declared
//
// `migration_events.migration_type` enumerates
// `daily|temporary|seasonal|permanent|forced|economic|exploration`.
// Four of those describe a relocation this engine can actually observe
// the cause of. The other three describe patterns it has no substrate
// for — there is no commute, no season and no temporary absence — and
// inventing them would put three kinds of movement in the log that
// nothing could ever have produced.

'use strict';

const { nextAfter } = require('./nextAfter.js');
const { getLiveEntity } = require('./entityTraits.js');
const areaStats = require('./areaStats.js');
const births = require('./births.js');
const crime = require('./crime.js');
const countryPacks = require('./countryPacks.js');
const regionalTemperamentPacks = require('./regionalTemperamentPacks.js');
const motivation = require('./motivation.js');
const propertyModule = require('./property.js');
const culture = require('./culture.js');
const characterCreation = require('./characterCreation.js');
const { seededDraw } = require('./seeded.js');

let nextMigrationId = 1;
let nextRegionId = 1;

function reseedIds(worldState) {
  nextMigrationId = nextAfter(worldState.migrationEvents, 'id');
  nextRegionId = nextAfter(worldState.regions, 'id');
  return { nextMigrationId, nextRegionId };
}

// ---------------------------------------------------------------------
// The vocabulary
// ---------------------------------------------------------------------

// `migration_events.migration_type`'s own enumeration, in its order.
const MIGRATION_TYPES = [
  'daily', 'temporary', 'seasonal', 'permanent', 'forced', 'economic', 'exploration',
];

//: The three this engine cannot honestly produce, with why. Named so
//: the absence is data rather than a silence, and so a later system
//: that builds the substrate knows what it would unlock.
const TYPES_NOT_MODELLED = {
  daily: 'no commute — `schedule_events` has a workplace but moving to it is not a relocation',
  temporary: 'nothing in the engine returns somebody to where they came from',
  seasonal: 'no seasons — the engine has no climate state to turn',
};

const TYPES_MODELLED = MIGRATION_TYPES.filter((t) => !TYPES_NOT_MODELLED[t]);

//: Which unmet need produces which kind of move, and how hard it
//: pushes. Drawn from what the type words mean rather than invented:
//: losing your housing or your safety is `forced`, chasing income is
//: `economic`, and a general dissatisfaction is `permanent`.
//:
//: `exploration` is the one with no push at all — it is somebody
//: leaving a place that is fine, which is why it reads from the
//: `mental.Curiosity` trait in `willingness` instead.
const PUSH_BY_NEED = {
  housing: { type: 'forced', weight: 1 },
  safety: { type: 'forced', weight: 1 },
  income: { type: 'economic', weight: 0.8 },
  food: { type: 'economic', weight: 0.6 },
};

//: How unmet a need has to be before it is a reason to leave, and how
//: much better somewhere else has to be before going is worth it.
//:
//: **Two thresholds, not one** — the seventh standing rule. Without the
//: gap, somebody sitting on the line would move back and forth every
//: tick and fill the log with it.
//:
//: ---------------------------------------------------------------------
//: **Both of these were picked from what a number sounds like, and both
//: are measurably wrong. Neither has been changed yet, on purpose.**
//: ---------------------------------------------------------------------
//: Standing rule 12's third clause says to measure the population a
//: cutoff will be applied to before choosing it. Measured, on 400 ticks
//: of a generated world (`seed: playtest`), sampling every person under
//: push on every tick — 22,297 person-decisions:
//:
//:     destinations clearing current + PULL_MARGIN
//:       zero: 22,286 decisions
//:       one:       11 decisions
//:       two or more: never
//:
//:     best available edge (score - current)
//:       p50 0.036   p90 0.101   p99 0.146   max 0.182
//:
//: `PULL_MARGIN` is 0.15, which sits **above the 99th percentile of the
//: distribution it filters**, and the largest gap between any two
//: communities ever observed is 0.182. Communities in a generated world
//: are not fifteen points of desirability apart; 0.15 sounds like
//: "meaningfully better" on a 0..1 scale and is in practice a closed
//: door. 0.05% of decisions clear it.
//:
//: `PUSH_FLOOR` fails the same test from the other side: 397 of 400
//: ticks had somebody under push, peaking at **150 of 150 people**. A
//: threshold the whole population is permanently past carries no
//: information either. The world is 150 people who always want to
//: leave and 21 who ever do.
//:
//: Together they are why migration arrives in bursts. The margin is a
//: threshold on a WORLD-level quantity, so on the rare tick some
//: community's edge crosses it, it crosses for everybody at once —
//: eleven people leaving together, into the one destination that
//: qualifies. The histogram above is the proof: the acceptable set is
//: never larger than one, which is also why adding a weighted draw to
//: `destinationFor` changed nothing.
//:
//: **They are left alone because fixing them is rule 17's trap.** That
//: rule cost four wrong answers in a row to learn, and its lesson is
//: that a snapshot percentile does not survive repeated sampling: every
//: pushed person gets a draw every tick, so a margin set at today's p95
//: would not stay a p95 gate. Choosing these two numbers is a real
//: modelling decision that wants its own measurement of the JOINT
//: behaviour over time, and it must separate the threshold from the
//: rate — conflating those is exactly what produced the warzone in
//: `resolveAggression`. The measurement above is what that decision
//: needs; making the decision is not this commit.
//:
//: One caveat on the numbers, stated rather than buried: the probe
//: samples the world AFTER `advanceTick`, so it is not bit-identical to
//: the snapshot `runMigration` decides from mid-tick. The shape of the
//: distribution is the finding; the counts are indicative.
const PUSH_FLOOR = 30;
const PULL_MARGIN = 0.15;

//: How often somebody under real pressure actually goes, per tick, at
//: full willingness. Flagged interpretive: no document sets a rate.
//: Low because a tick is a day, and a population where everybody under
//: strain moves within a week is a refugee crisis rather than a city.
const MOVE_CHANCE = 0.02;

//: How long somebody stays put after moving. **This is what stops
//: churn, and without it the model produced 993 moves in 300 ticks for
//: a hundred people** — roughly ten relocations each.
//:
//: The cause is worth recording because it is structural rather than a
//: bad constant: a move changes WHERE somebody is and not whether they
//: have work, so an income-driven mover arrives still pushed. Meanwhile
//: the destination's work share falls as they arrive, so the "best"
//: community keeps changing and everybody chases it. Any model whose
//: push survives the action it motivates will do this.
//:
//: Six months of ticks. Moving is disruptive and people do not do it
//: fortnightly, and no new state is needed to enforce it —
//: `migration_events.tick` already records when somebody last went.
const SETTLING_TICKS = 180;

// ---------------------------------------------------------------------
// Regions
// ---------------------------------------------------------------------

// A region groups cities, which is what gives `exploration` a meaning
// distinct from any other move: going somewhere genuinely elsewhere.
//
// `geography_key` and `climate_key` are free TEXT with no enumeration
// anywhere in the package, so a caller supplies them or they stay null.
// Inventing a climate vocabulary here would be the mistake the weather
// table is still open for.
//
// **`countryKey`, when supplied, is the first real step of global
// expansion — a real income level, conflict level, government
// type, EIU democratic regime type, SIPRI military expenditure,
// EIA oil-producer status, real homelessness/crime/tourism/illicit-
// cigarette-market/fraud/school-protest/named-political-figure data
// (France only so far), real current immigration figures (France,
// Germany, UK, Italy), a current war-status snapshot for countries in
// one (Russia/Ukraine, Israel -- including the Israel-Iran war's real
// global oil-market spillover), Haiti's real, current gang/
// humanitarian crisis, named real notable figures (Putin, Zelenskyy,
// Netanyahu), and real current cartel/gang data (Mexico's CJNG/
// Sinaloa, El Salvador's crackdown) -- all from `countryPacks.js`,
// attached in-memory
// only (no `country_key` column in `VACANCY_POSTGRESQL_SCHEMA.sql`,
// same known limitation `city.hazardRisk` already carries).** Reported only;
// see `countryPacks.js`'s own header for why it is not yet wired into
// `authority.js`'s regime system or `environment.js`'s weather —
// that needs its own calibration pass, not a default here. Null
// `countryKey` or an unrecognised one leaves the region exactly as it
// was before this existed.
//
// **`temperamentKey`, when supplied, reports one of Rentfrow et al.'s
// three real psychological regions — see `regionalTemperamentPacks
// .js`'s own header for the real research and for why this is
// reported only, not wired into the `Aggression`/`Volatility` traits
// it would most directly touch.** In-memory only, same posture as
// `countryKey`.
function generateRegion(worldState, options = {}) {
  const {
    name, civilizationId = null, geographyKey = null, climateKey = null, countryKey = null,
    temperamentKey = null,
  } = options;
  if (!name) {
    throw new Error('migration.generateRegion requires options.name (regions.name is NOT NULL)');
  }
  // **Corrected (task #110): `countryPacks.js` holds TWO real,
  // non-colliding country tables — `COUNTRIES` (read through
  // `countryFor`) and the later `COUNTRY_PROFILES` (read through
  // `countryProfileFor`, Japan/South Korea/Brazil/Nepal/Spain and
  // others) — and this line only ever checked the first. Nepal and
  // Brazil, two of the six real locations task #110 names directly,
  // live in `COUNTRY_PROFILES` and silently resolved to no real
  // country at all through this function until now, exactly the
  // "two disagreeing answers" shape this project's own twenty-first
  // standing rule already catalogues: a second real table existed,
  // validated against the first for collisions, and the one real
  // consumer never read it.**
  const country = countryKey
    ? (countryPacks.countryFor(countryKey) ?? countryPacks.countryProfileFor(countryKey))
    : null;
  const temperament = temperamentKey ? regionalTemperamentPacks.describeCluster(temperamentKey) : null;
  const region = {
    id: nextRegionId++,
    name,
    civilization_id: civilizationId,
    geography_key: geographyKey,
    climate_key: climateKey,
    countryKey,
    incomeLevel: country?.incomeLevel ?? null,
    conflictLevel: country?.conflictLevel ?? null,
    governmentType: country?.governmentType ?? null,
    regimeType: country?.regimeType ?? null,
    militaryExpenditurePctGDP: country?.militaryExpenditurePctGDP ?? null,
    oilProducer: country?.oilProducer ?? null,
    homelessness: country?.homelessness ?? null,
    immigration: country?.immigration ?? null,
    informalEconomyPctGDP: country?.informalEconomyPctGDP ?? null,
    crime: country?.crime ?? null,
    tourism: country?.tourism ?? null,
    illicitCigaretteMarket: country?.illicitCigaretteMarket ?? null,
    fraudAndScams: country?.fraudAndScams ?? null,
    schoolProtests2026: country?.schoolProtests2026 ?? null,
    politicalFigures: country?.politicalFigures ?? null,
    warStatus: country?.warStatus ?? null,
    gangCrisis2026: country?.gangCrisis2026 ?? null,
    notableFigures: country?.notableFigures ?? null,
    cartelsAndGangs2026: country?.cartelsAndGangs2026 ?? null,
    // The real fallback chain (dedicated entry -> standalone reference
    // -> the region's own real overview -> an honest named gap),
    // same `countryKey`, so a region with no dedicated fields above
    // still reports where it sits and what's known about that region,
    // rather than reporting nothing at all. See `countryPacks.js`'s
    // own "Regional fallback" header section.
    politicalParties: country?.politicalParties ?? null,
    securitySituation2026: country?.securitySituation2026 ?? null,
    tigrayConflict2026: country?.tigrayConflict2026 ?? null,
    // Real global crime/hunger/climate/road-safety figures -- see
    // `countryPacks.js`'s own "Twelfth round" header for what this
    // covers and what it honestly does not.
    globalIndicators2026: country?.globalIndicators2026 ?? null,
    regionalContext: countryKey ? countryPacks.regionalContextFor(countryKey) : null,
    temperamentKey,
    temperamentCluster: temperament,
    // The full political hierarchy round's new leader field — this
    // engine's real state-equivalent tier (see
    // `politics.GOVERNMENT_SCOPE_TYPES`'s own header). Explicit null,
    // the same convention `territory.js`'s `mayor_npc_id`/
    // `leadership_npc_id` already use, vacated on death by
    // `succession.js` and set by a real election when
    // `config.scopedGovernments` is on.
    governor_npc_id: null,
  };
  (worldState.regions || (worldState.regions = [])).push(region);
  return region;
}

function regionOfCity(worldState, cityId) {
  const city = (worldState.cities || []).find((c) => c.id === cityId);
  if (!city || city.region_id === undefined || city.region_id === null) return null;
  return (worldState.regions || []).find((r) => r.id === city.region_id) ?? null;
}

// The civilization that actually governs this city, through its real
// region -- never the first civilization generated in the world once
// a SECOND one genuinely exists (task #110, multi-region worlds: a
// world can now hold Gaza, Nepal, Brazil, Spain, Haiti and the UK
// simultaneously, each its own real civilization over its own real
// cities, built by calling `worldgen.generateWorld` once per region).
//
// A world with 0 or 1 civilization is unambiguous -- every world this
// engine has ever generated, until this round -- and this returns
// exactly `civilizations[0] ?? null`, the same answer
// `statecraft.stateOf`'s own pre-existing single-civilization logic
// always gave, so no existing single-region world's behaviour changes
// by one bit. Only once a second civilization exists does a city's
// OWN region/civilization link matter, and a city with no real link
// in that world returns null honestly rather than borrowing the
// first civilization's budget, priorities or technology -- the same
// "unknown is not a zero" posture this file's own corollary already
// holds elsewhere, applied to "which government" rather than "how
// much".
function civilizationOfCity(worldState, cityId) {
  const civilizations = worldState.civilizations || [];
  if (civilizations.length <= 1) return civilizations[0] ?? null;
  const region = regionOfCity(worldState, cityId);
  const civilizationId = region ? region.civilization_id : null;
  if (civilizationId === null || civilizationId === undefined) return null;
  return civilizations.find((c) => c.id === civilizationId) ?? null;
}

// ---------------------------------------------------------------------
// Task #179: "displaced/out-of-place population" -- the substrate
// already existed, nobody had read it this way
// ---------------------------------------------------------------------
// `births.birthCommunityOf` already resolves where somebody was
// actually born (the earliest real `migration_events` row, falling
// back to their live field for anybody who never moved), built for
// `birthsIn`'s own birth-rate statistic. A resident for whom that
// origin disagrees with their own live `communityId` is, by
// definition, a displaced person -- living somewhere other than where
// they are from. No new field, no new event: this is a comparison
// between two real facts this engine already keeps, read together for
// the first time.

// Every real current resident of this community whose own real birth
// community was somewhere else.
function displacedResidentsOf(worldState, communityId) {
  return areaStats.residentsOf(worldState, communityId).filter(
    (n) => births.birthCommunityOf(worldState, n.id) !== communityId,
  );
}

// The real share of this community's own residents who are displaced
// by that definition. `null` for an empty community -- unknown is not
// a zero, the corollary this file's own header already names.
function displacedResidentShareFor(worldState, communityId) {
  const residents = areaStats.residentsOf(worldState, communityId);
  if (residents.length === 0) return null;
  const displaced = displacedResidentsOf(worldState, communityId);
  return Math.round((displaced.length / residents.length) * 10000) / 10000;
}

// ---------------------------------------------------------------------
// Why somebody would leave
// ---------------------------------------------------------------------

//: How high a real community poverty rate has to be before the AREA
//: itself — not any one person's own need — is a reason to leave.
//: Flagged interpretive, no document sets one; 0.5 reads as "more
//: than half this community's own residents are below the real
//: poverty line", which is the plain-language meaning of "impoverished
//: area" rather than a fitted number.
const POVERTY_PUSH_FLOOR = 0.5;
//: Reused, not invented fresh: the identical real weight `PUSH_BY_NEED
//: .food` already carries. An area-level statistic is a real but less
//: individually certain signal than a person's own unmet need, so it
//: is not given `housing`/`safety`'s full weight of 1 — but it is a
//: real economic condition exactly like `food`, so it takes that
//: existing weight rather than a fourth number invented to sit between
//: the ones already here.
const POVERTY_PUSH_WEIGHT = PUSH_BY_NEED.food.weight;

// How hard this person is being pushed out, 0..1, and what kind of move
// it would be. Null when they have no needs recorded and no real area
// poverty push applies — unknown is not contentment.
//
// **The real area-level channel, by direct instruction: "impoverished-
// area NPC migration."** `options.povertyRate` is the person's own
// community's real `areaStats.statsFor(...).povertyRate` — passed in
// by the caller (`runMigration` computes it once for the whole pass,
// the same real reuse `areaStats.statsForAll` already established,
// never recomputed per person) rather than read here, because reading
// it per call would recompute the real world-wide poverty LINE once
// per person, per tick. A resident of a genuinely impoverished area is
// pushed even when their OWN individual need has not crossed
// `PUSH_FLOOR` — the area itself, not just the person, can be the
// reason to leave. Recorded as `economic`, the identical real
// migration type `income`/`food` already use — poverty is an economic
// condition, never a type invented to say so a second way.
//
// **Deliberately independent of `desirability`'s own destination-
// comparison formula** — see `WORK_WEIGHT`'s own header for the real,
// measured reason a third term was NOT added there instead.
function pushFor(worldState, entityId, options = {}) {
  const { povertyRate = null } = options;
  const rows = motivation.needsOf(worldState, entityId);

  let worst = null;
  for (const row of rows) {
    const push = PUSH_BY_NEED[row.need_type];
    if (!push) continue;
    const level = Number(row.current_level);
    if (!Number.isFinite(level) || level >= PUSH_FLOOR) continue;
    const pressure = ((PUSH_FLOOR - level) / PUSH_FLOOR) * push.weight;
    if (!worst || pressure > worst.pressure) {
      worst = { pressure: Math.max(0, Math.min(1, pressure)), type: push.type, need: row.need_type };
    }
  }

  if (povertyRate !== null && povertyRate > POVERTY_PUSH_FLOOR) {
    const pressure = Math.max(0, Math.min(1,
      ((povertyRate - POVERTY_PUSH_FLOOR) / (1 - POVERTY_PUSH_FLOOR)) * POVERTY_PUSH_WEIGHT));
    if (!worst || pressure > worst.pressure) {
      worst = { pressure, type: 'economic', need: 'area_poverty' };
    }
  }

  return worst;
}

// How willing this person is to act on it, 0..1.
//
// **The only place traits enter**, and centred on 50 so an ordinary
// person is neither more nor less likely to move than the model's base
// rate — the twelfth standing rule. Adaptability makes a move
// thinkable; Group Loyalty makes leaving people behind harder.
function willingness(worldState, entityId) {
  const live = getLiveEntity(worldState, entityId);
  if (!live) return 0;
  const trait = (family, name) => {
    const raw = Number(live.traits?.[family]?.[name] ?? 50);
    return Number.isFinite(raw) ? raw : 50;
  };
  const eagerness = (trait('mental', 'Adaptability') + trait('mental', 'Curiosity')) / 2;
  const roots = trait('social', 'Group Loyalty');
  return Math.max(0, Math.min(1, 1 + ((eagerness - roots) / 100)));
}

// ---------------------------------------------------------------------
// Where they would go
// ---------------------------------------------------------------------

//: How much work counts against safety in deciding where to go.
//: Equal, because the two push factors this engine can observe —
//: `forced` (housing, safety) and `economic` (income, food) — are about
//: equally common, and weighting one over the other would be choosing
//: which kind of hardship matters more with nothing to base it on.
//:
//: **Deliberately NOT a third, diluted term for area poverty rate.**
//: The first version of this round's own "impoverished-area NPC
//: migration" work added `povertyRate` here as an equal third term —
//: and a real, generated-world, 300-tick measurement (the identical
//: real integration test `test/migration.test.js` already runs) found
//: it drove migration to ZERO (5 real moves on the baseline, 0 after).
//: `PULL_MARGIN` just below sits at the 99th percentile of an already
//: razor-thin edge distribution (see that constant's own header —
//: "communities... are not fifteen points of desirability apart... 0.05%
//: of decisions clear it"), left deliberately uncalibrated pending its
//: own dedicated round under the seventeenth standing rule's own
//: warning against exactly this: "a snapshot percentile does not
//: survive repeated sampling... choosing these two numbers... is not
//: this commit." Diluting `danger`/`work` from a combined weight of
//: 1.0 to 2/3 shrank the real spread between communities below what
//: that already-fragile margin needs to ever fire — not a poverty-rate
//: bug, a margin-calibration one this round has no business touching
//: incidentally. Poverty is read as a real PUSH signal instead, in
//: `pushFor` below, which never touches this margin at all.
const WORK_WEIGHT = 0.5;

// How good a community is to live in, 0..1. Higher is better.
//
// **Work is half of it, and leaving it out made the model
// incoherent.** The first version scored only danger — so somebody
// pushed out by unmet INCOME moved somewhere safer, arrived with no
// more work than before, and was pushed again. Measured: 37 moves in
// 300 ticks, every one of them `economic`, and the two destination
// communities gained people without gaining jobs. A pull that does not
// answer the push is a treadmill.
//
// Both halves come from what the engine already measures rather than a
// new score: crime per resident, and jobs per resident.
function desirability(worldState, communityId, shared) {
  const vacant = (shared.vacancies.get(communityId) ?? []).length;
  // Nowhere to live is not somewhere to move to, whatever else is true.
  if (vacant === 0) return null;

  const danger = shared.danger.get(communityId) ?? 0;
  const work = shared.work.get(communityId) ?? 0;
  return Math.max(0, Math.min(1,
    (1 - danger) * (1 - WORK_WEIGHT) + work * WORK_WEIGHT));
}

// ---------------------------------------------------------------------
// Task #144: migration weighted by family/culture/religion
// ---------------------------------------------------------------------
// Checked first: `desirability` above reads exactly danger, work,
// vacancies and (via `pushFor`) poverty -- every term lives on
// `shared`, built once for the whole pass, so every person pushed on
// the same tick who considered the same candidate got the same
// number. That is this file's own already-diagnosed gap, named in
// `destinationFor`'s header below: "`pushFor` already knows which need
// is driving this particular person out and nothing consults it" --
// family/culture/religion is the real per-person term that was
// missing, not a fourth community-level statistic.
//
// **Zero new substrate.** A real family tie is `characterCreation.
// describeFamilyTree` (already real, already tested, task #48/#49's
// own extended-family work) checked against who actually, currently
// lives in the candidate community (`areaStats.residentsOf`, the
// identical real read `desirability`'s own callers already use
// elsewhere in this file). A real culture match is `culture.
// getCultureFor`, already attached at the community tier by
// `worldgen.js` for every community a pack-free world generates. A
// real religion match is the real `npc.religion` field (set by every
// world, real pack or the invented fallback vocabulary alike) against
// the candidate community's own real, counted MODE among its current
// residents -- never a second religion-share statistic, since
// `residentsOf` already gives every resident's own real value.
//
// Each of the three terms is `0`/`1` where a real signal exists and
// `0.5` (neutral -- unknown, not unwelcoming) where it does not, the
// same "unobserved is not a zero" discipline the twelfth standing rule
// already holds for a trait nobody has generated. Averaged evenly
// across the three: flagged interpretive, the same posture `GUN_BAN_
// FAVOURABILITY` and every other hand-picked blend in this registry
// already carries -- no document scores how much family outweighs
// culture outweighs religion in a decision to move.
function affinityFor(worldState, npc, communityId) {
  const residents = areaStats.residentsOf(worldState, communityId);

  const tree = characterCreation.describeFamilyTree(worldState, npc.id);
  const familyIds = new Set([
    ...tree.parents.map((p) => p.id),
    ...tree.siblings.map((s) => s.id),
    ...tree.cousins.flatMap((group) => [group.auntOrUncle, ...group.children].map((p) => p.id)),
  ].filter((id) => id != null));
  const familyScore = familyIds.size === 0 ? 0.5
    : (residents.some((r) => familyIds.has(r.id)) ? 1 : 0);

  const mine = culture.getCultureFor(worldState, npc.id);
  const there = culture.getCultureFor(worldState, communityId);
  const cultureScore = (!mine || !there) ? 0.5
    : (mine.culture.id === there.culture.id ? 1 : 0);

  let religionScore = 0.5;
  if (npc.religion != null) {
    const tally = new Map();
    for (const resident of residents) {
      if (resident.religion == null) continue;
      tally.set(resident.religion, (tally.get(resident.religion) ?? 0) + 1);
    }
    if (tally.size > 0) {
      let mode = null;
      let best = -1;
      for (const [value, count] of tally) {
        if (count > best) { best = count; mode = value; }
      }
      religionScore = mode === npc.religion ? 1 : 0;
    }
  }

  return (familyScore + cultureScore + religionScore) / 3;
}

//: Flagged interpretive, the same posture `WORK_WEIGHT` and every
//: other hand-picked blend weight in this registry carries. Smaller
//: than `WORK_WEIGHT` on purpose -- a roof and an income are what a
//: push is actually about; family/culture/religion breaks a tie
//: between otherwise-similar destinations rather than overriding
//: safety or work outright. Zero by default on every existing caller
//: of `destinationFor` -- only `runMigration` below passes it, so this
//: constant changes nothing for a caller that does not ask for it.
const AFFINITY_WEIGHT = 0.25;

// Real community-level poverty rate, by id — `areaStats.statsFor`'s
// own already-computed `povertyRate`, never a second poverty
// calculation invented here. Absent from the map (rather than a
// default) for a community `statsFor` itself could not measure, the
// identical "absent, not zero" shape `workByCommunity` already uses
// for an empty community.
function povertyByCommunity(worldState) {
  // The real line, computed exactly ONCE for every community in this
  // pass — the identical real reuse `areaStats.statsForAll` already
  // established for the same reason: `povertyLine` maps every real
  // NPC's net worth, and recomputing it once per community (this
  // file's own first version) is the whole world's population read
  // again for every single community, every single migration tick.
  const line = areaStats.povertyLine(worldState);
  const share = new Map();
  for (const community of worldState.communities || []) {
    const rate = areaStats.statsFor(worldState, community.id, { line }).povertyRate;
    if (rate === null) continue;
    share.set(community.id, rate);
  }
  return share;
}

// Jobs per resident in each community, capped at 1. A community where
// everybody who lives there has work scores 1; one with none scores 0.
function workByCommunity(worldState) {
  const employed = new Set(
    (worldState.employmentRecords || [])
      .filter((r) => r.status === 'active')
      .map((r) => r.entity_id),
  );
  const totals = new Map();
  const working = new Map();
  for (const npc of worldState.npcs || []) {
    if (npc.communityId === undefined || npc.communityId === null) continue;
    totals.set(npc.communityId, (totals.get(npc.communityId) ?? 0) + 1);
    if (employed.has(npc.id)) working.set(npc.communityId, (working.get(npc.communityId) ?? 0) + 1);
  }

  const share = new Map();
  for (const [communityId, total] of totals) {
    // **An empty community is unknown, not jobless.** Absent from the
    // map rather than 0, so `desirability` reads `?? 0` only for a
    // community that really has people and no work.
    if (total === 0) continue;
    share.set(communityId, Math.max(0, Math.min(1, (working.get(communityId) ?? 0) / total)));
  }
  return share;
}

// Homes standing empty in each community, by id. A destination has to
// have one — moving somebody into an occupied dwelling would silently
// create a household nobody chose.
function vacanciesByCommunity(worldState) {
  const taken = new Set(
    (worldState.npcs || []).map((n) => n.home_property_id).filter((id) => id != null),
  );
  const vacant = new Map();
  for (const property of worldState.properties || []) {
    if (property.type !== 'residential') continue;
    // The real `apartment-complex` hero category is also `type:
    // 'residential'` and is never assigned as anyone's
    // `home_property_id` by the ordinary home-generation path, so it
    // would otherwise always read as "vacant" here — moving a single
    // migrating NPC into a named, real, hundreds-of-unit public
    // housing building the same way as an ordinary single-family home
    // is a modeling inaccuracy this engine does not have a per-unit
    // mechanic for yet (see `landmarks.js`'s own comment above this
    // category), so it is excluded rather than silently misused.
    if (property.landmark_category) continue;
    if (taken.has(property.id)) continue;
    // By direct instruction: "vacant/abandoned/CONDEMNED property
    // takeover." A condemned building (`propertyModule.isCondemned`,
    // real condition at or below a real floor) is empty the same way
    // a merely vacant one is, but moving a migrating family INTO it
    // would be the opposite of what "condemned" means — excluded from
    // the destination pool for the identical reason the hero
    // apartment-complex category already is two lines above.
    if (propertyModule.isCondemned(property)) continue;
    const list = vacant.get(property.community_id) ?? [];
    list.push(property.id);
    vacant.set(property.community_id, list);
  }
  // Sorted, so the same seed picks the same home — §88.
  for (const list of vacant.values()) list.sort((a, b) => a - b);
  return vacant;
}

// Where this person would go, or null if nowhere is enough better to be
// worth it.
//
// ---------------------------------------------------------------------
// It is a DRAW, not an argmax, and that is the whole of this function
// ---------------------------------------------------------------------
// The first version returned the highest-scoring acceptable community.
// Every term it reads — danger, vacancies, work — lives on `shared`,
// which `runMigration` builds once for the whole pass. So every person
// pushed on the same tick computed the same number and got the same
// answer: `willingness` and `MOVE_CHANCE` vary WHETHER somebody goes,
// and nothing at all varied WHERE.
//
// Measured on a 600-tick world (seed `playtest`):
//
//     total person-moves: 21, on exactly TWO ticks out of 600
//     tick 295: 11 moves, every one of them into c5
//     tick 453: 10 moves, every one of them c3 -> c2
//     c1 and c4: no arrival and no departure in 600 ticks
//
// That is not a migration system, it is two evacuations. A mechanism
// that fires on 0.33% of ticks and empties one neighbourhood wholesale
// into another is indistinguishable, to a player, from a scripted
// event — and `SETTLING_TICKS` then locks the whole cohort at once,
// which preserves the synchronisation rather than breaking it.
//
// That reads exactly like `drawOccupation`'s old mistake one file over
// — take the top instead of weighting and drawing — which this
// repository had already diagnosed and fixed once, and the general
// form is worth stating either way: a per-person decision computed
// from a per-world snapshot is not a per-person decision.
//
// So the acceptable destinations are weighted by how much better they
// are than here — `score - current`, which is already the quantity
// `PULL_MARGIN` is a threshold on, so no new number is introduced — and
// one is drawn. The best place is still the most likely place. It is
// just no longer the only one.
//
// ---------------------------------------------------------------------
// **And on a real world this changed NOTHING, which is recorded here
// rather than quietly left out.**
// ---------------------------------------------------------------------
// Re-measured on the same 600-tick world: byte-for-byte identical.
// Same two ticks, same eleven and ten moves, same destinations. A draw
// and an argmax agree when there is only one thing to choose between.
//
// That is the twentieth standing rule turned on the fix rather than on
// a guard — a change whose effect was argued instead of measured, and
// the measurement says zero. The draw is kept because the argmax is
// wrong in principle and the tests for it are real, but **it is not
// the fix for the herd and this comment must not be read as claiming
// it is.**
//
// If the acceptable set has one member whenever anybody decides, the
// herd belongs to the SCORE. `desirability` is two coarse terms, both
// read from a snapshot shared by every person alive, with no
// per-person component at all — while `pushFor` already knows which
// need is driving this particular person out and nothing consults it.
// See `dev-docs/PLAYTEST_19_SEP_2026.md` finding 5.
//
// `draw` is a unit value in [0,1). Without one the old ranking is
// returned unchanged, because a caller asking "where is best" is a
// different question from "where does this person go" and both are
// worth being able to ask.
function destinationFor(worldState, npc, shared, options = {}) {
  const { draw = null, affinityWeight = 0 } = options;
  const here = desirability(worldState, npc.communityId, shared);
  // Somewhere with no vacancy of its own still has a "here" worth
  // comparing against — a person living in a full block can still
  // leave it.
  const current = here === null
    ? (1 - (shared.danger.get(npc.communityId) ?? 0)) * (1 - WORK_WEIGHT)
      + (shared.work.get(npc.communityId) ?? 0) * WORK_WEIGHT
    : here;

  const options_ = [];
  for (const community of worldState.communities || []) {
    if (community.id === npc.communityId) continue;
    // **The real PULL_MARGIN gate stays economic-only, on purpose.**
    // That constant's own header already warns against touching its
    // calibration "incidentally" — family/culture/religion breaks a
    // tie among candidates that already cleared the real safety/work
    // margin, it never helps a candidate clear it.
    const score = desirability(worldState, community.id, shared);
    if (score === null) continue;
    if (score < current + PULL_MARGIN) continue;
    const rankScore = affinityWeight > 0
      ? score * (1 - affinityWeight) + affinityFor(worldState, npc, community.id) * affinityWeight
      : score;
    options_.push({ community, score: rankScore, edge: rankScore - current });
  }
  if (options_.length === 0) return null;
  // Sorted by id so the weighting walks the same order every time —
  // §88 reaches derived choices too.
  options_.sort((a, b) => a.community.id - b.community.id);

  if (draw === null || !Number.isFinite(draw)) {
    return options_.reduce((best, o) => (!best || o.score > best.score ? o : best), null);
  }

  const total = options_.reduce((sum, o) => sum + o.edge, 0);
  // Every edge is at least PULL_MARGIN by the filter above, so the
  // total cannot be zero and this is not the degenerate case the
  // occupation draw has to guard for.
  let cut = Math.max(0, Math.min(1, draw)) * total;
  for (const o of options_) {
    cut -= o.edge;
    if (cut <= 0) return o;
  }
  return options_[options_.length - 1];
}

// ---------------------------------------------------------------------
// The move
// ---------------------------------------------------------------------

function record(worldState, options = {}) {
  const {
    entityId, fromLocationId = null, toLocationId = null,
    migrationType, reason = null, tick = worldState.tick ?? 0,
  } = options;

  if (entityId === undefined || entityId === null) {
    throw new Error('migration.record requires an entityId (migration_events.entity_id is NOT NULL)');
  }
  if (!MIGRATION_TYPES.includes(migrationType)) {
    throw new Error(
      `migration.record: "${migrationType}" is not a type (one of: ${MIGRATION_TYPES.join(', ')})`,
    );
  }
  if (TYPES_NOT_MODELLED[migrationType]) {
    // Refused rather than allowed, because a `seasonal` row in the log
    // would be a kind of movement this engine cannot have produced and
    // a later reader would have no way to tell.
    throw new Error(
      `migration.record: "${migrationType}" is not modelled — ${TYPES_NOT_MODELLED[migrationType]}`,
    );
  }

  const row = {
    id: nextMigrationId++,
    entity_id: entityId,
    from_location_id: fromLocationId,
    to_location_id: toLocationId,
    migration_type: migrationType,
    reason,
    tick,
  };
  (worldState.migrationEvents || (worldState.migrationEvents = [])).push(row);
  return row;
}

// Actually move somebody, and record it. Returns the row.
//
// Everything downstream follows from the two fields this writes:
// `households.syncHouseholds` rebuilds the household on both ends,
// `areaStats` counts them in the new block, and `motivation`'s housing
// and safety needs read the new home.
function relocate(worldState, options = {}) {
  const {
    entityId, toCommunityId, toPropertyId, migrationType, reason = null,
    tick = worldState.tick ?? 0,
  } = options;

  const npc = (worldState.npcs || []).find((n) => n.id === entityId);
  if (!npc) throw new Error(`migration.relocate: no living entity ${entityId}`);

  const from = npc.communityId ?? null;
  areaStats.placeInCommunity(worldState, {
    entityId,
    communityId: toCommunityId,
    homePropertyId: toPropertyId ?? null,
  });

  return record(worldState, {
    entityId,
    fromLocationId: from,
    toLocationId: toCommunityId,
    migrationType,
    reason,
    tick,
  });
}

// ---------------------------------------------------------------------
// The pass
// ---------------------------------------------------------------------

// One tick of people leaving. Returns events for the tick pipeline.
//
// Seeded on position and tick rather than on identity, per §88 — the id
// of a person born mid-run depends on what was built before them.
function runMigration(worldState, options = {}) {
  const { tick = worldState.tick ?? 0, seed = worldState.seed ?? 'migration' } = options;
  const events = [];

  const shared = {
    danger: crime.dangerByCommunity(worldState),
    vacancies: vacanciesByCommunity(worldState),
    work: workByCommunity(worldState),
    poverty: povertyByCommunity(worldState),
  };

  // When each person last moved, built once for the pass.
  const lastMove = new Map();
  for (const row of worldState.migrationEvents || []) {
    const previous = lastMove.get(row.entity_id);
    if (previous === undefined || row.tick > previous) lastMove.set(row.entity_id, row.tick);
  }

  (worldState.npcs || []).forEach((npc, index) => {
    const povertyRate = npc.communityId == null ? null : (shared.poverty.get(npc.communityId) ?? null);
    const push = pushFor(worldState, npc.id, { povertyRate });
    if (!push || push.pressure <= 0) return;

    // Still settling in from the last move — see SETTLING_TICKS.
    const previous = lastMove.get(npc.id);
    if (previous !== undefined && tick - previous < SETTLING_TICKS) return;

    // A separate draw from the one that decides whether they go, so
    // turning the move chance up does not also change where people
    // end up — the seventeenth standing rule's lesson, where a floor
    // and a rate were conflated and produced a warzone.
    const destination = destinationFor(worldState, npc, shared, {
      draw: seededDraw([seed, 'destination', tick, index]),
      affinityWeight: AFFINITY_WEIGHT,
    });
    if (!destination) return;

    const homes = shared.vacancies.get(destination.community.id) ?? [];
    if (homes.length === 0) return;

    const chance = MOVE_CHANCE * push.pressure * willingness(worldState, npc.id);
    // **`seededDraw`, not `seededUnit`.** `seededUnit` takes a NUMBER;
    // handed a string seed it coerces to 0 and returns 0 on every call
    // forever, so `0 >= chance` was false for everybody and this line
    // passed EVERY person through. `MOVE_CHANCE` has never gated
    // anything in this engine, which is why moves arrive as a whole
    // cohort at once rather than trickling: there was no per-person
    // randomisation left in the pass at all. `environment.js` carries
    // the same bug's post-mortem — 200 ticks of `clear` weather in
    // three cities — and this file had it in two places.
    if (seededDraw([seed, 'migrate', tick, index]) >= chance) return;

    const home = homes.shift();
    const row = relocate(worldState, {
      entityId: npc.id,
      toCommunityId: destination.community.id,
      toPropertyId: home,
      migrationType: push.type,
      reason: `unmet ${push.need}`,
      tick,
    });

    events.push({
      type: 'migration',
      severity: push.type === 'forced' ? 'moderate' : 'low',
      note: `left for community ${destination.community.id} — unmet ${push.need}`,
      tick,
      affected_entity_ids: [npc.id],
      global_effects: {
        migrationId: row.id,
        from: row.from_location_id,
        to: row.to_location_id,
        migrationType: row.migration_type,
      },
    });
  });

  return events;
}

// ---------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------

function movesIn(worldState, communityId, options = {}) {
  const { sinceTick = null } = options;
  return (worldState.migrationEvents || []).filter(
    (m) => (m.to_location_id === communityId || m.from_location_id === communityId)
      && (sinceTick === null || m.tick >= sinceTick),
  );
}

//: The window a migration RATE is measured over. A cumulative count is
//: not a rate — the same reasoning `crime.DANGER_WINDOW_TICKS` records.
const RATE_WINDOW_TICKS = 365;

// Net moves per 1,000 residents over the last year, or null when the
// area has nobody in it. Positive means people are arriving.
function netRatePer1k(worldState, communityId, options = {}) {
  const { tick = worldState.tick ?? 0, window = RATE_WINDOW_TICKS } = options;
  const population = areaStats.residentsOf(worldState, communityId).length;
  if (population === 0) return null;

  const recent = movesIn(worldState, communityId, { sinceTick: tick - window });
  const arrived = recent.filter((m) => m.to_location_id === communityId).length;
  const left = recent.filter((m) => m.from_location_id === communityId).length;
  return Math.round(((arrived - left) / population) * 1000 * 100) / 100;
}

module.exports = {
  MIGRATION_TYPES,
  TYPES_NOT_MODELLED,
  TYPES_MODELLED,
  PUSH_BY_NEED,
  PUSH_FLOOR,
  PULL_MARGIN,
  MOVE_CHANCE,
  SETTLING_TICKS,
  RATE_WINDOW_TICKS,
  reseedIds,
  generateRegion,
  regionOfCity,
  civilizationOfCity,
  displacedResidentsOf,
  displacedResidentShareFor,
  pushFor,
  willingness,
  WORK_WEIGHT,
  POVERTY_PUSH_FLOOR,
  POVERTY_PUSH_WEIGHT,
  desirability,
  workByCommunity,
  povertyByCommunity,
  vacanciesByCommunity,
  destinationFor,
  affinityFor,
  AFFINITY_WEIGHT,
  record,
  relocate,
  runMigration,
  movesIn,
  netRatePer1k,
};
