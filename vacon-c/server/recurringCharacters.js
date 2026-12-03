// server/recurringCharacters.js
//
// Task #148: recurring "main characters" -- notable figures who
// persist and recur across the storyline.
//
// **The premise needed correcting before this could be scoped, and
// the correction is kept here rather than in a comment that would go
// stale.** `server/mainCharacters.js` (task #10) already answers "who
// holds power here right now" for four real roles per community --
// criminal, political, religious, business. What it has no concept of
// is PERSISTENCE: whether the CURRENT holder of a role has held it
// before, lost it, and come back -- the literal Act 2 framing ("those
// main characters that are in the government already will try to come
// back in place") -- or whether a past holder, now out of power, still
// carries real standing.
//
// **Checked directly, role by role, which real roles even HAVE a real
// transition event to read before building anything.** A "recurring"
// character needs a real record of who held a role before now, and
// this engine only writes one for two of the four:
//
// - **Political** has two: `politics.js#runElections` emits a real
//   `election_closed` event naming the real winner
//   (`global_effects.winnerId`), and `control.js#attempt` emits a real
//   `takeover_succeeded` event when a tribe seizes an organization
//   (`global_effects.scale === 'organization'`), which for a
//   government organization installs that tribe's head as
//   `organizations.leader_id` -- the exact mechanic Act 2's "capital
//   retake" framing describes. Both land in `worldState.events`
//   (never filtered by severity the way `historicalRecords` is), so
//   this file reads that log directly rather than inventing a second
//   one.
// - **Criminal** has none. `mainCharacters.js#criminalLeaderOf` reads
//   `authority.holderOf`, which recomputes the strongest territorial
//   hold LIVE from `territory_blocks` and each faction's own live
//   traits every time it is called -- there is no discrete "this
//   faction took over from that one" event anywhere to read, checked
//   directly in `authority.js` and `control.js` rather than assumed.
//   `control.js#SCALES.community.seize` is a REAL, SEPARATE mechanism
//   (writes `worldState.familyTerritory`, a tribe/family taking a
//   community, not a faction/gang taking territory_blocks ground) and
//   does not feed `criminalLeaderOf` at all.
// - **Religious and business** have none either -- a religious
//   order's and a business's `leader_id` are set once at generation
//   and nothing in this engine has ever changed either one since
//   (no succession, no election, no takeover event has ever targeted
//   either in a way this repository's own grep could find).
//
// So this file closes the real gap for the one role that actually has
// one, and says so rather than inventing a parallel event log for the
// other three — the same "declare rather than guess" discipline this
// project already holds for every other partial substrate.
//
// **"Composed with task #150's broader influence sources, not a new
// character-generation system"**: `previousHolder.currentInfluence`
// below is `influence.influenceRatingOf`, the identical real reader
// task #48/#150 already built — never a second, bespoke "how
// important is this person" number.

'use strict';

const mainCharacters = require('./mainCharacters.js');
const influence = require('./influence.js');

// Every real past political transition for the government covering
// this community, oldest first — `{ entityId, tick, via }`, `via` is
// `'election'` or `'takeover'`, the two real mechanisms that can
// actually install a new `organizations.leader_id` on a government.
function politicalTransitionsOf(worldState, organizationId) {
  const transitions = [];
  for (const event of worldState.events || []) {
    if (event.type === 'election_closed') {
      const electionId = event.global_effects?.electionId;
      const election = (worldState.elections || []).find((e) => e.id === electionId);
      if (!election || election.organization_id !== organizationId) continue;
      const winnerId = event.global_effects?.winnerId;
      // A tied election elects nobody — politics.js's own real rule,
      // not a gap here.
      if (winnerId == null) continue;
      transitions.push({ entityId: winnerId, tick: event.tick, via: 'election' });
      continue;
    }
    if (event.type === 'takeover_succeeded') {
      if (event.global_effects?.scale !== 'organization') continue;
      if (event.global_effects?.locationId !== organizationId) continue;
      const leaderId = event.global_effects?.seized?.leaderId;
      if (leaderId == null) continue;
      transitions.push({ entityId: leaderId, tick: event.tick, via: 'takeover' });
    }
  }
  transitions.sort((a, b) => a.tick - b.tick);
  return transitions;
}

// The real recurring-character read for a community's political seat:
// the real transition history, whether the CURRENT holder is actually
// back after a prior reign (a real return, not an inference), and the
// most recent real former holder's own current real standing — null
// for a community with no real covering government at all, the same
// honest absence `mainCharacters.mainCharactersOf` already reports.
function politicalHistoryOf(worldState, communityId) {
  const government = mainCharacters.governmentCovering(worldState, communityId);
  if (!government) return null;
  const organizationId = government.organization_id;

  const transitions = politicalTransitionsOf(worldState, organizationId);
  const current = mainCharacters.politicalLeaderOf(worldState, communityId)?.leaderId ?? null;

  // A real return: the current holder's own id already appears
  // earlier in the real transition log, under an earlier reign.
  const reigns = transitions.filter((t) => t.entityId === current).length;
  const returned = current != null && reigns > 1;

  // The most recent real holder who was NOT the current one — "do
  // they still have real standing after losing it," answered with the
  // identical real influence reader rather than a guess.
  let previousHolder = null;
  for (let i = transitions.length - 1; i >= 0; i -= 1) {
    if (transitions[i].entityId === current) continue;
    previousHolder = {
      entityId: transitions[i].entityId,
      tick: transitions[i].tick,
      via: transitions[i].via,
      currentInfluence: influence.influenceRatingOf(worldState, transitions[i].entityId),
    };
    break;
  }

  return {
    communityId: Number(communityId),
    organizationId,
    currentHolderId: current,
    transitions,
    returned,
    previousHolder,
  };
}

module.exports = {
  politicalTransitionsOf,
  politicalHistoryOf,
};
