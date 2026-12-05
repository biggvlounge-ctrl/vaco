// server/labourPacks.js
//
// **Real labour-market shapes, imported per region — `landmarkPacks.js`'s
// sibling for jobs and wages.**
//
// ---------------------------------------------------------------------
// The gap this closes
// ---------------------------------------------------------------------
// `occupations.drawOccupation` weights by `1/tier` — a pyramid this
// project picked because the first version gave everybody the best
// post they qualified for. `worldgen.js`'s general hiring loop then
// draws a flat wage, `random.range(8, 90, ...)`, for every hire
// regardless of what they do. `world-layer/imports/blsImport.js`
// already turns real U.S. Bureau of Labor Statistics (OES) data into
// the real employment SHARE and the real median/mean wage per SOC
// major group per metro — exactly the two numbers those invented
// shapes stand in for.
//
// ---------------------------------------------------------------------
// Why this is data and not a require
// ---------------------------------------------------------------------
// Same rule as `landmarkPacks.js` and `populationPacks.js`: no app
// imports `world-layer/` across a directory boundary
// (`dev-docs/DEPLOYMENT_FILE_PLACEMENT.md`). A pack arrives as plain
// JSON, assembled by whoever is building this world.
//
// ---------------------------------------------------------------------
// The SOC map is duplicated, on purpose, and checked against the other copy
// ---------------------------------------------------------------------
// `world-layer/imports/blsImport.js`'s `SOC_GROUP_BY_OCCUPATION` is the
// source. It is copied here rather than required, for the same
// deployment reason, and `test/labour-packs.test.js` asserts the two
// copies are identical — the same discipline
// `world-layer/exportRegion.js`'s `KEY_CATEGORIES` and
// `vacon-c/server/landmarks.js`'s category list already hold each
// other to.
//
// ---------------------------------------------------------------------
// One metro per city, assigned by POSITION
// ---------------------------------------------------------------------
// Same reasoning as `populationPacks.js`'s one-tract-per-community: a
// metro's labour market applies at the CITY grain (OES is published
// per metropolitan area), assigned to the city's own position in the
// generation loop, cycling if there are fewer metros than cities.

'use strict';

const SOURCES = ['us-bls-oes', 'sample'];

//: Duplicated from `world-layer/imports/blsImport.js`'s
//: `SOC_GROUP_BY_OCCUPATION`. Keep the two lists identical — see the
//: header.
const SOC_GROUP_BY_OCCUPATION = {
  // `politician` is SOC 11-1031 "Legislators" — real BLS code, same
  // major group 11 as `manager`/`logistician`/`diplomat`.
  manager: '11', logistician: '11', diplomat: '11', politician: '11',
  trader: '13', financier: '13',
  // `programmer` is SOC major group 15 (Computer and Mathematical
  // Occupations) — real BLS group, previously mapped to by nothing.
  programmer: '15',
  engineer: '17', architect: '17',
  scientist: '19', researcher: '19', polymath: '19', agronomist: '19', linguist: '19',
  // `caseworker` (21-1021) and `probationOfficer` (21-1092) are real
  // BLS codes in the same major group 21 `preacher` already sits in
  // (task #232) — a second and third real code alongside clergy's own,
  // not a newly-closed group.
  preacher: '21', caseworker: '21', probationOfficer: '21',
  // `lawyer` is SOC 23-1011 "Lawyers", major group 23 (Legal) — real
  // BLS group, previously mapped to by nothing.
  lawyer: '23',
  teacher: '25', librarian: '25',
  // `entertainer` (SOC 27-2000 "Entertainers and Performers, Sports
  // and Media") and `influencer` (closest real BLS category is the
  // same major group's media/communication occupations — there is no
  // distinct "influencer" SOC code as of the 2018 classification) both
  // sit in major group 27 alongside the occupations already there.
  curator: '27', athlete: '27', reporter: '27', entertainer: '27', influencer: '27',
  // The six real music occupations (occupations.js's own comment on
  // why there are six, not one) are all SOC 27-2042 "Musicians and
  // Singers" -- same real major group 27, not a sixth new one.
  stringMusician: '27', windMusician: '27', drummer: '27',
  percussionist: '27', electronicMusician: '27', vocalist: '27',
  // `nurse` is SOC 29-1141 "Registered Nurses", the same major group
  // 29 `physician` already sits in — real BLS group, a new occupation
  // added for real penitentiary-staff coverage, not a duplicate of
  // `orderly` (a different real code, major group 31).
  physician: '29', nurse: '29',
  orderly: '31',
  // `guard` (SOC 33-3012 "Correctional Officers and Jailers") and
  // `warden` (SOC 33-1011 "First-Line Supervisors of Correctional
  // Officers") are both real BLS major group 33 (Protective Service),
  // the same group `officer`/`enforcer` already sit in — added for
  // real penitentiary-staff coverage.
  officer: '33', enlisted: '33', enforcer: '33', guard: '33', warden: '33',
  cook: '35',
  // `custodian` is major group 37 (Building and Grounds Cleaning and
  // Maintenance) — real BLS group, previously mapped to by nothing.
  custodian: '37',
  // `stylist` is major group 39 (Personal Care and Service) — real BLS
  // group, previously mapped to by nothing.
  stylist: '39',
  // `salesperson` is major group 41 (Sales and Related) — real BLS
  // group, previously mapped to by nothing.
  salesperson: '41',
  // `clerk` is major group 43 (Office and Administrative Support) —
  // real BLS group, previously mapped to by nothing.
  clerk: '43',
  farmer: '45', fisher: '45', hunter: '45',
  // `plumber` (47-2152 "Plumbers, Pipefitters, and Steamfitters") and
  // `electrician` (47-2111 "Electricians") are both real BLS major
  // group 47 (Construction and Extraction) — they were miscoded here
  // as 17 (Architecture and Engineering) alongside `engineer`/
  // `architect`, which are a different real major group.
  labourer: '47', carpenter: '47', plumber: '47', electrician: '47',
  mechanic: '49',
  tailor: '51', preserver: '51',
  navigator: '53',
  // `ranger` is SOC 19-1031.03 "Park Naturalists" (alt. title "Park
  // Ranger"), the same major group 19 `scientist`/`researcher`/
  // `polymath`/`agronomist`/`linguist` already sit in.
  ranger: '19',
  // `firefighter` (SOC 33-2011) is major group 33 (Protective
  // Service), the same group `officer`/`enforcer`/`guard`/`warden`
  // already sit in.
  firefighter: '33',
  // `paramedic` (SOC 29-2043, or 29-2042 for the EMT-level sibling) is
  // major group 29 (Healthcare Practitioners), the same group
  // `physician`/`nurse` already sit in.
  paramedic: '29',
  // `dockworker` (SOC 53-7062, alt. title "Dock Worker") is major
  // group 53 (Transportation and Material Moving), the same group
  // `navigator` already sits in.
  dockworker: '53',
  // Casino occupations, all real BLS/O*NET codes -- `dealer` (39-3011
  // "Gambling Dealers"), `pitboss` (39-1013 "First-Line Supervisors of
  // Gambling Services Workers") and `bookmaker` (39-3012 "Gambling and
  // Sports Book Writers and Runners") are major group 39 (Personal
  // Care and Service), the same group `stylist` already sits in;
  // `cashier` (43-3041 "Gambling Cage Workers") is major group 43
  // (Office and Administrative Support), the same group `clerk`
  // already sits in.
  dealer: '39', pitboss: '39', bookmaker: '39', cashier: '43',
  // `surveillance` (SOC 33-9031 "Gambling Surveillance Officers and
  // Gambling Investigators") is major group 33 (Protective Service),
  // the same group `officer`/`enforcer`/`guard`/`warden`/`firefighter`
  // already sit in.
  surveillance: '33',
  // `trucker` (SOC 53-3032/53-3033) is major group 53 (Transportation
  // and Material Moving), the same group `navigator`/`dockworker`
  // already sit in. `dispatcher` (SOC 43-5032/43-5011) is major group
  // 43 (Office and Administrative Support), the same group
  // `clerk`/`cashier` already sit in. `assembler` (SOC 51-2092) is
  // major group 51 (Production Occupations) — real BLS group,
  // previously mapped to by nothing.
  trucker: '53', dispatcher: '43', assembler: '51',
  // `securityGuard` (SOC 33-9032 "Security Guards") is major group 33
  // (Protective Service), the same group `officer`/`enforcer`/
  // `guard`/`warden`/`firefighter`/`surveillance` already sit in.
  securityGuard: '33',
};

function groupFor(occupation) {
  return SOC_GROUP_BY_OCCUPATION[occupation] ?? null;
}

function isPositiveNumber(value) {
  return Number.isFinite(Number(value)) && Number(value) > 0;
}

// ---------------------------------------------------------------------
// validate — a pack is refused, never partly used
// ---------------------------------------------------------------------
function validatePack(pack) {
  const problems = [];
  if (!pack || typeof pack !== 'object') return ['a pack must be an object'];
  if (!pack.region) problems.push('pack.region is required — a pack is per-region by definition');
  if (!SOURCES.includes(pack.source)) {
    problems.push(`pack.source must be one of: ${SOURCES.join(', ')}`);
  }
  if (!Array.isArray(pack.metros) || pack.metros.length === 0) {
    problems.push('pack.metros must be a non-empty array');
    return problems;
  }

  pack.metros.forEach((metro, i) => {
    const where = `metros[${i}]${metro?.areaCode ? ` (${metro.areaCode})` : ''}`;
    if (!metro?.areaCode) problems.push(`${where}: areaCode is required`);
    if (metro.employmentShares !== undefined && metro.employmentShares !== null) {
      for (const [group, share] of Object.entries(metro.employmentShares)) {
        const value = Number(share);
        if (!Number.isFinite(value) || value < 0 || value > 1) {
          problems.push(`${where}: employmentShares.${group} must be a share (0..1)`);
        }
      }
    }
    if (metro.wages !== undefined && metro.wages !== null) {
      for (const [group, wage] of Object.entries(metro.wages)) {
        if (wage?.medianWage !== undefined && wage.medianWage !== null && !isPositiveNumber(wage.medianWage)) {
          problems.push(`${where}: wages.${group}.medianWage must be a positive number`);
        }
      }
    }
  });
  return problems;
}

function assertPack(pack) {
  const problems = validatePack(pack);
  if (problems.length > 0) {
    throw new Error(`labour pack is not usable:\n  - ${problems.join('\n  - ')}`);
  }
  return pack;
}

function packFor(worldState) {
  return worldState?.labourPack ?? null;
}

// The metro for a city at this position, cycling if there are fewer
// metros than cities. Null when there is no pack.
function metroFor(pack, position) {
  if (!pack || !Array.isArray(pack.metros) || pack.metros.length === 0) return null;
  const index = ((position % pack.metros.length) + pack.metros.length) % pack.metros.length;
  return pack.metros[index];
}

// The real employment share for an occupation's SOC group in this
// metro, or null when the metro has no real figure for it — an
// occupation the real labour market reports no employment in is a
// real fact, not a reason to invent a share.
function employmentShareFor(metro, occupation) {
  const group = groupFor(occupation);
  if (!group || !metro?.employmentShares) return null;
  const share = Number(metro.employmentShares[group]);
  return Number.isFinite(share) ? share : null;
}

// The real median wage for an occupation's SOC group in this metro, or
// null when none is recorded.
function medianWageFor(metro, occupation) {
  const group = groupFor(occupation);
  if (!group || !metro?.wages) return null;
  const wage = Number(metro.wages[group]?.medianWage);
  return Number.isFinite(wage) ? wage : null;
}

module.exports = {
  SOURCES,
  SOC_GROUP_BY_OCCUPATION,
  groupFor,
  validatePack,
  assertPack,
  packFor,
  metroFor,
  employmentShareFor,
  medianWageFor,
};
