// server/weaponsPolicy.js
//
// Task #142: "government gun-ban policy conflict."
//
// ---------------------------------------------------------------------
// Checked first: no policy/ban mechanic of any kind existed
// ---------------------------------------------------------------------
// `grep "ban\b" server/*.js` returns only unrelated country-pack/trade
// hits before this file. `weapons.js` (task #50) already has the real
// firearm vocabulary and possession tracking a ban needs to check
// against (`equippedFirearm`/`isFunctioningFirearm`); `politics.js#
// enactLaw` already has everything a new government policy needs --
// a real jurisdiction, a real category, and an optional caller-
// declared `favourability` that moves the affected population's real
// belief about the government (the identical hook `conscription.js`'s
// own forced-labor penalty already reuses, task #141). So enacting the
// ban itself needed no new mechanism at all.
//
// ---------------------------------------------------------------------
// Enforcement reuses the real crime/justice chain -- never a parallel
// "ban reaction" system
// ---------------------------------------------------------------------
// `crime.js#CATEGORIES.gun` already names exactly this real-world
// bucket -- an incident involving a firearm -- and `recordCrime`
// accepts a `victimId` of `null` for a victimless offense (the schema
// never required one). `enforceGunBan` records one, through the
// SAME `recordCrime` every other crime category already uses, and
// does nothing else: `runJustice`'s own `policing.investigate` →
// `authority.prosecutes`/`justice.answerByGroup` chain decides what
// happens to it exactly as it already does for every other incident.
// A governed area prosecutes it through a real court case; a
// contested or lawless area where a faction actually holds the
// violator's ground answers it with group law instead (the fourteenth
// standing rule) -- which IS the real "policy conflict" the title
// names, produced by substrate this engine already has rather than an
// invented confrontation mechanic.
//
// ---------------------------------------------------------------------
// A law needs an honest marker to say it is THIS policy -- in-memory
// only, the same posture `has_camera`/`has_telephone` already hold
// ---------------------------------------------------------------------
// `politics.js#LAW_CATEGORIES` is a fixed enum with no "weapons"
// value, and `laws.description` is free text -- matching against it
// would be fragile. `law.policy = 'gun_ban'` is a new, in-memory-only
// field on the real law row `enactLaw` already returns (no schema
// column, same known, stated limitation this registry already
// carries elsewhere), set once here rather than guessed from text.

'use strict';

const politics = require('./politics.js');
const weapons = require('./weapons.js');
const crime = require('./crime.js');

//: Flagged interpretive, the same posture `conscription.
//: FORCED_LABOR_BELIEF_DELTA` already carries its own constant with --
//: no document in this package scores how unpopular a firearm ban is.
//: Smaller in magnitude than a direct personal coercion (conscription)
//: because this is a policy debate affecting a right, not a forced
//: personal act -- real, but a different kind of grievance.
const GUN_BAN_FAVOURABILITY = -15;

const GUN_BAN_POLICY = 'gun_ban';

function requireGovernmentLedBy(worldState, actorId, governmentOrganizationId) {
  const government = politics.getGovernment(worldState, Number(governmentOrganizationId));
  if (!government) {
    throw new Error(`weaponsPolicy: ${governmentOrganizationId} is not a real government organization.`);
  }
  const organization = (worldState.organizations || []).find((o) => o.id === government.organization_id);
  if (!organization || organization.leader_id !== actorId) {
    throw new Error(`weaponsPolicy: entity ${actorId} does not lead government ${government.organization_id}.`);
  }
  return government;
}

// Enacts the ban as a real law -- `politics.enactLaw` already does
// everything else a new policy needs (broadcasting that the
// government exists, moving the real population's belief by
// `favourability`). This only adds the one honest marker a later
// enforcement check can key on.
function enactGunBan(worldState, actorId, options = {}) {
  const {
    governmentOrganizationId, jurisdictionCityId = null, tick = worldState.tick ?? 0,
  } = options;

  requireGovernmentLedBy(worldState, actorId, governmentOrganizationId);

  const law = politics.enactLaw(worldState, {
    category: 'criminal',
    description: 'firearm possession ban',
    governmentOrganizationId: Number(governmentOrganizationId),
    jurisdictionCityId,
    favourability: GUN_BAN_FAVOURABILITY,
    tick,
  });
  law.policy = GUN_BAN_POLICY;
  return law;
}

// A real gun-ban law covers this city if it is active, marked, and
// either world-wide (`jurisdiction_city_id === null`, the same
// convention `assertJurisdiction` already treats as "no narrower
// jurisdiction was named") or named for this specific city.
function isGunBanActiveIn(worldState, cityId) {
  return (worldState.laws || []).some(
    (l) => l.status === 'active' && l.policy === GUN_BAN_POLICY
      && (l.jurisdiction_city_id === null || l.jurisdiction_city_id === Number(cityId)),
  );
}

function cityOfProperty(worldState, propertyId) {
  const property = (worldState.properties || []).find((p) => p.id === Number(propertyId));
  return property?.city_id ?? null;
}

// A real officer catches a real target VISIBLY armed
// (`weapons.equippedFirearm`, the same "equipped, specifically" gate
// `media.carriesWalkieTalkie` already holds for an item that has to
// be out to matter) at a real property, inside a city a real gun-ban
// law actually covers. Records one real `'gun'`-category incident and
// hands it to the existing crime/justice chain -- nothing here
// decides guilt, a sentence, or a faction's answer.
function enforceGunBan(worldState, actorId, options = {}) {
  const { targetEntityId, propertyId, tick = worldState.tick ?? 0 } = options;

  const isOfficer = (worldState.employmentRecords || []).some(
    (r) => r.status === 'active' && r.position === 'officer' && r.entity_id === actorId,
  );
  if (!isOfficer) {
    throw new Error(`weaponsPolicy.enforceGunBan: entity ${actorId} holds no real, active officer post.`);
  }

  const cityId = cityOfProperty(worldState, propertyId);
  if (cityId === null) {
    throw new Error(`weaponsPolicy.enforceGunBan: no real property ${propertyId} with a real city.`);
  }
  if (!isGunBanActiveIn(worldState, cityId)) {
    throw new Error(`weaponsPolicy.enforceGunBan: no real gun-ban law covers city ${cityId}.`);
  }

  const itemName = weapons.equippedFirearm(worldState, Number(targetEntityId));
  if (!itemName) {
    throw new Error(`weaponsPolicy.enforceGunBan: entity ${targetEntityId} is not visibly carrying a real firearm.`);
  }

  const incident = crime.recordCrime(worldState, {
    category: 'gun',
    perpetratorId: Number(targetEntityId),
    victimId: null,
    tick,
    detail: `gun-ban violation: carrying ${itemName}`,
  });

  return { incident, targetEntityId: Number(targetEntityId), cityId, itemName };
}

module.exports = {
  GUN_BAN_FAVOURABILITY,
  GUN_BAN_POLICY,
  enactGunBan,
  isGunBanActiveIn,
  enforceGunBan,
};
