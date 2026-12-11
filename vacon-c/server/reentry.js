// server/reentry.js
//
// Task #233 — "mass prison release neighborhood-impact mission
// (federal/state cohort returns)."
//
// ---------------------------------------------------------------------
// The real gap, and the one this deliberately does NOT build
// ---------------------------------------------------------------------
// `justice.js`'s own header is explicit and already closed off the
// obvious wrong build: "Prison capacity... nothing here can overflow,
// queue or release early for want of a cell... Adding an eleventh
// infrastructure type on a guess would put an invented capacity
// underneath every incarceration statistic." So a "mass release"
// here is never an invented overcrowding/consent-decree mechanic —
// there is no real capacity number to react to, and this file adds
// none.
//
// What IS real, and unread until now: `justice.js#runJustice` already
// fixes `sentence_ticks` per CATEGORY (`SENTENCE_TICKS[category]`),
// and releases a case the instant `tick - charged_tick` reaches it.
// Anyone convicted of the SAME category on the SAME tick is therefore
// already, structurally, guaranteed to be released on the identical
// future tick — a real cohort the engine has been producing the whole
// time, reported on by nothing. `politics.LAW_CATEGORIES` is its own
// header's "straight from the schema comments — not invented, and not
// extended," so this does not add a "clemency" or "decarceration" law
// category either; there is no new government power here, only a
// detector over an existing one.
//
// `detectReleaseCohorts` reads `runJustice`'s own real `'release'`
// events for the tick just run and groups them by the released
// person's own `npcs.communityId` — their real home, untouched by
// `imprison`/`release` throughout the sentence, exactly what
// `characterCreation.describeFamilyTree`-style reasoning already
// treats as "where somebody actually is from." A cohort is any real
// group of two or more — the smallest number the word "cohort" can
// honestly mean, not a guessed "big" threshold calibrated against
// nothing (the seventeenth standing rule's own caution against a
// fitted cutoff, applied here as "don't invent one at all" rather than
// "measure one").
//
// ---------------------------------------------------------------------
// The mission itself — a real location, a real statistic, cited
// research for DIRECTION only
// ---------------------------------------------------------------------
// `maybeTriggerReentryCohortMission` anchors the mission at a real
// `government-building` property — `roguePolice.js`'s own exact
// lookup shape, preferring one IN the affected community and falling
// back to one elsewhere in the same city (the twenty-eighth standing
// rule's own "some infrastructure is community-level, some is
// city-wide" lesson, applied to a building instead of a capacity
// number). A community with no real government building anywhere in
// its city gets no mission at all — the same honest-absence posture
// every other trigger in `missionTriggers.js` already holds for "there
// is no real place for this to be about."
//
// The objective text reports `areaStats.statsFor`'s own real,
// already-computed `employmentRate` for the affected community rather
// than inventing a second employment metric — the identical reuse
// `caseFileFor`/`suspectsFor` (task #230) just took over
// `crime.attributionOf` and `relationships`. Research on concentrated
// prisoner reentry (e.g. the Urban Institute's own work on returning
// populations clustering into a small number of neighborhoods, straining
// the same local services at once) is cited for DIRECTION only — more
// simultaneous returns means more real local strain — never for a
// magnitude grafted onto `employmentRate`, which stays exactly what
// `areaStats.js` already measures it to be.

'use strict';

const missions = require('./missions.js');
const areaStats = require('./areaStats.js');

const MINIMUM_COHORT_SIZE = 2;
const MISSION_REENTRY_COHORT_REWARD = 40;

function governmentBuildingFor(worldState, communityId) {
  const properties = worldState.properties || [];
  const inCommunity = properties.find(
    (p) => p.landmark_category === 'government-building' && p.community_id === communityId,
  );
  if (inCommunity) return inCommunity;

  const community = (worldState.communities || []).find((c) => c.id === communityId);
  if (!community) return null;
  return properties.find(
    (p) => p.landmark_category === 'government-building' && p.city_id === community.city_id,
  ) ?? null;
}

// `releaseEvents` is whatever `justice.runJustice` returned for the
// tick that was just run — never re-derived from `courtCases`, so this
// can never re-count a release from an earlier tick.
function detectReleaseCohorts(worldState, releaseEvents) {
  const byCommunity = new Map();
  for (const event of releaseEvents || []) {
    if (event.type !== 'release') continue;
    const entityId = event.affected_entity_ids?.[0];
    if (entityId == null) continue;
    const npc = (worldState.npcs || []).find((n) => n.id === entityId);
    const communityId = npc?.communityId;
    if (communityId === null || communityId === undefined) continue;
    if (!byCommunity.has(communityId)) byCommunity.set(communityId, []);
    byCommunity.get(communityId).push(entityId);
  }

  const cohorts = [];
  for (const [communityId, entityIds] of byCommunity) {
    if (entityIds.length >= MINIMUM_COHORT_SIZE) cohorts.push({ communityId, entityIds });
  }
  return cohorts;
}

function maybeTriggerReentryCohortMission(worldState, cohort, options = {}) {
  const { tick = worldState.tick ?? 0 } = options;
  const location = governmentBuildingFor(worldState, cohort.communityId);
  if (!location) return null;

  // eslint-disable-next-line global-require
  const missionTriggers = require('./missionTriggers.js');
  if (missionTriggers.hasOpenMissionAt(worldState, location.id)) return null;

  const stats = areaStats.statsFor(worldState, cohort.communityId, { tick });
  const employmentClause = stats.employmentRate === null
    ? 'employment here is unmeasured'
    : `employment here already stands at ${Math.round(stats.employmentRate * 100)}%`;

  return missions.generateMission(worldState, {
    locationId: location.id,
    objective: `${cohort.entityIds.length} people, sentenced together, have just been released `
      + `together back into this real community -- ${employmentClause}. Help them find real work `
      + 'and housing before the strain of it turns into something worse.',
    reward: MISSION_REENTRY_COHORT_REWARD,
  });
}

module.exports = {
  MINIMUM_COHORT_SIZE,
  MISSION_REENTRY_COHORT_REWARD,
  governmentBuildingFor,
  detectReleaseCohorts,
  maybeTriggerReentryCohortMission,
};
