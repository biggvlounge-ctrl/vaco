// Task #162: real GRYD-style gang-intervention program data, reported
// — not wired to any mechanic. See
// `server/gangInterventionPrograms.js`'s own header for the real
// citations behind each figure and the budget-figure correction this
// round made to the earlier, wrong one.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const programs = require('../server/gangInterventionPrograms.js');

test('GRYD carries the real, corrected FY2023-24 budget rather than the earlier, wrong figure', () => {
  // The earlier round's own citation was ~$12.9M. LA's City
  // Administrative Officer's own real figure is $41,373,869.
  assert.equal(programs.GRYD.budgetUsd, 41373869);
  assert.notEqual(programs.GRYD.budgetUsd, 12900000);
  assert.equal(programs.GRYD.zoneCount, 23);
  assert.equal(programs.GRYD.founded, 2007);
});

test('GRYD\'s outcome claims are kept as real, separately-sourced figures rather than averaged into one number', () => {
  assert.ok(programs.GRYD.selfReportedOutcomes.length >= 3);
  for (const outcome of programs.GRYD.selfReportedOutcomes) {
    assert.ok(outcome.source, 'every outcome claim must name its real source');
    assert.ok(outcome.claim, 'every outcome claim must state the real figure');
  }
  // The claims genuinely differ (44% / 45% / 56% / 27%) — this is the
  // real finding, not a bug to collapse into a single percentage.
  const claims = programs.GRYD.selfReportedOutcomes.map((o) => o.claim);
  assert.ok(new Set(claims).size === claims.length, 'claims should not be duplicated');
});

test('GRYD is honestly self-reported-only, and the causation caveat is carried rather than omitted', () => {
  assert.equal(programs.GRYD.evidenceLevel, 'self-reported-only');
  assert.match(programs.GRYD.causationCaveat, /contested/);
  assert.match(programs.GRYD.causationCaveat, /not been independently audited/);
});

test('Cure Violence/CeaseFire Chicago carries real INDEPENDENT evaluation evidence, genuinely mixed rather than smoothed into a success story', () => {
  const cv = programs.CURE_VIOLENCE_CEASEFIRE_CHICAGO;
  assert.equal(cv.evidenceLevel, 'independent-evaluation-mixed');
  assert.ok(cv.independentEvaluations.length >= 2);
  const skogan = cv.independentEvaluations.find((e) => /Skogan/.test(e.source));
  assert.ok(skogan, 'the real 2008 Skogan evaluation must be named');
  assert.match(skogan.finding, /NO statistically significant difference in GANG homicides/);
});

test('Cure Violence\'s self-reported Charlotte figure is explicitly labeled as a different city, not Chicago evidence', () => {
  const cv = programs.CURE_VIOLENCE_CEASEFIRE_CHICAGO;
  const charlotte = cv.selfReportedOutcomes.find((o) => /Charlotte/.test(o.claim));
  assert.ok(charlotte);
  assert.match(charlotte.claim, /different city|not independent Chicago evidence/);
});

test('Cure Violence/CeaseFire Chicago carries its real documented funding instability and 2021 discontinuation', () => {
  const cv = programs.CURE_VIOLENCE_CEASEFIRE_CHICAGO;
  assert.match(cv.fundingHistory, /2021/);
  assert.match(cv.fundingHistory, /Rauner/);
});

test('every EVIDENCE_LEVELS value used by a program is a real, declared tier', () => {
  for (const program of [programs.GRYD, programs.CURE_VIOLENCE_CEASEFIRE_CHICAGO]) {
    assert.ok(programs.EVIDENCE_LEVELS.includes(program.evidenceLevel));
  }
});

test('describeGangInterventionPrograms returns both real programs together', () => {
  const described = programs.describeGangInterventionPrograms();
  assert.equal(described.gryd, programs.GRYD);
  assert.equal(described.cureViolenceChicago, programs.CURE_VIOLENCE_CEASEFIRE_CHICAGO);
});

test('this module is reference-only — the same §9 firewall held everywhere else', () => {
  const contents = fs.readFileSync(
    path.join(__dirname, '..', 'server', 'gangInterventionPrograms.js'), 'utf8',
  );
  assert.ok(!/npc\.(ethnicity|ancestry|religion)/.test(contents),
    'gangInterventionPrograms.js must never read a per-NPC demographic field');
});

test('this module is reported, not wired to any mechanic — no generator file references it', () => {
  const serverDir = path.join(__dirname, '..', 'server');
  for (const file of ['worldgen.js', 'crime.js', 'justice.js', 'namedGangPacks.js']) {
    const contents = fs.readFileSync(path.join(serverDir, file), 'utf8');
    assert.ok(!contents.includes('gangInterventionPrograms'),
      `${file} must not read gangInterventionPrograms.js — this is a reference module, not a generation input`);
  }
});
