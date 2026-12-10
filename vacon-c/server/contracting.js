// server/contracting.js
//
// Task #218 — "contracting/outsourcing + real attribution tiers
// (actual/known/suspected/unknown)."
//
// **Why these two belong in one task.** Attribution tiers only matter
// because the "actual" perpetrator and the person truly responsible
// for an offence can be two different people — a real-world fact that
// had no mechanism behind it anywhere in this engine. `commissionHit`
// is that mechanism: a PRINCIPAL pays a real AGENT to carry out a
// violent act against a named TARGET on their behalf. The agent is
// who the world's own investigation can ever confirm
// (`crime.attributionOf`'s own `known` tier, gated on the real
// `cleared` flag `policing.investigate` already sets); the principal
// is a fact this engine records but never investigates — the honest
// point of paying somebody else to do it, not a limitation to work
// around.
//
// ---------------------------------------------------------------------
// Everything here is composed, not invented
// ---------------------------------------------------------------------
//
//   compliance   the identical formula `leadership.directMission`'s
//                own organization-free path already uses — the real,
//                growing `relationships.influence` between principal
//                and agent, or `influence.influenceRatingOf` for a
//                pair who have never interacted — mapped straight to
//                a probability, never an invented cutoff. Not called
//                through `leadership.js` directly: that function's
//                real job is generating and accepting a MISSION, which
//                is the wrong shape for "attack this specific person
//                right now," so the formula is read directly rather
//                than wrapped in a mission nobody asked for.
//   payment      a real, two-sided transfer through
//                `economy.getLatestFinances`/`generateIndividualFinances`
//                — the same two functions every other money-touching
//                system in this engine already calls (`loanSharking.js`'s
//                own `savingsOf`/`moveSavings`, replicated here rather
//                than cross-imported, for the same per-file reason
//                `politicalElites.js` already gives for its own copy
//                of `familyIdFor`). Paid only on compliance — a refusal
//                costs the agent real influence (same as
//                `directMission`), not the principal's money.
//   the attack   `contest.resolveContest` against the named target
//                directly — the identical real combat resolver
//                `plays.js`'s own task #213 opponent directive already
//                calls for a named 1-on-1, not a second one. On an
//                agent win with a capturable `loserOutcome`,
//                `disposition.directFight`'s existing 'kill' directive
//                resolves it — the same real `crime.recordCrime` +
//                `mortality.killEntity` path every other direct kill
//                in this engine already goes through, now carrying the
//                new `principalEntityId` through to the incident.
//
// What this does NOT do: decide who the agent is (the caller supplies
// a real, named entity — this is not a labour market), or let anyone
// ever uncover a principal after the fact. That second question is
// task #230's "detective/evidence-board investigation system," named
// here rather than fabricated early, same restraint `capacityRatings.js`
// already took declaring its own two future tasks.

'use strict';

const worldStore = require('./worldStore.js');
const economy = require('./economy.js');
const influence = require('./influence.js');
const contest = require('./contest.js');
const disposition = require('./disposition.js');
const { seededDraw } = require('./seeded.js');

function requireLiving(worldState, entityId, label) {
  const npc = (worldState.npcs || []).find((n) => n.id === Number(entityId));
  if (!npc) throw new Error(`commissionHit: ${label} ${entityId} is not among the living.`);
  return npc;
}

function savingsOf(worldState, entityId) {
  const finances = economy.getLatestFinances(worldState, entityId);
  return Number(finances?.savings ?? 0);
}

function moveSavings(worldState, entityId, delta, tick) {
  const finances = economy.getLatestFinances(worldState, entityId);
  economy.generateIndividualFinances(worldState, entityId, {
    income: finances?.income ?? 0,
    savings: Math.round(((finances?.savings ?? 0) + delta) * 100) / 100,
    debt: finances?.debt ?? 0,
    assets: finances?.assets ?? 0,
    tick,
  });
}

function commissionHit(worldState, options = {}) {
  const {
    principalEntityId, agentEntityId, targetEntityId, payment, tick = worldState.tick ?? 0,
  } = options;

  const principalId = Number(principalEntityId);
  const agentId = Number(agentEntityId);
  const targetId = Number(targetEntityId);

  if (principalId === agentId || principalId === targetId || agentId === targetId) {
    throw new Error('commissionHit: principal, agent and target must be three different entities.');
  }
  requireLiving(worldState, principalId, 'principal');
  requireLiving(worldState, agentId, 'agent');
  requireLiving(worldState, targetId, 'target');

  if (!Number.isFinite(payment) || payment <= 0) {
    throw new Error('commissionHit: payment must be a real, positive amount.');
  }
  if (savingsOf(worldState, principalId) < payment) {
    throw new Error(`commissionHit: principal ${principalId} cannot afford ${payment}.`);
  }

  // The identical real gate `leadership.directMission`'s own
  // organization-free path uses — see this file's own header.
  const relationship = worldStore.findRelationship(worldState, principalId, agentId);
  const gatingValue = relationship
    ? Number(relationship.influence)
    : influence.influenceRatingOf(worldState, principalId);
  const complianceChance = Math.max(0, Math.min(1, gatingValue / 100));

  const draw = seededDraw([
    worldState.seed ?? 'world', 'commission-hit', principalId, agentId, targetId, tick,
  ]);
  const complied = draw < complianceChance;

  if (complied) {
    influence.raiseInfluence(worldState, principalId, agentId);
  } else {
    influence.lowerInfluence(worldState, principalId, agentId);
    return {
      complied: false, complianceChance, paid: false, contestResult: null, killed: false,
    };
  }

  // Paid only once the agent has actually agreed — a refusal costs
  // real influence, not real money.
  moveSavings(worldState, principalId, -payment, tick);
  moveSavings(worldState, agentId, payment, tick);

  const contestResult = contest.resolveContest(worldState, {
    participantIds: [agentId, targetId], tick,
  });

  if (contestResult.winnerId !== agentId) {
    // The hired hand lost. No automatic consequence for the agent —
    // the same restraint `plays.js`'s own task #213 opponent directive
    // already takes, leaving the next real step (directFight, capture)
    // to whoever is actually playing it out.
    return {
      complied: true, complianceChance, paid: true, contestResult, killed: false,
    };
  }

  const loserOutcome = contestResult.loserOutcomes?.[targetId] ?? null;
  const capturable = loserOutcome === 'defeated' || loserOutcome === 'submitted' || loserOutcome === 'passed_out';
  if (!capturable) {
    // The target fled or escaped -- a real failed hit, not a crime.
    return {
      complied: true, complianceChance, paid: true, contestResult, killed: false,
    };
  }

  const fight = disposition.directFight(worldState, {
    winnerId: agentId, loserId: targetId, loserOutcome, directive: 'kill', tick,
    principalEntityId: principalId,
  });

  return {
    complied: true, complianceChance, paid: true, contestResult, killed: true, fight,
  };
}

module.exports = {
  commissionHit,
};
