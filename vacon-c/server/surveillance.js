// server/surveillance.js
//
// Task #123 — "camera/surveillance mission (install, disable, or
// exploit)". Closes a gap `statistics.js` already declared in its own
// words: the `camera_coverage` entry carries `unavailable: 'no camera,
// sensor or observation device exists anywhere in the schema.'` There
// was no camera mechanic anywhere to build on, so this file is the
// first.
//
// ---------------------------------------------------------------------
// **The item follows `media.js`'s own precedent, not `items.js`'s
// fixed list.** `items.js`'s SOURCED_ITEMS is a documented, closed
// seventeen-item catalogue — "No item is invented here. A world that
// wants more supplies them through `worldState.barterItems`." A
// security camera is exactly that kind of supplied item, registered
// the identical idempotent-by-name way `media.registerWalkieTalkie`
// already registers a walkie-talkie: never handed out, a world starts
// with nobody carrying one.
//
// **`has_camera` is in-memory-only on `property.js`, same posture as
// `merchandise_taken`/`discoveries_taken`, not the real schema column
// `locked` is.** No `VACANCY_POSTGRESQL_SCHEMA.sql` column exists for
// it, same declared limitation every other in-memory-only field in
// this engine already carries.
//
// ---------------------------------------------------------------------
// **Three verbs, not one mechanism wearing three names, because the
// real authorization differs by who is doing which.**
//
//   - `installCamera` is the DEFENSIVE half: the real owner/occupant/
//     staff member of a property wires one up at their OWN place. Gated
//     on `property.canLock` — the same real authorization `lockProperty`
//     already requires — plus actually holding the item, consumed on
//     use the same way any other real item use in this engine is.
//   - `disableCamera` is the INTRUSION half: an intruder does not hold
//     any claim on the property they are breaking a camera at, so this
//     deliberately carries NO ownership check — the entire point is
//     defeating someone else's installed defense before a heist, not
//     only ever defeating your own.
//   - `exploitCamera` is the OTHER intrusion half, and it is a DIRECT
//     reuse of `heists.stakeOut` rather than a second, parallel intel
//     mechanism: hijacking a target's own installed, still-functioning
//     camera gives the same real `{entityId, targetOrganizationId,
//     tick, defense}` stakeout record a human stakeout would, with no
//     ownership check either — the whole value of exploiting a rival's
//     own security investment is that you never needed to hold a claim
//     on their property to do it. Once a camera is disabled,
//     `has_camera` reads false and this refuses the same way a human
//     target with the lights off would give nothing to watch.
const property = require('./property.js');
const inventory = require('./inventory.js');
const heists = require('./heists.js');

const SECURITY_CAMERA_ITEM = 'security_camera';

function registerSecurityCamera(worldState) {
  if (!Array.isArray(worldState.barterItems)) worldState.barterItems = [];
  if (worldState.barterItems.some((i) => i?.name === SECURITY_CAMERA_ITEM)) return 0;
  worldState.barterItems.push({
    name: SECURITY_CAMERA_ITEM, category: 'tools', origin: 'remnant', securityCamera: true,
  });
  return 1;
}

function findProperty(worldState, propertyId) {
  const found = (worldState.properties || []).find((p) => p.id === Number(propertyId));
  if (!found) throw new Error(`surveillance: no property ${propertyId}.`);
  return found;
}

// The real owner/occupant/staff member installs a camera at their own
// property. Requires the same real authorization `lockProperty` reads
// and a held, real camera item — refused rather than invented if
// either is missing, never a looser gate than the real precondition.
function installCamera(worldState, entityId, propertyId) {
  const target = findProperty(worldState, propertyId);
  if (!property.canLock(worldState, target.id, entityId)) {
    throw new Error(
      `installCamera: entity ${entityId} is not a real occupant, staff member, or owner of property ${target.id}.`,
    );
  }
  if (inventory.quantityOf(worldState, entityId, SECURITY_CAMERA_ITEM) < 1) {
    throw new Error(`installCamera: entity ${entityId} is not holding a real ${SECURITY_CAMERA_ITEM}.`);
  }
  if (target.has_camera) {
    throw new Error(`installCamera: property ${target.id} already has a real, installed camera.`);
  }
  inventory.take(worldState, { entityId, itemName: SECURITY_CAMERA_ITEM, quantity: 1 });
  target.has_camera = true;
  return target;
}

// The intrusion half. Deliberately no ownership check — see this
// file's own header for why.
function disableCamera(worldState, entityId, propertyId) {
  const target = findProperty(worldState, propertyId);
  if (!target.has_camera) {
    throw new Error(`disableCamera: property ${target.id} has no real, installed camera to disable.`);
  }
  target.has_camera = false;
  return target;
}

// Hijacks a target's own real, still-functioning camera into a real
// `heists.stakeOut` against the organization that operates the
// property it watches — a direct reuse of that real record, never a
// second, parallel intel mechanism. No ownership check, for the same
// reason `disableCamera` has none.
function exploitCamera(worldState, entityId, propertyId, options = {}) {
  const target = findProperty(worldState, propertyId);
  if (!target.has_camera) {
    throw new Error(`exploitCamera: property ${target.id} has no real, installed, working camera to exploit.`);
  }
  if (target.operating_organization_id == null) {
    throw new Error(`exploitCamera: property ${target.id} has no real operating organization to watch.`);
  }
  return heists.stakeOut(worldState, entityId, target.operating_organization_id, options);
}

module.exports = {
  SECURITY_CAMERA_ITEM,
  registerSecurityCamera,
  installCamera,
  disableCamera,
  exploitCamera,
};
