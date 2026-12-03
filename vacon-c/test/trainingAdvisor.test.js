// server/trainingAdvisor.js -- task #139's third piece: "send him to
// learn to fight from so-and-so." The rating is contest.rateEntity's
// real 'combat' discipline, direct reuse rather than a new weighting;
// the resolution path is the real, already-player-facing
// 'enter-contest' verb (contest.resolveContest), which this same task
// wires to actually grow the sparring habit for the combat discipline
// (see test/contest.test.js's own new case).

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const trainingAdvisor = require('../server/trainingAdvisor.js');

const w = engine.WorldState;

function flatTraits(value) {
  return () => value;
}

function placeInCommunity(npc, communityId) {
  npc.communityId = communityId;
}

test('recommendTrainingPartner: picks the real highest combat-rated peer in the same community', () => {
  w.communities = w.communities || [];
  const communityId = (w.nextEntityId ?? 600001) + 1;
  w.communities.push({ id: communityId, name: 'Training Community', city_id: 1 });

  const trainee = engine.generateNPC({ name: 'Trainee', traitValueFor: flatTraits(30) });
  const weakPeer = engine.generateNPC({ name: 'Weak Peer', traitValueFor: flatTraits(20) });
  const strongPeer = engine.generateNPC({ name: 'Strong Peer', traitValueFor: flatTraits(90) });
  const elsewhere = engine.generateNPC({ name: 'Elsewhere', traitValueFor: flatTraits(99) });

  placeInCommunity(trainee, communityId);
  placeInCommunity(weakPeer, communityId);
  placeInCommunity(strongPeer, communityId);
  placeInCommunity(elsewhere, communityId + 1);

  const result = trainingAdvisor.recommendTrainingPartner(w, trainee.id);
  assert.equal(result.candidates.length, 1);
  assert.equal(result.candidates[0].entityId, strongPeer.id);
  assert.equal(result.candidates[0].aboveSelf, true);
  assert.deepEqual(result.candidates[0].resolution, {
    verb: 'enter-contest', opponentId: strongPeer.id, discipline: 'combat',
  });
});

test('recommendTrainingPartner: never recommends self or someone outside the community', () => {
  w.communities = w.communities || [];
  const communityId = (w.nextEntityId ?? 600101) + 1;
  w.communities.push({ id: communityId, name: 'Solo Community', city_id: 1 });
  const alone = engine.generateNPC({ name: 'Alone', traitValueFor: flatTraits(50) });
  placeInCommunity(alone, communityId);

  const result = trainingAdvisor.recommendTrainingPartner(w, alone.id);
  assert.deepEqual(result.candidates, []);
});

test('recommendTrainingPartner: topN returns a real shortlist, ranked', () => {
  w.communities = w.communities || [];
  const communityId = (w.nextEntityId ?? 600201) + 1;
  w.communities.push({ id: communityId, name: 'Shortlist Community', city_id: 1 });

  const trainee = engine.generateNPC({ name: 'Shortlist Trainee', traitValueFor: flatTraits(10) });
  const mid = engine.generateNPC({ name: 'Mid', traitValueFor: flatTraits(50) });
  const top = engine.generateNPC({ name: 'Top', traitValueFor: flatTraits(95) });
  placeInCommunity(trainee, communityId);
  placeInCommunity(mid, communityId);
  placeInCommunity(top, communityId);

  const result = trainingAdvisor.recommendTrainingPartner(w, trainee.id, { topN: 2 });
  assert.equal(result.candidates.length, 2);
  assert.equal(result.candidates[0].entityId, top.id);
  assert.equal(result.candidates[1].entityId, mid.id);
  assert.ok(result.candidates[0].rating >= result.candidates[1].rating);
});

test('recommendTrainingPartner: throws for a nonexistent entity', () => {
  assert.throws(() => trainingAdvisor.recommendTrainingPartner(w, 999999997), /no NPC/);
});
