// server/sportsFandom.js -- task #147: sports fandom / local-team
// cohesion mechanic. See that file's own header.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const sportsFandom = require('../server/sportsFandom.js');
const worldStore = require('../server/worldStore.js');
const worldgen = require('../server/worldgen.js');
const engine = require('../server/engine.js');
const economy = require('../server/economy.js');
const landmarks = require('../server/landmarks.js');

let nextId = 1;
function world({ tick = 100 } = {}) {
  return {
    tick,
    npcs: [],
    communities: [],
    cities: [],
    properties: [],
    organizations: [],
    relationships: [],
    contests: [],
    entityOrganizationMemberships: [],
  };
}

function resident(worldState, communityId, cityId = 1) {
  if (!worldState.communities.some((c) => c.id === communityId)) {
    worldState.communities.push({ id: communityId, city_id: cityId });
  }
  const npc = { id: nextId++, status: 'active', communityId, home_property_id: null };
  worldState.npcs.push(npc);
  return npc;
}

function stadiumAndTeam(worldState, { cityId, roster = [] }) {
  const team = { id: nextId++, name: 'Riverside Club', type: 'sports' };
  worldState.organizations.push(team);
  const stadium = {
    id: nextId++, city_id: cityId, landmark_category: 'stadium-arena',
    operating_organization_id: team.id,
  };
  worldState.properties.push(stadium);
  for (const npc of roster) {
    worldState.entityOrganizationMemberships.push({ entity_id: npc.id, organization_id: team.id, role: 'employee' });
  }
  return { team, stadium };
}

// -- homeTeamOf -----------------------------------------------------

test('homeTeamOf finds the real sports organization operating a real stadium-arena in this city', () => {
  const w = world();
  const { team } = stadiumAndTeam(w, { cityId: 1 });
  assert.equal(sportsFandom.homeTeamOf(w, 1), team);
});

test('homeTeamOf is null for a city with no real stadium, or a stadium run by something other than a real sports org', () => {
  const w = world();
  assert.equal(sportsFandom.homeTeamOf(w, 1), null);

  const business = { id: nextId++, name: 'Stadium Management', type: 'business' };
  w.organizations.push(business);
  w.properties.push({
    id: nextId++, city_id: 2, landmark_category: 'stadium-arena', operating_organization_id: business.id,
  });
  assert.equal(sportsFandom.homeTeamOf(w, 2), null, 'a venue operator is not a team');
});

// -- fandomCohesionOf -------------------------------------------------

test('fandomCohesionOf is 0 with no real home team', () => {
  const w = world();
  assert.equal(sportsFandom.fandomCohesionOf(w, 1), 0);
});

test('fandomCohesionOf is the mere-existence term with a real team and no recent wins', () => {
  const w = world();
  const player = resident(w, 10);
  stadiumAndTeam(w, { cityId: 1, roster: [player] });
  assert.equal(sportsFandom.fandomCohesionOf(w, 1, { tick: 100 }), sportsFandom.MERE_EXISTENCE_FANDOM);
});

test('fandomCohesionOf rises with a real recent win by a real roster member, and is capped', () => {
  const w = world();
  const player = resident(w, 10);
  const { } = stadiumAndTeam(w, { cityId: 1, roster: [player] });
  w.contests.push({ winnerId: player.id, tick: 95, discipline: 'teamSport' });
  const withWin = sportsFandom.fandomCohesionOf(w, 1, { tick: 100 });
  assert.equal(withWin, sportsFandom.MERE_EXISTENCE_FANDOM + sportsFandom.WIN_FANDOM_PER_WIN);

  for (let i = 0; i < 30; i += 1) w.contests.push({ winnerId: player.id, tick: 96, discipline: 'teamSport' });
  assert.equal(sportsFandom.fandomCohesionOf(w, 1, { tick: 100 }), sportsFandom.MAX_FANDOM_COHESION);
});

test('fandomCohesionOf ignores a win by a real non-roster player, and one outside the real lookback window', () => {
  const w = world();
  const player = resident(w, 10);
  const outsider = resident(w, 10);
  stadiumAndTeam(w, { cityId: 1, roster: [player] });
  w.contests.push({ winnerId: outsider.id, tick: 95, discipline: 'teamSport' });
  w.contests.push({ winnerId: player.id, tick: 100 - sportsFandom.FANDOM_WINDOW_TICKS - 1, discipline: 'teamSport' });
  assert.equal(sportsFandom.fandomCohesionOf(w, 1, { tick: 100 }), sportsFandom.MERE_EXISTENCE_FANDOM);
});

// -- celebrateWin ------------------------------------------------------

test('celebrateWin raises real trust only between EXISTING relationships of real residents of the host city', () => {
  const w = world();
  const a = resident(w, 10);
  const b = resident(w, 10);
  const outsider = resident(w, 20, 2); // resident of a different city
  const rel = worldStore.getOrCreateRelationship(w, a.id, b.id, 'neighbor');
  rel.trust = 40;
  const noRelPair = worldStore.getOrCreateRelationship(w, a.id, outsider.id, 'neighbor');
  noRelPair.trust = 40;

  const before = w.relationships.length;
  const moved = sportsFandom.celebrateWin(w, 1);
  assert.equal(w.relationships.length, before, 'no new relationship rows should ever be created');
  assert.equal(moved.length, 1);
  assert.equal(moved[0], rel);
  assert.equal(rel.trust, 40 + sportsFandom.FAN_TRUST_GAIN);
  assert.equal(noRelPair.trust, 40, 'an outsider\'s relationship must not move');
});

test('celebrateWin never pushes trust past the real ceiling', () => {
  const w = world();
  const a = resident(w, 10);
  const b = resident(w, 10);
  const rel = worldStore.getOrCreateRelationship(w, a.id, b.id, 'neighbor');
  rel.trust = 99;
  sportsFandom.celebrateWin(w, 1);
  assert.equal(rel.trust, 100);
});

// -- runSportsFandom ----------------------------------------------------

test('runSportsFandom celebrates a real new win exactly once, never again on a later tick', () => {
  const w = world();
  const a = resident(w, 10);
  const b = resident(w, 10);
  const player = resident(w, 10);
  w.cities.push({ id: 1 });
  worldStore.getOrCreateRelationship(w, a.id, b.id, 'neighbor').trust = 40;
  stadiumAndTeam(w, { cityId: 1, roster: [player] });
  const win = { winnerId: player.id, tick: 100, discipline: 'teamSport' };
  w.contests.push(win);

  const first = sportsFandom.runSportsFandom(w, { tick: 100 });
  assert.equal(first.length, 1);
  assert.equal(first[0].type, 'fandom_boost');
  assert.equal(worldStore.findRelationship(w, a.id, b.id).trust, 40 + sportsFandom.FAN_TRUST_GAIN);

  const second = sportsFandom.runSportsFandom(w, { tick: 101 });
  assert.equal(second.length, 0, 'the same real win must not be celebrated twice (standing rule 7)');
  assert.equal(worldStore.findRelationship(w, a.id, b.id).trust, 40 + sportsFandom.FAN_TRUST_GAIN);
});

test('runSportsFandom does nothing in a city with no real home team', () => {
  const w = world();
  w.cities.push({ id: 1 });
  w.contests.push({ winnerId: 999, tick: 100, discipline: 'teamSport' });
  assert.deepEqual(sportsFandom.runSportsFandom(w, { tick: 100 }), []);
});

// -- the real worldgen wiring: a real sports org, hired, at a real stadium --

test('a real stadium-arena landmark is operated by a real sports organization with a real hired athlete', () => {
  const occupations = require('../server/occupations.js');
  const summary = worldgen.generateWorld({
    communitiesPerCity: 2, populationPerCommunity: 20, landmarksPerCity: 42, seed: 'fandom-worldgen',
  });
  const stadiums = engine.WorldState.properties.filter((p) => p.landmark_category === 'stadium-arena');
  assert.ok(stadiums.length > 0, 'landmarksPerCity: 42 should draw every singleton category, stadium included');

  const team = engine.WorldState.organizations.find(
    (o) => stadiums.some((s) => s.operating_organization_id === o.id) && o.type === 'sports',
  );
  assert.ok(team, 'the stadium\'s operator should be a real sports organization, not a generic business');

  const athleteHire = engine.WorldState.employmentRecords.find(
    (r) => r.employer_organization_id === team.id && r.position === occupations.postFor('sports') && r.status === 'active',
  );
  assert.ok(athleteHire, 'the real defining post (athlete) should actually be hired, the same as CITY_INSTITUTIONS');
  assert.ok(summary.sportsTeams > 0);
});
