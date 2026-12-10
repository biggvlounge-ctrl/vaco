// server/missionResolution.js — task #209's three non-combat mission
// resolution paths. Every test below checks the one thing this module
// exists to guarantee: the mission's real outcome tracks a real,
// composed mechanism's own success/failure signal, never a value the
// caller supplies. See that file's own header for why stealth/intel
// reuse `espionage.espionageAptitudeOf`/`detectionChanceFor` directly
// on the mission holder rather than through `espionage.sendSpy`, and
// why diplomacy is built on `meetings.hold`'s one real contested
// purpose, `'negotiate'`.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const missionResolution = require('../server/missionResolution.js');
const espionage = require('../server/espionage.js');
const worldStore = require('../server/worldStore.js');

const w = engine.WorldState;

function flatTraits(value) {
  return () => value;
}

function person(traitValueFor) {
  return engine.generateNPC({ traitValueFor });
}

let nextLabel = 1;

function missionFor(holderId, reward = null) {
  const artifact = engine.generateArtifact({ name: `Mission Relic ${holderId}-${nextLabel += 1}` });
  const mission = engine.generateMission({ artifactId: artifact.id, reward });
  engine.acceptMission(mission.id, holderId);
  return mission;
}

function community() {
  const id = 900000 + (nextLabel += 1);
  w.communities.push({ id, city_id: null, name: `Resolution Target ${id}`, population: 10 });
  return w.communities[w.communities.length - 1];
}

// ---------------------------------------------------------------------
// resolveViaStealth / resolveViaIntel — real composition, not a second
// detection formula
// ---------------------------------------------------------------------

test('resolveViaStealth: aptitude and detection chance are espionage\'s own real formulas, not reinvented', () => {
  const holder = person((def) => {
    if (def.family === 'criminal' && def.name === 'Stealth') return 70;
    if (def.family === 'criminal' && def.name === 'Deception') return 60;
    if (def.family === 'social' && def.name === 'Network Reach') return 55;
    return 50;
  });
  const target = community();
  const mission = missionFor(holder.id);

  const result = missionResolution.resolveViaStealth(w, mission.id, holder.id, {
    targetCommunityId: target.id, range: 'far', tick: 0,
  });

  const expectedAptitude = espionage.espionageAptitudeOf(w, holder.id);
  assert.equal(result.aptitude, expectedAptitude);
  assert.equal(
    result.detectionChance,
    espionage.detectionChanceFor(expectedAptitude, 'far', 'deep_infiltration'),
  );
  assert.equal(result.approach, 'stealth');
  assert.equal(result.communityId, target.id);
  assert.ok(['completed', 'failed'].includes(result.mission.status));
});

test('resolveViaStealth: worst real aptitude at the riskiest real combination is caught at least once, and a caught attempt fails and pays nothing', () => {
  const holder = person((def) => {
    if (def.family === 'criminal' && (def.name === 'Stealth' || def.name === 'Deception')) return 0;
    if (def.family === 'social' && def.name === 'Network Reach') return 0;
    return 50;
  });
  const target = community();

  // No `payReward` is passed here -- this is the bare module, the
  // same seam `missions.resolveMission` itself requires rather than
  // reaching into `economy.js`. The engine wrapper test below covers
  // real payment; this one is purely about the real outcome.
  let detections = 0;
  let undetected = 0;
  for (let tick = 0; tick < 40; tick += 1) {
    const mission = missionFor(holder.id, 100);
    const result = missionResolution.resolveViaStealth(w, mission.id, holder.id, {
      targetCommunityId: target.id, range: 'close', tick,
    });
    if (result.detected) {
      detections += 1;
      assert.equal(result.mission.status, 'failed');
    } else {
      undetected += 1;
      assert.equal(result.mission.status, 'completed');
    }
  }
  assert.ok(detections > 0, 'the worst real aptitude at the riskiest real combination must be caught at least once in 40 tries');
  assert.ok(undetected + detections === 40);
});

test('resolveViaIntel: a lighter real stance, plus the identical real community report sendSpy already assembles', () => {
  const holder = person(flatTraits(70));
  const target = community();
  const mission = missionFor(holder.id);

  const result = missionResolution.resolveViaIntel(w, mission.id, holder.id, {
    targetCommunityId: target.id, range: 'far', tick: 1,
  });

  assert.equal(result.approach, 'intel');
  assert.equal(
    result.detectionChance,
    espionage.detectionChanceFor(result.aptitude, 'far', 'close_watch'),
  );
  assert.ok(result.report);
  assert.equal(result.report.communityId, target.id);
  assert.ok(['governed', 'contested', 'lawless', null].includes(result.report.regime));
});

// ---------------------------------------------------------------------
// resolveViaDiplomacy — the one real purpose with a genuine failure
// branch
// ---------------------------------------------------------------------

test('resolveViaDiplomacy: two strangers reach a positive feeling and the mission completes', () => {
  const holder = person(flatTraits(50));
  const counterpart = person(flatTraits(50));
  const mission = missionFor(holder.id, 50);

  const result = missionResolution.resolveViaDiplomacy(w, mission.id, holder.id, {
    targetEntityId: counterpart.id, tick: 2,
  });

  assert.equal(result.approach, 'diplomacy');
  assert.ok(result.feeling > 0, `expected a positive feeling after a stranger negotiation, got ${result.feeling}`);
  assert.equal(result.mission.status, 'completed');
  assert.equal(result.meeting.purpose, 'negotiate');
});

test('resolveViaDiplomacy: a real, hostile prior memory sours the negotiation and the mission fails', () => {
  const holder = person(flatTraits(50));
  const counterpart = person(flatTraits(50));
  w.memories.push({
    id: `mr-hostile-${holder.id}`,
    entity_id: holder.id,
    memory_type: 'negative',
    category: 'conflict',
    description: 'was robbed by them',
    importance: 80,
    emotion_level: -80,
    related_entity_ids: [counterpart.id],
    tick: w.tick,
    reinforcement_count: 0,
  });
  const mission = missionFor(holder.id, 50);

  const result = missionResolution.resolveViaDiplomacy(w, mission.id, holder.id, {
    targetEntityId: counterpart.id, tick: 3,
  });

  assert.ok(result.feeling < 0, `expected a negative feeling after a hostile negotiation, got ${result.feeling}`);
  assert.equal(result.mission.status, 'failed');
  assert.equal(result.paid, null);
});

test('resolveViaDiplomacy: refuses a counterpart who is yourself', () => {
  const holder = person(flatTraits(50));
  const mission = missionFor(holder.id);
  assert.throws(
    () => missionResolution.resolveViaDiplomacy(w, mission.id, holder.id, { targetEntityId: holder.id }),
    /not yourself/,
  );
});

// ---------------------------------------------------------------------
// Every approach still refuses a mission held by somebody else
// ---------------------------------------------------------------------

test('all three approaches refuse a mission held by somebody else', () => {
  const holder = person(flatTraits(50));
  const outsider = person(flatTraits(50));
  const counterpart = person(flatTraits(50));
  const target = community();

  const stealthMission = missionFor(holder.id);
  assert.throws(
    () => missionResolution.resolveViaStealth(w, stealthMission.id, outsider.id, { targetCommunityId: target.id }),
    /is held by/,
  );

  const intelMission = missionFor(holder.id);
  assert.throws(
    () => missionResolution.resolveViaIntel(w, intelMission.id, outsider.id, { targetCommunityId: target.id }),
    /is held by/,
  );

  const diplomacyMission = missionFor(holder.id);
  assert.throws(
    () => missionResolution.resolveViaDiplomacy(w, diplomacyMission.id, outsider.id, { targetEntityId: counterpart.id }),
    /is held by/,
  );
});

// ---------------------------------------------------------------------
// The engine wrapper — real payment, real issuer influence, real
// events, all through the same seam `resolveMission` itself already
// uses
// ---------------------------------------------------------------------

test('engine.resolveMissionViaDiplomacy pays the reward, raises real issuer influence, and records a real meeting_held event', () => {
  const issuer = engine.generateNPC();
  const holder = engine.generateNPC();
  const counterpart = engine.generateNPC();
  engine.generateIndividualFinances(holder.id, { savings: 0 });
  const relic = engine.generateArtifact({ name: `Diplomacy Relic ${holder.id}` });
  const mission = engine.generateMission({ artifactId: relic.id, reward: 75 });
  engine.acceptMission(mission.id, holder.id);
  mission.issued_by_entity_id = issuer.id;

  assert.equal(worldStore.findRelationship(engine.WorldState, issuer.id, holder.id), undefined);
  const eventsBefore = engine.WorldState.events.length;

  const result = engine.resolveMissionViaDiplomacy(mission.id, holder.id, {
    targetEntityId: counterpart.id,
  });

  assert.equal(result.mission.status, 'completed');
  assert.equal(result.paid.amount, 75);
  const rel = worldStore.findRelationship(engine.WorldState, issuer.id, holder.id);
  assert.ok(rel, 'completing a diplomatically-resolved directed mission must raise real issuer influence');
  assert.ok(Number(rel.influence) > 0);
  assert.ok(engine.WorldState.events.length > eventsBefore, 'the real meeting must reach the real event log');
  assert.ok(engine.WorldState.events.some((e) => e.type === 'meeting_held'));
});
