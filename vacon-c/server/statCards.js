// server/statCards.js
//
// Task #139: "NPC/player stat cards (bump-into view, fight stats,
// progression, training recommendations)."
//
// ---------------------------------------------------------------------
// The "bump-into view" and "fight stats" half -- a pure read, nothing
// invented
// ---------------------------------------------------------------------
// `offerEncounterMission` (missionVariety.js) already names the real
// person you bump into; this is the card you'd see once you have.
// Read LIVE through `getLiveEntity`, never the frozen `npc.traits` --
// standing rule 9, same discipline `contest.js`/`behavior.js`/
// `tacticalAdvisor.js` already hold. `combat`/`sports` are singled out
// as `fightStats` because those are the two families this engine
// generates on every NPC and reads nowhere outside `contest.js`/
// `groupFights.js`/`heists.js` -- the request's own "fight stats."
//
// ---------------------------------------------------------------------
// The "progression" half -- the birth snapshot already exists, it was
// never missing
// ---------------------------------------------------------------------
// `engine.js#generateNPC` sets `npc.traits` once, at generation, from
// the same `entity_traits` rows `getLiveEntity` reads live -- and
// nothing in `server/*.js` ever reassigns `npc.traits` afterward
// (checked directly: `grep -rn "\.traits\s*=" server/*.js`, outside
// `tierTraits`'s own city/civilization sheets, finds no second
// write). That is exactly the "frozen sheet" the ninth standing rule
// warns against reading as a LIVE value -- and exactly what a
// progression view needs as its STARTING value. No new storage, no
// new column: `npc.traits` already IS the birth snapshot, just never
// read as one until now.
//
// `progressionFor` is therefore a diff between two already-real
// things (`npc.traits` at birth, `getLiveEntity(...).traits` now),
// never a new tracked field -- the eleventh standing rule read
// forward: a value already being written just had nobody comparing
// it to anything.

'use strict';

const { getLiveEntity } = require('./entityTraits.js');
const occupations = require('./occupations.js');
const mortality = require('./mortality.js');
const leagues = require('./leagues.js');

function basicInfoOf(worldState, npc, tick) {
  const occupation = occupations.occupationOf(worldState, npc.id);
  return {
    id: npc.id,
    name: npc.name,
    occupation,
    occupationTier: occupation ? occupations.tierOf(occupation) : null,
    communityId: npc.communityId,
    homePropertyId: npc.home_property_id,
    ageYears: Math.round(mortality.ageInYears(worldState, npc, tick) * 10) / 10,
  };
}

// The real card: basic info plus the full live trait sheet, with
// `combat`/`sports` broken out as `fightStats` because those are the
// two families this request names by name.
function statCardFor(worldState, entityId, options = {}) {
  const { tick = worldState.tick ?? 0 } = options;
  const npc = (worldState.npcs || []).find((n) => n.id === entityId);
  if (!npc) throw new Error(`statCardFor: no NPC with id ${entityId}.`);
  const live = getLiveEntity(worldState, entityId);

  return {
    ...basicInfoOf(worldState, npc, tick),
    traits: live.traits,
    fightStats: {
      combat: live.traits.combat || {},
      sports: live.traits.sports || {},
    },
    // Task #222's own "athlete career depth" -- a real lifetime
    // league record, never gated on occupation: it reports zero
    // honestly for anyone who has never actually played one, the same
    // "a gap is visible, a fabricated number is not" posture every
    // other declared-zero in this registry already holds.
    careerRecord: leagues.careerRecordOf(worldState, entityId),
  };
}

// "Started at X, now at Y" for every family/trait either sheet names.
// `birth` is `npc.traits` -- frozen at generation, never reassigned
// (see header). `now` is the live sheet. A trait present in one sheet
// and not the other (a new trait definition added after this NPC was
// generated) reports `null` for the missing side rather than a false
// zero -- the corollary on `Number()` the standing rules already hold
// elsewhere, applied here to a sheet lookup instead of a trait read.
function progressionFor(worldState, entityId) {
  const npc = (worldState.npcs || []).find((n) => n.id === entityId);
  if (!npc) throw new Error(`progressionFor: no NPC with id ${entityId}.`);
  const live = getLiveEntity(worldState, entityId);
  const birth = npc.traits || {};
  const now = live.traits || {};

  const families = new Set([...Object.keys(birth), ...Object.keys(now)]);
  const progression = {};
  for (const family of families) {
    const names = new Set([
      ...Object.keys(birth[family] || {}),
      ...Object.keys(now[family] || {}),
    ]);
    progression[family] = {};
    for (const name of names) {
      const startedAt = birth[family]?.[name] ?? null;
      const current = now[family]?.[name] ?? null;
      progression[family][name] = {
        startedAt,
        now: current,
        delta: (startedAt != null && current != null)
          ? Math.round((current - startedAt) * 100) / 100
          : null,
      };
    }
  }

  return { entityId, progression };
}

module.exports = {
  statCardFor,
  progressionFor,
};
