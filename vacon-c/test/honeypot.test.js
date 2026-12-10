// server/honeypot.js -- task #211, a real honeypot-style social-
// engineering intel scenario. See that file's own header: the
// relationship has to already be real (built by ordinary meetings,
// never by this file), the risk is `espionage.detectionChanceFor`'s
// own real formula at its riskiest real combination, and the payoff
// is `worldStore`'s own real subjective knowledge store.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const honeypot = require('../server/honeypot.js');
const espionage = require('../server/espionage.js');
const worldStore = require('../server/worldStore.js');

const w = engine.WorldState;

function flatTraits(value) {
  return () => value;
}

function person(traitValueFor) {
  return engine.generateNPC({ traitValueFor });
}

function givePositiveFeeling(agent, target, level = 80) {
  w.memories.push({
    id: `hp-pos-${target.id}-${agent.id}`,
    entity_id: target.id,
    memory_type: 'positive',
    category: 'social',
    description: 'feels close to them',
    importance: 80,
    emotion_level: level,
    related_entity_ids: [agent.id],
    tick: w.tick,
    reinforcement_count: 0,
  });
}

test('attemptHoneypot refuses a target who is yourself', () => {
  const agent = person(flatTraits(50));
  assert.throws(
    () => honeypot.attemptHoneypot(w, agent.id, { targetEntityId: agent.id }),
    /not yourself/,
  );
});

test('attemptHoneypot is refused with no real positive feeling yet', () => {
  const agent = person(flatTraits(50));
  const target = person(flatTraits(50));
  const result = honeypot.attemptHoneypot(w, agent.id, { targetEntityId: target.id });
  assert.equal(result.attempted, false);
  assert.equal(result.detected, false);
  assert.equal(result.fact, null);
  assert.equal(result.feeling, null);
});

test('allureOf is the real, weighted Charisma/Persuasion/Deception composite', () => {
  const agent = person((def) => {
    if (def.family === 'social' && def.name === 'Charisma') return 90;
    if (def.family === 'social' && def.name === 'Persuasion') return 70;
    if (def.family === 'criminal' && def.name === 'Deception') return 40;
    return 50;
  });
  const expected = 0.4 * 90 + 0.3 * 70 + 0.3 * 40;
  assert.equal(honeypot.allureOf(w, agent.id), expected);
});

test('attemptHoneypot: a real positive feeling but nothing the target personally knows reports a real, empty attempt', () => {
  const agent = person(flatTraits(90));
  const target = person(flatTraits(50));
  givePositiveFeeling(agent, target);

  const result = honeypot.attemptHoneypot(w, agent.id, { targetEntityId: target.id, factType: 'hidden_cache' });
  assert.equal(result.attempted, true);
  assert.equal(result.fact, null);
  assert.ok(result.feeling > 0);
  if (!result.detected) assert.equal(result.reason, 'the target knows nothing real matching that');
});

test('attemptHoneypot: undetected success hands the agent the target\'s own real fact, scaled through perception', () => {
  // Best real allure (Charisma/Persuasion/Deception all 100) and the
  // worst real suspicion isn't a thing this formula reads -- the
  // detection draw is still real and seeded, so this runs several
  // ticks and asserts on the undetected branch specifically, the same
  // convention `test/espionage.test.js` already holds for its own
  // detection-chance tests.
  const agent = person(flatTraits(100));
  const target = person(flatTraits(50));
  givePositiveFeeling(agent, target);
  worldStore.addKnowledge(w, {
    entityId: target.id, factType: 'hidden_cache', factContent: 'cache-42',
    confidenceLevel: 1, sourceEntityId: target.id, tick: w.tick,
  });

  let foundUndetected = false;
  for (let tick = 0; tick < 25 && !foundUndetected; tick += 1) {
    const result = honeypot.attemptHoneypot(w, agent.id, { targetEntityId: target.id, factType: 'hidden_cache', tick });
    if (result.detected) continue;
    foundUndetected = true;
    assert.ok(result.fact);
    assert.equal(result.fact.entity_id, agent.id);
    assert.equal(result.fact.fact_type, 'hidden_cache');
    assert.equal(result.fact.fact_content, 'cache-42');
    assert.equal(result.fact.source_entity_id, target.id);
    assert.ok(worldStore.getKnowledge(w, agent.id, undefined).some((k) => k.id === result.fact.id));
  }
  assert.ok(foundUndetected, 'the best real allure must go undetected at least once in 25 tries');
});

test('attemptHoneypot: detection lowers real trust and leaves the target a real memory of it, never handing over the fact', () => {
  const agent = person(flatTraits(0));
  const target = person(flatTraits(50));
  givePositiveFeeling(agent, target);
  worldStore.addKnowledge(w, {
    entityId: target.id, factType: 'hidden_cache', factContent: 'cache-99',
    confidenceLevel: 1, sourceEntityId: target.id, tick: w.tick,
  });
  const relBefore = worldStore.getOrCreateRelationship(w, target.id, agent.id, 'social').trust;

  let foundDetected = false;
  for (let tick = 0; tick < 25 && !foundDetected; tick += 1) {
    const result = honeypot.attemptHoneypot(w, agent.id, { targetEntityId: target.id, factType: 'hidden_cache', tick });
    if (!result.detected) continue;
    foundDetected = true;
    assert.equal(result.fact, null);
    const relAfter = worldStore.getOrCreateRelationship(w, target.id, agent.id, 'social').trust;
    assert.ok(relAfter < relBefore, `trust should fall on detection: ${relAfter} vs ${relBefore}`);
    assert.ok(w.memories.some((m) => m.entity_id === target.id
      && m.related_entity_ids.includes(agent.id) && m.description.includes('worked for information')));
  }
  assert.ok(foundDetected, 'the worst real allure must be detected at least once in 25 tries');
});

test('detectionChanceFor is reused unchanged -- close/deep_infiltration, not a second formula', () => {
  const agent = person((def) => {
    if (def.family === 'social' && def.name === 'Charisma') return 70;
    if (def.family === 'social' && def.name === 'Persuasion') return 60;
    if (def.family === 'criminal' && def.name === 'Deception') return 55;
    return 50;
  });
  const target = person(flatTraits(50));
  givePositiveFeeling(agent, target);

  const result = honeypot.attemptHoneypot(w, agent.id, { targetEntityId: target.id });
  const allure = honeypot.allureOf(w, agent.id);
  assert.equal(result.allure, allure);
  assert.equal(result.detectionChance, espionage.detectionChanceFor(allure, 'close', 'deep_infiltration'));
});

test('the real player dispatcher reaches attempt-honeypot end to end', () => {
  const agentNpc = engine.generateNPC();
  const agentPlayer = engine.generatePlayer({ linkedEntityId: agentNpc.id });
  const target = engine.generateNPC();
  givePositiveFeeling(agentNpc, target);

  const out = engine.dispatchAction(agentPlayer.id, {
    action: 'attempt-honeypot', targetEntityId: target.id,
  });
  assert.equal(out.result.attempted, true);
});
