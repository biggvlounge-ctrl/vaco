// server/trainingAdvisor.js
//
// Task #139's third piece: "a recommendation verb ('send him to learn
// to fight from so-and-so')." `craftingAdvisor.js` and
// `tacticalAdvisor.js` already establish the real shape for an advisor
// in this engine -- a pure read over real people's real traits,
// touching nothing, recommending a real already-existing resolution
// path rather than inventing a second one. This is that shape a sixth
// time (after `influenceRatingOf`/`espionageAptitudeOf`/
// `heists.robberyAptitudeOf`/`tacticalAdvisor.approachAptitudeOf`/
// `craftingAdvisor`'s own aptitude-over-recipes read), pointed at
// combat.
//
// ---------------------------------------------------------------------
// Why the rating is `contest.rateEntity`, not a new weighting
// ---------------------------------------------------------------------
// `contest.js#DISCIPLINES.combat` is already the real, cited weighting
// over `physical`/`combat`/`mental` traits this engine uses to decide
// who wins a fight. Inventing a second "who's a good trainer" formula
// here would be the exact mistake `contest.js`'s own header opens
// with -- a second rating nobody asked for that disagrees with the
// first. `rateEntity(worldState, id, 'combat')` is read directly.
//
// ---------------------------------------------------------------------
// Why the resolution path is `enter-contest`, not `knowledge.study`
// ---------------------------------------------------------------------
// `knowledge.js#fieldForSkill` says so itself, in its own header:
// "Art, Music, Business, Athletics, Combat, Management and Research
// have no §24 field" -- `sourcesFor`'s own person-loop filters out
// exactly this case (an occupation whose skill is `Combat`), so
// "study from an experienced NPC" structurally cannot teach fighting.
// What DOES grow a real combat trait from a real action is the
// sparring habit `groupFights.js`/`engine.applyHold` already
// reinforce (task #126) -- and `contest.resolveContest`'s own header
// already promised the identical thing ("the trait wear of having
// competed") without ever doing it. That promise is closed in
// `contest.js` itself, alongside this file, rather than quietly left
// unfulfilled underneath a recommendation that would otherwise point
// at an action that trains nothing. The real, already-player-facing
// resolution is the `enter-contest` verb (`server/actions.js`,
// `contest.resolveContest` with `discipline: 'combat'`) against the
// opponent this file names.

'use strict';

const contest = require('./contest.js');

// Who this person could actually train with right now: every other
// real resident of their own community -- the same "within the same
// city/community" reach `knowledge.sourcesFor`'s person loop and
// `control.js`'s own occupation checks already use, never someone
// three cities away nobody can walk to.
function communityPeersOf(worldState, npc) {
  if (npc.communityId == null) return [];
  return (worldState.npcs || []).filter(
    (other) => other.id !== npc.id && other.communityId === npc.communityId && other.status === 'active',
  );
}

// The real combat-rated best partner in reach, plus the real,
// already-wired resolution path. `topN` defaults to 1 -- a single
// named recommendation, "so-and-so," per the request's own wording --
// but callers wanting a shortlist (e.g. several training partners to
// choose from) can ask for more.
function recommendTrainingPartner(worldState, entityId, options = {}) {
  const { topN = 1 } = options;
  const npc = (worldState.npcs || []).find((n) => n.id === entityId);
  if (!npc) throw new Error(`recommendTrainingPartner: no NPC with id ${entityId}.`);

  const peers = communityPeersOf(worldState, npc);
  if (peers.length === 0) {
    return { entityId, communityId: npc.communityId, candidates: [] };
  }

  const selfRating = contest.rateEntity(worldState, entityId, 'combat');
  const ranked = peers
    .map((peer) => ({
      entityId: peer.id,
      name: peer.name,
      rating: contest.rateEntity(worldState, peer.id, 'combat').rating,
    }))
    .sort((a, b) => b.rating - a.rating)
    .slice(0, Math.max(1, topN))
    .map((candidate) => ({
      ...candidate,
      // Whether this candidate genuinely outclasses the trainee --
      // sparring against someone rated below you is not training.
      aboveSelf: candidate.rating > selfRating.rating,
      resolution: {
        verb: 'enter-contest',
        opponentId: candidate.entityId,
        discipline: 'combat',
      },
    }));

  return {
    entityId,
    selfRating: selfRating.rating,
    communityId: npc.communityId,
    candidates: ranked,
  };
}

module.exports = {
  communityPeersOf,
  recommendTrainingPartner,
};
