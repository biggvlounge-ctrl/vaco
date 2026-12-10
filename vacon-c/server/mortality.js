// server/mortality.js
//
// Age, disease, and death — the life scale.
//
// **What was wrong before this.** `property.age` was the only thing in
// the engine that incremented: buildings decayed on a lifecycle and
// people were immortal. §2's headline promise is that the world
// continues without the player and that NPCs "have children" and
// "die"; births were real and deaths were not. A persistent world
// where nobody dies has no generational history, so §51's player
// legacy had nothing to outlive the player, §56's families only ever
// grew, and `npcs.generation` — a column the schema put there on
// purpose — stayed 1 forever.
//
// ---------------------------------------------------------------------
// Four decisions, and why each is the one most consistent with the
// engine that already exists
//
// **1. Death moves the row; it is not a flag.** A dead NPC leaves
// `worldState.npcs` for `worldState.deceased`. The alternative was a
// status flag, and it was measured before being rejected: **17 call
// sites across 7 modules iterate `worldState.npcs`.** A flag needs all
// 17 to check it, forever, and the first one anybody forgets is a dead
// person drawing a wage, casting a vote or holding an opinion — the
// exact class of silent defect this repo keeps finding. Moving the row
// makes a corpse structurally incapable of any of that, and changes
// none of the 17.
//
// The cost, stated: anything that legitimately wants the dead —
// history, lineage, inheritance — must read `deceased` explicitly. That
// is a small number of deliberate call sites rather than a large number
// of accidental ones.
//
// **2. Age is computed, never stored.** `entities.created_tick` exists
// and a tick is a day (`TICK_INTERVALS` in `behavior.js`), so age is
// `(tick - created_tick) / 365`. Standing rule 3 forbids storing a
// rollup that can be computed, and `npcs` has no age column anyway —
// which turns out to be the schema being right rather than incomplete.
//
// **3. Disease is an environmental condition.** `runEnvironmentPhase`
// already carries `worldState.activeConditions`, and a drought is
// already a condition that cascades into resources, the economy, and
// out into social and migration effects — `test/drought-cascade.test.js`
// drives exactly that. An epidemic is the same mechanism pointed at
// people instead of supply. Building a separate disease subsystem would
// have meant a second way to say "something bad is affecting this
// region", and two mechanisms for one idea is how they drift apart.
//
// **4. Every death is a seeded draw.** §88 requires that the same seed
// and the same rules give the same world, and `contest.js` already
// resolves bouts from `hashSeed`/`seededUnit` so a settled result can
// be re-verified. A world whose contests replay and whose deaths do
// not is not reproducible. Those two functions moved to
// `server/seeded.js` for this, unchanged.
//
// ---------------------------------------------------------------------
// What the risk curve is, and what it is not
//
// No source document gives a hazard function, a lifespan, or a disease
// model, so the shape below is interpretive and flagged. What is NOT
// invented is which traits feed it: the `health` family —
// **Immune Response, Nutrition Status, Chronic Conditions, Sleep
// Quality** — is four traits that were generated on every NPC and read
// by nothing, exactly like `combat` and `sports` before `contest.js`
// was written. This is that pattern again: grow a system around traits
// that already exist rather than inventing new ones.
//
// Read through `getLiveEntity`, always (standing rule 9) — the
// denormalised sheet is a birth value that never refreshes, and a
// frozen plausible number is far harder to spot than a null.

'use strict';

const { seededDraw } = require('./seeded.js');
const economy = require('./economy.js');
const entityTraits = require('./entityTraits.js');
const worldStore = require('./worldStore.js');
const membership = require('./membership.js');
const behavior = require('./behavior.js');
const succession = require('./succession.js');

// `knowledge.js`/`statecraft.js`/`trade.js`/`media.js` each carry their
// own copy of exactly this lookup, for exactly the same reason:
// communities carry the real `city_id`, NPCs carry only `communityId`,
// and this file has no cause to reach into a sibling module's
// internals to save three lines.
function cityOf(worldState, npc) {
  const community = (worldState.communities || []).find((c) => c.id === npc.communityId);
  return community?.city_id ?? null;
}

// A tick is a day — `behavior.js` chooses that and says so, and
// `worldState.tickIntervals` overrides it wholesale. This is the same
// choice expressed as a year, so the two cannot disagree silently.
const TICKS_PER_YEAR = 365;

// **There is no minimum age of death, and removing it was a
// correction.** The first version of this file had a
// `MIN_NATURAL_DEATH_AGE` of 40 below which risk was exactly zero, so
// no child could die of anything except violence. That is a rule about
// people, and in a collapse setting the truth is a rule about
// circumstances: a famine kills the young first, an epidemic does not
// check anybody's age, and a settlement with no clean water loses
// infants before it loses elders.
//
// So risk is continuous from birth and every term below is either the
// person's own condition or their environment. The only hard bound
// left is the far end.
const MAX_AGE = 110;

//: Flagged interpretive: the always-present annual risk at any age in a
//: safe, fed, disease-free environment — accident and misadventure.
//: 0.0008 is roughly one in twelve hundred a year, which is small
//: enough that a healthy protected population is stable and large
//: enough that "nobody ever dies for no reason" is not a promise the
//: engine makes.
const BASE_ANNUAL_RISK = 0.0008;

//: How sharply age alone tells. `(age / MAX_AGE) ** 6` is chosen so
//: that the curve is recognisably human without pretending to be an
//: actuarial table: negligible in childhood (1 in 30,000 at 20),
//: noticeable in middle age (1 in 450 at 40), serious in old age (1 in
//: 15 at 70, 1 in 3 at 90) and certain at 110.
const AGE_EXPONENT = 6;

//: How hard a scarce environment kills. At 0.25 a settlement in TOTAL
//: famine carries a 25% annual death risk on top of everything else —
//: severe, survivable for a while, fatal if it does not end.
const SCARCITY_WEIGHT = 0.25;

//: **And the curve between nothing and total famine, which was linear
//: and should not have been.** Measured on a built world running for
//: 2,000 ticks: the population fell steadily and deaths ran at about
//: 11% a year, seven times a plausible pre-modern rate. The cause was
//: not the model's shape but this term's weight in the middle of its
//: range — a chronic shortfall of 0.74 added 0.185 to EVERY person's
//: annual risk, so a five-year-old and a thirty-year-old both died at
//: ~25% a year and the age curve was completely swamped.
//:
//: Cubed, a mild shortage barely registers, a serious one hurts, and
//: total famine is exactly as lethal as it was — `1 ** 3` is 1, so
//: the documented figure at the extreme (a 1-in-4 annual risk for a
//: starving child) is unchanged, which is what makes this a
//: calibration fix rather than a redesign. The shape the owner asked
//: for — no limits, everything environment-based — is untouched.
const SCARCITY_EXPONENT = 3;

// The environment's contribution to annual risk, 0..SCARCITY_WEIGHT.
function scarcityRisk(scarcity) {
  const bounded = Math.max(0, Math.min(1, scarcity));
  return (bounded ** SCARCITY_EXPONENT) * SCARCITY_WEIGHT;
}

//: Which resources are a matter of life and death. Scarcity in
//: anything else is an economic problem; scarcity in these is a
//: mortality one. Named rather than "every resource" because a world
//: short of iron is not a world that is dying.
const SURVIVAL_RESOURCES = ['food', 'water', 'medicine'];

// Task #195 — "technology-reemergence consequences broadened beyond
// media." Every real `technology.ERA_NAMES` consumer before this one
// (`media.js` itself, `weapons.js#manufactureAmmunition`,
// `ecosystemLinks.js`) is about communication or manufacturing;
// nothing reads the era ladder for a population-wide health outcome,
// confirmed by a direct grep before writing this. Germ theory,
// antiseptic surgery and public sanitation are real, well-documented
// 19th-century advances that arrived alongside industrial capacity —
// the identical real-world coincidence `weapons.MANUFACTURING_ERA`
// already anchors on for a different reason (a cartridge factory's
// own industrial capacity), so this picks the same era rather than
// inventing a second, disagreeing threshold for "when does real
// technology start mattering." The reduction itself has no cited
// figure — flagged interpretive, same posture `minReemergenceFor`
// and every other un-sourced constant in this engine already holds —
// and deliberately modest (20%), the same caution
// `nightLightsPacks.activityMultiplierFor`'s own bounded compounding
// already takes against overwhelming a real measured baseline.
const MEDICAL_TECHNOLOGY_ERA = 'industrialization';
const MEDICAL_TECHNOLOGY_DISEASE_MULTIPLIER = 0.8;

// Task #214 -- a fourth, independent real signal, compounding rather
// than replacing, the identical posture the technology-era term right
// above it already takes. `healthBaseline` is a real fact about how
// sick this city's population already is; `capacityRatings
// .medicalCapacityOf` is a different real fact about how much of this
// city's real hospital infrastructure actually exists to treat it --
// a hospital building existing is not the same claim as it having
// real capacity for who lives here, and only the gap between them
// moves this term. Flagged interpretive, same reasoning
// `MEDICAL_TECHNOLOGY_DISEASE_MULTIPLIER` just gave for its own
// un-sourced figure, and bounded the same deliberately modest way:
// at full real capacity (1) this multiplies by exactly 1 -- no
// change -- and only degrades toward `1 + WEIGHT` as real capacity
// falls toward 0.
const MEDICAL_CAPACITY_PRESSURE_WEIGHT = 0.5;

// The recorded causes. `violence` and `disease` are the two the player
// will actually see; `age` is the background rate.
const DEATH_CAUSES = ['age', 'disease', 'deprivation', 'violence'];

// Which of the three passive terms was the biggest contributor. Not a
// draw: the cause should be an explanation of the death, and a
// randomly attributed one makes the world's own history unreliable.
function causeFor({ age, pressure = 1, scarcity = 0 }) {
  const ageRisk = age === null || age === undefined ? 0 : (age / MAX_AGE) ** AGE_EXPONENT;
  const environmentRisk = scarcityRisk(scarcity);
  // Disease is expressed as a multiplier rather than a term, so its
  // contribution is how much it added to everything else.
  const diseaseRisk = (pressure - 1) * (BASE_ANNUAL_RISK + ageRisk + environmentRisk);

  if (diseaseRisk >= environmentRisk && diseaseRisk >= ageRisk && pressure > 1) return 'disease';
  if (environmentRisk > ageRisk) return 'deprivation';
  return 'age';
}

// -- age ----------------------------------------------------------------

// Age in years, computed. Returns null when the entity has no
// `created_tick` — **unknown, not zero.** A newborn and an entity whose
// creation was never recorded are different things, and treating the
// second as age 0 would make it immortal by accident.
function ageInYears(worldState, entity, tick = worldState.tick ?? 0) {
  if (!entity) return null;
  // **`createdTick`, camelCase — and the first version of this read
  // `created_tick` and would have returned null for every NPC alive.**
  // `created_tick` is the DATABASE column; `generateNPC` sets
  // `createdTick` in memory, and `migrate.js` maps one to the other.
  // Reading the column name here is standing rule 6 in its purest
  // form: the signal would have returned nothing forever, every risk
  // would have been 0, nobody would ever have died, and a fixture
  // written with the same wrong spelling would have made every test
  // pass. Caught by reading migrate.js, not by a test.
  //
  // Only the in-memory spelling is accepted. Supporting both would
  // hide the next instance of the same mistake.
  const created = Number(entity.createdTick);
  if (!Number.isFinite(created)) return null;
  const days = Math.max(0, tick - created);
  return Math.round((days / TICKS_PER_YEAR) * 100) / 100;
}

// -- health -------------------------------------------------------------

// A 0..1 multiplier on mortality risk, from the four `health` traits.
// Above 1 means frailer than average, below 1 means hardier.
//
// **`Chronic Conditions` is inverted and that is not a typo.** High
// immune response, nutrition and sleep are all good; high chronic
// conditions are bad. Averaging all four as if they pointed the same
// way would have made the sickest people the most robust, which is the
// kind of sign error that produces a plausible number and no error.
function vitalityOf(worldState, entityId) {
  const live = entityTraits.getLiveEntity(worldState, entityId);
  if (!live) return 1;
  const trait = (family, name, fallback = 50) => {
    const value = Number(live.traits?.[family]?.[name]);
    return Number.isFinite(value) ? value : fallback;
  };

  const good = (
    trait('health', 'Immune Response')
    + trait('health', 'Nutrition Status')
    + trait('health', 'Sleep Quality')
    + trait('physical', 'Recovery Rate')
  ) / 4;
  const bad = trait('health', 'Chronic Conditions');

  // Centred so that an all-50 person has a multiplier of exactly 1.
  // `good` above 50 lowers risk, `bad` above 50 raises it, each by at
  // most half.
  const fromGood = 1 - ((good - 50) / 100);
  const fromBad = 1 + ((bad - 50) / 100);
  return Math.max(0.1, fromGood * fromBad);
}

// -- disease ------------------------------------------------------------

// An epidemic, expressed as the environmental condition it is. Added
// to `worldState.activeConditions` so `runEnvironmentPhase` ages and
// clears it exactly like a drought, and so a world description that
// lists conditions lists this one too.
//
// `mortalityMultiplier` is what makes it lethal. A condition without
// one is an ordinary environmental event and mortality ignores it, so
// existing conditions do not silently start killing people.
//
// **`cityId`, not `communityId`.** This used to take `communityId` and
// nothing ever passed one — `infrastructure.js`'s one real caller sat
// right next to a sibling branch that scopes its own condition with
// `cityId: row.city_id` and never passed the equivalent here, so every
// outbreak an infrastructure failure caused was silently world-wide.
// Renamed to match the scope every other condition in this engine
// already uses (`environment.js`'s weather, `infrastructure.js`'s own
// outage conditions) — a city is the real unit a hospital or a water
// system serves, not a community.
function addDiseaseOutbreak(worldState, options = {}) {
  const {
    name, mortalityMultiplier, ticksRemaining = 30,
    cityId = null, tick = worldState.tick ?? 0,
  } = options;

  if (!name) throw new Error('addDiseaseOutbreak requires a name');
  if (!Number.isFinite(mortalityMultiplier) || mortalityMultiplier < 1) {
    throw new Error(
      'addDiseaseOutbreak requires a finite mortalityMultiplier of at least 1 — '
      + 'a disease that lowers mortality is not a disease',
    );
  }

  const condition = {
    conditionType: 'disease',
    name,
    mortalityMultiplier,
    ticksRemaining,
    cityId,
    startedTick: tick,
  };
  worldState.activeConditions.push(condition);
  return condition;
}

// The combined multiplier from every active disease. Multiplied rather
// than summed: two epidemics at once are worse than either, and
// summing would let three mild outbreaks add up to certain death.
//
// **`cityId` narrows the reading, the same optional parameter
// `survivalScarcity` already takes and with the same filter shape** —
// without it this reads every outbreak anywhere, which is right for
// "is this world sick" and wrong for "is this city". A world-wide
// drought making every city read as starving was the bug that gave
// `survivalScarcity` its own `cityId`; an outbreak scoped to one city
// raising every city's death rate is the same bug one file over.
function diseasePressure(worldState, cityId = null) {
  // **A real CDC PLACES baseline, when this city has one — 1
  // (ordinary, unmeasured) otherwise.** `worldgen.js` sets
  // `city.healthBaseline` from a real tract's prevalence when a
  // population pack covers it; nothing here invents a number for a
  // city that was never measured.
  const city = cityId !== null ? (worldState.cities || []).find((c) => c.id === cityId) : null;
  const baseline = Number(city?.healthBaseline);
  let pressure = Number.isFinite(baseline) ? baseline : 1;
  // **A second, independent real baseline — overdose mortality —
  // compounds rather than replaces.** `worldgen.js` sets
  // `city.overdoseBaseline` from a real county's CDC/NCHS overdose
  // death rate when a population pack covers it; see
  // `populationPacks.js`'s own header on why this is a second input
  // to the same mechanism, not a new one.
  const overdoseBaseline = Number(city?.overdoseBaseline);
  if (Number.isFinite(overdoseBaseline)) pressure *= overdoseBaseline;
  // **A third, independent real signal — technology reemergence —
  // compounds rather than replaces, the identical posture the
  // overdose baseline just took.** See this file's own
  // `MEDICAL_TECHNOLOGY_ERA` header for why this era and why this is
  // the real population-wide consequence task #195 closes. A world
  // with no real civilization that has reached it (every existing
  // fixture, and every freshly generated world before it climbs the
  // ladder) sees no change at all.
  //
  // Required lazily, the identical reason `weapons.js`'s own
  // `manufactureAmmunition` requires `media.js` inside its function
  // rather than at the top: `crime.js` requires `mortality.js` at its
  // own top level, and `media.js` requires `migration.js`, which
  // requires `crime.js` — a real four-module cycle
  // (crime → mortality → media → migration → crime) that a top-level
  // require here completed, leaving `crime.js`'s own exports
  // half-built for whichever of the two loaded first. Caught by the
  // full suite, not by this file's own tests, which never require
  // `crime.js` first.
  // eslint-disable-next-line global-require
  const media = require('./media.js');
  if (media.eraReached(worldState, MEDICAL_TECHNOLOGY_ERA, cityId)) {
    pressure *= MEDICAL_TECHNOLOGY_DISEASE_MULTIPLIER;
  }
  // **A fourth, independent real signal — real hospital capacity,
  // distinct from presence.** `cityId === null` reads every city's
  // outbreaks at once (the world-wide reading this function's own
  // header already documents), which has no one real city's capacity
  // to read — skipped the same way the baseline terms above already
  // default to "unmeasured" rather than inventing one. Lazily
  // required: `capacityRatings.js#coronerCapacityOf` reads
  // `policing.js`, which requires `crime.js`, which requires this file
  // at its own top level — the identical cycle `media.js` above this
  // already breaks the same way.
  if (cityId !== null) {
    // eslint-disable-next-line global-require
    const capacityRatings = require('./capacityRatings.js');
    const medicalCapacity = capacityRatings.medicalCapacityOf(worldState, cityId);
    if (Number.isFinite(medicalCapacity)) {
      pressure *= 1 + (1 - medicalCapacity) * MEDICAL_CAPACITY_PRESSURE_WEIGHT;
    }
  }
  for (const condition of worldState.activeConditions || []) {
    if (cityId !== null && condition.cityId !== cityId) continue;
    const multiplier = Number(condition.mortalityMultiplier);
    if (!Number.isFinite(multiplier) || multiplier <= 1) continue;
    pressure *= multiplier;
  }
  return pressure;
}

// -- the risk -----------------------------------------------------------

// How short of the essentials a world is, as 0..1. Zero when food,
// water and medicine are all at or better than balance; 1 when they
// are all as scarce as `getScarcity` can report.
//
// **The worst of the three, not the average.** A settlement with
// plenty of food and no water at all is dying, and averaging would
// report it as coping. Scarcity in one essential is not offset by
// abundance in another.
// **`cityId` is optional and narrows the reading to one settlement.**
// Without it this takes the worst survival resource ANYWHERE, which is
// the right answer for "is this world in famine" and the wrong one for
// "is this city". It started mattering when weather became city-scoped:
// one city's drought made every city read as starving.
function survivalScarcity(worldState, cityId = null) {
  let worst = 0;
  for (const resource of worldState.resources || []) {
    if (!SURVIVAL_RESOURCES.includes(resource.resource_type)) continue;
    if (cityId !== null && resource.city_id !== cityId) continue;
    // `getScarcity` is 0..100 with 50 as demand meeting supply, so
    // only the half above balance is a shortage.
    const scarcity = economy.getScarcity(resource);
    const shortage = Math.max(0, (scarcity - 50) / 50);
    if (shortage > worst) worst = shortage;
  }
  return Math.min(1, worst);
}

//: How much somebody's own hardiness offsets a hostile environment.
//: At 0.5, a person at 100 across the `environmental` family takes
//: HALF the deprivation risk an average person does, and one at 0 takes
//: half again as much.
//:
//: **Centred on the average person, not on zero**, which is the
//: difference between a trait that spreads a population out and one
//: that quietly recalibrates the world. The first version multiplied by
//: `1 - hardiness * WEIGHT`, so an ordinary person took 75% of the
//: environment risk they used to and every world this engine had ever
//: balanced got 25% safer the moment a trait started being read. A
//: modifier must leave the mean where it found it; only the spread is
//: its business. `technology.learningOf`, `barter.agreedPrice` and
//: `infrastructure.effectiveMaintenance` all centre the same way.
//:
//: **This is the `environmental` family's only real home**, and it is
//: the right one: Weather Tolerance, Wilderness Survival and
//: Contamination Resistance are literally about surviving conditions,
//: and deprivation death is the one thing in this engine that
//: conditions cause. It modulates the ENVIRONMENT term only — being
//: hardy does not make somebody younger, and the age curve is
//: untouched.
const HARDINESS_WEIGHT = 0.5;

// 0..1, where 1 is somebody who copes with anything and 0.5 is
// ordinary. An entity with no trait rows reads as ordinary rather than
// as frail — unknown is not a zero.
function hardinessOf(worldState, entityId) {
  const live = entityTraits.getLiveEntity(worldState, entityId);
  if (!live) return 0.5;
  const trait = (name) => {
    // `?? 50` rather than `|| 50`: a real 0 is somebody who cannot cope
    // at all, and `||` would upgrade them to average.
    const value = Number(live.traits?.environmental?.[name] ?? 50);
    return Number.isFinite(value) ? value : 50;
  };
  return Math.max(0, Math.min(1, (
    trait('Weather Tolerance') + trait('Wilderness Survival') + trait('Contamination Resistance')
  ) / 300));
}

// What the environment term is multiplied by. 1 for an ordinary
// person, so the world's calibration is untouched by this existing.
function hardinessFactor(worldState, entityId) {
  const hardiness = hardinessOf(worldState, entityId);
  return Math.max(0, 1 - (hardiness - 0.5) * 2 * HARDINESS_WEIGHT);
}

// Annual probability of death, before the seeded draw.
//
// **Continuous from birth, with no minimum age.** Three additive
// terms, then two multipliers:
//
//   base         accident and misadventure, at any age
//   + age        `(age / MAX_AGE) ** 6`, negligible young, certain at 110
//   + scarcity   the environment: no food, no water, no medicine
//   × disease    an epidemic makes everything more lethal
//   × vitality   the person's own health traits
//
// Every term except the age one is about circumstances rather than
// years, which is what makes a famine kill children and an epidemic
// ignore birthdays.
function annualDeathRisk(worldState, entityId, options = {}) {
  const { age, pressure = 1, scarcity = 0 } = options;
  // Unknown age is unknown risk, not zero risk — but an entity with no
  // recorded creation still faces its environment, so the age term is
  // the only one dropped.
  const years = age === null || age === undefined ? null : age;
  if (years !== null && years >= MAX_AGE) return 1;

  const ageRisk = years === null ? 0 : (years / MAX_AGE) ** AGE_EXPONENT;
  // **Hardiness offsets the ENVIRONMENT term only.** Being able to
  // cope with weather, wilderness and contamination is exactly what
  // reduces the risk that a hostile place poses — and it does not make
  // anybody younger, so the age curve is untouched by it.
  const environmentRisk = scarcityRisk(scarcity) * hardinessFactor(worldState, entityId);
  const vitality = vitalityOf(worldState, entityId);

  const risk = (BASE_ANNUAL_RISK + ageRisk + environmentRisk) * pressure * vitality;
  return Math.max(0, Math.min(1, risk));
}

// -- dying --------------------------------------------------------------

// The one place a death happens, whatever caused it. Violence,
// disease and age all come through here so that there is exactly one
// definition of what being dead means.
function recordDeath(worldState, options = {}) {
  const {
    entityId, cause, tick = worldState.tick ?? 0, killerId = null, detail = null,
  } = options;

  if (!DEATH_CAUSES.includes(cause)) {
    throw new Error(`recordDeath: cause must be one of ${DEATH_CAUSES.join(', ')}`);
  }

  const index = worldState.npcs.findIndex((n) => n.id === entityId);
  if (index === -1) {
    // Already dead, or never alive. Both are refused rather than
    // silently ignored: a second death for one person would write a
    // second historical record and a second event, and a world that
    // reports two deaths for one person is worse than one that throws.
    throw new Error(`recordDeath: entity ${entityId} is not among the living`);
  }

  const [npc] = worldState.npcs.splice(index, 1);
  const age = ageInYears(worldState, npc, tick);
  // **`status` and nothing else.** The first version also set
  // `died_tick` and `death_cause` on the row, and `npcs` has neither
  // column — the same mistake `endEmployment` made with `end_tick` a
  // few hours earlier: fields the engine sets that the database cannot
  // hold, which vanish on the next restore and read as durable until
  // somebody checks.
  //
  // `entities.status` IS a real column, so the FACT of death persists.
  // The tick and the cause live in the historical record below, which
  // is where a death belongs anyway — see `deathRecordFor`.
  npc.status = 'deceased';
  worldState.deceased.push(npc);

  // **Moving the row does not reach into other tables, and this is the
  // one that had to be cleaned up by hand.** Leaving an
  // `entity_organization_memberships` row behind leaves a dead person
  // counted in every organization headcount and in every per-area gang
  // membership rate, forever — the same class of thing moving the row
  // out of `npcs` was chosen to make structurally impossible, except
  // that a join table has no `npcs` to be absent from.
  membership.releaseDeceased(worldState, entityId);
  // The same for a routine, and for the same reason: a schedule left
  // behind fires forever for somebody who is not there. See
  // behavior.releaseDeceased.
  behavior.releaseDeceased(worldState, entityId);

  // **And the estate is settled**, which is the decision this file
  // deliberately declined to make. `endEmployment`'s own comment here
  // said ending a contract because somebody died "is a decision about
  // inheritance and succession, and inventing it here would put a
  // second, quieter answer next to whatever gets built for that".
  // `server/succession.js` is that, and it is called from this one
  // choke point for the same reason the two releases above are: a
  // death can arrive through `runMortality`, `killEntity` or a
  // scenario, and a cleanup wired into the tick would miss two of the
  // three.
  const estate = succession.settleEstate(worldState, { entityId, tick });

  // **There is no separate `entities` array to update.** `migrate.js`
  // derives every `entities` row FROM `worldState.npcs` (and the other
  // tier arrays), so setting `npc.status` above IS setting the entity's
  // status. The first version of this looked up `worldState.entities`
  // and would have been dead code that read as a durability guarantee.
  npc.updatedTick = tick;

  // Interpretive: a violent death is more consequential to a
  // community's memory than a peaceful one at 90. Computed once and
  // reused below for the grief memory's own importance/emotion —
  // task #217's own reuse-the-number-this-event-already-produced
  // reasoning, see `grief.js`'s header.
  const significance = cause === 'violence' ? 70 : cause === 'disease' ? 55 : 30;

  // **A death is world history, not a private fact**, which is why it
  // goes into `historical_records` rather than a table of its own. §41
  // says the world remembers, and `historical_records` is already the
  // place that happens — `who`/`what`/`why` carry a death without a
  // single new column.
  const record = worldStore.addHistoricalRecord(worldState, {
    who: [entityId, ...(killerId === null ? [] : [killerId])],
    what: 'death',
    when_tick: tick,
    where_location_id: npc.home_property_id ?? null,
    why: cause,
    result: detail,
    consequences: null,
    future_effects: null,
    significance,
  });

  // **Task #217/#219: the family is told — immediately if anyone was
  // ever going to know right away, delayed if nobody was.** A violent
  // death always has a real witness (`killerId !== null`, by
  // construction of every real caller of `killEntity`); a natural
  // death somebody shared a home with is found the same way any death
  // in a household is. The one real case left — nobody there to see
  // it — goes through `undiscoveredDeaths.js` instead, which notifies
  // the family later, once something in the world actually finds
  // them, rather than the instant they died.
  // Required at call time — `characterCreation.js` (which both reach
  // through) requires `mortality.js` itself, so a top-level require
  // here would close that cycle. See `grief.js`'s own header for why
  // this reuses `significance` above rather than inventing a second
  // number for the same fact.
  // eslint-disable-next-line global-require
  const undiscoveredDeaths = require('./undiscoveredDeaths.js');
  const alone = killerId === null && undiscoveredDeaths.livesAlone(
    worldState, entityId, npc.home_property_id,
  );
  if (alone) {
    undiscoveredDeaths.recordUndiscovered(worldState, { entityId, cause, tick, significance });
  } else {
    // eslint-disable-next-line global-require
    const grief = require('./grief.js');
    grief.notifyFamily(worldState, { entityId, cause, killerId, tick, significance });
  }

  return {
    npc,
    age,
    cause,
    estate,
    event: {
      type: 'death',
      entityId,
      cause,
      age,
      ...(killerId === null ? {} : { killerId }),
      tick,
    },
  };
}

// The explicit violent path — for the Security phase, a contest that
// goes badly, or a player action. Separate from `runMortality` because
// a killing is something that HAPPENS, not a probability that resolves.
function killEntity(worldState, options = {}) {
  const { entityId, killerId = null, tick = worldState.tick ?? 0, detail = null } = options;
  const death = recordDeath(worldState, {
    entityId, cause: 'violence', killerId, tick, detail,
  });

  // Whoever did it remembers doing it. Standing rule 1's write-back
  // applies to the killer, not the victim — the victim has no further
  // decisions to make.
  if (killerId !== null) {
    worldStore.addMemory(worldState, {
      entityId: killerId,
      tick,
      memoryType: 'negative',
      category: 'conflict',
      description: `Killed entity ${entityId}.`,
      importance: 90,
      emotionLevel: -60,
      relatedEntityIds: [entityId],
    });
  }

  return death;
}

// -- the cross-cutting pass ---------------------------------------------

// Natural and disease mortality for the whole living population, once.
//
// **Runs in the cross-cutting slot after phase 8, like `flows.js` and
// `behavior.js`** — after Security, which is what can kill somebody
// violently, and before the Event and History phases, so a death
// becomes an event and a record on the tick it happened rather than
// the next one. The pipeline stays at eleven.
function runMortality(worldState, tick = worldState.tick ?? 0) {
  // **Per city, not once for the world.** A single world-wide reading
  // made one city's drought or outbreak starve and sicken every other
  // city too — the exact bug `survivalScarcity`'s own header already
  // named. Cached by city so a population of any size still computes
  // each real city's scarcity/pressure exactly once per tick.
  const byCity = new Map();
  const readingsFor = (cityId) => {
    if (byCity.has(cityId)) return byCity.get(cityId);
    const reading = { pressure: diseasePressure(worldState, cityId), scarcity: survivalScarcity(worldState, cityId) };
    byCity.set(cityId, reading);
    return reading;
  };

  const events = [];
  const deaths = [];

  // Iterated over a copy, because `recordDeath` splices the live array.
  // Mutating a collection while walking it skips the element after
  // every removal — half the population would be spared at random.
  for (const npc of [...worldState.npcs]) {
    const { pressure, scarcity } = readingsFor(cityOf(worldState, npc));
    const age = ageInYears(worldState, npc, tick);
    const annual = annualDeathRisk(worldState, npc.id, { age, pressure, scarcity });
    if (annual <= 0) continue;

    // A tick is a day, so the daily hazard is the annual one spread
    // across the year. Compounding it properly rather than dividing
    // would be more correct and less legible; at these magnitudes the
    // difference is under a percent of a percent, and the constant is
    // flagged interpretive anyway.
    const daily = annual / TICKS_PER_YEAR;
    if (seededDraw([npc.id, tick, 'mortality']) >= daily) continue;

    // **What killed them, attributed to the largest term.** A death in
    // a famine recorded as "age" would make a starving settlement look
    // like an ageing one, and the historical record is what §41 and
    // §51 read. Disease wins ties because an epidemic is the more
    // specific explanation when both are present.
    const cause = causeFor({ age, pressure, scarcity });
    const death = recordDeath(worldState, { entityId: npc.id, cause, tick });
    deaths.push(death);
    events.push(death.event);
  }

  // No single `pressure`/`scarcity` in the return any more — each city
  // can have its own now, and nothing reads a top-level value from
  // here, so reporting one would be exactly the computed-field-nobody-
  // reads pattern this project's own rules warn about.
  return { deaths, events };
}

// -- reading the dead ---------------------------------------------------

// When and how somebody died, read back from world history rather
// than from a field on the corpse. This is the read path that makes
// the historical record the durable answer instead of a write nobody
// consults.
function deathRecordFor(worldState, entityId) {
  return (worldState.historicalRecords || []).find(
    (r) => r.what === 'death' && Array.isArray(r.who) && r.who[0] === entityId,
  ) || null;
}

function isDeceased(worldState, entityId) {
  return (worldState.deceased || []).some((n) => n.id === entityId);
}

function getDeceased(worldState, entityId) {
  return (worldState.deceased || []).find((n) => n.id === entityId) || null;
}

// The population's age profile, computed. Useful to a dashboard and to
// anything that wants to know whether a world is ageing out.
function ageProfile(worldState, tick = worldState.tick ?? 0) {
  const ages = worldState.npcs
    .map((n) => ageInYears(worldState, n, tick))
    .filter((a) => a !== null);
  if (ages.length === 0) {
    return { living: worldState.npcs.length, dead: (worldState.deceased || []).length, meanAge: null };
  }
  const mean = ages.reduce((a, b) => a + b, 0) / ages.length;
  return {
    living: worldState.npcs.length,
    dead: (worldState.deceased || []).length,
    meanAge: Math.round(mean * 100) / 100,
    oldest: Math.max(...ages),
  };
}

module.exports = {
  TICKS_PER_YEAR,
  MAX_AGE,
  BASE_ANNUAL_RISK,
  AGE_EXPONENT,
  SCARCITY_WEIGHT,
  HARDINESS_WEIGHT,
  hardinessOf,
  hardinessFactor,
  SCARCITY_EXPONENT,
  scarcityRisk,
  SURVIVAL_RESOURCES,
  DEATH_CAUSES,
  MEDICAL_TECHNOLOGY_ERA,
  MEDICAL_TECHNOLOGY_DISEASE_MULTIPLIER,
  MEDICAL_CAPACITY_PRESSURE_WEIGHT,
  causeFor,
  survivalScarcity,
  ageInYears,
  vitalityOf,
  addDiseaseOutbreak,
  diseasePressure,
  annualDeathRisk,
  recordDeath,
  killEntity,
  runMortality,
  deathRecordFor,
  isDeceased,
  getDeceased,
  ageProfile,
};
