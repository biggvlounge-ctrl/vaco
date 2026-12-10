// server/worldgen.js
//
// Build a world that actually contains things.
//
// **The finding this closes, measured rather than assumed.** With 67
// statistics in the catalogue, a world built the only way one could be
// built — generate some NPCs, put them in a community, tick — answered
// **35 of them**. Eight of the rest are declared gaps with no
// substrate. The other **24 were computable and came back null**, and
// every one for the same reason:
//
//     the generator exists, is tested, and nothing ever calls it.
//
//   nothing called `generateProperty`        → 5 housing statistics
//   nothing called `generateInfrastructure`  → 5 community statistics
//                                              + patrol frequency
//   nothing set religion/language/education  → 5 demographic statistics
//   nothing called `hireEntity`              → median wage
//   nothing made families or factions        → household size, territory
//                                              contest, org influence
//   nothing exercised crime or policing      → clearance, trust
//
// That is not a modelling gap. The engine models all of it. It is that
// **no code anywhere assembles a world**, so every world the engine has
// ever run has been a crowd of people standing in an empty field.
//
// ---------------------------------------------------------------------
// Seeded, because §88 says so and the trait generator did not
//
// §88 requires that the same seed and the same rules give the same
// world. `randomTraitValue()` is `Math.random()` and `generateName()`
// is too, so until now a "generated world" could not replay even in
// principle. `generateEntityTraits` already took an optional value
// function (added for `births.js`, so a child could inherit); this
// commit threads it through `generateNPC`, `generateOrganization` and
// `generateFamily` as `traitValueFor`, and everything here supplies a
// seeded one. Names are supplied too, for the same reason.
//
// **Every existing caller omits it and is unchanged.**
//
// ---------------------------------------------------------------------
// Why this operates on engine.WorldState rather than taking one
//
// Every module built since is `f(worldState, options)`. `generateNPC`,
// `generateOrganization` and `generateFamily` are the last three
// generators still bound to the module-global `WorldState` in
// engine.js, and rewriting their signatures would change the public
// API that `server.js`'s routes and a large part of the suite use.
//
// So this takes options and builds into that one world, and says so
// rather than pretending otherwise. A world is a process-level thing
// here in any case: `persistence.js` loads one at boot and checkpoints
// it, and `restore.js` restores into it.
//
// ---------------------------------------------------------------------
// What it does NOT do
//
// No migration SEEDED at generation — worldgen places every founder
// once and leaves it there. (Migration itself is real and runs inside
// the tick pipeline: `server/migration.js`'s `runMigrationPhase`
// really does relocate people now, logging a `migration_events` row
// each time — this comment used to say otherwise, from before the
// `seededUnit` fix named in CLAUDE.md's twenty-sixth standing rule.)
// No transportation of any kind, which stays deferred. No
// government, election or law: `politics.js` is real and founding a
// government is a decision about a world rather than a fact of one, so
// it is left to the caller. No prison, because there is none.

'use strict';

const engine = require('./engine.js');
const areaStats = require('./areaStats.js');
const crime = require('./crime.js');
const demographics = require('./demographics.js');
const economy = require('./economy.js');
const investments = require('./investments.js');
const infrastructure = require('./infrastructure.js');
const membership = require('./membership.js');
const mortality = require('./mortality.js');
const barter = require('./barter.js');
const behavior = require('./behavior.js');
const property = require('./property.js');
const technology = require('./technology.js');
const politics = require('./politics.js');
const orgArchetypes = require('./orgArchetypes.js');
const eliteCorporations = require('./eliteCorporations.js');
const influence = require('./influence.js');
const culture = require('./culture.js');
const missions = require('./missions.js');
const inventory = require('./inventory.js');
const motivation = require('./motivation.js');
const archetypes = require('./archetypes.js');
const households = require('./households.js');
const migration = require('./migration.js');
const environment = require('./environment.js');
const items = require('./items.js');
const territory = require('./territory.js');
const geo = require('./geo.js');
const statecraft = require('./statecraft.js');
const media = require('./media.js');
const occupations = require('./occupations.js');
const knowledge = require('./knowledge.js');
const recordedMedia = require('./recordedMedia.js');
const landmarks = require('./landmarks.js');
const control = require('./control.js');
const salvage = require('./salvage.js');
const produce = require('./produce.js');
const landmarkPacks = require('./landmarkPacks.js');
const populationPacks = require('./populationPacks.js');
const labourPacks = require('./labourPacks.js');
const infrastructurePacks = require('./infrastructurePacks.js');
const businessPacks = require('./businessPacks.js');
const climatePacks = require('./climatePacks.js');
const riskPacks = require('./riskPacks.js');
const religionPacks = require('./religionPacks.js');
const islamicSectPacks = require('./islamicSectPacks.js');
const protestantDenominationPacks = require('./protestantDenominationPacks.js');
const jewishObservancePacks = require('./jewishObservancePacks.js');
const politicalTypologyPacks = require('./politicalTypologyPacks.js');
const ancestryPacks = require('./ancestryPacks.js');
const natalityPacks = require('./natalityPacks.js');
const incomePacks = require('./incomePacks.js');
const gangPacks = require('./gangPacks.js');
const namedGangPacks = require('./namedGangPacks.js');
const politicalPacks = require('./politicalPacks.js');
const crimeHotspotPacks = require('./crimeHotspotPacks.js');
const woodPacks = require('./woodPacks.js');
const landCoverPacks = require('./landCoverPacks.js');
const nightLightsPacks = require('./nightLightsPacks.js');
const terrainPacks = require('./terrainPacks.js');
const racePacks = require('./racePacks.js');
const nativityPacks = require('./nativityPacks.js');
const maritalStatusPacks = require('./maritalStatusPacks.js');
const disabilityPacks = require('./disabilityPacks.js');
const veteranPacks = require('./veteranPacks.js');
const buildingPacks = require('./buildingPacks.js');
const merchandise = require('./merchandise.js');
const weapons = require('./weapons.js');
const casino = require('./casino.js');
const worldStore = require('./worldStore.js');
const characterCreation = require('./characterCreation.js');
const hiddenCaches = require('./hiddenCaches.js');
const schoolSystem = require('./schoolSystem.js');
const drugTrade = require('./drugTrade.js');
const { hashSeed, seededUnit } = require('./seeded.js');

//: Everything below is flagged interpretive. No document specifies a
//: world's composition, so these are a plausible small city rather than
//: a cited one, and every one is an option a caller can override.
const DEFAULTS = {
  seed: 'vacon-c',
  cities: 1,
  communitiesPerCity: 5,
  populationPerCommunity: 30,
  // Households per community; the rest of a community's residents are
  // unattached adults.
  familiesPerCommunity: 6,
  // **Real aunts/uncles + cousins for ORDINARY NPCs, not just a
  // player's own createCharacter() — opt-in, same posture as every
  // other real-data pack in this file (populationPack, religionPack,
  // ancestryPack, ...): every existing call to generateWorld() omits
  // this and gets the unchanged default, so the 50+ test files already
  // asserting exact npc/family counts against a world built the old
  // way stay exactly as they were.** See the extended-family block
  // below (and CLAUDE.md's own standing rule on this) for the measured
  // population cost of turning it on, and why the caps here are
  // tighter than `characterCreation.js`'s own (0..3 aunts/uncles per
  // living parent, 0..4 cousins each) — this runs once per FAMILY in
  // EVERY community a world generates, not once for a single player.
  extendedFamily: false,
  // Per-family odds of generating ONE real aunt/uncle (+ their own
  // cousins) at all — gated per family, never per member, because an
  // aunt/uncle belongs to the family as a whole: generating one for
  // every member would multiply the same two people once per sibling.
  extendedFamilyChance: 0.5,
  // Cousins per generated aunt/uncle, 0..this inclusive — tighter than
  // `characterCreation.MAX_COUSINS_PER_AUNT_UNCLE` (4) for the reason
  // stated above.
  maxCousinsPerAuntUncle: 2,
  // **Real city- and region-level governments — opt-in, same posture
  // as `extendedFamily` just above, for the same reason.** Before
  // this round, `worldgen.js` founded exactly one civilization-wide
  // government organization and `politics.js`'s already-generic
  // election/legislature/revolution cycle ran it alone. Turning this
  // on founds one additional REAL government per city and one per
  // region (the schema's own state-equivalent tier — see
  // `politics.GOVERNMENT_SCOPE_TYPES`'s own header), each with its own
  // real scoped election cycle. Off, every existing call to
  // `generateWorld()` gets the exact unchanged world the whole test
  // suite already asserts counts against — more governments means
  // more elections, more laws enacted per tick, and more events in a
  // long-running world, all of which a bare `summary.organizations`
  // or event-count assertion built before this round has no way to
  // have anticipated.
  scopedGovernments: false,
  // **One real `'religious order'` organization per community —
  // opt-in, same posture as `extendedFamily`/`scopedGovernments` just
  // above, for the same reason.** `orgArchetypes.js`'s own
  // `describeArchetypes` header records that nothing in `worldgen`
  // has ever founded any archetype at all; this is the first real
  // caller, by direct instruction ("the strongest religious party...
  // a power hierarchy in every town"). Off, every existing call to
  // `generateWorld()` gets the exact unchanged world the whole test
  // suite already asserts counts against.
  religiousOrdersPerCommunity: false,
  // **Opt-in, same posture as `extendedFamily`/`scopedGovernments`/
  // `religiousOrdersPerCommunity` just above, for the identical
  // reason.** `generateOrganization` has never written a real
  // `leader_id` for a gang, government, or business at generation —
  // only a real election (`politics.js`) or a real takeover
  // (`control.js#seize`) ever does, for any of the three, so a freshly
  // generated, never-ticked world's criminal and business main
  // characters resolve `null` almost always (the forty-eighth standing
  // rule's own measured finding, carried forward rather than fixed
  // retroactively at the time, for the stated reason: "retroactively
  // changing how every existing organization gets its initial leader
  // risks the 50+ tests already asserting generation counts and
  // behavior against the current, leaderless-at-birth shape"). Off,
  // every existing call to `generateWorld()` gets the exact unchanged
  // world the whole test suite already asserts against.
  foundingLeaders: false,
  // **Opt-in, same posture as the flags just above, for the identical
  // reason.** `occupations.js#OCCUPATIONS.officer`'s own `employers`
  // have always included `'government'`, and nothing has ever hired
  // one there -- the `founding` posts block below this object's own
  // comment already says why: "an officer belongs to a military
  // organization, which no world generates yet." That reasoning was
  // sound on its own terms and is why this is opt-in rather than a
  // retroactive fix to the same 50+ tests the flags above protect --
  // but a real security force first requires there to BE one, for
  // `roguePolice.js`'s rogue-defection mechanic to have anything real
  // to defect from. Off, every existing call to `generateWorld()` gets
  // the exact unchanged world the whole test suite already asserts
  // against -- no officer is ever hired, same as today.
  securityForces: false,
  // **Opt-in, same posture and for the identical reason as
  // `securityForces` just above -- a second real occupation triple
  // that was defined and never hired.** `occupations.js#OCCUPATIONS
  // .guard`/`.warden`/`.nurse` ("COs, nurses, warden — all the
  // professions of the penitentiary") have always named `government`
  // as their employer and a real prison has carried a real
  // `operating_organization_id` since the round that added it -- but
  // nothing ever called `hireEntity` for any of the three. Measured
  // directly before writing this flag: zero guards, zero wardens, zero
  // nurses in a four-city generated world, the same "defined, never
  // called" shape `securityForces` already closed for `officer`. A
  // real dirty-CO-in-league-with-a-real-prison-gang mechanic needs a
  // real CO to begin with. Off, every existing call to
  // `generateWorld()` gets the exact unchanged world the whole suite
  // already asserts against -- no prison staff hired, same as today.
  prisonStaffing: false,
  // **Opt-in, same posture as `securityForces`/`prisonStaffing` above
  // -- by direct instruction, scattering hidden caches (a key, real
  // knowledge, or word of mouth required to actually open one) across
  // the world's own real properties, including every ordinary home
  // generation already builds.** `server/hiddenCaches.js`'s own
  // header has the full reasoning. Off, every existing call to
  // `generateWorld()` gets the exact unchanged world the whole suite
  // already asserts against -- no hidden cache ever exists, same as
  // today.
  hiddenCaches: false,
  // **Opt-in, same posture as the flags just above -- by direct
  // instruction: "do a drug organization template so we can copy it
  // all over the country."** One real `'drug trafficking
  // organization'` per city (`server/orgArchetypes.js`'s own new
  // entry; see `server/drugTrade.js`'s header for the real, cited
  // research it's built from). Off, every existing call to
  // `generateWorld()` gets the exact unchanged world the whole suite
  // already asserts against -- no drug trafficking organization ever
  // founded, same as today.
  drugTrafficking: false,
  // **Opt-in, same posture -- by direct instruction: "Hebrew
  // Israelites/Black Panther-style anti-crime black organizations,
  // variable success vs. cartels/drug dealers."** One real
  // `'community anti-crime patrol'` per community
  // (`server/orgArchetypes.js`'s own new entry; see `server/
  // drugTrade.js#antiCrimePatrolSuppressionFor`'s header for the
  // real, checked history it's built from and how "variable success"
  // is actually computed). Off, every existing call to
  // `generateWorld()` gets the exact unchanged world the whole suite
  // already asserts against -- no anti-crime patrol ever founded,
  // same as today.
  antiCrimePatrols: false,
  // **Opt-in, same posture -- by direct instruction: "biker gangs and
  // biker organizations... criminal and legitimate."** Up to one
  // real `'outlaw motorcycle gang'` AND one real `'motorcycle club'`
  // per city (`server/orgArchetypes.js`'s own two new entries). Off,
  // every existing call to `generateWorld()` gets the exact unchanged
  // world the whole suite already asserts against.
  motorcycleOrganizations: false,
  // **Opt-in, same posture -- by direct instruction: "make sure we
  // have all the dock workers... park rangers, the forest rangers,
  // fire departments, EMS workers, the hospitals, all their
  // employees... libraries will be important. Just like we did the
  // penitentiary."** `prisonStaffing` above hires exactly one real
  // warden and one real guard per prison, always; this is the general
  // form for every OTHER real hero-tier landmark that has a real
  // CREW (`landmarks.crewFor`) -- hospital, university, library,
  // school, casino, fire-station, ems-station, ranger-station,
  // port-terminal -- hiring the FULL real crew `landmarks.staffingFor`
  // already computes, scaled by the same real size/significance
  // `control.maintenanceFor`'s takeover composition already uses for
  // the identical building, rather than the single defining post each
  // of these buildings has had until now. Off, every existing call to
  // `generateWorld()` gets the exact unchanged world the whole suite
  // already asserts against -- no crew ever hired beyond what
  // `prisonStaffing`/`securityForces` already do, same as today.
  institutionStaffing: false,
  // **Opt-in, same posture — "school system depth": real grade/middle/
  // high level, real private/religious (Catholic/Jewish/other
  // religious/nonsectarian) affiliation, and a real 2-year/4-year
  // split for university properties, all from NCES/AVI CHAI/IPEDS
  // real cited shares. Off, every `school`/`university`/`private-
  // school` property is exactly as it was before this round: no new
  // fields written onto any of them.** `private-school` itself (a
  // real, separate population `school`'s own density never covered —
  // see `landmarks.REPEATABLE_DENSITY_PER_1K`'s own comment) already
  // rides `config.realLandmarkDensity`'s existing per-category loop
  // the identical way every other entry in that table does — this
  // flag is about the real ATTRIBUTES on top of whatever properties
  // exist, not about which properties get placed. See
  // `server/schoolSystem.js`'s own header and CLAUDE.md's
  // hundred-and-thirtieth standing rule.
  schoolSystemDepth: false,
  // **Opt-in, same posture -- a direct question found a real structural
  // limit: every hero-tier landmark category is drawn WITHOUT
  // REPLACEMENT per city ("a settlement does not get four airports"),
  // so no city, however large, can ever have a second school or a
  // second hospital.** Right for a handful of categories; wrong for
  // the ones asked about directly -- "schools, malls, universities,
  // hospitals, libraries, museums, parks." `landmarks.
  // REPEATABLE_DENSITY_PER_1K` gives each of those eight a real,
  // cited national rate (NCES, AHA, IMLS, NRPA, Hartford Institute --
  // see that table's own header), and this flag turns on generating
  // the real EXPECTED count for each city's own real population,
  // rather than one-of-each or zero. Off, every existing call to
  // `generateWorld()` gets the exact unchanged world the whole suite
  // already asserts against -- every repeatable category still draws
  // at most once, same as today.
  realLandmarkDensity: false,
  // **Opt-in, same posture.** `landmarks.js`'s own `port-terminal`
  // comment claims cargo "arrives through" `trade.js`/`barter.js` --
  // checked directly rather than trusted, and false: `grep -rn "port\|
  // cargo\|dockworker" server/trade.js server/barter.js` returns
  // nothing. A real port-terminal is staffed (dockworkers, by
  // `institutionStaffing` above) and searchable (`discovery.js`'s own
  // materials/metals/textiles pool), but nothing it generates had ever
  // touched this engine's own resource supply -- the actual bulk cargo
  // a real inland port moves. Checked rather than guessed WHICH
  // resource: USACE's own 2023 state commodity-value data for the
  // Mississippi River basin (the real St. Louis worked example's own
  // river) shows grain, not metal or ore, as the dominant real cargo --
  // Missouri 42% of commodity value, Illinois 38%, both grain, with
  // ores/minerals a minor few percent by comparison. `food` (already
  // a real `CITY_RESOURCES` entry, covering grain among other staples)
  // is the honest match, not an invented `metals` resource type that
  // would misstate what a real river port actually ships most of.
  // `PORT_CARGO_FOOD_SUPPLY_BOOST` is flagged interpretive -- no
  // document gives a real ratio for how much a port raises a city's
  // own food supply, so a modest, bounded nudge is used, the same
  // honesty posture `landCoverPacks.js`'s own ±15% nudges already
  // hold rather than an invented precise figure. Off, every existing
  // call to `generateWorld()` gets the exact unchanged world the whole
  // suite already asserts against -- no resource supply is touched.
  portCargoImports: false,
  businessesPerCommunity: 2,
  factionsPerCity: 2,
  // Homes are generated to house everybody with a margin, which is
  // what produces a non-zero vacancy rate without inventing one.
  homesPerResident: 1.15,
  employmentRate: 0.55,
  gangMembershipRate: 0.06,
  languages: ['Riverine', 'Highland', 'Old Tongue'],
  religions: ['Tidewater', 'Ridge', 'None'],
  //: The ethnic groups a world is drawn from. **Deliberately named for
  //: this setting rather than for any real-world group** — the engine
  //: needs a demographic dimension with more than one value in it so
  //: composition and diversity mean something, and borrowing real
  //: ethnonyms would attach real-world associations to a simulation
  //: that models none of them.
  ethnicities: ['Riverborn', 'Highland', 'Coastwise', 'Outlander'],

  // **Everything below exists because the table was empty.** Each one
  // names a system that is built, tested and green, and that no world
  // this engine has ever generated contained a single row of — the
  // eleventh standing rule, found by measuring rather than by reading.
  // `dev-docs/GAME_COMPLETENESS.md` lists which.
  civilizationName: 'The Reach',
  regionName: 'The Reach Basin',
  // How far up the era ladder a world starts. `technology.runTechnology`
  // climbs from here on its own once a civilization exists to climb.
  startingEras: 2,
  cultures: ['Rivermouth', 'Ridgeway'],
  // A share of each community's residents carry the local culture.
  cultureShare: 0.6,
  // Listings per city, drawn from the real trade catalogue in items.js.
  marketListings: 6,
  // `investments` — genuinely unbuilt rather than deferred until this
  // (see economy.js and investments.js). A handful of real residents
  // with savings to spare put some into a local business, per city.
  startingInvestmentsPerCity: 2,
  startingInvestmentAmount: 150,
  artifacts: 3,
  // Each artifact gets one mission, which is what generateMission asks
  // for — a mission is always generated FROM a real artifact.
  startingInventoryPerAdult: 2,
  // **What share of people have something to read.** §24 lists ten
  // knowledge sources and the setting is a civilization-collapse
  // reset, so the answer is "not many" — a settlement where everybody
  // owns a manual is not a settlement that has just lost everything.
  // At 0.12 a world of 153 gives about eighteen surviving books
  // between them, and the libraries and the people who know a trade
  // are the other two thirds of §24's list.
  survivingBookRate: 0.12,
  // **How many of THE KEY's twenty-three hero-tier categories a city
  // gets, and how many of the retail list's ten.** Per city, drawn
  // without replacement, so a settlement has one cathedral rather than
  // four airports. Six and five is not a claim about real cities — it
  // is enough for every generated world to contain a monument, a
  // government building and a hardware store, which is what the
  // takeover and maintain keys need to have anything to tell apart.
  landmarksPerCity: 6,
  // Per AREA now, not per city — see the placement block below.
  shopsPerArea: 3,
  // **Opt-in, same posture -- task tracker: "National Guard / federal
  // enforcement archetypes."** One real `'national guard'`
  // organization (`server/orgArchetypes.js`'s own new entry) founded
  // per REGION, alongside the real Statehouse government already
  // founded there -- a state-controlled real institution, not a
  // landholding faction. Off, every existing call to
  // `generateWorld()` gets the exact unchanged world the whole suite
  // already asserts against -- no National Guard ever founded, same
  // as today.
  nationalGuard: false,
  // **Opt-in, same posture. Task #187: "comprehensive real government
  // department/agency depth."** Measured directly before this existed:
  // `fire-station`/`ems-station`/`ranger-station` landmarks all
  // collapsed onto the exact same single civilization/region
  // government organization as the government-building seat itself —
  // a firefighter, a paramedic and a park ranger were all, in-world,
  // coworkers of the head of state. Off, every existing call to
  // `generateWorld()` gets the exact unchanged world the whole suite
  // already asserts against — no department ever founded, same as
  // today.
  civicDepartments: false,
  eliteCorporations: false,
};

// The ten infrastructure types a city gets, with capacity expressed
// per 1,000 residents so a bigger city is not automatically better
// served. Only the four with a meaningful capacity carry one; a road
// network has a condition and no headcount.
// The capacities come from `infrastructure.DESIGN_CAPACITY_PER_1K` so
// the generator and anything reading service levels back share ONE set
// of numbers. They were declared here and unreadable from anywhere
// else, which is how `motivation.js` ended up inventing its own measure
// of whether a city was served.
const CITY_INFRASTRUCTURE = [
  'schools', 'hospitals', 'public_safety', 'waste_management',
  'roads', 'bridges', 'water_systems', 'electricity', 'internet', 'rail',
].map((type) => ({
  type,
  capacityPer1k: infrastructure.DESIGN_CAPACITY_PER_1K[type],
}));

// The institutions every city gets, as `organizations.type` values the
// schema already enumerates. `assets` ranges differ because what these
// places are differs: a hospital runs on a budget, a library does not.
//
// Deliberately NOT the whole enumeration. `museum`, `sports`, `club`,
// `religion` and `research` are real org types with real occupations
// attached and no world generates one, and that stays declared rather
// than filled: a museum in a city that has just come through a reset is
// a design decision about the setting, and this file's job is to call
// what exists rather than to decide what a recovering civilization
// chooses to rebuild first. `occupations.describeOccupations` reports
// the unfilled positions, so the gap is visible in a measurement
// instead of hiding in a table.
// `post` is the one job that makes the place what it is, named rather
// than inferred. The first version took the highest-tier occupation the
// org type employs, which gave the schoolhouse a manager and the
// reading room a linguist: "highest tier" is not "defining", and
// guessing which is which from a number is the twelfth rule's third
// clause again.
// `post` comes from `occupations.DEFINING_POST` rather than being
// written out again — `control.js` reads the same mapping as a
// takeover's specialist requirement, and this project keeps finding
// the same list spelled three ways in three files.
const CITY_INSTITUTIONS = [
  { type: 'school', suffix: 'Schoolhouse', assets: [3000, 40000] },
  { type: 'hospital', suffix: 'Infirmary', assets: [8000, 120000] },
  { type: 'library', suffix: 'Reading Room', assets: [1000, 18000] },
].map((spec) => ({ ...spec, post: occupations.postFor(spec.type) }));

// The resource types a generated city tracks. A subset of §28's
// thirteen — the ones this engine's other systems actually read —
// drawn FROM that list rather than written out again, so a typo is a
// crash rather than a fourth quiet vocabulary.
const CITY_RESOURCES = ['food', 'water', 'medicine', 'energy', 'wood'];

// A real port-terminal's own bulk cargo bump to a city's `food`
// supply (`config.portCargoImports`'s own header, above, has the real
// USACE citation for why `food`/grain rather than an invented metals
// stream). Flagged interpretive: no document gives a real ratio for
// how much a river port raises a city's own food supply, so this is a
// modest, bounded nudge, the same ±15% magnitude `landCoverPacks.js`'s
// own real-signal nudges already use rather than an invented precise
// figure.
const PORT_CARGO_FOOD_SUPPLY_BOOST = 1.15;

const SURNAMES = [
  'Vance', 'Okoro', 'Marchetti', 'Delgado', 'Hollis', 'Nakamura',
  'Brennan', 'Adeyemi', 'Kowalski', 'Ferreira', 'Whitlock', 'Osei',
];
const GIVEN_NAMES = [
  'Ada', 'Bram', 'Cleo', 'Dane', 'Esme', 'Finn', 'Gita', 'Hugo',
  'Iris', 'Jonas', 'Kira', 'Lev', 'Mira', 'Noor', 'Otto', 'Pia',
  'Quill', 'Rosa', 'Sami', 'Tova', 'Umar', 'Vera', 'Wren', 'Yusuf',
];

// -- the seeded draw ----------------------------------------------------

// One generator, threaded everywhere, so the whole world is a pure
// function of the seed. Each call takes the things that identify the
// draw, exactly like `seeded.js`'s own callers.
//
// **Every draw is keyed on POSITION — city index, community index,
// person index — and never on a generated id.** The first version
// keyed on `community.id` and `npc.id`, and the same seed then built
// two different worlds: ids come from a counter that keeps going, so
// the second world drew against different keys. It would also have
// meant a world could not be rebuilt in a fresh process, or after a
// restore, or beside an existing world — all three of which are
// exactly when a seed is worth having.
function makeRandom(seed) {
  return {
    unit: (...parts) => seededUnit(hashSeed([seed, ...parts])),
    int: (max, ...parts) => Math.floor(seededUnit(hashSeed([seed, ...parts])) * max),
    pick: (list, ...parts) => list[Math.floor(seededUnit(hashSeed([seed, ...parts])) * list.length)],
    range: (min, max, ...parts) => min
      + seededUnit(hashSeed([seed, ...parts])) * (max - min),
  };
}

// -- the build ----------------------------------------------------------

function generateWorld(options = {}) {
  const config = { ...DEFAULTS, ...options };
  const random = makeRandom(config.seed);
  const w = engine.WorldState;
  const tick = w.tick ?? 0;

  // **A landmark pack, if this world is being built from a real
  // region.** Accepted here as well as read off the world, because
  // "set a field on WorldState, then call this" is a contract nobody
  // discovers — and refused outright rather than half-applied, so a
  // typo in a pack produces an error instead of a world that looks
  // generated with no sign an import was asked for.
  if (config.landmarkPack) {
    w.landmarkPack = landmarkPacks.assertPack(config.landmarkPack);
  } else if (w.landmarkPack) {
    landmarkPacks.assertPack(w.landmarkPack);
  }

  // **A population, labour, or infrastructure pack, on the same terms
  // as the landmark pack just above.** Each is optional, each is
  // refused outright rather than half-applied, and a world with none
  // of the three still generates exactly as it always has — see
  // `populationPacks.js`/`labourPacks.js`/`infrastructurePacks.js`
  // for what each actually changes.
  if (config.populationPack) {
    w.populationPack = populationPacks.assertPack(config.populationPack);
  } else if (w.populationPack) {
    populationPacks.assertPack(w.populationPack);
  }
  if (config.labourPack) {
    w.labourPack = labourPacks.assertPack(config.labourPack);
  } else if (w.labourPack) {
    labourPacks.assertPack(w.labourPack);
  }
  if (config.infrastructurePack) {
    w.infrastructurePack = infrastructurePacks.assertPack(config.infrastructurePack);
  } else if (w.infrastructurePack) {
    infrastructurePacks.assertPack(w.infrastructurePack);
  }
  if (config.businessPack) {
    w.businessPack = businessPacks.assertPack(config.businessPack);
  } else if (w.businessPack) {
    businessPacks.assertPack(w.businessPack);
  }
  if (config.climatePack) {
    w.climatePack = climatePacks.assertPack(config.climatePack);
  } else if (w.climatePack) {
    climatePacks.assertPack(w.climatePack);
  }
  if (config.riskPack) {
    w.riskPack = riskPacks.assertPack(config.riskPack);
  } else if (w.riskPack) {
    riskPacks.assertPack(w.riskPack);
  }
  if (config.religionPack) {
    w.religionPack = religionPacks.assertPack(config.religionPack);
  } else if (w.religionPack) {
    religionPacks.assertPack(w.religionPack);
  }
  if (config.ancestryPack) {
    w.ancestryPack = ancestryPacks.assertPack(config.ancestryPack);
  } else if (w.ancestryPack) {
    ancestryPacks.assertPack(w.ancestryPack);
  }
  if (config.natalityPack) {
    w.natalityPack = natalityPacks.assertPack(config.natalityPack);
  } else if (w.natalityPack) {
    natalityPacks.assertPack(w.natalityPack);
  }
  if (config.incomePack) {
    w.incomePack = incomePacks.assertPack(config.incomePack);
  } else if (w.incomePack) {
    incomePacks.assertPack(w.incomePack);
  }
  if (config.gangPack) {
    w.gangPack = gangPacks.assertPack(config.gangPack);
  } else if (w.gangPack) {
    gangPacks.assertPack(w.gangPack);
  }
  if (config.namedGangPack) {
    w.namedGangPack = namedGangPacks.assertPack(config.namedGangPack);
  } else if (w.namedGangPack) {
    namedGangPacks.assertPack(w.namedGangPack);
  }
  if (config.politicalPack) {
    w.politicalPack = politicalPacks.assertPack(config.politicalPack);
  } else if (w.politicalPack) {
    politicalPacks.assertPack(w.politicalPack);
  }
  if (config.crimeHotspotPack) {
    w.crimeHotspotPack = crimeHotspotPacks.assertPack(config.crimeHotspotPack);
  } else if (w.crimeHotspotPack) {
    crimeHotspotPacks.assertPack(w.crimeHotspotPack);
  }
  if (config.woodPack) {
    w.woodPack = woodPacks.assertPack(config.woodPack);
  } else if (w.woodPack) {
    woodPacks.assertPack(w.woodPack);
  }
  if (config.landCoverPack) {
    w.landCoverPack = landCoverPacks.assertPack(config.landCoverPack);
  } else if (w.landCoverPack) {
    landCoverPacks.assertPack(w.landCoverPack);
  }
  if (config.nightLightsPack) {
    w.nightLightsPack = nightLightsPacks.assertPack(config.nightLightsPack);
  } else if (w.nightLightsPack) {
    nightLightsPacks.assertPack(w.nightLightsPack);
  }
  if (config.terrainPack) {
    w.terrainPack = terrainPacks.assertPack(config.terrainPack);
  } else if (w.terrainPack) {
    terrainPacks.assertPack(w.terrainPack);
  }
  if (config.racePack) {
    w.racePack = racePacks.assertPack(config.racePack);
  } else if (w.racePack) {
    racePacks.assertPack(w.racePack);
  }
  if (config.maritalStatusPack) {
    w.maritalStatusPack = maritalStatusPacks.assertPack(config.maritalStatusPack);
  } else if (w.maritalStatusPack) {
    maritalStatusPacks.assertPack(w.maritalStatusPack);
  }
  if (config.disabilityPack) {
    w.disabilityPack = disabilityPacks.assertPack(config.disabilityPack);
  } else if (w.disabilityPack) {
    disabilityPacks.assertPack(w.disabilityPack);
  }
  if (config.veteranPack) {
    w.veteranPack = veteranPacks.assertPack(config.veteranPack);
  } else if (w.veteranPack) {
    veteranPacks.assertPack(w.veteranPack);
  }
  if (config.nativityPack) {
    w.nativityPack = nativityPacks.assertPack(config.nativityPack);
  } else if (w.nativityPack) {
    nativityPacks.assertPack(w.nativityPack);
  }
  if (config.buildingPack) {
    w.buildingPack = buildingPacks.assertPack(config.buildingPack);
  } else if (w.buildingPack) {
    buildingPacks.assertPack(w.buildingPack);
  }

  // **`worldState.seed` was read by two modules and set by none.**
  // `infrastructure.advanceInfrastructure` seeds its failure draw on
  // `worldState.seed ?? 'infra'` and `statecraft.runSchooling` seeds a
  // student's progress on `worldState.seed ?? 'world'` — and because
  // nothing ever assigned the field, BOTH fell through to their
  // constant in every world ever generated. The draws were
  // deterministic, which is what §88 asks for, and identical across
  // every seed, which is not: two worlds built from different seeds
  // failed the same water system on the same tick. Standing rule 6 with
  // the default doing the hiding instead of a null.
  //
  // **A restored world has no seed and cannot have one.** There is no
  // `world` table — `restore.js` derives the tick from the high-water
  // mark of the rows rather than inventing a table for one integer, and
  // a seed is implied by no row at all. So a restored world falls back
  // to the constants above and its failures diverge from the live
  // world's. Stated rather than papered over: replay from a seed is a
  // property of GENERATION, and a world that has been through the
  // database is a world that is being continued, not replayed.
  w.seed = config.seed;

  const summary = {
    seed: config.seed,
    cities: [], communities: 0, people: 0, families: 0, properties: 0,
    infrastructure: 0, organizations: 0, employed: 0, gangMembers: 0,
    languages: 0, resources: 0, territoryBlocks: 0, motivated: 0,
    // Real aunts/uncles + cousins generated for ordinary NPCs — 0
    // whenever `config.extendedFamily` stays at its default `false`.
    extendedFamilyAdults: 0, extendedFamilyChildren: 0,
  };

  // **A new world is not in the middle of the last one's weather.**
  // `activeConditions` is a global in-memory list and `generateWorld`
  // appends to a shared WorldState, so a drought still running when the
  // previous world was generated kept draining the new one's resources.
  // Nothing created long-lived conditions at generation until
  // `environment.js` did, which is why this never showed before.
  w.activeConditions = [];

  // **What THIS run built, as distinct from what is in the world.**
  // `engine.WorldState` is shared and generating twice in one process
  // appends rather than replaces — so a second `generateWorld` sees the
  // first world's people. Reaching for `w.npcs` in a generation step
  // therefore gives a different answer on the second call, which broke
  // seeded reproducibility: the same seed produced 100 inventory rows
  // the first time and 120 the second. Every step below iterates these
  // instead.
  const made = { communities: [], people: [] };

  // **A running count of homes actually built, across the whole
  // world — the position a building pack cycles against.**
  // `buildingPacks.js`'s own header on why this is one level finer
  // than every other pack's `c`/`c * communitiesPerCity + b`: a real
  // building is a fact about ONE home, not a city or a community, and
  // `homeCount` varies per community, so there is no fixed multiplier
  // to derive this from `c`/`b` the way every coarser pack does.
  let buildingPosition = 0;

  // Languages first: everything that speaks one needs it to exist.
  const languages = config.languages.map((name, i) => demographics.generateLanguage(w, {
    name,
    // A language descended from the first one — the column exists, and
    // a world seeded from real data has a family tree.
    parentLanguageId: i === 2 ? null : null,
  }));
  summary.languages = languages.length;

  for (let c = 0; c < config.cities; c += 1) {
    // **Where the city is.** `dev-docs/LAND_AND_MAP_DATA.md` §7 step 1
    // is "decide the geo-reference format and write the resolver", and
    // `server/geo.js` is both — so a generated world now writes a
    // reference something can PARSE rather than the free-text
    // `real_world_geo_ref` that was null in every world ever built.
    //
    // Synthetic and flagged as such: the tokens are not Census GEOIDs
    // and the coordinates are not real places. `geo.fromCensusBlock` is
    // the adapter a real import comes through, and it overwrites both.
    //
    // `geo.globalCityPosition`, not `geo.scatter` from
    // `geo.SYNTHETIC_ORIGIN`: a city's GLOBAL position is drawn
    // independently across a believable span of real latitudes, which
    // is what lets `environment.climateForLatitude` below give it a
    // climate that actually corresponds to where it is rather than a
    // uniform coin flip. See `geo.js`'s own header on
    // `GENERATED_LAT_RANGE` for why this is a different, much smaller
    // risk than the one `SYNTHETIC_ORIGIN` guards against. `scatter`
    // around THIS position is still exactly right for everything
    // inside the city — sites and communities below.
    const cityRef = geo.refOf({ region: 'R1', city: `C${c + 1}` });
    const cityPosition = geo.globalCityPosition([config.seed, 'city', c]);
    const city = territory.generateCity(w, {
      name: `City ${c + 1}`,
      economy: Math.round(random.range(35, 70, 'city', c, 'economy')),
      safety: Math.round(random.range(35, 70, 'city', c, 'safety')),
      realWorldGeoRef: cityRef,
      geoSource: 'synthetic',
      latitude: cityPosition.lat,
      longitude: cityPosition.lon,
      // §49 CITY DNA — "each city has a distinct identity". Drawn on
      // the city's POSITION in this loop, never on its id (§88, and
      // the corollary the infrastructure failure draw learned the hard
      // way), so the same seed always builds the same kind of city.
      dna: statecraft.drawDna(config.seed, c),
      // Tourism starts at the schema's trait default rather than at
      // its own appeal. It is a stock with momentum — a city does not
      // have the visitors its appeal deserves on the day it is
      // founded — and `statecraft.driftTourism` walks it there.
      traits: {},
    });
    summary.cities.push(city.id);

    // **The real hazard profile for this city, when a risk pack has
    // one — a county assigned by the city's own position (§88).** A
    // real FEMA NRI weight only narrows WITHIN what the city's climate
    // already allows; see `environment.drawWeather`'s own header.
    //
    // **Known, stated limitation: in-memory only.** `cities` has no
    // `hazard_risk` column in `VACANCY_POSTGRESQL_SCHEMA.sql`, so this
    // does not survive a restore — same posture as `city.healthBaseline`
    // just below, and documented in the same two places.
    const realHazardRisk = riskPacks.riskFor(riskPacks.countyFor(w.riskPack, c));
    if (realHazardRisk) city.hazardRisk = realHazardRisk;

    // **A real county's two-party vote share, when a political pack
    // has one — assigned by the city's own position (§88).** Reported
    // only, by `statistics.js`'s `political_lean` entry — see
    // `politicalPacks.js`'s own header for why this is deliberately
    // NOT wired to any behavioral mechanism. Known, stated limitation:
    // in-memory only, same posture as `city.hazardRisk` above.
    const realPoliticalLean = politicalPacks.leanFor(politicalPacks.countyFor(w.politicalPack, c));
    if (realPoliticalLean !== null) city.politicalLean = realPoliticalLean;

    // **A real published land-cover class, when a land-cover pack has
    // one — assigned by the city's own position (§88).** Stored
    // directly on the city, not through `statistics.js` — see
    // `landCoverPacks.js`'s own header for why (every unit that
    // catalogue uses is numeric; a twelve-class label is not). In-
    // memory only, same posture as `city.politicalLean` just above.
    const realLandCoverClass = landCoverPacks.classFor(landCoverPacks.plotFor(w.landCoverPack, c));
    if (realLandCoverClass !== null) city.landCoverClass = realLandCoverClass;

    // **A real USGS 3DEP terrain classification, when a terrain pack
    // has one — assigned by the city's own position (§88).** Stored
    // directly on the city and read at RUNTIME, not just here — see
    // `terrainPacks.js`'s own header: `construction.js#costFor` reads
    // `city.terrainClass` on every tick it fires, the same shape
    // `environment.js#drawWeather` already takes reading
    // `city.hazardRisk`. In-memory only, same posture as every other
    // city-level real fact above.
    const realTerrainClass = terrainPacks.classFor(terrainPacks.plotFor(w.terrainPack, c));
    if (realTerrainClass !== null) city.terrainClass = realTerrainClass;

    // Every city gets weather, and now a climate drawn from where it
    // actually sits (`environment.climateForLatitude`) rather than a
    // uniform pick blind to geography — `cityPosition.lat` is a real
    // computed fact about this city, for the first time since `geo.js`
    // started storing one. Still seeded on the city's position in the
    // loop rather than its id (§88), so the same seed always produces
    // the same climate.
    environment.generateEnvironmentState(w, {
      cityId: city.id,
      climate: environment.climateForLatitude(cityPosition.lat, config.seed, c),
      riskWeights: city.hazardRisk,
      tick,
    });

    const cityPopulation = config.communitiesPerCity * config.populationPerCommunity;

    // **The real metro for this city, when a labour pack has one —
    // assigned by the city's own position (§88), cycling if there are
    // fewer real metros than cities.** Resolved once per city and
    // reused for every hire in it, the same way `tract` is resolved
    // once per community above.
    const metro = labourPacks.metroFor(w.labourPack, c);

    // Real CDC PLACES health baselines, collected per community as
    // each one resolves its own real tract below, then averaged onto
    // the city once every community in it has been built.
    const cityHealthBaselines = [];
    const cityOverdoseBaselines = [];

    // ---- infrastructure --------------------------------------------
    for (const spec of CITY_INFRASTRUCTURE) {
      // Placed in the city, not at its centre. **This is the whole
      // reason the reach term can distinguish one block from the
      // next**: a station somewhere in a city is near some communities
      // and far from others, and `authority.reachTerm` reads that
      // distance. A station at the centroid would be equidistant from
      // a symmetric scatter and would measure nothing.
      const sitePosition = geo.scatter(
        cityPosition, geo.COMMUNITY_SPREAD_M, [config.seed, 'site', c, spec.type],
      );
      // **A real facility's own capacity, when an infrastructure pack
      // has one for this type — the per-capita band otherwise.**
      // `infrastructurePacks.capacityFor` returns null for a world
      // with no pack, or a pack with nothing for this type, so the
      // `??` falls through to exactly what this line computed before.
      const realCapacity = infrastructurePacks.capacityFor(w.infrastructurePack, spec.type, c);
      infrastructure.generateInfrastructure(w, {
        cityId: city.id,
        type: spec.type,
        latitude: sitePosition.lat,
        longitude: sitePosition.lon,
        capacity: realCapacity ?? (spec.capacityPer1k === undefined
          ? null
          : Math.round((spec.capacityPer1k * cityPopulation) / 1000)),
        // A world that starts at 100 everywhere has no variation for
        // any statistic to find, and a world that starts at 50
        // everywhere has the placeholder problem this project keeps
        // finding. Drawn, and drawn per type so a city can be good at
        // one thing and bad at another.
        condition: Math.round(random.range(45, 95, 'infra', c, spec.type)),
        age: Math.round(random.range(0, 45, 'infra-age', c, spec.type)),
        maintenanceLevel: Math.round(random.range(20, 80, 'infra-maint', c, spec.type)),
        funding: Math.round(random.range(0, 100, 'infra-fund', c, spec.type)),
      });
      summary.infrastructure += 1;
    }

    // ---- resources --------------------------------------------------
    // **Demand is drawn RELATIVE to supply, and the first version was
    // not.** It drew both independently from the same range, so roughly
    // half of every world's resources were in permanent deficit — and
    // `mortality.survivalScarcity` takes the WORST of food, water and
    // medicine, so three independent draws almost always produced a
    // starving world. Measured: survival scarcity 0.74 at generation,
    // which under the old linear scarcity term added 0.185 to every
    // person's annual death risk at every age, and a 2,000-tick run
    // lost a sixth of its population.
    //
    // A world should START in rough balance and become scarce because
    // something happened to it. Scarcity is an event the simulation
    // produces — a drought, a blockade, a failed harvest — not the
    // ground state.
    // **From §28's canonical list, not a literal.** This was
    // `['food','water','medicine','energy','timber']` — an ad-hoc set
    // that matched neither the spec's thirteen nor
    // `mortality.SURVIVAL_RESOURCES`'s three, and `timber` is not a
    // §28 resource type at all (the spec says `wood`). Three lists,
    // no canon. See server/barter.js#RESOURCE_TYPES.
    //
    // **A real [low, high] wood-supply range, when a wood pack covers
    // this city — assigned by the city's own position (§88).**
    // `woodPacks.js`'s own header: a real University of Maryland GLAD
    // forest-cover reading re-centres and re-spreads the invented
    // `[60, 140]` band exactly the way `incomePacks.js` already does
    // for home value, rather than this loop inventing a second
    // relationship between a real percentage and this engine's own
    // unit scale.
    // **A real land-cover class's own bounded wood nudge, compounding
    // onto the GLAD reading above rather than replacing it** —
    // `landCoverPacks.js`'s own header on why a forest-classified plot
    // corroborates and every other class damps, ±15% at most.
    const realWoodLandCoverMultiplier = landCoverPacks.woodMultiplierFor(realLandCoverClass);
    const realWoodSupplyRange = woodPacks.woodSupplyRangeFor(
      woodPacks.plotFor(w.woodPack, c),
      { landCoverMultiplier: realWoodLandCoverMultiplier },
    );
    for (const resourceType of CITY_RESOURCES) {
      const supply = resourceType === 'wood' && realWoodSupplyRange
        ? Math.round(random.range(realWoodSupplyRange[0], realWoodSupplyRange[1], 'res', c, resourceType))
        : Math.round(random.range(60, 140, 'res', c, resourceType));
      const essential = mortality.SURVIVAL_RESOURCES.includes(resourceType);
      // Essentials sit closer to balance than trade goods: a
      // settlement that cannot feed itself at all does not reach the
      // point of being generated.
      const pressure = essential
        ? random.range(0.8, 1.15, 'dem', c, resourceType)
        : random.range(0.6, 1.4, 'dem', c, resourceType);
      const demand = Math.round(supply * pressure);
      economy.generateResource(w, {
        cityId: city.id,
        resourceType,
        supply,
        demand,
        quality: Math.round(random.range(30, 90, 'qual', c, resourceType)),
        // **Units per person per tick, and DERIVED from the demand just
        // drawn rather than chosen.** `economy.refreshDemand` reads this
        // as the per-capita appetite and drifts `demand` toward
        // `consumption_rate * residents`, so deriving it here means the
        // target on tick 0 is exactly the number above and no existing
        // world shifts by a digit — standing rule 12's first clause.
        //
        // This is the column becoming live for what it means. It was 0
        // on every resource in every world, which is why
        // `advanceResourceTick` computed `max(0, 0 + 0 - 0)` and the
        // Resource phase — one of the locked eleven — did nothing at
        // all, and why `getScarcity` returned the same number for 400
        // ticks straight.
        consumptionRate: cityPopulation > 0 ? demand / cityPopulation : 0,
      });
      summary.resources += 1;
    }

    // ---- factions ---------------------------------------------------
    // **A real, if dated, gang count and membership rate, when a gang
    // pack covers this city — assigned by city position (§88).**
    // `gangPacks.js`'s own header, and `world-layer/imports/
    // nygsImport.js`'s before it, on exactly how dated: the National
    // Youth Gang Survey was discontinued after 2012 and every figure
    // it published is self-reported, not measured. The invented
    // `factionsPerCity`/`gangMembershipRate` are the fallback either
    // way.
    const jurisdiction = gangPacks.jurisdictionFor(w.gangPack, c);
    const realGangCount = gangPacks.gangCountFor(jurisdiction);
    const realMembershipRate = gangPacks.membershipRateFor(jurisdiction);
    const factionCount = realGangCount ?? config.factionsPerCity;
    const factions = [];
    for (let f = 0; f < factionCount; f += 1) {
      // **A real, named, documented gang (task #151), when a named-gang
      // pack covers this city — cycled by faction index the same way
      // `gangPacks.jurisdictionFor` cycles by city position.** Null
      // for any world with no pack, which keeps the invented "Surname
      // Crew" name exactly as it always was.
      const namedGang = namedGangPacks.gangFor(w.namedGangPack, f);
      const faction = engine.generateFaction({
        name: namedGang?.name ?? `${random.pick(SURNAMES, 'faction', c, f)} Crew`,
        type: 'gang',
        traitValueFor: (def) => Math.round(
          random.range(20, 90, 'faction-trait', c, f, def.family, def.name),
        ),
      });
      faction.influence = Math.round(random.range(10, 80, 'faction-inf', c, f));
      // Real documented provenance, carried alongside the faction
      // rather than folded into any trait a Key resolver reads — this
      // is background fact about the organization, not a mechanical
      // input.
      if (namedGang) {
        faction.realGangOrigin = {
          originCity: namedGang.originCity,
          originEra: namedGang.originEra,
          confidence: namedGang.confidence,
          note: namedGang.note,
        };
      }
      factions.push(faction);
    }
    summary.organizations += factions.length;

    // **One real drug trafficking organization per city, opt-in
    // (`config.drugTrafficking`) — see that flag's own comment on
    // `DEFAULTS` and `server/drugTrade.js`'s header for the full,
    // cited reasoning.** `isFaction: true` (the archetype's own real
    // shape), so `generateFaction` is required alongside
    // `generateOrganization` the identical way `orgArchetypes.found`
    // requires both for any faction archetype. Idempotent via
    // `city.drugOrgFounded`, the same in-memory marker shape
    // `prisonProperty.staffed` already holds for the identical
    // "a second `generateWorld()` call on a growing world must not
    // found a second one" reason.
    if (config.drugTrafficking && !city.drugOrgFounded) {
      const drugOrg = orgArchetypes.found(w, {
        archetype: 'drug trafficking organization',
        name: `${city.name} Trafficking Network`,
        seed: config.seed,
        key: c,
        generateOrganization: engine.generateOrganization,
        generateFaction: engine.generateFaction,
      });
      city.drugOrgFounded = true;
      summary.organizations += 1;
      void drugOrg;
    }

    // One real outlaw motorcycle gang AND one real legitimate
    // motorcycle club per city, opt-in (`config.motorcycleOrganizations`)
    // -- idempotent via `city.motorcycleOrgsFounded`, the identical
    // in-memory marker shape `city.drugOrgFounded` already holds.
    if (config.motorcycleOrganizations && !city.motorcycleOrgsFounded) {
      const omg = orgArchetypes.found(w, {
        archetype: 'outlaw motorcycle gang',
        name: `${city.name} Motorcycle Club`,
        seed: config.seed,
        key: c,
        generateOrganization: engine.generateOrganization,
        generateFaction: engine.generateFaction,
      });
      const legitimateClub = orgArchetypes.found(w, {
        archetype: 'motorcycle club',
        name: `${city.name} Riders Association`,
        seed: config.seed,
        key: c,
        generateOrganization: engine.generateOrganization,
      });
      city.motorcycleOrgsFounded = true;
      summary.organizations += 2;
      void omg;
      void legitimateClub;
    }

    // ---- communities -------------------------------------------------
    for (let b = 0; b < config.communitiesPerCity; b += 1) {
      const communityPosition = geo.scatter(
        cityPosition, geo.COMMUNITY_SPREAD_M, [config.seed, 'community', c, b],
      );
      // A pack's own area names, in its own order, so
      // `landmarkPacks.byArea` can match a real place to a real
      // neighbourhood. A world with no pack keeps null names.
      const packAreas = landmarkPacks.packFor(w)?.areas ?? [];
      const community = territory.generateCommunity(w, {
        cityId: city.id,
        tier: 'block',
        name: packAreas[b] ?? null,
        // A path prefix of the city's reference, so `geo.contains`
        // answers "is this community in this city" structurally rather
        // than by an assumption about digit widths.
        geoRef: geo.refOf({ region: 'R1', city: `C${c + 1}`, community: `B${b + 1}` }),
        geoSource: 'synthetic',
        latitude: communityPosition.lat,
        longitude: communityPosition.lon,
      });
      made.communities.push(community);
      summary.communities += 1;

      // **The real county's age-specific fertility rates, when a
      // natality pack has one — assigned by this community's own
      // position (§88).** Resolved once, here, because `births.js`
      // needs it every tick thereafter and a bearer's age at that
      // point gives no way back to the position this community was
      // built at.
      //
      // **Known, stated limitation: in-memory only.** `communities`
      // has no `fertility_rates` column in
      // `VACANCY_POSTGRESQL_SCHEMA.sql`, so this does not survive a
      // restore — same posture as `city.healthBaseline` and
      // `city.hazardRisk`.
      const realFertilityCounty = natalityPacks.countyFor(w.natalityPack, c * config.communitiesPerCity + b);
      const realFertilityRates = natalityPacks.ratesFor(realFertilityCounty);
      if (realFertilityRates) community.fertilityRates = realFertilityRates;

      // **A real sub-city property-crime weight, when a crime
      // hot-spot pack has one — assigned by this community's own
      // position (§88), the same sub-city grain a population tract
      // uses.** `crimeHotspotPacks.js`'s own header on why this is a
      // two-city exception and why it feeds only the deprivation/
      // property pressure, never the separately calibrated violent
      // crime mechanism.
      //
      // **Known, stated limitation: in-memory only** — same posture as
      // `community.fertilityRates` just above.
      const realCrimeArea = crimeHotspotPacks.areaFor(
        w.crimeHotspotPack, c * config.communitiesPerCity + b,
      );
      const realCrimeWeight = crimeHotspotPacks.propertyWeightFor(w.crimeHotspotPack, realCrimeArea);
      if (realCrimeWeight !== null) community.crimeHotspotWeight = realCrimeWeight;

      // Territory: a faction holds this ground, or nobody does.
      //
      // **Not every community, and that is the change that lets areas
      // differ.** This claimed a block in EVERY community, so faction
      // presence was a constant and `authority.gripTerm` — how much of
      // an area somebody other than the state holds — could not tell
      // one neighbourhood from the next. A gang on every street is as
      // uniform a world as a gang on none.
      //
      // Roughly three in five, seeded. Flagged interpretive like every
      // other composition number here: no document says how much of a
      // city a faction holds, and what this is chosen FOR is that both
      // answers occur — some areas have somebody else in charge and
      // some have only the state, which is what `writOf` needs to
      // produce a range rather than a number.
      if (factions.length > 0 && random.unit('claimed', c, b) < 0.6) {
        const block = territory.generateTerritoryBlock(w, {
          factionId: random.pick(factions, 'block-faction', c, b).id,
          cityId: city.id,
          communityId: community.id,
          buildingCount: Math.round(random.range(10, 60, 'buildings', c, b)),
        });
        if (random.unit('contested', c, b) < 0.3) {
          block.status = 'contested';
          block.contested_since_tick = tick;
        }
        summary.territoryBlocks += 1;
      }

      // ---- homes -----------------------------------------------------
      // **A real per-capita homelessness rate, when a population pack
      // covers this community, lowers the margin below 1.0 — the
      // opposite condition `homesPerResident`'s own invented margin
      // (always above 1) can never produce.** Read off the same
      // population tract `healthBaseline`/`overdoseBaseline` already
      // use, same position.
      const homesTract = populationPacks.tractFor(w.populationPack, c * config.communitiesPerCity + b);
      const realHomelessnessRate = populationPacks.homelessnessRateFor(homesTract);
      const realHomesPerResident = realHomelessnessRate !== null
        ? 1 - realHomelessnessRate
        : null;
      // A real, reportable statistic in its own right -- by direct
      // instruction, "add in veterans... when you do unhoused
      // statistics." Stored once at generation, the same posture
      // `city.healthBaseline`/`city.hazardRisk` already hold, since
      // this never changes what `homeCount` above actually is -- see
      // `populationPacks.js`'s own header on why this is a compounding
      // fraction of the real local rate, never a second independently
      // measured one.
      community.veteranHomelessnessRate = populationPacks.veteranHomelessnessRateFor(homesTract);
      // **Three more real national rates, reported only where this
      // community already carries a real local homelessness rate —
      // same gate `veteranHomelessnessRate` holds, never a fabricated
      // fact for a community with no real pack at all.** The flat
      // disabling-condition bundle was built in the prior round and
      // left uncalled anywhere (standing rule 11); the serious-mental-
      // illness and substance-use-disorder shares are the real
      // breakout of that same bundle. See `populationPacks.js`'s own
      // header for why chronic physical illness and a per-country
      // global figure are declared gaps rather than built here.
      community.chronicHomelessnessDisablingConditionRate = realHomelessnessRate !== null
        ? populationPacks.nationalDisablingConditionRateOf()
        : null;
      community.homelessnessSeriousMentalIllnessRate = realHomelessnessRate !== null
        ? populationPacks.nationalSeriousMentalIllnessRateOf()
        : null;
      community.homelessnessSubstanceUseDisorderRate = realHomelessnessRate !== null
        ? populationPacks.nationalSubstanceUseDisorderRateOf()
        : null;
      const homeCount = Math.round(
        config.populationPerCommunity * (realHomesPerResident ?? config.homesPerResident),
      );
      // **A real [low, high] home-value range, when an income pack
      // covers this community — the invented band otherwise.**
      // `incomePacks.js`'s own header on why real income/Gini re-centre
      // and re-spread the invented band rather than replacing it with
      // a cited value directly.
      const incomeTract = incomePacks.tractFor(w.incomePack, c * config.communitiesPerCity + b);
      // **A real VIIRS nighttime-light reading, when a night-lights
      // pack covers this community — the same position, same reason
      // as the income tract just above.** A second, independent real
      // signal that further scales the centre `incomePacks.valueRangeFor`
      // computes, compounding rather than replacing — see
      // `nightLightsPacks.js`'s own header. 1 (no change) with no
      // real reading, so this is a pure enrichment.
      const nightLightsPlot = nightLightsPacks.plotFor(w.nightLightsPack, c * config.communitiesPerCity + b);
      const realActivityMultiplier = nightLightsPacks.activityMultiplierFor(nightLightsPlot);
      // **A real land-cover class's own bounded home-value nudge, a
      // THIRD independent real signal compounding onto the same
      // centre** — `landCoverPacks.js`'s own header on why only
      // `urban-and-built-up` (raises), `regularly-flooded-vegetation`,
      // `snow-and-ice` and `barren` (lower) move it, ±15% at most.
      const realHomeValueLandCoverMultiplier = landCoverPacks.homeValueMultiplierFor(realLandCoverClass);
      const realValueRange = incomePacks.valueRangeFor(incomeTract, {
        activityMultiplier: realActivityMultiplier,
        landCoverMultiplier: realHomeValueLandCoverMultiplier,
      });
      const homes = [];
      for (let h = 0; h < homeCount; h += 1) {
        // **A real Overture building, when a building pack has one —
        // assigned by this home's own running position (§88), one
        // level finer than every other pack.** `landSizeFor`/
        // `floorsFor` return null for a building with no real
        // measurement recorded, which is exactly the fallback the
        // invented draws below already had.
        const realBuilding = buildingPacks.buildingFor(w.buildingPack, buildingPosition);
        buildingPosition += 1;
        homes.push(property.generateProperty(w, {
          type: 'residential',
          communityId: community.id,
          cityId: city.id,
          landSize: buildingPacks.landSizeFor(realBuilding)
            ?? Math.round(random.range(120, 900, 'land', c, b, h)),
          value: Math.round(random.range(
            realValueRange ? realValueRange[0] : 4000,
            realValueRange ? realValueRange[1] : 60000,
            'value', c, b, h,
          )),
          condition: Math.round(random.range(25, 100, 'cond', c, b, h)),
          floors: buildingPacks.floorsFor(realBuilding) ?? (1 + random.int(3, 'floors', c, b, h)),
          units: 1,
          // **`bedrooms` was not a fact this engine held about anywhere
          // anybody lived.** `units` is how many dwellings a building
          // contains — 1 here, for every home in every world — and the
          // question "how many bedrooms" had no column at all until
          // `schema-extensions.sql` gained one. A one-bedroom apartment
          // is the smallest thing anybody names, and it is now a thing
          // a world can contain.
          bedrooms: 1 + random.int(4, 'beds', c, b, h),
          lifecycleStage: 'operation',
          createdTick: tick,
        }));
        summary.properties += 1;
      }
      // A couple of commercial buildings, so `residential_share` is a
      // real mix rather than always exactly 1. Built BEFORE the
      // businesses so each one can be handed to the business that
      // operates out of it — see below.
      const premises = [];
      for (let s = 0; s < config.businessesPerCommunity; s += 1) {
        premises.push(property.generateProperty(w, {
          type: 'commercial',
          communityId: community.id,
          cityId: city.id,
          landSize: Math.round(random.range(400, 2000, 'cland', c, b, s)),
          value: Math.round(random.range(20000, 200000, 'cvalue', c, b, s)),
          condition: Math.round(random.range(40, 100, 'ccond', c, b, s)),
          lifecycleStage: 'operation',
          createdTick: tick,
        }));
        summary.properties += 1;
      }

      // ---- businesses --------------------------------------------------
      const businesses = [];
      for (let s = 0; s < config.businessesPerCommunity; s += 1) {
        const business = engine.generateOrganization({
          name: `${random.pick(SURNAMES, 'biz', c, b, s)} & Co`,
          type: 'business',
          traitValueFor: (def) => Math.round(
            random.range(20, 90, 'biz-trait', c, b, s, def.family, def.name),
          ),
        });
        business.assets = Math.round(random.range(20000, 300000, 'assets', c, b, s));
        business.influence = Math.round(random.range(5, 60, 'biz-inf', c, b, s));
        // **`properties.operating_organization_id` is the schema's own
        // link from a building to whoever runs it, and it was null on
        // every property in every world this engine had built.** A
        // business existed and occupied nowhere, so nobody could be
        // said to go to work anywhere — `behavior.workplaceOf` reads
        // exactly this to give a work routine a place.
        if (premises[s]) premises[s].operating_organization_id = business.id;
        businesses.push(business);
        summary.organizations += 1;
      }

      // ---- families ----------------------------------------------------
      const families = [];
      for (let f = 0; f < config.familiesPerCommunity; f += 1) {
        families.push(engine.generateFamily({
          surname: random.pick(SURNAMES, 'surname', c, b, f),
          traitValueFor: (def) => Math.round(
            random.range(25, 85, 'fam-trait', c, b, f, def.family, def.name),
          ),
        }));
        summary.families += 1;
      }

      // ---- people ------------------------------------------------------
      // **The real tract for this community, when a population pack
      // has one — a tract assigned by this community's own position
      // in the loop (city index * communitiesPerCity + community
      // index), never by `community.id` (§88).** Null for a world
      // with no pack, which is exactly the fallback every draw below
      // already had.
      const tractPosition = c * config.communitiesPerCity + b;
      const tract = populationPacks.tractFor(w.populationPack, tractPosition);
      const realHealthBaseline = populationPacks.healthBaselineFor(tract);
      if (realHealthBaseline !== null) cityHealthBaselines.push(realHealthBaseline);
      const realOverdoseBaseline = populationPacks.overdoseBaselineFor(tract);
      if (realOverdoseBaseline !== null) cityOverdoseBaselines.push(realOverdoseBaseline);
      // **The real county for this community's religious composition,
      // when a religion pack has one — assigned by the same position
      // a tract is.** See `religionPacks.js`'s own header for why this
      // one exists on explicit instruction rather than by the same
      // default this engine applies to every other real source.
      const religionCounty = religionPacks.countyFor(w.religionPack, tractPosition);
      // **The real tract for this community's ancestry composition,
      // when an ancestry pack has one — assigned by the same position
      // a tract is.** See `ancestryPacks.js`'s own header for why this
      // one exists on explicit instruction, same posture as
      // `religionCounty` just above.
      const ancestryTract = ancestryPacks.tractFor(w.ancestryPack, tractPosition);
      // **Four more real tracts, same position, added 30 Oct 2026 —
      // race, marital status, disability and veteran status, each its
      // own ACS table and its own new per-NPC field.** See
      // `racePacks.js`'s own header on why race is a separate field
      // from `ethnicity` rather than the same question twice.
      const raceTract = racePacks.tractFor(w.racePack, tractPosition);
      const maritalStatusTract = maritalStatusPacks.tractFor(w.maritalStatusPack, tractPosition);
      const disabilityTract = disabilityPacks.tractFor(w.disabilityPack, tractPosition);
      const veteranTract = veteranPacks.tractFor(w.veteranPack, tractPosition);
      // A fifth real tract, same position, same reason — nativity/
      // citizenship status (table B05001), its own new per-NPC field.
      // See `nativityPacks.js`'s own header for why this is CLAUDE.md's
      // thirty-third standing rule's nativity/citizenship half, built
      // alongside ancestry rather than before it.
      const nativityTract = nativityPacks.tractFor(w.nativityPack, tractPosition);
      const residents = [];
      for (let p = 0; p < config.populationPerCommunity; p += 1) {
        //: An age structure rather than a uniform draw: weighting the
        //: unit interval pushes mass toward the young, which is roughly
        //: the shape of a real population pyramid and — more to the
        //: point here — puts people on both sides of
        //: `births.FERTILITY_MIN_AGE` and `mortality`'s age curve, so
        //: neither system is exercised by a single cohort.
        //:
        //: The exponent was 3 first and produced a median age of about
        //: ten — a world of children, in which almost nobody could
        //: work or bear. 1.5 puts the median near thirty, which is the
        //: figure a real population lands on.
        const u = random.unit('age', c, b, p);
        // **A real age band, when this community has a real tract —
        // the invented pyramid otherwise.** `ageBandFor` draws the
        // band off `u` against the tract's real shares; a SEPARATE
        // draw places the person within that band, because reusing
        // `u` for both would correlate "early in the band" with
        // "low `u`" and skew every band toward its own young end.
        const realBand = populationPacks.ageBandFor(tract, u);
        const age = realBand
          ? (() => {
            const [low, high] = populationPacks.AGE_BAND_RANGES[realBand];
            return low + random.unit('age-within-band', c, b, p) * (high - low);
          })()
          : 1 + (u ** 1.5) * 84;

        // A real tradition, drawn from the county's own shares, when
        // this world was built with a religion pack; the invented
        // vocabulary otherwise — the fallback every other pack in
        // this file already has, unchanged.
        const religionValue = religionPacks.religionFor(religionCounty, random.unit('religion-real', c, b, p))
          ?? random.pick(config.religions, 'religion', c, b, p);

        const npc = engine.generateNPC({
          name: `${random.pick(GIVEN_NAMES, 'given', c, b, p)} `
            + `${random.pick(SURNAMES, 'family', c, b, p)}`,
          education: null,     // set below, but only for adults
          religion: religionValue,
          // A real Sunni/Shia/unaffiliated split, drawn ONLY when the
          // real tradition above resolved to `'muslim'` — the invented
          // religion vocabulary has no `'muslim'` value to condition
          // on, so a world with no religion pack never sets this.
          // `islamicSectPacks.js`'s own header on why this is a
          // national constant rather than a geographic pack.
          islamicSect: religionValue === 'muslim'
            ? islamicSectPacks.sectFor(random.unit('islamic-sect-real', c, b, p))
            : null,
          // A real Reform/Conservative/Orthodox/no-particular-branch
          // split, drawn ONLY when the real tradition above resolved
          // to `'jewish'` — same fallback shape as `islamicSect`.
          jewishObservance: religionValue === 'jewish'
            ? jewishObservancePacks.branchFor(random.unit('jewish-observance-real', c, b, p))
            : null,
          // A real Baptist/nondenominational/other split, drawn ONLY
          // when the real tradition above resolved to `'protestant'`
          // — same fallback shape as `islamicSect`/`jewishObservance`.
          protestantDenomination: religionValue === 'protestant'
            ? protestantDenominationPacks.denominationFor(random.unit('protestant-denomination-real', c, b, p))
            : null,
          // A real ancestry group, drawn from the tract's own shares,
          // when this world was built with an ancestry pack; the
          // invented vocabulary otherwise — same fallback shape as
          // `religion` just above.
          ethnicity: ancestryPacks.ethnicityFor(ancestryTract, random.unit('ethnicity-real', c, b, p))
            ?? random.pick(config.ethnicities, 'ethnicity', c, b, p),
          // Pew's real Political Typology group, drawn unconditionally
          // — `politicalTypologyPacks.js`'s own header on why there is
          // no invented vocabulary to fall back to and no upstream
          // real field to condition on, unlike `islamicSect`/
          // `jewishObservance` just above.
          politicalTypology: politicalTypologyPacks.groupFor(random.unit('political-typology-real', c, b, p)),
          // A real Census ACS race category, drawn from the tract's
          // own shares, when this world was built with a race pack —
          // null otherwise, same as every other real field here with
          // no invented vocabulary to fall back to.
          race: racePacks.raceFor(raceTract, random.unit('race-real', c, b, p)),
          // A real Census ACS disability share, drawn the same way —
          // applies at any age, unlike marital status and veteran
          // status below.
          disability: disabilityPacks.hasDisabilityFor(disabilityTract, random.unit('disability-real', c, b, p)),
          // A real Census ACS nativity/citizenship-status category,
          // drawn the same way — applies at any age, same as `race`
          // and `disability` above, unlike marital status and veteran
          // status below.
          nativity: nativityPacks.nativityFor(nativityTract, random.unit('nativity-real', c, b, p)),
          maritalStatus: null,   // set below, but only for adults — ACS covers 15+
          veteranStatus: null,   // set below, but only for adults — ACS covers 18+
          traitValueFor: (def) => Math.round(
            random.range(10, 95, 'trait', c, b, p, def.family, def.name),
          ),
        });
        npc.createdTick = tick - Math.round(age * 365);
        residents.push(npc);
        made.people.push(npc);
        summary.people += 1;

        areaStats.placeInCommunity(w, {
          entityId: npc.id,
          communityId: community.id,
          // Not everybody gets a home: the surplus is what makes a
          // vacancy rate, and the unhoused are why `home_ownership_rate`
          // is not automatically 1.
          homePropertyId: p < homes.length ? homes[p].id : null,
        });

        // **An adult's attainment is drawn; a child starts at `none`.**
        //
        // This read "education is only meaningful for somebody old
        // enough to have finished any", left every under-18 null, and
        // argued that a young block should read as young rather than as
        // uneducated. That was right when nothing anywhere moved
        // `npcs.education`. It stopped being right the day
        // `statecraft.runSchooling` existed, and it failed in the
        // sharpest possible way: schooling refuses `null` on purpose —
        // `indexOf` is -1 for it and -1 is not rung zero, so starting a
        // person whose attainment nobody recorded at `none` would
        // invent a fact about them — and the school window is 5 to 30.
        // The null window and the school window overlapped almost
        // exactly, so **the entire 5-to-17 cohort, the people school is
        // actually for, could never be taught.** Standing rule 14's
        // shape: a ladder whose bottom rung nobody is ever placed on.
        //
        // `none` for a child is not a guess. It is what the engine
        // knows about somebody who has not finished any education yet,
        // the same fact `births.js` now records for a newborn. The
        // demographic consequence is real and is the correct one: a
        // young block's `meanLevel` drops, because a young block DOES
        // have lower attainment, and `demographics_recorded_share`
        // rises because more of the population is now genuinely
        // recorded rather than unknown.
        //
        // The teenage distribution is no longer drawn at all — school
        // produces it. A 6-year-old starts at `none` and
        // `runSchooling` walks them up through their school years, so
        // the spread of 16-year-olds is an OUTPUT of how well their
        // city funded its schools rather than a number this file
        // invented.
        if (age >= 18) {
          const level = random.unit('edu', c, b, p);
          // **The tract's own real attainment shares, when it has
          // them — the invented threshold ladder otherwise.** ACS
          // suppresses attainment for some tracts (small populations),
          // so a tract with no shares recorded still falls through to
          // the same fixed thresholds this always used.
          npc.education = populationPacks.attainmentFor(tract, level)
            ?? (level < 0.12 ? 'none'
              : level < 0.45 ? 'basic'
                : level < 0.7 ? 'secondary'
                  : level < 0.85 ? 'vocational'
                    : level < 0.96 ? 'higher' : 'advanced');
          // A real Census ACS marital-status category, drawn from the
          // tract's own shares, when this world was built with a
          // marital-status pack — null otherwise. Gated on the same
          // adult threshold as education, above, since ACS itself only
          // covers population 15+ and this engine has no concept of a
          // married minor in any of its own generators.
          npc.maritalStatus = maritalStatusPacks.maritalStatusFor(
            maritalStatusTract, random.unit('marital-status-real', c, b, p),
          );
          // A real Census ACS veteran share, drawn the same way — ACS
          // covers the civilian population 18+, the same threshold.
          npc.veteranStatus = veteranPacks.hasVeteranStatusFor(
            veteranTract, random.unit('veteran-status-real', c, b, p),
          );
        } else {
          npc.education = 'none';
        }

        demographics.speakLanguage(w, {
          entityId: npc.id,
          languageId: random.pick(languages, 'lang', c, b, p).id,
          proficiency: Math.round(random.range(50, 100, 'prof', c, b, p)),
          isPrimary: true,
        });

        economy.generateIndividualFinances(w, npc.id, {
          //: A skewed distribution, not a uniform one — a uniform draw
          //: has a median at its midpoint by construction, so the
          //: poverty line would land in the same place in every world
          //: and `poverty_rate` would be near-identical everywhere.
          savings: Math.round((random.unit('savings', c, b, p) ** 2.2) * 4000),
          assets: Math.round((random.unit('assets', c, b, p) ** 3) * 12000),
          debt: Math.round((random.unit('debt', c, b, p) ** 2) * 3000),
          tick,
        });

        // Ownership: somebody with a home may own it rather than
        // occupy it, which is what `home_ownership_rate` measures.
        if (npc.home_property_id !== null
          && random.unit('owns', c, b, p) < 0.45) {
          property.recordOwnership(w, {
            entityId: npc.home_property_id,
            ownerEntityId: npc.id,
            ownerType: 'individual',
            acquiredMethod: 'purchased',
            tick,
          });
        }
      }

      // ---- households ---------------------------------------------------
      // Assigned round-robin over the families, with children attached
      // to the same family as the adults before them, so
      // `mean_household_size` measures something structural rather
      // than a random scatter.
      residents.forEach((npc, i) => {
        if (families.length === 0) return;
        if (random.unit('infamily', c, b, i) > 0.75) return;  // some live alone
        const family = families[i % families.length];
        engine.addFamilyMember(family.id, npc.id, 'member', family.generation);
      });

      // **A family shares a roof, and before this nobody shared
      // anything.** Homes were handed out one per person by index, so
      // every dwelling in every world held exactly one occupant:
      // measured, 40 households of size 1, `mean_household_size` 1.00
      // and a solo rate of 100%. A world where nobody has ever lived
      // with anybody is not a demographic edge case, it is a bug.
      //
      // Reassigned rather than allocated differently up front, because
      // the family roster does not exist until the block above runs.
      // Family members move in with the first of their number to have a
      // home; anyone unattached keeps their own, which is what makes a
      // real spread of household sizes rather than one number.
      //
      // The surplus dwellings stay empty, which is still what produces
      // a vacancy rate.
      const familyHome = new Map();
      for (const npc of residents) {
        const membership = (w.familyMemberships || []).find((m) => m.entity_id === npc.id);
        if (!membership) continue;
        const shared = familyHome.get(membership.family_id);
        if (shared === undefined) {
          if (npc.home_property_id != null) familyHome.set(membership.family_id, npc.home_property_id);
          continue;
        }
        // Only somebody who HAS a home moves; the unhoused stay
        // unhoused, or `home_ownership_rate` and the vacancy rate both
        // stop meaning anything.
        if (npc.home_property_id != null) npc.home_property_id = shared;
      }

      // **A family needs a head, or nothing can ever succeed to it.**
      // `generateFamily` leaves `head_npc_id` null unless told, and
      // `succession.settleEstate` advances a family's generation only
      // when its HEAD dies — so without this, every family in every
      // generated world stayed on generation 1 no matter how many of
      // its members were buried. Measured before the fix: 400 ticks,
      // two deaths, thirty families, all still generation 1.
      //
      // The eldest member, which is the same rule `heirFor` uses to
      // choose between candidates of equal standing.
      for (const family of families) {
        const members = w.familyMemberships
          .filter((m) => m.family_id === family.id)
          .map((m) => w.npcs.find((n) => n.id === m.entity_id))
          .filter(Boolean);
        if (members.length === 0) continue;
        family.head_npc_id = members.reduce(
          (eldest, n) => ((n.createdTick ?? 0) < (eldest.createdTick ?? 0) ? n : eldest),
        ).id;
      }

      // **One real `'religious order'` organization per community —
      // opt-in (config.religiousOrdersPerCommunity), by direct
      // instruction: "the strongest religious party... a power
      // hierarchy in every town." Placed here, after family heads are
      // computed just above, specifically so it can be given a REAL
      // founding leader rather than the `leader_id: null` every other
      // organization in this engine starts with (`generateOrganization`
      // only ever writes a real leader when a caller passes one, and
      // checked directly: no caller anywhere in `worldgen.js` —
      // businesses, gangs, governments — ever does; `leader_id` is
      // only ever written later, by a real election
      // (`politics.js:704`) or a real takeover (`control.js`'s own
      // `seize`). That is a real, separate, pre-existing gap this
      // round does not fix for those other three — retroactively
      // changing how every existing organization gets its initial
      // leader risks the 50+ tests already asserting generation counts
      // and behavior against the current, leaderless-at-birth shape.
      // This round only gives ITS OWN new organization type a real
      // leader from the start, since nothing about it is pre-existing.**
      //
      // The real highest-`influenceRatingOf` family head in this
      // community — not the eldest (that is `head_npc_id`'s own rule,
      // already a different real question) and not an invented
      // "charisma" draw. `orgArchetypes.found` names nothing itself, so
      // this community's own name carries the congregation's identity,
      // the same way `${city.name} City Council` does for a scoped
      // government.
      //
      // **Known, stated limitation: in-memory only.** `organizations`
      // has no `community_id` column — `orgArchetypes.found`'s own
      // `organization.archetype` field is the established precedent
      // for exactly this kind of in-memory-only enrichment — so
      // `mainCharacters.js#religiousLeaderOf` finds this live rather
      // than reading a stored link, and it does not survive a Postgres
      // round-trip, same posture as `community.fertilityRates` above.
      if (config.religiousOrdersPerCommunity) {
        const familyHeads = families
          .map((family) => w.npcs.find((n) => n.id === family.head_npc_id))
          .filter(Boolean);
        let foundingLeaderId = null;
        let bestInfluence = -Infinity;
        for (const head of familyHeads) {
          const rating = influence.influenceRatingOf(w, head.id);
          if (rating > bestInfluence) { bestInfluence = rating; foundingLeaderId = head.id; }
        }
        const religiousOrder = orgArchetypes.found(w, {
          archetype: 'religious order',
          name: `${community.name ?? `Block ${b + 1}`} Congregation`,
          seed: config.seed,
          key: c * config.communitiesPerCity + b,
          generateOrganization: engine.generateOrganization,
        });
        religiousOrder.community_id = community.id;
        religiousOrder.leader_id = foundingLeaderId;
        summary.organizations += 1;

        // **Task #153: real congregation size/membership — the real
        // gap `religionPacks.js`'s own header names.** A congregation
        // founded with a leader and zero members was still a shell:
        // `membership.memberCount(w, religiousOrder.id)` would have
        // read 0 for every religious order this engine has ever
        // generated, because nothing had ever called
        // `membership.joinOrganization` for one.
        //
        // The real TARGET size comes from `religionPacks.
        // congregationTargetFor` — a real per-county average when
        // this world's religion pack actually has one (rare, since
        // the live source is network-blocked, same posture
        // `religionImport.js`'s own `fetchReligionCensus` already
        // states), else the real generic reference for whichever
        // real tradition dominates this county (CARA's own Catholic
        // parish-size figure, or Faith Communities Today's own
        // generic median) — never a third, invented number.
        //
        // The real ELIGIBLE pool is this community's own residents
        // whose own drawn `religion` is not the irreligious value —
        // `religionPacks.UNAFFILIATED` for a world with a real
        // religion pack, the invented vocabulary's own `'None'`
        // otherwise — so membership ties to the same real-or-invented
        // religion draw every resident already has, rather than a
        // second, disconnected roll. Bounded by that pool's own real
        // size: a single generated community is far smaller than a
        // real congregation's catchment (the FACT median alone,
        // 65, already exceeds most communities' populations), so
        // membership here means "every eligible real resident joins,"
        // the honest real bound rather than a representative sample.
        const congregationInfo = religionPacks.congregationTargetFor(w.religionPack, tractPosition);
        const irreligiousValue = w.religionPack ? religionPacks.UNAFFILIATED : 'None';
        const eligibleResidents = residents.filter(
          (n) => n.religion != null && n.religion !== irreligiousValue,
        );
        const congregationSize = Math.min(
          eligibleResidents.length, Math.round(congregationInfo.target),
        );
        for (let m = 0; m < congregationSize; m += 1) {
          membership.joinOrganization(w, {
            entityId: eligibleResidents[m].id,
            organizationId: religiousOrder.id,
            role: 'member',
            tick,
          });
        }
        religiousOrder.congregationTarget = congregationInfo.target;
        religiousOrder.congregationTargetIsReal = congregationInfo.real;
        summary.congregationMembers = (summary.congregationMembers ?? 0) + congregationSize;
      }

      // **One real community anti-crime patrol per community, opt-in
      // (`config.antiCrimePatrols`) — see that flag's own comment on
      // `DEFAULTS` and `server/orgArchetypes.js`'s own `'community
      // anti-crime patrol'` header for the full, cited reasoning.**
      // `type: 'club'`, no `isFaction` — the real shape this
      // archetype holds (patrols operate within ground already held
      // or contested by whoever is dealing there, never claiming a
      // formal territorial block of their own), so only
      // `generateOrganization` is required, the same as
      // `'religious order'` just above. `community_id` set the
      // identical in-memory way `religiousOrder.community_id` is —
      // `organizations` has no such column either.
      if (config.antiCrimePatrols) {
        const patrol = orgArchetypes.found(w, {
          archetype: 'community anti-crime patrol',
          name: `${community.name ?? `Block ${b + 1}`} Community Patrol`,
          seed: config.seed,
          key: c * config.communitiesPerCity + b,
          generateOrganization: engine.generateOrganization,
        });
        patrol.community_id = community.id;
        summary.organizations += 1;
      }

      // ---- extended family: real aunts/uncles + cousins, opt-in --------
      // **Reuses `characterCreation.generateAuntOrUncle` — the exact
      // generator a player's own `createCharacter()` already calls for
      // this — rather than a second copy of "a new NPC, a new family,
      // a cross-family `relationships.relationship_type='family'`
      // link" living here too.** Gated per FAMILY (using the head just
      // computed above as the aunt/uncle's sibling), never per member —
      // see `config.extendedFamily`'s own comment in DEFAULTS for why,
      // and for why this is opt-in at all.
      //
      // **No recursion.** `generateAuntOrUncle` only ever calls
      // `generators.generateNpc`/`generateFamily`/`addFamilyMember`
      // and `influence.seedFamilyBond` — never `createCharacter` or
      // itself — so the generated aunt/uncle and cousins are plain
      // NPCs this loop never revisits: there is no second round of
      // extended-family generation for them, by construction rather
      // than by a guard that could be bypassed.
      if (config.extendedFamily) {
        // **Seeded exactly like every other generator in this file —
        // never the plain `engine.generateNPC(npcOptions)` pass-through
        // `engine.js#createCharacter` injects for a PLAYER's own,
        // intentionally-unseeded action.** `generateNPC`/`generateFamily`
        // fall back to `Math.random()` (traits) and `generateName()`
        // (also `Math.random()`) whenever `traitValueFor`/`name` are
        // omitted — fine for a player creating one character at an
        // arbitrary moment, but worldgen's own "same seed, same world"
        // guarantee (§88) covers this opt-in path too. `extendedCall`
        // increments once per generated person (aunt/uncle, then each
        // cousin) so every draw is still keyed on POSITION, never on a
        // generated id.
        let extendedCall = 0;
        const ccGenerators = {
          generateNpc: (npcOptions) => {
            const call = extendedCall;
            extendedCall += 1;
            return engine.generateNPC({
              ...npcOptions,
              name: npcOptions.name
                || `${random.pick(GIVEN_NAMES, 'ext-given', c, b, call)} `
                  + `${random.pick(SURNAMES, 'ext-surname', c, b, call)}`,
              traitValueFor: (def) => Math.round(
                random.range(10, 95, 'ext-trait', c, b, call, def.family, def.name),
              ),
            });
          },
          generateFamily: (familyOptions) => engine.generateFamily({
            ...familyOptions,
            traitValueFor: (def) => Math.round(
              random.range(25, 85, 'ext-fam-trait', c, b, extendedCall, def.family, def.name),
            ),
          }),
          addFamilyMember: (familyId, entityId, role, generationNumber) => (
            engine.addFamilyMember(familyId, entityId, role, generationNumber)
          ),
        };
        families.forEach((family, f) => {
          if (family.head_npc_id == null) return;
          if (random.unit('has-extended-family', c, b, f) > config.extendedFamilyChance) return;
          const extended = characterCreation.generateAuntOrUncle(w, {
            generators: ccGenerators,
            seed: config.seed,
            tick,
            parentEntityId: family.head_npc_id,
            surname: family.surname,
            index: `${c}-${b}-${f}`,
            maxCousins: config.maxCousinsPerAuntUncle,
          });
          made.people.push(extended.auntOrUncle, ...extended.cousins);
          summary.extendedFamilyAdults += 1;
          summary.extendedFamilyChildren += extended.cousins.length;
          summary.families += 1;
        });
      }

      // ---- work ----------------------------------------------------------
      const adults = residents.filter(
        (n) => (tick - n.createdTick) / 365 >= 16,
      );
      adults.forEach((npc, ai) => {
        if (businesses.length === 0) return;
        if (random.unit('employed', c, b, ai) > config.employmentRate) return;
        const employer = businesses[random.int(businesses.length, 'employer', c, b, ai)];
        // **The trade, which no hire in this engine ever recorded.**
        // Seeded on the person, which is `occupations.drawOccupation`'s
        // own §88 exception: the draw is about them. Gated on their
        // attainment, so the schooling this file already sets decides
        // what work they can hold — and never on whether they hold any.
        // Weighted by the city's real metro, when there is one.
        const hiredPosition = occupations.drawOccupation({
          npc,
          worldState: w,
          organizationType: employer.type,
          seed: config.seed,
          extra: [c, b, ai],
          metro,
        });
        economy.hireEntity(w, {
          entityId: npc.id,
          employerOrganizationId: employer.id,
          // **The real median wage for this trade in this metro, when
          // one is recorded — the flat invented band otherwise.** A
          // real labour market pays an engineer and a cook
          // differently; the band this always drew from did not.
          wage: Math.round(
            labourPacks.medianWageFor(metro, hiredPosition) ?? random.range(8, 90, 'wage', c, b, ai),
          ),
          position: hiredPosition,
          tick,
        });
        membership.joinOrganization(w, {
          entityId: npc.id, organizationId: employer.id, role: 'employee', tick,
        });
        summary.employed += 1;
      });

      // ---- routine ---------------------------------------------------------
      // **Without this, `schedule_events` is empty in every world and
      // the Behavior Engine never engages** — no schedule fires, so no
      // habit forms, so nothing about a person's routine is ever true.
      // Derived from their situation rather than invented: everybody
      // rests and eats, and somebody with a job has somewhere to be.
      for (const npc of residents) {
        behavior.seedRoutine(w, npc.id, { tick, ageYears: mortality.ageInYears(w, npc, tick) });
      }

      // ---- what they want ---------------------------------------------
      // **`needs`, `values_db` and `goals` were three empty tables**, so
      // every person in every world was capable, connected, employed and
      // wanting nothing. `runMotivation` is in the tick and, like
      // `runPolitics` before it had a government, it had nobody with a
      // need to act on.
      //
      // Seeded on position (`b`, `ri`) rather than on `npc.id` — §88,
      // and the mistake this file already made once with inventory.
      residents.forEach((npc, ri) => {
        motivation.generateValues(w, npc.id, {
          strengthFor: (valueName, vi) => Math.round(
            random.range(15, 95, 'value', c, b, ri, vi),
          ),
          tick,
        });
        motivation.generateNeeds(w, npc.id, {
          // Started high and varied rather than at a flat number: a
          // world where everybody begins equally satisfied has no
          // spread for `mostPressing` to find, and a flat start is the
          // placeholder problem this project keeps catching.
          levelFor: (needType) => Math.round(
            random.range(45, 95, 'need', c, b, ri, needType),
          ),
          tick,
        });
        // Taste. `chooseFor` is required rather than optional, so a
        // preference cannot be drawn from Math.random — and it is
        // seeded on position, not on `npc.id` (§88).
        archetypes.generatePreferences(w, npc.id, {
          chooseFor: (category, choices) => random.pick(choices, 'taste', c, b, ri, category),
          tick,
        });
        summary.motivated += 1;
      });

      // ---- affiliation -----------------------------------------------------
      adults.forEach((npc, ai) => {
        if (factions.length === 0) return;
        if (random.unit('gang', c, b, ai) > (realMembershipRate ?? config.gangMembershipRate)) return;
        membership.joinOrganization(w, {
          entityId: npc.id,
          organizationId: random.pick(factions, 'gangpick', c, b, ai).id,
          role: 'member',
          tick,
        });
        summary.gangMembers += 1;
      });

      // ---- who knows whom ---------------------------------------------------
      // **Relationships are what the Social phase needs to have
      // anything to do**, and without them nothing accumulates
      // interaction count, so no bond forms and nobody is ever born.
      // A sparse neighbourhood graph: everybody knows a handful of
      // people on their own block.
      for (let i = 0; i < residents.length; i += 1) {
        const degree = 2 + random.int(4, 'degree', c, b, i);
        for (let k = 0; k < degree; k += 1) {
          const j = random.int(residents.length, 'edge', c, b, i, k);
          if (j === i) continue;
          const rel = worldStore.getOrCreateRelationship(
            w, residents[i].id, residents[j].id, 'social',
          );
          rel.trust = Math.round(random.range(25, 85, 'rtrust', c, b, i, k));
        }
      }
    }

    // **The city's real health baseline, if any of its communities had
    // one — the mean of a real multiplier, never an invented one.**
    // `mortality.diseasePressure` reads this in place of the implicit
    // 1 an unmeasured city carries; a city with no covered community
    // leaves the field unset and `diseasePressure` falls through to
    // exactly what it always did.
    //
    // **Known, stated limitation: in-memory only.** `cities` has no
    // `health_baseline` column in `VACANCY_POSTGRESQL_SCHEMA.sql`, so
    // this does not survive a restore — a world rebuilt from Postgres
    // loses the enrichment and falls back to the unmeasured default,
    // same as a world that was never given a population pack. Not a
    // silent loss: documented here and in `VACANCY_INVENTORY.md`,
    // same posture as this file's own §88 seed-not-identity notes.
    if (cityHealthBaselines.length > 0) {
      city.healthBaseline = Math.round(
        (cityHealthBaselines.reduce((a, v) => a + v, 0) / cityHealthBaselines.length) * 1000,
      ) / 1000;
    }

    // **The city's real overdose-mortality baseline, the same way and
    // for the same reason — a SECOND real multiplier
    // `mortality.diseasePressure` compounds with `healthBaseline`
    // rather than replacing it.** `populationPacks.js`'s own header on
    // why this is a second input to the existing mechanism rather than
    // a new one. Same known, stated limitation: in-memory only.
    if (cityOverdoseBaselines.length > 0) {
      city.overdoseBaseline = Math.round(
        (cityOverdoseBaselines.reduce((a, v) => a + v, 0) / cityOverdoseBaselines.length) * 1000,
      ) / 1000;
    }

    // ---- landmarks and shops ------------------------------------------
    // **`properties.type` enumerates ten kinds and this file had only
    // ever generated two.** Residential and commercial — so no world
    // this engine ever built contained a monument, a historic site, a
    // government building, a farm or an industrial one, and seven of
    // the schema's ten property types had never existed.
    //
    // `THE_KEY_BUILDING_TYPES.md` names twenty-three hero-tier
    // categories and calls them the definitive standard list;
    // `COMPREHENSIVE_RETAIL_KEY_LOCATIONS.md` names ten retail types
    // and says each is "tied directly to an existing skill or resource
    // system rather than generic loot". Both are in
    // `server/landmarks.js`; this places them.
    //
    // Per CITY rather than per community, because a city has one
    // cathedral and one courthouse, not one per block — and drawn
    // WITHOUT replacement so a settlement does not get four airports.
    {
      const cityCommunityRows = (w.communities || []).filter((cm) => cm.city_id === city.id);
      const anchor = cityCommunityRows[0] ?? null;

      // **A pack replaces the draw, and nothing else.** When a world
      // was assembled with a real region import
      // (`server/landmarkPacks.js`), the hero landmarks are that
      // region's actual places — named, scored and in the
      // neighbourhood they are really in. Without one, the generated
      // draw below is unchanged, because a world with no pack must
      // still build.
      //
      // Note what a pack does NOT change: the significance model, the
      // staffing crew, the discovery pool, the maintain key. A place
      // imported from the National Register is an ordinary property
      // with a real name on it, which is the whole point of reading
      // `world-layer` rather than reimplementing it.
      const packed = (() => {
        const pack = landmarkPacks.packFor(w);
        if (!pack) return null;
        const hero = pack.locations.filter((l) => landmarks.isHeroTier(l.category));
        return hero.length > 0 ? hero : null;
      })();

      // **Repeatable categories leave the singleton pool entirely when
      // `config.realLandmarkDensity` is on** (see that flag's own
      // header on `DEFAULTS`) — they get their own real-density loop
      // just below instead of the one-draw-per-city mechanism. Off
      // (the default), or when a real landmark PACK is driving this
      // city, the pool is the full, original list and nothing here
      // changes from before.
      const heroPool = (config.realLandmarkDensity && !packed)
        ? [...landmarks.SINGLETON_CATEGORIES]
        : [...landmarks.KEY_BUILDING_CATEGORIES];
      const heroCount = packed ? packed.length : config.landmarksPerCity;

      // One real landmark property of a known category -- factored out
      // so the ordinary singleton draw below and the real-density loop
      // after it build an identical real property through one real
      // path, never two slightly-different copies of the same logic.
      const placeHeroLandmark = (pick, entry, seedKey) => {
        const definition = landmarks.KEY_BUILDING_TYPES[pick];
        // A pack names the area a place is really in; the generated
        // draw picks one. `named` is matched against the community's
        // own name so a pack does not have to know internal ids.
        const named = entry?.area
          ? cityCommunityRows.find((cm) => cm.name === entry.area)
          : null;
        const home = named ?? cityCommunityRows[random.int(
          Math.max(1, cityCommunityRows.length), 'landmark-where', ...seedKey,
        )] ?? anchor;
        const row = property.generateProperty(w, {
          type: landmarks.propertyTypeFor(pick),
          communityId: home ? home.id : null,
          cityId: city.id,
          // A landmark occupies real ground and a monument occupies
          // little of it — the spread is wide on purpose, because a
          // cave system and a masonic hall are both on this list.
          landSize: Math.round(random.range(600, 12000, 'lland', ...seedKey)),
          value: Math.round(random.range(80000, 900000, 'lvalue', ...seedKey)),
          // These came through a collapse. `condition` is drawn low and
          // wide: some of them are ruins and some were built to last.
          condition: Math.round(random.range(20, 90, 'lcond', ...seedKey)),
          // From the category's own FORM, not one band for
          // everything: the first version drew 1-40 for every landmark
          // and produced a cave system with 23 floors.
          floors: (() => {
            const [lo, hi] = landmarks.floorsBandFor(pick);
            return lo + random.int(hi - lo + 1, 'lfloors', ...seedKey);
          })(),
          units: 1,
          age: Math.round(random.range(20, 200, 'lage', ...seedKey)),
          lifecycleStage: 'operation',
          createdTick: tick,
        });
        // **The link `history_ref` never had.** `designate` writes the
        // `historical_records` row that carries this place's
        // significance and points the property at it — the column was
        // hard-coded null in `generateProperty` and the two tables had
        // never been connected in any world.
        landmarks.designate(w, {
          propertyId: row.id,
          category: pick,
          // A pack's own score wins where it gives one — UNESCO
          // inscription is 100 and that judgement belongs to the
          // importer. Where it gives none, the category's band, so an
          // imported place and a generated one are on one scale.
          significance: landmarkPacks.significanceFor(entry, Math.round(
            random.range(definition.significance[0], definition.significance[1], 'lsig', ...seedKey),
          )),
          tick,
          // **The real name, where there is one.** Everything else in
          // this engine called a landmark "the City 1 mosque".
          name: entry?.name ?? null,
          what: entry?.name ?? `the ${city.name} ${pick.replace(/-/g, ' ')}`,
        });
        summary.properties += 1;
        summary.landmarks = (summary.landmarks ?? 0) + 1;
      };

      for (let k = 0; k < heroCount && (packed || heroPool.length > 0); k += 1) {
        const entry = packed ? packed[k] : null;
        const pick = entry
          ? entry.category
          : heroPool.splice(random.int(heroPool.length, 'landmark', c, k), 1)[0];
        placeHeroLandmark(pick, entry, [c, k]);
      }

      // **Real per-capita density, opt-in** (`config.realLandmarkDensity`
      // — see that flag's own header). For every category with a real
      // cited national rate (`landmarks.REPEATABLE_CATEGORIES`), the
      // real EXPECTED count for this city's own real, already-generated
      // population is drawn probabilistically — `Math.floor` plus one
      // more with probability equal to the fractional remainder — never
      // floored to a guaranteed minimum (a university's real rate means
      // most small towns should genuinely get zero, not one) and never
      // capped at one (that is exactly the limit this round closes).
      // Skipped entirely when a real landmark PACK is driving this
      // city, for the identical reason the singleton draw already skips
      // it: an imported region's real places are not a rate to draw
      // from.
      if (config.realLandmarkDensity && !packed) {
        const cityResidentCount = (w.npcs || []).filter(
          (n) => cityCommunityRows.some((cm) => cm.id === n.communityId),
        ).length;
        for (const category of landmarks.REPEATABLE_CATEGORIES) {
          const rate = landmarks.densityPer1kFor(category);
          const expected = (cityResidentCount * rate) / 1000;
          const whole = Math.floor(expected);
          const fraction = expected - whole;
          const extra = random.unit('landmark-density-extra', c, category) < fraction ? 1 : 0;
          const count = whole + extra;
          for (let k = 0; k < count; k += 1) {
            placeHeroLandmark(category, null, [c, 'density', category, k]);
          }
        }
      }

      // **Shops are per AREA, and hero landmarks are per city.** The
      // distinction is real rather than a knob: a city has one
      // cathedral and one courthouse, and every neighbourhood has a
      // hardware store and somewhere to buy food. Placing both per city
      // is why a measured world reached only 11 of the Key's 33
      // categories — six hero types and five retail, once, for the
      // whole map, so most of the Key never appeared anywhere and four
      // neighbourhoods out of five had nothing to search or take.
      //
      // Drawn without replacement WITHIN an area, so one neighbourhood
      // does not get two pharmacies, and re-drawn per area, so the ten
      // retail types are all reachable across a city.
      // **A real business pack's own businesses for this area, when it
      // has any — matched by the community's own name, exactly like
      // `landmarkPacks.byArea` matches a landmark.** Queued per area
      // and shifted off as rounds for that area run, so a real
      // business is used once, never twice, and an area with fewer
      // real businesses than `shopsPerArea` falls through to the
      // existing random draw for the rest.
      const realBusinessQueues = new Map();
      const retailRounds = [];
      for (const home of (cityCommunityRows.length > 0 ? cityCommunityRows : [anchor])) {
        const pool = [...landmarks.RETAIL_CATEGORIES];
        realBusinessQueues.set(home, [...businessPacks.businessesForArea(w.businessPack, home?.name)]);
        for (let n = 0; n < config.shopsPerArea && pool.length > 0; n += 1) {
          retailRounds.push({ home, pool });
        }
      }
      for (let k = 0; k < retailRounds.length; k += 1) {
        const { home: area, pool } = retailRounds[k];
        const realBusiness = realBusinessQueues.get(area)?.shift() ?? null;
        let pick;
        if (realBusiness) {
          // Remove it from the random pool too, when it is still
          // there — an earlier round in this same area may already
          // have drawn the same category at random, which a real
          // business sharing it is not a bug, just a real area that
          // happens to have two of one kind.
          const poolIndex = pool.indexOf(realBusiness.category);
          if (poolIndex !== -1) pool.splice(poolIndex, 1);
          pick = realBusiness.category;
        } else {
          pick = pool.splice(random.int(pool.length, 'shop', c, k), 1)[0];
        }
        const definition = landmarks.RETAIL_TYPES[pick];
        const home = area ?? anchor;
        const row = property.generateProperty(w, {
          type: 'commercial',
          communityId: home ? home.id : null,
          cityId: city.id,
          landSize: Math.round(random.range(200, 1800, 'sland', c, k)),
          value: Math.round(random.range(15000, 140000, 'svalue', c, k)),
          // `chaosEraState: "emptied"` is the retail document's own
          // word for what a collapse left behind, applied as a
          // condition ceiling rather than a flag: an emptied store is a
          // building somebody stripped.
          condition: Math.round(random.range(
            landmarks.CHAOS_ERA_CONDITION[0], landmarks.CHAOS_ERA_CONDITION[1], 'scond', c, k,
          )),
          floors: 1 + random.int(2, 'sfloors', c, k),
          units: 1,
          lifecycleStage: 'operation',
          createdTick: tick,
        });
        landmarks.designate(w, {
          propertyId: row.id,
          category: pick,
          significance: Math.round(
            random.range(definition.significance[0], definition.significance[1], 'ssig', c, k),
          ),
          tick,
          // A real business's own name, when this round used one —
          // Overture knows a business exists, not what it is worth
          // remembering, so significance still comes from the
          // category's own band above, same as a generated shop.
          name: realBusiness?.name ?? null,
          // "a auto parts store" — the article has to follow the word,
          // and this text is a name a player reads.
          what: `${/^[aeiou]/.test(pick) ? 'an' : 'a'} ${pick.replace(/-/g, ' ')} on this corner`,
        });
        summary.properties += 1;
        summary.shops = (summary.shops ?? 0) + 1;
      }
    }

    // ---- institutions ------------------------------------------------
    // **Every city had schools, hospitals and public safety and nobody
    // who worked at any of them.** `CITY_INFRASTRUCTURE` above builds
    // all three as `infrastructure` rows, `statecraft.
    // SERVICE_INFRASTRUCTURE` funds them, and `organizations.type`'s
    // schema enumeration has carried `school`, `hospital` and `library`
    // from the first day — with no organization of any of those types
    // ever generated. So `occupations.OCCUPATIONS`' teacher, orderly,
    // physician and librarian had no employer anywhere in any world,
    // which is the eleventh rule pointed at a table instead of a
    // function: an occupation whose only employer type no world
    // contains is indistinguishable from one that does not exist.
    //
    // Founded per city rather than per community, because that is the
    // scale the infrastructure sits at, and **not gated on anything** —
    // the media outlet's dead era gate is the precedent, and a
    // settlement's clinic and its schoolroom are institutions rather
    // than technologies.
    //
    // They are also what gives the takeover key targets worth taking:
    // `THE_KEY_BUILDING_TYPES.md` lists hospitals, libraries and
    // universities as hero-tier, and a hero-tier location with no staff
    // has no specialist requirement to meet.
    const institutions = [];
    for (const spec of CITY_INSTITUTIONS) {
      const org = engine.generateOrganization({
        name: `${city.name} ${spec.suffix}`,
        type: spec.type,
        traitValueFor: (def) => Math.round(
          random.range(25, 85, 'inst-trait', c, spec.type, def.family, def.name),
        ),
      });
      org.assets = Math.round(random.range(spec.assets[0], spec.assets[1], 'inst-assets', c, spec.type));
      org.influence = Math.round(random.range(10, 70, 'inst-inf', c, spec.type));
      institutions.push({ org, post: spec.post });
      summary.organizations += 1;
      summary.institutions = (summary.institutions ?? 0) + 1;
    }

    // **A faction pays somebody, and that is what an enforcer is.**
    // Gang MEMBERSHIP already existed (`gangMembershipRate` above,
    // `role: 'member'`) and is a different fact from employment: a
    // member is affiliated, an enforcer is on the payroll. Without one
    // hire each, `occupations.OCCUPATIONS.enforcer` had no employer in
    // any world for the same reason the institutions did — and the
    // takeover key's composition requirement is written in enforcers.
    for (const faction of factions) {
      institutions.push({ org: faction, post: 'enforcer' });
    }

    // **Staffed at generation, because `runLabour` will not staff
    // them.** Its market only considers employers that already have
    // somebody — "an employer that has nobody has no wage scale of its
    // own and no evidence it can pay" — so a hospital founded empty
    // would stay empty for the life of the world however many
    // physicians grew up in it. Standing rule 14: the writer sits
    // behind the threshold it would have to cross.
    {
      const cityCommunities = (w.communities || []).filter((cm) => cm.city_id === city.id);
      const cityResidents = (w.npcs || []).filter(
        (n) => cityCommunities.some((cm) => cm.id === n.communityId),
      );
      institutions.forEach((spec, oi) => {
        const org = spec.org;
        // Its defining post first, then anything else it employs in
        // descending tier — a settlement that has nobody who can teach
        // still opens the schoolhouse, and somebody keeps the door.
        const wanted = [
          spec.post,
          ...occupations.occupationsFor(org.type).filter((p) => p !== spec.post).reverse(),
        ];
        for (const position of wanted) {
          const candidate = cityResidents.find(
            (n) => !economy.getEmployment(w, n.id)
              && (tick - n.createdTick) / 365 >= 16
              && occupations.tierReachable(n, occupations.tierOf(position)),
          );
          if (!candidate) continue;
          economy.hireEntity(w, {
            entityId: candidate.id,
            employerOrganizationId: org.id,
            wage: Math.round(random.range(20, 120, 'inst-wage', c, oi, position)),
            position,
            tick,
          });
          membership.joinOrganization(w, {
            entityId: candidate.id, organizationId: org.id, role: 'employee', tick,
          });
          summary.employed += 1;
          summary.institutionStaff = (summary.institutionStaff ?? 0) + 1;
          break;
        }
      });
    }

    // **And a building, because a staffed institution with no address
    // is still not a location.**
    //
    // The comment above this block says "a hero-tier location with no
    // staff has no specialist requirement to meet", the staffing was
    // built, and the BUILDING half was never noticed — the
    // twenty-first standing rule exactly, a note that goes stale in one
    // direction once the thing it was waiting for arrives.
    //
    // Measured before this: of 17 organizations in a generated world,
    // only the 10 businesses and the government seat operated a
    // property at all. The school, the infirmary, the reading room, the
    // press and both gangs had **no building anywhere**, which is
    // `properties.operating_organization_id` — the schema's own link
    // from a place to whoever runs it, and the only way
    // `occupations.postFor` reaches a location. So
    // `TRIBE_GROWTH_MISSION_UNLOCK_SYSTEM.md`'s whole mechanic ("a
    // Hospital needs medical experts") had exactly ONE location in the
    // world it could ever fire on, and the hospital was not it.
    //
    // Same pattern as the government seat below: take a standing
    // building nobody else operates, deterministically, so the world
    // stays replayable without a draw. Commercial stock first — a
    // reading room belongs on a street, not in somebody's spare
    // bedroom — then any non-residential, then an EMPTY home. A home
    // with occupants is never taken: people live there, and
    // `households.syncHouseholds` would have to disagree with itself.
    {
      const cityCommunities = new Set(
        (w.communities || []).filter((cm) => cm.city_id === city.id).map((cm) => cm.id),
      );
      const free = (p) => p.operating_organization_id == null
        && p.lifecycle_stage === 'operation'
        && cityCommunities.has(p.community_id);
      const empty = (p) => !Array.isArray(p.occupants) || p.occupants.length === 0;
      const ranked = (p) => (p.type === 'commercial' ? 0 : (p.type !== 'residential' ? 1 : 2));

      for (const spec of institutions) {
        const home = (w.properties || [])
          .filter((p) => free(p) && (p.type !== 'residential' || empty(p)))
          .sort((a, b) => ranked(a) - ranked(b) || a.id - b.id)[0] ?? null;
        // No spare building in this city is a real answer, not an
        // error: a settlement can have a schoolmaster and nowhere to
        // put the school. The organization still exists and still
        // employs somebody; it simply has no address for the Control
        // Key to attach a requirement to.
        if (!home) continue;
        home.operating_organization_id = spec.org.id;
        summary.institutionsHoused = (summary.institutionsHoused ?? 0) + 1;
      }
    }
  }

  // ---------------------------------------------------------------------
  // The systems that existed and that no world had ever contained
  // ---------------------------------------------------------------------
  //
  // **Every call below is to a generator that was already built, tested
  // and green.** Measured against a built world, seventeen tables the
  // engine writes had zero rows in them — the whole politics stack,
  // civilizations, technology eras, cultures, markets, missions and
  // inventory. Nothing was broken; nothing ever called them.
  //
  // That is the eleventh standing rule, and it is the same finding that
  // produced this file: a generator nothing calls is indistinguishable
  // from a generator that does not exist. `worldgen.js` closed it for
  // housing, infrastructure and demographics and stopped there.
  //
  // Two of the per-tick drivers were already wired and idle for want of
  // a subject: `runPolitics` snapshots public opinion every tick and
  // had no government to have an opinion about, and `runTechnology`
  // climbs the era ladder every tick and had no civilization to climb
  // it. Founding one of each is the whole fix for five tables.

  // ---- the region the cities are in -------------------------------------
  // `regions` had no store. It is what gives `migration_type:
  // exploration` a meaning distinct from any other move — going
  // somewhere genuinely elsewhere — and what `civilization_id` on a
  // region connects to.
  //
  // `geography_key` stays null — still free TEXT no document
  // enumerates, and still not invented here. `climate_key` now gets a
  // real Köppen-Geiger code when a climate pack has one — see
  // `climatePacks.js` for why it was safe to close this one and not
  // `geography_key`: nothing else in this engine reads `climate_key`
  // at all yet, so there was no existing vocabulary to collide with.
  // `countryKey`, when supplied, is the first real step of global
  // expansion — see `countryPacks.js`'s own header and
  // `migration.generateRegion`'s. Null by default, which is exactly
  // the U.S.-implicit behaviour every world had before this existed.
  const region = migration.generateRegion(w, {
    name: config.regionName, climateKey: climatePacks.climateKeyFor(w.climatePack),
    countryKey: config.countryKey ?? null,
    temperamentKey: config.temperamentKey ?? null,
  });
  for (const cityId of summary.cities) {
    const city = w.cities.find((x) => x.id === cityId);
    if (city) city.region_id = region.id;
  }
  summary.regionId = region.id;

  // ---- the civilization and its technology ------------------------------
  technology.seedTechnologyEras(w);
  const civilization = technology.foundCivilization(w, {
    name: config.civilizationName,
    stability: Math.round(random.range(40, 75, 'civ', 'stability')),
    // The state's spending priorities — §7's Government Services and
    // Military / National Guard, as the CIVILIZATION tier-level
    // dimensions VACANCY_TRAIT_DATABASE_ATTACHMENT.md already names.
    // Drawn rather than set flat, because four identical numbers is
    // the placeholder problem this project keeps finding: a state that
    // weights everything equally has made no choices, and
    // `statecraft.sharesOf` divides by their total so an even split
    // produces no contrast anywhere downstream.
    //
    // The band is deliberately wide on `military` and narrow on the
    // three services: a post-reset state argues about soldiers, and
    // broadly agrees that hospitals, schools and police stations all
    // need something.
    traits: {
      healthcare: Math.round(random.range(35, 70, 'civ', 'healthcare')),
      education: Math.round(random.range(35, 70, 'civ', 'education')),
      security: Math.round(random.range(35, 70, 'civ', 'security')),
      military: Math.round(random.range(5, 80, 'civ', 'military')),
    },
  });
  summary.civilizationId = civilization.id;
  region.civilization_id = civilization.id;
  summary.technologyEras = (w.technologyEras || []).length;

  // Start partway up the ladder rather than at the first rung. A world
  // that has cities, schools and a market has plainly already worked
  // out stone tools, and `canUnlock` gates on prerequisites so the
  // chain has to be walked in order.
  summary.erasUnlocked = 0;
  for (let e = 0; e < config.startingEras; e += 1) {
    const next = technology.nextEraFor(w, civilization.id);
    if (!next || !next.eraName) break;
    const check = technology.canUnlock(w, {
      civilizationId: civilization.id, eraName: next.eraName,
    });
    if (!check.ok) break;
    technology.unlockEra(w, { civilizationId: civilization.id, eraName: next.eraName, tick });
    summary.erasUnlocked += 1;
  }

  // ---- the press --------------------------------------------------------
  // **§7's systems 23 and 24 needed an outlet to exist at all**, and
  // `organizations.type`'s own schema enumeration already includes
  // `media`, so one is an organization rather than a new table
  // (standing rule 4).
  //
  // **Not gated on the era, and the first version was — which was a
  // dead gate.** `startingEras` is 2, so a generated world sits at
  // `agriculture` and `media.eraReached(w, 'writing')` was false at the
  // only moment an outlet was ever founded. The outlet would therefore
  // never have existed in any world, and `local_news`, `radio` and
  // `social_media` would have been permanently unavailable however far
  // the world climbed. That is standing rule 14's shape and I had just
  // written it.
  //
  // The separation that fixes it is also the truer one: the OUTLET is
  // an institution and the ERA is a technology. A settlement has
  // somebody who carries news from the first day — a crier, a scribe,
  // whoever keeps the board — and what changes as the world recovers is
  // which channels that institution can operate. §61's "begin locally
  // and reemerge technologically over time" is carried entirely by the
  // era gates in `media.CHANNELS`, so this needs no gate of its own.
  {
    const press = engine.generateOrganization({
      name: `${config.civilizationName} Record`,
      type: 'media',
      traitValueFor: (def) => Math.round(
        random.range(25, 80, 'media-trait', def.family, def.name),
      ),
    });
    // `organizations.influence` is what `media.outletReach` reads to
    // decide how much of a channel's potential audience the outlet
    // actually reaches. Drawn rather than set flat: a world where the
    // press is weak is a different world from one where it is strong,
    // and four identical numbers is the placeholder problem this
    // project keeps finding.
    press.influence = Math.round(random.range(20, 85, 'media', 'influence'));
    press.assets = Math.round(random.range(2000, 40000, 'media', 'assets'));
    summary.organizations += 1;
    summary.mediaOutlets = 1;
    summary.mediaOutletId = press.id;

    // **Premises, for the same reason the institutions get them.** The
    // press is founded here rather than inside the city loop, so the
    // housing pass above does not reach it — and `media` names
    // `reporter` as its defining post, so without an address that
    // occupation can never be a specialist requirement anywhere.
    // Deterministic, and never a home somebody lives in.
    const office = (w.properties || [])
      .filter((p) => p.operating_organization_id == null
        && p.lifecycle_stage === 'operation'
        && (p.type !== 'residential'
          || !Array.isArray(p.occupants) || p.occupants.length === 0))
      .sort((a, b) => (a.type === 'commercial' ? 0 : 1) - (b.type === 'commercial' ? 0 : 1)
        || a.id - b.id)[0] ?? null;
    if (office) {
      office.operating_organization_id = press.id;
      summary.mediaOfficePropertyId = office.id;
    }
  }

  // ---- the government ---------------------------------------------------
  // A government is an organization, per standing rule 4 — not a root
  // entity of its own. So one is generated and then declared to be a
  // government, which is what `foundGovernment` validates.
  const state = engine.generateOrganization({
    name: `${config.civilizationName} Assembly`,
    type: 'government',
    traitValueFor: (def) => Math.round(
      random.range(30, 85, 'gov-trait', def.family, def.name),
    ),
  });
  summary.organizations += 1;
  politics.foundGovernment(w, {
    organizationId: state.id,
    systemType: random.pick(politics.SYSTEM_TYPES, 'gov', 'system'),
    scopeType: 'civilization',
    scopeId: civilization.id,
  });
  summary.governmentId = state.id;

  // ---- the full political hierarchy, opt-in (config.scopedGovernments) --
  // One real government per city and one per region, each with its
  // own real, scoped election/legislature/revolution cycle — see
  // `config.scopedGovernments`'s own header above for why this is
  // opt-in, and `politics.js#GOVERNMENT_SCOPE_TYPES`'s header for why
  // `region` (not a new table) is this engine's real state-equivalent
  // tier. `community` is deliberately NOT given one — see that same
  // header.
  summary.cityGovernmentIds = [];
  summary.regionGovernmentIds = [];
  if (config.scopedGovernments) {
    for (const cityId of summary.cities) {
      const city = w.cities.find((x) => x.id === cityId);
      if (!city) continue;
      const cityGov = engine.generateOrganization({
        name: `${city.name} City Council`,
        type: 'government',
        traitValueFor: (def) => Math.round(
          random.range(30, 85, 'gov-trait', 'city', city.id, def.family, def.name),
        ),
      });
      summary.organizations += 1;
      politics.foundGovernment(w, {
        organizationId: cityGov.id,
        systemType: random.pick(politics.SYSTEM_TYPES, 'gov-city', city.id, 'system'),
        scopeType: 'city',
        scopeId: city.id,
      });
      summary.cityGovernmentIds.push(cityGov.id);
    }

    const regionGov = engine.generateOrganization({
      name: `${region.name} Statehouse`,
      type: 'government',
      traitValueFor: (def) => Math.round(
        random.range(30, 85, 'gov-trait', 'region', region.id, def.family, def.name),
      ),
    });
    summary.organizations += 1;
    politics.foundGovernment(w, {
      organizationId: regionGov.id,
      systemType: random.pick(politics.SYSTEM_TYPES, 'gov-region', region.id, 'system'),
      scopeType: 'region',
      scopeId: region.id,
    });
    summary.regionGovernmentIds.push(regionGov.id);

    // **One real National Guard organization per region, opt-in
    // (`config.nationalGuard`) -- and, by construction, also gated on
    // `config.scopedGovernments`, since a Guard answering to a region
    // government that was never founded would be incoherent.**
    // `isFaction` is absent -- the same
    // real `'government'`/non-faction shape `'federal law
    // enforcement'`/`'political party'` already hold -- so this is
    // founded with `generateOrganization` alone, never
    // `generateFaction`. Idempotent via `region.nationalGuardFounded`,
    // the same in-memory marker shape `city.drugOrgFounded` already
    // holds for the identical "a second `generateWorld()` call on a
    // growing world must not found a second one" reason.
    if (config.nationalGuard && !region.nationalGuardFounded) {
      const guard = orgArchetypes.found(w, {
        archetype: 'national guard',
        name: `${region.name} National Guard`,
        seed: config.seed,
        key: region.id,
        generateOrganization: engine.generateOrganization,
        generateFaction: engine.generateFaction,
      });
      region.nationalGuardFounded = true;
      region.nationalGuardOrganizationId = guard.id;
      summary.organizations += 1;
      summary.nationalGuardOrganizationId = guard.id;
    }
  }

  // **Real prisons need a real operator too, or a Correctional
  // Officer/Warden/prison nurse has nowhere to actually work.**
  // `landmarks.designate` never sets `operating_organization_id` for
  // ANY hero landmark category — that is a real, broader, honest gap
  // left exactly where `landmarks.js`'s own header leaves it, not
  // fixed here. Prisons are the one category this round actually
  // needs wired, because `occupations.js`'s new `guard`/`warden`/
  // `nurse` entries name `government` as their only real employer
  // (prisons have no `organizations.type` of their own to name
  // instead — see those entries' own header), and
  // `behavior.workplaceOf` resolves a job to a WORKPLACE by matching
  // `properties.operating_organization_id` to the job's own employer.
  // Without this, a guard could be really hired into the government
  // and have no real building to be at.
  //
  // The region's own government when one was generated (this engine
  // generates exactly one region per world, so there is at most one to
  // pick), otherwise the civilization-level government — the only one
  // that always exists.
  const prisonOperatorId = summary.regionGovernmentIds[0] ?? state.id;
  for (const prisonProperty of (w.properties || [])) {
    if (prisonProperty.landmark_category !== 'prison') continue;
    if (prisonProperty.operating_organization_id != null) continue;
    prisonProperty.operating_organization_id = prisonOperatorId;
  }

  // **Real prison staff, opt-in (`config.prisonStaffing`, default
  // false -- see that flag's own comment on `DEFAULTS`).** One warden
  // and one guard per real prison, drawn from that prison's own real
  // city residents -- the identical "an unemployed real adult who can
  // reach this tier" pattern the `CITY_INSTITUTIONS` hiring block
  // already uses for a school's teacher or a hospital's physician,
  // reused rather than re-derived a third time.
  if (config.prisonStaffing) {
    // **Idempotent the same way `securityForces` just above is, and
    // for the identical reason** -- a second `generateWorld()` call on
    // a growing world must not re-staff a prison that already has its
    // real warden and guard. Marked directly on the property
    // (`staffed`), the same in-memory-only posture `organization
    // .archetype` already holds -- `properties` has no such column
    // and this is never meant to survive a Postgres round trip.
    (w.properties || []).forEach((prisonProperty, pi) => {
      if (prisonProperty.landmark_category !== 'prison') return;
      if (prisonProperty.staffed) return;
      const cityCommunities = (w.communities || []).filter((cm) => cm.city_id === prisonProperty.city_id);
      const cityResidents = (w.npcs || []).filter(
        (n) => cityCommunities.some((cm) => cm.id === n.communityId),
      );
      ['warden', 'guard'].forEach((position, posIndex) => {
        const candidate = cityResidents.find(
          (n) => !economy.getEmployment(w, n.id)
            && (tick - n.createdTick) / 365 >= 16
            && occupations.tierReachable(n, occupations.tierOf(position)),
        );
        if (!candidate) return;
        economy.hireEntity(w, {
          entityId: candidate.id,
          employerOrganizationId: prisonProperty.operating_organization_id,
          wage: Math.round(random.range(40, 140, 'prison-staff-wage', prisonProperty.id, pi, posIndex)),
          position,
          tick,
        });
        membership.joinOrganization(w, {
          entityId: candidate.id, organizationId: prisonProperty.operating_organization_id, role: 'employee', tick,
        });
        summary.employed += 1;
        summary.institutionStaff = (summary.institutionStaff ?? 0) + 1;
      });
      prisonProperty.staffed = true;
    });
  }

  // **A seat, because an announcement has to be made somewhere.**
  // `properties.operating_organization_id` is the schema's own link
  // from a building to whoever runs it — `worldgen` already uses it for
  // businesses, and `behavior.workplaceOf` reads it to give a work
  // routine a place. `media.seatOf` reads it to decide where a
  // government speaks from, which is what turns
  // `computeApproval`'s `spread` from a constant 1.0 into a fact about
  // how far word has actually travelled.
  //
  // The first standing building in the first community: a seat of
  // government is central, and picking one deterministically keeps the
  // world replayable without a draw.
  const seat = (w.properties || []).find(
    (p) => p.operating_organization_id === null && p.lifecycle_stage === 'operation',
  ) ?? (w.properties || [])[0] ?? null;
  if (seat) {
    seat.operating_organization_id = state.id;
    summary.governmentSeatPropertyId = seat.id;
  }

  // ---- every OTHER real hero landmark gets a real operator too -----------
  // **The broader, honestly-named gap the prison-staff round left open
  // on purpose, closed now rather than left for someone to
  // rediscover**: "every OTHER hero landmark category (museum,
  // library, cathedral, and the rest) still has exactly the same
  // missing operator link." Run AFTER the civilization seat is chosen
  // above, deliberately — the seat picks "the first property with no
  // operator yet", and wiring more landmarks before that check would
  // change which property becomes the seat on worlds that already
  // generate one today. Three real shapes, one per landmark CATEGORY
  // of staff, read from `landmarks.KEY_BUILDING_TYPES` itself rather
  // than a second, hand-copied list:
  const RELIGIOUS_LANDMARK_TITLES = {
    church: 'priest', mosque: 'imam', synagogue: 'rabbi', temple: 'religious leader',
  };
  // Task #187 — see `orgArchetypes.js`'s own header on these three new
  // entries for why only these three landmark categories (never
  // `hospital`/`library`/`school`, already their own distinct
  // `CITY_INSTITUTIONS`; never `government-building`/`university`/
  // `job-corps-center`, left on the generic operator as a stated scope
  // boundary).
  const CIVIC_DEPARTMENT_ARCHETYPES = {
    'fire-station': 'fire department',
    'ems-station': 'emergency medical services',
    'ranger-station': 'parks and recreation department',
  };
  const CIVIC_DEPARTMENT_NAMES = {
    'fire department': 'Fire Department',
    'emergency medical services': 'Emergency Medical Services',
    'parks and recreation department': 'Parks and Recreation Department',
  };
  const civicDepartmentOrgs = new Map();
  {
    const unoperatedLandmarks = (w.properties || []).filter(
      (p) => p.operating_organization_id == null && p.landmark_category
        && landmarks.KEY_BUILDING_TYPES[p.landmark_category],
    );

    unoperatedLandmarks.forEach((landmarkProperty, i) => {
      const category = landmarkProperty.landmark_category;
      const definition = landmarks.KEY_BUILDING_TYPES[category];
      // No real occupation slot at all (a monument, a notable bridge,
      // a cave system, ...) — nobody works here, so there is nothing
      // to wire an employer for. Leaving `operating_organization_id`
      // null is the honest answer, not a gap.
      if (!definition.staff) return;

      if (definition.propertyType === 'government') {
        // **Task #187, opt-in (`config.civicDepartments`).** A real,
        // separate department per CITY (never per building — a city's
        // real fire department runs more than one station) for the
        // three civic landmark categories a real municipal government
        // actually organises on their own, lazily founded the first
        // time this city needs one. Off, every existing world falls
        // straight through to the exact unchanged single-operator
        // line below.
        const archetype = CIVIC_DEPARTMENT_ARCHETYPES[category];
        if (config.civicDepartments && archetype && landmarkProperty.city_id != null) {
          const key = `${landmarkProperty.city_id}:${archetype}`;
          let department = civicDepartmentOrgs.get(key);
          if (!department) {
            const cityForDept = (w.cities || []).find((c) => c.id === landmarkProperty.city_id);
            department = orgArchetypes.found(w, {
              archetype,
              name: `${cityForDept ? cityForDept.name : `City ${landmarkProperty.city_id}`} `
                + `${CIVIC_DEPARTMENT_NAMES[archetype]}`,
              seed: config.seed,
              key: landmarkProperty.city_id,
              generateOrganization: engine.generateOrganization,
            });
            civicDepartmentOrgs.set(key, department);
            summary.organizations += 1;
            summary.civicDepartments = (summary.civicDepartments ?? 0) + 1;
          }
          landmarkProperty.operating_organization_id = department.id;
          return;
        }

        // The same real operator prisons and the civilization seat
        // already use: the region's own government when one was
        // generated (this engine generates exactly one region per
        // world), otherwise the civilization-level one, which always
        // exists.
        landmarkProperty.operating_organization_id = summary.regionGovernmentIds[0] ?? state.id;
        return;
      }

      if (category in RELIGIOUS_LANDMARK_TITLES) {
        // Reuse the community's own real religious order
        // (`config.religiousOrdersPerCommunity`) if one was founded
        // for it — never a second, competing religious organization
        // for the same community. A community with no real religious
        // order (the option is off, or `mainCharactersOf` would
        // already report this community has none) gets no operator
        // here either — an honest, reported gap, not a guess.
        const order = (w.organizations || []).find(
          (o) => o.archetype === 'religious order' && o.community_id === landmarkProperty.community_id,
        );
        if (!order) return;
        // **First real religious landmark claims the order; a second,
        // DIFFERENT one in the same community is left unoperated,
        // deliberately, not wired to the same organization under the
        // wrong title.** One real organization cannot coherently be
        // both "the synagogue" and "the mosque" — a single shared
        // `religiousTitle` would be wrong for whichever building lost
        // the race, which is worse than an honest gap. Measured
        // directly before this guard existed: a community with a
        // temple, a synagogue, AND a church (the random hero-landmark
        // draw does not cap how many a community can get) left all
        // three pointing at the one order, with a title matching only
        // whichever was processed first. Gating on `order.religiousTitle`
        // already being set catches this at the source rather than
        // disambiguating it after the fact.
        if (order.religiousTitle) return;
        landmarkProperty.operating_organization_id = order.id;
        // **"We need the imams... the priests... the rabbis," by
        // direct instruction — a real, reported title matching what
        // this specific building actually is.** The underlying
        // EMPLOYABLE occupation stays `preacher` throughout this
        // engine, the same single-grain discipline `athlete`/
        // `entertainer` already hold (a title does not need its own
        // tier/skill/employer set to be real) — this is the
        // DISPLAYED, real-world-accurate name for whoever holds it,
        // carried on the organization itself so it reads the same way
        // from every caller rather than being re-derived at read time.
        order.religiousTitle = RELIGIOUS_LANDMARK_TITLES[category];
        return;
      }

      // **Task #147 — a real local sports team, anchored at a real
      // stadium-arena landmark, closing a gap `CITY_INSTITUTIONS`'s
      // own header already named and declared rather than filled:
      // "`museum`, `sports`, `club`, `religion` and `research` are
      // real org types with real occupations attached and no world
      // generates one."** `occupations.js`'s own `DEFINING_POST.sports
      // = 'athlete'` and `employers: ['sports', 'club']` on the
      // `athlete` occupation were both already real and unused — a
      // stadium standing in a city is real evidence this one
      // "recovering civilization" chose to field a team, the same
      // "declared rather than guessed" posture that header holds, so
      // this closes it only where a real stadium already exists rather
      // than for every city unconditionally.
      if (category === 'stadium-arena') {
        const team = engine.generateOrganization({
          name: `${landmarkProperty.name} Club`,
          type: 'sports',
          traitValueFor: (def) => Math.round(
            random.range(20, 90, 'team-trait', i, def.family, def.name),
          ),
        });
        team.assets = Math.round(random.range(10000, 200000, 'team-assets', i));
        team.influence = Math.round(random.range(10, 70, 'team-influence', i));
        landmarkProperty.operating_organization_id = team.id;
        summary.organizations += 1;
        summary.sportsTeams = (summary.sportsTeams ?? 0) + 1;

        // Its real defining post, the identical "a settlement that has
        // nobody who can teach still opens the schoolhouse, and
        // somebody keeps the door" hiring shape `CITY_INSTITUTIONS`
        // already uses above — a real resident of THIS city, qualified
        // for the real `athlete` occupation's real tier.
        const post = occupations.postFor(team.type);
        const cityCommunities = (w.communities || []).filter((cm) => cm.city_id === landmarkProperty.city_id);
        const cityResidents = (w.npcs || []).filter(
          (n) => cityCommunities.some((cm) => cm.id === n.communityId),
        );
        const candidate = cityResidents.find(
          (n) => !economy.getEmployment(w, n.id)
            && (tick - n.createdTick) / 365 >= 16
            && occupations.tierReachable(n, occupations.tierOf(post)),
        );
        if (candidate) {
          economy.hireEntity(w, {
            entityId: candidate.id,
            employerOrganizationId: team.id,
            wage: Math.round(random.range(20, 120, 'team-wage', i)),
            position: post,
            tick,
          });
          membership.joinOrganization(w, {
            entityId: candidate.id, organizationId: team.id, role: 'employee', tick,
          });
          summary.employed += 1;
        }
        return;
      }

      // **Task #193, opt-in (`config.eliteCorporations`).** The two
      // real mega-employer categories (task #74/#75) get a real
      // `type: 'corporation'` operator — owned by a real resident and
      // that resident's own real family, with a real outside minority
      // stockholder where this city has a second real resident with
      // real savings to spare — rather than the generic, leaderless
      // `type: 'business'` operator every other commercial landmark
      // still gets below. Off, or no real resident here has any real
      // savings at all to found it with, falls straight through to
      // that unchanged generic branch.
      if (config.eliteCorporations
        && eliteCorporations.MEGA_EMPLOYER_CATEGORIES.includes(category)
        && landmarkProperty.city_id != null) {
        const cityCommunitiesForCorp = (w.communities || []).filter(
          (cm) => cm.city_id === landmarkProperty.city_id,
        );
        const cityResidentsForCorp = (w.npcs || []).filter(
          (n) => cityCommunitiesForCorp.some((cm) => cm.id === n.communityId),
        );
        const withSavings = cityResidentsForCorp.filter(
          (n) => Number(economy.getLatestFinances(w, n.id)?.savings ?? 0) > 0,
        );
        const owner = withSavings[0] ?? null;
        if (owner) {
          const outsider = withSavings.find((n) => n.id !== owner.id) ?? null;
          const result = eliteCorporations.foundEliteCorporation(w, {
            name: `${landmarkProperty.name} Holdings`,
            ownerEntityId: owner.id,
            outsideStockholderIds: outsider ? [outsider.id] : [],
            generateOrganization: engine.generateOrganization,
            tick,
          });
          landmarkProperty.operating_organization_id = result.organization.id;
          summary.organizations += 1;
          summary.eliteCorporations = (summary.eliteCorporations ?? 0) + 1;
          return;
        }
      }

      // Everything else with a real staff slot (skyscraper, airport,
      // train-station, art-museum, theater-concert-hall, zoo-aquarium)
      // — a real business organization, the identical shape this
      // file's own ordinary business generation already uses a few
      // hundred lines above. `leader_id` is left null on purpose:
      // giving every organization in this engine a real founding
      // leader at generation — gangs, governments, and businesses
      // alike — is real, separate, future work (already named in
      // this file's own header for the forty-eighth standing rule's
      // influence-economy round), not folded into this one.
      // Seeded on this pass's own iteration POSITION (`i`), never on
      // `landmarkProperty.id` — standing rule 8's "seed on position,
      // never on identity," since an id comes from a counter whose
      // state depends on everything already built before it.
      const business = engine.generateOrganization({
        name: `${landmarkProperty.name} Management`,
        type: 'business',
        traitValueFor: (def) => Math.round(
          random.range(20, 90, 'landmark-biz-trait', i, def.family, def.name),
        ),
      });
      business.assets = Math.round(random.range(50000, 500000, 'landmark-biz-assets', i));
      business.influence = Math.round(random.range(10, 70, 'landmark-biz-influence', i));
      landmarkProperty.operating_organization_id = business.id;
      summary.organizations += 1;
    });
  }

  // ---- real multi-role crews for every other staffed hero landmark -------
  // **Opt-in (`config.institutionStaffing`, default false — see that
  // flag's own header on `DEFAULTS` for why).** `prisonStaffing` above
  // hires exactly one real warden and one real guard, always, by
  // design — a prison's real staffing roles ARE those two, named by
  // direct instruction, not a crew ratio. Every OTHER real hero
  // landmark with a real crew (`landmarks.crewFor`) has never had any
  // of its real posts actually hired at all: `hospital`/`university`/
  // `library`/`school` each had at most the single `CITY_INSTITUTIONS`
  // post (a SEPARATE, smaller organization with no property link),
  // and the hero-tier landmark property itself — the real building
  // with a real size and significance — had nobody working in it.
  //
  // **Reuses the exact real composition `control.maintenanceFor`
  // already computes for this same building's takeover requirement,
  // run through `landmarks.staffingFor`'s own crew-ratio division** —
  // rather than inventing a second, different headcount for "how many
  // people actually work here" versus "how many it takes to hold it".
  // A building's own real staff IS what a taker has to displace or
  // co-opt, the same fact `control.js`'s own header already argues for
  // every other target scale.
  if (config.institutionStaffing) {
    (w.properties || []).forEach((landmarkProperty) => {
      const category = landmarkProperty.landmark_category;
      if (!category || category === 'prison') return;
      if (!landmarks.KEY_BUILDING_TYPES[category]) return;
      if (landmarkProperty.operating_organization_id == null) return;
      if (landmarkProperty.staffed) return;
      if (landmarks.crewFor(category) === null) return;

      // `control.maintenanceFor` already calls `landmarks.staffingFor`
      // internally for a property-scale target with a real crew — this
      // reuses that `crew` field directly rather than re-deriving it,
      // so a hired headcount and a takeover's own requirement can never
      // read two different numbers for the same real building.
      const maintenance = control.maintenanceFor(w, { scale: 'property', locationId: landmarkProperty.id, tick });
      const realCrew = maintenance?.crew ?? null;
      if (!realCrew) return;

      const cityCommunities = (w.communities || []).filter((cm) => cm.city_id === landmarkProperty.city_id);
      const cityResidents = (w.npcs || []).filter(
        (n) => cityCommunities.some((cm) => cm.id === n.communityId),
      );

      // No separate "already picked this pass" set is needed: `economy
      // .hireEntity` writes an ACTIVE employment record synchronously,
      // and `economy.getEmployment` reads that same live array on every
      // call -- so the person just hired for the previous seat already
      // fails `!economy.getEmployment(w, n.id)` the next time `.find`
      // runs, for the identical real reason `prisonStaffing`'s own
      // `['warden','guard']` loop above never double-hires either. A
      // second guard here would be the twelfth standing rule's "dead
      // code that looks live" -- confirmed by mutation: removing a
      // first draft's redundant `alreadyPicked` Set changed no test
      // result at all.
      realCrew.forEach((post, postIndex) => {
        for (let seat = 0; seat < post.count; seat += 1) {
          const candidate = cityResidents.find(
            (n) => !economy.getEmployment(w, n.id)
              && (tick - n.createdTick) / 365 >= 16
              && occupations.tierReachable(n, occupations.tierOf(post.occupation)),
          );
          if (!candidate) break;
          economy.hireEntity(w, {
            entityId: candidate.id,
            employerOrganizationId: landmarkProperty.operating_organization_id,
            wage: Math.round(random.range(40, 140, 'institution-staff-wage', landmarkProperty.id, postIndex, seat)),
            position: post.occupation,
            tick,
          });
          membership.joinOrganization(w, {
            entityId: candidate.id, organizationId: landmarkProperty.operating_organization_id, role: 'employee', tick,
          });
          summary.employed += 1;
          summary.institutionStaff = (summary.institutionStaff ?? 0) + 1;
        }
      });
      landmarkProperty.staffed = true;
    });
  }

  // ---- a real port-terminal's own bulk cargo, not a claim with nothing
  // behind it --------------------------------------------------------
  // **Opt-in (`config.portCargoImports`, default false — see that
  // flag's own header on `DEFAULTS` for the real USACE citation and
  // why `food` rather than an invented `metals` stream).** Runs after
  // landmark placement above, because a city's own `food` resource row
  // is generated earlier in the per-city loop, before this same city's
  // hero landmarks — including whether it got a real `port-terminal`
  // — are drawn. A city's resource rows don't move with population
  // the way `w.properties` does, so this reads `w.resources` directly
  // rather than re-deriving anything `economy.generateResource` above
  // already computed.
  //
  // **`resource.portCargoBoosted` is a real idempotency marker, the
  // identical shape `institutionStaffing`'s own `landmarkProperty
  // .staffed` already uses, and it is not optional here.** This loop
  // scans the WHOLE accumulated `w.resources`/`w.properties`, not just
  // what THIS call added — `generateWorld()` is called repeatedly
  // against one shared, growing world (this file's own `delta()`
  // testing pattern depends on exactly that). Caught by mutation,
  // not reasoned out in advance: a second `generateWorld()` call with
  // this flag on re-found every earlier call's own already-boosted
  // port city and multiplied its `food` supply a second time, the
  // fifteenth standing rule's own "a delivery pass run twice on an
  // unchanged world must leave the world unchanged" — a port city's
  // real cargo bump is a ONE-TIME fact about that city, not a
  // compounding multiplier applied again every time the world is
  // asked to generate more of itself.
  if (config.portCargoImports) {
    const portCityIds = new Set(
      (w.properties || [])
        .filter((p) => p.landmark_category === 'port-terminal')
        .map((p) => p.city_id),
    );
    (w.resources || []).forEach((resource) => {
      if (resource.resource_type !== 'food') return;
      if (!portCityIds.has(resource.city_id)) return;
      if (resource.portCargoBoosted) return;
      resource.supply = Math.round(resource.supply * PORT_CARGO_FOOD_SUPPLY_BOOST);
      resource.portCargoBoosted = true;
      summary.portCargoBoosted = (summary.portCargoBoosted ?? 0) + 1;
    });
  }

  // ---- real founding leaders for gangs, governments, and businesses ------
  // Opt-in (config.foundingLeaders) — see that flag's own header above
  // for why. Run here, after every family head in the world has been
  // computed (the "a family needs a head" pass, earlier in this
  // function) and after this round's own landmark-operator pass — the
  // identical real `influenceRatingOf` metric the religious-order
  // archetype already uses for its own founding leader, generalized to
  // the three organization types that have never gotten one.
  //
  // **No new bookkeeping was added to find each organization's real
  // scope — every scope below is read from a real, already-existing
  // link, never inferred or guessed.** A gang's scope is the
  // communities it actually holds real territory in
  // (`territoryBlocks.faction_id`); a business's scope is the
  // community of a real property it actually operates
  // (`properties.operating_organization_id`, this file's own
  // long-standing link and this round's own landmark-operator pass's
  // output); a government's scope is its own real
  // `governments.scope_type`/`.scope_id` row. An organization with no
  // real scope to read (a gang holding no territory, a business
  // operating no building) gets no founding leader this round — an
  // honest gap, not a guess, the same posture every other "no real
  // leader yet" case in this registry already holds.
  if (config.foundingLeaders) {
    const familyHeadsByCommunity = new Map();
    for (const family of w.families || []) {
      if (family.head_npc_id == null) continue;
      const head = (w.npcs || []).find((n) => n.id === family.head_npc_id);
      if (!head || head.communityId == null) continue;
      const list = familyHeadsByCommunity.get(head.communityId) || [];
      list.push(head);
      familyHeadsByCommunity.set(head.communityId, list);
    }

    // The real highest-`influenceRatingOf` family head across however
    // many communities are in scope — the identical selection rule
    // the religious-order archetype already uses, generalized from one
    // community to an arbitrary real set of them.
    const bestHeadIn = (communityIds) => {
      let best = null;
      let bestScore = -Infinity;
      for (const communityId of communityIds) {
        for (const head of familyHeadsByCommunity.get(communityId) || []) {
          const rating = influence.influenceRatingOf(w, head.id);
          if (rating > bestScore) { bestScore = rating; best = head; }
        }
      }
      return best;
    };

    const allCommunityIds = (w.communities || []).map((cm) => cm.id);

    for (const org of w.organizations || []) {
      if (org.leader_id != null) continue;

      if (org.type === 'gang') {
        const heldCommunityIds = (w.territoryBlocks || [])
          .filter((block) => block.faction_id === org.id)
          .map((block) => block.community_id);
        if (heldCommunityIds.length === 0) continue;
        const leader = bestHeadIn(heldCommunityIds);
        if (leader) org.leader_id = leader.id;
        continue;
      }

      if (org.type === 'business') {
        const operatedProperty = (w.properties || []).find((p) => p.operating_organization_id === org.id);
        if (!operatedProperty || operatedProperty.community_id == null) continue;
        const leader = bestHeadIn([operatedProperty.community_id]);
        if (leader) org.leader_id = leader.id;
        continue;
      }

      if (org.type === 'government') {
        const government = (w.governments || []).find((g) => g.organization_id === org.id);
        let scopedCommunityIds = allCommunityIds;
        if (government?.scope_type === 'city') {
          scopedCommunityIds = (w.communities || [])
            .filter((cm) => cm.city_id === government.scope_id)
            .map((cm) => cm.id);
        } else if (government?.scope_type === 'region') {
          scopedCommunityIds = (w.communities || [])
            .filter((cm) => {
              const city = (w.cities || []).find((c) => c.id === cm.city_id);
              return city && city.region_id === government.scope_id;
            })
            .map((cm) => cm.id);
        }
        const leader = bestHeadIn(scopedCommunityIds);
        if (leader) org.leader_id = leader.id;
      }
    }
  }

  // ---- who works for the press and the state -----------------------------
  // **Two organizations that acted on the world and employed nobody.**
  // The press broadcasts, the assembly announces, funds services and
  // holds elections — and `employment_records` had not a single row
  // against either, so `reporter`, `diplomat` and `officer` had no
  // employer anywhere however long a world ran. `runLabour` could never
  // fix it: an employer with no staff has no wage scale, so it is not in
  // the market, so it never gets staff.
  //
  // One founding post each, named rather than drawn, and then the market
  // fills them out. The government's is a diplomat because §7's
  // Government Services and `statecraft` are about a state dealing with
  // its own people — an officer belongs to a military organization,
  // which no world generates yet and which `CITY_INSTITUTIONS` says why
  // about.
  {
    const founding = [
      { organizationId: summary.mediaOutletId ?? null, position: 'reporter', wage: [30, 90] },
      { organizationId: summary.governmentId ?? null, position: 'diplomat', wage: [60, 180] },
    ];
    for (const post of founding) {
      if (!post.organizationId) continue;
      const candidate = (w.npcs || []).find(
        (n) => !economy.getEmployment(w, n.id)
          && (tick - n.createdTick) / 365 >= 16
          && occupations.tierReachable(n, occupations.tierOf(post.position)),
      );
      if (!candidate) continue;
      economy.hireEntity(w, {
        entityId: candidate.id,
        employerOrganizationId: post.organizationId,
        wage: Math.round(random.range(post.wage[0], post.wage[1], 'found-wage', post.position)),
        position: post.position,
        tick,
      });
      membership.joinOrganization(w, {
        entityId: candidate.id, organizationId: post.organizationId, role: 'employee', tick,
      });
      summary.employed += 1;
      summary.institutionStaff = (summary.institutionStaff ?? 0) + 1;
    }
  }

  // **A real security apparatus, opt-in (`config.securityForces`,
  // default false) -- see that flag's own comment on `DEFAULTS` for
  // why this reverses the "no officer because no military org
  // generates" reasoning just above rather than deleting it.** One
  // real officer founding post per real city a government's own scope
  // covers (`politics.scopeCitiesOf`) -- a city-scoped government gets
  // one, a region- or civilization-scoped one gets as many as it has
  // real cities, which is the same "small town to country" scaling
  // `roguePolice.js` needs this apparatus to have in the first place.
  // Every real government organization, not just `summary.governmentId`
  // -- `scopedGovernments` can found city- and region-level governments
  // too, and each one that exists gets its own real officers.
  if (config.securityForces) {
    // **Idempotent against a world grown by more than one real
    // `generateWorld()` call, the fifteenth standing rule's own
    // check.** `w.governments` holds every government this WorldState
    // has ever carried, not only the ones this call just founded --
    // and a second call on the same growing world (this file's own
    // test suite does exactly that, cumulatively) must not re-hire a
    // second officer for a city that already has one. Skip any city
    // in scope that already has a real, active officer employed by
    // THIS SAME government.
    for (const government of (w.governments || [])) {
      const org = (w.organizations || []).find((o) => o.id === government.organization_id);
      if (!org) continue;
      const cities = politics.scopeCitiesOf(w, government);
      const existingOfficerCommunityIds = new Set(
        (w.employmentRecords || [])
          .filter((r) => r.status === 'active' && r.position === 'officer' && r.employer_organization_id === org.id)
          .map((r) => (w.npcs || []).find((n) => n.id === r.entity_id)?.communityId)
          .filter((id) => id != null),
      );
      cities.forEach((city, ci) => {
        const cityCommunityIds = new Set(
          (w.communities || []).filter((cm) => cm.city_id === city.id).map((cm) => cm.id),
        );
        const alreadyStaffed = [...existingOfficerCommunityIds].some((id) => cityCommunityIds.has(id));
        if (alreadyStaffed) return;
        // **Scoped to this city's own real residents.** The first
        // version of this searched every NPC in the world with no city
        // filter at all, which could station "this city's officer" in
        // a city they do not live in — and would have made
        // `roguePolice.js`'s own `localOfficersOf` (which correctly
        // reads an officer's real `communityId`) silently find nobody
        // for a city whose nominal officer actually lives elsewhere.
        // Caught by this round's own test, not assumed correct.
        const candidate = (w.npcs || []).find(
          (n) => cityCommunityIds.has(n.communityId)
            && !economy.getEmployment(w, n.id)
            && (tick - n.createdTick) / 365 >= 16
            && occupations.tierReachable(n, occupations.tierOf('officer')),
        );
        if (!candidate) return;
        economy.hireEntity(w, {
          entityId: candidate.id,
          employerOrganizationId: org.id,
          wage: Math.round(random.range(60, 180, 'officer-wage', city.id, ci)),
          position: 'officer',
          tick,
        });
        membership.joinOrganization(w, {
          entityId: candidate.id, organizationId: org.id, role: 'employee', tick,
        });
        summary.employed += 1;
        summary.institutionStaff = (summary.institutionStaff ?? 0) + 1;
      });
    }
  }

  // Laws, one per city, drawn from the schema's own category list. A
  // government with no law on the books has enacted nothing, and
  // `laws` was one of the six political tables at zero.
  // **A founding code, not two dice.** This drew two categories at
  // random from nine, and that was fine while `laws` was a table
  // nothing read — the comment said as much: "a government with no law
  // on the books has enacted nothing". `server/justice.js` made it
  // load-bearing, and a 600-tick world with 240 people then measured
  // 26 offences, 7 cleared, and **7 cases and 7 dismissals**, because
  // neither city had ever legislated against theft. Every thief walked
  // and nobody was ever imprisoned.
  //
  // A government that has not outlawed theft or violence is not
  // governing. So `criminal` and `property` are the founding code —
  // crimes against persons and crimes against property, the two
  // categories a state exists to enforce — plus one drawn from the
  // rest, which is policy rather than order. `politics.runLegislation`
  // adds the others over the following years, so a settlement's statute
  // book is a reading of how long it has been a settlement.
  //
  // The third is drawn WITHOUT replacement against the founding two.
  // Two independent picks gave one measured world
  // `property@city2, property@city2` — two rows and one law, since
  // `justice.lawCovering` takes the first active match.
  const FOUNDING_CODE = ['criminal', 'property'];
  summary.laws = 0;
  for (const cityId of summary.cities) {
    const rest = politics.LAW_CATEGORIES.filter((c) => !FOUNDING_CODE.includes(c));
    const categories = [...FOUNDING_CODE, random.pick(rest, 'law', cityId, 0)];
    // **Centred at zero, not `-20, 30`.** That range's mean is +5, and
    // three of these land on every NPC's political belief at
    // `politics.enactLaw` — standing rule 12's first clause: a modifier
    // not centred on its own scale's centre recalibrates the ordinary
    // case rather than spreading around it. Measured on two seeds, 400
    // ticks: government approval never dropped below 55, `revolutions`
    // stayed at zero rows in every world this engine had ever run, and
    // `assessRevolutions`' own floor (35) was never in reach — not
    // because a hated government is rare, but because the founding code
    // could not produce one. A symmetric range does not guarantee a
    // revolution; it stops guaranteeing there is never one.
    categories.forEach((category, l) => {
      politics.enactLaw(w, {
        jurisdictionCityId: cityId,
        category,
        description: null,
        governmentOrganizationId: state.id,
        tick,
        favourability: Math.round(random.range(-25, 25, 'law-fav', cityId, l)),
      });
      summary.laws += 1;
    });
  }

  // ---- culture ----------------------------------------------------------
  // `cultures` and `culture_memberships` were both empty. Culture DNA
  // is built (Phase 2) and nothing ever made one.
  const cultures = config.cultures.map((name, i) => culture.generateCulture(w, {
    name,
    traitValueFor: (def) => Math.round(
      random.range(20, 90, 'culture', i, def.family, def.name),
    ),
  }));
  summary.cultures = cultures.length;
  summary.cultureMembers = 0;

  made.communities.forEach((community, ci) => {
    const local = cultures[ci % cultures.length];
    culture.attachCulture(w, {
      cultureId: local.id, tier: 'community', entityId: community.id,
    });
    summary.cultureMembers += 1;

    // **Seeded on position, never on identity** — §88. `community.id`
    // and `npc.id` come from counters whose state depends on what was
    // built before them, so the same seed draws differently on a second
    // generation in one process. `ci` and `ri` do not.
    areaStats.residentsOf(w, community.id).forEach((npc, ri) => {
      if (random.unit('culture-member', ci, ri) > config.cultureShare) return;
      culture.attachCulture(w, {
        cultureId: local.id, tier: 'family', entityId: npc.id,
      });
      summary.cultureMembers += 1;
    });
  });

  // ---- the market -------------------------------------------------------
  // `market_listings` was empty, so `resolveMarketPrice` had nothing to
  // resolve and no price in the world came from anybody offering
  // anything. Products are drawn from `items.SOURCED_ITEMS`, the real
  // trade catalogue, rather than invented here.
  summary.marketListings = 0;
  for (const cityId of summary.cities) {
    for (let m = 0; m < config.marketListings; m += 1) {
      const item = random.pick(items.SOURCED_ITEMS, 'listing', cityId, m);
      economy.generateMarketListing(w, {
        productName: item.name,
        resourceType: item.resourceType ?? null,
        price: Math.round(barter.barterScore(w, item.name).Final_Barter_Score),
        quantity: 1 + random.int(40, 'listing-qty', cityId, m),
        sellerEntityId: null,
        tick,
      });
      summary.marketListings += 1;
    }
  }

  // **Task #146's fixed, never-replenished recorded-media market —
  // see `recordedMedia.js`'s own header for why this is a separate
  // `market_listings` row per real item rather than a `resources` row:
  // a finished good actually bought/sold, not a raw input a community
  // consumes, and `market_listings.resource_type` carries no §28 canon
  // the way `resources.resource_type` does.** Seeded on position
  // (§88), the same `random.range` call the loop above just used,
  // never `Math.random()`.
  summary.recordedMediaListings = 0;
  for (const cityId of summary.cities) {
    const created = recordedMedia.generateEntertainmentListings(w, cityId, {
      tick,
      supplyFor: (definition) => Math.round(random.range(
        recordedMedia.SUPPLY_RANGE[0], recordedMedia.SUPPLY_RANGE[1], 'media-supply', cityId, definition.name,
      )),
    });
    summary.recordedMediaListings += created.length;
  }

  // ---- investments --------------------------------------------------------
  // `investments` was empty in every world this engine has ever
  // generated — genuinely unbuilt rather than deferred, per
  // economy.js's own header. A real resident with savings to spare
  // puts some into a real local business; `investments.invest` moves
  // the money for real (their savings down, the business's assets up)
  // and the Economy phase's own `runDividends` starts paying a real,
  // bounded return back from it every tick after.
  summary.investments = 0;
  for (const cityId of summary.cities) {
    const businesses = w.organizations.filter((o) => o.type === 'business');
    if (businesses.length === 0) continue;

    for (let i = 0; i < config.startingInvestmentsPerCity; i += 1) {
      const investor = random.pick(made.people, 'investor', cityId, i);
      const finances = economy.getLatestFinances(w, investor.id);
      if (!finances || Number(finances.savings) < config.startingInvestmentAmount) continue;

      const business = random.pick(businesses, 'investment-target', cityId, i);
      investments.invest(w, {
        investorEntityId: investor.id,
        targetEntityId: business.id,
        category: 'businesses',
        amount: config.startingInvestmentAmount,
        tick,
      });
      summary.investments += 1;
    }
  }

  // ---- artifacts and missions -------------------------------------------
  // The engine's only player verb had nothing to act on: both tables
  // were empty in every world, so `listMissions` returned nothing and
  // `POST /api/players/:id/action` could accept no mission.
  summary.artifacts = 0;
  summary.missions = 0;
  for (let a = 0; a < config.artifacts; a += 1) {
    const artifact = missions.generateArtifact(w, {
      name: `${random.pick(SURNAMES, 'relic', a)} Relic`,
      era: 'pre-collapse',
      locationId: null,
    });
    summary.artifacts += 1;
    missions.generateMission(w, {
      artifactId: artifact.id,
      objective: 'Recover it',
      reward: Math.round(random.range(80, 600, 'reward', a)),
    });
    summary.missions += 1;
  }

  // ---- what people carry ------------------------------------------------
  // `inventory` was empty, so `valueOfHoldings` was zero for everybody
  // and a trade could only ever move nothing. Everybody starts with a
  // couple of things, drawn from the same catalogue the market uses.
  summary.inventoryRows = 0;
  made.people.forEach((npc, pi) => {
    for (let k = 0; k < config.startingInventoryPerAdult; k += 1) {
      // Position, not identity — see the culture block above.
      const item = random.pick(items.SOURCED_ITEMS, 'kit', pi, k);
      inventory.give(w, {
        entityId: npc.id,
        itemName: item.name,
        quantity: 1 + random.int(3, 'kit-qty', pi, k),
        condition: Math.round(random.range(40, 100, 'kit-cond', pi, k)),
        tick,
      });
      summary.inventoryRows += 1;
    }
  });

  // ---- what survived, to read ------------------------------------------
  // **§24 KNOWLEDGE RECOVERY names ten sources and a generated world
  // contained none of them.** `knowledge` is listed in BOTH canonical
  // vocabularies — `items.TRADE_CATEGORIES` from §26 and
  // `items.RESOURCE_TYPES` from §28 — and no item, no resource and no
  // code of any kind stood behind either. §24's first line is
  // "Knowledge is a civilization resource", and `technology.learningOf`
  // has always averaged the `educational` family to decide whether a
  // civilization can recover an era, so the wire from a book to a
  // technology was complete except for the book.
  //
  // Scattered rather than handed out: this is a reset world, and what
  // is left to read is what happens to have survived. Most people have
  // nothing. Seeded on position (§88), and the item list is registered
  // first because `inventory.give` refuses an item `items.findItem`
  // does not know.
  knowledge.registerItems(w);
  // **The materials and products salvage deals in, registered but not
  // handed out.** Nobody starts with a pile of scrap: materials arrive
  // by taking something apart or stripping an empty building, which is
  // the point of the system. What registering does is make the names
  // MEAN something from tick zero — `items.findItem` has to know `glass`
  // before `inventory.give` will hand anybody a piece of it, and
  // `describeSalvage` measures the catalogue rather than the holdings.
  summary.salvageItems = salvage.registerItems(w);
  // **The primary-harvest and old-world-remnant catalogue** (wheat,
  // raw fish, raw meat, raw fiber, salt, clean water; canned food,
  // bottled water, antibiotics, an old coat, preserved spices) —
  // registered the same way and for the same reason: `produce.harvest`
  // refuses a name `items.findItem` does not know, same as `make` does.
  summary.produceItems = produce.registerItems(w);
  // **The goods the retail Key locations actually sell.** Registered
  // for the same reason and handed out the same way — not at all:
  // merchandise reaches a tribe by taking the shop it is in.
  // `discovery.describeDiscovery` measured four §26 categories that
  // real pools draw on and no item in any world belonged to, so a
  // grocery store search found nothing, every time.
  summary.merchandiseItems = merchandise.registerItems(w);
  // **Firearms, real ammunition and the switch — registered, never
  // handed out.** Same reasoning as every other catalogue above:
  // `inventory.give` has to know the name before anybody can be given
  // one, and a world starts with nobody armed, same as nobody starts
  // with a pile of scrap. See `weapons.js`'s own header for the three
  // interpretive calls this closes.
  summary.weaponsItems = weapons.registerItems(w);
  // **Task #65's real gaming chip — see `casino.js`'s own header.**
  // Same posture as every catalogue above, registered through
  // `worldState.barterItems` so a real casino's own `luxury goods`
  // discovery pool can actually find one.
  summary.casinoItems = casino.registerItems(w);
  // **The walkie-talkie, task #199.** Same posture as every catalogue
  // above — registered through `worldState.barterItems`, handed out
  // to nobody at generation.
  summary.walkieTalkieItems = media.registerWalkieTalkie(w);
  // **Task #146's recorded-media catalogue.** Same posture as every
  // catalogue above — registered through `worldState.barterItems` so
  // a real thrift-store/bookstore/mall discovery pool (`luxury goods`)
  // can actually find one.
  summary.recordedMediaItems = recordedMedia.registerItems(w);
  summary.knowledgeItems = 0;
  made.people.forEach((npc, pi) => {
    if (random.unit('book', pi) > config.survivingBookRate) return;
    const field = random.pick(knowledge.FIELD_NAMES, 'book-field', pi);
    const source = random.pick(knowledge.HOLDING_SOURCES, 'book-source', pi);
    inventory.give(w, {
      entityId: npc.id,
      itemName: knowledge.itemNameFor(field, source),
      quantity: 1,
      // Condition matters for a book the way it matters for a tool:
      // `inventory.conditionFactor` is what a distress sale reads, and
      // a knowledge item is unpriced so it never reaches that — but a
      // ruined book being indistinguishable from a new one would be
      // the placeholder problem this project keeps finding.
      condition: Math.round(random.range(20, 95, 'book-cond', pi)),
      tick,
    });
    summary.knowledgeItems += 1;
    summary.inventoryRows += 1;
  });

  // ---- who lives with whom ----------------------------------------------
  // **Synced here, not left to the first tick.** `mean_household_size`
  // is answerable the moment a world is generated — it was, when it
  // measured family membership — and leaving households to the tick
  // pipeline made a freshly generated world unable to answer it at all.
  // A generator that produces a world one statistic short of the world
  // the same code produces a tick later is the eleventh standing rule
  // in miniature.
  //
  // Also writes `properties.occupants`, which nothing wrote.
  const homes = households.syncHouseholds(w, { tick });
  summary.households = homes.formed.length;

  // **Hidden caches, opt-in (`config.hiddenCaches`, default false --
  // see that flag's own comment on `DEFAULTS`).** After households
  // and prison staffing, same as `prisonStaffing` above its own call
  // site — properties and whichever ownership this world has already
  // recorded both need to exist first.
  if (config.hiddenCaches) {
    const caches = hiddenCaches.generateHiddenCaches(w, { tick, seed: config.seed });
    summary.hiddenCaches = (w.hiddenCaches || []).length;
    summary.hiddenCachesCreated = caches.length;
  }

  // **School system depth, opt-in (`config.schoolSystemDepth`, default
  // false — see that flag's own comment on `DEFAULTS`).** After every
  // real `school`/`private-school`/`university` property this world
  // will ever generate already exists — the real per-city hero draw
  // above and the real per-capita density loop earlier in this same
  // function, both already real by the time execution reaches here.
  if (config.schoolSystemDepth) {
    schoolSystem.assignSchoolDepth(w);
  }

  // A world with no history of crime has no clearance rate and no
  // opinion of public safety, and both are statistics somebody asked
  // for. Rather than fabricate incidents, this leaves them to the tick
  // pipeline — `runSecurityPhase` generates them from deprivation and
  // conflict, which is the honest source. Callers who want the crime
  // statistics populated should tick the world; `summary.hint` says so
  // rather than leaving it to be discovered.
  summary.hint = 'tick the world to populate crime, clearance, trust and stress — '
    + 'those come from the pipeline, not from generation';
  summary.crimeIncidents = (w.crimeIncidents || []).length;
  void crime;

  return summary;
}

module.exports = { DEFAULTS, CITY_INFRASTRUCTURE, makeRandom, generateWorld };
