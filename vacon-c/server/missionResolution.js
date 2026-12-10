// server/missionResolution.js
//
// Task #209: non-combat mission resolution paths — stealth,
// diplomacy and intel. Business leverage (debts, contracts,
// blackmail) is explicitly deferred to task #212, the same way task
// #203 deferred solar to task #221 — a sibling backlog task already
// names it as its own scope, not a gap in this one.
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
'use strict';

const missions = require('./missions.js');
const espionage = require('./espionage.js');
const meetings = require('./meetings.js');
const keys = require('./keys.js');
const authority = require('./authority.js');
const dominance = require('./dominance.js');
const leadership = require('./leadership.js');
const { seededDraw } = require('./seeded.js');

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

module.exports = {
  resolveViaStealth,
  resolveViaIntel,
  resolveViaDiplomacy,
};
