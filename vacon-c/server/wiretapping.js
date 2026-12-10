// server/wiretapping.js
//
// Closes task #191: "elite/corporate wiretapping once phone lines are
// restored."
//
// ---------------------------------------------------------------------
// The real fixture to tap already exists — task #134's own telephone,
// never a second communication mechanic
// ---------------------------------------------------------------------
// `media.js`'s own header already rebuilt the telephone away from a
// flat, world-wide era boolean into a real, two-part fixture: a real
// physical phone installed at a real property (`has_telephone`) and a
// real, locally-reachable exchange (`telephoneReachIn`'s own
// city-level electricity read). A wiretap does not need a third
// mechanism — it needs exactly that fixture, intercepted, which is
// the identical real-world fact: a wiretap is placed ON a line that
// already exists, not on a second, invented channel.
//
// ---------------------------------------------------------------------
// "Elite/corporate," not "anyone with a tool" — the one real
// difference from `surveillance.js`'s camera, and why it is checked
// rather than assumed
// ---------------------------------------------------------------------
// Wiretapping power has a real, documented history of concentrating
// with the state and with large institutions rather than being an
// ordinary resident's capability: the 1975-76 Church Committee
// documented decades of NSA/FBI domestic wiretapping (Project
// SHAMROCK, COINTELPRO's own wiretap use); the post-9/11 NSA
// warrantless wiretapping program, and the real, litigated corporate
// side of it — *Hepting v. AT&T* (2006) alleged, and the Snowden-era
// disclosures later confirmed, that AT&T's own "Room 641A" cooperated
// directly with that program. "Elite/corporate" is not flavour text on
// top of an ordinary mechanic; it is the real, documented shape of who
// has actually done this. `isElitePower` is the one new gate this
// file adds beyond the camera precedent: the acting entity must
// actually lead a real `type: 'government'` OR `type: 'corporation'`
// organization (`organizations.leader_id`, standing rule 4's own
// subtype, the identical real distinction `eliteCorporations.js`
// introduced for `type: 'corporation'`) — an ordinary resident holding
// the device gets refused outright, never silently allowed a lesser
// version of the same power.
//
// ---------------------------------------------------------------------
// Installed on the TARGET's own line, deliberately with no
// `property.canLock` check — `surveillance.disableCamera`'s own
// reasoning, not a looser copy of `installCamera`'s
// ---------------------------------------------------------------------
// The entire point of a wiretap is surveilling somebody ELSE's line.
// Requiring the tapper to already hold a claim on the property would
// make this a defensive tool like `installCamera`, which is not what
// was asked for or what the real history above describes — every real
// wiretap named above was placed on a target's own line, by an outside
// party with the real power to do so, never by the resident
// themselves on a line they already control.
//
// ---------------------------------------------------------------------
// The interception composes `media.sendMessage`'s own real channel
// logic, read-only — never a second, guessed copy of it
// ---------------------------------------------------------------------
// `media.sendMessage` does not expose which channel a given call
// actually used, so this file does not guess: `usedTelephone`
// replicates the IDENTICAL two real checks `sendMessage` itself runs,
// in the same order (a walkie-talkie in both hands beats the era/
// infrastructure ladder entirely; otherwise `canUseTelephone` decides)
// — both already exported from `media.js`, read here rather than
// duplicated. `engine.js#sendMessage` calls `interceptIfWiretapped`
// immediately after a real call succeeds, so every existing
// `send-message` action and test is unaffected unless a wiretap has
// actually been installed on one end — the identical no-op-by-absence
// posture `agribusiness.js`'s own seed-patent gate just established
// for task #190.
//
// A tapped call reaches the wiretapper as a SECOND, real
// `entity_knowledge` row — not a free, perfect copy. It is degraded a
// second time by the same real electric-channel distortion figure
// `TELEPHONE_CHANNEL` itself already borrows from `radio`, the honest
// cost of an intercepted, re-heard call rather than a clean wiretap
// transcript this engine has no basis for claiming is perfect.

'use strict';

const media = require('./media.js');
const inventory = require('./inventory.js');
const worldStore = require('./worldStore.js');

const WIRETAP_ITEM = 'wiretap_device';

// Idempotent-by-name, the identical shape `media.registerTelephone`/
// `surveillance.registerSecurityCamera` already use.
function registerWiretapDevice(worldState) {
  if (!Array.isArray(worldState.barterItems)) worldState.barterItems = [];
  if (worldState.barterItems.some((i) => i?.name === WIRETAP_ITEM)) return 0;
  worldState.barterItems.push({
    name: WIRETAP_ITEM, category: 'tools', origin: 'remnant', wiretapDevice: true,
  });
  return 1;
}

// The one real authority gate this file adds beyond the camera
// precedent — see this file's own header for the cited history behind
// it.
function isElitePower(worldState, entityId) {
  return (worldState.organizations || []).some(
    (o) => o.leader_id === entityId && (o.type === 'government' || o.type === 'corporation'),
  );
}

function findProperty(worldState, propertyId) {
  const found = (worldState.properties || []).find((p) => p.id === Number(propertyId));
  if (!found) throw new Error(`wiretapping: no property ${propertyId}.`);
  return found;
}

// `wiretapped`/`wiretapped_by` are in-memory-only on `property.js`,
// the identical declared-limitation posture `has_camera` already
// carries — no `VACANCY_POSTGRESQL_SCHEMA.sql` column exists for
// either.
function installWiretap(worldState, entityId, propertyId) {
  if (!isElitePower(worldState, entityId)) {
    throw new Error(
      `installWiretap: entity ${entityId} leads no real government or corporation — `
      + 'wiretapping is a real, documented elite/corporate power, not an ordinary resident\'s.',
    );
  }
  const target = findProperty(worldState, propertyId);
  if (!target.has_telephone) {
    throw new Error(`installWiretap: property ${target.id} has no real, installed telephone line to tap.`);
  }
  if (inventory.quantityOf(worldState, entityId, WIRETAP_ITEM) < 1) {
    throw new Error(`installWiretap: entity ${entityId} is not holding a real ${WIRETAP_ITEM}.`);
  }
  if (target.wiretapped) {
    throw new Error(`installWiretap: property ${target.id} already has a real wiretap installed.`);
  }
  inventory.take(worldState, { entityId, itemName: WIRETAP_ITEM, quantity: 1 });
  target.wiretapped = true;
  target.wiretapped_by = entityId;
  return target;
}

function removeWiretap(worldState, propertyId) {
  const target = findProperty(worldState, propertyId);
  if (!target.wiretapped) {
    throw new Error(`removeWiretap: property ${target.id} has no real wiretap to remove.`);
  }
  target.wiretapped = false;
  target.wiretapped_by = null;
  return target;
}

// Live, computed — `null` for a property nobody has ever tapped.
function wiretapOn(worldState, propertyId) {
  const target = (worldState.properties || []).find((p) => p.id === Number(propertyId));
  if (!target?.wiretapped) return null;
  return { propertyId: target.id, wiretappedBy: target.wiretapped_by };
}

// Replicates `media.sendMessage`'s own real channel-priority check,
// read-only — see this file's own header for why this is not a guess.
function usedTelephone(worldState, fromEntityId, toEntityId) {
  if (media.carriesWalkieTalkie(worldState, fromEntityId)
    && media.carriesWalkieTalkie(worldState, toEntityId)) {
    return false;
  }
  return media.canUseTelephone(worldState, fromEntityId, toEntityId);
}

// The real interception. Returns `null` (never throws) for every
// ordinary call this engine has ever placed — a non-telephone call, a
// call over an untapped line, or a wiretapper who is already one of
// the two real parties — because this runs after EVERY real
// `sendMessage`, not behind a dedicated player verb, and a routine
// letter between two ordinary residents is not an error.
function interceptIfWiretapped(worldState, options = {}) {
  const { fromEntityId, toEntityId, knowledge, tick = worldState.tick ?? 0 } = options;
  if (!knowledge) return null;
  if (!usedTelephone(worldState, fromEntityId, toEntityId)) return null;

  const npcs = worldState.npcs || [];
  const fromNpc = npcs.find((n) => n.id === fromEntityId);
  const toNpc = npcs.find((n) => n.id === toEntityId);
  const fromProperty = (worldState.properties || []).find((p) => p.id === fromNpc?.home_property_id);
  const toProperty = (worldState.properties || []).find((p) => p.id === toNpc?.home_property_id);

  const tapped = [fromProperty, toProperty].find((p) => p?.wiretapped);
  if (!tapped) return null;

  const wiretapperId = tapped.wiretapped_by;
  if (wiretapperId == null || wiretapperId === fromEntityId || wiretapperId === toEntityId) return null;

  // The same de-duplication `media.sendMessage` itself already applies
  // to its own intended recipient — a second intercepted copy of the
  // identical fact is a no-op, not a second row multiplying confidence.
  const already = (worldState.entityKnowledge || []).some(
    (k) => k.entity_id === wiretapperId && k.fact_content === knowledge.fact_content,
  );
  if (already) return null;

  return worldStore.addKnowledge(worldState, {
    entityId: wiretapperId,
    subjectEntityId: knowledge.subject_entity_id,
    factType: knowledge.fact_type,
    factContent: knowledge.fact_content,
    confidenceLevel: Number(knowledge.confidence_level ?? 0) * (1 - media.CHANNELS.radio.distortion),
    sourceEntityId: fromEntityId,
    spreadRate: null,
    distortionLevel: knowledge.distortion_level ?? null,
    tick,
  });
}

module.exports = {
  WIRETAP_ITEM,
  registerWiretapDevice,
  isElitePower,
  installWiretap,
  removeWiretap,
  wiretapOn,
  usedTelephone,
  interceptIfWiretapped,
};
