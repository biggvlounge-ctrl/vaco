// server/infrastructureSabotage.js -- task #145: "government
// chaos-agent infrastructure sabotage... to suppress organizing."
// `infrastructure.failInfrastructure` already existed for exactly
// this ("so a scenario can fail something deliberately") and had
// never been wired to a player verb -- that is the one real gap this
// closes. "Suppress organizing" needed no new mechanism for the one
// real channel it actually gates (`social_media`, via a real
// `internet`-type row) -- proved directly below rather than only
// asserted, after an earlier, wrong assumption about telephone/
// electricity was caught by actually running it. See that file's own
// header.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const politics = require('../server/politics.js');
const infrastructure = require('../server/infrastructure.js');
const media = require('../server/media.js');
const technology = require('../server/technology.js');
const worldStore = require('../server/worldStore.js');
const infrastructureSabotage = require('../server/infrastructureSabotage.js');

const w = engine.WorldState;

function resident(communityId) {
  return engine.generateNPC({ communityId });
}

function cityWithCommunity() {
  const city = engine.generateCity({ name: `Darktown ${w.nextEntityId}` });
  const community = engine.generateCommunity({ cityId: city.id, name: `${city.name} Block` });
  return { city, community };
}

function civilizationGovernment(leaderId) {
  const org = engine.generateOrganization({ name: `Assembly ${w.nextEntityId}`, type: 'government', leaderId });
  const government = politics.foundGovernment(w, { organizationId: org.id, systemType: 'council' });
  return { org, government };
}

function electricityRow(cityId) {
  return infrastructure.generateInfrastructure(w, { cityId, type: 'electricity', condition: 70 });
}

// Real `computing`-era reach plus a real outlet, the same setup
// `media.test.js`'s own `social_media` tests require -- without
// these, `availableChannels` would never offer it regardless of any
// infrastructure, and the proof below would pass for the wrong reason.
function reachComputingEraWithOutlet() {
  if (!w._technologyEraSeeded) {
    technology.seedTechnologyEras(w);
    w._technologyEraSeeded = true;
    w.civilizations.push({ id: 1, name: 'Test', era: null, stability_index: 50 });
    const byName = new Map(w.technologyEras.map((e) => [e.name, e]));
    for (const name of ['stone_tools', 'writing', 'electricity', 'computing']) {
      w.civilizationTechnologyProgress.push({
        civilization_id: 1, era_id: byName.get(name).id, unlocked_tick: 1,
      });
    }
    w.organizations.push({ id: w.nextEntityId++, name: 'The Record', type: 'media', influence: 60 });
  }
}

test('directSabotage: a complying agent really fails the real infrastructure row, and that really denies the one real channel it actually gates', () => {
  const leader = resident(null);
  const { org } = civilizationGovernment(leader.id);
  const { city } = cityWithCommunity();
  reachComputingEraWithOutlet();
  const row = infrastructure.generateInfrastructure(w, { cityId: city.id, type: 'internet', condition: 80 });

  assert.ok(media.availableChannels(w, city.id).includes('social_media'),
    'a real, running internet site should really offer social_media before any sabotage');

  const agent = resident(null);
  worldStore.getOrCreateRelationship(w, leader.id, agent.id, 'business').loyalty = 100;

  const result = infrastructureSabotage.directSabotage(w, leader.id, {
    governmentOrganizationId: org.id, agentEntityId: agent.id, infrastructureId: row.id,
  });

  assert.equal(result.complied, true);
  assert.equal(result.type, 'internet');
  assert.equal(infrastructure.isFailed(row), true, 'the real row should now actually be down');
  assert.ok(!media.availableChannels(w, city.id).includes('social_media'),
    'social_media should now really be unreachable, through the real existing channel check, not an invented one');
});

test('directSabotage: a low-loyalty agent can refuse, and nothing real fails when they do', () => {
  const leader = resident(null);
  const { org } = civilizationGovernment(leader.id);
  const { city } = cityWithCommunity();
  const row = electricityRow(city.id);

  const agent = resident(null);
  worldStore.getOrCreateRelationship(w, leader.id, agent.id, 'business').loyalty = 0;

  const result = infrastructureSabotage.directSabotage(w, leader.id, {
    governmentOrganizationId: org.id, agentEntityId: agent.id, infrastructureId: row.id,
  });

  assert.equal(result.complied, false);
  assert.equal(infrastructure.isFailed(row), false, 'a refused order must leave the real row untouched');
});

test('directSabotage: throws for an actor who does not lead the named government', () => {
  const leader = resident(null);
  const { org } = civilizationGovernment(leader.id);
  const { city } = cityWithCommunity();
  const row = electricityRow(city.id);
  const impostor = resident(null);
  const agent = resident(null);

  assert.throws(() => infrastructureSabotage.directSabotage(w, impostor.id, {
    governmentOrganizationId: org.id, agentEntityId: agent.id, infrastructureId: row.id,
  }), /does not lead government/);
});

test('directSabotage: throws when the leader names themselves as the agent', () => {
  const leader = resident(null);
  const { org } = civilizationGovernment(leader.id);
  const { city } = cityWithCommunity();
  const row = electricityRow(city.id);

  assert.throws(() => infrastructureSabotage.directSabotage(w, leader.id, {
    governmentOrganizationId: org.id, agentEntityId: leader.id, infrastructureId: row.id,
  }), /not directing a chaos agent/);
});

test('directSabotage: throws for infrastructure already down', () => {
  const leader = resident(null);
  const { org } = civilizationGovernment(leader.id);
  const { city } = cityWithCommunity();
  const row = electricityRow(city.id);
  infrastructure.failInfrastructure(w, row, { tick: 0 });

  const agent = resident(null);
  worldStore.getOrCreateRelationship(w, leader.id, agent.id, 'business').loyalty = 100;

  assert.throws(() => infrastructureSabotage.directSabotage(w, leader.id, {
    governmentOrganizationId: org.id, agentEntityId: agent.id, infrastructureId: row.id,
  }), /already down/);
});

test('direct-sabotage reaches infrastructureSabotage.js through the real dispatcher', () => {
  const leader = resident(null);
  const { org } = civilizationGovernment(leader.id);
  const { city } = cityWithCommunity();
  const row = electricityRow(city.id);
  const agent = resident(null);
  worldStore.getOrCreateRelationship(w, leader.id, agent.id, 'business').loyalty = 100;
  const player = engine.generatePlayer({ linkedEntityId: leader.id });
  engine.promoteToLeader(player.id);

  const out = engine.dispatchAction(player.id, {
    action: 'direct-sabotage', governmentOrganizationId: org.id, agentEntityId: agent.id, infrastructureId: row.id,
  });
  assert.equal(out.result.complied, true);
  assert.equal(infrastructure.isFailed(row), true);
});

test('direct-sabotage is refused through the real dispatcher in citizen mode', () => {
  const leader = resident(null);
  const { org } = civilizationGovernment(leader.id);
  const { city } = cityWithCommunity();
  const row = electricityRow(city.id);
  const agent = resident(null);
  const player = engine.generatePlayer({ linkedEntityId: leader.id });

  assert.throws(() => engine.dispatchAction(player.id, {
    action: 'direct-sabotage', governmentOrganizationId: org.id, agentEntityId: agent.id, infrastructureId: row.id,
  }), /leader/);
});
