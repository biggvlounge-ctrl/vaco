// server/companions.js
//
// Task #186, by backlog instruction: "animal companions (dogs and
// other controllable animals) for defense/companionship."
//
// ---------------------------------------------------------------------
// What is real here, checked directly rather than assumed
// ---------------------------------------------------------------------
// `grep -rni "animal\|pet\|companion" server/*.js` before this file
// found no per-animal entity anywhere in this engine. The zoo-escape
// mission (task #135, `missionTriggers.js`) is a property-hazard
// event with no animal count or type; the hunting mission (task #133)
// gates on the `hunter` occupation and `produce.canHarvest('raw_meat')`
// — an abstract production item, not a living thing. `'livestock'` has
// been a real §26 TRADE_CATEGORY (`items.js`) since that file's own
// catalogue was written, read by nothing but `produce.js`'s own
// `raw_meat` tag. The real FAO livestock / IUCN wildlife data effort
// the fifty-first standing rule describes was explicitly NOT built —
// "animals" was one of the categories that round's own research could
// not reach with the tools at hand, declared rather than faked. None
// of that is a population-scale wildlife or livestock model, and
// nothing here builds one — this is a narrower, real, named thing: a
// companion animal one person takes in.
//
// ---------------------------------------------------------------------
// A companion is an ordinary real item, the same shape `vehicles.js`
// and `media.js#WALKIE_TALKIE_ITEM` already established
// ---------------------------------------------------------------------
// `vehicles.js`'s own header: "a vehicle is an ordinary real item, not
// a second inventory system" — no per-vehicle instance table, holding,
// transferring and wearing through `server/inventory.js` the same way
// every other item does. A companion animal follows the identical
// shape rather than a new entity kind: `dog`/`cat` register under the
// real, previously-unused `livestock` category, and `equipped` is the
// same "is this with you right now" gate `weapons.isFunctioningFirearm`
// and `media.carriesWalkieTalkie` already use — an item in a bag does
// nothing; only an equipped companion provides real defense or
// companionship.
//
// `dog` and `cat` are the only two species named — the two real,
// unambiguous, globally common domesticated companion animals, the
// same scope discipline the fifty-first standing rule already took
// declining a continent-scale wildlife/livestock dataset this task
// does not ask for. "Other controllable animals" stays an honest,
// open door (`COMPANION_TYPES` is a real array a world can extend the
// same way `items.barterItems` already lets any catalogue grow) rather
// than an invented menagerie.
//
// Origin is `'producible'`, but not through a `salvage.js` recipe or a
// named occupation the way `items.js`'s own header otherwise requires
// for that tag — a living companion animal is the one real exception
// that header already names for `Sand`/`Gravel`: "trivially gathered",
// here because a stray dog or cat does not need manufacturing or a
// trained hand, it needs someone willing to take one in. Flagged here
// rather than silently stretched to fit a category it does not quite
// match.
//
// ---------------------------------------------------------------------
// Defense: a real target-defense term, the individual-scale sibling of
// `heists.targetDefenseOf`
// ---------------------------------------------------------------------
// `heists.targetDefenseOf` already reduces an ORGANIZATION's robbery
// odds from its own real guards and cameras. No equivalent ever existed
// for an individual — `crime.js#runDeprivationCrime`'s own deprivation
// theft has no success/failure step at all: once triggered, the victim
// always loses their least valuable unequipped item. `cat` is real
// companionship with no documented guard function and is deliberately
// NOT in `DEFENSE_CAPABLE_TYPES`; `dog` is. `GUARD_DOG_DETERRENCE_
// CHANCE` is flagged interpretive, the same honesty
// `vehicles.LEGACY_TECHNIQUE_PENALTY` already holds for an unmeasured
// real-world trade-off with no document to cite a number from — a
// barking, present dog is commonly understood to make an opportunistic
// theft less likely to go ahead, not a documented, cited rate.
//
// **Deliberately NOT touched: `keys.resolveAggression`.** The fortieth
// standing rule's own precedent for `crimeHotspotWeight` — a real
// weight stays out of that calibrated escalation system, which cost
// four measured attempts (the seventeenth standing rule) to get right.
// A companion's defense value is wired into the one real place an
// individual victim's own resistance was always missing a term, never
// into the system that decides whether violence happens at all.
//
// ---------------------------------------------------------------------
// Companionship: `motivation.js`'s own `friendship` need, a floor never
// a ceiling
// ---------------------------------------------------------------------
// `SATISFIERS.friendship` already reads real trusted-relationship
// count and a kept `gathering` habit. A companion animal is real,
// well-established companionship — never claimed equal to a trusted
// human bond, which already reaches 1 — so it is folded in with
// `Math.max`, a floor rather than a second number averaged against the
// others: somebody with four trusted friends is unaffected by also
// owning a dog, and somebody with none is never worse off for having
// one.

'use strict';

const inventory = require('./inventory.js');
const carryCapacity = require('./carryCapacity.js');
const { seededDraw } = require('./seeded.js');

const COMPANION_TYPES = ['dog', 'cat'];

// See this file's own header — a real, documented guard function
// `cat` does not have.
const DEFENSE_CAPABLE_TYPES = ['dog'];

//: Flagged interpretive — see this file's own header. No document
//: gives a real deterrence rate; this is a real, moderate chance that
//: a theft attempt against this specific person is turned away, never
//: a certainty either way.
const GUARD_DOG_DETERRENCE_CHANCE = 0.35;

//: Flagged interpretive, the same posture `massCasualty.js`'s own
//: aversion fraction holds — real and bounded, never claimed to equal
//: a trusted human bond's own ceiling of 1.
const COMPANION_FRIENDSHIP_FLOOR = 0.4;

// Lazily registered the identical way `vehicles.registerFuelItem` and
// `media.registerWalkieTalkie` already are, so nothing has to call a
// separate setup step first.
function registerCompanionItems(worldState) {
  worldState.barterItems = worldState.barterItems || [];
  for (const name of COMPANION_TYPES) {
    if (worldState.barterItems.some((i) => i?.name === name)) continue;
    worldState.barterItems.push({ name, category: 'livestock', origin: 'producible' });
  }
}

function assertCompanionType(type, who) {
  if (!COMPANION_TYPES.includes(type)) {
    throw new Error(`${who}: type must be one of ${COMPANION_TYPES.join(', ')}.`);
  }
}

// The real, already-equipped companion this entity holds, or null —
// the same "is it actually with you" gate `media.carriesWalkieTalkie`
// already applies to a walkie-talkie.
function equippedCompanionOf(worldState, entityId) {
  const hit = inventory.equippedItems(worldState, entityId)
    .find((h) => COMPANION_TYPES.includes(h.item_name));
  return hit ? hit.item_name : null;
}

function hasCompanion(worldState, entityId) {
  return equippedCompanionOf(worldState, entityId) !== null;
}

function hasDefenseCompanion(worldState, entityId) {
  const type = equippedCompanionOf(worldState, entityId);
  return type !== null && DEFENSE_CAPABLE_TYPES.includes(type);
}

// Takes in a real stray — real carry-capacity-gated (task #34, the
// same "can this person actually take on one more thing" check
// `discovery.search`'s own book pickup already applies), never a
// second person's companion taken by force (that is `stealVehicle`'s
// own shape, and nothing asks for an animal-theft mechanic here).
// Given already equipped — the same real precedent
// `roguePolice.js`'s own officer firearm already sets at the moment of
// issue, since `inventory.equip` itself has no real caller anywhere
// else in this engine.
function adoptCompanion(worldState, entityId, type, options = {}) {
  assertCompanionType(type, 'adoptCompanion');
  const { tick = worldState.tick ?? 0 } = options;
  const npc = (worldState.npcs || []).find((n) => n.id === Number(entityId));
  if (!npc) throw new Error(`adoptCompanion: entity ${entityId} is not among the living.`);

  const existing = equippedCompanionOf(worldState, entityId);
  if (existing) {
    return { adopted: false, reason: `already has a real ${existing} companion`, type };
  }
  if (!carryCapacity.canCarry(worldState, entityId, 1)) {
    return { adopted: false, reason: 'carrying too much to take one on', type };
  }

  registerCompanionItems(worldState);
  inventory.give(worldState, {
    entityId: Number(entityId), itemName: type, quantity: 1, tick, equipped: true,
  });
  return { adopted: true, type };
}

// The real deterrence check — see this file's own header on why this
// is the individual-scale sibling of `heists.targetDefenseOf` rather
// than a touch to `keys.resolveAggression`. `false` immediately, with
// no seeded draw at all, for anyone without a real equipped dog — bit-
// identical to every world before this file existed.
function deterredByCompanion(worldState, victimEntityId, options = {}) {
  if (!hasDefenseCompanion(worldState, victimEntityId)) return false;
  const { tick = worldState.tick ?? 0 } = options;
  return seededDraw([worldState.seed ?? 'world', 'companion-deterrence', victimEntityId, tick])
    < GUARD_DOG_DETERRENCE_CHANCE;
}

module.exports = {
  COMPANION_TYPES,
  DEFENSE_CAPABLE_TYPES,
  GUARD_DOG_DETERRENCE_CHANCE,
  COMPANION_FRIENDSHIP_FLOOR,
  registerCompanionItems,
  equippedCompanionOf,
  hasCompanion,
  hasDefenseCompanion,
  adoptCompanion,
  deterredByCompanion,
};
