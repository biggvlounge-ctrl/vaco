// server/actions.js
//
// The player action dispatcher — `POST /api/players/:id/action`.
//
// ---------------------------------------------------------------------
// **Why this exists now and did not before.**
//
// server.js has carried this note since the Phase 3 routing pass:
//
//   > POST /api/players/:id/action is a "generic action dispatcher"
//   > with no specification of what actions exist. Guessing at that
//   > would invent game design, not expose it.
//
// That was correct when it was written and is obsolete now. Nothing
// about the map changed — the engine did. It has since grown a set of
// concrete verbs that a person can actually perform, each already
// built, already tested, and each with rules of its own:
//
//   accept a mission · resolve a mission · take up a routine ·
//   pick up a habit · enter a contest · resolve one of the seven Keys
//
// So this file invents no game design. It is a registry over verbs that
// already exist, which is exactly what the map asks for: "routes to the
// right Key/decision".
//
// ---------------------------------------------------------------------
// **The one property that matters: a player acts as themselves.**
//
// Every action below is performed by `player.linked_entity_id`, taken
// from the player record. The actor is NEVER read from the request
// body, and that is not a stylistic preference — the mission state
// machine enforces "only the holder can resolve a mission, because
// otherwise somebody finishes another player's mission and collects for
// it", and a dispatcher that forwarded a caller-supplied `entityId`
// would hand that check its own bypass. Anything an action needs beyond
// the actor comes from the body; the actor does not.
//
// A body that names an `entityId` is REFUSED rather than ignored.
// Silently dropping it would let a caller believe they had acted as
// somebody else and had it work.
//
// ---------------------------------------------------------------------
// **This dispatches. It does not decide — and it requires nothing.**
//
// Note the absence of imports below. The first version of this file
// required `missions.js`, `behavior.js` and `contest.js` directly, and
// that was wrong in a way that only showed up when a completed mission
// paid nothing: `engine.js#resolveMission` supplies a `payReward`
// callback that the raw `missions.resolveMission` has no way to know
// about, so calling the lower layer silently skipped the money.
//
// A dispatcher reaching past the bound layer is how it grows a second,
// disagreeing copy of the rules — which this header warned about while
// the file did it. So the verbs are INJECTED by engine.js, and
// `assertVerbsPresent()` refuses a set that is missing any of them
// rather than failing later on whichever single action nobody tried.

'use strict';

const justice = require('./justice.js');

// ---------------------------------------------------------------------------
// The registry
// ---------------------------------------------------------------------------
// Data, not a switch. Each action names the modes it is available in,
// the parameters it requires, and the one call it makes.
//
// `modes` is here because Leader and Simulation modes were deferred by
// CLAUDE.md, not because they were unimplemented details: an action
// list that silently offered a Leader verb would have advertised a
// mode nobody could enter. Leader mode reopened the scope by explicit
// instruction (see `leadership.js`'s own header) — every existing verb
// below now lists `'leader'` too, because a leader is still a person
// who can accept missions, hold meetings, adopt a routine and so on;
// `direct-mission` and `broadcast-message` are the two genuinely new
// verbs Leader mode adds, and they list `'leader'` alone, for the same
// reason this comment gave before: a citizen has no subordinates to
// direct and no outlet to broadcast through. Simulation mode is still
// deferred and still untouched.
const ACTIONS = {
  'accept-mission': {
    summary: 'Take on an available mission.',
    modes: ['citizen', 'leader'],
    requires: ['missionId'],
    verbs: ['acceptMission'],
    run: (verbs, actorId, body) => ({
      mission: verbs.acceptMission(body.missionId, actorId),
      paid: null,
    }),
  },

  'resolve-mission': {
    summary: 'Complete, fail or abandon a mission you are holding.',
    modes: ['citizen', 'leader'],
    requires: ['missionId', 'outcome'],
    verbs: ['resolveMission'],
    run: (verbs, actorId, body) => verbs.resolveMission(body.missionId, {
      outcome: body.outcome,
      // The actor, from the player record. The state machine refuses a
      // mission held by somebody else, and this is what lets it.
      entityId: actorId,
      note: body.note,
    }),
  },

  // Task #209. The mission still only ever resolves `'completed'` or
  // `'failed'` — the real outcome `missionResolution.js`'s own covert
  // or negotiated attempt produced, never a value the caller supplies.
  // `targetCommunityId` is the real place the attempt happens in, the
  // same field `send-spy` already takes.
  'resolve-mission-via-stealth': {
    summary: 'Finish a mission you are holding by sneaking it through covertly, at real risk of being caught.',
    modes: ['citizen', 'leader'],
    requires: ['missionId', 'targetCommunityId'],
    verbs: ['resolveMissionViaStealth'],
    run: (verbs, actorId, body) => verbs.resolveMissionViaStealth(body.missionId, actorId, {
      targetCommunityId: Number(body.targetCommunityId),
      range: body.range ?? 'mid',
      note: body.note ?? null,
    }),
  },

  'resolve-mission-via-intel': {
    summary: 'Finish a mission you are holding by gathering real information on a community rather than confronting anyone.',
    modes: ['citizen', 'leader'],
    requires: ['missionId', 'targetCommunityId'],
    verbs: ['resolveMissionViaIntel'],
    run: (verbs, actorId, body) => verbs.resolveMissionViaIntel(body.missionId, actorId, {
      targetCommunityId: Number(body.targetCommunityId),
      range: body.range ?? 'mid',
      note: body.note ?? null,
    }),
  },

  'resolve-mission-via-diplomacy': {
    summary: 'Finish a mission you are holding by sitting down and negotiating with the one person it actually depends on.',
    modes: ['citizen', 'leader'],
    requires: ['missionId', 'targetEntityId'],
    verbs: ['resolveMissionViaDiplomacy'],
    run: (verbs, actorId, body) => verbs.resolveMissionViaDiplomacy(body.missionId, actorId, {
      targetEntityId: Number(body.targetEntityId),
      topic: body.topic ?? null,
      note: body.note ?? null,
    }),
  },

  // Task #212. `leverageType` names which real lever: `'debt'` (a
  // real, outstanding or defaulted loan the actor themselves holds
  // against the target) or `'blackmail'` (a real, confidently-held
  // fact the actor holds about the target). Deterministic given the
  // leverage is real -- this verb decides nothing, the same way
  // `resolve-mission-via-diplomacy` decides nothing about who wins a
  // negotiation.
  'resolve-mission-via-leverage': {
    summary: 'Finish a mission you are holding by using real leverage -- a debt they owe you, '
      + 'or a fact you hold over them.',
    modes: ['citizen', 'leader'],
    requires: ['missionId', 'targetEntityId', 'leverageType'],
    verbs: ['resolveMissionViaLeverage'],
    run: (verbs, actorId, body) => verbs.resolveMissionViaLeverage(body.missionId, actorId, {
      targetEntityId: Number(body.targetEntityId),
      leverageType: body.leverageType,
      note: body.note ?? null,
    }),
  },

  // Task #234. Finish a real support mission (server/
  // incarceratedFamily.js) by actually sending the real money -- the
  // actor must be a real, living family member or associate of the
  // still-imprisoned inmate the mission names, same restraint
  // `resolve-mission-via-leverage` holds for a target that must be real.
  'resolve-mission-via-support': {
    summary: 'Finish a real support mission by sending real money to a family member or '
      + 'associate who is currently serving time.',
    modes: ['citizen', 'leader'],
    requires: ['missionId'],
    verbs: ['resolveMissionViaSupport'],
    run: (verbs, actorId, body) => verbs.resolveMissionViaSupport(body.missionId, actorId, {}),
  },

  // Task #242. The actor must really lead the initiating organization
  // -- see server/orgMergers.js's own header for why this reuses
  // `negotiate-mission-reward`'s own real negotiate-meeting machinery
  // rather than a second accept/reject formula, and why it is
  // `'negotiate'`, never `'form alliance'` (the one real purpose with
  // a real failure branch).
  'propose-org-merger': {
    summary: 'Propose merging your own organization with a real counterpart -- a real '
      + 'negotiation, not a guaranteed yes.',
    modes: ['citizen', 'leader'],
    requires: ['initiatorOrganizationId', 'counterpartOrganizationId'],
    verbs: ['proposeOrgMerger'],
    run: (verbs, actorId, body) => verbs.proposeOrgMerger(actorId, {
      initiatorOrganizationId: Number(body.initiatorOrganizationId),
      counterpartOrganizationId: Number(body.counterpartOrganizationId),
      counterpartAssetShare: body.counterpartAssetShare != null ? Number(body.counterpartAssetShare) : 0,
      note: body.note ?? null,
    }),
  },

  // Task #243. The individual half of the same real request --
  // see server/joinNegotiation.js's own header for why this reuses
  // `'negotiate'` rather than `'recruit'` (the one real purpose with
  // a real failure branch, same reasoning `propose-org-merger` above
  // already applies one level up).
  'propose-join': {
    summary: 'Propose joining a real organization on real terms -- what you bring, what role '
      + 'you want -- a real negotiation, not a guaranteed yes.',
    modes: ['citizen', 'leader'],
    requires: ['organizationId'],
    verbs: ['proposeJoin'],
    run: (verbs, actorId, body) => verbs.proposeJoin(actorId, {
      organizationId: Number(body.organizationId),
      contributionAmount: body.contributionAmount != null ? Number(body.contributionAmount) : 0,
      requestedRole: body.requestedRole ?? null,
      note: body.note ?? null,
    }),
  },

  // Task #229, second half. Only a still-`'available'` mission with a
  // real issuing organization can be countered -- see
  // missionResolution.js's own header for why this reuses
  // `resolve-mission-via-diplomacy`'s own real negotiate-meeting
  // machinery rather than a second accept/reject formula.
  'negotiate-mission-reward': {
    summary: 'Propose a different reward on a mission you have not yet taken on. The issuing '
      + 'organization\'s own leader decides, through a real negotiate meeting -- never guaranteed.',
    modes: ['citizen', 'leader'],
    requires: ['missionId', 'counterReward'],
    verbs: ['negotiateMissionReward'],
    run: (verbs, actorId, body) => verbs.negotiateMissionReward(body.missionId, actorId, {
      counterReward: Number(body.counterReward),
      note: body.note ?? null,
    }),
  },

  'adopt-routine': {
    summary: 'Add a recurring event to your own schedule.',
    modes: ['citizen', 'leader'],
    requires: ['eventType', 'frequency'],
    verbs: ['addScheduleEvent'],
    run: (verbs, actorId, body) => verbs.addScheduleEvent(actorId, {
      eventType: body.eventType,
      frequency: body.frequency,
      timeSlot: body.timeSlot,
      locationPropertyId: body.locationPropertyId ?? null,
    }),
  },

  'practise-habit': {
    summary: 'Reinforce a habit of your own, for better or worse.',
    modes: ['citizen', 'leader'],
    requires: ['name'],
    verbs: ['reinforceHabit'],
    run: (verbs, actorId, body) => verbs.reinforceHabit(actorId, body.name, {
      harmful: body.harmful,
      amount: body.amount,
      locationPropertyId: body.locationPropertyId ?? null,
    }),
  },

  // **Sitting down with people.** The spec's NPC vocabulary names
  // `negotiate` three separate times and `teach`, `recruit` and `form
  // alliance` once each, and none of the four had a home anywhere in
  // the engine — five verbs about two or more people doing something
  // together, in a simulation whose entire subject is people.
  //
  // `attendeeIds` is a list of OTHER people, and the actor is added to
  // it by the dispatcher rather than being nameable. It is not in
  // `ACTOR_FIELDS` because it does not claim to be the actor — but a
  // player who could omit themselves from their own meeting would be
  // arranging one between other people and calling it theirs, which is
  // the same mistake `enter-contest` refuses.
  'call-meeting': {
    summary: 'Sit down with people you know — to plan, negotiate, teach or recruit.',
    modes: ['citizen', 'leader'],
    requires: ['attendeeIds'],
    verbs: ['holdMeeting'],
    run: (verbs, actorId, body) => verbs.holdMeeting(actorId, {
      attendeeIds: (Array.isArray(body.attendeeIds) ? body.attendeeIds : [body.attendeeIds])
        .map(Number),
      purpose: body.purpose,
      topic: body.topic ?? null,
    }),
  },

  // **§22 Communication's own missing half.** A meeting needs everyone
  // in the same room; this reaches one named person wherever they
  // actually are, through `media.js`'s real letter/telephone channels
  // — refused rather than silently falling back to a meeting's shape
  // when a world has climbed to neither era yet.
  'send-message': {
    summary: 'Tell one specific person something you know — by letter or by phone, however far away they are.',
    modes: ['citizen', 'leader'],
    requires: ['toEntityId'],
    verbs: ['sendMessage'],
    run: (verbs, actorId, body) => verbs.sendMessage(actorId, {
      toEntityId: Number(body.toEntityId),
      subjectEntityId: body.subjectEntityId ?? null,
    }),
  },

  // **A building's past does not fix its future.** Take the Arch and
  // make it a fortress. Only an owner may — which is what gives the
  // takeover key a consequence beyond a line in the history.
  'repurpose-property': {
    summary: 'Change what a building you hold is for. Its history stays with it.',
    modes: ['citizen', 'leader'],
    requires: ['propertyId', 'toType'],
    verbs: ['repurposeProperty'],
    run: (verbs, actorId, body) => verbs.repurposeProperty(actorId, {
      propertyId: Number(body.propertyId),
      toType: body.toType,
      note: body.note ?? null,
    }),
  },

  // **The takeover key, as two verbs rather than one.**
  // `COMPOSITION_REQUIREMENTS_TRIBE_COHESION.md` splits the shapes the
  // same way: `ControlKeyComposition` is what a target requires and
  // `TakeoverAttemptResolution` is what happened. A player has to be
  // able to look before they leap — "a Tribe can meet every technical
  // requirement and still fail" is only a meaningful risk if they can
  // see the requirement first.
  'assess-takeover': {
    summary: 'See what it would take for your tribe to hold a place, and your odds -- '
      + 'optionally pooling in allied tribes.',
    modes: ['citizen', 'leader'],
    requires: ['scale', 'locationId'],
    verbs: ['assessTakeover'],
    // Task #143. `allyTribeIds` is optional and is the one real
    // exception to "the tribe is not a parameter" below it: an ally is
    // somebody else's tribe by definition, so naming one here names a
    // tribe other than the actor's own. `control.coalitionAllies` is
    // the real gate on whether naming one does anything at all.
    run: (verbs, actorId, body) => ({
      resolution: verbs.assessTakeover(actorId, {
        scale: body.scale, locationId: Number(body.locationId),
        allyTribeIds: Array.isArray(body.allyTribeIds)
          ? body.allyTribeIds.map(Number) : undefined,
      }),
    }),
  },

  'attempt-takeover': {
    summary: 'Try to take control of a place, with your tribe behind you -- '
      + 'optionally pooling in allied tribes.',
    modes: ['citizen', 'leader'],
    requires: ['scale', 'locationId'],
    verbs: ['attemptTakeover'],
    // The tribe is NOT a parameter. `engine.tribeIdFor` reads it off
    // the actor's family membership, for the same reason the actor is
    // never a parameter: a player acts as themselves, and that means
    // for their own family. `allyTribeIds` (task #143) is the real
    // exception, same reasoning as `assess-takeover` above.
    run: (verbs, actorId, body) => verbs.attemptTakeover(actorId, {
      scale: body.scale, locationId: Number(body.locationId),
      allyTribeIds: Array.isArray(body.allyTribeIds)
        ? body.allyTribeIds.map(Number) : undefined,
    }),
  },

  'build-barricade': {
    summary: 'Fortify a block your own faction holds — a real, bounded nudge toward "fortified," not an instant win.',
    modes: ['citizen', 'leader'],
    requires: ['blockId'],
    verbs: ['buildBarricade'],
    run: (verbs, actorId, body) => verbs.buildBarricade(actorId, {
      blockId: Number(body.blockId),
    }),
  },

  // Task #97 — the same `{scale, locationId}` pair `assess-takeover`
  // already requires, kept on a list. The requirements card itself is
  // never in the body here: `GET /api/players/:id/saved-locations`
  // computes it live, same shape as `survival-status`/`tutorial-progress`.
  'save-location': {
    summary: 'Bookmark a place, by scale and id, to watch its takeover-key requirements over time.',
    modes: ['citizen', 'leader'],
    requires: ['scale', 'locationId'],
    verbs: ['saveLocation'],
    run: (verbs, actorId, body) => verbs.saveLocation(actorId, {
      scale: body.scale, locationId: Number(body.locationId),
    }),
  },

  'unsave-location': {
    summary: 'Remove one of your own bookmarked locations.',
    modes: ['citizen', 'leader'],
    requires: ['savedLocationId'],
    verbs: ['unsaveLocation'],
    run: (verbs, actorId, body) => verbs.unsaveLocation(actorId, Number(body.savedLocationId)),
  },

  // **Salvage, as three verbs.** `server/salvage.js` is the one system
  // in the engine a player is meant to touch constantly rather than at
  // a turning point — you take things apart and make things all day —
  // so all three are plain and none of them takes an actor.
  //
  // Note which way round the refusals go. `make` and `break-down` throw
  // when they cannot proceed, because the player asked for a specific
  // thing; `can-make` is the one that answers "no" without throwing,
  // and it is separate for the same reason `assess-takeover` is
  // separate from `attempt-takeover` — a player has to be able to look
  // before they spend what they are carrying.
  'break-down': {
    summary: 'Take something you carry apart for what it is made of.',
    modes: ['citizen', 'leader'],
    requires: ['itemName'],
    verbs: ['breakDownItem'],
    run: (verbs, actorId, body) => verbs.breakDownItem(actorId, {
      itemName: body.itemName,
      quantity: body.quantity === undefined ? 1 : Number(body.quantity),
    }),
  },

  'strip-building': {
    summary: 'Strip an empty building for materials. It will not survive many visits. A locked one must be forced.',
    modes: ['citizen', 'leader'],
    requires: ['propertyId'],
    verbs: ['stripBuilding'],
    run: (verbs, actorId, body) => verbs.stripBuilding(actorId, {
      propertyId: Number(body.propertyId),
      force: body.force === true,
    }),
  },

  'lock-property': {
    summary: 'Lock a real property you occupy, staff, or own.',
    modes: ['citizen', 'leader'],
    requires: ['propertyId'],
    verbs: ['lockProperty'],
    run: (verbs, actorId, body) => verbs.lockProperty(actorId, { propertyId: Number(body.propertyId) }),
  },

  'unlock-property': {
    summary: 'Unlock a real property you occupy, staff, or own.',
    modes: ['citizen', 'leader'],
    requires: ['propertyId'],
    verbs: ['unlockProperty'],
    run: (verbs, actorId, body) => verbs.unlockProperty(actorId, { propertyId: Number(body.propertyId) }),
  },

  // Task #239, by direct instruction: "construction and building
  // houses." Wraps the real, already-built `construction.
  // constructResidentialProperty` directly -- the same real
  // eligibility (no property owned yet, real savings covering the
  // real terrain-adjusted cost) `runConstruction`'s own passive per-
  // tick draw already checks, now reachable on demand rather than by
  // chance alone.
  'build-home': {
    summary: 'Build a new home in a real community, financed from your own savings.',
    modes: ['citizen', 'leader'],
    requires: ['communityId'],
    verbs: ['buildHome'],
    run: (verbs, actorId, body) => verbs.buildHome(actorId, {
      communityId: Number(body.communityId),
      cityId: body.cityId == null ? null : Number(body.cityId),
    }),
  },

  // "Doing homework [home repairs]... remodeling" -- the active half
  // of maintenance. See `property.renovateProperty`'s own header for
  // why neither the condition gain nor the cost is invented.
  'renovate-property': {
    summary: 'Repair/remodel a real property you occupy, staff, or own, financed from your own savings.',
    modes: ['citizen', 'leader'],
    requires: ['propertyId'],
    verbs: ['renovateProperty'],
    run: (verbs, actorId, body) => verbs.renovateProperty(actorId, { propertyId: Number(body.propertyId) }),
  },

  // **Searching a landmark for what is in it.** The other half of
  // `strip-building`: salvage takes a building apart for what it is
  // MADE of, this carries out what it HELD. A library is worth
  // searching and worth nothing to a scrapper.
  'search-location': {
    summary: 'Search a landmark for what is still inside it.',
    modes: ['citizen', 'leader'],
    requires: ['propertyId'],
    verbs: ['searchLocation'],
    run: (verbs, actorId, body) => verbs.searchLocation(actorId, {
      propertyId: Number(body.propertyId),
    }),
  },

  // **`weapons.js`'s manufacturing gate, the player-facing half.** Real
  // business employment as `MANUFACTURING_OCCUPATION`, a real era
  // reached, one real bounded batch — see that file's own header for
  // why ammunition does not craft through `make-thing`'s ordinary loop.
  'manufacture-ammunition': {
    summary: 'Produce a bounded batch of ammunition, if you work at a real manufacturing business and the world has reached the industrial era.',
    modes: ['citizen', 'leader'],
    requires: ['ammoName'],
    verbs: ['manufactureAmmunition'],
    run: (verbs, actorId, body) => verbs.manufactureAmmunition(actorId, { ammoName: body.ammoName }),
  },

  // **`companions.js`'s real gap — task #186.** A real dog or cat,
  // carry-capacity-gated (task #34) the same way `search-location`'s
  // own book pickup already is -- see that file's own header for why a
  // dog also helps deter theft against you and a cat does not.
  'adopt-companion': {
    summary: 'Take in a real dog or cat as a companion -- a dog also helps deter theft against you.',
    modes: ['citizen', 'leader'],
    requires: ['type'],
    verbs: ['adoptCompanion'],
    run: (verbs, actorId, body) => verbs.adoptCompanion(actorId, { type: body.type }),
  },

  // **`contacts.js#findOrCreateContact`'s player-facing half.** Real
  // existing friends/classmates/associates/family are searched first;
  // a new one is only ever generated when none qualifies — see that
  // file's own header for the worked example this closes (a cousin
  // outside the player's home city standing in for a real distribution
  // contact) and why "outside home region" is honestly scoped to the
  // CITY, the one geography grain this engine actually generates more
  // than one of.
  // **`bluff.js`'s three real verbs** — see that file's own header for
  // why `assess-threat` never reveals the real `isFunctioningFirearm`
  // ground truth and why `call-bluff` has two deterministic, real
  // branches rather than a second invented draw.
  intimidate: {
    summary: 'Brandish the firearm you have equipped, real or empty, to make someone afraid of you.',
    modes: ['citizen', 'leader'],
    requires: ['targetId'],
    verbs: ['intimidate'],
    run: (verbs, actorId, body) => verbs.intimidate(actorId, { targetId: Number(body.targetId) }),
  },

  'assess-threat': {
    summary: 'Check how afraid you currently are of someone, without finding out whether their threat is real.',
    modes: ['citizen', 'leader'],
    requires: ['targetId'],
    verbs: ['assessThreat'],
    run: (verbs, actorId, body) => verbs.assessThreat(actorId, { targetId: Number(body.targetId) }),
  },

  'call-bluff': {
    summary: 'Challenge someone\'s threat for real. If they are actually armed, this goes badly; if not, their standing with you falls.',
    modes: ['citizen', 'leader'],
    requires: ['targetId'],
    verbs: ['callBluff'],
    run: (verbs, actorId, body) => verbs.callBluff(actorId, { targetId: Number(body.targetId) }),
  },

  // **`dialogue.js#interactWith` — task #96, universal NPC
  // interaction.** Any real living NPC, never only ones a mission or
  // encounter already names.
  'talk-to': {
    summary: 'Talk to any real person -- their real mood, occupation, and tone toward you, plus anything they genuinely know that is news to you.',
    modes: ['citizen', 'leader'],
    requires: ['npcEntityId'],
    verbs: ['talkTo'],
    run: (verbs, actorId, body) => verbs.talkTo(actorId, { npcEntityId: Number(body.npcEntityId) }),
  },

  'ask-around': {
    summary: 'Ask around your own neighbourhood for whatever anybody there really knows about someone -- the most confident real rumor among your neighbours, or nothing at all if nobody does.',
    modes: ['citizen', 'leader'],
    requires: ['subjectEntityId'],
    verbs: ['askAround'],
    run: (verbs, actorId, body) => verbs.askAround(actorId, { subjectEntityId: Number(body.subjectEntityId) }),
  },

  'find-contact': {
    summary: 'Find a real friend, classmate, associate or family member matching what you need -- or, failing that, meet somebody new who fits.',
    modes: ['citizen', 'leader'],
    requires: [],
    verbs: ['findOrCreateContact'],
    run: (verbs, actorId, body) => verbs.findOrCreateContact(actorId, {
      relationshipTypes: body.relationshipTypes,
      outsideHomeCity: !!body.outsideHomeCity,
    }),
  },

  'make-thing': {
    summary: 'Make something from the materials you carry.',
    modes: ['citizen', 'leader'],
    requires: ['product'],
    verbs: ['makeThing', 'canMakeThing'],
    run: (verbs, actorId, body) => (
      body.check === true
        ? { check: verbs.canMakeThing(actorId, { product: body.product }) }
        : verbs.makeThing(actorId, { product: body.product })
    ),
  },

  // Task #133's real gap: `produce.harvest` had no player-facing verb
  // at all — `canMakeThing`'s own check-flag shape immediately above,
  // for the other half of "producible" (land/water/animal rather than
  // held materials).
  harvest: {
    summary: 'Grow, raise, catch or gather a real primary-produce item where you already are.',
    modes: ['citizen', 'leader'],
    requires: ['name'],
    verbs: ['harvest', 'canHarvest'],
    run: (verbs, actorId, body) => (
      body.check === true
        ? { check: verbs.canHarvest(actorId, { name: body.name }) }
        : verbs.harvest(actorId, { name: body.name })
    ),
  },

  // Task #190. A corporation act, leader-only -- "patented-seed
  // agribusiness control restricting real farming." See
  // agribusiness.js's own header for why this reuses `harvest`'s own
  // real occupation/tier/skill gates rather than duplicating them.
  'patent-seed': {
    summary: 'Patent a real crop\'s seed for your own corporation -- requires leading it.',
    modes: ['leader'],
    requires: ['corporationId', 'cropName'],
    verbs: ['patentSeed'],
    run: (verbs, actorId, body) => verbs.patentSeed(actorId, {
      corporationId: Number(body.corporationId),
      cropName: body.cropName,
    }),
  },

  // Task #190. Pays the real seed-patent royalty out of your own real
  // savings (shortfall becomes real debt, never refused outright) --
  // the real alternative to employment at the patent holder.
  'purchase-seed-license': {
    summary: 'Pay a real royalty for a real, patented crop\'s seed, out of your own real savings.',
    modes: ['citizen', 'leader'],
    requires: ['cropName'],
    verbs: ['purchaseSeedLicense'],
    run: (verbs, actorId, body) => verbs.purchaseSeedLicense(actorId, {
      cropName: body.cropName,
    }),
  },

  // **§24, the player-facing half.** `knowledge.study()` has moved real
  // traits — the field's skill, Literacy, Self-Taught Aptitude — since
  // the file that built it, and nothing ever let a player trigger it.
  // `source`/`field` name one of `knowledge.sourcesFor`'s own real
  // candidates (a book you carry, a library in your city, somebody
  // nearby who holds a trade) — validated against what this entity can
  // actually reach right now, same posture `generateMission` already
  // holds for an artifact or location: never trust a caller-declared
  // pair, confirm it against real state first.
  study: {
    summary: 'Study from a book you carry, a place in your city, or somebody nearby.',
    modes: ['citizen', 'leader'],
    requires: ['source', 'field'],
    verbs: ['studySource'],
    run: (verbs, actorId, body) => verbs.studySource(actorId, {
      source: body.source, field: body.field, teacherId: body.teacherId ?? null,
    }),
  },

  // **§26/§27/§28, the player-facing half.** `barter.exchange` moves
  // real value and a real held object between two entities and has
  // been reachable by nobody since it was written — no route, no
  // verb, `study`'s own gap one file over. `check` is the same
  // look-before-you-spend flag `make-thing` already carries: a quote
  // (`quoteTrade`/`barter.agreedPrice`) costs nothing, a trade
  // (`tradeWith`/`barter.exchange`) can fail for real reasons
  // (savings, what the seller actually holds) and returns why.
  trade: {
    summary: 'Trade with somebody nearby for what they hold — or check the price first.',
    modes: ['citizen', 'leader'],
    requires: ['sellerId', 'itemName'],
    verbs: ['tradeWith', 'quoteTrade'],
    run: (verbs, actorId, body) => (
      body.check === true
        ? {
          quote: verbs.quoteTrade(actorId, {
            sellerId: body.sellerId, itemName: body.itemName, quantity: body.quantity,
          }),
        }
        : verbs.tradeWith(actorId, {
          sellerId: body.sellerId, itemName: body.itemName, quantity: body.quantity,
        })
    ),
  },

  // **`investments` — genuinely unbuilt rather than deferred until
  // this.** Real money the actor already holds, moved into a named
  // target's own capital. `category` is the schema's own enum
  // (`investments.js.CATEGORIES`); an organization target grows its
  // real `assets` and starts paying a real, bounded dividend back
  // each tick, proportional to the actor's own stake.
  invest: {
    summary: 'Put money you hold into a business, a person\'s education, or another real target.',
    modes: ['citizen', 'leader'],
    requires: ['targetEntityId', 'category', 'amount'],
    verbs: ['investInTarget'],
    run: (verbs, actorId, body) => verbs.investInTarget(actorId, {
      targetEntityId: body.targetEntityId, category: body.category, amount: body.amount,
    }),
  },

  'enter-contest': {
    summary: 'Compete against a named opponent.',
    modes: ['citizen', 'leader'],
    requires: ['opponentId'],
    verbs: ['resolveContest'],
    run: (verbs, actorId, body) => verbs.resolveContest({
      // The actor is always a participant. A player cannot enter a
      // contest between two other people and have it count as theirs.
      participantIds: [actorId, Number(body.opponentId)],
      discipline: body.discipline,
      contestId: body.contestId ?? null,
    }),
  },

  'found-business': {
    summary: 'Found a real business -- real startup capital moved from your own real savings, '
      + 'your own first real job at it, quitting any existing job to do it. An optional '
      + 'propertyId reopens a real, currently-unoperated landmark (a derelict gas station, '
      + 'say) as this new business\'s own real home instead of leaving it placeless.',
    modes: ['citizen', 'leader'],
    requires: ['name'],
    verbs: ['foundBusiness'],
    run: (verbs, actorId, body) => verbs.foundBusiness(actorId, {
      name: body.name,
      propertyId: body.propertyId != null ? Number(body.propertyId) : null,
    }),
  },

  'produce-marijuana': {
    summary: 'Grow and harvest a real batch of marijuana -- real gang membership required, no cartel '
      + 'connection needed.',
    modes: ['citizen', 'leader'],
    requires: [],
    verbs: ['produceMarijuana'],
    run: (verbs, actorId) => verbs.produceMarijuana(actorId),
  },

  'convert-crack': {
    summary: 'Convert your real held cocaine into crack cocaine -- a domestic conversion, no cartel '
      + 'connection needed.',
    modes: ['citizen', 'leader'],
    requires: [],
    verbs: ['convertCrack'],
    run: (verbs, actorId) => verbs.convertCrack(actorId),
  },

  'import-substance': {
    summary: "Import a real cartel-sourced substance -- requires your own real organization's earned "
      + 'cartel connection.',
    modes: ['citizen', 'leader'],
    requires: ['substanceName'],
    verbs: ['importSubstance'],
    run: (verbs, actorId, body) => verbs.importSubstance(actorId, body.substanceName),
  },

  'deal-drugs': {
    summary: 'Deal a real held substance on the street right now -- real gang soldier/associate tier '
      + 'required, rather than waiting on the random per-tick sweep.',
    modes: ['citizen', 'leader'],
    requires: ['itemName'],
    verbs: ['dealDrugs'],
    run: (verbs, actorId, body) => verbs.dealDrugs(actorId, { itemName: body.itemName, quantity: body.quantity }),
  },

  'demand-tribute': {
    summary: 'Demand tribute from a real, specific business your own organization genuinely holds '
      + 'ground over -- right now, rather than waiting on the random per-tick sweep.',
    modes: ['citizen', 'leader'],
    requires: ['factionOrganizationId', 'targetOrganizationId'],
    verbs: ['demandTribute'],
    run: (verbs, actorId, body) => verbs.demandTribute(actorId, {
      factionOrganizationId: Number(body.factionOrganizationId),
      targetOrganizationId: Number(body.targetOrganizationId),
    }),
  },

  // Task #120. `policing.investigate`'s own header already names this
  // exact gap: "Exported so a scenario or a player action can close
  // one directly." No investigator id is taken from the body -- the
  // actor must hold a real, active officer post themselves, the same
  // gate `investigateIncident` re-checks against `employmentRecords`.
  'investigate-incident': {
    summary: 'Close a real, uninvestigated crime incident yourself -- you must hold a real, '
      + 'active officer post.',
    modes: ['citizen', 'leader'],
    requires: ['incidentId'],
    verbs: ['investigateIncident'],
    run: (verbs, actorId, body) => verbs.investigateIncident(actorId, {
      incidentId: Number(body.incidentId),
    }),
  },

  // Task #120's "real local law-making mechanic." Leader-only -- a
  // citizen holds no government seat to legislate from. Jurisdiction
  // is optional and, if given, must be a real city inside this
  // government's own real scope (`enactLocalLaw` re-checks via
  // `politics.scopeCitiesOf`); omitted, the law is world-wide and
  // requires a real civilization-scoped government, the identical
  // rule `runLegislation`'s own tick-driven draw already follows.
  'enact-law': {
    summary: 'Enact a real law for your own government -- within its own real jurisdiction, '
      + 'not the automatic tick-driven draw.',
    modes: ['leader'],
    requires: ['governmentOrganizationId', 'category'],
    verbs: ['enactLocalLaw'],
    run: (verbs, actorId, body) => verbs.enactLocalLaw(actorId, {
      governmentOrganizationId: Number(body.governmentOrganizationId),
      category: body.category,
      description: body.description ?? null,
      jurisdictionCityId: body.jurisdictionCityId != null ? Number(body.jurisdictionCityId) : null,
    }),
  },

  'repeal-law': {
    summary: 'Repeal a real, active law -- only within your own government\'s own real jurisdiction.',
    modes: ['leader'],
    requires: ['governmentOrganizationId', 'lawId'],
    verbs: ['repealLocalLaw'],
    run: (verbs, actorId, body) => verbs.repealLocalLaw(actorId, {
      governmentOrganizationId: Number(body.governmentOrganizationId),
      lawId: Number(body.lawId),
    }),
  },

  // Task #140. A government act, leader-only -- a real levy against
  // every real resident of this government's own jurisdiction, at a
  // flagged interpretive rate. See fiscalPolicy.js's own header.
  'collect-tax': {
    summary: 'Levy a real tax against every resident of your own government\'s real jurisdiction.',
    modes: ['leader'],
    requires: ['governmentOrganizationId'],
    verbs: ['collectTax'],
    run: (verbs, actorId, body) => verbs.collectTax(actorId, {
      governmentOrganizationId: Number(body.governmentOrganizationId),
    }),
  },

  // Task #140. Gated on a real, active officer post (re-checked by
  // `fiscalPolicy.issueTicket` itself) and a real camera-covered
  // property -- "a digital ticket sent through your phone/cameras."
  'issue-ticket': {
    summary: 'Issue a real civil fine against someone caught at a real camera-covered property -- '
      + 'requires holding a real, active officer post.',
    modes: ['citizen', 'leader'],
    requires: ['violatorEntityId', 'governmentOrganizationId', 'propertyId', 'infraction'],
    verbs: ['issueTicket'],
    run: (verbs, actorId, body) => verbs.issueTicket(actorId, {
      violatorEntityId: Number(body.violatorEntityId),
      governmentOrganizationId: Number(body.governmentOrganizationId),
      propertyId: Number(body.propertyId),
      infraction: body.infraction,
    }),
  },

  // Task #141. A government act, leader-only -- economy.hireEntity
  // has never had a consent gate, so the real contribution here is
  // the political cost (see conscription.js's own header): the
  // conscripted resident's own real belief about this government
  // moves, feeding the existing computeApproval/assessRevolutions
  // substrate rather than a second opinion system.
  'conscript-labor': {
    summary: 'Force a real resident of your own jurisdiction into a real farm/business job -- '
      + 'moves their own real opinion of your government.',
    modes: ['leader'],
    requires: ['governmentOrganizationId', 'targetEntityId', 'employerOrganizationId'],
    verbs: ['conscriptLabor'],
    run: (verbs, actorId, body) => verbs.conscriptLabor(actorId, {
      governmentOrganizationId: Number(body.governmentOrganizationId),
      targetEntityId: Number(body.targetEntityId),
      employerOrganizationId: Number(body.employerOrganizationId),
      wage: body.wage != null ? Number(body.wage) : 0,
      position: body.position ?? null,
    }),
  },

  // Task #190. A government act, leader-only -- "fishing restriction/
  // taxation," the real, documented shape every U.S. state's own
  // fishing-licence requirement already takes. See agribusiness.js's
  // own header.
  'restrict-fishing': {
    summary: 'Require a real fishing licence within your own government\'s real jurisdiction.',
    modes: ['leader'],
    requires: ['governmentOrganizationId'],
    verbs: ['restrictFishing'],
    run: (verbs, actorId, body) => verbs.restrictFishing(actorId, {
      governmentOrganizationId: Number(body.governmentOrganizationId),
    }),
  },

  // Task #190. Pays the real fishing-licence fee out of your own real
  // savings (shortfall becomes real debt) to the restricting
  // government's own real treasury -- the taxation half.
  'purchase-fishing-license': {
    summary: 'Pay a real fishing-licence fee to a government\'s own real treasury, out of your own real savings.',
    modes: ['citizen', 'leader'],
    requires: ['governmentOrganizationId'],
    verbs: ['purchaseFishingLicense'],
    run: (verbs, actorId, body) => verbs.purchaseFishingLicense(actorId, {
      governmentOrganizationId: Number(body.governmentOrganizationId),
    }),
  },

  // Task #142. A government act, leader-only -- politics.enactLaw
  // already does everything a new policy needs (real jurisdiction,
  // real population belief shift via favourability); see
  // weaponsPolicy.js's own header for why this reuses it directly.
  'enact-gun-ban': {
    summary: 'Enact a real firearm-possession ban for your own government -- moves the real '
      + 'population\'s opinion of you.',
    modes: ['leader'],
    requires: ['governmentOrganizationId'],
    verbs: ['enactGunBan'],
    run: (verbs, actorId, body) => verbs.enactGunBan(actorId, {
      governmentOrganizationId: Number(body.governmentOrganizationId),
      jurisdictionCityId: body.jurisdictionCityId != null ? Number(body.jurisdictionCityId) : null,
    }),
  },

  // Task #142. Gated on a real, active officer post (re-checked by
  // `weaponsPolicy.enforceGunBan` itself) and a real, visibly equipped
  // firearm -- records one real 'gun'-category incident and hands it
  // to the existing crime/justice chain, never a parallel reaction.
  'enforce-gun-ban': {
    summary: 'Charge someone visibly carrying a real firearm inside a city your government has '
      + 'really banned them in -- requires holding a real, active officer post.',
    modes: ['citizen', 'leader'],
    requires: ['targetEntityId', 'propertyId'],
    verbs: ['enforceGunBan'],
    run: (verbs, actorId, body) => verbs.enforceGunBan(actorId, {
      targetEntityId: Number(body.targetEntityId),
      propertyId: Number(body.propertyId),
    }),
  },

  // Task #144. `membership.joinOrganization` has never had a consent
  // gate of its own -- real, free, generic over every real
  // organization, not scoped to a "migrating" group specifically,
  // because the underlying function draws no such distinction.
  // `migrationDynamics.largeMigratingGroups` is the real discovery
  // step pointing a player at a real, worthwhile `organizationId`
  // here; `attempt-takeover`/`assess-takeover` (`scale:
  // 'organization'`) is the real, already-existing way to go on to
  // lead one.
  'join-organization': {
    summary: 'Join a real organization -- including a real, currently-migrating one.',
    modes: ['citizen', 'leader'],
    requires: ['organizationId'],
    verbs: ['joinOrganization'],
    run: (verbs, actorId, body) => verbs.joinOrganization(actorId, {
      organizationId: Number(body.organizationId),
      role: body.role ?? null,
    }),
  },

  // Task #145. `infrastructure.failInfrastructure` already exists for
  // exactly this -- "so a scenario can fail something deliberately" --
  // and had never been wired to a verb. A leader does not personally
  // do this; a real subordinate ("chaos agent") is directed, gated on
  // their own real loyalty (`leadership.complianceDraw`), the same
  // compliance shape `party.assembleParty` already uses.
  'direct-sabotage': {
    summary: 'Direct a real subordinate to sabotage a real piece of infrastructure your government '
      + 'controls -- leader-only, gated on the subordinate\'s own real loyalty.',
    modes: ['leader'],
    requires: ['governmentOrganizationId', 'agentEntityId', 'infrastructureId'],
    verbs: ['directSabotage'],
    run: (verbs, actorId, body) => verbs.directSabotage(actorId, {
      governmentOrganizationId: Number(body.governmentOrganizationId),
      agentEntityId: Number(body.agentEntityId),
      infrastructureId: Number(body.infrastructureId),
    }),
  },

  // Task #203. A real, currently-employed plumber/electrician acting
  // personally -- never a directed subordinate, the opposite of
  // direct-sabotage above -- clears one real city's own real outage
  // early, informally, rather than waiting on `advanceInfrastructure`'s
  // own real repair timer.
  'informal-hookup': {
    summary: 'Clear a real water or electricity outage early, off the books, as a real plumber or '
      + 'electrician -- gated on genuinely holding that real post.',
    modes: ['citizen', 'leader'],
    requires: ['infrastructureId'],
    verbs: ['performHookup'],
    run: (verbs, actorId, body) => verbs.performHookup(actorId, {
      infrastructureId: Number(body.infrastructureId),
    }),
  },

  // Task #140. Real prison labor -- the inmate is never the actor
  // here (`actions.js`'s own dispatcher already refuses every action
  // from an imprisoned player), so this is staff-assigned: the actor
  // must hold a real, active guard/warden post at this prison.
  'assign-prison-labor': {
    summary: 'Assign a real, currently serving inmate to produce a real product -- requires '
      + 'holding a real, active guard/warden post at this prison.',
    modes: ['citizen', 'leader'],
    requires: ['inmateEntityId', 'prisonPropertyId'],
    verbs: ['assignPrisonLabor'],
    run: (verbs, actorId, body) => verbs.assignPrisonLabor(actorId, {
      inmateEntityId: Number(body.inmateEntityId),
      prisonPropertyId: Number(body.prisonPropertyId),
    }),
  },

  // Task #123: the defensive half. Citizen or leader, because any
  // real owner/occupant/staff member can wire up their own property --
  // `installCamera` re-checks the identical real `property.canLock`
  // authorization `lockProperty` already uses, plus a held, real
  // `security_camera` item (consumed on use).
  'install-camera': {
    summary: 'Install a real security camera at a property you actually control -- requires '
      + 'holding one.',
    modes: ['citizen', 'leader'],
    requires: ['propertyId'],
    verbs: ['installCamera'],
    run: (verbs, actorId, body) => verbs.installCamera(actorId, {
      propertyId: Number(body.propertyId),
    }),
  },

  // The intrusion half. Deliberately no ownership requirement here --
  // see server/surveillance.js's own header for why.
  'disable-camera': {
    summary: 'Disable a real, installed camera at any property -- no ownership required, the '
      + 'same as breaking in.',
    modes: ['citizen', 'leader'],
    requires: ['propertyId'],
    verbs: ['disableCamera'],
    run: (verbs, actorId, body) => verbs.disableCamera(actorId, {
      propertyId: Number(body.propertyId),
    }),
  },

  // The other intrusion half -- a direct reuse of `heists.stakeOut`,
  // never a second intel mechanism. See server/surveillance.js.
  'exploit-camera': {
    summary: 'Hijack a target\'s own real, working camera into a real stakeout against the '
      + 'organization it watches.',
    modes: ['citizen', 'leader'],
    requires: ['propertyId'],
    verbs: ['exploitCamera'],
    run: (verbs, actorId, body) => verbs.exploitCamera(actorId, {
      propertyId: Number(body.propertyId),
    }),
  },

  // Task #134: a real physical telephone fixture at a real property
  // you control -- the identical real `property.canLock` authorization
  // `installCamera` already re-checks, plus a held, real `telephone`
  // item (consumed on use).
  'install-telephone': {
    summary: 'Install a real telephone at a property you actually control -- requires '
      + 'holding one.',
    modes: ['citizen', 'leader'],
    requires: ['propertyId'],
    verbs: ['installTelephone'],
    run: (verbs, actorId, body) => verbs.installTelephone(actorId, {
      propertyId: Number(body.propertyId),
    }),
  },

  // Task #221. No leadership seat required -- residency is the real
  // authorization, the same posture task #220's `post-flyer` already
  // took for the same real-world reason. See communityPower.js's own
  // header for why this is community-scale, not a property fixture.
  'install-community-power': {
    summary: 'Install a real generator or solar panel array for your own community -- requires '
      + 'holding one and actually living there. Idempotent: refused once the community already '
      + 'has an operational installation.',
    modes: ['citizen', 'leader'],
    requires: ['communityId', 'type'],
    verbs: ['installCommunityPower'],
    run: (verbs, actorId, body) => verbs.installCommunityPower(actorId, {
      communityId: Number(body.communityId),
      type: body.type,
    }),
  },

  // Task #191. Leader-only, real elite/corporate power -- see
  // wiretapping.js's own header for the cited history behind that
  // gate. Deliberately NO ownership check on the target property, the
  // same `surveillance.disableCamera` posture: a wiretap is placed on
  // somebody ELSE's real, already-installed telephone line.
  'install-wiretap': {
    summary: 'Tap a real, already-installed telephone line -- requires leading a real '
      + 'government or corporation, and holding a real wiretap device.',
    modes: ['leader'],
    requires: ['propertyId'],
    verbs: ['installWiretap'],
    run: (verbs, actorId, body) => verbs.installWiretap(actorId, {
      propertyId: Number(body.propertyId),
    }),
  },

  'remove-wiretap': {
    summary: 'Remove a real, already-installed wiretap from a telephone line.',
    modes: ['citizen', 'leader'],
    requires: ['propertyId'],
    verbs: ['removeWiretap'],
    run: (verbs, actorId, body) => verbs.removeWiretap(actorId, {
      propertyId: Number(body.propertyId),
    }),
  },

  'apply-hold': {
    summary: 'Apply a real choke, knee-on-neck, or arm hold to a named opponent -- a live, '
      + 'round-by-round pressure bar (contest.resolveHold), not an instant result.',
    modes: ['citizen', 'leader'],
    requires: ['victimId', 'technique'],
    verbs: ['applyHold'],
    run: (verbs, actorId, body) => verbs.applyHold(actorId, {
      victimId: Number(body.victimId),
      technique: body.technique,
      contestId: body.contestId ?? null,
    }),
  },

  // -- Leader mode's two genuinely new verbs — see leadership.js's own
  // header for the full design and why each one is NOT guaranteed to
  // succeed just because the actor holds the seat.

  'direct-mission': {
    // `organizationId` is deliberately not in `requires` any more --
    // leadership.js's own organization-free path (influence.js) needs
    // none. Omitted here means omitted there; this dispatcher still
    // decides nothing, it only stops forcing a `Number(undefined)`
    // (NaN) through where leadership.js wants a real `null`.
    summary: 'Order a subordinate onto a real mission -- your own organization\'s real member, or anyone you hold real influence over.',
    modes: ['leader'],
    requires: ['subordinateEntityId'],
    verbs: ['directMission'],
    run: (verbs, actorId, body) => verbs.directMission(actorId, {
      organizationId: body.organizationId != null ? Number(body.organizationId) : null,
      subordinateEntityId: Number(body.subordinateEntityId),
      objective: body.objective ?? null,
      reward: body.reward ?? null,
      artifactId: body.artifactId != null ? Number(body.artifactId) : null,
      locationId: body.locationId != null ? Number(body.locationId) : null,
    }),
  },

  'assign-role': {
    summary: 'Assign one of your own real people -- an organization member or a family member '
      + 'you head -- to a real, named task rather than a mission.',
    modes: ['citizen', 'leader'],
    requires: ['subordinateEntityId', 'role'],
    verbs: ['assignRole'],
    run: (verbs, actorId, body) => verbs.assignRole(actorId, {
      organizationId: body.organizationId != null ? Number(body.organizationId) : null,
      familyId: body.familyId != null ? Number(body.familyId) : null,
      subordinateEntityId: Number(body.subordinateEntityId),
      role: body.role,
    }),
  },

  'reveal-cache': {
    summary: 'Open a real hidden cache you hold the real key to, really have an architect\'s own '
      + 'knowledge to find, or have genuinely heard about by word of mouth.',
    modes: ['citizen', 'leader'],
    requires: ['cacheId'],
    verbs: ['revealCache'],
    run: (verbs, actorId, body) => verbs.revealCache(actorId, { cacheId: Number(body.cacheId) }),
  },

  'designate-stash-house': {
    summary: 'Mark a real property your own real people actually hold as your organization\'s '
      + 'or family\'s stash house.',
    modes: ['citizen', 'leader'],
    requires: ['propertyId'],
    verbs: ['designateStashHouse'],
    run: (verbs, actorId, body) => verbs.designateStashHouse(actorId, {
      propertyId: Number(body.propertyId),
      organizationId: body.organizationId != null ? Number(body.organizationId) : null,
      familyId: body.familyId != null ? Number(body.familyId) : null,
    }),
  },

  'consult-heist': {
    summary: 'Ask your own real org or family who knows this best, and what the real odds would '
      + 'be against a real target -- before committing to attempt-heist.',
    modes: ['citizen', 'leader'],
    requires: ['targetOrganizationId'],
    verbs: ['consultBeforeHeist'],
    run: (verbs, actorId, body) => ({
      consultation: verbs.consultBeforeHeist(actorId, {
        organizationId: body.organizationId != null ? Number(body.organizationId) : null,
        familyId: body.familyId != null ? Number(body.familyId) : null,
        targetOrganizationId: Number(body.targetOrganizationId),
        crewEntityIds: Array.isArray(body.crewEntityIds) ? body.crewEntityIds.map(Number) : null,
      }),
    }),
  },

  'attempt-heist': {
    summary: 'Send a real crew (2-4 of your own people matter most) to rob a real organization\'s '
      + 'own real assets.',
    modes: ['citizen', 'leader'],
    requires: ['crewEntityIds', 'targetOrganizationId'],
    verbs: ['attemptHeist'],
    run: (verbs, actorId, body) => verbs.attemptHeist(actorId, {
      organizationId: body.organizationId != null ? Number(body.organizationId) : null,
      familyId: body.familyId != null ? Number(body.familyId) : null,
      crewEntityIds: Array.isArray(body.crewEntityIds) ? body.crewEntityIds.map(Number) : [],
      targetOrganizationId: Number(body.targetOrganizationId),
    }),
  },

  'assemble-party': {
    summary: 'Gather real members of your organization or family into a standing escort that '
      + 'travels with you until released -- each complies or refuses on their own real loyalty.',
    modes: ['citizen', 'leader'],
    requires: ['memberEntityIds'],
    verbs: ['assembleParty'],
    run: (verbs, actorId, body) => verbs.assembleParty(actorId, {
      organizationId: body.organizationId != null ? Number(body.organizationId) : null,
      familyId: body.familyId != null ? Number(body.familyId) : null,
      memberEntityIds: Array.isArray(body.memberEntityIds) ? body.memberEntityIds.map(Number) : [],
    }),
  },

  'release-from-party': {
    summary: 'Release a real member of your own standing escort.',
    modes: ['citizen', 'leader'],
    requires: ['memberEntityId'],
    verbs: ['releaseFromParty'],
    run: (verbs, actorId, body) => verbs.releaseFromParty(actorId, Number(body.memberEntityId)),
  },

  'assign-party-role': {
    summary: 'Give a real member of your own standing escort a role -- '
      + 'routes through the same real leadership.assignRole an ordinary org/family member gets.',
    modes: ['citizen', 'leader'],
    requires: ['memberEntityId', 'role'],
    verbs: ['assignPartyRole'],
    run: (verbs, actorId, body) => verbs.assignPartyRole(
      actorId, Number(body.memberEntityId), body.role,
    ),
  },

  'apply-recommended-split': {
    summary: 'Assign each real member of your own party the real tactical approach type the AI '
      + 'advisor (GET /api/entities/:id/recommend-split) recommended for them -- routes through '
      + 'the real party.assignPartyRole/leadership.assignRole chain, one real compliance draw per person.',
    modes: ['citizen', 'leader'],
    requires: ['groups'],
    verbs: ['applyRecommendedSplit'],
    run: (verbs, actorId, body) => verbs.applyRecommendedSplit(actorId, { groups: body.groups }),
  },

  'guess-fugitive-location': {
    summary: 'Guess where a real at-large fugitive is right now -- correct catches them through the '
      + 'real justice.js chain; wrong gives them one real, bounded chance to run again. '
      + 'See GET /api/fugitives and GET /api/fugitives/:incidentId/clue.',
    modes: ['citizen', 'leader'],
    requires: ['incidentId', 'communityId'],
    verbs: ['guessFugitiveLocation'],
    run: (verbs, actorId, body) => verbs.guessFugitiveLocation(
      actorId, Number(body.incidentId), Number(body.communityId),
    ),
  },

  'guess-missing-relation-location': {
    summary: 'Guess where a real family member or contact you have lost touch with is right now -- '
      + 'no justice consequence either way; a wrong guess costs nothing and never relocates them. '
      + 'See GET /api/entities/:id/missing-relations.',
    modes: ['citizen', 'leader'],
    requires: ['targetEntityId', 'communityId'],
    verbs: ['guessMissingRelationLocation'],
    run: (verbs, actorId, body) => verbs.guessMissingRelationLocation(
      actorId, Number(body.targetEntityId), Number(body.communityId),
    ),
  },

  // **`fugitives.js`'s own "Party integration" half** -- cover as many
  // real candidate communities as you have real people (yourself plus
  // your real party, `party.partyOf`) to send, in one real attempt,
  // rather than guessing one at a time. One real correctness check and
  // at most one real flight draw either way -- see that file's own
  // header for why N guesses never means N independent flight rolls.
  'guess-fugitive-location-with-party': {
    summary: 'Cover several real candidate communities at once for a real at-large fugitive, one real '
      + 'person per place (yourself plus your real party) -- correct catches them through the real '
      + 'justice.js chain; wrong gives them one real, bounded chance to run again.',
    modes: ['citizen', 'leader'],
    requires: ['incidentId', 'communityIds'],
    verbs: ['guessFugitiveLocationWithParty'],
    run: (verbs, actorId, body) => verbs.guessFugitiveLocationWithParty(
      actorId, Number(body.incidentId),
      Array.isArray(body.communityIds) ? body.communityIds.map(Number) : [],
    ),
  },

  'guess-missing-relation-location-with-party': {
    summary: 'Cover several real candidate communities at once for a real family member or contact you '
      + 'have lost touch with, one real person per place (yourself plus your real party) -- no justice '
      + 'consequence either way.',
    modes: ['citizen', 'leader'],
    requires: ['targetEntityId', 'communityIds'],
    verbs: ['guessMissingRelationLocationWithParty'],
    run: (verbs, actorId, body) => verbs.guessMissingRelationLocationWithParty(
      actorId, Number(body.targetEntityId),
      Array.isArray(body.communityIds) ? body.communityIds.map(Number) : [],
    ),
  },

  'send-spy': {
    summary: 'Send a real member of your organization or family to listen, infiltrate or watch a '
      + 'real community -- a range (close/mid/far), a stance (low_profile/close_watch/'
      + 'deep_infiltration), and optionally a specific organization to infiltrate.',
    modes: ['citizen', 'leader'],
    requires: ['spyEntityId', 'targetCommunityId'],
    verbs: ['sendSpy'],
    run: (verbs, actorId, body) => verbs.sendSpy(actorId, {
      organizationId: body.organizationId != null ? Number(body.organizationId) : null,
      familyId: body.familyId != null ? Number(body.familyId) : null,
      spyEntityId: Number(body.spyEntityId),
      targetCommunityId: Number(body.targetCommunityId),
      targetOrganizationId: body.targetOrganizationId != null ? Number(body.targetOrganizationId) : null,
      range: body.range ?? 'mid',
      stance: body.stance ?? 'close_watch',
    }),
  },

  // Task #211. `factType` optional -- naming one asks for a specific
  // real kind of fact (e.g. `'hidden_cache'`); omitted, the most
  // confident real fact the target personally holds is the one that
  // moves. Needs a real, already-positive `keys.feelingToward` from
  // the target toward the actor first -- this verb builds none of
  // that relationship itself, the same way `apply-hold` builds none
  // of the fight that led to a real loser.
  'attempt-honeypot': {
    summary: 'Use a real relationship someone already has with you to get them to give up '
      + 'something they personally know.',
    modes: ['citizen', 'leader'],
    requires: ['targetEntityId'],
    verbs: ['attemptHoneypot'],
    run: (verbs, actorId, body) => verbs.attemptHoneypot(actorId, {
      targetEntityId: Number(body.targetEntityId),
      factType: body.factType ?? null,
    }),
  },

  // Task #192. Leader-only, real elite power -- the acting entity
  // must actually lead the named real government or corporation
  // (checked inside `eliteOperations.js` itself). Deliberately NOT
  // every citizen verb's `call-meeting`: an outsider cannot attend,
  // and the meeting needs a real, secured bunker to be held in at
  // all. See that file's own header.
  'hold-secret-meeting': {
    summary: 'Call a real secret meeting of your own government\'s or corporation\'s own members, at '
      + 'its own real, secured bunker.',
    modes: ['leader'],
    requires: ['organizationId', 'attendeeEntityIds'],
    verbs: ['holdSecretMeeting'],
    run: (verbs, actorId, body) => verbs.holdSecretMeeting(actorId, {
      organizationId: Number(body.organizationId),
      attendeeEntityIds: (Array.isArray(body.attendeeEntityIds) ? body.attendeeEntityIds : [body.attendeeEntityIds])
        .map(Number),
      purpose: body.purpose ?? 'plan',
    }),
  },

  // Task #192. A direct reuse of the real `direct-mission` verb's own
  // mechanism (`leadership.directMission`), scoped to a real elite
  // organization's own internal business, anchored at its own real
  // bunker rather than a player-named site.
  'assign-internal-mission': {
    summary: 'Direct a real member of your own government or corporation on its own internal '
      + 'business, anchored at its own real, secured bunker.',
    modes: ['leader'],
    requires: ['organizationId', 'subordinateEntityId'],
    verbs: ['assignInternalMission'],
    run: (verbs, actorId, body) => verbs.assignInternalMission(actorId, {
      organizationId: Number(body.organizationId),
      subordinateEntityId: Number(body.subordinateEntityId),
      objective: body.objective ?? null,
      reward: body.reward ?? null,
    }),
  },

  // Task #192. A thin wrapper over the real `send-spy` mechanism --
  // see `eliteOperations.js`'s own header for why nothing here
  // competes with its real detection math.
  'discover-secret-activity': {
    summary: 'Send a real spy from your own organization or family to learn whether a real elite '
      + 'organization has recently held a real secret meeting or run a real internal mission.',
    modes: ['citizen', 'leader'],
    requires: ['targetOrganizationId', 'spyEntityId'],
    verbs: ['discoverSecretActivity'],
    run: (verbs, actorId, body) => verbs.discoverSecretActivity(actorId, {
      targetOrganizationId: Number(body.targetOrganizationId),
      spyEntityId: Number(body.spyEntityId),
      organizationId: body.organizationId != null ? Number(body.organizationId) : null,
      familyId: body.familyId != null ? Number(body.familyId) : null,
      targetCommunityId: body.targetCommunityId != null ? Number(body.targetCommunityId) : null,
      range: body.range ?? 'mid',
    }),
  },

  'broadcast-message': {
    summary: 'Put a real fact in front of your own outlet\'s audience.',
    modes: ['leader'],
    requires: ['organizationId', 'factContent'],
    verbs: ['broadcastMessage'],
    run: (verbs, actorId, body) => verbs.broadcastMessage(actorId, {
      organizationId: Number(body.organizationId),
      factContent: body.factContent,
      factType: body.factType ?? 'known',
      subjectEntityId: body.subjectEntityId != null ? Number(body.subjectEntityId) : null,
      communityId: body.communityId != null ? Number(body.communityId) : null,
      cityId: body.cityId != null ? Number(body.cityId) : null,
      channel: body.channel ?? null,
    }),
  },

  // Task #220. No organization and no leadership seat required -- a
  // flyer or a poster needs neither in real life, and media.js's own
  // `bulletin` channel has never required one either. See
  // media.js#postFlyer's own header.
  'post-flyer': {
    summary: 'Post a real flyer or poster to your own community\'s bulletin board -- a missing-'
      + 'person notice, a wanted poster, a recruitment flyer. Needs no media organization and no '
      + 'leadership seat.',
    modes: ['citizen', 'leader'],
    requires: ['factContent'],
    verbs: ['postFlyer'],
    run: (verbs, actorId, body) => verbs.postFlyer(actorId, {
      factContent: body.factContent,
      factType: body.factType ?? 'known',
      subjectEntityId: body.subjectEntityId != null ? Number(body.subjectEntityId) : null,
    }),
  },

  // Tasks #184/#225: a real leader draws a named, reusable coordinated
  // play -- who defends which real property, how aggressively, to
  // what end -- then runs it. See plays.js's own header.
  'draw-play': {
    summary: 'Draw up a named, reusable play: real subordinates assigned to real positions, each with '
      + 'an aggression level (light/medium/aggressive) and an intent (education/defense/offense). '
      + 'An optional opponentEntityId on a defense/offense position is a real, named personnel '
      + 'matchup -- resolved through the real contest resolver when the position is actually run. '
      + 'How many positions a play can hold scales with your own real influence. For an organization '
      + '(not a family), "aggressive" additionally requires the organization\'s own real readiness '
      + '(power and cohesion, plays.readinessOf) to meet a measured threshold -- a weak or fractured '
      + 'organization cannot draw it.',
    modes: ['leader'],
    requires: ['name', 'assignments'],
    verbs: ['drawPlay'],
    run: (verbs, actorId, body) => verbs.drawPlay(actorId, {
      name: body.name,
      organizationId: body.organizationId != null ? Number(body.organizationId) : null,
      familyId: body.familyId != null ? Number(body.familyId) : null,
      assignments: Array.isArray(body.assignments) ? body.assignments.map((a) => ({
        subordinateEntityId: Number(a.subordinateEntityId),
        locationPropertyId: Number(a.locationPropertyId),
        aggression: a.aggression,
        intent: a.intent,
        opponentEntityId: a.opponentEntityId != null ? Number(a.opponentEntityId) : null,
      })) : [],
    }),
  },

  'run-play': {
    summary: 'Call a previously drawn play. Every assigned subordinate gets their own real compliance '
      + 'draw against their loyalty to you -- never guaranteed, and reported per-position.',
    modes: ['leader'],
    requires: ['playId'],
    verbs: ['runPlay'],
    run: (verbs, actorId, body) => verbs.runPlay(actorId, Number(body.playId)),
  },

  // Task #216: a real post-encounter disposition choice, following a
  // real contest.resolveContest loss (task #137). See disposition.js's
  // own header.
  'capture-entity': {
    summary: 'Take a real defeated or submitted opponent captive -- never someone who fled.',
    modes: ['citizen', 'leader'],
    requires: ['capturedEntityId', 'loserOutcome'],
    verbs: ['captureEntity'],
    run: (verbs, actorId, body) => verbs.captureEntity(actorId, {
      capturedEntityId: Number(body.capturedEntityId),
      loserOutcome: body.loserOutcome,
    }),
  },

  'dispose-of-capture': {
    summary: 'Decide a real captive\'s fate: recruit, exile, hold in custody, or release.',
    modes: ['citizen', 'leader'],
    requires: ['captureId', 'disposition'],
    verbs: ['disposeOfCapture'],
    run: (verbs, actorId, body) => verbs.disposeOfCapture(actorId, Number(body.captureId), {
      disposition: body.disposition,
      organizationId: body.organizationId != null ? Number(body.organizationId) : null,
      toCommunityId: body.toCommunityId != null ? Number(body.toCommunityId) : null,
      toPropertyId: body.toPropertyId != null ? Number(body.toPropertyId) : null,
    }),
  },

  // Task #229, first half: a real interrogation of a real, currently-
  // open captive about a real crime incident -- a reliability tier on
  // what it produces, never a coin. See interrogation.js's own header.
  'interrogate-captive': {
    summary: 'Question a real captive about a real crime incident. Reports a real reliability '
      + 'tier (confirmed/false/refused) on whatever it produces -- never ground truth handed over free.',
    modes: ['citizen', 'leader'],
    requires: ['captureId', 'incidentId'],
    verbs: ['interrogateCaptive'],
    run: (verbs, actorId, body) => verbs.interrogateCaptive(actorId, {
      captureId: Number(body.captureId),
      incidentId: Number(body.incidentId),
      method: body.method ?? 'rapport',
    }),
  },

  // Task #210. `loserId`/`loserOutcome` are the real, already-resolved
  // result of `enter-contest` (combat) or `apply-hold` -- this verb
  // decides what happens next, never whether the fight was won.
  // `'incapacitate'` is `capture-entity` under this one shared
  // directive name; `'wound'`/`'kill'` are the two real outcomes that
  // verb never covered.
  'direct-fight': {
    summary: 'Decide what happens to a real, already-defeated opponent: wound them, take them '
      + 'captive, or kill them.',
    modes: ['citizen', 'leader'],
    requires: ['loserId', 'loserOutcome', 'directive'],
    verbs: ['directFight'],
    run: (verbs, actorId, body) => verbs.directFight(actorId, {
      loserId: Number(body.loserId),
      loserOutcome: body.loserOutcome,
      directive: body.directive,
    }),
  },

  // **`travel.js`'s real player-facing half** — Oregon Trail-style
  // group travel: a real haversine distance between two real cities at
  // a real, cited historical pace, consuming real food/water from
  // whatever the leader and their own real party (`party.partyOf`)
  // actually carry. `roundTrip: true` turns around at the destination
  // and comes home, closing `migration.js`'s own declared "nothing
  // returns somebody to where they came from" gap. See that file's own
  // header for the full design.
  'begin-journey': {
    summary: 'Set out overland for a real city with your own real party (if you have one) -- real '
      + 'food/water consumed per day, real risk of not making it, real resettlement on arrival '
      + 'unless roundTrip is set, in which case the group comes back home instead.',
    modes: ['citizen', 'leader'],
    requires: ['destinationCityId'],
    verbs: ['beginJourney'],
    run: (verbs, actorId, body) => verbs.beginJourney(actorId, {
      destinationCityId: Number(body.destinationCityId),
      roundTrip: !!body.roundTrip,
      vehicleType: body.vehicleType ?? null,
    }),
  },

  // **`vehicles.js`'s own two genuinely new real actions** — crafting
  // a new car/motorcycle/scooter already goes through `make-thing`
  // (they are real `salvage.js` PRODUCTS); see that file's own header
  // for why theft and restoration are not.
  'steal-vehicle': {
    summary: 'Attempt to steal a real car, motorcycle or scooter a specific real person currently '
      + 'holds -- a real chance from your own real robbery aptitude, a real named technique either '
      + 'way, and a real crime.js incident on success.',
    modes: ['citizen', 'leader'],
    requires: ['victimEntityId', 'vehicleType'],
    verbs: ['stealVehicle'],
    run: (verbs, actorId, body) => verbs.stealVehicle(actorId, Number(body.victimEntityId), body.vehicleType),
  },

  'restore-vehicle': {
    summary: 'Repair a real vehicle you already hold, from real salvaged materials -- the same real '
      + 'mechanic Tier-3/Technology gate building one from scratch needs, at half the materials.',
    modes: ['citizen', 'leader'],
    requires: ['vehicleType'],
    verbs: ['restoreVehicle'],
    run: (verbs, actorId, body) => verbs.restoreVehicle(actorId, body.vehicleType),
  },

  // **`camps.js`'s real player-facing half** — off-grid wilderness
  // camps: woods, caves, lakes. `cave` requires a real, already-
  // generated cave-system/natural-formation landmark; `woods` checks
  // this community's own real land-cover class when one exists;
  // `lake` is honestly ungated, since no real signal for it exists in
  // this registry. See that file's own header.
  'establish-camp': {
    summary: 'Set up a real off-grid camp (woods, cave, or lake) in a community, with your own '
      + 'real party if you have one -- a cave camp needs a real cave/natural-formation landmark '
      + 'there, a woods camp is checked against real land-cover data where it exists.',
    modes: ['citizen', 'leader'],
    requires: ['communityId', 'campType'],
    verbs: ['establishCamp'],
    run: (verbs, actorId, body) => verbs.establishCamp(actorId, {
      communityId: Number(body.communityId),
      campType: body.campType,
    }),
  },

  'join-camp': {
    summary: 'Join an existing real camp -- a free act, not a persuasion draw.',
    modes: ['citizen', 'leader'],
    requires: ['campId'],
    verbs: ['joinCamp'],
    run: (verbs, actorId, body) => verbs.joinCamp(actorId, Number(body.campId)),
  },

  'leave-camp': {
    summary: 'Leave the real camp you are currently at.',
    modes: ['citizen', 'leader'],
    requires: [],
    verbs: ['leaveCamp'],
    run: (verbs, actorId) => verbs.leaveCamp(actorId),
  },

  'break-camp': {
    summary: 'Strike a real camp you founded, for everyone still there.',
    modes: ['citizen', 'leader'],
    requires: ['campId'],
    verbs: ['breakCamp'],
    run: (verbs, actorId, body) => verbs.breakCamp(actorId, Number(body.campId)),
  },

  // **`casino.js`'s real staked wagering — see that file's own header
  // for why this is a separate mechanic from `contest.js`'s stakes-
  // free `precision`/`wits` house games, under CLAUDE.md's own
  // standing override of the gambling/casino compliance gate.**
  'place-wager': {
    summary: 'Place a real wager (roulette, blackjack, or slots) at an operating casino, staking your own real savings.',
    modes: ['citizen', 'leader'],
    requires: ['propertyId', 'game', 'stake'],
    verbs: ['placeWager'],
    run: (verbs, actorId, body) => verbs.placeWager(actorId, {
      propertyId: Number(body.propertyId),
      game: body.game,
      stake: Number(body.stake),
    }),
  },

  // **`casino.js#attemptInsideJob` — task #65's own "inside jobs."**
  // The actor is the real requester; `insiderEntityId` names the real
  // casino employee being approached, never implying the actor
  // already controls them.
  'attempt-inside-job': {
    summary: 'Approach a real employee of an operating casino to skim from the house before any takeover is attempted -- gated on their real loyalty toward you.',
    modes: ['citizen', 'leader'],
    requires: ['propertyId', 'insiderEntityId'],
    verbs: ['attemptInsideJob'],
    run: (verbs, actorId, body) => verbs.attemptInsideJob(actorId, {
      propertyId: Number(body.propertyId),
      insiderEntityId: Number(body.insiderEntityId),
    }),
  },

  // **`loanSharking.js` — task #66's loan-sharking half.** The actor
  // is always the real lender; `requires` real soldier/associate gang
  // standing, enforced inside `issueLoan` itself.
  'issue-loan': {
    summary: 'Lend a real amount at a real predatory vig to a borrower -- requires real street-level gang standing.',
    modes: ['citizen', 'leader'],
    requires: ['borrowerEntityId', 'principal'],
    verbs: ['issueLoan'],
    run: (verbs, actorId, body) => verbs.issueLoan(actorId, {
      borrowerEntityId: Number(body.borrowerEntityId),
      principal: Number(body.principal),
    }),
  },

  // Collection and enforcement are two separate verbs, the same
  // "assess, then attempt" split `assess-takeover`/`attempt-takeover`
  // already established -- a lender collects first, and only escalates
  // to real enforcement violence once a collection has actually come
  // up short.
  'collect-debt': {
    summary: 'Attempt to collect on a real loan -- paid in full if the borrower really can, a real partial payment (and real debt) otherwise.',
    modes: ['citizen', 'leader'],
    requires: ['loanId'],
    verbs: ['collectDebt'],
    run: (verbs, actorId, body) => verbs.collectDebt(actorId, { loanId: Number(body.loanId) }),
  },

  'enforce-collection': {
    summary: 'Send real enforcement violence after a loan already in real default.',
    modes: ['citizen', 'leader'],
    requires: ['loanId'],
    verbs: ['enforceCollection'],
    run: (verbs, actorId, body) => verbs.enforceCollection(actorId, { loanId: Number(body.loanId) }),
  },

  // **`loanSharking.js` — the street-bookmaking half.** The actor is
  // always the real bettor, watching from outside the contest --
  // `contestantIds` deliberately does not share `enter-contest`'s own
  // `participantIds` name, since that name means "the actor is always
  // one of these," the opposite of what a bet's two contestants are
  // here. `bookieEntityId` names the real street-level gang operator
  // taking the bet.
  'place-street-bet': {
    summary: 'Bet on a real contest through an unlicensed street bookie -- real contest.js odds, shaded by the bookie\'s own standard vig.',
    modes: ['citizen', 'leader'],
    requires: ['bookieEntityId', 'contestantIds', 'pickedEntityId', 'stake'],
    verbs: ['placeStreetBet'],
    run: (verbs, actorId, body) => verbs.placeStreetBet(actorId, {
      bookieEntityId: Number(body.bookieEntityId),
      contestantIds: (body.contestantIds || []).map(Number),
      pickedEntityId: Number(body.pickedEntityId),
      stake: Number(body.stake),
      discipline: body.discipline,
      contestId: body.contestId ?? null,
    }),
  },
};

const ACTION_NAMES = Object.keys(ACTIONS);

// The actor is never named by the caller. Listed explicitly so the
// refusal below can say WHICH field was the problem.
const ACTOR_FIELDS = ['entityId', 'entity_id', 'actorId', 'participantIds'];

function listActions(mode = 'citizen') {
  return ACTION_NAMES
    .filter((name) => ACTIONS[name].modes.includes(mode))
    .map((name) => ({
      action: name,
      summary: ACTIONS[name].summary,
      requires: ACTIONS[name].requires,
    }));
}

// ---------------------------------------------------------------------------
// dispatch()
// ---------------------------------------------------------------------------
// Every verb any action names, so a set can be checked once rather
// than per-action.
const REQUIRED_VERBS = [...new Set(
  Object.values(ACTIONS).flatMap((a) => a.verbs),
)].sort();

function assertVerbsPresent(verbs) {
  const missing = REQUIRED_VERBS.filter((v) => typeof verbs?.[v] !== 'function');
  if (missing.length) {
    throw new Error(
      `dispatchAction was given a verb set missing: ${missing.join(', ')}. `
      + 'Actions call the ENGINE\'s bound functions, never the modules underneath — '
      + 'calling the module directly is what made a completed mission pay nothing.',
    );
  }
}

function dispatchAction(worldState, playerId, body = {}, verbs) {
  assertVerbsPresent(verbs);
  const player = (worldState.players || []).find((p) => p.id === Number(playerId));
  if (!player) throw new Error(`no player with id ${playerId}`);

  const { action } = body;
  if (!action) {
    throw new Error(
      `an action is required — one of: ${listActions(player.mode).map((a) => a.action).join(', ')}`,
    );
  }

  const spec = ACTIONS[action];
  if (!spec) {
    throw new Error(
      `"${action}" is not an action. Available: ${ACTION_NAMES.join(', ')}`,
    );
  }
  if (!spec.modes.includes(player.mode)) {
    throw new Error(
      `"${action}" is not available in ${player.mode} mode (it needs one of: ${spec.modes.join(', ')})`,
    );
  }

  // Refused, not ignored. See the header: a caller who supplies an
  // actor and has it silently dropped believes they acted as somebody
  // else and that it worked.
  const smuggled = ACTOR_FIELDS.filter((f) => body[f] !== undefined);
  if (smuggled.length) {
    throw new Error(
      `a player acts as themselves — remove ${smuggled.join(', ')}. `
      + `This action is performed by entity ${player.linked_entity_id}, from the player record.`,
    );
  }

  const missing = spec.requires.filter((field) => body[field] === undefined || body[field] === null);
  if (missing.length) {
    throw new Error(`"${action}" requires ${missing.join(', ')}`);
  }

  // **A player serving a sentence cannot act.** `npcs.status` gained
  // `imprisoned` with server/justice.js, and without this check the one
  // person in the world with a keyboard would be the only one for whom
  // being convicted changed nothing: every NPC loses their job, their
  // routine and their place in the household, while the player accepts
  // missions and enters contests from a cell.
  //
  // Refused with the reason and the release tick rather than a bare
  // error, because "why can I not do anything" is the question this
  // will be asked.
  const actor = (worldState.npcs || []).find((n) => n.id === player.linked_entity_id);
  if (actor && actor.status === 'imprisoned') {
    const serving = justice.servingCase(worldState, actor.id);
    const releaseAt = serving
      ? Number(serving.charged_tick) + Number(serving.sentence_ticks)
      : null;
    throw new Error(
      `entity ${actor.id} is serving a sentence${serving ? ` for ${serving.category}` : ''} `
      + `and cannot act${releaseAt === null ? '' : ` until tick ${releaseAt}`}.`,
    );
  }

  const actorId = player.linked_entity_id;
  const result = spec.run(verbs, actorId, body);

  return {
    playerId: player.id,
    action,
    actorEntityId: actorId,
    tick: worldState.tick,
    result,
  };
}

// ---------------------------------------------------------------------------
// Every registered action must actually be callable, checked at require
// time. A `run` pointing at a function that no longer exists would fail
// only when somebody tried that one action — and the whole point of a
// registry is that nothing enumerates it by hand.
// ---------------------------------------------------------------------------
function assertActionsAreReal() {
  const bad = [];
  for (const [name, spec] of Object.entries(ACTIONS)) {
    if (typeof spec.run !== 'function') bad.push(`${name}: run is not a function`);
    if (!Array.isArray(spec.requires)) bad.push(`${name}: requires must be a list`);
    if (!Array.isArray(spec.modes) || !spec.modes.length) bad.push(`${name}: no modes`);
    if (!spec.summary) bad.push(`${name}: no summary — the action list is a player-facing menu`);
    if (!Array.isArray(spec.verbs) || !spec.verbs.length) {
      bad.push(`${name}: names no verbs, so nothing checks its wiring`);
    }
  }
  if (bad.length) throw new Error(`actions.js registry is malformed:\n  ${bad.join('\n  ')}`);
}

assertActionsAreReal();

module.exports = {
  ACTIONS,
  ACTION_NAMES,
  ACTOR_FIELDS,
  REQUIRED_VERBS,
  listActions,
  dispatchAction,
  assertVerbsPresent,
  assertActionsAreReal,
};
