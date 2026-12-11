// server/plays.js
//
// Closes tasks #184 and #225 together, because they are the same real
// ask from two different messages in the same conversation.
//
// Task #184, verbatim: "once you get a certain level of leadership,
// you can actually put people in order. Okay, we need 2 people
// defending door 1, door 2. You can actually put them where you need
// to put them to defend the location. And then also you can put how
// many weapons, or if they need to defend it aggressively, light,
// medium. Also... you can set their aggression, their tone. You can
// set some of them in for education, knowledge, some for defense,
// some on offense."
//
// Task #225, from the master spec (§19) and the user's own framing:
// "the sports play concept... if you have the right person, you can
// set up a strategy or a play, per se, to do a mission." A play is a
// named, SAVED, reusable coordinated plan — not a one-off order.
//
// Read together, #184 names the real CONTENT of a play (who, where,
// how aggressively, to what end) and #225 names the real SHAPE
// (named, retained, run more than once). This file builds one real
// mechanism for both rather than two that would disagree.
//
// ---------------------------------------------------------------------
// Nothing here is a new authority or compliance mechanism
// ---------------------------------------------------------------------
// `leadership.js#assignRole` already establishes exactly how a real
// leader directs a real subordinate in THIS engine: the leader must
// actually hold the real seat (`organizations.leader_id` or
// `families.head_npc_id`), the subordinate must actually be a real
// member, and compliance is `leadership.complianceDraw` — a real draw
// against the subordinate's own `relationships.loyalty`, never
// guaranteed. `drawPlay` below reuses those exact two ownership checks
// (duplicated rather than imported, since `assignRole` does not
// expose them as a standalone helper — see the inline comments at each
// check for what it mirrors) and `runPlay` calls `complianceDraw`
// directly, never a second draw.
//
// ---------------------------------------------------------------------
// The two real vocabularies, both named by the user, neither invented
// ---------------------------------------------------------------------
// `AGGRESSION_LEVELS` ("light, medium" — the user's own two named
// levels, plus "aggressively" as the real third point past "medium")
// and `INTENTS` ("education, knowledge... defense... offense" — the
// user's own three named purposes, "knowledge" folded into
// "education" rather than kept as a fourth, since the user names them
// as one idea in the same breath) are both read directly off the
// user's own words, not flagged interpretive the way this project
// flags a vocabulary nobody specified.
//
// ---------------------------------------------------------------------
// "Capacity scaled by leadership" — reused, not re-derived
// ---------------------------------------------------------------------
// The user's own words: "depending on your leadership, is depending
// on how many people you can have accommodate you." `influence.
// influenceRatingOf` is already the real, derived (never stored)
// composite this engine uses for exactly this question — occupation
// tier, real organization leadership scaled by real member count, and
// real social traits (the forty-eighth standing rule). `MAX_PLAY_SIZE`
// reuses `meetings.MAXIMUM_ATTENDANCE` — the same "crowd, not a
// leadership" cap `leagues.js`'s own roster already draws on — as the
// real ceiling a maximum-influence leader's play can reach, rather
// than inventing a second cap. `capacityFor` scales linearly between
// 1 (the lowest real influence reading) and that ceiling.
//
// ---------------------------------------------------------------------
// What "retained and refined" honestly means here, and what it
// deliberately does NOT do
// ---------------------------------------------------------------------
// A play is pushed to `worldState.plays` once, by name, and `runPlay`
// can be called on it any number of times after — "retained" in the
// most literal sense. `timesRun`/`timesSucceeded` are real, reported
// counters (a play's own track record), the same posture `leadership.
// serviceRecordOf` already takes for a PERSON's track record, applied
// here to a PLAN instead.
//
// Deliberately NOT built: a mechanical bonus to compliance odds from
// reuse ("refined" as a stat buff). The seventeenth standing rule's
// own lesson is that a modifier on a compliance/escalation draw needs
// to be measured against this engine's real distributions before it
// is added, not assumed from the word "refined" in a spec document.
// `timesRun`/`timesSucceeded` are declared and readable now; wiring
// them into `complianceDraw` is real, separate, future work once
// there is a real distribution to calibrate against.
//
// Also deliberately NOT built: branching contingency trees. The
// honest, minimal real form of "contingency" this engine already has
// is `playbook.js#assignToPlaybook`'s own per-member catch — one
// subordinate's refusal is reported without discarding what every
// other subordinate actually did. `runPlay` takes the identical
// shape: a full per-assignment report, compliance and refusal side by
// side, never a single boolean for the whole play.
//
// ---------------------------------------------------------------------
// Task #213 — a personnel matchup: a real, named opponent an
// assignment can be pointed at, resolved through the one real
// resolver this engine already calibrates one-on-one combat with
// ---------------------------------------------------------------------
// The real gap, checked directly before writing a line: nothing in
// this engine let a leader choose, by name, which of their own people
// personally confronted which specific opponent. `groupFights.
// resolveGroupFight` only ever took two anonymous side ARRAYS — no
// player verb has ever reached it, and even its own loser attribution
// (`winningIds[0]`) is arbitrary, never the actual person who beat
// that specific loser. `contest.resolveContest`, by contrast, is
// already the real, calibrated one-on-one (or N-way) answer to
// exactly this question — `'enter-contest'`'s own verb and task
// #210's `disposition.directFight` both already point a player at it
// by name. An assignment's new, optional `opponentEntityId` is this
// file's own "defend door 1, door 2" vocabulary extended one step:
// not just WHERE a subordinate stands, but WHO, specifically, they
// are posted against — and `runPlay` resolves it through
// `resolveContest`, unchanged, rather than inventing a second combat
// formula for a play that happens to name an opponent.
//
// **Only for a combat-shaped intent, and only once compliance is
// real.** `opponentEntityId` is refused outright for `'education'` —
// there is no real sense in which a lesson has an opponent — and a
// `'defense'`/`'offense'` assignment that names one is resolved only
// when that specific subordinate actually complied; a refused order
// never reaches the opponent at all, the same "no compliance, no
// consequence" shape every other leader-directed action in this file
// already holds. **Deliberately NOT built: an automatic injury or
// death from a play's own matchup.** `contest.resolveContest` itself
// writes nothing but trait wear for `combat` — nobody auto-dies from
// `'enter-contest'` either — and `disposition.directFight`/`capture`
// already are the real, separate, winner-declared next step once a
// real winner exists. Folding that consequence in here would
// duplicate it under a second name rather than reuse it.
//
// ---------------------------------------------------------------------
// A play's location is a real property, validated the way
// missions.generateMission already validates one
// ---------------------------------------------------------------------
// "Door 1, door 2" is a real place, not a label — each assignment's
// `locationPropertyId` is checked against `worldState.properties`,
// the same real-property validation `missions.js`'s own header
// describes for `location_property_id`. An assignment naming no real
// property is refused outright, never silently accepted as a
// decoration.
//
// ---------------------------------------------------------------------
// Task #223 — "aggressive" is gated on a real, measured readiness,
// and only for organizations
// ---------------------------------------------------------------------
// Before this, any leader could draw "aggressive" for any organization
// or family regardless of what it could actually back up — the only
// existing limit on the menu was `capacityFor`, which gates HOW MANY
// assignments a play can hold, never WHICH aggression/intent
// combination is available. `control.js#assess` is this engine's one
// real precedent for "a forceful action gated on real composition and
// cohesion," and `organizationTraits.cohesionOf` — built for the
// training/cohesion round, real, tested
// (`test/organization-traits.test.js`), and called by NOTHING in
// `server/` until this file — is the dormant half of that same
// substrate for organizations specifically (the eleventh standing
// rule's shape: a generator nothing calls).
//
// `readinessOf` is the mean of two real, independent signals: the
// organization's own live `organization.power` trait (read through
// `getLiveEntity`, standing rule 9) and `organizationTraits
// .cohesionOf` — "a small organization that is congruent and all act
// as one is more valuable than a large organization... that don't act
// as one," which is exactly the training/cohesion round's own framing
// for `power` and cohesion together. `organizations.security` is
// deliberately NOT a third input: measured directly before writing
// this (five generated worlds, tick 0 and tick 200), it is a flat 0
// for every organization in every world — `engine.js`'s own
// generation-time default is its only writer anywhere in `server/`,
// so it carries no real signal and averaging it in would only dilute
// the two that do.
//
// `AGGRESSIVE_READINESS_THRESHOLD` is measured, not guessed, per
// standing rule 17: five independent seeded worlds, `readinessOf`
// across every real organization at tick 0 and tick 200, gave a
// combined-score p75 consistently between 0.59 and 0.64. 0.6 sits
// just above that line, so roughly the top quarter of organizations —
// the ones with real power AND real cohesion behind them, not just
// one or the other — can draw "aggressive"; the rest cannot, however
// their leader wants to posture it. "light"/"medium" need no backing
// at all, same as `compositionFor`'s own smallest target still takes
// at least one person: a floor nobody is refused.
//
// **Scoped to organizations only, on the task's own literal wording.**
// A family has no `power` trait and no `organizationTraits.cohesionOf`
// equivalent — only `familyTraits.cohesionOf`, already spent by
// `control.js` for takeover gating on a different real question. Gating
// family-headed plays on half that signal, with no second real input to
// pair it with, would be inventing a weaker, un-measured version of this
// same gate rather than reusing one. Left fully open for families, named
// here rather than silently uneven.

'use strict';

const leadership = require('./leadership.js');
const influence = require('./influence.js');
const membership = require('./membership.js');
const meetings = require('./meetings.js');
const contest = require('./contest.js');
const organizationTraits = require('./organizationTraits.js');
const { getLiveEntity } = require('./entityTraits.js');

const AGGRESSION_LEVELS = ['light', 'medium', 'aggressive'];
const INTENTS = ['education', 'defense', 'offense'];
const MAX_PLAY_SIZE = meetings.MAXIMUM_ATTENDANCE;

// Measured, not guessed (see this file's own header for the full
// measurement) — the real combined-score p75 across five seeded
// worlds, tick 0 and tick 200, ran 0.59-0.64. 0.6 sits just above it.
const AGGRESSIVE_READINESS_THRESHOLD = 0.6;

let nextPlayId = 1;

// The real, measured capability behind "aggressive" — organizations
// only, see this file's own header for why. Null for an organization
// that does not exist or has no measurable cohesion (fewer than two
// living members with no `internalLoyalty` trait generated — the same
// "unknown is not a zero" case `organizationTraits.cohesionOf` itself
// already returns null for).
function readinessOf(worldState, organizationId) {
  const cohesion = organizationTraits.cohesionOf(worldState, organizationId);
  if (cohesion === null) return null;
  const live = getLiveEntity(worldState, organizationId);
  const power = Number(live?.traits?.organization?.power ?? 50);
  return Math.round(((power / 100 + cohesion) / 2) * 10000) / 10000;
}

function requireLivingEntity(worldState, entityId, label) {
  const npc = (worldState.npcs || []).find((n) => n.id === Number(entityId));
  if (!npc) throw new Error(`${label}: no living entity ${entityId}.`);
  return npc;
}

function capacityFor(worldState, leaderEntityId) {
  const rating = influence.influenceRatingOf(worldState, leaderEntityId);
  return Math.max(1, Math.round((rating / 100) * MAX_PLAY_SIZE));
}

// Mirrors `leadership.js#assignRole`'s own two ownership checks
// exactly (organization leader_id / family head_npc_id) — see that
// function's header for why gang/faction organizations are refused
// there; a play is a non-standing, per-operation assignment rather
// than `role_in_org`, so it carries no such refusal of its own, but
// still requires the leader to be real and the subordinate to be a
// real member of whichever seat the leader actually holds.
function requireRealSeat(worldState, leaderEntityId, { organizationId, familyId }) {
  if (organizationId != null) {
    const organization = (worldState.organizations || [])
      .find((o) => o.id === Number(organizationId));
    if (!organization) throw new Error(`drawPlay: no organization with id ${organizationId}.`);
    if (organization.leader_id !== Number(leaderEntityId)) {
      throw new Error(
        `drawPlay: entity ${leaderEntityId} does not lead organization ${organizationId} `
        + `(organizations.leader_id is ${organization.leader_id ?? 'nobody'}).`,
      );
    }
    return organization;
  }
  const family = (worldState.families || []).find((f) => f.id === Number(familyId));
  if (!family) throw new Error(`drawPlay: no family with id ${familyId}.`);
  if (family.head_npc_id !== Number(leaderEntityId)) {
    throw new Error(
      `drawPlay: entity ${leaderEntityId} does not head family ${familyId} `
      + `(families.head_npc_id is ${family.head_npc_id ?? 'nobody'}).`,
    );
  }
  return family;
}

function requireRealMember(worldState, subordinateId, { organizationId, familyId }) {
  if (organizationId != null) {
    const row = membership.findMembership(worldState, subordinateId, organizationId);
    if (!row) {
      throw new Error(`drawPlay: entity ${subordinateId} is not a member of organization ${organizationId}.`);
    }
    return;
  }
  const row = (worldState.familyMemberships || []).find(
    (m) => m.entity_id === subordinateId && m.family_id === familyId,
  );
  if (!row) {
    throw new Error(`drawPlay: entity ${subordinateId} is not a member of family ${familyId}.`);
  }
}

function drawPlay(worldState, leaderEntityId, options = {}) {
  const {
    name, organizationId = null, familyId = null, assignments,
    tick = worldState.tick ?? 0,
  } = options;

  if (!name) throw new Error('drawPlay requires a name — a saved play has to be nameable to be called later.');
  if ((organizationId == null) === (familyId == null)) {
    throw new Error('drawPlay requires exactly one of organizationId or familyId.');
  }
  if (!Array.isArray(assignments) || assignments.length === 0) {
    throw new Error('drawPlay requires a non-empty assignments list.');
  }

  requireRealSeat(worldState, leaderEntityId, { organizationId, familyId });

  const capacity = capacityFor(worldState, leaderEntityId);
  if (assignments.length > capacity) {
    throw new Error(
      `drawPlay: this leader's real influence only supports ${capacity} assignment(s) `
      + `in one play; ${assignments.length} were given.`,
    );
  }

  // Task #223 — organizations only (see this file's own header);
  // families keep the full menu. Checked once for the whole play
  // rather than per-assignment: it is one real fact about the
  // organization, not about any one position in it.
  if (organizationId != null && assignments.some((a) => a.aggression === 'aggressive')) {
    const readiness = readinessOf(worldState, organizationId);
    if (readiness === null || readiness < AGGRESSIVE_READINESS_THRESHOLD) {
      throw new Error(
        `drawPlay: organization ${organizationId}'s own real readiness `
        + `(${readiness === null ? 'unmeasurable — too few living members' : readiness}) `
        + `does not meet the ${AGGRESSIVE_READINESS_THRESHOLD} "aggressive" requires. `
        + 'A weak or fractured organization cannot field real force however its leader '
        + 'wants to posture it — "light"/"medium" remain open to every real organization.',
      );
    }
  }

  const checked = assignments.map((a) => {
    const subordinateId = Number(a.subordinateEntityId);
    if (subordinateId === Number(leaderEntityId)) {
      throw new Error('drawPlay: a leader cannot assign themselves a position in their own play.');
    }
    requireRealMember(worldState, subordinateId, { organizationId, familyId });
    if (!AGGRESSION_LEVELS.includes(a.aggression)) {
      throw new Error(`drawPlay: "${a.aggression}" is not a real aggression level. The three are: ${AGGRESSION_LEVELS.join(', ')}.`);
    }
    if (!INTENTS.includes(a.intent)) {
      throw new Error(`drawPlay: "${a.intent}" is not a real intent. The three are: ${INTENTS.join(', ')}.`);
    }
    const property = (worldState.properties || []).find((p) => p.id === Number(a.locationPropertyId));
    if (!property) {
      throw new Error(`drawPlay: no real property with id ${a.locationPropertyId} — a play's position has to be a real place.`);
    }

    // Task #213 — a named opponent is optional, and only real where a
    // real matchup makes sense.
    let opponentEntityId = null;
    if (a.opponentEntityId != null) {
      if (a.intent === 'education') {
        throw new Error('drawPlay: "education" has no real opponent to assign — opponentEntityId is only for "defense"/"offense".');
      }
      opponentEntityId = Number(a.opponentEntityId);
      if (opponentEntityId === subordinateId) {
        throw new Error('drawPlay: a subordinate cannot be matched up against themselves.');
      }
      if (opponentEntityId === Number(leaderEntityId)) {
        throw new Error('drawPlay: a leader cannot be named as their own subordinate\'s opponent.');
      }
      requireLivingEntity(worldState, opponentEntityId, 'drawPlay');
    }

    return {
      subordinateEntityId: subordinateId,
      locationPropertyId: property.id,
      aggression: a.aggression,
      intent: a.intent,
      opponentEntityId,
    };
  });

  const play = {
    id: nextPlayId++,
    name,
    organization_id: organizationId,
    family_id: familyId,
    created_by_entity_id: Number(leaderEntityId),
    assignments: checked,
    tick_created: tick,
    timesRun: 0,
    timesSucceeded: 0,
  };
  (worldState.plays || (worldState.plays = [])).push(play);
  return play;
}

// Runs a previously drawn play. Every assignment gets its own real
// compliance draw (`leadership.complianceDraw`) — never a single roll
// for the whole play — so "six held their doors, one didn't show" is
// the honest, complete report this returns, the same shape
// `playbook.js#assignToPlaybook` already established for a bulk
// assignment.
function runPlay(worldState, leaderEntityId, playId, options = {}) {
  const { tick = worldState.tick ?? 0 } = options;
  const play = (worldState.plays || []).find((p) => p.id === Number(playId));
  if (!play) throw new Error(`runPlay: no play with id ${playId}.`);

  requireRealSeat(worldState, leaderEntityId, {
    organizationId: play.organization_id, familyId: play.family_id,
  });

  const results = play.assignments.map((assignment) => {
    const { complied, gatingValue, complianceChance } = leadership.complianceDraw(
      worldState, leaderEntityId, assignment.subordinateEntityId, 'run-play', tick,
    );
    if (complied) {
      influence.raiseInfluence(worldState, leaderEntityId, assignment.subordinateEntityId);
    } else {
      influence.lowerInfluence(worldState, leaderEntityId, assignment.subordinateEntityId);
    }

    // Task #213 — the real matchup only fires once compliance is real,
    // and only against an opponent who is still really alive. Read
    // live rather than trusting the draw-time check (the ninth
    // standing rule): a play can sit drawn for any number of ticks
    // before it is run, and its named opponent is not frozen in place
    // any more than a live trait sheet is.
    let contestResult = null;
    if (complied && assignment.opponentEntityId != null) {
      const stillLiving = (worldState.npcs || [])
        .some((n) => n.id === assignment.opponentEntityId);
      if (stillLiving) {
        contestResult = contest.resolveContest(worldState, {
          participantIds: [assignment.subordinateEntityId, assignment.opponentEntityId],
          discipline: 'combat',
          contestId: `play-${play.id}-${assignment.subordinateEntityId}-${assignment.opponentEntityId}`,
          tick,
        });
      }
    }
    return { ...assignment, complied, gatingValue, complianceChance, contestResult };
  });

  play.timesRun += 1;
  const allComplied = results.every((r) => r.complied);
  if (allComplied) play.timesSucceeded += 1;

  return { play, results, allComplied };
}

// Every real play this leader's own organization or family currently
// holds — never a second, hand-kept count (standing rule 3).
function playsOf(worldState, { organizationId = null, familyId = null } = {}) {
  return (worldState.plays || []).filter((p) => (
    organizationId != null ? p.organization_id === organizationId : p.family_id === familyId
  ));
}

module.exports = {
  AGGRESSION_LEVELS, INTENTS, MAX_PLAY_SIZE, AGGRESSIVE_READINESS_THRESHOLD,
  capacityFor, readinessOf, drawPlay, runPlay, playsOf,
};
