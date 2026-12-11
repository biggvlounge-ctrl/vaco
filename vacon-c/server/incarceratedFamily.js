// server/incarceratedFamily.js
//
// Task #234 — "incarcerated person's family/associates as an ongoing
// mission driver."
//
// ---------------------------------------------------------------------
// The real gap, found by reading justice.js#imprison against its own
// real siblings rather than guessing
// ---------------------------------------------------------------------
// `imprison` already writes two real consequences for the person
// going IN (ends their employment, writes their own memory and
// historical record) and `release` already reads real family
// (`characterCreation.describeFamilyTree`) for the person coming OUT
// — but nothing in between ever told a living family member they were
// gone, the exact gap task #217's `grief.notifyFamily` closed for
// DEATH and left standing for incarceration. And `penitentiary.js`'s
// own real commissary mechanic already draws down an inmate's savings
// every tick with nothing replenishing it once `imprison` ends their
// employment — a real, already-measured drain with no real inverse,
// the thirteenth standing rule's own shape, found a second time.
//
// A family member or associate SENDING that support is the honest,
// minimal "ongoing mission driver": real because it reuses the real
// commissary drain it answers, ongoing because it is offered again
// each time that drain brings the inmate back down to nothing, never
// a one-shot trigger like `missionTriggers.js`'s own hazard missions.
//
// ---------------------------------------------------------------------
// Who counts as family or an associate — real relationships only
// ---------------------------------------------------------------------
// Family is `characterCreation.describeFamilyTree`'s own real parents/
// siblings/cousins, filtered to the living — never a second family
// lookup. An associate is anyone who already holds a real
// `relationships` row with the inmate at all (`worldStore
// .findRelationship`) — a stranger with no real tie of any kind gets
// refused, the same restraint `commissionHit`'s own gating on a real
// relationship/influence value already holds for a different pair.
//
// ---------------------------------------------------------------------
// The mission itself — composed, not invented
// ---------------------------------------------------------------------
// `maybeOfferSupportMission` anchors the mission at the real
// `prison` property the conviction actually named
// (`caseRow.prison_property_id`, never a second lookup) — honestly
// skipped when the conviction named none, the same `missions
// .generateMission`'s own "about a real place or nothing" rule every
// other wrapper in this engine already holds. `resolveViaSupport`
// follows the identical real shape `missionResolution.js`'s own
// resolvers already established (task #209/#212/#229): compose one
// real mechanism into a mission outcome rather than letting the
// caller self-declare it. The real mechanism here is a plain savings
// transfer (`economy.getLatestFinances`/`generateIndividualFinances`,
// the same two functions `contracting.js#commissionHit` already
// copies rather than cross-imports, for the same per-file reason that
// file's own header gives) plus a real trust bump — reusing
// `control.SHARED_UNDERTAKING` (2) verbatim rather than inventing a
// second "one afternoon's worth of closeness" number for a
// comparably-sized real event.
//
// `SUPPORT_AMOUNT` is flagged interpretive, anchored rather than
// guessed: ten times `penitentiary.COMMISSARY_CATALOG`'s own
// highest-priced real item (`playing_cards`, 5) — enough to fund many
// more real commissary purchases, not an unrelated round number.
//
// ---------------------------------------------------------------------
// A real regression this file's own first version caused, and the fix
// ---------------------------------------------------------------------
// The first version called `economy.getLatestFinances` unconditionally
// from inside `imprison`, which now runs on every conviction in the
// whole engine — and a real share of this engine's own hand-built
// test fixtures never set `individualFinances` at all, since nothing
// had ever read it from this code path before. `savingsOf` therefore
// returns `null` — not 0 — when `worldState.individualFinances` is
// not a real array: the ninth standing rule's own "unmeasured is not
// a zero," applied a second time. `maybeOfferSupportMission` treats
// `null` as "skip," never as "this person is broke."

'use strict';

const characterCreation = require('./characterCreation.js');
const worldStore = require('./worldStore.js');
const economy = require('./economy.js');
const missions = require('./missions.js');
const control = require('./control.js');

const SUPPORT_AMOUNT = 50;
const LOW_SAVINGS_THRESHOLD = 0;

function savingsOf(worldState, entityId) {
  if (!Array.isArray(worldState.individualFinances)) return null;
  const finances = economy.getLatestFinances(worldState, entityId);
  return Number(finances?.savings ?? 0);
}

function moveSavings(worldState, entityId, delta, tick) {
  const finances = economy.getLatestFinances(worldState, entityId);
  economy.generateIndividualFinances(worldState, entityId, {
    income: finances?.income ?? 0,
    savings: Math.round(((finances?.savings ?? 0) + delta) * 100) / 100,
    debt: finances?.debt ?? 0,
    assets: finances?.assets ?? 0,
    tick,
  });
}

function livingFamilyOf(worldState, entityId) {
  const tree = characterCreation.describeFamilyTree(worldState, entityId);
  return [...tree.parents, ...tree.siblings, ...tree.cousins].filter((f) => f?.alive === true);
}

function isRealFamilyOrAssociate(worldState, senderId, inmateId) {
  if (livingFamilyOf(worldState, inmateId).some((f) => f.id === senderId)) return true;
  return worldStore.findRelationship(worldState, senderId, inmateId) !== undefined;
}

// Writes a real memory to every living real family member — the same
// shape `grief.notifyFamily` (task #217) already holds for a death,
// pointed at a sentence instead.
function notifyFamilyOfImprisonment(worldState, caseRow, tick) {
  const family = livingFamilyOf(worldState, caseRow.defendant_entity_id);
  for (const member of family) {
    worldStore.addMemory(worldState, {
      entityId: member.id,
      memoryType: 'experience',
      category: 'personal',
      description: `learned that a family member was sentenced for ${caseRow.category}`,
      importance: 60,
      emotionLevel: -60,
      relatedEntityIds: [caseRow.defendant_entity_id],
      tick,
    });
  }
}

function hasOpenSupportMissionFor(worldState, prisonPropertyId, inmateId) {
  return (worldState.missions || []).some(
    (m) => m.location_property_id === prisonPropertyId
      && (m.status === 'available' || m.status === 'accepted')
      && m.objective?.includes(`entity ${inmateId}`),
  );
}

// Real and bounded: only when the real conviction actually named a
// real prison, and only when this inmate's own real savings have
// actually run out — never offered just because somebody is inside.
function maybeOfferSupportMission(worldState, caseRow, options = {}) {
  const { tick = worldState.tick ?? 0 } = options;
  if (caseRow.prison_property_id == null) return null;
  const savings = savingsOf(worldState, caseRow.defendant_entity_id);
  if (savings === null || savings > LOW_SAVINGS_THRESHOLD) return null;
  if (hasOpenSupportMissionFor(worldState, caseRow.prison_property_id, caseRow.defendant_entity_id)) return null;

  return missions.generateMission(worldState, {
    locationId: caseRow.prison_property_id,
    objective: `entity ${caseRow.defendant_entity_id} is serving real time here with nothing left in `
      + 'their own commissary account -- a real family member or associate could send real support.',
    // No numeric reward: the real benefit here is relational (a real
    // trust bump, applied directly by `resolveViaSupport`) rather than
    // a cash payment TO the sender for spending their own money.
    reward: null,
    tick,
  });
}

function resolveViaSupport(worldState, missionId, entityId, options = {}) {
  const { tick = worldState.tick ?? 0 } = options;
  const mission = missions.getMission(worldState, missionId);
  if (!mission) throw new Error(`incarceratedFamily: no real mission with id ${missionId}.`);

  const match = /entity (\d+) is serving/.exec(mission.objective ?? '');
  if (!match) throw new Error(`incarceratedFamily: mission ${missionId} is not a real support mission.`);
  const inmateId = Number(match[1]);

  const inmate = (worldState.npcs || []).find((n) => n.id === inmateId);
  if (!inmate || inmate.status !== 'imprisoned') {
    throw new Error(`incarceratedFamily: entity ${inmateId} is not currently, really imprisoned.`);
  }

  const senderId = Number(entityId);
  if (senderId === inmateId) {
    throw new Error('incarceratedFamily: resolveViaSupport needs a real sender other than the inmate.');
  }
  if (!isRealFamilyOrAssociate(worldState, senderId, inmateId)) {
    throw new Error(`incarceratedFamily: entity ${senderId} has no real family or associate tie to ${inmateId}.`);
  }
  if (savingsOf(worldState, senderId) < SUPPORT_AMOUNT) {
    throw new Error(`incarceratedFamily: entity ${senderId} cannot afford ${SUPPORT_AMOUNT}.`);
  }

  moveSavings(worldState, senderId, -SUPPORT_AMOUNT, tick);
  moveSavings(worldState, inmateId, SUPPORT_AMOUNT, tick);
  worldStore.adjustRelationship(worldState, senderId, inmateId, 'family', {
    trust: control.SHARED_UNDERTAKING,
  });

  return missions.resolveMission(worldState, missionId, {
    outcome: 'completed',
    entityId: senderId,
    note: `entity ${senderId} sent real support to entity ${inmateId}`,
    tick,
  });
}

// The "ongoing" half: run once per tick over every real, still-serving
// case, so a fresh mission is offered again each time the real
// commissary drain this file's own header describes brings an
// inmate's own savings back down to nothing — never a flat interval
// timer, the real resource state is the trigger. `justice.js` is
// required lazily here (not at module scope) for the identical,
// already-established reason `justice.js#imprison` requires this file
// lazily: the two already reach each other through this one real call
// path.
function recheckSupportMissions(worldState, options = {}) {
  const { tick = worldState.tick ?? 0 } = options;
  // eslint-disable-next-line global-require
  const justice = require('./justice.js');
  for (const npc of worldState.npcs || []) {
    if (npc.status !== 'imprisoned') continue;
    const caseRow = justice.servingCase(worldState, npc.id);
    if (!caseRow) continue;
    maybeOfferSupportMission(worldState, caseRow, { tick });
  }
}

module.exports = {
  SUPPORT_AMOUNT,
  LOW_SAVINGS_THRESHOLD,
  livingFamilyOf,
  isRealFamilyOrAssociate,
  notifyFamilyOfImprisonment,
  maybeOfferSupportMission,
  resolveViaSupport,
  recheckSupportMissions,
};
