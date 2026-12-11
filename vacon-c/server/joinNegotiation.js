// server/joinNegotiation.js
//
// Task #243 — "when people join organizations, negotiate terms. What
// do they want for it? Are they bringing all their assets, homes,
// etc."
//
// ---------------------------------------------------------------------
// The real gap, checked directly before designing anything
// ---------------------------------------------------------------------
// `membership.joinOrganization` is a raw, unconditional join — no
// negotiation, no refusal, no real term attached to it at all. It
// already takes an optional `role`, but nothing decides that role
// through anything real; a caller just supplies one. This file is the
// real negotiation that was missing, composed from the identical real
// pieces `server/orgMergers.js` (task #242, the organization-to-
// organization half of the same request) already assembled one level
// up — never a second, disagreeing shape for the same real question
// one scale down.
//
// ---------------------------------------------------------------------
// Why this reuses 'negotiate', not 'recruit' — checked, not assumed
// ---------------------------------------------------------------------
// `meetings.js`'s own `'recruit'` purpose looks like the obvious fit
// for "joining an organization," and `missionVariety.js`'s own real
// recruit wrapper already calls it — but `PURPOSES.recruit`'s own
// comment says so directly: "`recruit` has no `contested` branch at
// all — its trustDelta is always the flat positive figure... it only
// ever RAISES influence." A purpose that cannot fail is not a real
// negotiation, the identical finding `orgMergers.js` already made
// about `'form alliance'`. `'negotiate'` is reused instead, for the
// identical reason: it is the one real purpose with a genuine failure
// branch, decided by the applicant's own real standing with the
// organization's leader (`keys.feelingToward`) rather than a
// guaranteed yes.
//
// ---------------------------------------------------------------------
// The real terms — what they bring, what they get
// ---------------------------------------------------------------------
//   contributionAmount   a real, numeric amount of the applicant's own
//                        real savings (`economy.getLatestFinances`)
//                        offered to the organization on joining —
//                        "are they bringing all their assets" answered
//                        as a real number the applicant actually
//                        proposes, never an invented "all of it" or
//                        "none of it" default. Refused outright if the
//                        applicant cannot really afford it, the
//                        identical real affordability check
//                        `incarceratedFamily.js#resolveViaSupport`
//                        already holds for a comparable real transfer.
//   requestedRole         the real `role_in_org` `joinOrganization`
//                        already accepts and already stores — this
//                        file is the first real caller that lets the
//                        APPLICANT propose one rather than a caller
//                        silently assigning it.
//
// Real property/home ownership (`properties.owner_id`) is deliberately
// NOT touched here — moving a home into an organization is a real,
// separate `property.js` ownership transfer with its own real
// consequences (occupants, lifecycle), and folding it into this one
// negotiation would risk the exact "a second, disagreeing transfer
// path" this file's own header already avoids for assets. A future
// round can compose a real property transfer into this same
// negotiation outcome the same way this file composes a savings one,
// without this file inventing a second ownership rule to do it.

'use strict';

const meetings = require('./meetings.js');
const keys = require('./keys.js');
const membership = require('./membership.js');
const economy = require('./economy.js');

function savingsOf(worldState, entityId) {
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

function proposeJoin(worldState, options = {}) {
  const {
    entityId, organizationId, contributionAmount = 0, requestedRole = null,
    note = null, tick = worldState.tick ?? 0,
  } = options;

  const organization = (worldState.organizations || []).find((o) => o.id === Number(organizationId));
  if (!organization) throw new Error(`joinNegotiation: no real organization ${organizationId}.`);
  if (organization.leader_id == null) {
    throw new Error(`joinNegotiation: organization ${organization.id} has no real leader to negotiate with.`);
  }

  const applicant = Number(entityId);
  const leaderId = Number(organization.leader_id);
  if (applicant === leaderId) {
    throw new Error('joinNegotiation: proposeJoin needs a real leader other than yourself.');
  }
  if (membership.findMembership(worldState, applicant, organization.id)) {
    throw new Error(`joinNegotiation: entity ${applicant} is already a real member of organization ${organization.id}.`);
  }

  const contribution = Number(contributionAmount);
  if (!Number.isFinite(contribution) || contribution < 0) {
    throw new Error('joinNegotiation: contributionAmount must be a real number of at least 0.');
  }
  if (contribution > savingsOf(worldState, applicant)) {
    throw new Error(`joinNegotiation: entity ${applicant} cannot afford to contribute ${contribution}.`);
  }

  const meeting = meetings.hold(worldState, {
    attendeeIds: [applicant, leaderId], purpose: 'negotiate', topic: note ?? 'joining the organization', calledBy: applicant, tick,
  });
  const feeling = keys.feelingToward(worldState, leaderId, applicant);
  const accepted = feeling !== null && feeling > 0;

  if (!accepted) {
    return {
      accepted: false, feeling, meeting, organizationId: organization.id,
      role: null, contributed: 0,
    };
  }

  if (contribution > 0) {
    moveSavings(worldState, applicant, -contribution, tick);
    organization.assets = Math.round(((Number(organization.assets) || 0) + contribution) * 100) / 100;
  }
  membership.joinOrganization(worldState, {
    entityId: applicant, organizationId: organization.id, role: requestedRole, tick,
  });

  return {
    accepted: true, feeling, meeting, organizationId: organization.id,
    role: requestedRole, contributed: contribution,
  };
}

module.exports = { proposeJoin };
