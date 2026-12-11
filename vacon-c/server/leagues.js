// server/leagues.js
//
// By direct instruction, task #171: "this is where sports leagues
// will come from. It's from the fighting and the chaos." The one real
// gap CLAUDE.md's own foundation table names by name: "Competition/
// league system... Half true, and the half matters... *League
// structure is still false* -- no season, table, fixture list,
// standings or tournament exists anywhere in `server/`."
//
// ---------------------------------------------------------------------
// Reuse, not a second resolver
// ---------------------------------------------------------------------
// `contest.js` is the real, tested, deterministic resolver -- rate,
// draw, decide, verify. `competition.js` is the real occasion that
// already calls it for ordinary settlement games, and deliberately
// excludes `combat` ("it holds games, not fights" -- see that file's
// own header). This file is the deliberate combat counterpart that
// header names but does not build, and it does not duplicate
// `competition.js`'s own shape blindly: a league specifically grows
// out of real, already-measured community danger
// (`crime.dangerByCommunity`), the identical chance-scaled-by-real-
// danger pattern `recruitment.js` already established for "once chaos
// starts to erupt" ("leagues... from the fighting and the chaos" is
// the same real shape one event type over) -- reusing
// `recruitment.BASE_RECRUITMENT_RISK` verbatim rather than a second
// constant at the same value under a new name, and never an
// unconditional background process running in every community
// regardless of how chaotic it actually is.
//
// ---------------------------------------------------------------------
// A real season, table, fixture list and tournament -- the actual gap
// ---------------------------------------------------------------------
// `runLeagues` founds a real league once a community's real danger
// score crosses that chaos-driven rate. Its real roster is every real
// resident `contest.rateEntity` can actually give a real combat number
// to (that function's own refusal is the one real eligibility filter
// -- never a second, invented one), capped at `meetings.
// MAXIMUM_ATTENDANCE`, the real "crowd, not a leadership" bound this
// engine already uses elsewhere, reused rather than invented fresh for
// a second kind of gathering. A season is a real round-robin fixture
// list over that roster, generated once and shuffled by a real seeded
// draw (§88); one fixture resolves every `competition.GAME_INTERVAL`
// ticks -- the identical real cadence that file already established
// for "how often a settlement visibly has a social life," reused
// rather than a second number for the identical question. `standingsFor`
// is the real table, computed from the real match log every time
// (standing rule 3 -- never a second, stored win/loss counter). When
// every real fixture in a season is played, the league crowns the
// real highest-win member and a new real season begins with a freshly
// drawn roster -- a real tournament structure, not a flat "games
// happen forever" loop.
//
// ---------------------------------------------------------------------
// Task #222: the non-combat counterpart this file's own header already
// implied -- a REAL team, not a chaos-drawn crowd
// ---------------------------------------------------------------------
// Combat leagues draw their roster from "everybody who can be rated" --
// honest for a brawl, since anybody can throw a punch once chaos gives
// them a reason to. A real sports league's roster is narrower than that
// and already exists: `sportsFandom.homeTeamOf` is the real `sports`-
// type organization operating a real `stadium-arena` landmark in a
// city, and `membership.membersOf` is its real roster -- the actual
// employed athletes (`occupations.athlete`), not every adult in town.
// Reusing both directly is what makes this a second real discipline on
// the same season/table/fixture machinery rather than a second file.
//
// **The formation trigger is the opposite of combat's, on purpose.**
// A combat league "comes from the fighting and the chaos" -- a team
// sports league comes from ordinary civic life: `homeTeamOf` already
// requires the real `stadium-arena` + `sports`-org + roster chain task
// #147 built, so the team's own real existence IS the gate. No second
// chance-scaled-by-danger draw, because there is no real reason a
// rebuilt town's baseball team should need chaos to field a season.
//
// `league.discipline` generalises what was a module-wide constant into
// a per-league field -- `LEAGUE_DISCIPLINE` (='combat') is unchanged
// and still the one every pre-existing caller and test reads, so every
// combat league this file already formed is unaffected byte-for-byte.
//
// **Athlete career depth, the task's own second half, needed no new
// storage.** `careerRecordOf` sums the real match log
// (`worldState.leagueMatches`) across every season and every league an
// entity has ever played in -- standing rule 3 again, a real lifetime
// record computed from what already exists rather than a second,
// stored running tally that could drift from it.

'use strict';

const contest = require('./contest.js');
const competition = require('./competition.js');
const crime = require('./crime.js');
const recruitment = require('./recruitment.js');
const meetings = require('./meetings.js');
const membership = require('./membership.js');
const sportsFandom = require('./sportsFandom.js');
const behavior = require('./behavior.js');
const worldStore = require('./worldStore.js');
const { seededDraw } = require('./seeded.js');

const LEAGUE_DISCIPLINE = 'combat';
const TEAM_SPORT_DISCIPLINE = 'teamSport';

// The identical real chaos-driven rate `recruitment.js` already
// established for "once chaos starts to erupt" -- reused verbatim.
const LEAGUE_FORMATION_RISK = recruitment.BASE_RECRUITMENT_RISK;

// `meetings.js`'s own real "crowd, not a leadership" bound, reused
// rather than invented fresh for a second kind of gathering.
const LEAGUE_ROSTER_CAP = meetings.MAXIMUM_ATTENDANCE;

// The hard floor `contest.resolveContest` itself enforces (at least
// two participants) -- not a second, invented minimum.
const MIN_ROSTER = 2;

// `competition.js`'s own real cadence -- "how often a settlement
// visibly has a social life" is the identical question for a league
// match day, so this is that constant, not a second one.
const LEAGUE_MATCH_INTERVAL = competition.GAME_INTERVAL;

const RELATIONSHIP_CEILING = 100;

let nextLeagueId = 1;

function reseedIds(worldState) {
  nextLeagueId = (worldState.leagues || []).reduce((max, l) => Math.max(max, l.id), 0) + 1;
  return { nextLeagueId };
}

function leaguesIn(worldState, communityId, discipline = null) {
  return (worldState.leagues || []).filter(
    (l) => l.communityId === communityId && (discipline === null || l.discipline === discipline),
  );
}

// The real roster of a real team-sport league: the actual employed
// athletes of the city's own real home team, never a community-wide
// draw. `null` for a city with no real home team at all -- the same
// honest absence `sportsFandom.homeTeamOf` itself already reports,
// never an empty roster a caller could mistake for "a team with
// nobody on it."
function teamRosterOf(worldState, cityId) {
  const team = sportsFandom.homeTeamOf(worldState, cityId);
  if (!team) return null;
  // The same real `rateEntity`-refusal filter `ratedResidents` already
  // applies to the combat roster -- a real team member who happens to
  // carry none of `teamSport`'s own traits is excluded rather than
  // crashing the fixture this league will eventually resolve.
  return membership.membersOf(worldState, team.id)
    .filter((n) => n.status !== 'imprisoned')
    .filter((n) => {
      try {
        contest.rateEntity(worldState, n.id, TEAM_SPORT_DISCIPLINE);
        return true;
      } catch {
        return false;
      }
    })
    .map((n) => n.id);
}

// Which real roster a league of this discipline draws on -- the one
// real branch point every other function below reads through rather
// than re-deciding.
function rosterFor(worldState, league) {
  if (league.discipline === TEAM_SPORT_DISCIPLINE) {
    return teamRosterOf(worldState, league.cityId) ?? [];
  }
  return ratedResidents(worldState, league.communityId);
}

// Every real resident `contest.rateEntity` can actually give a real
// combat number to. `rateEntity` throws for someone who carries none
// of the discipline's traits -- "an unrated entity cannot be given a
// number, it has to be refused," that function's own words -- so this
// is the one real filter, not a second invented eligibility rule.
function ratedResidents(worldState, communityId) {
  return (worldState.npcs || [])
    .filter((n) => n.communityId === communityId && n.status !== 'imprisoned')
    .filter((n) => {
      try {
        contest.rateEntity(worldState, n.id, LEAGUE_DISCIPLINE);
        return true;
      } catch {
        return false;
      }
    })
    .map((n) => n.id);
}

// Fisher-Yates, seeded on position within the shuffle rather than on
// anybody's identity -- the same positional-seeding discipline (§88)
// this engine holds everywhere else, so the same world always
// schedules the same season and draws the same roster.
function seededShuffle(items, seed) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(seededDraw([seed, 'shuffle', i]) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// A real round-robin: every unique pair of a real roster, once.
function roundRobinFixtures(roster) {
  const pairs = [];
  for (let i = 0; i < roster.length; i += 1) {
    for (let j = i + 1; j < roster.length; j += 1) {
      pairs.push([roster[i], roster[j]]);
    }
  }
  return pairs;
}

// Starts a real new season in place: a freshly drawn roster (anyone
// real and rated, not only last season's survivors -- chaos keeps
// sweeping new people in) and a real round-robin fixture list over it.
function startSeason(worldState, league, tick) {
  const seed = `${worldState.seed ?? 'world'}-league-${league.id}-season-${league.season + 1}`;
  const roster = seededShuffle(rosterFor(worldState, league), seed)
    .slice(0, LEAGUE_ROSTER_CAP);
  league.season += 1;
  league.roster = roster;
  league.fixtures = seededShuffle(roundRobinFixtures(roster), seed);
  league.nextFixtureIndex = 0;
  league.seasonStartTick = tick;
  return league;
}

// Whether this league plays on this tick -- the same real per-id
// offset `competition.isGameDay` already uses to keep every league
// from playing on the same morning, seeded on the league rather than
// the community so two leagues in the same place still stagger.
function isLeagueMatchDay(league, tick, seed) {
  const offset = Math.floor(
    seededDraw([seed, 'league-calendar', league.id]) * LEAGUE_MATCH_INTERVAL,
  );
  return tick > 0 && ((tick + offset) % LEAGUE_MATCH_INTERVAL === 0);
}

// The real table -- computed from the real match log every time,
// never a second, stored win/loss counter (standing rule 3). Scoped
// to the league's CURRENT season; a past season's table is read the
// identical way by filtering the same log on an older `season` number.
function standingsFor(worldState, leagueId, options = {}) {
  const league = (worldState.leagues || []).find((l) => l.id === leagueId);
  if (!league) return null;
  const { season = league.season } = options;
  const table = new Map(league.roster.map((id) => [id, {
    entityId: id, played: 0, wins: 0, losses: 0,
  }]));
  for (const row of worldState.leagueMatches || []) {
    if (row.leagueId !== leagueId || row.season !== season) continue;
    for (const id of row.entrantIds) {
      const entry = table.get(id);
      if (!entry) continue;
      entry.played += 1;
      if (id === row.winnerId) entry.wins += 1; else entry.losses += 1;
    }
  }
  return [...table.values()].sort((a, b) => b.wins - a.wins || a.losses - b.losses);
}

function boundedGain(current, gain) {
  const now = Number(current) || 0;
  return Math.max(0, Math.min(gain, RELATIONSHIP_CEILING - now));
}

// The same real write-back shape `competition.recordResult` already
// holds for an ordinary game -- habit, rivalry, respect, a memory each
// -- plus the one real thing combat has that a game of darts does not:
// `resolveContest`'s own real loser-outcome tier (defeated/fled/
// submitted), folded into the memory rather than a flat "lost".
function recordMatch(worldState, league, result, tick) {
  const entrants = result.ratings.map((r) => r.entityId);

  for (const entityId of entrants) {
    behavior.reinforceHabit(worldState, entityId, competition.COMPETE_HABIT, {
      amount: competition.COMPETE_REINFORCEMENT,
    });
  }

  for (let i = 0; i < entrants.length; i += 1) {
    for (let j = i + 1; j < entrants.length; j += 1) {
      const existing = worldStore.findRelationship(worldState, entrants[i], entrants[j]);
      worldStore.adjustRelationship(worldState, entrants[i], entrants[j], 'neighbor', {
        competition: boundedGain(existing?.competition, competition.RIVALRY_GAIN),
      });
    }
  }
  for (const entityId of entrants) {
    if (entityId === result.winnerId) continue;
    const existing = worldStore.findRelationship(worldState, entityId, result.winnerId);
    worldStore.adjustRelationship(worldState, entityId, result.winnerId, 'neighbor', {
      respect: boundedGain(existing?.respect, competition.RESPECT_FOR_WINNER),
    });
  }

  // `result.loserOutcomes` is real only for `combat` (`contest.js`'s
  // own declared absence otherwise) -- a team-sport match is just
  // "lost," the honest word for a game nobody flees or submits in.
  const matchNoun = league.discipline === TEAM_SPORT_DISCIPLINE ? 'league match' : 'league combat bout';
  for (const entityId of entrants) {
    const won = entityId === result.winnerId;
    const outcome = won ? null : result.loserOutcomes?.[entityId];
    worldStore.addMemory(worldState, {
      entityId,
      memoryType: 'experience',
      category: 'social',
      description: won
        ? `won a ${matchNoun}`
        : `was ${outcome ?? 'defeated'} in a ${matchNoun}`,
      importance: result.upset ? 55 : 35,
      emotionLevel: won ? 60 : -40,
      relatedEntityIds: entrants.filter((id) => id !== entityId),
      tick,
    });
  }

  const row = {
    ...result, leagueId: league.id, communityId: league.communityId,
    entrantIds: entrants, season: league.season, tick,
  };
  (worldState.leagueMatches || (worldState.leagueMatches = [])).push(row);
  return row;
}

// One real pass: form a league wherever real chaos has just crossed
// the real rate, then play one real fixture in every league whose
// real match day this is, crowning and re-drawing a season that just
// ran out of fixtures.
function runLeagues(worldState, options = {}) {
  const { tick = worldState.tick ?? 0, seed = worldState.seed ?? 'world' } = options;
  const danger = crime.dangerByCommunity(worldState, { tick });
  const events = [];

  function foundLeague(community, discipline, roster) {
    const league = {
      id: nextLeagueId, communityId: community.id, cityId: community.city_id ?? null,
      discipline, formedTick: tick, season: 0, roster: [], fixtures: [], nextFixtureIndex: 0,
      seasonStartTick: tick, champions: [],
    };
    nextLeagueId += 1;
    startSeason(worldState, league, tick);
    (worldState.leagues || (worldState.leagues = [])).push(league);
    return league;
  }

  for (const community of worldState.communities || []) {
    if (leaguesIn(worldState, community.id, LEAGUE_DISCIPLINE).length === 0) {
      const dangerScore = danger.get(community.id);
      const chance = dangerScore ? LEAGUE_FORMATION_RISK * dangerScore : 0;
      const draw = chance > 0 ? seededDraw([community.id, tick, 'league-formation']) : 1;
      const roster = chance > 0 && draw < chance ? ratedResidents(worldState, community.id) : [];
      if (roster.length >= MIN_ROSTER) {
        const league = foundLeague(community, LEAGUE_DISCIPLINE, roster);
        worldStore.addHistoricalRecord(worldState, {
          event_type: 'league_formed',
          description: `a real combat league forms${community.name ? ` in ${community.name}` : ''} `
            + 'out of the real chaos there',
          when_tick: tick,
          participants: league.roster,
          where_location_id: null,
        });
      }
    }

    // Task #222: the non-combat counterpart, gated on the opposite real
    // fact -- not chaos, but a real, already-fielded home team. No
    // chance draw: the team's own real existence (task #147's
    // stadium-arena + sports-org + roster chain) already IS the gate,
    // so forming its league the moment it is real is not a second,
    // invented probability layered on top of one that already happened.
    if (leaguesIn(worldState, community.id, TEAM_SPORT_DISCIPLINE).length === 0) {
      const teamRoster = teamRosterOf(worldState, community.city_id ?? null);
      if (teamRoster && teamRoster.length >= MIN_ROSTER) {
        const league = foundLeague(community, TEAM_SPORT_DISCIPLINE, teamRoster);
        worldStore.addHistoricalRecord(worldState, {
          event_type: 'league_formed',
          description: `a real team sports league forms${community.name ? ` in ${community.name}` : ''} `
            + 'around the real home team already fielded there',
          when_tick: tick,
          participants: league.roster,
          where_location_id: null,
        });
      }
    }
  }

  for (const league of worldState.leagues || []) {
    if (!isLeagueMatchDay(league, tick, seed)) continue;

    if (league.nextFixtureIndex >= league.fixtures.length) {
      if (league.fixtures.length > 0) {
        const standings = standingsFor(worldState, league.id);
        const champion = standings?.[0] ?? null;
        if (champion) {
          league.champions.push({
            season: league.season, entityId: champion.entityId, wins: champion.wins,
          });
          worldStore.addHistoricalRecord(worldState, {
            event_type: 'league_season_crowned',
            description: `entity ${champion.entityId} takes the league ${league.id} `
              + `season ${league.season} title with ${champion.wins} real wins`,
            when_tick: tick,
            participants: [champion.entityId],
            where_location_id: null,
          });
          events.push({
            type: 'league_season_crowned',
            severity: 'low',
            note: `league ${league.id} crowns entity ${champion.entityId} for season ${league.season}`,
            tick,
            affected_entity_ids: [champion.entityId],
            global_effects: { leagueId: league.id, season: league.season, wins: champion.wins },
          });
        }
      }
      // Paused rather than restarted if this league's own real roster
      // source (real fighters for a combat league, the real home
      // team's own roster for a team-sport one) cannot currently field
      // two -- tried again on the next real match day, never a season
      // number that climbs on nothing played.
      if (rosterFor(worldState, league).length < MIN_ROSTER) continue;
      startSeason(worldState, league, tick);
      if (league.fixtures.length === 0) continue;
    }

    const [a, b] = league.fixtures[league.nextFixtureIndex];
    league.nextFixtureIndex += 1;

    // A roster member can die or go to prison between seasons -- a
    // fixture missing a real living, free participant is skipped
    // rather than thrown.
    const alive = new Set(
      (worldState.npcs || []).filter((n) => n.status !== 'imprisoned').map((n) => n.id),
    );
    if (!alive.has(a) || !alive.has(b)) continue;

    const result = contest.resolveContest(worldState, {
      participantIds: [a, b],
      discipline: league.discipline,
      contestId: `league-${league.id}-s${league.season}-${league.nextFixtureIndex}`,
      tick,
    });
    const row = recordMatch(worldState, league, result, tick);

    const matchLabel = league.discipline === TEAM_SPORT_DISCIPLINE ? 'team sports match' : 'combat bout';
    events.push({
      type: result.upset ? 'league_match_upset' : 'league_match_held',
      severity: 'low',
      note: `league ${league.id}: entity ${result.winnerId} won a real ${matchLabel}`,
      tick,
      affected_entity_ids: [a, b],
      global_effects: {
        leagueId: league.id, communityId: league.communityId,
        winnerId: result.winnerId, contestId: row.contestId,
      },
    });
  }

  return events;
}

// Task #222's own second half, "athlete career depth" -- a real
// lifetime record, never a second stored counter (standing rule 3
// again): every row in `worldState.leagueMatches` this entity ever
// appeared in, across every season and every league, win or loss.
// `bySeason` keeps the one further fact a career record genuinely
// needs that a single season's table does not -- how many separate
// seasons this entity actually played in, real longevity rather than
// a flat total that cannot tell a ten-year veteran from somebody who
// played one long season.
function careerRecordOf(worldState, entityId) {
  const rows = (worldState.leagueMatches || [])
    .filter((row) => row.entrantIds.includes(entityId));
  const seasons = new Set();
  let wins = 0;
  let losses = 0;
  for (const row of rows) {
    seasons.add(`${row.leagueId}-${row.season}`);
    if (row.winnerId === entityId) wins += 1; else losses += 1;
  }
  return {
    entityId, played: rows.length, wins, losses, seasonsPlayed: seasons.size,
  };
}

module.exports = {
  LEAGUE_DISCIPLINE,
  TEAM_SPORT_DISCIPLINE,
  LEAGUE_FORMATION_RISK,
  LEAGUE_ROSTER_CAP,
  LEAGUE_MATCH_INTERVAL,
  MIN_ROSTER,
  reseedIds,
  leaguesIn,
  ratedResidents,
  teamRosterOf,
  rosterFor,
  standingsFor,
  careerRecordOf,
  runLeagues,
};
