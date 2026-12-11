// server/investigation.js
//
// Task #230 — "detective/evidence-board investigation system (case
// files, suspects, connections)."
//
// `contracting.js`'s own header already named the real, remaining
// question this closes: `commissionHit`'s principal "is a fact this
// engine records but never investigates — the honest point of paying
// somebody else to do it, not a limitation to work around," and its
// own closing line is explicit: "What this does NOT do: ... let
// anyone ever uncover a principal after the fact. That second
// question is task #230's 'detective/evidence-board investigation
// system,' named here rather than fabricated early."
//
// ---------------------------------------------------------------------
// The one discipline this whole file holds
// ---------------------------------------------------------------------
// `crime.attributionOf`'s own header is explicit that its `actual`
// field is ground truth seen only by "a caller with god's-eye access
// to worldState — no in-world character ever does." A detective is an
// in-world character. This module never reads `incident.
// principal_entity_id` at all, and never treats an UNCONFIRMED
// `incident.perpetrator_entity_id` as fact — every name this file
// surfaces comes from a real, independently-existing, in-fiction fact
// (testimony, a relationship, shared family, shared organization),
// the same restraint `interrogation.js` already holds naming a
// possibly-FALSE believed principal rather than the true one.
//
// `suspectsFor` therefore only ever runs for the one real case this
// engine can honestly ask it about: a `'known'`-tier incident, where
// `crime.attributionOf`'s own 'known' tier means the perpetrator is
// INSTITUTIONALLY confirmed (`policing.investigate` cleared it) — not
// this module's own guess. The question `suspectsFor` actually answers
// is contracting.js's exact one: granted a confirmed agent, who
// REALLY stands behind them. For an `'unknown'`/`'suspected'` tier
// incident this reports why, honestly, rather than inventing a
// perpetrator guess no institution has confirmed.
//
// ---------------------------------------------------------------------
// caseFileFor — assembles real evidence, invents none
// ---------------------------------------------------------------------
//   attribution    `crime.attributionOf`'s own tiers (never `actual`).
//   witnesses      `crime.recordCrime`'s own bystander-witness
//                  `entity_knowledge` rows (task #35) — a real,
//                  in-fiction belief a bystander holds, the identical
//                  transparency `attributionOf`'s own `suspected` tier
//                  already gives the victim's belief.
//   victimBelief   the identical belief `attributionOf` already reads,
//                  surfaced on its own rather than folded only into
//                  one tier label.
//   testimony      `interrogation.js`'s own real `entity_knowledge`
//                  rows (task #229, `fact_type: 'interrogation'`)
//                  naming a believed principal FOR THIS INCIDENT
//                  specifically — a real clue, not ground truth, since
//                  that mechanism already allows a false lead.
//
// ---------------------------------------------------------------------
// suspectsFor — ranked by real signal, never by reading the answer
// ---------------------------------------------------------------------
// Four real, independently-existing signals, summed — never a fitted
// cutoff (the seventeenth standing rule's own posture), and the
// weights below are flagged interpretive, the same posture
// `COERCIVE_RELIABILITY_PENALTY` already carries: real testimony
// outweighs a structural anomaly, which outweighs mere opportunity.
//
//   testimony            a real interrogation already names this
//                        candidate as the believed principal for this
//                        exact incident — the heaviest single signal,
//                        because it is a direct, if possibly false,
//                        accusation, not an inference.
//   motive               real `relationships.conflict`/`competition`
//                        with the VICTIM (the schema's own column
//                        names for rivalry/strain) — bad blood is
//                        reason, never proof.
//   relationshipAnomaly  real `relationships.influence` with the
//                        confirmed AGENT that sits materially above
//                        that agent's own MEAN influence with everyone
//                        else they hold a real relationship with — the
//                        same "centre on the real population's own
//                        mean" posture `crimeHotspotPacks.weightFor`
//                        already takes, never an absolute invented
//                        cutoff. `contracting.js#commissionHit` is the
//                        real mechanism that leaves this trace: it
//                        raises the principal's own influence with the
//                        agent on compliance.
//   sharedFamily / sharedOrganization   real `crime.sharesFamily` and
//                        a real common entry in
//                        `membership.organizationsOf` — opportunity
//                        and network, not proof either.
//
// Candidates are every living NPC other than the victim and the
// confirmed agent (`contracting.js#commissionHit` already refuses to
// let a person be their own principal, at commission time — this
// module does not re-litigate that, it excludes the agent from their
// own suspect list for the same reason). A candidate with a real score
// of exactly 0 is not returned at all: an evidence board with nothing
// pinned to a name is not a suspect.
//
// ---------------------------------------------------------------------
// Connections — not rebuilt here
// ---------------------------------------------------------------------
// The evidence-board "pin two names together and see the real tie
// between them" half of this task already exists:
// `GET /api/relationships/:entityAId/:entityBId` (task #121) reads
// `worldStore.findRelationship` directly and reports every real field
// (trust, conflict, competition, influence, shared_history, ...)
// between any two named entities. Building a second connections lookup
// here would be the third standing rule's own "two disagreeing
// answers to the same question" — this file's own `suspectsFor` calls
// that exact function internally rather than a second copy.

'use strict';

const crime = require('./crime.js');
const worldStore = require('./worldStore.js');
const membership = require('./membership.js');

const WEIGHTS = {
  testimony: 60,
  motive: 25,
  anomaly: 30,
  sharedFamily: 15,
  sharedOrganization: 10,
};

function relationshipsOf(worldState, entityId) {
  return (worldState.relationships || []).filter(
    (r) => (r.entity_a_id === entityId || r.entity_b_id === entityId) && r.entity_a_id !== r.entity_b_id,
  );
}

function otherPartyOf(relationship, entityId) {
  return relationship.entity_a_id === entityId ? relationship.entity_b_id : relationship.entity_a_id;
}

function meanInfluenceExcluding(worldState, entityId, excludeId) {
  const rels = relationshipsOf(worldState, entityId).filter((r) => otherPartyOf(r, entityId) !== excludeId);
  if (rels.length === 0) return null;
  return rels.reduce((sum, r) => sum + Number(r.influence || 0), 0) / rels.length;
}

function sharesOrganization(worldState, aId, bId) {
  const aOrgIds = new Set(membership.organizationsOf(worldState, aId).map((o) => o.id));
  return membership.organizationsOf(worldState, bId).some((o) => aOrgIds.has(o.id));
}

// `interrogation.js`'s own exact fact-content format:
// `interrogation of entity ${captiveId}: entity ${believedPrincipalId}
// ordered incident ${incident.id}`.
function testimonyFor(worldState, incidentId) {
  return (worldState.entityKnowledge || []).filter(
    (k) => k.fact_type === 'interrogation'
      && k.subject_entity_id !== null
      && typeof k.fact_content === 'string'
      && k.fact_content.endsWith(`ordered incident ${incidentId}`),
  );
}

function caseFileFor(worldState, incidentId) {
  const id = Number(incidentId);
  const incident = (worldState.crimeIncidents || []).find((i) => i.id === id);
  if (!incident) throw new Error(`caseFileFor: no real crime incident ${incidentId}.`);

  const attribution = crime.attributionOf(worldState, incident.id);

  const witnesses = (worldState.entityKnowledge || [])
    .filter((k) => k.subject_entity_id === incident.perpetrator_entity_id
      && k.entity_id !== incident.victim_entity_id
      && k.acquired_tick === incident.tick)
    .map((k) => ({
      witnessEntityId: k.entity_id,
      believedPerpetratorId: k.subject_entity_id,
      confidence: Number(k.confidence_level),
    }));

  const testimony = testimonyFor(worldState, incident.id).map((k) => ({
    interrogatorEntityId: k.entity_id,
    captiveEntityId: k.source_entity_id,
    believedPrincipalId: k.subject_entity_id,
    confidence: Number(k.confidence_level),
    tick: k.acquired_tick,
  }));

  return {
    incidentId: incident.id,
    category: incident.category,
    tick: incident.tick,
    communityId: incident.community_id,
    severity: incident.severity,
    victimEntityId: incident.victim_entity_id,
    tier: attribution.tier,
    believedPerpetratorId: attribution.believedPerpetratorId,
    victimBelief: attribution.belief,
    witnesses,
    testimony,
  };
}

function suspectsFor(worldState, incidentId) {
  const id = Number(incidentId);
  const incident = (worldState.crimeIncidents || []).find((i) => i.id === id);
  if (!incident) throw new Error(`suspectsFor: no real crime incident ${incidentId}.`);

  const attribution = crime.attributionOf(worldState, incident.id);
  if (attribution.tier !== 'known') {
    return {
      incidentId: incident.id,
      agentEntityId: null,
      suspects: [],
      reason: `incident ${incident.id} is tier '${attribution.tier}' -- there is no institutionally `
        + 'confirmed agent yet for this to ask who stands behind.',
    };
  }

  const agentId = attribution.believedPerpetratorId;
  const victimId = incident.victim_entity_id;
  const testimonyIds = new Set(
    testimonyFor(worldState, incident.id).map((k) => k.subject_entity_id),
  );

  const candidates = (worldState.npcs || []).filter(
    (n) => n.id !== agentId && (victimId === null || n.id !== victimId),
  );

  const suspects = [];
  for (const candidate of candidates) {
    let score = 0;
    const signals = {};

    if (testimonyIds.has(candidate.id)) {
      score += WEIGHTS.testimony;
      signals.testimony = true;
    }

    if (victimId !== null) {
      const victimRel = worldStore.findRelationship(worldState, candidate.id, victimId);
      const motive = victimRel
        ? Math.max(Number(victimRel.conflict || 0), Number(victimRel.competition || 0))
        : 0;
      if (motive > 0) {
        score += Math.min(1, motive / 100) * WEIGHTS.motive;
        signals.motive = motive;
      }
    }

    const agentRel = worldStore.findRelationship(worldState, candidate.id, agentId);
    if (agentRel) {
      const meanInfluence = meanInfluenceExcluding(worldState, agentId, candidate.id);
      const anomaly = meanInfluence === null ? 0 : Math.max(0, Number(agentRel.influence || 0) - meanInfluence);
      if (anomaly > 0) {
        score += Math.min(1, anomaly / 50) * WEIGHTS.anomaly;
        signals.relationshipAnomaly = anomaly;
      }
    }

    if (crime.sharesFamily(worldState, candidate.id, agentId)) {
      score += WEIGHTS.sharedFamily;
      signals.sharedFamily = true;
    }

    if (sharesOrganization(worldState, candidate.id, agentId)) {
      score += WEIGHTS.sharedOrganization;
      signals.sharedOrganization = true;
    }

    if (score > 0) {
      suspects.push({ entityId: candidate.id, score: Math.round(score * 100) / 100, signals });
    }
  }

  suspects.sort((a, b) => b.score - a.score);

  return {
    incidentId: incident.id, agentEntityId: agentId, suspects, reason: null,
  };
}

module.exports = {
  WEIGHTS, caseFileFor, suspectsFor,
};
