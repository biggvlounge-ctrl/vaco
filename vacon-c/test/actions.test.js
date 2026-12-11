// VACANCY — the player action dispatcher.
//
// **The player verb.** Everything else in this engine is a world that
// runs on its own and a dashboard that reads it. This is the one place
// a person DOES something and the world reflects it back, which is the
// second half of the locked Definition of Done.
//
// `POST /api/players/:id/action` sat unbuilt with a note in server.js
// saying a "generic action dispatcher" had no specification of what
// actions exist, and that guessing would invent game design rather than
// expose it. That was true when written. It stopped being true when the
// engine grew concrete verbs — accepting and resolving missions,
// adopting a routine, practising a habit, entering a contest — each
// already built and already carrying its own rules.
//
// Two properties matter more than the routing:
//
//   1. **A player acts as themselves.** The actor comes from the player
//      record, never the request body. The mission state machine
//      refuses a mission held by somebody else; a dispatcher that
//      forwarded a caller-supplied entityId would hand that check its
//      own bypass.
//   2. **The dispatcher goes through the bound layer.** Calling the
//      underlying module directly skips wiring the engine supplies —
//      which is not hypothetical: the first version did exactly that
//      and a completed mission paid nothing.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const actions = require('../server/actions.js');
const engine = require('../server/engine.js');
const inventory = require('../server/inventory.js');
const economy = require('../server/economy.js');
const membership = require('../server/membership.js');
const worldStore = require('../server/worldStore.js');
const politics = require('../server/politics.js');

function citizen({ savings = 100 } = {}) {
  const npc = engine.generateNPC();
  const player = engine.generatePlayer({ linkedEntityId: npc.id });
  engine.generateIndividualFinances(npc.id, {
    income: 0, savings, debt: 0, assets: 0,
  });
  return { npc, player };
}

function missionWorth(reward) {
  const artifact = engine.generateArtifact({ type: 'relic', name: 'Ledger Stone' });
  return engine.generateMission({ artifactId: artifact.id, reward });
}

// ---------------------------------------------------------------------------
// The registry is real
// ---------------------------------------------------------------------------

test('every registered action is well formed', () => {
  assert.doesNotThrow(() => actions.assertActionsAreReal());
  assert.ok(actions.ACTION_NAMES.length >= 5);
});

test('every verb an action names is one the engine actually supplies', () => {
  // The guard on the injection. An action naming a verb the engine does
  // not bind would fail only when somebody tried that one action, and a
  // registry exists precisely so nothing has to enumerate it by hand.
  const npc = engine.generateNPC();
  const player = engine.generatePlayer({ linkedEntityId: npc.id });
  // A dispatch with a complete verb set gets as far as validating the
  // action; one with an incomplete set is refused before anything runs.
  assert.throws(
    () => actions.dispatchAction(engine.WorldState, player.id, { action: 'accept-mission' }, {}),
    /verb set missing/,
  );
  assert.throws(
    () => actions.dispatchAction(engine.WorldState, player.id, {}, undefined),
    /verb set missing/,
  );
  assert.deepEqual(
    actions.REQUIRED_VERBS,
    ['acceptMission', 'addScheduleEvent', 'adoptCompanion', 'applyHold', 'applyRecommendedSplit', 'askAround', 'assembleParty', 'assessTakeover', 'assessThreat', 'assignPartyRole', 'assignPrisonLabor', 'assignRole', 'attemptHeist', 'attemptTakeover',
      'beginJourney', 'breakCamp', 'breakDownItem', 'broadcastMessage', 'buildBarricade', 'buildHome', 'callBluff', 'canHarvest', 'canMakeThing', 'captureEntity', 'consultBeforeHeist', 'convertCrack', 'dealDrugs', 'demandTribute', 'designateStashHouse', 'directMission', 'directSabotage', 'disableCamera', 'disposeOfCapture', 'drawPlay', 'enactGunBan', 'enactLocalLaw', 'enforceGunBan', 'establishCamp', 'exploitCamera', 'findOrCreateContact', 'foundBusiness', 'guessFugitiveLocation', 'guessFugitiveLocationWithParty', 'guessMissingRelationLocation', 'guessMissingRelationLocationWithParty', 'harvest', 'holdMeeting',
      'attemptInsideJob', 'collectDebt', 'collectTax', 'conscriptLabor', 'enforceCollection', 'importSubstance', 'installCamera', 'installCommunityPower', 'installTelephone', 'intimidate', 'investInTarget', 'investigateIncident', 'issueLoan', 'issueTicket', 'joinCamp', 'joinOrganization', 'leaveCamp', 'lockProperty', 'makeThing', 'manufactureAmmunition', 'placeStreetBet', 'placeWager', 'postFlyer', 'produceMarijuana', 'quoteTrade',
      'reinforceHabit', 'releaseFromParty', 'renovateProperty', 'repealLocalLaw', 'repurposeProperty', 'resolveContest', 'restoreVehicle', 'revealCache', 'runPlay', 'saveLocation', 'searchLocation', 'sendMessage', 'sendSpy', 'directFight', 'attemptHoneypot',
      'stealVehicle', 'stripBuilding', 'resolveMission', 'resolveMissionViaDiplomacy', 'resolveMissionViaIntel', 'resolveMissionViaStealth', 'resolveMissionViaLeverage', 'studySource', 'talkTo', 'tradeWith', 'unlockProperty', 'unsaveLocation',
      'patentSeed', 'purchaseSeedLicense', 'restrictFishing', 'purchaseFishingLicense',
      'installWiretap', 'removeWiretap',
      'holdSecretMeeting', 'assignInternalMission', 'discoverSecretActivity', 'performHookup',
      'interrogateCaptive', 'negotiateMissionReward', 'resolveMissionViaSupport', 'proposeOrgMerger', 'proposeJoin'].sort(),
  );
});

test('the action list is a real menu, not a list of names', () => {
  // A client that cannot ask what it may do has to hard-code the list,
  // and then the list lives in two places and one of them goes stale.
  const menu = engine.listActions('citizen');
  assert.ok(menu.length >= 5);
  for (const entry of menu) {
    assert.ok(entry.summary, `${entry.action} has no summary`);
    assert.ok(Array.isArray(entry.requires), `${entry.action} does not say what it needs`);
  }
});

test('no action is offered for a mode nobody can enter', () => {
  // CLAUDE.md still defers Simulation mode. Advertising a verb for it
  // would be advertising a mode nobody can enter.
  assert.deepEqual(engine.listActions('simulation'), []);
});

test('leader mode was reopened by explicit instruction, and its menu proves it', () => {
  // Leader mode is no longer deferred (see leadership.js's own header
  // and CLAUDE.md's forty-seventh standing rule) — the old assertion
  // here (`listActions('leader')` is `[]`) tested the PREVIOUS scope
  // decision and would now be asserting something false by design.
  // Every citizen verb carries over (a leader is still a person who can
  // accept a mission or hold a meeting), plus the two genuinely new
  // leader-only verbs.
  const citizenMenu = engine.listActions('citizen').map((a) => a.action).sort();
  const leaderMenu = engine.listActions('leader').map((a) => a.action).sort();
  for (const action of citizenMenu) {
    assert.ok(leaderMenu.includes(action), `leader mode lost the citizen verb "${action}"`);
  }
  assert.ok(leaderMenu.includes('direct-mission'));
  assert.ok(leaderMenu.includes('broadcast-message'));
  // Neither new verb is offered in citizen mode — a citizen has no
  // subordinates to direct and no outlet to broadcast through.
  assert.ok(!citizenMenu.includes('direct-mission'));
  assert.ok(!citizenMenu.includes('broadcast-message'));
});

test('direct-mission does not require organizationId at the dispatcher -- leadership.js\'s organization-free path (influence.js) must actually be reachable through the one real player interface', () => {
  const leaderNpc = engine.generateNPC();
  const subordinate = engine.generateNPC();
  const org = engine.generateOrganization({ type: 'gang', leaderId: leaderNpc.id });
  const player = engine.generatePlayer({ linkedEntityId: leaderNpc.id });
  engine.promoteToLeader(player.id);
  const relic = engine.generateArtifact({ name: `No-Org Relic ${subordinate.id}` });

  // No organizationId in the body at all -- this must not 400 on a
  // missing required field, and must not pass Number(undefined) (NaN)
  // through to leadership.js where it expects a real null.
  const out = engine.dispatchAction(player.id, {
    action: 'direct-mission', subordinateEntityId: subordinate.id, artifactId: relic.id,
  });
  assert.equal(out.result.basis, 'influence');
  assert.ok(Number.isFinite(out.result.gatingValue), 'gatingValue must be a real number, not NaN');
  if (out.result.mission) {
    assert.equal(out.result.mission.issuing_organization_id, null);
  }
});

test('assign-role is offered to citizen mode too, unlike direct-mission/broadcast-message -- families.head_npc_id needs no promotion', () => {
  const citizenMenu = engine.listActions('citizen').map((a) => a.action);
  const leaderMenu = engine.listActions('leader').map((a) => a.action);
  assert.ok(citizenMenu.includes('assign-role'));
  assert.ok(leaderMenu.includes('assign-role'));
});

test('assign-role reaches leadership.js#assignRole through the real dispatcher, organization path', () => {
  const leaderNpc = engine.generateNPC();
  const worker = engine.generateNPC();
  const org = engine.generateOrganization({ type: 'business', leaderId: leaderNpc.id });
  membership.joinOrganization(engine.WorldState, { entityId: worker.id, organizationId: org.id });
  const player = engine.generatePlayer({ linkedEntityId: leaderNpc.id });
  worldStore.getOrCreateRelationship(engine.WorldState, leaderNpc.id, worker.id, 'social').loyalty = 100;

  const out = engine.dispatchAction(player.id, {
    action: 'assign-role', organizationId: org.id, subordinateEntityId: worker.id, role: 'security',
  });
  assert.equal(out.result.complied, true);
  assert.equal(out.result.basis, 'organization');
  assert.equal(
    membership.findMembership(engine.WorldState, worker.id, org.id).role_in_org, 'security',
  );
});

// Task #120: the real new verbs.

test('investigate-incident reaches policing.js#investigate through the real dispatcher, for a real officer only', () => {
  const officer = engine.generateNPC();
  const community = engine.generateCommunity({ cityId: engine.generateCity({ name: 'Incident City' }).id });
  officer.communityId = community.id;
  const gov = engine.generateOrganization({ type: 'government' });
  economy.hireEntity(engine.WorldState, {
    entityId: officer.id, employerOrganizationId: gov.id, wage: 20, position: 'officer', tick: engine.WorldState.tick,
  });
  const incident = {
    id: engine.WorldState.crimeIncidents.length + 1000, community_id: community.id,
    perpetrator_entity_id: null, victim_entity_id: null, tick: engine.WorldState.tick,
    investigated_tick: null, cleared: null,
  };
  engine.WorldState.crimeIncidents.push(incident);
  const player = engine.generatePlayer({ linkedEntityId: officer.id });

  const out = engine.dispatchAction(player.id, { action: 'investigate-incident', incidentId: incident.id });
  assert.equal(out.result.incident.id, incident.id);
  assert.equal(out.result.incident.investigated_tick, engine.WorldState.tick);
});

test('investigate-incident is refused through the real dispatcher for an actor with no real, active officer post', () => {
  const resident = engine.generateNPC();
  const community = engine.generateCommunity({ cityId: engine.generateCity({ name: 'No-Officer City' }).id });
  resident.communityId = community.id;
  const incident = {
    id: engine.WorldState.crimeIncidents.length + 2000, community_id: community.id,
    perpetrator_entity_id: null, victim_entity_id: null, tick: engine.WorldState.tick,
    investigated_tick: null, cleared: null,
  };
  engine.WorldState.crimeIncidents.push(incident);
  const player = engine.generatePlayer({ linkedEntityId: resident.id });

  assert.throws(
    () => engine.dispatchAction(player.id, { action: 'investigate-incident', incidentId: incident.id }),
    /no real, active officer post/,
  );
});

test('enact-law reaches politics.js#enactLaw through the real dispatcher, only for the leader of the real government, within its own real jurisdiction', () => {
  const leaderNpc = engine.generateNPC();
  const gov = engine.generateOrganization({ type: 'government', leaderId: leaderNpc.id });
  const city = engine.generateCity({ name: 'Lawmaking City' });
  politics.foundGovernment(engine.WorldState, {
    organizationId: gov.id, systemType: 'democracy', scopeType: 'city', scopeId: city.id,
  });
  const player = engine.generatePlayer({ linkedEntityId: leaderNpc.id });
  engine.promoteToLeader(player.id);

  const out = engine.dispatchAction(player.id, {
    action: 'enact-law', governmentOrganizationId: gov.id, category: 'property', jurisdictionCityId: city.id,
  });
  assert.equal(out.result.category, 'property');
  assert.equal(out.result.jurisdiction_city_id, city.id);
  assert.equal(out.result.status, 'active');
});

test('enact-law is refused through the real dispatcher for an actor who does not lead the named government', () => {
  const leaderNpc = engine.generateNPC();
  const outsider = engine.generateNPC();
  const gov = engine.generateOrganization({ type: 'government', leaderId: leaderNpc.id });
  politics.foundGovernment(engine.WorldState, { organizationId: gov.id, systemType: 'democracy' });
  // `promoteToLeader` itself requires the actor to actually lead SOME
  // real organization -- a different, real one, so the outsider is
  // genuinely in leader mode but genuinely does not lead `gov`.
  engine.generateOrganization({ type: 'business', leaderId: outsider.id });
  const player = engine.generatePlayer({ linkedEntityId: outsider.id });
  engine.promoteToLeader(player.id);

  assert.throws(
    () => engine.dispatchAction(player.id, {
      action: 'enact-law', governmentOrganizationId: gov.id, category: 'property',
    }),
    /does not lead government/,
  );
});

test('enact-law is refused through the real dispatcher for a city outside this government\'s own real jurisdiction', () => {
  const leaderNpc = engine.generateNPC();
  const gov = engine.generateOrganization({ type: 'government', leaderId: leaderNpc.id });
  const ownCity = engine.generateCity({ name: 'Own City' });
  const otherCity = engine.generateCity({ name: 'Other City' });
  politics.foundGovernment(engine.WorldState, {
    organizationId: gov.id, systemType: 'democracy', scopeType: 'city', scopeId: ownCity.id,
  });
  const player = engine.generatePlayer({ linkedEntityId: leaderNpc.id });
  engine.promoteToLeader(player.id);

  assert.throws(
    () => engine.dispatchAction(player.id, {
      action: 'enact-law', governmentOrganizationId: gov.id, category: 'property', jurisdictionCityId: otherCity.id,
    }),
    /outside this government's own real jurisdiction/,
  );
});

test('repeal-law reaches politics.js#repealLaw through the real dispatcher, within the government\'s own real jurisdiction', () => {
  const leaderNpc = engine.generateNPC();
  const gov = engine.generateOrganization({ type: 'government', leaderId: leaderNpc.id });
  const city = engine.generateCity({ name: 'Repeal City' });
  politics.foundGovernment(engine.WorldState, {
    organizationId: gov.id, systemType: 'democracy', scopeType: 'city', scopeId: city.id,
  });
  const law = politics.enactLaw(engine.WorldState, { jurisdictionCityId: city.id, category: 'trade' });
  const player = engine.generatePlayer({ linkedEntityId: leaderNpc.id });
  engine.promoteToLeader(player.id);

  const out = engine.dispatchAction(player.id, {
    action: 'repeal-law', governmentOrganizationId: gov.id, lawId: law.id,
  });
  assert.equal(out.result.status, 'repealed');
});

// Task #123: the three real camera/surveillance verbs over
// server/surveillance.js, live-verified through the real dispatcher.
test('install-camera reaches surveillance.js#installCamera through the real dispatcher, for a real occupant holding a real camera only', () => {
  const owner = engine.generateNPC();
  const property = engine.generateProperty({ type: 'commercial', value: 500 });
  property.occupants.push(owner.id);
  const player = engine.generatePlayer({ linkedEntityId: owner.id });

  assert.throws(
    () => engine.dispatchAction(player.id, { action: 'install-camera', propertyId: property.id }),
    /is not holding a real security_camera/,
  );

  inventory.give(engine.WorldState, { entityId: owner.id, itemName: 'security_camera', quantity: 1 });
  const out = engine.dispatchAction(player.id, { action: 'install-camera', propertyId: property.id });
  assert.equal(out.result.has_camera, true);
  assert.equal(inventory.quantityOf(engine.WorldState, owner.id, 'security_camera'), 0);
});

test('install-camera is refused through the real dispatcher for an actor with no real claim on the property', () => {
  const stranger = engine.generateNPC();
  const property = engine.generateProperty({ type: 'commercial', value: 500 });
  inventory.give(engine.WorldState, { entityId: stranger.id, itemName: 'security_camera', quantity: 1 });
  const player = engine.generatePlayer({ linkedEntityId: stranger.id });

  assert.throws(
    () => engine.dispatchAction(player.id, { action: 'install-camera', propertyId: property.id }),
    /not a real occupant, staff member, or owner/,
  );
});

test('disable-camera and exploit-camera reach surveillance.js through the real dispatcher, with no ownership required', () => {
  const owner = engine.generateNPC();
  const intruder = engine.generateNPC();
  const org = engine.generateOrganization({ type: 'business' });
  const property = engine.generateProperty({
    type: 'commercial', value: 500, operatingOrganizationId: org.id,
  });
  property.occupants.push(owner.id);
  inventory.give(engine.WorldState, { entityId: owner.id, itemName: 'security_camera', quantity: 1 });
  const ownerPlayer = engine.generatePlayer({ linkedEntityId: owner.id });
  engine.dispatchAction(ownerPlayer.id, { action: 'install-camera', propertyId: property.id });

  const intruderPlayer = engine.generatePlayer({ linkedEntityId: intruder.id });
  const exploited = engine.dispatchAction(intruderPlayer.id, {
    action: 'exploit-camera', propertyId: property.id,
  });
  assert.equal(exploited.result.targetOrganizationId, org.id);

  const disabled = engine.dispatchAction(intruderPlayer.id, {
    action: 'disable-camera', propertyId: property.id,
  });
  assert.equal(disabled.result.has_camera, false);

  assert.throws(
    () => engine.dispatchAction(intruderPlayer.id, { action: 'exploit-camera', propertyId: property.id }),
    /no real, installed, working camera/,
  );
});

// Task #134: a real physical telephone fixture, player-facing.
test('install-telephone reaches media.js#installTelephone through the real dispatcher, for a real occupant holding a real telephone only', () => {
  const owner = engine.generateNPC();
  const property = engine.generateProperty({ type: 'commercial', value: 500 });
  property.occupants.push(owner.id);
  const player = engine.generatePlayer({ linkedEntityId: owner.id });

  assert.throws(
    () => engine.dispatchAction(player.id, { action: 'install-telephone', propertyId: property.id }),
    /is not holding a real telephone/,
  );

  inventory.give(engine.WorldState, { entityId: owner.id, itemName: 'telephone', quantity: 1 });
  const out = engine.dispatchAction(player.id, { action: 'install-telephone', propertyId: property.id });
  assert.equal(out.result.has_telephone, true);
  assert.equal(inventory.quantityOf(engine.WorldState, owner.id, 'telephone'), 0);
});

test('install-telephone is refused through the real dispatcher for an actor with no real claim on the property', () => {
  const stranger = engine.generateNPC();
  const property = engine.generateProperty({ type: 'commercial', value: 500 });
  inventory.give(engine.WorldState, { entityId: stranger.id, itemName: 'telephone', quantity: 1 });
  const player = engine.generatePlayer({ linkedEntityId: stranger.id });

  assert.throws(
    () => engine.dispatchAction(player.id, { action: 'install-telephone', propertyId: property.id }),
    /not a real occupant, staff member, or owner/,
  );
});

test('send-spy reaches espionage.js#sendSpy through the real dispatcher', () => {
  const leaderNpc = engine.generateNPC();
  const spyNpc = engine.generateNPC();
  const org = engine.generateOrganization({ type: 'business', leaderId: leaderNpc.id });
  membership.joinOrganization(engine.WorldState, { entityId: spyNpc.id, organizationId: org.id });
  const community = { id: 1000001, city_id: null, name: 'Target Community', population: 10 };
  engine.WorldState.communities.push(community);
  const player = engine.generatePlayer({ linkedEntityId: leaderNpc.id });
  worldStore.getOrCreateRelationship(engine.WorldState, leaderNpc.id, spyNpc.id, 'social').loyalty = 100;

  const out = engine.dispatchAction(player.id, {
    action: 'send-spy', organizationId: org.id, spyEntityId: spyNpc.id,
    targetCommunityId: community.id, range: 'far', stance: 'low_profile',
  });
  assert.equal(out.result.complied, true);
  assert.equal(out.result.communityId, community.id);
  assert.ok(out.result.report);
  assert.equal(out.result.report.communityId, community.id);
});

test('attempt-heist reaches heists.js#attemptHeist through the real dispatcher', () => {
  const leaderNpc = engine.generateNPC();
  const crewMember = engine.generateNPC();
  const org = engine.generateOrganization({ type: 'gang', leaderId: leaderNpc.id });
  membership.joinOrganization(engine.WorldState, { entityId: crewMember.id, organizationId: org.id });
  const target = engine.generateOrganization({ type: 'business', leaderId: null });
  target.assets = 10000;
  const player = engine.generatePlayer({ linkedEntityId: leaderNpc.id });
  worldStore.getOrCreateRelationship(engine.WorldState, leaderNpc.id, crewMember.id, 'social').loyalty = 100;

  const out = engine.dispatchAction(player.id, {
    action: 'attempt-heist', organizationId: org.id,
    crewEntityIds: [leaderNpc.id, crewMember.id], targetOrganizationId: target.id,
  });
  assert.equal(out.result.complied, true);
  assert.deepEqual(out.result.crew.sort(), [leaderNpc.id, crewMember.id].sort());
});

test('consult-heist reaches heists.js#consultBeforeHeist through the real dispatcher, and never mutates anything', () => {
  const leaderNpc = engine.generateNPC();
  const crewMember = engine.generateNPC();
  const org = engine.generateOrganization({ type: 'gang', leaderId: leaderNpc.id });
  membership.joinOrganization(engine.WorldState, { entityId: crewMember.id, organizationId: org.id });
  const target = engine.generateOrganization({ type: 'business', leaderId: null });
  target.assets = 10000;
  const player = engine.generatePlayer({ linkedEntityId: leaderNpc.id });

  const out = engine.dispatchAction(player.id, {
    action: 'consult-heist', organizationId: org.id, targetOrganizationId: target.id,
  });
  assert.ok(out.result.consultation);
  assert.ok([leaderNpc.id, crewMember.id].includes(out.result.consultation.advisorEntityId));
  assert.equal(target.assets, 10000, 'consulting must never move a real target\'s real assets');
});

test('reveal-cache reaches hiddenCaches.js#revealCache through the real dispatcher', () => {
  const hiddenCaches = require('../server/hiddenCaches.js');
  const finder = engine.generateNPC();
  const property = engine.generateProperty({ type: 'residential', value: 100000 });
  hiddenCaches.generateHiddenCaches(engine.WorldState, { tick: 0 });
  const cacheId = engine.WorldState.hiddenCaches.length + 1;
  const keyItemName = `Dispatch Test Key ${cacheId}`;
  engine.WorldState.hiddenCaches.push({
    id: cacheId, propertyId: property.id, category: 'residential',
    keyItemName, revealed: false, claimed: false, foundBy: null, missionId: null,
  });
  engine.WorldState.barterItems = engine.WorldState.barterItems || [];
  engine.WorldState.barterItems.push({ name: keyItemName, category: 'tools', origin: 'remnant' });
  inventory.give(engine.WorldState, { entityId: finder.id, itemName: keyItemName, quantity: 1, tick: 0 });
  const player = engine.generatePlayer({ linkedEntityId: finder.id });

  const out = engine.dispatchAction(player.id, { action: 'reveal-cache', cacheId });
  assert.ok(out.result.missionId);
});

test('designate-stash-house reaches hiddenCaches.js#designateStashHouse through the real dispatcher', () => {
  const property2 = require('../server/property.js');
  const leaderNpc = engine.generateNPC();
  const org = engine.generateOrganization({ type: 'gang', leaderId: leaderNpc.id });
  const stashProperty = engine.generateProperty({ type: 'residential', value: 100000 });
  property2.recordOwnership(engine.WorldState, {
    entityId: stashProperty.id, ownerEntityId: leaderNpc.id, ownerType: 'individual', tick: 0,
  });
  const player = engine.generatePlayer({ linkedEntityId: leaderNpc.id });

  const out = engine.dispatchAction(player.id, {
    action: 'designate-stash-house', propertyId: stashProperty.id, organizationId: org.id,
  });
  assert.equal(out.result.organizationId, org.id);
});

test('assemble-party, release-from-party and assign-party-role reach party.js through the real dispatcher', () => {
  const leaderNpc = engine.generateNPC();
  const escortNpc = engine.generateNPC();
  const org = engine.generateOrganization({ type: 'business', leaderId: leaderNpc.id });
  membership.joinOrganization(engine.WorldState, { entityId: escortNpc.id, organizationId: org.id });
  worldStore.getOrCreateRelationship(engine.WorldState, leaderNpc.id, escortNpc.id, 'social').loyalty = 100;
  const player = engine.generatePlayer({ linkedEntityId: leaderNpc.id });

  const assembled = engine.dispatchAction(player.id, {
    action: 'assemble-party', organizationId: org.id, memberEntityIds: [escortNpc.id],
  });
  assert.deepEqual(assembled.result.complied, [escortNpc.id]);

  const roled = engine.dispatchAction(player.id, {
    action: 'assign-party-role', memberEntityId: escortNpc.id, role: 'scout',
  });
  assert.equal(roled.result.complied, true);

  const released = engine.dispatchAction(player.id, {
    action: 'release-from-party', memberEntityId: escortNpc.id,
  });
  assert.equal(released.result.released, escortNpc.id);
});

test('guess-fugitive-location reaches fugitives.js#guessLocation through the real dispatcher', () => {
  const perpetrator = engine.generateNPC();
  const city1 = engine.generateCity({ name: 'Dispatch Fugitive City' });
  const comm1 = engine.generateCommunity({ cityId: city1.id });
  perpetrator.communityId = comm1.id;
  const incident = {
    id: engine.WorldState.crimeIncidents.length + 900001,
    category: 'theft',
    perpetrator_entity_id: perpetrator.id,
    victim_entity_id: null,
    community_id: comm1.id,
    tick: 0,
    severity: 50,
    detail: null,
    investigated_tick: 0,
    cleared: true,
  };
  engine.WorldState.crimeIncidents.push(incident);
  engine.WorldState.groupSanctions = engine.WorldState.groupSanctions || [];
  engine.WorldState.groupSanctions.push({
    incident_id: incident.id, community_id: comm1.id, category: 'theft',
    regime: 'lawless', holder_organization_id: null, acts: [], tick: 0,
  });
  const leaderNpc = engine.generateNPC();
  const player = engine.generatePlayer({ linkedEntityId: leaderNpc.id });

  const out = engine.dispatchAction(player.id, {
    action: 'guess-fugitive-location', incidentId: incident.id, communityId: comm1.id,
  });
  assert.equal(out.result.caught, true);
});

test('guess-missing-relation-location reaches fugitives.js#guessMissingRelationLocation through the real dispatcher', () => {
  const worldStoreLib = require('../server/worldStore.js');
  const cityA = engine.generateCity({ name: 'Dispatch Relation City A' });
  const commA = engine.generateCommunity({ cityId: cityA.id });
  const cityB = engine.generateCity({ name: 'Dispatch Relation City B' });
  const commB = engine.generateCommunity({ cityId: cityB.id });
  const searcherNpc = engine.generateNPC({ communityId: commA.id });
  const relation = engine.generateNPC({ communityId: commB.id });
  worldStoreLib.getOrCreateRelationship(engine.WorldState, searcherNpc.id, relation.id, 'family');
  const player = engine.generatePlayer({ linkedEntityId: searcherNpc.id });

  const out = engine.dispatchAction(player.id, {
    action: 'guess-missing-relation-location', targetEntityId: relation.id, communityId: commB.id,
  });
  assert.equal(out.result.found, true);
});

// ---------------------------------------------------------------------------
// A player acts as themselves
// ---------------------------------------------------------------------------

test('a player cannot resolve somebody else\'s mission', () => {
  // The attack the whole design exists to stop: finish another player's
  // mission and collect for it.
  const mine = citizen();
  const theirs = citizen();
  const mission = missionWorth(250);

  engine.dispatchAction(mine.player.id, { action: 'accept-mission', missionId: mission.id });

  assert.throws(
    () => engine.dispatchAction(theirs.player.id, {
      action: 'resolve-mission', missionId: mission.id, outcome: 'completed',
    }),
    /is held by/,
  );
  assert.equal(engine.getNetWorth(theirs.npc.id), 100, 'and nothing was paid for trying');
});

test('naming an actor in the body is refused, not ignored', () => {
  // Silently dropping the field would let a caller believe they had
  // acted as somebody else and had it work. Every field that could name
  // an actor is refused by name, so the error says which one.
  const mine = citizen();
  const theirs = citizen();
  const mission = missionWorth(250);
  engine.dispatchAction(mine.player.id, { action: 'accept-mission', missionId: mission.id });

  for (const field of actions.ACTOR_FIELDS) {
    assert.throws(
      () => engine.dispatchAction(theirs.player.id, {
        action: 'resolve-mission',
        missionId: mission.id,
        outcome: 'completed',
        [field]: mine.npc.id,
      }),
      new RegExp(`acts as themselves.*${field}`, 's'),
      `${field} was not refused`,
    );
  }
  assert.equal(engine.getNetWorth(mine.npc.id), 100, 'the mission was never resolved');
});

test('a contest always includes the player who entered it', () => {
  // Otherwise a player could stage a bout between two other people and
  // have it recorded as their own.
  const mine = citizen();
  const a = engine.generateNPC();
  const result = engine.dispatchAction(mine.player.id, {
    action: 'enter-contest', opponentId: a.id, contestId: 'bout',
  });
  const entered = result.result.ratings.map((r) => r.entityId);
  assert.ok(entered.includes(mine.npc.id), 'the actor must be in their own contest');
  assert.equal(result.actorEntityId, mine.npc.id);
});

test('entering combat through the dispatcher applies real stakes; entering a house game does not', () => {
  // `contest.js` itself writes nothing — "this module decides who
  // wins, it does not pay, book, or broadcast" — and `competition.js`'s
  // tick-driven games explicitly exclude combat as the dangerous
  // discipline reserved for "a caller who means it". A player entering
  // combat through their own action is that caller.
  const mine = citizen();
  const a = engine.generateNPC();
  const fought = engine.dispatchAction(mine.player.id, {
    action: 'enter-contest', opponentId: a.id, discipline: 'combat', contestId: 'stakes-check',
  });
  assert.equal(fought.result.stakesApplied, true);
  assert.ok(fought.result.events.length > 0);

  const b = engine.generateNPC();
  const game = engine.dispatchAction(mine.player.id, {
    action: 'enter-contest', opponentId: b.id, discipline: 'wits', contestId: 'stakes-check-2',
  });
  assert.equal(game.result.stakesApplied, undefined, 'a friendly game must not carry combat stakes');
});

test('every dispatch reports which entity actually acted', () => {
  // So a caller can see that the actor was not the one they may have
  // tried to name.
  const mine = citizen();
  const out = engine.dispatchAction(mine.player.id, {
    action: 'adopt-routine', eventType: 'shift', frequency: 'daily',
  });
  assert.equal(out.actorEntityId, mine.npc.id);
  assert.equal(out.playerId, mine.player.id);
  assert.equal(out.action, 'adopt-routine');
  assert.equal(out.tick, engine.WorldState.tick);
});

// ---------------------------------------------------------------------------
// The dispatcher goes through the bound layer
// ---------------------------------------------------------------------------

test('a mission completed through the dispatcher actually pays', () => {
  // **The bug this file was written with.** The first version called
  // `missions.resolveMission` directly. That function takes a
  // `payReward` callback which `engine.js#resolveMission` supplies and
  // the raw module cannot know about — so the state machine ran
  // perfectly, the mission went to `completed`, and the money silently
  // never moved. Nothing about the mission looked wrong.
  const { npc, player } = citizen({ savings: 100 });
  const mission = missionWorth(250);

  engine.dispatchAction(player.id, { action: 'accept-mission', missionId: mission.id });
  const out = engine.dispatchAction(player.id, {
    action: 'resolve-mission', missionId: mission.id, outcome: 'completed',
  });

  assert.equal(out.result.mission.status, 'completed');
  assert.ok(out.result.paid, 'a completed mission with a reward must report a payment');
  assert.equal(out.result.paid.amount, 250);
  assert.equal(engine.getNetWorth(npc.id), 350, 'and the money has to be there afterwards');
});

test('a failed mission through the dispatcher pays nothing', () => {
  // The negative case in the same shape: a test that only ever watches
  // money arrive would pass against a dispatcher that paid every time.
  const { npc, player } = citizen({ savings: 100 });
  const mission = missionWorth(250);
  engine.dispatchAction(player.id, { action: 'accept-mission', missionId: mission.id });
  const out = engine.dispatchAction(player.id, {
    action: 'resolve-mission', missionId: mission.id, outcome: 'failed',
  });
  assert.equal(out.result.paid, null);
  assert.equal(engine.getNetWorth(npc.id), 100);
});

// ---------------------------------------------------------------------------
// Task #209 — the three non-combat resolution verbs, through the real
// dispatcher
// ---------------------------------------------------------------------------

test('resolve-mission-via-diplomacy through the dispatcher pays on a real positive outcome', () => {
  const { npc, player } = citizen({ savings: 100 });
  const counterpart = engine.generateNPC();
  const mission = missionWorth(250);
  engine.dispatchAction(player.id, { action: 'accept-mission', missionId: mission.id });

  const out = engine.dispatchAction(player.id, {
    action: 'resolve-mission-via-diplomacy', missionId: mission.id, targetEntityId: counterpart.id,
  });

  assert.equal(out.result.approach, 'diplomacy');
  assert.ok(['completed', 'failed'].includes(out.result.mission.status));
  if (out.result.mission.status === 'completed') {
    assert.ok(out.result.paid);
    assert.equal(engine.getNetWorth(npc.id), 350);
  } else {
    assert.equal(out.result.paid, null);
    assert.equal(engine.getNetWorth(npc.id), 100);
  }
});

test('resolve-mission-via-stealth and resolve-mission-via-intel are real dispatcher verbs, scoped to a real community', () => {
  const { player } = citizen({ savings: 100 });
  const community = engine.generateCommunity({ cityId: null, name: 'Resolution Target' });

  const stealthMission = missionWorth(100);
  engine.dispatchAction(player.id, { action: 'accept-mission', missionId: stealthMission.id });
  const stealthOut = engine.dispatchAction(player.id, {
    action: 'resolve-mission-via-stealth', missionId: stealthMission.id, targetCommunityId: community.id,
  });
  assert.equal(stealthOut.result.approach, 'stealth');
  assert.ok(['completed', 'failed'].includes(stealthOut.result.mission.status));

  const intelMission = missionWorth(100);
  engine.dispatchAction(player.id, { action: 'accept-mission', missionId: intelMission.id });
  const intelOut = engine.dispatchAction(player.id, {
    action: 'resolve-mission-via-intel', missionId: intelMission.id, targetCommunityId: community.id,
  });
  assert.equal(intelOut.result.approach, 'intel');
  assert.ok(['completed', 'failed'].includes(intelOut.result.mission.status));
});

test('resolve-mission-via-stealth refuses a mission held by somebody else, the same as resolve-mission', () => {
  const mine = citizen();
  const theirs = citizen();
  const community = engine.generateCommunity({ cityId: null, name: 'Resolution Target Two' });
  const mission = missionWorth(250);
  engine.dispatchAction(mine.player.id, { action: 'accept-mission', missionId: mission.id });

  assert.throws(
    () => engine.dispatchAction(theirs.player.id, {
      action: 'resolve-mission-via-stealth', missionId: mission.id, targetCommunityId: community.id,
    }),
    /is held by/,
  );
});

test('a routine adopted through the dispatcher is a real routine', () => {
  const { npc, player } = citizen();
  engine.dispatchAction(player.id, {
    action: 'adopt-routine', eventType: 'night shift', frequency: 'daily',
  });
  const schedule = engine.listScheduleEvents(npc.id);
  assert.equal(schedule.length, 1);
  assert.equal(schedule[0].event_type, 'night shift');
  // And it behaves like one: keeping it builds the habit of it.
  engine.advanceTick();
  assert.ok(engine.listHabits(npc.id).some((h) => h.habit_name === 'night shift'));
});

test('a habit practised through the dispatcher is the player\'s own', () => {
  const { npc, player } = citizen();
  const other = engine.generateNPC();
  engine.dispatchAction(player.id, { action: 'practise-habit', name: 'whittling', amount: 10 });
  assert.equal(engine.listHabits(npc.id).length, 1);
  assert.equal(engine.listHabits(other.id).length, 0, 'nobody else picked it up');
});

// ---------------------------------------------------------------------------
// Trade — barter.exchange, reachable at last
// ---------------------------------------------------------------------------

test('a quote through the dispatcher prices a real item and moves nothing', () => {
  const { player } = citizen({ savings: 1000 });
  const seller = engine.generateNPC();
  inventory.give(engine.WorldState, {
    entityId: seller.id, itemName: 'Hammer', quantity: 5, tick: engine.WorldState.tick,
  });

  const out = engine.dispatchAction(player.id, {
    action: 'trade', sellerId: seller.id, itemName: 'Hammer', quantity: 2, check: true,
  });
  assert.ok(out.result.quote.total > 0, 'a real sourced item must price above zero');
  assert.equal(
    inventory.quantityOf(engine.WorldState, seller.id, 'Hammer'), 5,
    'a quote must not move the goods',
  );
});

test('a trade through the dispatcher moves real value and the real object', () => {
  const { npc: buyerNpc, player } = citizen({ savings: 1000 });
  const seller = engine.generateNPC();
  inventory.give(engine.WorldState, {
    entityId: seller.id, itemName: 'Hammer', quantity: 5, tick: engine.WorldState.tick,
  });
  const sellerBefore = economy.getLatestFinances(engine.WorldState, seller.id);

  const out = engine.dispatchAction(player.id, {
    action: 'trade', sellerId: seller.id, itemName: 'Hammer', quantity: 2,
  });

  assert.equal(out.result.settled, true, out.result.reason);
  assert.equal(out.result.moved.moved, 2, 'the hammers themselves must move, not just the value');
  assert.equal(inventory.quantityOf(engine.WorldState, seller.id, 'Hammer'), 3);
  assert.equal(inventory.quantityOf(engine.WorldState, buyerNpc.id, 'Hammer'), 2);

  const buyerAfter = economy.getLatestFinances(engine.WorldState, buyerNpc.id);
  const sellerAfter = economy.getLatestFinances(engine.WorldState, seller.id);
  assert.equal(buyerAfter.savings, 1000 - out.result.deal.total);
  assert.equal(sellerAfter.savings, (sellerBefore?.savings ?? 0) + out.result.deal.total);
});

test('a trade refuses without a real seller who actually holds the goods', () => {
  const { player } = citizen({ savings: 1000 });
  const seller = engine.generateNPC(); // holds nothing, has no assets either
  const out = engine.dispatchAction(player.id, {
    action: 'trade', sellerId: seller.id, itemName: 'Hammer', quantity: 2,
  });
  assert.equal(out.result.settled, false);
  assert.match(out.result.reason, /holds none/);
});

test('naming an actor is refused for trade too, the same as every other action', () => {
  const { player } = citizen({ savings: 1000 });
  const seller = engine.generateNPC();
  assert.throws(
    () => engine.dispatchAction(player.id, {
      action: 'trade', sellerId: seller.id, itemName: 'Hammer', entityId: seller.id,
    }),
    /acts as themselves/,
  );
});

// ---------------------------------------------------------------------------
// Refusals
// ---------------------------------------------------------------------------

test('an unknown action is refused with the real list', () => {
  const { player } = citizen();
  assert.throws(
    () => engine.dispatchAction(player.id, { action: 'rob-the-bank' }),
    /is not an action. Available: /,
  );
});

test('an action with no name is refused, and says what is on offer', () => {
  const { player } = citizen();
  assert.throws(() => engine.dispatchAction(player.id, {}), /an action is required/);
});

test('an action is refused when a required field is missing', () => {
  const { player } = citizen();
  assert.throws(
    () => engine.dispatchAction(player.id, { action: 'resolve-mission', missionId: 1 }),
    /requires outcome/,
  );
  assert.throws(
    () => engine.dispatchAction(player.id, { action: 'adopt-routine', eventType: 'x' }),
    /requires frequency/,
  );
});

test('a player who does not exist is refused', () => {
  assert.throws(
    () => engine.dispatchAction(999999, { action: 'practise-habit', name: 'x' }),
    /no player with id/,
  );
});

// ---------------------------------------------------------------------------
// Available missions
// ---------------------------------------------------------------------------

test('available missions are the ones nobody is holding', () => {
  const { npc, player } = citizen();
  const before = engine.availableMissions(npc.id).length;
  const mission = missionWorth(100);
  assert.equal(engine.availableMissions(npc.id).length, before + 1);

  engine.dispatchAction(player.id, { action: 'accept-mission', missionId: mission.id });
  assert.equal(
    engine.availableMissions(npc.id).length, before,
    'a mission somebody has taken is not available to anybody, including its holder',
  );
});

test('status alone decides availability, because the two fields cannot disagree', () => {
  // `acceptMission` sets `status` and `assigned_entity_id` together, so
  // "available" and "held" is not a state the state machine can produce.
  // This is pinned rather than assumed because availableMissions() used
  // to carry a second filter on assigned_entity_id that could never
  // fire — deleting it broke no test, which is exactly the problem with
  // unreachable defensive code.
  const { player } = citizen();
  const mission = missionWorth(50);
  engine.dispatchAction(player.id, { action: 'accept-mission', missionId: mission.id });
  const held = engine.getMission(mission.id);
  assert.equal(held.status, 'accepted');
  assert.ok(held.assigned_entity_id != null, 'accepted and assigned move together');

  const stillAvailable = engine.listMissions({ status: 'available' })
    .filter((m) => m.assigned_entity_id != null);
  assert.deepEqual(stillAvailable, [], 'no mission is ever both available and held');
});

test('available missions are refused for an entity that does not exist', () => {
  assert.throws(() => engine.availableMissions(999999), /no entity with id/);
});

// ---------------------------------------------------------------------------
// Task #239: construction/renovation, through the real dispatcher
// ---------------------------------------------------------------------------

test('build-home reaches construction.js#constructResidentialProperty through the real dispatcher', () => {
  const property3 = require('../server/property.js');
  const city = engine.generateCity({ name: 'Dispatch Build City' });
  const community = engine.generateCommunity({ cityId: city.id });
  const { npc, player } = citizen({ savings: 100000 });
  const before = property3.getHoldings(engine.WorldState, npc.id).count;

  const out = engine.dispatchAction(player.id, {
    action: 'build-home', communityId: community.id, cityId: city.id,
  });

  assert.equal(out.result.type, 'residential');
  assert.equal(out.result.community_id, community.id);
  const after = property3.getHoldings(engine.WorldState, npc.id).count;
  assert.equal(after, before + 1, 'the real built home is a real new holding');
});

test('renovate-property reaches property.js#renovateProperty through the real dispatcher', () => {
  const { npc, player } = citizen({ savings: 100000 });
  const home = engine.generateProperty({
    type: 'residential', value: 50000, condition: 40, lifecycleStage: 'operation', occupants: [npc.id],
  });

  const out = engine.dispatchAction(player.id, {
    action: 'renovate-property', propertyId: home.id,
  });

  assert.equal(out.result.property.condition, 80, '40 + the real RENOVATION_CONDITION_GAIN (40)');
  assert.ok(out.result.cost > 0, 'a real renovation always costs something');
});

test('found-business reaches businesses.js#foundBusiness through the real dispatcher, and an optional propertyId reopens a real vacant landmark (task #194)', () => {
  const { npc, player } = citizen({ savings: 1000000 });
  // A real going wage of our own, rather than relying on whatever
  // employment other tests happen to have already left in this shared
  // WorldState -- `economy.goingWage` reads every real employment
  // record in the world, so without this a run where this test lands
  // before any real wage exists anywhere would see `foundBusiness`
  // compute a real $0 capital and refuse outright.
  const wageEmployer = engine.generateOrganization({ name: 'Wage Anchor Co', type: 'business' });
  const { npc: wageEarner } = citizen({ savings: 0 });
  economy.hireEntity(engine.WorldState, {
    entityId: wageEarner.id, employerOrganizationId: wageEmployer.id, wage: 50, position: null, tick: engine.WorldState.tick,
  });

  const station = engine.generateProperty({
    type: 'commercial', landmarkCategory: 'gas-station', value: 20000, condition: 50,
  });
  assert.equal(station.operating_organization_id, null, 'a real retail landmark starts un-operated');

  const out = engine.dispatchAction(player.id, {
    action: 'found-business', name: 'Reopened Gas Station Co', propertyId: station.id,
  });

  assert.equal(out.result.lifecycleStage, 'startup');
  const updated = (engine.WorldState.properties || []).find((p) => p.id === station.id);
  assert.equal(updated.operating_organization_id, out.result.id, 'the real station is now this new business\'s real home');
});

test('informal-hookup reaches informalUtilities.js#performHookup through the real dispatcher (task #203)', () => {
  const infrastructure = require('../server/infrastructure.js');
  const economy = require('../server/economy.js');

  const city = engine.generateCity({ name: `Hookup Dispatch City ${engine.WorldState.nextEntityId}` });
  const community = engine.generateCommunity({ cityId: city.id, name: `${city.name} Block` });
  const { npc, player } = citizen();
  npc.communityId = community.id;

  const employer = engine.generateOrganization({ name: 'Local Electric Co', type: 'business' });
  economy.hireEntity(engine.WorldState, {
    entityId: npc.id, employerOrganizationId: employer.id, wage: 20, position: 'electrician', tick: engine.WorldState.tick,
  });

  const row = infrastructure.generateInfrastructure(engine.WorldState, { cityId: city.id, type: 'electricity', condition: 70 });
  infrastructure.failInfrastructure(engine.WorldState, row, { tick: engine.WorldState.tick });
  assert.equal(infrastructure.isFailed(row), true);

  const out = engine.dispatchAction(player.id, { action: 'informal-hookup', infrastructureId: row.id });

  assert.equal(out.result.informal, true);
  assert.equal(out.result.workerEntityId, npc.id);
  assert.equal(infrastructure.isFailed(row), false);
});
