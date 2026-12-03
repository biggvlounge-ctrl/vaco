// server/recordedMedia.js
//
// Task #146: pre-collapse recorded-media items (books/tapes/vinyl/
// recording equipment) + thrift stores/Goodwill as a real retail
// category.
//
// Direct instruction, reinforced in a later message: "people also
// start to buy, sell, and will barter old music, old records, old
// tapes, old CDs. All that stuff becomes valuable now because people
// need entertainment again" and "books become valuable because
// people have more time on their hands." The real economic claim
// named in the instruction is "demand for entertainment/leisure goods
// is high and supply is fixed or shrinking" -- not an arbitrary value
// bump -- so this reuses `economy.js`'s own existing price-resolution
// shape (`generateMarketListing` + `resolveMarketPrice`, already run
// on every real market listing every tick by `tick.js`'s Economy
// phase) rather than inventing a second pricing formula.
//
// **Why a `market_listings` row, not a `resources` row.** The first
// draft of this file generated a `resources` row typed `luxury goods`
// -- and `test/barter.test.js`'s own "every resource a generated world
// creates is a §28 resource type" caught it immediately: `luxury
// goods` is a real §26 TRADE_CATEGORY (items.js), but it is not one of
// §28's thirteen RESOURCE_TYPES, and that test exists specifically
// because this project once had three disagreeing resource-type
// vocabularies and closed the gap to one canonical list. `economy.js`'s
// own header draws the real distinction this file should have reached
// for first: "market_listings — finished goods actually bought/sold,
// distinct from resources (raw inputs)." A used record or a paperback
// is a finished good someone trades, never a raw material a community
// consumes, so it belongs on `market_listings`, whose own
// `resource_type` column is explicitly nullable and carries no §28
// canon at all (it only optionally names a raw input, which these
// items genuinely have none of).
//
// **No "entertainment" category exists in §26's twenty trade
// categories either** -- checked directly in items.js. `luxury goods`
// is still the closest real fit for the physical item each of these
// is, in the inventory/barter sense (`items.SOURCED_ITEMS`'s own "Rare
// Musical Instrument"; `discovery.js`'s own `casino`/`mall` pools) --
// a generic category for a non-essential, high-value find. That is a
// separate concern from the market price this file resolves: a player
// can still find and carry one of these through `discovery.js`/
// `inventory.js` at its fixed `baseValue`, independent of what a given
// city's market happens to be paying for one right now.
//
// **Supply is fixed by construction, not by a new rule.** These items
// are `origin: 'remnant'` (items.js's own vocabulary: nothing alive
// can press a new vinyl record or build a new cassette deck with
// Tier 1-2 tools). Nothing in this file, or anywhere else in the
// engine, ever raises a market listing's `supply` once generated --
// the listing created here, with its own fixed starting supply, just
// IS the finite remnant stock the instruction describes.
//
// **Demand is driven by idle time, not by population.**
// `economy.refreshDemand`'s own generic mechanism (for `resources`,
// not `market_listings`) drifts demand toward
// `consumption_rate * residents` -- "more people want more". That is
// the wrong driver for a leisure good: a fully populated, fully
// employed city has no particular appetite for old records.
// `crime.isIdleYouth` is the one real idle-time population this
// engine already measures (task #166); `refreshEntertainmentDemand`
// below drifts a listing's demand toward a target scaled by how many
// of THOSE people its city actually has, at the identical drift rate
// (`economy.DEMAND_DRIFT_RATE`) the generic mechanism already uses,
// for the same reason it chose that rate -- a standing appetite, not a
// headcount re-read every tick (standing rule 7). The real price move
// itself needs no call from this file at all: `tick.js`'s Economy
// phase already calls `economy.resolveMarketPrice` on every listing in
// `worldState.marketListings`, this file's own included, every tick.
//
// Task #174 reused this exact function as-is for
// `drugTrade.idleDealingMultiplierFor` rather than widening it to a
// broader adult idle-time measure -- the same youth-scoped signal
// this file already measures, read a second time for a different
// real crime category, not a second disagreeing "idle" definition.

'use strict';

const economy = require('./economy.js');
const crime = require('./crime.js');

const ENTERTAINMENT_CATEGORY = 'luxury goods';

//: Generic, era-appropriate names -- never a real brand, the same
//: "generic over brand" precedent `items.js`/`landmarks.js` already
//: hold. Every one is `origin: 'remnant'`; see this file's own header
//: for why.
const ITEM_DEFINITIONS = [
  { name: 'Paperback Novel', category: ENTERTAINMENT_CATEGORY, baseValue: 3, origin: 'remnant' },
  { name: 'Vinyl Record', category: ENTERTAINMENT_CATEGORY, baseValue: 15, origin: 'remnant' },
  { name: 'Cassette Tape', category: ENTERTAINMENT_CATEGORY, baseValue: 5, origin: 'remnant' },
  { name: 'Compact Disc', category: ENTERTAINMENT_CATEGORY, baseValue: 8, origin: 'remnant' },
  {
    name: 'Recording Equipment', category: ENTERTAINMENT_CATEGORY, baseValue: 150, origin: 'remnant',
  },
];

const ITEM_NAMES = new Set(ITEM_DEFINITIONS.map((d) => d.name));

// Adds them to a world's own item list, once -- the identical
// idempotent-by-name shape `knowledge.js#registerItems` already
// established for the same extension point (`items.js`'s own header:
// "a world adds items through worldState.barterItems"). This is the
// physical catalogue a player can find and carry; see this file's
// header for why the MARKET price is tracked separately.
function registerItems(worldState) {
  if (!Array.isArray(worldState.barterItems)) worldState.barterItems = [];
  const known = new Set(worldState.barterItems.map((i) => i?.name));
  let added = 0;
  for (const definition of ITEM_DEFINITIONS) {
    if (known.has(definition.name)) continue;
    worldState.barterItems.push({ ...definition });
    added += 1;
  }
  return added;
}

// -- the fixed market ------------------------------------------------

//: A smaller band than `worldgen.js`'s ordinary `CITY_RESOURCES` draw
//: (`[60,140]`) -- this is salvaged pre-collapse remnant stock, not a
//: full trade good's worth of supply, and it is never replenished.
const SUPPLY_RANGE = [20, 60];

//: Deterministic fallback for a caller (a test, a hand-built fixture)
//: that does not care where in the real band the figure lands.
//: `worldgen.js`'s own real call site always passes a seeded
//: `random.range(...)` draw instead -- standing rule 8 (§88), seed on
//: position, never on identity, never `Math.random()`.
const DEFAULT_SUPPLY = Math.round((SUPPLY_RANGE[0] + SUPPLY_RANGE[1]) / 2);

// One real `market_listings` row per real item, per city -- a finished
// good actually offered for sale there, not a raw input the community
// consumes (see this file's header for why that distinction decided
// `market_listings` over `resources`). Idempotent per city per item,
// the same guard standing rule 15 needs: a generation pass run twice
// must not double a world's listings.
//
// `options.supply` applies the same starting figure to every item;
// `options.supplyFor(definition)` (what `worldgen.js`'s real call site
// uses) draws one per item instead, so a city's vinyl stock and its
// recording-equipment stock are not forced to the identical number.
function generateEntertainmentListings(worldState, cityId, options = {}) {
  if (!Array.isArray(worldState.marketListings)) worldState.marketListings = [];
  const tick = options.tick ?? worldState.tick ?? 0;
  const created = [];
  for (const definition of ITEM_DEFINITIONS) {
    const existing = worldState.marketListings.find(
      (l) => l.city_id === cityId && l.product_name === definition.name,
    );
    if (existing) {
      created.push(existing);
      continue;
    }
    const supply = options.supplyFor
      ? options.supplyFor(definition)
      : (options.supply ?? DEFAULT_SUPPLY);
    created.push(economy.generateMarketListing(worldState, {
      cityId,
      productName: definition.name,
      price: definition.baseValue,
      supply,
      // Balanced on arrival, the same "a world should start in rough
      // balance" posture `worldgen.js`'s own CITY_RESOURCES draw states
      // for its essentials -- scarcity here is something that develops
      // as real idle time rises, not the ground state.
      demand: supply,
      quality: 50,
      tick,
    }));
  }
  return created;
}

// -- idle-time-driven demand -----------------------------------------

//: How much one real idle person's unmet appetite for entertainment
//: adds to a city's demand target, per tick. Flagged interpretive --
//: no document gives a figure for this -- picked to move scarcity
//: (and therefore price, through `economy.resolveMarketPrice`, which
//: `tick.js` already runs on this listing every tick) once a real
//: idle population actually exists, rather than imperceptibly.
const ENTERTAINMENT_DEMAND_PER_IDLE_PERSON = 2;

// How many real idle people (`crime.isIdleYouth`) live in this city
// right now -- the real driver named in the instruction, never an
// invented "boredom" flag.
function idlePopulationOf(worldState, cityId, tick = worldState.tick ?? 0) {
  const communities = new Set((worldState.communities || [])
    .filter((c) => c.city_id === cityId)
    .map((c) => c.id));
  if (communities.size === 0) return 0;
  return (worldState.npcs || []).filter(
    (n) => communities.has(n.communityId) && crime.isIdleYouth(worldState, n, tick),
  ).length;
}

// One tick of demand tracking idle time instead of population --
// `economy.refreshDemand`'s own shape for `resources` (a target, a
// slow drift toward it, reporting only the rows that actually moved --
// standing rule 7), pointed at `market_listings` and a different real
// population. It never touches `price` itself: `tick.js`'s Economy
// phase already resolves every listing's price from whatever `demand`
// is by the time that phase runs, through the real, unmodified
// `economy.resolveMarketPrice` -- calling it again here would be the
// second, invented formula this file's header says not to add.
function refreshEntertainmentDemand(worldState, options = {}) {
  const rate = options.rate ?? economy.DEMAND_DRIFT_RATE;
  const tick = options.tick ?? worldState.tick ?? 0;
  const moved = [];
  for (const listing of worldState.marketListings || []) {
    if (!ITEM_NAMES.has(listing.product_name)) continue;
    if (listing.city_id === null || listing.city_id === undefined) continue;
    const idle = idlePopulationOf(worldState, listing.city_id, tick);
    const target = idle * ENTERTAINMENT_DEMAND_PER_IDLE_PERSON;
    const current = Number(listing.demand) || 0;
    const next = Math.round((current + (target - current) * rate) * 100) / 100;
    if (next === current) continue;
    listing.demand = next;
    moved.push(listing);
  }
  return moved;
}

module.exports = {
  ENTERTAINMENT_CATEGORY,
  ITEM_DEFINITIONS,
  ITEM_NAMES,
  registerItems,
  SUPPLY_RANGE,
  DEFAULT_SUPPLY,
  generateEntertainmentListings,
  ENTERTAINMENT_DEMAND_PER_IDLE_PERSON,
  idlePopulationOf,
  refreshEntertainmentDemand,
};
