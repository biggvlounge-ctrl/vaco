// server/communityPower.js — task #221: generator/solar as real
// installable community power infrastructure. See that file's own
// header for why this is a real community-scale installable asset
// rather than an eleventh `infrastructure.INFRASTRUCTURE_TYPES` entry.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const communityPower = require('../server/communityPower.js');
const inventory = require('../server/inventory.js');
const salvage = require('../server/salvage.js');
const engine = require('../server/engine.js');

function freshWorld() {
  return {
    npcs: [
      { id: 1, communityId: 1, status: 'active' },
      { id: 2, communityId: 1, status: 'active' },
      { id: 3, communityId: 2, status: 'active' },
      { id: 4, communityId: 1, status: 'deceased' },
    ],
    communities: [{ id: 1, city_id: 1 }, { id: 2, city_id: 1 }],
    inventory: [],
    barterItems: [],
  };
}

test('registerPowerSourceItems registers both real items, idempotently', () => {
  const w = freshWorld();
  assert.equal(communityPower.registerPowerSourceItems(w), 2);
  assert.equal(communityPower.registerPowerSourceItems(w), 0);
  const names = w.barterItems.map((i) => i.name);
  assert.ok(names.includes('generator'));
  assert.ok(names.includes('solar_panel_array'));
  const generator = w.barterItems.find((i) => i.name === 'generator');
  const solar = w.barterItems.find((i) => i.name === 'solar_panel_array');
  assert.equal(generator.origin, 'producible');
  assert.equal(solar.origin, 'remnant');
});

test('hasLocalPower is false for a community with no installation, and for a null communityId', () => {
  const w = freshWorld();
  assert.equal(communityPower.hasLocalPower(w, 1), false);
  assert.equal(communityPower.hasLocalPower(w, null), false);
});

test('installCommunityPower throws for an unreal type', () => {
  const w = freshWorld();
  communityPower.registerPowerSourceItems(w);
  inventory.give(w, { entityId: 1, itemName: 'generator', quantity: 1, tick: 0 });
  assert.throws(
    () => communityPower.installCommunityPower(w, 1, { communityId: 1, type: 'nuclear_reactor' }),
    /not a real power source/,
  );
});

test('installCommunityPower throws for an entity who does not actually live in the named community', () => {
  const w = freshWorld();
  communityPower.registerPowerSourceItems(w);
  inventory.give(w, { entityId: 3, itemName: 'generator', quantity: 1, tick: 0 });
  // Entity 3 lives in community 2, not community 1.
  assert.throws(
    () => communityPower.installCommunityPower(w, 3, { communityId: 1, type: 'generator' }),
    /not a real, living resident/,
  );
});

test('installCommunityPower throws for a deceased resident', () => {
  const w = freshWorld();
  communityPower.registerPowerSourceItems(w);
  inventory.give(w, { entityId: 4, itemName: 'generator', quantity: 1, tick: 0 });
  assert.throws(
    () => communityPower.installCommunityPower(w, 4, { communityId: 1, type: 'generator' }),
    /not a real, living resident/,
  );
});

test('installCommunityPower throws without a real, held item', () => {
  const w = freshWorld();
  assert.throws(
    () => communityPower.installCommunityPower(w, 1, { communityId: 1, type: 'generator' }),
    /not holding a real generator/,
  );
});

test('installCommunityPower installs for real: consumes the item, writes the real row, hasLocalPower flips true', () => {
  const w = freshWorld();
  communityPower.registerPowerSourceItems(w);
  inventory.give(w, { entityId: 1, itemName: 'generator', quantity: 1, tick: 0 });
  const row = communityPower.installCommunityPower(w, 1, { communityId: 1, type: 'generator', tick: 5 });
  assert.equal(row.community_id, 1);
  assert.equal(row.type, 'generator');
  assert.equal(row.installed_by_entity_id, 1);
  assert.equal(row.installed_tick, 5);
  assert.equal(row.operational, true);
  assert.equal(inventory.quantityOf(w, 1, 'generator'), 0);
  assert.equal(communityPower.hasLocalPower(w, 1), true);
  // The other community is unaffected.
  assert.equal(communityPower.hasLocalPower(w, 2), false);
});

test('installCommunityPower is idempotent per community -- a second resident cannot install a second one', () => {
  const w = freshWorld();
  communityPower.registerPowerSourceItems(w);
  inventory.give(w, { entityId: 1, itemName: 'generator', quantity: 1, tick: 0 });
  inventory.give(w, { entityId: 2, itemName: 'solar_panel_array', quantity: 1, tick: 0 });
  communityPower.installCommunityPower(w, 1, { communityId: 1, type: 'generator' });
  assert.throws(
    () => communityPower.installCommunityPower(w, 2, { communityId: 1, type: 'solar_panel_array' }),
    /already has a real, operational local power source/,
  );
  // Entity 2's solar panel array is untouched -- the refusal happened
  // before any consumption, not a half-applied install.
  assert.equal(inventory.quantityOf(w, 2, 'solar_panel_array'), 1);
});

test('generator is a real, producible item -- craftable via salvage.make from scrap_metal + wire, then installable end to end', () => {
  const w = engine.WorldState;
  const owner = engine.generateNPC({ traitValueFor: () => 80 });
  owner.education = 'basic';
  owner.status = 'active';
  w.employmentRecords = w.employmentRecords || [];
  w.employmentRecords.push({ entity_id: owner.id, position: 'mechanic', status: 'active' });
  w.communities = w.communities || [];
  const communityId = 90000 + owner.id;
  w.communities.push({ id: communityId, city_id: 1 });
  owner.communityId = communityId;

  salvage.registerItems(w);
  inventory.give(w, { entityId: owner.id, itemName: 'scrap_metal', quantity: 3, tick: 0 });
  inventory.give(w, { entityId: owner.id, itemName: 'wire', quantity: 2, tick: 0 });
  salvage.make(w, owner.id, 'generator');
  assert.ok(inventory.quantityOf(w, owner.id, 'generator') >= 1);

  const row = communityPower.installCommunityPower(w, owner.id, { communityId, type: 'generator' });
  assert.equal(row.type, 'generator');
  assert.equal(communityPower.hasLocalPower(w, communityId), true);
});

test('installationsIn reports only the named community\'s own real rows', () => {
  const w = freshWorld();
  communityPower.registerPowerSourceItems(w);
  inventory.give(w, { entityId: 1, itemName: 'generator', quantity: 1, tick: 0 });
  communityPower.installCommunityPower(w, 1, { communityId: 1, type: 'generator' });
  assert.equal(communityPower.installationsIn(w, 1).length, 1);
  assert.equal(communityPower.installationsIn(w, 2).length, 0);
});
