// Task #161: Italian-American organized crime (La Cosa Nostra) and real
// cartel-subset splits, as their own reference-data module — see
// `server/organizedCrimeReference.js`'s own header for why this is a
// separate module from `namedGangPacks.js` rather than forced into its
// per-city-faction shape, and for the real citations behind each entry.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ref = require('../server/organizedCrimeReference.js');

test('LA_COSA_NOSTRA names all five traditional NYC families, each with a real confidence tier', () => {
  const nycFamilyNames = ref.LA_COSA_NOSTRA.families
    .filter((f) => f.city === 'new-york')
    .map((f) => f.name);
  for (const name of ['Bonanno', 'Colombo', 'Gambino', 'Genovese', 'Lucchese']) {
    assert.ok(nycFamilyNames.some((n) => n.startsWith(name)), `missing NYC family: ${name}`);
  }
  for (const family of ref.LA_COSA_NOSTRA.families) {
    assert.ok(family.name, 'every family must be named');
    assert.ok(family.city, `${family.name} must name a real city`);
    assert.ok(ref.CONFIDENCE_LEVELS.includes(family.confidence),
      `${family.name}'s confidence "${family.confidence}" must be one of ${ref.CONFIDENCE_LEVELS.join(', ')}`);
  }
});

test('LA_COSA_NOSTRA distinguishes the directly-cited 2025 NYC families from the historically-documented ones outside it', () => {
  const nyc = ref.LA_COSA_NOSTRA.families.filter((f) => f.city === 'new-york');
  const outsideNyc = ref.LA_COSA_NOSTRA.families.filter((f) => f.city !== 'new-york');
  assert.ok(nyc.length >= 5);
  assert.ok(outsideNyc.length > 0, 'real families outside New York should also be named');
  for (const family of nyc) {
    assert.equal(family.confidence, 'well-sourced-current',
      `${family.name} is a current NYC family and should carry the current-confirmed tier`);
  }
  for (const family of outsideNyc) {
    assert.equal(family.confidence, 'historical-well-documented',
      `${family.name} was not independently re-confirmed as currently active this round`);
  }
});

test('LA_COSA_NOSTRA carries a real, dated activity citation, not a bare claim', () => {
  assert.match(ref.LA_COSA_NOSTRA.currentActivityCitation, /2025/);
  assert.match(ref.LA_COSA_NOSTRA.currentActivityCitation, /Patel|FBI/);
});

test('CARTEL_SUBSET_SPLITS names all three real splits the task asked for, each a real internal fracture rather than a city-faction roster', () => {
  const cartels = ref.CARTEL_SUBSET_SPLITS.map((s) => s.cartel);
  assert.deepEqual(new Set(cartels), new Set(['sinaloa-cartel', 'gulf-cartel', 'cjng']));
  for (const split of ref.CARTEL_SUBSET_SPLITS) {
    assert.ok(split.name, 'every split must be named');
    assert.ok(split.originEvent, `${split.cartel} must name a real originating event`);
    assert.ok(split.openConflictDate, `${split.cartel} must carry a real date`);
    assert.ok(ref.CONFIDENCE_LEVELS.includes(split.confidence),
      `${split.cartel}'s confidence must be a real tier`);
    // The twenty-fifth standing rule's own discipline: an unconfirmed
    // casualty figure is declared null rather than quietly guessed.
    assert.equal(split.citedCasualtyFigure, null);
  }
});

test('the Sinaloa Cartel split is dated to the real 2024 Culiacán conflict and the El Mayo handover, not invented', () => {
  const sinaloa = ref.CARTEL_SUBSET_SPLITS.find((s) => s.cartel === 'sinaloa-cartel');
  assert.equal(sinaloa.name, 'Los Chapitos vs. La Mayiza');
  assert.equal(sinaloa.openConflictDate, '2024-09-09');
  assert.match(sinaloa.originEvent, /Mayo|Zambada/);
});

test('the Gulf Cartel split carries the real, named disagreement between sources rather than smoothing it over', () => {
  const gulf = ref.CARTEL_SUBSET_SPLITS.find((s) => s.cartel === 'gulf-cartel');
  assert.match(gulf.note, /DISAGREE/);
  assert.match(gulf.note, /no longer exists as a unified organization/);
});

test('the CJNG entry is a leadership transition, not a two-sided war, and carries the real succession dispute as contested', () => {
  const cjng = ref.CARTEL_SUBSET_SPLITS.find((s) => s.cartel === 'cjng');
  assert.equal(cjng.type, 'leadership-flux');
  assert.equal(cjng.confidence, 'disputed-structure');
  assert.match(cjng.originEvent, /Mencho|Oseguera/);
  assert.match(cjng.note, /CONTESTED/);
});

test('describeOrganizedCrimeReference returns both real halves together', () => {
  const described = ref.describeOrganizedCrimeReference();
  assert.equal(described.laCosaNostra, ref.LA_COSA_NOSTRA);
  assert.equal(described.cartelSubsetSplits, ref.CARTEL_SUBSET_SPLITS);
});

test('this module is reference-only — nothing in server/ reads npc.ethnicity or npc.ancestry to decide whether it applies, the same §9 firewall held everywhere else', () => {
  // Mirrors test/ethnicity.test.js's own forbidden-file scan, scoped to
  // this one new module: a flat reference table generates and decides
  // nothing about any NPC.
  const serverDir = path.join(__dirname, '..', 'server');
  const contents = fs.readFileSync(path.join(serverDir, 'organizedCrimeReference.js'), 'utf8');
  assert.ok(!/npc\.(ethnicity|ancestry|religion)/.test(contents),
    'organizedCrimeReference.js must never read a per-NPC demographic field');
});

test('this module is read by nothing in worldgen.js, crime.js or namedGangPacks.js — reported, not wired to any mechanic', () => {
  const serverDir = path.join(__dirname, '..', 'server');
  for (const file of ['worldgen.js', 'crime.js', 'namedGangPacks.js']) {
    const contents = fs.readFileSync(path.join(serverDir, file), 'utf8');
    assert.ok(!contents.includes('organizedCrimeReference'),
      `${file} must not read organizedCrimeReference.js — this is a reference module, not a generation input`);
  }
});
