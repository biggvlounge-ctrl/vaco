// server/sportsFandom.js
//
// Task #147: sports fandom / local-team cohesion mechanic.
//
// **Checked first, same as every other round in this registry: no
// fandom/team-spirit/local-sports-cohesion mechanic exists anywhere**
// (`grep -rn "fandom|fan_base|team.?spirit" server/*.js` returned
// nothing). But the real building blocks it names were already
// sitting there, unused, the eleventh standing rule's own shape:
//
// - `occupations.js#DEFINING_POST.sports = 'athlete'` and
//   `OCCUPATIONS.athlete.employers = ['sports', 'club']` are both
//   real, already-enumerated — `organizations.type = 'sports'` is a
//   real employer type nothing in `worldgen.js` ever generated.
//   `CITY_INSTITUTIONS`'s own header names this directly: "`museum`,
//   `sports`, `club`, `religion` and `research` are real org types
//   with real occupations attached and no world generates one... a
//   design decision about the setting." A real `stadium-arena`
//   landmark (task #92) standing in a city is the real evidence this
//   recovering civilization chose to field one — `worldgen.js` now
//   closes this specific case, not the whole declared list.
// - `server/competition.js#runCompetition` already resolves real
//   non-combat games every ~14 ticks and records each one, winner and
//   all, in `worldState.contests` — "a real resolver that nothing
//   called" closed for individual entrants, never read again by
//   anything that cared who the winner WORKED FOR.
//
// So the one genuine gap is the fandom/cohesion LINK between them:
// nothing connects "my city's team fielded an athlete who just won a
// real game" to any value a resident of that city actually holds.
//
// **"The same discipline the forty-eighth standing rule already used
// for influence" — reuse the primitive, not a new mechanic.**
// `competition.js#recordResult` already raises real `respect` between
// a game's own entrants through `worldStore.adjustRelationship`; this
// file raises real `trust` the identical way, between pairs of
// residents of the team's host city who ALREADY have a real
// relationship — never a freshly invented one for every possible pair
// (which `adjustRelationship` would silently create, the way
// `getOrCreateRelationship` is built to). A game that nobody on the
// roster was in moves nothing; a real win by a real roster member
// moves real, already-existing bonds a little, once per win.
//
// `fandomCohesionOf` is the live, computed-never-stored read
// (standing rule 3) a caller asks for the city's own "how much having
// a team to root for is worth" — mere existence plus a bounded term
// for recent real wins, the same "target, not a fixed truth, read
// live" posture `familyTraits.cohesionOf`/`organizationTraits
// .cohesionOf` already hold for their own tiers.

'use strict';

const membership = require('./membership.js');
const worldStore = require('./worldStore.js');

const SPORTS_ORG_TYPE = 'sports';

// The real home team for a city: the real `sports`-type organization
// operating a real `stadium-arena` landmark there. Null for a city
// with no stadium, or a stadium whose operator is not (yet, or ever)
// a real sports organization — never a guess at one.
function homeTeamOf(worldState, cityId) {
  const stadium = (worldState.properties || []).find(
    (p) => p.city_id === cityId && p.landmark_category === 'stadium-arena'
      && p.operating_organization_id != null,
  );
  if (!stadium) return null;
  return (worldState.organizations || []).find(
    (o) => o.id === stadium.operating_organization_id && o.type === SPORTS_ORG_TYPE,
  ) ?? null;
}

//: How much simply having a real home team is worth, on the same 0..1
//: scale `familyTraits.cohesionOf`/`organizationTraits.cohesionOf`
//: already report on. Flagged interpretive -- no document gives a
//: figure for civic pride from a team's mere existence.
const MERE_EXISTENCE_FANDOM = 0.1;

//: How much one real recent win by a real roster member adds, on the
//: same scale. Flagged interpretive, picked smaller than the existence
//: term -- a single game should nudge, not dominate, a reading this
//: engine's other cohesion functions already treat as a slow-moving
//: fact about a group of people.
const WIN_FANDOM_PER_WIN = 0.05;

//: The ceiling on the whole reading. Below `familyTraits.cohesionOf`'s
//: own real max of 1, because "the team is undefeated" should never by
//: itself report a community as more cohesive than people who are
//: actually, measurably getting along.
const MAX_FANDOM_COHESION = 0.6;

//: How far back a win still counts. `competition.GAME_INTERVAL` is 14
//: (a fortnight between games); ten of them is "this season", the
//: same order of magnitude `competition.PARTICIPATION_WINDOW_TICKS`
//: (365) uses for "do people here play at all" one level up.
const FANDOM_WINDOW_TICKS = 140;

// Real, live, computed-never-stored (standing rule 3): how much a
// city's real home team is worth to its own residents right now.
function fandomCohesionOf(worldState, cityId, options = {}) {
  const team = homeTeamOf(worldState, cityId);
  if (!team) return 0;
  const tick = options.tick ?? worldState.tick ?? 0;
  const window = options.window ?? FANDOM_WINDOW_TICKS;
  const roster = new Set(membership.membersOf(worldState, team.id).map((m) => m.id));
  const recentWins = (worldState.contests || []).filter(
    (c) => roster.has(c.winnerId) && c.tick <= tick && tick - c.tick <= window,
  ).length;
  return Math.min(
    MAX_FANDOM_COHESION,
    MERE_EXISTENCE_FANDOM + recentWins * WIN_FANDOM_PER_WIN,
  );
}

//: How much one real win raises real trust between two residents who
//: already know each other. Smaller than `competition.
//: RESPECT_FOR_WINNER` (3) -- a bystander fan shares less in a win
//: than the person who actually played it.
const FAN_TRUST_GAIN = 2;

const RELATIONSHIP_CEILING = 100;

// A relationship field moved toward a ceiling, never past it -- the
// identical shape `competition.js#boundedGain` already uses for the
// same real reason.
function boundedGain(current, gain) {
  const now = Number(current) || 0;
  return Math.max(0, Math.min(gain, RELATIONSHIP_CEILING - now));
}

// Raises real trust between EXISTING relationships of residents of
// the team's host city -- never a freshly invented pair.
// `worldStore.adjustRelationship` would happily create one for any
// pair asked about (`getOrCreateRelationship`'s own job), so this
// checks `findRelationship` first and only ever touches a pair that
// already has a real relationship row.
function celebrateWin(worldState, cityId, options = {}) {
  const gain = options.gain ?? FAN_TRUST_GAIN;
  const communities = new Set((worldState.communities || [])
    .filter((c) => c.city_id === cityId).map((c) => c.id));
  if (communities.size === 0) return [];
  const residentIds = new Set((worldState.npcs || [])
    .filter((n) => communities.has(n.communityId)).map((n) => n.id));

  const moved = [];
  for (const rel of worldState.relationships || []) {
    if (!residentIds.has(rel.entity_a_id) || !residentIds.has(rel.entity_b_id)) continue;
    const delta = boundedGain(rel.trust, gain);
    if (delta <= 0) continue;
    worldStore.adjustRelationship(
      worldState, rel.entity_a_id, rel.entity_b_id, rel.relationship_type, { trust: delta },
    );
    moved.push(rel);
  }
  return moved;
}

// One tick's pass: for every real home team, celebrate any real new
// win by a real roster member -- once each, never every tick for the
// same game (standing rule 7, a crossing rather than a condition: each
// contest row is marked `fandomCelebrated` the first time it is seen).
function runSportsFandom(worldState, options = {}) {
  const tick = options.tick ?? worldState.tick ?? 0;
  const events = [];
  for (const city of worldState.cities || []) {
    const team = homeTeamOf(worldState, city.id);
    if (!team) continue;
    const roster = new Set(membership.membersOf(worldState, team.id).map((m) => m.id));
    if (roster.size === 0) continue;

    const newWins = (worldState.contests || []).filter(
      (c) => !c.fandomCelebrated && c.tick <= tick && roster.has(c.winnerId),
    );
    for (const win of newWins) {
      win.fandomCelebrated = true;
      const moved = celebrateWin(worldState, city.id, { tick });
      events.push({
        type: 'fandom_boost',
        severity: 'low',
        note: `${team.name} won a real ${win.discipline} game; fan trust rose between `
          + `${moved.length} already-related resident(s) of the home city`,
        tick,
        affected_entity_ids: [team.id, win.winnerId],
        global_effects: { cityId: city.id, teamOrganizationId: team.id, contestWinnerId: win.winnerId },
      });
    }
  }
  return events;
}

module.exports = {
  SPORTS_ORG_TYPE,
  homeTeamOf,
  MERE_EXISTENCE_FANDOM,
  WIN_FANDOM_PER_WIN,
  MAX_FANDOM_COHESION,
  FANDOM_WINDOW_TICKS,
  fandomCohesionOf,
  FAN_TRUST_GAIN,
  celebrateWin,
  runSportsFandom,
};
