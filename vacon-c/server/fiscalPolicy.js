// server/fiscalPolicy.js
//
// Task #140, parts (1) and (3)-adjacent: "government fiscal collapse
// -- taxation, ticketing... government on community/local/city/
// state/country levels all trying to regain power and money
// simultaneously."
//
// ---------------------------------------------------------------------
// The multi-tier framing (part 3) needed no new building at all
// ---------------------------------------------------------------------
// Checked directly before writing anything: `politics.js#
// GOVERNMENT_SCOPE_TYPES` (`'city'`, `'region'`, `'civilization'`) and
// `foundGovernment`/`scopeCitiesOf`/`scopePopulationOf` are already a
// real, multi-tier government hierarchy -- `region` is this engine's
// own real state-equivalent tier, named as such in that file's own
// header, sitting between city and civilization exactly where a
// country's "state" sits. A government at any of those three tiers
// can already run its own real elections/legislature/revolutions.
// What was missing was the fiscal half: nothing read or wrote any
// government's money.
//
// ---------------------------------------------------------------------
// "The government has no money" -- and it already has a real place to
// keep it
// ---------------------------------------------------------------------
// A government is an organization (standing rule 4), and
// `organizations.assets`/`.income`/`.expenses` are real, already-
// mutated columns -- `economy.js#runPayroll` already debits an
// employer's `assets` to pay wages. A government's "treasury" is
// therefore `government.assets`, not a new column: the exact same
// reuse-first move `influence.js` made for `relationships.influence`
// rather than inventing a parallel ledger.
//
// ---------------------------------------------------------------------
// Taxation: the same real ledger `runPayroll` already writes, in the
// other direction
// ---------------------------------------------------------------------
// `individual_finances` is append-only, keyed (entity_id, tick) --
// `economy.getLatestFinances` reads the newest row, and `runPayroll`
// writes a fresh one each pay cycle carrying the balance forward with
// the wage added. `collectTax` is that same shape with the sign
// flipped: a new finances row per taxed resident, `savings` reduced by
// `TAX_RATE`, the government's own real `assets`/`income` increased by
// the same amount. Reaches exactly the real residents a government's
// own jurisdiction covers (`politics.scopePopulationOf`), never the
// whole world for a city- or region-scoped government. Nobody is taxed
// into debt: a resident with zero or negative real savings is skipped
// outright, the same floor `justice.js`'s own restitution logic holds
// for somebody with nothing to give.
//
// ---------------------------------------------------------------------
// Ticketing: "a digital ticket sent through your phone/cameras" --
// reusing the real camera and messaging substrate, never a new
// notification system
// ---------------------------------------------------------------------
// `property.has_camera` (task #123) is this engine's real surveillance
// field; `media.sendMessage` is this engine's real, already-player-
// facing per-entity messaging. `issueTicket` composes the two exactly
// as the request names them: a fine recorded against a real violator
// caught at a real camera-covered property, with the "ticket" itself
// delivered as an ordinary `media.sendMessage`. The issuer must hold a
// real, active `officer` post -- the identical gate
// `engine.js#investigateIncident` already enforces for closing a crime
// incident, reused rather than invented fresh.
//
// `CIVIL_INFRACTIONS` is a small, bounded, honestly-invented
// vocabulary -- no document in this package names a civil-infraction
// catalogue, the same posture `tacticalAdvisor.APPROACH_TYPES`/
// `espionage.js`'s own `stance` already hold for a real mechanic with
// no spec to cite. It is deliberately NOT a `crime.js` category: those
// are criminal offenses that already resolve through
// `authority.prosecutes`/court; a ticket is the civil, no-court
// alternative this file closes.
//
// An unpaid fine becomes real `individual_finances.debt` rather than
// vanishing -- the honest real-world shape of an unpaid ticket, and
// the identical "shortfall becomes debt" floor `loanSharking.js`'s own
// collection logic already holds for a short payment.

'use strict';

const politics = require('./politics.js');
const economy = require('./economy.js');
const media = require('./media.js');
const worldStore = require('./worldStore.js');

//: Flagged interpretive, the same posture `crime.BASE_DEPRIVATION_RISK`
//: already carries its own constant with. No document in this package
//: sets a collapse-era tax rate; 0.15 sits inside the real historical
//: range of effective income-tax rates without being confiscatory.
const TAX_RATE = 0.15;

//: Flagged interpretive, the same order of magnitude every
//: `MISSION_*_REWARD` constant in this engine already uses (40) -- a
//: civil fine large enough to matter to an ordinary resident's real
//: savings without being a second, disagreeing scale.
const TICKET_FINE = 50;

//: A small, bounded, honestly-invented vocabulary -- see this file's
//: own header for why it is not a `crime.js` category.
const CIVIL_INFRACTIONS = ['loitering', 'curfew-violation', 'illegal-dumping'];

function requireGovernment(worldState, governmentOrganizationId) {
  const government = politics.getGovernment(worldState, Number(governmentOrganizationId));
  if (!government) {
    throw new Error(`fiscalPolicy: ${governmentOrganizationId} is not a real government organization.`);
  }
  return government;
}

function organizationOf(worldState, government) {
  return (worldState.organizations || []).find((o) => o.id === government.organization_id);
}

// A real levy against every real resident of a government's own real
// jurisdiction, at TAX_RATE of their current real savings. Returns a
// summary rather than per-resident detail -- the same posture
// `runPayroll` takes for its own `{ paid, missed }` roll-up.
function collectTax(worldState, governmentOrganizationId, options = {}) {
  const { tick = worldState.tick ?? 0 } = options;
  const government = requireGovernment(worldState, governmentOrganizationId);
  const organization = organizationOf(worldState, government);
  if (!organization) {
    throw new Error(`fiscalPolicy: government ${governmentOrganizationId}'s own organization no longer exists.`);
  }

  let taxed = 0;
  let totalCollected = 0;

  for (const npc of politics.scopePopulationOf(worldState, government)) {
    if (npc.status !== 'active') continue;
    const previous = economy.getLatestFinances(worldState, npc.id);
    const savings = Number(previous?.savings) || 0;
    if (savings <= 0) continue;

    const amount = Math.round(savings * TAX_RATE);
    if (amount <= 0) continue;

    worldState.individualFinances.push({
      entity_id: npc.id,
      income: 0,
      savings: savings - amount,
      debt: Number(previous?.debt) || 0,
      assets: Number(previous?.assets) || 0,
      tick,
    });

    taxed += 1;
    totalCollected += amount;
  }

  organization.assets = (Number(organization.assets) || 0) + totalCollected;
  organization.income = (Number(organization.income) || 0) + totalCollected;

  return { governmentOrganizationId: organization.id, taxed, totalCollected };
}

// A real civil fine, issued by a real officer against a real target
// caught at a real camera-covered property, delivered as a real
// media.sendMessage -- "a digital ticket sent through your phone."
function issueTicket(worldState, options = {}) {
  const {
    issuerEntityId, violatorEntityId, governmentOrganizationId, propertyId, infraction,
    tick = worldState.tick ?? 0,
  } = options;

  if (!CIVIL_INFRACTIONS.includes(infraction)) {
    throw new Error(`fiscalPolicy.issueTicket: "${infraction}" is not a real civil infraction (${CIVIL_INFRACTIONS.join(', ')}).`);
  }

  const government = requireGovernment(worldState, governmentOrganizationId);
  const organization = organizationOf(worldState, government);
  if (!organization) {
    throw new Error(`fiscalPolicy: government ${governmentOrganizationId}'s own organization no longer exists.`);
  }

  const isOfficer = (worldState.employmentRecords || []).some(
    (r) => r.status === 'active' && r.position === 'officer' && r.entity_id === issuerEntityId,
  );
  if (!isOfficer) {
    throw new Error(`fiscalPolicy.issueTicket: entity ${issuerEntityId} holds no real, active officer post.`);
  }

  const property = (worldState.properties || []).find((p) => p.id === Number(propertyId));
  if (!property) throw new Error(`fiscalPolicy.issueTicket: no real property ${propertyId}.`);
  if (!property.has_camera) {
    throw new Error(`fiscalPolicy.issueTicket: property ${propertyId} has no real camera to catch anything on.`);
  }

  const violator = (worldState.npcs || []).find((n) => n.id === violatorEntityId);
  if (!violator || violator.status !== 'active') {
    throw new Error(`fiscalPolicy.issueTicket: ${violatorEntityId} is not a real, living entity.`);
  }

  const previous = economy.getLatestFinances(worldState, violatorEntityId);
  const savings = Number(previous?.savings) || 0;
  const paidFromSavings = Math.min(TICKET_FINE, Math.max(0, savings));
  const addedToDebt = TICKET_FINE - paidFromSavings;

  worldState.individualFinances.push({
    entity_id: violatorEntityId,
    income: 0,
    savings: savings - paidFromSavings,
    debt: (Number(previous?.debt) || 0) + addedToDebt,
    assets: Number(previous?.assets) || 0,
    tick,
  });

  organization.assets = (Number(organization.assets) || 0) + TICKET_FINE;
  organization.income = (Number(organization.income) || 0) + TICKET_FINE;

  // `media.sendMessage` relays a real fact the sender already HOLDS
  // -- it is not a bare notification system, and checked directly
  // rather than assumed: it throws "has nothing to tell" for a sender
  // with no real `entity_knowledge` row at all. The officer genuinely
  // does know this one real fact (they just wrote it), so that fact
  // is recorded here, through the same `worldStore.addKnowledge`
  // `sendMessage` itself writes with -- never a second knowledge
  // writer. `sendMessage` can still honestly return `null` with no
  // real channel available (no walkie-talkie, no phone, no era-
  // appropriate broadcast reached yet) -- that is this engine's own
  // real tech-reemergence constraint, not a bug to paper over, so a
  // ticket can be issued and the fine collected even when the
  // "digital" half of delivery is not yet technically possible.
  worldStore.addKnowledge(worldState, {
    entityId: issuerEntityId,
    subjectEntityId: violatorEntityId,
    factType: 'known',
    factContent: `civil ticket: ${infraction}`,
    confidenceLevel: 1,
    sourceEntityId: issuerEntityId,
    spreadRate: null,
    distortionLevel: 0,
    tick,
  });
  const message = media.sendMessage(worldState, {
    fromEntityId: issuerEntityId, toEntityId: violatorEntityId, subjectEntityId: violatorEntityId, tick,
  });

  return {
    violatorEntityId, governmentOrganizationId: organization.id, infraction,
    fine: TICKET_FINE, paidFromSavings, addedToDebt, messageSent: Boolean(message),
  };
}

module.exports = {
  TAX_RATE,
  TICKET_FINE,
  CIVIL_INFRACTIONS,
  collectTax,
  issueTicket,
};
