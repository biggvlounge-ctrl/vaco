// server/redZone.js -- task #228, "comprehensive Red-Zone community/
// organization rating with geographic drill-down." See that file's
// own header for why this reuses `authority.js`'s already-measured
// governed/contested/lawless regime rather than inventing a second,
// competing threshold, and why the organization rating is the worst
// zone among the real communities an organization actually holds
// ground in rather than a second danger formula.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const redZone = require('../server/redZone.js');
const engine = require('../server/engine.js');
const policing = require('../server/policing.js');

// The same trust/reach substrate `test/authority.test.js`'s own "a
// state can rule, half-rule, or not reach at all" test already proved
// lands on each of the three real regimes (confirmed directly here
// without that test's own `approval` term, which only ever SCALES the
// writ -- standing rule 12's "an average government changes nothing"
// -- and is left out so several communities can share one world
// without a single global approval value fighting itself).
const GOVERNED = { trust: 90, safetyCapacity: 100, safetyCondition: 100 };
const CONTESTED = { trust: 50, safetyCapacity: 10, safetyCondition: 80 };
const LAWLESS = { trust: 10, safetyCapacity: 1, safetyCondition: 10 };

let nextCommunityId = 900;
let nextFactionId = 9000;

// Builds one community's own worth of regime substrate onto a shared
// world object -- the same fields `authority.test.js#stateWorld`
// assembles, extended with `entityOrganizationMemberships` (gang
// presence) and a faction's own territory block (territorial grip),
// since this module reads those two in addition to the regime.
function addCommunity(w, {
  cityId, bands = null, residents = 0, gangMemberIds = [], blockStatus = null, factionTraitValue = 80,
} = {}) {
  const communityId = nextCommunityId;
  nextCommunityId += 1;
  w.communities.push({ id: communityId, city_id: cityId });

  for (let i = 0; i < residents; i += 1) {
    const npcId = w.npcs.length + 1000;
    w.npcs.push({ id: npcId, communityId });
  }

  if (bands) {
    for (const npc of w.npcs.filter((n) => n.communityId === communityId)) {
      w.beliefs.push({
        id: npc.id, entity_id: npc.id, belief_name: policing.TRUST_BELIEF,
        belief_type: policing.TRUST_BELIEF_TYPE, strength: bands.trust, tick: 0,
      });
    }
    if (bands.safetyCapacity !== null) {
      w.infrastructure.push({
        id: w.infrastructure.length + 1, city_id: cityId, type: 'public_safety',
        capacity: bands.safetyCapacity, condition: bands.safetyCondition, maintenance_level: 50, age: 0,
      });
    }
  }

  let faction = null;
  if (blockStatus !== null) {
    faction = engine.generateFaction({
      name: `Faction ${nextFactionId}`, type: 'gang', traitValueFor: () => factionTraitValue,
    });
    nextFactionId += 1;
    w.organizations.push(faction);
    w.territoryBlocks.push({
      id: w.territoryBlocks.length + 1, faction_id: faction.id, city_id: cityId,
      community_id: communityId, status: blockStatus,
    });
    w.entityTraits.push(...engine.WorldState.entityTraits.filter((r) => r.entity_id === faction.id));

    for (const memberId of gangMemberIds) {
      w.entityOrganizationMemberships.push({ entity_id: memberId, organization_id: faction.id });
    }
  }

  return { communityId, faction };
}

function world() {
  return {
    tick: 100,
    communities: [],
    cities: [],
    npcs: [],
    infrastructure: [],
    territoryBlocks: [],
    organizations: [],
    beliefs: [],
    governments: [],
    publicOpinion: [],
    memories: [],
    entityTraits: [],
    entityOrganizationMemberships: [],
    crimeIncidents: [],
  };
}

// ---------------------------------------------------------------------------
// worstZone -- the shared severity ordering
// ---------------------------------------------------------------------------

test('worstZone ranks red above yellow above green', () => {
  assert.equal(redZone.worstZone(['green', 'yellow', 'red']), 'red');
  assert.equal(redZone.worstZone(['green', 'yellow']), 'yellow');
  assert.equal(redZone.worstZone(['green']), 'green');
});

test('worstZone ignores unmeasured (null) zones rather than treating them as safe', () => {
  assert.equal(redZone.worstZone(['green', null, 'yellow']), 'yellow');
  assert.equal(redZone.worstZone([null, null]), null);
  assert.equal(redZone.worstZone([]), null);
});

// ---------------------------------------------------------------------------
// communityRedZoneOf
// ---------------------------------------------------------------------------

test('communityRedZoneOf is null for a community that does not exist', () => {
  assert.equal(redZone.communityRedZoneOf(world(), 999999), null);
});

test('communityRedZoneOf is null for a real community with no regime substrate at all', () => {
  const w = world();
  w.cities.push({ id: 1 });
  const { communityId } = addCommunity(w, { cityId: 1 });
  // Unmeasured, not green -- the fourteenth standing rule's "unknown is
  // not zero", the same claim authority.js's own test file makes.
  assert.equal(redZone.communityRedZoneOf(w, communityId), null);
});

test('a governed community reads a real green zone', () => {
  const w = world();
  w.cities.push({ id: 1 });
  const { communityId } = addCommunity(w, { cityId: 1, bands: GOVERNED, residents: 2 });
  const result = redZone.communityRedZoneOf(w, communityId);
  assert.equal(result.zone, 'green');
  assert.equal(result.regime, 'governed');
  assert.ok(result.writ > 0);
});

test('an ordinary, half-reaching community reads a real yellow zone', () => {
  const w = world();
  w.cities.push({ id: 1 });
  const { communityId } = addCommunity(w, { cityId: 1, bands: CONTESTED, residents: 2 });
  const result = redZone.communityRedZoneOf(w, communityId);
  assert.equal(result.zone, 'yellow');
  assert.equal(result.regime, 'contested');
});

test('a collapsed community reads a real red zone', () => {
  const w = world();
  w.cities.push({ id: 1 });
  const { communityId } = addCommunity(w, { cityId: 1, bands: LAWLESS, residents: 2 });
  const result = redZone.communityRedZoneOf(w, communityId);
  assert.equal(result.zone, 'red');
  assert.equal(result.regime, 'lawless');
});

test('gang presence is a real, non-null share when real gang members live here', () => {
  const w = world();
  w.cities.push({ id: 1 });
  const { communityId } = addCommunity(w, {
    cityId: 1, bands: CONTESTED, residents: 4, blockStatus: 'controlled', gangMemberIds: [1000, 1001],
  });
  const result = redZone.communityRedZoneOf(w, communityId);
  assert.equal(result.gangPresence, 0.5, '2 of 4 residents affiliated');
  assert.ok(result.territorialGrip > 0, 'a real faction holds a real block here');
});

test('gang presence reads a real zero (not null) once residents exist and none are affiliated', () => {
  const w = world();
  w.cities.push({ id: 1 });
  const { communityId } = addCommunity(w, { cityId: 1, bands: GOVERNED, residents: 2 });
  const result = redZone.communityRedZoneOf(w, communityId);
  assert.equal(result.gangPresence, 0, 'residents were measured and none are affiliated -- a real zero');
  assert.equal(result.territorialGrip, null, 'no faction holds any real block here');
});

// ---------------------------------------------------------------------------
// cityRedZoneOf -- the geographic drill-down
// ---------------------------------------------------------------------------

test('cityRedZoneOf is null for a city that does not exist', () => {
  assert.equal(redZone.cityRedZoneOf(world(), 999999), null);
});

test('cityRedZoneOf drills down into its real communities and their real territory blocks', () => {
  const w = world();
  w.cities.push({ id: 1 });
  const { communityId } = addCommunity(w, {
    cityId: 1, bands: CONTESTED, residents: 2, blockStatus: 'fortified',
  });
  const result = redZone.cityRedZoneOf(w, 1);
  assert.equal(result.cityId, 1);
  assert.equal(result.communities.length, 1);
  const community = result.communities[0];
  assert.equal(community.communityId, communityId);
  assert.equal(community.blocks.length, 1);
  assert.equal(community.blocks[0].status, 'fortified');
});

test("a city's own zone is the worst zone among its real communities, not an average", () => {
  const w = world();
  w.cities.push({ id: 1 });
  const { communityId: calmId } = addCommunity(w, { cityId: 1, bands: GOVERNED, residents: 2 });
  addCommunity(w, { cityId: 1, bands: LAWLESS, residents: 2 });
  const result = redZone.cityRedZoneOf(w, 1);
  assert.equal(result.zone, 'red', 'one collapsed neighbourhood makes the city read red, not an average');
  // The calm community's own real zone may itself be pulled down by
  // sharing this city's one real policing budget with its collapsed
  // neighbour (`infrastructure.serviceLevel` is city-wide, not
  // per-community) -- a real interaction, not a fixture artefact, so
  // this only asserts the worst-wins claim the test is actually for.
  assert.ok(result.communities.some((c) => c.communityId === calmId));
});

// ---------------------------------------------------------------------------
// organizationRedZoneOf
// ---------------------------------------------------------------------------

test('organizationRedZoneOf is null for an organization that does not exist', () => {
  assert.equal(redZone.organizationRedZoneOf(world(), 999999), null);
});

test('a real organization holding no territory reads an honest null zone, not a guessed default', () => {
  const w = world();
  w.organizations.push({ id: 1, name: 'Ordinary Business', type: 'business' });
  const result = redZone.organizationRedZoneOf(w, 1);
  assert.equal(result.zone, null);
  assert.equal(result.blocksHeld, 0);
  assert.ok(result.reason);
});

test("a faction's own red-zone reading is the worst zone among the real ground it holds", () => {
  const w = world();
  w.cities.push({ id: 1 });
  const { faction: calmFaction, communityId: calmId } = addCommunity(w, {
    cityId: 1, bands: GOVERNED, residents: 2, blockStatus: 'controlled',
  });
  // Give the same faction a SECOND real block, in a collapsed area.
  const { communityId: lawlessId } = addCommunity(w, { cityId: 1, bands: LAWLESS, residents: 2 });
  w.territoryBlocks.push({
    id: w.territoryBlocks.length + 1, faction_id: calmFaction.id, city_id: 1,
    community_id: lawlessId, status: 'fortified',
  });

  const result = redZone.organizationRedZoneOf(w, calmFaction.id);
  assert.equal(result.zone, 'red', 'the one lawless block it holds dominates the reading');
  assert.equal(result.blocksHeld, 2);
  assert.equal(result.fortifiedBlocks, 1);
  assert.equal(result.contestedBlocks, 0);
  assert.equal(result.communities.length, 2);
  assert.ok(result.communities.some((c) => c.communityId === calmId));
  assert.ok(result.communities.some((c) => c.communityId === lawlessId && c.zone === 'red'));
});
