// The channels information actually travels through.
//
// ---------------------------------------------------------------------
// What this closes, and it was worth more than two entries on a list
//
// §7's forty urban systems had exactly two left at `absent` — 23 Media
// and 24 Social Media — and the cost of their absence was in
// `politics.js`. `broadcastGovernmentKnowledge` wrote one knowledge row
// per NPC, unconditionally, so every announcement reached every person
// in the world the instant it was made: wherever they lived, whatever
// had been built, and whatever era the civilization had climbed back
// to.
//
// **So `computeApproval`'s `spread` was a constant 1.0** — measured,
// 153 of 153 on a 400-tick world. `assessRevolutions` needs approval
// below 35 AND spread at or above 0.25, so one of its two conditions
// could never fail, and §63's "Public Opinion + Information Spread +
// Government" mechanic was a public-opinion mechanic with a decorative
// second term.
//
// Two more columns nothing had ever written, too:
// `worldStore.addKnowledge` takes `spreadRate` and `distortionLevel`,
// both defaulting to null, and no caller anywhere passed either. So no
// fact in any world had ever been passed from one person to another.
//
// ---------------------------------------------------------------------
// The two mistakes this file holds, both made here first
//
//   **A dead gate I had just written about.** The outlet was founded in
//   `worldgen` behind `eraReached('writing')`, and `startingEras` is 2
//   — so at the only moment an outlet was ever created, the gate was
//   shut. `local_news`, `radio` and `social_media` would have been
//   permanently unavailable in every world however far it climbed.
//   Standing rule 14, one commit after adding a rule about it.
//
//   **Announcing everywhere, under a new name.** The first routing
//   made a community-reach broadcast in EVERY community of the city, on
//   the reasoning that it has to be spoken somewhere so it should be
//   spoken everywhere. Measured: `spread` 1.0 on tick 0 of a fresh
//   world and zero facts ever retold, because nobody was left who had
//   not heard. An announcement is made at the seat of government and
//   then it travels.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const media = require('../server/media.js');
const inventory = require('../server/inventory.js');
const technology = require('../server/technology.js');
const politics = require('../server/politics.js');
const urbanSystems = require('../server/urbanSystems.js');
const statistics = require('../server/statistics.js');

// ---------------------------------------------------------------------
// A world with exactly what the channels read.
//
// **Standing rule 8**: constructed, not generated, because every
// assertion below is about which channel is open and who is inside its
// reach. `generateWorld` also APPENDS to a shared WorldState, which has
// cost this project two test timeouts.
// ---------------------------------------------------------------------
function mediaWorld({
  eras = [],                 // era NAMES the civilization has recovered
  outletInfluence = null,    // null = no media organization at all
  internet = 'running',      // 'running' | 'failed' | 'absent'
  communities = 2,
  perCommunity = 5,
  tick = 100,
} = {}) {
  const w = {
    tick,
    seed: 'media-test',
    civilizations: [{ id: 1, name: 'Test', era: null, stability_index: 50 }],
    technologyEras: [],
    civilizationTechnologyProgress: [],
    cities: [{ id: 1, name: 'Testbed' }],
    communities: [],
    npcs: [],
    organizations: [],
    properties: [],
    relationships: [],
    entityKnowledge: [],
    entityTraits: [],
    governments: [],
    publicOpinion: [],
    beliefs: [],
    infrastructure: [],
    inventory: [],
    barterItems: [],
  };

  // The real ladder, so a channel's era gate is checked against the
  // same ten names `technology.js` has rather than a fixture's idea of
  // them.
  technology.seedTechnologyEras(w);
  const byName = new Map(w.technologyEras.map((e) => [e.name, e]));
  for (const name of eras) {
    const era = byName.get(name);
    assert.ok(era, `${name} is not one of technology.ERA_NAMES`);
    w.civilizationTechnologyProgress.push({
      civilization_id: 1, era_id: era.id, unlocked_tick: 1,
    });
  }

  let nextId = 1000;
  for (let c = 0; c < communities; c += 1) {
    const community = { id: c + 1, city_id: 1, population: perCommunity };
    w.communities.push(community);
    for (let p = 0; p < perCommunity; p += 1) {
      w.npcs.push({ id: nextId++, communityId: community.id, status: 'active' });
    }
  }

  if (outletInfluence !== null) {
    w.organizations.push({
      id: 500, name: 'The Record', type: 'media', influence: outletInfluence,
    });
  }

  if (internet !== 'absent') {
    w.infrastructure.push({
      id: 1, city_id: 1, type: 'internet', condition: 80, maintenance_level: 50,
      age: 0, capacity: null, funding: 50,
      failed_since_tick: internet === 'failed' ? tick - 5 : null,
      repair_ticks: internet === 'failed' ? 20 : null,
    });
  }

  return w;
}

const ids = (rows) => new Set(rows.map((r) => r.entity_id));

// ---------------------------------------------------------------------
// The channels are the spec's, and so are the gates
// ---------------------------------------------------------------------

test('every channel requires an era the ladder actually has', () => {
  // Asserted at require time in media.js too, so a renamed era fails
  // loudly in one place instead of silently closing a channel forever.
  for (const [name, channel] of Object.entries(media.CHANNELS)) {
    if (channel.era === null) continue;
    assert.ok(technology.ERA_NAMES.includes(channel.era),
      `channel ${name} requires era ${channel.era}, which is not on the ladder`);
  }
  // §61 names six things; five are channels and "community
  // communication" is the category, not a sixth channel. `tv` is a
  // sixth real CHANNEL_NAMES entry on top of those five, added by
  // direct instruction (task #204) rather than from §61's own list —
  // named here rather than silently assumed to be part of the spec.
  assert.deepEqual(media.CHANNEL_NAMES, [
    'word_of_mouth', 'bulletin', 'local_news', 'radio', 'tv', 'social_media',
  ]);
});

test('a collapsed world has word of mouth and nothing else', () => {
  // §61: "in the reset era, communication should begin locally and
  // reemerge technologically over time." This is the first half.
  const w = mediaWorld({ eras: ['stone_tools'], outletInfluence: 60 });
  assert.deepEqual(media.availableChannels(w, 1), ['word_of_mouth']);
  assert.equal(media.bestChannel(w, 1), 'word_of_mouth');
});

test('channels reopen as the era ladder is reclimbed', () => {
  // And this is the second half — no invented technology tree, just
  // the ten eras `technology.js` already had.
  const reach = (eras) => media.bestChannel(
    mediaWorld({ eras, outletInfluence: 60 }), 1,
  );
  assert.equal(reach(['stone_tools']), 'word_of_mouth');
  assert.equal(reach(['stone_tools', 'writing']), 'local_news');
  assert.equal(reach(['stone_tools', 'writing', 'electricity']), 'radio');

  // **Radio still, once computing comes back, and that is deliberate.**
  // `bestChannel` is widest reach and then highest fidelity, and radio
  // and social_media both reach the world — so the tie goes to the one
  // that carries the message with one author rather than one where
  // every recipient is also a repeater. The network is open, it is just
  // not what an announcement picks.
  const all = ['stone_tools', 'writing', 'electricity', 'computing'];
  assert.equal(reach(all), 'radio');
  assert.ok(media.availableChannels(
    mediaWorld({ eras: all, outletInfluence: 60 }), 1,
  ).includes('social_media'));
});

test('a world with no civilization still talks', () => {
  // **Centred on the world that has none of this** — standing rule 12's
  // first clause. A fixture, a scenario or a world mid-restore has no
  // civilization row and no technology progress, and the people in it
  // still speak to each other. Returning nothing here would silence
  // every such world completely.
  const w = mediaWorld({ eras: [], outletInfluence: null });
  w.civilizations = [];
  assert.deepEqual(media.availableChannels(w, 1), ['word_of_mouth']);
});

test('the network needs a wire that is actually working', () => {
  const eras = ['stone_tools', 'writing', 'electricity', 'computing'];
  assert.ok(media.availableChannels(
    mediaWorld({ eras, outletInfluence: 60, internet: 'running' }), 1,
  ).includes('social_media'));
  // A failed site is not a site. This is the reader that made §7's
  // Social Media entry's own "nothing models that restoration" false.
  assert.ok(!media.availableChannels(
    mediaWorld({ eras, outletInfluence: 60, internet: 'failed' }), 1,
  ).includes('social_media'));
  assert.ok(!media.availableChannels(
    mediaWorld({ eras, outletInfluence: 60, internet: 'absent' }), 1,
  ).includes('social_media'));
});

test('a channel that needs an outlet is shut when there is none', () => {
  const eras = ['stone_tools', 'writing', 'electricity'];
  const withOutlet = media.availableChannels(mediaWorld({ eras, outletInfluence: 60 }), 1);
  const without = media.availableChannels(mediaWorld({ eras, outletInfluence: null }), 1);

  assert.ok(withOutlet.includes('local_news') && withOutlet.includes('radio'));
  assert.deepEqual(without, ['word_of_mouth', 'bulletin'],
    'a printed sheet or a broadcast happened with nobody to run it');
});

// -- task #204: tv, by direct instruction, not from §61's own list ------

test('tv shares radio\'s real era gate, by direct instruction rather than from §61\'s own list', () => {
  const eras = ['stone_tools', 'writing', 'electricity'];
  const withOutlet = media.availableChannels(mediaWorld({ eras, outletInfluence: 60 }), 1);
  assert.ok(withOutlet.includes('tv'), 'electricity-era, outlet-having world has no real tv channel');

  const noElectricity = media.availableChannels(
    mediaWorld({ eras: ['stone_tools', 'writing'], outletInfluence: 60 }), 1,
  );
  assert.ok(!noElectricity.includes('tv'), 'tv is reachable before the real electricity era');
});

test('tv reaches a city, never the world radio already reaches -- "towns pop up with TV," not a network', () => {
  const w = mediaWorld({ eras: ['stone_tools', 'writing', 'electricity'], outletInfluence: 100 });
  assert.equal(media.audienceFor(w, 'tv', { cityId: 1 }).length, 10);
  assert.equal(media.CHANNELS.tv.reach, 'city');
  assert.notEqual(media.CHANNELS.tv.reach, media.CHANNELS.radio.reach,
    'tv reaches the same audience as radio, so a station is indistinguishable from a network');
});

test('bestChannel still picks radio over tv once both are real -- wider reach wins first', () => {
  const w = mediaWorld({ eras: ['stone_tools', 'writing', 'electricity'], outletInfluence: 60 });
  assert.equal(media.bestChannel(w, 1), 'radio');
});

// ---------------------------------------------------------------------
// Who hears it
// ---------------------------------------------------------------------

test('reach decides the audience, and a community broadcast is not a city one', () => {
  const w = mediaWorld({ eras: ['stone_tools', 'writing', 'electricity'], outletInfluence: 100 });
  assert.equal(media.audienceFor(w, 'word_of_mouth', { communityId: 1 }).length, 5);
  assert.equal(media.audienceFor(w, 'local_news', { cityId: 1 }).length, 10);
  assert.equal(media.audienceFor(w, 'radio', {}).length, 10);
});

test('a community broadcast with no community named reaches nobody', () => {
  // **Not everybody.** Defaulting to the whole world here is exactly
  // how the old behaviour would creep back in under a new name.
  const w = mediaWorld({ eras: ['stone_tools'] });
  assert.equal(media.audienceFor(w, 'word_of_mouth', {}).length, 0);
  assert.equal(media.broadcast(w, {
    factContent: 'government:1 said a thing', channel: 'word_of_mouth',
  }).length, 0);
});

test('an announcement is made in one place, and only the people there hear it', () => {
  const w = mediaWorld({ eras: ['stone_tools'], outletInfluence: null });
  const written = media.broadcast(w, {
    factContent: 'government:1 raised the levy',
    channel: 'word_of_mouth',
    communityId: 1,
  });
  assert.equal(written.length, 5);
  // Nobody in the other community, which is the whole point.
  const heard = ids(written);
  for (const npc of w.npcs.filter((n) => n.communityId === 2)) {
    assert.ok(!heard.has(npc.id), 'the next community over heard a local announcement');
  }
});

test('an outlet with no influence reaches nobody, and a strong one reaches everybody', () => {
  const eras = ['stone_tools', 'writing', 'electricity'];
  const broadcastWith = (influence) => {
    const w = mediaWorld({ eras, outletInfluence: influence });
    return media.broadcast(w, {
      factContent: 'government:1 raised the levy', channel: 'radio',
    }).length;
  };
  assert.equal(broadcastWith(0), 0, 'an outlet nobody listens to reached everybody');
  assert.equal(broadcastWith(100), 10);
  const middling = broadcastWith(50);
  assert.ok(middling > 0 && middling < 10, `a half-influential outlet reached ${middling} of 10`);
});

test('a broadcast writes the two columns nothing had ever written', () => {
  const w = mediaWorld({ eras: ['stone_tools'] });
  const [row] = media.broadcast(w, {
    factContent: 'government:1 raised the levy', channel: 'word_of_mouth', communityId: 1,
  });
  assert.equal(row.spread_rate, media.CHANNELS.word_of_mouth.spreadRate);
  assert.equal(row.distortion_level, media.CHANNELS.word_of_mouth.distortion);

  // And a channel that does not travel by being retold carries no
  // spread rate — a printed bulletin does not retell itself.
  const posted = mediaWorld({ eras: ['stone_tools', 'writing'] });
  const [sheet] = media.broadcast(posted, {
    factContent: 'government:1 raised the levy', channel: 'bulletin', communityId: 1,
  });
  assert.equal(sheet.spread_rate, null);
  assert.ok(sheet.distortion_level < row.distortion_level,
    'print degraded as much as retelling');
});

// ---------------------------------------------------------------------
// Word of mouth
// ---------------------------------------------------------------------

test('a fact travels along relationships, and only to people who have one', () => {
  const w = mediaWorld({ eras: ['stone_tools'], communities: 1, perCommunity: 6 });
  const [a, b, c, ...rest] = w.npcs;
  // a speaks to b, b speaks to c. Nobody speaks to the rest.
  w.relationships.push(
    { id: 1, entity_a_id: a.id, entity_b_id: b.id, interaction_count: 40, conflict: 0 },
    { id: 2, entity_a_id: b.id, entity_b_id: c.id, interaction_count: 40, conflict: 0 },
  );
  media.broadcast(w, {
    factContent: 'government:1 raised the levy', channel: 'word_of_mouth', communityId: 1,
  });
  // The broadcast reached the whole community; keep only `a` so the
  // assertion is about travel rather than about the announcement.
  w.entityKnowledge = w.entityKnowledge.filter((k) => k.entity_id === a.id);

  // Long enough for a rate of 0.08 to carry two hops with near
  // certainty; the assertion is about WHO, not how fast.
  for (let t = 0; t < 400; t += 1) media.runWordOfMouth(w, w.tick + t);

  const knows = new Set(w.entityKnowledge.map((k) => k.entity_id));
  assert.ok(knows.has(b.id), 'a fact did not reach somebody spoken to directly');
  assert.ok(knows.has(c.id), 'a fact did not travel a second hop');
  for (const npc of rest) {
    assert.ok(!knows.has(npc.id),
      'somebody with no relationship to anybody heard the news anyway');
  }
});

test('only facts carrying a spread rate travel', () => {
  const w = mediaWorld({ eras: ['stone_tools', 'writing'], communities: 1, perCommunity: 4 });
  const [a, b] = w.npcs;
  w.relationships.push(
    { id: 1, entity_a_id: a.id, entity_b_id: b.id, interaction_count: 40, conflict: 0 },
  );
  media.broadcast(w, {
    factContent: 'government:1 posted a notice', channel: 'bulletin', communityId: 1,
  });
  w.entityKnowledge = w.entityKnowledge.filter((k) => k.entity_id === a.id);

  for (let t = 0; t < 400; t += 1) media.runWordOfMouth(w, w.tick + t);
  assert.equal(w.entityKnowledge.length, 1,
    'a printed notice retold itself');
});

test('a retelling is hearsay, and it degrades', () => {
  const w = mediaWorld({ eras: ['stone_tools'], communities: 1, perCommunity: 3 });
  const [a, b] = w.npcs;
  w.relationships.push(
    { id: 1, entity_a_id: a.id, entity_b_id: b.id, interaction_count: 40, conflict: 0 },
  );
  media.broadcast(w, {
    factContent: 'government:1 raised the levy', channel: 'word_of_mouth',
    communityId: 1, factType: 'verified', confidence: 0.9,
  });
  const original = w.entityKnowledge.find((k) => k.entity_id === a.id);
  w.entityKnowledge = [original];

  for (let t = 0; t < 400; t += 1) media.runWordOfMouth(w, w.tick + t);
  const retold = w.entityKnowledge.find((k) => k.entity_id === b.id);
  assert.ok(retold, 'nothing was retold');

  // `fact_type` is what `keys.knowledgeCharge` and `perception.js` read
  // to decide how much weight somebody puts on what they know, and a
  // thing a neighbour told you is not a thing you verified.
  assert.equal(retold.fact_type, 'rumor');
  assert.ok(retold.confidence_level < original.confidence_level,
    'a retelling was held as firmly as the announcement');
  assert.ok(retold.distortion_level > original.distortion_level);
  assert.equal(retold.source_entity_id, a.id, 'the teller was not recorded');
});

test('the same seed retells the same rumours', () => {
  // §88. Seeded on the telling — who, to whom, about what, when — not
  // on a counter.
  const run = (seed) => {
    const w = mediaWorld({ eras: ['stone_tools'], communities: 1, perCommunity: 8 });
    w.seed = seed;
    for (let i = 0; i < w.npcs.length - 1; i += 1) {
      w.relationships.push({
        id: i + 1, entity_a_id: w.npcs[i].id, entity_b_id: w.npcs[i + 1].id,
        interaction_count: 40, conflict: 0,
      });
    }
    media.broadcast(w, {
      factContent: 'government:1 raised the levy', channel: 'word_of_mouth', communityId: 1,
    });
    w.entityKnowledge = w.entityKnowledge.filter((k) => k.entity_id === w.npcs[0].id);
    const trail = [];
    for (let t = 0; t < 60; t += 1) {
      for (const row of media.runWordOfMouth(w, w.tick + t)) {
        trail.push(`${row.entity_id}@${w.tick + t}`);
      }
    }
    return trail.join(',');
  };
  assert.equal(run('alpha'), run('alpha'), 'the same seed did not replay');
  assert.notEqual(run('alpha'), run('beta'), 'the seed does not reach the telling');
});

test('the dead neither hear nor tell', () => {
  const w = mediaWorld({ eras: ['stone_tools'], communities: 1, perCommunity: 3 });
  const [a, b] = w.npcs;
  w.relationships.push(
    { id: 1, entity_a_id: a.id, entity_b_id: b.id, interaction_count: 40, conflict: 0 },
  );
  media.broadcast(w, {
    factContent: 'government:1 raised the levy', channel: 'word_of_mouth', communityId: 1,
  });
  w.entityKnowledge = w.entityKnowledge.filter((k) => k.entity_id === a.id);

  // `mortality` moves the row out of `npcs`, which is what everything
  // that iterates people relies on.
  w.npcs = w.npcs.filter((n) => n.id !== b.id);
  for (let t = 0; t < 400; t += 1) media.runWordOfMouth(w, w.tick + t);
  assert.equal(w.entityKnowledge.length, 1, 'a corpse was told the news');
});

// ---------------------------------------------------------------------
// Awareness, and what it unblocks
// ---------------------------------------------------------------------

test('awareness is the share of the LIVING who have heard', () => {
  // **`spread` could exceed 1, and did — measured at 1.0272.**
  // `mortality` deliberately leaves a dead person's `entity_knowledge`
  // alone, because what somebody knew is part of the record, so a world
  // that had buried anybody reported more people informed than it had
  // people.
  const w = mediaWorld({ eras: ['stone_tools'], communities: 1, perCommunity: 4 });
  media.broadcast(w, {
    factContent: 'government:1 raised the levy', channel: 'word_of_mouth', communityId: 1,
  });
  assert.equal(media.awarenessOf(w, 'government:1'), 1);

  w.npcs = w.npcs.slice(0, 2);            // two of the four have died
  const share = media.awarenessOf(w, 'government:1');
  assert.ok(share <= 1, `awareness read ${share}, which is not a share`);
  assert.equal(share, 1);

  // And the same guard in the function the revolution mechanic reads.
  w.governments = [{ organization_id: 1, system_type: 'council' }];
  const reading = politics.computeApproval(w, { topic: 'government:1' });
  assert.ok(reading.spread <= 1, `spread read ${reading.spread}`);
});

test('an empty settlement is not an uninformed one', () => {
  const w = mediaWorld({ eras: ['stone_tools'], communities: 1, perCommunity: 0 });
  assert.equal(media.awarenessOf(w, 'government:1'), null);
});

test('§7 has no absent systems left, and the new statistics answer', () => {
  const byName = Object.fromEntries(urbanSystems.SYSTEMS.map((s) => [s.name, s]));
  assert.notEqual(byName.Media.level, 'absent');
  assert.notEqual(byName['Social Media'].level, 'absent');
  assert.equal(urbanSystems.summarise().absent, 0,
    'something is absent again — check the note explains why');

  const keys = new Set(statistics.CATALOGUE.map((d) => d.key));
  for (const key of ['public_awareness', 'media_channels']) {
    assert.ok(keys.has(key), `${key} is not in the catalogue`);
  }
});

test('describeMedia says why a shut channel is shut', () => {
  // A gap you cannot see the reason for is not a gap anybody can act
  // on — the same argument `technology.canUnlock` makes about §40.
  const w = mediaWorld({ eras: ['stone_tools'], outletInfluence: null, internet: 'absent' });
  const description = media.describeMedia(w, 1);
  const why = Object.fromEntries(description.unreachable.map((u) => [u.name, u.why]));
  assert.match(why.bulletin, /era writing not recovered/);
  assert.match(why.radio, /era electricity not recovered/);
  assert.equal(description.best, 'word_of_mouth');
  assert.equal(description.outlets, 0);
});

// ---------------------------------------------------------------------
// §22 Communication, closed: a directed message has an addressee
// ---------------------------------------------------------------------
//
// "A fact told outside a meeting still has no addressee — it spreads
// to whoever you speak to rather than to whoever you meant to tell."
// `sendMessage` is the real fix: one named recipient, regardless of
// distance, through the same two eras `bulletin`/`radio` already gate
// on.

test('bestDirectedChannel climbs the real writing-era ladder, and stops at letter -- telephone left the era ladder entirely (task #134)', () => {
  assert.equal(media.bestDirectedChannel(mediaWorld({ eras: ['stone_tools'] })), null);
  assert.equal(media.bestDirectedChannel(mediaWorld({ eras: ['writing'] })), 'letter');
  assert.equal(
    media.bestDirectedChannel(mediaWorld({ eras: ['writing', 'electricity'] })),
    'letter',
    'reaching the electricity era alone no longer makes telephone real -- that needs a real phone at both ends and real local grid power, not a world-wide boolean',
  );
});

test('sendMessage refuses a message with no real sender, recipient, or self-address', () => {
  const w = mediaWorld({ eras: ['writing'] });
  assert.throws(() => media.sendMessage(w, { toEntityId: 1001 }), /requires fromEntityId/);
  assert.throws(() => media.sendMessage(w, { fromEntityId: 1000 }), /requires toEntityId/);
  assert.throws(
    () => media.sendMessage(w, { fromEntityId: 1000, toEntityId: 1000 }),
    /cannot send a message to yourself/,
  );
});

test('sendMessage refuses an unknown or dead recipient, the same guard meetings.hold applies', () => {
  const w = mediaWorld({ eras: ['writing'] });
  const [sender] = w.npcs;
  w.entityKnowledge.push({
    entity_id: sender.id, subject_entity_id: null, fact_type: 'known',
    fact_content: 'news:flood', confidence_level: 0.8,
    source_entity_id: null, spread_rate: null, distortion_level: null, acquired_tick: 1,
  });
  assert.throws(
    () => media.sendMessage(w, { fromEntityId: sender.id, toEntityId: 999999 }),
    /is not a real, living entity/,
  );
  const dead = w.npcs[1];
  dead.status = 'deceased';
  assert.throws(
    () => media.sendMessage(w, { fromEntityId: sender.id, toEntityId: dead.id }),
    /is not a real, living entity/,
  );
});

test('sendMessage returns null rather than inventing a channel no era supports', () => {
  const w = mediaWorld({ eras: ['stone_tools'] });
  w.entityKnowledge.push({
    entity_id: 1000, subject_entity_id: 1001, fact_type: 'reputation',
    fact_content: 'reputation:1001:notorious', confidence_level: 0.9,
    source_entity_id: null, spread_rate: null, distortion_level: null, acquired_tick: 1,
  });
  const result = media.sendMessage(w, { fromEntityId: 1000, toEntityId: 1001 });
  assert.equal(result, null);
  assert.equal(w.entityKnowledge.filter((k) => k.entity_id === 1001).length, 0);
});

test('sendMessage refuses to invent content the sender does not actually hold', () => {
  const w = mediaWorld({ eras: ['writing'] });
  assert.throws(
    () => media.sendMessage(w, { fromEntityId: 1000, toEntityId: 1001 }),
    /has nothing to tell/,
  );
});

test('sendMessage reaches the one named recipient, degraded by the real channel distortion', () => {
  const w = mediaWorld({ eras: ['writing'], communities: 2, perCommunity: 5 });
  // Different communities (and, per the fixture, both still city 1 --
  // the real point is that this function does not read location at
  // all, unlike every broadcast channel above it).
  const [sender] = w.npcs;
  const recipient = w.npcs.find((n) => n.communityId !== sender.communityId);
  w.entityKnowledge.push({
    entity_id: sender.id, subject_entity_id: 9999, fact_type: 'reputation',
    fact_content: 'reputation:9999:trustworthy', confidence_level: 0.9,
    source_entity_id: null, spread_rate: null, distortion_level: null, acquired_tick: 1,
  });

  const result = media.sendMessage(w, {
    fromEntityId: sender.id, toEntityId: recipient.id, tick: 50,
  });
  assert.ok(result);
  assert.equal(result.entity_id, recipient.id);
  assert.equal(result.subject_entity_id, 9999);
  assert.equal(result.fact_content, 'reputation:9999:trustworthy');
  assert.equal(result.source_entity_id, sender.id);
  assert.equal(result.distortion_level, media.CHANNELS.bulletin.distortion);
  assert.equal(result.spread_rate, null, 'an addressed letter does not spread on its own');
  assert.equal(result.confidence_level, 0.9 * (1 - media.CHANNELS.bulletin.distortion));
  assert.equal(result.acquired_tick, 50);
});

// Task #134: telephone now needs a real physical fixture at each
// end's own home property AND a real, not-fully-failed local
// `electricity` infrastructure row in each one's own city -- never a
// flat world-era boolean.
test('telephone is chosen over letter once both ends hold a real phone and their city has real, working electricity -- never from the era alone', () => {
  const w = mediaWorld({ eras: ['writing'] });
  const [sender, recipient] = w.npcs;
  const senderHome = { id: 9001, city_id: 1, has_telephone: true };
  const recipientHome = { id: 9002, city_id: 1, has_telephone: true };
  w.properties.push(senderHome, recipientHome);
  sender.home_property_id = senderHome.id;
  recipient.home_property_id = recipientHome.id;
  w.infrastructure.push({ id: 900, city_id: 1, type: 'electricity', condition: 70, maintenance_level: 50 });
  w.entityKnowledge.push({
    entity_id: sender.id, subject_entity_id: null, fact_type: 'known',
    fact_content: 'news:flood', confidence_level: 0.8,
    source_entity_id: null, spread_rate: null, distortion_level: null, acquired_tick: 1,
  });
  const result = media.sendMessage(w, { fromEntityId: sender.id, toEntityId: recipient.id });
  assert.equal(result.distortion_level, media.CHANNELS.radio.distortion);
});

test('telephone is refused with no real electricity in the local city, even with a real phone at each end -- falls back to the real letter channel', () => {
  const w = mediaWorld({ eras: ['writing'] });
  const [sender, recipient] = w.npcs;
  const senderHome = { id: 9003, city_id: 1, has_telephone: true };
  const recipientHome = { id: 9004, city_id: 1, has_telephone: true };
  w.properties.push(senderHome, recipientHome);
  sender.home_property_id = senderHome.id;
  recipient.home_property_id = recipientHome.id;
  // No real `electricity` infrastructure row at all in this city.
  w.entityKnowledge.push({
    entity_id: sender.id, subject_entity_id: null, fact_type: 'known',
    fact_content: 'news:drought', confidence_level: 0.8,
    source_entity_id: null, spread_rate: null, distortion_level: null, acquired_tick: 1,
  });
  const result = media.sendMessage(w, { fromEntityId: sender.id, toEntityId: recipient.id });
  assert.equal(result.distortion_level, media.CHANNELS.bulletin.distortion, 'fell back to letter, not telephone');
});

test('telephone is refused without a real physical phone at both ends, even with a real writing era reached and real local power', () => {
  const w = mediaWorld({ eras: ['writing'] });
  const [sender, recipient] = w.npcs;
  const senderHome = { id: 9005, city_id: 1, has_telephone: true };
  w.properties.push(senderHome);
  sender.home_property_id = senderHome.id;
  // recipient has no home property at all -- no phone on their end.
  w.infrastructure.push({ id: 901, city_id: 1, type: 'electricity', condition: 70, maintenance_level: 50 });
  w.entityKnowledge.push({
    entity_id: sender.id, subject_entity_id: null, fact_type: 'known',
    fact_content: 'news:fire', confidence_level: 0.8,
    source_entity_id: null, spread_rate: null, distortion_level: null, acquired_tick: 1,
  });
  const result = media.sendMessage(w, { fromEntityId: sender.id, toEntityId: recipient.id });
  assert.equal(result.distortion_level, media.CHANNELS.bulletin.distortion, 'fell back to letter, not telephone');
});

test('sendMessage is a real no-op for a recipient who was already told', () => {
  const w = mediaWorld({ eras: ['writing'] });
  const [sender, recipient] = w.npcs;
  w.entityKnowledge.push({
    entity_id: sender.id, subject_entity_id: null, fact_type: 'known',
    fact_content: 'news:flood', confidence_level: 0.8,
    source_entity_id: null, spread_rate: null, distortion_level: null, acquired_tick: 1,
  });
  w.entityKnowledge.push({
    entity_id: recipient.id, subject_entity_id: null, fact_type: 'known',
    fact_content: 'news:flood', confidence_level: 0.5,
    source_entity_id: null, spread_rate: null, distortion_level: null, acquired_tick: 1,
  });
  const before = w.entityKnowledge.length;
  const result = media.sendMessage(w, { fromEntityId: sender.id, toEntityId: recipient.id });
  assert.equal(result, null);
  assert.equal(w.entityKnowledge.length, before);
});

test('sendMessage picks the most confident fact about the named subject, not just the latest', () => {
  const w = mediaWorld({ eras: ['writing'] });
  const [sender, recipient] = w.npcs;
  w.entityKnowledge.push({
    entity_id: sender.id, subject_entity_id: 7, fact_type: 'reputation',
    fact_content: 'reputation:7:weak-claim', confidence_level: 0.2,
    source_entity_id: null, spread_rate: null, distortion_level: null, acquired_tick: 1,
  });
  w.entityKnowledge.push({
    entity_id: sender.id, subject_entity_id: 7, fact_type: 'reputation',
    fact_content: 'reputation:7:strong-claim', confidence_level: 0.95,
    source_entity_id: null, spread_rate: null, distortion_level: null, acquired_tick: 2,
  });
  const result = media.sendMessage(w, {
    fromEntityId: sender.id, toEntityId: recipient.id, subjectEntityId: 7,
  });
  assert.equal(result.fact_content, 'reputation:7:strong-claim');
});

test('§22 Communication is levelled to what the code does', () => {
  const level = (n) => urbanSystems.SYSTEMS.find((s) => s.n === n).level;
  assert.equal(level(22), 'modelled');
});

// ---------------------------------------------------------------------
// Task #199 — walkie-talkies, an addressed channel gated on
// possession rather than era
// ---------------------------------------------------------------------

test('registerWalkieTalkie adds the item exactly once, idempotently', () => {
  const w = mediaWorld();
  const added = media.registerWalkieTalkie(w);
  assert.equal(added, 1);
  assert.ok(w.barterItems.some((i) => i.name === media.WALKIE_TALKIE_ITEM));
  const addedAgain = media.registerWalkieTalkie(w);
  assert.equal(addedAgain, 0);
  assert.equal(
    w.barterItems.filter((i) => i.name === media.WALKIE_TALKIE_ITEM).length, 1,
  );
});

// ---------------------------------------------------------------------
// Task #134 — a real physical telephone fixture, restored per city
// ---------------------------------------------------------------------

test('registerTelephone adds the item exactly once, idempotently', () => {
  const w = mediaWorld();
  assert.equal(media.registerTelephone(w), 1);
  assert.ok(w.barterItems.some((i) => i.name === media.TELEPHONE_ITEM));
  assert.equal(media.registerTelephone(w), 0);
  assert.equal(w.barterItems.filter((i) => i.name === media.TELEPHONE_ITEM).length, 1);
});

test('installTelephone requires real ownership/occupancy/staff authorization and a held real telephone, and consumes it', () => {
  const w = mediaWorld();
  const property = require('../server/property.js');
  const inventory = require('../server/inventory.js');
  w.nextEntityId = 100000;
  const owner = w.npcs[0];
  const prop = property.generateProperty(w, { type: 'commercial', value: 500 });
  prop.occupants.push(owner.id);

  assert.throws(
    () => media.installTelephone(w, owner.id, prop.id),
    /is not holding a real telephone/,
  );

  media.registerTelephone(w);
  inventory.give(w, { entityId: owner.id, itemName: media.TELEPHONE_ITEM, quantity: 1 });
  const installed = media.installTelephone(w, owner.id, prop.id);
  assert.equal(installed.has_telephone, true);
  assert.equal(inventory.quantityOf(w, owner.id, media.TELEPHONE_ITEM), 0);

  const stranger = w.npcs[1];
  const prop2 = property.generateProperty(w, { type: 'commercial', value: 500 });
  inventory.give(w, { entityId: stranger.id, itemName: media.TELEPHONE_ITEM, quantity: 1 });
  assert.throws(
    () => media.installTelephone(w, stranger.id, prop2.id),
    /not a real occupant, staff member, or owner/,
  );
});

test('telephoneReachIn is true only with a real, not-fully-failed electricity row in that city', () => {
  const w = mediaWorld();
  assert.equal(media.telephoneReachIn(w, 1), false, 'no electricity row at all in this fixture city');
  w.infrastructure.push({ id: 950, city_id: 1, type: 'electricity', condition: 0, maintenance_level: 0 });
  assert.equal(media.telephoneReachIn(w, 1), false, 'a fully failed row is not real reach');
  w.infrastructure[w.infrastructure.length - 1].condition = 40;
  assert.equal(media.telephoneReachIn(w, 1), true);
  assert.equal(media.telephoneReachIn(w, null), false);
});

test('canUseTelephone requires a real phone at both ends and real reach in both of their own cities', () => {
  const w = mediaWorld();
  const [a, b] = w.npcs;
  const propA = { id: 9100, city_id: 1, has_telephone: true };
  const propB = { id: 9101, city_id: 1, has_telephone: false };
  w.properties.push(propA, propB);
  a.home_property_id = propA.id;
  b.home_property_id = propB.id;
  w.infrastructure.push({ id: 960, city_id: 1, type: 'electricity', condition: 70, maintenance_level: 50 });

  assert.equal(media.canUseTelephone(w, a.id, b.id), false, 'b has no real phone yet');
  propB.has_telephone = true;
  assert.equal(media.canUseTelephone(w, a.id, b.id), true);
});

test('carriesWalkieTalkie is true only once the item is actually equipped', () => {
  const w = mediaWorld({ eras: ['stone_tools'] });
  media.registerWalkieTalkie(w);
  const [holder] = w.npcs;
  assert.equal(media.carriesWalkieTalkie(w, holder.id), false);
  inventory.give(w, { entityId: holder.id, itemName: media.WALKIE_TALKIE_ITEM });
  assert.equal(media.carriesWalkieTalkie(w, holder.id), false, 'held but not equipped is not carried');
  inventory.equip(w, { entityId: holder.id, itemName: media.WALKIE_TALKIE_ITEM });
  assert.equal(media.carriesWalkieTalkie(w, holder.id), true);
});

test('sendMessage reaches a real walkie-talkie pair even in a stone_tools world, where bestDirectedChannel is null', () => {
  const w = mediaWorld({ eras: ['stone_tools'] });
  media.registerWalkieTalkie(w);
  const [sender, recipient] = w.npcs;
  for (const id of [sender.id, recipient.id]) {
    inventory.give(w, { entityId: id, itemName: media.WALKIE_TALKIE_ITEM });
    inventory.equip(w, { entityId: id, itemName: media.WALKIE_TALKIE_ITEM });
  }
  assert.equal(media.bestDirectedChannel(w), null, 'the world itself has reached no addressed-channel era');

  w.entityKnowledge.push({
    entity_id: sender.id, subject_entity_id: null, fact_type: 'known',
    fact_content: 'news:flood', confidence_level: 0.8,
    source_entity_id: null, spread_rate: null, distortion_level: null, acquired_tick: 1,
  });
  const result = media.sendMessage(w, { fromEntityId: sender.id, toEntityId: recipient.id });
  assert.ok(result, 'a real walkie-talkie pair can send regardless of the world\'s own era');
  assert.equal(result.distortion_level, media.CHANNELS.radio.distortion);
  assert.equal(result.confidence_level, 0.8 * (1 - media.CHANNELS.radio.distortion));
});

test('sendMessage still refuses with no walkie-talkies and no era reached — zero behavioral change for the untraited fixture', () => {
  const w = mediaWorld({ eras: ['stone_tools'] });
  media.registerWalkieTalkie(w);
  const [sender, recipient] = w.npcs;
  w.entityKnowledge.push({
    entity_id: sender.id, subject_entity_id: null, fact_type: 'known',
    fact_content: 'news:flood', confidence_level: 0.8,
    source_entity_id: null, spread_rate: null, distortion_level: null, acquired_tick: 1,
  });
  assert.equal(media.sendMessage(w, { fromEntityId: sender.id, toEntityId: recipient.id }), null);
});

test('sendMessage does not use the walkie-talkie channel when only one side carries one', () => {
  const w = mediaWorld({ eras: ['stone_tools'] });
  media.registerWalkieTalkie(w);
  const [sender, recipient] = w.npcs;
  inventory.give(w, { entityId: sender.id, itemName: media.WALKIE_TALKIE_ITEM });
  inventory.equip(w, { entityId: sender.id, itemName: media.WALKIE_TALKIE_ITEM });
  w.entityKnowledge.push({
    entity_id: sender.id, subject_entity_id: null, fact_type: 'known',
    fact_content: 'news:flood', confidence_level: 0.8,
    source_entity_id: null, spread_rate: null, distortion_level: null, acquired_tick: 1,
  });
  assert.equal(media.sendMessage(w, { fromEntityId: sender.id, toEntityId: recipient.id }), null);
});

// ---------------------------------------------------------------------
// Task #110: multi-region worlds -- `eraReached` must not let one
// civilization's progress leak into another's city once a world
// genuinely holds more than one. Before this round, `eraReached`
// checked "has ANY civilization anywhere reached this era", so a
// Brazilian civilization reaching `writing` would have handed a
// Haitian city that had not a working bulletin channel it had not
// earned -- invisible to every existing test, since every fixture
// here (like every world `worldgen.js` ever built) holds exactly one
// civilization.
// ---------------------------------------------------------------------

function twoCivMediaWorld() {
  const w = {
    tick: 100,
    seed: 'media-multi-region-test',
    civilizations: [
      { id: 1, name: 'Civ One', era: null, stability_index: 50 },
      { id: 2, name: 'Civ Two', era: null, stability_index: 50 },
    ],
    technologyEras: [],
    civilizationTechnologyProgress: [],
    regions: [
      { id: 100, name: 'Region One', civilization_id: 1 },
      { id: 200, name: 'Region Two', civilization_id: 2 },
    ],
    cities: [
      { id: 1, name: 'Literate City', region_id: 100 },
      { id: 2, name: 'Preliterate City', region_id: 200 },
    ],
    communities: [],
    npcs: [],
    organizations: [],
    properties: [],
    relationships: [],
    entityKnowledge: [],
    entityTraits: [],
    governments: [],
    publicOpinion: [],
    beliefs: [],
    infrastructure: [],
    inventory: [],
    barterItems: [],
  };
  technology.seedTechnologyEras(w);
  const writing = w.technologyEras.find((e) => e.name === 'writing');
  assert.ok(writing, 'writing is not one of technology.ERA_NAMES');
  // Only civilization 1 has ever unlocked writing.
  w.civilizationTechnologyProgress.push({ civilization_id: 1, era_id: writing.id, unlocked_tick: 1 });
  return w;
}

test('eraReached(worldState, era, cityId) does not let one civilization\'s progress leak into another\'s city', () => {
  const w = twoCivMediaWorld();
  // Unscoped (no cityId) stays the pre-existing, "has ANY civilization
  // reached this" answer -- every existing single-civilization caller
  // is unaffected.
  assert.equal(media.eraReached(w, 'writing'), true);
  assert.equal(media.eraReached(w, 'writing', 1), true, 'city 1\'s own civilization has writing');
  assert.equal(media.eraReached(w, 'writing', 2), false, 'city 2\'s own civilization does not, and must not borrow civ 1\'s');
});

test('availableChannels does not offer a literate city\'s bulletin to a preliterate one in the same multi-region world', () => {
  const w = twoCivMediaWorld();
  assert.ok(media.availableChannels(w, 1).includes('bulletin'));
  assert.ok(!media.availableChannels(w, 2).includes('bulletin'), 'city 2\'s own civilization has not reached writing');
});

test('eraReached(worldState, era, cityId) is a no-op with 0 or 1 civilization -- every existing single-region world is unaffected', () => {
  const w = mediaWorld({ eras: ['writing'] });
  assert.equal(media.eraReached(w, 'writing', w.cities[0].id), media.eraReached(w, 'writing'));
});

// ---------------------------------------------------------------------
// Task #220: an explicitly named channel still has to be real
// ---------------------------------------------------------------------

test('naming a channel directly no longer bypasses its own era gate', () => {
  const w = mediaWorld({ eras: ['stone_tools'] });
  // `radio` needs `electricity`, which this world has never reached --
  // before the fix, naming it explicitly skipped that check entirely.
  const written = media.broadcast(w, {
    factContent: 'test broadcast', channel: 'radio', cityId: w.cities[0].id,
  });
  assert.equal(written.length, 0, 'an unreachable channel, named directly, still reached people');
});

test('naming a channel directly still works once the world can actually carry it', () => {
  const w = mediaWorld({ eras: ['stone_tools', 'writing'] });
  const written = media.broadcast(w, {
    factContent: 'test broadcast', channel: 'bulletin', communityId: 1,
  });
  assert.ok(written.length > 0, 'a real, available channel named directly reached nobody');
});

test('an outlet channel named directly still needs a real outlet to exist', () => {
  const w = mediaWorld({ eras: ['stone_tools', 'writing', 'electricity'], outletInfluence: null });
  const written = media.broadcast(w, {
    factContent: 'test broadcast', channel: 'radio', cityId: w.cities[0].id,
  });
  assert.equal(written.length, 0, 'radio reached people with no real media organization anywhere');
});

// ---------------------------------------------------------------------
// Task #220: postFlyer -- the citizen-reachable bulletin, finally
// ---------------------------------------------------------------------

test('postFlyer needs no media organization and no leadership seat', () => {
  const w = mediaWorld({ eras: ['stone_tools', 'writing'] });
  // No organizations at all in this world -- the exact case
  // `broadcastMessage` would refuse outright.
  assert.equal(w.organizations.length, 0);
  const poster = w.npcs.find((n) => n.communityId === 1);
  const written = media.postFlyer(w, poster.id, { factContent: 'Missing cat, reward offered.' });
  assert.ok(written.length > 0, 'an ordinary citizen could not post a real flyer');
});

test('postFlyer reaches the poster\'s own real community, not the whole world', () => {
  const w = mediaWorld({ eras: ['stone_tools', 'writing'], communities: 2, perCommunity: 4 });
  const poster = w.npcs.find((n) => n.communityId === 1);
  const written = media.postFlyer(w, poster.id, { factContent: 'Lost dog, last seen near the well.' });
  const heard = ids(written);
  for (const npc of w.npcs.filter((n) => n.communityId === 1)) {
    assert.ok(heard.has(npc.id), `a resident of the poster's own community never heard the flyer`);
  }
  for (const npc of w.npcs.filter((n) => n.communityId === 2)) {
    assert.ok(!heard.has(npc.id), 'the next community over heard a flyer posted somewhere else');
  }
});

test('postFlyer still refuses in a world that has never reached writing', () => {
  const w = mediaWorld({ eras: ['stone_tools'] });
  const poster = w.npcs.find((n) => n.communityId === 1);
  const written = media.postFlyer(w, poster.id, { factContent: 'Wanted: for real violence done here.' });
  assert.equal(written.length, 0, 'a world with no writing could still post a real bulletin');
});

test('postFlyer refuses an entity with no real community to post in', () => {
  const w = mediaWorld({ eras: ['stone_tools', 'writing'] });
  const drifter = { id: 9999, communityId: null, status: 'active' };
  w.npcs.push(drifter);
  assert.throws(
    () => media.postFlyer(w, drifter.id, { factContent: 'Anything at all.' }),
    /no real community/,
  );
});

test('postFlyer refuses a real, named entity that does not exist', () => {
  const w = mediaWorld({ eras: ['stone_tools', 'writing'] });
  assert.throws(() => media.postFlyer(w, 999999, { factContent: 'Anything at all.' }), /no entity/);
});

test('postFlyer records the poster as the source, the same real attribution every other channel keeps', () => {
  const w = mediaWorld({ eras: ['stone_tools', 'writing'] });
  const poster = w.npcs.find((n) => n.communityId === 1);
  const [row] = media.postFlyer(w, poster.id, { factContent: 'Town meeting at dusk.' });
  assert.equal(row.source_entity_id, poster.id);
});
