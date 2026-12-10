// server/honeypot.js
//
// Task #211: a real honeypot-style social-engineering intel scenario.
// "Honeypot" in the real, documented sense -- using an existing
// relationship's own trust, rather than force or money, to get
// somebody to give up something they know -- composed entirely from
// mechanisms this engine already has, real to their own existing
// questions.
//
// ---------------------------------------------------------------------
// What this reuses, and why nothing here is a second implementation
// ---------------------------------------------------------------------
// **The relationship has to be real first, and this file builds none
// of it.** `meetings.hold`/`births.advanceBonds` already grow real
// trust and love between two people through ordinary contact; a
// honeypot is not a separate courtship engine, it is what somebody
// does with trust that is ALREADY real. `keys.feelingToward(worldState,
// targetId, agentId)` is the identical real question
// `meetings.js#trustDelta` already asks for a negotiation — does the
// target already feel positively toward the agent — reused as the
// one real gate: no real positive feeling, no attempt.
//
// **The risk is `espionage.js`'s own real detection formula, not a
// second one.** `detectionChanceFor(aptitude, range, stance)` takes any
// 0-100 aptitude and was built generic over range/stance from the
// start; `'close'`/`'deep_infiltration'` is the real, honest shape of
// being alone with one specific person trying to get something
// specific out of them — the riskiest real combination that function
// already has a number for, not a value invented for this file.
// `allureOf` is the one new composite, the identical weighted-mean-
// with-neutral-default shape `espionage.espionageAptitudeOf` already
// holds, pointed at the real traits a honeypot actually trades on —
// `social.Charisma`/`social.Persuasion`/`criminal.Deception` — rather
// than Stealth, which answers a different question.
//
// **The payoff is `worldStore`'s own real subjective knowledge store,
// not a new secrets table.** `getKnowledge(worldState, targetId)` is
// every real fact the target personally holds (already populated by
// `hiddenCaches.js`, `crime.js`, `politicalElites.js`, and more); a
// successful, undetected honeypot hands the single most-confident one
// matching `factType` (or any, if none named) to the agent via
// `addKnowledge`, scaled through `perception.receivedConfidence` the
// identical way `bluff.js`/`crime.js` already scale a belief crossing
// from one person's head to another's. The agent's own real
// `knowledgeCharge`-reading downstream callers see it exactly like any
// other fact they came to hold -- no second "stolen secret" vocabulary.
//
// ---------------------------------------------------------------------
// Detection, and why it costs something real rather than nothing
// ---------------------------------------------------------------------
// A detected attempt lowers real trust between the two (the same
// `worldStore.adjustRelationship`/clamp discipline `meetings.hold`
// already holds) and writes the target a real memory of having
// realized it — the honest mirror of `disposition.capture`'s own
// memory write for the person on the other end of a real event.
// Nothing here invents a second "caught" consequence (heat, fear) on
// top of that; `heat.js`'s own real scope is a faction's own
// territory, and this is one person's own relationship, which trust
// already carries.
'use strict';

const worldStore = require('./worldStore.js');
const keys = require('./keys.js');
const espionage = require('./espionage.js');
const perception = require('./perception.js');
const { getLiveEntity } = require('./entityTraits.js');
const { seededDraw } = require('./seeded.js');

const ALLURE_WEIGHTS = { Charisma: 0.4, Persuasion: 0.3, Deception: 0.3 };
const DETECTED_TRUST_PENALTY = -10;

function allureOf(worldState, entityId) {
  const live = getLiveEntity(worldState, entityId);
  const charisma = Number(live?.traits?.social?.Charisma);
  const persuasion = Number(live?.traits?.social?.Persuasion);
  const deception = Number(live?.traits?.criminal?.Deception);
  return ALLURE_WEIGHTS.Charisma * (Number.isFinite(charisma) ? charisma : 50)
    + ALLURE_WEIGHTS.Persuasion * (Number.isFinite(persuasion) ? persuasion : 50)
    + ALLURE_WEIGHTS.Deception * (Number.isFinite(deception) ? deception : 50);
}

function requireLiving(worldState, entityId, label) {
  const npc = (worldState.npcs || []).find((n) => n.id === Number(entityId));
  if (!npc) throw new Error(`${label}: no living entity ${entityId}.`);
  return npc;
}

function attemptHoneypot(worldState, agentId, options = {}) {
  const { targetEntityId, factType = null, tick = worldState.tick ?? 0 } = options;
  if (targetEntityId == null) {
    throw new Error('attemptHoneypot requires a real targetEntityId.');
  }
  const agent = Number(agentId);
  const target = Number(targetEntityId);
  if (agent === target) {
    throw new Error('attemptHoneypot: a honeypot needs a real counterpart, not yourself.');
  }
  requireLiving(worldState, agent, 'attemptHoneypot');
  requireLiving(worldState, target, 'attemptHoneypot');

  const feeling = keys.feelingToward(worldState, target, agent);
  if (feeling === null || feeling <= 0) {
    return {
      attempted: false, detected: false, fact: null, feeling,
      reason: 'the target holds no real positive feeling toward the agent yet',
    };
  }

  const allure = allureOf(worldState, agent);
  const detectionChance = espionage.detectionChanceFor(allure, 'close', 'deep_infiltration');
  const detected = seededDraw([
    worldState.seed ?? 'world', 'honeypot-detect', agent, target, tick,
  ]) < detectionChance;

  if (detected) {
    const rel = worldStore.adjustRelationship(worldState, target, agent, 'social', { trust: DETECTED_TRUST_PENALTY });
    rel.trust = Math.max(0, Math.min(100, rel.trust));
    worldStore.addMemory(worldState, {
      entityId: target, memoryType: 'negative', category: 'social',
      description: 'realized they had been worked for information',
      importance: 80, emotionLevel: -70,
      relatedEntityIds: [agent], tick,
    });
    return { attempted: true, detected: true, fact: null, feeling, allure, detectionChance };
  }

  const known = worldStore.getKnowledge(worldState, target)
    .filter((k) => factType === null || k.fact_type === factType)
    .sort((a, b) => (b.confidence_level ?? 0) - (a.confidence_level ?? 0));
  const held = known[0] ?? null;

  if (!held) {
    return {
      attempted: true, detected: false, fact: null, feeling, allure, detectionChance,
      reason: 'the target knows nothing real matching that',
    };
  }

  const confidenceLevel = perception.receivedConfidence(worldState, agent, held.confidence_level) ?? held.confidence_level;
  const learned = worldStore.addKnowledge(worldState, {
    entityId: agent,
    subjectEntityId: held.subject_entity_id,
    factType: held.fact_type,
    factContent: held.fact_content,
    confidenceLevel,
    sourceEntityId: target,
    spreadRate: held.spread_rate,
    distortionLevel: held.distortion_level,
    tick,
  });

  return { attempted: true, detected: false, fact: learned, feeling, allure, detectionChance };
}

module.exports = {
  ALLURE_WEIGHTS,
  DETECTED_TRUST_PENALTY,
  allureOf,
  attemptHoneypot,
};
