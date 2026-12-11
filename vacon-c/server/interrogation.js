// server/interrogation.js
//
// Task #229, first half: "real interrogation mechanic with reliability
// tiers." No document in this repository names this verbatim (checked:
// `grep -rliE "interrogat"` turns up only `meetings.js`'s own "a
// meeting is not an interrogation" scope note), so this is the same
// investigate-first shape as tasks #223-#228.
//
// **The real substrate this closes, and the real one it deliberately
// does not touch.** `justice.js#judge`'s own header already draws the
// line this file has to respect: "there is no evidence, no testimony,
// no chain of custody and no witness reliability anywhere in the
// schema, so a model of doubt would have nothing to draw a verdict
// from except a coin... that is a deliberate limit rather than an
// oversight." An interrogation mechanic that fed a court's verdict
// would be exactly the uncalibrated coin that header refuses to add.
// What IS real and untouched by that limit: `disposition.js`'s own
// `captures[]` record (task #216 — a real, open custody state) and
// `crime_incidents.principal_entity_id` (task #218's real "who
// ordered this" ground truth, read nowhere except `crime
// .attributionOf`'s own narrow victim-belief matcher). Interrogating a
// real captive about a real incident they have real standing to know
// about is a genuinely new real question, answered from real data,
// that never touches a court's own guilt verdict.
//
// **Reliability tiers, not a coin.** `traits.js`'s `criminal` family
// names `Crew Loyalty` — defined on every NPC, read nowhere in
// `server/*.js` until this file (confirmed: `grep -rn "Crew Loyalty"
// server/*.js` returns only its own definition), the eleventh standing
// rule's shape again. It is exactly the real trait a captive's silence
// should be gated on. `Heat Tolerance` (already read, by `policing.js`,
// as "skill at not being caught") joins it as the other half of real
// resistance to pressure. `behavioral.Honesty` (already read by
// `archetypes.js`) decides whether a captive who DOES talk tells the
// truth. `social.Persuasion`/`Charisma` (already read by `gifts.js`/
// `influence.js`) are the interrogator's own real rapport skill.
//
// **Two real methods, not an invented probability for each.** Whether
// rapport-based or coercive interrogation produces more reliable
// information is not this file's own guess — coercive methods are
// well documented in the real interrogation literature (Kassin &
// Gudjonsson's 2004 review of the false-confession research, and the
// documented move from the Reid technique toward PEACE-model rapport-
// based interviewing specifically on reliability grounds) to carry a
// real, substantial risk of producing FALSE information under
// pressure, never the reverse. `COERCIVE_RELIABILITY_PENALTY` is
// flagged interpretive the same way `crime.BASE_DEPRIVATION_RISK` is —
// its DIRECTION is the real, cited finding; its exact size is this
// engine's own interpretive choice, because no study gives a number
// this engine's own 0-100 trait scale could borrow directly.
//
// **Reuses `contest.winProbability` for both real draws rather than
// inventing two new formulas.** "Does the interrogator's rapport
// overcome the captive's resistance" and "does the captive, having
// decided to talk, tell the truth" are both the identical real
// question `winProbability` already answers for a contest: two
// comparable 0-100 ratings, a calibrated sigmoid between them, capped
// short of certainty. The seventeenth standing rule's own lesson —
// grafting a freshly-chosen threshold onto ground an already-
// calibrated model covers is how a balance gets re-broken — argues for
// reuse here exactly as it already did for `resolveLoserOutcome` and
// `leadership.complianceDraw`.
//
// **A false lead names a real, different, innocent entity — never an
// invented name.** A captive who lies under this model does not
// invent a person; they misdirect toward someone this engine already
// generated, the same "a mission is never about nothing" discipline
// `missions.js` already holds for its own objects.
//
// **Ownership is validated the identical way `disposeOfCapture`
// already validates it** — `disposition.capturesOf(worldState,
// {capturedByEntityId})` is the real, only check for "is this my
// captive," reused rather than a second, competing ownership rule.
'use strict';

const disposition = require('./disposition.js');
const contest = require('./contest.js');
const worldStore = require('./worldStore.js');
const { getLiveEntity } = require('./entityTraits.js');
const { seededDraw } = require('./seeded.js');

const METHODS = ['rapport', 'coercion'];
const TIERS = ['confirmed', 'false', 'refused'];

// See header: a real, cited-direction, flagged-interpretive penalty.
// Shifts the truth-draw's comparison centre so a captive under
// coercion is less likely to tell the truth than one approached with
// rapport — never the baseline a captive under rapport is judged
// against, which stays the trait scale's own neutral 50.
const COERCIVE_RELIABILITY_PENALTY = 15;

function meanOfTraits(live, pairs) {
  const values = pairs
    .map(([family, name]) => Number(live?.traits?.[family]?.[name]))
    .filter(Number.isFinite);
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

// A real, different, living entity to misdirect toward — never the
// captive themselves, never the real actual principal (that would
// make a "false" lead indistinguishable from a true one).
function falseLeadFor(worldState, { captiveId, actualPrincipalId, tick, captureId }) {
  const candidates = (worldState.npcs || [])
    .filter((n) => n.id !== captiveId && n.id !== actualPrincipalId);
  if (candidates.length === 0) return null;
  const draw = seededDraw([worldState.seed ?? 'world', 'interrogation-false-lead', captureId, tick]);
  return candidates[Math.min(candidates.length - 1, Math.floor(draw * candidates.length))].id;
}

// The real question this file exists to answer: given a real, open
// capture and a real crime incident, what does interrogating the
// captive actually produce — and how far should anyone trust it.
function interrogate(worldState, options = {}) {
  const {
    captureId, interrogatorId, incidentId, method = 'rapport', tick = worldState.tick ?? 0,
  } = options;

  if (!METHODS.includes(method)) {
    throw new Error(`interrogate: "${method}" is not a real method. The two are: ${METHODS.join(', ')}.`);
  }

  const record = disposition.capturesOf(worldState, { capturedByEntityId: interrogatorId })
    .find((c) => c.id === Number(captureId));
  if (!record) {
    throw new Error(`interrogate: entity ${interrogatorId} holds no real open capture with id ${captureId}.`);
  }
  if (record.disposition !== null) {
    throw new Error(`interrogate: capture ${captureId} was already disposed of (${record.disposition}) -- there is no one left to question.`);
  }

  const captiveId = record.captured_entity_id;
  const captive = (worldState.npcs || []).find((n) => n.id === captiveId);
  if (!captive || captive.status !== 'captive') {
    throw new Error(`interrogate: entity ${captiveId} is not currently a real captive.`);
  }

  const incident = (worldState.crimeIncidents || []).find((i) => i.id === Number(incidentId));
  if (!incident) throw new Error(`interrogate: no real crime incident with id ${incidentId}.`);

  const actualPrincipalId = incident.principal_entity_id ?? null;
  const captiveLive = getLiveEntity(worldState, captiveId);
  const resistance = meanOfTraits(captiveLive, [['criminal', 'Crew Loyalty'], ['criminal', 'Heat Tolerance']]);
  const honesty = meanOfTraits(captiveLive, [['behavioral', 'Honesty']]);

  let talked = true;
  let talkChance = null;
  if (method === 'rapport') {
    const interrogatorLive = getLiveEntity(worldState, interrogatorId);
    const skill = meanOfTraits(interrogatorLive, [['social', 'Persuasion'], ['social', 'Charisma']]);
    // Neither side measured: treated as an even contest, never a
    // guessed refusal or a guessed success.
    talkChance = (skill !== null && resistance !== null)
      ? contest.winProbability(skill, resistance) : 0.5;
    const draw = seededDraw([worldState.seed ?? 'world', 'interrogation-talk', captureId, tick]);
    talked = draw < talkChance;
  }
  // Coercion always produces SOME statement -- the real, documented
  // cost of that is reliability, not refusal, which is exactly why it
  // carries `COERCIVE_RELIABILITY_PENALTY` below rather than a chance
  // of silence.

  if (!talked) {
    return {
      captureId: record.id, captiveId, incidentId: incident.id, method, tier: 'refused',
      believedPrincipalId: null, actualPrincipalId, confidence: 0, talkChance, resistance,
    };
  }

  const reliabilityCentre = method === 'coercion' ? 50 + COERCIVE_RELIABILITY_PENALTY : 50;
  const truthChance = contest.winProbability(honesty ?? 50, reliabilityCentre);
  const truthDraw = seededDraw([worldState.seed ?? 'world', 'interrogation-truth', captureId, tick]);
  const toldTruth = truthDraw < truthChance;

  const believedPrincipalId = toldTruth
    ? actualPrincipalId
    : falseLeadFor(worldState, { captiveId, actualPrincipalId, tick, captureId });
  const tier = toldTruth ? 'confirmed' : 'false';

  worldStore.addKnowledge(worldState, {
    entityId: interrogatorId,
    subjectEntityId: believedPrincipalId,
    factType: 'interrogation',
    factContent: `interrogation of entity ${captiveId}: entity ${believedPrincipalId} ordered incident ${incident.id}`,
    confidenceLevel: toldTruth ? truthChance : 1 - truthChance,
    sourceEntityId: captiveId,
    tick,
  });

  worldStore.addMemory(worldState, {
    entityId: captiveId, memoryType: 'experience', category: 'personal',
    description: method === 'coercion' ? 'was coercively interrogated while held captive' : 'was questioned, rapport-style, while held captive',
    importance: 70, emotionLevel: method === 'coercion' ? 80 : 50,
    relatedEntityIds: [Number(interrogatorId)], tick,
  });

  return {
    captureId: record.id, captiveId, incidentId: incident.id, method, tier,
    believedPrincipalId, actualPrincipalId, confidence: toldTruth ? truthChance : 1 - truthChance,
    talkChance, resistance, truthChance,
  };
}

module.exports = {
  METHODS, TIERS, COERCIVE_RELIABILITY_PENALTY, interrogate,
};
