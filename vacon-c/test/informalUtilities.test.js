// server/informalUtilities.js -- task #203: "informal utility-line
// hookup skill/business (gas, water, electric, solar)." `gas`/`solar`
// are not real substrate here (no real infrastructure type for gas at
// all; solar is task #221's own, separate, still-pending round) -- see
// that file's own header. `infrastructure.repairInfrastructure`
// already existed and had never been wired to a player verb, the
// identical gap task #145's `infrastructureSabotage.js` already found
// for `failInfrastructure`.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const economy = require('../server/economy.js');
const infrastructure = require('../server/infrastructure.js');
const informalUtilities = require('../server/informalUtilities.js');

const w = engine.WorldState;

function cityWithCommunity() {
  const city = engine.generateCity({ name: `Hookup City ${w.nextEntityId}` });
  const community = engine.generateCommunity({ cityId: city.id, name: `${city.name} Block` });
  return { city, community };
}

function failedRow(cityId, type) {
  const row = infrastructure.generateInfrastructure(w, { cityId, type, condition: 70 });
  infrastructure.failInfrastructure(w, row, { tick: w.tick ?? 0 });
  return row;
}

function hiredWorker(communityId, position) {
  const worker = engine.generateNPC({ communityId });
  const employer = engine.generateOrganization({ name: `Employer ${w.nextEntityId}`, type: 'business' });
  economy.hireEntity(w, {
    entityId: worker.id, employerOrganizationId: employer.id, wage: 20, position, tick: w.tick ?? 0,
  });
  return worker;
}

test('HOOKUP_INFRASTRUCTURE_TYPES is exactly water_systems and electricity -- never gas or solar, which are not real substrate here', () => {
  assert.deepEqual(informalUtilities.HOOKUP_INFRASTRUCTURE_TYPES, ['water_systems', 'electricity']);
});

test('a real, employed electrician clears a real failed electricity row early', () => {
  const { city, community } = cityWithCommunity();
  const row = failedRow(city.id, 'electricity');
  const worker = hiredWorker(community.id, 'electrician');
  assert.equal(infrastructure.isFailed(row), true);

  const result = informalUtilities.performHookup(w, worker.id, { infrastructureId: row.id, tick: w.tick ?? 0 });
  assert.equal(result.informal, true);
  assert.equal(result.workerEntityId, worker.id);
  assert.equal(infrastructure.isFailed(row), false);
});

test('a real, employed plumber clears a real failed water_systems row early', () => {
  const { city, community } = cityWithCommunity();
  const row = failedRow(city.id, 'water_systems');
  const worker = hiredWorker(community.id, 'plumber');

  informalUtilities.performHookup(w, worker.id, { infrastructureId: row.id, tick: w.tick ?? 0 });
  assert.equal(infrastructure.isFailed(row), false);
});

test('refuses an electrician on a real water_systems row -- the wrong real post for this real type', () => {
  const { city, community } = cityWithCommunity();
  const row = failedRow(city.id, 'water_systems');
  const worker = hiredWorker(community.id, 'electrician');

  assert.throws(
    () => informalUtilities.performHookup(w, worker.id, { infrastructureId: row.id }),
    /does not really hold a real plumber post/,
  );
});

test('refuses a real resident who does not really hold the matching real post at all', () => {
  const { city, community } = cityWithCommunity();
  const row = failedRow(city.id, 'electricity');
  const bystander = engine.generateNPC({ communityId: community.id });

  assert.throws(
    () => informalUtilities.performHookup(w, bystander.id, { infrastructureId: row.id }),
    /does not really hold a real electrician post/,
  );
});

test('refuses a real infrastructure type this engine has no informal-hookup skill for (roads, bridges, ...)', () => {
  const { city, community } = cityWithCommunity();
  const row = failedRow(city.id, 'roads');
  const worker = hiredWorker(community.id, 'electrician');

  assert.throws(
    () => informalUtilities.performHookup(w, worker.id, { infrastructureId: row.id }),
    /has no real informal-hookup skill/,
  );
});

test('refuses a real row that is not actually down -- there is nothing to hook up', () => {
  const { city, community } = cityWithCommunity();
  const row = infrastructure.generateInfrastructure(w, { cityId: city.id, type: 'electricity', condition: 70 });
  const worker = hiredWorker(community.id, 'electrician');

  assert.throws(
    () => informalUtilities.performHookup(w, worker.id, { infrastructureId: row.id }),
    /is not down/,
  );
});

test('throws for a nonexistent entity', () => {
  const { city } = cityWithCommunity();
  const row = failedRow(city.id, 'electricity');
  assert.throws(() => informalUtilities.performHookup(w, 999999, { infrastructureId: row.id }));
});

test('throws for a nonexistent infrastructure row', () => {
  const { community } = cityWithCommunity();
  const worker = hiredWorker(community.id, 'electrician');
  assert.throws(() => informalUtilities.performHookup(w, worker.id, { infrastructureId: 999999 }));
});
