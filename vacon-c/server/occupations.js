// server/occupations.js
//
// **What a person does for a living.**
//
// `employment_records.position` has been in the schema from the start.
// `economy.hireEntity` accepts it, names it in its own signature, and
// migrate/restore carry it. `grep -rn "position:" server/*.js` returned
// exactly one hit before this file existed, in `geo.js`, about
// coordinates. **Every job in every world this engine has ever run was
// untitled** — 55 people at work in a measured world and not one of
// them had a trade.
//
// That is the twenty-somethingth instance of the same shape, and it is
// worth naming precisely because of who cites it:
// `TRIBE_GROWTH_MISSION_UNLOCK_SYSTEM.md` builds its entire mechanic on
// "the Occupation Taxonomy already tracks exactly what real skill each
// NPC brings", and `VACANCY_SEED.md`'s audit of that claim says
// "Nothing — no occupation or profession field exists on an NPC at
// all". The audit was right about the substance and slightly wrong
// about the location: the field exists on the employment record rather
// than the person, which is the better place for it, and nothing wrote
// it.
//
// ---------------------------------------------------------------------
// The taxonomy is the spec's, not an invented one
// ---------------------------------------------------------------------
// §25 EDUCATION & KNOWLEDGE TIERS names seven tiers and, for six of
// them, the actual subjects: "carpentry, sewing, fishing, hunting,
// farming, tool usage" at Tier 2, "mechanics, plumbing, electrical" at
// Tier 3, "medicine, engineering, finance, business, navigation,
// agriculture science" at Tier 4, "architecture, logistics, military
// tactics, advanced science, diplomacy" at Tier 5, and so on. Every
// occupation below is one of those subjects turned into the person who
// practises it. `KNOWLEDGE_TIERS` carries §25's own wording so the
// derivation is checkable rather than asserted.
//
// Four occupations are NOT in §25 and are marked `implied` — teacher,
// librarian, curator, orderly. They come from `organizations.type`,
// whose schema enumeration already includes `school`, `library`,
// `museum` and `hospital`: an organization type that exists and employs
// nobody identifiable is the same dead end as a position nobody writes.
// A school employs a teacher by definition, not by invention. Marking
// them is the point — "we checked, and this one is not in the document"
// is exactly the knowledge that evaporates.
//
// **A fourth source, added after a real BLS SOC major-group audit of
// `labourPacks.js`'s own `SOC_GROUP_BY_OCCUPATION`**: six of the
// twenty-two real major groups had zero occupation mapped to them —
// `programmer`, `lawyer`, `custodian`, `stylist`, `salesperson`,
// `clerk`, each named by its own real SOC group rather than a §25
// subject or an `organizations.type`. See that block's own comment,
// near the end of `OCCUPATIONS`, for the full reasoning.
//
// ---------------------------------------------------------------------
// It attaches to a skill, because the skills family was already there
// ---------------------------------------------------------------------
// `traits.js`'s skills family holds: Communication, Leadership,
// Engineering, Medicine, Science, Technology, Art, Business,
// Agriculture, Construction, Combat, Athletics, Crafting, Research,
// Management, six real instrument-family skills in place of the
// single flat `Music` (`Chordophones`, `Aerophones`, `Membranophones`,
// `Idiophones`, `Electrophones`, `Vocals` — see `traits.js`'s and
// `gifts.js`'s own comments for why), and `Driving`. Each occupation
// names the one it exercises, and `traitDrift`'s `work` habit now
// grows THAT skill instead of growing `skills.Management` for
// everybody in the world regardless of trade — a farmer who has
// worked for thirty years was getting better at management and no
// better at agriculture.
//
// ---------------------------------------------------------------------
// The education gate does not lock anybody out
// ---------------------------------------------------------------------
// A tier-4 occupation asks for attainment; a tier-2 one does not. But
// the gate decides WHICH occupation, never WHETHER somebody is hired —
// `runLabour`'s only test stays productivity, for the §9 reason stated
// there. Somebody who qualifies for nothing an employer offers takes
// its lowest-tier position. That is deliberate and it is the twelfth
// rule's third clause: a sensitivity floor on the engine's only player
// verb was once a permanent lock, and a qualification floor on being
// employed at all would be the same mistake with a diploma on it.

'use strict';

const { seededDraw } = require('./seeded.js');
const demographics = require('./demographics.js');
const { getLiveEntity } = require('./entityTraits.js');
const labourPacks = require('./labourPacks.js');

// ---------------------------------------------------------------------
// §25, verbatim in its own subjects
// ---------------------------------------------------------------------
//: Quoted so the occupations below can be checked against it. Tier 7
//: names no subjects in the spec — "multidisciplinary mastery" is the
//: whole of it — so its subject list is empty rather than guessed.
const KNOWLEDGE_TIERS = [
  {
    tier: 1,
    name: 'basic literacy and everyday skills',
    subjects: ['reading', 'writing', 'basic math', 'cooking', 'gardening', 'first aid', 'basic barter'],
  },
  {
    tier: 2,
    name: 'basic trades',
    subjects: ['carpentry', 'sewing', 'fishing', 'hunting', 'farming', 'tool usage'],
  },
  {
    tier: 3,
    name: 'intermediate professions',
    subjects: ['mechanics', 'plumbing', 'electrical', 'advanced fishing/hunting', 'food preservation'],
  },
  {
    tier: 4,
    name: 'professional knowledge',
    subjects: ['medicine', 'engineering', 'finance', 'business', 'navigation', 'agriculture science'],
  },
  {
    tier: 5,
    name: 'advanced technical/strategic knowledge',
    subjects: ['architecture', 'logistics', 'military tactics', 'advanced science', 'diplomacy'],
  },
  {
    tier: 6,
    name: 'rare/esoteric knowledge',
    subjects: ['ancient languages', 'specialized research', 'artifact manuals', 'rare scientific information'],
  },
  {
    tier: 7,
    name: 'expert knowledge',
    subjects: [],
  },
];

const TIER_COUNT = KNOWLEDGE_TIERS.length;

// ---------------------------------------------------------------------
// The occupations
// ---------------------------------------------------------------------
//: `source` is either the §25 subject this occupation practises, or
//: `implied` where the organization type demands a job §25 does not
//: name. `employers` are `organizations.type` values, the schema's own
//: enumeration and nothing wider.
const OCCUPATIONS = {
  // ---- Tier 1: everyday skills -----------------------------------------
  labourer: {
    tier: 1, skill: 'Construction', source: 'tool usage',
    employers: ['business', 'corporation', 'gang', 'government'],
  },
  cook: {
    tier: 1, skill: 'Crafting', source: 'cooking',
    employers: ['business', 'school', 'hospital'],
  },
  trader: {
    tier: 1, skill: 'Business', source: 'basic barter',
    employers: ['business', 'corporation', 'gang'],
  },

  // ---- Tier 2: basic trades --------------------------------------------
  carpenter: {
    tier: 2, skill: 'Construction', source: 'carpentry',
    employers: ['business', 'corporation'],
  },
  tailor: {
    tier: 2, skill: 'Crafting', source: 'sewing',
    employers: ['business'],
  },
  fisher: {
    tier: 2, skill: 'Agriculture', source: 'fishing',
    employers: ['business'],
  },
  hunter: {
    tier: 2, skill: 'Combat', source: 'hunting',
    employers: ['business', 'gang'],
  },
  farmer: {
    tier: 2, skill: 'Agriculture', source: 'farming',
    employers: ['business', 'corporation'],
  },

  // ---- Tier 3: intermediate professions --------------------------------
  mechanic: {
    tier: 3, skill: 'Technology', source: 'mechanics',
    employers: ['business', 'corporation', 'military'],
  },
  plumber: {
    tier: 3, skill: 'Engineering', source: 'plumbing',
    employers: ['business', 'government'],
  },
  electrician: {
    tier: 3, skill: 'Engineering', source: 'electrical',
    employers: ['business', 'government', 'corporation'],
  },
  preserver: {
    tier: 3, skill: 'Crafting', source: 'food preservation',
    employers: ['business'],
  },
  teacher: {
    tier: 3, skill: 'Communication', source: 'implied',
    employers: ['school'],
  },
  orderly: {
    tier: 3, skill: 'Medicine', source: 'implied',
    employers: ['hospital'],
  },
  librarian: {
    tier: 3, skill: 'Research', source: 'implied',
    employers: ['library'],
  },

  // ---- Tier 4: professional knowledge -----------------------------------
  physician: {
    tier: 4, skill: 'Medicine', source: 'medicine',
    employers: ['hospital', 'military'],
  },
  engineer: {
    tier: 4, skill: 'Engineering', source: 'engineering',
    employers: ['business', 'corporation', 'government', 'military', 'research'],
  },
  financier: {
    tier: 4, skill: 'Business', source: 'finance',
    employers: ['corporation', 'business', 'government'],
  },
  manager: {
    tier: 4, skill: 'Management', source: 'business',
    employers: ['business', 'corporation', 'government', 'media', 'school', 'hospital', 'library', 'museum', 'sports', 'club'],
  },
  navigator: {
    tier: 4, skill: 'Technology', source: 'navigation',
    employers: ['business', 'military'],
  },
  agronomist: {
    tier: 4, skill: 'Agriculture', source: 'agriculture science',
    employers: ['research', 'government', 'corporation'],
  },
  curator: {
    tier: 4, skill: 'Art', source: 'implied',
    employers: ['museum'],
  },

  // ---- Tier 5: advanced technical/strategic ----------------------------
  architect: {
    tier: 5, skill: 'Construction', source: 'architecture',
    employers: ['corporation', 'government'],
  },
  logistician: {
    tier: 5, skill: 'Management', source: 'logistics',
    employers: ['corporation', 'military', 'government'],
  },
  officer: {
    tier: 5, skill: 'Combat', source: 'military tactics',
    employers: ['military', 'government'],
  },
  // Task #180 — `officer`'s own real complementary post.
  // `subGovernment.MILITARY_ROLES` already named the real split this
  // closes: a commissioned-officer corps and an enlisted/NCO corps,
  // "without committing to any one country's specific rank names,
  // which stays task #180's own job" (`militaryRanks.js`). Tier 2,
  // below `officer`'s 5 — enlistment requires no advanced schooling
  // the way a commission does, the same real distinction `tier`
  // already draws between e.g. `enforcer` and `officer`
  // (occupations.js's own gang/military pair).
  enlisted: {
    tier: 2, skill: 'Combat', source: 'military tactics',
    employers: ['military', 'government'],
  },
  scientist: {
    tier: 5, skill: 'Science', source: 'advanced science',
    employers: ['research', 'government'],
  },
  diplomat: {
    tier: 5, skill: 'Communication', source: 'diplomacy',
    employers: ['government'],
  },

  // ---- Tier 6: rare/esoteric -------------------------------------------
  linguist: {
    tier: 6, skill: 'Research', source: 'ancient languages',
    employers: ['research', 'library'],
  },
  researcher: {
    tier: 6, skill: 'Research', source: 'specialized research',
    employers: ['research'],
  },

  // ---- Tier 7: expert --------------------------------------------------
  //: §25 gives Tier 7 no subjects, so there is one occupation at it and
  //: it is the tier's own wording. Nothing in a generated world reaches
  //: it yet — `advanced` attainment requires the full school ladder —
  //: and that is honest rather than a gap: a reset civilization is not
  //: supposed to have polymaths in year one.
  polymath: {
    tier: 7, skill: 'Science', source: 'multidisciplinary mastery',
    employers: ['research'],
  },

  // ---- outside the tiers, and named by other documents ------------------
  //: `organizations.type` enumerates `gang`, `religion`, `sports` and
  //: `club`, and §25's ladder is about knowledge rather than every way
  //: a person can be employed. These four are tiered by what they ask
  //: of a person, not by a §25 subject, and say so.
  enforcer: {
    tier: 2, skill: 'Combat', source: 'organizations.type gang',
    employers: ['gang', 'military', 'government'],
  },
  preacher: {
    tier: 3, skill: 'Communication', source: 'organizations.type religion',
    employers: ['religion'],
  },
  athlete: {
    tier: 2, skill: 'Athletics', source: 'organizations.type sports',
    employers: ['sports', 'club'],
  },
  reporter: {
    tier: 3, skill: 'Communication', source: 'organizations.type media',
    employers: ['media'],
  },
  // **Added after a direct request: "make sure you have all
  // occupations... singers, movie stars, entertainers... influencers".**
  // One occupation each, at the same grain the taxonomy already uses
  // everywhere else — `athlete` is not split into "basketball player"
  // and "boxer", so `entertainer` is not split into "singer" and
  // "actor" either; it covers all of them, same reasoning, same grain.
  entertainer: {
    tier: 3, skill: 'Art', source: 'organizations.type media',
    employers: ['media', 'club'],
  },
  // Tier 2, not 3: unlike `reporter`/`entertainer`, which this
  // taxonomy ties to an existing institution (a newsroom, a studio),
  // a social-media influencer's defining fact is that the job exists
  // with no institution and no formal credential behind it at all —
  // the same "no §25 subject, no gate" shape as `athlete`/`enforcer`.
  influencer: {
    tier: 2, skill: 'Communication', source: 'organizations.type media',
    employers: ['media', 'business'],
  },
  // Not `organizations.type`'s DEFINING_POST for `government` — that
  // stays `diplomat`, which is specifically about external relations.
  // `politician` is the elected-officeholder role `politics.js`'s
  // procedural elections already assume exist but `occupations.js`
  // never named: tiered with `diplomat`/`officer`/`scientist` because
  // holding office is the same "advanced technical/strategic" grain
  // §25's Tier 5 describes, even though §25 names no such subject.
  politician: {
    tier: 5, skill: 'Leadership', source: 'organizations.type government',
    employers: ['government'],
  },
  // **Six, not one — because the Music -> six-skill split (this file's
  // own skills-family comment above) left every one of those six
  // skills with no occupation at all, and `test/occupations.test.js`'s
  // "aptitude moves which job somebody gets" caught it directly: the
  // specialist/generalist gap it measures dropped from a passing
  // margin to a failing one the day six real skills joined the
  // vocabulary with nothing to draw a person toward. `entertainer`
  // already covers "singers, actors, movie stars" at BLS SOC 27-2042's
  // own grain (Musicians and Singers is not split by instrument there)
  // -- these six are a second, deliberately finer pass over the same
  // real SOC code, one entry per real Hornbostel & Sachs instrument
  // family plus voice, same reasoning `gifts.js`'s own header gives
  // for the skill split itself. Tier 3, same grain as `entertainer`/
  // `reporter`. `business` is real and not a stretch -- BLS's own
  // description of 27-2042 names hotels, restaurants and corporate/
  // private events as real employing contexts for musicians and
  // singers, alongside the performing-arts/media contexts
  // `entertainer` already covers.
  stringMusician: {
    tier: 3, skill: 'Chordophones', source: 'BLS SOC 27-2042 (Musicians and Singers)',
    employers: ['media', 'club', 'business'],
  },
  windMusician: {
    tier: 3, skill: 'Aerophones', source: 'BLS SOC 27-2042 (Musicians and Singers)',
    employers: ['media', 'club', 'business'],
  },
  drummer: {
    tier: 3, skill: 'Membranophones', source: 'BLS SOC 27-2042 (Musicians and Singers)',
    employers: ['media', 'club', 'business'],
  },
  percussionist: {
    tier: 3, skill: 'Idiophones', source: 'BLS SOC 27-2042 (Musicians and Singers)',
    employers: ['media', 'club', 'business'],
  },
  electronicMusician: {
    tier: 3, skill: 'Electrophones', source: 'BLS SOC 27-2042 (Musicians and Singers)',
    employers: ['media', 'club', 'business'],
  },
  vocalist: {
    tier: 3, skill: 'Vocals', source: 'BLS SOC 27-2042 (Musicians and Singers)',
    employers: ['media', 'club', 'business', 'religion'],
  },

  // ---- outside §25 and outside this file's other two sources -----------
  //: A fourth, real source: the U.S. Bureau of Labor Statistics' own SOC
  //: major-group classification, the same one `labourPacks.js`'s
  //: `SOC_GROUP_BY_OCCUPATION` already maps every occupation above onto.
  //: Six of the twenty-two real major groups had zero occupation mapped
  //: to them — 15 (Computer and Mathematical), 23 (Legal), 37 (Building
  //: and Grounds Cleaning and Maintenance), 39 (Personal Care and
  //: Service), 41 (Sales and Related), 43 (Office and Administrative
  //: Support) — which means a real labour pack reporting real employment
  //: share and wage in those groups had nobody in this engine to draw
  //: into them. One occupation each, same grain as the rest of this
  //: file, naming the real SOC major group rather than a §25 subject or
  //: an `organizations.type` that does not exist for it.
  programmer: {
    tier: 4, skill: 'Technology', source: 'BLS SOC 15 (Computer and Mathematical)',
    employers: ['business', 'corporation', 'research', 'government'],
  },
  lawyer: {
    tier: 5, skill: 'Communication', source: 'BLS SOC 23 (Legal)',
    employers: ['government', 'business', 'corporation'],
  },
  custodian: {
    tier: 1, skill: 'Construction', source: 'BLS SOC 37 (Building/Grounds Maintenance)',
    employers: ['business', 'government', 'school', 'hospital', 'corporation'],
  },
  stylist: {
    tier: 2, skill: 'Crafting', source: 'BLS SOC 39 (Personal Care/Service)',
    employers: ['business', 'club'],
  },
  salesperson: {
    tier: 2, skill: 'Business', source: 'BLS SOC 41 (Sales and Related)',
    employers: ['business', 'corporation'],
  },
  clerk: {
    tier: 2, skill: 'Management', source: 'BLS SOC 43 (Office/Administrative Support)',
    employers: ['business', 'government', 'corporation', 'school', 'hospital'],
  },

  // ---- outside §25 again, by direct request: "COs, nurses, warden —
  // all the professions of the penitentiary" ----------------------------
  //: `organizations.type` has no `prison` value at all — a real prison
  //: in this engine is a `properties` row (`landmark_category ===
  //: 'prison'`, see `justice.prisonFor`), never an organization — so
  //: none of these three can name a dedicated institution employer the
  //: way `physician`/`teacher` name `hospital`/`school`. `government`
  //: is the real, honest employer instead: U.S. corrections are
  //: overwhelmingly government-run (BJS counts private facilities at
  //: roughly 8% of the national prison population in recent years),
  //: and this engine's own `worldgen.js` wires every generated prison's
  //: `operating_organization_id` to a real government organization for
  //: exactly this reason, immediately after this round. A private-
  //: operator employer path is a real, citable minority case and is
  //: deliberately not built here — named rather than silently skipped.
  guard: {
    // Real SOC 33-3012 "Correctional Officers and Jailers" — major
    // group 33 (Protective Service), the same group `officer`/
    // `enforcer` already sit in. Tiered with `enforcer`, not
    // `officer`: BLS's own entry requirements for this occupation are
    // typically a high-school diploma plus short academy training, the
    // same grain as `enforcer`'s "basic trades", not `officer`'s
    // "advanced technical/strategic" military-officer tier.
    tier: 2, skill: 'Combat', source: 'BLS SOC 33 (Protective Service)',
    employers: ['government'],
  },
  warden: {
    // Real SOC 33-1011 "First-Line Supervisors of Correctional
    // Officers" — checked directly rather than assumed: BLS has no
    // distinct "prison warden" title at all. 33-1011 (alternate O*NET
    // titles include "Correctional Officer Captain", "Correctional
    // Supervisor") is the real, closest-fitting supervisory code, and
    // is used here as the honest stand-in a founder's "warden" maps
    // onto, stated plainly rather than presented as an exact title
    // match. Tiered one above `guard`, same relationship `officer`
    // (tier 5) has over an ordinary soldier, scaled down to this
    // occupation's own real, lower entry bar.
    tier: 3, skill: 'Leadership', source: 'BLS SOC 33 (Protective Service)',
    employers: ['government'],
  },
  nurse: {
    // Real SOC 29-1141 "Registered Nurses" — major group 29
    // (Healthcare Practitioners and Technical), the same group
    // `physician` already sits in. Tiered WITH `physician` rather than
    // below `orderly`: nursing is a distinct, credentialed professional
    // role (29-1141), not the same real occupation as `orderly`'s
    // lower-skill SOC 31-1133 "Orderlies" (Healthcare Support) — two
    // real, different BLS codes, so this is a new occupation rather
    // than a rename or a duplicate of either existing hospital role.
    // `hospital` is kept as a real employer alongside `government`
    // because nursing is not prison-specific in reality — the same
    // "general role, specific employer added" shape `manager`'s own
    // employer list already takes.
    tier: 4, skill: 'Medicine', source: 'BLS SOC 29 (Healthcare Practitioners)',
    employers: ['government', 'hospital'],
  },

  // ---- outside §25 again, by direct request: "park rangers, the
  // forest rangers, fire departments, EMS workers... casino people,
  // all aspects of the casino working... all the dock workers" --------
  //: Nine real occupations (the ninth, `surveillance`, found closing
  //: the casino's own security gap further down), each the
  //: closest-fitting real BLS/O*NET
  //: code found and cited rather than assumed, the same discipline the
  //: `guard`/`warden`/`nurse` block above already holds. None of these
  //: closes an empty major group (all 22 real SOC major groups already
  //: have at least one occupation mapped, since the `programmer`/
  //: `lawyer`/`custodian`/`stylist`/`salesperson`/`clerk` round) — they
  //: are new, distinct real job titles sitting ALONGSIDE an occupation
  //: already in that group, the same relationship `guard`/`warden`
  //: already have with `officer`/`enforcer` in group 33.
  ranger: {
    // Real O*NET-SOC 19-1031.03 "Park Naturalists" — the official
    // alternate-title list for this code includes "Park Ranger"
    // directly, under parent SOC 19-1031 "Conservation Scientists",
    // major group 19 (Life, Physical and Social Science) — the same
    // group `scientist`/`researcher`/`agronomist`/`linguist`/`polymath`
    // already sit in. A park/forest ranger in this engine is a real
    // government employee, not a second kind of `officer`.
    tier: 4, skill: 'Science', source: 'BLS SOC 19 (Life, Physical and Social Science)',
    employers: ['government'],
  },
  firefighter: {
    // Real SOC 33-2011 "Firefighters", major group 33 (Protective
    // Service), the same group `officer`/`enforcer`/`guard`/`warden`
    // already sit in. Tiered with `enforcer`/`guard`: BLS's own entry
    // requirement is typically a high-school diploma plus fire-academy
    // training, not a credentialed profession the way `officer` is.
    // `Athletics` rather than `Combat` on purpose — the real work is
    // physical rescue and structural firefighting, not armed conflict,
    // and reusing `Combat` here would conflate the two the way
    // `guard`'s own header already warned against for `officer`.
    tier: 2, skill: 'Athletics', source: 'BLS SOC 33 (Protective Service)',
    employers: ['government'],
  },
  paramedic: {
    // Real SOC 29-2043 "Paramedics" — major group 29 (Healthcare
    // Practitioners and Technical), the same group `physician`/`nurse`
    // already sit in. The real, lower-credentialed sibling code,
    // 29-2042 "Emergency Medical Technicians", is the same real role at
    // this engine's own grain (one occupation per real job, the
    // `athlete`/`entertainer` precedent) — EMT is the entry point,
    // paramedic the advanced credential, both covered by this one
    // occupation. US EMS is overwhelmingly municipal/government-run or
    // hospital-based, so both real employers are named, the same shape
    // `nurse`'s own entry already takes.
    tier: 3, skill: 'Medicine', source: 'BLS SOC 29 (Healthcare Practitioners) -- 29-2043 Paramedics / 29-2042 EMTs',
    employers: ['government', 'hospital'],
  },
  dockworker: {
    // Real SOC 53-7062 "Laborers and Freight, Stock, and Material
    // Movers, Hand" — its own official O*NET alternate-title list
    // includes "Dock Worker" and "Loader" directly. Major group 53
    // (Transportation and Material Moving), the same group `navigator`
    // already sits in. Tier 1, same as `labourer`: BLS's own entry
    // requirement for this code is no formal credential.
    tier: 1, skill: 'Construction', source: 'BLS SOC 53 (Transportation and Material Moving)',
    employers: ['business', 'corporation', 'government'],
  },
  // **Casino occupations, by direct instruction and an explicit
  // override of this project's own standing gambling/casino compliance
  // gate (CLAUDE.md's "Explicitly deferred" list) — see this file's own
  // header rule for the override and `orgArchetypes.js`/`landmarks.js`
  // for the rest of the casino build.** Four real, distinct BLS/O*NET
  // codes, all under SOC major group 39 (Personal Care and Service) or
  // its neighbour 43 (Office/Administrative Support) — never a second,
  // informal "dealer"/"bookie" occupation invented for the LEGAL,
  // licensed casino floor. `drugTrade.js`'s own "dealer" is a different,
  // illegal-economy word for a different thing; this is the real,
  // licensed casino job title, SOC-coded like everything else here.
  dealer: {
    // Real SOC 39-3011, renamed "Gambling Dealers" in the 2019 title
    // update (was "Gaming Dealers" before). Major group 39 (Personal
    // Care and Service), the same group `stylist` already sits in.
    tier: 2, skill: 'Business', source: 'BLS SOC 39 (Personal Care and Service) -- 39-3011 Gambling Dealers',
    employers: ['business', 'corporation'],
  },
  pitboss: {
    // Real SOC 39-1013 "First-Line Supervisors of Gambling Services
    // Workers" — the industry's own common term for this real
    // supervisory role is "pit boss". Tiered one above `dealer`, the
    // same relationship `warden` has over `guard`.
    tier: 3, skill: 'Management', source: 'BLS SOC 39 (Personal Care and Service) -- 39-1013 First-Line Supervisors of Gambling Services Workers',
    employers: ['business', 'corporation'],
  },
  cashier: {
    // Real SOC 43-3041, renamed "Gambling Cage Workers" in the 2019
    // title update (was "Gaming Cage Workers" before) -- the real
    // cash/chip-handling role at a casino cage. Major group 43
    // (Office and Administrative Support), the same group `clerk`
    // already sits in. Named generically rather than
    // `casinoCage`/`cageWorker` because this real code's own duties
    // (handling currency and recording transactions) generalise
    // cleanly to any cash-handling post this engine adds later, the
    // same "one name, reusable across employers" posture `clerk`
    // already holds for office/administrative work broadly.
    tier: 2, skill: 'Business', source: 'BLS SOC 43 (Office and Administrative Support) -- 43-3041 Gambling Cage Workers',
    employers: ['business', 'corporation', 'government'],
  },
  bookmaker: {
    // Real SOC 39-3012, renamed "Gambling and Sports Book Writers and
    // Runners" in the 2019 title update -- the real, LEGAL, licensed
    // casino sportsbook role, and the honest answer to "bookies" inside
    // a real casino. An illegal street-level bookie or loan shark
    // outside a licensed casino has no real BLS code (illegal activity
    // is not surveyed) and is deliberately NOT given one here -- that
    // is a real, separate informal/criminal-economy mechanic, not an
    // occupation, named rather than silently invented.
    tier: 2, skill: 'Business', source: 'BLS SOC 39 (Personal Care and Service) -- 39-3012 Gambling and Sports Book Writers and Runners',
    employers: ['business', 'corporation'],
  },
  // **Found while building the casino's own takeover composition: its
  // real crew had zero Combat-skilled posts, so `control.maintenanceFor`
  // reported `security: 0` for an undefended casino floor.** Real
  // casinos are notably NOT undefended -- `surveillance` closes it
  // with a real, cited code rather than reusing `guard`/`enforcer` and
  // asserting a casino's security function is identical to a prison's
  // or a street gang's.
  surveillance: {
    // Real SOC 33-9031 "Gambling Surveillance Officers and Gambling
    // Investigators" (the BLS title as of the 2018 revision; "Gaming"
    // was the pre-2019 wording) -- major group 33 (Protective
    // Service), the same group `officer`/`enforcer`/`guard`/`warden`/
    // `firefighter` already sit in. Tiered with `enforcer`/`guard`:
    // BLS's own entry requirement is typically a high-school diploma,
    // not a credentialed profession.
    tier: 2, skill: 'Combat', source: 'BLS SOC 33 (Protective Service) -- 33-9031 Gambling Surveillance Officers and Gambling Investigators',
    employers: ['business', 'corporation'],
  },
  // **Trucking and warehouse occupations, by direct instruction: "the
  // trucking market... the trucking industry," folded into the same
  // round as `distribution-center`/`industrial-plant` in `landmarks.js`
  // below.** Real SOC codes, checked via WebSearch rather than assumed —
  // BLS's own current OEWS release groups several of these codes
  // together, named here rather than smoothed over.
  trucker: {
    // Real SOC 53-3032 "Heavy and Tractor-Trailer Truck Drivers" (BLS
    // May 2025 OEWS: ~2.1 million employed nationally, mean annual wage
    // $59,710) and its lighter sibling, 53-3033 "Light Truck Drivers"
    // (May 2023 OEWS: 1,003,960 employed) — one occupation at this
    // engine's own grain, the same "one real job, both codes" posture
    // `paramedic` already holds for EMT/paramedic. Major group 53
    // (Transportation and Material Moving), the same group
    // `navigator`/`dockworker` already sit in. Tiered with
    // `firefighter`: BLS's own entry requirement is a commercial
    // driver's license and short-term training, not an apprenticeship.
    tier: 2, skill: 'Construction', source: 'BLS SOC 53 (Transportation and Material Moving) -- 53-3032 Heavy and Tractor-Trailer Truck Drivers / 53-3033 Light Truck Drivers',
    employers: ['business', 'corporation', 'government'],
  },
  dispatcher: {
    // Real SOC 43-5032 "Dispatchers, Except Police, Fire, and
    // Ambulance" (May 2022 OEWS: 206,370 employed; May 2023 OEWS:
    // median annual wage $46,860) and 43-5011 "Cargo and Freight
    // Agents" — the real office/coordination side of a trucking or
    // warehouse operation, major group 43 (Office and Administrative
    // Support), the same group `clerk`/`cashier` already sit in.
    tier: 2, skill: 'Management', source: 'BLS SOC 43 (Office and Administrative Support) -- 43-5032 Dispatchers, Except Police, Fire, and Ambulance / 43-5011 Cargo and Freight Agents',
    employers: ['business', 'corporation', 'government'],
  },
  assembler: {
    // Real SOC 51-2092 "Team Assemblers" — the real production-floor
    // role at a manufacturing plant (auto, food/beverage, chemical —
    // the St. Louis-worked-example categories named directly). Major
    // group 51 (Production Occupations), a real BLS group previously
    // mapped to by nothing in this taxonomy. **Checked rather than
    // assumed current**: BLS's own newer OEWS releases report this
    // code combined with 51-2099 "Assemblers and Fabricators, All
    // Other" (combined group, May 2019: 1,371,920 employed, median
    // $32,350/yr) — the last STANDALONE Team Assemblers figure found
    // dates to around the May 2011 survey (952,300 employed), named
    // here rather than cited as current.
    tier: 2, skill: 'Crafting', source: 'BLS SOC 51 (Production Occupations) -- 51-2092 Team Assemblers',
    employers: ['business', 'corporation'],
  },

  // ---- task #232, by direct request: "real social-worker/caseworker/
  // probation-parole-officer occupations". **Checked before assuming
  // this closed an empty SOC major group, and it does not — `preacher`
  // (`labourPacks.SOC_GROUP_BY_OCCUPATION.preacher`) already sits in
  // major group 21 (Community and Social Service), real clergy's own
  // code (21-2011) being part of that same group. These two are a
  // second and third real code ALONGSIDE `preacher` in that group — the
  // identical "a new, distinct real job title sitting alongside an
  // occupation already in that group" relationship `guard`/`warden`/
  // `nurse` already hold in theirs, not a first-time group closure. ---
  caseworker: {
    // Real SOC 21-1021 "Child, Family, and School Social Workers" --
    // O*NET's own alternate-title list for this exact code already
    // includes "Caseworker" and "Case Manager" directly, so "social
    // worker" and "caseworker" are the same real occupation here rather
    // than two invented ones for the same job. `school` is kept
    // alongside `government` because the code's own title names school
    // social work directly, the same "general role, named employer
    // added" shape `clerk`'s own employer list already takes.
    // BLS's entry requirement for this code is a bachelor's degree --
    // the same tier class `teacher` already sits at.
    tier: 3, skill: 'Communication', source: 'BLS SOC 21 (Community and Social Service) -- 21-1021 Child, Family, and School Social Workers',
    employers: ['government', 'school'],
  },
  probationOfficer: {
    // Real SOC 21-1092 "Probation Officers and Correctional Treatment
    // Specialists" -- a distinct, real code in the same major group as
    // `caseworker` above, and deliberately NOT tiered or skilled with
    // `guard`/`officer`/`enforcer`: BLS classifies this occupation under
    // Community and Social Service, not Protective Service, because
    // the real job is interviewing, case management and report-writing
    // against a supervision caseload, not enforcement duty. Employer is
    // `government` only -- probation and parole are government
    // functions in every real jurisdiction, no private-operator
    // minority case the way `guard`'s own header names for corrections.
    tier: 3, skill: 'Communication', source: 'BLS SOC 21 (Community and Social Service) -- 21-1092 Probation Officers and Correctional Treatment Specialists',
    employers: ['government'],
  },

  // ---- task #193, "generate real elite mega-corporations... and
  // security staff" -- checked directly rather than reused: `guard`
  // above is SOC 33-3012, correctional officers specifically
  // (`employers: ['government']`), and `surveillance` is SOC 33-9031,
  // gambling-floor-specific. Neither is the real occupation a
  // warehouse, plant or ordinary corporate office actually employs.
  securityGuard: {
    // Real SOC 33-9032 "Security Guards" -- major group 33
    // (Protective Service), the same group `guard`/`officer`/
    // `enforcer`/`warden`/`firefighter`/`surveillance` already sit
    // in. Tiered WITH `guard`/`surveillance`: BLS's own entry
    // requirement for this code is typically a high-school diploma
    // plus short on-the-job training, the identical grain. Real
    // private security work spans retail, corporate and industrial
    // sites alike, so `business`/`corporation` are both real
    // employers here, plus `government` for the real government-
    // building sites that are not staffed by sworn officers.
    tier: 2, skill: 'Combat', source: 'BLS SOC 33 (Protective Service) -- 33-9032 Security Guards',
    employers: ['business', 'corporation', 'government'],
  },
};

const OCCUPATION_NAMES = Object.keys(OCCUPATIONS);

// ---------------------------------------------------------------------
// Which post makes a place what it is
// ---------------------------------------------------------------------
// **One vocabulary, in one file.** `TRIBE_GROWTH_MISSION_UNLOCK_SYSTEM.
// md` turns on exactly this: "A location's Control Key already
// specifies real specialist requirements (a Hospital needs medical
// experts)... The moment a Tribe recruits someone whose occupation
// matches a nearby location's specialist requirement, that match itself
// becomes the trigger for a new, real, suggested mission." So the
// mapping is read by `worldgen` (to staff an institution with the
// person who defines it), by `control.js` (as a takeover's specialist
// requirement) and by nothing else — and it lives here rather than in
// either, because this project keeps finding the same list written out
// three times with three different spellings.
//
// Not "the highest tier the type employs", which was the first version
// and gave a schoolhouse a manager and a reading room a linguist. A
// tier is not a definition.
const DEFINING_POST = {
  school: 'teacher',
  hospital: 'physician',
  library: 'librarian',
  museum: 'curator',
  research: 'researcher',
  media: 'reporter',
  religion: 'preacher',
  sports: 'athlete',
  gang: 'enforcer',
  military: 'officer',
  government: 'diplomat',
  // `business`, `corporation` and `club` are deliberately absent. A
  // business is not defined by one trade — it is whatever it does — and
  // returning `manager` for all three would assert something about them
  // that is not true. `postFor` returns null and the caller decides.
  //: `business`, `corporation`, `club` → null, on purpose.
};

// ---------------------------------------------------------------------
// Real clergy titles — by direct instruction ("we need to include
// imams"). The mechanical occupation stays the one real `preacher`
// (tier 3, `employers: ['religion']`) for every tradition — a title is
// what the real world calls this post, not a second occupation with
// identical skill/tier/employer fields. Real and generic; no title
// here is specific to any one named congregation.
const CLERGY_TITLES = {
  muslim: 'imam',
  jewish: 'rabbi',
  catholic: 'priest',
  protestant: 'pastor',
  orthodox: 'priest',
  // Nation of Islam's own real internal usage is "Minister" (its
  // mosques are themselves literally named "Mosque," e.g. "Muhammad
  // Mosque No. 2") — a different real title from mainstream Islam's
  // "imam," named here rather than conflated with it.
  'nation-of-islam': 'minister',
};

// Null, not a guessed title, for any tradition not named above —
// including the Moorish Science Temple of America on purpose: its
// post-1929 fragmentation into separate real factions (Kirkman Bey, C.
// Mealy El, Givens El) left no single current title confirmed by the
// research behind this round, and a guessed one would misstate that
// real uncertainty as settled fact.
function clergyTitleFor(traditionKey) {
  return CLERGY_TITLES[traditionKey] ?? null;
}

// The infrastructure the schema defines has no operator column at all,
// so the link from a water plant to the person who runs it has to be
// stated somewhere. §25's own subject list is what names them:
// "plumbing, electrical" at Tier 3 and "engineering" at Tier 4.
//
// Six of `infrastructure.INFRASTRUCTURE_TYPES` are missing here and
// that is the honest answer rather than an omission: roads and bridges
// are built and then stand, and nobody in this engine's occupation
// taxonomy is a road. `postForInfrastructure` returns null for them,
// and `control.js` reads that as "no specialist is required to hold
// it", which is true — an unmanned road is taken by standing on it.
const INFRASTRUCTURE_POST = {
  hospitals: 'physician',
  schools: 'teacher',
  water_systems: 'plumber',
  electricity: 'electrician',
  internet: 'engineer',
  public_safety: 'officer',
  waste_management: 'labourer',
  rail: 'navigator',
};

function postFor(organizationType) {
  return DEFINING_POST[organizationType] ?? null;
}

function postForInfrastructure(infrastructureType) {
  return INFRASTRUCTURE_POST[infrastructureType] ?? null;
}

// ---------------------------------------------------------------------
// The education gate
// ---------------------------------------------------------------------
//: `demographics.EDUCATION_LEVELS` is six rungs — none, basic,
//: secondary, vocational, higher, advanced — and §25 is seven tiers.
//: They are not the same ladder and forcing one onto the other would
//: invent a correspondence, so this is a floor per tier rather than a
//: mapping: the minimum attainment at which a tier becomes reachable.
//: Tiers 1 and 2 ask for nothing, which is what "basic trades" means —
//: you learn them by doing them, which is what `traitDrift` then does.
const TIER_MINIMUM_LEVEL = {
  1: 'none',
  2: 'none',
  3: 'basic',
  4: 'secondary',
  5: 'vocational',
  6: 'higher',
  7: 'advanced',
};

function levelIndex(level) {
  return demographics.EDUCATION_LEVELS.indexOf(level);
}

// Attainment as a number, with unknown kept distinct from none. A
// person with no `education` field at all has not been measured; a
// person at `'none'` has. `Number(null)` is 0 and 0 is `'none'`, which
// is exactly the corollary in CLAUDE.md, so this returns null.
function attainmentOf(npc) {
  if (!npc || npc.education === null || npc.education === undefined) return null;
  const at = levelIndex(npc.education);
  return at === -1 ? null : at;
}

function tierReachable(npc, tier) {
  const at = attainmentOf(npc);
  // Unknown attainment reaches what no schooling reaches, and no more.
  const have = at === null ? 0 : at;
  return have >= levelIndex(TIER_MINIMUM_LEVEL[tier]);
}

// ---------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------

function definitionOf(name) {
  return OCCUPATIONS[name] ?? null;
}

function tierOf(name) {
  const def = definitionOf(name);
  return def ? def.tier : null;
}

function skillOf(name) {
  const def = definitionOf(name);
  return def ? def.skill : null;
}

// Every occupation an organization of this type employs, lowest tier
// first then alphabetical — a stable order, so a caller that wants "the
// least skilled thing this place needs done" can take the first without
// a draw.
function occupationsFor(organizationType) {
  return OCCUPATION_NAMES
    .filter((name) => OCCUPATIONS[name].employers.includes(organizationType))
    .sort((a, b) => OCCUPATIONS[a].tier - OCCUPATIONS[b].tier || (a < b ? -1 : 1));
}

// What this person could hold at this employer, given what they know.
function qualifiedFor(npc, organizationType) {
  return occupationsFor(organizationType).filter((name) => tierReachable(npc, OCCUPATIONS[name].tier));
}

// ---------------------------------------------------------------------
// drawOccupation
// ---------------------------------------------------------------------
// Which position somebody takes. Seeded on the PERSON, which is the
// §88 exception this project already recognises in four places
// (schooling, flashpoints, retellings, distress sales): the draw is
// about them, so their identity is the right seed and re-running it has
// to give the same answer.
//
// **Weighted by tier, and the first version took the top tier the
// person qualified for.** That read like the obvious rule — somebody
// who went to school does not take a labourer's job while a qualified
// post is open — and measured, it built a town of professionals: 28 of
// 54 workers at Tier 4, a mean tier of 3.44, eight engineers and eight
// navigators in a settlement of 153 people, and not one labourer or
// farmer. The mistake is standing rule 12's third clause in a new
// place: attainment says what somebody COULD do, and the number of
// posts at a tier says how many people actually do it. Reading only
// the first makes every educated person a specialist because nothing
// was modelling the second.
//
// So the weight is `1 / tier`, which is a pyramid and not a fitted
// number: an economy has more hands than tradesmen and more tradesmen
// than architects. The only input is §25's own tier index. Measured
// after the change, the same world spreads across Tiers 1-4 with a
// mean near the trades, which is what a recovering civilization looks
// like.
//
// Returns the employer's lowest-tier position when nothing is
// reachable, and null only when the organization type employs nobody at
// all — a `club` or a `religion` with no listed occupation is a real
// answer, not an error.
// ---------------------------------------------------------------------
// Aptitude, and why the constant is 1
// ---------------------------------------------------------------------
// The tier pyramid says how many people do a job. It says nothing about
// WHICH people, so until now the answer was "whoever the seeded cut
// landed on". Measured on a 300-tick world, the mean skill value of the
// job people actually held was **59.1 out of 100** — barely above the
// average trait — in a population where one person's best skill beats
// their worst by 75.7 points. A town of specialists, each doing
// something else.
//
// `APTITUDE_PULL = 1` is not a fitted number. At exactly 1 the weight
// collapses to `value / 50`: the skill relative to the average person's
// skill, which is the same relationship `economy.productivityOf` reads
// for the same reason. Half as likely at half the skill, twice as
// likely at twice it. Any other value would be asserting something
// about how much aptitude matters that nobody has measured.
//
// Swept 0, 0.25, 0.5, 1, 1.5, 2, 3, 5 on the same world, replaying the
// real draw for the real hires at their real employers:
//
//     pull   mean skill of the job held   mean tier   tier 1 share
//     0      59.1                         1.77        53%
//     1      63.5                         1.79        53%
//     3      74.3                         1.90        49%
//
// So it does something (+4.4 points of skill) without overturning the
// pyramid (mean tier 1.77 -> 1.79), which is the trade this file cares
// about. Turning it higher buys more matching by making everybody a
// specialist, and the note above about a town of professionals is
// exactly why that is the wrong direction.
//
// **It still gates nothing.** A weight of 0 at skill 0 means somebody
// with no ability at all is not given that title while another is
// available; it is not a bar on being hired, which stays productivity
// and nothing else, and a pool whose weights all come to zero returns
// its first entry rather than failing.
const APTITUDE_PULL = 1;

function aptitudeWeight(sheet, name) {
  if (!sheet) return 1;
  const skill = OCCUPATIONS[name].skill;
  const value = Number(sheet.skills?.[skill]);
  // **Centred on 50, which is the trait scale's own centre.** Standing
  // rule 12's first clause: a modifier centred anywhere else silently
  // recalibrates the world the day it starts being read. A person flat
  // at 50 across all sixteen skills draws exactly the distribution this
  // function produced before aptitude was a term in it, and
  // `test/occupations.test.js` holds that.
  if (!Number.isFinite(value)) return 1;
  return Math.max(0, 1 + APTITUDE_PULL * ((value - 50) / 50));
}

function drawOccupation(options = {}) {
  const {
    npc = null, organizationType = null, seed = 'world', extra = [],
    worldState = null, metro = null,
  } = options;
  if (!organizationType) return null;

  const all = occupationsFor(organizationType);
  if (all.length === 0) return null;

  const reachable = qualifiedFor(npc, organizationType);
  const pool = reachable.length > 0 ? reachable : [all[0]];
  if (pool.length === 1) return pool[0];

  // **Live traits, never `npc.traits`.** Standing rule 9: the sheet on
  // the NPC object is built once at generation and never refreshed, so
  // weighting on it would sort people by who they were born as and
  // ignore thirty years of work. `worldState` is optional because two
  // callers and every existing test call this without one; without it
  // the aptitude term is 1 for everything and the draw is the old
  // tier-only pyramid.
  const sheet = worldState && npc ? getLiveEntity(worldState, npc.id)?.traits ?? null : null;

  // **A real metro's own employment share, when one is given, in
  // place of the invented `1/tier` pyramid — per occupation, not per
  // pool.** An occupation the real labour market reports no share for
  // (or no metro at all) falls back to `1/tier` exactly as before, so
  // a labour pack covering some but not all of a pool's occupations
  // still produces a usable draw rather than a zeroed-out one.
  const weights = pool.map((name) => {
    const realShare = metro ? labourPacks.employmentShareFor(metro, name) : null;
    const base = realShare ?? (1 / OCCUPATIONS[name].tier);
    return base * aptitudeWeight(sheet, name);
  });
  const total = weights.reduce((sum, wt) => sum + wt, 0);
  let cut = seededDraw([seed, 'occupation', npc ? npc.id : 0, ...extra]) * total;
  for (let i = 0; i < pool.length; i += 1) {
    cut -= weights[i];
    if (cut <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

// ---------------------------------------------------------------------
// Reading it back off a world
// ---------------------------------------------------------------------

function employmentOf(worldState, entityId) {
  return (worldState.employmentRecords || [])
    .find((r) => r.entity_id === entityId && r.status === 'active') ?? null;
}

// The occupation somebody currently holds, or null if they hold no job
// or hold an untitled one. Untitled is possible on purpose: a restored
// world from before this file existed has `position: null` on every
// record, and reporting those as some default occupation would be
// inventing a fact about a person.
function occupationOf(worldState, entityId) {
  const record = employmentOf(worldState, entityId);
  if (!record) return null;
  const name = record.position ?? null;
  return name && OCCUPATIONS[name] ? name : null;
}

// Everybody in the world holding this occupation. `within` narrows to a
// community when given, which is what a composition check needs — the
// engineers three cities away are not going to help take this building.
function holdersOf(worldState, name, options = {}) {
  const { communityId = undefined, cityId = undefined } = options;
  const out = [];
  for (const record of worldState.employmentRecords || []) {
    if (record.status !== 'active' || record.position !== name) continue;
    const npc = (worldState.npcs || []).find((n) => n.id === record.entity_id);
    if (!npc) continue;
    if (communityId !== undefined && npc.communityId !== communityId) continue;
    if (cityId !== undefined) {
      // `communities.city_id`, not `cityId` — the community row uses the
      // schema's own snake_case for this one field while the NPC uses
      // `communityId`, and `statistics.contextFor` reads it the same way.
      const community = (worldState.communities || []).find((c) => c.id === npc.communityId);
      if (!community || community.city_id !== cityId) continue;
    }
    out.push(npc);
  }
  return out;
}

// ---------------------------------------------------------------------
// describeOccupations
// ---------------------------------------------------------------------
// The measurement, not a rollup — how many of the taxonomy's positions
// a world actually fills, which is the number that would have caught
// the empty `position` column on day one.
function describeOccupations(worldState) {
  const held = new Map();
  let titled = 0;
  let untitled = 0;
  for (const record of worldState.employmentRecords || []) {
    if (record.status !== 'active') continue;
    const name = record.position ?? null;
    if (name && OCCUPATIONS[name]) {
      titled += 1;
      held.set(name, (held.get(name) ?? 0) + 1);
    } else {
      untitled += 1;
    }
  }
  const tiers = {};
  for (const [name, count] of held) {
    const tier = OCCUPATIONS[name].tier;
    tiers[tier] = (tiers[tier] ?? 0) + count;
  }
  return {
    defined: OCCUPATION_NAMES.length,
    held: held.size,
    titled,
    untitled,
    byOccupation: Object.fromEntries([...held].sort((a, b) => b[1] - a[1])),
    byTier: tiers,
    meanTier: titled === 0 ? null : Math.round(
      ([...held].reduce((sum, [name, count]) => sum + OCCUPATIONS[name].tier * count, 0) / titled) * 100,
    ) / 100,
  };
}

module.exports = {
  KNOWLEDGE_TIERS,
  TIER_COUNT,
  OCCUPATIONS,
  OCCUPATION_NAMES,
  DEFINING_POST,
  INFRASTRUCTURE_POST,
  CLERGY_TITLES,
  clergyTitleFor,
  postFor,
  postForInfrastructure,
  TIER_MINIMUM_LEVEL,
  attainmentOf,
  tierReachable,
  definitionOf,
  tierOf,
  skillOf,
  occupationsFor,
  qualifiedFor,
  drawOccupation,
  employmentOf,
  occupationOf,
  holdersOf,
  describeOccupations,
};
