// server/wiretapping.js -- task #191: "elite/corporate wiretapping
// once phone lines are restored." See that file's own header for the
// full design: a real tap on task #134's own telephone fixture,
// gated on actually leading a real government or corporation
// (the cited real history behind that gate), and an interception that
// replicates media.sendMessage's own real channel-priority logic
// rather than guessing it.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const property = require('../server/property.js');
const media = require('../server/media.js');
const inventory = require('../server/inventory.js');
const wiretapping = require('../server/wiretapping.js');

const w = engine.WorldState;

function resident() {
  return engine.generateNPC();
}

function phoneLine(cityId, { has = true, electricity = 70 } = {}) {
  const prop = property.generateProperty(w, {
    type: 'residential', value: 100, cityId, hasTelephone: has,
  });
  if (electricity !== null) {
    w.infrastructure.push({
      id: (w.infrastructure.length || 0) + 1, city_id: cityId, type: 'electricity',
      condition: electricity, maintenance_level: 50,
    });
  }
  return prop;
}

function withKnowledge(npc, factContent, confidence = 0.8) {
  w.entityKnowledge.push({
    entity_id: npc.id, subject_entity_id: null, fact_type: 'known',
    fact_content: factContent, confidence_level: confidence,
    source_entity_id: null, spread_rate: null, distortion_level: null,
    acquired_tick: w.tick,
  });
}

let nextCity = 90000;
function freshCityId() {
  nextCity += 1;
  return nextCity;
}

test('registerWiretapDevice is idempotent by name', () => {
  const before = (w.barterItems || []).length;
  assert.equal(wiretapping.registerWiretapDevice(w), 1);
  assert.equal((w.barterItems || []).length, before + 1);
  assert.equal(wiretapping.registerWiretapDevice(w), 0);
  assert.equal((w.barterItems || []).length, before + 1);
});

test('isElitePower: true for a real government or corporation leader, false otherwise', () => {
  const govLeader = resident();
  engine.generateOrganization({ name: 'A Government', type: 'government', leaderId: govLeader.id });
  assert.equal(wiretapping.isElitePower(w, govLeader.id), true);

  const corpLeader = resident();
  engine.generateOrganization({ name: 'A Corp', type: 'corporation', leaderId: corpLeader.id });
  assert.equal(wiretapping.isElitePower(w, corpLeader.id), true);

  const bizLeader = resident();
  engine.generateOrganization({ name: 'A Business', type: 'business', leaderId: bizLeader.id });
  assert.equal(wiretapping.isElitePower(w, bizLeader.id), false, 'an ordinary business leader is not an elite power');

  const nobody = resident();
  assert.equal(wiretapping.isElitePower(w, nobody.id), false);
});

test('installWiretap: refuses an actor who leads no real government or corporation', () => {
  const ordinary = resident();
  const cityId = freshCityId();
  const line = phoneLine(cityId);
  wiretapping.registerWiretapDevice(w);
  inventory.give(w, { entityId: ordinary.id, itemName: wiretapping.WIRETAP_ITEM, quantity: 1 });

  assert.throws(() => wiretapping.installWiretap(w, ordinary.id, line.id), /leads no real government or corporation/);
});

test('installWiretap: refuses a property with no real, installed telephone line', () => {
  const leader = resident();
  engine.generateOrganization({ name: 'Tapping Corp', type: 'corporation', leaderId: leader.id });
  const cityId = freshCityId();
  const line = phoneLine(cityId, { has: false });
  wiretapping.registerWiretapDevice(w);
  inventory.give(w, { entityId: leader.id, itemName: wiretapping.WIRETAP_ITEM, quantity: 1 });

  assert.throws(() => wiretapping.installWiretap(w, leader.id, line.id), /no real, installed telephone line/);
});

test('installWiretap: requires actually holding a real device, and consumes it on use', () => {
  const leader = resident();
  engine.generateOrganization({ name: 'Device-Check Corp', type: 'corporation', leaderId: leader.id });
  const cityId = freshCityId();
  const line = phoneLine(cityId);

  assert.throws(() => wiretapping.installWiretap(w, leader.id, line.id), /not holding a real wiretap_device/);

  wiretapping.registerWiretapDevice(w);
  inventory.give(w, { entityId: leader.id, itemName: wiretapping.WIRETAP_ITEM, quantity: 1 });
  const tapped = wiretapping.installWiretap(w, leader.id, line.id);
  assert.equal(tapped.wiretapped, true);
  assert.equal(tapped.wiretapped_by, leader.id);
  assert.equal(inventory.quantityOf(w, leader.id, wiretapping.WIRETAP_ITEM), 0);
});

test('installWiretap: refuses a line that already has a real wiretap installed', () => {
  const leader = resident();
  engine.generateOrganization({ name: 'Double-Tap Corp', type: 'corporation', leaderId: leader.id });
  const cityId = freshCityId();
  const line = phoneLine(cityId);
  wiretapping.registerWiretapDevice(w);
  inventory.give(w, { entityId: leader.id, itemName: wiretapping.WIRETAP_ITEM, quantity: 2 });
  wiretapping.installWiretap(w, leader.id, line.id);

  assert.throws(() => wiretapping.installWiretap(w, leader.id, line.id), /already has a real wiretap installed/);
});

test('removeWiretap: clears the real tap, and refuses a line with no real tap to remove', () => {
  const leader = resident();
  engine.generateOrganization({ name: 'Remove-Tap Corp', type: 'corporation', leaderId: leader.id });
  const cityId = freshCityId();
  const line = phoneLine(cityId);
  wiretapping.registerWiretapDevice(w);
  inventory.give(w, { entityId: leader.id, itemName: wiretapping.WIRETAP_ITEM, quantity: 1 });
  wiretapping.installWiretap(w, leader.id, line.id);

  const removed = wiretapping.removeWiretap(w, line.id);
  assert.equal(removed.wiretapped, false);
  assert.equal(removed.wiretapped_by, null);

  assert.throws(() => wiretapping.removeWiretap(w, line.id), /no real wiretap to remove/);
});

test('wiretapOn: null for a property nobody has ever tapped, the real record once tapped', () => {
  const leader = resident();
  engine.generateOrganization({ name: 'Read-Tap Corp', type: 'corporation', leaderId: leader.id });
  const cityId = freshCityId();
  const line = phoneLine(cityId);
  assert.equal(wiretapping.wiretapOn(w, line.id), null);

  wiretapping.registerWiretapDevice(w);
  inventory.give(w, { entityId: leader.id, itemName: wiretapping.WIRETAP_ITEM, quantity: 1 });
  wiretapping.installWiretap(w, leader.id, line.id);
  assert.deepEqual(wiretapping.wiretapOn(w, line.id), { propertyId: line.id, wiretappedBy: leader.id });
});

// ---------------------------------------------------------------------
// usedTelephone -- replicates media.sendMessage's own real priority
// check, never guessed
// ---------------------------------------------------------------------

test('usedTelephone: true once both ends have a real phone and real local electricity', () => {
  const sender = resident();
  const recipient = resident();
  const cityId = freshCityId();
  const senderHome = phoneLine(cityId);
  const recipientHome = phoneLine(cityId, { electricity: null });
  sender.home_property_id = senderHome.id;
  recipient.home_property_id = recipientHome.id;
  assert.equal(wiretapping.usedTelephone(w, sender.id, recipient.id), true);
});

test('usedTelephone: false when a real walkie-talkie pair beats the telephone entirely', () => {
  const sender = resident();
  const recipient = resident();
  const cityId = freshCityId();
  const senderHome = phoneLine(cityId);
  const recipientHome = phoneLine(cityId, { electricity: null });
  sender.home_property_id = senderHome.id;
  recipient.home_property_id = recipientHome.id;
  media.registerWalkieTalkie(w);
  inventory.give(w, { entityId: sender.id, itemName: media.WALKIE_TALKIE_ITEM, equipped: true });
  inventory.give(w, { entityId: recipient.id, itemName: media.WALKIE_TALKIE_ITEM, equipped: true });

  assert.equal(wiretapping.usedTelephone(w, sender.id, recipient.id), false);
});

test('usedTelephone: false with no real telephone fixture at either end', () => {
  const sender = resident();
  const recipient = resident();
  assert.equal(wiretapping.usedTelephone(w, sender.id, recipient.id), false);
});

// ---------------------------------------------------------------------
// interceptIfWiretapped -- the real payoff
// ---------------------------------------------------------------------

function realTelephoneCall(options = {}) {
  const { tapWhichEnd = 'sender' } = options;
  const sender = resident();
  const recipient = resident();
  const cityId = freshCityId();
  const senderHome = phoneLine(cityId);
  const recipientHome = phoneLine(cityId, { electricity: null });
  sender.home_property_id = senderHome.id;
  recipient.home_property_id = recipientHome.id;
  withKnowledge(sender, `news:${cityId}`, 0.8);

  let tapper = null;
  if (tapWhichEnd) {
    tapper = resident();
    engine.generateOrganization({ name: `Tapper Corp ${cityId}`, type: 'corporation', leaderId: tapper.id });
    wiretapping.registerWiretapDevice(w);
    inventory.give(w, { entityId: tapper.id, itemName: wiretapping.WIRETAP_ITEM, quantity: 1 });
    const target = tapWhichEnd === 'sender' ? senderHome : recipientHome;
    wiretapping.installWiretap(w, tapper.id, target.id);
  }

  const knowledge = media.sendMessage(w, { fromEntityId: sender.id, toEntityId: recipient.id });
  return { sender, recipient, tapper, knowledge };
}

test('interceptIfWiretapped: a real elite wiretapper learns the same fact, degraded a second time by the real channel distortion', () => {
  const { sender, recipient, tapper, knowledge } = realTelephoneCall({ tapWhichEnd: 'sender' });
  assert.ok(knowledge, 'the call itself went through over the telephone');

  const intercepted = wiretapping.interceptIfWiretapped(w, {
    fromEntityId: sender.id, toEntityId: recipient.id, knowledge, tick: w.tick,
  });

  assert.ok(intercepted);
  assert.equal(intercepted.entity_id, tapper.id);
  assert.equal(intercepted.fact_content, knowledge.fact_content);
  const expected = Number(knowledge.confidence_level) * (1 - media.CHANNELS.radio.distortion);
  assert.ok(Math.abs(intercepted.confidence_level - expected) < 1e-9);
  assert.ok(
    intercepted.confidence_level < knowledge.confidence_level,
    'an intercepted call is degraded a second time, never a clean copy',
  );
});

test('interceptIfWiretapped: tapping the RECIPIENT\'s own line intercepts the identical call', () => {
  const { sender, recipient, tapper, knowledge } = realTelephoneCall({ tapWhichEnd: 'recipient' });
  const intercepted = wiretapping.interceptIfWiretapped(w, {
    fromEntityId: sender.id, toEntityId: recipient.id, knowledge, tick: w.tick,
  });
  assert.ok(intercepted);
  assert.equal(intercepted.entity_id, tapper.id);
});

test('interceptIfWiretapped: null when nobody tapped either end -- the default, every ordinary call', () => {
  const { sender, recipient, knowledge } = realTelephoneCall({ tapWhichEnd: null });
  assert.ok(knowledge);
  const intercepted = wiretapping.interceptIfWiretapped(w, {
    fromEntityId: sender.id, toEntityId: recipient.id, knowledge, tick: w.tick,
  });
  assert.equal(intercepted, null);
});

test('interceptIfWiretapped: null when the call did not actually travel over the telephone', () => {
  const sender = resident();
  const recipient = resident();
  withKnowledge(sender, 'news:no-phone', 0.8);
  // Neither end has a real telephone fixture at all, so sendMessage
  // either falls back to letter or returns null -- either way, not a
  // telephone call, and the wiretap (if any existed) must stay silent.
  const knowledge = media.sendMessage(w, { fromEntityId: sender.id, toEntityId: recipient.id });
  const intercepted = wiretapping.interceptIfWiretapped(w, {
    fromEntityId: sender.id, toEntityId: recipient.id, knowledge, tick: w.tick,
  });
  assert.equal(intercepted, null);
});

test('interceptIfWiretapped: null for a null knowledge row (sendMessage itself returned nothing)', () => {
  const sender = resident();
  const recipient = resident();
  const intercepted = wiretapping.interceptIfWiretapped(w, {
    fromEntityId: sender.id, toEntityId: recipient.id, knowledge: null, tick: w.tick,
  });
  assert.equal(intercepted, null);
});

test('interceptIfWiretapped: never intercepts for a wiretapper who is already one of the two real parties', () => {
  const cityId = freshCityId();
  const senderHome = phoneLine(cityId);
  const recipientHome = phoneLine(cityId, { electricity: null });
  const sender = resident();
  const recipient = resident();
  sender.home_property_id = senderHome.id;
  recipient.home_property_id = recipientHome.id;
  withKnowledge(sender, `news:self-${cityId}`, 0.8);

  // The sender themself happens to be a real elite power who tapped
  // their OWN line -- the guard must still refuse to "intercept"
  // their own outgoing call back to themselves.
  engine.generateOrganization({ name: `Self-Tap Corp ${cityId}`, type: 'corporation', leaderId: sender.id });
  wiretapping.registerWiretapDevice(w);
  inventory.give(w, { entityId: sender.id, itemName: wiretapping.WIRETAP_ITEM, quantity: 1 });
  wiretapping.installWiretap(w, sender.id, senderHome.id);

  const knowledge = media.sendMessage(w, { fromEntityId: sender.id, toEntityId: recipient.id });
  const intercepted = wiretapping.interceptIfWiretapped(w, {
    fromEntityId: sender.id, toEntityId: recipient.id, knowledge, tick: w.tick,
  });
  assert.equal(intercepted, null);
});

// ---------------------------------------------------------------------
// The real dispatcher -- POST /api/players/:id/action
// ---------------------------------------------------------------------

test('install-wiretap reaches wiretapping.js#installWiretap through the real dispatcher, leader-only', () => {
  const leader = resident();
  engine.generateOrganization({ name: 'Dispatched Corp', type: 'corporation', leaderId: leader.id });
  const cityId = freshCityId();
  const line = phoneLine(cityId);
  const player = engine.generatePlayer({ linkedEntityId: leader.id });
  engine.promoteToLeader(player.id);
  wiretapping.registerWiretapDevice(w);
  inventory.give(w, { entityId: leader.id, itemName: wiretapping.WIRETAP_ITEM, quantity: 1 });

  const out = engine.dispatchAction(player.id, { action: 'install-wiretap', propertyId: line.id });
  assert.equal(out.result.wiretapped, true);
  assert.equal(out.result.wiretapped_by, leader.id);
});

test('install-wiretap is refused through the real dispatcher in citizen mode', () => {
  const leader = resident();
  engine.generateOrganization({ name: 'Citizen-Blocked Corp', type: 'corporation', leaderId: leader.id });
  const cityId = freshCityId();
  const line = phoneLine(cityId);
  const player = engine.generatePlayer({ linkedEntityId: leader.id });

  assert.throws(
    () => engine.dispatchAction(player.id, { action: 'install-wiretap', propertyId: line.id }),
    /leader/,
  );
});

test('send-message reaches a real elite wiretapper through the real dispatcher once a tap is installed', () => {
  const sender = resident();
  const recipient = resident();
  const cityId = freshCityId();
  const senderHome = phoneLine(cityId);
  const recipientHome = phoneLine(cityId, { electricity: null });
  sender.home_property_id = senderHome.id;
  recipient.home_property_id = recipientHome.id;
  withKnowledge(sender, `news:dispatch-${cityId}`, 0.8);

  const tapper = resident();
  engine.generateOrganization({ name: `Dispatch Tap Corp ${cityId}`, type: 'corporation', leaderId: tapper.id });
  const tapperPlayer = engine.generatePlayer({ linkedEntityId: tapper.id });
  engine.promoteToLeader(tapperPlayer.id);
  wiretapping.registerWiretapDevice(w);
  inventory.give(w, { entityId: tapper.id, itemName: wiretapping.WIRETAP_ITEM, quantity: 1 });
  engine.dispatchAction(tapperPlayer.id, { action: 'install-wiretap', propertyId: senderHome.id });

  const senderPlayer = engine.generatePlayer({ linkedEntityId: sender.id });
  const out = engine.dispatchAction(senderPlayer.id, { action: 'send-message', toEntityId: recipient.id });

  assert.ok(out.result.knowledge, 'the real call itself went through');
  assert.ok(out.result.intercepted, 'the real wiretapper intercepted it through the same real dispatcher call');
  assert.equal(out.result.intercepted.entity_id, tapper.id);
});
