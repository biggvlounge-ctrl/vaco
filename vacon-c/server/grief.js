// server/grief.js
//
// Task #217 — "family notification + grief/justice/revenge reaction
// system."
//
// **Two real gaps, found by reading `mortality.js` against its own
// three real callers rather than guessing what was missing.**
//
// `succession.js`'s own header already declined to build this once:
// "No grief score, no narrative text: nothing here names a feeling
// that no document specifies a number for." That restraint was right
// for a player's own generational-continuity question, and it left a
// real, separate gap standing: nobody who was NOT the killer ever
// learned a relative had died. **Checked directly before assuming
// the other half was missing too**: `disposition.js#directFight` and
// both of `groupFights.js`'s own kill paths already call
// `crime.recordCrime` themselves, right beside their own call to
// `mortality.killEntity` — a homicide already becomes a real
// `crimeIncidents` row at every one of `killEntity`'s three real call
// sites, already reaches `policing.investigate`/`runPolicing` and
// `justice.runJustice` the same as any other incident. A first draft
// of this file added a second, DUPLICATE `recordCrime` call inside
// `killEntity` itself on the wrong premise that nothing recorded the
// crime at all; the full suite caught it immediately (three existing
// tests asserting an exact incident count, one of them even named
// "...and records a real violent incident") and it was removed. The
// real, remaining gap is narrower: nothing reacted to a homicide once
// it was cleared.
//
// **Family notification needs no invented magnitude.** `recordDeath`
// already computes a real `significance` for the death (70 violent,
// 55 disease, 30 otherwise) for the historical record; the same
// number is both the `importance` and (negated) the `emotionLevel` of
// the grief memory each living family member receives — reusing the
// one number this event already produced rather than guessing a
// second one for the same fact.
//
// **Revenge is not a new behaviour — it is a real grievance fed into
// one that already exists.** `tick.js#runSecurityPhase` already walks
// every relationship whose `conflict` exceeds
// `CONFLICT_ESCALATION_THRESHOLD` (20) through `keys.resolveAggression`
// — the seventeenth standing rule's own four-attempt-calibrated
// escalation system. `reactToClearance` raises `conflict` between a
// cleared homicide's known killer and the victim's own living family
// by the incident's real `severity` (70 for `violent`, 65 for
// `domestic` — `crime.SEVERITY`, the same number `runPolicing` already
// used to decide this case was worth clearing). That is comfortably
// above the escalation floor on its own, so a family who learns who
// did this is now a real candidate for the existing mechanism to
// select — never a second, parallel "seek revenge" AI this file would
// have to invent and calibrate separately.
//
// **Gated on CLEARANCE, not on the death itself.** A family grieves
// the instant they are told; they do not get to be angry at a named
// person until the world has actually told them who that person is.
// Conflating "notified" with "knows who did it" would let a family
// react to a killer nobody has ever connected them to — the ninth
// standing rule's shape, applied to knowledge instead of a trait: an
// unmeasured fact is not the same as a measured one, and treating it
// as one here would make revenge fire on every homicide instead of
// only the solved ones.

'use strict';

const worldStore = require('./worldStore.js');
const characterCreation = require('./characterCreation.js');

//: No per-type calibration exists for this — every death gets the
//: identical treatment regardless of cause, because grief is a fact
//: about losing someone, not about how they died. `GRIEF_MEMORY_TYPE`/
//: `GRIEF_CATEGORY` are named constants rather than inline strings so
//: a future reader of `worldState.memories` can select on them without
//: re-deriving what this file calls grief.
const GRIEF_MEMORY_TYPE = 'negative';
const GRIEF_CATEGORY = 'loss';

// Every other living member of this entity's family — the identical
// two-step read over `family_memberships` `politicalElites.js` and
// `characterCreation.js` already each carry their own small copy of,
// replicated here rather than importing an unexported helper from
// either (see `politicalElites.js`'s own comment on why).
function livingFamilyOf(worldState, entityId) {
  const familyId = characterCreation.familyIdFor(worldState, entityId);
  if (familyId === null) return [];
  const livingIds = new Set((worldState.npcs || []).map((n) => n.id));
  return (worldState.familyMemberships || [])
    .filter((m) => m.family_id === familyId && m.entity_id !== entityId)
    .map((m) => m.entity_id)
    .filter((id) => livingIds.has(id));
}

// Called once from `mortality.recordDeath`'s own choke point — the
// same reason `succession.settleEstate` is called from there rather
// than from `runMortality`/`killEntity` separately: a death can arrive
// through either, or through a scenario, and this must not miss two
// of the three paths.
//
// `killerId` is passed through into the memory's `related_entity_ids`
// even though nobody downstream reads it as "known" yet — a memory
// recording a fact the rememberer was not told is already how this
// engine tells "what happened" from "what this person believes"
// apart everywhere else (`keys.js`'s own header), and `reactToClearance`
// below is what actually turns this into a grievance once the world
// has confirmed it.
function notifyFamily(worldState, { entityId, cause, killerId = null, tick, significance }) {
  const family = livingFamilyOf(worldState, entityId);
  if (family.length === 0) return [];

  return family.map((memberId) => worldStore.addMemory(worldState, {
    entityId: memberId,
    tick,
    memoryType: GRIEF_MEMORY_TYPE,
    category: GRIEF_CATEGORY,
    description: cause === 'violence'
      ? `Learned that a family member (entity ${entityId}) was killed.`
      : `Learned that a family member (entity ${entityId}) died.`,
    importance: significance,
    emotionLevel: -significance,
    relatedEntityIds: killerId === null ? [entityId] : [entityId, killerId],
  }));
}

//: The real constant this file's own header argues for — not a second
//: number, `crime.SEVERITY[incident.category]` scaled identically to
//: how `runPolicing` already decided clearing this case mattered.
//: Read at call time via the incident's own `severity` field, which is
//: a snapshot of that same figure (`recordCrime`'s own default),
//: rather than re-read from `crime.SEVERITY` a second time.
const REVENGE_RELATIONSHIP_TYPE = 'enemy';

// Called from `tick.js#runSecurityPhase`, right after
// `policing.runPolicing` — the one real place a `crimeIncidents` row
// changes from "open" to "cleared, known perpetrator" this tick.
//
// Scoped to incidents whose VICTIM IS DECEASED, not to every cleared
// `violent`/`domestic`/`gun` incident — an assault victim who is still
// alive already has their own real conflict toward the perpetrator
// from `keys.resolveAggression` itself; this is specifically the
// homicide case `disposition.js`/`groupFights.js` already record
// (see this file's own header) and that `recordEscalation`'s own
// non-lethal pathway never produces, since nobody dies through it.
function reactToClearance(worldState, { incident, tick }) {
  if (incident.cleared !== true) return [];
  if (incident.perpetrator_entity_id === null || incident.perpetrator_entity_id === undefined) {
    return [];
  }
  if (incident.victim_entity_id === null || incident.victim_entity_id === undefined) return [];
  const victimIsDeceased = (worldState.deceased || [])
    .some((n) => n.id === incident.victim_entity_id);
  if (!victimIsDeceased) return [];

  const family = livingFamilyOf(worldState, incident.victim_entity_id);
  const perpetratorId = incident.perpetrator_entity_id;
  const magnitude = Number(incident.severity) || 0;

  return family.map((memberId) => {
    worldStore.adjustRelationship(worldState, memberId, perpetratorId, REVENGE_RELATIONSHIP_TYPE, {
      conflict: magnitude,
    });
    return worldStore.addMemory(worldState, {
      entityId: memberId,
      tick,
      memoryType: GRIEF_MEMORY_TYPE,
      category: GRIEF_CATEGORY,
      description: `Learned entity ${perpetratorId} killed family member `
        + `${incident.victim_entity_id}.`,
      importance: magnitude,
      emotionLevel: -magnitude,
      relatedEntityIds: [incident.victim_entity_id, perpetratorId],
    });
  });
}

module.exports = {
  GRIEF_CATEGORY,
  notifyFamily,
  reactToClearance,
};
