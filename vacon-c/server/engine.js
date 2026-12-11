// server/engine.js
//
// VACON-C — simulation engine, Phase 0/1 foundation. (Correct,
// official name; earlier docs call this project VACANCY.)
//
// Built from scratch against:
//   - VACANCY_CLAUDE_CODE_BUILD_PROMPT.md   (role, entity shape, tick counter)
//   - VACANCY_TRAIT_DATABASE_ATTACHMENT.md  (TRAIT_FAMILIES, ORGANIZATION_TRAIT_FAMILIES)
//   - VACANCY_POSTGRESQL_SCHEMA.sql         (entities/npcs/organizations/factions/
//                                             trait_definitions/entity_traits column
//                                             shapes — traits are generated here in
//                                             the 0-100, default-50 range those
//                                             tables expect, even though this file
//                                             is in-memory for now)
//
// Trait family/name data and raw value generation (TRAIT_FAMILIES,
// randomTraitValue(), generateTraitSheet()) live in traits.js — locked
// Day 1 step 1 (see dev-docs/phase-1-trait-split/).
//
// Trait STORAGE follows the trait_definitions/entity_traits
// definition/instance split from the schema — locked Day 1 step 2 (see
// dev-docs/phase-2-trait-definitions-migration/). traitDefinitions.js
// holds the definition catalog (spanning individual, organization —
// step 5, and family — step 6 tiers); entityTraits.js generates and
// serializes entity_traits rows for any of them.
//
// WorldState also carries the three Key write-back targets (Section
// 4.3 / standing rule 1) — memories, relationships, entityKnowledge —
// via worldStore.js, plus applyKeyModifier() below for the "World
// state" leg specifically (entity_traits.key_modifier). Locked Day 1
// step 4 (see dev-docs/phase-4-key-resolvers/).
//
// Real resource tracking + supply/demand economy (resources,
// marketListings, individualFinances) live in economy.js — locked Day
// 1 step 7 (see dev-docs/phase-7-economy/); engine.js wraps its
// functions the same way it wraps entityTraits.js/worldStore.js.
//
// The 11-phase tick pipeline (Environment -> ... -> Reemergence) lives
// in tick.js — locked Day 1 step 8 (see dev-docs/phase-8-tick-pipeline/).
// tick.js does NOT require this file (avoids a circular dependency,
// since this file requires tick.js to expose advanceTick()) — it goes
// straight to entityTraits.js/keys.js/worldStore.js/economy.js.
//
// All of these are flat arrays mirroring their literal tables, so the
// eventual Postgres migration (step 9) is a straight data copy, not a
// reshape. generateNPC()'s public output (npc.traits, the nested
// { family: { name: value } } shape) is unchanged for existing
// consumers throughout all of this — only internal storage moved.
//
// Do not add actual Postgres persistence in this file — that's step 9,
// intentionally separate.

'use strict';

const { TRAIT_FAMILIES, generateTraitSheet } = require('./traits.js');
const {
  TRAIT_DEFINITIONS, INDIVIDUAL_DEFINITIONS, ORGANIZATION_DEFINITIONS, FAMILY_DEFINITIONS,
} = require('./traitDefinitions.js');
const {
  generateEntityTraits, traitsToSheet, getEntityTraitsForEntity,
  applyKeyModifier: applyKeyModifierTo, getLiveEntity: getLiveEntityFrom,
} = require('./entityTraits.js');
const economy = require('./economy.js');
const investments = require('./investments.js');
const tick = require('./tick.js');
const players = require('./players.js');
const leadership = require('./leadership.js');
const plays = require('./plays.js');
const disposition = require('./disposition.js');
const interrogation = require('./interrogation.js');
const espionage = require('./espionage.js');
const honeypot = require('./honeypot.js');
const heists = require('./heists.js');
const hiddenCaches = require('./hiddenCaches.js');
const party = require('./party.js');
const travel = require('./travel.js');
const migration = require('./migration.js');
const camps = require('./camps.js');
const nomadic = require('./nomadic.js');
const membership = require('./membership.js');
const migrationDynamics = require('./migrationDynamics.js');
const vehicles = require('./vehicles.js');
const tribeWealth = require('./tribeWealth.js');
const tacticalAdvisor = require('./tacticalAdvisor.js');
const craftingAdvisor = require('./craftingAdvisor.js');
const statCards = require('./statCards.js');
const trainingAdvisor = require('./trainingAdvisor.js');
const fiscalPolicy = require('./fiscalPolicy.js');
const prisonLabor = require('./prisonLabor.js');
const conscription = require('./conscription.js');
const weaponsPolicy = require('./weaponsPolicy.js');
const infrastructureSabotage = require('./infrastructureSabotage.js');
const informalUtilities = require('./informalUtilities.js');
const fugitives = require('./fugitives.js');
const influence = require('./influence.js');
const characterCreation = require('./characterCreation.js');
const musicGenres = require('./musicGenres.js');
const collapseMarkets = require('./collapseMarkets.js');
const enclaves = require('./enclaves.js');
const bunkerPrep = require('./bunkerPrep.js');
const mainCharacters = require('./mainCharacters.js');
const recurringCharacters = require('./recurringCharacters.js');
const missionTriggers = require('./missionTriggers.js');
const contacts = require('./contacts.js');
const bluff = require('./bluff.js');
const gossip = require('./gossip.js');
const students = require('./students.js');
const territory = require('./territory.js');
const redZone = require('./redZone.js');
const investigation = require('./investigation.js');
const missions = require('./missions.js');
const missionResolution = require('./missionResolution.js');
const incarceratedFamily = require('./incarceratedFamily.js');
const orgMergers = require('./orgMergers.js');
const joinNegotiation = require('./joinNegotiation.js');
const property = require('./property.js');
const culture = require('./culture.js');
const flows = require('./flows.js');
const contest = require('./contest.js');
const control = require('./control.js');
const savedLocations = require('./savedLocations.js');
const extortion = require('./extortion.js');
const businesses = require('./businesses.js');
const drugTrade = require('./drugTrade.js');
const meetings = require('./meetings.js');
const landmarks = require('./landmarks.js');
const salvage = require('./salvage.js');
const produce = require('./produce.js');
const agribusiness = require('./agribusiness.js');
const wiretapping = require('./wiretapping.js');
const eliteOperations = require('./eliteOperations.js');
const discovery = require('./discovery.js');
const weapons = require('./weapons.js');
const companions = require('./companions.js');
const casino = require('./casino.js');
const loanSharking = require('./loanSharking.js');
const dialogue = require('./dialogue.js');
const knowledge = require('./knowledge.js');
const barter = require('./barter.js');
const mortality = require('./mortality.js');
const areaStats = require('./areaStats.js');
const worldStore = require('./worldStore.js');
const tutorialMissions = require('./tutorialMissions.js');
const events = require('./events.js');
const ecosystemLinks = require('./ecosystemLinks.js');
const behavior = require('./behavior.js');
const actions = require('./actions.js');
const politics = require('./politics.js');
const policing = require('./policing.js');
const surveillance = require('./surveillance.js');
const media = require('./media.js');
const communityPower = require('./communityPower.js');
const objectives = require('./objectives.js');

// ---------------------------------------------------------------------------
// In-memory WorldState
// ---------------------------------------------------------------------------
// This mirrors what the Build Prompt/Roadmap call "Phase 0 — Repo prep":
// an in-memory WorldState that /api/* reads and writes (no such routes
// file exists in any handoff yet — flagged since step 1). Every array
// here is a flat, row-shaped mirror of its literal table, not a
// per-entity map — server/migrate.js (step 9) copies them straight
// into a real Postgres instance for exactly that reason.
const WorldState = {
  tick: 0,
  npcs: [],
  organizations: [],
  families: [],
  familyMemberships: [],
  // Real resource tracking + supply/demand economy, step 7 — resources
  // and marketListings start empty until generateResource()/
  // generateMarketListing() populate them; individualFinances likewise
  // via generateIndividualFinances() (getFamilyWealth(), step 6, was
  // waiting on this).
  resources: [],
  marketListings: [],
  individualFinances: [],
  // `investments` — genuinely unbuilt rather than deferred (see
  // economy.js's own header and investments.js). Real money an
  // entity puts into another, growing an organization's real assets
  // and paying a real, bounded dividend back.
  investments: [],
  // Employment, added 12 Sep 2026 when `employment_records` stopped
  // being a table nothing touched. Payroll runs inside the Economy
  // phase — the pipeline stays at eleven.
  employmentRecords: [],
  // Politics, same day and the same reason: six tables the schema
  // defined and no engine module touched. A government is an
  // organization subtype (standing rule 4, and the schema's own
  // primary key), so `governments` keys off an organization id rather
  // than owning one. `server/politics.js`; runs inside the
  // Organization phase.
  // What people believe, and how strongly. Built after politics,
  // because `public_opinion`'s schema comment asks for a rollup from
  // "beliefs/entity_knowledge" and beliefs was a dead table at the
  // time. `server/beliefs.js`.
  // **The dead leave `npcs` for here.** Not a status flag: 17 call
  // sites across 7 modules iterate `worldState.npcs`, and a flag would
  // need all 17 to check it forever — the first one anybody forgets is
  // a dead person drawing a wage or casting a vote. Moving the row
  // makes that structurally impossible. `server/mortality.js`.
  deceased: [],
  // Typed crime incidents. §9's MASTER BLOCK KEY asks for seven crime
  // categories per area and `communities.crime` is one aggregate
  // NUMERIC that nothing updates — so "crime by type" had nothing to
  // count and no way to attribute it to a place. An incident carries
  // category, perpetrator, victim and the community it happened in,
  // which is four things no existing table holds together.
  // `server/crime.js`; generated inside the Security phase.
  crimeIncidents: [],
  // Who belongs to which organization. `entity_organization_memberships`
  // was in the schema from the first version and `urbanSystems.js`
  // listed it as `schemaOnly` — the label for a table cited as evidence
  // and touched by nothing. It is the missing link behind two of §9's
  // statistic blocks: gang MEMBERSHIP per area (faction CONTROL of a
  // block was always real; nothing connected a resident to a faction)
  // and organization presence. `server/membership.js`.
  entityOrganizationMemberships: [],
  // The built things a place runs on. `infrastructure` was a real
  // table with the right ten types and NO array at all, which is how
  // three statistics in `statistics.js` came to return a real-looking
  // 0 for school and clinic capacity in every world. `server/infrastructure.js`;
  // ages inside the Environment phase beside the property lifecycle.
  infrastructure: [],
  // Language, and the join table that carries who speaks what.
  // `languages` and `entity_languages` are both in the schema and
  // neither had a line of code — `urbanSystems.js` did not even list
  // them among the dead tables. With `npcs.religion` and
  // `npcs.education`, they are what §9's demographic block is
  // measurable FROM. `server/demographics.js`.
  languages: [],
  entityLanguages: [],
  // Who holds what. There was no item, inventory or equipment table
  // anywhere in the schema, and four systems had already run into it:
  // `crime.js` could not tell an armed offence from an unarmed one,
  // `barter.js` could not make a trade conservative, a theft moved no
  // object, and the growth loop had no item that could raise a trait.
  // `server/inventory.js`; items themselves are defined in barter.js.
  inventory: [],
  // Task #97 — an entity's own bookmarked `{scale, locationId}` pairs.
  // No table in the schema for this either, same bar as `inventory`
  // above. `server/savedLocations.js`; the requirements card each
  // bookmark carries is never stored here, only recomputed live by
  // `engine.js#savedLocationsOf` through `control.assess`.
  savedLocations: [],
  // Why somebody did what they did. `decision_log` is one of the most
  // specific tables in the schema — situation, available options, what
  // was chosen, what was expected, confidence, which traits, which
  // keys, which memories, and what actually followed — and it had no
  // array at all: not even listed as schema-only. Every Key resolver
  // held all of it and discarded it on every resolution.
  // `server/decisions.js`; written from `keys.js#writeBack`.
  decisionLog: [],
  // `keys_log` — the NUMERIC half of the audit trail, and the one that
  // makes a resolution re-derivable rather than merely explained.
  // `decision_log` above records that somebody chose to escalate with
  // a given confidence; this records what the Key computed and the
  // snapshot it computed it from, which is what
  // `contest.verifyContest` had to be rebuilt to do. See
  // server/keysLog.js.
  keysLog: [],
  // **What somebody wants.** `needs`, `values_db` and `goals` were all
  // three defined in the schema with no array and no code — the engine
  // could say what a person was capable of, what they had done and who
  // they knew, and nothing at all about what they were trying to get.
  //
  // One module rather than three, because §4.5 says so in as many
  // words: "Motivation Engine = Value System DNA restated (don't
  // duplicate)". `values_db` IS the Value System DNA of §3.5, and needs
  // and goals hang off it. `server/motivation.js`.
  needs: [],
  valuesDb: [],
  goals: [],
  // Taste, and the tags a person's traits add up to. Both were empty in
  // every world. `archetypes` is a HISTORY written on a crossing, never
  // a stored rollup — the trait document says twice that archetypes are
  // "derived, not source data" and "a read, not a write".
  // `server/archetypes.js`.
  preferences: [],
  archetypes: [],
  // Who actually lives together, which is not who is related. A family
  // is a lineage; a household is an address, and `mean_household_size`
  // measured the first while calling it the second.
  // `server/households.js`; also the only thing that writes
  // `properties.occupants`.
  households: [],
  // People actually moving. `runMigrationPhase` computed a risk from
  // two traits and emitted an event whose own text said "no relocation
  // system built yet"; both tables had no store. `server/migration.js`.
  migrationEvents: [],
  regions: [],
  // The weather, and where a drought lives across a checkpoint.
  // `activeConditions` below is a global in-memory list with no table;
  // `environment_state.active_disasters` is the durable, city-scoped
  // view of it. `server/environment.js`.
  environmentState: [],
  // Games actually held. `server/contest.js` was a complete, tested,
  // deterministic contest resolver that the tick pipeline never called
  // once, so the `sports` family had a reader on paper and no world had
  // ever held a contest. `server/competition.js` is the occasion.
  //
  // In-memory with no schema table, like `activeConditions` — the whole
  // contest system was built without one, and `migrate.js` names this
  // among what a checkpoint does not carry rather than inventing a
  // table for it here.
  contests: [],
  // Which real Mission ids belong to a citizen's own tutorial
  // sequence — `seedTutorialStart` hands every one back once, in the
  // HTTP response, and nothing remembered them afterward, so there was
  // no way to ask "where am I in this" later without re-seeding and
  // duplicating missions. Only the ids: a mission's STATUS is read
  // live from `missions.getMission`, never duplicated here. In-memory
  // with no schema table, the same shape as `contests` — see
  // `server/tutorialMissions.js#tutorialProgressFor`.
  tutorialProgress: [],
  // What happened after somebody was caught. `server/justice.js` —
  // arrest, charge, judgement, sentence, release. Before it, a
  // settlement could name the person who committed a crime, clear the
  // case, and then nothing at all happened to them; `laws` was a table
  // no code read when deciding anything.
  //
  // A new table in `schema-extensions.sql`, so this one IS carried
  // across a checkpoint — unlike `contests`, an imprisonment that a
  // restore forgot would leave somebody `imprisoned` forever with no
  // sentence to end.
  courtCases: [],
  // What answered an offence where the STATE did not. `authority.js`
  // reads how far government rule reaches in each area; where it does
  // not, `justice.answerByGroup` records what whoever holds the ground
  // did about it — restitution, expulsion, a feud — or that nothing
  // did. In memory like `contests`: no schema table names a sanction
  // that is not a court case.
  groupSanctions: [],
  beliefs: [],
  // Civilizations and the technology ladder. Four dead tables built
  // together on 12 Sep 2026 because they are one system:
  // `civilizations`, `technology_eras`, its `requirements` chain, and
  // `civilization_technology_progress`. This is §40's bottleneck
  // logic, which an earlier revision of the implementation map claimed
  // was built on the strength of the requirements COLUMN existing.
  // `server/technology.js`; runs inside the Reemergence phase.
  civilizations: [],
  technologyEras: [],
  civilizationTechnologyProgress: [],
  governments: [],
  elections: [],
  votes: [],
  laws: [],
  publicOpinion: [],
  revolutions: [],
  economySnapshots: [],
  analyticsSnapshots: [],
  entityTraits: [],
  memories: [],
  relationships: [],
  entityKnowledge: [],
  // 11-phase tick pipeline, step 8. activeConditions/events/
  // historicalRecords are flat arrays mirroring their literal tables
  // (events, historical_records) or, for activeConditions, a minimal
  // in-memory mechanism with no schema table of its own (see tick.js's
  // header comment). migrationRisk/reemergenceIndex have nowhere to
  // live in the schema yet either (no Property/Territory/City tier) —
  // both explicitly flagged stand-ins in tick.js, overwritten each
  // tick rather than accumulated as history.
  activeConditions: [],
  events: [],
  historicalRecords: [],
  migrationRisk: [],
  reemergenceIndex: null,
  // Citizen-mode player binding — the "observe and be affected by"
  // half of the locked Definition of Done, alongside step 8's cascade.
  players: [],
  // Territory/Community (block-tier, Section 11) — the other flagged
  // locked-scope gap. cities is minimal (the Build Prompt's own target
  // is "one living city"); communities defaults to tier='block';
  // territoryBlocks are faction-controlled, resolved each tick by
  // tick.js's Organization phase via territory.js#resolveTerritoryControl().
  cities: [],
  communities: [],
  territoryBlocks: [],
  // Artifact/Mission system -- real, added here despite CLAUDE.md's
  // own claim that this was "already built": checked directly, it
  // wasn't (see missions.js's own header for the full finding).
  artifacts: [],
  missions: [],
  // Property Engine (Phase 2). `properties` mirrors the literal table;
  // `ownershipRecords` is append-only by shape, which is why there is
  // no owner column on a property to keep in sync -- "who owns this"
  // is a read over the history. See property.js.
  properties: [],
  ownershipRecords: [],
  // Culture DNA (Phase 2). Tier-level: entities BELONG to a culture
  // through cultureMemberships rather than each carrying their own.
  // Neither array has a table in the schema yet -- flagged in
  // culture.js, and the first system here whose backing table has to be
  // written before migrate.js can carry it.
  cultures: [],
  cultureMemberships: [],
  // Named Flow Templates (Phase 2). EMPTY on purpose: flows.js falls
  // back to its own ten named templates when this is empty, and a row
  // put in here runs with no code change -- which is the entire
  // requirement the architecture document states for this system.
  flowTemplates: [],
  // The Behavior Engine's three tables (architecture document 4.5 /
  // Part 15F: "Genuinely new: schedule_events, entity_state, habits").
  // All three were in the schema from the start and had zero code until
  // 29 Aug 2026. See server/behavior.js.
  //
  // entityState is keyed one-row-per-entity (entity_state.entity_id is
  // the PRIMARY KEY, not a plain FK) and is MUTATED in place rather than
  // appended to — the only array here that works that way, because mood
  // and stress are volatile state, not history. The history of what
  // stressed somebody lives in `memories`.
  entityState: [],
  habits: [],
  scheduleEvents: [],
  // Observations queued the moment they happen and drained by the next
  // tick. Not a table and deliberately not one: these are in flight for
  // at most one tick before becoming real `events` rows, which IS the
  // durable record. Same shape of stand-in as activeConditions.
  pendingObservations: [],
  nextEntityId: 1,
};

// Shared id counter across every entity type — mirrors entities.id
// being one BIGSERIAL PK shared by every entities.type value ("npc" and
// "organization" both listed there), even though no separate WorldState
// .entities array exists yet (same precedent generateNPC() already set:
// entities+npcs columns merged into one object, not two).
function nextId() {
  return WorldState.nextEntityId++;
}

// Placeholder name generation — no name-generation system is specified in
// the handoff docs yet, so this is intentionally minimal, not a real system.
const FIRST_NAMES = ['Marcus', 'Dana', 'Theo', 'Priya', 'Jamal', 'Ines',
                      'Colton', 'Yara', 'Beckett', 'Mara'];
const LAST_NAMES = ['Whitfield', 'Okafor', 'Reyes', 'Nakamura', 'Boone',
                     'Delgado', 'Kowalski', 'Osei', 'Marsh', 'Levi'];

function generateName() {
  const first = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
  const last = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
  return `${first} ${last}`;
}

// entity_traits rows for one entity — mirrors a
// `SELECT * FROM entity_traits WHERE entity_id = ?` query. Works for
// any tier since it only filters by id. Thin wrapper: the real
// implementation moved to entityTraits.js in step 8 so server/tick.js
// (the 11-phase pipeline) can use it without a circular dependency on
// this file. Same name, same arguments (minus WorldState, closed over
// here) — no change for any existing caller.
function getEntityTraits(entityId) {
  return getEntityTraitsForEntity(WorldState, entityId);
}

// The "World state" leg of a Key's three-way write-back (Section 4.3)
// — see entityTraits.js#applyKeyModifier() for the full explanation.
// Same relocation-for-tick.js reasoning as getEntityTraits() above.
function applyKeyModifier(entityId, family, name, delta, tickNumber) {
  return applyKeyModifierTo(WorldState, entityId, family, name, delta, tickNumber);
}

// A live-traits view of an entity (see entityTraits.js#getLiveEntity()
// for why this differs from reading npc.traits/org.traits directly).
function getLiveEntity(entityId) {
  return getLiveEntityFrom(WorldState, entityId);
}

// ---------------------------------------------------------------------------
// generateNPC()
// ---------------------------------------------------------------------------
// Matches the entities + npcs column shapes in VACANCY_POSTGRESQL_SCHEMA.sql
// (id/type/status/created_tick on entities; role/education/religion/
// generation on npcs) even though this is in-memory today — so the later
// Postgres migration (step 9) is a straight data copy, not a reshape.
//
// options:
//   name        - string, defaults to a generated placeholder name
//   role        - string|null
//   education   - string|null
//   religion    - string|null
//   generation  - integer, defaults to 1
//   traitValueFor - optional (definition) => 0..100, so a caller can
//                 generate a deterministic person. `randomTraitValue()`
//                 is `Math.random()`, which means a generated world
//                 cannot replay from a seed — and §88 requires that the
//                 same seed and the same rules give the same world.
//                 `server/worldgen.js` passes a seeded function; every
//                 existing caller omits it and gets the old behaviour
//                 unchanged.
function generateNPC(options = {}) {
  const id = nextId();
  const traitRows = generateEntityTraits(
    id, WorldState.tick, INDIVIDUAL_DEFINITIONS, options.traitValueFor ?? null,
  );
  WorldState.entityTraits.push(...traitRows);

  const npc = {
    id,
    type: 'npc',
    status: 'active',
    // `generateName()` is `Math.random()` too, so a caller that wants a
    // replayable world passes the name in.
    name: options.name || generateName(),
    role: options.role || null,
    education: options.education || null,
    religion: options.religion || null,
    generation: options.generation || 1,
    // **Where this person lives.** `entities.community_id` and
    // `npcs.home_property_id` were both in the schema from the start
    // and set by NOTHING — so no person was associated with any area,
    // and every per-area statistic was not merely missing but
    // uncomputable. `home_property_id` was read in exactly one place
    // (mortality.js, for a death's location) and was therefore always
    // null.
    //
    // Null is still allowed and still means unplaced: a world can
    // generate people before it has anywhere to put them, and
    // `areaStats.js` counts the unplaced separately rather than
    // assigning them to an arbitrary community.
    communityId: options.communityId ?? null,
    home_property_id: options.homePropertyId ?? null,
    // See `demographics.compositionOf` for why this exists and what is
    // forbidden to read it. Null unless a caller supplies one, exactly
    // like `religion` and `education`.
    ethnicity: options.ethnicity ?? null,
    // A real Sunni/Shia/unaffiliated split, drawn only when `religion`
    // resolved to the real `'muslim'` tradition — see
    // `islamicSectPacks.js`'s own header. Null unless a caller
    // supplies one, same posture as `religion` and `ethnicity`.
    islamicSect: options.islamicSect ?? null,
    // A real Reform/Conservative/Orthodox/no-particular-branch split,
    // drawn only when `religion` resolved to the real `'jewish'`
    // tradition — see `jewishObservancePacks.js`'s own header. Null
    // unless a caller supplies one, same posture as `islamicSect`.
    jewishObservance: options.jewishObservance ?? null,
    // A real Baptist/nondenominational/other-Protestant split, drawn
    // only when `religion` resolved to the real `'protestant'`
    // tradition — see `protestantDenominationPacks.js`'s own header.
    // Null unless a caller supplies one, same posture as `islamicSect`.
    protestantDenomination: options.protestantDenomination ?? null,
    // Pew Research's real Political Typology group (ninth edition,
    // 2026) — see `politicalTypologyPacks.js`'s own header for why
    // this is drawn unconditionally, the honest substitute for naming
    // "neocons" or current parties directly. Null unless a caller
    // supplies one, same posture as every other real demographic
    // field here.
    politicalTypology: options.politicalTypology ?? null,
    // A real Census ACS race category (table B02001) — see
    // `racePacks.js`'s own header for why this is a separate field
    // from `ethnicity` rather than the same question asked twice.
    // Null unless a caller supplies one.
    race: options.race ?? null,
    // A real Census ACS marital-status category (table B12001,
    // population 15+) — see `maritalStatusPacks.js`'s own header.
    // Null for a child or a caller who supplies none, same posture
    // `education` already takes.
    maritalStatus: options.maritalStatus ?? null,
    // A real Census ACS disability share (table B18101) — see
    // `disabilityPacks.js`'s own header. Null (unknown), not `false`,
    // unless a caller supplies a real boolean.
    disability: options.disability ?? null,
    // A real Census ACS veteran share (table B21001, civilian
    // population 18+) — see `veteranPacks.js`'s own header. Null for
    // a child or a caller who supplies none, same posture
    // `maritalStatus` takes.
    veteranStatus: options.veteranStatus ?? null,
    // A real Census ACS nativity/citizenship-status category (table
    // B05001) — see `nativityPacks.js`'s own header. Null unless a
    // caller supplies one, same posture `race` takes: applies at any
    // age, no invented vocabulary to fall back to.
    nativity: options.nativity ?? null,
    traits: traitsToSheet(traitRows),
    createdTick: WorldState.tick,
    updatedTick: WorldState.tick,
  };

  WorldState.npcs.push(npc);
  return npc;
}

// ---------------------------------------------------------------------------
// generateOrganization()
// ---------------------------------------------------------------------------
// Matches the entities + organizations column shapes in
// VACANCY_POSTGRESQL_SCHEMA.sql — same merge-into-one-object convention
// generateNPC() already established. Gives the organization its full
// tier-level trait sheet (13 dimensions, step 5).
//
// NOTE: the schema declares organizations.id as its own independent
// BIGSERIAL, not `REFERENCES entities(id)` the way npcs.entity_id is —
// but entities.type explicitly lists 'organization' as a valid value,
// and entity_traits/relationships/memories all FK to entities(id), so
// an organization needs a real entities-space id to be usable by any of
// those. Treated here as sharing the same id space as NPCs (both drawn
// from the same nextId() counter) — flagged as a likely schema gap in
// dev-docs/phase-5-organization-trait-sheet/tasks.md, not silently
// worked around. `entityType` holds entities.type ('organization');
// `type` holds organizations.type (the org's own category) — named
// apart specifically because the schema has both as real, different
// columns and merging them under one key would silently drop one.
//
// options:
//   name        - string, defaults to a placeholder ("Org <id> (<type>)"
//                 — no org-name generator is specified anywhere in the
//                 handoff package, same honesty as generateName()'s own
//                 "intentionally minimal, not a real system" placeholder)
//   type        - organizations.type; one of business|government|club|
//                 religion|gang|corporation|military|school|hospital|
//                 research|media|sports|library|museum. Required — no
//                 schema default, and guessing one would be inventing
//                 data the schema doesn't supply.
//   founderId   - entity id | null
//   leaderId    - entity id | null
function generateOrganization(options = {}) {
  if (!options.type) {
    throw new Error('generateOrganization requires options.type (organizations.type has no schema default).');
  }

  const id = nextId();
  const traitRows = generateEntityTraits(
    id, WorldState.tick, ORGANIZATION_DEFINITIONS, options.traitValueFor ?? null,
  );
  WorldState.entityTraits.push(...traitRows);

  const organization = {
    id,
    entityType: 'organization',
    status: 'active',
    name: options.name || `Org ${id} (${options.type})`,
    type: options.type,
    founder_id: options.founderId ?? null,
    leader_id: options.leaderId ?? null,
    members: 0,
    assets: 0,
    income: 0,
    expenses: 0,
    // influence/security/innovation/reputation are set from the
    // organizations table's own schema defaults (0/0/0/50), not
    // generated as entity_traits — those 4 ORGANIZATION_TRAIT_FAMILIES
    // dimensions already have a dedicated column here (see
    // organizationTraits.js's header comment); generating them again
    // as traits would be a second, disagreeing source of truth for the
    // same concept.
    influence: 0,
    security: 0,
    innovation: 0,
    reputation: 50,
    traits: traitsToSheet(traitRows),
    createdTick: WorldState.tick,
    updatedTick: WorldState.tick,
  };

  WorldState.organizations.push(organization);
  return organization;
}

// ---------------------------------------------------------------------------
// generateFaction()
// ---------------------------------------------------------------------------
// Faction is an Organization subtype (standing rule 4) — creates the
// underlying Organization (full trait sheet via generateOrganization(),
// which is the actual content of "upgrade factions to the full trait
// sheet") and merges the factions subtype's own columns (color/morale/
// status) on top of that same object, same merge convention as
// generateNPC()/generateOrganization(). `factionStatus` (not `status`)
// holds factions.status specifically — merging it as `status` would
// silently overwrite entities.status, a real, different column.
// `isFaction` is a JS-layer convenience marker only, not a schema
// column — a real Postgres migration decides whether to insert a
// `factions` row from this flag, not store the flag itself.
//
// options: same as generateOrganization(), plus:
//   color   - string | null
//   type    - defaults to 'gang' (the only concrete faction example in
//             the handoff package — Section 13.5's HOLLOW SAINTS gang
//             faction), overridable to any valid organizations.type.
function generateFaction(options = {}) {
  const organization = generateOrganization({ ...options, type: options.type || 'gang' });
  organization.color = options.color ?? null;
  organization.morale = 50;
  organization.factionStatus = 'controlled'; // contested|controlled|fortified, schema default
  organization.isFaction = true;
  return organization;
}

// ---------------------------------------------------------------------------
// generateFamily()
// ---------------------------------------------------------------------------
// Matches the `families` columns in VACANCY_POSTGRESQL_SCHEMA.sql.
// Locked Day 1 step 6 — "the minimal Family Engine" (the architecture
// doc's own System Map calls this layer "None — Entire layer missing";
// no prior Family code existed in any handoff to extend). Gives the
// family its 5-dimension tier-level trait sheet — the
// FAMILY_TRAIT_FAMILIES dimensions with no dedicated `families` column
// (see familyTraits.js). `wealth` is deliberately NOT a field on the
// returned object at all — standing rule 3 requires it stay computed;
// call getFamilyWealth(family.id) for the current value.
//
// options:
//   surname     - string, required (families.surname is NOT NULL, no
//                 schema default)
//   founderId   - entity id | null
//   headNpcId   - entity id | null
//   religion    - string | null
function generateFamily(options = {}) {
  if (!options.surname) {
    throw new Error('generateFamily requires options.surname (families.surname is NOT NULL with no default).');
  }

  const id = nextId();
  const traitRows = generateEntityTraits(
    id, WorldState.tick, FAMILY_DEFINITIONS, options.traitValueFor ?? null,
  );
  WorldState.entityTraits.push(...traitRows);

  const family = {
    id,
    entityType: 'family',
    surname: options.surname,
    founder_id: options.founderId ?? null,
    generation: 1,
    head_npc_id: options.headNpcId ?? null,
    total_members: 0,
    reputation: 50,
    unity: 50,
    conflict: 0,
    traditions: [],
    religion: options.religion ?? null,
    political_influence: 0,
    traits: traitsToSheet(traitRows),
    createdTick: WorldState.tick,
    updatedTick: WorldState.tick,
  };

  WorldState.families.push(family);
  return family;
}

// ---------------------------------------------------------------------------
// addFamilyMember()
// ---------------------------------------------------------------------------
// Matches family_memberships (entity_id, family_id, role,
// generation_number). total_members is a real, directly-stored column
// on families (not a rollup like wealth), so it's correct to increment
// it here rather than compute it on read.
//
// role: one of parent|child|grandparent|sibling|partner|guardian|
// mentor|founder|heir|black_sheep|leader|protector|caregiver per the
// schema's own comment — not validated here, same permissive approach
// generateNPC() already takes with role/education/religion.
function addFamilyMember(familyId, entityId, role, generationNumber) {
  const family = WorldState.families.find((f) => f.id === familyId);
  if (!family) {
    throw new Error(`addFamilyMember: no family with id ${familyId}`);
  }

  const membership = {
    entity_id: entityId,
    family_id: familyId,
    role: role ?? null,
    generation_number: generationNumber ?? family.generation,
  };
  WorldState.familyMemberships.push(membership);
  family.total_members += 1;
  family.updatedTick = WorldState.tick;
  return membership;
}

// families.wealth is explicitly a computed rollup, never independently
// stored — the schema's own comment on that column, and standing rule
// 3 verbatim ("Never duplicate computable rollups... Family Wealth are
// all computed, never stored"). This is that computation; no `wealth`
// field exists anywhere on the family object itself. Each member's net
// worth (economy.js#getNetWorth() — assets + savings - debt from their
// most recent individual_finances row) is summed across every member
// via family_memberships. Returned 0 for every member until step 7
// (this step) actually populates individualFinances — now that
// generateIndividualFinances() exists, this can return real numbers.
function getFamilyWealth(familyId) {
  const memberIds = WorldState.familyMemberships
    .filter((m) => m.family_id === familyId)
    .map((m) => m.entity_id);

  let total = 0;
  for (const entityId of memberIds) {
    total += economy.getNetWorth(WorldState, entityId);
  }
  return total;
}

// ---------------------------------------------------------------------------
// Economy — real resource tracking + supply/demand (step 7)
// ---------------------------------------------------------------------------
// Thin bound wrappers around economy.js, closing over the module-level
// WorldState — same relationship entityTraits.js/worldStore.js already
// have to engine.js, so callers keep using the same
// `engine.generateX({...})` convention as generateNPC()/generateFamily().
function generateResource(options) {
  return economy.generateResource(WorldState, options);
}

function advanceResourceTick(resourceId) {
  const resource = WorldState.resources.find((r) => r.id === resourceId);
  if (!resource) throw new Error(`advanceResourceTick: no resource with id ${resourceId}`);
  return economy.advanceResourceTick(resource);
}

function getScarcity(resourceId) {
  const resource = WorldState.resources.find((r) => r.id === resourceId);
  if (!resource) throw new Error(`getScarcity: no resource with id ${resourceId}`);
  return economy.getScarcity(resource);
}

function generateMarketListing(options) {
  return economy.generateMarketListing(WorldState, options);
}

function resolveMarketPrice(listingId) {
  const listing = WorldState.marketListings.find((l) => l.id === listingId);
  if (!listing) throw new Error(`resolveMarketPrice: no market listing with id ${listingId}`);
  // Resolves the input's scarcity the same way the Economy phase does,
  // so calling this directly and letting a tick call it cannot produce
  // two different prices for the same listing.
  const input = listing.resource_type == null
    ? null
    : WorldState.resources.find((r) => r.resource_type === listing.resource_type);
  return economy.resolveMarketPrice(
    listing, WorldState.tick, input ? economy.getScarcity(input) : null,
  );
}

function generateIndividualFinances(entityId, options) {
  return economy.generateIndividualFinances(WorldState, entityId, options);
}

function getNetWorth(entityId) {
  return economy.getNetWorth(WorldState, entityId);
}

// ---------------------------------------------------------------------------
// Tick pipeline — 11-phase advanceTick() (step 8)
// ---------------------------------------------------------------------------
// Same bound-wrapper relationship as economy.js above.
function addEnvironmentalCondition(condition) {
  return tick.addEnvironmentalCondition(WorldState, condition);
}

function advanceTick() {
  return tick.advanceTick(WorldState, {
    generateOrganization, generateFaction,
    // Task #98, opt-in. Set `WorldState.eventTriggeredMissions = true`
    // to turn it on; every existing caller leaves this `undefined` and
    // gets byte-for-byte unchanged behavior, the same `worldState.
    // tickIntervals`-style direct flag this engine already uses for
    // an opt-in tick-time setting.
    eventTriggeredMissions: WorldState.eventTriggeredMissions,
  });
}

// ---------------------------------------------------------------------------
// Players — Citizen-mode binding
// ---------------------------------------------------------------------------
// Same bound-wrapper relationship as economy.js/tick.js above.
function generatePlayer(options) {
  return players.generatePlayer(WorldState, options);
}

function getCitizenDashboard(playerId) {
  return players.getCitizenDashboard(WorldState, playerId);
}

// Leader mode — see leadership.js's own header for the full design.
// promoteToLeader/getLeaderDashboard are player-id-keyed, same
// convention as generatePlayer/getCitizenDashboard just above.
function promoteToLeader(playerId) {
  return leadership.promoteToLeader(WorldState, playerId);
}

function getLeaderDashboard(playerId) {
  return leadership.getLeaderDashboard(WorldState, playerId);
}

// entity-id-keyed, same convention as holdMeeting/attemptTakeover below
// — a player acts as themselves, through the actor the dispatcher
// already resolved from their own player record.
function directMission(entityId, options = {}) {
  return leadership.directMission(WorldState, entityId, options);
}

function broadcastMessage(entityId, options = {}) {
  return leadership.broadcastMessage(WorldState, entityId, options);
}

// Task #220: the citizen-reachable counterpart to `broadcastMessage`
// above — posting a flyer/poster needs no real `media` organization
// and no real leadership seat, only a real community to post it in.
// See media.js's own header for why this forces the `bulletin`
// channel rather than letting `broadcast` pick one.
function postFlyer(entityId, options = {}) {
  return media.postFlyer(WorldState, entityId, options);
}

// Same convention again: an organization leader OR a family's own
// head directing one of their own real people to a real, named task
// rather than a mission — see leadership.js's own header for why this
// is a separate verb from directMission, not an option on it.
function assignRole(entityId, options = {}) {
  return leadership.assignRole(WorldState, entityId, options);
}

// Tasks #184/#225: a real leader draws a named, reusable coordinated
// play (who defends where, how aggressively, to what end) and runs it
// -- see plays.js's own header for the full design.
function drawPlay(entityId, options = {}) {
  return plays.drawPlay(WorldState, entityId, options);
}

function runPlay(entityId, playId, options = {}) {
  return plays.runPlay(WorldState, entityId, playId, options);
}

// Task #216: a real post-encounter disposition choice. `capturedByEntityId`
// is the player's own actor -- resolved from their player record the
// same way every other actor-performing verb already is, never a
// caller-supplied id (the fourth standing Phase-3 rule).
function captureEntity(capturedByEntityId, options = {}) {
  return disposition.capture(WorldState, { ...options, capturedByEntityId });
}

// Task #229, first half: a real interrogation of a real, currently-
// open captive about a real crime incident, with a real reliability
// tier on what it produces -- never a coin, never a court verdict.
// `interrogatorId` is resolved from the player's own record, never
// caller-supplied, the identical fourth standing Phase-3 rule
// `captureEntity` above already holds; `disposition.capturesOf` (via
// `interrogation.interrogate` itself) is the real ownership check, so
// this cannot be called against somebody else's captive. See
// interrogation.js's own header for the full design.
function interrogateCaptive(interrogatorId, options = {}) {
  return interrogation.interrogate(WorldState, { ...options, interrogatorId });
}

// Task #210: a real fight/wound/incapacitate/kill directive, over a
// real, already-resolved loser from `resolveContest`/`applyHold`. The
// actor is always the winner -- resolved from their own player record,
// never a caller-supplied id, the identical fourth standing Phase-3
// rule `captureEntity` above already holds.
function directFight(winnerId, options = {}) {
  return disposition.directFight(WorldState, { ...options, winnerId });
}

// Task #136's live counterpart (direct instruction): a real pressure bar
// for choke / knee-on-neck / arm-hold, via contest.js#resolveHold. The
// actor is always the holder -- resolved from their own player record,
// never a caller-supplied id (the fourth standing Phase-3 rule, same as
// every other actor-performing verb).
// Task #126: a real hold is a real combat action, and until now it
// grew nothing -- `contest.resolveHold` is a pure read/compute
// (`verifyHold`'s own re-derivation depends on that), so any real-world
// consequence has to live in this wrapper, the same seam
// `resolveContest` below already uses for its own `sparring`
// reinforcement. Reinforced for both holder and victim -- grappling
// teaches the person on either end of it -- and only on a real result,
// never on the `null` `resolveHold` returns for an unrated entity.
function applyHold(holderId, options = {}) {
  const result = contest.resolveHold(WorldState, { ...options, holderId });
  if (result) {
    reinforceHabit(holderId, 'sparring', { amount: SHOWDOWN_SPARRING_REINFORCEMENT });
    reinforceHabit(result.victimId, 'sparring', { amount: SHOWDOWN_SPARRING_REINFORCEMENT });
  }
  return result;
}

// Task #128: the real player-facing half of businesses.js's own
// mechanism. `businesses.runBusinessFormation` is a world-tick
// generator -- a real working-age person with enough real savings
// should be able to found a business RIGHT NOW rather than only ever
// waiting on `FOUNDING_CHANCE_PER_TICK`'s own random draw. Reuses
// the exact real mechanism, including its own real refusal (not
// enough savings) -- never a looser gate for the player path.
// `generateOrganization` is this same module's own function, the
// identical injection seam `tick.js`'s own `runBusinessFormation`
// call already uses to avoid businesses.js requiring engine.js back.
function foundBusiness(founderId, options = {}) {
  return businesses.foundBusiness(WorldState, { ...options, founderId, generateOrganization });
}

// Task #129: the real player-facing drug-trade verbs. `drugTrade.js`'s
// own `produceMarijuana`/`convertCrack`/`importSubstance`/`dealDrugs`
// already resolve the actor's own real gang membership/tier directly
// -- no caller-supplied id, the fourth standing Phase-3 rule already
// satisfied inside drugTrade.js itself, so these are pure pass-through
// wrappers, the identical shape `captureEntity`'s own wrapper holds.
function produceMarijuana(actorId, options = {}) {
  return drugTrade.produceMarijuana(WorldState, actorId, options);
}
function convertCrack(actorId, options = {}) {
  return drugTrade.convertCrack(WorldState, actorId, options);
}
function importSubstance(actorId, substanceName, options = {}) {
  return drugTrade.importSubstance(WorldState, actorId, substanceName, options);
}
function dealDrugs(actorId, options = {}) {
  return drugTrade.dealDrugs(WorldState, actorId, options);
}

// Task #130: the real player-facing half of extortion.js's own
// mechanism. The actor's own real LEADERSHIP of the demanding
// organization is checked here, not just passed through — the same
// fourth standing Phase-3 rule every other actor-performing verb
// already holds, now against `organizations.leader_id` rather than
// a player's own linked family/tribe.
function demandTribute(actorId, options = {}) {
  const factionOrg = (WorldState.organizations || [])
    .find((o) => o.id === Number(options.factionOrganizationId));
  if (!factionOrg) {
    throw new Error(`demandTribute: no real organization ${options.factionOrganizationId}.`);
  }
  if (factionOrg.leader_id == null || factionOrg.leader_id !== actorId) {
    throw new Error(`demandTribute: entity ${actorId} does not lead organization ${factionOrg.id}.`);
  }
  return extortion.demandTribute(WorldState, { ...options, factionOrganizationId: factionOrg.id });
}

// Task #120: the real player-facing half of `policing.js`'s own
// mechanism. `policing.investigate`'s own header already says it was
// "exported so a scenario or a player action can close one directly"
// -- this is that player action, finally built. No caller-supplied
// investigator id is trusted beyond the actor; the actor must actually
// hold a real, active officer post (`employmentRecords.position ===
// 'officer'`), the identical real vocabulary `roguePolice.js
// #localOfficersOf` already reads for "a real officer, employed... in
// this specific community" -- never a looser gate that would let
// anybody "investigate" a case.
function investigateIncident(actorId, options = {}) {
  const incident = (WorldState.crimeIncidents || [])
    .find((i) => i.id === Number(options.incidentId));
  if (!incident) throw new Error(`investigateIncident: no real crime incident ${options.incidentId}.`);

  const isOfficer = (WorldState.employmentRecords || []).some(
    (r) => r.status === 'active' && r.position === 'officer' && r.entity_id === actorId,
  );
  if (!isOfficer) {
    throw new Error(`investigateIncident: entity ${actorId} holds no real, active officer post.`);
  }

  return policing.investigate(WorldState, { incidentId: incident.id, tick: options.tick });
}

// Task #120's own "real local law-making mechanic." `politics.
// enactLaw`/`repealLaw` have been real since the seventh standing
// rule's own legislation pass, but only `runLegislation`'s own
// tick-driven draw has ever called them -- a government's human
// leader could not act on their own seat at all. Both gates below are
// the identical real jurisdiction check `runLegislation` itself
// already applies through `scopeCitiesOf` (never a WIDER one just
// because a person, not a draw, is asking): the actor must actually
// LEAD the named real government organization, and a law naming a
// real city must be a city that government's own real scope covers.
function realGovernmentLedBy(actorId, governmentOrganizationId) {
  const government = politics.getGovernment(WorldState, Number(governmentOrganizationId));
  if (!government) {
    throw new Error(`enactLocalLaw: ${governmentOrganizationId} is not a real government organization.`);
  }
  const organization = (WorldState.organizations || [])
    .find((o) => o.id === government.organization_id);
  if (!organization || organization.leader_id !== actorId) {
    throw new Error(`enactLocalLaw: entity ${actorId} does not lead government ${government.organization_id}.`);
  }
  return government;
}

function assertJurisdiction(government, jurisdictionCityId) {
  if (jurisdictionCityId == null) {
    if (government.scope_type != null && government.scope_type !== 'civilization') {
      throw new Error(
        'enactLocalLaw: this government\'s own real jurisdiction does not cover the whole '
        + 'world -- a world-wide law needs a real civilization-scoped government.',
      );
    }
    return;
  }
  const scopeCityIds = new Set(politics.scopeCitiesOf(WorldState, government).map((c) => c.id));
  if (!scopeCityIds.has(Number(jurisdictionCityId))) {
    throw new Error(
      `enactLocalLaw: city ${jurisdictionCityId} is outside this government's own real jurisdiction.`,
    );
  }
}

function enactLocalLaw(actorId, options = {}) {
  const government = realGovernmentLedBy(actorId, options.governmentOrganizationId);
  assertJurisdiction(government, options.jurisdictionCityId ?? null);
  return politics.enactLaw(WorldState, {
    ...options,
    jurisdictionCityId: options.jurisdictionCityId ?? null,
    governmentOrganizationId: government.organization_id,
  });
}

function repealLocalLaw(actorId, options = {}) {
  const government = realGovernmentLedBy(actorId, options.governmentOrganizationId);
  const law = (WorldState.laws || []).find((l) => l.id === Number(options.lawId));
  if (!law) throw new Error(`repealLocalLaw: no real law ${options.lawId}.`);
  assertJurisdiction(government, law.jurisdiction_city_id);
  return politics.repealLaw(WorldState, { lawId: law.id });
}

// Task #140: a real levy against a government's own real jurisdiction
// -- a government act, so the actor must actually lead the named
// government, the identical `realGovernmentLedBy` gate
// `enactLocalLaw` already uses. See fiscalPolicy.js's own header.
function collectTax(actorId, options = {}) {
  const government = realGovernmentLedBy(actorId, options.governmentOrganizationId);
  return fiscalPolicy.collectTax(WorldState, government.organization_id, options);
}

// Task #140: a real civil fine, gated on the actor's own real,
// active officer post (fiscalPolicy.js re-checks this itself) --
// never a leadership requirement, since an ordinary officer, not the
// government's own leader, is who writes a ticket.
function issueTicket(actorId, options = {}) {
  return fiscalPolicy.issueTicket(WorldState, { ...options, issuerEntityId: actorId });
}

// Task #140: real prison labor, assigned by a real guard/warden --
// never the inmate themselves, who `actions.js`'s own dispatcher
// already refuses to let act at all while serving a sentence. See
// prisonLabor.js's own header.
function assignPrisonLabor(actorId, options = {}) {
  return prisonLabor.produceInPrison(
    WorldState, actorId, options.inmateEntityId, options.prisonPropertyId, options,
  );
}

// Task #141: real forced farm/business conscription -- see
// conscription.js's own header for why the hire itself needed no new
// mechanism and the real political cost is the whole contribution.
function conscriptLabor(actorId, options = {}) {
  return conscription.conscriptLabor(WorldState, actorId, options);
}

// Task #142: real gun-ban policy -- see weaponsPolicy.js's own header
// for why enacting it reuses politics.enactLaw directly and
// enforcement reuses the existing crime/justice chain.
function enactGunBan(actorId, options = {}) {
  return weaponsPolicy.enactGunBan(WorldState, actorId, options);
}

function enforceGunBan(actorId, options = {}) {
  return weaponsPolicy.enforceGunBan(WorldState, actorId, options);
}

// Task #144. `membership.joinOrganization` has never had a consent
// gate of its own (same posture `economy.hireEntity` already carries,
// per the two-hundred-and-twenty-ninth standing rule) and was never
// wired to a player verb before this — generic over every real
// organization, not only a migrating one, since the underlying
// function draws no such distinction.
function joinOrganization(actorId, options = {}) {
  return membership.joinOrganization(WorldState, { ...options, entityId: actorId });
}

// Task #145.
function directSabotage(actorId, options = {}) {
  return infrastructureSabotage.directSabotage(WorldState, actorId, options);
}

// Task #203.
function performHookup(actorId, options = {}) {
  return informalUtilities.performHookup(WorldState, actorId, options);
}

// Real, computed-never-stored reports (standing rule 3) — see
// migrationDynamics.js's own header for why neither needed a new
// mechanism, only a way to see one that already exists.
function getContestedByMigration(communityId, options = {}) {
  return migrationDynamics.contestedByMigrationOf(WorldState, Number(communityId), options);
}

function getLargeMigratingGroups(options = {}) {
  return migrationDynamics.largeMigratingGroups(WorldState, options);
}

// Task #123: three real verbs over `server/surveillance.js`, not one
// mechanism wearing three names — see that file's own header for why
// `installCamera` carries a real ownership gate and the other two
// deliberately do not. `WorldState.barterItems` registration
// (`registerSecurityCamera`) is idempotent and happens once here
// rather than at generation, same convention `media.registerWalkieTalkie`
// is already called through on first real use.
function installCamera(actorId, options = {}) {
  surveillance.registerSecurityCamera(WorldState);
  return surveillance.installCamera(WorldState, actorId, Number(options.propertyId));
}

function disableCamera(actorId, options = {}) {
  return surveillance.disableCamera(WorldState, actorId, Number(options.propertyId));
}

function exploitCamera(actorId, options = {}) {
  return surveillance.exploitCamera(WorldState, actorId, Number(options.propertyId), options);
}

// Task #134: the real player-facing half of media.js's own new
// telephone fixture. `registerTelephone` is idempotent, the same
// convention `installCamera` above already follows for its own item.
function installTelephone(actorId, options = {}) {
  media.registerTelephone(WorldState);
  return media.installTelephone(WorldState, actorId, Number(options.propertyId));
}

// Task #221: the real player-facing half of communityPower.js's own
// new community-scale solar/generator installation. `registerPowerSourceItems`
// is idempotent, the same convention `installCamera`/`installTelephone`
// above already follow for their own items.
function installCommunityPower(actorId, options = {}) {
  communityPower.registerPowerSourceItems(WorldState);
  return communityPower.installCommunityPower(WorldState, actorId, {
    communityId: options.communityId != null ? Number(options.communityId) : null,
    type: options.type,
  });
}

// Task #191: the real player-facing half of `wiretapping.js`'s own
// mechanism, placed right after the telephone it taps — see that
// file's own header for why this requires actually leading a real
// government or corporation (`isElitePower`, checked inside the
// module itself, not here) rather than the ordinary `property.canLock`
// gate `installCamera`/`installTelephone` above hold.
function installWiretap(actorId, options = {}) {
  wiretapping.registerWiretapDevice(WorldState);
  return wiretapping.installWiretap(WorldState, actorId, Number(options.propertyId));
}

function removeWiretap(actorId, options = {}) {
  return wiretapping.removeWiretap(WorldState, Number(options.propertyId));
}

function disposeOfCapture(capturedByEntityId, captureId, options = {}) {
  const record = disposition.capturesOf(WorldState, { capturedByEntityId })
    .find((c) => c.id === Number(captureId));
  if (!record) {
    throw new Error(`disposeOfCapture: entity ${capturedByEntityId} holds no real open capture with id ${captureId}.`);
  }
  return disposition.disposeOf(WorldState, captureId, options);
}

// Same convention again: a sponsor (organization leader or family
// head) sending one of their own real people to spy on a real
// community — see espionage.js's own header for the full design.
function sendSpy(entityId, options = {}) {
  return espionage.sendSpy(WorldState, entityId, options);
}

// Task #211: a real honeypot-style social-engineering intel scenario.
// The actor is always the agent -- resolved from their own player
// record, the identical fourth standing Phase-3 rule `sendSpy` above
// already holds. Unlike `sendSpy`, there is no sponsor/subordinate
// authority to check: a honeypot trades on the actor's own existing
// relationship, personally, the same way `missionResolution.js`'s
// stealth/intel approaches reuse espionage's own formulas on the
// mission holder themselves rather than through a directed subordinate.
function attemptHoneypot(entityId, options = {}) {
  return honeypot.attemptHoneypot(WorldState, entityId, options);
}

// Task #192: the real player-facing half of `eliteOperations.js`'s
// own mechanism — see that file's own header. `holdSecretMeeting`/
// `assignInternalMission` both carry their real authority check
// inside the module itself (the acting entity must actually lead the
// named elite organization), the identical division of labour
// `leadership.directMission`/`meetings.hold` already hold for their
// own real callers.
function holdSecretMeeting(actorId, options = {}) {
  const organization = (WorldState.organizations || [])
    .find((o) => o.id === Number(options.organizationId));
  if (!organization || organization.leader_id !== actorId) {
    throw new Error(`holdSecretMeeting: entity ${actorId} does not lead organization ${options.organizationId}.`);
  }
  return eliteOperations.holdSecretMeeting(WorldState, { ...options, organizationId: organization.id });
}

function assignInternalMission(actorId, options = {}) {
  const organization = (WorldState.organizations || [])
    .find((o) => o.id === Number(options.organizationId));
  if (!organization || organization.leader_id !== actorId) {
    throw new Error(`assignInternalMission: entity ${actorId} does not lead organization ${options.organizationId}.`);
  }
  return eliteOperations.assignInternalMission(WorldState, { ...options, organizationId: organization.id });
}

// The discovery half — the acting entity is the real spy sponsor, the
// identical convention `sendSpy` above already uses.
function discoverSecretActivity(entityId, options = {}) {
  return eliteOperations.discoverSecretActivity(WorldState, { ...options, sponsorEntityId: entityId });
}

// Same convention again: a sponsor assembling a real crew from their
// own real people to rob a real organization's own real assets — see
// heists.js's own header for the full design.
function attemptHeist(entityId, options = {}) {
  return heists.attemptHeist(WorldState, entityId, options);
}

// Task #104 — the real "look before you commit" preview `attempt-
// heist` never had, see heists.js#consultBeforeHeist's own header.
function consultBeforeHeist(entityId, options = {}) {
  return heists.consultBeforeHeist(WorldState, entityId, options);
}

// Same convention again: a real key, a real architect's own
// knowledge, or real word-of-mouth gets you into a real hidden cache
// — see hiddenCaches.js's own header for the full design.
function revealCache(entityId, options = {}) {
  return hiddenCaches.revealCache(WorldState, entityId, options.cacheId, options);
}

function designateStashHouse(entityId, options = {}) {
  return hiddenCaches.designateStashHouse(WorldState, entityId, options);
}

// Persistent escort/party roster and "tribe wealth" reporting — see
// party.js's and tribeWealth.js's own headers for the full design.
function assembleParty(entityId, options = {}) {
  return party.assembleParty(WorldState, entityId, options);
}

function releaseFromParty(entityId, memberEntityId) {
  return party.releaseFromParty(WorldState, entityId, memberEntityId);
}

function assignPartyRole(entityId, memberEntityId, role) {
  return party.assignPartyRole(WorldState, entityId, memberEntityId, role);
}

function getPartyOf(entityId) {
  return party.partyOf(WorldState, entityId);
}

function getTribeWealth(options = {}) {
  return tribeWealth.tribeWealthOf(WorldState, options);
}

// Oregon Trail-style group travel — see travel.js's own header. The
// leader plus their real, already-assembled party (if any) is the
// group; `tick.js#advanceJourneys` is what actually moves the clock
// and consumes supplies, this is only the real player-facing start.
function beginJourney(entityId, options = {}) {
  return travel.beginJourney(WorldState, entityId, options);
}

function getActiveJourney(entityId) {
  return travel.activeJourneyFor(WorldState, entityId);
}

// Off-grid wilderness camps — see camps.js's own header. The founder
// plus their real party (if any) is the group, same posture
// travel.js's own beginJourney already holds.
function establishCamp(entityId, options = {}) {
  return camps.establishCamp(WorldState, entityId, options);
}

function joinCamp(entityId, campId) {
  return camps.joinCamp(WorldState, campId, entityId);
}

function leaveCamp(entityId) {
  return camps.leaveCamp(WorldState, entityId);
}

function breakCamp(entityId, campId) {
  return camps.breakCamp(WorldState, campId, entityId);
}

function getActiveCamp(entityId) {
  return camps.activeCampFor(WorldState, entityId);
}

// Nomadic family/organization status — see nomadic.js's own header.
// Real, computed, never stored.
function getNomadicStatus(entityId) {
  return nomadic.nomadicStatusOf(WorldState, entityId);
}

function getFamilyNomadicStatus(familyId) {
  return nomadic.isNomadicFamily(WorldState, familyId);
}

function getOrganizationNomadicStatus(organizationId) {
  return nomadic.isNomadicOrganization(WorldState, organizationId);
}

// Real, live university-enrollment status -- never stored, read fresh
// off `npc.enrolledUniversityId` every call. `null` for anyone not
// currently enrolled. See students.js's own header.
function getEnrollmentStatus(entityId) {
  const npc = (WorldState.npcs || []).find((n) => n.id === entityId);
  if (!npc) return null;
  return students.isEnrolled(npc) ? { universityId: npc.enrolledUniversityId } : null;
}

// A real vehicle system -- see vehicles.js's own header. Crafting a
// new one reuses the existing make-thing/salvage.make verb directly
// (car/motorcycle/scooter are real salvage.js PRODUCTS); these two
// are the genuinely new real actions, theft and restoration.
function stealVehicle(entityId, victimEntityId, vehicleType) {
  return vehicles.stealVehicle(WorldState, entityId, victimEntityId, vehicleType, { tick: WorldState.tick });
}

function restoreVehicle(entityId, vehicleType) {
  return vehicles.restoreVehicle(WorldState, entityId, vehicleType, { tick: WorldState.tick });
}

// A real, trait-weighted split recommendation over a leader's own
// real party -- see tacticalAdvisor.js's own header for the full
// design.
function recommendSplit(entityId, options = {}) {
  return tacticalAdvisor.recommendSplit(WorldState, entityId, options);
}

function applyRecommendedSplit(entityId, recommendation, tick) {
  return tacticalAdvisor.applyRecommendedSplit(WorldState, entityId, recommendation, tick);
}

// A real, trait-gated "what can we make from what we have" suggestion
// over a real organization's or family's own pooled inventory -- see
// craftingAdvisor.js's own header for the full design.
function suggestCrafting(options = {}) {
  return craftingAdvisor.suggestCrafting(WorldState, options);
}

// Task #139: a real "bump-into" stat card and progression view --
// see statCards.js's own header for why the birth snapshot it diffs
// against is `npc.traits`, already real, never a new tracked field.
function getStatCard(entityId, options = {}) {
  return statCards.statCardFor(WorldState, entityId, options);
}

function getProgression(entityId) {
  return statCards.progressionFor(WorldState, entityId);
}

// Task #139: "send him to learn to fight from so-and-so" -- see
// trainingAdvisor.js's own header for why the rating is
// contest.rateEntity('combat') directly and the resolution path is
// the real 'enter-contest' verb.
function recommendTrainingPartner(entityId, options = {}) {
  return trainingAdvisor.recommendTrainingPartner(WorldState, entityId, options);
}

// A real Carmen Sandiego-style pursuit over a real, pre-existing
// "identified and free" state -- see fugitives.js's own header for
// the full design.
function getAtLargeFugitives() {
  return fugitives.atLargeFugitives(WorldState);
}

function getFugitiveClue(incidentId) {
  return fugitives.clueForIncident(WorldState, incidentId);
}

function guessFugitiveLocation(entityId, incidentId, communityId) {
  return fugitives.guessLocation(WorldState, entityId, incidentId, communityId);
}

// Party-integrated search-and-locate -- see fugitives.js's own "Party
// integration" header. `communityIds` lets the searcher cover as many
// real candidate communities as they have real people (themselves
// plus their real party) to send, in one real attempt.
function guessFugitiveLocationWithParty(entityId, incidentId, communityIds) {
  return fugitives.guessLocationWithParty(WorldState, entityId, incidentId, communityIds);
}

// Not every search is a chase -- a real relation you have simply
// lost touch with, never the fugitive-specific evasive-flight
// behaviour. See fugitives.js's own header.
function getMissingRelations(entityId) {
  return fugitives.missingRelationsOf(WorldState, entityId);
}

function guessMissingRelationLocation(entityId, targetEntityId, communityId) {
  return fugitives.guessMissingRelationLocation(WorldState, entityId, targetEntityId, communityId);
}

function guessMissingRelationLocationWithParty(entityId, targetEntityId, communityIds) {
  return fugitives.guessMissingRelationLocationWithParty(WorldState, entityId, targetEntityId, communityIds);
}

// Character creation — see characterCreation.js's own header for the
// full design. `generateNPC`/`generateFamily`/`addFamilyMember` are
// injected rather than required back from that module, because their
// real logic lives directly in THIS file (there is no separate
// npcs.js/families.js to require) and requiring engine.js from a
// module engine.js itself requires would be circular.
// Real, computed reads over the influence economy — never stored,
// same posture as getNetWorth/getFamilyWealth. See influence.js.
function getInfluenceRating(entityId) {
  return influence.influenceRatingOf(WorldState, entityId);
}

function getPersonalInfluence(entityId) {
  return influence.personalInfluenceOf(WorldState, entityId);
}

function getFamilyPoliticalInfluence(familyId) {
  return influence.familyPoliticalInfluenceOf(WorldState, familyId);
}

function createCharacter(options = {}) {
  return characterCreation.createCharacter(WorldState, {
    ...options,
    generators: {
      generateNpc: (npcOptions) => generateNPC(npcOptions),
      generateFamily: (familyOptions) => generateFamily(familyOptions),
      addFamilyMember: (familyId, entityId, role, generationNumber) => (
        addFamilyMember(familyId, entityId, role, generationNumber)
      ),
    },
  });
}

// The lookup half of characterCreation.js — reads back parents/
// siblings/cousins for ANY entity, live, whether or not that entity
// was ever created through createCharacter() above. Backs
// `GET /api/entities/:id/family-tree`.
function getFamilyTree(entityId) {
  return characterCreation.describeFamilyTree(WorldState, entityId);
}

// Real, computed read of which Recording Academy genre Field a real
// musician performs in -- never stored, `null` for anyone not
// currently holding one of the six real music occupations. See
// musicGenres.js's own header for the full citation.
function getMusicGenreField(entityId) {
  return musicGenres.genreFieldFor(WorldState, entityId);
}

// Real, computed local power hierarchy — criminal/political/religious/
// business — for ANY community, live, never stored. See
// `mainCharacters.js`'s own header for what each of the four reuses.
// Backs `GET /api/communities/:id/main-characters`.
function getMainCharacters(communityId) {
  return mainCharacters.mainCharactersOf(WorldState, communityId);
}

// Task #148: the real, computed-never-stored recurring-character read
// over the political role's own real transition history -- see
// `recurringCharacters.js`'s own header for why only the political
// role has one. Backs `GET /api/communities/:id/political-history`.
function getPoliticalHistory(communityId) {
  return recurringCharacters.politicalHistoryOf(WorldState, communityId);
}

// `contacts.js#findOrCreateContact`'s player-facing half — the same
// injected-generators seam `createCharacter` above already uses, for
// the identical reason: the real generation logic lives directly in
// this file, so requiring it back into `contacts.js` would be
// circular.
function findOrCreateContact(entityId, options = {}) {
  return contacts.findOrCreateContact(WorldState, entityId, {
    ...options,
    generators: {
      generateNpc: (npcOptions) => generateNPC(npcOptions),
      generateFamily: (familyOptions) => generateFamily(familyOptions),
      addFamilyMember: (familyId, memberId, role, generationNumber) => (
        addFamilyMember(familyId, memberId, role, generationNumber)
      ),
    },
  });
}

// `ecosystemLinks.js`'s real gate needs the requesting entity's own
// city — reuses `events.locationOfEvent`'s real community->city
// resolution with a synthetic one-entity candidate, rather than
// re-deriving the same lookup a second time in this file.
function cityOf(entityId) {
  return events.locationOfEvent(WorldState, { affected_entity_ids: [entityId] }).cityId;
}

// Phase 4 "Digital Planet" — seven real link generators across six
// route functions, gated on `ecosystemLinks.digitalPlanetReady`.
// `entityId` identifies WHERE the request is being made from (the
// requester's own city), never a second identity check — these are
// outbound links, not an action that moves anything in this world.
function vaultStudiosLink(entityId, contentId) {
  return ecosystemLinks.vaultStudiosLink(WorldState, cityOf(entityId), contentId);
}

function vultureLink(entityId, contentType, contentId) {
  return ecosystemLinks.vultureLink(WorldState, cityOf(entityId), contentType, contentId);
}

function dreamsLink(entityId, screenId) {
  return ecosystemLinks.dreamsLink(WorldState, cityOf(entityId), screenId);
}

function venvsLink(entityId, storefrontId) {
  return ecosystemLinks.venvsLink(WorldState, cityOf(entityId), storefrontId);
}

function v4TwinLink(entityId, agentId) {
  return ecosystemLinks.v4TwinLink(WorldState, cityOf(entityId), agentId);
}

function vashTapLink(entityId, tapCode) {
  return ecosystemLinks.vashTapLink(WorldState, cityOf(entityId), tapCode);
}

// `bluff.js`'s three player-facing verbs — see that file's own header
// for why `assessThreat` never reveals `weapons.isFunctioningFirearm`'s
// real answer and why `callBluff`'s two branches are deterministic.
function intimidate(actorId, options = {}) {
  return bluff.intimidate(WorldState, {
    actorId, targetId: options.targetId, tick: WorldState.tick,
  });
}

function assessThreat(entityId, options = {}) {
  return bluff.assessThreat(WorldState, { entityId, targetId: options.targetId });
}

function askAround(askerId, options = {}) {
  return gossip.askAround(WorldState, askerId, options.subjectEntityId);
}

function callBluff(challengerId, options = {}) {
  return bluff.callBluff(WorldState, {
    challengerId, targetId: options.targetId, tick: WorldState.tick,
  });
}

// `dialogue.js#interactWith`'s player-facing half, task #96 — any
// living NPC, never only ones a mission or encounter names.
function talkTo(entityId, options = {}) {
  return dialogue.interactWith(WorldState, {
    playerEntityId: entityId, npcEntityId: options.npcEntityId, tick: WorldState.tick,
  });
}

// ---------------------------------------------------------------------------
// Territory/Community (block-tier)
// ---------------------------------------------------------------------------
// Same bound-wrapper relationship as economy.js/tick.js/players.js above.
function generateCity(options) {
  return territory.generateCity(WorldState, options);
}

function generateCommunity(options) {
  return territory.generateCommunity(WorldState, options);
}

function generateTerritoryBlock(options) {
  return territory.generateTerritoryBlock(WorldState, options);
}

// Computed rollups, Phase 2. Never stored -- standing rule 3 names
// Community Health and Reemergence explicitly. See territory.js.
function getCommunityDetail(communityId) {
  return territory.getCommunityDetail(WorldState, communityId);
}

function getCityDetail(cityId) {
  return territory.getCityDetail(WorldState, cityId);
}

function getCityReemergence(cityId) {
  return territory.getCityReemergence(WorldState, cityId);
}

// Task #228. Computed, never stored -- same posture as every rollup
// above. `getCommunityRedZone`/`getCityRedZone` are a real, honest
// classification (red/yellow/green, `authority.js`'s own already-
// measured governed/contested/lawless regime renamed); `getOrganizationRedZone`
// is the worst such zone among the real communities the organization
// actually holds ground in. See server/redZone.js.
function getCommunityRedZone(communityId) {
  return redZone.communityRedZoneOf(WorldState, communityId);
}

function getCityRedZone(cityId) {
  return redZone.cityRedZoneOf(WorldState, cityId);
}

function getOrganizationRedZone(organizationId) {
  return redZone.organizationRedZoneOf(WorldState, organizationId);
}

// Task #230. Computed, never stored. `getCaseFile` assembles the real
// evidence already in the world (witnesses, victim belief, real
// `interrogation.js` testimony); `getSuspects` ranks real candidate
// principals behind a confirmed agent -- never a guess at an unknown
// perpetrator's own identity. See server/investigation.js's own header
// for the one discipline this never breaks: it never reads
// `incident.principal_entity_id`.
function getCaseFile(incidentId) {
  return investigation.caseFileFor(WorldState, incidentId);
}

function getSuspects(incidentId) {
  return investigation.suspectsFor(WorldState, incidentId);
}

// Task #138's real player verb — see territory.js#buildBarricade's own
// header for why this moves the controlling faction's live
// 'territory' trait and re-runs the one real resolver, rather than
// writing `block.status` directly.
function buildBarricade(entityId, options = {}) {
  return territory.buildBarricade(WorldState, { ...options, entityId });
}

// ---------------------------------------------------------------------------
// Artifact/Mission system
// ---------------------------------------------------------------------------
// Same bound-wrapper relationship as economy.js/tick.js/players.js/
// territory.js above.
function generateArtifact(options) {
  return missions.generateArtifact(WorldState, options);
}

function getArtifact(artifactId) {
  return missions.getArtifact(WorldState, artifactId);
}

// Listing. `VACANCY_API_ENDPOINT_MAP.md`'s own Phase 1 list names
// `GET /api/artifacts`, and it was the one endpoint in that list never
// built -- so artifacts could be created and fetched by id but never
// discovered.
function listArtifacts() {
  return WorldState.artifacts;
}

function generateMission(options) {
  return missions.generateMission(WorldState, options);
}

function getMission(missionId) {
  return missions.getMission(WorldState, missionId);
}

function listMissions(options) {
  return missions.listMissions(WorldState, options);
}

// ---------------------------------------------------------------------------
// The mission state machine — accept, and resolve
// ---------------------------------------------------------------------------
// The reward is paid by writing a NEW individual_finances row rather
// than mutating the last one. That table is keyed (entity_id, tick) and
// getLatestFinances() reads the highest tick, so the payment becomes
// part of a person's financial history instead of quietly overwriting
// it — the same append-only reasoning ownership records follow.
function payMissionReward(entityId, amount) {
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const current = economy.getLatestFinances(WorldState, entityId);
  const record = economy.generateIndividualFinances(WorldState, entityId, {
    income: current?.income ?? 0,
    savings: Math.round(((current?.savings ?? 0) + amount) * 100) / 100,
    debt: current?.debt ?? 0,
    assets: current?.assets ?? 0,
    tick: WorldState.tick,
  });
  return { entityId, amount, newSavings: record.savings };
}

function acceptMission(missionId, entityId) {
  return missions.acceptMission(WorldState, missionId, entityId);
}

// ---------------------------------------------------------------------------
// The Behavior Engine — bound to this WorldState
// ---------------------------------------------------------------------------
// Mood, habits and routine. The `runBehavior` pass itself is NOT
// re-exported here: it belongs to the tick, and exposing a way to
// advance behavior without advancing the tick would let a caller age
// somebody's habits without time passing.
function getEntityState(entityId) {
  return behavior.getEntityState(WorldState, entityId);
}

function applyStress(entityId, delta) {
  return behavior.applyStress(WorldState, entityId, delta);
}

// `missionGenerated` is only ever non-null when the caller names a
// real `locationPropertyId` AND that location's community has a real
// criminal main character — see `missionTriggers.js`'s own header for
// why this is scoped to the criminal category and to an explicit
// location, never guessed from the habit's name. Every existing call
// (showdown's own sparring reinforcement, every direct `behavior
// .reinforceHabit` test) passes no `locationPropertyId` and gets
// `missionGenerated: null`, so this is additive, not a behavior change.
function reinforceHabit(entityId, name, options = {}) {
  const habit = behavior.reinforceHabit(WorldState, entityId, name, options);
  const locationPropertyId = options?.locationPropertyId ?? null;
  const missionGenerated = locationPropertyId == null
    ? null
    : missionTriggers.maybeTriggerMission(WorldState, entityId, locationPropertyId, { tick: WorldState.tick });
  return { ...habit, missionGenerated };
}

function listHabits(entityId) {
  return behavior.listHabits(WorldState, entityId);
}

function addScheduleEvent(entityId, options) {
  return behavior.addScheduleEvent(WorldState, entityId, options);
}

function listScheduleEvents(entityId) {
  return behavior.listScheduleEvents(WorldState, entityId);
}

function describeBehavior(entityId) {
  return behavior.describeBehavior(WorldState, entityId);
}

// ---------------------------------------------------------------------------
// The player action dispatcher
// ---------------------------------------------------------------------------
// The map's "generic action dispatcher, routes to the right
// Key/decision". A registry over verbs that already exist, not a new
// system -- see actions.js.
// The verb set the dispatcher acts through. These are THIS FILE's bound
// wrappers, not the raw modules -- resolveMission here supplies the
// payReward callback that makes a completed mission actually pay, and
// the dispatcher calling missions.js directly is exactly the bug that
// made it pay nothing.
const ACTION_VERBS = {
  acceptMission: (...args) => acceptMission(...args),
  resolveMission: (...args) => resolveMission(...args),
  resolveMissionViaStealth: (...args) => resolveMissionViaStealth(...args),
  resolveMissionViaIntel: (...args) => resolveMissionViaIntel(...args),
  resolveMissionViaDiplomacy: (...args) => resolveMissionViaDiplomacy(...args),
  resolveMissionViaLeverage: (...args) => resolveMissionViaLeverage(...args),
  resolveMissionViaSupport: (...args) => resolveMissionViaSupport(...args),
  proposeOrgMerger: (...args) => proposeOrgMerger(...args),
  proposeJoin: (...args) => proposeJoin(...args),
  negotiateMissionReward: (...args) => negotiateMissionReward(...args),
  directMission: (...args) => directMission(...args),
  broadcastMessage: (...args) => broadcastMessage(...args),
  postFlyer: (...args) => postFlyer(...args),
  drawPlay: (...args) => drawPlay(...args),
  runPlay: (...args) => runPlay(...args),
  captureEntity: (...args) => captureEntity(...args),
  disposeOfCapture: (...args) => disposeOfCapture(...args),
  interrogateCaptive: (...args) => interrogateCaptive(...args),
  directFight: (...args) => directFight(...args),
  demandTribute: (...args) => demandTribute(...args),
  investigateIncident: (...args) => investigateIncident(...args),
  enactLocalLaw: (...args) => enactLocalLaw(...args),
  repealLocalLaw: (...args) => repealLocalLaw(...args),
  installCamera: (...args) => installCamera(...args),
  disableCamera: (...args) => disableCamera(...args),
  exploitCamera: (...args) => exploitCamera(...args),
  installTelephone: (...args) => installTelephone(...args),
  installCommunityPower: (...args) => installCommunityPower(...args),
  installWiretap: (...args) => installWiretap(...args),
  removeWiretap: (...args) => removeWiretap(...args),
  foundBusiness: (...args) => foundBusiness(...args),
  produceMarijuana: (...args) => produceMarijuana(...args),
  convertCrack: (...args) => convertCrack(...args),
  importSubstance: (...args) => importSubstance(...args),
  dealDrugs: (...args) => dealDrugs(...args),
  assignRole: (...args) => assignRole(...args),
  sendSpy: (...args) => sendSpy(...args),
  attemptHoneypot: (...args) => attemptHoneypot(...args),
  holdSecretMeeting: (...args) => holdSecretMeeting(...args),
  assignInternalMission: (...args) => assignInternalMission(...args),
  discoverSecretActivity: (...args) => discoverSecretActivity(...args),
  attemptHeist: (...args) => attemptHeist(...args),
  consultBeforeHeist: (...args) => consultBeforeHeist(...args),
  revealCache: (...args) => revealCache(...args),
  designateStashHouse: (...args) => designateStashHouse(...args),
  assembleParty: (...args) => assembleParty(...args),
  releaseFromParty: (...args) => releaseFromParty(...args),
  assignPartyRole: (...args) => assignPartyRole(...args),
  getPartyOf: (...args) => getPartyOf(...args),
  getTribeWealth: (...args) => getTribeWealth(...args),
  recommendSplit: (...args) => recommendSplit(...args),
  applyRecommendedSplit: (...args) => applyRecommendedSplit(...args),
  suggestCrafting: (...args) => suggestCrafting(...args),
  getStatCard: (...args) => getStatCard(...args),
  getProgression: (...args) => getProgression(...args),
  recommendTrainingPartner: (...args) => recommendTrainingPartner(...args),
  collectTax: (...args) => collectTax(...args),
  issueTicket: (...args) => issueTicket(...args),
  assignPrisonLabor: (...args) => assignPrisonLabor(...args),
  conscriptLabor: (...args) => conscriptLabor(...args),
  enactGunBan: (...args) => enactGunBan(...args),
  enforceGunBan: (...args) => enforceGunBan(...args),
  joinOrganization: (...args) => joinOrganization(...args),
  directSabotage: (...args) => directSabotage(...args),
  performHookup: (...args) => performHookup(...args),
  getAtLargeFugitives: (...args) => getAtLargeFugitives(...args),
  getFugitiveClue: (...args) => getFugitiveClue(...args),
  guessFugitiveLocation: (...args) => guessFugitiveLocation(...args),
  guessFugitiveLocationWithParty: (...args) => guessFugitiveLocationWithParty(...args),
  getMissingRelations: (...args) => getMissingRelations(...args),
  guessMissingRelationLocation: (...args) => guessMissingRelationLocation(...args),
  guessMissingRelationLocationWithParty: (...args) => guessMissingRelationLocationWithParty(...args),
  addScheduleEvent: (...args) => addScheduleEvent(...args),
  reinforceHabit: (...args) => reinforceHabit(...args),
  resolveContest: (...args) => resolveContest(...args),
  applyHold: (...args) => applyHold(...args),
  assessTakeover: (...args) => assessTakeover(...args),
  attemptTakeover: (...args) => attemptTakeover(...args),
  buildBarricade: (...args) => buildBarricade(...args),
  saveLocation: (...args) => saveLocation(...args),
  unsaveLocation: (...args) => unsaveLocation(...args),
  holdMeeting: (...args) => holdMeeting(...args),
  sendMessage: (...args) => sendMessage(...args),
  repurposeProperty: (...args) => repurposeProperty(...args),
  breakDownItem: (...args) => breakDownItem(...args),
  stripBuilding: (...args) => stripBuilding(...args),
  lockProperty: (...args) => lockProperty(...args),
  unlockProperty: (...args) => unlockProperty(...args),
  buildHome: (...args) => buildHome(...args),
  renovateProperty: (...args) => renovateProperty(...args),
  makeThing: (...args) => makeThing(...args),
  canMakeThing: (...args) => canMakeThing(...args),
  harvest: (...args) => harvest(...args),
  canHarvest: (...args) => canHarvest(...args),
  patentSeed: (...args) => patentSeed(...args),
  purchaseSeedLicense: (...args) => purchaseSeedLicense(...args),
  restrictFishing: (...args) => restrictFishing(...args),
  purchaseFishingLicense: (...args) => purchaseFishingLicense(...args),
  searchLocation: (...args) => searchLocation(...args),
  studySource: (...args) => studySource(...args),
  quoteTrade: (...args) => quoteTrade(...args),
  tradeWith: (...args) => tradeWith(...args),
  investInTarget: (...args) => investInTarget(...args),
  manufactureAmmunition: (...args) => manufactureAmmunition(...args),
  adoptCompanion: (...args) => adoptCompanion(...args),
  findOrCreateContact: (...args) => findOrCreateContact(...args),
  placeWager: (...args) => placeWager(...args),
  attemptInsideJob: (...args) => attemptInsideJob(...args),
  issueLoan: (...args) => issueLoan(...args),
  collectDebt: (...args) => collectDebt(...args),
  enforceCollection: (...args) => enforceCollection(...args),
  placeStreetBet: (...args) => placeStreetBet(...args),
  talkTo: (...args) => talkTo(...args),
  intimidate: (...args) => intimidate(...args),
  assessThreat: (...args) => assessThreat(...args),
  callBluff: (...args) => callBluff(...args),
  askAround: (...args) => askAround(...args),
  beginJourney: (...args) => beginJourney(...args),
  getActiveJourney: (...args) => getActiveJourney(...args),
  establishCamp: (...args) => establishCamp(...args),
  joinCamp: (...args) => joinCamp(...args),
  leaveCamp: (...args) => leaveCamp(...args),
  breakCamp: (...args) => breakCamp(...args),
  getActiveCamp: (...args) => getActiveCamp(...args),
  stealVehicle: (...args) => stealVehicle(...args),
  restoreVehicle: (...args) => restoreVehicle(...args),
};

function dispatchAction(playerId, body) {
  return actions.dispatchAction(WorldState, playerId, body, ACTION_VERBS);
}

function listActions(mode) {
  return actions.listActions(mode);
}

// Missions an entity could actually take on right now. The map names
// this GET /api/missions/available/:entityId.
//
// Status alone is the whole answer, and the first version of this
// carried a second `.filter((m) => m.assigned_entity_id == null)` on
// top of it. That filter could never fire: `acceptMission` sets
// `status = 'accepted'` and `assigned_entity_id` in the same two lines,
// so an available mission is never a held one. A mutation deleting the
// filter broke no test, which is how it was found — unreachable
// defensive code is code nobody has ever checked, and it reads as if
// the two fields could disagree.
//
// Takes an entityId and does not filter on it, deliberately: the route
// is per-entity because the map made it per-entity, and validating that
// the entity is real is worth more than pretending missions are
// targeted when nothing in the schema targets them.
function availableMissions(entityId) {
  if (!getLiveEntity(entityId)) throw new Error(`no entity with id ${entityId}`);
  return missions.listMissions(WorldState, { status: 'available' });
}

// ---------------------------------------------------------------------------
// Contest resolution
// ---------------------------------------------------------------------------
// The engine owns who wins, because it owns the people and their
// ratings. VDP owns the card, VAGO owns the market, Vavlt Stvdios owns
// the stream — that split is unchanged; this fills the hole in the
// middle of it where a winner used to be supplied by hand.
function rateEntity(entityId, discipline) {
  return contest.rateEntity(WorldState, entityId, discipline);
}

// **Stakes, for combat specifically.** `contest.js`'s own header is
// explicit that the module "decides who wins. It does not pay, book,
// or broadcast" — deliberately no side effects, so VDP's Combat Sports
// district (which calls it directly, never through here) stays exactly
// as fast and pure as it is today. `competition.js`'s tick-driven
// games hold the other four disciplines and name the reason combat is
// excluded from them: "it holds games, not fights" — combat is left
// for "a caller who means it". A player entering combat through their
// own action IS that caller, and a fight nothing costs was never
// dangerous.
//
// **Combat only — sport/teamSport/precision/wits are unchanged.**
// Those are competition.js's own safe settlement games; entering one
// through the dispatcher must not suddenly cost more than entering one
// through a tick does.
//
//: Chosen, not measured — there is no source document to derive "the
//: cost of a fight" from, unlike `tick.js`'s own DAILY_* stress
//: constants, which are RATES against a recurring condition rather
//: than a single event. A fight is a one-time shock: large enough to
//: read as real danger, small enough that a single loss does not by
//: itself put an ordinary person into crisis.
const SHOWDOWN_STRESS_WIN = 5;
const SHOWDOWN_STRESS_LOSS = 15;

//: There is no trait literally named "pride" in the 114-trait sheet.
//: `personality.Confidence` is the real one it maps to — an internal
//: measure of self-belief, which is what winning or losing a real
//: fight actually moves. Symmetric on purpose: unlike stress (where
//: losing is argued to cost more because it is the physically worse
//: outcome), there is no equivalent argument that a pride swing should
//: be lopsided — a win and a loss are the same event seen from either
//: side of it.
const SHOWDOWN_CONFIDENCE_SWING = 8;

//: Exertion, not outcome — a fight costs real stamina whether you win
//: it or not, which is why this applies to both entrants alike rather
//: than splitting win/loss the way stress does. `physical.Stamina` is
//: clamped 0..100 by `applyKeyModifier` itself, so repeated fighting
//: depletes it without going negative.
const SHOWDOWN_STAMINA_COST = 10;

//: How much one real fight reinforces the habit of fighting —
//: `competition.js`'s own `COMPETE_REINFORCEMENT` for its friendly
//: games, reused rather than re-guessed: both are "how much one bout
//: moves a habit", and a showdown through the dispatcher is not a
//: different KIND of occasion, only a more dangerous one.
const SHOWDOWN_SPARRING_REINFORCEMENT = 2;

function resolveContest(options) {
  const result = contest.resolveContest(WorldState, options);

  // Real influence growth on ANY resolved contest, not just combat —
  // winning is winning. `relationships.influence` is a single shared
  // value per pair (influence.js's own header), so one raise per real
  // loser already is the loss from their own side; a second, opposite
  // call on the same event would cancel itself out, so there is
  // deliberately only one.
  for (const { entityId: loserId } of result.ratings) {
    if (loserId === result.winnerId) continue;
    influence.raiseInfluence(WorldState, result.winnerId, loserId);
  }

  if (result.discipline !== 'combat') return result;

  const now = WorldState.tick;
  const entrantIds = result.ratings.map((r) => r.entityId);
  for (const entityId of entrantIds) {
    const won = entityId === result.winnerId;
    // **The loser's own real outcome, by direct instruction — "NPCs
    // can run, tap out, choose not to fight."** `result.loserOutcomes`
    // is real for every combat contest (contest.js's own
    // `resolveLoserOutcome`); `'defeated'` is the unchanged original
    // behaviour, so a world where nobody ever flees or submits is
    // byte-identical to before this existed.
    const outcome = won ? null : result.loserOutcomes?.[entityId] ?? 'defeated';
    behavior.applyStress(WorldState, entityId, won ? SHOWDOWN_STRESS_WIN : SHOWDOWN_STRESS_LOSS);
    applyKeyModifierTo(
      WorldState, entityId, 'personality', 'Confidence',
      won ? SHOWDOWN_CONFIDENCE_SWING : -SHOWDOWN_CONFIDENCE_SWING, now,
    );
    applyKeyModifierTo(WorldState, entityId, 'physical', 'Stamina', -SHOWDOWN_STAMINA_COST, now);
    // "Could also gain skills" — real, but slow and earned, the same
    // way `compete` grows athleticism: one bout barely moves it, a
    // habit of fighting does. Reinforced for both entrants, winner or
    // not — showing up to the fight is the thing being practised.
    reinforceHabit(entityId, 'sparring', { amount: SHOWDOWN_SPARRING_REINFORCEMENT });
    worldStore.addMemory(WorldState, {
      entityId,
      memoryType: won ? 'positive' : 'negative',
      category: 'conflict',
      description: won ? 'won a real fight'
        : outcome === 'fled' ? 'fled a real fight'
          : outcome === 'submitted' ? 'submitted in a real fight'
            : 'lost a real fight',
      importance: 60,
      emotionLevel: won ? 55 : 75,
      relatedEntityIds: entrantIds.filter((id) => id !== entityId),
      tick: now,
    });
  }

  const recorded = tick.recordEvents(WorldState, [{
    type: 'combat_showdown',
    severity: 'medium',
    note: `combat: ${result.winnerId} beat ${entrantIds.filter((id) => id !== result.winnerId).join(', ')}`,
    tick: now,
    affected_entity_ids: entrantIds,
    global_effects: {
      discipline: 'combat',
      winnerId: result.winnerId,
      favouriteId: result.favouriteId,
      upset: result.upset,
      contestId: result.contestId,
    },
  }]);

  return { ...result, stakesApplied: true, events: recorded };
}

function verifyContest(result) {
  return contest.verifyContest(WorldState, result);
}

function verifyHold(result) {
  return contest.verifyHold(WorldState, result);
}

// ---------------------------------------------------------------------------
// The takeover key
// ---------------------------------------------------------------------------
// `COMPOSITION_REQUIREMENTS_TRIBE_COHESION.md`'s two shapes, bound to
// this file's WorldState. See server/control.js.
//
// **The tribe is not a parameter.** A player acts as themselves, which
// `actions.js` enforces by refusing a body that names an actor — and
// the same argument applies one level up: a player takes a building
// FOR THEIR OWN FAMILY, not for whichever tribe they nominate.
// `tribeIdFor` reads it off `family_memberships`, so naming somebody
// else's family is not a thing the API can be asked to do.
// The lookup `tribeIdFor` throws on. Split out so a READ — task #97's
// `savedLocationsOf` — can ask the same real question without an
// absent family turning a list into a thrown error: `control.assess`
// already returns null for a tribeId nobody holds (it looks the id up
// in `worldState.families` and finds nothing), so `null` here is the
// honest, already-handled answer rather than a special case this file
// has to invent.
function familyIdOf(entityId) {
  const membershipRow = (WorldState.familyMemberships || [])
    .find((m) => m.entity_id === entityId);
  return membershipRow ? membershipRow.family_id : null;
}

function tribeIdFor(entityId) {
  const familyId = familyIdOf(entityId);
  if (familyId === null) {
    throw new Error(
      `entity ${entityId} belongs to no family, and a takeover is a tribe acting together. `
      + 'COMPOSITION_REQUIREMENTS_TRIBE_COHESION.md makes internal cohesion half the '
      + 'resolution, and a tribe of one has none to measure.',
    );
  }
  return familyId;
}

// ---------------------------------------------------------------------------
// Meetings
// ---------------------------------------------------------------------------
// **The caller is always at their own meeting.** `attendeeIds` names
// the others; this adds the actor, so a player cannot arrange a
// sit-down between other people and have it count as theirs — the same
// argument `actions.js` makes about `participantIds` on a contest.
//
// Events go through the Event phase for the reason `attemptTakeover`
// does: a meeting a player called is an `events` row of exactly the
// same shape and id sequence as one a tick produced.
function holdMeeting(entityId, options = {}) {
  const others = (options.attendeeIds || []).filter((id) => id !== entityId);
  const result = meetings.hold(WorldState, {
    attendeeIds: [entityId, ...others],
    purpose: options.purpose ?? 'sit-down',
    topic: options.topic ?? null,
    calledBy: entityId,
    tick: WorldState.tick,
  });
  return { ...result, events: tick.recordEvents(WorldState, result.events) };
}

// ---------------------------------------------------------------------------
// A directed message — the one thing a meeting cannot do
// ---------------------------------------------------------------------------
// **§22 Communication's own note:** "a fact told outside a meeting
// still has no addressee — it spreads to whoever you speak to rather
// than to whoever you meant to tell." `holdMeeting` above needs
// everybody in the same room; this is the opposite case, one named
// recipient regardless of distance, through `media.js`'s own real
// letter/telephone channels.
function sendMessage(entityId, options = {}) {
  const toEntityId = Number(options.toEntityId);
  const knowledge = media.sendMessage(WorldState, {
    fromEntityId: entityId,
    toEntityId,
    subjectEntityId: options.subjectEntityId === undefined || options.subjectEntityId === null
      ? null : Number(options.subjectEntityId),
    tick: WorldState.tick,
  });
  // Task #191: every real call runs through this one real choke
  // point, so a wiretap intercepts it here rather than behind a
  // second, dedicated player verb — a no-op for every call that is
  // not a telephone call or whose line nobody has tapped. See
  // wiretapping.js's own header.
  const intercepted = wiretapping.interceptIfWiretapped(WorldState, {
    fromEntityId: entityId, toEntityId, knowledge, tick: WorldState.tick,
  });
  return { knowledge, intercepted };
}

// ---------------------------------------------------------------------------
// Repurposing — a building's past does not fix its future
// ---------------------------------------------------------------------------
// **Only whoever holds it may change what it is.** `ownership_records`
// is append-only and `property.getCurrentOwner` is the read over it, so
// this is one lookup — and it is the check that makes the takeover key
// mean something beyond a line in the history: you take the Arch, and
// THEN you can make it a fortress.
//
// A family's holding counts for its members, which is how a tribe's
// takeover becomes a tribe's building. `owner_type` is the schema's own
// word for which of those a row records.
function repurposeProperty(entityId, options = {}) {
  const target = (WorldState.properties || []).find((p) => p.id === Number(options.propertyId));
  if (!target) throw new Error(`no property with id ${options.propertyId}`);

  const owner = property.getCurrentOwner(WorldState, target.id);
  if (!owner) {
    throw new Error(
      `property ${target.id} has no recorded owner, and only an owner may change what a `
      + 'building is. Take it first.',
    );
  }
  const mine = owner.owner_entity_id === entityId
    || (WorldState.familyMemberships || []).some(
      (m) => m.entity_id === entityId && m.family_id === owner.owner_entity_id,
    );
  if (!mine) {
    throw new Error(
      `property ${target.id} belongs to ${owner.owner_type} ${owner.owner_entity_id}, `
      + `not to entity ${entityId} or their family.`,
    );
  }

  const result = landmarks.repurpose(WorldState, {
    propertyId: target.id,
    toType: options.toType,
    tick: WorldState.tick,
    note: options.note ?? null,
  });
  if (result === null) {
    throw new Error(`property ${target.id} is already ${options.toType}`);
  }
  return result;
}

// ---------------------------------------------------------------------
// Salvage — taking apart and making
// ---------------------------------------------------------------------
// Thin on purpose. `salvage.js` holds every rule; these exist so the
// action dispatcher calls the ENGINE rather than the module underneath,
// which is the invariant `actions.assertVerbsPresent` was written to
// protect after calling a module directly made a completed mission pay
// nothing.

function investInTarget(entityId, options = {}) {
  return investments.invest(WorldState, {
    investorEntityId: entityId,
    targetEntityId: Number(options.targetEntityId),
    category: options.category,
    amount: Number(options.amount),
    tick: WorldState.tick,
  });
}

function breakDownItem(entityId, options = {}) {
  return salvage.breakDown(WorldState, entityId, options.itemName, {
    quantity: options.quantity ?? 1,
    tick: WorldState.tick,
  });
}

function stripBuilding(entityId, options = {}) {
  return salvage.stripProperty(WorldState, entityId, Number(options.propertyId), {
    tick: WorldState.tick,
    force: options.force === true,
  });
}

function lockProperty(entityId, options = {}) {
  return property.lockProperty(WorldState, entityId, Number(options.propertyId));
}

function unlockProperty(entityId, options = {}) {
  return property.unlockProperty(WorldState, entityId, Number(options.propertyId));
}

// Task #239, by direct instruction: "construction and building
// houses... doing homework [home repairs]... remodeling." Both wrap
// real, already-built mechanisms rather than inventing new ones:
// `construction.js` (own real build/finance/lifecycle mechanic, only
// ever reached passively per-tick before this) and `property.
// renovateProperty` (the active half of maintenance, see that
// function's own header). The identical "give a real passive
// mechanism a real player verb" shape `foundBusiness` already took.
function buildHome(entityId, options = {}) {
  // eslint-disable-next-line global-require
  const construction = require('./construction.js');
  return construction.constructResidentialProperty(WorldState, {
    builderId: entityId,
    communityId: Number(options.communityId),
    cityId: options.cityId == null ? null : Number(options.cityId),
  });
}

function renovateProperty(entityId, options = {}) {
  return property.renovateProperty(WorldState, entityId, Number(options.propertyId));
}

function makeThing(entityId, options = {}) {
  return salvage.make(WorldState, entityId, options.product, { tick: WorldState.tick });
}

function canMakeThing(entityId, options = {}) {
  return salvage.canMake(WorldState, entityId, options.product);
}

// Task #133's missing half — `produce.harvest`/`.canHarvest` had no
// player-facing verb at all (`grep -rn "harvest" server/actions.js
// server/engine.js` returned nothing before this), the identical trap
// `missionVariety.js`'s own header already names for the business/
// drug/extortion missions it deferred: a mission that pointed at a
// generator nothing routes to. Same bound-wrapper shape as
// makeThing/canMakeThing immediately above.
//
// Task #190 routes the real crop/fish names through
// `agribusiness.js`'s own gate instead of `produce.js` directly —
// `canHarvestCrop`/`canHarvestFish` both call `produce.canHarvest`
// first and return its own unchanged result whenever no patent or
// fishing restriction exists, so this is a no-op for every existing
// world and test unless something has actually called
// `patentSeed`/`restrictFishing`. Every other primary-produce name
// (raw_meat, raw_fiber, salt, clean_water) is untouched, still
// `produce.canHarvest` directly.
function harvest(entityId, options = {}) {
  const check = canHarvest(entityId, options);
  if (!check.ok) throw new Error(`cannot harvest ${options.name}: ${check.reason}`);
  return produce.harvest(WorldState, entityId, options.name, { tick: WorldState.tick });
}

function canHarvest(entityId, options = {}) {
  if (options.name === 'raw_fish') return agribusiness.canHarvestFish(WorldState, entityId);
  if (produce.PRIMARY_PRODUCE[options.name]?.category === 'crops') {
    return agribusiness.canHarvestCrop(WorldState, entityId, options.name);
  }
  return produce.canHarvest(WorldState, entityId, options.name);
}

// Task #190: a real seed patent, leader-only — the identical
// `organization.leader_id === actorId` authority gate `demandTribute`
// already holds for a different organization-led act, checked here
// rather than inside `agribusiness.js` itself (that module takes a
// pre-validated `corporationId`, the same division of labour
// `realGovernmentLedBy` already draws for every government act below).
function patentSeed(actorId, options = {}) {
  const organization = (WorldState.organizations || [])
    .find((o) => o.id === Number(options.corporationId));
  if (!organization) {
    throw new Error(`patentSeed: no real organization ${options.corporationId}.`);
  }
  if (organization.leader_id == null || organization.leader_id !== actorId) {
    throw new Error(`patentSeed: entity ${actorId} does not lead organization ${organization.id}.`);
  }
  return agribusiness.patentSeed(WorldState, { ...options, corporationId: organization.id });
}

function purchaseSeedLicense(actorId, options = {}) {
  return agribusiness.purchaseSeedLicense(WorldState, { ...options, entityId: actorId });
}

// Task #190: a real fishing restriction, leader-only — the identical
// `realGovernmentLedBy` gate `collectTax`/`enactLocalLaw` already use.
function restrictFishing(actorId, options = {}) {
  const government = realGovernmentLedBy(actorId, options.governmentOrganizationId);
  return agribusiness.restrictFishing(WorldState, { governmentOrganizationId: government.organization_id });
}

function purchaseFishingLicense(actorId, options = {}) {
  return agribusiness.purchaseFishingLicense(WorldState, { ...options, entityId: actorId });
}

// A real location always has a real propertyId, so — unlike
// `reinforceHabit` above — the mission-trigger check always runs
// here; `missionTriggers.js` itself is what returns `null` honestly
// when this location's community has no real criminal main character,
// or already has an open job, or the draw just does not land.
//
// Task #101 adds a second, independent trigger read off what the
// search actually turned up (`result.found`) rather than only where
// it happened — `maybeTriggerItemMission` returns null for anything
// but a real disguise item, and for a disguise item it still returns
// null if the first trigger just filled this same location's one open
// slot (see that function's own header).
function searchLocation(entityId, options = {}) {
  const propertyId = Number(options.propertyId);
  const result = discovery.search(WorldState, entityId, propertyId, {
    tick: WorldState.tick,
  });
  const missionGenerated = missionTriggers.maybeTriggerMission(WorldState, entityId, propertyId, {
    tick: WorldState.tick,
  });
  const itemMissionGenerated = missionTriggers.maybeTriggerItemMission(
    WorldState, entityId, propertyId, result.found, { tick: WorldState.tick },
  );
  // Task #241: the identical real trigger, extended to a rare
  // artifact or notable book find rather than only a disguise item.
  const rareFindMissionGenerated = missionTriggers.maybeTriggerRareFindMission(
    WorldState, entityId, propertyId, result.found, { tick: WorldState.tick },
  );
  return { ...result, missionGenerated, itemMissionGenerated, rareFindMissionGenerated };
}

// `weapons.js`'s manufacturing gate, the player-facing half — see its
// own header for why this is era-gated and occupation-gated rather
// than a passive regen.
function manufactureAmmunition(entityId, options = {}) {
  return weapons.manufactureAmmunition(WorldState, entityId, options.ammoName, {
    tick: WorldState.tick,
  });
}

// `companions.js`'s real gap — task #186, "animal companions... for
// defense/companionship." See that file's own header.
function adoptCompanion(entityId, options = {}) {
  return companions.adoptCompanion(WorldState, entityId, options.type, {
    tick: WorldState.tick,
  });
}

// `casino.js`'s real staked wagering, the player-facing half — see
// its own header for the real sourced house edges and why this is a
// separate mechanic from `contest.js`'s stakes-free house games.
function placeWager(entityId, options = {}) {
  return casino.placeWager(WorldState, {
    entityId, propertyId: options.propertyId, game: options.game, stake: options.stake,
    tick: WorldState.tick,
  });
}

// `casino.js#attemptInsideJob`'s player-facing half, task #65 — the
// actor is the real REQUESTING entity, never the insider themselves
// (an insider is a real employee `leadership.complianceDraw` decides
// cooperates or not, named by `insiderEntityId` in the body).
function attemptInsideJob(entityId, options = {}) {
  return casino.attemptInsideJob(WorldState, {
    entityId: options.insiderEntityId, requestingEntityId: entityId,
    propertyId: options.propertyId, tick: WorldState.tick,
  });
}

// `loanSharking.js`'s real player-facing verbs — task #66. The actor
// is always the real lender/bookie (the "a player acts as themselves"
// rule), never named in the body.
function issueLoan(entityId, options = {}) {
  return loanSharking.issueLoan(WorldState, {
    lenderEntityId: entityId, borrowerEntityId: options.borrowerEntityId,
    principal: options.principal, tick: WorldState.tick,
  });
}

function collectDebt(entityId, options = {}) {
  return loanSharking.collectDebt(WorldState, {
    loanId: options.loanId, entityId, tick: WorldState.tick,
  });
}

function enforceCollection(entityId, options = {}) {
  return loanSharking.enforceCollection(WorldState, {
    loanId: options.loanId, entityId, tick: WorldState.tick,
  });
}

function placeStreetBet(entityId, options = {}) {
  return loanSharking.placeStreetBet(WorldState, {
    bettorEntityId: entityId, bookieEntityId: options.bookieEntityId,
    contestantIds: options.contestantIds, pickedEntityId: options.pickedEntityId,
    stake: options.stake, discipline: options.discipline, contestId: options.contestId ?? null,
    tick: WorldState.tick,
  });
}

// ---------------------------------------------------------------------
// Study — §24, the player-facing half
// ---------------------------------------------------------------------
// Thin for the same reason as the salvage wrappers above: the action
// dispatcher calls the engine, never `knowledge.js` directly, so this
// exists to be the one place `assertVerbsPresent` protects.
//
// **Validated against `sourcesFor`, not trusted as a bare pair.** A
// player could otherwise name `{source: 'universities', field:
// 'science'}` with no university in their city and no such claim would
// ever be checked — the same "confirm it against real state first"
// rule `generateMission` already holds for an artifact or a location.
function studySource(entityId, options = {}) {
  const candidates = knowledge.sourcesFor(WorldState, entityId, { tick: WorldState.tick });
  const match = candidates.find((c) => c.source === options.source && c.field === options.field
    && (options.teacherId == null || c.teacherId === Number(options.teacherId)));
  if (!match) {
    throw new Error(
      `entity ${entityId} has no real way to study "${options.field}" from "${options.source}" right now `
      + '— they may not carry it, no such place is open in their city, or nobody nearby teaches it.',
    );
  }

  const moved = knowledge.study(WorldState, entityId, match, { tick: WorldState.tick });
  if (!moved) {
    throw new Error(
      `entity ${entityId} could not learn anything from this session — they may not be able to read `
      + 'yet (see knowledge.canRead), or they already know more than this source has left to teach.',
    );
  }
  return moved;
}

// A read, not an action — what this entity could name in `study` right
// now. `GET /api/players/:id/study-sources` in server.js, alongside
// `availableMissions` above as the same shape of "look before you act".
function studySourcesFor(entityId) {
  if (!getLiveEntity(entityId)) throw new Error(`no entity with id ${entityId}`);
  return knowledge.sourcesFor(WorldState, entityId, { tick: WorldState.tick });
}

// ---------------------------------------------------------------------
// Trade — §26/§27/§28, the player-facing half
// ---------------------------------------------------------------------
// `barter.exchange` has been real, complete and reachable by nothing
// since it was written: no action verb, no route, so no player has
// ever been able to actually acquire anything. This is `studySource`'s
// own gap, one file over.
//
// **`cityId` is derived from the actor's own community, never taken
// from the caller** — the same posture `tribeIdFor` holds for a
// takeover: a player's own location sets which market they are
// bartering in, not whichever city happens to price something in
// their favour. The same lookup `knowledge.js`/`statecraft.js` each do
// locally for the same reason.
function cityOfEntity(entityId) {
  const npc = (WorldState.npcs || []).find((n) => n.id === entityId);
  const community = (WorldState.communities || []).find((c) => c.id === npc?.communityId);
  return community?.city_id ?? null;
}

// A read, not an action — the price a trade would settle at, without
// moving anything. `make-thing`'s `check` flag is the precedent: look
// before you spend what you are carrying.
function quoteTrade(entityId, options = {}) {
  if (!getLiveEntity(entityId)) throw new Error(`no entity with id ${entityId}`);
  return barter.agreedPrice(WorldState, options.itemName, {
    buyerId: entityId,
    sellerId: options.sellerId == null ? null : Number(options.sellerId),
    quantity: options.quantity ?? 1,
    cityId: cityOfEntity(entityId),
  });
}

function tradeWith(entityId, options = {}) {
  if (!getLiveEntity(entityId)) throw new Error(`no entity with id ${entityId}`);
  return barter.exchange(WorldState, {
    buyerId: entityId,
    sellerId: Number(options.sellerId),
    itemName: options.itemName,
    quantity: options.quantity ?? 1,
    cityId: cityOfEntity(entityId),
    tick: WorldState.tick,
  });
}

// A read, not an action — the real Oregon Trail stakes for this
// entity right now: `mortality.survivalScarcity` is how short their
// city is of food/water/medicine (0..1, the worst of the three, not
// the average) and `areaStats.isBelowPovertyLine` against their own
// `getNetWorth` is the same real threshold `crime.js`'s two
// deprivation checks already read — a resident below it, in a city
// that is really short, has a real per-tick chance of being pushed
// into theft by `crime.advanceFriction`'s own mechanism, already
// running, not simulated here. See dev-docs/TUTORIAL_MISSIONS_DESIGN.md.
function survivalStatusFor(entityId) {
  if (!getLiveEntity(entityId)) throw new Error(`no entity with id ${entityId}`);
  const cityId = cityOfEntity(entityId);
  const scarcity = mortality.survivalScarcity(WorldState, cityId);
  const povertyLine = areaStats.povertyLine(WorldState);
  const netWorth = economy.getNetWorth(WorldState, entityId);
  return {
    cityId,
    scarcity,
    povertyLine,
    netWorth,
    atRisk: scarcity > 0 && areaStats.isBelowPovertyLine(netWorth, povertyLine),
  };
}

// ---------------------------------------------------------------------
// Mission Chain #0 — "Secure Your Household" — Chain #1 — "Start Here"
// ---------------------------------------------------------------------
// Not a player action — this seeds a fresh citizen's own opening state
// (a starting book, up to fourteen real missions across both chains)
// once, explicitly, rather than firing automatically inside
// generatePlayer(). generatePlayer() is used by tests and other flows
// that do not want tutorial content appearing uninvited; a caller who
// wants the tutorial asks for it. See dev-docs/TUTORIAL_MISSIONS_DESIGN.md
// and server/tutorialMissions.js's own header for Chain #0.
function seedTutorialStart(entityId, options = {}) {
  if (!getLiveEntity(entityId)) throw new Error(`no entity with id ${entityId}`);
  return tutorialMissions.seedTutorialStart(WorldState, entityId, options);
}

// A read, not an action — every tutorial Mission this citizen was
// ever offered, with each one's CURRENT real status. Same
// look-before/after shape as `study-sources`/`survival-status`.
function tutorialProgressFor(entityId) {
  if (!getLiveEntity(entityId)) throw new Error(`no entity with id ${entityId}`);
  return tutorialMissions.tutorialProgressFor(WorldState, entityId);
}

// Task #106 — a real, computed-live checklist of concrete things this
// entity could do right now. See `objectives.js`'s own header for
// what is and is not in it, and why.
function objectivesFor(entityId, options = {}) {
  return objectives.objectivesFor(WorldState, entityId, options);
}

// Task #97 — three verbs over `savedLocations.js`'s own plain bookmark
// list. Saving and unsaving are writes, gated the same way every
// other action-verb wrapper here is: the entity must be real.
// `savedLocationsOf` is the read, and it is the one that does the real
// work — attaching `control.assess`'s own requirements card to every
// bookmark, computed LIVE (standing rule 3) rather than stored on the
// row. An entity with no family at all still gets its bookmarks back,
// each with `requirementsCard: null` — `familyIdOf` over `tribeIdFor`
// on purpose, because a list is a read and a missing family is an
// honest unmet precondition for the CARD, not for the LIST.
function saveLocation(entityId, options = {}) {
  if (!getLiveEntity(entityId)) throw new Error(`no entity with id ${entityId}`);
  return savedLocations.saveLocation(WorldState, entityId, {
    scale: options.scale,
    locationId: options.locationId,
    tick: WorldState.tick,
  });
}

function unsaveLocation(entityId, savedLocationId) {
  if (!getLiveEntity(entityId)) throw new Error(`no entity with id ${entityId}`);
  savedLocations.unsaveLocation(WorldState, entityId, savedLocationId);
  return { unsaved: true };
}

function savedLocationsOf(entityId) {
  if (!getLiveEntity(entityId)) throw new Error(`no entity with id ${entityId}`);
  const tribeId = familyIdOf(entityId);
  return savedLocations.savedLocationRowsOf(WorldState, entityId).map((row) => ({
    id: row.id,
    scale: row.scale,
    locationId: row.location_id,
    savedTick: row.saved_tick,
    requirementsCard: control.assess(WorldState, {
      scale: row.scale,
      locationId: row.location_id,
      tribeId,
      tick: WorldState.tick,
    }),
  }));
}

// Task #143. `allyTribeIds` is a list of OTHER tribes' real family ids
// — named directly, the one real exception to "a player acts as
// themselves": an ally is somebody else's tribe by definition, and
// `control.coalitionAllies` is the real gate on whether naming one
// does anything (a real, pre-existing, sufficiently-trusted
// relationship to the actor's own tribe). Naming a tribe with no such
// relationship is not refused — it is simply not an ally, the same
// "a real, eligible subset, never the raw request" shape `control.
// assess` already returns.
function assessTakeover(entityId, options = {}) {
  return control.assess(WorldState, {
    scale: options.scale,
    locationId: options.locationId,
    tribeId: tribeIdFor(entityId),
    tick: WorldState.tick,
    allyTribeIds: options.allyTribeIds,
  });
}

function attemptTakeover(entityId, options = {}) {
  const result = control.attempt(WorldState, {
    scale: options.scale,
    locationId: options.locationId,
    tribeId: tribeIdFor(entityId),
    tick: WorldState.tick,
    allyTribeIds: options.allyTribeIds,
  });
  if (result === null) {
    throw new Error(
      `no ${options.scale} with id ${options.locationId} to take`,
    );
  }
  // Recorded through the Event phase rather than pushed here, so a
  // player's takeover is an `events` row of exactly the same shape and
  // id sequence as one the tick produced.
  const recorded = tick.recordEvents(WorldState, result.events);
  return { ...result, events: recorded };
}

// A directed mission's own real completion raises real influence
// between whoever issued it and whoever carried it out — see
// leadership.js/influence.js. Only completion, not failure or
// abandonment: that was the real event asked for, and this file does
// not invent a matching decrease nobody asked for. Shared by every
// real path that can resolve a mission (plain self-declaration here,
// plus the three task #209 approaches below) rather than copied into
// each — the twenty-sixth standing rule's own contract-change
// threshold, reached the moment a second real caller needed it.
function bumpIssuerInfluence(mission) {
  if (
    mission.status === 'completed'
    && mission.issued_by_entity_id != null
    && mission.assigned_entity_id != null
    && mission.issued_by_entity_id !== mission.assigned_entity_id
  ) {
    influence.raiseInfluence(WorldState, mission.issued_by_entity_id, mission.assigned_entity_id);
  }
}

function resolveMission(missionId, options = {}) {
  const result = missions.resolveMission(WorldState, missionId, {
    ...options,
    payReward: payMissionReward,
  });
  bumpIssuerInfluence(result.mission);
  return result;
}

// ---------------------------------------------------------------------------
// Task #209 — non-combat mission resolution paths
// ---------------------------------------------------------------------------
// `missionResolution.js` carries the real mechanism each of these
// composes (stealth/intel: `espionage`'s own aptitude/detection
// formulas, applied to the mission holder themselves; diplomacy:
// `meetings.hold` with the one real contested purpose). This file's
// only job, same as `resolveMission` above, is injecting the real
// `payReward` seam and the real issuer/executor influence bump — the
// identical division of labour every other wrapper in this section
// already holds between a module that takes `worldState` explicitly
// and the engine that binds it to the live world.
function resolveMissionViaStealth(missionId, entityId, options = {}) {
  const result = missionResolution.resolveViaStealth(WorldState, missionId, entityId, {
    ...options,
    payReward: payMissionReward,
  });
  bumpIssuerInfluence(result.mission);
  return result;
}

function resolveMissionViaIntel(missionId, entityId, options = {}) {
  const result = missionResolution.resolveViaIntel(WorldState, missionId, entityId, {
    ...options,
    payReward: payMissionReward,
  });
  bumpIssuerInfluence(result.mission);
  return result;
}

function resolveMissionViaDiplomacy(missionId, entityId, options = {}) {
  const result = missionResolution.resolveViaDiplomacy(WorldState, missionId, entityId, {
    ...options,
    payReward: payMissionReward,
  });
  bumpIssuerInfluence(result.mission);
  return { ...result, events: tick.recordEvents(WorldState, result.meeting.events) };
}

// Task #212: business leverage (debts, blackmail) as a real mission-
// resolution tool. Same seams as the three wrappers above.
function resolveMissionViaLeverage(missionId, entityId, options = {}) {
  const result = missionResolution.resolveViaLeverage(WorldState, missionId, entityId, {
    ...options,
    payReward: payMissionReward,
  });
  bumpIssuerInfluence(result.mission);
  return result;
}

// Task #234: a real family member or associate supporting a currently
// imprisoned person. See server/incarceratedFamily.js's own header.
function resolveMissionViaSupport(missionId, entityId, options = {}) {
  return incarceratedFamily.resolveViaSupport(WorldState, missionId, entityId, options);
}

// Task #242: a real merger between two organizations, negotiated the
// identical real way negotiateMissionReward (task #229) already
// negotiates a counteroffer. See server/orgMergers.js's own header.
function proposeOrgMerger(entityId, options = {}) {
  const result = orgMergers.proposeMerger(WorldState, { ...options, entityId });
  return { ...result, events: tick.recordEvents(WorldState, result.meeting.events) };
}

// Task #243: a real individual negotiating real terms to join an
// organization. See server/joinNegotiation.js's own header.
function proposeJoin(entityId, options = {}) {
  const result = joinNegotiation.proposeJoin(WorldState, { ...options, entityId });
  return { ...result, events: tick.recordEvents(WorldState, result.meeting.events) };
}

// Task #229, second half: a real counteroffer on a still-`'available'`
// mission's own reward, resolved through the identical real
// `meetings.hold('negotiate')` + `keys.feelingToward` machinery
// `resolveMissionViaDiplomacy` above already uses -- see
// missionResolution.js's own header. `entityId` is the proposer,
// resolved from their own player record like every other actor-
// performing verb (the fourth standing Phase-3 rule).
function negotiateMissionReward(missionId, entityId, options = {}) {
  const result = missionResolution.negotiateMissionReward(WorldState, missionId, entityId, options);
  return { ...result, events: tick.recordEvents(WorldState, result.meeting.events) };
}

// ---------------------------------------------------------------------------
// Property Engine
// ---------------------------------------------------------------------------
// Same bound-wrapper relationship as economy.js/tick.js/players.js/
// territory.js/missions.js above.
function generateProperty(options) {
  return property.generateProperty(WorldState, options);
}

function getProperty(propertyId) {
  return WorldState.properties.find((p) => p.id === Number(propertyId)) ?? null;
}

function listProperties() {
  return WorldState.properties;
}

// Derived, never stored -- takes the property, not an id, because it is
// a pure function of the row. See property.js's header.
function currentPropertyValue(prop) {
  return property.currentValue(prop);
}

function recordOwnership(options) {
  return property.recordOwnership(WorldState, options);
}

function getCurrentOwner(entityId) {
  return property.getCurrentOwner(WorldState, entityId);
}

function getOwnershipHistory(entityId) {
  return property.getOwnershipHistory(WorldState, entityId);
}

// Task #238, by direct instruction: "Everything has statistics and a
// card" -- not just buildings, lakes/forests/parks/zoos too. Both of
// these were already fully real and fully generic before this task;
// what was missing was a single read that surfaces them for ANY
// property regardless of `landmark_category`, so a park or a lake
// reads exactly as completely as a skyscraper, with zero new category
// branches. See `server.js#GET /api/properties/:id`.
//
// `landmarks.significanceOf` already returns 0 (a real reading, not
// an absence) for a property with no history, and null only for a
// property that does not exist -- no change needed here.
function landmarkSignificanceOf(propertyId) {
  return landmarks.significanceOf(WorldState, propertyId);
}

// The real, actor-independent half of task #97's own "requirements
// card" -- `control.compositionFor` needs no tribe at all, unlike
// `control.assess` (which returns null without one). `compositionFor`
// has no category branch in its own `SCALES.property` definition
// (`control.js`): a park or a lake with no real staff just resolves
// `defenders: 0` and a one-person minimum force, the exact same real
// function a skyscraper's own card runs through. Null only when the
// property id does not resolve to a real property at all.
function takeoverRequirementsCardFor(propertyId) {
  return control.compositionFor(WorldState, { scale: 'property', locationId: Number(propertyId) });
}

function getHoldings(ownerEntityId) {
  return property.getHoldings(WorldState, ownerEntityId);
}

// Task #177 — real, live, never-stored reads of a real vacant/condemned
// property an actual gang operator is working out of in a real lawless
// community. `null` the moment any one of those real conditions stops
// holding. See `collapseMarkets.js`'s own header for the full real
// gating.
function getOpenAirDrugMarket(communityId) {
  return collapseMarkets.openAirDrugMarketIn(WorldState, Number(communityId));
}

function getIllegalGamblingHouse(communityId) {
  return collapseMarkets.illegalGamblingHouseIn(WorldState, Number(communityId));
}

// Task #179 — "enclave-area reporting." Real, live, never-stored: this
// community's own dominant ethnicity/religion/language against that
// SAME group's weight in the real city around it. `null` for a
// community with no real city or no real residents. See
// `enclaves.js`'s own header.
function getEnclaveProfile(communityId) {
  return enclaves.enclaveProfileFor(WorldState, Number(communityId));
}

// Task #179 — "displaced/out-of-place population." Every real current
// resident of this community whose own real birth community was
// somewhere else. See `migration.js`'s own header on
// `displacedResidentsOf`.
function getDisplacedResidents(communityId) {
  return migration.displacedResidentsOf(WorldState, Number(communityId)).map((n) => n.id);
}

// Task #181 — "collapse-era military/elite bunker-prep lore." Real,
// live, never-stored: whether this property's doors are locked, how
// much real survival stock its occupants hold, and whether any real
// occupant has ever held a real military post. `null` for no real
// property. See `bunkerPrep.js`'s own header.
function getBunkerProfile(propertyId) {
  return bunkerPrep.bunkerProfileFor(WorldState, Number(propertyId));
}

// Task #181 — "returning members who become targets." Every living
// entity whose most recent real employment record at one of the five
// real military branches has ended. See `bunkerPrep.js`'s own header.
function getReturningMembers() {
  return bunkerPrep.returningMembersOf(WorldState);
}

// ---------------------------------------------------------------------------
// Political — governments, elections, laws, revolutions
// ---------------------------------------------------------------------------
// The one "beyond the map" system (server/urbanSystems.js #19, same
// discovery shape as contest.js and behavior.js: a table the schema
// defined and no engine code touched) that never got the bound-wrapper
// relationship every one of its siblings has here. `politics.js` was
// never required by this file at all until now, so nothing under
// `/api/*` could read a government, an election, a law or a
// revolution — built, tested, and as unreachable as a generator
// nothing calls.
function listGovernments() {
  return WorldState.governments;
}

// **Necessary completion beyond the read side**, the same posture
// `POST /api/resources` already took for the economy: without a way to
// found one, `/api/governments` would read empty over HTTP forever on
// any world this process did not restore from Postgres, which is not
// unreachable-but-thin, just unreachable.
function foundGovernment(options) {
  return politics.foundGovernment(WorldState, options);
}

function listElections(organizationId) {
  return organizationId
    ? WorldState.elections.filter((e) => e.organization_id === Number(organizationId))
    : WorldState.elections;
}

function votesFor(electionId) {
  return WorldState.votes.filter((v) => v.election_id === Number(electionId));
}

function listLaws(options) {
  return politics.listLaws(WorldState, options);
}

function listRevolutions() {
  return WorldState.revolutions;
}

// Null when the organization is not a government at all, distinct from
// `computeApproval`'s own null for "nobody has an opinion yet" —
// standing rule's own unknown-is-not-zero distinction, one layer up.
function approvalOf(governmentOrganizationId) {
  const government = politics.getGovernment(WorldState, Number(governmentOrganizationId));
  if (!government) return null;
  const topic = politics.topicForGovernment(government.organization_id);
  return politics.computeApproval(WorldState, { topic });
}

// ---------------------------------------------------------------------------
// Culture DNA
// ---------------------------------------------------------------------------
// Same bound-wrapper relationship as every other subsystem module.
function generateCulture(options) {
  return culture.generateCulture(WorldState, options);
}

function attachCulture(options) {
  return culture.attachCulture(WorldState, options);
}

function getCulture(cultureId) {
  return culture.getCulture(WorldState, cultureId);
}

function listCultures() {
  return culture.listCultures(WorldState);
}

function getCultureFor(entityId) {
  return culture.getCultureFor(WorldState, entityId);
}

function getCultureMembers(cultureId) {
  return culture.getCultureMembers(WorldState, cultureId);
}

// ---------------------------------------------------------------------------
// Named Flow Templates
// ---------------------------------------------------------------------------
function describeFlows() {
  return flows.describeFlows(WorldState);
}

function addFlowTemplate(template) {
  flows.validateTemplate(template);
  WorldState.flowTemplates.push(template);
  return template;
}

module.exports = {
  TRAIT_FAMILIES,
  TRAIT_DEFINITIONS,
  WorldState,
  generateTraitSheet,
  generateNPC,
  generateOrganization,
  generateFaction,
  generateFamily,
  addFamilyMember,
  getFamilyWealth,
  generateResource,
  advanceResourceTick,
  getScarcity,
  generateMarketListing,
  resolveMarketPrice,
  generateIndividualFinances,
  getNetWorth,
  getEntityTraits,
  applyKeyModifier,
  getLiveEntity,
  addEnvironmentalCondition,
  advanceTick,
  generatePlayer,
  getCitizenDashboard,
  promoteToLeader,
  getLeaderDashboard,
  createCharacter,
  getFamilyTree,
  getMusicGenreField,
  getMainCharacters,
  getPoliticalHistory,
  findOrCreateContact,
  placeWager,
  attemptInsideJob,
  issueLoan,
  collectDebt,
  enforceCollection,
  placeStreetBet,
  talkTo,
  vaultStudiosLink,
  vultureLink,
  dreamsLink,
  venvsLink,
  v4TwinLink,
  vashTapLink,
  intimidate,
  assessThreat,
  callBluff,
  askAround,
  getEnrollmentStatus,
  getInfluenceRating,
  getPersonalInfluence,
  getFamilyPoliticalInfluence,
  generateCity,
  generateCommunity,
  generateTerritoryBlock,
  getCommunityDetail,
  getCityDetail,
  getCityReemergence,
  getCommunityRedZone,
  getCityRedZone,
  getOrganizationRedZone,
  getCaseFile,
  getSuspects,
  generateArtifact,
  getArtifact,
  listArtifacts,
  generateMission,
  getMission,
  listMissions,
  MISSION_STATUSES: missions.MISSION_STATUSES,
  ACTION_NAMES: actions.ACTION_NAMES,
  dispatchAction,
  listActions,
  availableMissions,
  studySourcesFor,
  quoteTrade,
  tradeWith,
  investInTarget,
  survivalStatusFor,
  seedTutorialStart,
  tutorialProgressFor,
  objectivesFor,
  saveLocation,
  unsaveLocation,
  savedLocationsOf,
  TICK_INTERVALS: behavior.TICK_INTERVALS,
  SCHEDULE_FREQUENCIES: behavior.FREQUENCIES,
  getEntityState,
  applyStress,
  reinforceHabit,
  listHabits,
  addScheduleEvent,
  listScheduleEvents,
  describeBehavior,
  DISCIPLINES: contest.DISCIPLINES,
  DISCIPLINE_NAMES: contest.DISCIPLINE_NAMES,
  rateEntity,
  SHOWDOWN_STRESS_WIN,
  SHOWDOWN_STRESS_LOSS,
  SHOWDOWN_CONFIDENCE_SWING,
  SHOWDOWN_STAMINA_COST,
  SHOWDOWN_SPARRING_REINFORCEMENT,
  resolveContest,
  verifyContest,
  applyHold,
  verifyHold,
  assessTakeover,
  holdMeeting,
  sendMessage,
  repurposeProperty,
  attemptTakeover,
  acceptMission,
  resolveMission,
  resolveMissionViaStealth,
  resolveMissionViaIntel,
  resolveMissionViaDiplomacy,
  resolveMissionViaLeverage,
  resolveMissionViaSupport,
  proposeOrgMerger,
  proposeJoin,
  negotiateMissionReward,
  PROPERTY_TYPES: property.PROPERTY_TYPES,
  PROPERTY_LIFECYCLE: property.LIFECYCLE,
  OWNER_TYPES: property.OWNER_TYPES,
  ACQUIRED_METHODS: property.ACQUIRED_METHODS,
  generateProperty,
  getProperty,
  listProperties,
  currentPropertyValue,
  recordOwnership,
  getCurrentOwner,
  getOwnershipHistory,
  landmarkSignificanceOf,
  takeoverRequirementsCardFor,
  getHoldings,
  getOpenAirDrugMarket,
  getIllegalGamblingHouse,
  getEnclaveProfile,
  getDisplacedResidents,
  getBunkerProfile,
  getReturningMembers,
  adoptCompanion,
  listGovernments,
  foundGovernment,
  listElections,
  votesFor,
  listLaws,
  listRevolutions,
  approvalOf,
  CULTURE_TRAIT_FAMILIES: culture.CULTURE_TRAIT_FAMILIES,
  CULTURE_SCORED_FAMILIES: culture.CULTURE_SCORED_FAMILIES,
  CULTURE_STYLES: culture.CULTURE_STYLES,
  CULTURE_TIERS: culture.CULTURE_TIERS,
  generateCulture,
  attachCulture,
  getCulture,
  listCultures,
  getCultureFor,
  getCultureMembers,
  FLOW_TEMPLATES: flows.FLOW_TEMPLATES,
  FLOW_SIGNALS: Object.keys(flows.SIGNALS),
  describeFlows,
  addFlowTemplate,
  // **A real, pre-existing defect, found and fixed here rather than
  // walked past.** Task #139 added `GET /api/entities/:id/stat-card`/
  // `/progression`/`/recommend-training` in `server.js`, each calling
  // `engine.getStatCard`/`getProgression`/`recommendTrainingPartner`
  // directly — and all three were only ever added to the internal
  // `ACTION_VERBS` object, never to this real `module.exports`. Every
  // one of those three routes has been throwing "engine.getStatCard is
  // not a function" (caught by the route's own try/catch and returned
  // as a misleading 400) since the day it shipped — nothing in the
  // suite called the REST route itself, only the underlying module
  // functions directly. See the two-hundred-and-thirty-first standing
  // rule.
  getStatCard,
  getProgression,
  recommendTrainingPartner,
  // Task #144.
  getContestedByMigration,
  getLargeMigratingGroups,
};
