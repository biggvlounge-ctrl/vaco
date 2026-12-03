// server/conscription.js
//
// Task #141: "government forced farm/business conscription + voter
// opposition."
//
// ---------------------------------------------------------------------
// The hire itself needed no new mechanism -- `economy.hireEntity`
// has never had a consent gate
// ---------------------------------------------------------------------
// Checked directly before building anything: `economy.js#hireEntity`
// accepts an `entityId`/`employerOrganizationId`/`wage` and writes an
// active employment record with no check of the hired person's own
// wishes at all -- it has always been a purely administrative act,
// called internally by `worldgen.js`/`businesses.js`/
// `characterCreation.js`, never behind a player verb that gives the
// hired person a say. So "forced" versus "voluntary" was never a real
// distinction this engine's hiring mechanism itself drew; this file's
// real contribution is not a second hiring mechanism but the real
// POLITICAL CONSEQUENCE a government-initiated, coercive hire ought to
// carry, which nothing wrote before now.
//
// ---------------------------------------------------------------------
// "Voter opposition" is the real approval/revolution substrate this
// project already has -- never a second opinion system
// ---------------------------------------------------------------------
// `politics.js#computeApproval` reads `stanceOf`, which checks a real
// per-person `beliefs` row on the government's own topic FIRST, "the
// belief IS the view" -- the identical real hook `enactLaw`'s own
// optional `favourability` already moves via `beliefs.shiftPopulation
// Belief`. This file is that same real writer, `beliefs.shiftBelief`,
// pointed at exactly the one person conscripted rather than the whole
// population, because a forced hire is a fact about what happened to
// THEM, not a population-wide announcement. That belief then feeds
// `computeApproval`/`assessRevolutions` exactly as they already stand
// -- no new approval mechanism, no new revolution trigger, and no new
// election logic: a conscripted population reads straight into the
// SAME low-approval, high-unrest path a deeply unpopular law already
// would.
//
// `broadcastGovernmentKnowledge`'s own channel-based spread exists for
// a population-wide announcement; a person forced into labor does not
// need to be told the fact by a bulletin, they lived it. So their own
// `entity_knowledge` row is written here directly, addressed and NOT
// spreading further on its own (`spreadRate: null`) -- the identical
// posture `media.sendMessage`'s own addressed letters already hold --
// factored the same way `broadcastGovernmentKnowledge` prefixes its
// own fact content with the real government topic string, which is
// the literal key `computeApproval` matches on.
//
// ---------------------------------------------------------------------
// Scope: a farm/business conscription, never into the government
// itself
// ---------------------------------------------------------------------
// `property.PROPERTY_TYPES` names `'farm'` as a real property type;
// `organizations.type` has no separate "farm" value in the schema --
// a farm is operated BY some real organization, the identical
// `operating_organization_id` link `justice.js`/`penitentiary.js`
// already read for a prison. The one honest exclusion this file
// draws is the target employer's own type: conscripting someone INTO
// the government's own organization is a different act (a draft into
// civil/military service, not "forced farm/business labor") and is
// refused outright rather than silently allowed.

'use strict';

const politics = require('./politics.js');
const economy = require('./economy.js');
const beliefs = require('./beliefs.js');
const worldStore = require('./worldStore.js');

//: Flagged interpretive, the same posture `REVOLUTION_APPROVAL_FLOOR`
//: already carries its own constant with -- no document in this
//: package scores how unpopular a forced conscription is. Larger than
//: an ordinary unpopular law's own caller-declared favourability would
//: typically be, because this is a direct, personal coercion rather
//: than a policy somebody merely disagrees with.
const FORCED_LABOR_BELIEF_DELTA = -20;

function requireGovernmentLedBy(worldState, actorId, governmentOrganizationId) {
  const government = politics.getGovernment(worldState, Number(governmentOrganizationId));
  if (!government) {
    throw new Error(`conscription: ${governmentOrganizationId} is not a real government organization.`);
  }
  const organization = (worldState.organizations || []).find((o) => o.id === government.organization_id);
  if (!organization || organization.leader_id !== actorId) {
    throw new Error(`conscription: entity ${actorId} does not lead government ${government.organization_id}.`);
  }
  return government;
}

function conscriptLabor(worldState, actorId, options = {}) {
  const {
    governmentOrganizationId, targetEntityId, employerOrganizationId,
    wage = 0, position = null, tick = worldState.tick ?? 0,
  } = options;

  const government = requireGovernmentLedBy(worldState, actorId, governmentOrganizationId);

  const target = (worldState.npcs || []).find((n) => n.id === Number(targetEntityId) && n.status === 'active');
  if (!target) {
    throw new Error(`conscription: ${targetEntityId} is not a real, living resident.`);
  }

  const jurisdictionIds = new Set(politics.scopePopulationOf(worldState, government).map((n) => n.id));
  if (!jurisdictionIds.has(target.id)) {
    throw new Error(`conscription: entity ${targetEntityId} is outside government ${government.organization_id}'s own real jurisdiction.`);
  }

  const employer = (worldState.organizations || []).find((o) => o.id === Number(employerOrganizationId));
  if (!employer) {
    throw new Error(`conscription: no real organization ${employerOrganizationId}.`);
  }
  if (employer.type === 'government') {
    throw new Error('conscription: a farm/business conscription cannot assign someone into the government itself.');
  }

  const record = economy.hireEntity(worldState, {
    entityId: target.id, employerOrganizationId: employer.id, wage, position, tick,
  });

  const topic = politics.topicForGovernment(government.organization_id);
  worldStore.addKnowledge(worldState, {
    entityId: target.id,
    subjectEntityId: government.organization_id,
    factType: 'known',
    factContent: `${topic} conscripted me into forced labor`,
    confidenceLevel: 1,
    sourceEntityId: government.organization_id,
    spreadRate: null,
    distortionLevel: 0,
    tick,
  });
  const belief = beliefs.shiftBelief(worldState, {
    entityId: target.id,
    beliefType: 'political',
    beliefName: topic,
    delta: FORCED_LABOR_BELIEF_DELTA,
    tick,
  });

  return {
    record, belief, targetEntityId: target.id,
    employerOrganizationId: employer.id, governmentOrganizationId: government.organization_id,
  };
}

module.exports = {
  FORCED_LABOR_BELIEF_DELTA,
  conscriptLabor,
};
