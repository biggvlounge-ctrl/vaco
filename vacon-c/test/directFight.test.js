// server/disposition.js#directFight -- task #210, "real
// fight/wound-incapacitate/kill personnel directive." See that
// function's own header in disposition.js: `incapacitate` is a bare
// re-export of the existing `capture` (task #216); `wound` and `kill`
// are the two real outcomes that never had a one-on-one path before
// this, reusing `groupFights.hospitalize`/`mortality.killEntity`
// unchanged rather than a second injury or death model.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../server/engine.js');
const disposition = require('../server/disposition.js');
const groupFights = require('../server/groupFights.js');

const w = engine.WorldState;

function person() {
  return engine.generateNPC();
}

test('directFight refuses an unreal directive', () => {
  const winner = person();
  const loser = person();
  assert.throws(
    () => disposition.directFight(w, {
      winnerId: winner.id, loserId: loser.id, loserOutcome: 'defeated', directive: 'maim',
    }),
    /not a real directive/,
  );
});

test('directFight refuses an outcome that was never standing in front of the winner', () => {
  const winner = person();
  const loser = person();
  for (const directive of disposition.FIGHT_DIRECTIVES) {
    assert.throws(
      () => disposition.directFight(w, {
        winnerId: winner.id, loserId: loser.id, loserOutcome: 'fled', directive,
      }),
      /not a real outcome a directive can act on/,
      `${directive} should refuse a fled loser`,
    );
  }
});

test('directFight(incapacitate) is the identical real capture, not a second implementation', () => {
  const winner = person();
  const loser = person();
  const result = disposition.directFight(w, {
    winnerId: winner.id, loserId: loser.id, loserOutcome: 'submitted', directive: 'incapacitate',
  });
  assert.equal(result.directive, 'incapacitate');
  assert.equal(result.captured_entity_id, loser.id);
  assert.equal(result.captured_by_entity_id, winner.id);
  assert.equal(w.npcs.find((n) => n.id === loser.id).status, 'captive');
});

test('directFight(wound) hospitalizes the real loser through groupFights.hospitalize, and records a real violent incident', () => {
  const winner = person();
  const loser = person();
  const incidentsBefore = w.crimeIncidents.length;

  const result = disposition.directFight(w, {
    winnerId: winner.id, loserId: loser.id, loserOutcome: 'defeated', directive: 'wound',
  });

  assert.equal(result.directive, 'wound');
  assert.equal(w.npcs.find((n) => n.id === loser.id).status, 'hospitalized');
  assert.ok(groupFights.isHospitalized(w, loser.id));
  assert.equal(w.crimeIncidents.length, incidentsBefore + 1);
  const incident = w.crimeIncidents[w.crimeIncidents.length - 1];
  assert.equal(incident.category, 'violent');
  assert.equal(incident.perpetrator_entity_id, winner.id);
  assert.equal(incident.victim_entity_id, loser.id);
});

test('directFight(kill) really kills the real loser through mortality.killEntity, and records a real violent incident', () => {
  const winner = person();
  const loser = person();
  const incidentsBefore = w.crimeIncidents.length;
  const deceasedBefore = w.deceased.length;

  const result = disposition.directFight(w, {
    winnerId: winner.id, loserId: loser.id, loserOutcome: 'passed_out', directive: 'kill',
  });

  assert.equal(result.directive, 'kill');
  assert.ok(!w.npcs.some((n) => n.id === loser.id), 'a real death removes the npc from the living');
  assert.equal(w.deceased.length, deceasedBefore + 1);
  assert.equal(w.deceased[w.deceased.length - 1].status, 'deceased');
  assert.equal(w.crimeIncidents.length, incidentsBefore + 1);
  const incident = w.crimeIncidents[w.crimeIncidents.length - 1];
  assert.equal(incident.category, 'violent');
  assert.equal(incident.perpetrator_entity_id, winner.id);
  assert.equal(incident.victim_entity_id, loser.id);
});

test('directFight(wound)/(kill) refuse a loser who is not really available (already captive)', () => {
  const winner = person();
  const loser = person();
  disposition.capture(w, { capturedEntityId: loser.id, capturedByEntityId: winner.id, loserOutcome: 'submitted' });

  for (const directive of ['wound', 'kill']) {
    assert.throws(
      () => disposition.directFight(w, {
        winnerId: winner.id, loserId: loser.id, loserOutcome: 'submitted', directive,
      }),
      /not available for a fight directive/,
      `${directive} should refuse an already-captive loser`,
    );
  }
});

test('the real player dispatcher reaches direct-fight(wound) end to end', () => {
  const winner = engine.generateNPC();
  const winnerPlayer = engine.generatePlayer({ linkedEntityId: winner.id });
  const loser = engine.generateNPC();

  const out = engine.dispatchAction(winnerPlayer.id, {
    action: 'direct-fight', loserId: loser.id, loserOutcome: 'defeated', directive: 'wound',
  });

  assert.equal(out.result.directive, 'wound');
  assert.ok(groupFights.isHospitalized(w, loser.id));
});

test('the real player dispatcher reaches direct-fight(incapacitate) exactly like capture-entity', () => {
  const winner = engine.generateNPC();
  const winnerPlayer = engine.generatePlayer({ linkedEntityId: winner.id });
  const loser = engine.generateNPC();

  const out = engine.dispatchAction(winnerPlayer.id, {
    action: 'direct-fight', loserId: loser.id, loserOutcome: 'submitted', directive: 'incapacitate',
  });

  assert.equal(out.result.directive, 'incapacitate');
  assert.equal(w.npcs.find((n) => n.id === loser.id).status, 'captive');
});
