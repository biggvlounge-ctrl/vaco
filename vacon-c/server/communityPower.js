// server/communityPower.js
//
// Task #221: "generator/solar as real installable community power
// infrastructure." Named explicitly as its own, separate, still-
// pending gap by two other files already — `infrastructureSabotage.js`
// ("Solar"/"generators" are deliberately NOT separate targets here --
// `infrastructure.INFRASTRUCTURE_TYPES` has no such entries... task
// #221's own, still-pending, separate gap") and `vehicles.js` ("task
// #221's own separate, still-pending round is community-scale
// installable solar/generator INFRASTRUCTURE
// (`infrastructure.INFRASTRUCTURE_TYPES` has no such entry yet)").
//
// ---------------------------------------------------------------------
// Why this is not a new `infrastructure.type`
// ---------------------------------------------------------------------
// `infrastructure.INFRASTRUCTURE_TYPES` is "the schema's own
// enumeration on `infrastructure.type`, verbatim and in its order. Not
// extended here — a type this list does not have is a schema change,
// not an option" (that file's own header, held twice already by
// `informalUtilities.js` for the same reason). And it would be the
// wrong grain even if it were open to extension: `infrastructure` rows
// are per CITY -- the grid `electricity` row every city gets at
// generation. What the task names is "COMMUNITY-scale installable"
// power, a real step down in grain from the city's own utility --
// closer to a generator in somebody's backyard than to a power plant.
// That is an installable ASSET, the identical real shape
// `media.js#installTelephone`/`surveillance.js#installCamera` already
// hold for a physical fixture, one grain coarser (a community, not one
// property) because this is meant to serve the whole block, not one
// household.
//
// ---------------------------------------------------------------------
// Two real items, two real origins, for the real reason they differ
// ---------------------------------------------------------------------
// `generator` is ordinary, real, producible mechanical work — an
// engine driving an alternator, no more exotic than the `golf_cart`
// motor/battery pairing task #200's own `salvage.js` recipe already
// treats as Tier 3 mechanic work. It gets a real recipe there.
// `solar_panel_array` needs actual photovoltaic cells — semiconductor
// manufacturing this engine's Tier 1-3 salvage economy cannot
// honestly reproduce, the identical reasoning `media.js#TELEPHONE_ITEM`
// and `WALKIE_TALKIE_ITEM` already give their own remnant-only
// electronics. It is remnant-only, registered here directly.
//
// ---------------------------------------------------------------------
// Who may install one, and the one real consequence this closes
// ---------------------------------------------------------------------
// Authorization is residency, not leadership — the same real-world
// fact a flyer/poster already rests on (task #220's own
// `media.js#postFlyer`): a backyard generator or a panel on a
// community center's roof needs no formal organization or seat, only
// somebody who actually lives there and a real, held unit. Idempotent
// per community, the same "one real installation is the unit" shape
// `agribusiness.restrictFishing` already holds per government — a
// second generator does not raise capacity here, since nothing in
// this engine currently measures a wattage this round could scale
// against; it is a real presence/absence fact, not a quantity.
//
// `vehicles.js#isStalled` is the one existing real consequence this
// reaches, additively: an electric/autonomous vehicle's holder, stood
// in a community with a real, operational local power installation,
// never stalls for a down CITY grid — the exact independence
// `vehicles.js`'s own task #200 comment already named as this round's
// whole point, reached by an OR rather than a rewrite, so a world with
// no installation anywhere stays byte-for-byte unaffected (confirmed
// by running `test/vehicles.test.js` unchanged before wiring it in).
// `media.js#telephoneReachIn` is deliberately NOT reached the same
// way: that file's own header already establishes a landline is
// "powered from the exchange rather than the household," and a real
// household/community generator does not restore power to the
// exchange — wiring it in there would assert a fact about telephone
// infrastructure this round has no basis for.

'use strict';

const inventory = require('./inventory.js');

const POWER_SOURCE_TYPES = ['generator', 'solar_panel_array'];

// Idempotent-by-name, the identical shape `media.registerWalkieTalkie`/
// `registerTelephone` already use. `generator` is also a real
// `salvage.js` PRODUCT (Tier 3, producible) — registering it here too
// means a world that never builds one through salvage can still start
// with one in circulation, the same posture every other registered
// item in this engine holds toward its own producible twin.
function registerPowerSourceItems(worldState) {
  worldState.barterItems = worldState.barterItems || [];
  let registered = 0;
  for (const name of POWER_SOURCE_TYPES) {
    if (worldState.barterItems.some((i) => i?.name === name)) continue;
    worldState.barterItems.push({ name, category: 'tools', origin: name === 'generator' ? 'producible' : 'remnant' });
    registered += 1;
  }
  return registered;
}

// Real, per-community rows — never per-property (the installable
// asset here is community-scale by the task's own name) and never per
// city (that grain already belongs to `infrastructure.js`'s own grid).
function installationsIn(worldState, communityId) {
  return (worldState.communityPower || []).filter((row) => row.community_id === Number(communityId));
}

// True once a real, operational installation of either type exists in
// this community. Never a count — see this file's own header for why
// a second unit does not raise anything this round measures.
function hasLocalPower(worldState, communityId) {
  if (communityId === null || communityId === undefined) return false;
  return installationsIn(worldState, communityId).some((row) => row.operational);
}

function installCommunityPower(worldState, entityId, options = {}) {
  const { communityId, type, tick = worldState.tick ?? 0 } = options;
  if (communityId === null || communityId === undefined) {
    throw new Error('installCommunityPower requires options.communityId.');
  }
  if (!POWER_SOURCE_TYPES.includes(type)) {
    throw new Error(
      `installCommunityPower: "${type}" is not a real power source. The two are: `
      + `${POWER_SOURCE_TYPES.join(', ')}.`,
    );
  }
  const resident = (worldState.npcs || []).find(
    (n) => n.id === Number(entityId) && n.communityId === Number(communityId) && n.status !== 'deceased',
  );
  if (!resident) {
    throw new Error(
      `installCommunityPower: entity ${entityId} is not a real, living resident of community ${communityId}.`,
    );
  }
  if (inventory.quantityOf(worldState, entityId, type) < 1) {
    throw new Error(`installCommunityPower: entity ${entityId} is not holding a real ${type}.`);
  }
  if (hasLocalPower(worldState, communityId)) {
    throw new Error(`installCommunityPower: community ${communityId} already has a real, operational local power source.`);
  }

  inventory.take(worldState, { entityId, itemName: type, quantity: 1 });

  worldState.communityPower = worldState.communityPower || [];
  const nextId = worldState.communityPower.reduce((max, row) => Math.max(max, row.id), 0) + 1;
  const row = {
    id: nextId,
    community_id: Number(communityId),
    type,
    installed_by_entity_id: Number(entityId),
    installed_tick: tick,
    operational: true,
  };
  worldState.communityPower.push(row);
  return row;
}

module.exports = {
  POWER_SOURCE_TYPES,
  registerPowerSourceItems,
  installationsIn,
  hasLocalPower,
  installCommunityPower,
};
