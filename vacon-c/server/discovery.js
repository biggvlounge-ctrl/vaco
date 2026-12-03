// server/discovery.js
//
// **What is actually inside a landmark.**
//
// `KEY_LOCATION_DISCOVERY_WORD_OF_MOUTH_SYSTEM.md` is unusually
// concrete: "the Key building types should be the primary source of
// high-tier discoveries — books, weapons, technology, artifacts", with
// a pool per type. Hospitals hold medical books and medicine.
// Schools and libraries hold knowledge books across every category.
// Churches and museums hold cultural and historical artifacts.
// Skyscrapers hold technology, blueprints and business records. Caves
// hold natural resources and lost pre-collapse technology. Government
// buildings hold laws, records and security equipment.
//
// ---------------------------------------------------------------------
// It was all there already, as a string
// ---------------------------------------------------------------------
// `landmarks.KEY_BUILDING_TYPES` carries a `discovery` field on all
// twenty-three hero categories and all ten retail ones, quoted verbatim
// from those two documents. **`grep` for a reader returns nothing.**
// Thirty-three loot tables, written down, correct, and decorative —
// `landmark_category` has exactly three readers in the whole engine
// (staffing, migration, and a count statistic) and none of them is
// this. The eleventh standing rule in its purest form.
//
// What the world did instead: `worldgen` scattered books onto 12% of
// people with a dice roll (`survivingBookRate`). So a library and a
// zoo were equally likely to hold a book, which is to say the library
// was not a library.
//
// ---------------------------------------------------------------------
// Three kinds of find, because the documents name three
// ---------------------------------------------------------------------
// No fourth vocabulary. Every find is a thing some other module already
// defines, and this file is the map from a category to which of them:
//
//   **books**     `knowledge.js`'s §24 items — a field and a source.
//                 This is what makes a library a library.
//   **artifacts** `missions.generateArtifact`, which has always taken a
//                 `location_id` that **no caller has ever passed**. A
//                 relic found in a cathedral now records the cathedral.
//   **items**     a §26 trade category, resolved against the live
//                 catalogue — so a hardware store yields whatever tools
//                 that world actually defines, including anything
//                 `salvage.js` registered.
//
// ---------------------------------------------------------------------
// A place runs out
// ---------------------------------------------------------------------
// Standing rule 13: a mechanism with no inverse has no equilibrium, and
// a landmark that can be searched forever is an infinite supply of
// books. `properties.discoveries_taken` counts what has been carried
// out, `findsAt` is what the place held to begin with, and the
// difference is what is left. The capacity comes from
// `landmarks.significanceOf` rather than a per-category number, because
// a place worth remembering is a place with more in it, and that is one
// constant instead of thirty-three.

'use strict';

const landmarks = require('./landmarks.js');
const items = require('./items.js');

// ---------------------------------------------------------------------
// POOLS — the prose, turned into references
// ---------------------------------------------------------------------
//: Keyed on the same category vocabulary `landmarks.js` carries, and
//: the test asserts every category has an entry and every entry names a
//: real knowledge field or a real §26 category. A category the
//: documents give no pool for is `null` here — NOT an empty pool —
//: because "the document does not say" and "the document says nothing
//: is here" are different facts, and `landmarks.js` already made that
//: distinction for these same rows.
//:
//: `books: 'all'` is the two documents' own "knowledge books across
//: every category", kept as a word rather than expanded into the field
//: list so it stays true if §24 ever gains a field.
const POOLS = {
  // -- hero tier ------------------------------------------------------
  skyscraper: { books: ['technology', 'manufacturing', 'government'] },
  university: { books: 'all' },
  'government-building': { books: ['government'], itemCategories: ['protection'] },
  prison: null,
  'art-museum': { artifacts: true },
  church: { artifacts: true },
  mosque: { artifacts: true },
  synagogue: { artifacts: true },
  temple: { artifacts: true },
  'masonic-building': { artifacts: true },
  'historic-site': { artifacts: true },
  airport: { books: ['technology', 'engineering'] },
  'train-station': { books: ['technology', 'engineering'] },
  hospital: { books: ['medicine'], itemCategories: ['medicine', 'tools'] },
  'stadium-arena': null,
  library: { books: 'all' },
  // The discovery document's own "Schools/Libraries → knowledge books
  // across every category" — one clause, two categories, and until
  // `landmarks.js` gained a `school` there was only one to attach it to.
  school: { books: 'all' },
  // The identical real "Schools/Libraries" discovery clause — a
  // private school is still a school, for this purpose.
  'private-school': { books: 'all' },
  'theater-concert-hall': { artifacts: true },
  'notable-bridge': null,
  'monument-memorial': { artifacts: true },
  'zoo-aquarium': null,
  // The document gives caves both halves, and they are the only
  // category that yields a resource AND a relic.
  'cave-system': { itemCategories: ['materials', 'metals'], artifacts: true },
  'natural-formation': { itemCategories: ['materials', 'metals'] },
  'other-distinctive-feature': null,

  // Five more, by direct instruction (`landmarks.js`'s own comment
  // above these five KEY_BUILDING_TYPES entries) rather than the
  // discovery document naming them -- so the §26 category each maps to
  // is this file's own closest-fitting choice, stated rather than
  // left implicit.
  //: There is no "cash"/"chips" item category anywhere in §26's real
  //: twenty -- this engine is barter-based and has no currency item at
  //: all. `luxury goods` is the closest real fit for a gaming chip's
  //: actual economic role (a high-value token), not a literal claim
  //: that chips and luxury goods are the same real-world thing.
  casino: { itemCategories: ['luxury goods'] },
  'fire-station': { itemCategories: ['tools', 'protection'] },
  'ems-station': { itemCategories: ['medicine'] },
  'ranger-station': { itemCategories: ['materials', 'tools'] },
  //: A port moves bulk trade goods of every kind, not one retail
  //: category -- `materials`/`metals`/`textiles` are the real §26
  //: categories a bulk-cargo terminal plausibly holds, same honest
  //: "closest fit, stated" posture as `casino` just above.
  //: `transport` joined this list for task #112 -- a working port is
  //: also the one real place a `boat` is docked and findable, the
  //: same real category `car-lot` already draws `transport` items
  //: from below.
  'port-terminal': { itemCategories: ['materials', 'metals', 'textiles', 'transport'] },

  // Two more, same posture -- `mall`/`park` are named by direct
  // instruction, not the discovery document, so the §26 category each
  // maps to is this file's own closest-fitting choice.
  mall: { itemCategories: ['clothing', 'luxury goods'] },
  //: An ordinary park has no discovery pool, the same honest `null`
  //: `stadium-arena`/`zoo-aquarium`/`notable-bridge` already hold --
  //: unlike a cave system or a natural formation, an ordinary park is
  //: landscaped civic ground, not a source of real natural resources.
  park: null,
  //: A distribution center holds a mixed consumer-goods inventory, not
  //: one retail category -- same honest "closest real fit, stated"
  //: posture `port-terminal`/`mall` already hold.
  'distribution-center': { itemCategories: ['materials', 'tools', 'clothing'] },
  //: A manufacturing plant holds raw/in-process materials and its own
  //: technical know-how -- the same `books: ['manufacturing']` pool
  //: `skyscraper` already draws from, plus the real §26 categories a
  //: plant floor plausibly holds.
  'industrial-plant': { itemCategories: ['materials', 'metals'], books: ['manufacturing'] },
  //: `military-base` is the real §30 "Strategic" category closed by
  //: direct instruction -- `protection` (its own real §26 category,
  //: already backed by real items in `salvage.js`) is the honest pool
  //: for an installation's own armament/equipment; `weapons.js`'s own
  //: `availableAt` is the separate real gate on whether a `machine_gun`
  //: specifically can be found here.
  'military-base': { itemCategories: ['protection', 'tools', 'transport'] },
  //: `forest`/`river`/`lake` close the real §30 "Natural" category --
  //: the same honest `materials`/`metals` pool `cave-system`/
  //: `natural-formation` already hold, never an invented `fish`/
  //: `water` item category with no real items backing it.
  forest: { itemCategories: ['materials'] },
  river: { itemCategories: ['materials', 'metals'] },
  lake: { itemCategories: ['materials', 'metals'] },
  //: Task #114's new `dam` category -- an operating structure, not a
  //: place with loose materials lying around, the same honest `null`
  //: `stadium-arena`/`notable-bridge` already hold.
  dam: null,
  //: Occupied housing, not an institution with an inventory -- the
  //: same honest `null` `stadium-arena`/`notable-bridge`/`park`
  //: already hold.
  'apartment-complex': null,
  //: Task #231 -- neither category appears in either founding
  //: discovery document, the same honest `null` `prison`/
  //: `zoo-aquarium`/`apartment-complex` already hold rather than an
  //: invented loot table for a category the documents never named.
  'foster-care-home': null,
  'job-corps-center': null,

  // -- retail ---------------------------------------------------------
  //: COMPREHENSIVE_RETAIL_KEY_LOCATIONS.md's merchandise pools, which
  //: are §26 categories almost word for word — "tools, construction
  //: materials", "clothing, fabric, protective gear", "medicine,
  //: medical supplies". `gun-store` and `department-store` appear in
  //: the type union and not in the prose list, so the document gives
  //: them no pool; `landmarks.js` recorded that with a null, and this
  //: file did the same until `gun-store`'s was closed by direct
  //: instruction rather than invented silently — see `weapons.js`'s
  //: own header. `department-store` still has none.
  'hardware-store': { itemCategories: ['tools', 'materials'] },
  'clothing-store': { itemCategories: ['clothing', 'textiles', 'protection'] },
  'grocery-store': { itemCategories: ['food'] },
  pharmacy: { itemCategories: ['medicine'] },
  'sporting-goods-store': { itemCategories: ['tools', 'protection'] },
  'electronics-store': { itemCategories: ['tools'], books: ['technology'] },
  'auto-parts-store': { itemCategories: ['repair', 'transport'] },
  bookstore: { books: 'all' },
  // A real civilian stockpile — guns, ammunition, and whatever else
  // this world has registered under §26's `protection` category.
  // `weapons.RESTRICTED_DISCOVERY_NAMES` keeps a `machine_gun` or a
  // real switch out of an ordinary civilian search even though they
  // share this category — see `search`'s own filter below.
  'gun-store': { itemCategories: ['protection'] },
  'department-store': null,
  //: `discount-store`/`restaurant` are named directly ("dollar
  //: store... grocery stores, restaurants"), not the discovery
  //: document — same honest "closest real fit, stated" posture
  //: `mall`/`park` already hold above.
  'discount-store': { itemCategories: ['clothing', 'tools'] },
  restaurant: { itemCategories: ['food'] },
  //: `big-box-store` is the Walmart/Target/Sam's/Costco-style cluster
  //: named directly, as one phrase -- a mixed general-merchandise
  //: inventory, the same honest "closest real fit" posture
  //: `mall`/`distribution-center` already hold.
  'big-box-store': { itemCategories: ['clothing', 'tools', 'food'] },
  //: `car-lot` draws from the real `transport` category
  //: (car/motorcycle/scooter, `salvage.js`'s own real PRODUCTS) --
  //: `auto-parts-store` already drew from this same category above,
  //: and a lot full of real, intact vehicles is an honest source of
  //: one too. `car-wash` has no real loot pool at all -- a wash bay
  //: is a service, not an inventory, the same honest `null`
  //: `stadium-arena`/`notable-bridge`/`park` already hold.
  'car-lot': { itemCategories: ['repair', 'transport'] },
  'car-wash': null,
  //: Four more, by direct instruction -- `bank`/`gas-station`/
  //: `liquor-store`/`nursing-home` closest-real-fit pools, same
  //: posture `landmarks.js`'s own new RETAIL_TYPES entries state.
  bank: null,
  'gas-station': { itemCategories: ['repair', 'transport'] },
  'liquor-store': { itemCategories: ['food'] },
  'nursing-home': { itemCategories: ['medicine'] },
  //: Task #146 -- a real thrift store's own actual mix: used clothing
  //: (`clothing`, same real category `clothing-store` already draws
  //: from) and the recorded-media/entertainment catalogue
  //: (`recordedMedia.js`'s own `luxury goods` items), plus a weaker
  //: real used-book source alongside `bookstore`/`library`/`school`'s
  //: stronger ones -- a thrift store genuinely carries donated books,
  //: just fewer of them.
  'thrift-store': { itemCategories: ['clothing', 'luxury goods'], books: 'all' },
};

//: How much a place holds, per point of historical significance.
//: `significanceOf` is 0-100, so at 0.1 a monument at 90 holds nine
//: finds and a hardware store at 25 holds two. One constant instead of
//: thirty-three, and it makes the maintain key, the takeover key and
//: this system all read the same number about the same building.
const FINDS_PER_SIGNIFICANCE = 0.1;

//: What a place with no recorded history holds. Not zero — an ordinary
//: shop still has something on its shelves — but the floor, so that
//: significance is what separates a cathedral from a corner store.
const MINIMUM_FINDS = 1;

// Which source a found book is. §24's `HOLDING_SOURCES` are the ones
// that can sit in a hand; `libraries`, `universities` and
// `experienced NPCs` are places and people, not objects, and
// `knowledge.js` already draws that line.
const BOOK_SOURCE_BY_POOL = {
  'technology': 'blueprints',
  'engineering': 'blueprints',
  'medicine': 'manuals',
  'government': 'preserved records',
  'manufacturing': 'manuals',
};

function poolFor(category) {
  return POOLS[category] ?? null;
}

// ---------------------------------------------------------------------
// How much is left
// ---------------------------------------------------------------------

// What this place held before anybody searched it. Null for a building
// that is not a landmark at all — an ordinary house has no pool, which
// is `salvage.js`'s business rather than this file's.
function findsAt(worldState, propertyId) {
  const property = (worldState.properties || []).find((p) => p.id === propertyId);
  if (!property || !property.landmark_category) return null;
  if (poolFor(property.landmark_category) === null) return 0;
  const significance = landmarks.significanceOf(worldState, propertyId) ?? 0;
  return Math.max(MINIMUM_FINDS, Math.round(significance * FINDS_PER_SIGNIFICANCE));
}

function takenAt(worldState, propertyId) {
  const property = (worldState.properties || []).find((p) => p.id === propertyId);
  const taken = Number(property?.discoveries_taken);
  return Number.isFinite(taken) ? taken : 0;
}

function remainingAt(worldState, propertyId) {
  const total = findsAt(worldState, propertyId);
  if (total === null) return null;
  return Math.max(0, total - takenAt(worldState, propertyId));
}

// Everywhere in this area still worth searching. The per-area question,
// which is the one a player standing in a neighbourhood actually asks.
function searchableIn(worldState, communityId) {
  return (worldState.properties || [])
    .filter((p) => p.community_id === communityId
      && p.landmark_category
      && remainingAt(worldState, p.id) > 0);
}

// ---------------------------------------------------------------------
// Task #113: real art/historic/religious artifacts, by direct
// instruction naming the Saint Louis Art Museum specifically ("art
// historic path"). Before this, every artifact found anywhere in the
// engine carried the identical generic `relic of <category> <id>` name
// regardless of what kind of real landmark it came from -- a find at
// the real Saint Louis Art Museum (`data/st-louis.landmarks.json`) read
// exactly like a find at an anonymous mosque. These three vocabularies
// give a found artifact a real, category-appropriate name instead.
// ---------------------------------------------------------------------
//
// `ART_DEPARTMENTS` is the Saint Louis Art Museum's own real,
// published collection-department structure (checked directly against
// SLAM's own public site) -- real department NAMES, never a specific
// named real artwork. SLAM's actual holdings are the real property of
// a real institution; naming one specific piece and treating it as
// something a player can "find" and carry off would misrepresent a
// real museum's real collection, a different and worse kind of claim
// than any other real-data source this project cites. The same
// department vocabulary applies to every `art-museum` landmark, not
// only SLAM itself -- SLAM is the worked example, not a special case.
const ART_DEPARTMENTS = [
  'ancient art', 'Arts of Africa, Oceania and the Americas', 'Asian art',
  'European art', 'Islamic and South Asian art', 'modern and contemporary art',
  'American art', 'decorative arts and design',
];

// Real, generic, widely-documented religious objects per tradition --
// the same per-tradition posture `occupations.CLERGY_TITLES` and
// `subGovernment.RELIGIOUS_ROLES` already hold, never a specific named
// real relic belonging to any one real congregation.
const RELIGIOUS_ARTIFACTS_BY_CATEGORY = {
  church: ['crucifix', 'rosary', 'chalice', 'illuminated bible'],
  mosque: ['Quran', 'prayer rug', 'minbar carving'],
  synagogue: ['Torah scroll', 'menorah', 'kiddush cup'],
  temple: ['prayer beads', 'incense burner', 'devotional statue'],
  'masonic-building': ['Masonic apron', 'compass-and-square jewel', 'lodge ledger'],
};

// Flagged interpretive, the same honest-default posture this file's
// own `FINDS_PER_SIGNIFICANCE` already takes -- no document names a
// specific real artifact for an ordinary historic site, monument,
// theater or cave, so these are generic, broadly real categories of
// thing an old building or site plausibly still holds.
const HISTORIC_ARTIFACT_NAMES = [
  'handwritten journal', 'newspaper clipping', 'photograph', 'land deed', 'engraved plaque',
];

// Derived from the real `landmark_category` every artifact already
// stores as its own `origin` -- never a second, stored field (standing
// rule 3: never duplicate a computable rollup). `art-museum` is `art`,
// the five religious categories above are `religious`, and the
// remaining four `pool.artifacts` categories (`historic-site`,
// `theater-concert-hall`, `monument-memorial`, `cave-system`) are
// `historic`.
function artifactTypeFor(originCategory) {
  if (originCategory === 'art-museum') return 'art';
  if (RELIGIOUS_ARTIFACTS_BY_CATEGORY[originCategory]) return 'religious';
  return 'historic';
}

// A real, named landmark's own `properties.name` (task #21's own
// column, carried from a real pack like `data/st-louis.landmarks.json`)
// when it has one; the honest category phrase otherwise, the same
// fallback the old generic name already used.
function artifactDetailsFor(property, tick) {
  // eslint-disable-next-line global-require
  const seeded = require('./seeded.js');
  const category = property.landmark_category;
  const place = property.name || category.replace(/-/g, ' ');
  if (category === 'art-museum') {
    const dept = ART_DEPARTMENTS[
      Math.floor(seeded.seededDraw(['find-art', tick, property.id]) * ART_DEPARTMENTS.length)
    ];
    return `a ${dept} piece from the ${place} collection`;
  }
  const religious = RELIGIOUS_ARTIFACTS_BY_CATEGORY[category];
  if (religious) {
    const object = religious[
      Math.floor(seeded.seededDraw(['find-religious', tick, property.id]) * religious.length)
    ];
    return `a real ${object} from ${place}`;
  }
  const historic = HISTORIC_ARTIFACT_NAMES[
    Math.floor(seeded.seededDraw(['find-historic', tick, property.id]) * HISTORIC_ARTIFACT_NAMES.length)
  ];
  return `a ${historic} from ${place}`;
}

// Flagged interpretive, the identical honest-default posture every
// other band in this project takes (e.g. `incomePacks.js`'s income
// quantiles) -- no document gives a real rarity curve for a generated
// artifact, so this reads the one real number already on the property
// (`landmarks.significanceOf`) rather than inventing a second,
// disagreeing scale.
const RARITY_RARE_FLOOR = 70;
const RARITY_UNCOMMON_FLOOR = 40;
function rarityFor(worldState, propertyId) {
  const significance = landmarks.significanceOf(worldState, propertyId) ?? 0;
  if (significance >= RARITY_RARE_FLOOR) return 'rare';
  if (significance >= RARITY_UNCOMMON_FLOOR) return 'uncommon';
  return 'common';
}

// ---------------------------------------------------------------------
// search — carry one thing out
// ---------------------------------------------------------------------
// Deterministic from position and tick (§88): the same world searched
// the same way twice produces the same find.
function search(worldState, entityId, propertyId, options = {}) {
  const { tick = worldState.tick ?? 0 } = options;
  // eslint-disable-next-line global-require
  const seeded = require('./seeded.js');
  // eslint-disable-next-line global-require
  const inventory = require('./inventory.js');
  // eslint-disable-next-line global-require
  const knowledge = require('./knowledge.js');
  // eslint-disable-next-line global-require
  const missions = require('./missions.js');
  // eslint-disable-next-line global-require
  const carryCapacity = require('./carryCapacity.js');

  const property = (worldState.properties || []).find((p) => p.id === propertyId);
  if (!property) throw new Error(`no property ${propertyId}`);
  if (!property.landmark_category) {
    throw new Error(`property ${propertyId} is not a landmark — there is no pool to search`);
  }
  const pool = poolFor(property.landmark_category);
  if (pool === null) {
    throw new Error(
      `the documents give ${property.landmark_category} no discovery pool, `
      + 'and one is not invented here',
    );
  }
  if (remainingAt(worldState, propertyId) <= 0) {
    throw new Error(`property ${propertyId} has been searched out`);
  }

  // Which KIND of find, among the kinds this pool actually offers.
  const kinds = [];
  if (pool.books) kinds.push('book');
  if (pool.artifacts) kinds.push('artifact');
  if (pool.itemCategories) kinds.push('item');
  const kind = kinds[Math.floor(seeded.seededDraw(['find-kind', tick, propertyId, entityId]) * kinds.length)];

  let found = null;
  if (kind === 'book') {
    knowledge.registerItems(worldState);
    const fields = pool.books === 'all' ? knowledge.FIELD_NAMES : pool.books;
    const field = fields[Math.floor(seeded.seededDraw(['find-field', tick, propertyId]) * fields.length)];
    const source = BOOK_SOURCE_BY_POOL[field] ?? 'books';
    const itemName = knowledge.itemNameFor(field, source);
    const carried = carryCapacity.canCarry(worldState, entityId, 1);
    if (carried) inventory.give(worldState, { entityId, itemName, quantity: 1, tick });
    found = { kind: 'book', itemName, field, source, carried };
  } else if (kind === 'artifact') {
    // **`location_id` is the point.** `artifacts.location_id` has been
    // a real column since the schema was written and `generateArtifact`
    // has always accepted it; no caller ever passed one, so no artifact
    // in any world had ever come from anywhere.
    //
    // Task #113: a real, category-appropriate name (`artifactDetailsFor`)
    // instead of the old generic `relic of <category> <id>` template,
    // a real `era` (the schema's own comment: "pre-collapse — remnants
    // of a prior civilization, discoverable by the current one"), and a
    // real `rarity` read from the landmark's own already-stored
    // significance rather than left null, as both fields always were
    // before this task.
    const artifact = missions.generateArtifact(worldState, {
      name: artifactDetailsFor(property, tick),
      origin: property.landmark_category,
      era: 'pre-collapse',
      rarity: rarityFor(worldState, propertyId),
      locationId: property.id,
      condition: Math.round(Number(property.condition ?? 100)),
    });
    found = {
      kind: 'artifact', artifactId: artifact.id, name: artifact.name, type: artifactTypeFor(artifact.origin),
    };
  } else {
    const categories = pool.itemCategories;
    const category = categories[
      Math.floor(seeded.seededDraw(['find-cat', tick, propertyId]) * categories.length)
    ];
    // eslint-disable-next-line global-require
    const weapons = require('./weapons.js');
    // Against the LIVE catalogue, so a world that registered salvage's
    // materials finds them and one that did not does not — rather than
    // this file holding a second opinion about what exists. A name in
    // `weapons.RESTRICTED_DISCOVERY_NAMES` (a real switch; a
    // `machine_gun` outside a military-capable region's
    // `government-building`) is excluded even though it shares this
    // category — see `weapons.availableAt`'s own header for why.
    const candidates = items.itemsFor(worldState).filter((i) => i.category === category
      && (!weapons.RESTRICTED_DISCOVERY_NAMES.includes(i.name)
        || weapons.availableAt(worldState, propertyId, i.name)));
    if (candidates.length === 0) {
      // Nothing of that kind exists in this world. Honest, and not an
      // error: the search happened and turned up nothing, which is a
      // real outcome and must still cost the place a find, or a
      // fruitless category would be searchable forever.
      property.discoveries_taken = takenAt(worldState, propertyId) + 1;
      return { propertyId, found: null, category, remaining: remainingAt(worldState, propertyId) };
    }
    const item = candidates[
      Math.floor(seeded.seededDraw(['find-item', tick, propertyId, entityId]) * candidates.length)
    ];
    const carried = carryCapacity.canCarry(worldState, entityId, 1);
    if (carried) inventory.give(worldState, { entityId, itemName: item.name, quantity: 1, tick });
    found = { kind: 'item', itemName: item.name, category, carried };
  }

  property.discoveries_taken = takenAt(worldState, propertyId) + 1;
  return { propertyId, found, remaining: remainingAt(worldState, propertyId) };
}

// ---------------------------------------------------------------------
// runDiscovery — the pass
// ---------------------------------------------------------------------
// Same shape and the same reasoning as `salvage.runSalvage`, and
// deliberately a separate pass rather than a branch inside it: salvage
// is what you do to an empty building, searching is what you do to a
// landmark, and folding them together would make the rate of one
// depend on the supply of the other.
//
// Who searches: anybody, employed or not. Searching a cathedral is not
// a job — this is the correction `runSalvage` needed after measuring,
// applied first time here rather than after.

//: **How often somebody goes looking, and the first value was wrong by
//: more than an order of magnitude.**
//:
//: At 0.01 a playtest stripped the world bare in **81 ticks** — under
//: three months. 79% of everything findable was gone inside sixty days,
//: so a player arriving in the second season of the first year would
//: find every library already emptied and never know there had been
//: anything in them. That is worse than the system not existing,
//: because the world LOOKS like it should hold something.
//:
//: Measured on a generated world (150 people, 21 landmarks, supply 81),
//: running the pass at candidate rates until nothing was left:
//:
//:     0.01     81 ticks   0.2 years
//:     0.004   181 ticks   0.5 years
//:     0.002   373 ticks   1.0 years
//:     0.001   996 ticks   2.7 years
//:     0.0005 1329 ticks   3.6 years
//:
//: 0.001 is chosen, and the argument is the one already written into
//: this file's header rather than a preference about pacing: a person
//: searches a landmark **once every two or three years**, which is what
//: "a notable expedition" means. At 0.01 it was three or four times a
//: year — a habit, and habits belong in `behavior.js`.
//:
//: **The supply is finite on purpose and does not replenish.** What a
//: collapse left behind is what there is; once the libraries are picked
//: clean they stay picked clean. So discovery is deliberately an
//: early-world system that fades, and this rate decides how long that
//: takes — about three years, rather than one season.
const SEARCH_CHANCE = 0.001;
const SEARCH_AGE = 16;

function runDiscovery(worldState, tick = worldState.tick ?? 0) {
  // eslint-disable-next-line global-require
  const mortality = require('./mortality.js');
  // eslint-disable-next-line global-require
  const seeded = require('./seeded.js');

  // Worked out once per pass, not per person — the quadratic
  // `control.noteRecruitment` had to be rewritten to avoid.
  const open = new Map();
  for (const p of worldState.properties || []) {
    if (!p.landmark_category) continue;
    if (remainingAt(worldState, p.id) <= 0) continue;
    if (poolFor(p.landmark_category) === null) continue;
    if (!open.has(p.community_id)) open.set(p.community_id, []);
    open.get(p.community_id).push(p);
  }
  if (open.size === 0) return [];

  const events = [];
  const people = (worldState.npcs || []).filter((n) => n.status === 'active');
  people.forEach((npc, index) => {
    const age = mortality.ageInYears(worldState, npc, tick);
    if (age === null || age < SEARCH_AGE) return;
    if (seeded.seededDraw(['discover', tick, index]) > SEARCH_CHANCE) return;

    // `communityId` on a person, `community_id` on a property —
    // standing rule 6, and `runSalvage` got this wrong first.
    const nearby = open.get(npc.communityId);
    if (!nearby || nearby.length === 0) return;
    const pick = nearby[
      Math.floor(seeded.seededDraw(['discover-site', tick, index]) * nearby.length)
    ];
    if (!pick || remainingAt(worldState, pick.id) <= 0) return;

    const result = search(worldState, npc.id, pick.id, { tick });
    if (result.found === null) return;
    events.push({
      type: 'discovery_made',
      severity: 'low',
      note: `entity ${npc.id} found ${result.found.itemName ?? result.found.name} `
        + `in ${pick.landmark_category.replace(/-/g, ' ')} ${pick.id}`,
      tick,
      affected_entity_ids: [npc.id],
      global_effects: { kind: result.found.kind, propertyId: pick.id },
    });
  });
  return events;
}

// ---------------------------------------------------------------------
// describeDiscovery — the guard
// ---------------------------------------------------------------------
// The claim is that hero locations are the primary source of high-tier
// finds. That is false if a pool names something the world cannot
// produce, so this reports the three ways it could be:
//
//   poolless        categories the documents give no pool for. Expected
//                   and named, not a defect — but if it ever covers
//                   every category in a world, nothing is searchable.
//   emptyCategories a §26 category some pool draws from that NO item in
//                   this world belongs to. The `blade`-and-cloth gap
//                   from `salvage.js`, pointed at loot.
//   unreachable     a knowledge field no pool can produce a book for.
function describeDiscovery(worldState) {
  const categories = Object.keys(POOLS);
  const poolless = categories.filter((c) => POOLS[c] === null);

  const drawn = new Set();
  const fields = new Set();
  for (const category of categories) {
    const pool = POOLS[category];
    if (!pool) continue;
    for (const c of pool.itemCategories ?? []) drawn.add(c);
    if (pool.books === 'all') {
      // eslint-disable-next-line global-require
      for (const f of require('./knowledge.js').FIELD_NAMES) fields.add(f);
    } else for (const f of pool.books ?? []) fields.add(f);
  }

  const catalogue = items.itemsFor(worldState);
  const emptyCategories = [...drawn].filter(
    (c) => !catalogue.some((i) => i.category === c),
  );
  // eslint-disable-next-line global-require
  const allFields = require('./knowledge.js').FIELD_NAMES;
  const unreachable = allFields.filter((f) => !fields.has(f));

  const marks = (worldState.properties || []).filter((p) => p.landmark_category);
  let held = 0;
  let left = 0;
  for (const p of marks) {
    held += findsAt(worldState, p.id) ?? 0;
    left += remainingAt(worldState, p.id) ?? 0;
  }

  return {
    categories: categories.length,
    poolless,
    emptyCategories,
    unreachableFields: unreachable,
    landmarksInWorld: marks.length,
    categoriesInWorld: [...new Set(marks.map((p) => p.landmark_category))].length,
    findsHeld: held,
    findsRemaining: left,
  };
}

module.exports = {
  POOLS,
  FINDS_PER_SIGNIFICANCE,
  MINIMUM_FINDS,
  BOOK_SOURCE_BY_POOL,
  SEARCH_CHANCE,
  SEARCH_AGE,
  ART_DEPARTMENTS,
  RELIGIOUS_ARTIFACTS_BY_CATEGORY,
  HISTORIC_ARTIFACT_NAMES,
  RARITY_RARE_FLOOR,
  RARITY_UNCOMMON_FLOOR,
  artifactTypeFor,
  artifactDetailsFor,
  rarityFor,
  poolFor,
  findsAt,
  takenAt,
  remainingAt,
  searchableIn,
  search,
  runDiscovery,
  describeDiscovery,
};
