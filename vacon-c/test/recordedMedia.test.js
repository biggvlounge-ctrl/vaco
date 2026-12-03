// server/recordedMedia.js -- task #146: pre-collapse recorded-media
// items (books/tapes/vinyl/recording equipment) + thrift stores/
// Goodwill as a real retail category. See that file's own header.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const recordedMedia = require('../server/recordedMedia.js');
const economy = require('../server/economy.js');
const territory = require('../server/territory.js');
const items = require('../server/items.js');
const crime = require('../server/crime.js');
const landmarks = require('../server/landmarks.js');
const discovery = require('../server/discovery.js');

function world({ tick = 100 } = {}) {
  const worldState = {
    tick,
    npcs: [],
    communities: [],
    cities: [],
    resources: [],
    marketListings: [],
    employmentRecords: [],
    entityOrganizationMemberships: [],
  };
  territory.reseedIds(worldState);
  economy.reseedIds(worldState);
  return worldState;
}

let nextId = 1;
function youth(worldState, ageYears, overrides = {}) {
  const npc = {
    id: nextId++, status: 'active', communityId: null, home_property_id: null,
    createdTick: worldState.tick - ageYears * 365, schoolEnrolled: false,
    enrolledUniversityId: null, ...overrides,
  };
  worldState.npcs.push(npc);
  return npc;
}

// -- the catalogue --------------------------------------------------

test('every recorded-media item is a real §26 category, origin remnant, and priced', () => {
  for (const definition of recordedMedia.ITEM_DEFINITIONS) {
    assert.ok(
      items.TRADE_CATEGORIES.includes(definition.category),
      `${definition.category} is not one of §26's categories`,
    );
    assert.equal(definition.category, recordedMedia.ENTERTAINMENT_CATEGORY);
    assert.equal(definition.origin, 'remnant', `${definition.name} should not be producible`);
    assert.ok(Number.isFinite(definition.baseValue) && definition.baseValue > 0, definition.name);
  }
});

test('registering the items twice leaves the world unchanged', () => {
  const w = {};
  assert.equal(recordedMedia.registerItems(w), recordedMedia.ITEM_DEFINITIONS.length);
  assert.equal(recordedMedia.registerItems(w), 0);
  assert.equal(w.barterItems.length, recordedMedia.ITEM_DEFINITIONS.length);
  assert.ok(items.findItem(w, 'Vinyl Record'), 'the item is not findable after registering');
});

// -- the fixed market -------------------------------------------------

test('generateEntertainmentListings creates one real market listing per item per city, idempotently', () => {
  const w = world();
  const city = territory.generateCity(w, { name: 'Darktown' });
  const first = recordedMedia.generateEntertainmentListings(w, city.id, { supply: 40 });
  assert.equal(first.length, recordedMedia.ITEM_DEFINITIONS.length);
  for (const listing of first) {
    assert.equal(listing.city_id, city.id);
    assert.equal(listing.supply, 40);
    assert.equal(listing.resource_type, null, 'a finished good with no tracked raw input');
  }
  assert.equal(
    first.find((l) => l.product_name === 'Vinyl Record').price,
    recordedMedia.ITEM_DEFINITIONS.find((d) => d.name === 'Vinyl Record').baseValue,
  );

  const second = recordedMedia.generateEntertainmentListings(w, city.id, { supply: 999 });
  for (let i = 0; i < first.length; i += 1) assert.equal(second[i].id, first[i].id);
  assert.equal(
    w.marketListings.filter((l) => recordedMedia.ITEM_NAMES.has(l.product_name)).length,
    recordedMedia.ITEM_DEFINITIONS.length,
    'a second call must not double up the world\'s listings',
  );
});

test('supplyFor draws a separate starting figure per item, not one shared number', () => {
  const w = world();
  const city = territory.generateCity(w, { name: 'Rivertown' });
  const created = recordedMedia.generateEntertainmentListings(w, city.id, {
    supplyFor: (definition) => recordedMedia.ITEM_DEFINITIONS.indexOf(definition) + 10,
  });
  const supplies = new Set(created.map((l) => l.supply));
  assert.equal(supplies.size, recordedMedia.ITEM_DEFINITIONS.length);
});

test('supply starts balanced against demand -- scarcity is something that develops, not the ground state', () => {
  const w = world();
  const city = territory.generateCity(w, { name: 'Balancetown' });
  const [listing] = recordedMedia.generateEntertainmentListings(w, city.id, { supply: 50 });
  assert.equal(listing.demand, 50);
});

// -- idle-time-driven demand -------------------------------------------

test('idlePopulationOf counts only real idle youth actually resident in this city', () => {
  const w = world();
  w.entityOrganizationMemberships = [];
  const cityA = territory.generateCity(w, { name: 'A' });
  const cityB = territory.generateCity(w, { name: 'B' });
  const communityA = territory.generateCommunity(w, { cityId: cityA.id });
  const communityB = territory.generateCommunity(w, { cityId: cityB.id });

  const idleInA1 = youth(w, 19, { communityId: communityA.id });
  const idleInA2 = youth(w, 22, { communityId: communityA.id });
  // Enrolled -> not idle.
  youth(w, 17, { communityId: communityA.id, schoolEnrolled: true });
  // Resident of the OTHER city -> must not count toward A.
  youth(w, 20, { communityId: communityB.id });
  assert.ok(crime.isIdleYouth(w, idleInA1) && crime.isIdleYouth(w, idleInA2));

  assert.equal(recordedMedia.idlePopulationOf(w, cityA.id), 2);
  assert.equal(recordedMedia.idlePopulationOf(w, cityB.id), 1);
});

test('refreshEntertainmentDemand drifts demand toward a real idle-population target, slowly', () => {
  const w = world();
  w.entityOrganizationMemberships = [];
  const city = territory.generateCity(w, { name: 'Idletown' });
  const community = territory.generateCommunity(w, { cityId: city.id });
  for (let i = 0; i < 20; i += 1) youth(w, 19 + i % 10, { communityId: community.id });

  const [listing] = recordedMedia.generateEntertainmentListings(w, city.id, { supply: 30 });
  const target = 20 * recordedMedia.ENTERTAINMENT_DEMAND_PER_IDLE_PERSON;

  const moved = recordedMedia.refreshEntertainmentDemand(w, { tick: w.tick });
  assert.ok(moved.includes(listing));
  assert.notEqual(listing.demand, 30, 'demand never moved toward the real idle target');
  assert.ok(listing.demand < target, 'one tick must not jump straight to the target (standing rule 7)');

  // Converges over many ticks rather than overshooting.
  for (let t = 0; t < 400; t += 1) recordedMedia.refreshEntertainmentDemand(w, { tick: w.tick });
  assert.ok(Math.abs(listing.demand - target) < 1, 'demand should settle near the real idle target');
});

test('refreshEntertainmentDemand never touches an unrelated listing, or one with no city', () => {
  const w = world();
  const city = territory.generateCity(w, { name: 'Food Town' });
  const unrelated = economy.generateMarketListing(w, {
    cityId: city.id, productName: 'Canned Beans', price: 4, supply: 50, demand: 50,
  });
  const orphan = economy.generateMarketListing(w, {
    cityId: null, productName: 'Vinyl Record', price: 15, supply: 10, demand: 1,
  });
  const moved = recordedMedia.refreshEntertainmentDemand(w, { tick: w.tick });
  assert.equal(moved.includes(unrelated), false);
  assert.equal(moved.includes(orphan), false, 'a listing with no city cannot be spoken to');
  assert.equal(unrelated.demand, 50);
  assert.equal(orphan.demand, 1);
});

test('with no real idle population, demand drifts down toward zero rather than staying scarce forever', () => {
  const w = world();
  const city = territory.generateCity(w, { name: 'Busytown' });
  territory.generateCommunity(w, { cityId: city.id });
  const [listing] = recordedMedia.generateEntertainmentListings(w, city.id, { supply: 40 });
  for (let t = 0; t < 400; t += 1) recordedMedia.refreshEntertainmentDemand(w, { tick: w.tick });
  assert.ok(listing.demand < 1, 'nobody idle means nobody chasing entertainment goods');
});

// -- the end-to-end claim: reused price resolution, not an invented bump --

test('a real idle population makes a recorded-media item genuinely more valuable, through the existing, unmodified economy.resolveMarketPrice', () => {
  const w = world();
  w.entityOrganizationMemberships = [];

  const idleCity = territory.generateCity(w, { name: 'Idle City' });
  const idleCommunity = territory.generateCommunity(w, { cityId: idleCity.id });
  for (let i = 0; i < 40; i += 1) youth(w, 19 + i % 10, { communityId: idleCommunity.id });
  const [idleListing] = recordedMedia.generateEntertainmentListings(w, idleCity.id, { supply: 30 });

  const busyCity = territory.generateCity(w, { name: 'Busy City' });
  territory.generateCommunity(w, { cityId: busyCity.id });
  const [busyListing] = recordedMedia.generateEntertainmentListings(w, busyCity.id, { supply: 30 });

  const startingPrice = idleListing.price;
  assert.equal(startingPrice, busyListing.price);

  // The real tick-pipeline shape: demand tracks idle time, THEN the
  // real, unmodified economy.resolveMarketPrice resolves price from
  // whatever demand now is -- exactly what tick.js's Economy phase
  // already does for every listing, this one included.
  for (let t = 0; t < 30; t += 1) {
    recordedMedia.refreshEntertainmentDemand(w, { tick: w.tick });
    economy.resolveMarketPrice(idleListing, w.tick);
    economy.resolveMarketPrice(busyListing, w.tick);
  }

  assert.ok(
    idleListing.price > busyListing.price,
    'idle time should make entertainment goods dearer through the real, existing price resolver',
  );
  assert.ok(idleListing.price > startingPrice, 'the idle city\'s price should have actually risen');
});

// -- thrift store, the retail half of task #146 --------------------------

test('thrift-store is a real retail category, not hero-tier, with its own real merchandise mix', () => {
  assert.ok(landmarks.RETAIL_CATEGORIES.includes('thrift-store'));
  const pool = discovery.poolFor('thrift-store');
  assert.deepEqual(pool.itemCategories, ['clothing', recordedMedia.ENTERTAINMENT_CATEGORY]);
  assert.equal(pool.books, 'all');
});
