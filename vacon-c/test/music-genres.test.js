// The genre half of "music, instruments, all different type of
// musics... do whatever makes the game most specific." See
// musicGenres.js's own header for why this is reported rather than a
// seventh Hawkins skill, and for the RIAA-vs-Recording-Academy
// research behind the vocabulary.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const musicGenres = require('../server/musicGenres.js');
const occupations = require('../server/occupations.js');

function world() {
  return { employmentRecords: [] };
}

function employ(w, entityId, position) {
  w.employmentRecords.push({
    id: w.employmentRecords.length + 1, entity_id: entityId,
    employer_organization_id: 1, wage: 50, status: 'active', position,
  });
}

test('the six real music occupations are the same six occupations.js just added', () => {
  // Standing rule 6's shape, pointed at a list instead of a trait: a
  // hand-copied list of occupation names drifts from the real
  // vocabulary silently the day either file changes alone.
  for (const name of musicGenres.MUSIC_OCCUPATIONS) {
    const def = occupations.definitionOf(name);
    assert.ok(def, `${name} is not a real occupation in occupations.js`);
    assert.ok(
      ['Chordophones', 'Aerophones', 'Membranophones', 'Idiophones', 'Electrophones', 'Vocals']
        .includes(def.skill),
      `${name} does not exercise one of the six real instrument-family skills, got ${def.skill}`,
    );
  }
});

test('somebody with no job at all has no genre field', () => {
  const w = world();
  assert.equal(musicGenres.genreFieldFor(w, 1), null);
});

test('somebody employed at an ordinary, non-music occupation has no genre field', () => {
  const w = world();
  employ(w, 1, 'labourer');
  assert.equal(musicGenres.genreFieldFor(w, 1), null);
});

test('a real musician gets a real genre field, from the real vocabulary', () => {
  const w = world();
  employ(w, 1, 'vocalist');
  const field = musicGenres.genreFieldFor(w, 1);
  assert.ok(field, 'a vocalist should read a genre field');
  assert.ok(musicGenres.GENRE_FIELDS.includes(field));
  // "General" is a cross-genre Recording Academy Field (Record/Album/
  // Song/New Artist of the Year), never a style anybody performs IN --
  // excluded from the drawable vocabulary on purpose.
  assert.ok(!field.includes('General'));
});

test('every one of the six music occupations can read a genre field', () => {
  for (const name of musicGenres.MUSIC_OCCUPATIONS) {
    const w = world();
    employ(w, 1, name);
    assert.ok(musicGenres.genreFieldFor(w, 1), `${name} should read a genre field`);
  }
});

test('the same entity on the same world reads the same genre field twice -- replayable, per the eighty-eighth standing rule', () => {
  const w = world();
  employ(w, 1, 'drummer');
  const first = musicGenres.genreFieldFor(w, 1);
  const second = musicGenres.genreFieldFor(w, 1);
  assert.equal(first, second);
});

test('two different musicians are not forced onto the same field', () => {
  // Not a strict guarantee (eleven real Fields, draws are independent)
  // -- but across a real population they should visibly spread rather
  // than everybody landing on Field #1, which is what a broken index
  // or a seed collision would look like.
  const w = world();
  const seen = new Set();
  for (let id = 1; id <= 40; id += 1) {
    employ(w, id, musicGenres.MUSIC_OCCUPATIONS[id % musicGenres.MUSIC_OCCUPATIONS.length]);
    seen.add(musicGenres.genreFieldFor(w, id));
  }
  assert.ok(seen.size > 3, `40 musicians drew only ${seen.size} distinct genre fields`);
});

test('the vocabulary is the Recording Academy\'s current eleven genre Fields, General excluded', () => {
  assert.equal(musicGenres.GENRE_FIELDS.length, 11);
  assert.ok(musicGenres.GENRE_FIELDS.every((f) => typeof f === 'string' && f.length > 0));
  assert.ok(new Set(musicGenres.GENRE_FIELDS).size === musicGenres.GENRE_FIELDS.length, 'no duplicate Fields');
});
