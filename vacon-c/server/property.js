// server/property.js
//
// The Property Engine — Phase 2, and the last of the "complete gaps"
// the Master Architecture Document names in its summary ("Family,
// Community, and Property engines are complete gaps"). Family and
// Community are built; this is the third.
//
// Every function takes `worldState` explicitly, the same convention as
// economy.js / territory.js / worldStore.js. engine.js wraps these as
// the bound, convenient API.
//
// ---------------------------------------------------------------------
// **An apparent conflict between the schema and a standing rule, and
// how it is resolved.**
//
// `VACANCY_POSTGRESQL_SCHEMA.sql` gives `properties` a real `value`
// column. CLAUDE.md standing rule 3 says the opposite: "Never duplicate
// computable rollups (Reemergence, Property Value, Community Health,
// Family Wealth are all computed, never stored)."
//
// Both are honoured by reading them as describing two different
// numbers, which they are:
//
//   - `properties.value` is the ASSESSED value — what the property was
//     entered on the books at. It is set once at generation and is not
//     recomputed. That is a fact about the record, not a rollup.
//   - `currentValue()` is the DERIVED value — assessed value adjusted
//     for condition and lifecycle stage. It is computed on every read
//     and **never written back to the row**, exactly as family wealth
//     is summed from members on every read.
//
// The rule forbids storing a derived number where it can drift from
// its inputs. It does not forbid a column that is an input. If
// `currentValue()` were ever assigned to `property.value`, that would
// break the rule, and there is a test asserting it is not.
//
// ---------------------------------------------------------------------
// **A second conflict, this one inside the schema itself.**
//
// `properties.id` is its own BIGSERIAL. `ownership_records.entity_id`
// is `BIGINT NOT NULL REFERENCES entities(id)`, and its own column
// comment says it holds "the thing being owned (property, business,
// artifact, etc.)". Those two statements cannot both be taken
// literally: if properties number themselves from 1 independently of
// entities, then `entity_id = 3` means both property 3 and NPC 3, and
// the FK it declares would reject the property outright.
//
// The comment says what the table is for; the FK says what makes it
// sound. Both are satisfied by drawing property ids from the shared
// entity counter — `worldState.nextEntityId`, the same one generateNPC
// and generateOrganization already draw from. A property id is then
// unique across the whole world and is a legal `entity_id`. Nothing is
// lost: the Postgres `properties` table keeps its own PK column, it is
// simply written explicitly from the shared sequence rather than left
// to default, which is what migrate.js does with every other id.
//
// This is why properties do NOT get a module-local counter, unlike
// cities/communities/artifacts in territory.js and missions.js — those
// are never named as the subject of an ownership record.
// ---------------------------------------------------------------------

'use strict';

const { nextAfter } = require('./nextAfter.js');
const economy = require('./economy.js');

let nextOwnershipId = 1;

// Schema comment on properties.type, verbatim.
const PROPERTY_TYPES = [
  'residential', 'commercial', 'industrial', 'government', 'agricultural',
  'mixed', 'farm', 'historical_site', 'digital_property', 'virtual_location',
];

// Schema comment on properties.lifecycle_stage, verbatim, in order.
// 'planning' is the schema's own DEFAULT.
const LIFECYCLE = [
  'planning', 'construction', 'operation', 'maintenance',
  'renovation', 'expansion', 'historical_legacy',
];

// Schema comment on ownership_records.owner_type, verbatim.
const OWNER_TYPES = [
  'individual', 'family', 'organization', 'government', 'civilization',
  'shared', 'community', 'none', 'corporation', 'investment_group', 'digital_owner',
];

// Schema comment on ownership_records.acquired_method, verbatim.
const ACQUIRED_METHODS = [
  'purchased', 'inherited', 'gifted', 'won', 'discovered', 'built', 'stolen', 'recovered',
];

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// Reads and writes treat a missing array differently, on purpose.
//
// A READ over a world with no `properties` array should answer "none" —
// getCitizenDashboard runs against worlds assembled by callers that
// predate this module, and a citizen who owns nothing is a real answer.
//
// A WRITE to a world with no array is a wiring bug, and gets said out
// loud rather than throwing "cannot read properties of undefined".
const rows = (worldState, name) => worldState[name] || [];

function writable(worldState, name) {
  if (!Array.isArray(worldState[name])) {
    throw new Error(
      `property.js: worldState.${name} does not exist. The Property Engine `
      + 'is not wired into this world (engine.js declares both arrays on WorldState).',
    );
  }
  return worldState[name];
}

// ---------------------------------------------------------------------------
// generateProperty()
// ---------------------------------------------------------------------------
// options:
//   type       - required. The schema leaves it nullable, but a property
//                with no type cannot be valued or given a lifecycle, and
//                every other generator in this project fails loudly on a
//                field it genuinely needs rather than inventing one.
//   value      - assessed value. Required for the same reason: a
//                property worth an unstated amount is not a fact.
//   condition  - 0-100, schema DEFAULT 100.
function generateProperty(worldState, options = {}) {
  if (!options.type) {
    throw new Error(
      `generateProperty requires options.type (one of: ${PROPERTY_TYPES.join(', ')}).`,
    );
  }
  if (!PROPERTY_TYPES.includes(options.type)) {
    throw new Error(
      `generateProperty: "${options.type}" is not a property type the schema defines `
      + `(one of: ${PROPERTY_TYPES.join(', ')}).`,
    );
  }
  if (options.value == null) {
    throw new Error('generateProperty requires options.value (the assessed value; there is no sensible default).');
  }
  if (options.lifecycleStage && !LIFECYCLE.includes(options.lifecycleStage)) {
    throw new Error(
      `generateProperty: "${options.lifecycleStage}" is not a lifecycle stage `
      + `(one of: ${LIFECYCLE.join(', ')}).`,
    );
  }

  const store = writable(worldState, 'properties');
  if (typeof worldState.nextEntityId !== 'number') {
    throw new Error(
      'property.js: worldState.nextEntityId is not a number. Property ids come from '
      + 'the shared entity counter so they can be used as ownership_records.entity_id.',
    );
  }

  const property = {
    // Shared entity counter, not a local one. See the header.
    id: worldState.nextEntityId++,
    // **Named things.** `properties` had no name column, so a
    // cathedral and a corner shop were both just an id and a type.
    // Null for an ordinary building — a house genuinely has no name,
    // and `landmarks.designate` is what gives one to a landmark.
    name: options.name ?? null,
    land_size: options.landSize ?? null,
    type: options.type,
    value: Number(options.value),
    condition: options.condition ?? 100,        // schema DEFAULT 100
    occupants: options.occupants ?? [],
    floors: options.floors ?? null,
    units: options.units ?? null,
    age: options.age ?? 0,
    construction_date: options.constructionDate ?? null,
    utilities: options.utilities ?? {},
    operating_organization_id: options.operatingOrganizationId ?? null,
    density_tier: options.densityTier ?? null,
    lifecycle_stage: options.lifecycleStage ?? 'planning',  // schema DEFAULT
    // **This was hard-coded `null` with no way for a caller to set it.**
    // `historical_records` is a real table with a `significance` NUMERIC
    // and a `where_location_id` pointing back at a property, and the
    // two had never been connected in any world — historical value had
    // a column, a table, a score and no link between them.
    // `landmarks.designate` is the writer; this is the door it needed.
    history_ref: options.historyRef ?? null,
    // From server/schema-extensions.sql. `units` is how many dwellings a
    // building contains and `bedrooms` is how many rooms one dwelling
    // has — different questions, and "a one-bedroom apartment" is the
    // smallest thing anybody names. NULL for anything that is not
    // somewhere people live: a monument has no bedrooms, and zero would
    // claim it has none rather than that the question does not apply.
    bedrooms: options.bedrooms ?? null,
    // Which of the two documents' named categories this is, where
    // `properties.type` is too coarse to say — five hero-tier
    // categories collapse onto `historical_site` alone. See
    // server/landmarks.js.
    landmark_category: options.landmarkCategory ?? null,
    // How much has been carried out of it. Zero, not null: a building
    // nobody has searched has genuinely had nothing taken, which is a
    // known fact rather than an unobserved one — the distinction
    // `bedrooms` above makes the other way round.
    discoveries_taken: options.discoveriesTaken ?? 0,
    // Whether the stockroom has already been emptied by a capture.
    // False, not null: a shop nobody has taken has genuinely not been
    // cleared out.
    merchandise_taken: options.merchandiseTaken ?? false,
    // Whether this property's doors are actually locked. False, not
    // null — the same "not an unobserved fact" shape `merchandise_
    // taken` above already uses: a property nobody has locked has
    // genuinely not been secured. `lockProperty`/`unlockProperty`
    // below are the only real writers.
    locked: options.locked ?? false,
    // Not a schema column — same in-memory-only posture as
    // `merchandise_taken`/`discoveries_taken` above, not the real
    // schema column `locked` is. False, not null: a property nobody
    // has wired has genuinely gone unwatched. `server/surveillance.js`
    // is the only real writer (task #123).
    has_camera: options.hasCamera ?? false,
    // Not a schema column, same posture as `has_camera` above. False,
    // not null: a property nobody has wired a phone to has genuinely
    // gone without one. `server/media.js#installTelephone` is the
    // only real writer (task #134).
    has_telephone: options.hasTelephone ?? false,
    // Not a schema column, same posture as `has_camera`/`has_telephone`
    // above. False, not null: a line nobody has tapped has genuinely
    // gone unwatched. `server/wiretapping.js#installWiretap` is the
    // only real writer (task #191); `wiretapped_by` names the real
    // entity who receives an intercepted call, null until then.
    wiretapped: options.wiretapped ?? false,
    wiretapped_by: null,
    former_type: null,
    repurposed_tick: null,
    // Not schema columns. Kept so a property can be placed in the world
    // the Community tier already models: the schema points the other way
    // round (entities.location_id references properties(id)), which
    // locates people in buildings but never buildings in wards.
    community_id: options.communityId ?? null,
    city_id: options.cityId ?? null,
  };

  // **`density_tier` was null on every property in every world.** It is
  // a real TEXT column the schema gives no vocabulary for, so
  // `landmarks.densityTierFor` supplies one and DERIVES the value from
  // `land_size`, `units` and `floors` — all three of which this row
  // already carries. Derived rather than drawn on purpose: density is
  // not an independent fact about a building, it is what its own
  // dimensions come to, and drawing it would let a world contain a
  // one-storey house on a hectare tagged `dense`.
  //
  // An explicit `densityTier` still wins, so a caller that knows better
  // than the arithmetic is not overruled by it.
  if (property.density_tier === null) {
    // eslint-disable-next-line global-require
    property.density_tier = require('./landmarks.js').densityTierFor(property);
  }

  store.push(property);
  return property;
}

// ---------------------------------------------------------------------------
// currentValue() — DERIVED, never stored. See the header.
// ---------------------------------------------------------------------------
// Interpretive, and flagged as such: no formula for property value
// appears in any document in the handoff package. This one is the
// simplest thing that is defensible and reads the two fields the schema
// actually tracks — a building in poor repair is worth less than the
// same building in good repair, and one still being planned is worth
// less than one in operation.
//
// Multipliers by lifecycle stage. 'operation' is the baseline at 1.0
// because that is a property doing its job.
const STAGE_MULTIPLIER = {
  planning: 0.35,
  construction: 0.6,
  operation: 1,
  maintenance: 0.92,
  renovation: 0.8,
  expansion: 1.1,
  historical_legacy: 1.25,
};

function currentValue(property) {
  if (!property) return 0;
  const stage = STAGE_MULTIPLIER[property.lifecycle_stage] ?? 1;
  // Condition runs 0-100 and is treated as a straight proportion: a
  // building at 50 condition is worth half what it would be at 100.
  const condition = clamp(Number(property.condition) || 0, 0, 100) / 100;
  return Math.round(Number(property.value) * stage * condition);
}

// By direct instruction: "vacant/abandoned/condemned property
// takeover." `condition` already runs 0-100 and already decays
// without upkeep (`advancePropertyLifecycle`); "condemned" is the one
// real state this continuous measure never named — a building too far
// gone to be lived in, not merely run-down. `CONDEMNED_CONDITION_FLOOR`
// is flagged interpretive (no document sets one) and anchored to a
// real magnitude already established this round rather than guessed
// fresh: `salvage.STRIP_CONDITION_COST`/`extortion.VANDALISM_
// CONDITION_COST` are both 10, the real damage one strip or one
// vandalism event already does, so a building at or below that is one
// real event away from zero — a meaningfully different state from
// merely "needs repair".
const CONDEMNED_CONDITION_FLOOR = 10;

function isCondemned(property) {
  if (!property) return false;
  return Number(property.condition ?? 100) <= CONDEMNED_CONDITION_FLOOR;
}

// ---------------------------------------------------------------------------
// Locks — real property security, by direct instruction: "learning how
// to... lock the door... should be shown as they go through the
// initial steps."
// ---------------------------------------------------------------------------
// A new property starts unlocked (see `generateProperty` above) —
// locking it is a real thing a person does, not a fact a generator
// gets to assume. `canLock` is the one real authorization check both
// `lockProperty` and `unlockProperty` share: a real occupant
// (`occupants` — a home's own residents), a real member of the
// operating organization (a business's own staff), or the real
// current owner (`getCurrentOwner`, ownership_records) — never a
// stranger, and never the same check duplicated three different ways.
function canLock(worldState, propertyId, entityId) {
  const property = (worldState.properties || []).find((p) => p.id === propertyId);
  if (!property) return false;
  if (Array.isArray(property.occupants) && property.occupants.includes(entityId)) return true;
  if (property.operating_organization_id != null) {
    // eslint-disable-next-line global-require
    const membership = require('./membership.js');
    if (membership.findMembership(worldState, entityId, property.operating_organization_id)) {
      return true;
    }
  }
  const owner = getCurrentOwner(worldState, propertyId);
  return owner !== null && owner.owner_entity_id === entityId;
}

function lockProperty(worldState, entityId, propertyId) {
  const property = (worldState.properties || []).find((p) => p.id === propertyId);
  if (!property) throw new Error(`lockProperty: no property ${propertyId}`);
  if (!canLock(worldState, propertyId, entityId)) {
    throw new Error(
      `lockProperty: entity ${entityId} is not a real occupant, staff member, or owner of property ${propertyId}`,
    );
  }
  property.locked = true;
  return property;
}

function unlockProperty(worldState, entityId, propertyId) {
  const property = (worldState.properties || []).find((p) => p.id === propertyId);
  if (!property) throw new Error(`unlockProperty: no property ${propertyId}`);
  if (!canLock(worldState, propertyId, entityId)) {
    throw new Error(
      `unlockProperty: entity ${entityId} is not a real occupant, staff member, or owner of property ${propertyId}`,
    );
  }
  property.locked = false;
  return property;
}

// ---------------------------------------------------------------------------
// renovateProperty() — the active half of maintenance, by direct
// instruction ("construction and building houses, doing homework
// [home repairs], remodeling")
// ---------------------------------------------------------------------------
// `advancePropertyLifecycle`'s own `OCCUPANT_UPKEEP_PER_TICK`/
// `OWNER_UPKEEP_PER_TICK` are PASSIVE — condition drifts up slowly just
// from somebody living there or owning it. There was no ACTIVE verb
// to spend real money and raise it on purpose, the identical gap
// `vehicles.js`'s own header already names for a car before
// `restoreVehicle` closed it: "`property.js`'s own maintenance repairs
// a BUILDING, a different real mechanism" — different, and, until
// this, passive-only.
//
// **The gain is not a second invented number.** `RENOVATION_
// CONDITION_GAIN` is the identical real magnitude
// `vehicles.RESTORATION_CONDITION_GAIN` already uses (40) — the same
// real kind of claim ("one real repair pass raises condition by this
// much"), reused rather than re-guessed.
//
// **The cost is not invented at all.** It is read directly off this
// property's own real `currentValue` formula: exactly the market-value
// gain this repair buys, before and after, on the property's own
// already-real `value` and `lifecycle_stage`. A mansion costs more to
// repair than a shack for the identical real reason `currentValue`
// already prices a mansion higher — no flat per-point price this
// registry has no citation for.
const RENOVATION_CONDITION_GAIN = 40;

function renovateProperty(worldState, entityId, propertyId, options = {}) {
  const { tick = worldState.tick ?? 0 } = options;
  const target = (worldState.properties || []).find((p) => p.id === Number(propertyId));
  if (!target) throw new Error(`renovateProperty: no property ${propertyId}`);
  if (!canLock(worldState, propertyId, entityId)) {
    throw new Error(
      `renovateProperty: entity ${entityId} is not a real occupant, staff member, or owner of property ${propertyId}`,
    );
  }

  const beforeCondition = clamp(Number(target.condition) || 0, 0, 100);
  if (beforeCondition >= 100) {
    throw new Error(`renovateProperty: property ${propertyId} is already at full condition.`);
  }
  const afterCondition = Math.min(100, beforeCondition + RENOVATION_CONDITION_GAIN);

  const before = currentValue(target);
  const after = currentValue({ ...target, condition: afterCondition });
  const cost = Math.max(0, after - before);

  const finances = economy.getLatestFinances(worldState, entityId);
  const savings = Number(finances?.savings ?? 0);
  if (savings < cost) {
    throw new Error(`renovateProperty: entity ${entityId} has ${savings} savings, needs ${cost}.`);
  }

  economy.generateIndividualFinances(worldState, entityId, {
    income: finances?.income ?? 0,
    savings: savings - cost,
    debt: finances?.debt ?? 0,
    assets: finances?.assets ?? 0,
    tick,
  });

  target.condition = afterCondition;
  return { property: target, cost, conditionGain: afterCondition - beforeCondition };
}

// ---------------------------------------------------------------------------
// Ownership
// ---------------------------------------------------------------------------
// ownership_records is append-only by shape: it records that ownership
// was acquired at a tick, not who owns a thing now. "Who owns it" is
// therefore a read over the history, which is why there is no
// `owner_id` column on properties to keep in sync.
function recordOwnership(worldState, options = {}) {
  const { entityId, ownerEntityId, ownerType, acquiredMethod, tick } = options;
  if (entityId == null) throw new Error('recordOwnership requires options.entityId (the thing being owned).');
  if (ownerEntityId == null) throw new Error('recordOwnership requires options.ownerEntityId.');
  // **Normalized to a real number here, once, rather than trusting
  // whatever type the caller sent.** Every reader of `owner_entity_id`
  // (getHoldings, getOwnershipHistory via getCurrentOwner,
  // economy.ownedPropertyValue) compares it with a real JS number --
  // every entity id in this engine is one. The one write path that
  // skipped it is `POST /api/properties/:id/ownership`, whose body is
  // ordinary client JSON: `{"ownerEntityId": "42", ...}` is a
  // completely normal way for a string id to arrive. That record would
  // store `owner_entity_id: "42"`, and `"42" === 42` is false, so the
  // property silently vanished from that owner's holdings and net
  // worth while `getCurrentOwner` -- keyed on the property's own id,
  // not the owner's -- still correctly said who owned it.
  const normalizedOwnerEntityId = Number(ownerEntityId);
  if (!Number.isFinite(normalizedOwnerEntityId)) {
    throw new Error(`recordOwnership: ownerEntityId must be a number, got ${JSON.stringify(ownerEntityId)}`);
  }
  if (!ownerType) {
    throw new Error(`recordOwnership requires options.ownerType (one of: ${OWNER_TYPES.join(', ')}).`);
  }
  if (!OWNER_TYPES.includes(ownerType)) {
    throw new Error(
      `recordOwnership: "${ownerType}" is not an owner type the schema defines `
      + `(one of: ${OWNER_TYPES.join(', ')}).`,
    );
  }
  if (acquiredMethod && !ACQUIRED_METHODS.includes(acquiredMethod)) {
    throw new Error(
      `recordOwnership: "${acquiredMethod}" is not an acquisition method the schema defines `
      + `(one of: ${ACQUIRED_METHODS.join(', ')}).`,
    );
  }
  if (tick == null) throw new Error('recordOwnership requires options.tick (ownership_records.acquired_tick is NOT NULL).');

  const record = {
    id: nextOwnershipId++,
    entity_id: entityId,
    owner_entity_id: normalizedOwnerEntityId,
    owner_type: ownerType,
    acquired_method: acquiredMethod ?? null,
    acquired_tick: tick,
  };
  writable(worldState, 'ownershipRecords').push(record);
  return record;
}

// A per-worldState index of every property's own current owner, built
// in one real pass over `ownershipRecords` instead of the O(records)
// rescan `getCurrentOwner` used to do for every single call. Found hot
// alongside `technicalSkillIn` during the entityTraits.js profile
// (`economy.ownedPropertyValue`, which calls this once per property in
// the whole world for a SINGLE entity's net worth, was 7% of samples) —
// the same shape of redundant full-array rescan, one layer further
// down the call stack. A `WeakMap` keyed on `worldState` itself, never
// a field ON `worldState`, the identical reasoning `entityTraits.js`'s
// own cache already gives. Invalidated on `ownershipRecords`' own
// array identity or length changing — append-only everywhere in this
// engine (the only writer is this file's own ownership-recording code,
// confirmed via `grep -rn "ownershipRecords" server/*.js`: one real
// `.push`, no splice or reassignment anywhere), so a length check alone
// catches every real mutation, the same safe precondition
// `entityTraits.js`'s row-lookup cache relies on. Unlike
// `technicalSkillIn`'s cache, this one does NOT need tick-based
// invalidation: an ownership record is a point-in-time fact that is
// never edited in place once written, so there is no in-place mutation
// this index could ever miss.
const ownerIndexCache = new WeakMap();

function getOwnerIndex(worldState) {
  const records = rows(worldState, 'ownershipRecords');
  const cached = ownerIndexCache.get(worldState);
  if (cached && cached.arrayRef === records && cached.length === records.length) {
    return cached.currentByPropertyId;
  }
  const currentByPropertyId = new Map();
  for (const record of records) {
    const current = currentByPropertyId.get(record.entity_id);
    if (!current || record.acquired_tick >= current.acquired_tick) {
      currentByPropertyId.set(record.entity_id, record);
    }
  }
  ownerIndexCache.set(worldState, { arrayRef: records, length: records.length, currentByPropertyId });
  return currentByPropertyId;
}

// The current owner is the most recent acquisition, which is what
// append-only history means. Ties on tick resolve to the later row,
// since two acquisitions in one tick happened in the order recorded.
function getCurrentOwner(worldState, entityId) {
  return getOwnerIndex(worldState).get(entityId) ?? null;
}

function getOwnershipHistory(worldState, entityId) {
  return rows(worldState, 'ownershipRecords')
    .filter((r) => r.entity_id === entityId)
    .sort((a, b) => a.acquired_tick - b.acquired_tick || a.id - b.id);
}

// Everything an owner holds, with each one's derived value. The rollup
// a citizen dashboard needs, computed on read like every other rollup.
function getHoldings(worldState, ownerEntityId) {
  const held = [];
  for (const property of rows(worldState, 'properties')) {
    const owner = getCurrentOwner(worldState, property.id);
    if (owner && owner.owner_entity_id === ownerEntityId) {
      held.push({ property, value: currentValue(property), acquired: owner });
    }
  }
  return {
    count: held.length,
    totalValue: held.reduce((sum, h) => sum + h.value, 0),
    properties: held,
  };
}

// ---------------------------------------------------------------------------
// advancePropertyLifecycle() — one tick of wear and progress
// ---------------------------------------------------------------------------
// Interpretive, flagged: no decay rate appears in any document.
//
// A property in `planning` or `construction` progresses toward
// `operation` and does not decay — nothing is wearing out yet. From
// `operation` onward it ages and its condition falls slowly. Nothing
// here demolishes a property or changes its assessed value; both would
// be decisions a person should make, not a side effect of time passing.
const CONDITION_DECAY_PER_TICK = 0.4;
const BUILD_TICKS = 3;

// ---------------------------------------------------------------------------
// Chaos ripple effects, part one: a dangerous area's buildings actually
// decline — by direct instruction, after the engine already had a real
// danger measurement (`crime.dangerByCommunity`) that nothing outside
// `motivation.js`'s `safety` need read.
// ---------------------------------------------------------------------------
// **This compounds onto the existing flat decay term; it does not
// replace it, and it does not touch upkeep.** Same discipline every
// other real-signal multiplier in this project already follows
// (`landCoverPacks.HOME_VALUE_MULTIPLIER_BOUNDS`,
// `nightLightsPacks.ACTIVITY_MULTIPLIER_BOUNDS`) — narrow or scale an
// existing real mechanism, never invent a second, disagreeing
// devaluation pathway. `crime.DANGER_REFERENCE_PER_1K` and
// `keys.resolveAggression`'s own calibrated floor/rate are untouched;
// this reads `crime.dangerByCommunity`'s already-computed 0..1 output
// and goes no further upstream than that.
//
// **One-sided, unlike `landCoverPacks`'s bounds.** A land-cover class
// can plausibly raise OR lower a home's value, so that pack's bound is
// symmetric around 1. Danger has no protective direction for a
// building — a dangerous area only ever accelerates decay, never slows
// it — so this bound starts AT 1 (no danger measured, or none present,
// changes nothing) and only ever goes up.
const DANGER_DECAY_MULTIPLIER_BOUNDS = [1, 1.15];

// `dangerByCommunity` is the same `Map<communityId, 0..1>`
// `crime.dangerByCommunity` already builds once per pass for
// `motivation.js`/`migration.js` — passed in rather than recomputed per
// property, the same "built once for a whole pass" discipline
// `crime.js`'s own header gives for why that map exists in the first
// place. No map, no community, or a community absent from the map (an
// empty block — unmeasured, not safe) all read as the neutral floor:
// **a world where this option is never passed is byte-for-byte
// unchanged from before this round.**
function dangerDecayMultiplier(dangerByCommunity, communityId) {
  const [floor, ceiling] = DANGER_DECAY_MULTIPLIER_BOUNDS;
  if (!dangerByCommunity || communityId === null || communityId === undefined) return floor;
  const danger = dangerByCommunity.get(communityId);
  if (danger === undefined || danger === null) return floor;
  return clamp(floor + (ceiling - floor) * danger, floor, ceiling);
}

// **And upkeep, because decay with no inverse has no equilibrium.**
//
// Measured before this existed: 38 properties in a generated world, all
// `operation`, condition 30..96 at generation and **0 across the board
// by tick 300** — min 0, median 0, max 0. Every building in every world
// this engine has ever run collapsed inside a year and stayed
// collapsed, with the lifecycle stage still reading `operation`. That
// made `communities.housing` read 0 in every populated area the moment
// anything started computing it from what is standing.
//
// This is the thirteenth standing rule for the third time in one
// session — resources had it, habits had it, buildings have it — and
// the shape of the fix is the same: find what the mechanism is missing
// its other half of, and read it from substrate that already exists.
//
// Two things keep a building up, and both are already recorded:
//
//   somebody lives there   `properties.occupants`, written by
//                          server/households.js from who actually
//                          sleeps in it.
//   somebody owns it       `ownership_records`, append-only, already
//                          the source of truth for `getCurrentOwner`.
//
// Interpretive, flagged, and chosen so the four cases say something
// true rather than so a number looks tidy: a lived-in home somebody
// owns slowly improves, a lived-in home nobody owns slowly declines, an
// owned empty one declines faster, and a building with neither rots at
// the full rate and is abandoned in about 250 ticks. That is a housing
// stock that differs by neighbourhood because the neighbourhoods differ,
// which is the entire reason the column exists.
const OCCUPANT_UPKEEP_PER_TICK = 0.3;
const OWNER_UPKEEP_PER_TICK = 0.15;

function advancePropertyLifecycle(worldState, property, tick, options = {}) {
  property.age = (property.age ?? 0) + 1;

  if (property.lifecycle_stage === 'planning' || property.lifecycle_stage === 'construction') {
    if (property.lifecycle_stage === 'planning') {
      property.lifecycle_stage = 'construction';
      property.construction_date = property.construction_date ?? tick;
    } else if (property.age >= BUILD_TICKS) {
      property.lifecycle_stage = 'operation';
    }
    return property;
  }

  // Rounded to two decimals. Repeated subtraction of 0.4 in binary
  // floating point produces 86.39999999999998 after a handful of ticks,
  // which is not more precise than 86.4 -- it is the same number wearing
  // fourteen digits of noise, and every display then has to clean up
  // after the engine.
  //
  // **It was ONE decimal, and that quantum was bigger than the thing it
  // was quantising.** A lived-in, owned home nets +0.05 a tick (0.45 of
  // upkeep against 0.4 of decay), and the header above says in as many
  // words that such a home "slowly improves". Rounded to 0.1 it does
  // not: 80 goes to 80.05, rounds up to 80.1, and the next tick's
  // 80.14999999999999 rounds back down to 80.1 — measured, a maintained
  // house sat at exactly 80.1 for two hundred ticks. Whether the net
  // gain vanished or doubled depended on which side of x.x5 the float
  // noise fell, which is the one thing rounding was added to stop.
  //
  // Two decimals is the smallest quantum smaller than the smallest real
  // per-tick change, so 0.05 accumulates as 0.05. The noise it was
  // added for is still gone, and `condition` still reads cleanly.
  const decayMultiplier = dangerDecayMultiplier(options.dangerByCommunity, property.community_id);
  property.condition = Math.round(clamp(
    Number(property.condition ?? 100) - CONDITION_DECAY_PER_TICK * decayMultiplier
      + upkeepFor(worldState, property),
    0, 100,
  ) * 100) / 100;
  return property;
}

// What is keeping this building up, in condition points per tick. See
// the constants above for why these two and not others.
// **Scaled by whether the place has the people it needs**, which is
// what makes `control.maintainKey` load-bearing rather than a reading
// nothing consumes. Before this, upkeep was two flat constants: a
// one-bedroom flat and a cathedral held their condition equally well
// on one occupant apiece, because nothing anywhere knew that one of
// them is forty times the building.
//
// **An ordinary house does not move by a digit** (standing rule 12's
// first clause). `control.upkeepOf(...).ratio` is people present over
// people needed; a house needs one person and has one, so its ratio is
// 1 and `Math.min(1, 1)` leaves both constants exactly as they were.
// What changes is the case nobody was modelling: a big place with a
// few people in it now gets a FRACTION of the upkeep, so a synagogue
// that needs sixty-six and has four decays almost as fast as an empty
// one — which is the honest answer and the reason the maintain key
// exists.
//
// Capped at 1 rather than rewarding a surplus: forty people in a
// two-bedroom house do not make it age backwards.
function upkeepFor(worldState, property) {
  const occupants = Array.isArray(property.occupants) ? property.occupants.length : 0;
  const owner = getCurrentOwner(worldState, property.id);
  const base = (occupants > 0 ? OCCUPANT_UPKEEP_PER_TICK : 0)
    + (owner ? OWNER_UPKEEP_PER_TICK : 0);
  if (base === 0) return 0;

  // Lazily required: `control` requires `property` at module scope, so
  // a top-level require here closes a cycle.
  // eslint-disable-next-line global-require
  const control = require('./control.js');
  const upkeep = control.upkeepOf(worldState, { scale: 'property', locationId: property.id });
  // A place the maintain key cannot read is left exactly as it was —
  // unknown staffing is not zero staffing.
  if (!upkeep || upkeep.ratio === null) return base;
  return base * Math.max(0, Math.min(1, upkeep.ratio));
}


// ---------------------------------------------------------------------------
// reseedIds — see server/idSequences.js
// ---------------------------------------------------------------------------
// Called after a world is loaded from Postgres. Without it these
// counters restart at 1 against restored rows that already use those
// ids, and two rows end up sharing a primary key with nothing thrown.
// Derived from the rows themselves rather than stored, so it cannot
// disagree with them.
function reseedIds(worldState) {
  nextOwnershipId = nextAfter(worldState.ownershipRecords);
  return {
    nextOwnershipId: nextOwnershipId,
  };
}

module.exports = {
  CONDEMNED_CONDITION_FLOOR,
  isCondemned,
  canLock,
  lockProperty,
  unlockProperty,
  RENOVATION_CONDITION_GAIN,
  renovateProperty,
  CONDITION_DECAY_PER_TICK,
  OCCUPANT_UPKEEP_PER_TICK,
  OWNER_UPKEEP_PER_TICK,
  DANGER_DECAY_MULTIPLIER_BOUNDS,
  dangerDecayMultiplier,
  upkeepFor,
  reseedIds,
  PROPERTY_TYPES,
  LIFECYCLE,
  OWNER_TYPES,
  ACQUIRED_METHODS,
  generateProperty,
  currentValue,
  recordOwnership,
  getCurrentOwner,
  getOwnershipHistory,
  getHoldings,
  advancePropertyLifecycle,
};
