// server/investigation.js -- task #230's detective/evidence-board
// investigation system. Read that file's own header first, especially
// the one discipline it never breaks: it never reads
// `incident.principal_entity_id`.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const investigation = require('../server/investigation.js');
const worldStore = require('../server/worldStore.js');

let nextId = 980000;

function world() {
  return {
    tick: 10,
    seed: 'investigation-test',
    npcs: [],
    organizations: [],
    relationships: [],
    familyMemberships: [],
    entityOrganizationMemberships: [],
    entityKnowledge: [],
    crimeIncidents: [],
  };
}

function person(w) {
  const id = nextId++;
  w.npcs.push({ id, status: 'active' });
  return id;
}

function incidentFixture(w, options = {}) {
  const id = nextId++;
  w.crimeIncidents.push({
    id,
    category: options.category ?? 'theft',
    perpetrator_entity_id: options.perpetratorId ?? null,
    principal_entity_id: options.principalId ?? null,
    victim_entity_id: options.victimId ?? null,
    community_id: options.communityId ?? 1,
    tick: options.tick ?? w.tick,
    severity: options.severity ?? 50,
    investigated_tick: options.investigatedTick ?? null,
    cleared: options.cleared ?? null,
  });
  return id;
}

function witnessKnowledge(w, { witnessId, perpetratorId, incident }) {
  w.entityKnowledge.push({
    entity_id: witnessId,
    subject_entity_id: perpetratorId,
    fact_type: 'known',
    fact_content: `entity ${perpetratorId} committed ${incident.category}`,
    confidence_level: 0.9,
    source_entity_id: perpetratorId,
    acquired_tick: incident.tick,
  });
}

function interrogationTestimony(w, { interrogatorId, captiveId, believedPrincipalId, incidentId }) {
  w.entityKnowledge.push({
    entity_id: interrogatorId,
    subject_entity_id: believedPrincipalId,
    fact_type: 'interrogation',
    fact_content: `interrogation of entity ${captiveId}: entity ${believedPrincipalId} ordered incident ${incidentId}`,
    confidence_level: 0.7,
    source_entity_id: captiveId,
    acquired_tick: w.tick,
  });
}

function relate(w, aId, bId, type, changes) {
  return worldStore.adjustRelationship(w, aId, bId, type, changes);
}

// ---------------------------------------------------------------------------
// caseFileFor
// ---------------------------------------------------------------------------

test('caseFileFor refuses an incident that does not exist', () => {
  const w = world();
  assert.throws(
    () => investigation.caseFileFor(w, 999999),
    /no real crime incident/,
  );
});

test('caseFileFor reports the real attribution tier and never leaks ground truth for an unknown case', () => {
  const w = world();
  const perpetrator = person(w);
  const victim = person(w);
  const incidentId = incidentFixture(w, { perpetratorId: perpetrator, victimId: victim, cleared: false });

  const file = investigation.caseFileFor(w, incidentId);
  assert.equal(file.tier, 'unknown');
  assert.equal(file.believedPerpetratorId, null);
  assert.equal(file.victimBelief, null);
  assert.deepEqual(file.witnesses, []);
  assert.deepEqual(file.testimony, []);
  assert.ok(!('actual' in file), 'a case file must never carry ground truth');
});

test('caseFileFor surfaces a real witness as a real, named clue', () => {
  const w = world();
  const perpetrator = person(w);
  const victim = person(w);
  const witness = person(w);
  const incidentId = incidentFixture(w, { perpetratorId: perpetrator, victimId: victim, tick: 5 });
  const incident = w.crimeIncidents.find((i) => i.id === incidentId);
  witnessKnowledge(w, { witnessId: witness, perpetratorId: perpetrator, incident });

  const file = investigation.caseFileFor(w, incidentId);
  assert.equal(file.witnesses.length, 1);
  assert.equal(file.witnesses[0].witnessEntityId, witness);
  assert.equal(file.witnesses[0].believedPerpetratorId, perpetrator);
});

test('caseFileFor surfaces real interrogation testimony naming a believed principal for THIS incident only', () => {
  const w = world();
  const perpetrator = person(w);
  const captive = person(w);
  const interrogator = person(w);
  const believedPrincipal = person(w);
  const incidentId = incidentFixture(w, { perpetratorId: perpetrator, cleared: true });
  const otherIncidentId = incidentFixture(w, { perpetratorId: perpetrator, cleared: true });
  interrogationTestimony(w, {
    interrogatorId: interrogator, captiveId: captive, believedPrincipalId: believedPrincipal, incidentId,
  });
  // A testimony row naming a different incident must never bleed into this one.
  interrogationTestimony(w, {
    interrogatorId: interrogator, captiveId: captive, believedPrincipalId: person(w), incidentId: otherIncidentId,
  });

  const file = investigation.caseFileFor(w, incidentId);
  assert.equal(file.testimony.length, 1);
  assert.equal(file.testimony[0].believedPrincipalId, believedPrincipal);
  assert.equal(file.testimony[0].captiveEntityId, captive);
  assert.equal(file.testimony[0].interrogatorEntityId, interrogator);
});

// ---------------------------------------------------------------------------
// suspectsFor -- the real, remaining question contracting.js declared
// ---------------------------------------------------------------------------

test('suspectsFor reports a real, honest reason rather than a guess when the perpetrator is not institutionally known', () => {
  const w = world();
  const perpetrator = person(w);
  const incidentId = incidentFixture(w, { perpetratorId: perpetrator, cleared: false });

  const result = investigation.suspectsFor(w, incidentId);
  assert.equal(result.agentEntityId, null);
  assert.deepEqual(result.suspects, []);
  assert.match(result.reason, /no institutionally confirmed agent/);
});

test('suspectsFor never names the victim or the confirmed agent as a suspect of themselves', () => {
  const w = world();
  const agent = person(w);
  const victim = person(w);
  const incidentId = incidentFixture(w, { perpetratorId: agent, victimId: victim, cleared: true });

  const result = investigation.suspectsFor(w, incidentId);
  assert.ok(!result.suspects.some((s) => s.entityId === agent));
  assert.ok(!result.suspects.some((s) => s.entityId === victim));
});

test('suspectsFor ranks a real interrogation testimony above an unconnected bystander', () => {
  const w = world();
  const agent = person(w);
  const captive = person(w);
  const interrogator = person(w);
  const namedSuspect = person(w);
  const unconnected = person(w); // generated, no real signal at all
  const incidentId = incidentFixture(w, { perpetratorId: agent, cleared: true });
  interrogationTestimony(w, {
    interrogatorId: interrogator, captiveId: captive, believedPrincipalId: namedSuspect, incidentId,
  });

  const result = investigation.suspectsFor(w, incidentId);
  const named = result.suspects.find((s) => s.entityId === namedSuspect);
  assert.ok(named, 'a real interrogation testimony must produce a real suspect entry');
  assert.ok(named.signals.testimony);
  assert.ok(!result.suspects.some((s) => s.entityId === unconnected), 'a candidate with zero real signal must not appear at all');
});

test('suspectsFor ranks real motive -- conflict with the victim -- as a real signal', () => {
  const w = world();
  const agent = person(w);
  const victim = person(w);
  const rival = person(w);
  const incidentId = incidentFixture(w, { perpetratorId: agent, victimId: victim, cleared: true });
  relate(w, rival, victim, 'enemy', { conflict: 80 });

  const result = investigation.suspectsFor(w, incidentId);
  const suspect = result.suspects.find((s) => s.entityId === rival);
  assert.ok(suspect, 'real conflict with the victim must produce a real suspect entry');
  assert.equal(suspect.signals.motive, 80);
});

test('suspectsFor flags a relationship anomaly -- influence with the agent well above that agent\'s own mean', () => {
  const w = world();
  const agent = person(w);
  const ordinary1 = person(w);
  const ordinary2 = person(w);
  const anomalous = person(w);
  const incidentId = incidentFixture(w, { perpetratorId: agent, cleared: true });
  // The agent's ordinary relationships sit at a modest influence level.
  relate(w, agent, ordinary1, 'social', { influence: 5 });
  relate(w, agent, ordinary2, 'social', { influence: 5 });
  // One relationship sits far above the agent's own mean -- the real
  // trace `contracting.js#commissionHit` leaves via `raiseInfluence`.
  relate(w, agent, anomalous, 'social', { influence: 70 });

  const result = investigation.suspectsFor(w, incidentId);
  const suspect = result.suspects.find((s) => s.entityId === anomalous);
  assert.ok(suspect, 'an anomalously high influence with the agent must produce a real suspect entry');
  assert.ok(suspect.signals.relationshipAnomaly > 0);
  assert.ok(!result.suspects.some((s) => s.entityId === ordinary1), 'an ordinary relationship at the agent\'s own mean is not an anomaly');
});

test('suspectsFor flags real shared family and real shared organization membership with the agent', () => {
  const w = world();
  const agent = person(w);
  const sibling = person(w);
  const orgMate = person(w);
  const incidentId = incidentFixture(w, { perpetratorId: agent, cleared: true });

  const familyId = 1;
  w.familyMemberships.push({ entity_id: agent, family_id: familyId });
  w.familyMemberships.push({ entity_id: sibling, family_id: familyId });

  const organizationId = 1;
  w.organizations.push({ id: organizationId });
  w.entityOrganizationMemberships.push({ entity_id: agent, organization_id: organizationId });
  w.entityOrganizationMemberships.push({ entity_id: orgMate, organization_id: organizationId });

  const result = investigation.suspectsFor(w, incidentId);
  const siblingSuspect = result.suspects.find((s) => s.entityId === sibling);
  const orgMateSuspect = result.suspects.find((s) => s.entityId === orgMate);
  assert.ok(siblingSuspect && siblingSuspect.signals.sharedFamily);
  assert.ok(orgMateSuspect && orgMateSuspect.signals.sharedOrganization);
});

test('suspectsFor sorts by descending score -- a candidate with two real signals outranks one with one', () => {
  const w = world();
  const agent = person(w);
  const victim = person(w);
  const strongCandidate = person(w);
  const weakCandidate = person(w);
  const incidentId = incidentFixture(w, { perpetratorId: agent, victimId: victim, cleared: true });

  relate(w, strongCandidate, victim, 'enemy', { conflict: 90 });
  relate(w, strongCandidate, agent, 'social', { influence: 80 });
  relate(w, weakCandidate, victim, 'enemy', { conflict: 20 });

  const result = investigation.suspectsFor(w, incidentId);
  const strongIndex = result.suspects.findIndex((s) => s.entityId === strongCandidate);
  const weakIndex = result.suspects.findIndex((s) => s.entityId === weakCandidate);
  assert.ok(strongIndex !== -1 && weakIndex !== -1);
  assert.ok(strongIndex < weakIndex, 'the candidate with more real signal should rank first');
});
