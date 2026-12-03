// server/musicGenres.js
//
// The genre half of a direct instruction: "music, instruments, all
// different type of musics... do whatever makes the game most
// specific." `gifts.js`/`traits.js` close the INSTRUMENT half (six
// real Hornbostel & Sachs families plus Vocals, in place of the one
// flat `Music` skill); this file closes the GENRE half, for the real
// occupations (`stringMusician`, `windMusician`, `drummer`,
// `percussionist`, `electronicMusician`, `vocalist`,
// `occupations.js`'s own comment on why six) those skills now draw.
//
// ---------------------------------------------------------------------
// Why this is reported, not a seventh Hawkins skill
// ---------------------------------------------------------------------
// A gift in `gifts.js` is a NATURAL APTITUDE -- what somebody is born
// for. Genre is a stylistic choice layered on top of an instrument or
// voice, the same relationship `jewishObservancePacks.js`'s `branch`
// has to `religion`: a second, narrower real fact about somebody who
// already has the first one, not a competing "born for this" aptitude
// of its own. Nobody is born with a natural gift for country music
// specifically, the way the gifts system's own `Combat` test insists a
// gift is innate rather than trained. So genre is a REPORTED,
// never-stored read, exactly the posture `influence.js`/
// `characterCreation.describeFamilyTree` already hold for "real,
// computed, derived from the live world, never cached on the entity".
//
// ---------------------------------------------------------------------
// The vocabulary is the Recording Academy's current genre Fields --
// checked fresh, not assumed, and RIAA was checked first and ruled out
// ---------------------------------------------------------------------
// RIAA does not publish a "revenue by genre" category list at all --
// verified directly against its own current reports
// (RIAA-Mid-Year-Revenue-2025.pdf, RIAA-2024Year-End-Revenue-Report.pdf,
// both riaa.com) -- RIAA breaks revenue down by FORMAT (streaming,
// download, physical, sync), never by genre, and its only genre-
// specific output is a standalone Latin-only report. The genre
// breakdown that circulates publicly under "industry revenue by
// genre" (R&B/Hip-Hop, Rock, Pop, Country, Latin, Christian/Gospel,
// with streaming-share numbers) is actually Luminate's (formerly
// Nielsen Music/MRC Data) Year-End Music Report, a different
// organization -- and even that could only be partly confirmed here
// (six categories corroborated through secondary coverage of its 2025
// report; its own full list and exact percentages could not be
// fetched directly). Forcing every one of this file's Fields onto that
// partial, differently-bounded six-category breakdown would be the
// twenty-fifth/fifty-first standing rules' mistake -- a handful of
// real data points is not its own completeness -- so it is not used
// here at all, named only so the next pass does not re-discover it.
//
// The real, current, directly-verified source instead is the Recording
// Academy's own live category page (grammy.com/awards/categories,
// fetched directly), which groups every GRAMMY award into twelve
// Fields -- General plus eleven genre Fields -- as of the 69th Annual
// GRAMMY Awards (Feb 2027 ceremony). This supersedes the older,
// commonly-cited 17-Field structure: the Academy consolidated to this
// 11-genre-Field-plus-General shape starting with the 66th ceremony
// (2024) and it still holds. `General` is cross-genre (Record/Album/
// Song/New Artist of the Year) rather than a style, so it is excluded
// from the drawable vocabulary below -- every musician has SOME genre,
// nobody's genre is "general".
const GENRE_FIELDS = [
  'Pop & Dance/Electronic',
  'Rock, Metal & Alternative Music',
  'R&B, Rap & Spoken Word Poetry',
  'Jazz, Traditional Pop, Contemporary Instrumental & Musical Theater',
  'Country & American Roots Music',
  'Gospel & Contemporary Christian Music',
  'Latin, Global, African, Reggae & New Age, Ambient, Or Chant',
  "Children's, Comedy, Audio Book Narration and Storytelling, Visual Media & Music Video/Film",
  'Package, Notes & Historical',
  'Production, Engineering, Composition & Arrangement',
  'Classical',
];

// The six real occupations `occupations.js` added for this same round
// -- see that file's own comment for why there are six rather than one
// flat `musician`. Checked against `OCCUPATIONS` by
// `test/music-genres.test.js` rather than duplicated by hand, so this
// list cannot silently drift from the occupations it is actually
// gating on.
const MUSIC_OCCUPATIONS = [
  'stringMusician', 'windMusician', 'drummer',
  'percussionist', 'electronicMusician', 'vocalist',
];

const { seededDraw } = require('./seeded.js');
const occupations = require('./occupations.js');

// **No instrument-to-genre correlation is drawn, on purpose.** No real
// source ties Hornbostel & Sachs' instrument families to Grammy genre
// Fields -- a violinist plays classical, country, rock or pop with
// equal real-world frequency -- and inventing a correspondence would
// be exactly the fabricated-causal-claim mistake CLAUDE.md's own
// thirty-third standing rule names for political lean. The draw is
// independent of which of the six skills got someone the job.
//
// **Equally weighted, honestly, because no complete real distribution
// across all eleven Fields exists.** The partial Luminate figures
// above cover six differently-bounded categories, not these eleven --
// see the header above for why they are not forced onto this
// vocabulary. Same posture `politicalTypologyPacks.js` already states
// for `npc.politicalTypology`: an honest limitation, named rather than
// hidden, not a weighted draw dressed up as more precise than it is.
//
// Real, computed, never stored -- `null` for anyone who does not
// currently hold one of the six real music occupations, the same
// restraint `islamicSectPacks.js`/`jewishObservancePacks.js` already
// hold gating on a real upstream field rather than drawing for
// everybody.
function genreFieldFor(worldState, entityId) {
  const name = occupations.occupationOf(worldState, entityId);
  if (!name || !MUSIC_OCCUPATIONS.includes(name)) return null;
  const index = Math.min(
    GENRE_FIELDS.length - 1,
    Math.floor(seededDraw([entityId, 'music-genre-field']) * GENRE_FIELDS.length),
  );
  return GENRE_FIELDS[index];
}

module.exports = { GENRE_FIELDS, MUSIC_OCCUPATIONS, genreFieldFor };
