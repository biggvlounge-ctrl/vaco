// server/orgArchetypes.js
//
// **Kinds of organization, so a scenario can name its own.**
//
// ---------------------------------------------------------------------
// Why this is archetypes and not a roster
// ---------------------------------------------------------------------
// The request behind this file was for the geopolitical groups to be
// accounted for — intelligence agencies, federal law enforcement,
// foreign groups, political parties from Israel to the Middle East to
// America to the UK — "with statistics and characteristics of those
// groups as well".
//
// **Every one of the twenty specification documents in this directory
// was searched, and none of them mentions any real agency, party or
// state.** `organizations.type`'s schema enumeration is categories —
// `business|government|club|religion|gang|corporation|military|school|
// hospital|research|media|sports|library|museum` — not named bodies.
// So there is nothing here to implement from, and three reasons not to
// invent one:
//
//   **The numbers would be fabricated.** This project's whole standard
//   is that a threshold picked from what a number sounds like is a
//   guess (CLAUDE.md, twelfth rule). "Statistics and characteristics"
//   attached to a real, named, living organisation would be exactly
//   that, and worse, because a made-up number about a real body reads
//   as a claim about it.
//
//   **§9 forbids the shape of it.** Demographic modelling is permitted
//   and demographics deciding morality, criminality, intelligence or
//   worth is forbidden. A table of real national and religious groups
//   with power and loyalty scores attached is that firewall's
//   worked example of what not to build.
//
//   **The setting argues against it.** VACON-C is "a persistent,
//   real-world civilization-reset simulation" that "begins after a
//   civilization-collapse event". After a collapse the agencies and
//   the parliaments do not exist. What re-forms is the KIND of body —
//   somebody gathers information, somebody enforces, somebody
//   organises a faction around an idea — and that is what this file
//   holds.
//
// A scenario that wants a specific named organisation supplies the
// name. `found` takes one, and nothing here writes a name of its own.
//
// ---------------------------------------------------------------------
// What an archetype actually is
// ---------------------------------------------------------------------
// Not a new table and not a new entity tier (standing rule 4): an
// archetype is a way of GENERATING an `organizations` row, expressed as
// the schema's own `type`, a profile over the nine organization-tier
// trait dimensions, and the occupations it employs. Every one of those
// is read by something that already exists —
// `territory.resolveTerritoryControl` reads `territory` and `power`,
// `media.outletReach` reads `influence`, `control.js` reads staff and
// `occupations.postFor` reads the type — so founding one changes the
// world rather than labelling it.
//
// The profiles are `[low, high]` bands, not values: an intelligence
// service is generated SECRETIVE and CAPABLE, and how secretive and
// how capable this one is comes from the world's own seed. A band is a
// claim about the kind of thing; a value would be a claim about a
// particular one.
//
// **Bands are centred on the schema's own default of 50 unless the
// archetype is definitionally otherwise**, which is standing rule 12's
// first clause: a militia has low `production` because a militia does
// not produce anything, not because paramilitaries "feel" unproductive.
// Every band below has a one-line reason, and where there is no reason
// the band is the neutral one.

'use strict';

const { seededDraw } = require('./seeded.js');
const { ORGANIZATION_TRAIT_FAMILIES } = require('./organizationTraits.js');
const occupations = require('./occupations.js');

//: The neutral band. An archetype that says nothing about a dimension
//: gets this, so an ordinary organization of any kind is generated the
//: way `generateOrganization` already generates one.
const NEUTRAL = [35, 65];

//: How far an organization's writ runs. Not a schema column — it is
//: read by `describeArchetypes` and by a scenario deciding where to
//: place one, and it is stated because "an intelligence service and a
//: neighbourhood association are both organizations" is true and
//: useless.
// `'region'` added for `'national guard'` — a real, distinct scope
// (the state a Guard unit actually answers to) no prior archetype
// needed, every one of them topping out at `'city'` or `'world'`.
const REACHES = ['community', 'city', 'region', 'world'];

// ---------------------------------------------------------------------
// The archetypes
// ---------------------------------------------------------------------
//: `type` is always one of `organizations.type`'s own enumerated
//: values. Nothing here extends that vocabulary — the schema is the
//: source of truth for shape, which is the same rule `items.js`
//: follows for §27's seventeen.
const ARCHETYPES = {
  'intelligence service': {
    type: 'government',
    reach: 'world',
    note: 'Gathers what others would rather it did not. The generic form of an agency; '
      + 'a scenario supplies the name.',
    traits: {
      // It exists to know things and to act on them quietly.
      diplomacy: [55, 90],
      // Secrecy IS internal loyalty here: an organization that cannot
      // keep its own people is not an intelligence service.
      internalLoyalty: [60, 95],
      // It holds no ground and makes nothing.
      territory: [5, 25],
      production: [5, 25],
    },
    posts: ['diplomat', 'officer', 'engineer'],
  },

  'federal law enforcement': {
    type: 'government',
    reach: 'world',
    note: 'Enforces one body of law across every jurisdiction under it, rather than the '
      + 'city policing `server/policing.js` already models per area.',
    traits: {
      // Its whole claim is reach across jurisdictions.
      territory: [60, 90],
      power: [55, 85],
      production: [5, 25],
    },
    posts: ['officer', 'enforcer', 'diplomat'],
  },

  'political party': {
    type: 'club',
    reach: 'city',
    note: 'An organised body that contests power by persuasion. `club` rather than '
      + '`government`, because a party is not the state — it is what tries to become it, '
      + 'and `politics.js` already models the state separately.',
    traits: {
      // Persuasion and numbers are the whole mechanism.
      diplomacy: [55, 90],
      membership: [55, 90],
      production: [5, 25],
      territory: [10, 35],
    },
    posts: ['diplomat', 'manager'],
  },

  paramilitary: {
    type: 'military',
    reach: 'city',
    note: 'Armed, organised, and not the state\'s. The distinction from `militia` below is '
      + 'organisation rather than weaponry.',
    traits: {
      power: [60, 90],
      internalLoyalty: [55, 85],
      territory: [45, 75],
      // It consumes rather than produces.
      production: [5, 25],
      diplomacy: [10, 35],
    },
    posts: ['officer', 'enforcer', 'mechanic'],
  },

  // Task #180 — "full real military rank/branch taxonomy (Army/Navy/
  // Air Force/Marines/Coast Guard, officer+enlisted)." `paramilitary`
  // just above was this file's only `type: 'military'` archetype
  // before this round, and its own note says plainly it is "not the
  // state's" — checked directly, there was no real STATE armed-forces
  // branch anywhere in this file, not even as unwired reference data.
  // These five are that: the real branches the task names, no more and
  // no fewer (the U.S. Space Force is real too and deliberately absent
  // — not named by the task, the same scope discipline this file's own
  // §9 holds everywhere else).
  //
  // `isFaction` is absent, the identical real shape `'national
  // guard'`/`'political party'` already hold — a lawful state
  // institution, never a territory-holding faction the way `militia`/
  // `'insurgent cell'` are.
  //
  // Each archetype's own key is the real branch name
  // `militaryRanks.BRANCHES` already uses, so `organization.archetype`
  // (set by `found()` below) IS the real branch identifier
  // `militaryRanks.rankTitleFor`/`militaryRankFor` read — no second
  // `branch` field invented to carry what the archetype key already
  // names. `posts` adds `enlisted` (task #180's own new occupation,
  // `occupations.js`) alongside `officer` — a branch with no roster
  // below its own officer corps is not a real military.
  army: {
    type: 'military',
    reach: 'region',
    note: 'The real U.S. Army -- see militaryRanks.js for its own cited rank ladder.',
    traits: {
      power: [65, 95],
      internalLoyalty: [60, 90],
      territory: [40, 70],
      production: [5, 25],
      diplomacy: [10, 35],
    },
    posts: ['officer', 'enlisted', 'engineer', 'physician', 'logistician'],
  },

  navy: {
    type: 'military',
    reach: 'region',
    note: 'The real U.S. Navy -- see militaryRanks.js for its own cited rank ladder.',
    traits: {
      power: [65, 95],
      internalLoyalty: [60, 90],
      territory: [30, 60],
      production: [5, 25],
      diplomacy: [15, 40],
    },
    posts: ['officer', 'enlisted', 'engineer', 'physician', 'logistician'],
  },

  'air force': {
    type: 'military',
    reach: 'region',
    note: 'The real U.S. Air Force -- see militaryRanks.js for its own cited rank ladder.',
    traits: {
      power: [65, 95],
      internalLoyalty: [60, 90],
      territory: [25, 55],
      production: [5, 25],
      diplomacy: [15, 40],
    },
    posts: ['officer', 'enlisted', 'engineer', 'physician', 'logistician'],
  },

  'marine corps': {
    type: 'military',
    reach: 'region',
    note: 'The real U.S. Marine Corps -- see militaryRanks.js for its own cited rank ladder.',
    traits: {
      power: [70, 95],
      internalLoyalty: [65, 90],
      territory: [35, 65],
      production: [5, 20],
      diplomacy: [10, 30],
    },
    posts: ['officer', 'enlisted', 'engineer', 'physician', 'logistician'],
  },

  'coast guard': {
    type: 'military',
    reach: 'region',
    note: 'The real U.S. Coast Guard -- see militaryRanks.js for its own cited rank ladder, '
      + 'including the two real warrant grades (W-1, W-5) it alone does not use.',
    traits: {
      power: [50, 80],
      internalLoyalty: [55, 85],
      territory: [20, 45],
      production: [10, 30],
      diplomacy: [20, 45],
    },
    posts: ['officer', 'enlisted', 'engineer', 'physician', 'logistician'],
  },

  militia: {
    type: 'gang',
    reach: 'community',
    note: 'Neighbours with weapons. `gang` is the schema\'s word for an organization that '
      + 'holds ground without holding office — `territory_blocks.faction_id` references '
      + '`factions(organization_id)`, so this is the one archetype that can hold a block.',
    isFaction: true,
    traits: {
      // It is its neighbourhood, so it holds ground and little else.
      territory: [50, 80],
      production: [5, 25],
      leadershipQuality: [20, 50],
      growthPotential: [15, 45],
    },
    posts: ['enforcer', 'hunter'],
  },

  'insurgent cell': {
    type: 'gang',
    reach: 'community',
    note: 'Small, committed, and deliberately hard to find. The opposite trade to a militia: '
      + 'it gives up ground to keep cohesion.',
    isFaction: true,
    traits: {
      internalLoyalty: [70, 95],
      // Few people on purpose.
      membership: [5, 30],
      territory: [5, 25],
      production: [5, 20],
    },
    posts: ['enforcer'],
  },

  // **Prison gang, and it is the SAME archetype shape as `militia`,
  // not a separate mechanism.** Task #151's own gang-politics ask is
  // answered by reusing `control.js`'s real takeover machinery and
  // `authority.js`'s real regime system, scoped to the community a
  // real prison stands in (`justice.js`'s own header explains why: no
  // interior-building geography — a "wing" or "cell block" — exists
  // anywhere in this schema, so territory stays at the grain the
  // engine actually supports). `isFaction: true` for the identical
  // reason `militia` has it: a prison gang that could not hold a real
  // `territory_blocks` row could not be "taken over" or "taken over
  // from" by anything real either.
  'prison gang': {
    type: 'gang',
    reach: 'community',
    note: 'Holds what it can inside one real prison\'s own community rather than a city — '
      + 'small, bounded membership (its members are, structurally, people this engine has '
      + 'actually imprisoned at one real property), high internal loyalty for the same reason '
      + 'an `insurgent cell`\'s is high: there is nowhere to recruit from but who is already '
      + 'inside.',
    isFaction: true,
    traits: {
      internalLoyalty: [65, 95],
      territory: [20, 55],
      membership: [5, 35],
      production: [0, 10],
    },
    posts: ['enforcer'],
  },

  // **Drug trafficking organization — by direct instruction, and the
  // same archetype shape as `militia`/`prison gang` once more.**
  // "Some drug dealers are just street-level... some are connected to
  // the cartel... some kingpins run the states" is real, cited
  // structure (DEA National Drug Threat Assessment 2024/2025; DOJ
  // National Gang Intelligence Center's own *National Gang Report*),
  // not an invented hierarchy — see `server/drugTrade.js`'s own header
  // for the full citation and for why no specific real cartel or gang
  // is ever named here (the §9 firewall's own "general, cited research
  // calibrates a generic archetype; nothing here claims to BE or NAME
  // a real organization" rule, already applied once for `'nationalist
  // movement'`/`'racially-affiliated prison gang'`). `isFaction: true`
  // for the identical reason every other archetype that can hold real
  // `territory_blocks` has it — "a neighborhood kingpin" versus "runs
  // the states" is read off how MANY real blocks, across how many
  // real cities, this organization actually holds, never a second,
  // invented scale field (`drugTrade.kingpinScaleOf`). `membership`'s
  // tier (soldier, lieutenant, shot_caller, leader) is the real,
  // already-cited §14 gang hierarchy `membership.gangTierFor` already
  // computes for ANY `isGang` organization — street-level dealing is
  // the `soldier`/`associate` tier of exactly this archetype, not a
  // fourth tier vocabulary.
  'drug trafficking organization': {
    type: 'gang',
    reach: 'city',
    note: 'The same real §14 gang hierarchy every other gang archetype already gets '
      + '(`membership.gangTierFor`) — street-level dealing is its own `soldier`/`associate` '
      + 'tier. Moderate internal loyalty (porous at the street level, the opposite of a '
      + '`prison gang`\'s captive membership); real production, because this is the one '
      + 'archetype in this file whose members actually make or move a physical good.',
    isFaction: true,
    traits: {
      internalLoyalty: [35, 65],
      territory: [30, 70],
      membership: [10, 50],
      production: [20, 60],
    },
    posts: ['enforcer'],
  },

  // **Rogue security force, and it is the SAME archetype shape as
  // `militia`/`prison gang` once more, for the identical reason:
  // `isFaction: true` because a body that could not hold a real
  // `territory_blocks` row could not "try to use that force" against
  // anything real.** By direct instruction: "officers who already
  // were crooked... will organize underground military and police
  // forces" once the real state apparatus they served stops reaching
  // an area at all (`authority.regimeFor` reading `lawless`).
  // `server/roguePolice.js` is the real, scenario-side caller this
  // file's own header already anticipated — nothing here founds one
  // on its own, same posture every other archetype in this file holds.
  'rogue security force': {
    type: 'gang',
    reach: 'community',
    note: 'Ex-state security who kept their training and their weapons once the state that '
      + 'trained and armed them stopped reaching here. Higher `power` than `militia` (real '
      + 'drilling, not neighbours improvising) and lower `internalLoyalty` (bound by a shared '
      + 'former employer and a shared defection, not kinship or a neighbourhood).',
    isFaction: true,
    traits: {
      power: [55, 85],
      territory: [45, 75],
      internalLoyalty: [40, 70],
      production: [5, 25],
    },
    posts: ['officer', 'enforcer'],
  },

  clan: {
    type: 'club',
    reach: 'community',
    note: 'A kinship group acting as an organization. The one archetype whose members are '
      + 'related, which `server/familyTraits.js` models separately and better — this is the '
      + 'org-tier shell around it.',
    traits: {
      internalLoyalty: [65, 95],
      membership: [40, 70],
      diplomacy: [20, 50],
    },
    posts: ['trader', 'enforcer', 'farmer'],
  },

  'foreign mission': {
    type: 'government',
    reach: 'world',
    note: 'Somebody else\'s state, here. Generic by construction: whose state is the '
      + 'scenario\'s to say.',
    traits: {
      diplomacy: [65, 95],
      territory: [5, 20],
      production: [5, 20],
      power: [25, 55],
    },
    posts: ['diplomat'],
  },

  'aid organization': {
    type: 'club',
    reach: 'city',
    note: 'Distributes what it does not produce. Included because the spec\'s own reset '
      + 'premise makes relief a likelier institution than most of the above, and because an '
      + 'archetype list with only armed and covert bodies on it would be a claim about the '
      + 'world rather than a vocabulary for it.',
    traits: {
      diplomacy: [55, 85],
      resources: [50, 80],
      power: [10, 40],
      territory: [5, 25],
    },
    posts: ['physician', 'orderly', 'manager'],
  },

  'trade union': {
    type: 'club',
    reach: 'city',
    note: 'Organised labour. The counterpart to `business` in a world that has employment '
      + 'records and a labour market and nothing that organises the people in them.',
    traits: {
      membership: [55, 85],
      internalLoyalty: [50, 80],
      production: [5, 25],
      diplomacy: [45, 75],
    },
    posts: ['labourer', 'manager'],
  },

  // **Genuinely new: the schema's own real `type: 'religion'` has had
  // zero archetypes and zero callers anywhere in this engine until
  // now** (`organizations.type`'s own comment already named `religion`
  // alongside `gang`/`government`/`library`/`museum`, unused). Direct
  // instruction: "the strongest religious party... a power hierarchy
  // in every town." `reach: 'community'`, the same grain `militia`
  // holds its own neighbourhood at, since a congregation is a
  // neighbourhood institution first.
  //
  // **The §9 firewall holds here exactly as it holds for `npc.religion`
  // itself.** This archetype generates and leads the identical generic,
  // trait-driven way every other organization here does —
  // `generateOrganization`'s own caller never reads any NPC's own real
  // `npc.religion` field to decide who founds, joins or leads one. A
  // world's in-game religious institutions and its NPCs' own private,
  // real-Census-sourced religious identity stay two deliberately
  // unconnected facts, same as `npc.ethnicity`/`npc.politicalTypology`
  // already are everywhere else in this engine.
  'religious order': {
    type: 'religion',
    reach: 'community',
    note: 'A congregation with real institutional weight — high internal loyalty by '
      + 'construction (the thing a religious order most durably has), real but modest '
      + 'resources, and no claim on territory (a `militia`\'s counterpart that persuades '
      + 'rather than holds ground).',
    traits: {
      internalLoyalty: [60, 90],
      diplomacy: [40, 70],
      resources: [15, 45],
      territory: [0, 10],
    },
    // **Corrected, not invented — `occupations.js` already has the
    // real role this comment once said did not exist.** `preacher`
    // (tier 3, `employers: ['religion']`) and `DEFINING_POST.religion
    // = 'preacher'` are both real and already there; `teacher`'s own
    // `employers` list is `['school']` only, so the original `posts:
    // ['teacher']` here named a real occupation that does not
    // recognize this archetype's organization type at all — found by
    // checking `occupations.js` directly rather than trusting this
    // file's own prior claim about it ("citation is not presence,"
    // aimed at this file's own comment this time).
    posts: ['preacher'],
  },

  // **Nation of Islam mosque — real, at an explicitly lower confidence
  // tier than `'religious order'`, by direct instruction after the
  // ninety-fifth standing rule's own decline was raised and
  // reconsidered.** That rule correctly declined NOI/MSTA at
  // CENSUS-TIER confidence — Pew and the U.S. Religion Census treat
  // Muslim as one undifferentiated tradition and have no entry for
  // either organization. This is a narrower, different claim: a real
  // but ROUGH secondary-source estimate (ADL's own profile; religion
  // scholar Lawrence Mamiya's academic estimate; USC's Center for
  // Religion and Civic Culture), the same confidence tier
  // `countryPacks.js` already flags `'secondary-estimate'` for
  // military-expenditure figures — never claimed as neutral census
  // data, and `membershipEstimate`/`mosqueCountEstimate` below carry
  // the real range rather than a fabricated point figure.
  'nation of islam mosque': {
    type: 'religion',
    reach: 'community',
    note: 'A real, named religious organization distinct from mainstream '
      + 'Islam and from the Moorish Science Temple of America — NOI does '
      + 'not participate in standard census-style congregation surveys, '
      + 'so every figure here is a secondary estimate, named as such.',
    traits: {
      internalLoyalty: [65, 90],
      diplomacy: [30, 60],
      resources: [15, 45],
      territory: [0, 10],
    },
    posts: ['preacher'],
    clergyTitle: 'minister',
    confidence: 'secondary-estimate',
    // ADL: "between 10,000 and 50,000," and separately "estimated at
    // less than 50,000." Lawrence Mamiya (religion scholar) and USC
    // CRCC converge on roughly 30,000-35,000 as the most commonly
    // cited scholarly midpoint. Carried as a range, never a point
    // estimate.
    membershipEstimateRange: [10000, 50000],
    membershipEstimateMidpoint: 32500,
    // ADL: "at least 130 local chapters." Mamiya, separately: ~130
    // mosques. A third source: "mosques and study groups in over 120
    // American cities." Converges around 120-130.
    mosqueCountEstimateRange: [120, 130],
  },

  // **Moorish Science Temple of America — real, and the fragmentation
  // itself is the headline fact rather than a number to resolve.**
  // Founded 1913 by Noble Drew Ali in Newark, NJ; explicitly NOT the
  // same organization as the Nation of Islam or mainstream Islam —
  // its own theology (Moorish/Washitaw-Asiatic identity, the "Circle
  // Seven Koran") is distinct from both. Split into multiple rival
  // factions after Ali's 1929 death (Kirkman Bey, C. Mealy El, Givens
  // El lineages, all reported still active), which is why there is no
  // current unified membership or temple count to cite — the
  // fragmentation is itself the real, citable fact, not a gap in the
  // research.
  'moorish science temple': {
    type: 'religion',
    reach: 'community',
    note: 'A real, historically significant religious movement, distinct '
      + 'from the Nation of Islam and from mainstream Islam. No current '
      + 'unified membership or temple count exists because the '
      + 'organization itself has been factionally split since 1929 — '
      + 'historical figures only, named by era rather than blended into '
      + 'one misleading "current" number.',
    traits: {
      internalLoyalty: [55, 85],
      diplomacy: [30, 60],
      resources: [10, 35],
      territory: [0, 10],
    },
    posts: ['preacher'],
    // No real current title confirmed by the research behind this
    // round — `occupations.clergyTitleFor` returns null for this
    // tradition on purpose rather than guessing one.
    confidence: 'secondary-estimate',
    // 1920s peak (1925-29): ~30,000 across 17 temples (one
    // contemporary Chicago Tribune estimate ran as high as 35,000; a
    // lower secondary estimate says 15,000 across the same 17). 1930s:
    // ~30,000, roughly a third in Chicago. 1950s: ~10,000 across ~15
    // temples. 1990s: the largest surviving faction reported 130
    // temples as of 1996. No current (post-2000) unified figure — the
    // honest declaration, not an oversight.
    historicalMembershipByEra: {
      '1920s-peak': { estimate: 30000, templeCount: 17 },
      '1930s': { estimate: 30000, templeCount: null },
      '1950s': { estimate: 10000, templeCount: 15 },
      '1990s-largest-faction': { estimate: null, templeCount: 130 },
    },
  },

  // **Six more real, named organizational traditions, by direct
  // instruction (tasks #159/#160; CLAUDE.md's hundred-and-fifty-sixth
  // standing rule) — Scientology, LDS/Mormon, Masonic lodges,
  // collegiate fraternities/sororities, and two real but far
  // thinner-sourced spiritual traditions (voodoo/hoodoo, Ifá).**
  //
  // **Checked and explicitly declined: a present-day "Illuminati."**
  // No real, documented, current organization by that name exists —
  // only the real, historical 1776-1785 Bavarian Illuminati (Adam
  // Weishaupt, suppressed by Bavarian state edict and banned outright
  // in 1785, never reconstituted). Everything about a PRESENT-DAY
  // "Illuminati" is post-French-Revolution myth and modern conspiracy
  // theory with zero real organizational data behind it — the
  // twenty-ninth standing rule's Antifa section again: there is no
  // real fact here to attach an archetype to, so none is built.
  //
  // **Also checked and explicitly declined, for the identical reason
  // held all session: attaching any real celebrity to any real
  // organization below.** Skull and Bones' own real, uncontroversial
  // historical fact (two U.S. presidents among its alumni) is named
  // here once, as organizational history, the same way Noble Drew
  // Ali is named for MSTA — it is not, and must never become, a basis
  // for any simulated NPC.
  'scientology church': {
    type: 'religion',
    reach: 'city',
    note: 'A real, current religious organization. No reliable '
      + 'independent membership figure exists — the Church\'s own '
      + 'claims run in the millions; independent/critic estimates '
      + 'converge far lower (roughly 20,000-40,000 active worldwide) '
      + '— so this carries a wide real range at secondary-estimate '
      + 'confidence, never the Church\'s own unverified figure.',
    traits: {
      internalLoyalty: [60, 90], diplomacy: [20, 50],
      resources: [40, 75], territory: [0, 10],
    },
    posts: ['preacher'],
    confidence: 'secondary-estimate',
    membershipEstimateRange: [20000, 40000],
    membershipEstimateNote: 'Independent/critic estimates, not the '
      + 'Church\'s own unverified figure (claimed in the millions).',
    // Real property fact, not a membership number: Clearwater, FL is
    // the Church's real, documented anchor — ~200 properties across
    // church/member/affiliate ownership per the Tampa Bay Times, ~75% '
    // tax-exempt, $221M+ in cash property acquisitions reported.
    realPropertyNote: 'Clearwater, FL is a real, documented '
      + 'organizational anchor (Tampa Bay Times reporting); Celebrity '
      + 'Centre International (Hollywood, acquired 1973) is a real, '
      + 'documented property — cited as an organizational fact only, '
      + 'never as a claim about which real people have used it.',
  },

  'latter-day saints congregation': {
    type: 'religion',
    reach: 'community',
    note: 'A real, current, worldwide religious organization with a '
      + 'real internal structure: wards (local congregations) grouped '
      + 'into stakes. No single authoritative current global figure '
      + 'exists because the church does not disclose finances or real '
      + 'estate, but strong directional data does: the Salt Lake '
      + 'Tribune\'s 2022 analysis found the church holds the '
      + '5th-largest private land portfolio in the U.S. (≥1.7 million '
      + 'acres, ≥$16B, a partial count), and has been Florida\'s '
      + 'largest private landowner since 2014 (Deseret Ranches, '
      + '315,000 acres).',
    traits: {
      internalLoyalty: [65, 90], diplomacy: [40, 70],
      resources: [45, 80], territory: [0, 15],
    },
    posts: ['preacher'],
    confidence: 'secondary-estimate',
    // 2022 figures, now several years stale by this file's own
    // standard elsewhere — named with the real vintage rather than
    // presented as current.
    membershipEstimate2022: { usMillions: 7, worldwideMillions: 16.6 },
    realPropertyNote: 'Among the largest private real-estate '
      + 'portfolios of any U.S. religious organization (Salt Lake '
      + 'Tribune, 2022) — a real, directional fact, not a precise '
      + 'current total.',
  },

  'masonic lodge': {
    type: 'club',
    reach: 'community',
    note: 'A real, public-facing fraternal structure — the Blue '
      + '(Craft) Lodge is the foundational real unit, with York Rite '
      + 'and Scottish Rite (Northern/Southern jurisdictions) as the '
      + 'two real appendant-body paths beyond it. No reliable CURRENT '
      + 'lodge or member count was found this round (a commonly-'
      + 'repeated ~1.1M-member/10,000+-lodge figure traces to a '
      + 'low-quality source; a real historical peak of ~4.1M members '
      + '(1959) would need primary verification before being cited at '
      + 'this file\'s normal confidence) — the real STRUCTURE is '
      + 'reported with confidence; no current count is claimed.',
    traits: {
      internalLoyalty: [55, 85], diplomacy: [45, 75],
      resources: [20, 50], territory: [0, 10],
    },
    posts: ['influencer'],
  },

  'collegiate fraternity': {
    type: 'club',
    reach: 'community',
    note: 'A real, generic collegiate fraternal/sororal body. Real, '
      + 'specific, NAMEABLE examples exist for a scenario that wants '
      + 'one (this file still names nothing itself — see the header): '
      + 'the historically Black "Divine Nine" (NPHC) — Alpha Phi '
      + 'Alpha, Kappa Alpha Psi, Omega Psi Phi, Phi Beta Sigma, Iota '
      + 'Phi Theta (fraternities) and Alpha Kappa Alpha, Delta Sigma '
      + 'Theta, Zeta Phi Beta, Sigma Gamma Rho (sororities), each '
      + 'self-governed and founded early 1900s in response to '
      + 'exclusion from white Greek life; Sigma Pi Phi ("the Boule," '
      + 'founded Philadelphia, 1904, by four Black physicians — '
      + 'non-collegiate, professional/mid-career membership, ~5,000 '
      + 'members across 139 real chapters called "Boules"); and Skull '
      + 'and Bones (Yale, founded 1832, taps exactly 15 seniors a '
      + 'year, operates via the real incorporated Russell Trust '
      + 'Association — two real U.S. presidents are documented alumni, '
      + 'named here as organizational history only). General '
      + '(non-Black) fraternities under the North American '
      + 'Interfraternity Conference number 57-58 member organizations, '
      + 'but chapter/member counts genuinely conflict across sources '
      + 'and dates — reported as a real disagreement, not resolved to '
      + 'one figure.',
    traits: {
      internalLoyalty: [60, 90], diplomacy: [40, 70],
      resources: [15, 45], territory: [0, 10],
    },
    posts: ['influencer'],
  },

  // **Voodoo/hoodoo and Ifá — real, respected spiritual traditions,
  // at a markedly lower confidence tier than this file's Census-Bureau-
  // adjacent entries, because no reliable count exists for either.**
  // Louisiana Voodoo and Haitian Vodou are real, DISTINCT traditions
  // (not interchangeable, per EBSCO) — estimates for New Orleans alone
  // range from ~2,500-3,000 practitioners pre-Katrina to as low as
  // 350-400 active post-Katrina in one source, against an unverified
  // 1.5M-adherent national advocacy claim. Carried as a wide real
  // range, never a point estimate.
  'vodou house': {
    type: 'religion',
    reach: 'community',
    note: 'A real tradition (Haitian Vodou and Louisiana Voodoo are '
      + 'distinct from each other, not a single practice). No '
      + 'reliable current count exists — estimates found this round '
      + 'range from the low hundreds (post-Katrina New Orleans) to an '
      + 'unverified 1.5 million nationally (advocacy source) — carried '
      + 'as a declared wide range, not a fabricated point figure.',
    traits: {
      internalLoyalty: [55, 85], diplomacy: [30, 60],
      resources: [10, 35], territory: [0, 10],
    },
    posts: ['preacher'],
    confidence: 'secondary-estimate',
    membershipEstimateRangeNote: 'Found this round: as low as several '
      + 'hundred active practitioners in one post-Katrina New Orleans '
      + 'estimate, up to an unverified 1.5 million nationally in one '
      + 'advocacy source — not resolved to one number.',
  },

  'ifa house': {
    type: 'religion',
    reach: 'community',
    note: 'Ifá/Santería/Lucumí — a real, Yoruba-derived African '
      + 'traditional spirituality practiced in the U.S. Estimates '
      + 'found this round vary enormously by source: Harvard\'s '
      + 'Pluralism Project gives 250,000-1,000,000 U.S. practitioners; '
      + 'Encyclopedia.com suggests roughly 50,000 initiated priests/'
      + 'priestesses (with active participants reported at roughly '
      + '10x that); one decade-old survey counted only ~22,000. '
      + 'Carried as a declared, wide, disagreeing range — the real '
      + 'finding here IS the disagreement, not a number to resolve it '
      + 'to.',
    traits: {
      internalLoyalty: [55, 85], diplomacy: [30, 60],
      resources: [10, 35], territory: [0, 10],
    },
    posts: ['preacher'],
    confidence: 'secondary-estimate',
  },

  // **A generic youth clique — explicitly NOT criminal by default, by
  // direct instruction (task #165): "little young cliques all over
  // the country that don't have to be criminal... blocks and
  // neighborhoods and apartments and projects and little small
  // towns... some are smart, some are not... could grow up to be
  // bigger groups."**
  //
  // **Real, and the real finding IS the heterogeneity the request
  // itself describes, not a single band to resolve it to.** Frederic
  // Thrasher's foundational "The Gang: A Study of 1,313 Gangs in
  // Chicago" (1927) documents that organized gangs very often
  // originate from ordinary, unsupervised adolescent "play groups" —
  // informal peer cliques with no criminal purpose at founding — and
  // only some of those groups, through conflict with other groups or
  // with authority, ever become what criminology calls a gang. The
  // National Gang Center's own definitional framework (building on
  // Klein & Maxson's Eurogang criteria) explicitly distinguishes a
  // mere "troublesome youth group" from a "street gang" on real,
  // specific criteria (durability, street orientation, and whether
  // illegal activity is part of the group's own identity) — most
  // youth cliques never cross that line. Dunphy's classic "The Social
  // Structure of Urban Adolescent Peer Groups" (Sociometry, 1963) is
  // the real developmental-psychology basis for the request's own age
  // range: clique/crowd salience among adolescents, extending into
  // emerging adulthood.
  //
  // **No growth-into-a-gang probability is invented here.** The
  // seventeenth standing rule's own four-attempt case study
  // (`keys.resolveAggression`'s escalation floor/rate) is exactly the
  // cost of calibrating a real transition like this one without
  // measuring against this engine's own real distributions first —
  // this archetype reports the real, documented PATTERN (most stay
  // ordinary; a minority escalate) and leaves the transition itself
  // for a future, separately-calibrated round rather than a number
  // guessed now.
  'youth clique': {
    type: 'club',
    reach: 'community',
    note: 'A real, generic adolescent/young-adult peer group — a '
      + 'block, building, project, or small-town clique, never '
      + 'criminal by definition. Real heterogeneity (Thrasher, 1927; '
      + 'the National Gang Center\'s own troublesome-youth-group-vs.-'
      + 'gang distinction) is reported as WIDE bands rather than one '
      + 'narrow profile, because that variation is itself the real, '
      + 'documented finding -- most such groups stay ordinary peer '
      + 'groups for their whole existence; a minority, through real '
      + 'conflict, become what this file\'s own `militia`/`gang`-type '
      + 'archetypes already describe.',
    traits: {
      internalLoyalty: [20, 90], diplomacy: [15, 80],
      resources: [0, 15], territory: [0, 20],
    },
    // A clique's real organizing axis is social status among peers
    // (Dunphy, 1963), not a credential or a trade -- `influencer` is
    // this engine's own "no institution, no credential" occupation,
    // the honest fit, never `enforcer` by default (that would assert
    // violence as this archetype's baseline, which the real
    // literature does not support for most such groups).
    posts: ['influencer'],
  },

  // **Genuinely new again, by direct instruction: "certain racial
  // organizations, well, nationalist organizations." Confirmed scoped
  // to two things — a civilian archetype and a prison-gang
  // sub-category — and this file's own header reasoning above applies
  // unchanged: no real, named, identifiable group goes here. SPLC's
  // own "Year in Hate and Extremism" counted 1,371 hate and
  // antigovernment extremist groups nationally in 2024 (down from
  // 1,430 in 2023), 533 of them active hate groups (down from a 2018
  // peak of 1,021) — real, current, and the reason this archetype is
  // GENERIC rather than a roster: there are hundreds of small, mostly
  // unrelated bodies, not one organization to name.
  //
  // **Why `type: 'club'`, not `'gang'`.** `militia`/`insurgent cell`/
  // `prison gang` are `type: 'gang'` because they hold ground by force
  // — `isFaction: true`, a real row in `territory_blocks`. ADL's own
  // H.E.A.T. Map FAQ says plainly why this archetype does not: a
  // movement's membership "draws from fairly wide geographic areas
  // that cannot be accurately represented by a single point on a
  // map" — real, direct, and the reason `territory` is banded near
  // zero and `isFaction` is absent rather than false-by-omission. This
  // is a political-social movement — propaganda, recruitment, rallies
  // — the same `club` category `aid organization`/`trade union`
  // already use for civil-society bodies that are not businesses,
  // governments or armed factions.
  //
  // **Growth is banded DOWN, on a real cited trend, not up.** SPLC's
  // own count of active hate groups has fallen for six straight years
  // from its 2018 peak — real and current, even though SPLC's and
  // ADL's own reporting both note the groups' online REACH growing as
  // their formal membership count shrinks. This archetype bands the
  // measured thing (group count) and does not invent a number for the
  // unmeasured one (online reach).
  //
  // **Posts carry the one real violence finding this file has no
  // trait dimension for, rather than forcing a trait that does not
  // exist.** `ORGANIZATION_TRAIT_FAMILIES` has no "violence propensity"
  // dimension at the organization tier — crime and violence are
  // per-NPC mechanics (`crime.js`, `keys.resolveAggression`), not an
  // organization trait, and standing rule 6 says a band on a
  // dimension that does not exist is applied to nothing forever. The
  // real finding — DHS's Homeland Threat Assessment has named
  // racially/ethnically motivated violent extremism (RMVE), white
  // supremacist extremism specifically, the most persistent and
  // lethal domestic terrorism threat category every year since 2020
  // through its 2024 edition, and ADL's 2024 murder report found
  // white supremacists committed 8 of that year's 13 extremist-related
  // murders (62%) — is instead the real reason `enforcer` is one of
  // this archetype's two posts: a small, violence-capable minority
  // within an otherwise propaganda-and-recruitment body, the same
  // "real finding without an invented number" shape the eighteenth
  // standing rule's own corollary already follows. `influencer` is
  // the other post — SPLC's report names Telegram as a real recruiting
  // hub cross-pollinating neo-Nazi, QAnon and white-nationalist
  // audiences, and `influencer` is already this engine's "no
  // institution, no credential" occupation (CLAUDE.md's forty-second
  // standing rule), the honest fit for exactly that real recruiting
  // shape.
  //
  // ---------------------------------------------------------------------
  // The §9 question this archetype actually raises, reasoned through
  // rather than assumed either way
  // ---------------------------------------------------------------------
  // §9's own text: demographics "must never determine an NPC's
  // morality, criminality, intelligence or worth." A real-world
  // ethno-nationalist movement's defining real structural trait IS
  // race/ethnicity-restricted membership — so the live question is
  // whether gating eligibility to FOUND or JOIN this one archetype on
  // an NPC's real `race`/`ethnicity` field is a narrow, factual
  // modelling choice, or the exact thing §9 exists to stop.
  //
  // **Decided: no gate, and the reason is a precedent already on this
  // page rather than a new argument.** `'religious order'`'s own
  // header, four entries up, already answered the identical-shaped
  // question for religion and declined the gate: "a world's in-game
  // religious institutions and its NPCs' own private, real-Census-
  // sourced religious identity stay two deliberately unconnected
  // facts." A congregation's real-world defining trait is shared
  // religious identity, exactly the same shape as a nationalist
  // movement's defining trait being shared race/ethnicity — and if
  // `npc.religion` was not allowed to decide who founds, joins or
  // leads a `'religious order'`, there is no principled reason
  // `npc.race`/`npc.ethnicity` should be allowed to decide who founds,
  // joins or leads this one. Generation stays the identical generic,
  // trait-driven process every archetype in this file already uses;
  // `test/org-archetypes.test.js`'s own new test (below) asserts this
  // file reads neither field, the same forbidden-file-scan shape
  // `test/ethnicity.test.js`/`test/race-packs.test.js` already hold
  // for every outcome-deciding module.
  'nationalist movement': {
    type: 'club',
    reach: 'city',
    note: 'A political-social movement organised around racial or ethnic exclusivity — '
      + 'propaganda and recruitment rather than territory, per ADL\'s own finding that this '
      + 'kind of group\'s membership is too geographically dispersed to hold ground the way '
      + '`militia` does.',
    traits: {
      territory: [0, 15],
      diplomacy: [5, 20],
      internalLoyalty: [55, 85],
      growthPotential: [10, 30],
      power: [15, 40],
      production: [5, 20],
    },
    posts: ['influencer', 'enforcer'],
  },

  // **The prison-gang half of the same instruction, and the thirty-
  // sixth standing rule's own finding re-checked before building
  // anything on it.** That rule already found there is no current
  // public, structured dataset on prison gang (STG) racial
  // composition — CDCR abandoned validation-based indefinite SHU
  // isolation after *Ashker v. Brown*, the only public figure was a
  // single stale 2012 press snapshot, and LA County's own Inspector
  // General found its own jail-gang data too unreliable to release.
  // Re-checked this round rather than trusted: still true. A real,
  // CURRENT (2014-2025) CDCR chart was found showing Hispanic
  // admissions at ~71% of admissions carrying a gang ENHANCEMENT
  // against ~44% of all admissions — but a gang enhancement is a
  // court-applied sentencing outcome, not an STG membership
  // validation, the chart's authorship could not be confirmed this
  // session, and PPIC separately notes CDCR does not publicly
  // disaggregate Asian American, Native American or other groups at
  // all. Named here and NOT wired in, for the same reason this
  // project has already declined CalGang, the 2012 STG snapshot and
  // the Chicago gang-boundary FOIA release: a real number found at too
  // low a confidence to stand behind is a gap to declare, not a
  // number to use.
  //
  // **What IS real and citable is the general academic pattern, not a
  // current membership count — exactly the distinction this file's
  // own header draws between "statistics about a kind" and "a roster
  // of named bodies."** Skarbek's political-economy account of
  // California prison gangs forming along racial lines; a 2014
  // *Prison Journal* study finding Texas prison-gang formation aided
  // by historical racial segregation, persisting after segregation was
  // outlawed in 1979; Infante, Morse, Fahmy & Wright's 2023 *Criminal
  // Justice and Behavior* study of a distinct "racial code" in Arizona
  // prisons; and the *SAGE Encyclopedia of Race and Crime*'s own
  // reference entry, stating plainly that prison gangs coalesce around
  // race, ethnicity, nationality and neighbourhood. Four real,
  // independent, citable sources agreeing on the same general
  // structural pattern — enough to band a generic sub-archetype's
  // `internalLoyalty` up from the base `'prison gang'`, not enough to
  // claim a membership count for one.
  //
  // **Same shape as `'prison gang'` in every dimension this round has
  // no new real information about** (`territory`, `membership`,
  // `production`) — copied rather than re-derived, because inventing a
  // reason to change a band with no new evidence behind it is the
  // twelfth standing rule's own mistake in a new place. `diplomacy` is
  // banded slightly lower than the base archetype's neutral default,
  // citing the National Gang Crime Research Center's 1995
  // administrator survey finding racial conflict raises the
  // probability of gang disturbances — real, if dated, and flagged as
  // such rather than presented as current.
  //
  // **The identical §9 answer as `'nationalist movement'`, for the
  // identical reason.** This archetype's generation is exactly as
  // generic and trait-driven as the base `'prison gang'`'s — no NPC's
  // real `race`/`ethnicity` field is read to decide who is generated
  // into this archetype rather than the base one. A believable
  // facility population's own racial composition is `prisonPacks.js`'s
  // job (real BJS data, already firewalled), not this file's — the two
  // stay the same two deliberately unconnected facts `'religious
  // order'` and `'nationalist movement'` already establish.
  'racially-affiliated prison gang': {
    type: 'gang',
    reach: 'community',
    note: 'The same shape as `prison gang` — bounded membership, nowhere to recruit from but '
      + 'who is already inside — with higher internal loyalty, on real cited academic '
      + 'literature finding U.S. prison gangs have historically organised substantially along '
      + 'racial lines.',
    isFaction: true,
    traits: {
      internalLoyalty: [75, 98],
      territory: [20, 55],
      membership: [5, 35],
      production: [0, 10],
      diplomacy: [5, 25],
    },
    posts: ['enforcer'],
  },

  // By direct instruction: "biker gangs and biker organizations...
  // biker organizations, criminal and legitimate." Two real archetypes
  // rather than one, for the identical reason `'religious order'` and
  // `'nationalist movement'`/`'racially-affiliated prison gang'` stay
  // separate pairs — a real structural category this engine already
  // has a vocabulary for is not a new vocabulary, it is two existing
  // ones applied to a real, cited structure.
  //
  // **No specific real club is ever named or generated** — the
  // identical §9-firewall discipline `'drug trafficking organization'`
  // already holds (DEA-cited geographic categories, never a named
  // cartel). DOJ/ATF's own reporting (1987 ATF "Outlaw Motorcycle
  // Gangs" report; FBI/DOJ National Gang Intelligence Center threat
  // assessments, most recently 2015) documents a real organizational
  // shape generically, without naming any one club: a "mother
  // chapter" governs, officer roles are president/vice president/
  // secretary/treasurer/road captain/sergeant-at-arms, and documented
  // criminal activity spans drug and weapons trafficking, extortion
  // and violence. `isFaction: true` because DOJ/ATF reporting is
  // explicit that these clubs hold real chapter territory
  // (clubhouses, claimed turf) — the same real criterion `'militia'`/
  // `'prison gang'` already use to decide `type: 'gang'` over
  // `'club'`. Membership is a real, cited SMALL share of the whole —
  // NGIC's 2013 assessment found outlaw motorcycle gang members were
  // only about 2.5% of all U.S. gang members, even though the same
  // survey's respondents ranked them the single most problematic gang
  // TYPE in their own jurisdictions — banded low on `membership`,
  // not assumed large because the name sounds imposing.
  'outlaw motorcycle gang': {
    type: 'gang',
    reach: 'city',
    note: 'DOJ/ATF-documented structure (a real "mother chapter," real officer roles) and real '
      + 'criminal scope (drug/weapons trafficking, extortion) — reuses the same real §14 gang '
      + 'hierarchy every other gang archetype gets (`membership.gangTierFor`), never a second, '
      + 'parallel role vocabulary. NGIC 2013: ~2.5% of all U.S. gang members, banded low here '
      + 'on `membership` despite being rated the most problematic gang TYPE by surveyed '
      + 'jurisdictions.',
    isFaction: true,
    traits: {
      internalLoyalty: [55, 85],
      territory: [25, 60],
      membership: [5, 25],
      production: [15, 45],
    },
    posts: ['enforcer'],
  },

  // The real, legitimate counterpart — `type: 'club'`, the identical
  // civil-society category `'aid organization'`/`'trade union'`
  // already use, for the identical reason `'nationalist movement'`
  // is `'club'` rather than `'gang'`: no real territorial claim,
  // `isFaction` absent rather than false-by-omission. The American
  // Motorcyclist Association (AMA) is the real umbrella body for
  // chartered recreational clubs; Patriot Guard Riders (a real,
  // federally registered 501(c)(3), no dues, membership open with no
  // motorcycle-ownership requirement) is the cited real example of a
  // veteran/charitable riding organization this archetype generalizes
  // from, never named or generated as itself.
  'motorcycle club': {
    type: 'club',
    reach: 'community',
    note: 'The real AMA-chartered/veteran-riding-organization shape — recreational or '
      + 'charitable, open membership, no real territorial claim. The real "1%er" patch '
      + 'convention (three-piece "colors" plus a diamond patch) is how real reporting '
      + 'distinguishes this archetype from `outlaw motorcycle gang`, which this engine draws '
      + 'the identical line on via `isFaction` rather than a costume detail.',
    traits: {
      internalLoyalty: [40, 75],
      membership: [10, 60],
      diplomacy: [30, 70],
    },
    posts: ['manager'],
  },

  // **National Guard, by direct instruction (task tracker: "National
  // Guard / federal enforcement archetypes").** `'federal law
  // enforcement'` above already models reach across jurisdictions;
  // this is the real, distinct, STATE-controlled counterpart —
  // National Guard Bureau's own real figures: roughly 430,000 total
  // Army and Air National Guard personnel nationwide, state-controlled
  // under Title 32 and federalizable under Title 10, whose real
  // primary peacetime roles are disaster response and civil-
  // disturbance support, not ordinary policing (`policing.js`'s own
  // per-area model) or cross-jurisdiction law enforcement
  // (`'federal law enforcement'`'s own). `type: 'government'` and no
  // `isFaction` — a real state institution, not a landholding faction,
  // the same distinction `'federal law enforcement'`/`'political
  // party'` already hold. `reach: 'region'`, a real value this table
  // had never needed before (every prior entry tops out at `'city'`
  // or `'world'`) — a Guard unit's real jurisdiction is the STATE,
  // this engine's own region tier, not a single city and not the
  // whole civilization.
  'national guard': {
    type: 'government',
    reach: 'region',
    note: 'State-controlled, federalizable, real disaster-response/civil-disturbance '
      + 'role — not ordinary policing and not cross-jurisdiction federal enforcement. '
      + '`territory.js#resolveTerritoryControl` reads this archetype\'s own live `power` as '
      + 'a real opposing-force term wherever one has been founded for a block\'s region.',
    traits: {
      territory: [50, 80],
      power: [55, 85],
      internalLoyalty: [60, 90],
      production: [5, 25],
    },
    posts: ['officer', 'engineer', 'physician', 'logistician'],
  },

  // Task #175, by direct instruction: "Hebrew Israelites/Black
  // Panther-style anti-crime black organizations, variable success
  // vs. cartels/drug dealers." Researched fresh rather than assumed,
  // and the research changed which real history this archetype is
  // actually calibrated on.
  //
  // ---------------------------------------------------------------------
  // What is real, checked directly rather than trusted from the task's
  // own framing
  // ---------------------------------------------------------------------
  // **The Nation of Islam's 1988 "Dope Busters" patrols are real,
  // well-corroborated across independent outlets, and genuinely
  // VARIABLE — not a clean success story.** Residents of the Mayfair
  // Mansions/Paradise Manor public-housing complex (Washington, D.C.)
  // invited Fruit of Islam members in after a real, reported two-year
  // drug siege; unarmed foot patrols identified crack houses within a
  // week and the program scaled nationally into paid contracts
  // (Nation of Islam Security Agency) across multiple cities' housing
  // authorities. It was also real, documented friction, not an
  // unqualified win: the Christian Science Monitor (1988) reported a
  // patrol physically confronting an armed man and then an attack on a
  // TV crew filming it; D.C.'s own police chief initially called the
  // patrols vigilantism; and the paid contracts drew a real federal
  // fight over NOI's own hiring practices that ended with HUD ordering
  // the Baltimore Housing Authority to terminate its contract in
  // November 1995. "Variable success" here is not a hedge — it is
  // the real, documented shape of this history: a program that
  // visibly suppressed street dealing in some places for some years,
  // while becoming legally and politically unsustainable in others.
  //
  // **The Black Panther Party's local chapters really did confront the
  // same "underworld economy" — drug dealers among it — per Bloom &
  // Martin's "Black Against Empire" (UC Press, 2013), the field's own
  // standard history.** This is real and independently documented, but
  // thinner than NOI's case: the Ten-Point Program itself names police
  // brutality, housing, employment and justice, not drug dealing
  // specifically, and no comparably detailed, independently verified
  // OUTCOME record (numbers, named incidents, a clean start/end) turned
  // up the way it did for NOI's Dope Busters.
  //
  // **"Hebrew Israelites" is a real, checked, negative finding, not an
  // assumption carried over from how the task named it.** Targeted
  // research (SPLC's own Intelligence Report coverage of the
  // movement's extremist camps, among other real sources) found no
  // documented case of a Hebrew Israelite group or camp running
  // organized anti-crime or anti-drug-dealer patrols comparable to
  // NOI's or the BPP's. Every real, documented Hebrew Israelite
  // activity found is street preaching/proselytizing (including the
  // antisemitic rhetoric that is the real, unrelated reason SPLC
  // designates some factions hate groups) — a different real
  // phenomenon from what this task named them for. The honest answer,
  // this project's own established posture for exactly this shape of
  // finding (CLAUDE.md's thirty-second standing rule on the Antifa
  // "terrorist" ask, the thirty-sixth's STG-classification dead end):
  // declare the real no rather than invent a history to match the
  // name. This archetype is calibrated on NOI's and the BPP's real,
  // documented history, generic and unnamed per this file's own
  // header discipline, and is NOT presented as a model of any Hebrew
  // Israelite group, because no real basis for that exists.
  //
  // ---------------------------------------------------------------------
  // The shape this bands
  // ---------------------------------------------------------------------
  // `type: 'club'`, no `isFaction` — the identical real shape
  // `'nationalist movement'` already holds: NOI's own patrols operated
  // WITHIN a housing project already held or contested by whoever was
  // dealing there, never claiming a formal territorial block of their
  // own the way a gang or militia does. `territory` stays near zero
  // for the identical reason. `internalLoyalty` is high — NOI's own
  // real religious discipline is well documented, and the BPP's
  // chapters acted on a real, internally enforced political line, not
  // a loose affiliation. `power` is real and non-trivial (the real,
  // reported physical confrontation above is not a symbolic
  // presence) but banded below a `militia`/`gang`'s own floor — an
  // unarmed civic patrol is not a paramilitary. `diplomacy` is banded
  // low, on the real, reported friction with the state's own police
  // (vigilantism) and, for the paid NOI contracts specifically, with
  // the federal government funding them. `growthPotential` stays
  // moderate rather than high: NOI's real national scale-up came from
  // winning paid housing-authority CONTRACTS, a different real
  // mechanism than organic membership growth, and this file has
  // nothing to calibrate that second mechanism from.
  'community anti-crime patrol': {
    type: 'club',
    reach: 'community',
    note: 'An unarmed civic patrol confronting street-level drug dealing in its own '
      + 'neighborhood -- real, documented, and genuinely variable: NOI\'s 1988 "Dope '
      + 'Busters" visibly suppressed dealing in some housing projects for years, scaled '
      + 'into multi-city paid contracts, and also drew real police friction and a federal '
      + 'contract termination (HUD, Baltimore, Nov 1995); the Black Panther Party\'s local '
      + 'chapters are independently documented confronting the same "underworld economy" '
      + '(Bloom & Martin, 2013) with a thinner outcome record. No real case of a Hebrew '
      + 'Israelite anti-crime patrol was found researching this -- a checked negative, not '
      + 'an omission -- so this generic archetype is calibrated on NOI/BPP only.',
    traits: {
      territory: [0, 10],
      internalLoyalty: [60, 90],
      power: [30, 55],
      diplomacy: [10, 30],
      growthPotential: [25, 45],
      production: [5, 20],
      membership: [10, 30],
    },
    posts: ['enforcer', 'influencer'],
  },

  // Task #187, by direct instruction: "comprehensive real government
  // department/agency depth." Checked directly first, the same
  // discipline this file's own header holds for every other entry:
  // all twenty spec documents name no real department or agency
  // taxonomy, so there was nothing to implement from — but
  // `landmarks.KEY_BUILDING_TYPES`'s own `fire-station`/`ems-station`/
  // `ranger-station` entries (`propertyType: 'government'`) were ALL
  // operated by the exact same single civilization/region government
  // organization `worldgen.js`'s own `unoperatedLandmarks` pass
  // assigns to every `propertyType: 'government'` landmark — measured
  // directly before this: a firefighter, a paramedic and a park
  // ranger were, in-world, literal coworkers of the head of state,
  // indistinguishable from the government seat itself. `hospital`/
  // `library`/`school` are deliberately NOT touched here — those
  // three already have their own distinct per-city `organizations
  // .type` (`CITY_INSTITUTIONS`, task #69), a separate real mechanism
  // this round does not reopen. `government-building`/`university`/
  // `job-corps-center` are also deliberately left on the generic
  // government operator — a federal DOL program and a university's
  // own institution have no obviously distinct REAL municipal-
  // department identity the way fire/EMS/parks service does, and
  // `military-base`'s own header already states its generic operator
  // is "on purpose, not a new org archetype", a prior decision this
  // round does not reopen either.
  //
  // Three real, universally-documented municipal department kinds —
  // never a specific real city's named department, the identical
  // generic-kind discipline this file's header states for every other
  // entry. `type: 'government'`, `reach: 'city'` (the real scope a
  // municipal fire/EMS/parks department actually operates at — not
  // `'community'`, which is this engine's own sub-city tier, and not
  // `'region'`, which is the state tier `'national guard'` already
  // occupies). `territory` stays low on all three, the same "holds no
  // ground" shape `'intelligence service'` already claims — a fire
  // department responds to calls, it does not hold a block the way a
  // faction does.
  'fire department': {
    type: 'government',
    reach: 'city',
    note: 'Real municipal fire suppression and rescue, scoped to one city -- the real '
      + 'department every real city has, never a specific named one.',
    traits: {
      production: [55, 85],
      membership: [35, 65],
      territory: [5, 20],
    },
    posts: ['firefighter', 'manager'],
  },

  'emergency medical services': {
    type: 'government',
    reach: 'city',
    note: 'Real municipal ambulance/paramedic response, the same city-scoped shape '
      + '\'fire department\' immediately above holds -- often the same real department '
      + 'in many actual cities, kept separate here because `landmarks.js` already '
      + 'generates `fire-station` and `ems-station` as two distinct real landmark '
      + 'categories with two distinct real crews.',
    traits: {
      production: [55, 85],
      membership: [30, 60],
      territory: [5, 20],
    },
    posts: ['paramedic', 'manager'],
  },

  'parks and recreation department': {
    type: 'government',
    reach: 'city',
    note: 'Real municipal park/forest ranger staffing and upkeep, the same city-scoped '
      + 'shape its two siblings above hold.',
    traits: {
      production: [40, 70],
      membership: [25, 55],
      territory: [10, 30],
    },
    posts: ['ranger', 'manager'],
  },
};

const ARCHETYPE_NAMES = Object.keys(ARCHETYPES);

// ---------------------------------------------------------------------
// Reading one
// ---------------------------------------------------------------------

function definitionOf(name) {
  return ARCHETYPES[name] ?? null;
}

// The full profile, with every dimension filled in — the archetype's
// own bands where it has an opinion, NEUTRAL where it does not. Exposed
// because "which dimensions does this archetype actually claim
// anything about" is the question a reader has, and a table of ten
// entries each listing nine bands would bury it.
function profileOf(name) {
  const definition = definitionOf(name);
  if (!definition) return null;
  const out = {};
  for (const dimension of ORGANIZATION_TRAIT_FAMILIES) {
    out[dimension] = definition.traits[dimension] ?? NEUTRAL;
  }
  return out;
}

// Which dimensions this archetype is actually opinionated about.
function claimsOf(name) {
  const definition = definitionOf(name);
  return definition ? Object.keys(definition.traits) : [];
}

// ---------------------------------------------------------------------
// traitValueFor
// ---------------------------------------------------------------------
// The function `engine.generateOrganization` already takes. Seeded on
// the archetype, the caller's own key and the dimension — never on the
// organization's id, which does not exist yet and which §88 forbids
// seeding on anyway (ids come from a counter whose state depends on
// what was built before).
function traitValueFor(name, seed, key) {
  const profile = profileOf(name);
  if (!profile) throw new Error(`orgArchetypes: "${name}" is not an archetype.`);
  return (definition) => {
    const band = profile[definition.name] ?? NEUTRAL;
    const draw = seededDraw([seed, 'archetype', name, key, definition.family, definition.name]);
    return Math.round(band[0] + draw * (band[1] - band[0]));
  };
}

// ---------------------------------------------------------------------
// found
// ---------------------------------------------------------------------
// Generates an organization of this kind, with the NAME the caller
// supplies. Nothing here names anything: a scenario that wants a
// specific body says so, and a scenario that does not gets an
// organization of a kind rather than a fictional institution with a
// plausible-sounding name attached.
//
// `generateOrganization` is passed in rather than required, for the
// reason `missions.resolveMission` takes `payReward`: this file must
// not reach into `engine.js`, which requires half the tree and would
// close a cycle.
function found(worldState, options = {}) {
  const {
    archetype = null, name = null, seed = worldState.seed ?? 'world', key = 0,
    generateOrganization = null, generateFaction = null,
  } = options;

  const definition = definitionOf(archetype);
  if (!definition) {
    throw new Error(
      `orgArchetypes.found: "${archetype}" is not an archetype (one of: ${ARCHETYPE_NAMES.join(', ')}).`,
    );
  }
  if (!name) {
    throw new Error(
      'orgArchetypes.found requires a name. This file deliberately names nothing — '
      + 'an archetype is a kind of organization and what it is CALLED is the scenario\'s '
      + 'to say. See the header.',
    );
  }
  if (typeof generateOrganization !== 'function') {
    throw new Error(
      'orgArchetypes.found requires options.generateOrganization (engine.generateOrganization), '
      + 'so this module does not have to require engine.js and close a cycle.',
    );
  }

  // **A faction is a different generator, not a flag.**
  // `generateOrganization` ignores `isFaction`; only `generateFaction`
  // sets it, along with `morale`, `factionStatus` and `color` — and
  // `territory_blocks.faction_id REFERENCES factions(organization_id)`,
  // so an archetype that holds ground and was made the ordinary way
  // could never be written to a block. Passing the flag and hoping was
  // the first version, and it produced an organization that claimed to
  // be a militia and could not act like one.
  if (definition.isFaction && typeof generateFaction !== 'function') {
    throw new Error(
      `orgArchetypes.found: "${archetype}" holds territory, so it must be made with `
      + 'options.generateFaction (engine.generateFaction) — territory_blocks.faction_id '
      + 'references factions(organization_id), not organizations(id).',
    );
  }
  const make = definition.isFaction ? generateFaction : generateOrganization;
  const organization = make({
    name,
    type: definition.type,
    traitValueFor: traitValueFor(archetype, seed, key),
  });
  // Recorded on the row so anything reading a world back can tell what
  // KIND of body this is without re-deriving it from trait values.
  // `organizations` has no column for it and this is deliberately an
  // in-memory field rather than a schema addition — same treatment
  // `cities.dna` got before it earned a column, and `describeArchetypes`
  // is what makes its absence from a restored world visible.
  organization.archetype = archetype;
  return organization;
}

// ---------------------------------------------------------------------
// describeArchetypes
// ---------------------------------------------------------------------
// **Standing rule 11's guard on this file.** Nothing in `worldgen`
// founds an archetype — a recovering settlement's institutions are its
// schoolhouse, its infirmary and its reading room, and deciding that it
// also has an intelligence service would be this file making exactly
// the claim about the world it exists to avoid. So this is a vocabulary
// with no caller in generation, on purpose, and the measurement says so
// rather than leaving a reader to assume otherwise.
function describeArchetypes(worldState) {
  const founded = (worldState.organizations || []).filter((o) => o.archetype);
  const byArchetype = {};
  for (const organization of founded) {
    byArchetype[organization.archetype] = (byArchetype[organization.archetype] ?? 0) + 1;
  }
  return {
    defined: ARCHETYPE_NAMES.length,
    founded: founded.length,
    byArchetype,
    // Which occupations the vocabulary asks for that the taxonomy can
    // supply. A post no occupation answers is standing rule 6's shape.
    posts: [...new Set(ARCHETYPE_NAMES.flatMap((n) => ARCHETYPES[n].posts))].sort(),
    unbacked: [...new Set(ARCHETYPE_NAMES.flatMap((n) => ARCHETYPES[n].posts))]
      .filter((p) => !occupations.definitionOf(p)).sort(),
  };
}

module.exports = {
  NEUTRAL,
  REACHES,
  ARCHETYPES,
  ARCHETYPE_NAMES,
  definitionOf,
  profileOf,
  claimsOf,
  traitValueFor,
  found,
  describeArchetypes,
};
