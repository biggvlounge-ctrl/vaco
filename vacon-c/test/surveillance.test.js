// server/surveillance.js — task #123's camera/surveillance mechanic.
// See that file's own header for the full design: three real verbs,
// not one mechanism wearing three names, because `installCamera`
// carries a real ownership gate (`property.canLock`) and the other
// two deliberately do not.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const property = require('../server/property.js');
const inventory = require('../server/inventory.js');
const heists = require('../server/heists.js');
const surveillance = require('../server/surveillance.js');

const w = engine.WorldState;

test('registerSecurityCamera is idempotent by name, same as media.registerWalkieTalkie', () => {
  const before = (w.barterItems || []).length;
  assert.equal(surveillance.registerSecurityCamera(w), 1);
  assert.equal((w.barterItems || []).length, before + 1);
  assert.equal(surveillance.registerSecurityCamera(w), 0);
  assert.equal((w.barterItems || []).length, before + 1);
});

test('installCamera requires real ownership/occupancy/staff authorization, the same as property.canLock', () => {
  const stranger = engine.generateNPC();
  const prop = property.generateProperty(w, { type: 'commercial', value: 500 });
  surveillance.registerSecurityCamera(w);
  inventory.give(w, { entityId: stranger.id, itemName: surveillance.SECURITY_CAMERA_ITEM, quantity: 1 });

  assert.throws(
    () => surveillance.installCamera(w, stranger.id, prop.id),
    /not a real occupant, staff member, or owner/,
  );
});

test('installCamera requires actually holding a real camera item, and consumes it on use', () => {
  const owner = engine.generateNPC();
  const prop = property.generateProperty(w, { type: 'commercial', value: 500 });
  prop.occupants.push(owner.id);

  assert.throws(
    () => surveillance.installCamera(w, owner.id, prop.id),
    /is not holding a real security_camera/,
  );

  surveillance.registerSecurityCamera(w);
  inventory.give(w, { entityId: owner.id, itemName: surveillance.SECURITY_CAMERA_ITEM, quantity: 1 });
  const installed = surveillance.installCamera(w, owner.id, prop.id);
  assert.equal(installed.has_camera, true);
  assert.equal(inventory.quantityOf(w, owner.id, surveillance.SECURITY_CAMERA_ITEM), 0);
});

test('installCamera refuses a property that already has a real, installed camera', () => {
  const owner = engine.generateNPC();
  const prop = property.generateProperty(w, { type: 'commercial', value: 500 });
  prop.occupants.push(owner.id);
  surveillance.registerSecurityCamera(w);
  inventory.give(w, { entityId: owner.id, itemName: surveillance.SECURITY_CAMERA_ITEM, quantity: 2 });
  surveillance.installCamera(w, owner.id, prop.id);

  assert.throws(
    () => surveillance.installCamera(w, owner.id, prop.id),
    /already has a real, installed camera/,
  );
});

test('disableCamera carries no ownership requirement -- the intrusion half', () => {
  const owner = engine.generateNPC();
  const intruder = engine.generateNPC();
  const prop = property.generateProperty(w, { type: 'commercial', value: 500 });
  prop.occupants.push(owner.id);
  surveillance.registerSecurityCamera(w);
  inventory.give(w, { entityId: owner.id, itemName: surveillance.SECURITY_CAMERA_ITEM, quantity: 1 });
  surveillance.installCamera(w, owner.id, prop.id);

  const disabled = surveillance.disableCamera(w, intruder.id, prop.id);
  assert.equal(disabled.has_camera, false);
});

test('disableCamera refuses a property with no real, installed camera', () => {
  const intruder = engine.generateNPC();
  const prop = property.generateProperty(w, { type: 'commercial', value: 500 });

  assert.throws(
    () => surveillance.disableCamera(w, intruder.id, prop.id),
    /no real, installed camera to disable/,
  );
});

test('exploitCamera is a direct reuse of heists.stakeOut, with no ownership requirement and no second intel mechanism', () => {
  const owner = engine.generateNPC();
  const intruder = engine.generateNPC();
  const org = engine.generateOrganization({ type: 'business' });
  const prop = property.generateProperty(w, {
    type: 'commercial', value: 500, operatingOrganizationId: org.id,
  });
  prop.occupants.push(owner.id);
  surveillance.registerSecurityCamera(w);
  inventory.give(w, { entityId: owner.id, itemName: surveillance.SECURITY_CAMERA_ITEM, quantity: 1 });
  surveillance.installCamera(w, owner.id, prop.id);

  const beforeCount = (w.stakeouts || []).length;
  const record = surveillance.exploitCamera(w, intruder.id, prop.id, { tick: 9 });
  assert.equal(record.entityId, intruder.id);
  assert.equal(record.targetOrganizationId, org.id);
  assert.equal(record.tick, 9);
  assert.equal((w.stakeouts || []).length, beforeCount + 1);
  // Real reuse, not a parallel record shape — the same real function
  // this exact record would come from if called directly.
  assert.equal(record.defense, heists.targetDefenseOf(w, org.id));
});

test('exploitCamera refuses a property with no real, installed, working camera', () => {
  const intruder = engine.generateNPC();
  const org = engine.generateOrganization({ type: 'business' });
  const prop = property.generateProperty(w, {
    type: 'commercial', value: 500, operatingOrganizationId: org.id,
  });

  assert.throws(
    () => surveillance.exploitCamera(w, intruder.id, prop.id),
    /no real, installed, working camera/,
  );
});

test('exploitCamera refuses a real, installed camera with no real operating organization to watch', () => {
  const owner = engine.generateNPC();
  const intruder = engine.generateNPC();
  const prop = property.generateProperty(w, { type: 'commercial', value: 500 });
  prop.occupants.push(owner.id);
  surveillance.registerSecurityCamera(w);
  inventory.give(w, { entityId: owner.id, itemName: surveillance.SECURITY_CAMERA_ITEM, quantity: 1 });
  surveillance.installCamera(w, owner.id, prop.id);

  assert.throws(
    () => surveillance.exploitCamera(w, intruder.id, prop.id),
    /no real operating organization to watch/,
  );
});

test('once disabled, a camera can no longer be exploited -- the same property reads false for both', () => {
  const owner = engine.generateNPC();
  const intruder = engine.generateNPC();
  const org = engine.generateOrganization({ type: 'business' });
  const prop = property.generateProperty(w, {
    type: 'commercial', value: 500, operatingOrganizationId: org.id,
  });
  prop.occupants.push(owner.id);
  surveillance.registerSecurityCamera(w);
  inventory.give(w, { entityId: owner.id, itemName: surveillance.SECURITY_CAMERA_ITEM, quantity: 1 });
  surveillance.installCamera(w, owner.id, prop.id);
  surveillance.disableCamera(w, intruder.id, prop.id);

  assert.throws(() => surveillance.exploitCamera(w, intruder.id, prop.id));
});
