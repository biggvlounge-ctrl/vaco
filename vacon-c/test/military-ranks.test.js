// Task #180 — the real rank/branch taxonomy itself (militaryRanks.js),
// read-only reference data with no world to build. See membership.js's
// `militaryRankFor` for the live-assignment half, tested separately.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const militaryRanks = require('../server/militaryRanks.js');

test('exactly five real branches — not six, the Space Force is deliberately absent', () => {
  assert.deepEqual(militaryRanks.BRANCHES, [
    'army', 'navy', 'air force', 'marine corps', 'coast guard',
  ]);
  assert.equal(militaryRanks.isRealBranch('space force'), false);
});

test('isRealBranch rejects anything not on the real list', () => {
  assert.equal(militaryRanks.isRealBranch('army'), true);
  assert.equal(militaryRanks.isRealBranch('Army'), false, 'case-sensitive — the real key is lowercase');
  assert.equal(militaryRanks.isRealBranch('starfleet'), false);
  assert.equal(militaryRanks.isRealBranch(null), false);
});

test('enlisted is always 9 real grades, officer always 10, across every real branch', () => {
  for (const branch of militaryRanks.BRANCHES) {
    assert.equal(militaryRanks.highestGradeFor(branch, 'enlisted'), 9, branch);
    assert.equal(militaryRanks.highestGradeFor(branch, 'officer'), 10, branch);
  }
});

test('rankTitleFor returns the real title at a real grade', () => {
  assert.equal(militaryRanks.rankTitleFor('army', 'enlisted', 4), 'Specialist');
  assert.equal(militaryRanks.rankTitleFor('marine corps', 'enlisted', 4), 'Corporal');
  assert.equal(militaryRanks.rankTitleFor('navy', 'officer', 10), 'Admiral');
  assert.equal(militaryRanks.rankTitleFor('coast guard', 'officer', 1), 'Ensign');
});

test('rankTitleFor returns null for any branch/tier/grade combination that is not real', () => {
  assert.equal(militaryRanks.rankTitleFor('space force', 'enlisted', 1), null, 'not a real branch');
  assert.equal(militaryRanks.rankTitleFor('army', 'enlisted', 10), null, 'enlisted tops out at 9');
  assert.equal(militaryRanks.rankTitleFor('army', 'officer', 11), null, 'officer tops out at 10');
  assert.equal(militaryRanks.rankTitleFor('army', 'enlisted', 0), null, 'grades start at 1');
  assert.equal(militaryRanks.rankTitleFor('army', 'sorcerer', 1), null, 'not a real tier');
});

test('warrant grades genuinely disagree between branches, not a uniform 1..5', () => {
  assert.equal(militaryRanks.rankTitleFor('army', 'warrant', 1), 'Warrant Officer 1');
  assert.equal(militaryRanks.rankTitleFor('army', 'warrant', 5), 'Chief Warrant Officer 5');

  // The Navy's real active range is W-2 through W-5 — no W-1.
  assert.equal(militaryRanks.rankTitleFor('navy', 'warrant', 1), null);
  assert.equal(militaryRanks.rankTitleFor('navy', 'warrant', 2), 'Chief Warrant Officer 2');

  // The Coast Guard's real active range is narrower still — W-2
  // through W-4 only, no W-1 and no W-5.
  assert.equal(militaryRanks.rankTitleFor('coast guard', 'warrant', 1), null);
  assert.equal(militaryRanks.rankTitleFor('coast guard', 'warrant', 5), null);
  assert.equal(militaryRanks.rankTitleFor('coast guard', 'warrant', 4), 'Chief Warrant Officer 4');

  assert.equal(militaryRanks.highestGradeFor('coast guard', 'warrant'), 4);
  assert.equal(militaryRanks.highestGradeFor('navy', 'warrant'), 5);
  assert.equal(militaryRanks.highestGradeFor('army', 'warrant'), 5);
});

test('Army/Air Force/Marine Corps share one officer ladder; Navy/Coast Guard share a different one', () => {
  assert.deepEqual(militaryRanks.OFFICER_RANKS.army, militaryRanks.OFFICER_RANKS['air force']);
  assert.deepEqual(militaryRanks.OFFICER_RANKS.army, militaryRanks.OFFICER_RANKS['marine corps']);
  assert.deepEqual(militaryRanks.OFFICER_RANKS.navy, militaryRanks.OFFICER_RANKS['coast guard']);
  assert.notDeepEqual(militaryRanks.OFFICER_RANKS.army, militaryRanks.OFFICER_RANKS.navy);
});

test('each real branch has exactly one named senior-enlisted-advisor billet, reported as data', () => {
  for (const branch of militaryRanks.BRANCHES) {
    assert.equal(typeof militaryRanks.SERVICE_SENIOR_ENLISTED[branch], 'string');
  }
  assert.equal(militaryRanks.SERVICE_SENIOR_ENLISTED.army, 'Sergeant Major of the Army');
  assert.equal(militaryRanks.SERVICE_SENIOR_ENLISTED.navy, 'Master Chief Petty Officer of the Navy');
});
