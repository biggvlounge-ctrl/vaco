// server/leagues.js — real combat leagues emerging from real chaos
// (task #171). "This is where sports leagues will come from. It's
// from the fighting and the chaos." See that file's own header for
// why this reuses recruitment.js's chaos-driven rate, meetings.js's
// crowd cap, and competition.js's own cadence rather than inventing
// three new constants for questions this engine has already answered.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const leagues = require('../server/leagues.js');
const contest = require('../server/contest.js');
const competition = require('../server/competition.js');
const { getTraitId } = require('../server/traitDefinitions.js');

// Same recipe `test/recruitment.test.js` already verified against
// `crime.dangerByCommunity` — constructed, not generated (standing
// rule 8), so a league's formation is about a specific real condition
// rather than whatever a seed happens to produce.
function dangerousWorld() {
  const w = {
    tick: 400,
    seed: 'leagues-test',
    npcs: [],
    communities: [{ id: 1, name: 'Hollow Row' }],
    crimeIncidents: [],
    entityTraits: [],
    relationships: [],
    memories: [],
    habits: [],
    historicalRecords: [],
    events: [],
    leagues: [],
    leagueMatches: [],
  };
  for (let i = 0; i < 3; i += 1) {
    w.crimeIncidents.push({ id: i + 1, community_id: 1, category: 'theft', tick: w.tick - 20 });
  }
  return w;
}

let nextId = 1;

// A real resident who `contest.rateEntity` can actually rate — one
// real combat trait row, not a full generated sheet, so the rating is
// the exact number the test controls rather than whatever a random
// draw produced.
function fighter(w, options = {}) {
  const { id = nextId++, communityId = 1, rating = 50, imprisoned = false } = options;
  w.npcs.push({ id, communityId, status: imprisoned ? 'imprisoned' : 'active' });
  w.entityTraits.push({
    id: w.entityTraits.length + 1,
    entity_id: id,
    trait_id: getTraitId('combat', 'Melee Skill'),
    current_value: rating,
  });
  return id;
}

test('ratedResidents includes a real fighter and excludes an imprisoned or untraited resident', () => {
  const w = dangerousWorld();
  const a = fighter(w, { rating: 60 });
  fighter(w, { imprisoned: true });
  w.npcs.push({ id: nextId++, communityId: 1, status: 'active' }); // no real traits at all

  const eligible = leagues.ratedResidents(w, 1);
  assert.deepEqual(eligible, [a]);
});

test('runLeagues never forms a league with no real measured danger', () => {
  const w = dangerousWorld();
  w.crimeIncidents = []; // genuinely unmeasured
  fighter(w, { rating: 60 });
  fighter(w, { rating: 40 });

  for (let t = w.tick; t < w.tick + 600; t += 1) leagues.runLeagues(w, { tick: t });
  assert.equal(leagues.leaguesIn(w, 1).length, 0,
    'a league formed in a community with no real measured danger');
});

test('runLeagues never forms a league with fewer than two real fighters', () => {
  const w = dangerousWorld();
  fighter(w, { rating: 60 }); // only one real fighter in the whole community

  for (let t = w.tick; t < w.tick + 2000; t += 1) leagues.runLeagues(w, { tick: t });
  assert.equal(leagues.leaguesIn(w, 1).length, 0,
    'a league formed with fewer than the two real fighters a contest itself requires');
});

test('with real danger and two real fighters, a real league eventually forms, with a real round-robin season', () => {
  const w = dangerousWorld();
  const a = fighter(w, { rating: 70 });
  const b = fighter(w, { rating: 30 });

  let formedAt = null;
  for (let t = w.tick; t < w.tick + 2000 && formedAt === null; t += 1) {
    leagues.runLeagues(w, { tick: t });
    if (leagues.leaguesIn(w, 1).length > 0) formedAt = t;
  }
  assert.ok(formedAt, 'no league formed in 2000 real seeded draws at a real, non-zero danger score');

  const league = leagues.leaguesIn(w, 1)[0];
  assert.equal(league.season, 1);
  assert.deepEqual([...league.roster].sort((x, y) => x - y), [a, b].sort((x, y) => x - y));
  // Two real fighters round-robin to exactly one real fixture.
  assert.equal(league.fixtures.length, 1);
  assert.ok(
    w.historicalRecords.some((r) => r.event_type === 'league_formed'),
    'no real historical record was written for the league forming',
  );
});

test('a formed league actually plays its real fixtures and records them in the real log', () => {
  const w = dangerousWorld();
  const a = fighter(w, { rating: 90 });
  const b = fighter(w, { rating: 10 });

  let formedAt = null;
  for (let t = w.tick; t < w.tick + 2000 && formedAt === null; t += 1) {
    leagues.runLeagues(w, { tick: t });
    if (leagues.leaguesIn(w, 1).length > 0) formedAt = t;
  }
  assert.ok(formedAt);

  // Run far enough past formation for the one real match day this
  // fixture needs — `LEAGUE_MATCH_INTERVAL` ticks is enough for any
  // real offset. `runLeagues` RETURNS its events (`tick.js` is what
  // collects them into the real log); a test has to do the same
  // rather than reading `w.events`, which this pass never writes to.
  let allEvents = [];
  for (let t = formedAt; t < formedAt + leagues.LEAGUE_MATCH_INTERVAL + 1; t += 1) {
    allEvents = allEvents.concat(leagues.runLeagues(w, { tick: t }));
  }

  const league = leagues.leaguesIn(w, 1)[0];
  assert.equal(league.nextFixtureIndex, 1, 'the one real fixture in this season was never played');
  assert.equal(w.leagueMatches.length, 1);
  const match = w.leagueMatches[0];
  assert.deepEqual([...match.entrantIds].sort((x, y) => x - y), [a, b].sort((x, y) => x - y));
  assert.ok([a, b].includes(match.winnerId));
  assert.ok(
    allEvents.some((e) => e.type === 'league_match_held' || e.type === 'league_match_upset'),
    'the real match produced no real event',
  );

  const standings = leagues.standingsFor(w, league.id);
  const winnerRow = standings.find((row) => row.entityId === match.winnerId);
  const loserRow = standings.find((row) => row.entityId !== match.winnerId);
  assert.equal(winnerRow.wins, 1);
  assert.equal(loserRow.losses, 1);
  assert.ok(winnerRow.wins > loserRow.wins, 'the real table does not actually rank the real winner above the real loser');
});

test('a season crowns a real champion from the real match log, never a second stored counter', () => {
  const w = dangerousWorld();
  fighter(w, { rating: 95 }); // entity 1 — wins every real bout it is rated to win
  fighter(w, { rating: 5 });

  let formedAt = null;
  for (let t = w.tick; t < w.tick + 2000 && formedAt === null; t += 1) {
    leagues.runLeagues(w, { tick: t });
    if (leagues.leaguesIn(w, 1).length > 0) formedAt = t;
  }
  assert.ok(formedAt);

  // Run well past the single real fixture this two-person season
  // holds, so the season ends and a champion is crowned.
  for (let t = formedAt; t < formedAt + leagues.LEAGUE_MATCH_INTERVAL * 3; t += 1) {
    leagues.runLeagues(w, { tick: t });
  }

  const league = leagues.leaguesIn(w, 1)[0];
  assert.ok(league.champions.length > 0, 'no real season was ever crowned');
  assert.equal(league.champions[0].season, 1);
  assert.ok(
    w.historicalRecords.some((r) => r.event_type === 'league_season_crowned'),
    'no real historical record was written for the crowning',
  );

  // The crowned champion is exactly who the real match log says won —
  // never a second, disagreeing counter (standing rule 3).
  const standings = leagues.standingsFor(w, league.id, { season: 1 });
  assert.equal(league.champions[0].entityId, standings[0].entityId);
});

test('LEAGUE_FORMATION_RISK, LEAGUE_ROSTER_CAP and LEAGUE_MATCH_INTERVAL are real, reused constants, not invented ones', () => {
  const recruitment = require('../server/recruitment.js');
  const meetings = require('../server/meetings.js');
  assert.equal(leagues.LEAGUE_FORMATION_RISK, recruitment.BASE_RECRUITMENT_RISK);
  assert.equal(leagues.LEAGUE_ROSTER_CAP, meetings.MAXIMUM_ATTENDANCE);
  assert.equal(leagues.LEAGUE_MATCH_INTERVAL, competition.GAME_INTERVAL);
});

test('combat is the real discipline leagues use, and it is a real contest discipline', () => {
  assert.equal(leagues.LEAGUE_DISCIPLINE, 'combat');
  assert.ok(contest.DISCIPLINE_NAMES.includes(leagues.LEAGUE_DISCIPLINE));
});

// ---------------------------------------------------------------------
// Task #222: the non-combat counterpart -- a real home team's own
// real roster, gated on its own real existence, not on chaos
// ---------------------------------------------------------------------

function teamSportWorld() {
  return {
    tick: 100,
    seed: 'leagues-teamsport-test',
    npcs: [],
    communities: [],
    cities: [{ id: 1, name: 'Testbed' }],
    properties: [],
    organizations: [],
    entityOrganizationMemberships: [],
    crimeIncidents: [],
    entityTraits: [],
    relationships: [],
    memories: [],
    habits: [],
    historicalRecords: [],
    events: [],
    leagues: [],
    leagueMatches: [],
  };
}

function athlete(w, { id = nextId++, communityId = 1, cityId = 1, rating = 50 } = {}) {
  if (!w.communities.some((c) => c.id === communityId)) {
    w.communities.push({ id: communityId, city_id: cityId });
  }
  w.npcs.push({ id, communityId, status: 'active' });
  w.entityTraits.push({
    id: w.entityTraits.length + 1,
    entity_id: id,
    trait_id: getTraitId('sports', 'Speed'),
    current_value: rating,
  });
  return id;
}

function realHomeTeam(w, { cityId = 1, roster = [] } = {}) {
  const team = { id: nextId++, name: 'Riverside Club', type: 'sports' };
  w.organizations.push(team);
  w.properties.push({
    id: nextId++, city_id: cityId, landmark_category: 'stadium-arena',
    operating_organization_id: team.id,
  });
  for (const entityId of roster) {
    w.entityOrganizationMemberships.push({ entity_id: entityId, organization_id: team.id, role: 'employee' });
  }
  return team;
}

test('teamRosterOf is null for a city with no real home team, and the real team roster otherwise', () => {
  const w = teamSportWorld();
  assert.equal(leagues.teamRosterOf(w, 1), null);

  const a = athlete(w);
  const b = athlete(w);
  realHomeTeam(w, { roster: [a, b] });
  assert.deepEqual(leagues.teamRosterOf(w, 1).sort(), [a, b].sort());
});

test('runLeagues forms a real teamSport league the moment a city fields a real home team, no chance draw, no danger needed', () => {
  const w = teamSportWorld();
  const a = athlete(w);
  const b = athlete(w);
  realHomeTeam(w, { roster: [a, b] });

  // Zero measured danger anywhere -- the combat path would never form
  // here, and this is exactly the point: the team-sport path does not
  // need it.
  leagues.runLeagues(w, { tick: w.tick });

  const teamLeagues = leagues.leaguesIn(w, 1, leagues.TEAM_SPORT_DISCIPLINE);
  assert.equal(teamLeagues.length, 1);
  assert.deepEqual(teamLeagues[0].roster.sort(), [a, b].sort());
});

test('runLeagues never forms a teamSport league for a city with no real home team, however long it runs', () => {
  const w = teamSportWorld();
  athlete(w); // a resident, but no real team anywhere

  for (let t = w.tick; t < w.tick + 2000; t += 1) leagues.runLeagues(w, { tick: t });
  assert.equal(leagues.leaguesIn(w, 1, leagues.TEAM_SPORT_DISCIPLINE).length, 0);
});

test('a combat league and a teamSport league can coexist in the same community, each gated on its own real condition', () => {
  const w = teamSportWorld();
  const a = athlete(w);
  const b = athlete(w);
  realHomeTeam(w, { roster: [a, b] });
  for (let i = 0; i < 3; i += 1) {
    w.crimeIncidents.push({ id: i + 1, community_id: 1, category: 'theft', tick: w.tick - 20 });
  }
  w.entityTraits.push(
    { id: 1, entity_id: a, trait_id: getTraitId('combat', 'Melee Skill'), current_value: 60 },
    { id: 2, entity_id: b, trait_id: getTraitId('combat', 'Melee Skill'), current_value: 40 },
  );

  for (let t = w.tick; t < w.tick + 2000; t += 1) leagues.runLeagues(w, { tick: t });

  assert.equal(leagues.leaguesIn(w, 1, leagues.TEAM_SPORT_DISCIPLINE).length, 1);
  assert.equal(leagues.leaguesIn(w, 1, leagues.LEAGUE_DISCIPLINE).length, 1);
});

test('a real teamSport match plays through resolveContest on the teamSport discipline, and records a real match -- never a combat bout', () => {
  const w = teamSportWorld();
  const a = athlete(w);
  const b = athlete(w);
  realHomeTeam(w, { roster: [a, b] });
  leagues.runLeagues(w, { tick: w.tick });
  const league = leagues.leaguesIn(w, 1, leagues.TEAM_SPORT_DISCIPLINE)[0];

  for (let t = w.tick + 1; t < w.tick + 1 + leagues.LEAGUE_MATCH_INTERVAL * 2; t += 1) {
    leagues.runLeagues(w, { tick: t });
  }

  assert.ok(w.leagueMatches.length > 0, 'no real teamSport match was ever played');
  const row = w.leagueMatches.find((m) => m.leagueId === league.id);
  assert.equal(row.discipline, leagues.TEAM_SPORT_DISCIPLINE);
  assert.equal(row.loserOutcomes, null, 'a team sport match invented a combat loser outcome');
  const memory = w.memories.find((m) => m.entity_id === row.winnerId);
  assert.ok(memory.description.includes('match'), 'a team sport win was recorded as a combat bout');
  assert.ok(!memory.description.includes('combat bout'));
});

test('careerRecordOf sums real wins and losses across every real season and league this entity has ever played in', () => {
  const w = teamSportWorld();
  const a = athlete(w);
  const b = athlete(w);
  realHomeTeam(w, { roster: [a, b] });

  assert.deepEqual(leagues.careerRecordOf(w, a), {
    entityId: a, played: 0, wins: 0, losses: 0, seasonsPlayed: 0,
  });

  leagues.runLeagues(w, { tick: w.tick });
  const league = leagues.leaguesIn(w, 1, leagues.TEAM_SPORT_DISCIPLINE)[0];
  for (let t = w.tick + 1; t < w.tick + 1 + leagues.LEAGUE_MATCH_INTERVAL * 4; t += 1) {
    leagues.runLeagues(w, { tick: t });
  }

  const career = leagues.careerRecordOf(w, a);
  assert.equal(career.played, career.wins + career.losses);
  assert.ok(career.played > 0, 'no real match was ever credited to a real career record');
  assert.equal(career.seasonsPlayed, new Set(
    w.leagueMatches.filter((m) => m.entrantIds.includes(a)).map((m) => `${m.leagueId}-${m.season}`),
  ).size);
  assert.equal(league.communityId, 1);
});
