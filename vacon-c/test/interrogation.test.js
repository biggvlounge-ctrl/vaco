// server/interrogation.js -- task #229, first half: a real
// interrogation of a real captive, with a real reliability tier on
// what it produces. Read that file's own header first.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const interrogation = require('../server/interrogation.js');
const contest = require('../server/contest.js');
const { getTraitId } = require('../server/traitDefinitions.js');

let nextId = 970000;

function world() {
  return {
    tick: 10,
    seed: 'interrogation-test',
    npcs: [],
    organizations: [],
    captures: [],
    crimeIncidents: [],
    entityTraits: [],
    entityKnowledge: [],
    memories: [],
  };
}

function person(w, { status = 'active' } = {}) {
  const id = nextId++;
  w.npcs.push({ id, status });
  return id;
}

function setTrait(w, entityId, family, name, value) {
  const traitId = getTraitId(family, name);
  if (!traitId) throw new Error(`fixture names a trait that does not exist: ${family}.${name}`);
  w.entityTraits.push({
    entity_id: entityId, trait_id: traitId, current_value: value, base_value: value,
  });
}

function captureFixture(w, { capturedEntityId, capturedByEntityId }) {
  const id = nextId++;
  w.npcs.find((n) => n.id === capturedEntityId).status = 'captive';
  w.captures.push({
    id, captured_entity_id: capturedEntityId, captured_by_entity_id: capturedByEntityId,
    loser_outcome: 'defeated', tick_captured: w.tick, disposition: null, tick_resolved: null,
  });
  return id;
}

function incidentFixture(w, { principalEntityId = null } = {}) {
  const id = nextId++;
  w.crimeIncidents.push({
    id, category: 'theft', perpetrator_entity_id: null, principal_entity_id: principalEntityId,
    victim_entity_id: null, cleared: false, community_id: 1, tick: w.tick,
  });
  return id;
}

// ---------------------------------------------------------------------------
// Validation / ownership
// ---------------------------------------------------------------------------

test('interrogate refuses a method that is not real', () => {
  const w = world();
  const interrogator = person(w);
  const captive = person(w);
  const captureId = captureFixture(w, { capturedEntityId: captive, capturedByEntityId: interrogator });
  const incidentId = incidentFixture(w);
  assert.throws(
    () => interrogation.interrogate(w, { captureId, interrogatorId: interrogator, incidentId, method: 'torture' }),
    /not a real method/,
  );
});

test('interrogate refuses a capture that is not really yours', () => {
  const w = world();
  const interrogator = person(w);
  const someoneElse = person(w);
  const captive = person(w);
  const captureId = captureFixture(w, { capturedEntityId: captive, capturedByEntityId: someoneElse });
  const incidentId = incidentFixture(w);
  assert.throws(
    () => interrogation.interrogate(w, { captureId, interrogatorId: interrogator, incidentId }),
    /holds no real open capture/,
  );
});

test('interrogate refuses a capture already disposed of -- nobody left to question', () => {
  const w = world();
  const interrogator = person(w);
  const captive = person(w);
  const captureId = captureFixture(w, { capturedEntityId: captive, capturedByEntityId: interrogator });
  w.captures.find((c) => c.id === captureId).disposition = 'release';
  const incidentId = incidentFixture(w);
  assert.throws(
    () => interrogation.interrogate(w, { captureId, interrogatorId: interrogator, incidentId }),
    /already disposed of/,
  );
});

test('interrogate refuses a crime incident that does not exist', () => {
  const w = world();
  const interrogator = person(w);
  const captive = person(w);
  const captureId = captureFixture(w, { capturedEntityId: captive, capturedByEntityId: interrogator });
  assert.throws(
    () => interrogation.interrogate(w, { captureId, interrogatorId: interrogator, incidentId: 999999 }),
    /no real crime incident/,
  );
});

// ---------------------------------------------------------------------------
// Coercion always produces a statement; rapport can be refused
// ---------------------------------------------------------------------------

test('coercion never reports "refused" -- it always produces some statement, real or false', () => {
  const w = world();
  const interrogator = person(w);
  const captive = person(w);
  // Maximally resistant captive, deliberately -- if coercion can still
  // never be refused against this, it can never be refused at all.
  setTrait(w, captive, 'criminal', 'Crew Loyalty', 100);
  setTrait(w, captive, 'criminal', 'Heat Tolerance', 100);
  setTrait(w, captive, 'behavioral', 'Honesty', 50);
  const captureId = captureFixture(w, { capturedEntityId: captive, capturedByEntityId: interrogator });
  const incidentId = incidentFixture(w, { principalEntityId: person(w) });

  for (let tick = 1; tick <= 60; tick += 1) {
    w.captures.find((c) => c.id === captureId).disposition = null;
    w.npcs.find((n) => n.id === captive).status = 'captive';
    const result = interrogation.interrogate(w, {
      captureId, interrogatorId: interrogator, incidentId, method: 'coercion', tick,
    });
    assert.notEqual(result.tier, 'refused');
  }
});

test('rapport against a maximally resistant captive and a weak interrogator can be refused', () => {
  const w = world();
  const interrogator = person(w);
  const captive = person(w);
  setTrait(w, interrogator, 'social', 'Persuasion', 5);
  setTrait(w, interrogator, 'social', 'Charisma', 5);
  setTrait(w, captive, 'criminal', 'Crew Loyalty', 100);
  setTrait(w, captive, 'criminal', 'Heat Tolerance', 100);
  const captureId = captureFixture(w, { capturedEntityId: captive, capturedByEntityId: interrogator });
  const incidentId = incidentFixture(w);

  let sawRefusal = false;
  for (let tick = 1; tick <= 200 && !sawRefusal; tick += 1) {
    w.captures.find((c) => c.id === captureId).disposition = null;
    w.npcs.find((n) => n.id === captive).status = 'captive';
    const result = interrogation.interrogate(w, {
      captureId, interrogatorId: interrogator, incidentId, method: 'rapport', tick,
    });
    if (result.tier === 'refused') sawRefusal = true;
  }
  assert.ok(sawRefusal, 'a weak interrogator against a maximally loyal, heat-tolerant captive should sometimes be refused');
});

// ---------------------------------------------------------------------------
// Crew Loyalty actually moves the outcome -- the real trait this file closes
// ---------------------------------------------------------------------------

test('a captive with real low Crew Loyalty talks measurably more often under rapport than one with high Crew Loyalty', () => {
  function trial(loyalty) {
    const w = world();
    const interrogator = person(w);
    setTrait(w, interrogator, 'social', 'Persuasion', 50);
    setTrait(w, interrogator, 'social', 'Charisma', 50);
    let talked = 0;
    const TRIALS = 150;
    for (let i = 0; i < TRIALS; i += 1) {
      const captive = person(w);
      setTrait(w, captive, 'criminal', 'Crew Loyalty', loyalty);
      setTrait(w, captive, 'criminal', 'Heat Tolerance', loyalty);
      const captureId = captureFixture(w, { capturedEntityId: captive, capturedByEntityId: interrogator });
      const incidentId = incidentFixture(w);
      const result = interrogation.interrogate(w, {
        captureId, interrogatorId: interrogator, incidentId, method: 'rapport', tick: i + 1,
      });
      if (result.tier !== 'refused') talked += 1;
    }
    return talked / TRIALS;
  }

  const lowLoyaltyRate = trial(10);
  const highLoyaltyRate = trial(90);
  assert.ok(
    lowLoyaltyRate > highLoyaltyRate,
    `low Crew Loyalty (${lowLoyaltyRate}) should talk more than high Crew Loyalty (${highLoyaltyRate})`,
  );
});

// ---------------------------------------------------------------------------
// Coercion is less reliable than rapport, by construction (the real,
// cited direction) -- never the reverse.
// ---------------------------------------------------------------------------

test('coercion is strictly less reliable than rapport for the identical honesty, by the formula itself', () => {
  const honesty = 50;
  const rapportTruthChance = contest.winProbability(honesty, 50);
  const coercionTruthChance = contest.winProbability(honesty, 50 + interrogation.COERCIVE_RELIABILITY_PENALTY);
  assert.ok(coercionTruthChance < rapportTruthChance);
});

test('over many trials, coercion confirms the real truth less often than rapport does, for the same honest captive', () => {
  function confirmedRate(method) {
    const w = world();
    const interrogator = person(w);
    setTrait(w, interrogator, 'social', 'Persuasion', 95);
    setTrait(w, interrogator, 'social', 'Charisma', 95);
    let confirmed = 0;
    let talked = 0;
    const TRIALS = 200;
    for (let i = 0; i < TRIALS; i += 1) {
      const captive = person(w);
      setTrait(w, captive, 'criminal', 'Crew Loyalty', 10);
      setTrait(w, captive, 'criminal', 'Heat Tolerance', 10);
      setTrait(w, captive, 'behavioral', 'Honesty', 50);
      const actualPrincipal = person(w);
      const captureId = captureFixture(w, { capturedEntityId: captive, capturedByEntityId: interrogator });
      const incidentId = incidentFixture(w, { principalEntityId: actualPrincipal });
      const result = interrogation.interrogate(w, {
        captureId, interrogatorId: interrogator, incidentId, method, tick: i + 1,
      });
      if (result.tier !== 'refused') {
        talked += 1;
        if (result.tier === 'confirmed') confirmed += 1;
      }
    }
    return confirmed / talked;
  }

  const rapportRate = confirmedRate('rapport');
  const coercionRate = confirmedRate('coercion');
  assert.ok(
    coercionRate < rapportRate,
    `coercion's confirmed rate (${coercionRate}) should be lower than rapport's (${rapportRate})`,
  );
});

// ---------------------------------------------------------------------------
// What a tier actually produces
// ---------------------------------------------------------------------------

test('a "confirmed" tier always names the real actual principal; a "false" tier always names a real, different entity', () => {
  const w = world();
  const interrogator = person(w);
  setTrait(w, interrogator, 'social', 'Persuasion', 95);
  setTrait(w, interrogator, 'social', 'Charisma', 95);

  for (let i = 0; i < 100; i += 1) {
    const captive = person(w);
    setTrait(w, captive, 'criminal', 'Crew Loyalty', 10);
    setTrait(w, captive, 'criminal', 'Heat Tolerance', 10);
    setTrait(w, captive, 'behavioral', 'Honesty', 50);
    const actualPrincipal = person(w);
    const captureId = captureFixture(w, { capturedEntityId: captive, capturedByEntityId: interrogator });
    const incidentId = incidentFixture(w, { principalEntityId: actualPrincipal });
    const result = interrogation.interrogate(w, {
      captureId, interrogatorId: interrogator, incidentId, method: 'coercion', tick: i + 1,
    });
    if (result.tier === 'confirmed') {
      assert.equal(result.believedPrincipalId, actualPrincipal);
    } else if (result.tier === 'false') {
      assert.notEqual(result.believedPrincipalId, actualPrincipal);
      assert.notEqual(result.believedPrincipalId, captive);
      assert.ok(w.npcs.some((n) => n.id === result.believedPrincipalId), 'a false lead must name a real, generated entity');
    }
  }
});

test('a "refused" tier reports zero confidence and no believed principal', () => {
  const w = world();
  const interrogator = person(w);
  const captive = person(w);
  setTrait(w, interrogator, 'social', 'Persuasion', 1);
  setTrait(w, interrogator, 'social', 'Charisma', 1);
  setTrait(w, captive, 'criminal', 'Crew Loyalty', 100);
  setTrait(w, captive, 'criminal', 'Heat Tolerance', 100);
  const captureId = captureFixture(w, { capturedEntityId: captive, capturedByEntityId: interrogator });
  const incidentId = incidentFixture(w, { principalEntityId: person(w) });

  let foundRefusal = null;
  for (let tick = 1; tick <= 200 && !foundRefusal; tick += 1) {
    w.captures.find((c) => c.id === captureId).disposition = null;
    w.npcs.find((n) => n.id === captive).status = 'captive';
    const result = interrogation.interrogate(w, {
      captureId, interrogatorId: interrogator, incidentId, method: 'rapport', tick,
    });
    if (result.tier === 'refused') foundRefusal = result;
  }
  assert.ok(foundRefusal);
  assert.equal(foundRefusal.confidence, 0);
  assert.equal(foundRefusal.believedPrincipalId, null);
});

// ---------------------------------------------------------------------------
// Real, persistent consequences of a successful interrogation
// ---------------------------------------------------------------------------

test('a successful interrogation writes a real entity_knowledge row for the interrogator', () => {
  const w = world();
  const interrogator = person(w);
  const captive = person(w);
  setTrait(w, interrogator, 'social', 'Persuasion', 95);
  setTrait(w, interrogator, 'social', 'Charisma', 95);
  setTrait(w, captive, 'criminal', 'Crew Loyalty', 10);
  setTrait(w, captive, 'criminal', 'Heat Tolerance', 10);
  const captureId = captureFixture(w, { capturedEntityId: captive, capturedByEntityId: interrogator });
  const incidentId = incidentFixture(w, { principalEntityId: person(w) });

  const before = w.entityKnowledge.length;
  let talkedOnce = false;
  for (let tick = 1; tick <= 50 && !talkedOnce; tick += 1) {
    w.captures.find((c) => c.id === captureId).disposition = null;
    w.npcs.find((n) => n.id === captive).status = 'captive';
    const result = interrogation.interrogate(w, {
      captureId, interrogatorId: interrogator, incidentId, method: 'rapport', tick,
    });
    if (result.tier !== 'refused') talkedOnce = true;
  }
  assert.ok(talkedOnce, 'a skilled interrogator against a disloyal captive should talk at least once in 50 tries');
  assert.ok(w.entityKnowledge.length > before);
  const row = w.entityKnowledge[w.entityKnowledge.length - 1];
  assert.equal(row.entity_id, interrogator);
  assert.equal(row.fact_type, 'interrogation');
  assert.ok(row.fact_content.includes(`incident ${incidentId}`));
});

test('a captive who was interrogated carries a real memory of it', () => {
  const w = world();
  const interrogator = person(w);
  const captive = person(w);
  setTrait(w, interrogator, 'social', 'Persuasion', 95);
  setTrait(w, interrogator, 'social', 'Charisma', 95);
  setTrait(w, captive, 'criminal', 'Crew Loyalty', 10);
  setTrait(w, captive, 'criminal', 'Heat Tolerance', 10);
  const captureId = captureFixture(w, { capturedEntityId: captive, capturedByEntityId: interrogator });
  const incidentId = incidentFixture(w, { principalEntityId: person(w) });

  let talkedOnce = false;
  for (let tick = 1; tick <= 50 && !talkedOnce; tick += 1) {
    w.captures.find((c) => c.id === captureId).disposition = null;
    w.npcs.find((n) => n.id === captive).status = 'captive';
    const result = interrogation.interrogate(w, {
      captureId, interrogatorId: interrogator, incidentId, method: 'rapport', tick,
    });
    if (result.tier !== 'refused') talkedOnce = true;
  }
  assert.ok(talkedOnce);
  const memory = w.memories.find((m) => m.entity_id === captive);
  assert.ok(memory);
  assert.ok(memory.related_entity_ids.includes(interrogator));
});
