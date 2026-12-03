// server/gangInterventionPrograms.js
//
// Task #162: real GRYD-style gang-intervention program data, reported
// — not wired to any mechanic.
//
// ---------------------------------------------------------------------
// Why this was deliberately left out of an earlier round
// ---------------------------------------------------------------------
// CLAUDE.md's hundred-and-fifty-fourth standing rule already named
// this gap and said why it was not built there: GRYD is real (LA
// Mayor's Office, founded 2007, 23 real zones) but it is a
// multi-field descriptive fact, not a scalar, and `statistics.js`'s
// own catalogue is numeric/ordinal-only (the forty-third standing
// rule's own finding) — forcing it in would repeat the exact mistake
// already named there for `landCoverClass`/`dominantPathway`. This
// module is that deferred round, closed the same way task #161's
// `organizedCrimeReference.js` was: a flat, real, cited reference
// table, reported and read by nothing that decides an outcome.
//
// ---------------------------------------------------------------------
// A real correction, checked fresh rather than trusted from the
// earlier round's own figure
// ---------------------------------------------------------------------
// The hundred-and-fifty-fourth standing rule cited GRYD's FY2023-24
// budget as "≈$12.9M." A fresh check this round found that figure is
// wrong: Los Angeles's own City Administrative Officer reports the
// real 2023-24 GRYD budget as $41,373,869 (~$41.4M), with
// approximately 85% going to contracted services from non-city
// providers. Carried here as the corrected figure rather than
// silently matching the earlier, lower one — the thirty-eighth
// standing rule's own "an error here was mine, not the code's,"
// applied to a citation this time rather than to a schema claim.
//
// ---------------------------------------------------------------------
// Two real programs, two genuinely different evidentiary pictures —
// carried as the finding, not smoothed into one shape
// ---------------------------------------------------------------------
// GRYD's own effectiveness claims are SELF-REPORTED ONLY — every
// figure below traces to the LA Mayor's Office or GRYD's own overview
// page, and the figures themselves disagree slightly with each other
// (44% vs. 45% vs. 56%, depending on the comparison year and which
// city office is quoted) — carried as a real disagreement rather than
// rounded into one number. The Los Angeles Times (via ABC7) is quoted
// directly noting that LA's citywide homicide decline tracks a
// broader multi-city national trend, so causation specifically
// attributed to GRYD is contested, not confirmed.
//
// Cure Violence / CeaseFire (the Chicago implementation, under the
// national Cure Violence Global model) has the opposite profile: real
// INDEPENDENT evaluation exists, and it found genuinely MIXED results
// — the 2008 Skogan evaluation (summarized by CrimeSolutions) found
// statistically significant shooting/killing drops in some, not all,
// of seven Chicago intervention neighborhoods, with a significant gun
// -homicide reduction in only one of the seven, and NO significant
// difference in gang homicides specifically between intervention and
// comparison areas. A separate NIJ-sponsored study found retaliatory
// killings fell more than in comparison areas across four sites.
// Cure Violence's own site cites a self-reported 75% killing
// reduction in Charlotte — a different city, carried here as the
// organization's own claim, not independent evidence for Chicago.
// Chicago's own implementation ceased operating in 2021 after a real,
// documented history of funding instability (a funding increase in
// 2004, lapses in 2007 and 2011, and a budget cut under Illinois
// Governor Bruce Rauner) — the discontinuation and the mixed
// independent evidence are both carried as real findings, not
// softened into a success story the sources do not support.
//
// ---------------------------------------------------------------------
// Reported, not wired to any mechanic
// ---------------------------------------------------------------------
// Nothing here is read by `worldgen.js`, `crime.js`, `justice.js` or
// any other generator — the same posture task #161's
// `organizedCrimeReference.js` already takes, and the same reasoning:
// this is real, citable context, not a generation input, and no
// generated area's own danger score, policing capacity or crime rate
// moves because of anything in this file. No NPC's own ethnicity,
// ancestry or religion is ever read here either — the identical §9
// firewall this registry holds everywhere else.

'use strict';

const EVIDENCE_LEVELS = [
  'self-reported-only', 'independent-evaluation-mixed', 'independent-evaluation-positive',
];

const GRYD = {
  name: 'GRYD (Gang Reduction and Youth Development)',
  city: 'los-angeles',
  operator: 'City of Los Angeles, Mayor\'s Office',
  founded: 2007,
  zoneCount: 23,
  evidenceLevel: 'self-reported-only',
  budgetFiscalYear: 'FY2023-24',
  // Corrected this round — see the header. $41,373,869 per LA's own
  // City Administrative Officer report, ~85% to contracted non-city
  // service providers.
  budgetUsd: 41373869,
  // Several real, slightly disagreeing self-reported figures, kept
  // separate rather than averaged into one number.
  selfReportedOutcomes: [
    {
      source: 'GRYD program overview (gryd.lacity.gov)',
      claim: '44% decline in gang-related homicides across GRYD zones, 2024 vs. prior year.',
    },
    {
      source: 'LA Mayor\'s Office',
      claim: '45% decrease in gang-related homicides in GRYD zones, 2024 vs. 2023; 56% decrease, 2024 vs. 2022.',
    },
    {
      source: 'LA Mayor\'s Office',
      claim: '27% drop in homicides in 2025 across the neighborhoods "most impacted by violence" (the GRYD zones), '
        + 'against a 19% citywide homicide decline the same year.',
    },
  ],
  causationCaveat: 'The Los Angeles Times (cited via ABC7) notes that LA\'s citywide homicide decline tracks a '
    + 'broader multi-city national trend in the same period, so a decline specifically attributable to GRYD, as '
    + 'opposed to the national trend, is contested rather than confirmed. Every outcome figure above comes from a '
    + 'city office announcing its own program\'s results and has not been independently audited in the sources '
    + 'checked this round.',
};

const CURE_VIOLENCE_CEASEFIRE_CHICAGO = {
  name: 'Cure Violence / CeaseFire (Chicago implementation)',
  city: 'chicago',
  operator: 'Cure Violence Global (national model); Chicago implementation ended 2021',
  evidenceLevel: 'independent-evaluation-mixed',
  independentEvaluations: [
    {
      source: '2008 Skogan evaluation (summarized by OJP CrimeSolutions)',
      finding: 'Statistically significant drops in shootings and killings in SOME, not all, of 7 Chicago '
        + 'intervention neighborhoods. Gun-homicide reduction reached significance in only 1 of the 7 areas. '
        + 'NO statistically significant difference in GANG homicides specifically between intervention and '
        + 'comparison areas.',
    },
    {
      source: 'NIJ-sponsored study',
      finding: 'Retaliatory killings decreased more than in comparison areas, across 4 sites.',
    },
  ],
  selfReportedOutcomes: [
    {
      source: 'Cure Violence Global (organization\'s own site)',
      claim: '75% reduction in killings in Charlotte, NC — a different city\'s implementation, not Chicago; '
        + 'carried here as the organization\'s own claim rather than independent Chicago evidence.',
    },
  ],
  fundingHistory: 'Real, documented instability rather than a steady program: a funding increase in 2004, '
    + 'lapses in 2007 and 2011, and a budget cut under Illinois Governor Bruce Rauner. The Chicago '
    + 'implementation ceased operating in 2021.',
};

function describeGangInterventionPrograms() {
  return {
    gryd: GRYD,
    cureViolenceChicago: CURE_VIOLENCE_CEASEFIRE_CHICAGO,
  };
}

module.exports = {
  EVIDENCE_LEVELS,
  GRYD,
  CURE_VIOLENCE_CEASEFIRE_CHICAGO,
  describeGangInterventionPrograms,
};
