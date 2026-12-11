// server/missionResolution.js
//
// Task #209: non-combat mission resolution paths — stealth,
// diplomacy and intel. Business leverage (debts, contracts,
// blackmail) is closed here too, by task #212 — see `resolveViaLeverage`
// below for the two real levers it composes.
//
// ---------------------------------------------------------------------
// The real gap: every mission resolves by self-declaration alone
// ---------------------------------------------------------------------
// `missions.resolveMission` validates only that the caller holds the
// mission and that the outcome is a real terminal status
// (`TERMINAL_STATUSES`) — it has no tie at all to HOW a mission was
// actually carried out, for any mission, of any kind. The three
// functions here are the first real ties: each composes one
// pre-existing real mechanism into a real success/failure signal, then
// calls `missions.resolveMission` with exactly that outcome — never a
// self-declared one. A refused approach resolves the mission
// `'failed'`, never left `'accepted'` — the real one-shot cost of
// trying and losing.
//
// ---------------------------------------------------------------------
// Stealth and Intel: the mission holder's OWN covert attempt, not a
// sponsor directing a subordinate
// ---------------------------------------------------------------------
// `espionage.sendSpy` answers a different real question — a leader or
// family head directing one of their own real subordinates to spy,
// and it explicitly refuses a sponsor sending themselves ("that is
// just going to look"). A mission holder personally sneaking through a
// real community to finish their OWN accepted mission is a different
// real question, so this reuses `espionage.espionageAptitudeOf` and
// `espionage.detectionChanceFor` directly on the actor themselves,
// rather than going through `sendSpy`'s sponsor/subordinate validation
// or inventing a second detection formula. Stealth defaults to the
// `deep_infiltration` stance (the mission is finished covertly, caught
// or not); Intel defaults to the lighter `close_watch` stance and adds
// the identical real community report — `authority.writOf(...)
// .regime`, `dominance.dominantOrganizationOf` — `sendSpy` itself
// already assembles, reused rather than recomputed.
//
// ---------------------------------------------------------------------
// Diplomacy: the one real PURPOSES entry with a genuine failure branch
// ---------------------------------------------------------------------
// `meetings.js`'s own header is explicit: `'negotiate'` is the only
// purpose whose outcome depends on what the parties already think of
// each other, because `trustDelta` scales it by
// `keys.feelingToward(worldState, a, b)` — every other purpose
// (`'form alliance'` among them) always succeeds. Resolving a
// diplomacy approach on `'negotiate'` and checking `feelingToward`
// afterward is a real, composable success test; building it on any
// other purpose would make "diplomacy resolution" trivially always
// successful.
//
// ---------------------------------------------------------------------
// Leverage: two real levers, composed, never a third invented one
// ---------------------------------------------------------------------
// Task #212. Deterministic given the leverage itself is real, the
// identical posture `disposition.js`'s own four dispositions already
// hold once a real capture exists — the real uncertainty was already
// spent by whatever created the leverage in the first place, not by
// this function. **Debt**: `loanSharking.loansOwedBy` is the real,
// pair-specific record of who owes whom — a real outstanding or
// defaulted loan the actor themselves holds against the target IS the
// leverage, used here as pressure rather than collected (collecting
// it is still `collectDebt`'s own, separate, unaffected job). Loan
// sharking's own real gang-membership gate (`operatorGangFor`) is
// inherited for free, never bypassed, because that is how the debt
// came to exist in the first place. **Blackmail**: `worldStore
// .getKnowledge(worldState, actorId, targetId)` is the real,
// already-populated subjective fact store — a confidently-held real
// fact the actor holds ABOUT the target (the identical `>= 0.5`
// confidence floor `crime.js` itself already uses to call a fact
// `'known'` rather than an `'assumption'`) IS the material, reused
// rather than a new "secret" vocabulary — `honeypot.js`'s own
// extraction is one real way such a fact comes to be held, never the
// only one. A successful blackmail is not covert the way a honeypot
// is: the target knows they were leaned on, so it raises real fear of
// the actor (`bluff.raiseFear`), at the same maximum real delta
// `bluff.js`'s own `intimidate` already produces for a fully-believed
// threat — a confirmed, real fact is at least that credible.
'use strict';

const missions = require('./missions.js');
const espionage = require('./espionage.js');
const meetings = require('./meetings.js');
const keys = require('./keys.js');
const authority = require('./authority.js');
const dominance = require('./dominance.js');
const leadership = require('./leadership.js');
const loanSharking = require('./loanSharking.js');
const bluff = require('./bluff.js');
const worldStore = require('./worldStore.js');
const { seededDraw } = require('./seeded.js');

const LEVERAGE_TYPES = ['debt', 'blackmail'];
const BLACKMAIL_CONFIDENCE_FLOOR = 0.5;
const BLACKMAIL_FEAR_DELTA = 100 / bluff.FEAR_DELTA_DIVISOR;

function attemptCovertAction(worldState, entityId, options) {
  const { targetCommunityId, range = 'mid', stance, tick = worldState.tick ?? 0 } = options;
  if (targetCommunityId == null) {
    throw new Error('missionResolution: a covert approach needs a real targetCommunityId.');
  }
  if (!espionage.RANGES.includes(range)) {
    throw new Error(`missionResolution: "${range}" is not a real range. The three are: ${espionage.RANGES.join(', ')}.`);
  }
  const community = (worldState.communities || []).find((c) => c.id === Number(targetCommunityId));
  if (!community) throw new Error(`missionResolution: no community with id ${targetCommunityId}.`);

  const aptitude = espionage.espionageAptitudeOf(worldState, entityId);
  const detectionChance = espionage.detectionChanceFor(aptitude, range, stance);
  const detected = seededDraw([
    worldState.seed ?? 'world', 'mission-resolution-covert', entityId, community.id, tick,
  ]) < detectionChance;
  return { communityId: community.id, aptitude, detectionChance, detected };
}

// Completion pays, same injected-callback seam `missions.resolveMission`
// itself already requires rather than reaching into `economy.js`.
function resolveViaStealth(worldState, missionId, entityId, options = {}) {
  const { targetCommunityId, range = 'mid', note = null, payReward = null, tick } = options;
  const covert = attemptCovertAction(worldState, entityId, {
    targetCommunityId, range, stance: 'deep_infiltration', tick,
  });
  const outcome = covert.detected ? 'failed' : 'completed';
  const result = missions.resolveMission(worldState, missionId, { outcome, entityId, note, payReward });
  if (outcome === 'completed') leadership.recordService(worldState, entityId);
  return { ...result, approach: 'stealth', ...covert };
}

function resolveViaIntel(worldState, missionId, entityId, options = {}) {
  const { targetCommunityId, range = 'mid', note = null, payReward = null, tick } = options;
  const covert = attemptCovertAction(worldState, entityId, {
    targetCommunityId, range, stance: 'close_watch', tick,
  });
  const report = {
    communityId: covert.communityId,
    regime: authority.writOf(worldState, covert.communityId).regime,
    dominantOrganization: dominance.dominantOrganizationOf(worldState, covert.communityId),
  };
  const outcome = covert.detected ? 'failed' : 'completed';
  const result = missions.resolveMission(worldState, missionId, { outcome, entityId, note, payReward });
  if (outcome === 'completed') leadership.recordService(worldState, entityId);
  return { ...result, approach: 'intel', ...covert, report };
}

function resolveViaDiplomacy(worldState, missionId, entityId, options = {}) {
  const {
    targetEntityId, topic = null, note = null, payReward = null, tick = worldState.tick ?? 0,
  } = options;
  if (targetEntityId == null) {
    throw new Error('missionResolution: a diplomacy approach needs a real targetEntityId.');
  }
  const target = Number(targetEntityId);
  const actor = Number(entityId);
  if (target === actor) {
    throw new Error('missionResolution: diplomacy needs a real counterpart, not yourself.');
  }
  const targetNpc = (worldState.npcs || []).find((n) => n.id === target);
  if (!targetNpc) throw new Error(`missionResolution: ${target} is not among the living.`);

  const meeting = meetings.hold(worldState, {
    attendeeIds: [actor, target],
    purpose: 'negotiate',
    topic,
    calledBy: actor,
    tick,
  });
  const feeling = keys.feelingToward(worldState, actor, target);
  const outcome = feeling !== null && feeling > 0 ? 'completed' : 'failed';
  const result = missions.resolveMission(worldState, missionId, { outcome, entityId, note, payReward });
  if (outcome === 'completed') leadership.recordService(worldState, entityId);
  return { ...result, approach: 'diplomacy', targetEntityId: target, feeling, meeting };
}

function resolveViaLeverage(worldState, missionId, entityId, options = {}) {
  const {
    targetEntityId, leverageType, note = null, payReward = null, tick = worldState.tick ?? 0,
  } = options;
  if (!LEVERAGE_TYPES.includes(leverageType)) {
    throw new Error(`missionResolution: "${leverageType}" is not a real leverage type. The two are: ${LEVERAGE_TYPES.join(', ')}.`);
  }
  if (targetEntityId == null) {
    throw new Error('missionResolution: a leverage approach needs a real targetEntityId.');
  }
  const actor = Number(entityId);
  const target = Number(targetEntityId);
  if (actor === target) {
    throw new Error('missionResolution: leverage needs a real counterpart, not yourself.');
  }

  let leverage = null;
  if (leverageType === 'debt') {
    leverage = loanSharking.loansOwedBy(worldState, target).find(
      (loan) => loan.lenderEntityId === actor && (loan.status === 'outstanding' || loan.status === 'defaulted'),
    ) ?? null;
  } else {
    leverage = worldStore.getKnowledge(worldState, actor, target)
      .find((k) => (k.confidence_level ?? 0) >= BLACKMAIL_CONFIDENCE_FLOOR) ?? null;
  }

  const outcome = leverage ? 'completed' : 'failed';
  const result = missions.resolveMission(worldState, missionId, { outcome, entityId, note, payReward });
  if (outcome === 'completed') {
    leadership.recordService(worldState, entityId);
    if (leverageType === 'blackmail') bluff.raiseFear(worldState, target, actor, BLACKMAIL_FEAR_DELTA);
  }
  return { ...result, approach: 'leverage', leverageType, targetEntityId: target, leverage };
}

// ---------------------------------------------------------------------
// Task #229, second half: mission negotiation / counteroffers
// ---------------------------------------------------------------------
// `missions.MISSION_STATUSES` is flat accept/complete/fail/abandon —
// `generateMission`'s own `reward` is fixed the instant the mission is
// created, and nothing anywhere lets an entity ask for different
// terms before taking it on. Checked directly: no document names this
// either, the same investigate-first shape as tasks #223-#229's first
// half.
//
// **Reuses `resolveViaDiplomacy`'s own real negotiation machinery
// rather than inventing a second accept/reject formula.** That
// function's own header is explicit that `meetings.js`'s `'negotiate'`
// purpose is the one real PURPOSES entry whose outcome depends on what
// the parties already think of each other (`keys.feelingToward`) —
// every other purpose always succeeds. A counteroffer on a mission's
// own reward is the identical real question — does the issuer like
// this person enough to agree — so it is resolved the identical real
// way: hold a real `'negotiate'` meeting between the proposer and the
// mission's own real issuing leader, then read `feelingToward`.
//
// **Only a mission with a real issuer can be negotiated with.**
// `mission.controlling_faction_id` is the one real link to somebody
// who can actually say yes — a mission with none (most of the
// generated, non-faction kind) has nobody to counter, and this
// refuses outright rather than inventing a default decision-maker.
//
// **The one genuinely new mechanic is the mutation itself.**
// Diplomacy/stealth/intel/leverage above all resolve a mission that is
// already `'accepted'`; this instead changes `mission.reward` on a
// still-`'available'` one, before anyone has committed to it — the
// real missing piece, since nothing before this could ever move that
// field at all.
function negotiateMissionReward(worldState, missionId, entityId, options = {}) {
  const { counterReward, note = null, tick = worldState.tick ?? 0 } = options;

  if (!Number.isFinite(Number(counterReward))) {
    throw new Error('missionResolution: negotiateMissionReward needs a real numeric counterReward.');
  }

  const mission = missions.getMission(worldState, missionId);
  if (!mission) throw new Error(`missionResolution: no real mission with id ${missionId}.`);
  if (mission.status !== 'available') {
    throw new Error(`missionResolution: mission ${missionId} is "${mission.status}" -- a counteroffer only makes sense before it is taken on.`);
  }
  if (mission.controlling_faction_id == null) {
    throw new Error(`missionResolution: mission ${missionId} has no real issuing organization to negotiate with.`);
  }

  const issuer = (worldState.organizations || []).find((o) => o.id === mission.controlling_faction_id);
  if (!issuer || issuer.leader_id == null) {
    throw new Error(`missionResolution: mission ${missionId}'s issuing organization has no real leader to negotiate with.`);
  }

  const actor = Number(entityId);
  const leaderId = Number(issuer.leader_id);
  if (actor === leaderId) {
    throw new Error('missionResolution: negotiateMissionReward needs a real counterpart, not yourself.');
  }

  const meeting = meetings.hold(worldState, {
    attendeeIds: [actor, leaderId], purpose: 'negotiate', topic: note ?? 'mission reward', calledBy: actor, tick,
  });
  const feeling = keys.feelingToward(worldState, actor, leaderId);
  const accepted = feeling !== null && feeling > 0;
  const originalReward = mission.reward;
  if (accepted) mission.reward = Number(counterReward);

  return {
    missionId: mission.id, accepted, feeling, meeting,
    originalReward, requestedReward: Number(counterReward), reward: mission.reward,
    issuingOrganizationId: issuer.id, issuerLeaderId: leaderId,
  };
}

module.exports = {
  LEVERAGE_TYPES,
  resolveViaStealth,
  resolveViaIntel,
  resolveViaDiplomacy,
  resolveViaLeverage,
  negotiateMissionReward,
};
