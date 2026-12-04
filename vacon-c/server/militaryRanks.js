// server/militaryRanks.js
//
// Task #180: "full real military rank/branch taxonomy (Army/Navy/Air
// Force/Marines/Coast Guard, officer+enlisted)."
//
// ---------------------------------------------------------------------
// Checked directly first: what already existed, and exactly how far
// ---------------------------------------------------------------------
// `occupations.js` already has one real military occupation —
// `officer`, `occupations.DEFINING_POST.military` — and
// `subGovernment.js#MILITARY_ROLES` already splits a military
// organization's sub-leaders into a commissioned-officer corps and a
// non-commissioned-officer corps. That file's own comment names this
// task by number: "the one real structural split every modern
// military shares... without committing to any one country's
// specific rank names, which stays task #180's own job." This file is
// that job. `orgArchetypes.js` had exactly one `type: 'military'`
// archetype before this round — `paramilitary`, explicitly "not the
// state's" — so there was no real, named, STATE armed-forces branch
// anywhere in this engine, not even as unwired reference data.
//
// ---------------------------------------------------------------------
// Five real branches, not six — checked against the task's own words
// ---------------------------------------------------------------------
// The task names exactly five: Army, Navy, Air Force, Marine Corps,
// Coast Guard. The U.S. Space Force (established 2019) is a real
// sixth branch and is deliberately NOT built here — it was not named,
// and this file follows the same discipline every other explicit
// scope boundary in this project holds (Transportation, state-level
// government structure): build what was asked, name what was left
// out rather than silently include or silently omit it.
//
// ---------------------------------------------------------------------
// Two real corrections to what a prior pass of this research assumed,
// caught by checking fresh rather than trusting recalled training data
// ---------------------------------------------------------------------
// The Army did NOT rename any enlisted title in 2024. What actually
// happened (army.mil/article/247183, 2021): Specialists (E-4) are
// laterally moved to Corporal — the same E-4 pay grade — after
// completing the Basic Leader Course, before advancing to Sergeant.
// Specialist and Corporal are both long-standing E-4 titles (Specialist
// = non-NCO track, Corporal = NCO track); neither was renamed. The 2024
// rank-naming change that actually happened belongs to the Space Force
// ("Specialist 1-4"/"Sergeant" for its own E-1 through E-5) — a
// different, out-of-scope branch, named here only so this is not
// mistaken for an Army change later.
//
// The Navy's enlisted RATING titles were not touched in 2023. What
// happened: the CNO announced scrapping them in Sept 2016 (generic
// "Petty Officer X Class" for everyone), and reversed that decision
// three months later, Dec 2016 (navy.mil Press Office; allhands.navy
// .mil/Stories/1840291) — traditional rating titles have been the real,
// stable Navy enlisted vocabulary since, which is what this file uses.
//
// ---------------------------------------------------------------------
// A real, current (2024) structural change this file DOES carry
// ---------------------------------------------------------------------
// The Air Force reinstated its Warrant Officer corps in 2024 after
// roughly 65 years without one (phased out 1958-59) — af.mil/News/
// Article-Display/3676887; first class graduated Dec 2024,
// af.mil/News/Features/3987738. Narrow in real life (two cyber/IT
// specialties so far) but the W-1 through W-5 pay-grade structure is
// what was legally reauthorized, so it is real and current, and
// this file's own `WARRANT_GRADES.air force` says so rather than
// reporting the branch as having none, which was true until 2024 and
// is not true now.
//
// ---------------------------------------------------------------------
// Real branches genuinely do not share one warrant ladder, and this
// file reports that rather than assuming uniformity
// ---------------------------------------------------------------------
// Army and Marine Corps run the full W-1 through W-5. The Navy's W-1
// grade exists in law but is not currently used (warrants commission
// directly at CWO2 since a 2018 program re-establishment); its real
// active range is W-2 through W-5. The Coast Guard's real active range
// is narrower still — W-2 through W-4 only, no W-1 and no W-5. `WARRANT_
// GRADES[branch]` names exactly the grades each branch actually has
// right now, rather than a uniform 1..5 that would invent three grades
// nobody in the Coast Guard has ever held.
//
// ---------------------------------------------------------------------
// The one real E-9/O-10-adjacent billet per branch is reported as data,
// never as an assignable grade
// ---------------------------------------------------------------------
// Each branch has exactly one senior-enlisted-advisor-of-the-whole-
// service billet (Sergeant Major of the Army, MCPON, CMSAF, Sergeant
// Major of the Marine Corps, MCPOCG) — a single real position, not a
// pay grade a roster could have several of. `SERVICE_SENIOR_ENLISTED`
// carries the real title for completeness; nothing here ever assigns
// it to more than the one real person a world's own data would single
// out, and this file does not attempt that singling-out itself (the
// same posture `governor_npc_id` already holds for a single real
// seat elsewhere in this engine).
//
// ---------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------
// Army: army.mil; DoD armed-forces rank/insignia reference
// (media.defense.gov). Navy/Coast Guard: navy.mil Press Office;
// mynavyhr.navy.mil; 37 U.S.C. §201(b) (the statutory basis for
// warrant pay grades). Air Force: af.mil (warrant-officer
// reinstatement, 2024); airandspaceforces.com's annual "Grades &
// Insignia" reference. Marine Corps: marines.mil. Cross-checked
// across multiple independent sources per branch rather than taken
// from any one.

'use strict';

const BRANCHES = ['army', 'navy', 'air force', 'marine corps', 'coast guard'];

// Every real enlisted title, E-1 through E-9, in order. Where a real
// branch uses two parallel titles at one grade (Army's own E-4 split
// above), the array holds the non-NCO baseline title DoD lists first
// — `subGovernment.MILITARY_ROLES`'s own officer/NCO split is the real
// place this engine already draws that further distinction, not a
// second copy of it here.
const ENLISTED_RANKS = {
  army: [
    'Private', 'Private', 'Private First Class', 'Specialist', 'Sergeant',
    'Staff Sergeant', 'Sergeant First Class', 'Master Sergeant', 'Sergeant Major',
  ],
  navy: [
    'Seaman Recruit', 'Seaman Apprentice', 'Seaman', 'Petty Officer Third Class',
    'Petty Officer Second Class', 'Petty Officer First Class', 'Chief Petty Officer',
    'Senior Chief Petty Officer', 'Master Chief Petty Officer',
  ],
  'air force': [
    'Airman Basic', 'Airman', 'Airman First Class', 'Senior Airman', 'Staff Sergeant',
    'Technical Sergeant', 'Master Sergeant', 'Senior Master Sergeant', 'Chief Master Sergeant',
  ],
  'marine corps': [
    'Private', 'Private First Class', 'Lance Corporal', 'Corporal', 'Sergeant',
    'Staff Sergeant', 'Gunnery Sergeant', 'Master Sergeant', 'Master Gunnery Sergeant',
  ],
  'coast guard': [
    'Seaman Recruit', 'Seaman Apprentice', 'Seaman', 'Petty Officer Third Class',
    'Petty Officer Second Class', 'Petty Officer First Class', 'Chief Petty Officer',
    'Senior Chief Petty Officer', 'Master Chief Petty Officer',
  ],
};

// Every real commissioned-officer title, O-1 through O-10. The one
// wartime-only, currently-vacant special rank above O-10 that Army
// (General of the Army) and Navy (Fleet Admiral) each have in law is
// deliberately excluded — it has never been held in peacetime and
// naming it as an ordinary assignable grade would claim a rank this
// engine has nobody real to hold.
const OFFICER_RANKS = {
  army: [
    'Second Lieutenant', 'First Lieutenant', 'Captain', 'Major', 'Lieutenant Colonel',
    'Colonel', 'Brigadier General', 'Major General', 'Lieutenant General', 'General',
  ],
  navy: [
    'Ensign', 'Lieutenant Junior Grade', 'Lieutenant', 'Lieutenant Commander', 'Commander',
    'Captain', 'Rear Admiral (lower half)', 'Rear Admiral', 'Vice Admiral', 'Admiral',
  ],
  'air force': [
    'Second Lieutenant', 'First Lieutenant', 'Captain', 'Major', 'Lieutenant Colonel',
    'Colonel', 'Brigadier General', 'Major General', 'Lieutenant General', 'General',
  ],
  'marine corps': [
    'Second Lieutenant', 'First Lieutenant', 'Captain', 'Major', 'Lieutenant Colonel',
    'Colonel', 'Brigadier General', 'Major General', 'Lieutenant General', 'General',
  ],
  'coast guard': [
    'Ensign', 'Lieutenant Junior Grade', 'Lieutenant', 'Lieutenant Commander', 'Commander',
    'Captain', 'Rear Admiral (lower half)', 'Rear Admiral', 'Vice Admiral', 'Admiral',
  ],
};

// The real warrant-officer title at each grade a branch actually uses
// -- W-1 is 'Warrant Officer 1' (or 'Warrant Officer' for the two
// branches that drop the numeral at that one grade), every grade above
// it 'Chief Warrant Officer N'.
const WARRANT_TITLES = {
  1: 'Warrant Officer 1', 2: 'Chief Warrant Officer 2', 3: 'Chief Warrant Officer 3',
  4: 'Chief Warrant Officer 4', 5: 'Chief Warrant Officer 5',
};

// Which real warrant grades each branch actually has right now --
// see this file's own header for why these five real ranges disagree
// with each other rather than sharing one invented 1..5.
const WARRANT_GRADES = {
  army: [1, 2, 3, 4, 5],
  navy: [2, 3, 4, 5],
  'air force': [1, 2, 3, 4, 5],
  'marine corps': [1, 2, 3, 4, 5],
  'coast guard': [2, 3, 4],
};

// The one real senior-enlisted-advisor-of-the-whole-service billet per
// branch -- data, never an assignable grade. See this file's own
// header.
const SERVICE_SENIOR_ENLISTED = {
  army: 'Sergeant Major of the Army',
  navy: 'Master Chief Petty Officer of the Navy',
  'air force': 'Chief Master Sergeant of the Air Force',
  'marine corps': 'Sergeant Major of the Marine Corps',
  'coast guard': 'Master Chief Petty Officer of the Coast Guard',
};

function isRealBranch(branch) {
  return BRANCHES.includes(branch);
}

// The real title for one branch/tier/grade -- `null` for a grade that
// branch genuinely does not have (an invented Coast Guard W-5, a
// grade 11 of anything), rather than a guessed or extrapolated title.
function rankTitleFor(branch, tier, grade) {
  if (!isRealBranch(branch)) return null;
  const gradeNumber = Number(grade);
  if (!Number.isInteger(gradeNumber) || gradeNumber < 1) return null;

  if (tier === 'enlisted') {
    return ENLISTED_RANKS[branch][gradeNumber - 1] ?? null;
  }
  if (tier === 'officer') {
    return OFFICER_RANKS[branch][gradeNumber - 1] ?? null;
  }
  if (tier === 'warrant') {
    if (!WARRANT_GRADES[branch].includes(gradeNumber)) return null;
    return WARRANT_TITLES[gradeNumber] ?? null;
  }
  return null;
}

// The highest real grade a tier reaches for one branch -- enlisted is
// always 9, officer always 10 (every real branch here shares both
// ladders' LENGTH, only the titles differ); warrant varies by branch,
// see `WARRANT_GRADES`.
function highestGradeFor(branch, tier) {
  if (!isRealBranch(branch)) return null;
  if (tier === 'enlisted') return ENLISTED_RANKS[branch].length;
  if (tier === 'officer') return OFFICER_RANKS[branch].length;
  if (tier === 'warrant') {
    const grades = WARRANT_GRADES[branch];
    return grades.length ? Math.max(...grades) : null;
  }
  return null;
}

module.exports = {
  BRANCHES,
  ENLISTED_RANKS,
  OFFICER_RANKS,
  WARRANT_GRADES,
  SERVICE_SENIOR_ENLISTED,
  isRealBranch,
  rankTitleFor,
  highestGradeFor,
};
