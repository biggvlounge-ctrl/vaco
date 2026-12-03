// server/infrastructureSabotage.js
//
// Task #145: "government chaos-agent infrastructure sabotage
// (landlines, solar, generators, electricity) to suppress
// organizing."
//
// ---------------------------------------------------------------------
// Checked first: the one real mechanism gap is tiny, and "suppress
// organizing" needed no new mechanism at all
// ---------------------------------------------------------------------
// `infrastructure.js#failInfrastructure` already exists, is already
// exported, and its own comment already names exactly this use case:
// "Exported so a scenario can fail something deliberately." `grep -rn
// "failInfrastructure" server/engine.js server/actions.js` returned
// nothing before this round -- nobody had ever wired it to a player
// verb. That is the one real gap this file closes.
//
// "Solar"/"generators" are deliberately NOT separate targets here --
// `infrastructure.INFRASTRUCTURE_TYPES` has no such entries (that is
// task #221's own, still-pending, separate gap: "generator/solar as
// real installable community power infrastructure"). `directSabotage`
// takes whichever real `infrastructureId` the caller names -- any of
// the real ten types -- rather than hardcoding `electricity`, so it is
// honest about covering exactly what exists and no more.
//
// **"Suppress organizing" is a real, already-complete downstream
// consequence for SOME channels, checked directly rather than assumed
// for all of them -- and one assumption was wrong before it shipped.**
// `media.js#infrastructureReady` (behind `availableChannels`) already
// refuses a broadcast channel whose own required infrastructure type
// (`channel.infrastructure`) is failed (`infrastructure.isFailed`).
// Checked against every real `CHANNELS` entry: only `social_media`
// names a real `infrastructure` value (`'internet'`) at all --
// `radio`/`tv`/`local_news`/`bulletin` are era-gated only, with no
// infrastructure row of their own to sabotage. **The first version of
// this file also claimed sabotaging `electricity` silently denies a
// real telephone call, and that claim was false, caught by actually
// running the claim rather than trusting it**: `media.js#
// telephoneReachIn` gates on `row.condition > 0`, a different real
// field `failInfrastructure` never touches (it sets `failed_since_
// tick`/`repair_ticks`, never `condition`) -- a landline, in this
// engine's own model, can be mid-outage and still read as reachable
// until its condition itself has actually decayed to zero. So the one
// channel this verb can honestly be shown to deny is `social_media`,
// by sabotaging a real `internet`-type row -- `test/
// infrastructureSabotage.test.js` proves exactly that chain, including
// the real downstream drop in `politics.js#computeApproval`'s `spread`
// term that `assessRevolutions`' own `spreadFloor` reads. Sabotaging
// `electricity` is still real (the outage it causes feeds `infrastructure
// .js`'s own supply/demand and disease consequences directly), but this
// file does not claim it suppresses a channel it does not actually
// gate.
//
// ---------------------------------------------------------------------
// "Chaos agent" is `leadership.complianceDraw`, the identical real
// gate this session's own `party.assembleParty` already uses for a
// subordinate asked to do something on someone else's say-so
// ---------------------------------------------------------------------
// A government leader does not personally climb the pole -- they
// direct a real subordinate, and that person's own real `loyalty`
// decides whether they actually go through with it, the same
// "complied"/"refused" shape every other directed act in this engine
// already carries. No invented "chaos agent" role or occupation: the
// agent is simply a real, living person this government's own leader
// can reach, exactly as `leadership.directMission`'s own subordinate
// is.

'use strict';

const politics = require('./politics.js');
const infrastructure = require('./infrastructure.js');
const leadership = require('./leadership.js');

function requireGovernmentLedBy(worldState, actorId, governmentOrganizationId) {
  const government = politics.getGovernment(worldState, Number(governmentOrganizationId));
  if (!government) {
    throw new Error(`infrastructureSabotage: ${governmentOrganizationId} is not a real government organization.`);
  }
  const organization = (worldState.organizations || []).find((o) => o.id === government.organization_id);
  if (!organization || organization.leader_id !== actorId) {
    throw new Error(`infrastructureSabotage: entity ${actorId} does not lead government ${government.organization_id}.`);
  }
  return government;
}

// Directs a real subordinate to sabotage one real infrastructure row.
// Returns `{ complied: false, ... }` on a real refusal (the agent's
// own loyalty held), or the real `failInfrastructure` result merged
// with `{ complied: true, agentEntityId }` on success.
function directSabotage(worldState, leaderEntityId, options = {}) {
  const {
    governmentOrganizationId, agentEntityId, infrastructureId, tick = worldState.tick ?? 0,
  } = options;

  requireGovernmentLedBy(worldState, leaderEntityId, governmentOrganizationId);

  if (agentEntityId == null) throw new Error('directSabotage requires an agentEntityId.');
  const agentId = Number(agentEntityId);
  if (agentId === Number(leaderEntityId)) {
    throw new Error('directSabotage: a leader acting personally is not directing a chaos agent.');
  }
  const agent = (worldState.npcs || []).find((n) => n.id === agentId);
  if (!agent) throw new Error(`directSabotage: entity ${agentId} is not among the living.`);

  const row = (worldState.infrastructure || []).find((i) => i.id === Number(infrastructureId));
  if (!row) throw new Error(`directSabotage: no real infrastructure row ${infrastructureId}.`);
  if (infrastructure.isFailed(row)) {
    throw new Error(`directSabotage: infrastructure ${row.id} is already down.`);
  }

  const draw = leadership.complianceDraw(worldState, leaderEntityId, agentId, 'sabotage', tick);
  if (!draw.complied) {
    return { complied: false, agentEntityId: agentId, infrastructureId: row.id, ...draw };
  }

  const result = infrastructure.failInfrastructure(worldState, row, { tick });
  leadership.recordService(worldState, agentId);

  return { complied: true, agentEntityId: agentId, ...result };
}

module.exports = {
  directSabotage,
};
