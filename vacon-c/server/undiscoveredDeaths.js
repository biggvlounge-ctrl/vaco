// server/undiscoveredDeaths.js
//
// Task #219 — "undiscovered deaths: decomposition, delayed discovery,
// pre-confirmation rumor." Named as future scope in both
// `capacityRatings.js` (task #218's own header) and `grief.js` (task
// #217's own header) before this file existed.
//
// **The real gap, found by reading `grief.js` against its own
// assumption.** `mortality.recordDeath` calls `grief.notifyFamily` the
// instant a death is recorded — correct for every death someone else
// actually witnessed, and wrong for the one real case nothing modelled
// at all: a person who dies alone, with nobody there to see it. A
// family is not told the day someone living by themselves actually
// died; they are told once somebody finds them.
//
// **Scoped to the one real case this engine can tell apart from an
// ordinary death, and said so rather than overclaiming.** `killEntity`
// always has a witness by construction — the agent who did it is
// standing there, whichever of its three real callers fired — so a
// violent death is never modelled as undiscovered here. The real,
// separate question of a BODY staying hidden after a witnessed killing
// (decomposition degrading what `policing.investigate` can later
// confirm) is a different mechanic again, and is left for its own
// round rather than folded into this one.
//
// `runMortality`'s own natural-cause deaths are the real target:
// `households.js` already computes who shares a dwelling
// (`npcs.home_property_id`), so "died alone, with nobody else living
// there" is a real, checkable fact this engine already had the
// substrate for and never asked.
//
// ---------------------------------------------------------------------
// Decomposition and pre-confirmation rumour, both real and both small
// ---------------------------------------------------------------------
//
// **Decomposition** is the real DURATION a body goes unfound, stored on
// the entry itself (`deathTick` vs. `discoveredTick`) and returned by
// `runDiscovery` as `daysUndiscovered` — reported rather than wired
// into a second mechanic, the same restraint `statistics.terrain_and_
// water` already takes for a real fact with no consumer yet.
//
// **Pre-confirmation rumour** reuses `gossip.askAround` entirely —
// nothing new was built for it. `recordUndiscovered` writes a real,
// certain `entity_knowledge` row onto the deceased's own living family
// ("has not been seen or heard from" — true, and never claims death,
// the honest distinction `recordCrime`'s own `factType: 'known'`/
// `'assumption'` vocabulary already draws between a fact and a guess
// about it). `askAround` already surfaces the single most-confident
// real thing anybody nearby knows about a subject — this is simply the
// first time anybody has ever held a real row worth surfacing for a
// MISSING, not-yet-confirmed-dead person.
//
// **The real delay is flagged interpretive, same posture as
// `PATROL_HALF_DISTANCE_M`.** No document gives a figure; a week (one
// tick is one day, `behavior.js`) is the ordinary real-world window
// between "hasn't been heard from" becoming "somebody goes to check,"
// long enough that this is never confused with an ordinary day someone
// did not call, short enough that it is not pretending bodies go
// unfound for months by default.

'use strict';

const worldStore = require('./worldStore.js');
const characterCreation = require('./characterCreation.js');
const grief = require('./grief.js');

//: Flagged interpretive — see this file's own header.
const UNDISCOVERED_DEATH_DELAY_TICKS = 7;

// Every real OTHER living resident of this exact dwelling — the one
// real fact `households.js` already computes, read directly off
// `worldState.npcs` rather than through the stored `households` rows,
// which sync on a separate pass and could still include the person
// who just died in the same tick they died.
function livesAlone(worldState, entityId, homePropertyId) {
  if (homePropertyId === null || homePropertyId === undefined) return null;
  const others = (worldState.npcs || []).filter(
    (n) => n.id !== entityId && n.home_property_id === homePropertyId,
  );
  return others.length === 0;
}

// The identical small local copy `grief.js` already carries — see
// that file's own comment on why this is replicated rather than
// imported from `characterCreation.js`'s own unexported helper.
function livingFamilyOf(worldState, entityId) {
  const familyId = characterCreation.familyIdFor(worldState, entityId);
  if (familyId === null) return [];
  const livingIds = new Set((worldState.npcs || []).map((n) => n.id));
  return (worldState.familyMemberships || [])
    .filter((m) => m.family_id === familyId && m.entity_id !== entityId)
    .map((m) => m.entity_id)
    .filter((id) => livingIds.has(id));
}

// Called from `mortality.recordDeath` in place of an immediate
// `grief.notifyFamily` — the family is not told yet, because nobody in
// the world knows yet either.
function recordUndiscovered(worldState, { entityId, cause, tick, significance }) {
  (worldState.undiscoveredDeaths || (worldState.undiscoveredDeaths = []))
    .push({
      entityId, cause, significance, deathTick: tick, discoveredTick: null,
    });

  for (const memberId of livingFamilyOf(worldState, entityId)) {
    worldStore.addKnowledge(worldState, {
      entityId: memberId,
      subjectEntityId: entityId,
      // `known`, not `assumption` — a family member who tried to reach
      // someone and could not IS certain of that much; what they are
      // not certain of is why, which this fact never claims.
      factType: 'known',
      factContent: `entity ${entityId} has not been seen or heard from since tick ${tick}.`,
      confidenceLevel: 1,
      sourceEntityId: null,
      spreadRate: 0.08,
      distortionLevel: 0,
      tick,
    });
  }
}

// The cross-cutting pass, called right after `mortality.runMortality`
// — once per tick, over the real backlog, the seventh standing rule's
// own shape (never re-checking an already-discovered entry).
function runDiscovery(worldState, tick) {
  const events = [];
  for (const entry of worldState.undiscoveredDeaths || []) {
    if (entry.discoveredTick !== null) continue;
    if (tick - entry.deathTick < UNDISCOVERED_DEATH_DELAY_TICKS) continue;

    entry.discoveredTick = tick;
    grief.notifyFamily(worldState, {
      entityId: entry.entityId, cause: entry.cause, tick, significance: entry.significance,
    });
    events.push({
      type: 'death_discovered',
      entityId: entry.entityId,
      daysUndiscovered: tick - entry.deathTick,
      tick,
    });
  }
  return events;
}

module.exports = {
  UNDISCOVERED_DEATH_DELAY_TICKS,
  livesAlone,
  recordUndiscovered,
  runDiscovery,
};
