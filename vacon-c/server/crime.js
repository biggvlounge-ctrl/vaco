// server/crime.js
//
// A crime with a type on it — the substrate every crime statistic
// needs and nothing in this engine had.
//
// **What was wrong before this.** `communities.crime` and
// `territory_blocks.crime_rate` are single NUMERIC columns, seeded to
// 0 by their generators and updated by nothing. §9's MASTER BLOCK KEY
// asks for seven crime categories per area — "violent crime, property
// crime, drug crime, theft, gun crime, fraud, domestic incidents" —
// and `runSecurityPhase` produced no crime record at all. It resolved
// aggression between two people with a standing grudge and, when that
// escalated, emitted one `conflict_escalation` event whose only
// description of what happened was an English sentence in a `note`
// field.
//
// So "crime by type per area" was not a missing number. There was
// nothing to count, and no way to attribute what little there was to
// a place.
//
// ---------------------------------------------------------------------
// Why this is a table and death was not
//
// `mortality.js` deliberately put deaths in `historical_records`
// rather than inventing a `deaths` table, and the same question was
// asked here and answered the other way. The reason is attribution.
//
// A crime statistic is a count **per area**. `historical_records` has
// `where_location_id`, which references `properties`, and a property
// has no city, community or block in the base schema — so a crime
// recorded there could never be summed by neighbourhood, which is the
// only thing §9 asks of it. It also has no role structure: `who` is a
// flat id array, so "who did it" and "who it happened to" are the same
// field, and a victim would be indistinguishable from an offender.
//
// A typed incident carries four things no existing table holds
// together: **category, perpetrator, victim, and the community it
// happened in**. That is a table.
//
// It does not replace history. A high-significance incident still
// writes a `historical_records` row the same way a death does, so §41's
// "the world remembers" keeps one place to read. The incident row is
// the count; the history row is the memory.
//
// ---------------------------------------------------------------------
// Eight categories, seven generators, and the one that is honest about
// having none
//
// Every category §9 names is here and countable. **Only some of them
// are produced by anything**, and the rest say what they are waiting
// for rather than being quietly filled with a plausible number — the
// same discipline `areaStats.UNAVAILABLE` uses. This table drifted out
// of date twice before being caught (`gun` and `fraud` had both
// already flipped to ✅ while this comment still showed them ✗) — see
// CLAUDE.md's eighty-second standing rule for the shape of that
// mistake: a derived flag updates itself, the PROSE describing it does
// not.
//
//   violent    ✅ aggression that escalates (keys.resolveAggression)
//   domestic   ✅ the same escalation between two people in one family
//   theft      ✅ deprivation, against a wealthier resident
//   property   ✅ deprivation, with nobody to take from
//   gun        ✅ an escalation where the aggressor has something from
//                 §26's `protection` category equipped (inventory.js)
//   fraud      ✅ a false property sale — no real contract or
//                 instrument needed to forge (fraud.js)
//   drug       ✅ a real substance (drugTrade.js), sold street-level
//                 or smuggled into a cartel-connected prison gang
//   sex_offense ✗ **not a gap — a decision.** The category exists so
//                 the statistic can be reported honestly by a world
//                 that has one (an import, a scenario, a scripted
//                 event), and no generator produces one. §9 does not
//                 list it; it is here because it was asked for, and it
//                 is counted and never narrated.
//
// `CATEGORIES` below is the whole list with those reasons attached, so
// a caller can show a user which zeroes are measurements and which are
// absences. A zero that means "we do not model this" and a zero that
// means "nobody did it here" are different facts, and reporting them
// as the same number is the defect this file exists to avoid.
//
// ---------------------------------------------------------------------
// Deprivation, not disposition
//
// The theft and property generators read net worth against the
// world's poverty line and the scarcity of food, water and medicine —
// the environment, exactly as mortality does. They read **no trait
// that could stand in for a kind of person**, and that is deliberate:
// §9 permits demographic modelling and forbids demographics
// determining an NPC's "morality, criminality, intelligence, or
// worth". A generator keyed to who somebody is rather than what they
// are living through would write exactly the model that clause
// forbids, one commit at a time.
//
// Aggression is the exception and is not one: it is a decision an
// entity makes through `keys.resolveAggression`, about a specific
// other entity it has a specific grudge against, and the escalation
// was already computed. This file names what that escalation *is*.
//
// Every draw is seeded (`seeded.js`), so §88's replay guarantee holds:
// the same world and the same seed commit the same crimes.

'use strict';

const areaStats = require('./areaStats.js');
const economy = require('./economy.js');
const mortality = require('./mortality.js');
const worldStore = require('./worldStore.js');
const inventory = require('./inventory.js');
const items = require('./items.js');
const weapons = require('./weapons.js');
const companions = require('./companions.js');

// An item's base worth, for choosing what a thief takes. Deliberately
// the BASE value rather than the local barter score: a thief in the
// moment is not running a market analysis, and calling `barterScore`
// per item per theft would price the whole world on every incident.
function barterValue(worldState, itemName) {
  const item = items.findItem(worldState, itemName);
  return item ? Number(item.baseValue) || 0 : 0;
}
const { seededDraw } = require('./seeded.js');
const { nextAfter } = require('./nextAfter.js');

// `mortality.js`/`births.js`/`knowledge.js`/`statecraft.js`/`trade.js`/
// `media.js` each carry their own copy of exactly this lookup, for
// exactly the same reason: communities carry the real `city_id`, NPCs
// carry only `communityId`, and this file has no cause to reach into a
// sibling module's internals to save three lines.
function cityOf(worldState, npc) {
  const community = (worldState.communities || []).find((c) => c.id === npc.communityId);
  return community?.city_id ?? null;
}

// §9's seven, verbatim and in its order, plus the one that was asked
// for. `generated` says whether anything in this engine produces it;
// `substrate` says what it is waiting for when nothing does.
const CATEGORIES = {
  violent: {
    generated: true,
    note: 'aggression between two entities with standing conflict that escalates',
  },
  property: {
    generated: true,
    note: 'deprivation with no wealthier resident present to take from',
  },
  drug: {
    generated: true,
    note: 'a street-level sale (server/drugTrade.js#runStreetDealing) by a real soldier/'
      + 'associate of a real drug trafficking organization, holding a real substance; also a '
      + 'real corrupt guard/warden smuggling a real substance into a cartel-connected prison '
      + 'gang (#runPrisonSmuggling).',
  },
  theft: {
    generated: true,
    note: 'deprivation, against a resident above the poverty line',
  },
  gun: {
    generated: true,
    note: 'an escalation where the aggressor has something from §26\'s `protection` category '
      + 'equipped. This was declared ungeneratable — "no weapon exists anywhere in the '
      + 'schema" — until server/inventory.js gave an offence something to be armed WITH.',
  },
  fraud: {
    generated: true,
    note: 'a false property sale: a perpetrator offers property they hold no real title to '
      + '(server/fraud.js), a victim pays a real deposit, and no title ever changes hands.',
  },
  domestic: {
    generated: true,
    note: 'the same escalation as violent, between two members of one family',
  },
  sex_offense: {
    generated: false,
    substrate: 'deliberately ungenerated. The category exists so a world that records one — '
      + 'an import, a scenario, a scripted event — can report the statistic honestly. '
      + 'Nothing in this engine produces one and nothing narrates one.',
  },
};

const CRIME_CATEGORIES = Object.keys(CATEGORIES);
const GENERATED_CATEGORIES = CRIME_CATEGORIES.filter((c) => CATEGORIES[c].generated);

//: Flagged interpretive. No document gives a crime rate, so these are
//: the shape of the model rather than a measured constant.
//:
//: Deprivation pressure is the share of the gap between somebody's net
//: worth and the poverty line, times the worst essential shortage.
//: Somebody at the line under no shortage commits nothing; somebody at
//: zero under a total shortage draws against BASE_DEPRIVATION_RISK.
const BASE_DEPRIVATION_RISK = 0.0006;   // per tick, at full deprivation
const SCARCITY_WEIGHT = 0.5;            // how much a shortage adds on top of poverty

//: **Idle youth, by direct instruction: "kids and the youth having
//: nothing to do during this chaos time causes a lot of conflict and
//: a lot of mischievity because there's nothing to do. Some areas way
//: worse than others."** Real theory: Cohen & Felson (1979, American
//: Sociological Review) — routine activity theory, crime needs a
//: motivated offender, a suitable target, and the ABSENCE of capable
//: guardianship. Osgood, Wilson, O'Malley, Bachman & Johnston (1996,
//: American Sociological Review) is the direct mechanism paper:
//: unstructured socialising with peers, with no authority figure
//: present, is empirically linked to delinquency. OJJDP's own NIBRS
//: analysis (Snyder & Sickmund) finds juvenile violent crime peaks
//: narrowly at 3-4pm on school days — the real after-school window
//: this file's own `isIdleYouth` generalises to a COLLAPSE setting,
//: where school/employment/organisational structure can be gone for
//: entire populations rather than for a few afternoon hours. The age
//: band itself is not a measured statistic — it is this project's own
//: direct instruction for the youth-clique archetype (task #165:
//: "high school age to 20 something to 30"), carried forward rather
//: than re-guessed.
const IDLE_YOUTH_AGE_RANGE = [14, 29];

//: Flagged interpretive, but not ungrounded: Villa (2024, IFS/Warwick
//: working paper, not yet peer-reviewed) found a real 14% INCREASE in
//: crime among 10-17-year-olds in London areas where youth clubs
//: closed (2010-2019) — the closest real, cited magnitude for "losing
//: structure raises youth crime" this project could find. Named as a
//: single working paper, the same honesty this registry already gives
//: single-study figures elsewhere (e.g. Milwaukee's midnight-
//: basketball evaluation).
const IDLE_YOUTH_WEIGHT = 1.14;

// Real idleness, not an invented "troubled youth" flag: within the
// real age band, enrolled in neither K-12 (`npc.schoolEnrolled`) nor a
// real university (`students.isEnrolled`), not actively employed
// anywhere, and holding no real organisation membership at all —
// including a real `'youth clique'` (task #165), since that archetype
// is itself the unstructured peer group the real literature describes,
// not a counter-structure to it.
function isIdleYouth(worldState, npc, tick = worldState.tick ?? 0) {
  const age = mortality.ageInYears(worldState, npc, tick);
  if (age === null || age < IDLE_YOUTH_AGE_RANGE[0] || age > IDLE_YOUTH_AGE_RANGE[1]) return false;
  if (npc.schoolEnrolled) return false;
  // eslint-disable-next-line global-require
  const students = require('./students.js');
  if (students.isEnrolled(npc)) return false;
  const employed = (worldState.employmentRecords || []).some(
    (r) => r.status === 'active' && r.entity_id === npc.id,
  );
  if (employed) return false;
  const inAnyOrg = (worldState.entityOrganizationMemberships || []).some(
    (m) => m.entity_id === npc.id,
  );
  if (inAnyOrg) return false;
  return true;
}

// Severity, 0..100, in the same currency as `events.severity` and
// `historical_records.significance` so the three agree.
const SEVERITY = {
  violent: 70, domestic: 65, sex_offense: 85, gun: 80,
  theft: 30, property: 35, drug: 25, fraud: 40,
};

// **Derived, not invented.** How much worse an armed offence already
// reads than an unarmed one, in this file's own severity currency —
// reused twice: `tick.js#runSecurityPhase` scales how OFTEN a flashpoint
// fires when the aggressor is armed by this same ratio, and
// `recordEscalation` below scales severity again when a real switch
// turns a semi-automatic into a burst. Two different questions
// (frequency, severity), the same one real number, rather than a second
// ratio guessed for the second question.
const GUN_SEVERITY_RATIO = SEVERITY.gun / SEVERITY.violent;

// A crime this significant is also world history. Same threshold
// `runHistoryPhase` uses for events, for the same reason: history is
// what a community would still be talking about.
const HISTORY_SIGNIFICANCE_FLOOR = 60;

// **Flagged interpretive, same honesty `policing.BASE_CLEARANCE`/
// `VICTIM_BONUS` already carry — no document gives a witness-fright
// number.** Placed between `engine.SHOWDOWN_STRESS_WIN` (5, winning a
// real contest) and `SHOWDOWN_STRESS_LOSS` (15, losing one): seeing a
// real gun used nearby is scarier than winning a fight and you are not
// the one who lost or was hurt, so it sits in between rather than
// matching either.
//
// Exported for `massCasualty.js` (task #183) to reuse directly —
// multiple real deaths from one event reaches a community no gun
// incident here was scoped to (every resident, not just the
// `gun`-category bystanders below), but the per-person stress a real
// witness carries is the identical real magnitude, not a second,
// re-guessed number for the same underlying fact.
const WITNESS_STRESS = 8;

// ---------------------------------------------------------------------
// Friction — and the deadlock that made violent crime impossible
// ---------------------------------------------------------------------
//
// **`relationships.conflict` was initialised to 0 and the only code in
// the engine that ever raised it was gated behind its own threshold.**
// `runSecurityPhase` calls `keys.resolveAggression` for a relationship
// whose `conflict > CONFLICT_ESCALATION_THRESHOLD` (30);
// `resolveAggression` is the sole writer of `conflict`, at
// `responseLevel / 10`. Conflict starts at 0, so the resolver never
// runs, so conflict never rises, so the resolver never runs. Measured
// on a generated world at 200 ticks: **0 of 241 relationships had a
// conflict above zero**, and therefore not one violent or domestic
// offence has ever occurred in any world this engine has generated.
// Two of §9's four generatable crime categories were unreachable.
//
// This is `relationships.love` again, one field over. That one was
// "initialised to 0 and written by nothing", so no child could ever be
// born, and eighteen passing tests said otherwise because every one of
// them set the field directly. The answer there was
// `births.advanceBonds`, called from the Social phase; this is the same
// answer for the same shape of hole, and it deliberately mirrors it.
//
//: Contact first, exactly as a bond needs it: two people who have never
//: met are not in conflict. Reusing `births.BOND_CONTACT_FLOOR`'s value
//: would couple two unrelated models, so this is its own constant at
//: the same number, and the reason is the same — thirty ticks is long
//: enough that a relationship is a relationship.
const FRICTION_CONTACT_FLOOR = 30;

//: What friction is made of. Two terms about the PAIR, multiplied by
//: one about their circumstances — and the shape is that way because
//: the first shape was measured and did not work.
//:
//:   distrust   `relationships.trust` below the neutral 50, which
//:              `keys.resolveTrust` moves every time one of them learns
//:              something about the other.
//:   rivalry    `relationships.competition`, raised by the territory
//:              resolver and, since `server/competition.js`, by playing
//:              each other at the community game.
//:   strain     `entity_state.stress_level`, averaged over the two, as
//:              a MULTIPLIER on the other two rather than a third term
//:              averaged in with them.
//:
//: **Why not the mean of three.** That was the first version, and
//: measured on a 400-tick world it capped conflict at 21.2 against an
//: escalation threshold of 30 — so violent crime stayed exactly as
//: impossible as it had been, with a mechanism in place that looked
//: like it had fixed it. The cause is the third clause of standing rule
//: 12: `FRICTION_STRAIN_FLOOR` was set to 50 because 50 *sounds* like
//: the middle of a 0-100 scale, and the measured stress in that world
//: ran 0 to 43.8 with a median of 0. Strain was therefore 0 for every
//: person in the world, permanently, and averaging a dead term in with
//: two live ones costs a third of the achievable range.
//:
//: So: the floor is 40, which is the top of `behavior.MOOD_BANDS`'
//: `steady` band and the top of what a settled population actually
//: reaches — and strain amplifies rather than dilutes. A pair with real
//: distrust and an active rivalry is a feud whether or not either of
//: them is also under pressure; being under pressure makes it worse.
const FRICTION_STRAIN_FLOOR = 40;

//: How fast conflict moves toward what circumstances justify.
//:
//: **A target, approached — never a ratchet.** Conflict moves TOWARD
//: the figure above, so it falls again when the rivalry cools or the
//: trust recovers. The alternative is an accumulator, which would put
//: every long-lived relationship over the escalation threshold
//: eventually regardless of circumstance — a model in which everybody
//: who lives long enough tries to kill somebody.
const FRICTION_RATE = 0.02;

let nextCrimeId = 1;

function reseedIds(worldState) {
  nextCrimeId = nextAfter(worldState.crimeIncidents, 'id');
  return { nextCrimeId };
}

// -- recording ----------------------------------------------------------

function livingOrDead(worldState, entityId) {
  return worldState.npcs.find((n) => n.id === entityId)
    || (worldState.deceased || []).find((n) => n.id === entityId)
    || null;
}

// Where a crime is counted.
//
// **The victim's community, falling back to the perpetrator's.** A
// crime is counted where it happened to somebody, which is the only
// geography either party actually has — `entities.community_id`. An
// incident with neither is recorded with a null community and is
// excluded from every per-area count rather than being assigned to an
// arbitrary one, exactly as `areaStats.unplaced` treats a resident
// with no home.
function communityForIncident(worldState, { perpetratorId, victimId }) {
  const victim = victimId === null || victimId === undefined ? null : livingOrDead(worldState, victimId);
  if (victim && victim.communityId !== null && victim.communityId !== undefined) {
    return victim.communityId;
  }
  const perpetrator = perpetratorId === null || perpetratorId === undefined
    ? null : livingOrDead(worldState, perpetratorId);
  if (perpetrator && perpetrator.communityId !== null && perpetrator.communityId !== undefined) {
    return perpetrator.communityId;
  }
  return null;
}

// Record one incident. `category` is checked against the list rather
// than accepted — a typo would create a ninth category that every
// per-category report silently omits, which is the failure this whole
// file is built to make impossible.
function recordCrime(worldState, options = {}) {
  const {
    category,
    perpetratorId = null,
    victimId = null,
    tick = worldState.tick ?? 0,
    detail = null,
    // Task #218: who ordered or paid for this, distinct from who
    // actually did it — null for every ordinary offence, exactly as
    // every existing caller already behaves. Real only for a
    // commissioned act (`contracting.js#commissionHit`); never
    // investigated by anything in this engine, which is the honest
    // point of contracting one out rather than doing it yourself. See
    // `attributionOf`'s own header for the tiers this enables.
    principalEntityId = null,
  } = options;

  if (!CRIME_CATEGORIES.includes(category)) {
    throw new Error(
      `recordCrime: "${category}" is not a crime category. The eight are: `
      + `${CRIME_CATEGORIES.join(', ')}.`,
    );
  }

  const communityId = options.communityId !== undefined
    ? options.communityId
    : communityForIncident(worldState, { perpetratorId, victimId });

  const severity = options.severity ?? SEVERITY[category] ?? 50;

  const incident = {
    id: nextCrimeId++,
    category,
    perpetrator_entity_id: perpetratorId,
    victim_entity_id: victimId,
    principal_entity_id: principalEntityId,
    community_id: communityId,
    tick,
    severity,
    detail,
    // Task #136: a real, snapshotted-once force-level label
    // ('push'|'punch'|'knee'|'choke') for the unarmed violent/domestic
    // incidents that carry one (`recordEscalation`'s own `forceLevel`
    // option) — null for every other category, same as `detail`.
    force_level: options.forceLevel ?? null,
    // **Set by server/policing.js, and null here on purpose.** Null
    // means "nobody has looked at this yet", which is a third state
    // distinct from investigated-and-cleared and
    // investigated-and-not. Defaulting `cleared` to false would make
    // every case ever recorded count against the clearance rate from
    // the moment it happened.
    investigated_tick: null,
    cleared: null,
  };
  worldState.crimeIncidents.push(incident);

  // Significant enough that the world remembers it. Same shape as a
  // death's record so `historical_records` stays one readable log.
  if (severity >= HISTORY_SIGNIFICANCE_FLOOR) {
    worldStore.addHistoricalRecord(worldState, {
      who: [perpetratorId, ...(victimId === null ? [] : [victimId])].filter((id) => id !== null),
      what: 'crime',
      when_tick: tick,
      where_location_id: null,
      why: category,
      result: detail,
      consequences: null,
      future_effects: null,
      significance: severity,
    });
  }

  // **The victim learns something, and how much is the whole point.**
  //
  // This block used to say the victim's memory was "left to whatever
  // mechanism observes the harm — a victim who always knows exactly
  // what happened to them would make `entity_knowledge`'s distortion
  // model meaningless", and no such mechanism was ever built. So
  // **nothing in this engine wrote a knowledge row whose
  // `subject_entity_id` is a person**: measured, 0 of 600 in a
  // generated world.
  //
  // That was the gate behind two of the seven Keys. `runSocialPhase`
  // runs `resolveTrust` only for a relationship where the actor holds
  // a fact ABOUT the other party, so — measured by `keys_log` over 300
  // ticks — **Trust resolved 0 times**, the entire Social category
  // dead. It is the same gate that made `resolveAggression`
  // unreachable, one table over.
  //
  // The original reasoning is honoured rather than overridden: the
  // victim does NOT get perfect knowledge. What they come away with is
  // drawn against the offender's own `criminal` family —
  // `policing.evasionOf` reads Stealth, Deception, Black Market Ties
  // and Heat Tolerance — against the victim's own perception. Somebody
  // robbed in the dark by a skilled thief holds an assumption they
  // half believe; somebody who saw a neighbour take it holds a fact.
  // That IS the distortion model, used rather than reserved.
  if (perpetratorId !== null && victimId !== null && victimId !== perpetratorId) {
    const policing = require('./policing.js');
    const perception = require('./perception.js');

    // 1 when the offender is unskilled, 0 when they are a ghost.
    const identifiable = 1 - policing.evasionOf(worldState, perpetratorId);
    // What the victim's own perception makes of it. `receivedConfidence`
    // is the same function every broadcast goes through, so a
    // perceptive victim sees more of what happened for the same reason
    // a perceptive listener hears more of an announcement.
    const confidence = perception.receivedConfidence(worldState, victimId, identifiable);

    worldStore.addKnowledge(worldState, {
      entityId: victimId,
      // **A person, and this is the first time this column has ever
      // held one.**
      subjectEntityId: perpetratorId,
      // `known` when they are sure who it was, `assumption` when they
      // are guessing — the vocabulary `knowledgeCharge` already reads,
      // used for what it means rather than for an effect.
      factType: confidence >= 0.5 ? 'known' : 'assumption',
      factContent: `entity ${perpetratorId} committed ${category}`,
      confidenceLevel: confidence,
      sourceEntityId: perpetratorId,
      // It travels. `media.runWordOfMouth` carries `subject_entity_id`,
      // so a neighbourhood learns who is worth avoiding — at the
      // word-of-mouth rate, because being robbed is not an
      // announcement.
      spreadRate: 0.08,
      distortionLevel: 1 - confidence,
      tick,
    });

    // **And the valence, which the knowledge row cannot carry.**
    // `knowledgeCharge` measures whether something is TRUE, not
    // whether it is good — so a firmly-known fact alone would RAISE
    // the victim's trust in whoever robbed them. `memories` is the
    // table that carries valence (`memory_type`, and a signed
    // `emotion_level`), and `keys.resolveTrust` reads it for exactly
    // this. Without this memory the knowledge row would open the gate
    // and send trust the wrong way through it.
    worldStore.addMemory(worldState, {
      entityId: victimId,
      tick,
      memoryType: 'negative',
      category: 'conflict',
      description: `Suffered a ${category} offence${confidence >= 0.5 ? ` by entity ${perpetratorId}` : ' by somebody unidentified'}.`,
      importance: severity,
      // Scaled by how sure they are it was this person: an unfounded
      // suspicion should not poison a relationship as hard as a
      // certainty.
      emotionLevel: -Math.round(severity * confidence),
      relatedEntityIds: [perpetratorId],
    });
  }

  // Standing rule 1's write-back: whoever did it remembers doing it.
  if (perpetratorId !== null) {
    worldStore.addMemory(worldState, {
      entityId: perpetratorId,
      tick,
      memoryType: 'negative',
      category: 'conflict',
      description: `Committed a ${category} offence${victimId === null ? '' : ` against entity ${victimId}`}.`,
      importance: severity,
      emotionLevel: -Math.round(severity / 2),
      relatedEntityIds: victimId === null ? [] : [victimId],
    });
  }

  // **A bystander is a real witness this engine did not yet have.**
  // `policing.js`'s own `VICTIM_BONUS` comment already says the victim
  // "is a witness this engine actually has" — true, and incomplete:
  // `recordCrime`'s own knowledge-write above is the VICTIM's direct,
  // immediate perception of the event. Everyone else in the community
  // had no such thing; their only path to this fact was
  // `media.runWordOfMouth`'s slow spread from the victim outward,
  // identical to someone who was never there. Scoped to `gun` — the
  // one category this file already treats as the more specific,
  // visibly armed fact (see `recordEscalation`'s own header) — because
  // an ordinary theft or a quiet domestic dispute does not alarm a
  // whole neighbourhood the way a gun being fired does.
  if (category === 'gun' && perpetratorId !== null && communityId !== null) {
    // eslint-disable-next-line global-require
    const behavior = require('./behavior.js');
    // eslint-disable-next-line global-require
    const policing = require('./policing.js');
    // eslint-disable-next-line global-require
    const perception = require('./perception.js');

    const identifiable = 1 - policing.evasionOf(worldState, perpetratorId);
    const bystanders = worldState.npcs.filter(
      (n) => n.status === 'active' && n.communityId === communityId
        && n.id !== perpetratorId && n.id !== victimId,
    );
    for (const bystander of bystanders) {
      behavior.applyStress(worldState, bystander.id, WITNESS_STRESS);

      // Each bystander's OWN perception sets their own confidence —
      // the same real, already-entity-specific mechanism the victim's
      // own knowledge row uses above, not a second, invented "distant
      // witness" discount with no measurement behind it.
      const confidence = perception.receivedConfidence(worldState, bystander.id, identifiable);
      worldStore.addKnowledge(worldState, {
        entityId: bystander.id,
        subjectEntityId: perpetratorId,
        factType: confidence >= 0.5 ? 'known' : 'assumption',
        factContent: `entity ${perpetratorId} committed ${category}`,
        confidenceLevel: confidence,
        sourceEntityId: perpetratorId,
        // Direct, present-at-the-scene perception, not hearsay — the
        // same real distinction `recordCrime`'s own victim block
        // already draws, carried to a second real holder of it.
        spreadRate: 0.08,
        distortionLevel: 1 - confidence,
        tick,
      });
    }
  }

  return incident;
}

// ---------------------------------------------------------------------
// attributionOf — task #218's "real attribution tiers"
// ---------------------------------------------------------------------
//
// Four words, and three of them were already real before this
// function existed — it names and exposes a distinction the data
// already drew, rather than inventing a new one.
//
//   actual     ground truth. `perpetratorId` is who did it;
//              `principalId` is who ordered or paid for it
//              (`recordCrime`'s own `principalEntityId`, null for an
//              ordinary offence). Only a caller with god's-eye access
//              to `worldState` sees this tier — no in-world character
//              ever does.
//   known      `policing.investigate`/`runPolicing` has already
//               CLEARED the case. The real, institutional answer, and
//               it is always about `perpetratorId` — nothing in this
//               engine investigates who a cleared perpetrator was
//               working for, which is the honest, declared point of
//               contracting a crime out rather than committing it
//               yourself (see `contracting.js`'s own header).
//   suspected  nobody has CONFIRMED it, but the victim holds a real
//               belief anyway — the same `entity_knowledge` row
//               `recordCrime`'s own victim-knowledge block already
//               writes, `known`-to-the-victim or merely `assumption`,
//               either way never institutionally confirmed.
//   unknown    neither of the above. Nobody — not the state, not the
//               victim — has any real answer at all.
//
// A case can be BOTH `known` and `suspected` at once (the victim's own
// private belief does not stop existing once the state confirms it) —
// this function reports the strongest real tier rather than one that
// silently drops the weaker fact.
function attributionOf(worldState, incidentId) {
  const incident = (worldState.crimeIncidents || []).find((i) => i.id === incidentId);
  if (!incident) throw new Error(`attributionOf: no crime incident ${incidentId}`);

  const actual = {
    perpetratorId: incident.perpetrator_entity_id,
    principalId: incident.principal_entity_id ?? null,
  };

  let belief = null;
  if (incident.victim_entity_id !== null && incident.victim_entity_id !== undefined) {
    const row = (worldState.entityKnowledge || [])
      .filter((k) => k.entity_id === incident.victim_entity_id
        && k.subject_entity_id !== null
        && k.fact_content === `entity ${incident.perpetrator_entity_id} committed ${incident.category}`)
      .sort((a, b) => b.acquired_tick - a.acquired_tick)[0];
    if (row) belief = { entityId: row.subject_entity_id, confidence: Number(row.confidence_level) };
  }

  if (incident.cleared === true) {
    return { actual, tier: 'known', believedPerpetratorId: actual.perpetratorId, belief };
  }
  if (belief !== null) {
    return { actual, tier: 'suspected', believedPerpetratorId: belief.entityId, belief };
  }
  return { actual, tier: 'unknown', believedPerpetratorId: null, belief: null };
}

// -- the generators -----------------------------------------------------

// Do these two share a family? A fight inside a household is a
// different statistic from a fight in the street, and `families` plus
// `family_memberships` already say which is which.
function sharesFamily(worldState, aId, bId) {
  const families = (worldState.familyMemberships || [])
    .filter((m) => m.entity_id === aId)
    .map((m) => m.family_id);
  if (families.length === 0) return false;
  return (worldState.familyMemberships || [])
    .some((m) => m.entity_id === bId && families.includes(m.family_id));
}

// An escalation that has already been decided, named.
//
// Called from `runSecurityPhase` with the outcome `keys.resolveAggression`
// just produced. This does not re-decide anything and does not roll:
// the aggression key already ran, already wrote back, and already said
// `escalatesToConflict`. All that was missing was a record saying what
// kind of crime that was.
// **Task #136: a real per-incident force-level rating — closing a gap this
// file's own `recordEscalation` had been carrying since it was written.**
//
// `responseLevel` is a real, per-incident, trait-derived number
// (`keys.resolveAggression`'s own formula) — and every call to this
// function already received it. The bug is what happened to it next:
// `severity: Math.max(severityFloor, responseLevel)` almost always keeps
// the FLOOR, because `SEVERITY.violent`/`.domestic` (70/65) sit well above
// `responseLevel`'s own real range for a FIRED escalation. So the one real
// signal describing how hard a specific incident hit was computed and then
// thrown away — every violent incident read as a flat 70, every domestic
// one a flat 65, regardless of how it actually happened. "Choke, knee,
// punch" (this task's own examples) had nowhere to attach to.
//
// **Measured, not guessed, and said so.** `keys.js`'s own seventeenth
// standing rule already measured `responseLevel` over the ELIGIBLE-PAIR
// population at one snapshot (p50 5, p95 28, max 36) — the wrong
// population for THIS purpose, because that is everyone a flashpoint could
// draw against, not the incidents that actually fired. Conflict keeps
// climbing every tick until a flashpoint hits, so by the time one does,
// `responseLevel` is usually well past the floor it needed to clear. A
// real 400-tick world (`scripts/measure-world.mjs`'s own seeded-world
// method, one seed) recorded every FIRED escalation's `responseLevel`
// directly: 9 incidents, values 57, 58, 67, 67, 69, 69, 71, 76, 81 — min
// 57, p50 69, max 81. Nothing in that real sample falls anywhere near the
// eligible-pair snapshot's own numbers, because it is a different
// population by construction.
//
// Four bands, at clean decade boundaries bracketing that real sample —
// `push` below the cluster, `punch`/`knee` spanning the dense middle,
// `choke` above it — not a guessed curve. Small sample (n=9, one seed);
// recalibrate against a larger one if a later measurement disagrees, the
// same posture the seventeenth rule's own four attempts already model.
//
// **The names are a real, citable ordering, not four interchangeable
// synonyms for "hit somebody."** The National Institute of Justice's own
// use-of-force continuum splits unarmed technique into "soft" control
// holds and "hard" strikes, and treats neck restraints as the most
// dangerous unarmed technique a department can authorize — which is why
// most U.S. departments either ban or heavily restrict them. `push` is
// the soft/control end; `punch` and `knee` are hard strikes, ascending;
// `choke` is the neck-restraint end — the same real ordering, not an
// invented one.
//
// **A fifth, real technique sits above all four, by direct
// instruction: "add in a pistol whip."** The same NIJ continuum lists
// an impact-weapon tier above empty-hand technique — a firearm used
// as a blunt object rather than fired, which is exactly what
// pistol-whipping is and why it is charged as aggravated (weapon-
// involved) assault rather than simple assault in U.S. law despite no
// shot being fired. `weapons.equippedFirearm` is the real, already-
// built check for "holds a real firearm" — checked regardless of
// ammo, the identical fact `isFunctioningFirearm` already reads the
// OPPOSITE way to decide `category` (that file's own header: an
// unloaded gun stays an unarmed INCIDENT on purpose, so a struggle
// over an empty pistol is not double-counted as a shooting). This is
// the one real case that fact was always going to matter for: an
// equipped firearm that is not currently functioning (no held
// ammunition) still gets swung, and `'pistol_whip'` is the real,
// separate `force_level` for that — never a push/punch/knee/choke
// band, because none of those four describe striking with a held
// weapon, and never the `gun` category, because no round was fired.
const FORCE_LEVELS = [
  { name: 'push', max: 60 },
  { name: 'punch', max: 70 },
  { name: 'knee', max: 80 },
  { name: 'choke', max: Infinity },
];

function forceLevelFor(responseLevel) {
  if (!Number.isFinite(responseLevel)) return null;
  for (const band of FORCE_LEVELS) {
    if (responseLevel < band.max) return band.name;
  }
  return FORCE_LEVELS[FORCE_LEVELS.length - 1].name;
}

function recordEscalation(worldState, options = {}) {
  const { perpetratorId, victimId, tick = worldState.tick ?? 0, responseLevel = null } = options;

  // **Armed or not, asked literally — and asked of the right thing.**
  // §9 lists `gun` as its own category and this file declared it
  // ungeneratable for exactly one reason, in its own words: nothing in
  // the schema could distinguish an armed offence from an unarmed one.
  // `weapons.isFunctioningFirearm` can — a real firearm, equipped, AND
  // a held round of its own real ammunition (`weapons.js`'s own
  // header). A plain `inventory.hasEquippedCategory(..., 'protection')`
  // would have called an equipped `shield` a gun the day one existed,
  // and would have called an unloaded firearm armed; this is the
  // narrower, correct question, and a gun with no bullets falls back to
  // whatever this would have classified as unarmed.
  //
  // It takes precedence over `domestic` and `violent` because it is
  // the more specific fact: a §9 crime report that recorded an armed
  // assault as a plain one would lose the thing the category exists to
  // count.
  const functioning = weapons.isFunctioningFirearm(worldState, perpetratorId);
  const category = functioning
    ? 'gun'
    : sharesFamily(worldState, perpetratorId, victimId) ? 'domestic' : 'violent';

  // The real round(s) this incident just spent — never more than what
  // is actually held. A real switch (`weapons.isSwitchModified`) spends
  // a full burst instead of one round and reads at the same
  // `GUN_SEVERITY_RATIO` bump below, rather than a second invented
  // category for "automatic".
  if (functioning) weapons.fireRound(worldState, perpetratorId);
  const switched = functioning && weapons.isSwitchModified(worldState, perpetratorId);
  const severityFloor = switched
    ? Math.round(SEVERITY[category] * GUN_SEVERITY_RATIO)
    : SEVERITY[category];

  // **Not a live gauge — a snapshot, taken once, at the moment this
  // incident is recorded, same as `severity` on the same line below.**
  // Null for an armed (fired) incident (push/punch/knee/choke are
  // unarmed techniques; a shooting is not any of them) and for any
  // escalation whose `responseLevel` was never passed in at all. A
  // real equipped firearm that is NOT functioning (no held ammunition
  // — see this file's own `category` comment above for why that stays
  // an unarmed incident) still gets swung: `'pistol_whip'`, the real,
  // separate fifth technique this file's own `FORCE_LEVELS` header
  // names, checked before the ordinary push/punch/knee/choke bands.
  const pistolWhipping = !functioning && !!weapons.equippedFirearm(worldState, perpetratorId);
  const forceLevel = functioning
    ? null
    : (pistolWhipping ? 'pistol_whip' : forceLevelFor(responseLevel));

  return recordCrime(worldState, {
    category,
    perpetratorId,
    victimId,
    tick,
    severity: responseLevel === null ? severityFloor : Math.max(severityFloor, responseLevel),
    detail: 'escalated from standing conflict',
    forceLevel,
  });
}

// How hard this person is being squeezed, 0..1.
//
// Poverty and shortage, and nothing about them. Somebody at or above
// the poverty line with no shortage returns 0 and never draws.
// **`povertyDepth` rather than `(line - worth) / line` written out
// here.** The first version of this did write it out, and produced no
// crime at all under total destitution: in a world where most people
// own nothing the median is 0, so the line is 0, so `worth < line` is
// false for everybody and the poorest possible world reported nobody
// poor. A zero line means everybody is poor, not nobody, and that
// belongs in one place — see `areaStats.povertyDepth`.
function deprivationPressure(worldState, npc, { line, scarcity }) {
  const worth = economy.getNetWorth(worldState, npc.id);
  const depth = areaStats.povertyDepth(worth, line);
  if (depth <= 0) return 0;
  return Math.min(1, depth * (1 + scarcity * SCARCITY_WEIGHT));
}

// Deprivation crime for the whole living population, once per tick.
//
// Runs inside the Security phase — the pipeline stays at eleven.
function runDeprivationCrime(worldState, tick = worldState.tick ?? 0) {
  const line = areaStats.povertyLine(worldState);
  // **Per city, not once for the world** — the same bug `runMortality`
  // and `runBirths` had: a famine in one city used to raise deprivation
  // pressure, and therefore theft, everywhere else too. `line` stays
  // world-wide on purpose (`areaStats.povertyLine`'s own design).
  const scarcityByCity = new Map();
  const scarcityFor = (cityId) => {
    if (scarcityByCity.has(cityId)) return scarcityByCity.get(cityId);
    const value = mortality.survivalScarcity(worldState, cityId);
    scarcityByCity.set(cityId, value);
    return value;
  };
  const incidents = [];
  if (line === null) return incidents;

  // One pass to find, per community, somebody worth stealing from.
  // A theft needs a victim above the line; without one the same
  // pressure comes out as a property offence instead, which is the
  // distinction §9 draws between "theft" and "property crime".
  const targetsByCommunity = new Map();
  for (const npc of worldState.npcs) {
    if (npc.communityId === null || npc.communityId === undefined) continue;
    const worth = economy.getNetWorth(worldState, npc.id);
    if (!Number.isFinite(worth) || areaStats.isBelowPovertyLine(worth, line)) continue;
    if (worth <= 0) continue;   // nothing to take is not a target
    const existing = targetsByCommunity.get(npc.communityId);
    if (!existing || worth > existing.worth) targetsByCommunity.set(npc.communityId, { npc, worth });
  }

  for (const npc of worldState.npcs) {
    const scarcity = scarcityFor(cityOf(worldState, npc));
    const pressure = deprivationPressure(worldState, npc, { line, scarcity });
    if (pressure <= 0) continue;

    // **A real sub-city property-crime weight, when a crime hot-spot
    // pack covers this community — never the person, only the place.**
    // `crimeHotspotPacks.js`'s own header on why this is a two-city
    // (LA/Chicago) exception and why it stays out of the violent-crime
    // mechanism entirely. `?? 1` is the fallback for every other city,
    // where no pack covers any community — bit-identical to before
    // this existed.
    const community = (worldState.communities || []).find((c) => c.id === npc.communityId);
    const hotspotWeight = community?.crimeHotspotWeight ?? 1;
    // **Idle youth (task #166), the real, cited extension of the
    // identical shape `hotspotWeight` already is**: a real multiplier
    // on this one already-generated mechanism, never a second,
    // disagreeing one. See `isIdleYouth`'s own header for the real
    // citations and why `IDLE_YOUTH_WEIGHT` is what it is.
    const idleYouthWeight = isIdleYouth(worldState, npc, tick) ? IDLE_YOUTH_WEIGHT : 1;
    if (seededDraw([npc.id, tick, 'crime:deprivation'])
      >= pressure * BASE_DEPRIVATION_RISK * hotspotWeight * idleYouthWeight) continue;

    const target = targetsByCommunity.get(npc.communityId);
    // Never the offender themselves — a world with one rich person in
    // a block would otherwise have them rob themselves.
    const victim = target && target.npc.id !== npc.id ? target.npc : null;

    const incident = recordCrime(worldState, {
      category: victim ? 'theft' : 'property',
      perpetratorId: npc.id,
      victimId: victim ? victim.id : null,
      tick,
      detail: `deprivation pressure ${Math.round(pressure * 100)}`,
    });

    // **A theft takes something.** Before `server/inventory.js` there
    // was nothing to take: the victim lost nothing, the offender
    // gained nothing, and the only trace was a row saying it happened.
    // The least valuable thing the victim holds is taken — somebody
    // stealing out of deprivation takes what they can carry, and
    // taking the best item would make every theft a heist.
    //
    // **Task #186's own real gap, closed here rather than invented
    // twice.** This loop never had an individual-scale defense term —
    // `heists.targetDefenseOf` already reduces an ORGANIZATION's own
    // robbery odds from its real guards and cameras, and no equivalent
    // ever existed for a person. `companions.deterredByCompanion`
    // returns `false` immediately, with no seeded draw at all, for
    // anyone without a real equipped dog — bit-identical to every
    // world before this existed. See `companions.js`'s own header on
    // why this is wired here and not into `keys.resolveAggression`.
    if (victim) {
      const deterred = companions.deterredByCompanion(worldState, victim.id, { tick });
      if (deterred) {
        incident.detail += '; deterred by a real guard dog';
      } else {
        const holdings = inventory.holdingsOf(worldState, victim.id)
          .filter((h) => !h.equipped);
        if (holdings.length > 0) {
          const target = holdings.reduce((least, h) => {
            const value = barterValue(worldState, h.item_name);
            return value < barterValue(worldState, least.item_name) ? h : least;
          });
          inventory.transfer(worldState, {
            fromId: victim.id, toId: npc.id, itemName: target.item_name, quantity: 1, tick,
          });
          incident.detail += `; took a ${target.item_name}`;
        }
      }
    }

    incidents.push(incident);
  }

  return incidents;
}

// -- friction -------------------------------------------------------------

// How much strain these two are under, 0..1, from what the Behavior
// Engine has actually observed about them.
//
// **Unknown is not calm.** A person with no `entity_state` row has not
// been observed, and `behavior.moodFor` already shipped the bug of
// reading that as "content". Somebody unobserved contributes nothing to
// the average rather than a zero — and where NEITHER has been observed,
// there is no strain reading at all and friction is driven by the other
// two terms alone.
function strainBetween(worldState, aId, bId) {
  const levels = [];
  for (const row of worldState.entityState || []) {
    if (row.entity_id !== aId && row.entity_id !== bId) continue;
    const level = Number(row.stress_level);
    if (Number.isFinite(level)) levels.push(level);
  }
  if (levels.length === 0) return 0;
  const mean = levels.reduce((a, b) => a + b, 0) / levels.length;
  return Math.max(0, Math.min(1, (mean - FRICTION_STRAIN_FLOOR) / (100 - FRICTION_STRAIN_FLOOR)));
}

// What this pair's circumstances currently justify, 0..100.
function frictionTarget(worldState, relationship) {
  const trust = Number(relationship.trust ?? 50);
  const distrust = Math.max(0, Math.min(1, (50 - trust) / 50));
  const rivalry = Math.max(0, Math.min(1, Number(relationship.competition ?? 0) / 100));
  const strain = strainBetween(worldState, relationship.entity_a_id, relationship.entity_b_id);
  // The mean of the two terms that are ABOUT these two people, scaled
  // by the strain they are under. So a rivalry alone is a rivalry — it
  // takes distrust as well to make a feud — and pressure makes an
  // existing feud worse rather than manufacturing one out of nothing.
  return ((distrust + rivalry) / 2) * (1 + strain) * 100;
}

// Move `relationships.conflict` toward what circumstances justify.
//
// Called from `runSocialPhase` beside `births.advanceBonds`, which is
// the pass this mirrors — see the long note above FRICTION_CONTACT_FLOOR
// for the deadlock this exists to break. Returns events for crossings
// only, never for the condition (standing rule 7): a pair sitting above
// the threshold for a decade is one event, not three thousand.
function advanceFriction(worldState, options = {}) {
  const { tick = worldState.tick ?? 0, threshold = null } = options;
  const events = [];

  for (const relationship of worldState.relationships || []) {
    if (relationship.entity_a_id === relationship.entity_b_id) continue;
    if ((relationship.interaction_count ?? 0) < FRICTION_CONTACT_FLOOR) continue;

    const before = Number(relationship.conflict ?? 0);
    const target = frictionTarget(worldState, relationship);
    const after = Math.max(0, Math.min(100,
      Math.round((before + (target - before) * FRICTION_RATE) * 10000) / 10000));
    relationship.conflict = after;

    if (threshold !== null && before <= threshold && after > threshold) {
      events.push({
        type: 'feud_opened',
        severity: 'medium',
        note: `entities ${relationship.entity_a_id} and ${relationship.entity_b_id} `
          + 'fell into open conflict',
        tick,
        affected_entity_ids: [relationship.entity_a_id, relationship.entity_b_id],
        global_effects: { conflict: after },
      });
    }
  }

  return events;
}

// -- reading ------------------------------------------------------------

function incidentsIn(worldState, communityId, options = {}) {
  const { sinceTick = null } = options;
  return (worldState.crimeIncidents || []).filter(
    (i) => i.community_id === communityId
      && (sinceTick === null || i.tick >= sinceTick),
  );
}

// Counts for **every** category, always — including the ones nothing
// generates. A caller iterating this gets the same eight keys from
// every area in every world, which is what makes two areas comparable
// at all. Pair it with `CATEGORIES` to tell a measured zero from an
// unmodelled one.
function countsByCategory(worldState, communityId, options = {}) {
  const counts = {};
  for (const category of CRIME_CATEGORIES) counts[category] = 0;
  for (const incident of incidentsIn(worldState, communityId, options)) {
    counts[incident.category] += 1;
  }
  return counts;
}

// Incidents per 1,000 residents. **Rates, not counts, are what
// compare** — a block of 40 people and a district of 4,000 cannot be
// ranked on raw totals, and every cross-area statistic in this project
// is normalised for that reason.
//: The window a "current" crime rate is measured over, and the rate at
//: which a place reads as maximally dangerous.
//:
//: A cumulative count is not a rate — every community's total only ever
//: rises, so a place that was violent a decade ago and is quiet now
//: would read as dangerous forever. One year of ticks is the shortest
//: window that is not dominated by whether anything happened last week.
//:
//: **The reference was 40 and it was wrong by a factor of seven,
//: measured.** It was chosen so that "roughly one person in
//: twenty-five involved in a recorded incident in a year reads as
//: fully dangerous" — a sentence about a real society, written before
//: anybody measured what THIS engine produces.
//:
//: Measured across five seeded 600-tick worlds, 24 communities:
//:
//:     raw per-area rate   p50 80   p90 364   max 6000
//:     world rate          90 per 1,000 per year
//:
//: Every populated area sits two to four times over 40, so
//: `communities.crime` read **100 in 18 of 24 areas and 0 in the
//: other 4** — four distinct values across the whole sample, and a
//: player looking at the two numbers they look at first could not tell
//: four of five neighbourhoods apart. `getCommunityHealth` subtracts
//: `crime / 2`, so the same defect floored health at 0 in the same
//: areas. One cause, both symptoms.
//:
//: 280 is the 95th percentile of the SHRUNK distribution below, so the
//: worst area in twenty reads as fully dangerous and everything else
//: has somewhere to sit. Measured, not chosen — CLAUDE.md's twelfth
//: rule, third clause, which this file has now been on the wrong side
//: of twice.
const DANGER_WINDOW_TICKS = 365;
const DANGER_REFERENCE_PER_1K = 280;

//: **How much exposure a small area needs before its own rate is
//: believed**, in person-years. The second half of the same defect, and
//: it is not the reference's fault.
//:
//: A per-1,000 rate cannot be estimated from thirty people. Measured on
//: the same worlds: one recorded incident reads as 58-100 in an area of
//: 13-43, and an area of 13 hits the ceiling on its first offence. The
//: extreme case in the sample was a community of ONE person with six
//: incidents — **6,000 per 1,000 per year**, which is not a crime rate,
//: it is a division.
//:
//: The standard treatment for small-area rates is shrinkage toward the
//: parent rate, and it is a published method rather than something
//: invented here — the same justification as Köppen-Geiger in
//: `world-layer/imports/noaaImport.js`. An area's estimate is pulled
//: toward the world's own rate in proportion to how little evidence it
//: has:
//:
//:     (incidents + k × worldRatePerPerson) / (personYears + k) × 1000
//:
//: **k = 20 was estimated from the data, not picked.** Method of
//: moments on the measured worlds gives k ≈ 19.5, stable whether the
//: floor is 5 or 10 residents. The unfiltered estimate is 1.8 — and
//: that is worth recording, because the single one-person community
//: contributed **87% of the observed between-area variance** and was
//: about to set this constant for the whole engine on its own. A
//: community of one person is not a community.
//:
//: What it does to the same 24 areas:
//:
//:     before   4 distinct values,  18 at 100, 4 at 0
//:     after   20 distinct values,   1 at 100, 0 at 0
//:
//: Note that an area with no incidents no longer reads 0. That is
//: deliberate and it is the honest half: thirty-five people with a
//: quiet year in a violent town have not been shown to be safe, and
//: `unknown is not zero` cuts this way too.
const SHRINKAGE_EXPOSURE = 20;

// How dangerous each community currently is, 0..1, keyed by community
// id. Built once for a whole pass rather than asked per person —
// `traitDrift` needs it for every NPC in the world and recomputing it
// 150 times would walk the incident log 150 times.
//
// A community with nobody in it is absent from the map rather than
// present at 0: an empty block is not a safe one, it is unmeasured.
function dangerByCommunity(worldState, options = {}) {
  const { tick = worldState.tick ?? 0, window = DANGER_WINDOW_TICKS } = options;
  const danger = new Map();
  for (const community of worldState.communities || []) {
    // **The shrunk rate, the same one `territory.conditionsOf` reads.**
    // This used the raw rate against a reference of 40, which means it
    // returned exactly 1 for 18 of the 24 measured areas — so
    // `traitDrift`'s pull toward criminality was the SAME in nearly
    // every neighbourhood in every world, which is the constant this
    // map exists to stop being. Two consumers of one number must not
    // compute it two ways (third standing rule).
    const rate = shrunkRatePer1k(worldState, community.id, { sinceTick: tick - window });
    if (rate === null) continue;
    danger.set(community.id, Math.min(1, rate / DANGER_REFERENCE_PER_1K));
  }
  return danger;
}

// The raw observed rate. Kept, because it is the honest count of what
// happened and some questions want exactly that — but it is NOT what a
// displayed 0..100 level should be built from at these populations.
// See `SHRINKAGE_EXPOSURE`.
function ratePer1k(worldState, communityId, options = {}) {
  const population = areaStats.residentsOf(worldState, communityId).length;
  if (population === 0) return null;
  const total = incidentsIn(worldState, communityId, options).length;
  return Math.round((total / population) * 1000 * 100) / 100;
}

// The world's own rate, which is the prior a small area is shrunk
// toward. Null where there is nobody at all to have a rate.
function worldRatePer1k(worldState, options = {}) {
  const population = (worldState.npcs || []).filter((n) => n.status !== 'deceased').length;
  if (population === 0) return null;
  const { sinceTick = null } = options;
  const total = (worldState.crimeIncidents || [])
    .filter((i) => sinceTick === null || Number(i.tick) >= sinceTick).length;
  return Math.round((total / population) * 1000 * 100) / 100;
}

// The rate a 0..100 level should be built from: the area's own
// evidence, pulled toward the world's rate in proportion to how little
// of it there is.
//
// **Returns null for an area with nobody in it**, exactly as
// `ratePer1k` does — an empty block is unmeasured, not safe. And it
// falls back to the raw rate where the world itself has no rate to
// shrink toward, which cannot happen in a populated world but would
// otherwise be a silent 0/0.
function shrunkRatePer1k(worldState, communityId, options = {}) {
  const population = areaStats.residentsOf(worldState, communityId).length;
  if (population === 0) return null;
  const incidents = incidentsIn(worldState, communityId, options).length;

  const worldRate = worldRatePer1k(worldState, options);
  if (worldRate === null) return ratePer1k(worldState, communityId, options);

  const priorPerPerson = worldRate / 1000;
  const shrunk = (incidents + SHRINKAGE_EXPOSURE * priorPerPerson)
    / (population + SHRINKAGE_EXPOSURE);
  return Math.round(shrunk * 1000 * 100) / 100;
}

// World totals, for the denominator a comparison needs.
function worldCounts(worldState, options = {}) {
  const { sinceTick = null } = options;
  const counts = {};
  for (const category of CRIME_CATEGORIES) counts[category] = 0;
  for (const incident of worldState.crimeIncidents || []) {
    if (sinceTick !== null && incident.tick < sinceTick) continue;
    counts[incident.category] += 1;
  }
  return counts;
}

module.exports = {
  CATEGORIES,
  CRIME_CATEGORIES,
  GENERATED_CATEGORIES,
  BASE_DEPRIVATION_RISK,
  IDLE_YOUTH_AGE_RANGE,
  IDLE_YOUTH_WEIGHT,
  isIdleYouth,
  FRICTION_CONTACT_FLOOR,
  FRICTION_STRAIN_FLOOR,
  FRICTION_RATE,
  strainBetween,
  frictionTarget,
  advanceFriction,
  SCARCITY_WEIGHT,
  SEVERITY,
  GUN_SEVERITY_RATIO,
  FORCE_LEVELS,
  forceLevelFor,
  HISTORY_SIGNIFICANCE_FLOOR,
  reseedIds,
  recordCrime,
  attributionOf,
  recordEscalation,
  deprivationPressure,
  runDeprivationCrime,
  incidentsIn,
  countsByCategory,
  ratePer1k,
  DANGER_WINDOW_TICKS,
  DANGER_REFERENCE_PER_1K,
  SHRINKAGE_EXPOSURE,
  shrunkRatePer1k,
  worldRatePer1k,
  dangerByCommunity,
  worldCounts,
  sharesFamily,
  WITNESS_STRESS,
};
