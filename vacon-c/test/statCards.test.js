// server/statCards.js -- task #139's first two pieces: a real
// "bump-into" stat card read through getLiveEntity (never the frozen
// npc.traits), and a progression view that diffs the birth sheet
// (npc.traits, frozen at generation and never reassigned anywhere in
// server/*.js) against the live sheet, rather than tracking a new
// field.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const statCards = require('../server/statCards.js');

const w = engine.WorldState;

function flatTraits(value) {
  return () => value;
}

test('statCardFor: basic info, live traits, and fightStats carved out of combat/sports', () => {
  const npc = engine.generateNPC({ name: 'Card Subject', traitValueFor: flatTraits(42) });
  const community = { id: w.nextEntityId ?? 500001, name: 'Test Community', city_id: 1 };
  w.communities = w.communities || [];
  w.communities.push(community);
  npc.communityId = community.id;

  const card = statCards.statCardFor(w, npc.id, { tick: npc.createdTick });
  assert.equal(card.id, npc.id);
  assert.equal(card.name, 'Card Subject');
  assert.equal(card.communityId, community.id);
  assert.equal(card.ageYears, 0);
  assert.equal(card.traits.combat['Melee Skill'], 42);
  assert.deepEqual(card.fightStats.combat, card.traits.combat);
  assert.deepEqual(card.fightStats.sports, card.traits.sports);
});

test('statCardFor: reads LIVE traits, not the frozen birth sheet -- standing rule 9', () => {
  const npc = engine.generateNPC({ traitValueFor: flatTraits(50) });
  engine.applyKeyModifier(npc.id, 'combat', 'Melee Skill', 20, w.tick);

  const card = statCards.statCardFor(w, npc.id);
  assert.equal(card.fightStats.combat['Melee Skill'], 70);
  // The birth sheet on the NPC object itself never moved.
  assert.equal(npc.traits.combat['Melee Skill'], 50);
});

test('statCardFor: throws for a nonexistent entity rather than returning a hollow card', () => {
  assert.throws(() => statCards.statCardFor(w, 999999999), /no NPC/);
});

test('progressionFor: delta is zero for every trait before anything moves', () => {
  const npc = engine.generateNPC({ traitValueFor: flatTraits(55) });
  const { progression } = statCards.progressionFor(w, npc.id);
  assert.equal(progression.combat['Melee Skill'].startedAt, 55);
  assert.equal(progression.combat['Melee Skill'].now, 55);
  assert.equal(progression.combat['Melee Skill'].delta, 0);
});

test('progressionFor: "started at X, now at Y" after a real write moves the live sheet', () => {
  const npc = engine.generateNPC({ traitValueFor: flatTraits(40) });
  engine.applyKeyModifier(npc.id, 'combat', 'Melee Skill', 15, w.tick);

  const { progression } = statCards.progressionFor(w, npc.id);
  assert.equal(progression.combat['Melee Skill'].startedAt, 40);
  assert.equal(progression.combat['Melee Skill'].now, 55);
  assert.equal(progression.combat['Melee Skill'].delta, 15);
  // An untouched trait in the same family reports a real zero delta,
  // not null -- both sides of the diff exist, they are just equal.
  assert.equal(progression.combat['Weapon Mastery'].delta, 0);
});

test('progressionFor: throws for a nonexistent entity', () => {
  assert.throws(() => statCards.progressionFor(w, 999999998), /no NPC/);
});
