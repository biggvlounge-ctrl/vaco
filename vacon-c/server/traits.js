// server/traits.js
//
// Trait data and trait-generation logic, extracted from engine.js as
// locked Day 1 step 1 (see dev-docs/phase-1-trait-split/). The base
// extraction — TRAIT_FAMILIES, randomTraitValue(), and
// generateTraitSheet() — is unchanged from the engine.js versions.
//
// The Skills family below is step 3 (locked Day 1 order), added here
// out of strict order because step 2 (Postgres trait_definitions
// migration, which normally comes between steps 1 and 3) is blocked
// pending VACANCY_POSTGRESQL_SCHEMA.sql. Skills data itself has no DB
// dependency, so adding it doesn't conflict with step 2 landing later
// — but step 2's migration still needs to happen before this is
// considered fully "in order."
//
// Verified against VACANCY_TRAIT_DATABASE_ATTACHMENT.md (Document 7,
// full handoff): this file's TRAIT_FAMILIES WAS byte-identical to that
// doc's literal object, including skills — 20 families, 114 traits,
// before the real `efficiency` family (21st, 8 traits, 122 total) was
// added on top per direct instruction — see that family's own comment
// for why and `economy.productivityOf` for its real reader. The "18
// families, 92 traits" / "19 families, 98 traits" language elsewhere
// in that doc's own prose undercounts its own listed array by one
// family; that's a pre-existing off-by-one in the docs' summary text,
// not a data mismatch — the literal data was
// correct here all along. A 123rd individual trait (`skills.Driving`,
// task #127) joined on top of that same 122, for the identical reason
// `efficiency` did — see the `skills` family's own comment above.

'use strict';

// ---------------------------------------------------------------------------
// TRAIT_FAMILIES — individual tier only.
// physical..personality copied verbatim from VACANCY_TRAIT_DATABASE_
// ATTACHMENT.md (Document 7) via engine.js. skills copied verbatim from
// dev-docs/phase-1-trait-split/context.md (step 3, added here).
// ---------------------------------------------------------------------------
const TRAIT_FAMILIES = {
  physical: ['Strength', 'Endurance', 'Agility', 'Reflexes', 'Pain Tolerance',
             'Recovery Rate', 'Vision Acuity', 'Stamina'],
  mental: ['Intelligence', 'Memory', 'Focus', 'Problem Solving', 'Creativity',
           'Adaptability', 'Risk Assessment', 'Learning Speed', 'Curiosity'],
  emotional: ['Empathy', 'Volatility', 'Resilience', 'Optimism',
              'Attachment Style', 'Grief Processing'],
  psychological: ['Paranoia', 'Impulsivity', 'Narcissism', 'Trust Threshold',
                  'Delusion Susceptibility', 'Compulsiveness'],
  behavioral: ['Aggression', 'Patience', 'Honesty', 'Discipline',
               'Recklessness', 'Conformity'],
  social: ['Charisma', 'Persuasion', 'Network Reach', 'Reputation',
           'Group Loyalty', 'Social Mobility'],
  economic: ['Greed', 'Frugality', 'Risk Appetite', 'Barter Skill',
             'Resource Hoarding', 'Debt Tolerance'],
  educational: ['Literacy', 'Technical Knowledge', 'Historical Knowledge',
                'Self-Taught Aptitude'],
  criminal: ['Stealth', 'Deception', 'Black Market Ties', 'Heat Tolerance',
             'Crew Loyalty'],
  combat: ['Melee Skill', 'Ranged Skill', 'Tactical Awareness', 'Bloodlust',
           'Composure Under Fire', 'Weapon Mastery'],
  sports: ['Speed', 'Coordination', 'Competitive Drive', 'Team Chemistry',
           'Injury Resistance'],
  health: ['Immune Response', 'Nutrition Status', 'Chronic Conditions',
           'Sleep Quality'],
  technology: ['Machinery Aptitude', 'Electronics Repair',
               'Signal/Comms Literacy', 'Salvage Engineering'],
  environmental: ['Weather Tolerance', 'Wilderness Survival',
                  'Urban Navigation', 'Contamination Resistance'],
  leadership: ['Command Presence', 'Strategic Vision', 'Delegation',
               'Crisis Composure', 'Vision', 'Corruption Risk'],
  reputation: ['Fear Factor', 'Trustworthiness', 'Notoriety',
               'Faction Standing'],
  faction: ['Ideological Alignment', 'Defection Risk', 'Recruitment Draw',
            'Territorial Instinct'],
  special: ['Artifact Sensitivity', 'Signal Perception', 'Anomaly Resistance'],
  personality: ['Confidence', 'Teaching Ability'],
  skills: ['Communication', 'Leadership', 'Engineering', 'Medicine',
           'Science', 'Technology', 'Art', 'Business', 'Agriculture',
           'Construction', 'Combat', 'Athletics', 'Crafting', 'Research',
           'Management',
           // By direct instruction: "music, instruments, all different
           // types of music... do whatever makes the game most
           // specific." `Music` (one flat skill) is replaced by six
           // real, distinct skills -- five real instrument families
           // from Hornbostel & Sachs' 1914 classification
           // (`gifts.js`'s own header has the full citation) plus
           // `Vocals`, which that real taxonomy explicitly excludes
           // from "instrument" since the voice is not an artificial
           // device.
           'Chordophones', 'Aerophones', 'Membranophones', 'Idiophones',
           'Electrophones', 'Vocals',
           // Task #127, by direct backlog instruction ("real Driving
           // skill/trait, currently missing entirely"). Checked
           // directly before adding: no spec document in this repo
           // (VACANCY_TRAIT_DATABASE_ATTACHMENT.md,
           // VACANCY_CONSOLIDATED_MASTER_SPEC.md,
           // VACANCY_MASTER_SESSION_INDEX.md) names a driving-related
           // trait anywhere — `vehicles.js`'s own comment calling out
           // the missing km/day figure is about PACE, not about a
           // skill. Same shape as this file's own `efficiency` family
           // below: a real, named gap this sheet never covered, added
           // here rather than left absent, with a real reader the
           // same day (`vehicles.kmPerDayFor`'s new modulator — see
           // that file's own header).
           'Driving'],
  // Family #21, added per direct instruction ("add any traits... that
  // would make it more efficient"). A real, missing dimension, checked
  // for first rather than assumed absent: no existing family or
  // individual trait name anywhere in this sheet covers how well
  // someone converts effort into results, distinct from raw skill
  // (what they know how to do) or Discipline/Focus (whether they apply
  // themselves) -- this is about the METHOD, not the capability or the
  // will. Given a real reader on the day it was added
  // (`economy.productivityOf`'s own new modulator term, see its
  // header) rather than left to sit as an eleventh-rule risk.
  efficiency: ['Time Management', 'Resourcefulness', 'Process Optimization',
               'Follow-Through', 'Multitasking', 'Delegation Skill',
               'Waste Reduction', 'Prioritization'],
};

// ---------------------------------------------------------------------------
// Trait value generation
// ---------------------------------------------------------------------------
// trait_definitions.min_value/max_value/default_value default to 0/100/50
// in the schema. Generate around that default with natural-looking spread
// (average of three uniforms, a cheap approximation of a normal curve)
// rather than flat uniform random, then clamp to [0, 100].
function randomTraitValue() {
  const sample = (Math.random() + Math.random() + Math.random()) / 3; // ~N(0.5, small variance)
  const value = Math.round(sample * 100);
  return Math.max(0, Math.min(100, value));
}

// Generate a full trait sheet across every family in TRAIT_FAMILIES.
// Shape: { physical: { Strength: 62, Endurance: 40, ... }, mental: {...}, ... }
function generateTraitSheet() {
  const sheet = {};
  for (const [family, traitNames] of Object.entries(TRAIT_FAMILIES)) {
    sheet[family] = {};
    for (const traitName of traitNames) {
      sheet[family][traitName] = randomTraitValue();
    }
  }
  return sheet;
}

module.exports = {
  TRAIT_FAMILIES,
  randomTraitValue,
  generateTraitSheet,
};
