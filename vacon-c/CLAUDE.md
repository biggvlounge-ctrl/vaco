# CLAUDE.md — VACON-C

**Naming note**: this project's correct, official name is **VACON-C**.
Earlier planning docs (including the `VACANCY_*.md` source files in
this directory, kept under their original filenames rather than
renamed) call it VACANCY — that name is now retired in favor of
VACON-C going forward. No functional rebuild — this is a naming
correction only. Not to be confused with **VACON** (without the
"-C"), a distinct system: the real operating network V4 and its named
agents run inside, with V4 as the interface layer to it. See
`../v4-proxy/README.md` and `../v4-proxy/V4Prototype.jsx` for what's real there
so far.

## What this project is
A civilization simulation engine (VACON-C). Extending an existing,
working prototype — do not rebuild from zero.

**The "foundation already running" list in this file was wrong in three
places and is corrected here** (checked directly, 29 Aug 2026 — the
same "citation is not presence" failure that keeps turning up):

| Claimed | Actually |
|---|---|
| NPC generation, 18-19 trait families | **True.** 128 trait definitions across families. |
| Faction system | **True**, and since upgraded to the full organization trait sheet. |
| Economy prototype | **True**, and since made real: supply/demand, scarcity, prices. |
| Event engine | **True** — events are outputs of tick phases, never rolled independently. |
| Competition/league system | **Half true, and the half matters.** *Contest resolution* is now real (`server/contest.js`, 29 Aug 2026): it rates entities from their live `combat`/`sports` traits and resolves a bout deterministically, seeded so a settled result can be re-verified. *League structure is still false* — no season, table, fixture list, standings or tournament exists anywhere in `server/`. The engine can now decide who wins a fight; nothing yet organises fights into a competition. (The `relationships.competition` rivalry dimension and the `competition` Culture trait remain unrelated to both.) VDP's Combat Sports district books and validates cards and can now call this resolver instead of being told the winner. |
| Artifact/Mission system | Was **false** when written; built since, and missions now have a real accept/complete/fail state machine. |
| Express API + React frontend | The API is real (79 routes). **There is no React frontend and never was** — `public/index.html` on the shared VACO kit is the frontend. See `VACANCY_SEED.md` §11. |

## Source of truth — read before writing code
- **Database shape**: `VACANCY_POSTGRESQL_SCHEMA.sql` — the literal
  schema. Don't invent table shapes; check here first.
- **API contract**: `VACANCY_API_ENDPOINT_MAP.md` — existing endpoints
  (`/api/state`, `/api/tick`, `/api/npc/generate`, `/api/mission`,
  `/api/health`) must keep their exact shape. New endpoints follow the
  phased list there.
- **Everything else** (trait families, tick pipeline order, scope,
  status of all 500 systems, what NOT to build): `VACANCY_MASTER_
  SESSION_INDEX.md` — the map to the rest of the package. Open the
  specific referenced doc, don't guess from memory.

Point to these files, don't paste their contents in here — they're
long and will go stale duplicated.

## Locked Day 1 / Phase 1 scope — exactly these 10, nothing more
NPC/Individual traits, Organization full trait sheet, Family
(minimal), 5-8 Key resolvers, real resource tracking, real supply/
demand economy, the 11-phase tick pipeline, Territory/Community,
Artifact/Mission (already built), Citizen-mode binding.

**Explicitly deferred — do not touch**: Simulation/Multiplayer modes,
Transportation, subscription tiers, ecosystem link-outs.

**Property was on that list and is not any more.** Phase 2 was opened
on 29 Aug 2026 and the Property Engine is built (`server/property.js`).
**Leader mode was on that list and is not any more either** — reopened
by explicit human instruction on 5 Nov 2026; see the forty-seventh
standing rule below for the real design and what it deliberately
diverges from.

**"Anything gambling-adjacent" was also on that list, and is not any
more either — corrected here rather than silently dropped.** It was
closed "pending compliance review... a legal gate rather than a scope
decision," and that framing was never right for what this project
actually is: a single-player simulation engine, not an operator of
real gambling. The casino landmark-data round (task #91) already
overrode this gate once for data, naming it explicitly rather than
quietly bypassing it ("Casino is a real override of this project's own
standing compliance gate, not a silent bypass of it"). Told directly,
in so many words, that the real compliance concern is about an actual
gambling business and does not apply to simulating one, the gate is
lifted in full — mechanics included, not only data. Casino system,
casino takeover, and loan sharks/bookies (the "next five" list's #64-
66) are buildable under the same real-data, reuse-first discipline as
everything else in this file, same as the rest of this file's own
backlog, never a second, lower standard for having been gated once.

## Phase 2 — complete except what is deferred
Property Engine, Community/City depth, Culture DNA, and Named Flow
Templates are all built. Movement/trade routes is the one Phase 2 line
not built, and it stays deferred under "Transportation" above rather
than being an open gap. See `VACANCY_SEED.md` §9.

## Beyond the phases — two systems the map never anticipated
Both were found the same way: by grepping for a table the schema
defines and finding no code that touches it.

- **Contest resolution** (`server/contest.js`) — rates entities from
  their live `combat`/`sports` traits and resolves a bout
  deterministically from a seeded draw. Those two trait families were
  generated on every NPC and read by nothing.
- **The Behavior Engine** (`server/behavior.js`) — routine, mood and
  habits. The architecture document's §4.5 named exactly three tables
  as genuinely new rather than restatements of systems already built:
  `schedule_events`, `entity_state`, `habits`. All three were in the
  schema from the start with **zero lines of code**.

Neither is a twelfth tick phase. The pipeline is locked at eleven and
both run in the same cross-cutting slot as `flows.js`.

**A third, found by being asked whether it was already documented.**
`VACANCY_TRAIT_DATABASE_ATTACHMENT.md` defines FIVE tier-level trait
sheets — FAMILY, ORGANIZATION, CITY, CIVILIZATION and CULTURE. The
engine built four. `CITY_TRAIT_FAMILIES` and
`CIVILIZATION_TRAIT_FAMILIES` name thirty-three dimensions between
them and `grep -rn "CITY_TRAIT\|CIVILIZATION_TRAIT\|tourism"
server/*.js` returned nothing at all, which is where §7's last three
`absent` urban systems had been sitting the whole time: Government
Services, Military / National Guard and Tourism are `healthcare`/
`education`/`security`, `military`, and `tourism` in a document this
project has had since day one. §49 CITY DNA names "tourism city" and
"military city" among nine identities in the same breath.

`server/tierTraits.js` and `server/statecraft.js` are the answer, and
the shape of the lesson is worth more than the systems: **before
building a system that a spec document lists by name, find the
document that already specifies it.** The eleventh rule is "a generator
nothing calls is indistinguishable from one that does not exist"; this
is its paper twin — a specification nobody opens is indistinguishable
from one that was never written, and the cost is not a gap but a
reinvention that disagrees with it.

**A fourth, and it is the paper twin's twin: a channel nobody modelled
makes a variable a constant.** `politics.broadcastGovernmentKnowledge`
wrote one `entity_knowledge` row per NPC, unconditionally — so every
announcement reached every person in the world the instant it was made,
and `computeApproval`'s `spread`, the share of a population who have
heard of their own government, was a constant **1.0** (measured, 153 of
153). `assessRevolutions` needs approval below 35 AND spread at or
above 0.25, so one of its two conditions could never fail and §63's
"Public Opinion + Information Spread + Government" mechanic was a
public-opinion mechanic with a decorative second term.

§7's only two `absent` systems were 23 Media and 24 Social Media, and
they were the reason. `server/media.js` is §61's own channel list —
word of mouth, bulletins, local news, radio, networks — each gated on
the `technology.ERA_NAMES` entry that makes it possible, because §61
says "in the reset era, communication should begin locally and reemerge
technologically over time" and the ten eras were already there. An
outlet is an `organizations.type = media` row, a type the schema
already enumerated. A government announces from the building it
operates (`properties.operating_organization_id`) and the news travels:
awareness 0.2 at founding, still 0.2 fifty ticks later, 1.0 once radio
came back. `entity_knowledge.spread_rate` and `.distortion_level` — two
columns `addKnowledge` had always accepted and no caller had ever
passed — are what carry a fact from one person to the next.

**Nothing in §7 is `absent` any more.** And two mistakes were made
here first, both of them rules already in this file: the outlet was
founded behind an era gate that generation could never pass (rule 14,
one commit after adding a rule about it), and the first routing
announced in every community of every city, which reproduced
spread 1.0 under a new name.

`tierTraits.js` also carries the reconciliation of all thirty-three
names against the column, rollup or system that already answers
twenty-eight of them. That list is the deliverable, not a comment:
"we checked, and this one is answered elsewhere" is exactly the
knowledge that evaporates, and losing it is how a schema grows two
disagreeing answers to the same question.

**A fifth, and it took four files because two of the three things it
was built on turned out not to exist.** The takeover key —
`COMPOSITION_REQUIREMENTS_TRIBE_COHESION.md`'s `ControlKeyComposition`
and `TakeoverAttemptResolution` — is `server/control.js`, and it needed
`server/occupations.js` and a writer for `families.unity` first. See
the nineteenth standing rule; the short version is that
`employment_records.position` was a column no caller had ever written
and `families.unity`/`.conflict` were 50 and 0 on every family in every
world, so "a Hospital needs medical experts" had nothing to ask and the
cohesion multiplier had two constants in it.

The shape worth keeping: **the composition is the document's own
5:10:1 used as a RATIO against however many people hold the target
now**, so its worked example falls out of the model instead of being
copied into it, and no per-scale constants had to be guessed. A flat
with one occupant takes one person; a city measures 105.

`server/knowledge.js` (§24 KNOWLEDGE RECOVERY),
`server/meetings.js` (the spec's `negotiate`/`teach`/`recruit`/`form
alliance`, which had no home anywhere) and `server/orgArchetypes.js`
came out of the same pass. Two of them are worth a line each:

- **Knowledge closes a wire that was complete except for the book.**
  `technology.learningOf` has always averaged the `educational` family
  to lower the reemergence bar for a literate people — and nothing in
  the engine had ever moved an educational trait, so that term was the
  population's birth draw for the life of every world. §24's first line
  is "Knowledge is a civilization resource" and its third is "Knowledge
  can unlock..."; both were wired and inert.
- **Meetings add no modifier at all, on purpose.** The obvious build is
  a planning bonus on a takeover's probability. It is not needed: a
  meeting moves trust, `familyTraits.unityTarget` IS the mean trust
  between a family's members, `advanceCohesion` converges unity on it,
  and `cohesionOf` is the multiplier. Four systems each built for its
  own reason, and the only new number is how much one afternoon moves
  one relationship — set equal to `control.SHARED_UNDERTAKING`, because
  giving two events of the same size different numbers would be
  asserting something nobody knows.

**A tick is a day** — `TICK_INTERVALS` in `behavior.js`. Nothing in the
package says how many ticks a day is, so that file chooses and says so;
`worldState.tickIntervals` overrides it wholesale.

**A sixth standing rule, learned from flows.js**: a signal that reads a
field which does not exist returns nothing forever and no test built on
hand-made fixtures will notice. Three flow signals read `.scarcity` and
`.power` — both computed, neither stored — so three of the ten named
flows could never fire on a real world. Build fixtures with the real
generators, or seed a world and look at it.

**A seventh, learned from behavior.js**: an event that fires on a
CONDITION rather than on a CROSSING fires every tick for as long as the
condition holds. A habit sitting at 100 would put an identical row in
the event log every tick forever, burying the tick it actually happened
on. And a crossing has to be noticed where the value moves, not
re-derived inside the tick pass — otherwise anything a Key resolver or
an API call changes between ticks is silent, which is the half worth
noticing. Both mistakes were made here before being fixed.

**An eighth, learned the hard way in the same pass**: a test whose
SUBJECT is randomly generated is not testing what it says it is. A
behavior test built its citizen with a bare `generateNPC()` and asserted
they reached crisis — but `loadMultiplier` bottoms out at 0.25 for a
resilient, non-volatile person, so a stress of 100 could land at 25 and
never cross. It passed on every direct run and failed once in the
ecosystem sweep. Fix the traits in the fixture; keep randomness only
where the assertion is statistical and its bounds are stated.

**A corollary on `Number()`**: `Number(null)` is `0`, and `0` is
finite. A bare `Number.isFinite(Number(x))` guard therefore reports an
unobserved value as a real zero — which shipped in `moodFor()` and
made a person nobody had observed read as "content". Unknown is not a
zero, and the check for it has to test for null explicitly.

## Phase 3 — the player verb is built
`POST /api/players/:id/action` (`server/actions.js`) is the map's
"generic action dispatcher, routes to the right Key/decision". It was
skipped for a while on the grounds that no document said what actions
exist and guessing would invent game design. That was right at the time
and stopped being right once the engine grew concrete verbs: accept a
mission, resolve one, adopt a routine, practise a habit, enter a
contest. The dispatcher invents nothing — it routes to what exists.

**Twelve verbs now, not five.** `break-down`, `strip-building`,
`make-thing` and `search-location` joined on 18 Sep 2026 under the same rule as the three
below. They are the one part of the engine a player is meant to touch
constantly rather than at a turning point, and `make-thing` carries a
`check` flag for the same reason `assess-takeover` is a separate verb
from `attempt-takeover`: a player has to be able to look before they
spend what they are carrying.

`call-meeting`, `assess-takeover` and
`attempt-takeover` were added on 18 Sep 2026, and the same rule held:
each routes to a system that already exists, and none of them was added
until the system was.

**A player acts as themselves.** The actor is always
`player.linked_entity_id`, taken from the player record. A body naming
an `entityId` is refused rather than ignored, because the mission state
machine's "only the holder can resolve" check would otherwise be handed
its own bypass.

The takeover verbs extend that one level up: a player takes a building
**for their own family**, read off `family_memberships` by
`engine.tribeIdFor`, so naming somebody else's tribe is not something
the API can be asked to do. A meeting works the same way — the actor is
added to their own attendee list rather than being nameable in it.

**Leader-dashboard is built — see the forty-seventh standing rule.**
Simulation-controls remains unbuilt because Simulation mode is still
deferred above — not because it was missed.

## Definition of done for Phase 1
A drought-style cascade running through at least 4 of the 10 locked
systems, with a Citizen-mode player able to observe and be affected
by it. Not done until this specific test passes.

## Order of operations
1. Split `traits.js`/`keys.js` out of `engine.js`
2. Migrate to `trait_definitions` + `entity_traits`
3. Add the 19th trait family (Skills)
4. Implement 5-8 Key resolvers
5. Upgrade `factions` to the full trait sheet
6. Build the minimal Family Engine
7. Real resource tracking, real economy
8. Rebuild `advanceTick()` into the 11-phase pipeline
9. Stand up Postgres, migrate off in-memory `WorldState`, keep
   `/api/*` identical — **done, 10 Sep 2026, and deliberately not in
   the literal sense of that wording.** `/api/*` is unchanged.

   Postgres is the durable record; memory stays the working set.
   `server/persistence.js` loads the world before `app.listen` and
   checkpoints every 10 ticks; `server/restore.js` is the inverse of
   `server/migrate.js`. What was NOT done is converting engine.js /
   economy.js / keys.js / tick.js to async Postgres reads, and that is
   a design decision rather than a deferral. Three reasons, in
   restore.js's header at length: a tick sweeps the whole world, so
   per-row round-trips would be thousands of queries to compute what
   the process already holds; it buys no durability, since what lost
   the simulation was that nothing read the database back; and
   interleaved async reads through the tick pipeline is precisely how
   a deterministic engine stops being one.

   **Five real defects came out of building the read half**, every one
   of them invisible until a world went through a real database and
   back:

   - four `missions` columns and `market_listings.resource_type`
     silently unwritten — a mission migrated as `completed` with no
     holder, no acceptance tick and no outcome;
   - two FK ordering violations (`resources`/`market_listings` before
     `cities`) that rolled the whole migration back for any world with
     a city that had a resource in it;
   - `properties` and `cultures` drawing ids from `nextEntityId` with
     no `entities` row ever written for them;
   - a second circular FK, `properties.history_ref` ↔
     `historical_records.where_location_id`;
   - two flow signals reading the **denormalised** trait sheet, which
     is built once at generation and never refreshed — so
     `population.meanVolatility` and `organization.meanPower` reported
     birth values forever.

   The migration had never been executed by anything. `migrate.test.js`
   said so in its own header — its checks were structural "because
   Postgres is not reachable from this environment" — and that was an
   honest and correct thing to write. It stopped being true, and the
   difference showed up immediately.

## Standing rules (apply to every change, not just Day 1)
1. Every Key resolver writes back to Memory, Relationships, and World
   state — that's the definition of "done" for a Key, not optional.
2. Key resolvers read subjective `entity_knowledge`, never raw world
   state directly.
3. Never duplicate computable rollups (Reemergence, Property Value,
   Community Health, Family Wealth are all computed, never stored).
4. Organization is a parent table; Faction/Business are subtypes, not
   separate root entities.
5. Ecosystem apps (Vavlt Stvdios, Vvltvre, DREAMS, VENVS, V4, VASH)
   are linked to, never rebuilt.

**A ninth, learned building the restore.** The sixth rule above says a
signal reading a field that does not exist returns nothing forever.
Its sibling is worse: **a signal reading a field that is frozen returns
the same plausible number forever.** `npc.traits` / `org.traits` are a
sheet built once in `generateNPC()`/`generateOrganization()` and never
refreshed; the live values are the `entity_traits` rows every tick
phase and Key modifier writes to. `behavior.js` and `contest.js` knew
this and went through `getLiveEntity()`. `flows.js` did not — and its
own header already recorded the *first* version of the same bug, where
those signals read `organization.power`, got `undefined`, and returned
null. The fix at the time pointed them at `o.traits.organization.power`,
which is a real number, so the signal started firing and looked fixed.
It had moved from "always null" to "always the birth value", which is
harder to see, because a null is visible and a plausible frozen number
is not. Read traits through `getLiveEntity()`, always.

**A tenth, from the same pass.** Postgres returns BIGINT and NUMERIC as
strings. A missed conversion in a restore does not throw — it produces
a world that looks restored and is wrong. `trait_id` came back as the
string `"1"`, matched no trait definition, and every entity was
restored with an empty trait sheet and no error anywhere.

**An eleventh, learned by measuring instead of counting.** A generator
that nothing calls is indistinguishable from a generator that does not
exist. `server/statistics.js` carried 67 statistics across every §9
category; a world built the only way one could be built answered **36**,
and **23 more were computable and came back null** — five housing
statistics because nothing ever called `generateProperty`, five
community statistics because nothing called `generateInfrastructure`,
five demographic statistics because nothing set religion, language or
education, and so on. Every mechanism was built, tested and green.
Nothing assembled a world, so every world this engine had ever run was
a crowd of people standing in an empty field.

`server/worldgen.js` closes it and adds no modelling at all: it calls
what was already there, and coverage goes to **57 of 67**. The general
form of the rule is that the suite cannot see this class of gap —
fixtures construct exactly the rows the code under test reads, which is
what makes them fixtures. **Measure a built world**
(`vacon-c/scripts/measure-world.mjs`), and write down the number.

Two corollaries found in the same pass, both of which had shipped:
`relationships.love` was initialised to 0 and written by nothing, so no
child could ever be born in a running world and eighteen passing tests
said otherwise because every one set the field directly; and a seeded
generator keyed on generated ids is not reproducible, because ids come
from a counter whose state depends on what was built before — **seed on
position, never on identity**.

**A twelfth, from wiring the seven trait families nothing read.**
`scripts/measure-world.mjs` counted 44 of 114 individual traits with a
reader anywhere in `server/`, and named seven whole families —
`criminal`, `environmental`, `technology`, `educational`, `reputation`,
`special`, `personality` — with zero between them. Generated on every
NPC, stored, migrated, restored, consulted by nothing. Giving each one a
reader produced three failures worth writing down, because all three
leave the code looking wired:

- **A modifier centred on zero recalibrates the world.** `1 - evasion *
  WEIGHT` reads like "skill reduces clearance" and actually means every
  ordinary criminal got 25% harder to catch the day the trait started
  being read — the same for deprivation deaths. A trait spreads a
  population out; it does not get to move the baseline it reads into.
  Centre on the average person, so an ordinary one's outcome is
  bit-identical to what it was before the trait existed, and hold that
  in a test.
- **A computed field above a spread of its own source is dead code that
  looks live.** `keys.js` computed a confidence from
  `personality.Confidence` and then wrote `...decision` over the top of
  it. All seven resolvers supply their own `confidence`, so the
  computed value was discarded on every call, for every Key, always.
  Nothing threw, the family had a reader, and the logged number was
  exactly the one it would have had if none of it existed.
- **A threshold picked from what a number sounds like is a guess.** 40
  out of 100 sounds like "below average" and excluded a quarter of a
  measured population. Measure the population a cutoff will be applied
  to before choosing it — and check what the cutoff actually gates:
  `generateMission` requires an artifact, so "artifact missions" is
  every mission, and a sensitivity floor on accepting one was a
  permanent lock on the engine's only player verb. `special` moved to
  `server/perception.js`, where it varies the confidence each person
  ends up holding a broadcast fact at — a field `knowledgeCharge`
  already reads, so it reaches real decisions and bars nobody from
  acting.

The general form: the suite cannot see any of these, because every
fixture in it builds a world with no `entity_traits` rows at all, so a
trait reader returns its neutral default and never executes. Five of
the seven readers passed the entire suite without once running on a
real trait. `test/trait-families.test.js` is the answer — build the
same world twice, differing in exactly one family, and assert both that
the outcome moves and that an ordinary person's does not.

**A thirteenth, from measuring a world's health.** Two halves, and the
second is why the first went unseen for the life of the project.

- **A mechanism with no inverse has no equilibrium.** Every
  environmental condition applied its supply/demand delta to a resource
  and nothing anywhere in `server/` ever raised a supply or lowered a
  demand — `grep '\.supply ='` returned exactly one writer, the
  condition applier itself. Every delta in the engine is negative, so
  `resources.supply` was a one-way ratchet: a two-city world at default
  settings took city 1's food from 107 to **zero** over 200 ticks with
  demand climbing 101 to 141, and water went the same way in the other
  city. **Every world this engine had ever run ended in total famine**,
  and the only variable was how long it took. `ticksRemaining` already
  promised the condition was temporary; the code never delivered it. The
  fix is a per-resource ledger of what each condition actually took —
  what was *taken*, not what was *asked for*, because the clamp at zero
  means a condition draining a nearly-empty resource takes less than its
  delta says and handing back the delta would create supply out of a
  famine.
- **A fixture cannot see a slope.** Every test in the suite was green
  throughout, because a fixture runs ten ticks and ten ticks of a
  ratchet looks exactly like ten ticks of a working mechanism. This is
  the eleventh rule's cousin: measure a built world, and measure it
  *long*. The guard that holds it now asserts on 200 ticks of a real
  world, not on a fixture.

**The same rule in a second place, found the next day.** Habit decay
was a flat 0.5 a tick against reinforcement that arrives per
occurrence. Flat decay against periodic reinforcement is the same step
function — `applyStress` in the same file already argues this for
stress, and the argument was never carried across. Measured on a
200-tick world: `rest`/`eat`/`work` (daily) at 75.3, and `gathering`
(weekly) at **0.3**. Seventeen people held a `gathering` schedule, it
fired every seventh tick for +2, and 3.5 of decay took it away in
between — so the weekly frequency was wired, firing, and inert, and
this file's own notes recorded having made it real. Downstream,
`traitDrift` weights a habit by `strength / 100`, so two social traits
had a drift path that moved them by 0.003 of their rate, and
`motivation.SATISFIERS.friendship` read a habit strength of 0.003.
Decay is proportional now; the constant is unchanged on purpose, so the
shape is the only variable. Daily ~80, weekly ~36, fortnightly ~22.

**And a resolver nothing calls is the eleventh rule's sibling.**
`server/contest.js` — five disciplines, live traits, a seeded
re-runnable result, its own green test file, named in this document as
a system the phase map never anticipated. `grep -n contest
server/tick.js` returned two matches, both the word "contested" about
territory blocks. No generated world had ever held a contest.
`server/competition.js` is the occasion. Note what the green test file
did NOT catch, because it could not: `verifyContest` re-ran the bout
against the LIVE world, so a result could only be verified in the
instant it was produced — a day later the tick had moved, the entrants
had drifted, and an honest settlement failed its own audit. A function
whose entire stated purpose is "anybody can verify a settlement without
trusting whoever reported it" verified nothing anybody would actually
want verified.

**A fourteenth, and it is the sharpest form of all of these.** A
threshold whose only writer sits behind that same threshold can never
be crossed. `runSecurityPhase` calls `keys.resolveAggression` for a
relationship whose `conflict` exceeds 30; `resolveAggression` is the
only code in the engine that raises `conflict`; `conflict` is
initialised to 0. So the resolver never ran, conflict never rose, and
**not one violent or domestic offence has ever occurred in any world
this engine has generated** — two of §9's four generatable crime
categories unreachable, with a resolver, a threshold, a category
vocabulary and a passing test suite all in place. Measured: 0 of 241
relationships above zero after 200 ticks.

This is `relationships.love` exactly, one field over: "initialised to 0
and written by nothing", so no child could ever be born, and eighteen
passing tests said otherwise because every one set the field directly.
The answer is the same shape both times — `births.advanceBonds` and now
`crime.advanceFriction`, a pass in the Social phase that moves the field
from real substrate. **Before adding a threshold, find the writer and
check what gates it.** If the answer is "the thing the threshold
guards", there is no mechanism, only a diagram of one.

And its first fix was wrong in the twelfth rule's third way, which is
worth recording because it looked fixed: `FRICTION_STRAIN_FLOOR` was set
to 50 because 50 sounds like the middle of a 0-100 scale. Measured
stress in a settled world runs 0 to 43.8 with a median of 0 — so the
strain term was dead on every person in the world, and averaging a dead
term in with two live ones capped conflict at 21.2 against a threshold
of 30. A mechanism that changed nothing, with a passing test that only
checked the field could move.

And the corollary about what to do when the substrate will not support
the statistic somebody asked for: **declare it, with the measurement
that killed it.** A body-composition index was derivable here and was
taken back out, because intake turned out to be a fact about a city and
exertion a fact about employment. `statistics.js`'s `body_composition`
entry names both, and names what would close it. A gap is visible; a
plausible wrong number is not.

**A fifteenth, and the first one caught before it shipped.** A pass
that WRITES a field must not read that same field as its own baseline
— if it does, it is not a delivery, it is an accumulator, and the only
question is how many cycles it takes to hit the ceiling. `statecraft.
deliverTo` writes `maintenance_level` onto a city's infrastructure
every quarter, and its first version applied §49's CITY DNA upkeep as
`row.maintenance_level + DNA_UPKEEP`. A port's roads gained fifteen
points every ninety days and pinned at 100 inside two years. That is
the fifth one-way ratchet this project has found — resources, habits,
buildings, conditions, and now delivery — and the first that did not
have to be found in a measured world first, because the test for it is
mechanical: **a delivery pass run twice on an unchanged world must
leave the world unchanged.** Idempotence is checkable without knowing
anything about what the pass means, which is what makes it worth
asserting on every pass that writes a durable view.

**A sixteenth, and it is about how the other fifteen were found too
late.** **Play the world.** Not a fixture, not a 200-tick measurement —
build a world, run it four hundred ticks, and print what a PLAYER would
see: how many jobs there are, whether anyone finished school, whether
any two neighbourhoods differ, what the event log is actually full of.
The first time that was done (`vacon-c/scripts/playtest.mjs`, 17 Sep 2026)
it found, in one run:

- **The tick threw and the world stopped.** `justice.answerByGroup`
  made restitution to a victim who had died since the offence, and
  `inventory.transfer` asserts its recipient is among the living. Not a
  wrong number — `advanceTick` raised, every tick after it was gone.
  876 passing tests and a green ecosystem sweep over the top, because
  the gap between an offence and a lawless area's answer has to be long
  enough for somebody to die in.
- **Nobody was ever hired.** `hireEntity` had exactly one caller in the
  whole engine — `worldgen`, at generation — while `justice.imprison`
  and death both took people out of work. A child born into the world
  could never hold a job; a released prisoner could never work again.
  55 jobs down to 51 over 400 ticks, only ever down, with
  `communities.employment` → `getCommunityHealth` → `cities.economy` →
  `statecraft.budgetOf` all quietly draining behind it.
- **No child could ever be educated.** `runSchooling` refuses a null
  attainment on purpose, and both `births.js` and `worldgen` recorded
  exactly that for everybody under 18 — so the school window and the
  null window overlapped almost exactly and the mechanism could never
  touch the people it was for.

Every one of those is a rule already in this file, and the suite could
not see any of them: a test asserts a mechanism works, and all three of
these were mechanisms that worked perfectly and were never reached. The
eleventh rule says measure a built world; the thirteenth says measure it
long. **The sixteenth says look at what it is like to be in it.**

**A seventeenth, and it cost four wrong answers in a row to learn.**
When a threshold reads several inputs, the population to measure is
the JOINT one, at the moment of the check — and if the check is
sampled repeatedly over time, a snapshot of that population is still
the wrong thing to measure.

`keys.resolveAggression`'s escalation floor is the case study, and
every attempt was measured; each measured the wrong set:

- **70** — set as if `0.6*agg + 0.4*provocation - 0.15*ta` spanned
  0..100. It spans about -15..+40 on a real population, because
  provocation arrives as `relationships.conflict`, whose ceiling is
  near 50, so its term contributes at most 20.
- **60** — measured the trait half over the whole population (max
  53.7) and conflict over its whole range (max ~50), and assumed the
  two maxima could co-occur. They cannot: `crime.frictionTarget`
  drives conflict from distrust, rivalry and strain and reads nothing
  about aggression, so **the people in the worst relationships are
  ordinary people**. A 1,200-tick world produced zero offences.
- **30 at a flashpoint rate of 0.01** — measured the joint
  distribution properly this time, `responseLevel` across the pairs
  the draw selects from: p50 5, p90 24, p95 28, max 36. Set the floor
  just above p95 so only the top few percent would ever escalate. But
  a snapshot percentile does not survive repeated sampling: every
  eligible pair gets a draw every tick while `advanceFriction` walks
  its conflict upward, so **43 of 44 eligible pairs escalated at least
  once** — 67 offences and a quarter of the town, spread thin at no
  more than three per pair.
- **30 at 0.0006** — the floor decides who CAN escalate, the rate
  decides how often the question is asked, and conflating them is what
  produced the warzone. Separated, the rate carries the volume:
  violent 1,217 and domestic 608 per 100,000 per year against the
  deprivation model's 4,867 for theft, across three pairs and three
  perpetrators.

Two further notes worth keeping. **A missing inverse cannot be fixed
by choosing a constant**: `resolveAggression` writes `conflict +=
responseLevel/10` on every call, so violence raised the tension that
causes violence, and no floor could have produced an equilibrium —
`runSecurityPhase` discharges the grievance when the fight happens and
`advanceFriction` is the restoring force. And **the right reference is
usually inside the model**: reaching for a real-world crime rate
imports a society with a functioning state, while every area in a
generated world here measures as `contested`. Violence below theft,
where theft comes from an independent mechanism, is the comparison
that means something.

The same commit carries the thirteenth rule's other half in a place
worth naming: `infrastructure.js` had been left with decay and no
inverse on purpose, because when utilities were built, every candidate
repair gain turned out to be a ratchet the other way. `maintenance_
level` is the honest inverse and it was in the schema the whole time —
it does not hand condition back, it stops the bleeding, and only for as
long as it is paid for. When a mechanism seems to need an inverse the
schema does not have, check whether the schema already has one nobody
has written to.

**An eighteenth, and it is one line long.** A function's tests can be
complete and correct and say nothing about whether anybody uses what it
returns. `advanceTick`'s phase 4 read

    runSocialPhase(worldState);                                  // 4

while every other phase on either side of it read
`candidateEvents.push(...runPhase(worldState))`. `runSocialPhase`
returns events — `feud_opened` from `crime.advanceFriction`,
`partnership_formed` from `births.advanceBonds` — and **not one social
event in the history of this engine had ever reached the event log.**
Measured on a 400-tick world once the spread operator was there: 485
partnerships and 25 feuds, all of which had happened, changed the world,
and been recorded nowhere. A player reading the log saw a town where
nobody ever fell in love and nobody ever fell out.

`test/births.test.js` asserts on `advanceBonds`' return value, which is
correct and complete for that function. The gap is one level up, and it
is the general form worth keeping: **a fixture checks what a function
returns; nothing checks what its caller does with it.** The same shape
as the eleventh rule (a generator nothing calls) and the twelfth's
second clause (a computed value written over) — a thing that is built,
correct, tested and then dropped on the floor. It was found by adding a
THIRD event to the same phase, measuring, and getting zero.

**A nineteenth, from the takeover key, and it is about specifications
rather than code.** When a document says a mechanic composes "three
systems already built", check all three before scoping the work as
wiring. `TRIBE_GROWTH_MISSION_UNLOCK_SYSTEM.md` and
`COMPOSITION_REQUIREMENTS_TRIBE_COHESION.md` between them cite the
Occupation Taxonomy, the Control Key and the Family/Tribe cohesion
fields. `VACANCY_SEED.md` had already audited those claims and found
"roughly half of what they cite as built is not there" — and even that
audit was one table off in one place (`position` is on the employment
record, not the person). Two of the three had to be BUILT before the
takeover key could be: `employment_records.position`, accepted by
`hireEntity` and written by nobody, and `families.unity`/`.conflict`,
set to 50 and 0 and moved by nothing. A multiplier over two constants
and a column of nulls would have passed every test and meant nothing.

**A twentieth, and it is the fourteenth rule pointed at a measurement
rather than at a mechanism. A guard that includes its own output in its
evidence can never fail.**

`server/salvage.js` claims that everything in a world has value because
everything can become something. `describeSalvage` is the guard on that
claim, and it reported a clean bill of health **twice while the claim
was false**.

- Round one counted a material as reachable if anything in the item
  catalogue yielded it. Materials ARE in that catalogue — they are
  ordinary items, which is what lets `inventory`, `barter` and
  `control.materielOf` see them without a special case — and
  `salvageOf` returns a material unchanged. So every material vouched
  for itself and `unreachableMaterials` was structurally always empty.
- Round two excluded materials and was still wrong, because the
  PRODUCTS are in the catalogue too. A `blade` is §26 `protection`,
  `protection` yields cloth, and a blade is made of cloth. The crafting
  table vouched for its own inputs.

Each time the guard got quieter the real gap got louder. With materials
excluded it found rubber and plastic; with products excluded as well it
found that **cloth, paper and plastic reached a generated world through
nothing at all** — no item anywhere carries the §26 `textiles`,
`clothing`, `medicine` or `water` category, so four teardown rows
described a supply that did not exist. Measured: `blade`, the request's
own headline example, was makeable by **0 of 150 people**, along with
`furniture`, `bandage` and `notebook`. Four of eight products, and the
guard said fine.

The general form is the eleventh rule's inverse. That one says a
generator nothing calls is indistinguishable from one that does not
exist; this one says **a check that everything is fine, which counts the
thing being checked as evidence, is indistinguishable from no check at
all** — and it is worse, because it is reassuring. When writing a guard,
ask what would have to be true for it to fail, and if the answer is
"nothing", it is decoration.

Two smaller ones from the same file, both already rules here in other
clothes. `runSalvage`'s first version read `npc.community_id`, which
does not exist — an NPC is an engine object with `communityId`, a
property is a database row with `community_id` — so the pass would have
run on schedule forever and done nothing (rule 6). And every recipe
named a `skill` that `canMake` never read (rule 12's second clause),
which mattered more than it looks: the §25 tier gate excludes NOBODY
from these recipes, because Tiers 1 and 2 need no schooling by design,
so measured on a world 150 of 150 people qualified for all eight and the
only real gate was materials.

**A twenty-first, and it is the paper twin's twin's twin. The
consumers of a shared system are a system nobody builds.**

`world-layer/UNIVERSAL_WORLD_LAYER_ARCHITECTURE.md` is the parent
document behind `world-layer/` — one shared Earth model every gameplay
system reads from, seven real modules, a hero/regional/filler tier
vocabulary, and a runnable UNESCO importer. Its own status section ends:

> **Genuinely unbuilt**: the consumers. VACON-C is paused, so the world
> model is generated and read by nothing yet.

**VACON-C is not paused.** It is the most built thing in this repo, and
`server/landmarks.js` was written here — thirty-three categories, its
own significance scale, its own per-city placement — without anybody
finding `world-layer/locations.js`, which already had `landmarkData`, a
tier model and an import path for real named sites. That is the third
standing rule at the level of whole systems rather than columns: **two
disagreeing answers to the same question**, one of them anonymous and
generated per city, the other real and imported per region.

The lesson is not "check harder". It is that a document saying a system
is waiting on its consumer **goes stale in exactly one direction** —
the consumer gets built, nobody re-reads the file that was waiting for
it, and the integration is the one piece of work neither side's
documentation lists as outstanding. When a module's status says it is
waiting on something, that sentence needs re-checking every time the
something changes, and nothing prompts you to.

Two constraints that shape the fix, both real:

- **`world-layer/` may not be imported across the directory
  boundary.** Ten apps reference it in comments and none require it;
  that is what keeps the per-app Docker build context valid
  (`dev-docs/DEPLOYMENT_FILE_PLACEMENT.md`). So the integration is by
  DATA — a region pack VACON-C reads the way it already reads
  `worldState.barterItems` and `flows.js`'s templates — not by
  `require('../world-layer')`.
- **The real data sources are unreachable from here**, re-checked
  rather than trusted: `query.wikidata.org`, `whc.unesco.org` and
  `services1.arcgis.com` all return 403 CONNECT at the agent proxy.
  Per `/root/.ccr/README.md` that is report-do-not-work-around, so the
  pipeline is built and a network that can reach them makes it one
  function call, exactly as `imports/unescoImport.js` already says.

**The world-layer integration landed the same day the rule was
written.** `server/landmarkPacks.js` reads a region pack as DATA;
`world-layer/exportRegion.js` produces one; neither app requires the
other, and `test/landmark-packs.test.js` asserts the two copies of the
Key category list are identical so the duplication cannot become drift.
`data/st-louis.landmarks.json` is the worked example the import
documents point at, and it declares `source: "sample"` rather than
claiming to be a register import it could not perform.

Three columns had to exist first and all three were simply missing:
`properties.name`, `communities.name`, and shops placed per AREA rather
than per city. Measured: 11 anonymous landmarks and two empty
neighbourhoods before; 38 named ones across six named areas after.

**A twenty-second, and it is the twentieth rule pointed at version
control. An ignored file is invisible, not untracked.**

`data/st-louis.landmarks.json` was written, `git add -A`ed, named in a
commit message and **never committed.** `**/data/` is gitignored, and
`git status` reports nothing for an ignored file — so the commit
succeeded, said it had the file, and did not. It would have gone with
the container.

The repo's own `.gitignore` already records this happening: six real
source files under `vex-business/packages/data/` sat untracked for two
weeks after a rename moved the carve-out out from under them, and its
comment says exactly why nobody noticed — "`git status` was clean,
because ignored files are not untracked files, they are invisible."
There is even a test, `scripts/test/gitignore-carveouts.test.mjs`,
which asserts that every path a negation names actually has tracked
files under it. It failed the moment the carve-out was added and
passed once the file was really in, which is the whole point of it.

**Check that a file you meant to commit is in `git ls-files`, not that
`git status` is clean.** The two are different questions and only one
of them is about your file.

**A twenty-third, and it is the thirteenth rule killed by a tidiness
measure. A rounding quantum coarser than the per-step change erases
the change — or doubles it, and which one depends on float noise.**

`property.advancePropertyLifecycle` rounded `condition` to one decimal,
for a good and stated reason: repeated subtraction of 0.4 in binary
floating point produces `86.39999999999998`, which is the same number
wearing fourteen digits of noise. The reason was right and the quantum
was wrong. A lived-in, owned home nets **+0.05 a tick** — 0.3 of
occupant upkeep plus 0.15 of owner upkeep against 0.4 of decay — and
the file's own header says such a home "slowly improves".

It does not. Measured: a maintained house went 80 → 80.05 → rounded up
to **80.1, and sat at exactly 80.1 for two hundred ticks**, because
`80.1 - 0.4 + 0.45` lands on `80.14999999999999` and rounds back down.
Had the float noise fallen the other way it would have rounded up every
tick instead and the house would have gained 0.1 a tick — **double** the
real rate. So the guard added to remove float noise made the outcome
depend on float noise, in the one place it decided whether an inverse
existed at all.

This is the thirteenth rule with a new cause. Buildings were the third
one-way ratchet this project found and the inverse was built; the
rounding then quietly took it back, and `dev-docs/PLAYTEST_19_SEP_2026
.md`'s "85% of all buildings are ruins by tick 600" was measured with it
in place. **When a value is rounded, check the quantum against the
smallest real per-step change**, not against how many digits look tidy.

And the reason it survived: `test/authority.test.js` asserted
`lived.condition > 80`, which 80.1 satisfies. An assertion on the
DIRECTION passes for a mechanism that has stopped; the assertion has to
be on the RATE, because the rate is what was claimed.

**A twenty-fourth, and it is the eighth rule's mirror image. A fixture
whose subject is generated is untrustworthy; so is one whose ASSERTION
encodes an accident of the seed.**

`test/justice.test.js`'s "a generated world reaches it, and reaching it
is RARE" built a seeded world, ran 200 ticks, and asserted that **every
cleared incident with a named perpetrator becomes a court case.**
`runJustice` does no such thing and never claimed to: `authority
.prosecutes` charges where the state's writ reaches and files a
`groupSanctions` row where it does not, because a contested area charges
what it cannot ignore and lets the rest go. That branch is the entire
point of `server/authority.js`.

So the assertion silently asserted that **no area in this world is
contested** — and passed for as long as the seed happened not to produce
one. The day it did, incident 2 went unanswered in community 2 under
regime `contested`, and a green suite reported a working decline as
"the cascade is broken between policing and justice".

The eighth rule is about the subject of a test being random. This is
about the EXPECTATION being random: a two-branch decision asserted as
though it had one branch, where the untaken branch is not a bug but the
feature. **When the code under test can take more than one correct
path, the assertion has to name all of them** — here, that every cleared
incident is DISPOSED OF, as a case or as a sanction, and never left in
limbo. That is the claim worth holding, and it is the one that does not
depend on which way a seeded world happened to fall.

**A twenty-fifth, and it is the only one of these found in my own
reasoning rather than in the code. A measurement is not its
consequence.**

`dev-docs/PLAYTEST_19_SEP_2026.md` recorded a real, correctly measured
fact — median net worth rises tenfold over 600 ticks, monotonically, at
every sample — and then drew a conclusion from it in the next sentence:
that this "makes poverty-driven mechanics — `crime.deprivation`,
`distress_sale`, the migration pressure — progressively unreachable."

**The measurement was right and the conclusion was wrong**, and one
look at the consumer would have said so. `areaStats.povertyLine` is
RELATIVE:

    const mid = median(worths);
    return mid === null ? null : mid * POVERTY_MEDIAN_FRACTION;

Half the median. If every wage-earner's savings inflate tenfold, the
line inflates tenfold with them and the SHARE below it barely moves;
`isBelowPovertyLine` is relative on both sides. Deprivation does not
become unreachable. The nominal figures just get bigger.

This is "citation is not presence" turned on an inference instead of a
document. The whole file is about not trusting that a thing named
somewhere is present — and the same discipline applies one step
further along: **do not trust that a number moving somewhere means
anything downstream until you have read what reads it.** A measured
fact plus a plausible mechanism is still a guess, and it is a
particularly convincing one because half of it is true.

The tell is grammatical. "X rises, SO Y becomes unreachable" is a claim
about Y, and Y has a file. Open it.

What the correction produced was a better finding than the original,
which is the usual outcome: `economy.getNetWorth` is `assets + savings
- debt` and does not include the property somebody owns, while
`property.currentValue` computes value from condition and `players.js`
already rolls it up beside `netWorth` in the same dashboard. Eleven
call sites read `getNetWorth`, including the poverty line itself and
both of `crime.js`'s deprivation checks — so **a person who owns three
buildings and no cash reads as destitute**, and the largest asset class
in the world is invisible to every wealth-dependent mechanic. The third
standing rule's shape, and it was sitting underneath a claim that
sounded finished.

**A twenty-sixth, and it is about what to do when a rule keeps
recurring. When the same defect lands in a THIRD place, stop fixing
instances and change the contract.**

`seededUnit` takes a number. `seededDraw` takes the parts of a draw.
They are one word apart at the call site and the wrong one is
completely silent: the extra arguments are ignored, `'world' || 1`
keeps the string, the bitwise operations coerce it to 0, and every call
returns **0** for the life of the world.

Three systems, each found separately, each by accident:

- **`environment.drawWeather`** — measured, 200 ticks, three cities,
  every one of them `clear` the entire time and not one weather event
  in any world this engine had ever generated. Its header carries the
  post-mortem.
- **`migration.runMigration`, in TWO places.** `0 >= chance` is false
  for any positive chance, so **`MOVE_CHANCE` has never gated anything**
  — every pushed person with an acceptable destination moved
  immediately, and there was no per-person randomisation left in the
  pass at all. That is why moves arrived as whole cohorts: 21 in two
  herds over 600 ticks, which became **2 moves by two individuals**
  once the call was right. Most of the depopulation in
  `dev-docs/PLAYTEST_19_SEP_2026.md` finding 5 was this bug, and the
  finding's own explanation of the SHAPE had to be corrected.
- **`tribeMissions.runTribeMissions`** — every mission reward came out
  at exactly its floor, which is how the other two were found.

The environment post-mortem was already written, in this repository,
with the measurement attached. It did not stop the next two, because a
comment in one file is invisible at a call site in another. **A
warning is not a guard.**

So `seededUnit` now throws a `TypeError` naming `seededDraw` when
handed anything but a finite number, and the mistake is a crash at the
call site instead of a constant somewhere downstream. The whole suite
passed unchanged, which is the evidence that nothing legitimately
relied on the coercion.

Two smaller things worth keeping from the same pass. `server/seeded.js`
— the substrate under §88's replay guarantee, imported by seven modules
— **had no test file at all**, which is why none of this was ever
asserted. And the test that would have caught it is not a range check:
a constant passes "is it in [0,1)" every time. The assertion has to be
on the DISTRIBUTION — 1,000 draws, more than 990 distinct, mean between
0.45 and 0.55, all ten deciles occupied — which is the twenty-third
rule's lesson in a new place: **assert the property that was claimed,
not the one that is easy to check.**

**A twenty-seventh, and it is the twenty-first rule's own sequel: the
join it made for landmarks was not the whole join.**
`world-layer/imports/censusImport.js`, `blsImport.js`, and
`hifldImport.js` had been sitting next to `unescoImport.js` the whole
time, turning real Census ACS, BLS OES, and HIFLD Open data into
exactly the shapes three of this engine's own invented bands stand in
for — age structure and adult attainment (`worldgen.js`'s population
loop), occupation weighting (`occupations.drawOccupation`'s `1/tier`
pyramid) and wages (`worldgen.js`'s flat `random.range(8, 90, ...)`
hire), and per-type infrastructure capacity
(`DESIGN_CAPACITY_PER_1K * cityPopulation / 1000`). Nobody had asked
whether `landmarkPacks.js`'s join was the only one these three
importers were waiting for.

`server/populationPacks.js`, `labourPacks.js`, and
`infrastructurePacks.js` are the same join, three more times, same
shape as `landmarkPacks.js` throughout: a pack is data, never a
`require('../world-layer')`; a bad pack is refused outright, never
half-applied; a world with none of the three still generates exactly
as it always did (every new call site is a `realValue ?? inventedBand`
fallback, verified by running the full suite before and after with no
behavior change on the no-pack path). The one new wrinkle: a tract or
a metro has no NAME an auto-generated community can be matched to the
way a landmark's own `area` field matches it to a neighbourhood, so
packs are assigned by POSITION (city index * communitiesPerCity +
community index) — standing rule 8 (§88) applied to data this engine
did not generate, not just data it did.

See `world-layer/README.md`'s own corrected header for what this
closes on that side.

**A twenty-eighth, and it is the twenty-seventh rule's own sequel:
three more real sources were sitting beside the three that closed it,
asked for in the same breath as "corporations, businesses... disease...
weather" and never checked separately.**
`world-layer/imports/overtureImport.js` (real named businesses, mapped
onto this engine's ten retail types), `cdcImport.js` (real CDC PLACES
chronic-disease prevalence), and `noaaImport.js` (real NOAA climate
normals, classified into the published Köppen-Geiger vocabulary) had
each already been built and tested in isolation, same as the census/
BLS/HIFLD trio was before the twenty-seventh rule closed that join.

`server/businessPacks.js`, a `healthBaseline` extension to
`populationPacks.js`, and `server/climatePacks.js` are the same three
joins, same shape throughout — a pack is data, never a
`require('../world-layer')`; a bad pack is refused outright, never
half-applied; a world with none of the three still generates exactly
as it always did. Three real wrinkles, not one:

- **Retail is matched BY NAME, not position — the landmark rule, not
  the tract rule.** A real Overture business has an `area`, the same
  field a landmark pack's `byArea` groups on, so `worldgen.js`'s
  existing shop-placement loop (draw-without-replacement from
  `landmarks.RETAIL_CATEGORIES`, per area) now checks a real business
  queue for that area first and falls through to the random draw only
  once it is empty. A real business's significance still comes from
  its category's own band — Overture knows a business exists, not what
  it is worth remembering, and inventing a score would be exactly the
  mistake `landmarkPacks.js`'s own `significanceFor` was written to
  avoid on the hero side.
- **A multiplicative baseline needs a starting point other mechanisms
  can still move.** `mortality.diseasePressure` already multiplies in
  each active condition's `mortalityMultiplier` against an implicit
  starting pressure of 1; a real CDC baseline (itself already centred
  on 1, per `toHealthPressure`) replaces that implicit 1 rather than
  replacing the function. `city.healthBaseline` is the mean of its
  covered communities' real tract baselines, set once at generation —
  **known, stated limitation: in-memory only**, no column in
  `VACANCY_POSTGRESQL_SCHEMA.sql`, so a world rebuilt from Postgres
  loses the enrichment and falls back to the unmeasured default, same
  as a world with no pack at all. Not a silent loss: this is the
  declaration, same posture as a statistic this engine declares it
  cannot compute.
- **One climate per region, because this engine generates one region
  per world — and scoped to the one column confirmed to be read by
  nothing.** `migration.js#generateRegion`'s `climateKey` parameter and
  `barter.js`'s "`regions.climate_key` is written by nothing" were both
  already on file, waiting for exactly this caller. Deliberately NOT
  wired into `environment.climateForLatitude`'s own per-city value,
  which already feeds live weather mechanics with an incompatible,
  invented vocabulary — Köppen letters are a different classification,
  and overriding a live reader's enum with a different one is the
  mistake worth avoiding here.

Found and fixed in the same pass: `world-layer/exportRegionStats.js`'s
own `exportPopulationPack` gated a tract's inclusion on
`data.source === 'us-census-acs'` alone, which would have silently
dropped a location's real CDC health baseline on any tract CDC covered
but ACS did not — `importPlacesTract` nests its own data under
`healthPrevalence` without necessarily being the import that set a
location's top-level `populationData.source`. The fix checks for
either real source, not one specific string — the sixth rule's shape,
a field read that assumes a vocabulary narrower than the one the
writer actually uses.

**A twenty-ninth, and it is the first of these that is not a bug. Two
more real sources closed the same way as the twenty-seventh and
twenty-eighth rules' six — and one of them is not like the rest, and
says so rather than pretending otherwise.**

`world-layer/imports/femaImport.js` (real FEMA National Risk Index
hazard ratings) and `imports/religionImport.js` (real U.S. Religion
Census shares) had been sitting fully built and tested, same posture
as every other importer, when a direct question ("what else could we
add for consistency?") surfaced them.

**FEMA risk closes the same way everything else has: `server/
riskPacks.js` is `landmarkPacks.js`'s shape again, assigned by city
position (§88).** `environment.js`'s own header already named the gap
— "a climate profile is not a hazard profile... two temperate river
towns, one on a floodplain and one on a bluff, get the same storms" —
and a real county's weight now boosts `environment.drawWeather`'s own
climate-weighted draw, **narrowing WITHIN what the climate already
allows, never outside it**: `CLIMATES.arid.storm` stays 0 however a
real county's flood rating reads, because a desert does not get
coastal flooding. `city.hazardRisk` is in-memory only, same known
limitation as `city.healthBaseline`.

**Religion Census is not the same shape, and the difference was
caught before it shipped rather than after.** Every pack before this
one replaces an invented NUMBER with a real one. `worldgen.js`'s
religion vocabulary (`'Tidewater', 'Ridge', 'None'`) is invented for a
different, stated reason — the same file renames its ethnicities too,
"because borrowing real ethnonyms would attach real-world associations
to a simulation that models none of them." The U.S. Religion Census
uses real tradition names (Protestant, Catholic, Muslim, Jewish, and
so on), and this engine's NPCs are also subject to its own crime,
death and disease mechanics — wiring real religious identity onto a
procedurally generated crime record is a different kind of call than a
real wage band or a real climate key.

This was raised directly rather than decided silently either way, and
the explicit answer was to wire it in — against the recommendation
given when it was raised. `server/religionPacks.js` exists and is
wired into `worldgen.js` exactly that way, with the tension recorded in
its own header rather than smoothed over, and the §9 firewall carried
through unchanged: this reader draws one NPC's value from real local
shares the same way `attainmentFor` already does for education, and
nothing in this engine's generators reads `religion` to gate morality,
criminality, intelligence or worth. A world built with no religion
pack keeps the invented vocabulary, exactly as before — the judgement
about whether to supply one belongs to whoever builds that world.

The general shape, for whichever of this project's remaining unwired
sources comes up next: most of them are the twenty-seventh rule's kind
— a real number standing in for an invented one, wire it the same way
every time. A few, where the real vocabulary carries a real-world
identity onto simulated people, are not, and the difference is worth
surfacing before writing the reader, not after.

**A thirtieth, and it is the twenty-seventh rule's third case: not
every real source needs a new join at all.** A full pass over
`world-layer/sources.js`'s remaining entries found four shapes, not
one:

- **`cmsImport.js` and `ncesImport.js` are REFRESH sources for a join
  that already existed**, not new ones. Both write a real capacity
  onto the exact `buildingData.infrastructureType`/`.capacity` fields
  HIFLD already fills — CMS a fresher, legally-required hospital bed
  count (`preferByDate` decides the winner at import time, not by
  which source is declared authoritative), NCES a real pupil count
  for `schools`. `world-layer/exportRegionStats.js`'s
  `exportInfrastructurePack` gated on `source === 'hifld-open'`
  alone, which would have silently dropped every CMS-refreshed or
  NCES-sourced facility — the twenty-eighth rule's
  `exportPopulationPack` bug, in a third place. Fixed the same way:
  check for any of the real sources, not one string.
- **`gnisImport.js` and `overtureImport.js`'s
  `importOvertureDivisions()` needed no new code anywhere.** GNIS
  writes real natural features (caves, summits — the two Key
  categories nothing else in the registry names) onto `landmarkData`
  with a category already in `exportRegion.js`'s `KEY_CATEGORIES`, so
  the existing exporter already reads them with zero changes; its own
  `places` output and Overture Divisions' `byLevel.community` are
  both already the exact shape `landmarkPacks.js`'s `areas` field
  wants. `world-layer/test/exportRegion.test.js` now asserts this
  rather than leaving it as a claim nobody checked.
- **`usgsImport.js` (elevation/terrain) is a real, tested transform
  with no VACON-C consumer to join it to**, and that is a declared
  choice rather than an oversight: nothing in this engine currently
  decides anything from a terrain fact, and wiring real data into a
  field nothing reads is the eleventh rule read backwards — a real
  import nothing reads is indistinguishable from not importing it.
  `statistics.terrain_and_water`'s own entry already named this
  precisely ("two importers and a pack reader away") before this
  pass; re-read rather than re-guessed, and still correctly
  unavailable — closing it needs a design decision about what
  terrain should DO, not a reader.
- **`overtureImport.js`'s `importOvertureBuildings()` (real footprint/
  height/floor data) is real and matches no existing per-city or
  per-community join** — every other pack here is assigned one real
  row per city or community; a building pack would need one real row
  per ordinary generated HOME, a materially larger structural change
  left for its own round rather than folded into this one.
  `wikidataImport.js`/`wikimediaCommons` overlap UNESCO/NRHP/GNIS with
  little marginal value (and Commons is images this engine has no
  renderer for); `naturalEarthImport.js`/`openweatherImport.js` sit at
  a grain this engine's city/community model does not currently ask
  for.

**A thirty-first, from a direct question about mental health,
addiction, childbirth and crime data — and it is two findings and a
correction to my own prior framing, in that order.**

**First, a clean extension of an existing join.** CDC PLACES publishes
real tract-level DEPRESSION and BINGE (binge drinking) prevalence —
the only two measures it publishes at this grain for mental health and
alcohol use — and `cdcImport.js` now maps both, same `behaviour` kind
and weight as `CSMOKING`/`OBESITY` already have. No specific drug is
estimated at this grain by CDC at all.

**Second, a real curve closed the twenty-seventh rule's way.**
`births.js#fertilityForAge` and `BASE_ANNUAL_BIRTH_RATE` are both
flagged interpretive — "no document gives a fertility curve" — and
real CDC/NCHS Natality data is exactly that curve, measured: live
births per 1,000 women, per county, per standard five-year age band.
`natalityPacks.js` resolves a real county onto `community.
fertilityRates` at generation (the same in-memory-only posture as
`healthBaseline`/`hazardRisk`, for the same reason — no schema
column), and `births.js#runBirths` reads it fresh every tick, since a
bearer's age moves and a tract's age bands do not need to be re-read
that way. `statistics.js`'s `teenage_birth_rate` was already a real,
computed statistic over whatever `births.js` generated; this is the
generator becoming real underneath it.

Drug-overdose mortality is real too, and folds into a mechanism that
already exists rather than adding one: this engine has no drug or
substance mechanic of any kind — `crime.js`'s own `CATEGORIES.drug`
entry says "no substance, contraband or trade in one exists... a drug
offence has no object," and `mortality.DEATH_CAUSES` has no overdose
entry. A real county overdose-death rate is still the same KIND of
fact `cdcImport.js`'s chronic-disease baseline already is — excess
mortality a place genuinely carries — so `populationPacks.
overdoseBaselineFor` is a SECOND real input to `mortality.
diseasePressure`, compounding with the CDC PLACES baseline rather than
replacing it or introducing a category this engine does not have.

**Third, and this one reverses something I had proposed one turn
earlier: `fbiImport.js` stays unwired, because the premise for wiring
it was wrong.** Its own header describes `crime.DANGER_REFERENCE_PER_
1K` as currently 40 and broken — "crime: 100" in most areas — and
argues real FBI rates are the safe fix because this only anchors a
DISPLAYED scale, never the escalation floor the seventeenth rule
protects. Reading `crime.js` directly found the constant is 280, not
40, already corrected through an INTERNALLY-measured method: "280 is
the 95th percentile of the SHRUNK distribution... Measured, not
chosen." That is the seventeenth rule's own preferred answer for
exactly this kind of constant — the right reference was inside the
model, and somebody already found it. Wiring real FBI data in now
would not fix a bug; it would silently replace a correct, internally-
measured constant with an external one, on a premise (`= 40`) that
was itself stale. **A proposal approved before the premise was
checked is not a decision to execute anyway once the premise turns
out to be wrong** — the twenty-fifth rule's shape, pointed at my own
reasoning instead of at a measurement.

**A thirty-second, from the "is there a more accurate gang/criminal-
organization picture" question, and it closes three more real joins
while declining a fourth that was never real to begin with.**

**First, the twenty-seventh rule's gap, found a second time.**
`world-layer/imports/censusImport.js` had been writing
`medianHouseholdIncome`, `incomeQuantiles` and `giniIndex` onto
`economicData` since round 1, with zero VACON-C consumer — the exact
shape of the twenty-seventh rule's `censusImport`/`blsImport`/
`hifldImport` trio, sitting unread a second time in the same file.
`server/incomePacks.js` is the join: a real median income and Gini
RE-CENTRE and RE-SPREAD `worldgen.js`'s invented `[4000, 60000]`
home-value range (`valueRangeFor`) rather than replacing it outright,
because this engine has no other anchor for what a home should be
worth absent a real figure — the same posture `riskPacks.js` takes
narrowing a climate's storm odds rather than replacing them outright.

**Second, a real structural inverse for a margin that could only ever
go one way.** `worldgen.js`'s `homesPerResident` is a flat 1.15,
always above 1 — structurally incapable of expressing a housing
deficit. HUD's Point-in-Time count is a real per-capita homelessness
rate, and `realHomesPerResident = 1 - realHomelessnessRate` is the
opposite condition the invented margin can never produce on its own.
`server/populationPacks.js#homelessnessRateFor` reads it (bounded
`[0, 0.05]`, a conservative sanity ceiling — HUD's own PIT counts run
far below that even in the highest-rate CoCs) and `worldgen.js`'s
`homeCount` computation uses it in place of the invented margin only
when a real rate is present.

**Third, the gang-database question asked three times this round, and
answered for real rather than invented.** FBI NGIC's "National Gang
Report" is qualitative/PDF, not structured; GangNET and CalGang are
both restricted, non-public law-enforcement systems (CalGang
additionally carries documented, court-flagged accuracy problems).
OJJDP's National Youth Gang Survey is the one real, public, structured
option — and it is also not current: `LAST_SURVEY_YEAR = 2012` is
enforced in both `world-layer/imports/nygsImport.js` (the importer
throws on a later year) and `server/gangPacks.js` (the pack reader
refuses one), and a `staleness` string is carried on every row rather
than left in a comment where the fourteenth rule's own "a warning is
not a guard" would apply. `gangPacks.js` replaces `worldgen.js`'s
invented `factionsPerCity`/`gangMembershipRate` with a real jurisdiction's
gang count (including a real zero — `gangCountFor` returns it, not
null) and membership rate, assigned by city position (§88).

**Fourth, and this is the twenty-ninth rule's distinction applied
again rather than relearned: a request for Antifa/political-
organization "terrorist" data was declined outright, not deferred.**
Antifa carries no formal U.S. terrorist designation — there is no real
data of the kind asked for to wire in, and inventing a designation
that does not exist is a different and worse mistake than any of the
ones this file catalogues, because the other thirty-one are all about
a real fact sitting unread. There was no fact here. Separately, a
request to derive "an accurate assessment" from scraped Reddit content
was also declined on its own terms — not an access problem
(`world-layer/sources.js` already distinguishes `access: blocked` from
`access: none`), but a sampling-bias problem: a self-selected posting
population is not a representative one at any access level, so the
word "accurate" in the request was the premise that needed correcting,
not the data source.

**Disability/veteran status (Census ACS shares, also real and also
approved) and real race/ethnicity + marital-status data (approved,
reversing the deliberately-fictional-ethnicity rule the twenty-ninth
rule's religion section already named) are deliberately NOT part of
this round** — both need a new per-NPC field rather than reusing an
existing mechanism's invented band, the same complexity class as
`religionPacks.js` was, and are left for their own round rather than
folded in here.

**Roads/Overture Transportation was raised again this round and
excluded again, on the same policy grounds the thirtieth rule already
recorded — restated here because it was proposed a second time before
being checked a second time.**
`world-layer/imports/overtureTransportationImport.js`'s own header
opens with "VACON-C DEFERS TRANSPORTATION BY POLICY. READ THIS FIRST,"
and every row it produces carries a `DEFERRED_BY` field. That is an
explicit, binding project policy, not a design-philosophy tension like
religion or ethnicity where the user's own sign-off can reasonably
override it — the distinction the twenty-first rule's "two disagreeing
answers" shape does not capture, because here there is only one
answer and it says not yet.

**A thirty-third, and it is the thirty-second rule's own fourth case —
real, clean, and deliberately a report rather than a mechanism.**

Asked directly whether every locality's "political status — red,
blue, Democrat, Republican" could be added, the answer is yes and it
is real: MIT Election Lab publishes county-level presidential returns
(CC0), and `server/politicalPacks.js` reads a real two-party
Democratic vote share onto `city.politicalLean`, assigned by city
position (§88), same as every other pack here.

**This one earns a header of its own because it has no invented
constant to replace.** Every pack before it either replaces a flagged
invented band (`incomePacks.js`) or narrows an existing one
(`riskPacks.js`). VACON-C's elections (`politics.js`) are a procedural
mechanism — candidates, votes cast by generated citizens — with no
real-world left/right baseline anywhere in it. So the twenty-seventh
rule's shape ("a real number standing in for an invented one") does
not apply, and reaching for the NEXT thing that shape suggests — read
the real share, then have it bias something, a crime rate or a
policing intensity or a law-strictness term — would not be closing a
gap. It would be fabricating a causal political claim this project has
no research behind and no business asserting, which is a different
and worse mistake than any of this file's other thirty-two entries,
because every one of those is a real fact sitting unread and this
would be a real fact put to a use nothing licenses.

So `political_lean` is a new `statistics.js` entry, reported, null for
a world with no political pack, and read by nothing else in the
engine. That is the correct scope, not an unfinished wiring — see
`politicalPacks.js`'s own header for the point stated in full, so a
future pass checks this reasoning before adding a behavioral hook, not
after.

The same question also asked for (1) crime statistics by age, broken
out for literally every town, and (2) an official LA/Chicago
gang-territory map. Both needed a correction rather than a build.
**(1) is real in part and impossible as stated**: FBI NIBRS carries
real offender-age data where an agency reports it, but participation
has real gaps, and no dataset gives real per-capita crime for every
town — some report inconsistently, some not at all. **(2) does not
exist**, and for Chicago specifically that is policy, not an
oversight: CPD has stated publicly it does not release gang-boundary
data because of how it could be used for retaliation. A 2019 WBEZ/
Sun-Times FOIA'd one internal CPD dataset and reported it as already
outdated by CPD's own account — a single investigative project's
one-time release, not a live structured source, and treating it as
current coverage would repeat the NYGS staleness problem with none of
the labelling. What IS real for those two cities: `data.lacity.org`
and `data.cityofchicago.org` both publish real, geocoded, incident-
level crime data at neighborhood/beat grain — genuinely strong, but a
two-city exception to "one source, every region" that every other pack
in this registry follows, and not yet built pending that scope call.

Two further real sources from the same conversation, both approved and
both NOT yet built, for the complexity reasons stated when raised:
Census ACS ancestry/national-origin tables (B04006/B05006) for real
community character (Somali/Minneapolis, Bosnian/St. Louis-style), and
Census ACS nativity/year-of-entry/citizenship-status shares as the
honest substitute for "ICE records and immigration status" — individual
enforcement records are not public and a per-NPC immigration-status
field would violate this file's own §9 firewall, so the real
substitute is place-level, same as everything else in this registry.
Both need a new per-NPC field, the same complexity class already
deferred once for disability/veteran status and real ethnicity.

**A thirty-fourth, closing the LA/Chicago crime-hotspot half of the
thirty-third rule's own correction.** What IS real for those two
cities — LAPD and Chicago PD's own geocoded, incident-level open-data
portals — is now wired, and it is the one source in this registry
that is a two-city exception rather than a national one, named as
such rather than generalized: `imports/cityCrimeImport.js` and
`server/crimeHotspotPacks.js` cover Los Angeles and Chicago only, and
every other generated city gets no pack and is unaffected.

**Self-normalizing, because there is no external "ordinary crime
rate" worth inventing.** Every other real multiplier in this registry
(`healthBaseline`, `overdoseBaseline`) centres on an external
reference the source itself implies (CDC's own national baseline is
implicitly 1). A property-crime rate has no equivalent universally
agreed "ordinary" figure, so `crimeHotspotPacks.weightFor` centres
each area against the MEAN of its own pack's areas — the seventeenth
standing rule's "the right reference is usually inside the model,"
applied to a real import rather than an internal constant.

**Deliberately scoped to the one crime mechanism that was already
flagged as chosen rather than measured.** `crime.js#runDeprivationCrime`
draws property/theft risk from `BASE_DEPRIVATION_RISK` (0.0006), flat
and already labelled interpretive. The real weight multiplies that
constant only. It does NOT touch `keys.resolveAggression` — that
mechanism's floor and rate cost four measured, written-down attempts
(the seventeenth rule's own case study) to calibrate against this
engine's internal distributions, and grafting an external real-world
weight onto it without equivalent measurement would risk re-breaking
exactly the balance those four attempts fixed. A test
(`crime-hotspot-packs.test.js`) checks the wiring directly — that
`crimeHotspotWeight` is read in `crime.js` and that `resolveAggression`
is not defined there — rather than trying to prove a negative through
a seeded draw.

**A thirty-fifth, closing the ancestry/national-origin half of the
thirty-third rule's correction — the reversal explicitly approved,
built the same way `religionPacks.js` was.**

`world-layer/imports/ancestryImport.js` and `server/ancestryPacks.js`
replace `worldgen.js`'s invented ethnicity vocabulary
(`'Riverborn', 'Highland', 'Coastwise', 'Outlander'`) with real Census
ACS ancestry/national-origin groups (Table B04006), the same shape
`religionPacks.js` already took for `npcs.religion` — a real
vocabulary standing in for an invented one, wired on explicit
instruction after the tension (borrowing real ethnonyms attaches
real-world associations to a simulation that models none of them) was
raised and the call made anyway.

**Somali and Bosnian are kept as their own groups, not folded into a
region.** B04006 enumerates roughly ninety specific ancestry codes;
this importer generalises most of them into major groups the way
`religionImport.js` generalises denominations into traditions, but the
two groups the request named directly — "Somali community in
Minnesota," "Bosnian community in St. Louis" — stay their own entries
rather than being absorbed into `subsaharan-african` or a generic
European bucket. Collapsing the two specific examples the request gave
into a regional average would have defeated the entire point of
building this.

**The §9 firewall is easier to hold here than it was for religion, and
the reason is the existing guard rather than a new one.**
`test/ethnicity.test.js` already asserted, before this round, that
NOTHING in this engine reads `npc.ethnicity` to decide an outcome, and
that exactly one module (`demographics.js`) measures it. Adding
`ancestryPacks.js` as a second permitted reader — it supplies the
VALUE the field is set to, the same relationship `religionPacks.js`
has to `npcs.religion` — required updating that test's own allowlist,
and nothing else. The firewall test is the proof: it would have failed
loudly had this reader tried to make a DECISION with the field instead
of just filling it, and it did fail once, for the right reason, before
the allowlist was updated — see the test's own comment on why
`ancestryPacks.js` belongs there now.

**A thirty-sixth, from being asked directly to use academic papers for
gang information where no structured database exists — and it found
a real, independent SECOND measurement rather than new jurisdiction
data.**

Pyrooz & Sweeten (2015, *Journal of Adolescent Health*) is a national
self-report estimate of youth gang membership from the NLSY97 cohort
(youths born 1980-84, nine survey waves), combined with 2010 Census
population figures: 2.0% overall prevalence ages 5-17, peaking at 14
(5.0%), implying roughly 1,059,000 youth gang members nationally in
2010 — more than three times the ~300,000 contemporary
law-enforcement-based estimate, which the authors attribute to police
records favouring older, more criminally-involved youth.

**This could not be wired in as a pack, and the reason is worth
naming rather than working around.** It has no geography at all — a
single national number, the opposite grain from NYGS's per-
jurisdiction counts — so there is nothing for `jurisdictionFor` to
assign by position; §88 has nothing to seed on here. Blending it into
a real jurisdiction's NYGS rate would also average two different
grains measuring different-aged populations, which is a worse
mistake than leaving them separate.

So `gangPacks.SELF_REPORT_REFERENCE` carries the finding as flagged
data, and `describeUndercountCaveat` reports it ALONGSIDE a real
jurisdiction's NYGS rate, never blended into it — the caveat that
every real NYGS-derived rate this module reads is likely a floor,
attached to the number rather than left in a comment where the
fourteenth rule's "a warning is not a guard" would apply again.

Also checked at the same time, with a real, concrete, negative
result: RAND's actual LA County Sheriff's Department research is
about DEPUTY gangs/cliques inside the department (a real, separate,
well-documented scandal — "Vikings," "Banditos," and so on), not
inmate or street gangs, and even that report says membership counts
are unknown. The last LA County gang-membership snapshots found were
one-time historical figures (a 2000 DOJ count and a 2007 City of LA
estimate) — old, uncorroborated by anything current, and not wired in
for the same staleness reason NYGS itself is already flagged for.

**Jail/prison gang (STG) classification data — checked directly,
also a real no, and a worse one than CalGang.** CDCR abandoned its
validation-based indefinite SHU isolation approach in 2012 after
*Ashker v. Brown* successfully challenged it as a due-process
violation; the only public figure is a single 2012 press snapshot
(~3,100 STG members/associates, ~20% formally validated), not a
dataset. LA County's own Office of Inspector General found the
Sheriff's Department has a "confusing collection of databases and
processes" for jail statistics and recommended NOT releasing numbers
until their accuracy could be confirmed. This is the CalGang pattern
one level deeper into the system — individual custody-classification
data, restricted for the same safety reason, with an oversight body
actively flagging it as unreliable rather than merely non-public.
Nothing wired in; nothing fabricated.

**A thirty-seventh, closing the DHS/CBP migration-pathway statistic
offered and approved, and the first real source in this registry with
no geography of its own.**

Asked for "how people are crossing the border" reframed correctly as a
statistics question rather than an operational one: DHS's Yearbook of
Immigration Statistics (real annual LPR admissions by country and
category) and CBP's own Enforcement Statistics (real encounter counts
by sector and nationality) are the real, citable answer. Neither
publishes a single "predominant pathway" per ancestry group — that is
one step of generalisation this project took itself, the same shape
`religionImport.TRADITION_MAP` already takes, anchored to specific,
checked, real facts rather than assumed: Somali and Bosnian read as
`refugee-asylee` (documented federal refugee resettlement, the same
two examples that approved the ancestry work itself); Haiti as
`humanitarian-parole` (TPS since the 2010 earthquake, named in the
2022-23 CHNV parole process); El Salvador's TPS population is the
largest of any country, dating to 2001; Mexico and the Northern
Triangle (newly added to `ancestryPacks.GROUPS` for exactly this) as
`mixed`, the nationalities CBP's own statistics name most often
alongside substantial long-standing family-sponsored admissions;
Asian-Indian as `employment-based`, one of the most consistently
documented H-1B/EB patterns on file; most legacy European ancestries
as `legacy-not-applicable`, because ACS ancestry counts everyone who
REPORTS an ancestry, the overwhelming majority of whom are many
generations removed from any migration event — a pathway classification
would misdescribe most of the people in those groups.

**`migrationPathwayPacks.js` has no `validatePack`/`assertPack`/
`packFor`/position assignment, and that absence is the point, not an
omission.** Every other pack in this registry reads per-LOCATION data
assigned by §88 position. This source has no location at all — DHS/CBP
publish by country and year, not by U.S. tract or county, so there is
nothing to assign a position to. It is a static, cited reference table
keyed on `ancestryPacks.GROUPS`, checked against that list at load
time (a group here that is not a real `ancestryPacks.GROUPS` entry
throws immediately, the same drift-prevention `religionPacks.js`'s and
`gangPacks.js`'s cross-checked vocabularies already hold elsewhere).

**Reported through `demographics.compositionOf`'s ethnicity block
(`dominantPathway`), not through `statistics.js`.** Every unit in that
catalogue is numeric; a pathway classification is categorical, and
forcing it into a share or an index would misrepresent what it is.
`compositionOf` already carries nested, non-scalar fields this way
(`education.meanLevel` alongside its diversity and dominant share), so
this follows that precedent rather than inventing a new unit type.
`npc.ethnicity` itself is still read by nothing that decides an
outcome — `migrationPathwayPacks.js` never touches the field directly,
it only maps a group NAME to a classification, and the one place that
calls it (`demographics.js`) was already the sole permitted reader.

**A thirty-eighth, from being asked to go a step deeper on tribes,
sects and political subcultures — three real, two declined, and one
unrelated defect found along the way.**

**African ethnic/tribal composition** is real as a fact about the
COUNTRY and not real as a fact about the American population this
engine models — Census ACS ancestry data (B04006) tracks country of
origin, never sub-national tribe, so there is no U.S. per-tract
source to name Hausa-Fulani/Yoruba/Igbo shares within Nigerian-
American ancestry specifically. `nigerian`/`ethiopian`/`ghanaian`/
`kenyan` were split out of `subsaharan-african` into their own
`ancestryPacks.GROUPS` entries, and `africanEthnicGroupPacks.js`
reports each country's own documented composition (CIA World
Factbook-style figures) — a fact about the country, reported through
`demographics.compositionOf` exactly like `dominantPathway`, never a
claim about any one generated person's tribal affiliation.

**Sunni/Shia is real, and checked directly rather than assumed to
exist.** The U.S. Religion Census reports Muslims as one undifferentiated
category at the county level in every edition (2000, 2010, 2020) —
there is no county-level sect split anywhere in that source. Pew
Research's own national surveys of American Muslims DO ask this
directly, but only nationally, and the published shares move
noticeably between survey waves (2007: ~50% Sunni/16% Shia; 2011: 65%
Sunni/11% Shia) — `islamicSectPacks.js` uses the 2007 wave's actual
published numbers rather than averaging the waves into an invented
blend neither survey published. `npc.islamicSect` is a new per-NPC
field, drawn only when a real religion pack resolves `religion` to
`'muslim'`, and holds the exact §9 firewall `npc.ethnicity` already
holds — enforced by `test/islamic-sect-packs.test.js`'s own copy of
`test/ethnicity.test.js`'s forbidden-file scan, not left to a comment.

**U.S. political ideological factions ("neocon" and similar labels)
were declined, not researched and then declined — there is nothing
to research.** Party registration and county vote share are real and
already wired (`politicalPacks.js`). A finer ideological label like
"neocon" has no operational definition any survey counts against —
unlike Sunni/Shia, which Pew asks directly, no comparable national
survey asks Americans to self-identify into factional labels like
this one, and the term itself is used inconsistently even in its own
usual context. The real analogue, if this is wanted later, is Pew's
own published political typology (named, survey-derived ideological
clusters, re-run periodically) — a different and considerably more
defensible category than inventing one.

**Israeli domestic politics and the secular/religious Israeli divide
were declined outright, on scope grounds rather than a data gap.**
Every real source in this registry — Census, HUD, FBI/NYGS, DHS/CBP,
Pew — is about the United States, because this engine generates one
U.S. region per world; it has no concept of a non-U.S. location to
attach foreign domestic politics to in the first place. Beyond the
scope mismatch, modelling a live, actively contested foreign
political and religious fault line onto generated people who are also
subject to this engine's own crime/death/disease mechanics is a
sharper version of the tension `religionPacks.js`'s own header already
raised once about U.S. religion, and unlike Somali/Bosnian refugee
resettlement (a settled historical fact), there is no settled,
uncontested version of this one to report.

**A real, unrelated defect found while checking how `ethnicity`
persists, not fixed here.** `migrate.js`'s `INSERT INTO npcs` names
`name` and `ethnicity` columns; neither exists on `npcs` in
`VACANCY_POSTGRESQL_SCHEMA.sql`, and `name` does not exist on
`entities` either. Against a real Postgres instance this would throw
on every single NPC, which is likely why it has never been caught —
Postgres has been unreachable from this environment for the life of
this project, the same condition `restore.js`'s own header already
names for a different defect.

**Correction, checked directly rather than trusted from this entry's
own words (13 Nov 2026): this claim is stale and the real defect it
describes does not exist.** Both columns are real, confirmed directly
by reading the file rather than assumed from this note:
`server/schema-extensions.sql` (NOT the locked base schema,
`VACANCY_POSTGRESQL_SCHEMA.sql`, which this entry correctly says has
neither) adds `ALTER TABLE npcs ADD COLUMN IF NOT EXISTS name TEXT;`
and, separately, `ALTER TABLE npcs ADD COLUMN IF NOT EXISTS ethnicity
TEXT;` — both already real when this correction was written, not
added by it. `test/migrate.test.js`'s own structural assertion ("every
column `schema-extensions.sql` adds is written by the migration")
and `test/restore.test.js`'s real round-trip check both already pass.
The error here was mine, not the code's: checking only
`VACANCY_POSTGRESQL_SCHEMA.sql` at the repo root and missing
`server/schema-extensions.sql` in the subdirectory entirely — the
exact "citation is not presence" lesson this file opened with, aimed
at my own re-reading of an old entry instead of at the code. Left in
place rather than deleted, per this file's own rule that a correction
is appended, never a silent rewrite. Flagged rather than fixed: `islamicSect`
was deliberately NOT added to this same broken INSERT, so it doesn't
compound this, and it stays in-memory-only, the same documented
posture `npc.ethnicity` already has.

**A thirty-ninth, and it is the decision this project's entire real-
data discipline has been implicitly deferring: whether to expand
beyond the United States at all.**

Every real source wired before this point — Census, HUD, FBI/NYGS,
DHS/CBP, Pew, CDC, NOAA, FEMA — is U.S. federal or U.S.-focused
academic data, because this engine generates exactly one region per
world (`migration.generateRegion`, called once in `worldgen.js`) and
nothing in it has ever had a concept of a non-U.S. location. Asked
directly whether to expand to other countries — militaries, first/
second/third-world realism, war-level chaos, realistic landscape —
the choice was made explicitly to expand, not assumed.

**`countryPacks.js` is the first real step, not the whole thing, and
says so.** It carries a real, cited income level (World Bank's own
current classification — the real, standard replacement for the
retired Cold War "first/second/third world" framing, which measured
political alignment, not poverty), conflict level (UCDP's own
distinction between nationwide state-based war, localized conflict,
high non-state/cartel-style violence, and none), and government type,
for 35 named countries keyed on `ancestryPacks.GROUPS` — not all
190-odd countries on Earth, and not claimed to be. Attached to a
region via an optional `countryKey` on `migration.generateRegion`,
in-memory only (no `country_key` column), reported and nothing more.

**Deliberately NOT wired into `authority.js`'s regime system or
`environment.js`'s weather, for the exact reason `crimeHotspotPacks.js`
stayed out of the violent-crime mechanism.** Both were calibrated
through measured, written-down work (the seventeenth and twenty-
eighth standing rules); a real conflict-level multiplier dropped in
without equivalent measurement risks re-breaking exactly the balance
that work fixed. That wiring is a real, separate, future round with
its own calibration pass — this round is the real reference data
existing first, same order every other extension here has followed.

**Two things asked for in the same breath were declined outright,
not deferred — see the thirty-eighth rule's shape repeated here.**
Occupation tied to ethnicity (a "Mexican police officer," a "black
influencer" as their own categories) stays declined: occupation is
drawn independent of ethnicity by design, and §9 forbids a demographic
determining a person's role. Modelling which real ethnic groups or
countries are "in conflict" or do not "coincide" with each other as a
mechanic feeding this engine's own violence generator stays declined
too — a sharper version of the tension already named for Israeli
politics, now at the level of entire peoples rather than one country's
politics, and there is no settled, uncontested version of that claim
to report the way Somali/Bosnian refugee resettlement is settled
history.

**What real occupation and "chaos bar" coverage already existed,
pointed to rather than rebuilt.** SOC major group 27 (Arts, Design,
Entertainment, Sports, and Media) is already wired in `labourPacks.js`
onto `athlete`/`reporter`/`curator` — entertainers and performers are
already real, BLS-sourced occupations, generalised the same way every
other SOC major group here is. `authority.js`'s governed/contested/
lawless regime, `crime.js`'s per-community danger score, and
`statecraft.js`'s stability bands are, between them, the "chaos bar"
already asked about — a war-torn place already reads as more chaotic
under the existing mechanics once real inputs (like `countryPacks.js`'s
conflict level, once calibrated in) feed them.

**A fortieth, and it is a correction to the thirty-eighth rule's own
mistake, plus the principled line that mistake obscured, plus one
more real source checked and wired.**

**The "secular vs. religious Israeli" ask was wrongly declined.**
What was actually asked for — real representation of secular and
religious Jewish identity — is not Israeli domestic politics at all.
It is the same real, Pew-surveyed American demographic split
`islamicSectPacks.js` already built for Muslim Americans, one
tradition over: Pew's "Jewish Americans in 2020" survey reports
Reform (37%), Conservative (17%), Orthodox (9%), other (4%) and "no
particular branch" (32%) — "no particular branch" being Pew's own
term for what gets called secular colloquially.
`jewishObservancePacks.js` builds this, same shape, same firewall.
The earlier answer folded two different questions together and
declined both; only one of them should have been declined.

**The line on inter-group conflict is narrower than "decline it," and
worth stating precisely rather than repeating the blanket version.**
Real representation of tribes and sects — Hausa-Fulani/Yoruba/Igbo in
Nigeria, Reform/Conservative/Orthodox among American Jews, Sunni/Shia
among American Muslims — is built, real, and reported, exactly like
every other demographic fact in this registry. What stays declined
is narrower and specific: making a real-world group pairing (which
tribes, which countries) an INPUT that shifts an individual NPC's
modelled probability of violence. That is the literal text of §9 —
"demographics... must never determine an NPC's morality,
criminality... or worth" — applied here exactly as it is already
applied, with a test, to `npc.ethnicity`, `npc.islamicSect` and
`npc.jewishObservance`. The two cases are not parallel: two NPCs
fighting because of their own relationship history (trust, rivalry,
strain) is the existing mechanism, blind to ethnicity for every NPC
regardless of group; wiring a group-pairing multiplier into that
same escalation would make ethnicity the reason, for the first time
in this registry, which is the one thing every other demographic
dimension here has been built specifically to avoid doing. Real,
documented historical fact ABOUT groups or places remains entirely
fair game to report — the line is reporting a fact versus using it to
decide an outcome, the same line this file draws everywhere else.

**`regionalTemperamentPacks.js` closes the "does a New Yorker have a
different temperament than someone in Iowa" question with a real,
peer-reviewed answer**: Rentfrow, Gosling & Potter's "Divided We
Stand" (JPSP, 2013) surveyed over half a million people and found the
contiguous U.S. clusters into three real psychological regions —
Friendly and Conventional (Great Plains/South), Relaxed and Creative
(the coasts), Temperamental and Uninhibited (the Northeast). Reported
on the region via an optional `temperamentKey`, exactly the same
posture `countryPacks.js` took and for the same reason: `Aggression`
and `Volatility` are real, existing trait names, and `Aggression`
specifically feeds `keys.resolveAggression` — the seventeenth
standing rule's four-attempt calibrated escalation system. Wiring a
real regional bias into that trait's draw without equivalent
calibration work is the third time this session has named that exact
risk (`crimeHotspotPacks.js`, `countryPacks.js`, now this), and it
stays a separate, future round each time for the same reason.

**Forty-first: "collect real data from around the world... do
military... oil data... specific political parties" extended
`countryPacks.js` with three more real, cited, confidence-flagged
fields rather than three new modules**, because these are facts about
the same 36 countries `countryPacks.js` already names, not a new
dimension needing its own vocabulary. `regimeType` (EIU Democracy
Index 2024, four published bands: full/flawed/hybrid/authoritarian)
is the deliberate, honest substitute for "specific political
parties" — a currently-ruling party goes stale at the next election
and could not be verified with confidence across three dozen
countries from here, while a country's scored democratic character
is durable and stable. `militaryExpenditurePctGDP` is confidence-
flagged per entry: only Russia (7.1% of GDP) and Ukraine (34%, the
highest in the world) are SIPRI's own published figures; every other
value present is a third-party estimate `confidence:
'secondary-estimate'`, never presented as equally solid. `oilProducer`
is `null` for the great majority of entries on purpose — Norway,
Russia, Nigeria, Mexico and the United States are real major
exporters with real 2024 EIA figures; forcing a number onto every
other country would misstate them, and China is explicitly `null`
despite large domestic production because it is the world's largest
net crude IMPORTER, not an exporter. Somalia's `regimeType` stays
`null` because no EIU score for it was found — not guessed from
its neighbours or its conflict level. All three fields are wired into
`migration.generateRegion` the same report-only way `incomeLevel`/
`conflictLevel`/`governmentType` already were, with the same
in-memory-only, no-schema-column posture, and the same deliberate
absence from any calibrated mechanic.

**Forty-second: three real builds answering "do all of them" — all
occupations including entertainers, and a direct challenge on why
Israel got skipped when the United States didn't.**

`occupations.js` gained three real occupations — `entertainer`
(singers, actors, movie stars, all at the one grain `athlete` already
covers every sport at), `influencer` (the "no institution, no
credential" shape `athlete`/`enforcer` already hold), and `politician`
(an elected officeholder, available to `government` but deliberately
NOT replacing `diplomat` as that organization type's `DEFINING_POST` —
diplomacy is a narrower, different real role). "Mexican police" needed
no new occupation: `enforcer`/`officer` already exist and are not
ethnicity-gated, so they already generate for any NPC regardless of
ancestry context.

**Israel was missing from `countryPacks.js` for a structural reason,
not a political one, and saying so plainly matters more than fixing
it quietly.** That table is keyed on `ancestryPacks.GROUPS`, and there
was no `israeli` group in that vocabulary — the earlier Jewish-
observance work (`jewishObservancePacks.js`) answered a RELIGION
question (Reform/Conservative/Orthodox), never a nationality/ancestry
one, so it never created this key, while `united-states` was always
an explicit hardcoded baseline outside the ancestry-group vocabulary
entirely. Checked directly before building: Census ACS table B04006
reports "Israeli" as its own named ancestry code (variable
B04006_050E), the same kind of real, already-existing source code
`nigerian`/`ethiopian`/`ghanaian`/`kenyan` were split out from before.
Israel's entry carries EIU Democracy Index 2024 (7.80, flawed
democracy, rank 31/167 — confirmed directly), SIPRI-adjacent military
expenditure (8.8% of GDP, 2024, world's second-highest after Ukraine,
flagged `secondary-estimate` like most of this table), and
`conflictLevel: 'active-armed-conflict'` — checked the same direct way
Russia/Ukraine's was: UCDP's 2025 report counts Gaza among its
state-based conflicts and ACLED separately rates it "Extreme"
severity, real and current, not a judgement call, though no single
citable UCDP conflict-ID was found and that gap is stated rather than
papered over. `oilProducer` stays `null` — Israel is a real natural
GAS producer/exporter (Leviathan field), a different resource than
this field tracks, not the same fact understated.

**`politicalTypologyPacks.js` is the real, durable substitute for
"different types of American politicians... neocons, Republicans,
different organizations"** that the thirty-eighth standing rule left
unbuilt. "Neocon" was never built because it has no survey behind it
— no polling organisation measures who is or is not one, unlike
Sunni/Shia or Reform/Conservative/Orthodox, which this registry
already reports from real surveys. Pew Research's own Political
Typology is the real, rigorous, nonpartisan answer: nine named groups
from 30 questions on social/political values, not party registration.
**Checked directly rather than assumed from memory**: a 2021 wave
(Faith and Flag Conservatives, Progressive Left, etc.) was what came
to mind first, but Pew published a fully revised NINTH edition on 10
June 2026 — "Beyond Red vs. Blue" — that supersedes it with nine
different named groups (Leftward Progressives 7%, Loyal Liberals 11%,
Left-Out Left 12%, Order and Opportunity Left 18%, Tuned-Out Middle
9%, Pragmatic and Polite Right 11%, Unconventional Right 12%, Faith
First Conservatives 12%, No Apologies Right 9%). Using the 2021 names
would have been exactly the stale-data mistake this project already
corrects elsewhere. `npc.politicalTypology` is drawn unconditionally
— unlike `islamicSect`/`jewishObservance`, there is no upstream real
field to gate it on, which is stated as an honest limitation (this
reports the U.S. adult public's distribution for every generated
person) rather than hidden. Same §9 firewall, same `demographics
.compositionOf` reporting, same in-memory-only posture as every other
field in this family.

**A forty-third, closing three real sources `world-layer/sources.js`
had already built and tested as real, declared-consumerless
transforms — the same category `usgsImport.js` itself sat in before
this round, and found by asking directly whether those three had a
real join waiting the way the twenty-seventh rule's trio did.**

**`world-layer/imports/gladImport.js`'s real global forest-cover
reading closes a comment, not a gap this file invented.**
`worldgen.js`'s own header already named the problem: the city-
resource loop's canonical list was once `['food','water','medicine',
'energy','timber']`, and `timber` "is not a §28 resource type at all
(the spec says `wood`)" — checked directly before writing
`server/woodPacks.js`, rather than trusted from that comment, which
was itself a citation-is-not-presence artefact one layer further in.
`wood` is real, generated on every city since Phase 1, and drawn from
an invented `[60, 140]` supply band with no citation. `woodPacks.js`
re-centres that band on a real tree-cover percentage the same way
`incomePacks.js` already re-centres home value — and a `lost-forest`
plot (forest that stood in 2000 and was cleared since) reads as 0%
effective cover for TODAY rather than its stale baseline, because the
stock it would describe is gone.

**`world-layer/imports/earthenvImport.js`'s Consensus Land Cover has
no VACON-C consumer, and `landCoverPacks.js` does not invent one** —
same posture as `usgsImport.js`'s own elevation import before this
engine had a terrain mechanic. `city.landCoverClass` is stored
directly, read by nothing. **Deliberately kept out of
`statistics.js`, not just out of a behavioral mechanic** — every unit
that catalogue uses is numeric or ordinal (count, currency, index,
share, tier, years, checked directly), and a twelve-class label has
no honest place in it, the same reasoning `migrationPathwayPacks.js`
already gives for keeping `dominantPathway` out of it too.
`climatePacks.js`'s own `regions.climate_key` is the real precedent
for a categorical geographic fact, not `politicalPacks.js`'s
`political_lean`.

**`world-layer/imports/earthEngineImport.js`'s real VIIRS nighttime-
light reading compounds into `incomePacks.valueRangeFor`, the same
shape `populationPacks.overdoseBaselineFor` already takes compounding
with `healthBaseline` in `mortality.diseasePressure`** — a second,
independent real signal of the same underlying fact real income
already measures, not a new relationship to invent.
`nightLightsPacks.activityMultiplierFor` is bounded
(`ACTIVITY_MULTIPLIER_BOUNDS`) so a very dark or very bright reading
narrows the income-based range rather than overwhelming it, the same
caution `crimeHotspotPacks.weightFor` already applies multiplying a
real external weight into an internal one. `valueRangeFor`'s new
`activityMultiplier` option defaults to 1 — every existing call site
is unaffected, checked by running `income-packs.test.js` unchanged
before adding a line.

**A forty-fourth, closing the question the forty-third rule's own
land-cover section left open on purpose.** That section declared
`city.landCoverClass` deliberately unwired — no crop yield, fire-risk
or building-cost mechanic had been asked for, and inventing one would
have been fabricating a mechanic nobody requested. Asked directly
whether to wire it in anyway, into wood supply and home value
specifically, the answer was yes to both — not a reversal of the
reasoning, an answer to the one question that reasoning had
deliberately left open.

Both nudges land the same way every multi-signal pack in this
registry does: bounded (`±15%`, `WOOD_MULTIPLIER_BOUNDS`/
`HOME_VALUE_MULTIPLIER_BOUNDS`), compounding onto an existing real
signal rather than replacing or inventing one, and defaulting to `1`
so every pre-existing call site is unaffected. `woodPacks.
woodSupplyRangeFor`'s new `landCoverMultiplier` option and
`incomePacks.valueRangeFor`'s new one (joining `activityMultiplier` as
a third independent compounding signal) are both the same shape
`nightLightsPacks.activityMultiplierFor` already established.

**Only the two directions this file's own reasoning can actually
defend were built, not a continuous scale for every class.**
`landCoverPacks.woodMultiplierFor` corroborates on the five real
forest classes and damps on the other seven — there is no published
ratio between a land-cover class and a wood yield to scale by, the
same "no cited ratio" posture `woodPacks.js` itself already takes
scaling GLAD's own continuous percentage. `landCoverPacks.
homeValueMultiplierFor` moves exactly three classes:
`urban-and-built-up` up (real infrastructure and amenities),
`regularly-flooded-vegetation` down (the documented flood-plain
discount: insurance cost, building restriction), and `snow-and-ice`/
`barren` down (extreme or undeveloped terrain). The other eight
classes — every vegetation class not already forest, plus cultivated
land — stay at `1`. Whether a wooded or rural setting raises or lowers
a home's value has no equivalent well-established, one-directional
real-estate fact the way those three do, and this file's own
thirty-third rule already names the cost of asserting a causal
mechanic this project has no research behind: inventing a direction
for those eight would have repeated exactly the mistake the land-cover
section's original header was written to avoid, just a few paragraphs
after re-opening it.

**A forty-fifth, closing the four real demographic sources approved in
an earlier round and left unbuilt as their own "new per-NPC field"
complexity class — race, marital status, disability and veteran
status, all real Census ACS tables with no VACON-C reader until now.**

`server/racePacks.js` (table B02001) and `server/maritalStatusPacks.js`
(table B12001, population 15+) are the categorical `cutsFor` shape
`ancestryPacks.js`/`religionPacks.js` already established, read onto
two NEW fields — `npc.race` and `npc.maritalStatus` — rather than
reused existing ones. **Race is deliberately not folded into
`npc.ethnicity`**: ACS asks race and ancestry as two separate
questions, and a person who answers "Mexican" to one and "White" to
the other is answering both honestly, not contradicting either — the
same distinction `jewishObservancePacks.js` draws giving branch its
own field alongside `religion` rather than overloading it.
`server/disabilityPacks.js` (table B18101) and `server/veteranPacks.js`
(table B21001, civilian population 18+) are a simpler shape than
either: ACS reports each as ONE real share, not a vocabulary of more
than two outcomes, so `hasDisabilityFor`/`hasVeteranStatusFor` are a
weighted coin flip against a real local rate — the same single-number
shape `nightLightsPacks.activityMultiplierFor` already takes, not the
multi-category machinery a real vocabulary needs.

**Marital status and veteran status are gated on the same adult
threshold `education` already uses, for the same reason.** ACS
publishes marital status for population 15+ and veteran status for
the civilian population 18+; this engine has no concept of a married
or veteran child in any of its own generators, and drawing one would
assert a fact ACS itself does not measure. Both fields are set `null`
in the initial `generateNPC` call and resolved only inside the
existing `if (age >= 18)` block education already uses — `null` for a
child carries the same meaning `education`'s own header already
argues for: not "unmarried"/"not a veteran", simply a question that
does not apply yet. Race and disability carry no such gate — ACS asks
both at any age, so both are drawn unconditionally in the initial call
alongside `ethnicity`.

**Same §9 firewall discipline as every per-NPC real field before it,
and the same proof.** Each of the four new fields gets its own test
file holding a copy of `test/ethnicity.test.js`'s forbidden-file scan
— `race-packs.test.js`, `marital-status-packs.test.js`,
`disability-packs.test.js`, `veteran-packs.test.js` — asserting that
no generator of crime, policing, wages, mortality, traits or any other
outcome reads the new field, and that `demographics.js`'s composition
statistic is the only reader. `world-layer/imports/censusImport.js`'s
own `importAcsTract` was extended with the same four real ACS tables,
writing shapes onto a PLACE exactly as it already does for age,
household size, attainment and income — never a per-person fact, the
same §9 note that file's own header already carries.

**A forty-sixth, closing the one real source `world-layer/CLAUDE.md`'s
own thirtieth standing rule named and explicitly deferred as its own
round: Overture building footprints.** Every other pack in this
registry is assigned one real row per city or community; a building
is a fact about ONE structure, and this engine generates far more
homes than communities, so there was no fixed `c`/`b` multiplier to
derive a position from. `server/buildingPacks.js` closes it with a
running count of homes actually built in the generation loop — one
level finer than every pack before it, still standing rule 8 (§88),
just counted differently.

**A pack is scoped to ONE real property type, and a building of a
KNOWN, disagreeing type is refused rather than silently used** — the
same "a pack is refused, never partly used" discipline every reader
here holds, applied to the building's OWN recorded fact rather than to
the pack's shape. A building Overture never classified is tolerated,
since Overture does not classify every footprint, and that is a real
property of the source rather than a defect. `world-layer/
exportRegionStats.js#exportBuildingPack` is the writer that filters a
region's real buildings down to one type before this reader ever sees
them.

**Height is read by nothing, and that is declared rather than
quietly dropped.** Overture carries a real `heightMetres` per building
and `property.js` has no height column; wiring it in with no consumer
would be the eleventh standing rule's own trap, so `heightMetresFor`
exists for a future caller and nothing stores it on a generated
property this round. `landSize` and `floors` ARE wired, because
`property.js`'s own existing fields consume them immediately — the
same "replaces an invented value a real consumer already reads" shape
every other wired pack in this file takes.

**A forty-seventh, and it is the only one of these that reopens a
locked scope line rather than finding a gap inside it.** Leader mode —
named in this file's own "Locked Day 1 / Phase 1 scope" section as
"Explicitly deferred — do not touch" since the project began — was
reopened by explicit human instruction on 5 Nov 2026, scoped to exactly
what was asked for: one embodied avatar throughout, who can direct or
influence other characters once that avatar actually holds a real seat
of authority.

The schema's own one-line plan for the mode (`players.linked_entity_id`'s
comment: "organization for Leader mode") was never built against — a
plan, not a shipped contract — and this build deliberately diverges
from it, on instruction: `linked_entity_id` stays an NPC in Leader mode
too, same as Citizen mode. The player does not become an abstract
organization; they stay the one person they always were, who now holds
a real seat. "Leader" and "influencer" are not new concepts either —
both are `organizations.leader_id`, already real, already written at
generation, already moved by `control.js` on takeover and cleared by
`succession.js` on death, read live rather than cached on the player
record (the ninth standing rule, applied to authority instead of
traits). `server/leadership.js` is the new module and its own header
carries the rest of the design, including the one real decision that
had to be made rather than found: directing a subordinate is a real
probability draw against their own `relationships.loyalty`, never a
guaranteed command, for the same reason meetings.js's own header gives
for not inventing a persuasion modifier — a mechanic that always
succeeds asserts something nobody measured.

`server/actions.js`'s existing 17 verbs all gained `'leader'` alongside
`'citizen'` in their `modes` array — a leader is still a person who can
accept a mission or hold a meeting — and two genuinely new verbs,
`direct-mission` and `broadcast-message`, are `'leader'`-only, because a
citizen has no subordinates to direct and no outlet to broadcast
through. `GET /api/players/:id/leader-dashboard` is
`VACANCY_API_ENDPOINT_MAP.md`'s own named, never-built route, built for
the first time here. A directed mission is still the one real mission
state machine `missions.js` already has — `directMission` composes
`generateMission` then `acceptMission` rather than fabricating an
already-accepted row by hand, so it still pays through the one real
`payReward` path and still obeys "a mission is never about nothing."

**A known, stated limitation, not a silent gap**: there is no automatic
demotion back to Citizen mode when a leader is overthrown, succeeded, or
their organization dissolves. `getLeaderDashboard` re-checks
`organizations.leader_id` live on every call and throws a clear, specific
error the moment it no longer holds, rather than showing stale command —
but `player.mode` itself stays `'leader'` until something explicit moves
it. Wiring that into `succession.js`'s own `leader_id`-clearing path is
real, separate, future work.

Simulation and Multiplayer modes remain deferred and untouched — only
the one mode named in the instruction was reopened.

**A forty-eighth, and it is two things built together because the
second was always going to gate the first: an influence economy over
two real, dormant schema columns, and character creation, built by
explicit instruction on 5 Nov 2026.**

`relationships.influence` (NUMERIC DEFAULT 0) and `families.
political_influence` (NUMERIC DEFAULT 0) had been in `VACANCY_
POSTGRESQL_SCHEMA.sql` since this project's first version, read or
written by nothing beyond their own generation-time default —
`grep -rn "\.influence\b" server/*.js` before this returned exactly one
place either was ever touched, and that was `migrate.js`'s own
round-trip persistence reading back whatever was already there.
`server/influence.js` is what finally reads and writes them for real.

**The first version of this would have started every brand-new
relationship at a flat 0, and a direct correction arrived before it
shipped: starting influence has to vary by real, existing statistics —
a gang leader starts with meaningfully more real influence than a
janitor, derived from stats the engine already has, never an invented
flag.** `influenceRatingOf(worldState, entityId)` is the real, derived,
NEVER-STORED rating that closes this (standing rule 3's own treatment,
exactly what `getNetWorth`/`getFamilyWealth` already get) — three real
components, weighted to sum to 1.0 so the result stays on the same
0-100 scale every other relationship dimension uses: occupation tier
(`occupations.tierOf`, 0.3), real organization leadership scaled by
that org's own `influence` column and real member count
(`membership.memberCount`, capped at 20 the same order of magnitude
`meetings.js`'s own `MAXIMUM_ATTENDANCE` draws the "crowd, not a
leadership" line at, 0.4), and real social traits — Charisma,
Persuasion, Reputation, Network Reach, averaged, defaulting to the
trait scale's own centre (50) when none have been generated, never a
zero (0.3). `raiseInfluence`/`lowerInfluence` apply this rating to seed
a pair's relationship the FIRST time it is ever touched, rather than
leaving `worldStore.getOrCreateRelationship`'s own generic default
underneath a real event — `worldStore.js` itself is unchanged, so
every other caller keeps the exact behaviour every existing test
already asserts about it.

**Influence moves down from real actions too, not only up — the
second half of the same correction.** `relationships.influence` is a
SINGLE SHARED VALUE per pair, the same model this engine already uses
for `trust`/`respect`/`loyalty` — `leadership.js`'s own `directMission`
already reads a subordinate's `loyalty` "toward their leader" from
that same single-field, order-independent table, which is the
precedent followed here rather than inventing a second, directional
influence table the schema does not have. One consequence worth
stating plainly: a contest's resolution calls `raiseInfluence(winner,
loser)` exactly ONCE, never a second, opposite-signed call for "the
loser's influence falls" — that second call would cancel the first on
the identical stored field, which is a mistake worth naming rather than
silently almost making. Three other real events now move it down for
real: a refused `direct-mission` order (on BOTH its paths, see below);
a `meetings.js` `negotiate` between two people with real bad history,
on the same sign as the real (negative) `trustDelta` that purpose's
own `keys.feelingToward` call can already produce — checked directly
rather than assumed, and `recruit` was checked the same way and found
to have no contested branch in `PURPOSES` at all, so it only ever
raises influence, which is reported here rather than quietly inventing
a failure mode that purpose does not have.

**`leadership.js#directMission` gained a second real path, additive to
the org-leader one.** `organizationId` is now optional: given, nothing
changes (compliance still gated on the subordinate's real `loyalty`
toward their leader, membership still required). Omitted, there is no
organization and no membership check at all — compliance gates
instead on the pair's own real, growing `relationships.influence`
(or, for a brand-new pair, the acting entity's own `influenceRatingOf`).
Either way the gate is `seededDraw` against the gating value mapped
straight onto `[0,1]`, never a fitted cutoff — the seventeenth standing
rule's own `resolveAggression` case study, applied before the mistake
could be made rather than after.

**`server/characterCreation.js#createCharacter` (`POST
/api/characters`) is the other half, built to the same brief: a player
picks a few real things, and everything else — especially family — is
randomly generated and REVEALED, never chosen.** Player-chosen:
occupation (validated through the exact real qualification gate any
NPC's own hire already goes through — `occupations.qualifiedFor`/
`tierReachable` — refused with a specific reason rather than a silent
fallback when no real employer exists or the character is not really
qualified), country (`countryPacks.js`'s own real keys — checked
directly and confirmed to have no structural link to this engine's own
generated cities, so this is real-world context, not geography), and
community (an existing real one, or a real random draw across whatever
the world actually has). Random and revealed: whether each parent is
alive or dead (a real draw, recorded through `mortality.recordDeath`
on the same real status transition and estate settlement any other
death in this engine goes through — never a second "is dead" flag); a
living parent's own real occupation, drawn the identical way any NPC's
is; a real sibling count; and real cousins — per explicit instruction,
each one a FULLY SIMULATED NPC, not a count. A cousin is the child of
the player's own living parent's own sibling, and that aunt or uncle is
a real NPC heading an ENTIRELY SEPARATE real family record of their
own, at its own real, independently-drawn (possibly different)
location — cross-linked to the player's own family through the
schema's own real `relationships.relationship_type` value `'family'`,
never a role invented on the wrong table. Grandparents, and any
generation beyond parents/siblings/cousins, are explicitly out of
scope for this round, named here rather than silently omitted.

**Why every generator `characterCreation.js` calls is INJECTED rather
than required** — `generateNpc`/`generateFamily`/`addFamilyMember`
have no separate module the way `missions.js` or `territory.js` do;
their real logic lives directly inside `engine.js`, which is this
file's own caller, so requiring it back would be circular. The exact
same seam `missions.js#resolveMission` already uses for `payReward`,
for the identical stated reason: keeping the module taking `worldState`
explicitly rather than reaching into the module that wraps it.

`GET /api/entities/:id/influence-rating`, `GET /api/entities/:id/
personal-influence` and `GET /api/families/:id/political-influence`
are real, computed reads, never stored — the same posture `GET
/api/entities/:id/net-worth` already has.

**Found live-verifying this, not in a fixture: the real player-facing
dispatcher still refused the path it was built to add.**
`leadership.js#directMission` makes `organizationId` optional, but
`server/actions.js`'s `'direct-mission'` verb still listed it in
`requires` and forced it through `Number(body.organizationId)` — so
every call through the one interface an actual player uses
(`POST /api/players/:id/action`) turned an omitted organization into
`Number(undefined)` (`NaN`) before `leadership.js` ever saw a real
`null`, and the dispatcher's own `requires` check 400'd the request
before that. The module-level function was correct and reachable only
by calling it directly — the eighteenth standing rule's own shape
("a fixture checks what a function returns; nothing checks what its
caller does with it") one layer closer to the player than usual, since
here the "caller" is the one route a real person calls through.
Fixed in `actions.js` itself: `organizationId` dropped from `requires`,
and passed through as `null` rather than `NaN` when omitted. Confirmed
live through the real dispatcher, not just the module: a leader with no
shared organization and a real `influenceRatingOf` of 44.5 complied
once end-to-end (`issuing_organization_id: null`, influence rising from
44.5 to 46.5), and a leader with a real, pre-existing zero-influence
relationship was refused deterministically with influence held at its
real floor.

**A forty-ninth, closing three concrete gaps the forty-eighth left
behind, plus the extension explicitly asked for once they were found:
"the user's family should have priority and have upper scales, but for
the game to be accurate... everybody, all the NPCs should advance so
all the worlds would advance accurately."**

**Gap 1 — the player's own parents and siblings had NO seeded
relationship at all, while cousins/aunts-uncles got one at the flat
schema default.** `grep -n "raiseInfluence\|lowerInfluence\|influence\."
server/characterCreation.js` before this returned nothing — the
forty-eighth's own `influenceRatingOf`-derived baseline was never
actually wired into `characterCreation.js`; every family link there
still called `worldStore.adjustRelationship(..., 'family', {})`
directly, and parents/siblings got no call at all. `influence.js#
seedFamilyBond(worldState, a, b, { immediate })` is the fix — seeded
once per pair (same `existedAlready` guard `raiseInfluence` already
uses), from the real `influenceRatingOf`, with `relationship_type:
'family'` (never `raiseInfluence` itself, which hardcodes
`'social'` — wrong for kin). `immediate: true` (parents, siblings)
adds `IMMEDIATE_FAMILY_BOND_BONUS` on top; omitted (cousins,
aunts/uncles), the baseline is untouched. The bonus is
`INFLUENCE_DELTA * 5` (= 10) — five real `INFLUENCE_DELTA`-sized
events' worth of closeness, named as a multiple of an already-justified
constant rather than an invented number, the same documentation
discipline `PARENT_DECEASED_CHANCE` already states its own figure with.

**Gap 2 — neither dashboard surfaced an entity's own `influenceRatingOf`
or `characterCreation.describeFamilyTree`.** Both
`players.js#getCitizenDashboard` and `leadership.js#getLeaderDashboard`
now carry `influenceRating` and `extendedFamily`, read live on every
call exactly like `netWorth`/`familyWealth` beside them (standing rule
3) — never cached from generation time.

**Gap 3 — `characterCreation.createCharacter`'s own return value was
the only place a family tree was ever reported, once, at creation.**
`characterCreation.describeFamilyTree(worldState, entityId)` is a new,
separate LOOKUP function (never a refactor of `createCharacter`'s own
return-construction code, which `test/characterCreation.test.js`
already asserts a specific shape against — `parents[].role` in
`['mother', 'father']` order, among others) that reads the same real
`family_memberships`/`relationships`/`families.head_npc_id` rows back
for ANY entity, live, whether or not they were ever created through
`createCharacter`. `GET /api/entities/:id/family-tree` (`server.js` →
`engine.getFamilyTree` → this function) exposes it.

**Gap 4 — extended family (siblings, aunts/uncles, cousins) existed
only for a player's own `createCharacter()`; every ordinary NPC
`worldgen.js` generates had none.** Read end to end first: ordinary
NPCs are assigned to a `familiesPerCommunity`-sized household roster
with a flat `'member'` role, round-robin, no parent/child/sibling
structure and no aunts/uncles/cousins at all — a different, much
simpler mechanism than `characterCreation.js`'s own generator.

**Measured before touching anything** (`node scripts/measure-world.mjs
--seed measure-gap4 --ticks 1`, the DEFAULTS-sized world:
1 city, 5 communities, 30 residents each): **150 people, 30 families,
0 extended family** — the same world every one of the 50+ test files
calling `worldgen.generateWorld()` already builds and asserts exact
counts against (`test/worldgen.test.js` itself asserts
`added.npcs === 24` on its own `SMALL` fixture).

**That measured fact is why this is opt-in** (`config.extendedFamily`,
default `false`) — the same posture every other real-data pack in this
file already has (`populationPack`, `religionPack`, `ancestryPack`,
`racePack`, ...): every existing call to `generateWorld()` omits it and
gets the byte-for-byte unchanged world those 50+ files already assert
against, rather than a silent default-on change rippling through
assertions this closure has no way to re-verify one by one. Turned on
(`--extended-family`, same seed): **183 people (+33, +22%), 46 families
(+16), 16 real aunts/uncles, 17 real cousins** — `summary.
extendedFamilyAdults`/`extendedFamilyChildren` report the real counts
either way, 0 when off.

**Reuses `characterCreation.generateAuntOrUncle` directly — now
exported — rather than a second copy of "a new NPC, a new family, a
cross-family `relationship_type: 'family'` link."** That function
gained one new optional parameter, `maxCousins` (default
`MAX_COUSINS_PER_AUNT_UNCLE`, so every existing caller is unchanged):
`worldgen.js` passes a tighter `maxCousinsPerAuntUncle` (default 2, vs.
character creation's own 4), because this runs once per FAMILY in
EVERY community a world generates, not once for a single player.
Generated **once per family, never per member** — an aunt/uncle
belongs to the family as a whole, and generating one for every sibling
would multiply the same two people once per child; `extendedFamilyChance`
(default 0.5) gates whether a given family gets one at all, using the
family's own just-computed `head_npc_id` as the aunt/uncle's sibling.

**No recursion, by construction rather than by a guard that could be
bypassed.** `generateAuntOrUncle` only ever calls
`generators.generateNpc`/`generateFamily`/`addFamilyMember` and
`influence.seedFamilyBond` — never `createCharacter` or itself — and
the loop that calls it iterates the community's own original `families`
array, built before this block runs, never the families this block
itself creates. Mutation-verified: temporarily made the block also
generate a second round of extended family FOR the aunt/uncle it had
just created (the exact bug this guards against) and confirmed
`test/worldgen.test.js`'s "never recurses" test catches it
(`extendedFamilyAdults` doubled, 24 vs. the expected 12) before
reverting the mutation.

**A fiftieth, closing four real gaps opened in the same round by
direct instruction: real weapons and finite, era-gated ammunition,
alt-policing where government does not reach, multi-faction heat, and
friends/classmates/associates surfaced on demand rather than
front-loaded.**

**Weapons and ammunition, kept separate on purpose, because the first
draft of this conflated them and was corrected before it shipped.**
`server/weapons.js` closes a gap `crime.js` had declared explicitly in
its own words: "no weapon exists anywhere in the schema... so nothing
distinguishes an armed offence from an unarmed one." `pistol`/`rifle`
are remnant-only, same reasoning `items.js` already gives gold ingots
and cut gems; `machine_gun` is remnant-only AND restricted to a
`government-building` in a region with a real, tracked
`countryPacks.militaryExpenditurePctGDP` — global by construction,
never a US-only ATF/FFL assumption, read through the one real chain
that already existed from a landmark to a country
(`properties.city_id` → `cities.region_id` → `regions.country_key` →
`countryPacks.countryFor`). `zip_gun`, the street-level firearm, lives
in `salvage.js`'s own `PRODUCTS`/`RECIPES` as a real Tier 2 craftable
— reusing that machinery rather than duplicating `canMake`/`make` — and
`weapons.js` only adds its name to the firearm vocabulary.
`auto_sear_switch` ("a switch") is a real, separate item that turns a
semi-automatic firearm's fire into `machine_gun`'s burst; it is
registered so the rest of the engine recognises it by name and
deliberately placed in no `discovery.js` loot pool at all — a real
thing this round does not build an acquisition path for, named rather
than left to look like an oversight. **Missiles and drones are
explicitly out of scope**, named as a real, deliberate boundary in
`weapons.js`'s own header rather than a silently missed request —
both are organisation/military-asset-tier capabilities that do not fit
the holder/item/quantity/equipped shape everything else here uses, and
drones specifically fall inside this file's own already-locked
Transportation deferral.

**A firearm with no held ammunition is a real object that does
nothing — `isFunctioningFirearm` is equipped AND a held round of its
own real ammunition, and this is the question `crime.js#recordEscalation`
now asks instead of a plain `inventory.hasEquippedCategory(...,
'protection')`, which would have called an equipped `shield` a gun the
day one existed and would have called an unloaded firearm armed.** An
unloaded gun falls back to whatever an unarmed offence would classify
as. `GUN_SEVERITY_RATIO` (`SEVERITY.gun / SEVERITY.violent`, measured
at ~1.14, not an invented "guns double everything" number) is reused
twice rather than guessed twice: `tick.js#GUN_CHAOS_MULTIPLIER` scales
how often an armed aggressor's flashpoint fires, and
`recordEscalation` scales severity again when a real switch turns the
burst up. Pinned with a boundary draw rather than a statistical trial
— the real multiplier is modest enough that a sample average would
need an impractical number of ticks to separate from noise with
confidence — a specific, found-not-chosen tick where the real seeded
draw lands between the unarmed chance and the armed one, so the
identical pair at the identical tick must flash when armed and must
not when unarmed (`test/tick-security.test.js`).

**Ammunition is finite from world start and manufacturing is real,
bounded and gated** — `MANUFACTURING_ERA = 'industrialization'`, the
first era on `technology.ERA_NAMES` with the industrial capacity a
cartridge factory needs, and `manufactureAmmunition` reuses the exact
real-employment-record gate `produce.js#harvest` already established:
a real `engineer` at a real `business`, one small bounded batch per
call, never a passive per-tick regen. `discovery.js`'s own
`'gun-store': null` entry — named in the type union, given no pool,
same as `landmarks.js` recorded it — is closed to `{ itemCategories:
['protection'] }`, with `weapons.RESTRICTED_DISCOVERY_NAMES` keeping a
`machine_gun` or the switch out of an ordinary civilian search even
though they share that category; `government-building`'s own existing
pool is the honest substrate for "a military/security installation,"
since `landmarks.js` has no separate military-base category and none
is invented here.

**Alt-policing: government does not have to be what polices an area,
and the real mechanism for the alternative was already half built
under a different name.** `server/authority.js` already computed a
real `governed`/`contested`/`lawless` regime per area, and
`server/justice.js#answerByGroup` already let the real faction holding
the ground (`authority.holderOf`) make real restitution, expel its
own, or start a real feud instead of nothing happening where the state
does not answer. Neither had ever been asked whether a LAWLESS area
with NO `public_safety` infrastructure at all could ever actually
reach either of them — and it could not: `policing.investigate` only
ever marks `cleared` from a `clearanceChance` that is a hard 0 against
a null `policingCapacity`, and `answerByGroup` only ever runs from
`runJustice`'s own `incident.cleared === true` filter. A gang holding a
block with no nearby government station forever could hold that
ground and never once get the chance group law already gives it. This
is the fourteenth standing rule's own shape one file over: a threshold
(clearance) gating a mechanism (group law) sat entirely behind a gate
(government capacity) that the mechanism exists specifically to answer
the absence of.

`policing.factionCapacityOf` is the fix, and it adds no new mechanism
— it gives clearance a second real source. A faction that actually
holds this ground has its own real capability derived the identical
way `authority.gripTerm` already rates a hold: the faction's own live
`organization.power` trait, scaled by the same
`fortified`/`controlled`/`contested` block-status weights `gripTerm`
already uses, for the identical reason a fortified gang enforces
harder than a merely controlled one. `investigate` now reads
`Math.max(governmentCapacity, factionCapacity)` (treating either
`null` as absent, not zero) rather than government capacity alone, so
a case in a lawless area with a strong holding faction can finally be
cleared and reach `answerByGroup` the way the model always intended.
**A stated real limitation, not blurred over**: the `TRUST_BELIEF`
("trust in public safety") this file moves is a belief about the
STATE's own police, and a faction-only clearance (no government
infrastructure existed here at all) does not move it — conflating the
two would be reporting a belief about an institution that had no part
in the event. Mutation-verified: temporarily removed that gate and
confirmed a real test caught a faction-only clearance moving state
trust it had no business moving.

**Multi-faction heat: real, independent per faction, never one
"wanted" scalar — by direct instruction** ("it could be a heat bar,
but not just for the police... you could be on a gang's radar").
`organizations.leader_id REFERENCES entities(id)` means organisations
and people already share the same `entities(id)` space, so a
`relationships` row between a person and an organisation-as-entity was
already structurally valid; `grep -rn "adjustRelationship"
server/*.js` against "organization" before this round returned
nothing, so `server/heat.js` is the first thing in this engine to
actually use that. `relationships.conflict` is the real column reused
as the heat value — the same column `crime.js`/`tick.js` already read
as "tension that can escalate" one relationship type over —
`relationship_type: 'enemy'` is the real, already-enumerated value
that fits a person a faction now targets, and `HEAT_GAIN` is
`justice.GROUP_FEUD_GAIN`, the identical real magnitude that file
already assigns to the victim's own side of the identical event, not a
second number for it. **The one real trigger is
`justice.answerByGroup` actually acting** (`acts.length > 0`) — never
omniscience about every offence that happens inside a faction's own
territory, a real, stated scope boundary rather than an invented
detection mechanism. Mutation-verified: temporarily raised heat
unconditionally, before that gate, and confirmed a real test caught an
offender gaining heat for an offence the faction had genuinely done
nothing about.

**Government/police heat is deliberately out of scope, and the reason
is that the state's own mechanism is already stronger, not missing.**
`justice.js`'s real chain — `judge` → `imprison` — already resolves a
governed area's answer immediately and completely: a prosecuted
offence ends in a real conviction and sentence, not a growing
suspicion level. A parallel "heat with the government" would either
duplicate that chain or disagree with it. `heatProfile` is surfaced
live on both dashboards (`players.js#getCitizenDashboard`,
`leadership.js#getLeaderDashboard`), same posture every other
never-stored dashboard field here already has.

**Friends, classmates and associates — real relationships, searched
for before they are ever front-loaded or generated**, closing the
worked example given directly: "a cousin in Arkansas isn't 'in effect'
until the player needs a real distribution contact outside their home
region — the engine should check for a real existing match first, and
only generate a new one if none exists." `server/contacts.js#findOrCreateContact`
reuses the real, already-enumerated `friend|business|educational|
neighbor|student` values (`VACANCY_POSTGRESQL_SCHEMA.sql`'s own
comment on `relationships.relationship_type`) — a classmate is
`educational`/`student`, an associate is `business`/`friend` — rather
than inventing a vocabulary for them, and real extended family
(`characterCreation.describeFamilyTree`'s own cousins/aunts-uncles) is
read as an ordinary candidate pool alongside them, never a special
case in this file's own logic. Only once nothing real qualifies is a
brand-new NPC actually generated, placed via the identical real
cross-world community draw `characterCreation.js#generateAuntOrUncle`
already uses — never a fixed default community.

**"Outside home region" is honestly scoped to what this engine's real
geography actually supports, and said so rather than overclaimed.**
The thirty-ninth standing rule already named the real constraint: this
engine generates exactly ONE region per world. There is no second real
region for a generated NPC to live in, so the option is
`outsideHomeCity` — the one geography grain `worldgen.js` routinely
generates more than one of — and a world with only one real city
refuses the request outright rather than silently handing back a
home-city contact. **A refusal leaves no partial state behind it**:
the "no other real city" check runs before any NPC is generated, not
after, a real ordering bug caught by mutation-verifying with a
`generateNpc` stub that throws if generation is ever reached in that
case.

`manufacture-ammunition` and `find-contact` are two new `actions.js`
verbs, both reachable only through the real player dispatcher
(`POST /api/players/:id/action`) — same posture `direct-mission` and
`broadcast-message` already have, with no dedicated REST route of
their own, because nothing besides a player action calls for one.
Live-verified through that real dispatcher, not just the modules: a
real generated world where `manufacture-ammunition` is refused with
the real "industrialization era, not yet reached" reason, and
`find-contact` generates a real new contact on its first call and
reuses that identical real contact (`generated: false`) on the second
— the whole search-before-generate claim, confirmed end to end rather
than only in a fixture.

**A fifty-first, and it is the most honest round yet about this file's
own real limits — asked for "crime all over the globe... conflicts,
wars... temperature... hunger... road conditions, animals, eating
conditions, cultures, all over the globe," and the right answer was to
build a real but SMALLER thing than the phrase asks for, and say so.**

A read-only research pass first checked what real source exists for
each of those nine asks, the same discipline this file's own thirty-
second rule's Antifa section and thirty-ninth rule's "not all 190-odd
countries" already model: never guess a source exists, check. It found
six real candidates (UNODC/World Bank homicide rate; UCDP/ACLED
conflict events; World Bank Climate Change Knowledge Portal/Beck et
al. temperature; ILOSTAT occupations; FAOSTAT undernourishment; WHO
road safety) and resolved two genuinely ambiguous asks by direct
instruction (`animals` → IUCN Red List wildlife status AND FAO
livestock, kept separate; `cultures` → declined outright).

**The real finding that reshaped this round: this session's own
tooling (WebSearch only, no direct page retrieval and no further
research subagent) could not reach the primary tables for most of
those six candidates — only their secondary mirrors, which disagree
with each other and are incomplete.** For `homicideRatePer100k` that
still produced real, cross-checkable figures for 28 of this table's 37
`COUNTRIES` entries, because secondary aggregators mirror the UNODC/
World Bank homicide series closely. For climate and road safety,
repeated differently-worded searches surfaced a usable figure for only
3-5 countries each — so `globalIndicators2026.avgTemperatureC` and
`.roadTrafficDeathRatePer100k` are built the same deliberately SPARSE
way `oilProducer` already was (present only where a real figure was
actually found, `null` everywhere else), rather than either faked to
look complete or abandoned to look like nothing was tried.
`undernourishmentPct` (FAOSTAT) is the same shape, 5 real entries.

**Attempting the rest at the same thin coverage would have been its
own kind of dishonesty, one level up from this file's usual mistake.**
Every other entry here declares a real fact sitting unread; this round
found facts that mostly weren't REACHABLE with the tools at hand, and
the twenty-fifth standing rule's lesson — a measurement is not its own
consequence — has a sibling here: a handful of real data points is not
its own completeness. So conflicts/wars, eating conditions and animals
were not attempted at all this round (the existing `conflictLevel`
band stands unchanged; FAO Food Balance Sheets and IUCN/FAO animal
data turned up no usable compiled figures in the searches tried), and
cultures (Hofstede; World Values Survey) is declined outright rather
than deferred — the research pass found WVS's own terms explicitly
non-redistributable and Hofstede's bulk-licensing terms unconfirmed,
the same "a real source exists but its access terms are not clean
enough" posture this file already took declining the Chicago gang-
boundary FOIA release.

**Occupations needed no building at all, and that is itself the
finding.** `occupations.js`'s `enforcer`/`officer` are already ungated
by ethnicity or nationality — the forty-second standing rule already
confirmed this checking "Mexican police officer" — so this table's own
occupation coverage is global by construction. A request is not
automatically a gap; sometimes the honest answer is that the thing
asked for was already built for an unrelated reason.

**New `COUNTRIES` entries for Africa/Middle-East/Europe gaps (Spain,
Egypt, Saudi Arabia) were considered and declined this round too** —
a new key needs a real `ancestryPacks.GROUPS` entry first, the Israel
addition's own real prerequisite (verifying a real Census ACS ancestry
code), and that is a separate piece of research this round's tooling
could not do with confidence.

**A found-and-fixed process mistake, worth recording because it cost
the whole round once and was recovered rather than silently
re-derived from memory.** Mutation-verifying the riskiest new check
(a fabricated homicide figure on an entry that should read `null`)
was done correctly the first time — but reverting that mutation used
`git checkout -- server/countryPacks.js` instead of undoing the one
edit, which discarded the ENTIRE round's uncommitted work on that
file, not just the mutation. `git status` immediately after showed
the file back at its last-committed state; `grep -c globalIndicators`
confirmed zero. The fix was mechanical — replay the same edits in the
same order against the now-reverted file, which matched cleanly
because the file was back to the exact state those edits were
originally written against — but the general form is worth keeping
as its own rule: **`git checkout -- <file>` discards every uncommitted
change to that file, not just the one you're trying to undo** — it is
the twenty-second standing rule's sibling, about a different way an
uncommitted change can vanish without `git status` ever looking
wrong. Revert a single mutation with a targeted edit (or `git diff`
reviewed before a stash/checkout touches the whole file), never a
whole-file checkout, while real uncommitted work sits in the same
file.

**A fifty-second, and it is the bluffing mechanic asked for by name:**
"a lot of the initial power will come from people thinking there are
guns and ammunition, but that will soon change. People realize those
guns aren't used, but people will try to fake it. But a lot of people
will realize the con, and that's when things will change."

**The real divergence this needed was already named in the fiftieth
rule's own closure, one function away.** `weapons.isFunctioningFirearm`
is the real, verified ground truth for "is this person actually armed"
— equipped AND a held round of its own real ammunition. A bluff is
exactly the gap between that real fact and what somebody else BELIEVES
about it, and `server/bluff.js` is built to never duplicate that
question, only ever read its answer at the one moment (`callBluff`)
that is allowed to.

**What creates the belief is not a new persuasion system — it is
`perception.receivedConfidence`, already built for `tick.js`'s scarcity
broadcasts and `politics.js`'s election results, read a second way.**
That function already answers "the confidence THIS person ends up
holding a fact at, given the confidence it was broadcast with."
`intimidate` treats the bluffer's own real `Deception`/`Charisma`/
`Persuasion` traits as the broadcast confidence and lets that function's
own already-calibrated math decide how much the target actually takes
in — never a second, disagreeing modifier, which is the exact mistake
`meetings.js`'s own header already argues against for persuasion in
general.

**`relationships.fear` turned out to already carry the real, directed
meaning this needed, written by a resolver nobody had connected to
bluffing.** `keys.js#resolveFear` already writes "entity's fear of a
named source entity" onto this column, `relationship_type: 'social'`,
the moment a source entity is known — its own comment says so
("targets that entity's `fear` column directly instead of a self-
relationship"). `raiseFear`/`lowerFear` in the new file follow that
exact precedent rather than inventing a parallel one, reusing its own
threshold (fear above 50 moves the relationship) and its own magnitude
(`fear / 10`) rather than guessing a second pair of numbers for the
identical underlying quantity — the seventeenth standing rule's
four-attempt case study is exactly the cost of skipping this step, and
this file introduces no new threshold or rate of its own to pay it
twice.

**A real, already-accepted limitation carried over rather than
discovered fresh**: `fear`, like `influence`/`trust`/`respect`, is a
single shared value per pair — the schema gives it no second column,
the same limitation `influence.js`'s own header already states for
itself. "How much A fears B" and "how much B fears A" are the same
stored number, and this file's own header says so rather than quietly
inheriting a simplification nobody wrote down twice.

**`callBluff` is the one check, and it is deterministic — no second
random draw was added anywhere in this file.** The real fact either
holds or it does not, and the two branches are real and asymmetric,
exactly as asked: an actually-armed target's bluff was never a bluff,
and calling it escalates through `crime.recordEscalation` — the
identical real mechanism `tick.js#runSecurityPhase` already uses for an
armed confrontation, reused rather than building a second combat
outcome that would disagree with it. An empty gun's bluff is exposed:
the challenger's own standing fear resets, and the bluffer's real
social standing with the challenger falls through `influence
.lowerInfluence`, at `INFLUENCE_DELTA` — the same magnitude every other
single real social event in this registry already uses, not a second
number invented for this one.

**`assessThreat` is read-only, and the thing it deliberately never
returns is the whole point.** It reports only the real, standing `fear`
value already on record — never `weapons.isFunctioningFirearm`'s
ground truth. `assess-takeover`'s own precedent is "look before you
commit" at the level of odds, never at the level of the hidden roll
itself; revealing the real armed answer here would let a player always
check first, and the bluff would never be a bluff. Mutation-verified
directly: temporarily added the real ground truth to `assessThreat`'s
return value and confirmed a real test catches it before reverting.

**A real ritual gap closed as a byproduct, not a regression this round
introduced.** `test/actions.test.js`'s own `REQUIRED_VERBS` fixture is
a hand-written list asserted against the dispatcher's real, derived
verb set — the exact "a list lives in two places and one of them goes
stale" risk `engine.js`'s own Phase 3 section already names for the
player verb generally. Three new real verbs (`intimidate`, `assess-
threat`, `call-bluff`) needed that fixture updated in the same commit,
the same way `VACANCY_INVENTORY.md`'s own file-count and per-file row
checks (twenty-second standing rule) needed a row and a recount for
`bluff.js` itself — both caught by the full suite, neither a defect in
the new mechanism.

**A fifty-third, and it closes "chaos ripple effects" by finding that
half of it was already real, naming the half that was not, and adding
exactly that half rather than a second, disagreeing mechanism.**

**Out-migration from a violent area was NOT a gap — it was already
real, and checking before building found it.** `motivation.js#safety`
already read `crime.dangerByCommunity` (`(1 - ctx.dangerIn(...))`) a
full round before this one, and `migration.js#desirability` already
weighs that same `danger` map choosing where somebody goes. So an
unmet `safety` need was already a real `forced` push
(`migration.PUSH_BY_NEED`) out of a dangerous community, into
somewhere that reads safer — this file's own thirty-ninth standing
rule's shape, pointed at my own assumption instead of at code: the
request read like a gap, and one look at the consumer said it was not.
Building a second migration pathway for the identical fact would have
been the third standing rule's mistake with a new name.

**What was genuinely missing, and the only thing built: a dangerous
area's BUILDINGS do not decline, only its PEOPLE'S safety need does.**
`property.js#advancePropertyLifecycle` read occupancy and ownership and
nothing else — `crime.dangerByCommunity` existed, was real, and had
exactly one reader in the whole engine before this. `property.
dangerDecayMultiplier` closes it the way every other real-signal
multiplier in this registry already does — compounding onto the
existing flat `CONDITION_DECAY_PER_TICK` term, never replacing it, and
never touching `crime.DANGER_REFERENCE_PER_1K` or
`keys.resolveAggression`'s own four-attempt calibrated floor/rate.
**One-sided, unlike `landCoverPacks.HOME_VALUE_MULTIPLIER_BOUNDS`**: a
land-cover class can raise or lower a home's value, but danger has no
protective direction for a building, so `DANGER_DECAY_MULTIPLIER_
BOUNDS` is `[1, 1.15]` rather than symmetric around 1 — neutral at zero
danger, never better. `crime.dangerByCommunity` is computed once per
tick in `tick.js`'s own Environment phase, the same "built once for a
whole pass" discipline that map's own header already states for why it
exists, and passed into `advancePropertyLifecycle` as a new, OPTIONAL
fourth argument — every existing call site (including five test files)
omits it and gets the exact byte-for-byte unchanged decay this engine
has always produced, which the new `dangerDecayMultiplier` tests assert
directly rather than trusting the argument's optionality to make it true.

**A second, genuinely separate real signal, added because it is not
redundant with the first.** `heat.js` (last round) is scoped to the
PERSON a faction actually acted on, not their neighbourhood —
`crime.dangerByCommunity` cannot see it, because every heat-raising
event is also a counted crime incident that already feeds the
community rate, so folding heat INTO that same map would double-count
the identical fact under two names. A person personally targeted by a
real faction has a real reason to want out that is independent of
whether their block reads as dangerous on paper, and the reverse holds
too — an uninvolved resident of a dangerous-reading block carries none
of it. `heat.worstHeat` is the WORST single faction's heat, 0..1, never
a sum — the same "take the worst, not the total" reduction `migration.
pushFor` already uses picking one need to act on, because this file
has no measurement to justify a mechanic where three factions' radars
at once is three times as motivating as one. Wired into `motivation.
js#safety` as a second multiplicative term, zero for the overwhelming
majority who have never had heat raised against them — the twelfth
standing rule's own discipline, applied to a brand-new term rather than
relearned: a modifier that is 0 for almost everyone is the correct
shape, not a sign that it does nothing.

**Measured on a real generated world, not asserted from the formula
alone.** Two communities, 30 residents each: one seeded with 60 real
violent incidents via `crime.recordCrime` (danger 1.000), the other
left at the world's own ambient rate (danger 0.571 — worth recording
plainly, because it means there is no such thing as a zero-danger
control community in a generated world; every area carries some real
crime). Run 300 ticks forward on `engine.advanceTick()` (the identical
function every real route this engine exposes already calls): the
seeded community's average property condition fell 61.87 points
against the ambient community's 53.01 — the right direction, a real
and attributable gap, but smaller than the formula's own bound would
suggest in isolation, because BOTH communities' buildings are also
subject to the pre-existing, separately-documented upkeep collapse
this project's own dev-docs already measured (most generated homes
settle on low staffing ratios, so the flat decay term dominates
regardless of this round's multiplier). Net migration moved in
opposite directions (the seeded community net-emptied; the ambient one
had a real net inflow) — the pre-existing push/pull mechanism
responding to the real data exactly as designed, not a new mechanism
being proven. The raw per-1,000 magnitude on the seeded side is not
meaningful on its own once a community's population falls this far —
`migration.netRatePer1k` has no shrinkage treatment the way `crime.
dangerByCommunity`'s own `SHRINKAGE_EXPOSURE` already gives the
identical small-sample problem for a different statistic, a real,
separate, future gap named here rather than smoothed over.

**A fifty-fourth, closing the gap this file's own sixteenth standing
rule's spirit names directly — a player could be standing next to real
chaos and never see it, because the event log only ever showed events
that named them.** `VACANCY_POSTGRESQL_SCHEMA.sql`'s own `events` table
has no location column at all, checked directly rather than assumed —
not even a dormant one, unlike `historical_records.where_location_id`,
which exists and is hardcoded `null` on every write in `tick.js
#runHistoryPhase`. So "something happened two blocks over" had no
substrate to even ask the question from.

**`server/events.js#locationOfEvent` invents no second location
mechanism — it generalises one that already existed in one file.**
`crime.js#communityForIncident` already derives a crime incident's
`community_id` from its victim, falling back to its perpetrator,
reading the real `npcs.communityId` each carries. This file asks the
identical question of EVERY candidate event's `affected_entity_ids`
array, not just crime's two named roles, and adds one more real path
for the cases a person can't answer: an ORGANIZATION-named event (a
business founded or closed) resolves through a property that
organization actually operates (`properties.operating_organization_id`
→ its own real `community_id`), and a `territory_status_change` event
prefers its own explicit `territoryBlockId` hint over reaching through
the faction that holds it, since a faction can hold several blocks in
several communities at once and the block's own stored `community_id`
is the more direct fact. `communities.cityId` (set once, at generation,
by `territory.generateCommunity`) is the one further step from
community to city. An event naming nobody with any of these — or
naming only entities with none of them resolvable — stores `{null,
null}`, the honest absence this registry's own thirtieth standing rule
already argues for, never a guessed location.

**Resolved once, at the moment of storage, inside `tick.js
#runEventPhase` — not re-derived later.** An entity's own community can
move (`migration.js`'s real push/pull), and an event re-asked "where
did this happen" after that move would answer with wherever the entity
is NOW, not where the event actually occurred. Mutation-verified: a
test asserts the stored `community_id` survives an entity's later
`communityId` change unchanged.

**The read side is `eventsNear`/`eventsIn`, surfaced three ways, and
the one real design question — what grain counts as "nearby" — was
answered from what this engine's own geography actually supports, not
invented.** This engine has no per-property coordinate system real
enough to support a numeric distance radius; `community` and `city`
are the two real, available containment tiers `crime.dangerByCommunity`
and `heat.worstHeat` already report at, so those are the two scopes
`eventsNear` takes, defaulting to `city` — narrower than "the whole
world," wider than "the one block," and genuinely the grain this engine
generates more than one of. An event naming the viewer directly is
always included regardless of scope, the one guarantee every existing
caller of `GET /api/events` already relied on and this file does not
narrow. Both dashboards gain a `nearbyEvents` field, same live-read
posture as `heatProfile`/`influenceRating` beside it; `GET /api/events`
gains `near`/`communityId`/`cityId`/`scope` filters additive to the
existing `sinceTick` — a call using none of them is bit-for-bit the
same route it was before this round. Mutation-verified: the scope
filter's own exclusion check was disabled and three tests caught events
leaking across communities/cities that should have been excluded.

**A smaller, real finding from the same pass, corrected rather than
left wrong in the map: `VACANCY_API_ENDPOINT_MAP.md`'s own `/api/events`
line claimed it was "filterable by tick range/severity."** It never
was — checked directly against `server.js`, which has only ever
supported `sinceTick`. A citation-is-not-presence mistake in this
project's OWN map, not a third party's, caught while adding the filters
the line should have already described.

**Also checked, per the queued claim that "organization-membership
milestones, ordinary price changes don't fire events at all yet": true,
and not a dropped-output bug like the eighteenth standing rule's own
case.** `businesses.js`/`economy.js` both construct and correctly
return real events (`business_founded`, `business_closed`, `hired`,
`laid_off`, `payroll_missed`, ...) that DO reach `candidateEvents` and
DO get stored — the pipeline itself is sound. There simply is no event
TYPE for an ordinary price change or a membership-count milestone
anywhere in this engine; nobody ever built one. A real, smaller,
separate gap, left for its own round rather than folded into this one,
which was about where an event happened, not which events exist.

**An operational finding about THIS environment, worth recording
because it cost real time and will cost it again if not written down:
`node --test`'s default concurrency starves itself in a CPU-constrained
sandbox.** Running the full suite as `node --test test/*.test.js` (or
the equivalent bare `node --test`/`npm test`) repeatedly appeared to
hang at the identical test — always the same ~71st test printed,
regardless of which files were in the run — because several genuinely
CPU-bound test files (`authority.test.js`, `businesses.test.js`,
`construction.test.js` among them) were scheduled to run truly in
parallel by the test runner's own default concurrency, and this
sandbox's CPU allocation could not actually run them in parallel
without each one starving the others, so wall-clock time per file grew
far past what it costs run alone. It was not a hang, a regression, or a
deadlock — `--test-concurrency=1` (sequential) finished the entire
2029-test suite cleanly in about twenty minutes, where the default
concurrency setting never finished at all across several real attempts.
Also confirmed this is pre-existing and unrelated to any change in this
round: reproduces identically on the clean, unmodified tree (`git
stash` and re-run). Use `--test-concurrency=1` for a full run in this
environment.

**A fifty-fifth, and the premise it was asked to fix turned out to be
stale — the real gap was one system over from where it was pointed.**

**"`property.js` has no `prison` type" was checked directly and found
false before a line was written.** `server/landmarks.js` has carried a
real `prison` Key category since before this round — real significance
band, `propertyType: 'government'`, staffed with a real `officer` at
generation exactly like every other hero-tier building — and
`world-layer/exportRegion.js`'s own `KEY_CATEGORIES` already lists it,
so a real NRHP/Overture-imported prison already lands on a real
`properties` row wherever a region pack supplies one, with an invented
one filling the gap exactly like every other Key category does when it
doesn't. That whole pipeline — generation, staffing, real-data import —
was already running. Building a second property type for a landmark
category that already exists and already works would have been the
third standing rule's mistake with a new name.

**The real gap was narrower and had already been written down.**
`server/justice.js`'s own header carries three quotes from
`urbanSystems.js` naming "§7 Prison is absent" because `imprisoned` had
nowhere to point, and `imprison` closed the STATUS half of that months
ago — `npcs.status = 'imprisoned'`, real — while leaving
`where_location_id: null` on every conviction's own historical record,
unconditionally, forever. A sentence changed what somebody was; it
never said where. `justice.prisonFor(worldState, cityId)` is the fix:
the real prison standing in the SAME city `judge` already recorded on
the case (`caseRow.city_id`, set from the incident's own community weeks
before this round), found deterministically (lowest real `id` — see
below for why this is not a seeded draw) rather than searched city-blind.
`imprison` and `release` both now point their historical record's
`where_location_id` at it, and name it in the record's own description,
when one exists; a city with no real prison keeps exactly the behaviour
it already had, `null`, an honest absence rather than an invented
building.

**Deterministic on purpose, not a missing seed.** Every other draw in
this registry that picks among several real candidates is a seeded
draw, because the thing being decided is genuinely uncertain. This is
not one of those: `judge` has already decided the one real city a
conviction happened in, and a city either has a real prison standing in
it or it does not. There is nothing left for randomness to resolve, and
reaching for `seededDraw` here would have been inventing a coin flip
over a question the world has already answered.

**Warden/staffing needed no new code, and that absence is itself the
finding — the forty-second standing rule's shape, one round later.**
`landmarks.js#KEY_BUILDING_TYPES.prison.staff` has always been
`'officer'`, and every hero-tier building is staffed at generation, not
on request — so a generated prison already has a real `officer` working
there before this round touched anything. A "warden" occupation was
asked about in the conversation that queued this work and was not
built, because the honest answer, checked rather than assumed, is that
the role this engine can actually represent already exists under a name
it already uses elsewhere.

**Prison capacity stays exactly as excluded as it already was — this
round did not re-open that question, because it was never this round's
to re-open.** `justice.js`'s own header has said, since before this
round, that `infrastructure.INFRASTRUCTURE_TYPES` is a fixed ten and
none of them is a prison, so nothing in this engine can overflow, queue,
or release early for want of a cell, and that the document naming real
capacity figures is not in this repository. That stays true. Checked
separately while scoping this round: `world-layer/imports/
hifldImport.js`'s own real `prisons` facility entry (a real `capacity`
field, unit `inmates`) would land in `infrastructurePacks.js`'s single
`public_safety` bucket alongside police and sheriff facilities whose
own capacity (officers, not inmates) means something else entirely —
wiring it in now would silently blend two incompatible units into one
number, which is a worse mistake than the honest absence this file
already declares. Closing that for real is a structural change to how
`infrastructurePacks.js` groups facilities, not a line added here.

**`caseRow.prison_property_id` is new and in-memory only, the same
documented posture `community.fertilityRates`/`city.healthBaseline`
already carry and for the identical reason.** `court_cases` is a real
table `migrate.js`/`restore.js` already round-trip; adding a column to
it is real, separate schema work this round does not take on. A world
rebuilt from Postgres falls back to the same `null` a city with no real
prison already produces — not a silent loss, the same known, stated
limitation every other in-memory-only field in this registry already
carries.

**Mutation-verified the one check that actually matters here**: with
the city-scoping condition in `prisonFor` removed, a real prison
standing in a different city was used anyway, and the test asserting a
prison never crosses city lines caught it immediately; reverted, the
full suite returned to green. Live-verified on a real generated world
(two cities, `worldgen.generateWorld`): a real `prison` landmark
generated in city 1, a real resident convicted of theft under a real
enacted law, `imprison` called directly — `caseRow.prison_property_id`
and the conviction's `where_location_id` both pointed at the real
prison's own id, and its name appeared in the record's own description.
Full suite on the merged tree, after rebasing onto the local-area
events round above: 2034 tests, 2017 pass, 0 fail, 17 skipped — this
file's own 5 new tests included, zero regressions from either round.

**A fifty-sixth, and it is the full political hierarchy asked for by
name — "town to continental, country, state, city... politics for
everything" — closed by finding that most of it was already real and
only ever handed one subject, plus one real bug the generalisation
itself surfaced.**

**The real hierarchy, read from the schema rather than guessed.**
`VACANCY_POSTGRESQL_SCHEMA.sql` names four geographic tiers:
`communities` → `cities` → `regions` → `civilizations`, each a real FK
into the one above it. `regions` sits directly between civilization
and city — exactly where a US-style "state" sits between country and
city — so **region IS this engine's state tier**, not a fifth table to
invent. `communities.leadership_npc_id` and `cities.mayor_npc_id` both
already existed as real leader fields; `regions` and `civilizations`
had none at all.

**The real structural ceiling, confirmed rather than assumed: this
engine generates exactly ONE region and ONE civilization per world**
(`migration.generateRegion` and `technology.foundCivilization` are
each called exactly once in `worldgen.js`, already named in the
thirty-ninth standing rule). "Continental" has no table, no column,
and no real per-continent political dataset researched this round — a
generated continental leader would be political theater for a
population of zero, the eleventh standing rule's own trap one tier
further out than usual. Declined outright rather than faked, same
posture `countryPacks.js` already took for country-level real data:
report-only, not a mechanic.

**The real substrate for "politics" turned out to already be fully
generic, and had simply never been handed more than one subject.**
`politics.js#runElections`/`runLegislation`/`assessRevolutions` all
loop `for (const government of worldState.governments || [])` — a
civilization, if `worldgen.js` ever founded more than the one
civ-wide `"${civilizationName} Assembly"` it always has, would
already get a real election cycle with no changes to those three
functions at all. The actual gap was narrower than "build politics
for every tier": it was giving a `governments` row a real SCOPE
(`scope_type`/`scope_id`: city, region, or civilization — `community`
deliberately excluded, the same "population of one" reasoning above,
one tier down: a formal election over one neighbourhood's worth of
people is a label, not a mechanism), and then scoping every READER
that had silently assumed there was only ever one government in the
world: `candidatesFor`'s fallback ranking and the voter pool in
`runElections` both used to draw from `worldState.npcs` — EVERY NPC on
the planet — for ANY government's election; `runLegislation` legislated
every city for every government, which was correct by accident when
there was only one government and would have had a city government
enacting laws for cities it does not represent the moment a second one
existed; and `computeApproval`'s `spread` denominator was the whole
world's population, which would have made `REVOLUTION_SPREAD_FLOOR`
structurally unreachable for any government smaller than the whole
civilization — the fourteenth standing rule's own shape, a threshold
whose denominator sits behind a wider population than the mechanism
was ever built to reach. `politics.scopeCitiesOf`/`scopePopulationOf`
are the one real fix underneath all four, reused by each rather than
patched four separate times.

**A real, previously-uncaught bug surfaced by generalising the
mechanism to a second tier, not by looking for one.**
`closeElection` wrote `organization.leader_npc_id` — a field that does
not exist on the schema, on `engine.js#generateOrganization`'s real
object shape (`leader_id`), or anywhere else `leadership.js`/
`control.js`/`succession.js` read. Every election this engine has ever
run, since `politics.js` was first built, had its winner go nowhere.
The sixth standing rule's own shape — a writer using a field name that
does not exist succeeds silently, forever — compounded by the
twenty-fourth's: `test/politics.test.js`'s own fixture built its
organizations with `leader_npc_id: null`, the identical wrong name, so
a passing suite could never have caught it. Fixed to write `leader_id`
(the real column), and the fixture corrected to match a real generated
organization's actual shape rather than the bug's.

**What's genuinely new, generalised, and report-only, named
separately rather than blurred together.** New: `regions
.governor_npc_id`, `civilizations.head_of_state_npc_id`, and
`governments.scope_type`/`.scope_id` are real schema columns (ALTER-
free, declared inline the same way `communities.leadership_npc_id`
already was), round-tripped through `migrate.js`/`restore.js` the same
documented way every other BIGINT leader field already is, and vacated
on death by `succession.js` alongside `mayor_npc_id`/
`leadership_npc_id`. Generalised, not duplicated: `installScopedLeader`
is the one place a government's election winner lands on the right
tier's own field, so city/region/civilization each get a real election
from the SAME `runElections` cycle rather than three parallel,
disagreeing ones. Report-only, unchanged from its own prior round:
`countryPacks.js`'s real country-level political/military/conflict
data stays exactly as deliberately uncalibrated into any live mechanic
as the thirty-third and thirty-ninth standing rules already left it —
this round does not touch that posture.

**Opt-in, same posture as `config.extendedFamily`, for the identical
reason.** `worldgen.js#config.scopedGovernments` (default `false`)
founds one real government per city and one for the region, in
addition to the civ-wide one every world already got. Off, every
existing call to `generateWorld()` is byte-for-byte unchanged — more
governments means more elections, more enacted laws, and more events
in a long-running world, none of which the 50+ test files already
asserting exact counts against a world built the old way could have
anticipated.

**Mutation-verified the riskiest two checks.** With `scopeCitiesOf`
reverted to ignoring scope entirely (the exact pre-fix shape), four
tests caught it immediately — a city-scoped election drawing
candidates and voters from another city, a city government legislating
for a city it does not represent, and turnout computed against the
wrong population; reverted, suite green again. With the `leader_id`
fix reverted back to `leader_npc_id`, both the corrected pre-existing
election test and the new scoped-election test caught it; reverted,
suite green again.

**Status, after whatever else had landed on this branch in the
meantime (VDEX's VULCAN/VOKEN reconciliation, unrelated)**: full
suite, 2046 tests, 2026 pass, 0 fail attributable to this round, 17
skipped — 3 failures present are all traced to a different, concurrent
sibling fork's own in-progress, not-yet-committed file
(`server/prisonPacks.js`, task #151's own prison-depth round), not to
anything here: `grep -n race server/prisonPacks.js` finds the exact
word that trips `race-packs.test.js`'s own module allowlist, and that
file's own inventory row did not exist yet either, which is the other
two. 2034 (this branch's own last landed count) + 12 (this round's own
new tests) = 2046, exactly.

**A fifty-seventh, and it is task #151 — "prison gang politics... prison
gang leaders... COs... after the reset, they head to their family.
Prison breaks. Taking over prisons... races in all the penitentiaries,
county jails... juvenile and women's facilities... camps... all the
crimes" — closed by reusing four systems already built rather than
inventing a fifth, and one hard line held for exactly the reason it is
held everywhere else in this file.**

**The line, stated before anything else, because it was decided before
anything else was designed.** Real incarceration demographics BY RACE
are real, public, well-known government statistics — the Bureau of
Justice Statistics publishes exactly this, by facility type, the same
kind of fact `racePacks.js`/`religionPacks.js`/`ancestryPacks.js`
already report elsewhere — and reporting them is fine, with the
identical §9 firewall every one of those already carries. Race must
never determine which prison gang an NPC joins, never feed a prison
violence or conflict mechanic, and never otherwise decide an outcome.
That is not a data-availability question; it is the same boundary this
project has already drawn and held for ethnicity, religion, sect and
tribe across dozens of these entries, and a prison is not a setting
that gets to redraw it. `server/prisonPacks.js` reports the real
demographic composition of three real facility kinds; nothing reads it
to decide anything.

**What was found, at what grain, and what was left `null` rather than
guessed.** BJS's own summary of *Prisoners in 2022* gives sentenced
state-and-federal composition (32% Black, 31% White, 23% Hispanic —
BJS's own published figure, cross-checked against EPI's chart of the
same BJS table, not a third party's invention) and a newer, separately-
dated female share (7.3% of the combined population at yearend 2023).
BJS's own *Jail Inmates* series gives local jails (49% White, 35%
Black, 14% Hispanic at midyear 2021; 14% female at midyear 2022).
OJJDP's Census of Juveniles in Residential Placement gives the one real
source for juvenile facilities specifically — 2021's own published
race-by-age counts, divided here into percentages since OJJDP's own
page does not print them directly, and a separately-dated 2023 female
share (14.5% of committed youth) kept at its own year rather than
blended with 2021's, because OJJDP's own release note says the two
waves are not directly comparable. A *Prisoners in 2023* report exists
and its own race table could not be retrieved this round — named as a
real gap rather than silently worked around with the 2022 figure
passed off as current. A believable facility-COUNT distribution (how
many of each real kind exist, which is what `landmarks.js` would need
to assign county-jail/women's-facility/camp sub-types at generation
with any real backing) was checked for and not found at a confidence
this round would stand behind, so `property.facilityType` carries one
honest default — `'state-or-federal-prison'` — rather than an invented
split. The same sparse-rather-than-guessed posture `countryPacks.js`'s
`globalIndicators2026` already took.

**Every crime this engine actually tracks, named rather than quietly
narrowed.** `prisonPacks.describePopulationCaveat` cross-checks against
`crime.CATEGORIES` at call time and names all eight — the five this
engine can actually generate a perpetrator for (violent, property,
theft, gun, domestic) against the three that stay a declared absence
(drug, fraud, sex_offense, per `crime.js`'s own header, from before this
round and not reopened by it) — so a reader of a population this engine
reports is never left assuming a narrower taxonomy exists than the
engine's own vocabulary already names.

**COs needed no new occupation, the forty-second standing rule's own
precedent, checked rather than assumed a second time.**
`landmarks.js#KEY_BUILDING_TYPES.prison.staff` has been `'officer'`
since before this round, and `officer` is not ethnicity- or role-
gated — the identical fact that already closed "Mexican police
officer" with no new occupation closes "corrections officer" too.

**Gang politics, leaders, "taking over a prison" and prison breaks are
four consequences of ONE reused mechanism, not four new ones.** The
real question — whether a prison needs its own interior geography (a
"wing" or "cell block") to model a takeover — was checked against the
schema before anything else was designed, and the schema's answer is
no: `territory_blocks.community_id` is the finest geography this
engine has, with no building-interior subdivision anywhere in it.
So a prison gang is `orgArchetypes.js`'s new `'prison gang'` archetype
(`type: 'gang'`, `isFaction: true`, the identical shape `militia`/
`insurgent cell` already have), scoped to the prison's own real
COMMUNITY — `control.js`'s real takeover machinery and `authority.js`'s
real `governed`/`contested`/`lawless` regime need no new code at all to
let it contest, hold, or lose that ground, because a prison is a real,
bounded, government-controlled area by default and "taking it over" IS
that area's regime crossing into `lawless`, the same mechanic every
other neighbourhood in this engine already has. Membership is
structural (whoever this engine has actually imprisoned at that one
real property, read live every time a new conviction lands there) and
leadership is deterministic — lowest real id among current inmates —
for the identical reason `justice.prisonFor`'s own header already gives
for declining a seeded draw: nothing in this engine's substrate
survives imprisonment real enough to weight a contested choice from
(no occupation, no `npc.combat` reader this file owns), and a draw
dressed as one would be worse than an honest rule. `runPrisonBreaks` is
the other half of the same reused mechanism: a crossing, not a
condition — the seventh standing rule, in a new place — fires exactly
once per transition into `lawless` for a prison's own community and
releases everyone currently serving there, unserved, through the same
real `release` function an ordinary completed sentence already uses,
tagged so the historical record says so rather than looking identical
to a sentence that actually ran out.

**"After the reset, they head to their family" is a release that finally
asks a question this engine already had an answer to.** `justice.release`
now calls `characterCreation.describeFamilyTree` — filtered to the
living, because that function reports the dead too and an early version
of this did not filter on it, which would have sent somebody "home" to
a parent `mortality.recordDeath` had already closed out — and names the
real family on record, or says plainly that this engine has none,
rather than inventing a reunion. Not a new family system; the one this
engine already built for `characterCreation.js`, asked a question
nothing had asked it from this direction before.

**A new per-NPC field was deliberately NOT added this round, and the
reason is the same complexity class this file has already named four
times for the other demographic dimensions.** This engine has no
`npc.sex`/`npc.gender` field anywhere — checked directly, not assumed —
so a male-adult-never-in-a-women's-facility correctness property is not
buildable without inventing one, the identical "new per-NPC field"
complexity class race/marital-status/disability/veteran status were
each already their own round for. What the real substrate DOES support
is age (`mortality.ageInYears`, already read by `control.ageOf`/
`roleOf` for every other age-gated decision in this engine), so that is
the one individual-routing axis this round actually closes: a known
minor is never routed into the one adult-typed facility a city has —
`prisonFor` returns `null`, the same honest absence a city with no
prison at all already gets, rather than a fabricated juvenile building
or a silently-wrong placement. Sex-based routing stays a declared,
named gap, not a quietly narrower claim.

**Mutation-verified two checks, one of them caught live during
development rather than staged afterward.** With the juvenile-safety
condition in `prisonFor` disabled, both tests that depend on it failed
immediately; reverted, suite green again. And `race-packs.test.js`'s
own forbidden-word firewall caught a real false positive while this
module was still being written — a single occurrence of the standalone
word "race" inside a string literal in `prisonPacks.js` (a sentence
about the 2021 and 2023 census waves, nothing to do with `npc.race`),
tripped the exact same scan `racePacks.js`'s own §9 test holds. Fixed
by rewording the sentence rather than relaxing the test's allowlist —
the firewall is supposed to be strict about the word, not about intent,
and a module that reports real-world race statistics for an unrelated
reason earning a second look is the test doing its job, not a false
alarm to code around.

**A concurrent sibling fork (task #150, the full political hierarchy)
caught this same in-flight bug independently, from the other side,
while this round's own commit was still uncommitted — see this file's
own fifty-sixth entry, written before this one landed, naming
`server/prisonPacks.js` and the exact word that tripped it. Both forks
reached the same diagnosis from opposite directions and neither one
touched the other's files**, the same collision discipline a prior
two-fork round on this branch already established and this round
followed again: this file, `README.md`, `VACANCY_API_ENDPOINT_MAP.md`
and `VACANCY_INVENTORY.md` were re-fetched and re-read fresh from
origin immediately before this entry was written, rather than from
whatever was on disk when this round started, and this round's own
commit rebased cleanly onto the political hierarchy's landed tip with
no merge conflict in any file either round touched.

**Tests and status.** `test/justice.test.js` (+6: juvenile-safety
routing both through the full `runJustice` pass and directly through
`prisonFor`, gang formation with a real deterministic leader, the
one-inmate-founds-nothing floor, a prison break on a real regime
crossing that does not repeat on a second lawless tick, and a release
that names real family on record) and `test/prison-packs.test.js` (new,
6: every real facility entry resolves and an unknown one does not, no
share is fabricated past what BJS/OJJDP actually published, the real
under-100% BJS/FBOP reporting gap is reported rather than normalised
away, `landmarks.js`'s own default lines up with this module's own
entries, the crime taxonomy is named honestly, and the §9 firewall).
Full suite after rebasing onto the political hierarchy's landed tip:
2058 tests, 2039 pass, 0 fail attributable to this round, 17 skipped —
2046 (that round's own landed count, the three failures it reported
being exactly this round's own in-flight state) + 12 (this round's own
new tests) = 2058, exactly.

**A fifty-eighth, and it closes the API map's own Phase 4 — the five
"ecosystem link-outs" named since the earliest handoff document and
never built, because the map's own words are explicit that they are
link generators, not functional endpoints: "VACANCY should never
implement the actual streaming/commerce/fashion logic itself."**

**The gate is reused, not invented — the fourth time this round that a
new threshold reaches for an existing one rather than guessing a
number.** `media.js`'s own `CHANNELS.social_media` is already exactly
"the internet is back, world-reaching, needs a real `internet`
infrastructure row standing in this specific city" — one tier past
`radio` (`electricity`) on the same `technology.ERA_NAMES` ladder
`weapons.js#MANUFACTURING_ERA` already reuses. `media
.availableChannels(worldState, cityId).includes('social_media')` is
the entire real check — `computing` reached AND a real, non-failed
`internet` row in that city, read once rather than re-derived.
`server/ecosystemLinks.js#digitalPlanetReady` is that one call, named
for what it answers; a `cityId` that cannot be resolved (no community,
no city) is refused outright rather than defaulted to ready, the same
posture `events.js#communityIdForEntity`'s own null case already
holds.

**Each destination was checked against the sibling's own real route
table before a link into it was generated, not invented in isolation.**
Vavlt Stvdios' real addressable unit is a channel
(`GET /api/channels/:id`); Vvltvre is three real sub-apps sharing one
home, so the map's own `:contentType` param (not `:contentId`) is taken
literally and dispatches to Music's real `GET /api/releases/:id` or
Flix's real `GET /api/titles/:id` — "touring" has no dedicated app in
this repo yet and is refused rather than guessed; DREAMS' real unit is
a screen (`GET /api/screens/:id`); VENVS' real unit is a seller
(`GET /api/marketplace/sellers/:id`). No frontend deep-link convention
(hash routes, a resolver) exists anywhere in this ecosystem yet —
checked directly — so every link generated is a resource locator into
the sibling's own real API, stated as such in its own response rather
than implied to be a confirmed UI route.

**"Vozzana da Gucci," named in the map since the original handoff, was
a stale name — corrected directly, mid-build: it is SVMIKO DEGVCHI, a
real 17-brand fashion house that lives INSIDE VENVS
(`venvs/src/lib/svmikoDegvchi.js`), not a separate app, and never was
one to build a fifth route toward.** Checked before deciding what to
build, not assumed from the correction alone:
`seedSvmikoDegvchiStorefronts` registers every brand as an ordinary
VENVS marketplace seller through the identical real `registerSeller`
call every other seller uses, which assigns a runtime integer
`seller.id` — `brand.slug` (`'degvchi'`, `'vvlgari'`, …) is a
human-readable label on the brand's own data definition, never stored
as or usable as a real lookup key, and VENVS exposes no slug-to-id
resolution route anywhere in its own code. So there is no separate,
stable product-id namespace a fifth route could honestly address
beyond what `venvs-link` already covers — a SVMIKO DEGVCHI brand's
storefront IS a real VENVS seller, at the identical granularity as any
other. Building a separate, more-specific route would have meant
fabricating a slug-resolution capability VENVS does not actually have,
the exact mistake this file already declined once for VULCAN not
existing. **Folded entirely into `venvsLink`; there are four real link
generators this round, not five**, and the map's original fifth line is
closed by the fourth rather than left unclosed or faked.

**A real, unrelated conflict found while sourcing VENVS' own real base
URL, flagged rather than silently fixed** (out of this task's own
files): `venvs/server.cjs` defaults to `PORT = process.env.PORT ||
8829` — the exact port `start-ecosystem.sh` separately assigns to VDEX
(home #19, a wholly different app) — and VENVS' real backend is not in
that manifest's boot list at all, only its Vite dev server is. Both are
real, pre-existing mistakes in two files neither belonging to this
round; named here so they are not mistaken for something this change
caused.

**Verification.** `test/ecosystemLinks.test.js` (7 tests) follows
`test/media.test.js`'s own fixture shape exactly, since the gate reused
here reads the identical era/infrastructure/organization rows — a real
mistake surfaced immediately the first time the suite ran: the fixture
carried no `type: 'media'` organization, and `social_media` (like
`radio`/`local_news`) also requires a real outlet to exist, not only
the era and the infrastructure; every "ready" case failed until the
fixture carried one, the same way a fixture missing a real row has
silently hidden a gap elsewhere in this file before. Mutation-verified
the gate itself: weakening `GATE_CHANNEL` to `'word_of_mouth'` (always
available) turned three tests red immediately; reverted, confirmed
green. Live-verified through the real `server/engine.js` wrapper
(`cityOf` → `events.locationOfEvent` → `ecosystemLinks.*Link`, the
identical call chain `server.js`'s own routes make) against a real
constructed civilization at both sides of the threshold — refused with
the real reason pre-`computing`, and all four generators returning
their real sibling URLs once the gate passed — plus the real HTTP
route confirmed live for the `entityId`-missing and
unresolvable-city refusals.

**A second, real regression caught by the full suite rather than by
this round's own new tests**: `VACANCY_INVENTORY.md`'s own
self-checking guard (`test/inventory.test.js`) failed twice the moment
this round's new file and routes existed — its stated file count (121,
a plain directory-entry count) disagreed with the test's own real
definition (`.js` files only, excluding `server/schema-extensions.sql`,
the one non-`.js` entry — 120), and its stated route count (105, the
document's own running headline) had simply never been updated past an
earlier round. Both are the exact three-time drift this file's own
header already names as its reason for existing; fixed to the real,
counted numbers rather than left for a fourth. Full suite: 2066 tests,
2049 pass, 0 fail, 17 skipped, zero regressions (one unrelated,
pre-existing flake in `tutorialMissions.test.js` — passes in isolation,
23/23, and passed clean on this round's own final full run; not this
round's doing, named rather than quietly ignored).

**A fifty-ninth, and it is two systems built together because the
founder's own request fused them: a real local power hierarchy, and
real missions that fall out of a player simply visiting what it
controls.**

"There'll be a kingpin, there'll be the strongest gangs, the strongest
political party, the strongest religious party... a power hierarchy
in every town" is `server/mainCharacters.js` — four real leader
lookups, computed live, never stored (standing rule 3), over four
genuinely different real substrates. Criminal reuses `authority
.holderOf` outright — the faction already holding this community's
ground, scored by its own live territory/power. Political reads the
real installed leader of whichever real `governments` row's scope
actually covers this community (its city, else its region, else the
civilization every world always has one of) — the office-holder, not
an archetype's own leader, since `politics.js#candidatesFor` already
runs this engine's one real election cycle directly on a government
organization. Business is the real highest-influence (ties broken by
assets) business organization actually operating a property here.

**Religious needed real building, because nothing of its kind had
ever existed.** `orgArchetypes.js` had eleven archetypes and zero of
type `'religion'`; its own `describeArchetypes` header already
recorded that nothing in `worldgen.js` founds ANY archetype at all.
The new `'religious order'` archetype (`posts: ['teacher']` — no
priest/clergy occupation exists, the same honest-substitute posture
`aid organization`'s own posts already take) is the first real caller
of `orgArchetypes.found()` from `worldgen.js`, opt-in
(`config.religiousOrdersPerCommunity`, default `false`, same posture
as `extendedFamily`/`scopedGovernments`), and it is given a REAL
founding leader — the community's own highest-`influence
.influenceRatingOf` family head — rather than the `leader_id: null`
every other organization in this engine starts with. **The §9
firewall holds here exactly as everywhere else**: nothing in the new
archetype, or in the code that founds one, ever reads an NPC's own
`npc.religion` field to decide who founds, leads or joins it — a
world's real institutions and its NPCs' own private real-world-sourced
religious identity stay the two deliberately unconnected facts they
already were. Mutation-verified: injecting a real `head.religion`
read into the founding block was caught immediately by
`test/mainCharacters.test.js`'s own comment-stripped scan
(`test/ethnicity.test.js`'s established pattern), and reverting it
restored a clean thirteen-test baseline.

**A real, pre-existing gap surfaced rather than retroactively fixed.**
Checked directly: `generateOrganization` only ever writes a real
`leader_id` when a caller passes one, and no caller anywhere in
`worldgen.js` — businesses, gangs, governments — ever does; the ONLY
two places `organizations.leader_id` is written anywhere in this
engine are a real election (`politics.js:704`) and a real takeover
(`control.js`'s own `seize`), and neither runs automatically from the
tick pipeline. So on a freshly generated, never-ticked world, the
criminal and business categories resolve honestly `null` almost
always — measured directly, a six-community generated world produced
real faction holders and real business operators with `leader_id` set
on none of them. This round fixes that only for its own new religious
archetype; fixing it retroactively for the three pre-existing
categories is real, separate, future work, named here rather than
guessed at. `GET /api/communities/:id/main-characters` exposes all
four, honestly, live.

**The second half — "explore skyscraper, explore library... every
time we learn how to fish, we read a book... finding [main characters]
will help us build missions" — is `server/missionTriggers.js`.**
`missions.generateMission`'s own `controllingFactionId` validation
requires `organizations.isFaction === true`, which is the schema's own
reason this wires to the criminal category alone, not political/
religious/business — a government, a religious order and a business
are none of them a faction, and the founder's own worked example (a
kingpin, a gang) is exactly the one category that is. `search-location`
needed no new wiring to cover the two named examples: `landmarks.js`
already has real `skyscraper` and `library` categories among its
thirty-three, and `discovery.search` already runs against any of
them, so the trigger covers both, and every other landmark category,
as a direct consequence of being general rather than special-cased.
`practise-habit` had no location at all, and — checked directly —
`habits.habit_name` is free text with no controlled vocabulary
anywhere in this engine, so gating the trigger on habit-name strings
like "fishing" or "reading" would have invented a vocabulary this
engine has never had. The honest wiring is the one `adopt-routine`
already established: an optional `locationPropertyId`, mirroring that
verb's own real field, added to `reinforceHabit` without being stored
on the `habits` row itself — there is no schema column for it, and a
habit is reinforced repeatedly, often at a different place each time,
so a per-habit field would misrepresent a per-EVENT fact as a durable
one. A dedicated fishing-spot landmark category and gating by habit
name are both named here as deliberately deferred, not silently
missing.

**The rate is measured, not guessed — standing rule 17's own
discipline, applied to a mechanism with a different risk shape.**
Unlike `resolveAggression`'s per-tick draw against every eligible pair,
this draw only ever runs on an explicit player action, and a location
already carrying an open job from its own main character is skipped
outright (`missionTriggers.hasOpenMissionAt`) — so there is no
feedback loop to guard against, only how CHANCE maps to calls-to-
first-trigger to choose well. Measured over 200 distinct draws per
candidate rate: 0.05 → mean 19.9/median 12 calls; 0.10 → mean 10.2/
median 7; 0.20 → mean 5.1/median 4; 0.30 → mean 3.5/median 3. `0.1` is
chosen: a real job shows up after a handful of visits to a real
controlled location, neither instant nor decorative, the same judgment
`discovery.js`'s own depletion rate was picked against, pointed at a
different real distribution. Mutation-verified: disabling the
no-duplicate-mission cap was caught immediately by
`test/missionTriggers.test.js`; reverting it restored a clean
six-test baseline. Live-verified end to end through the real player
dispatcher (`POST /api/players/:id/action`) for both `search-location`
and a location-aware `practise-habit`, not only through the modules
directly: a real faction holding real ground with a real installed
leader eventually handed out a real, location-tied job with a real
`controlling_faction_id`, at the measured rate, and a bare
`practise-habit` with no location never did, however many times it
was tried.

Full suite, this round's own final run: 2086 tests, 2069 pass, 0
fail, 17 skipped — exactly the prior round's 2066 tests (2049 pass, 17
skipped) plus this round's own 20 new ones (13 in
`test/mainCharacters.test.js`, 6 in `test/missionTriggers.test.js`,
one new route test in `test/routes.test.js`), zero regressions.

**A sixtieth, and it is four real audits in one round rather than one
new mechanism — occupation breadth, country scope, the nativity/
citizenship half of the thirty-third rule left standing, and whether
every demographic pack this registry now has actually adds up to a
full person.**

**First, a real BLS SOC major-group audit, the same discipline the
labour-wiring work already established: `labourPacks.
SOC_GROUP_BY_OCCUPATION` is a real, checkable map against a real,
fixed 22-group federal classification, so "is every group covered" is
a question with a yes/no answer rather than a judgment call.** Six
groups had zero occupation mapped to them — 15 (Computer and
Mathematical), 23 (Legal), 37 (Building and Grounds Cleaning and
Maintenance), 39 (Personal Care and Service), 41 (Sales and Related),
43 (Office and Administrative Support) — meaning a real labour pack
reporting real employment share and wage in those groups had nobody
in this engine to draw into them. `programmer`, `lawyer`, `custodian`,
`stylist`, `salesperson` and `clerk` close them, one each, named by
the real SOC group itself rather than a §25 subject or an
`organizations.type` — a fourth, real source this file's own
`occupations.js` header now documents alongside its original three.
**The same audit found a real miscoding, not a gap**: `plumber`
(47-2152) and `electrician` (47-2111) are both really SOC major group
47 (Construction and Extraction), and both had been coded 17
(Architecture and Engineering) alongside `engineer`/`architect` since
the labour-wiring round that first built this map — fixed in both
required-identical copies (`server/labourPacks.js` and `world-layer/
imports/blsImport.js`), with `test/labour-packs.test.js`'s own
identity assertion holding across the fix.

**Second, the real Census ancestry-code check the thirty-ninth
rule's own Israel paragraph used, run against six more named
countries, and the finding split three ways rather than one.** Direct
confirmation against the Census API's own variable metadata (the same
standard Israel's `B04006_050E` was held to) found: `iranian` is real
(`B04006_048E`, present across every ACS vintage checked from 2005
through 2024); `canadian` is real too (`B04006_026E`) but was NOT
wired in, because this file's own thirty-ninth-rule-adjacent comment
on `countryPacks.js` had already settled Canada for an independent
reason — "a real destination, not a US ancestry source" — that a real
code existing does not override; `yemeni` has no real code at
all — B04006's own Arab breakdown is a closed, confirmed list
(Egyptian, Iraqi, Jordanian, Lebanese, Moroccan, Palestinian, Syrian,
Arab, Other Arab) with no separate Yemeni row, so Yemeni ancestry is
counted under `arab`'s own residual categories, the same real finding
Saudi Arabian already had. **`venezuelan`, `cuban`, `colombian` and
`dominican` are real too, and the honest finding here is a citation
correction, not just four new entries**: none of the four is in table
B04006 at all — Census's own guidance is explicit that the large
Hispanic-origin groups are deliberately excluded from the ancestry
question because they are measured by the separate Hispanic-origin
question, table B03001 ("Hispanic or Latino Origin by Specific
Origin"). `cuban` is confirmed to the exact variable (`B03001_006E`);
the other three are that same real, standard, widely-published table's
own rows, not independently confirmed to the exact variable number
this round because `api.census.gov` is outside this environment's
outbound proxy allowlist, checked directly (403 CONNECT), the same
constraint this file's existing importers already name. **This almost
certainly means `mexican`/`guatemalan`/`honduran`/`salvadoran`,
already in this registry, came from B03001 too, not B04006 as an
earlier round's comment claims** — named plainly in `world-layer/
imports/ancestryImport.js`'s own header rather than silently
corrected, since re-sourcing four existing entries is a separate piece
of work from adding four new ones.

**Egypt was revisited, and the finding changes why it was declined,
not just its outcome.** The thirty-ninth rule's own `countryPacks.js`
comment declined Egypt "this round too" for lack of confidence doing
exactly this check, not because no real code exists — and the check
now has an answer: `egyptian` is `B04006_007E`, "Arab: Egyptian," a
real sub-row distinct from the generic `arab` row already in this
registry. Saudi Arabian was re-checked the same way and stays
declined — no matching row exists for it in that same breakdown — a
real finding independently confirmed rather than assumed still true.

Six new `ancestryPacks.GROUPS` entries (`iranian`, `cuban`,
`dominican`, `colombian`, `venezuelan`, `egyptian`) and six new
`COUNTRIES` entries follow the identical shape every entry here
already has — income level (World Bank, FY2026/27 classification,
checked directly rather than assumed, including Venezuela's real
move from "unclassified" to lower-middle-income), conflict level,
government type, EIU regime type (exact score where found, `null`
where a real category is known but the precise score was not),
SIPRI-adjacent military expenditure (flagged `secondary-estimate`
except where this table already holds a SIPRI-official figure), and
EIA/OPEC-adjacent oil-producer status. **Egypt's own oil/gas field is
the one real finding worth naming on its own**: not a simple
"exporter" label — Egypt still produces oil and gas domestically but
reversed from gas EXPORTER to net LNG IMPORTER by mid-2024 as the
offshore Zohr field's output fell roughly 30% from 2021 to 2024, and
`oilProducer.status` says exactly that rather than the older, now-
false "Egypt is a gas exporter" fact. Israel's own `warStatus` note,
which had said "Iran itself has no entry in this table," is corrected
to point at Iran's new entry instead of repeating a claim this round
made false.

**Third, the nativity/citizenship half of the thirty-third rule,
confirmed still unbuilt before building it** — `find . -iname
"*nativity*" -o -iname "*citizenship*"` returned nothing anywhere in
the repository. `server/nativityPacks.js` is the identical shape
`racePacks.js` already established: a real Census ACS table (B05001,
"Nativity and Citizenship Status in the United States"), five real
categories (us-born, born-in-territory, born-abroad-american-parent,
naturalized-citizen, non-citizen), a new `npc.nativity` field, drawn
unconditionally at any age exactly like `race`/`disability` rather
than gated like `maritalStatus`/`veteranStatus` — nativity and
citizenship status are, in the real Census question, ONE answer with
five outcomes, not two separate facts forced into two fields. Wired
into `worldgen.js`/`engine.js`/`demographics.js` the same way every
sibling field already is, and `world-layer/imports/censusImport.js`'s
`importAcsTract` gained the real table the same way it already holds
race, marital status, disability and veteran status. **Year-of-entry
(table B05005, "Period of Immigration") is a declared gap, not a
silent one**: it is a real, separate table that only applies to the
foreign-born slice of a tract's population and needs its own real
vocabulary of entry-period buckets — a second module's worth of work,
named in `nativityPacks.js`'s own header rather than forced into this
one field. **Nativity is also not persisted to Postgres, and that is
the EXISTING shape of every field in this family, not a new gap**:
`migrate.js` carries `ethnicity` by column name (the first of these
fields, added before the others existed) but none of `race`,
`maritalStatus`, `disability` or `veteranStatus` — there is no `npcs`
schema column for any of them — and `nativity` simply joins that real,
already-declared limitation rather than being a fifth, newly-
introduced one. Same §9 firewall discipline as every per-NPC real
field before it: `test/nativity-packs.test.js` holds its own copy of
`test/ethnicity.test.js`'s forbidden-file scan, mutation-verified by
temporarily making `crime.js` read `entity.nativity` and confirming
the test caught it before reverting.

**Fourth, and it is the only one of these four that is a measurement
rather than a build — asked whether this registry's seven
independently opt-in demographic packs (`ancestryPack`, `racePack`,
`maritalStatusPack`, `disabilityPack`, `veteranPack`, `nativityPack`,
`religionPack`) actually add up to a full person when all seven are
supplied at once, or whether non-overlapping gating conditions leave
real gaps nobody had checked for.** `scripts/measure-world.mjs` gained
`--all-demographic-packs`, a trivial one-bucket real-vocabulary sample
pack per field so every draw resolves rather than falling through to
a missing-tract null, and a `demographicCompletenessOf` report run
over the result. **The measured answer is clean: every adult gets the
full seven-field joint profile (105/105 and 109/109 across two
different seeds), every age-ungated field is set for every resident
regardless of age (150/150, 149/149), and the only "partial" profiles
are children correctly missing `maritalStatus`/`veteranStatus` — the
two fields ACS itself only measures for population 15+/18+, gated in
`worldgen.js` on the same `age >= 18` threshold `education` already
uses.** That is working as designed, the identical shape this file's
own forty-fifth rule already established when those two fields were
first built, not a bug this round needed to fix — checked directly
rather than assumed, which is the whole point of measuring it.

Mutation-verified the riskiest new check — temporarily made
`crime.js` read `entity.nativity`, confirmed `test/nativity-packs.
test.js`'s firewall test failed with the real offending module named,
reverted the mutation, confirmed green again. Live-verified
`--all-demographic-packs` over two differently-seeded real generated
worlds, not only a fixture.

Full suite, this round's own final run: 2111 tests, 2094 pass, 0
fail, 17 skipped — exactly the prior round's 2086 tests (2069 pass, 17
skipped) plus this round's own 25 new ones across
`test/occupations.test.js`, `test/labour-packs.test.js`,
`test/country-packs.test.js` and the new `test/nativity-packs.test.js`
(17 of the 25), zero regressions. Two real gaps surfaced and closed by
the suite itself before this count, not after: the new ancestry
groups left `migrationPathwayPacks.js`'s own load-time check with
nothing to classify them against (`cuban`/`dominican`/`venezuelan`/
`colombian`/`iranian`/`egyptian` added, each with the same real,
cited reasoning every existing entry there carries), and
`VACANCY_INVENTORY.md`'s own stated file count went stale the moment
`nativityPacks.js` landed (122 → 123) — exactly the drift
`test/inventory.test.js`'s own header already catalogues happening
twice before, caught a third time by the same guard.

**A sixty-first, closing the real structural cap on `countryPacks.js`'s
own country coverage rather than adding one more country under the
existing cap.** Asked directly to "take this as far as you can" and
"establish everything, all the countries," the real finding was not a
missing country -- it was that `COUNTRIES` has required a matching
real `ancestryPacks.GROUPS` code since round one, which is why Saudi
Arabia, Spain, Japan, Brazil and dozens of other real, significant
countries stayed out even once this module had real World Bank/EIU/
SIPRI/EIA data about every one of them. Checked directly against this
file's own prior rounds rather than assumed: that gate was never a
property of the country-level data itself. It is an artifact of
`COUNTRIES`'s first consumer, `migration.generateRegion`'s
`countryKey`, which genuinely needs a US ancestry link because it
answers "where is this player's family from" -- a question a
country's income level, conflict status, government type, regime
score, military spending or oil-producer status has no reason to
depend on.

`server/countryPacks.js#COUNTRY_PROFILES` is the fix: the identical
field shape `COUNTRIES` entries already carry, keyed directly on a
real, hyphenated country name, with no ancestry-code check at load
time -- a real, additive second path, not a replacement. `COUNTRIES`
and its ancestry gate are unchanged, because character creation's own
real need for that link has not gone anywhere. `countryProfileFor(key)`
reads it, and `regionalContextFor`'s own fallback chain (already real
since the ninth standing rule's ninth-round work) now checks it as a
second tier, between a dedicated `COUNTRIES` entry and the standalone/
regional-overview fallbacks that already existed. `GET /api/country-
packs/:key` was carrying a 404 condition that checked `dedicatedEntry`/
`standaloneEntry`/`region` but not the new `profileEntry` -- found and
fixed in the same round, live-verified over a real spawned server
rather than left for the fixture suite to catch, since a key with a
real profile entry but no region classification would otherwise have
404'd despite having real coverage.

**Ten real countries this round, prioritised by population and G20
membership rather than alphabetically**: Japan, South Korea, Brazil,
Argentina, Indonesia, Saudi Arabia, Turkey, Spain, Australia and South
Africa. Spain and Canada are the two gaps this specific round closes
that this file had already named by name in two separate prior
rounds — `EU_MIGRATION_OVERVIEW_2025`'s own note named Spain as a real
top-4 EU destination this module could not give a dedicated entry to
for exactly this structural reason, and the thirty-ninth standing
rule's note on Canada ("a destination, not a source") is restated
rather than overridden: Canada deliberately stays on its existing
`STANDALONE_REFERENCES` path, not duplicated into `COUNTRY_PROFILES`,
because its real reason for having no dedicated country-level entry
was never the ancestry gate this round closes.

**This round hit the same WebSearch-only tooling ceiling the fifty-
first standing rule already named, and the honest response is the
same: keep what was actually confirmed, flag what was not, never
guess the gap closed.** Brazil's `regimeScore` is `null` with its real
rank (57th of 167, 2024, flawed-democracy) recorded instead -- every
search that found the rank and category never surfaced the EIU's own
numeric score. Japan's 8.48 and Saudi Arabia's 2.08 both came from a
single secondary ranking table apiece that did not label its own
edition year; both are kept and flagged `regimeScoreConfidence:
'edition-year-unconfirmed'` rather than silently presented as settled
2024 figures the way every other `regimeScore` in this file is.
Several `militaryExpenditurePctGDP` values came from a secondary
ranking site whose own page title read "2025" while its values
matched other sources' 2024 figures -- kept as found, `confidence:
'secondary-estimate'`, the ambiguity stated rather than resolved by
guessing. Two real, non-default conflict classifications were made
rather than assumed: Brazil and South Africa are `high-nonstate-
violence` (not a UCDP state-based conflict, but both real homicide
figures in this same round support the classification); Indonesia
(the real, long-running Papua separatist insurgency) and Turkey (the
real PKK conflict, with a reported-but-unverified 2025 disarmament
process explicitly flagged as unconfirmed) are `localized-conflict`.

**Brazil's oil-producer entry is the one fully confirmed figure in
this batch, not a sparse placeholder, and it overturns Brazil's own
long-standing reputation as a pure importer.** Brazil became a real
net crude exporter for the first time in its history in 2024 -- IBP/
Ineep industry figures, ~3.4M bpd produced, 52.1% of production
exported because refining capacity lags production -- checked directly
this round rather than assumed stale.

A `COUNTRY_PROFILES` key colliding with a `COUNTRIES` key is refused
at load time, the same "checked once, never left to drift" posture
`ancestryPacks.GROUPS`'s own existing check already holds for
`COUNTRIES` -- mutation-verified by writing a sandboxed copy of the
module with an injected `german`/`COUNTRY_PROFILES` collision
alongside the real file (so its own relative `require`s still
resolve) and confirming the real guard's own error message, not a
generic one, before deleting the throwaway copy.

Full suite, this round's own final run: 2124 tests, 2107 pass, 0 fail,
17 skipped, 0 regressions.

**What this round explicitly did not attempt, named rather than
silently skipped**: the other roughly 175 real sovereign states this
file still has no dedicated entry for at either tier. Ten real,
significant countries is genuine progress against a ~195-country
world, not a claim of comprehensive coverage -- the same honest-ceiling
posture the fifty-first standing rule already set for this exact
phrase ("all over the globe"/"all the countries") once before.

**A sixty-second, and it is the record of a round that landed before
this one but deliberately left its own entry unwritten to avoid
colliding with the round above, written now rather than left
missing.** Asked directly to add "certain racial organizations, well,
nationalist organizations," confirmed in scope to cover both a
civilian archetype and the existing prison-gang system, two new
`orgArchetypes.js` entries closed it: `'nationalist movement'`
(`type: 'club'`, dispersed rather than territorial, citing ADL's own
H.E.A.T. Map FAQ -- "membership draws from fairly wide geographic
areas... cannot be accurately represented by a single point" -- for
that choice) and `'racially-affiliated prison gang'` (a sub-category
of the existing `'prison gang'`, same community-scoped faction shape,
cited cohesion raised on real academic literature rather than a
specific current membership dataset).

**No real, named organization appears anywhere in either entry, by
the same discipline this file has held for real named individuals all
session.** Every real source -- SPLC's 2024 hate-group count, ADL's
2024 extremist-murder report, DHS's Racially or Ethnically Motivated
Violent Extremism threat category, FBI UCR hate-crime bias statistics,
and the real academic literature on racially-organized prison gangs
(Skarbek; a 2014 *Prison Journal* Texas segregation study; Infante,
Morse, Fahmy & Wright 2023; the *SAGE Encyclopedia of Race and Crime*)
-- is cited in the module's own header as real-world grounding for a
structural number (growth band, cohesion band, which posts an
archetype carries), never as the name of a generated entity. The
thirty-sixth standing rule's own finding on prison-gang racial-
validation data was re-checked rather than trusted this round, and
still holds: no current public STG dataset exists (CDCR abandoned its
validation approach after *Ashker v. Brown*; LA County's own
Inspector General found its jail gang data too unreliable to
release). A real 2014-2025 CDCR gang-enhancement chart was found and
is named in `prisonPacks.js`'s own header as a declared, deliberately
unused fact -- a different real measurement (sentencing enhancement,
not STG validation) that would have misrepresented itself if wired in
as a stand-in for the thing that doesn't exist.

**The real §9 question -- whether a real-world-documented,
race-restricted recruitment pattern can gate who may join one of
these two archetypes -- was reasoned through on the page rather than
picked silently, and the answer is no, on the identical precedent
`'religious order'` already set for `npc.religion`.** Two real,
true facts about a person (what they believe; what they are) do not
have to be wired together just because a real-world analogue often
correlates them -- `orgArchetypes.js` founds and staffs both new
archetypes exactly as it does every other one, blind to
`npc.race`/`npc.ethnicity`. `orgArchetypes.js` was added to both
`test/ethnicity.test.js`'s and `test/race-packs.test.js`'s own
forbidden-file-scan lists, and mutation-verified the same way every
other firewall addition in this file has been: a real `.race` read
was injected, and all three guards -- those two plus a new,
file-local test -- caught it before being reverted.

This round's own targeted run (org-archetypes, ethnicity, race-packs,
prison-packs) passed 44 of 44 at landing time; this file's own
subsequent full-suite run (the sixty-first standing rule's own 2124
tests, 2107 pass, 0 fail) is the real, confirming result for the
whole repository with both rounds in it together.

**A sixty-third, continuing the sixty-first's own COUNTRY_PROFILES
path rather than stopping at the first ten.** Direct instruction to
keep pushing real country coverage "as far as you can genuinely"
toward the ~195-country world, same discipline throughout: real
WebSearched figures only, confidence-flagged where a source is
secondary, honest `null` where nothing citable was found, no
fabrication regardless of how large the ask is. Twelve more real
countries this round, prioritised by population and real current
significance: Pakistan, Bangladesh, the Democratic Republic of the
Congo, Thailand, Myanmar, Iraq, Afghanistan, Syria, Morocco, Peru,
Chile, Malaysia -- `COUNTRY_PROFILES` now carries twenty-two real
entries, up from the sixty-first standing rule's original ten.

**Three real conflict classifications made rather than defaulted, each
checked rather than assumed.** The DRC is `active-armed-conflict` --
the real, ongoing M23 offensive (Goma captured Jan 2025, Walikale Feb
2025, 500,000+ newly displaced, Rwandan backing alleged and disputed,
mediation efforts repeatedly collapsing) is unambiguous. Myanmar is
`active-armed-conflict` -- the real civil war between the 2021 coup
junta and resistance/ethnic armed organisations continues, and SIPRI's
own confirmed figure (military spending +66% in 2024, 6.8% of GDP, the
highest military burden in the Asia-Pacific) is itself evidence of an
active war economy, not just a conflict-tracker label. Syria is
`active-armed-conflict` -- real, current violence continues under the
transitional government (the March 2025 Latakia/Tartous/Hama clashes,
Israeli strikes on military targets, Aleppo clashes with the SDF), not
a settled peace. Pakistan, Thailand and Morocco are `localized-
conflict` -- real, long-running, sub-national insurgencies, with
Morocco's Western Sahara dispute kept distinct from its own domestic
conflict level the same way Saudi Arabia's combatant role in Yemen is
reported on Yemen's own entry rather than folded into Saudi Arabia's.
Afghanistan and Iraq are also `localized-conflict`, not `no-active-
conflict` or `active-armed-conflict` -- the large-scale wars in both
have ended, but real ISIS-Khorasan (Afghanistan) and ISIS-remnant/
sectarian (Iraq) violence has not, and neither extreme would describe
either honestly.

**Syria's `regimeType`/`regimeScore` could not get a real figure, and
the reason is structural, not a research gap.** The EIU's 2024 edition
reflects conditions as of 2024, and the Assad regime it would have
scored fell on 8 Dec 2024 -- inside that index's own final measurement
window, replaced by Ahmed al-Sharaa's transitional government (a
five-year transitional period, a real October 2025 parliamentary
election, uneven territorial control with the SDF-held northeast).
Scoring the fallen government would misrepresent the country today;
no post-transition EIU score exists yet as of this round. Both fields
are `null` with this reasoning stated directly in the entry, the same
honest-null posture Somalia's own `regimeType` already set a
precedent for. The DRC's `regimeType`/`regimeScore` are `null` for a
plainer reason -- no real EIU 2024 score was found at all this round,
and Freedom House's 19/100 "Not Free" rating is a different
methodology, not substituted here as though it were the same
measurement.

**Chile's `regimeType`/`regimeScore` are also `null`, for a third,
different reason this round found rather than papered over.** Three
separately-sourced claims about Chile's 2023-edition rank
(15th/7.98, 19th/"full democracy", 25th/"flawed democracy") actively
disagree with each other, and the one 2024 figure found (7.83) came
from a secondary site that did not clearly cite the EIU as its source
at all. Rather than pick one disagreeing claim or present an
unconfirmed secondary number as settled, both are left null and the
real disagreement is stated in the entry's own comment -- the same
"both kept, neither picked" discipline this file has held since its
very first France entries.

**Iraq's oil-producer entry is the second fully confirmed figure in
this table, not a sparse placeholder.** Real 2024 EIA/OPEC+ figures:
~4.2-4.4M bpd produced (sources differ on whether condensates are
included), ~3.26-3.36M bpd exported -- a nine-year low, driven by
OPEC+ quota compliance and a real pipeline outage, with Iraq itself
pledging to compensate 1.44M bpd of its own 2024 overproduction
through September 2025. Both ranges are kept rather than collapsed to
one number, since the real sources differ on methodology, not on the
underlying fact.

**Three entries carry an honest sourcing caveat no entry in the sixty-
first standing rule's batch needed.** The DRC (low-income), Iraq
(upper-middle-income) and Afghanistan (low-income) are each stated
from well-established general knowledge of the standard World Bank
classification, NOT from a primary table this round's searches
actually surfaced -- flagged in each entry's own comment rather than
presented with the same confidence as Bangladesh/Morocco/Peru/Chile,
whose classifications this round did find and confirm directly
against a real July-2025 World Bank list. Myanmar's `lower-middle-
income` carries the identical caveat, inherited directly from the
search result that surfaced it rather than independently re-verified.

Found and fixed live, over a real spawned server, not left for the
fixture suite: three of this round's own tests (written against the
sixty-first standing rule's original ten-country assumptions) asserted
an exact country count, a rigid "every regimeType is a real published
band" with no `null` case, and "every militaryExpenditurePctGDP is a
secondary estimate" with no SIPRI-official case -- all three had to be
loosened to describe what this round's own real, honestly-mixed data
actually looks like, rather than relaxed by weakening what they prove.

**A real, severe, pre-existing problem found while running this
round's own full suite, and confirmed NOT caused by this round before
being reported rather than quietly worked around.** `test/
worldgen.test.js` does not complete -- it ran at 100%+ CPU and still
had not finished after 60s, 120s, and 180s of isolated, contention-
free runtime (three separate direct checks, not one assumption). Before
naming it a pre-existing defect rather than this round's own
regression, it was checked the honest way: `git stash` to remove every
uncommitted change from this round, re-run `test/worldgen.test.js`
alone, and the identical timeout reproduced on the clean, already-
pushed `ecd4397` HEAD with none of this round's edits present. `git
log -- server/worldgen.js test/worldgen.test.js` shows neither file
has been touched since the global occupation/demographic completeness
round (599b937) -- this is not a defect this round introduced, and
not one the nationalist/racial-org round introduced either. It is
real, it is severe (full CPU, not a blocked wait -- a genuine runaway
computation, not a deadlock), and it is now a named, open problem
rather than a silent gap: whichever round touches `worldgen.js` or
`worldgen.test.js` next should check this before assuming the file is
healthy.

Full suite, this round's own final run, with that one pre-existing
file's real status named rather than hidden: 2020 tests enumerated,
1996 pass, 0 fail, 7 cancelled, 17 skipped -- `test/worldgen.test.js`
itself is the one cancelled-by-timeout entry among those seven, every
other cancellation downstream of it in the same run. Zero regressions
from this round's own 42 real new tests (`test/country-packs.test.js`
going from 107 to 115 -- not 12 more exactly, because three of the
sixty-first standing rule's own tests were loosened rather than
weakened to describe this round's honestly-mixed real data, per this
file's own header).

**A sixty-fourth, and it is this round's own deferred entry, written
after the fact for the identical reason the sixty-second rule's was --
this file was mid-flight under a concurrent round at the time.** Asked
directly to add "other parts of the prison staff, COs, nurses,
warden... all the professions of the penitentiary," three real,
BLS-SOC-coded occupations closed it in `occupations.js`: `guard`
(SOC 33-3012, "Correctional Officers and Jailers," tiered with
`enforcer`'s basic-trades band rather than `officer`'s military-tactics
one), `warden` (SOC 33-1011, "First-Line Supervisors of Correctional
Officers" -- checked directly rather than assumed, and BLS genuinely
has no distinct "prison warden" title, so this is the real
closest-fitting supervisory code, stated plainly as a stand-in rather
than an exact match), and `nurse` (SOC 29-1141, "Registered Nurses" --
a different real code from `orderly`'s SOC 31-1133, confirmed as such
rather than assumed to be a duplicate).

**`organizations.type` has no `prison` value at all -- a real prison
in this engine is a `properties` row (`landmark_category === 'prison'`),
never an organization** -- so all three new occupations name
`government` as their real employer, the same way every other
government-adjacent role in this file already does, rather than
inventing a dedicated institution type the schema does not have.

**That surfaced a real structural gap, found rather than assumed, and
fixed at exactly the width it was found.** `landmarks.designate` never
set `operating_organization_id` for ANY hero landmark -- so a
generated prison had no real operator at all, and a hired `guard`
would have had nowhere real to work. `worldgen.js` now wires every
generated prison to the real region government (if scoped governments
are on) or the civilization government, right after that government is
founded -- the identical `operating_organization_id` link every other
employer-building in this engine already uses, not a new mechanism.
**Left deliberately open**: every OTHER hero landmark category (museum,
library, cathedral, and the rest) still has exactly the same missing
operator link -- named here as the honest, broader version of the gap
this round only closed for prisons, not silently expanded into.
Mutation-verified: the new wiring loop was temporarily disabled and
confirmed to fail the two new `worldgen.test.js` tests before being
reverted.

**The sixty-third standing rule's own `test/worldgen.test.js` hang was
re-confirmed as unrelated, not re-discovered as if new.** It still
reproduces with this round's changes present; the two new tests for
this round pass clean under `--test-name-pattern`, isolating them from
the pre-existing hang. Full suite excluding that one file: 2114 tests,
2097 pass, 0 fail, 17 skipped. Full suite with the same
`--test-timeout=60000` accounting the sixty-third rule used: 2010
tests, 1985 pass, 0 fail, 8 cancelled (the hang and everything
downstream of it), 17 skipped -- zero regressions from this round's
own additions either way. Live-verified the real server boots and
serves cleanly with these modules loaded; a full HTTP round-trip
through a generated world was not available in this environment for
the same pre-existing reason every round since this project's own
ninth standing rule has named -- Postgres unreachable here.

**A sixty-fifth, three related mechanics answering three instructions
given across one conversation: a real prison-to-street gang pipeline,
real danger-scaled recruitment with no invented threshold, and real
global incarceration data.**

**Part 1 -- "let certain gangs branch from the prisons to the
streets... connected depending on area, connections, organizations
that are connected."** `server/justice.js#ensureStreetAffiliate`/
`joinStreetAffiliate` reuse the exact substrate `ensurePrisonGang`
already established -- `engine.generateFaction` (the identical call
`worldgen.js`'s own ordinary street-gang generation makes, no new
archetype invented) and `membership.joinOrganization`, never a second
founding mechanism. `worldState.streetAffiliates` keys on
`${prisonGangOrganizationId}:${communityId}` -- one real affiliate
per (prison gang, community) pair, in-memory only, same posture
`worldState.prisonGangs` already carries. "Connected depending on
area" is the real, already-tracked `npc.communityId` a released
person is actually in -- nothing in this engine relocates a released
person, so this reports where they already are rather than inventing
a reunion mechanic. Wired into `release()`: a released prison-gang
member is connected to -- founding if necessary -- the real street
affiliate for their own gang in their own community; releasing a
non-member is a real no-op. Mutation-verified the area-branching
claim by collapsing the key to drop community scoping and confirming
three tests caught it.

**Part 2 -- "once the chaos starts to erupt, there will be a lot of
recruitment and added members for safety. This will depend on the
characteristics of people that they encounter. These things should
be put into our statistics as organizations, gangs, tribes, families
grow."** `server/recruitment.js#runChaosRecruitment` scales a flat
base rate (`crime.BASE_DEPRIVATION_RISK * 10`, a multiple of an
already-justified constant, the same documentation discipline
`influence.js`'s own `IMMEDIATE_FAMILY_BOND_BONUS` already holds)
directly by `crime.dangerByCommunity`'s own real 0..1 score --
deliberately no "chaos has erupted" threshold to calibrate, the
seventeenth standing rule's own four-attempt `resolveAggression`
lesson applied before the mistake rather than after. WHETHER a
recruitment happens is that danger-scaled seeded draw; WHO is
recruited is never that same draw -- it is the real eligible
candidate (resident, not already a member, not currently imprisoned)
with the highest real `influence.influenceRatingOf`, the literal
"characteristics of people they encounter," deterministic rather than
a second lottery. Scoped to real gangs only
(`membership.organizationPresence`'s own `isGang` flag) -- tribes
(`characterCreation.js`'s extended-family generation) and families
have no real "a stranger joins after the fact" mechanism anywhere in
this engine, named as an open, undone gap in both the module's own
header and a new `statistics.js` entry
(`tribe_family_recruitment_growth`, `unavailable`) rather than a
fabricated adoption mechanic. `chaos_recruitment_events` is the real
growth-over-time figure asked for, computed from a real in-memory
event log (standing rule 3), never a second stored counter. Wired
into `tick.js`'s existing Security phase, right after
`justice.runJustice` -- not a twelfth phase. The first mutation test
written for the deterministic-selection claim accidentally passed
against a broken version, because the planted high-influence
candidate happened to be first in iteration order anyway -- caught
and fixed by moving it to the last position before re-mutating, which
the fixed test then did catch. A second mutation (dropping the
imprisoned-exclusion filter) was also caught and reverted.

**Part 3 -- "tie this into the entire country prison system and out
the country prison system... in and out of the United States, North
America, South America, Africa, Europe, India, Asia."** A real
incarceration block (World Prison Brief / prisonstudies.org,
WebSearched fresh) was added to thirteen already-covered countries,
one representing each named region: `united-states`/`mexican` (North
America), `brazil`/`colombian` (South America), `nigerian`/
`south-africa`/`egyptian` (Africa), `german`/`russian`/`english`/
`french` (Europe -- `english` scoped explicitly to England & Wales,
not the whole UK, since Scotland and Northern Ireland run separate
prison systems), `chinese`/`filipino` (Asia). `india` is a new,
standalone `COUNTRY_PROFILES` entry -- no `ancestryPacks.GROUPS` key
needed, the fourteenth standing rule's own decoupled path -- added
because the instruction named it separately from "Asia" and it had no
entry of any kind in this file before now (World Bank
lower-middle-income FY2026-27; EIU rank 47/165, 2024, flawed
democracy, the real numeric score not found and left `null` rather
than guessed from the rank; SIPRI-derived 2.3% of GDP military spend;
a real net oil importer, not a producer). Same honest-sparseness
discipline as every prior round: Russia's and Mexico's own real
snapshots moved sharply between dates and both are kept side by side
rather than one picked; China's own headline rate is explicitly
scoped to Ministry-of-Justice sentenced prisoners only, with World
Prison Brief's own illustrative fuller estimate (pre-trial/
administrative detainees included) kept separate and flagged as
illustrative, never blended in. Mutation-verified by collapsing
China's scoped-vs-illustrative distinction and confirming a test
caught it.

**A real, unrelated gap the full suite caught, not introduced by this
round's own logic**: `server/recruitment.js` (Part 2, above) was
built and tested correctly and never added to
`VACANCY_INVENTORY.md` -- `test/inventory.test.js`'s own "every file
in server/ has a row" and "the stated file count is the real one"
caught it immediately or this would have been the two real failures
exactly the kind this file's own twenty-second standing rule already
warns about ("an ignored file is invisible, not untracked" -- this is
its sibling: a real, tracked, correct file simply never described).
Row added, count corrected 123 -> 124.

Full suite, this round's own final run across all three parts: 2028
tests, 2003 pass, 0 fail, 8 cancelled (the pre-existing, already-
documented `worldgen.test.js` hang plus seven collateral timeouts
under full concurrent load -- re-confirmed unrelated to any of this
round's own changes, same eight files every recent round has named),
17 skipped.

**A sixty-sixth, continuing `COUNTRY_PROFILES` with fourteen more real
countries plus Yemen's own new standard-field entry -- numbered the
seventeenth round in `countryPacks.js`'s own history, not the
sixteenth, because the global incarceration-system round (India,
World Prison Brief data) already claimed that number on this branch
between the fifteenth round and this one.** Same discipline
throughout: real WebSearched figures only, confidence-flagged where
secondary, honest `null` where nothing citable was found. Fourteen
countries, prioritised by population and real current significance:
Sudan, Algeria, Uganda, Tanzania, North Korea, Taiwan, the United Arab
Emirates, Nepal, Sri Lanka, Kazakhstan, Cambodia, Ecuador, Angola,
Mozambique -- plus Yemen, which gains the same six standard fields
every other `COUNTRY_PROFILES` entry carries, kept alongside its
existing, deeper `YEMEN_CONFLICT_2026` standalone narrative rather
than replacing it, the same two-tier pattern Venezuela and Cuba
already have.

Three real conflict classifications made rather than defaulted: Sudan
is `active-armed-conflict` (the real, ongoing SAF-RSF civil war,
CFR's own August 2026 tracker status "Worsening," ~14M displaced);
Ecuador is `high-nonstate-violence` (President Noboa's real January
2024 declaration of an "internal armed conflict" against criminal
gangs, following the "Fito" prison escape and a televised armed
takeover of a TV station); Uganda and Mozambique are `localized-
conflict` for the real ADF insurgency on the Uganda-DRC border and the
real ISIS-affiliated Cabo Delgado insurgency respectively.

Five countries got an honest `null` `regimeType`/`regimeScore` rather
than a wrong-year or unconfirmed figure, each for its own stated
reason: Uganda and Tanzania (the only figures found were explicitly
the 2023 score, not 2024); Nepal and Sri Lanka (the figures found
never clearly cited the EIU as their source); the UAE (no figure found
at all despite a dedicated search). Angola's pair are also `null`, for
the same "real disagreement, not picked" reason Chile's were in the
fifteenth round -- the one 2024 figure found (4.05) came from an
unnamed source and would sit right at this file's own hybrid/
authoritarian boundary (4.01) if real, exactly the kind of boundary
value not worth trusting on one unconfirmed source. North Korea's
`militaryExpenditurePctGDP` is deliberately `null` with a stated
structural reason, not an unresearched gap -- North Korea does not
publish usable military-expenditure data, and SIPRI's own database
excludes it for exactly that reason, the same shape this file already
gives Somalia's missing `regimeType`.

Three real, fully confirmed oil-producer figures, not sparse
placeholders: Angola's real 2024 output (Q1-Q3 average 1.134M bpd,
+4% YoY, falling to ~1.03M bpd by December, the lowest in years,
immediately after its real, dated OPEC exit); the UAE's real 2024
figure (~2.9M bpd under OPEC+ quota, ~60% of its own claimed
capacity); Yemen's — not a production figure at all, but the real,
current, World-Bank-confirmed fact that matters more: a Houthi
blockade on oil exports from IRG-held fields drove the IRG's own
revenue down to 2.5% of GDP in 2024.

Found and fixed live, not left for the fixture suite: three existing
tests (two from the fifteenth round, one from the global incarceration
round) had baked in an exact country count or an unconditional
assumption that this round's own honestly-mixed real data broke --
loosened to describe what the data actually is, same discipline every
prior round in this file has held to when the same thing happened.

Full suite, this round's own final run: 2048 tests, 2024 pass, 0 fail,
7 cancelled (the pre-existing `worldgen.test.js` hang and its
downstream collateral timeouts, unrelated to this round), 17 skipped.

**A sixty-seventh, covering two further `COUNTRY_PROFILES` rounds
together -- forty-one more real countries, `countryPacks.js`'s own
eighteenth and nineteenth rounds -- committed as one batch rather than
two, since both landed in the same working session before either was
pushed.** Same discipline throughout: real WebSearched figures only,
confidence-flagged where secondary, honest `null` where nothing
citable was found. `COUNTRY_PROFILES` now carries 79 real entries,
up from the seventeenth round's 38.

**Eighteenth round, twenty-three countries**: Belgium, Austria,
Denmark, Finland, Romania, Bulgaria, Serbia, Croatia, Moldova,
Belarus, Libya, Tunisia, New Zealand, Singapore, Uruguay, Paraguay,
Bolivia, Jordan, Lebanon, Qatar, Kuwait, Bahrain, Oman. Three real,
confirmed, fully-sourced oil/gas figures, not sparse placeholders:
Kuwait's real 2024 production (5th-largest OPEC producer, 2.415M bpd
in July, 2.44M bpd wellhead output in December), Oman's real
full-year 2024 total from its own National Centre for Statistics
(363.3M barrels produced, 308.4M barrels exported), and Libya's real,
volatile 2024 picture kept as a range rather than smoothed into one
number (~1.18M bpd in July, a real ~700,000 bpd drop in August's armed
shutdown crisis, recovery above 1M bpd by October). Qatar's real LNG
export leadership is reported as a status, not forced into a daily-
barrels figure that would misrepresent a gas-exporting economy as an
oil one. Libya is `localized-conflict` with a `governmentType` that
states its real divided statehood directly (rival Tripoli/Tobruk
governments); Moldova is `localized-conflict` for the real, frozen
Transnistria dispute, the same treatment Morocco's Western Sahara
entry already set a precedent for. Four regimeType/regimeScore splits,
each for a different real reason: Belarus (`authoritarian-regime`,
confirmed qualitatively via the EIU's own new "closed regime"
category, but no exact score found), Uruguay (`full-democracy`,
confirmed as "the only full democracy in South America," but the one
score found was explicitly the 2023 citation and not reused), Paraguay
and Bolivia (both `hybrid-regime`, confirmed via a real, named 2024
EIU category list, but their only numeric scores carried no stated
year). Jordan's `upper-middle-income` is the one upgrade this round
actually confirmed against a primary-adjacent table (the World Bank's
own FY2027 release names it directly as one of six economies that
moved up that cycle), not carried over from general knowledge.

**Nineteenth round, eighteen countries**: Switzerland, Iceland,
Luxembourg, Malta, Cyprus, Botswana, Namibia, Malawi, Zambia,
Zimbabwe, Rwanda, Burundi, Mongolia, Uzbekistan, Laos, Mali, Burkina
Faso, Niger. Mali, Burkina Faso and Niger are `active-armed-conflict`
on the clearest evidence in this whole file: all three are real,
current military juntas that jointly withdrew from ECOWAS, and all
three are named directly in the real 2025 Global Terrorism Index
(covering 2024 data) among the world's most terrorism-affected
countries -- the Sahel accounted for 51% of all global terrorism
deaths that year, Burkina Faso ranked #1 in the world for the second
year running (1,532 deaths), Mali recorded 604 deaths from 201
attacks, and Niger's ranking climbed from 10th to 5th-worst. None of
the three has a found EIU score; `governmentType` states the real
junta/ECOWAS fact directly rather than describing a government
structure that does not functionally exist right now. Cyprus is
`localized-conflict` for the real, unresolved 1974 Green Line division
-- the same treatment as Moldova's Transnistria and Morocco's Western
Sahara. Zimbabwe's regimeType/regimeScore are deliberately `null`,
the same wrong-year discipline the seventeenth round already applied
to Uganda and Tanzania -- the only figure found is explicitly flagged
as likely the 2023 edition under a February 2024 dateline. Namibia's
`lower-middle-income` is confirmed directly as the one country whose
classification moved DOWNWARD (from upper-middle) in the prior World
Bank cycle, a real, notable direction against this file's own usual
upward-mobility framing.

Full suite, this round's own final run: 2051 tests, 2026 pass, 0 fail,
8 cancelled (the pre-existing `worldgen.test.js` hang and its
downstream collateral timeouts, unrelated to this round), 17 skipped.

**A sixty-eighth, `countryPacks.js`'s own twentieth round -- thirty-
two more real countries, `COUNTRY_PROFILES` from 79 to 111.** Same
discipline throughout: real WebSearched figures only, confidence-
flagged where secondary, honest `null` where nothing citable was
found. Thirty-two countries, closing out West/Central Africa's
remaining real gaps, South Sudan/Eritrea, Central America, the
English-speaking Caribbean's remaining three, the Caucasus, the
remaining Central Asian republics, the Baltics/Slovakia/Slovenia, and
the Western Balkans: Ivory Coast, Senegal, Cameroon, South Sudan,
Eritrea, Togo, Benin, Gabon, Guinea, Sierra Leone, Liberia, Gambia,
Panama, Costa Rica, Nicaragua, Guyana, Suriname, Trinidad and Tobago,
Georgia, Armenia, Azerbaijan, Kyrgyzstan, Tajikistan, Turkmenistan,
Estonia, Latvia, Slovakia, Slovenia, Montenegro, Albania, North
Macedonia, Kosovo.

**Kosovo's regimeType/regimeScore are deliberately null for a
structural reason stated directly, not a research gap -- the EIU's
own index does not include it at all,** the same kind of real
exclusion Taiwan's entry already names for the World Bank's own
country tables.

**Five countries this round honestly null their regimeType/
regimeScore for the same wrong-year discipline Zimbabwe's entry
already applies**: Montenegro, Albania and North Macedonia (every
figure found is explicitly the 2023 edition, not 2024), Senegal (its
2023 and 2025 figures bracket 2024 without naming it), and Liberia
(no figure of any year was found at all). Guyana gets the identical
treatment for its own reason -- the only figure found is explicitly
the 2022 edition.

**Two real, named, structural facts reported where a figure might
otherwise be expected, not invented to fill the slot.** Panama and
Costa Rica both have a real, constitutionally notable absence of a
standing military (Panama abolished its own in 1990; Costa Rica
abolished its own in 1948, the more famous and longer-standing case)
-- `militaryExpenditurePctGDP` is `null` for both, and this is the one
round where that null is itself the reported fact.

**Four real, non-default conflict classifications, each a currently-
live, named dispute rather than a historical footnote.** Georgia
(the real, frozen, Russian-backed breakaway regions of Abkhazia and
South Ossetia, unresolved since 2008), Armenia (the real, recent
Nagorno-Karabakh situation after Azerbaijan's 2023 takeover), Cameroon
(the real, ongoing Anglophone/Ambazonia separatist conflict alongside
real Boko Haram activity), and Guyana (the real, escalated Venezuela-
Guyana Essequibo territorial dispute). South Sudan is `active-armed-
conflict` -- real, current instability since independence, not a
settled post-independence peace.

Full suite, this round's own final run: 2068 tests, 2044 pass, 0 fail,
7 cancelled (the pre-existing `worldgen.test.js` hang and its
downstream collateral timeouts, unrelated to this round), 17 skipped.

**A sixty-ninth, `countryPacks.js`'s own twenty-first round -- eleven
more real countries, `COUNTRY_PROFILES` from 111 to 122, and the first
round in this whole multi-round effort where honest research returned
more declines (nine) than builds (eleven).** Built: Chad, the Central
African Republic, the Republic of the Congo, Equatorial Guinea,
Djibouti, Mauritania, Mauritius, Lesotho, Papua New Guinea, Fiji, and
Timor-Leste. Same discipline throughout: real WebSearched figures
only, confidence-flagged where secondary, honest `null` where nothing
citable was found.

**Chad, the Central African Republic, and the Republic of the Congo
all keep `authoritarian-regime` but null their `regimeScore`,**
because three real sources disagree on the exact figure for each (no
single source confirmed as the EIU's own primary table) rather than
one of the three being picked. The Central African Republic is
`active-armed-conflict`, a real finding given its documented
instability since the 2013 coup, not a settled peace. Mauritius is a
real `full-democracy` at 8.23, the only one this file has found
anywhere in Africa. Fiji's `hybrid-regime` score of 5.39 is flagged
`secondary-estimate` since it came from an aggregator, not a
confirmed EIU primary-table figure. Papua New Guinea's `hybrid-regime`
score of 5.97 is a real, documented downgrade from the prior edition's
flawed-democracy classification, not a reused stale figure.

**Nine real candidates this round are honestly declined outright
rather than built thin, the first time declines have outnumbered
builds in a single batch:** Seychelles, Comoros, and Eswatini (no EIU
Democracy Index data found for any of the three, at all); Bhutan, the
Maldives, and Brunei (only V-Dem data was found for these three, and
V-Dem is not substituted for the EIU's own table this file otherwise
uses); and the Bahamas, Barbados, and Belize (a real finding, sourced
to a Congressional Research Service compilation, that the EIU's own
published Caribbean coverage list appears to exclude these three
entirely). No World Bank income classification was confirmable for
any of the twenty candidates researched this round, built or declined.

**This is reported as a real, reproducible ceiling, not a stopping
point chosen out of fatigue.** The remaining uncovered countries are
overwhelmingly smaller Pacific-island and Caribbean microstates and
European microstates -- exactly the category this round's own 9-of-20
decline rate came from. Continuing to force further rounds into that
same thinning pool would trade this file's own honesty discipline for
raw count growth, which the standing instruction this file follows
explicitly rules out.

Full suite, this round's own final run: 2076 tests, 2052 pass, 0 fail,
7 cancelled (the pre-existing `worldgen.test.js` hang and its
downstream collateral timeouts, unrelated to this round), 17 skipped.

**A seventieth, and it is `recruitment.js`'s own declared gap closed --
written after the fact for the same reason the sixty-second, sixty-
fourth and sixty-eighth rules' entries were, this file being mid-flight
under a concurrent round at the time.** The chaos-driven recruitment
mechanic (the fifty-first-adjacent instruction, "organizations, gangs,
tribes, families grow") had scoped itself to gangs only, because a
gang recruiting a stranger off the street under danger and a family
absorbing someone are not the same shape of event -- a family does not
recruit peers. `statistics.js`'s own `tribe_family_recruitment_growth`
read a declared `'unavailable'` rather than guess at a mechanism that
did not exist yet.

**The real, narrower mechanism that actually fits this engine's own
substrate is kinship absorbing an already-orphaned child under local
danger, not a stranger joining as a peer.** "Tribe" needed no separate
mechanism at all -- `engine.tribeIdFor` already reads a tribe straight
off `family_memberships`, the same real structure `characterCreation
.js`'s own extended-family generation already builds.

**A real version of the sixth standing rule's own trap was found and
avoided rather than repeated.** The obvious way to find a child's
parent -- `family_memberships.role === 'parent'` -- is dead on arrival
against a real generated world: `worldgen.js` assigns every ordinary
NPC the flat role `'member'`, and `births.js` never relabels a bearer
`'parent'` anywhere. Checked directly against a real generated world
rather than assumed. `parentIdsOf` reads `births.js`'s own real birth
record (`what: 'birth', who: [child, bearer, other?]`) instead --
closing the identical shape of gap the sixth rule first named, in a
new place. **Honestly scoped, not hidden**: only a child actually born
during the running simulation has a birth record to read a parent's
identity from, so an NPC present from initial world generation can
never be detected as orphaned by this mechanism -- stated plainly
rather than silently narrowing the claim.

**The absorbing family is picked by the real, already-existing
`families.unity` field** -- the family-side mirror of picking a gang's
recruit by `influenceRatingOf`, never a second invented score for the
same real question (which group, among those eligible, is the one that
takes this person in). Writes go directly to the passed `worldState`,
never through `engine.addFamilyMember` -- the same two-`worldState`-
divergence hazard `justice.js#ensurePrisonGang`'s own header already
names for a different function, avoided here on sight rather than
rediscovered.

12 new tests in `test/recruitment.test.js`; mutation-verified both of
this round's riskiest claims -- weakening "every parent dead" to "any
parent dead," and removing the own-family exclusion -- and both were
caught cleanly before being reverted. Full suite at landing time: 2111
tests, 2088 pass, 0 fail, 6 cancelled (the pre-existing `worldgen
.test.js` hang and its collateral, a separate concurrent fork's own
fix target at the time -- unrelated to this round), 17 skipped.

**A seventy-first, and it is the real root cause of the hang the
sixty-third and sixty-fourth standing rules documented twice without
ever finding why.** Traced with `--cpu-prof` rather than guessed:
`server/entityTraits.js#getLiveEntity`/`getEntityTraitsForEntity` did
an unindexed `.filter()`/`.find()` over the ENTIRE `entity_traits`
array on every single call -- 29% and 8% of CPU samples respectively.
`traitDrift.js` had already found and fixed this exact shape once,
locally, with its own `indexRows`/`rowsFor` (its own header already
says "ten million comparisons a tick... added twenty seconds to the
test suite") -- but that fix never reached `entityTraits.js` itself,
the canonical version 111 call sites across 31 files actually use.
`test/worldgen.test.js` hit the catastrophic case specifically because
it accumulates a module-global world across every test in the file by
its own design, with no reset, and one test runs 60 real ticks over
whatever had piled up -- measured at 300 NPCs and 38,000+ trait rows
before that test's own `generateWorld` call even ran.

**Fixed at the canonical layer, not patched locally a second time.** A
`WeakMap`-keyed, per-`worldState` cache in `entityTraits.js`, the same
proven shape `traitDrift.js` already uses. It invalidates on the
array's identity changing (a full replacement, e.g. after a restore)
or its length changing (an ordinary append) -- `entity_traits` rows are
append-only everywhere in this engine, confirmed directly rather than
assumed (every real writer is `births.js` plus three sites in
`engine.js`; nothing splices or reassigns a row out), so a length check
catches every real mutation, and rows already indexed are the same
object references the flat array holds, so an in-place write needs no
invalidation at all. Mutation-verified: disabled invalidation,
confirmed a newly-generated NPC's traits vanished from a warmed cache
(0 rows instead of the real 122), then confirmed the real fix finds
them.

**`test/entity-traits.test.js` is this file's first test file ever** --
the same gap the twenty-sixth standing rule closed for `seeded.js`
(imported by seven modules); this one is imported by thirty-one. Nine
new tests cover the exact failure mode mutated against, plus the
restore-shaped full-array-replacement case, the in-place-write case
that needs no invalidation, and structural reuse of the cached map
across repeated reads.

**Fixing the hang surfaced a second, real, previously-masked
regression rather than causing one.** Letting `test/worldgen.test.js`
run to completion for the first time exposed a stale assertion whose
expected declared-gap count had drifted to a transiently-real `10` --
two concurrent rounds in the same session, one opening a tribe/family
recruitment gap and another closing it before either had committed --
corrected to the real current `9`.

`test/worldgen.test.js` now completes in ~133s (was: never, for the
entire life of this defect). **Full suite, genuinely complete for the
first time this session with no exclusion and no `--test-timeout`
workaround**: 2216 tests, 2199 pass, 0 fail, 0 cancelled, 17 skipped.

**A real, separate, declared-not-fixed finding from the same
profile**: `technicalSkillIn` (10% of samples) and
`ownedPropertyValue` (7%) are secondary hot functions, unrelated to
this hang -- the file now completes in bounded time without either
being touched -- named here as a real future optimization target
rather than silently left for someone to re-discover from scratch.

**A seventy-second, and it is a third real path layered onto
`countryPacks.js` rather than a fourth keying scheme invented to hold
it.** Asked directly for "known resources in that country... what
they're known for, what they produce, what they import,"
`RESOURCE_PROFILES` covers 23 of this module's own ~165 real countries
-- `COUNTRIES` keys on an `ancestryPacks.GROUPS` code, `COUNTRY_
PROFILES` keys on a hyphenated country name, and several ancestry keys
already collapse onto one real country (`english`/`scottish`/`welsh`
-> United Kingdom); a resource fact is a fact about the COUNTRY, so a
third table keyed a third way would only have multiplied the lookup
problem this file has already reconciled once. `resourceProfileFor()`
instead resolves ANY real key this module already accepts onto one
real `RESOURCE_PROFILES` entry, keyed on `canonicalCountryKey()`'s own
derived name.

**Chosen for real economic distinctiveness and research tractability,
named as such rather than left to look comprehensive.** Top exports
(and what each country is "known for") are real and WebSearched for
all 23; top imports are real for exactly 5 (United States, China,
Germany, Saudi Arabia, India), with an honest `null` everywhere else --
the same sparse-rather-than-guessed posture this file has held since
the fifty-first standing rule, applied to a new dimension.

**Every export/import source this round disagreed with at least one
other source, for a real structural reason worth stating once rather
than re-discovering per entry**: different trade-data aggregators
group HS (Harmonized System) codes at different levels -- a
"machinery" category versus "electrical machinery" versus both
combined -- so two real, correctly-sourced figures for the same
country and year can legitimately disagree without either being wrong.
Nigeria's crude-petroleum export share is the clearest case on file:
63.5% (Trading Economics/NSW), 71.39% for crude alone and 88.26% for
the wider petroleum-products category (Intelpoint) -- all three real,
all three kept, none picked, the same "neither picked over the other"
posture this file has used for disagreeing homicide-rate figures since
the fourteenth round.

Same report-only posture as every other field here, proven rather than
asserted: a real test greps `server/` and asserts `RESOURCE_PROFILES`/
`resourceProfileFor`/`describeResourceProfile` appear in exactly one
file, `countryPacks.js` itself. Wiring a country's real resource
profile into `barter.js`/`economy.js` trade mechanics is separate,
future, calibrated work -- the same boundary `conflictLevel` and
`oilProducer` already hold. Full suite at landing time: 2216 tests,
2199 pass, 0 fail, 0 cancelled, 17 skipped.

**A seventy-third, and it is the real training-loop design discussed
and queued earlier this session, built now -- plus a real bug caught
by its own test before it ever committed.** Asked directly for "a
progression of a person could depend on who they're around... a small
organization that is congruent and all act as one is more valuable
than a large organization... that don't act as one," this generalizes
the real, already-existing `familyTraits.cohesionOf` rather than
inventing a second, disagreeing "group synergy" score.

**`organizationTraits.cohesionOf` is the organization-tier sibling,
with one real, stated asymmetry rather than a silently-approximated
copy.** `familyTraits.cohesionOf` reads `families.unity`/`.conflict`
-- STORED, slow-moving stocks `advanceCohesion` nudges a little at a
time. Organizations have no equivalent column, and adding one is a
real, separate, future schema change, not folded into this round. So
the organization version computes its unity/conflict terms LIVE, off
`relationships.trust`/`.conflict` between the org's own real current
members, every call -- an organization's cohesion can swing in a
single tick where a family's cannot, an honest consequence of what
each entity type's schema actually offers rather than an inconsistency
to paper over. `internalLoyalty` (the real, already-generated
organization trait) stands in for `cooperation`'s role, read through
`getLiveEntity` per the ninth standing rule, never the frozen sheet.

**`traitDrift.groupCohesionMultiplierFor` is the actual mechanism,
and it changes RATE, not direction, deliberately not touching the
file nearby that already models direction.** `driftRelationships`'s
own header already says widening its influence list further would be
"inventing a theory of influence" -- this is a narrower, different
claim: practising a habit pays off faster inside a cohesive group,
exactly like a real training partner or a well-drilled team, and
touches only `driftExperience`'s existing growth-rate calculation.
Reads the MAX cohesion score across an entity's family and every
organization they belong to (never an average -- a person training
inside their one genuinely tight-knit crew should get that crew's
benefit, not have it diluted by also belonging to a loose, uninvolved
group) and shifts it to centre on 1 (`0.5 + cohesion`), so an ordinary
person in an ordinary group trains at exactly the rate they always
did -- the twelfth standing rule's first clause, carried into a third
place.

**The bug, caught by the test written to prove the MAX claim, before
this round ever committed.** The first version of this function
computed the AVERAGE of available cohesion scores -- the literal
opposite of its own header's stated reasoning, and the test named
"takes the MAX cohesion across every group, never an average" failed
against it immediately: `1.025 !== 1.25` on a world built specifically
so the organization was the more cohesive group. A test that states
the property it is proving, the way this one does in its own name,
is what caught a real implementation bug a vaguer assertion would
have missed. Fixed to `Math.max(...scores)`, and the header's own
measured distribution was re-measured against the corrected version
rather than left describing the one that shipped with the bug still
in it -- measured on a real generated world (180 NPCs, 152 in at
least one family or organization): this multiplier ranges 0.841-1.172
(p10 0.92, p50 1.078, p90 1.16) across that population.

28 tests (`test/trait-drift.test.js` extended, plus the new
`test/organization-traits.test.js`). Full suite: 2230 tests, 2213
pass, 0 fail, 0 cancelled, 17 skipped.

**A seventy-fourth: mission triggers, open to all four main-character
categories, through two real fields instead of one.** The per-location
power hierarchy round scoped `missionTriggers.js` to criminal only,
because `missions.generateMission`'s own `controllingFactionId`
validation requires `organizations.isFaction === true` -- never a
government, religious order, or business. Asked to close that gap, the
other three categories route through a different real field instead of
forcing a faction check they could never pass: no `controllingFactionId`
at all, then `mission.issuing_organization_id`/`.issued_by_entity_id`
set directly -- the identical in-memory-only pair
`leadership.js#directMission` already established for exactly this "a
real organization is behind this job, and it is not a faction" shape.
Reused rather than duplicated, and confirmed to have no schema column
either (`migrate.js`'s own `missions` INSERT does not name them, the
same honest posture `city.healthBaseline`-class fields already hold
elsewhere in this registry).

`maybeTriggerMission` checks `mainCharacters.mainCharactersOf`'s four
categories in that function's own listed order (criminal, political,
religious, business) and uses the first one with a real, installed
leader. **One combined roll, not four** -- the overall trigger rate is
unchanged from the criminal-only version, so this widens WHO a job can
come from without widening HOW OFTEN one appears, the same discipline
the fifty-first standing rule's own country-coverage work held for a
different kind of expansion. 8 new tests, including all three
real priority-order permutations; mutation-verified directly by
reversing `CATEGORY_ORDER`, which broke exactly the 3 tests written to
prove it.

**A seventy-fifth: the two hot functions the seventy-first standing
rule's own `--cpu-prof` run named and declared, now actually fixed.**
`technicalSkillIn` (10% of samples) and `ownedPropertyValue` (7%) share
the identical root shape the `entityTraits.js` fix already closed one
layer down: a full-array rescan repeated far more often than the
underlying data actually changes.

`infrastructure.technicalSkillIn` now caches its result per
(`worldState`, `cityId`, `tick`) in a `WeakMap` keyed on `worldState`
itself. `advanceInfrastructure` calls `effectiveMaintenance` once per
infrastructure ROW, and a city ordinarily has several, so the full NPC
scan ran once per row per city per tick instead of once per city per
tick. **This cache needed a different invalidation rule than
`entityTraits.js`'s own, and the reason is stated rather than copied
blindly**: it caches a computed AGGREGATE (a mean over live traits),
which an in-place trait write changes without touching any array's
length -- so it invalidates on the TICK NUMBER changing, not on array
identity or length, correct specifically because trait drift runs as
its own, separate tick phase, never interleaved with the
infrastructure pass that reads this.

`property.getCurrentOwner` now reads a real per-worldState index (one
pass over `ownershipRecords`, grouped by property id) instead of
rescanning the whole array on every call -- `economy.ownedPropertyValue`
calls it once per property in the world for a SINGLE entity's net
worth, the real O(properties × records) cost the profile caught. This
one DOES use `entityTraits.js`'s own array-identity/length invalidation,
because the underlying fact is different in exactly the way that
matters: `ownershipRecords` is append-only everywhere in this engine
(confirmed via `grep`, one real writer, no splice or reassignment), and
an ownership record is never edited in place once written -- so there
is no in-place mutation this index could ever miss, unlike the live
trait sheet `technicalSkillIn` reads. `property.getHoldings` benefits
from the same fix for free, since it already calls `getCurrentOwner`
once per property too, and was not touched separately.

**Both caches are tested for invalidation, not just for the values
they return** -- a real in-place trait mutation confirmed invisible
within the same tick and visible the moment the tick advances; a real
new ownership record confirmed to invalidate the cached owner rather
than ever serving a stale one. Mutation-verified twice each: disabling
caching entirely, and disabling the invalidation condition specifically,
each broke the test written to prove the corresponding property.

Full suite: 2240 tests, 2223 pass, 0 fail, 0 cancelled, 17 skipped --
measurably faster end to end (roughly 266s this run against roughly
357s the round before, same machine, not a controlled benchmark but
consistent with the fix doing real work).

**A seventy-sixth, and it closes the broader gap the forty-sixth
standing rule's prison fix named and deliberately left open: "every
OTHER hero landmark category... still has exactly the same missing
operator link."** Asked directly, by name, for museums, libraries,
cathedrals, mosques, synagogues, rabbis, imams, priests, gyms,
skyscrapers -- "everything incorporated with all of that." Runs AFTER
the civilization seat is chosen, deliberately: the seat picks "the
first property with no operator yet," and wiring more landmarks before
that check would change which property becomes the seat on worlds that
already generate one today. Three real shapes, one per landmark
category of staff, read from `landmarks.KEY_BUILDING_TYPES` itself
rather than a second, hand-copied list.

**Government-propertyType landmarks** (university, hospital, library,
school, government-building) get the same real operator prisons
already use. **Religious landmarks** (church/mosque/synagogue/temple)
reuse the community's own real religious order if one was founded
(`religiousOrdersPerCommunity`) and now carry a real, reported title
matching the specific building -- priest, imam, rabbi, or "religious
leader" for a temple -- while the underlying EMPLOYABLE occupation
stays `preacher` throughout, the same single-grain discipline
`athlete`/`entertainer` already hold (a title does not need its own
tier/skill/employer set to be real). **Everything else with a real
staff slot** (skyscraper, airport, train-station, art-museum, theater-
concert-hall, zoo-aquarium, stadium-arena) gets a real, freshly founded
business organization, the identical shape this file's own ordinary
business generation already uses -- `leader_id` left null on purpose,
since giving every organization in this engine a real founding leader
at generation is its own real, separate, future round.

**A real bug caught before landing, not after.** A community with MORE
than one real religious landmark (the random hero-landmark draw does
not cap how many a community can get -- measured directly: a seed
produced one community with a temple, a synagogue, AND a church all
sharing one order) let the second and third landmarks silently
overwrite the first's title on the one shared organization, since the
original wiring had no guard against re-claiming an order that had
already claimed a different building. One real organization cannot
coherently be both "the synagogue" and "the mosque." Fixed with a
claim guard keyed on whether the order already carries a
`religiousTitle` -- first real landmark wins, a second, DIFFERENT one
in the same community is left honestly unoperated rather than wired
under the wrong title. Mutation-verified: disabling the guard broke
exactly the test written to prove it.

**A real, pre-existing interaction found along the way, not caused by
this round, and not fought with.** A commercial-ranked hero landmark
can already be claimed by the `CITY_INSTITUTIONS` housing pass
(school/hospital/library) or by a real faction, both of which run
earlier in the same per-city pass and grab "the first free, ranked-
commercial-first property" with no regard for landmark category --
measured directly: a real skyscraper ended up operated by a city's own
library institution on one seed, which is a legitimate real outcome
(a library occupying space in a commercial tower), not a bug. This
round's own pass only creates a fresh business for whatever is STILL
unoperated by the time it runs; the tests check for any of these real
outcomes rather than asserting away mechanisms this round does not
own.

6 new tests. Full suite: 2245 tests, 2228 pass, 0 fail, 0 cancelled,
17 skipped.

**A seventy-seventh, and it closes the forty-eighth standing rule's own
measured gap: "on a freshly generated, never-ticked world, the
criminal and business categories resolve honestly null almost
always."** Only the religious-order archetype ever installed a real
founding leader at generation; gangs, governments, and businesses all
waited on a real election or a real takeover, neither of which runs
automatically from the tick pipeline. `config.foundingLeaders`
(opt-in, default false, the identical posture `extendedFamily`/
`scopedGovernments`/`religiousOrdersPerCommunity` already hold)
generalizes the religious order's own real `influenceRatingOf`
selection to the three remaining types.

**No new bookkeeping was added to find each organization's real
scope** -- every scope is read from a real, already-existing link,
never inferred or guessed: a gang's scope is the communities it
actually holds real territory in (`territoryBlocks.faction_id`); a
business's scope is the community of a real property it actually
operates (`properties.operating_organization_id`, this file's own
long-standing link and the seventy-sixth standing rule's own
landmark-operator pass's output); a government's scope is its own
real `governments.scope_type`/`.scope_id` row. An organization with no
real scope to read -- a gang holding no territory, a business
operating no building -- gets no founding leader this round, an
honest gap rather than a guess.

5 new tests, including a dedicated two-real-city check proving the
city-government scoping is real rather than vacuously true against a
world that can only ever generate one city (`cities: 1` is this
file's own real default). Mutation-verified directly: disabling the
city-scoping branch broke exactly the two tests written to prove it.

Full suite: 2250 tests, 2233 pass, 0 fail, 0 cancelled, 17 skipped.

**A seventy-eighth, and it closes a gap standing rule 5 itself had
named since before this file had a numbered rule at all.** That rule
has always listed six ecosystem apps to link to, never rebuild:
"Vavlt Stvdios, Vvltvre, DREAMS, VENVS, V4, VASH." The Phase 4
"Digital Planet" round (see this file's own fifty-eighth standing
rule) built real routes for only four of the six and said so plainly
at the time -- "four real link generators this round, not five"
(counting Vvltvre's two sub-apps as one line). V4 and VASH sat
unlinked the whole time, found again only when asked directly to
check everything this ecosystem touches.

**Each real address was checked against the sibling's own route table
first, the same discipline every other line in `ecosystemLinks.js`
already holds -- neither was guessed.** V4: this file's own naming
note at the very top already says "the real operating network V4 and
its named agents run inside, with V4 as the interface layer to it" --
a real, addressable unit there is a named agent's own twin profile,
`GET /api/twins/:agentId` in `../v4-proxy/server.js`, public, no auth,
the exact route that app's own frontend-coverage pass already named
"Look up a twin profile." VASH: this file's own "What NOT to build"
section already says a VACANCY banking API should "route through VASH
conceptually, not a parallel banking API" -- a link-out is exactly
that routing, so building one is following that line, not working
around it. The real, addressable, UNAUTHENTICATED unit is a Tap's own
public resolution, `GET /api/taps/:tapCode/resolve` in
`../vash-tap/server.js` -- the one VASH route with no session
requirement at all, deliberately NOT the plain record lookup (which
returns less) and deliberately NOT `.../pay` (which moves money and
requires a real session this file's link generators have never
asked for).

**`v4TwinLink`/`vashTapLink` reuse the identical `gatedLink` helper
every other generator in this file already calls** -- no second gate,
no new threshold. Mutation-verified directly: temporarily had
`v4TwinLink` build its response without going through `gatedLink` at
all, confirmed the dedicated "refused pre-threshold" test caught it
immediately, then reverted.

**A seventy-ninth, and it is three real gaps closing at once rather
than one new mechanic: who can go rogue, what they become, and why
nobody had ever been able to answer the first question at all.** By
direct instruction: "after the police forces disassemble after the
chaos... officers who already were crooked... will organize
underground military and police forces," with real access to
weaponry, scaling "from small towns all the way to all the
countries," and who "try to use that force" as soon as they form.

**The real trigger needed no new flag: `authority.writOf` reading
`lawless` already IS the state's writ collapsing somewhere.** No
second "the government disbanded" event was invented -- a government
organization can persist elsewhere in the world while one real
community it nominally covers simply stops being reached by it,
exactly the granularity "small towns" asked for.

**Who defects turned out to have nobody to defect, and that was a
real, already-documented decision, not a bug -- found by trying to
measure it before building anything.** `occupations.js#OCCUPATIONS
.officer`'s own `employers` have always included `government`, and a
direct measurement (`generateWorld` with real population, counted)
confirmed zero officers in every world, at any size. `worldgen.js`'s
own `founding` posts block already explained why, in its own words:
"an officer belongs to a military organization, which no world
generates yet." That reasoning was sound on its own terms in 29 Aug
2026 and is why the fix is a NEW opt-in flag (`config.securityForces`,
default false) rather than a retroactive change to the same posture
-- one real officer founding post per real city a government's own
scope covers (`politics.scopeCitiesOf`), the identical "small town to
country" scaling the request itself asked for. Off, every existing
call to `generateWorld()` gets the exact unchanged world the whole
suite already asserts against -- confirmed directly, byte-for-byte,
same seed, officer count 0 either way until the flag is set.

**"A lot of them already were crooked" is a real trait nothing had
ever read: `leadership.'Corruption Risk'`, generated on every NPC
since the twelfth standing rule's own pass.** Measured across ten
generated worlds (40 real officers, `securityForces: true`): roughly
uniform 13-95, mean ~56. `CORRUPTION_DEFECTION_THRESHOLD` is the trait
scale's own neutral centre (50) -- the twelfth standing rule's "centre
on the average person" read here as a selection cut rather than a
modifier -- and against the measured distribution it captures a real
majority, which is what "a lot of them" asked for rather than a rare
tail.

**What they become is the archetype vocabulary `orgArchetypes.js`
already built and never called, not a new mechanism.** That file's
own header already anticipated exactly this: "a scenario that wants a
specific named organisation supplies the name... nothing here founds
one." `'rogue security force'` is the new entry, `isFaction: true`
for the identical reason `militia`/`prison gang` already are -- a
body that cannot hold a real `territory_blocks` row cannot "try to
use that force" against anything real. `server/roguePolice.js` is the
one real, scenario-side caller that file's header always said would
eventually exist.

**What they keep is gated by the one honest line this engine already
drew for military-grade weaponry, never a second one.** Every
defector keeps an ordinary `pistol` (plausible remnant stock for
anyone who carried one on the job); only the new force's own leader
-- chosen by the real highest `influence.influenceRatingOf` among the
defectors, the founding-leaders round's own selection rule, not a
second "most corrupt wins" rule -- gets an upgraded `rifle`, and only
where `weapons.regionHasTrackedMilitaryCapability` is real and open.
Never `machine_gun`: that stays restricted to a government actually
holding the building, not a faction that has just lost it.

**"Try to use that force" is the real territorial read every other
faction's hold is already judged by, not a second conquest system.**
`territory_blocks` already tolerates more than one faction's claim in
the same community, with `authority.holderOf` already resolving which
one is actually stronger by real live traits. So the new force's
first act is exactly a real `generateTerritoryBlock` call, resolved
the same tick by the real `resolveTerritoryControl` -- no new logic,
the identical mechanism `tick.js#runOrganizationPhase` already
resolves every other faction's hold by, now wired to run immediately
before that same loop so a freshly formed claim is read in its first
tick rather than its second.

**Idempotence is structural, not a guard that has to be remembered.**
A community that has already defected has no real officer left
employed by the government that lost them -- `corruptOfficersOf`
reads empty the next time the scan runs, the same way `justice.js`'s
own answered cases cannot be answered twice, because the real
substrate the check reads has already moved.

**Wired unconditionally into `tick.js#runOrganizationPhase`, the
identical posture `runPolitics` itself already holds there** -- no
second opt-in flag at the tick level, because `scanForCollapsedPolicing`
is a real no-op by construction in every world that never turned on
`securityForces` at generation: there is no officer corps anywhere
for it to act on. Confirmed live on a real generated, ticked world
(two real cities, `securityForces: true`, 20 ticks): two real rogue
security forces formed, zero crashes.

Mutation-verified: temporarily widened the regime gate from `!==
'lawless'` to `=== 'governed'` (letting a merely `contested` community
through), confirmed the dedicated "refuses a merely contested
community" test caught it, reverted.

**An eightieth, closing `crime.js`'s own declared, ungenerated `fraud`
category -- by direct instruction, among a wider request for
"corruption at all levels... scamming and scheming all over."**
`CATEGORIES.fraud`'s own substrate note had already named the real
gap precisely: "market_listings resolve honestly and there is no
contract, claim, insurance or instrument to falsify." `server/
fraud.js` adds no invented instrument to falsify -- a false PROPERTY
SALE is the one real transaction type `properties`/`ownership_records`
already support without one: a perpetrator offers a real property
they do not hold title to (`property.getCurrentOwner`), a real victim
pays a real deposit, and no title is ever actually transferred because
the perpetrator never had one to give.

**Gated on the real, already-read `criminal.Deception` trait --
`policing.evasionOf` and `bluff.js` already treat it as "how good this
person is at making someone believe something false," reused rather
than a second, disagreeing "scheming" trait.** `BASE_FRAUD_RISK`
(0.0006 at Deception 100) is the same order of magnitude `crime
.BASE_DEPRIVATION_RISK` already uses at full pressure, scaled by
`deception / 100` directly -- a gate deciding whether the offence
happens at all, the same shape deprivation's own pressure term already
is, not a modifier perturbing an existing baseline the twelfth
standing rule's "centre on 50" would otherwise apply to. Measured on a
400-tick, 2-city generated world: 37 real fraud incidents against 12
real theft/property incidents in the same world -- fraud reads as the
more common offence once deception alone gates it, with no poverty
line to clear first, which is the real shape "scamming and scheming
all over" asked for.

**The real wealth movement reuses the one precedent this engine
already has for crediting money into somebody's savings, generalized
to debit the other side too.** There is no general "adjust this
person's money" function anywhere in `economy.js` -- only a generator
and a reader of the latest `individual_finances` row.
`engine.js#payMissionReward` is the one real precedent for moving
money this way; `fraud.moveSavings` is the identical two-row shape,
applied to both sides of a transfer rather than one.

**A victim's own knowledge of what happened needed no new mechanism
either.** `crime.recordCrime` already draws the victim's post-incident
knowledge from the offender's own `criminal` family (Stealth,
Deception, Black Market Ties, Heat Tolerance) against the victim's
perception -- the exact "how good was the con, and how perceptive was
the mark" question a fraud victim's own partial, sometimes-wrong
knowledge already needed, read by nothing new.

Mutation-verified: a single call's own `seededDraw` is a real per-tick
probability, not a guarantee, the same reason `test/crime.test.js`'s
own `runDeprivationCrime` tests loop hundreds of ticks rather than
asserting on one call -- `test/fraud.test.js`'s own end-to-end test
does the same, looping until a real incident lands. Temporarily
removed the `seededDraw` gate entirely (every eligible NPC defrauds on
every tick); confirmed the dedicated "only fires probabilistically"
test failed immediately, reverted.

**A second, separate real gap found while building this: `occupations
.js`'s own `guard`/`warden`/`nurse` ("COs, nurses, warden — all the
professions of the penitentiary") were exactly the `officer` shape all
over again -- defined, real employers named, and never once hired.**
Measured directly before writing anything: zero guards, zero wardens,
zero nurses in a four-city generated world, at any population size.
`config.prisonStaffing` (opt-in, default false, the identical posture
`securityForces` already holds) hires one real warden and one real
guard per real prison, drawn from that prison's own real city
residents -- the same `cityResidents.find(unemployed, adult,
tier-reachable)` pattern the `CITY_INSTITUTIONS` hiring block already
uses for a school's teacher. A dirty-CO-in-league-with-a-real-prison-
gang mechanic needs a real CO to begin with; this is that prerequisite,
not the mechanic itself.

**Idempotence had to be added by hand to both flags, not assumed --
the fifteenth standing rule's own case study, twice over.** This
file's own test suite calls `generateWorld()` many times against one
shared, growing `WorldState`, and the first versions of both hiring
blocks iterated every government/property that has EVER existed in
it, with no check for whether a given city or prison already had its
real officer or its real warden and guard. A second call would have
hired a second, third, unbounded corps for the exact same city every
time it ran. Fixed by marking the real, already-covered case directly
-- an officer corps checked per (government, city) pair via a real
employment-record lookup, a prison checked via a new in-memory-only
`staffed` flag on the property itself, the identical posture
`organization.archetype` already holds. Caught by this round's own
new tests failing with inflated counts, not assumed correct from a
clean read of the diff.

**A third, real, and strictly separate bug the same debugging pass
surfaced: `officer` candidates were never scoped to the hiring city at
all.** The first version of `config.securityForces`'s own hiring loop
searched every NPC in the whole world for "the first unemployed adult
who reaches tier 5," with no city filter — which could, and in one of
this round's own tests' seeds did, station "this city's officer" in a
city they do not actually live in. That would have silently broken
`roguePolice.js`'s own `localOfficersOf`, which correctly reads an
officer's real `communityId` and would have found nobody for a city
whose nominal officer was never really there. Fixed to search only
`cityCommunityIds`-matching residents, the same scoping `prisonStaffing`'s
own hiring already uses. Found by a test assertion failing with a
plausible-looking but wrong count (2 of 3 cities staffed), not by
inspection.

**A fourth, found and deliberately left alone: `politics.scopeCitiesOf`
returns every real city for ANY civilization-scoped government,
regardless of that government's own real `scope_id`.** Surfaced while
debugging the third bug above, in a world carrying two real
civilization-scoped governments (`scope_id: 1` and `scope_id: 2`) from
two different real civilizations — both ended up trying to hire an
officer in the exact same handful of cities, neither correctly scoped
to its own civilization. This is real, pre-existing, and strictly
`politics.js`'s own concern, not `securityForces`'s or
`prisonStaffing`'s — named here rather than fixed in passing, since
fixing it would change `scopeCitiesOf`'s own behavior for every other
real caller that already depends on its current shape (elections,
legislation, revolutions), which is exactly the kind of retroactive
change this file's own standing discipline warns against making
without being asked.

**An eighty-first, and it is a real actor-driven cause sitting right
beside an area-wide one that already existed.** `justice.js#
runPrisonBreaks` already fires exactly once, for every inmate, the
moment a prison's own community crosses into `lawless` — a real
mechanism, built before this round, for "the state's own writ gave
out here." It does not cover the user's own distinct request: "the
dirty COs... in cahoots with the gangs in jail... are the ones that
start the prison breaks" — a corrupt STAFF MEMBER acting on behalf of
a specific gang, which has to be able to fire before the surrounding
area ever goes fully lawless, and has to release only that gang's own
members, never the whole population the way an area-wide collapse
does.

`justice.js#runCorruptGuardBreaks` is the new, additive function,
gated on three real, already-measured signals, never an invented one:
a real prison gang already exists at this prison
(`worldState.prisonGangs[prison.id]`, founded the identical way
`ensurePrisonGang` already founds one); at least one real `guard`/
`warden` employed there reads `leadership.'Corruption Risk' >= 50` —
restated locally as `CORRUPT_STAFF_THRESHOLD` rather than importing
`roguePolice.CORRUPTION_DEFECTION_THRESHOLD`, since the two modules
have no real dependency on each other and a local constant says so
honestly; and the prison's own community reads `contested` OR
`lawless` (never `governed`, never unmeasured) via the same real
`authority.writOf` this project's other collapse-triggered mechanics
already read — deliberately NOT requiring full `lawless`, because a
dirty CO in league with the inside does not need the whole area to
fall apart first, which is the whole point of distinguishing this
from `runPrisonBreaks`. Idempotent per-prison via a new in-memory
`worldState.corruptGuardBreakState` marker, the same shape
`prisonProperty.staffed` already took one round earlier. Releases
only the real gang's own still-imprisoned members, via
`membership.membersOf`, reusing the existing `release(..., { reason:
'prison-break' })` path rather than a second one — which is also what
already reports real living family on release, so "head back to
their family" for a broken-out inmate was already built.

Both new gates were mutation-verified: removing the regime check made
the "refuses a governed prison" test fail, and removing the
corrupt-staff check made the "no real corrupt staff, even with a gang
and real chaos" test fail — each reverted once confirmed. 4 new tests
in `test/justice.test.js`, full file 47/47, no regression to the
pre-existing `runPrisonBreaks`/`release`/`ensurePrisonGang` coverage.

**An eighty-second, and it is a stale declaration my own change left
behind rather than a pre-existing defect.** `crime.js#CATEGORIES.fraud`
still read `generated: false` with a `substrate` note saying "no
contract, claim, insurance or instrument exists to falsify" after
`server/fraud.js` (the eightieth standing rule) had already built
exactly that object. This is `gun`'s own precedent exactly — that
category's comment already records "joined the generated set when
server/inventory.js gave an offence something to be armed WITH," and
`fraud` needed the identical correction the moment its own declared
reason stopped being true, not a separate round to notice it. Flipped
to `generated: true` with a real `note`; `GENERATED_CATEGORIES` now
reads `[domestic, fraud, gun, property, theft, violent]`.

Two further callers had the same fact baked into fixed text rather
than derived from the flag, and both needed a real edit rather than
updating automatically: `test/crime.test.js`'s own `GENERATED_CATEGORIES`
assertion, and `prisonPacks.describePopulationCaveat`'s hand-written
`note` string (its `declaredAbsent` field is computed from the live
flag and updated itself; the prose beside it did not). **A derived
value updates itself when its source changes; a sentence describing
that value does not** — the twenty-fifth standing rule's shape, a
measurement (here, a category flag) and a claim about it drifting
apart, except the claim here was prose rather than an inference.

**An eighty-third, and it is two real, already-named gaps closing
together because the user's own words treated them as one authority:
"tribe, organization, delegation."** By direct instruction: "you can
assign things that can be done from your organization tribe... assign
them different tasks, and depending on your leadership, if they will
follow." `leadership.js#directMission` already covered one shape of
this — order a subordinate onto a real mission, gated on their real
`relationships.loyalty` — but a mission needs a real artifact or place
(`missions.js`'s own "never about nothing"), and "take care of the
kids," "on security" are not that.

`leadership.js#assignRole` is the new, lighter verb, and it adds no
invented vocabulary on either of its two real paths:

- **Organization path**: `organizations.leader_id` directing a real
  member's `role_in_org` — already open TEXT for any non-gang org per
  `membership.js`'s own header ("stores whatever role its own caller
  passes"). Refused outright for a gang or faction
  (`membership.isGang`), because `membership.assignGangTiers` runs
  every tick and would overwrite a player-assigned value on the very
  next pass — a refusal that says so, not a silent value that cannot
  stick.
- **Family path, and this is the real find.** `families.head_npc_id`
  had no directive of its own at all — Leader mode (the forty-seventh
  standing rule) is granted only by `organizations.leader_id`, so a
  pure family head could direct nobody. `family_memberships.role` is
  open TEXT too, but its OWN schema comment, unlike the organization
  table's, already names an exact set: "parent|child|grandparent|
  sibling|partner|guardian|mentor|founder|heir|black_sheep|leader|
  protector|caregiver." `characterCreation.js` had only ever written
  two of those (`parent`, `child`) — five real, functional values —
  `guardian`, `mentor`, `protector`, `caregiver`, `black_sheep` — sat
  defined and never once written, the eleventh standing rule's exact
  shape, found in the same table the twelfth and nineteenth rules
  already mined once each. `protector` is the real substrate for "on
  security," `caregiver` for "take care of the kids" — the user's own
  two examples, confirmed to already exist rather than invented to fit
  them. The other seven stay refused, because they are structural
  facts this engine already computes (kinship, succession's `heir`,
  `head_npc_id`'s own `leader`) and not a task a head hands out.

Compliance on both paths reuses `directMission`'s identical
loyalty-gated `seededDraw`, factored into one shared `complianceDraw`
rather than copied — the twenty-sixth standing rule's lesson, applied
to avoid a second, silently-different cutoff rather than to fix one
after the fact. `assign-role` is a new `actions.js` verb, and unlike
`direct-mission`/`broadcast-message` it is open to BOTH citizen and
leader mode — the family path needs no promotion to Leader mode at
all, the identical precedent `attempt-takeover`/`call-meeting` already
set for a real seat of authority that is not `organizations.leader_id`.
Both new refusal gates (the gang/faction check, the family-role
vocabulary check) were mutation-verified — each one caught by a real
test when removed, each reverted once confirmed. 10 new tests in
`test/leadership.test.js`, 2 more wiring tests in `test/actions.test.js`
(appended at each file's own end, for the same id-ordering reason the
file's existing comment already states), full suite 2291/2291 real
(17 honestly skipped), no regression.

**An eighty-fourth, and the "already run a certain amount of a town"
half needed no new code at all — only the conversion did.** By direct
instruction: "gang, tribes, organizations, religions, families could
already run a certain amount of a town or city or block through
drugs, religion, or whatever their organization holds power over that
community, through business. This will automatically put them into a
power position when the chaos kicks off. And then it is, from there,
it is their security and infrastructure that maintains it or loses
it." `membership.organizationPresence(worldState, communityId)` had
already answered the first half since the membership round that built
it — real member count per real organization resident in a community,
tagged by real `type` and real `influence`. The gap was narrower than
it looked: `territory_blocks.faction_id` can only ever name a real
`isFaction: true` organization, and `orgArchetypes.js`'s own
`'religious order'` entry deliberately set `isFaction: false`
("persuades rather than holds ground") — a real, considered decision
this round does not reverse for a GOVERNED area.

`server/dominance.js#claimDominantGround` is the new, narrow
conversion: the real organization that already dominates a community
(`dominantOrganizationOf`, government-type excluded — the state's own
collapse cannot make the state the beneficiary of it) flips its own
real `isFaction` to true and claims a real `territory_blocks` row the
moment the area's `authority.writOf` reading leaves `governed` —
`contested` or `lawless` both qualify, the same wider gate
`runCorruptGuardBreaks` (the eighty-first standing rule) already chose
over `roguePolice.js`'s stricter one, for the identical reason: an
actor already standing on the ground does not need the state to
finish collapsing first. The "try to use that force" step itself —
`territory.generateTerritoryBlock` + `resolveTerritoryControl` — is
reused verbatim from `roguePolice.js`, not reinvented a second time.

**"From there, it is their security and infrastructure that maintains
it or loses it" was already real and needed nothing new.**
`tick.js#runOrganizationPhase` already calls
`resolveTerritoryControl` for every real block, every tick, reading
the holder's own LIVE `power`/`territory` traits. The only new event is
the conversion; staying in power or losing it afterward was a live
mechanism before this file existed, which is itself a small instance
of this document's own eleventh standing rule's inverse — a mechanism
that already runs on everything it is handed does not need to be told
about a new kind of thing to hand it.

**Families (tribes) are named rather than folded in.**
`territory_blocks.faction_id` references `organizations.id`; a family
is a distinct root entity under standing rule 4's own parent/subtype
split, which does not make `families` a subtype of `organizations`.
Forcing a family through the organization-shaped structure here would
invent a second, disagreeing model of the same fact `control.js`'s own
takeover key already covers for a family's real route to holding
ground. Both new gates (the regime check, the already-held idempotence
check) were mutation-verified — each one caught by a real test when
removed, each reverted once confirmed. 9 new tests in
`test/dominance.test.js`, full suite 2300/2300 real (17 honestly
skipped), no regression.

**An eighty-fifth, and it is two real things built together because
the user's own message tied them together — a spy, and the record a
spy's own real success leaves behind.** By direct instruction: "gangs,
organizations, tribes, drug organizations, gangs, families can send
out a listener or spy to get information in the neighborhood...
multiple spies, however, whatever they want to do... the better they
are at listening, infiltrating, spying, is the more information they
will come back with... you can choose a range... close range,
mid-range, far away... keep a close eye, don't be seen, infiltrate the
whole organization." And in the same breath: "this allows NPCs to
become main characters in your tribe through their actions and their
usage."

`server/espionage.js#sendSpy` is sponsored through the IDENTICAL real
seat-of-authority check and loyalty-gated draw the eighty-third
standing rule's `assignRole` already established
(`leadership.complianceDraw`, exported for exactly this reuse rather
than copied) — a spy is SENT, not self-dispatched, so a reluctant
member can refuse the same way they can refuse any other order. "The
better they are" is a real, weighted composite —
`criminal.Stealth` (0.4), `criminal.Deception` (0.3), `social.
'Network Reach'` (0.3) — the `influenceRatingOf` shape applied to a
new question rather than a fourth composite invented from nothing.
"Close range, mid-range, far away" and "keep a close eye, don't be
seen, infiltrate the whole organization" are the user's own six words,
kept as six real, named values (`RANGES`, `STANCES`) rather than
expanded into an invented taxonomy — closer range and deeper
infiltration both raise a real, bounded detection chance and raise how
much a spy can plausibly return with, flagged interpretive like every
other hand-fitted band in this engine that has no document to cite a
real number from.

**What a spy brings back is real substrate this engine already had,
never a second information model.** `dominance.dominantOrganizationOf`
(the eighty-fourth standing rule) and `authority.writOf` already
answer "who runs this place and how far does the state's own writ
reach it" — exactly what a listener sent into a neighbourhood would
learn. `deep_infiltration` against a named organization additionally
reads that organization's own real, already-public-ish facts
(`leader_id`, `influence`, `isFaction`, real member count via
`membership.memberCount`) — never a private fact this engine has no
mechanism for an outsider to actually observe.

**Getting caught raises real heat with the specific organization that
caught them, and this does not reopen `heat.js`'s own declared
scope.** That file's header is explicit that faction heat rises only
when a faction actually ACTS on an offence
(`justice.answerByGroup`), never from passive, omniscient crime
awareness — and a spy detection is not that: it is the target
organization directly, personally catching the one specific person
who infiltrated it, a narrower and different event than the one that
header declines. `heat.raiseHeat` is reused with its own default
`HEAT_GAIN`, never a second number invented for the same idea.

**The "main characters through actions and usage" half did not reuse
the term, because the term was already taken.** `mainCharacters.js`
already owns "main character" for a specific, different, real thing —
the four per-community power-hierarchy leaders (criminal/political/
religious/business). Reusing the name for "a rank-and-file member who
has done a lot for their own tribe" would be two disagreeing answers
to what sounds like the same question — this document's own
twenty-first standing rule, aimed at a name instead of a data source.
`leadership.js#recordService`/`serviceRecordOf` is the real, measured
fact underneath the user's words instead: a running per-entity count,
incremented only on an actual COMPLIED outcome (never a refusal) at
all three real call sites — `directMission`, `assignRole`, and a
spy mission that returns undetected — and surfaced on
`getLeaderDashboard`'s own members list, so a human player can see who
has a real track record without this file guessing at a threshold for
"important" that nobody measured.

All three new gates (compliance short-circuits before any report; a
detection raises heat only against the specific named target; service
is recorded only on an undetected return) were mutation-verified —
each one caught by a real test when removed, each reverted once
confirmed. 11 new tests in `test/espionage.test.js`, 2 more in
`test/leadership.test.js` for the shared service-record counter, 1
more wiring test in `test/actions.test.js`, full suite 2314/2314 real
(17 honestly skipped), no regression.

**An eighty-sixth, and it closes the "bank robberies... crew
composition" half of a request first logged as in progress many
rounds earlier.** By direct instruction, among a wider list:
"stealing, robberies, bank robberies... certain tasks, certain people
will be better and certain people will be worse in your organization,
gang... if you need to add 2, 3, 4 people for a job or task, all this
matters." `server/heists.js#attemptHeist` needed no new landmark
category and no new crime category to do it: `landmarks.js` has no
`bank` entry and no document names one, so "a bank robbery" here is
the real, general case — a crew robbing a real business
organization's own real `assets` column, and §9's `theft` category
(already generated) covers it without a ninth category invented for
it.

**Sponsored through the identical real authority three separate rounds
have now reused rather than duplicated.** `assignRole` (the
eighty-third standing rule) and `espionage.js#sendSpy` (the
eighty-fifth) both gate on the real seat
(`organizations.leader_id`/`families.head_npc_id`) and
`leadership.complianceDraw`; `attemptHeist` is the third. Each crew
member complies or refuses INDEPENDENTLY — "whatever they want to
do," the same per-person agency `sendSpy` already respects, never a
single roll standing in for the whole crew.

**"Certain people will be better and certain people will be worse" is
a real, weighted composite, the `influenceRatingOf`/
`espionageAptitudeOf` shape applied a third time**:
`robberyAptitudeOf` reads `criminal.Stealth` (0.35), `criminal.
Deception` (0.35), and `combat.'Tactical Awareness'` (0.3) — three
real, already-generated traits, never a fourth invented composite.
"2, 3, 4 people... all this matters" is `CREW_CAP` (4, the user's own
ceiling) with a real, capped size bonus — mutation-verified that
removing the cap changes the outcome, confirming it is load-bearing
rather than decorative.

**A real, found-not-invented defense term.** `organizations.security`
is a real schema column — `NUMERIC DEFAULT 0`, persisted by
`migrate.js`'s own round trip — that nothing in `server/` writes a
real value to or reads, the eleventh standing rule's own shape one
column over (checked directly with `grep -rn "\.security\b"
server/*.js` before writing anything, rather than assumed absent).
Reading it here would have meant reading the identical schema default
every organization in every world shares, which is not a real
measurement — `targetDefenseOf` counts a target's own real, currently
employed `guard`/`enforcer` staff instead, the same real substrate
`prisonStaffing`'s guards and `securityForces`'s officers already
populate.

**Success and detection are two different real questions, drawn
independently, not one roll wearing two names.** A crew can get the
loot and still be identified, or fail and get away clean — both are
real, bounded, centred draws (the `espionage.js#detectionChanceFor`
shape, applied twice). Loot (on success) splits evenly across the
real crew via the identical two-row finance-append shape
`fraud.moveSavings`/`engine.js#payMissionReward` already use, debited
directly from the target's own real `assets` field the same way
`economy.js`/`investments.js`/`worldgen.js` already adjust it.
Detection raises real heat (`heat.raiseHeat`) with the specific
organization that caught the crew — the identical narrow, first-party
event `espionage.js`'s own header already argues does not reopen
`heat.js`'s declared "never from passive crime omniscience" scope.
Service (`leadership.recordService`) is recorded only on a clean
success — detected or not, a failure is never usage, and a detected
success is not "came through" either, the identical standard
`espionage.js` already holds for an undetected spy return.

Three new gates were mutation-verified: the crew-size cap, the
detection-raises-heat gate, and the clean-success-records-service
gate — each caught by a real test when removed, each reverted once
confirmed. 12 new tests in `test/heists.test.js`, 1 more wiring test
in `test/actions.test.js`, full suite 2327/2327 real (17 honestly
skipped), no regression.

**An eighty-seventh, and the hard half of the gap was already closed
— only the gated layer on top of it needed building.** By direct
instruction: "safes... secret compartments and secret passageways...
things that have been buried or put in the wall... these are all
missions... stash spots, stash houses... underground caves, secret
passageways, secret spots in woods... integrate these all over the
country and the world... especially old things like old Masonic
buildings, mosque, religious places... historic buildings... keys
still exist... or have some type of knowledge... or it can come from
word of mouth."

`discovery.js` had already turned a landmark's own real category into
a real pool of books, artifacts and items, scaled by `landmarks.
significanceOf`, and already named `masonic-building`, `historic-
site`, mosque, church, synagogue, temple and `cave-system` among its
pools — exactly the places this request names. What it never had is
a GATE: anybody can walk into a cathedral and search it down, no key,
no knowledge, no word of mouth. `server/hiddenCaches.js` is that
gated layer, reusing `discovery.poolFor` directly for landmark
properties rather than a second content vocabulary, and extending the
identical idea to ordinary residential properties — homes and
apartments — which `discovery.js` never covered at all.

**The user's own three words for access are the real gates, nothing
invented to fit them.** A key is a real, cache-SPECIFIC item
(`Old Key (cache N)`, registered under §26's existing `tools` category
the exact way `weapons.js` registers `pistol`/`rifle` under
`protection`) — never a universal skeleton key, so holding one cache's
key does not open another's (mutation-verified by proxy: a dedicated
test confirms a different cache's key is refused). Knowledge is a
real occupation, not an invented skill check: `architect` is
`occupations.js`'s own tier-5 Construction post, found by checking the
file directly rather than assumed — "a contractor... who has the
knowledge to see a secret spot" is this engine's own real architect.
Word of mouth is the real channel `media.js#runWordOfMouth` already
runs every tick, checked directly before writing anything here: it
only propagates an `entity_knowledge` row that carries a real,
positive `spread_rate`, so `revealCache` writes one with
`media.CHANNELS.word_of_mouth`'s own real rate rather than a second
number for the identical idea.

**"These are all missions," taken literally rather than loosely.**
`discovery.js#search` hands a find over immediately; a hidden cache
does not. `revealCache` generates a real artifact
(`missions.generateArtifact`, `location_id` pointed at the real
property — the identical precedent `discovery.js` itself already set)
and a real mission around it, and the finder goes through the one
real mission state machine this engine already has
(`acceptMission`/`resolveMission`/`payReward`) to actually bring it
home, rather than a second, parallel "claim" mechanic. One real
mission per cache, ever — mutation-verified: removing the
already-claimed guard let a second real mission get created from the
same cache, which is not what "one real find" means.

**Stash houses are a declaration, not a second inventory system.**
`inventory.js` holds everything by a real `holder_entity_id` — a
person, never a building — and that did not change here.
`designateStashHouse` records which real organization or family a
property belongs to for this purpose, validated against the
property's own real current owner so a sponsor can only designate
ground their own real people genuinely hold (mutation-verified: the
ownership-membership check is load-bearing, not decorative). The
actual inventory a stash house "keeps" still lives on whichever real
person actually holds it, named here as a real, declared limitation
rather than an invented property-level storage mechanic.

Opt-in (`config.hiddenCaches`, default false, `worldgen.js`) — every
existing call to `generateWorld()` gets the exact unchanged world the
whole suite already asserted against, the same posture every other
flag this session has added holds. 15 new tests in
`test/hiddenCaches.test.js`, 2 more wiring tests in
`test/actions.test.js`, full suite 2344/2344 real (17 honestly
skipped), no regression.

**An eighty-eighth, and it closes the last of §9's four generatable
crime categories — by direct instruction, with real research done
first rather than assumed.** "In drug organizations, you have a
hierarchy. Some drug dealers are just street-level dealers. Some drug
dealers are connected to the cartel... Mexican, Colombian... some
kingpins that are neighborhood kingpins, some that run the states...
look up information on drug organizations... use federal records...
made, how some of them are made from like the fabricated drugs like
meth, K2... marijuana, crack, cocaine, fentanyl, heroin. Everything
needs to be a complete process, and if it can't be done in the states
or the cities, it needs to tie in... tie this into the prison
pipeline as well."

**The research was real, cited, and done before any code was
written** — DEA's own National Drug Threat Assessment (2024/2025) and
DOJ's National Gang Intelligence Center's *National Gang Report*.
Neither publishes one official named hierarchy; the real, documented
shape is a hub-and-branch/cellular model (street dealer → local
distributor → regional distributor with a direct cartel "source of
supply" → the cartel). "Neighborhood kingpin" and "runs the states"
are this engine's own abstraction of that, onto substrate it already
had: `membership.gangTierFor`'s real §14 gang hierarchy gives the
internal tier (street-level dealing is a real `soldier`/`associate`,
never a fourth tier vocabulary invented for it); `kingpinScaleOf`
reads how many real cities an organization's own real
`territory_blocks` actually span.

**No specific real cartel or gang is ever named or generated** — the
identical §9-firewall discipline the thirty-second standing rule's
`orgArchetypes.js` archetypes already hold, applied a third time.
`cartelConnection` is one of two real, geographic categories
(`'mexican'`/`'colombian'`, reflecting the real DEA-documented SOURCE
REGION), never a specific organization's name, and it is EARNED, not
free: `grantCartelConnection` requires a real gang whose real leader's
own real, already-generated `criminal.'Black Market Ties'` trait
clears the trait scale's own neutral centre (50) — the identical
threshold shape `roguePolice.js`/`justice.js#CORRUPT_STAFF_THRESHOLD`
already use, restated locally rather than cross-imported.

**"Everything needs to be a complete process... if it can't be done in
the states, it needs to tie in" is the real, cited sourcing fact for
each of the seven named substances, not a flat list of items.**
Marijuana is grown domestically (DEA: domestic cultivation now
supplies most of the U.S. market). Crack is a domestic CONVERSION of
imported powder cocaine, never separately imported. Cocaine, heroin,
methamphetamine, fentanyl and synthetic cannabinoids ("K2") all
require a real, earned cartel connection to bring in at all — DEA:
coca and opium poppy are not grown at real scale in the continental
U.S., and meth/fentanyl are now produced almost entirely by Mexican
organizations from precursor chemicals largely sourced from China.
`importSubstance` enforces the real region match (a `'colombian'`
connection cannot supply a substance DEA documents as Mexican-sourced)
— mutation-verified, caught by a real test when removed.

**"Tie this into the prison pipeline" closes with research too, not
an assumed link.** DOJ gang-intelligence profiles document the Mexican
Mafia and Nuestra Familia controlling and "taxing" street-level drug
distribution from inside prison; DOJ-OIG case announcements document
correctional officers bribed to smuggle drugs in. `runPrisonSmuggling`
reads `worldState.prisonGangs` directly — the real map
`justice.js#ensurePrisonGang` already maintains — never
`require('./justice.js')`, because it is a plain data map, not a
function call back into a caller. It reuses the identical
`leadership.'Corruption Risk'` threshold `justice.js#
runCorruptGuardBreaks` already established (restated locally, the same
precedent that file's own header already set), but runs every real
tick as a real, bounded probability rather than once — smuggling is
ongoing; a break-out is not, and conflating the two would have reused
the wrong shape. Both the corrupt-staff gate and the cartel-connection
gate were mutation-verified.

**A real, pre-existing staleness found and fixed in the same pass,
not introduced by it.** `crime.js`'s own header comment table still
showed `gun` and `fraud` as ✗ (ungenerated) — both had already flipped
to ✅ in earlier rounds, and the PROSE describing the flag never
updated either time. The eighty-second standing rule's own lesson — "a
derived value updates itself when its source changes; a sentence
describing that value does not" — had already been written once and
not checked against this exact table. Fixed for all three (`gun`,
`fraud`, `drug`) in the same edit, along with `prisonPacks.js`'s own
`describePopulationCaveat` note and `test/statistics.test.js`'s own
example category, which had already migrated once (gun → drug) and
needed to migrate a second time (drug → `sex_offense`, the one
category that stays permanently, deliberately ungenerated).

**No new landmark category, no new crime category, and one small,
explicit, documented step outside §26.** `crime.js#CATEGORIES.drug`
already existed with a real severity (25) and a real law mapping,
waiting only for an object — the identical shape `fraud` closed
earlier. `items.js`'s own §26 `TRADE_CATEGORIES` is quoted verbatim
from spec and stays exactly that; nothing validates an item's
`category` field against it anywhere in this engine (checked directly
before writing anything), so the seven new substances carry a new,
honestly-labelled `'contraband'` category rather than editing a table
this file's own comment calls verbatim.

Opt-in (`config.drugTrafficking`, default false, `worldgen.js`) founds
one real drug trafficking organization per city, idempotent via
`city.drugOrgFounded` — every existing call to `generateWorld()` gets
the exact unchanged world the whole suite already asserts against.
13 new tests in `test/drugTrade.test.js`, with updates to
`test/crime.test.js`/`test/prison-packs.test.js`/
`test/statistics.test.js` for the category flip. Four new gates
mutation-verified. Full suite 2357/2357 real (17 honestly skipped),
no regression.

**An eighty-ninth, and it is two systems built together from one
message, because the second half was a standing mechanic this session
had previously declared out of scope.** By direct instruction, in the
same breath as a "barter era" request: "at the beginning there is no
cash... that's where your wealth will accumulate at the beginning of
the game, is in your organization, your tribe, your gang, and then
what they have accumulated through property and inventory... also
strength, power, security, and the people you have... doctors,
lawyers, matriarchs, elders, leaders, teachers, nurses... you also can
have them all walk with you or escort each other, however many you
need to come on a mission with you... depending on your leadership,
it'll show you that you can take NPCs with you and control them."

**The "no cash" half was checked against the model before anything
was built, and the obvious build was the wrong one.** `economy
.getNetWorth` is unconditionally `liquid + ownedPropertyValue +
heldInventoryValue` from tick 1, confirmed by reading it directly —
there is no "monetary era" concept anywhere in this engine to gate.
Retroactively suppressing cash on a new era flag would reach into the
twenty-fifth standing rule's own relative poverty line, both of
`crime.js`'s deprivation checks, and the seventeenth standing rule's
four-attempt-calibrated `resolveAggression` — none of which this
request asked to touch, and the twenty-fifth standing rule's own
lesson ("a measurement is not its consequence") applies here before
the mistake rather than after it. `server/tribeWealth.js` reports the
real fact the request actually names instead: what a real organization
or family has itself accumulated. `propertyValue`/`inventoryValue` are
the identical real `property.currentValue`/`barter.valueOfHoldings`
reads `economy.ownedPropertyValue`/`heldInventoryValue` already use for
one person, summed across the group's own real members. `notablePeople`
is a real roster, never a score: real leadership (`organizations
.leader_id`/`families.head_npc_id`), the real `physician`/`lawyer`/
`teacher`/`nurse` occupations the request itself named (all four
already existed in `occupations.js`, confirmed by grep before writing
anything), family elders — the group's OWN oldest real
`generation_number` present among its current members, never a fixed
age cutoff (a single-generation family correctly has no elder distinct
from anyone else) — and real assigned family roles
(`leadership.ASSIGNABLE_FAMILY_ROLES`'s own `protector`/`caregiver`/
`guardian`/`mentor`, not an invented "matriarch"/"elder" role string
nothing writes). Nothing here touches `getNetWorth`; a mutation test
confirms reading tribe wealth has no side effect on an individual's own
net worth.

**The escort half generalizes a mechanic this session had explicitly
closed the door on, and says so.** `espionage.js`'s own header
declared "accompany" out of scope at the time it was written — a
single crew for a single mission was as far as that request went.
This one is different in the one way that matters: "escort each
other... however many you need," asked as a STANDING arrangement, not
a one-off. `server/party.js#assembleParty` reuses the identical real
sponsor/compliance shape `heists.js#attemptHeist` already established
— exactly one of `organizationId`/`familyId`, a real membership check,
each candidate complying or refusing independently via
`leadership.complianceDraw` — but the resulting roster
(`worldState.partyMemberships`) persists until `releaseFromParty` is
called or `assembleParty` is called again, rather than existing only
for the one call. "Play different roles as you go" added no second
role vocabulary: `assignPartyRole` checks only that the target is a
real CURRENT escort, then hands the entire decision to the real,
already-built `leadership.assignRole` — the identical compliance draw
and influence consequence an ordinary org/family role assignment
already gets, never a disagreeing system invented one file over (the
third standing rule's shape). A person can only ever escort one leader
at a time, by construction rather than by convention: a candidate
already escorting someone else is reported `unavailable`, a real,
distinct outcome from a loyalty refusal — the same care the heists.js
build already took keeping success and detection as two separate real
questions rather than collapsing them into one. Mutation-verified:
disabling the one-leader-at-a-time check and the family-elder
single-generation guard both caused a real test to fail; both were
confirmed clean on revert.

`worldState.partyMemberships` is in-memory only, the same declared
posture `city.healthBaseline`/`city.hazardRisk` already carry — no
column in `VACANCY_POSTGRESQL_SCHEMA.sql` holds it, and a world
restored from Postgres loses an active party the same documented way.
`assemble-party`/`release-from-party`/`assign-party-role` are three new
`actions.js` verbs; `GET /api/entities/:id/party`,
`GET /api/organizations/:id/tribe-wealth` and
`GET /api/families/:id/tribe-wealth` are three new, real, computed
reads, never stored, same posture as `net-worth`/`influence-rating`.
16 new tests between `test/party.test.js` and `test/tribeWealth.test.js`,
plus a real dispatcher-wiring test in `test/actions.test.js`. Two gates
mutation-verified.

**A ninetieth, and it is two more systems from one message: a real
"AI" squad-split advisor, and real "into America" trade data.** By
direct instruction: "make sure everything is AI activated so that...
let's say they're breaking into or they're going to invade a hotel,
but you want to send two to the back door, three to a window. These
are all options provided to you by AI, depending on what your team
characteristics and statistics look like," and, separately, "different
countries and see what their import-exports are into America, whether
they're specialized items, illegal and legal."

**"AI" is the identical real, weighted composite this engine already
uses for every other recommendation, never a dice roll.**
`server/tacticalAdvisor.js#approachAptitudeOf` is the fourth real
instance of the `influenceRatingOf`/`espionageAptitudeOf`/`heists.js#
robberyAptitudeOf` shape — real, already-generated traits, weighted to
sum to 1.0 — applied over three real, bounded approach TYPES
(`stealth_entry`/`forced_entry`/`social_entry`) rather than one single
score. "Back door" and "window" are the player's OWN narrative labels
for those types, never a new building schema: nothing in
`VACANCY_POSTGRESQL_SCHEMA.sql` names a door or a window on any
property, and inventing one would assert a floor plan nobody modelled.
A target property's own real `floors` is read only to REPORT how many
separate physical approach points a building that size plausibly has
(`physicalApproachSlots`), never to fabricate that it has exactly one
of each. `recommendSplit` is a pure read over a leader's own real
`party.partyOf` roster, assigning each person to whichever approach
type they measure best at, ties broken toward whichever group
currently has the fewest members. `applyRecommendedSplit` reuses
`party.assignPartyRole`/`leadership.assignRole` entirely rather than a
second compliance or storage mechanism — and that reuse surfaced a
real, correct, PRE-EXISTING constraint rather than a bug: a gang's
`role_in_org` is always computed from real traits
(`membership.assignGangTiers`, every tick) and `assignRole` already
refuses to let anything overwrite it, so a gang's tactical split stays
advisory-only, honestly, the same way it already was for an ordinary
org role. A test confirms this refusal is preserved rather than
special-cased around. Two gates mutation-verified.

**"Into America" trade data closes against real sources, checked
first rather than assumed reachable — and it found this engine had
already answered most of "specialized items" in an earlier round.**
`countryPacks.js`'s own `RESOURCE_PROFILES` table (confirmed by direct
read before writing anything) already carries real, heavily-cited
`topExports`/`topImports` for 23 countries — each country's own GLOBAL
export/import profile, not specifically the US-bound figure the
request asked for. The real gap was narrower than it first looked:
`usBilateralTrade2024`, a new field on `mexico` and `china` (and a
brand-new `canada` entry — Canada had no `RESOURCE_PROFILES` row at
all) carrying the real, cited "into America" bilateral figures found
this round (US Census Bureau Foreign Trade, 2024): Mexico is the US's
#1 trading partner by total trade ($505.9B US imports / $334.0B US
exports); Canada's real $125B mineral-fuels-to-US figure (crude oil
and refined petroleum, nearly 7.5x Mexico's own mineral-fuels figure
to the US); China's real $45B smartphone-to-US figure (over 75% of
all US smartphone imports). Kept as a SEPARATE field from each
country's global profile rather than conflated with it — the two
describe different real facts.

**The illegal half closes with the one clean, structured, reachable
real source found, and two real ones that were checked and explicitly
NOT wired in because the research itself found them too thin or
stale to report as current.** CBP's own annual Intellectual Property
Rights Seizure Statistics report (FY2024, a direct government PDF, no
login) is real, current, and specific: China and Hong Kong together
are roughly 90% of all counterfeit goods CBP seizes by quantity, with
China alone at 22.47M items / $4.15B MSRP — `china
.counterfeitGoodsSeizedByCbpFy2024`, present only on China, never a
field every country gets a value for. Wildlife-trafficking origin
data (the clearest table found covers 2007-2017, Mexico first at 57%)
and contraband-cigarette/illegal-firearms origin countries were
checked and NOT wired in — the twenty-ninth standing rule's own
distinction, applied again: a real source that is too stale or was not
found this round is a declared gap, not a guess dressed up as one.
Also checked and confirmed real but NOT independently wired as new
fields: the popular "country X is known for Y" framing is frequently
wrong on magnitude once checked against OEC.world (Switzerland's
actual top export is gold, not watches; Italy's is machinery, not
wine) — existing entries were left as they were rather than retrofit
from this round's narrower research pass, since they already carry
their own real citations.

Report-only, the same posture every `countryPacks.js` field already
holds: nothing outside `countryPacks.js` itself reads
`RESOURCE_PROFILES`, confirmed by the same allowlist test every prior
round already runs. 2 new tests in `test/country-packs.test.js`; 7 new
tests in `test/tacticalAdvisor.test.js`.

**A ninety-first, and it is the fifth real "AI" advisor this engine
builds, closing both halves of the request in the same real
substrate.** By direct instruction: "the different inventory from
food to things will also expand into things to sell as long as the
right person is around... somebody has excess of cereal... might
choose to make granola bars... those who have oranges will start to
sell orange juice... turning something, making something out of
nothing through the different pieces... is what the AI has. It looks
at your inventory, it looks at your group members, and it looks what
it has, and the AI will make an NPC make a suggestion... by the
accumulation of what you have."

**"Aluminum and glass into different items" needed no new mechanism —
checked before building anything.** `salvage.js`'s existing
`scrap_metal`/`glass` materials already become `blade`/`club`/
`zip_gun`/`shield`/`hand_tool`/`container`, real recipes since earlier
rounds. The two concretely NAMED conversions that genuinely did not
exist — "cereal into granola bars," "oranges into orange juice" — are
two new, real `salvage.PRODUCTS`/`RECIPES` entries
(`granola_bar`/`orange_juice`), the identical "cook, Tier 1" shape
`bread` already holds, and one new `produce.PRIMARY_PRODUCE` crop
(`oranges`, the real farmer/Tier 2/Agriculture gate `wheat`/
`vegetables` already have) — not a fourth mechanism invented for an
idea this engine already had two working examples of.

**Found and fixed in the same pass, not introduced by it: a stale
count, the eighty-second standing rule's own shape, in this file's own
inventory table.** `salvage.js`'s row claimed "fifteen products,
fifteen recipes" — measured directly before adding anything, the real
count was already sixteen. Corrected to the real, re-measured number
(eighteen, after this round's two additions) rather than silently
carried forward a second time.

**`server/craftingAdvisor.js` is the actual answer to "the AI... will
make an NPC make a suggestion... depending on what your team
characteristics and statistics look like"** — the IDENTICAL real,
weighted-trait-gate shape `influenceRatingOf`/`espionageAptitudeOf`/
`heists.js#robberyAptitudeOf`/`tacticalAdvisor.js#approachAptitudeOf`
already establish, a fifth time, pointed at `salvage.canMake` instead
of combat. **The one real design decision that had to be made rather
than found: `salvage.canMake` checks ONE entity's own inventory, by
design, and nothing in this engine pools several people's holdings
into a single craft** — `make` consumes from exactly the holder who
passes the check. Rather than inventing a pooled-crafting mechanic
nobody asked for, `suggestCrafting` reports two distinct, honest
facts: `readyNow` (a real member who personally both qualifies and
already personally holds enough — `canMake` says yes, right now) and
`possibleIfPooled` (the GROUP's own real holdings, summed across every
real member the identical way `tribeWealth.js#tribeWealthOf` already
sums inventory value, would be enough — but somebody still has to
physically move the materials together first, through the real
`inventory.transfer` this engine already has). Collapsing the two
into one claim would assert a mechanic that does not exist; keeping
them separate is the honest version of "by the accumulation of what
you have." One gate mutation-verified.

Advisory only, same posture as `tacticalAdvisor.recommendSplit` —
reachable read-only via `GET /api/organizations/:id/suggest-crafting`
and `GET /api/families/:id/suggest-crafting`; the actual craft still
goes through the existing `make-thing` player verb, unchanged.

**A ninety-second, and it is a real "Where in the World is Carmen
Sandiego"-style pursuit over a gap this engine's own justice pipeline
had already left standing.** By direct instruction: "it doesn't have
to be for the world. It could just be for another town outside of
that town. It could be for another city, another state. It doesn't
have to be necessarily going to another country... but it can be for
another country."

**The real "fugitive" state needed no new field, because `justice.js`
already computes it and nothing had ever read it back.** `runJustice`
charges every cleared incident its area's regime prosecutes, and
where it does not, checks whether the faction holding that ground
answered instead (`answerByGroup`); when neither happens, it writes a
real `groupSanctions` row with `holder_organization_id: null` —
"went unanswered" — and nothing in this engine has done anything
else with that person since. `server/fugitives.js#atLargeFugitives`
reads exactly that real, pre-existing, computed condition (standing
rule 3: never duplicate a computable rollup with a second status
field) rather than inventing a parallel "wanted" flag.

**Clues are real facts about the fugitive's own current real
location, never invented.** `landmarks.js`'s own real, NAMED
landmarks (the twenty-first standing rule's world-layer integration)
are the clue content — a community with no real named landmark
honestly reports none. `countryPacks.js`'s real per-country facts are
additional flavour only, when the world's own real `countryKey` is
set, and NEVER a claim the fugitive left the simulated world: this
engine generates exactly one real region per world (the thirty-ninth
standing rule's own stated limit), so there is no second real country
to flee to.

**Scale is honest about what is real geography and what is a
narrative label over it.** "Another town" is a different real
community; "another city" is a real, different city within the one
generated region — both genuinely simulated, reachable destinations.
"Another state" is the identical real mechanism under a different
label for a distant city, stated plainly rather than implying a
second real sub-region exists. "Another country" never relocates
anybody — it is `countryPacks.js`'s own already-established
report-only posture, reused rather than given a second meaning.

**A wrong guess is not free, and reuses the real movement mechanic
rather than a second one.** `attemptFlight` is the identical real
`migration.relocate` call `runMigration` already makes for an
ordinary move, migration type `'forced'` (already real, already used
for an unmet housing/safety need — evading apprehension is the same
kind of involuntary move, not an eighth invented type), to a real
destination community with a real vacant home. Triggered only from a
miss, never automatically every tick, so this file adds no new
tick-pipeline pass and changes no existing world's behaviour that
does not call it.

**A correct guess reuses the real `justice.js` chain entirely.**
`justice.judge` (against the ORIGINAL incident, so jurisdiction is
still "where the offence happened," matching that function's own real
contract) and, on conviction, `justice.imprison` — the identical two
real calls `runJustice` itself makes for a governed area's own
cleared incident. No second conviction or sentencing model invented
for a manual capture. Both the unanswered-sanction gate and the
correct/incorrect gate were mutation-verified.

`guess-fugitive-location` is a new `actions.js` verb;
`GET /api/fugitives` and `GET /api/fugitives/:incidentId/clue` are
two new, real, computed reads — a clue never reveals the fugitive's
actual current community id directly, only a real fact about it.

**Not only a criminal chase, by direct follow-up instruction: "it
doesn't necessarily have to be a fugitive too. It could just be
somebody trying to find somebody, or locate an area, or locate a
family member."** "Locate an area" needed no new code at all —
`discovery.js`'s own `search-location` player verb already answers
it. Locating a real PERSON who is not a criminal did: `missingRelationsOf`/
`guessMissingRelationLocation` reuse `clueFor`'s identical real
landmark-clue mechanism over ANY real relationship
(`worldStore.findRelationship`), not only `characterCreation.js`'s
extended family. **Deliberately does NOT reuse `attemptFlight` on a
wrong guess** — a fugitive has a real, rational reason to run once a
pursuer gets close; an ordinary family member or contact does not
know they are being searched for, and any real movement they make is
`migration.runMigration`'s own, unrelated business. Reusing the
evasive-flight behaviour here would have silently given every
missing-relation search the exact fugitive-specific shape the request
explicitly said this did not have to be. A miss costs the searcher
nothing but a try. `guess-missing-relation-location` is a new
`actions.js` verb; `GET /api/entities/:id/missing-relations` is a new
real, computed read.

**A ninety-third, closing a real structural category this file's own
gang/club pairing already had a template for.** By direct
instruction: "do information on biker gangs and biker organizations,
the Hell Angels, the Mongols, different organizations, biker
organizations, criminal and legitimate, and also do the geography
where they're most populated... statistics on areas with the most
motorcycles."

**No specific real club is ever named or generated — checked and
reused the identical §9-firewall shape `'drug trafficking
organization'` already holds.** DOJ/ATF's own reporting (the 1987
ATF "Outlaw Motorcycle Gangs" report; FBI/DOJ National Gang
Intelligence Center threat assessments) documents a real structural
shape generically: a "mother chapter" governs, real officer roles
(president/vice president/secretary/treasurer/road captain/
sergeant-at-arms), and real, cited criminal scope — drug and weapons
trafficking, extortion, violence. `'outlaw motorcycle gang'`
(`orgArchetypes.js`, `type: 'gang'`, `isFaction: true`) reuses this
exactly: the real criterion `'militia'`/`'prison gang'` already use
to decide `type: 'gang'` over `'club'` — DOJ/ATF reporting is
explicit these clubs hold real chapter territory — and the SAME real
§14 gang hierarchy every other gang archetype gets
(`membership.gangTierFor`), never a second, parallel role vocabulary
invented for the real officer titles. Banded LOW on `membership`:
NGIC's 2013 assessment found outlaw motorcycle gang members were
only about 2.5% of all U.S. gang members, even though the same
survey's own respondents rated them the single most problematic gang
TYPE in their own jurisdictions — a real, cited tension the band
reflects rather than smooths over by assuming the name implies scale.

**The real legitimate counterpart closes the "criminal and
legitimate" half of the request as its own archetype, not a flag on
the first one.** `'motorcycle club'` is `type: 'club'` — the identical
civil-society category `'aid organization'`/`'trade union'`/
`'nationalist movement'` already use, for the identical reason: no
real territorial claim, `isFaction` absent rather than false-by-
omission. The American Motorcyclist Association (the real umbrella
body for chartered recreational clubs) and Patriot Guard Riders (a
real, federally registered 501(c)(3), no dues, membership open with
no motorcycle-ownership requirement) are the cited real examples this
archetype generalizes from, never named or generated as themselves.
The real "1%er" patch convention (three-piece "colors" plus a diamond
patch) is how real reporting draws the line between the two
archetypes — this engine draws the identical line structurally
(`isFaction`), not with a costume detail.

**Geography was checked and reported honestly as thinner than the
request hoped, rather than filled in with an invented ranking.** No
current (2023-2025) DOJ/FBI state-by-state outlaw-motorcycle-gang
density map exists publicly — NGIC's own 2011 assessment explicitly
cautions its figures are not intended to rank jurisdictions, and the
most recent clean state-level gang-density survey found is from 2008
and is not OMG-specific. So no per-state OMG density was wired in as
if it were real; the real, reachable statistic instead is
`countryPacks.js`'s new `motorcycleOwnership` field on the United
States entry — MIC's 2024 Statistical Annual national topline (real,
current: 11.6M+ motorcycles in use, ~3.9 per 100 people in the West
region) plus a real per-capita state ranking, explicitly dated
"2010-2017 vintage" rather than presented as current: Montana and
South Dakota rank highest, ABOVE New Hampshire and Iowa — a direct,
checked correction of the common folk assumption that New Hampshire
is #1, which the real ranking does not support. Raw registration
totals (California, Texas, Florida lead) and per-capita rates diverge
sharply and are reported as two different facts, never conflated.

Opt-in (`config.motorcycleOrganizations`, default false, `worldgen.js`)
founds one real outlaw motorcycle gang AND one real legitimate
motorcycle club per city, the identical `orgArchetypes.found`/
in-memory-marker shape `drugTrafficking`'s own founding block already
holds. One gate mutation-verified (the in-memory idempotence marker
is actually written) — the "a second `generateWorld()` call never
founds a second pair" framing this round started from turned out to
be untestable through the real public API, the same as
`drugTrafficking`'s own identical marker already is: every
`generateWorld()` call creates entirely new cities, never reuses an
existing one, so the guard's real, checkable claim is narrower than
first assumed and the test was corrected to match what the code
actually does rather than what the comment implied.

**A ninety-fourth, closing the real gap it found before writing
anything: HUD's own veteran subpopulation count is real and
reachable; a sub-national addiction-specific rate is not.** By direct
instruction: "add in veterans and addictions when you do unhoused
statistics all over the country and the world."

**Veterans: real, cited, and honestly scoped to what was actually
fetched.** HUD's Annual Homeless Assessment Report (AHAR) Part 1
publishes a dedicated veteran subpopulation count — 32,882 of 771,480
total homeless, 2024 Point-in-Time count, both real HUD figures from
the same year. HUD does publish this at state and CoC level too, but
downloading that specific spreadsheet was outside this round's
reach, so `populationPacks.veteranHomelessnessRateFor` is honest
about the method it actually uses: the real NATIONAL veteran share
compounded onto whatever real LOCAL `homelessnessRate` a tract
already carries — the same "a real ratio narrows a real local value"
shape `incomePacks.js`/`riskPacks.js` already hold — never presented
as a separately measured local figure. `worldgen.js` stores the
result as a real `community.veteranHomelessnessRate` at generation,
the same posture `city.healthBaseline`/`city.hazardRisk` already
hold, since reportability (not a further generation decision) is the
point.

**The VA's own figures are a real, different fact, checked and
deliberately not merged in.** VA program data (FY2025: 51,936 unique
veterans placed in permanent housing) measures program throughput,
not population size — conflating the two would misstate both, the
same "keep disagreeing/different-grain real sources separate"
discipline this registry already holds for every other pair of real
sources that measure different things about the same subject.

**Addiction: checked, and the honest answer is narrower than the
request hoped — reported as a national-only fact rather than
fabricated at a grain that does not exist.** HUD's PIT "chronically
homeless" category requires a real "disabling condition" — a bucket
that bundles substance use disorder with serious mental illness,
developmental disability and chronic physical illness, never isolated
to addiction alone at ANY grain HUD publishes. SAMHSA's own comparable
figure is a 2004 TEDS admissions count, twenty years stale, and its
main survey (NSDUH) structurally excludes shelter populations from its
sampling frame. The widely-repeated "35-40% of homeless have a
substance use disorder" figures traced back to no SAMHSA or HUD
citation and are not used. `populationPacks.nationalDisablingConditionRateOf`
is a flat, national, honestly-labelled constant (152,585/771,480,
2024 PIT) — deliberately NOT given a real tract position the way
every other field in `populationPacks.js` is, because inventing a
per-county version of a number that genuinely does not exist at that
grain would be exactly the fabrication this registry's own discipline
exists to avoid.

**International ("all over the world"): checked and declined rather
than papered over.** OECD's Affordable Housing Database does track
homelessness for ~40 member countries, but OECD's own documentation
states there is no internationally agreed definition and even one
country can mix typologies — a real, acknowledged methodological
limit, not something to smooth into one comparable world figure. No
specific country-level numbers were wired in this round; closing this
for real would mean sourcing and flagging each country's own figure
individually, left as a declared, separate future round rather than
guessed at here.

**A ninety-fifth, closing the religious half of a combined request and
the mental-health/disease/global half of the ninety-fourth rule's own
homelessness work — three real builds and three declines, checked
rather than assumed either way.**

By direct instruction: "add in the Moorish Science Temple of America...
the Nation of Islam... Add in any other religions I missed in Baptist
churches, mega churches... in those homelessness spots, make sure you
incorporate addiction, mental health, disease... do the same thing all
over the world."

**Baptist/nondenominational Protestant is real and built, the same
shape `islamicSectPacks.js`/`jewishObservancePacks.js` already take.**
Pew's 2023-24 Religious Landscape Study publishes Baptist at 12% of
all U.S. adults and nondenominational Protestant at 7%, against
Protestant overall at 40% — `server/protestantDenominationPacks.js`
draws `npc.protestantDenomination` from the derived within-Protestant
shares, only for an NPC whose `religion` already resolved to
`'protestant'`, same §9 firewall, same `demographics.compositionOf`
reporting, enforced by `test/protestant-denomination-packs.test.js`'s
own copy of the forbidden-file scan.

**The Nation of Islam and the Moorish Science Temple of America are
checked and declined — a data-quality reason, not a political one,
and the distinction matters because this registry has declined things
both ways before.** Pew's "Faith Among Black Americans" (2021) and the
2023-24 Religious Landscape Study both treat Muslim as one
undifferentiated category at the tradition level; the U.S. Religion
Census and ARDA have no entry for the Moorish Science Temple of America
at all. Building either "at the same confidence tier" as Baptist/
nondenominational — a real, current, tradition-level survey — would
misrepresent thin-to-nonexistent data as neutral census data, which is
the twenty-ninth standing rule's Antifa section again: a declared gap
beats a fabricated number, and there is no real source to check
further, not a research budget this round ran out of.

**"Megachurch" is declined a third time for the same reason it was
declined inside `protestantDenominationPacks.js`'s own header: it is
real data from an incompatible dataset, not absent data.** Pew/Religion
Census classify by denominational family; the Hartford Institute's
National Congregations Study classifies by attendance SIZE. Conflating
the two would misstate both real sources, the same "keep disagreeing/
different-grain real sources separate" discipline the ninety-fourth
rule's own VA-vs-HUD section already holds.

**The homelessness mental-health/disease breakout: two real builds and
one real decline, the exact shape of the "addiction" finding one rule
earlier.** Checked directly rather than assumed: HUD's CoC-level
Population-and-Subpopulation reports DO separate "Adults with a
Serious Mental Illness" from "Adults with a Substance Use Disorder" as
two real, independent categories — but only as per-CoC PDFs through
HUD's HDX system, never one bulk file the way the PIT/HIC series this
registry already reads is, so `populationPacks.
nationalSeriousMentalIllnessRateOf`/`nationalSubstanceUseDisorderRateOf`
stay flat national SAMHSA figures (~21% SMI, ~16% SUD, 2022-2023),
same posture as `nationalDisablingConditionRateOf` beside them. **The
widely-repeated "35-40% have a substance use disorder" figure was
checked again here and confirmed to have no traceable HUD/SAMHSA
source** — it is not used. Chronic physical illness/disease has no
real, isolated, citable rate at ANY grain among the homeless population
— no HUD subpopulation category, no AHAR breakout, no standardized CDC
prevalence figure, only scattered non-comparable numbers (a 2009
veteran-only CDC study; a CDC NCHS report counting ED visits, not
prevalence) — so it is declared, not built, and
`CHRONIC_HOMELESSNESS_DISABLING_CONDITION_SHARE_2024` remains the only
real figure this registry carries for that slice of the bundle.

**"Do the same thing all over the world" is declined for homelessness,
checked and found worse than the ninety-fourth rule's own OECD
finding, not merely repeated.** UN-Habitat's current global estimate
(~318 million, 2024-2025 UN-Habitat/UN News materials) is real but a
single global aggregate with no published per-country breakdown, and
UN-Habitat's own 2025-2026 working papers say plainly no harmonized
global DEFINITION of homelessness exists yet — a harder gap than
OECT's "no agreed definition across ~40 countries" from one rule
earlier, because there is nothing here to even assign a confidence-
flagged figure to the way `countryPacks.js`'s `militaryExpenditurePctGDP`
does for a thin source. Not fabricated.

**A real, pre-existing gap fixed while this round was open, not
created by it — the eleventh standing rule, caught one rule later
than it should have been.** `nationalDisablingConditionRateOf` was
built, tested and exported in the ninety-fourth round and called by
nothing — `grep -rn "nationalDisablingConditionRateOf" server/*.js`
before this fix returned only its own definition and its own export.
`worldgen.js` now stores `community.chronicHomelessnessDisablingConditionRate`
(and the two new SMI/SUD rates beside it) at generation, gated on the
SAME real local `realHomelessnessRate` check `veteranHomelessnessRate`
already uses — null for a community with no real population pack,
never a fabricated national figure attached to an invented place.
Mutation-verified: removing the gate on the disabling-condition field
alone made the "null with no pack" test fail, confirming the gate is
load-bearing rather than decorative.

**A ninety-sixth, and it is the first entry in this file that is a
design decision rather than a real-data claim — by direct
instruction: "incorporate Maniac Mansion type characteristics"** into
`hiddenCaches.js`'s own secret-doors/stash-house system. Maniac
Mansion is a named reference GAME, not a dataset, so the §9 real-
source discipline every other entry here holds does not apply the
same way; what DOES apply is this project's "measure, don't guess"
discipline, and measuring is what made the right build obvious.

**Measured first, not assumed:** `worldgen.js` only ever calls
`property.recordOwnership` for an ordinary home — never for a museum,
masonic building, church or any other landmark `hiddenCaches.js`
scatters a cache onto. A direct probe of a freshly generated world
confirmed it: **0 of 3 landmark caches had any real owner at all.**
Before this round, such a cache's key was registered in
`barterItems` as a real item TYPE and then placed in nobody's
inventory, ever — "honestly unassigned" by design, but permanently so
for nearly every landmark cache a world would ever generate, not
occasionally.

**The fix is Maniac Mansion's own structure, not an invented one: an
orphaned landmark key is now chained FROM one real, unclaimed
residential cache in the SAME real community** (`community_id`,
never matched when either side's is `null` — a hand-built fixture
with no real community stays honestly unassigned, exactly as before).
`generateHiddenCaches`'s existing per-property loop is unchanged; a
second pass (re-attempted on every call, not just the one that
created a cache, since the eligible residential source may not exist
yet the moment its own community's landmark cache first appears)
assigns `cache.chainedFromCacheId` rather than inventing a second
access vocabulary. `revealCache` — the one real chokepoint every
access path (key, architect, word of mouth) already runs through —
is where the chained key actually changes hands, via the identical
`inventory.give` the owner-at-generation path already uses. One
residential cache chains at most one landmark cache, so a single
ordinary "secret drawer" can never become the one way into the whole
town's history. Mutation-verified three ways: removing the
`inventory.give` call, and loosening the community-match check to
accept any community, each independently made a real test fail.

**A ninety-seventh, and it is the first "group travel" mechanic this
engine has had — by direct instruction, Oregon Trail-style group
travel, "resource consumption over distance/time."** Two already-real
things compose into it rather than a new one being invented:
`geo.distanceMetres`/`positionOf`'s real haversine distance between
two generated cities (each independently placed at a believable
global position, per `geo.js`'s own header) and `party.partyOf`'s
real, persistent escort roster — "group" is this engine's own party,
never reinvented. The pace itself is real and cited rather than
chosen: the National Park Service/Oregon-California Trails
Association's own documented figure for a historical wagon train,
roughly 24 km (15 miles) a day, flagged interpretive the identical way
`geo.CITY_SPREAD_M` already is, since no generated world's own terrain
was measured.

**Consumption reuses the real item categories already on file, never
a ration item invented for this.** Each real travelling day, every
real surviving member consumes one real `food`-category item and one
real `water`-category item from whatever they actually carry — the
exact vocabulary `produce.js`/`salvage.js` already register bread,
canned food, clean water and bottled water under. One unit per
category per day is flagged interpretive, the same honest-default
posture `discovery.js`'s own `FINDS_PER_SIGNIFICANCE` takes: no
document gives a real caloric or hydration value for anything this
catalogue defines.

**Running out does not kill outright, and the reason is a correction
caught before it shipped: a traveler's home city does not stop being
real just because they are on the road.** `mortality.runMortality`
reads `npc.communityId` every tick regardless of where a journey has
them, so wiring `mortality.annualDeathRisk`'s full formula into a
travel check would have double-counted the base, age and disease terms
that same tick's ordinary mortality pass already applies. Instead,
deprivation from travel is one ADDITIONAL, independent daily draw
built from exactly the two real pieces that describe TOTAL
deprivation — `mortality.scarcityRisk(1)` and that entity's own real
`hardinessFactor` — through the one real choke point every other
death in this engine already goes through, `mortality.recordDeath`,
cause `'deprivation'`, the identical cause `mortality.js`'s own header
already named as the real, reusable value for exactly this rather than
an eighth invented one.

**Arrival reuses `migration.relocate`, never a second move mechanism,
and lands a survivor in the identical real substrate the ninety-
fourth standing rule's own homelessness statistics already measure.**
A one-way journey's survivors are relocated into a real, seeded-pick
community of the destination city with no `toPropertyId` — arriving
with nowhere real to live yet is not a gap, it is the honest, already-
real condition `populationPacks.homelessnessRateFor` describes.

**A round trip is the first thing in this engine that has ever
actually returned somebody to where they came from — closing a real,
already-declared gap rather than opening a new question.**
`migration.js`'s own `TYPES_NOT_MODELLED.temporary` says plainly:
"nothing in the engine returns somebody to where they came from."
`roundTrip: true` turns the party around at the real destination and
the second leg ends with every survivor simply arriving back at their
own unchanged home — no `migration.relocate` call at all, because
there is nothing to move, and no `migration_events` row either,
because this schema's own definition of a migration event is a move
and a return to an unchanged home is not one. The real outcome — the
traveler is actually home — is what the declared gap asked for, not a
log entry, and `travel.js`'s own header says so rather than
overclaiming a `temporary` row that was never written.

Runs as a fourth cross-cutting tick layer (`travel.advanceJourneys`),
right after `mortality.runMortality` and before `births.runBirths`,
for the identical ordering reason mortality's own header already
gives for its place in the pipeline: a member mortality already took
that same tick is gone from `worldState.npcs` before travel's own
consumption pass ever reaches them, and a deprivation death travel
itself causes becomes an event and a historical record on the tick it
happened. `POST /api/players/:id/action` verb `begin-journey` is the
real player-facing start; `GET /api/entities/:id/journey` is the real,
live, never-stored read, same posture `GET /api/entities/:id/party`
already has. Carry weight, vehicles and terrain difficulty are all
explicitly out of scope here, named rather than silently assumed —
left for the still-unbuilt carry-capacity and vehicle systems.
Mutation-verified three ways: removing the already-on-a-journey guard,
removing the round trip's no-relocate-on-return branch, and disabling
the deprivation draw, each independently made a real test fail.

**A ninety-eighth, and it is a second real "generator nothing calls"
gap closed inside the same round — by direct instruction, off-grid
wilderness camps: woods, caves, lakes, after the chaos hits.** The
real group is `party.partyOf`'s own roster — the identical "group"
the ninety-seventh standing rule's `travel.js` already established,
never a second one built for this.

**`cave` is gated on a real, already-generated landmark, checked
rather than invented.** `landmarks.js` already carries `'cave-system'`/
`'natural-formation'` as real Key categories with real `properties`
rows, each with the same `community_id` field `hiddenCaches.js`
already reads to place a cache. A `cave` camp is refused outright when
no such landmark exists in the named community.

**`woods` is the second time this round a field written at generation
and read by nothing became real.** `grep -rn "landCoverClass"
server/*.js` before this file found exactly two matches: the comment
documenting the gap, and `worldgen.js`'s own writer — confirming the
forty-third standing rule's `city.landCoverClass` (a real EarthEnv
Consensus Land-Cover class) had never been read anywhere since. A
`woods` camp is `camps.js`'s first real reader, checked against
`landCoverPacks.FOREST_CLASSES` — a real, disagreeing class refuses; a
city with no real land-cover pack at all is not refused, the same
"narrow a real signal, never require one" posture `riskPacks.js`/
`crimeHotspotPacks.js` already hold for their own real multipliers.

**`lake` is honestly ungated, and checking that was the point, not an
afterthought.** Tuanmu & Jetz's twelve published Consensus Land-Cover
classes — the same twelve `landCoverPacks.LAND_COVER_CLASSES`
duplicates — have no open-water class at all, because satellite land
cover classifies LAND and masks water out of the product entirely.
There is nothing in this registry's own real sources for a `lake` camp
to check against, so it is declared ungated in this file's own header
rather than quietly checked against a class that does not mean what
the label would imply.

**Two things this file deliberately does not add, named rather than
silently missing.** No resource-consumption pass for an existing camp
— `travel.js`'s own daily food/water draw answers "resource
consumption over distance/TIME" while in transit, a different request
from "a real place to be off-grid," and inventing ongoing survival
pressure nobody asked for here would be exactly the kind of mechanic
this registry's own discipline exists to avoid adding uninvited. No
change to `motivation.js`'s housing need — whether living at a camp
should satisfy it is a real design question of its own, and answering
it silently would recalibrate a system the twelfth standing rule
already warns against touching without measuring first.

`POST /api/players/:id/action` verbs `establish-camp`/`join-camp`/
`leave-camp`/`break-camp`; `GET /api/entities/:id/camp` is the real,
live, never-stored read, same posture `GET /api/entities/:id/journey`
just above already has. Mutation-verified three ways: removing the
`cave` gate, removing the `woods` gate, and removing the already-
camped guard, each independently made a real test fail.

**A ninety-ninth, and it is deliberately the smallest of this round's
four — a real, computed READ over two real mechanics, not a third
one.** By direct instruction: "a lot of groups and families and
organizations will become nomadic after the chaos hits." `travel.js`
(the ninety-seventh standing rule) and `camps.js` (the ninety-eighth)
are the two real things that already make a group's life nomadic;
`nomadic.js` only reports it, through `nomadicStatusOf`, checked
against the family's own real `head_npc_id`/the organization's own
real `leader_id` — not every member individually, since this engine's
travel/camp groups are never required to be a family or org's full
roster, so the honest question is whether the real person who would
actually call `beginJourney`/`establishCamp` is doing exactly that
right now. Deliberately NOT folded into `statistics.js`'s own
catalogue: every entry there is a community-scoped aggregate over
residents, and a family or organization is a different grain
entirely — the identical "a different grain" reasoning
`migrationPathwayPacks.js`'s own `dominantPathway` already gives for
staying out of it. `GET /api/entities/:id/nomadic-status`, `GET
/api/families/:id/nomadic-status`, `GET /api/organizations/:id/
nomadic-status` — real, computed, never stored, same posture `GET
/api/entities/:id/party` already holds. Mutation-verified: collapsing
`nomadicStatusOf` to always return `false` made four real tests fail
at once, across both the direct read and both rollups built on it.

**A hundredth, closing the one item left from an older backlog rather
than opening a new one — by direct instruction: "integrate party/
escort with search-and-locate mechanics."** `fugitives.js`'s own two
real search-and-locate decision points — `guessLocation` (the Carmen
Sandiego-style chase) and `guessMissingRelationLocation` (an ordinary
lost relation) — each gained a real party-aware sibling,
`guessLocationWithParty`/`guessMissingRelationLocationWithParty`,
rather than a change to either existing one: a real party
(`party.partyOf`'s own roster) lets a searcher cover more than one
real candidate community in the SAME attempt, one real person per
place, never a second search mechanism.

**The real cap is exactly how many real people are there to send, and
it is checked, not assumed generous.** `maxCoverageFor` is
`1 + party.partyOf(worldState, searcherEntityId).length` — the
searcher plus their real, already-compliant party, never an invented
search-radius bonus scaling with anything else.

**The sharper design decision: one real correctness check and at most
ONE real flight draw per attempt, never one per named community.** The
first shape considered was calling the existing single-guess function
once per community in the covered set — rejected before it shipped,
because a wrong guess already calls `attemptFlight`, and the fugitive
relocates on a hit; re-checking a SECOND named community against the
NEW post-flight location inside what is supposed to be one
simultaneous search would let a party farm extra flight attempts, and
could "catch" a fugitive who only ever fled once as if the party had
cornered them twice. `resolveGuess` is the one real choke point both
the solo and party-aware guesses now share, called exactly once per
attempt either way — the identical "a pass run twice must behave like
once" discipline the fifteenth standing rule already holds for a
different kind of double-application.

No new routes: both party-aware functions reach the player only
through `POST /api/players/:id/action` (`guess-fugitive-location-
with-party`/`guess-missing-relation-location-with-party`), the same
posture every other recent verb here holds. Five new gates mutation-
verified, including that the real coverage cap actually refuses an
over-named search.

**A hundred-and-first, closing the vehicle half of "build the Oregon
Trail travel and off-grid camps next and the rest" — a real vehicle
system built almost entirely out of substrate this engine already had
sitting unused, plus one real theft bug found and fixed before it
shipped.**

**Crafting a vehicle needed no new mechanism.** `car`/`motorcycle`/
`scooter` are three new `salvage.js` PRODUCTS/RECIPES (mechanic,
Tier 3, Technology, the identical "mechanic, Tier 3" gate `repair_kit`
already established) — building one from nothing is already
`salvage.make`. **And it closed a real gap for free**:
`salvage.CATEGORY_TEARDOWNS.transport` (`scrap_metal: 4, rubber: 2,
glass: 2`) had existed since that table was written, with no real
`transport`-category item ever registered to exercise it — the
eleventh standing rule's own shape, a teardown row with nothing real
to tear down, closed the moment a real item existed rather than by
writing a new row.

**Fuel is the real §28 resource-type name nothing had ever used.**
`items.RESOURCE_TYPES` has named `fuel` since that list was written;
`grep -rn "'fuel'" server/*.js` before this file found exactly one
match, its own definition. **Checked directly rather than assumed**:
`items.TRADE_CATEGORIES` (the sibling item-CATEGORY list) has no
`fuel` entry at all, so there was no existing item to reuse — `fuel`
is registered as its own real item, under its own name as its own
category, the real §28 word taken from the sibling list rather than
an invented one.

**Restoration is genuinely new; crafting is not, and the file's own
header says so rather than leaving the distinction implicit.**
Repairing an ALREADY-HELD vehicle's condition from real materials has
no precedent anywhere in this engine — `property.js`'s own
maintenance repairs a BUILDING, a different real mechanism entirely.
`restoreVehicle` reuses the identical Tier/skill gate the matching
`salvage.js` recipe already defines and the same recipe's real
materials, at half the quantity rounded up — refuses outright, never
half-applies, when the materials cannot be afforded, the same
discipline `control.js`'s own takeover composition already holds.

**Theft reuses the real robbery composite and the real crime ledger —
and this is where a genuine, pre-ship correctness bug was found and
fixed, not a mutation-test artifact.** `heists.robberyAptitudeOf` is
the identical real composite that file already built for exactly this
shape of crime; `crime.recordCrime` (category `theft`) is the one real
choke point every other crime in this engine already writes through.
The first version of `stealVehicle` picked whichever holder of the
NAMED TYPE happened to be first in `worldState.inventory`, never the
actually-intended victim — harmless with exactly one real vehicle in
the world, and silently wrong the moment a second person held the
same real type: a thief targeting a specific person's car could end
up robbing an unrelated stranger across the map while the real,
intended victim's own vehicle sat untouched. This was caught by
writing a realistic two-simultaneous-holders test, not a trivial
single-entity one — the eighth standing rule's own lesson about a
fixture whose SUBJECT is too simple to exercise the real bug, one
level over. Fixed with an explicit, required `victimEntityId`
argument and a self-theft guard, propagated through `engine.js` and
`actions.js`'s `steal-vehicle` verb, and recorded permanently in this
file's own header.

**`travel.js`'s own journeys are the real fuel consumer, additive and
opt-in.** An optional `vehicleType` on `beginJourney` is every
existing call with no vehicle byte-for-byte unaffected; when given, it
replaces the walking pace with the held vehicle's real km/day rate —
read once, at the journey's start, **never re-read mid-journey**, the
identical "fixed for the journey" posture `totalDays` already takes
for distance, and a real, named scope boundary rather than a silently
assumed one. Each real travelling day draws one real fuel item from
the leader's own inventory and applies real wear to the held vehicle;
out of fuel stalls the day (the vehicle does not move, `daysElapsed`
does not advance) rather than harming anybody — this is a pace
problem, not the deprivation `travel.js` already models for food and
water, which keep drawing normally on a stalled day.

**Carry capacity is declared, not built, and said so in the file's own
header rather than silently omitted.** No carry-capacity LIMIT exists
anywhere in this engine — there is no weight cap on a holder's own
inventory to raise — so "a vehicle increases carry capacity" would be
a real number with nothing real to multiply. This file's real
contribution is pace and fuel cost, honestly, not a capacity bonus
grafted onto a cap that does not exist.

**A test-isolation gap found and fixed in the same pass, the
twenty-fourth standing rule's own shape in a new place.** The first
`restoreVehicle` skill-floor test built its fixture with no
`education` set at all, so `occupations.tierReachable` already failed
and threw the TIER error before the code ever reached the separate
skill-floor check — the test asserted `/Tier 3 work/` and passed, but
it was only ever exercising the tier gate, never the skill gate it
named. Mutation-tested directly: deleting the skill-floor check block
entirely was NOT caught by any test until a second, separate fixture
was added — real `education: 'basic'` (passes tier) paired with a low
Technology skill (fails the floor specifically) — asserting on the
skill-specific error message instead. **When a test's own fixture can
satisfy an earlier gate than the one it names, it is testing the
earlier gate, not the one in its own title.**

All real gates mutation-verified: the theft-targeting bug's own
regression test, the self-theft guard, the corrected skill-floor test,
and `travel.js`'s own fuel-stall and wear-application integration
points (neither had any test coverage before this pass — added and
confirmed to fail when each is removed).

**A hundred-and-second, the first round of "add it... casinos... dock
workers... park rangers, the forest rangers, fire departments, EMS
workers, the hospitals, all their employees... libraries" — eight new
real occupations, five new real hero-tier landmark categories, and the
generalized real multi-role institution staffing `prisonStaffing`'s own
header had already left as "the broader... gap... closed now rather
than left for someone to rediscover" and then did not actually close.**

**Eight real occupations, every one the closest-fitting real BLS/O*NET
code found and cited, never an invented title.** `ranger` (O*NET
19-1031.03 "Park Naturalists," alt. title "Park Ranger," closing major
group 19's own first NEW occupation since the thirty-somethingth
round's audit saturated all 22 real SOC major groups at least once —
this is a second, DIFFERENT occupation in an already-covered group, the
identical relationship `guard`/`warden` already have with `officer` in
group 33), `firefighter` (33-2011), `paramedic` (29-2043, with the
real, lower-credentialed sibling 29-2042 "EMTs" named as the same role
at this engine's own one-occupation-per-real-job grain), `dockworker`
(53-7062, alt. title "Dock Worker"), and four real, LICENSED casino
occupations — `dealer` (39-3011 "Gambling Dealers"), `pitboss`
(39-1013), `cashier` (43-3041 "Gambling Cage Workers"), `bookmaker`
(39-3012 "Gambling and Sports Book Writers and Runners" — the real,
legal answer to "bookies" inside a casino; an illegal street-level
bookie or loan shark has no real BLS code at all, since illegal
activity is not surveyed, and is deliberately left as a real, separate,
future informal-economy mechanic rather than given a fabricated one).

**Casino is a real override of this project's own standing compliance
gate, not a silent bypass of it.** This file's own "Locked Day 1 /
Phase 1 scope" section has named gambling/casino systems closed
"pending compliance review... a legal gate rather than a scope
decision" since the project began. Asked directly how to handle that
gate given the request, the explicit choice was to override it and
build the casino system now — recorded here the same way Leader mode's
own reopening is, as a real decision made on the record rather than
either silently honoring the old gate or silently building through it
unremarked.

**Five new real hero-tier landmark categories, added the same way
`school` became the twenty-fourth** — `THE_KEY_BUILDING_TYPES.md`'s own
list ends "any other genuinely distinctive feature not covered above,"
explicitly open, and `casino`/`fire-station`/`ems-station`/
`ranger-station`/`port-terminal` are named by direct instruction rather
than a second document disagreeing with this one. `port-terminal` has
real textual support of its own too: `VACANCY_CONSOLIDATED_MASTER_SPEC
.md`'s §49 CITY DNA names "port" among nine city identities, and no
landmark had ever existed for a port city to actually have. Both
`world-layer/exportRegion.js`'s own duplicated `KEY_CATEGORIES` list
and `landmarks.js`'s discovery-pool comment keep this honest: a §26
item category is picked for each (`luxury goods` for casino chips, the
closest real fit to a high-value token when this engine has no
currency item at all; `materials`/`metals`/`textiles` for a port's
bulk cargo) and stated as this file's own closest-fit choice rather
than claimed as the document's.

**A real, pre-existing gap found while wiring this: `school` — the
24th category, added by the SAME "any other… not covered above"
extension two rounds ago — had never been given a crew at all.**
`crewFor('school')` returned null since the day the category existed;
`schoolhouse` (teacher 6, custodian 2, manager 1) closes it, the
eleventh standing rule's own shape one category later.

**The generalized staffing pass is the part `prisonStaffing`'s own
header had already named and left undone.** That header's own words:
"every OTHER hero landmark category (museum, library, cathedral, and
the rest) still has exactly the same missing operator link" — and the
round that followed closed the OPERATOR link for every hero landmark,
but never the STAFF. `hospital`/`university`/`library`/`school` each
had at most one real post through the small, separate
`CITY_INSTITUTIONS` organization (no property link at all); the actual
hero-tier BUILDING — the one with a real size and significance,
real enough to be a takeover target — had nobody working in it, for
every category except `prison`.

`config.institutionStaffing` (opt-in, default false, the identical
posture `securityForces`/`prisonStaffing` already hold) hires the real,
FULL crew `landmarks.staffingFor` has been computing since the crew
table was written, scaled by the exact `control.maintenanceFor` number
that target's own takeover composition already uses — **reusing that
field directly (`maintenanceFor(...).crew`) rather than re-deriving a
second number for "how many actually work here" versus "how many it
takes to hold it."** A building's own real staff IS what a taker has
to displace or co-opt.

**`prison` is explicitly excluded, and the exclusion is real rather
than redundant with something else.** `prison` has its own real crew
(`state`: cook/officer/engineer/manager) the same as every other
government landmark — without the exclusion, `institutionStaffing`
would hire a SECOND, different crew into a building `prisonStaffing`
already staffs with exactly one warden and one guard, by design. The
first test written for this checked the wrong thing and passed by
accident: with BOTH flags on, `prisonStaffing`'s own `staffed` flag
(set first, since its block runs earlier) already makes
`institutionStaffing`'s own idempotency check skip the prison, so the
exclusion LOOKED redundant and a mutation that deleted it changed
nothing. Isolating the test with `prisonStaffing` left OFF — nothing
else protects the prison in that configuration — is what actually
exercises the real exclusion, and is the twenty-fourth standing rule's
own lesson again: a test has to isolate the SPECIFIC mechanism it
claims to check, not a configuration where something else already
guarantees the outcome.

**A second, genuine "dead code that looks live" instance (the twelfth
standing rule), found by mutation rather than assumed.** The first
draft kept a per-pass `alreadyPicked` `Set` to stop the same real
candidate being hired into two posts at once. Deleting it changed no
test result: `economy.hireEntity` writes an ACTIVE employment record
synchronously, and `economy.getEmployment`'s own live read already
excludes the just-hired candidate from the very next `.find()` call —
the identical real guarantee `prisonStaffing`'s own `['warden',
'guard']` loop has always relied on without a second Set. Removed
rather than kept "for safety," because a guard that cannot fail is
decoration, the twentieth standing rule's own lesson about what a
check has to risk to be worth writing.

All real gates mutation-verified: the opt-in flag itself, the prison
exclusion (correctly isolated the second time), and the double-hire
guarantee (confirmed to hold through `economy.js`'s own synchronous
write rather than through dead local bookkeeping).

Still open from this same request, named rather than silently folded
in here: the casino ORGANIZATION/takeover/post-collapse-money/
inside-job mechanics, loan sharks and bookies as a real informal-economy
mechanic, real cargo tied to the new port-terminal landmark, university
students as a real population, school-type depth (grade/middle/high/
private/religious/performing-arts) and a penitentiary-style inventory
for colleges, car lots/car washes, generalized dollar-store/grocery/
restaurant corporate retail, and the two real mega-employer categories
(logistics warehouses, industrial plants) with St. Louis as the named
worked example — each its own round, the same discipline every
multi-part request in this file has followed.

**A hundred-and-third, from a direct question that turned out to be
right: "I thought we should have more than 24 locations that we try to
duplicate... schools, malls, universities, hospitals, libraries,
museums, parks... all the government buildings, city halls,
skyscrapers. If I'm wrong, let me know."**

**Checked, not guessed, and the answer was: not wrong, and it is two
separate things.** First, `mall` and `park` did not exist as
categories at all — `grep`, not assumed, against every project
document and `landmarks.js` itself. Second, and the real structural
finding: every hero-tier category is drawn WITHOUT REPLACEMENT per
city (`worldgen.js`'s own comment: "a settlement does not get four
airports"), so no city, however large, can ever have a second
hospital or a second school — not a tunable setting, a hard cap.
Measured directly: a generated city of ~800 people got exactly one of
each of six hero categories, zero duplicates, at every
`landmarksPerCity` value tried.

**Asked how to scale a repeat count, the answer was explicit: "Use real
data of real places don't make it up."** Eight real, cited national
rates close the categories the question named — `landmarks.
REPEATABLE_DENSITY_PER_1K`'s own header carries the full citation per
entry: NCES (99,297 public K-12 schools, 2023-24), AHA (6,093
hospitals, 2025 Fast Facts), IMLS (17,000+ library outlets; ~35,000
active museums), NRPA (the 2026 Agency Performance Review's own
directly-reported "2,437 residents per typical park"), Hartford
Institute ("Fast Facts on American Religion," ~355,000 Christian
congregations of its ~370,000 all-faiths estimate), and NCES again
(3,542 degree-granting postsecondary institutions, academic year
2021-22). `mall` is the one entry flagged for real uncertainty in the
source itself — U.S. enclosed-mall counts range roughly 700-1,200 as
of the mid-2020s across the sources found, and 900 is that range's own
midpoint, stated as an estimate rather than presented as precise the
way the others are.

**Left OUT on purpose, named rather than silently guessed**:
`skyscraper` (CTBUH counts ~900-940 U.S. buildings over 150m,
concentrated in ~56 cities — a flat per-capita rate would misrepresent
a distribution this skewed, and no real per-city-size-tier curve was
found to key it on instead); `government-building`/"city hall" (the
only figure found, ~19,500 incorporated municipalities, counts how
many separate CITIES the country has, not how many government
buildings exist within one — a different question, caught before it
was used to answer the wrong one); `mosque`/`synagogue`/`temple`
(Hartford's own combined "~15,000 other-faith congregations" has no
further real breakdown by tradition at hand); and this session's own
`casino`/`fire-station`/`ems-station`/`ranger-station`/`port-terminal`
additions, left for their own future round rather than retrofitted
with a number nobody checked.

**The mechanism is opt-in (`config.realLandmarkDensity`, default
false), the same posture every other behavior-changing flag in this
file already holds**, and it is ADDITIVE to the existing
one-per-city draw rather than a replacement of it: a repeatable
category leaves the ordinary singleton pool entirely when the flag is
on (so it is never drawn twice through two different mechanisms), and
the real EXPECTED count for that category, against the city's own
real, already-generated resident headcount, is drawn with a real
probabilistic rounding — `Math.floor` plus one more with probability
equal to the fractional remainder — never floored to a guaranteed
minimum and never capped at one. **This was the deliberate design
choice that makes the number honest at both ends**: a university's
real rate (about one per 94,600 people) means most small towns should
genuinely get zero, not one, and a church's real rate (about one per
905) means a modest town should genuinely get several, not one. A
flat `Math.round` would have forced a floor of either 0 or 1 onto
every city regardless of size; the fractional draw is what lets a
small city have a real chance at a university without guaranteeing
one, and a large city reliably get several churches without an
invented threshold deciding where "several" starts.

**A genuine mutation-testing near-miss, caught by re-checking at the
right population rather than trusting a green run.** The first
version of the "defaults to false, byte-for-byte unaffected" test
used the suite's usual small fixture (24 residents) — and deleting the
entire `config.realLandmarkDensity &&` gate passed that test
unchanged, because at 24 residents every real rate's own expected
count is small enough that the mutated code's own probabilistic draw
still almost always rounds to zero, with or without the gate. The
twenty-fourth standing rule's shape again, this time about population
size rather than a branch: **a test of a rate-driven mechanism has to
run at a population large enough for the rate to actually produce a
visible difference**, not just large enough to generate without
error. Fixed by running that test at a real population (2,500) where
`church`'s own expected count (~2.65) makes the mutation's effect
impossible to miss — confirmed by re-running the mutation against the
corrected test and watching it fail for real.

Mall's own real crew (`salesperson`/`custodian`/`manager`) and `park`'s
honest `staff: null` (an ordinary park is landscaped civic ground, not
a workplace — a STAFFED park facility is the already-real
`ranger-station`) both reuse real, already-existing occupations;
neither needed a new one. `mall` is explicitly declared NOT to model
the individual stores a real mall contains — a shopping-mall COMPLEX
full of separately-salvageable shops is real, separate, future work,
named here rather than silently implied.

**A hundred-and-fourth, closing the trucking/warehousing/manufacturing/
large-retail round, St. Louis as the worked example a second time —
and it found a real, independent staleness bug one directory over from
the one it was built to fix.**

Three new occupations (`trucker`, `dispatcher`, `assembler`, every one
a cited real BLS SOC code) and two new hero landmark categories
(`distribution-center`, `industrial-plant`) follow the exact
"any other genuinely distinctive feature not covered above" extension
`school`/`casino`/`mall`/`park` already used, with real per-capita
density the same shape `REPEATABLE_DENSITY_PER_1K` already holds:
Census CBP NAICS 493110 for warehousing (a flagged real range — two
secondary sources disagree, 16,753 vs. 18,983 establishments, and a
direct fetch of the Census file itself was not reachable from this
environment) and Census CBP's 500-or-more-employee manufacturing
establishments specifically (3,384 nationally, 2023) for the mega-
employer end of manufacturing the request actually named — "car
plants, food warehouses... chemical plants" is not an ordinary small
machine shop, and the 285,500-establishment all-sizes figure would
have misrepresented it. Two new retail categories close the other two
named directly: `discount-store` (generic over Dollar General/Family
Dollar, ~27,900 combined US locations) and `restaurant` (~749,404 US
locations per the figure third-party sites attribute to the National
Restaurant Association's 2024 data — its own 2025 Pocket Guide
separately headlines "1M+ locations," a different, unreconciled
measure named rather than quietly preferred). A direct follow-up in
the same round ("Walmart's, Targets, Sam's, Costco's") added a third,
`big-box-store`, generic over all four real chains named together as
one phrase, ~7,822 combined US locations.

**The real find, independent of any of that:** the generic "hire the
real crew" and "repeat per real density" mechanisms
(`institutionStaffing`, `realLandmarkDensity`) needed zero changes to
cover either new hero category — both already iterate every category
with a crew and a density figure generically, confirmed by running the
existing `worldgen.test.js` suite unchanged and watching it exercise
the two new categories without a single new assertion. What was NOT
generic, and did not show up until the directly-affected test files
were run: `world-layer/test/exportRegion.test.js`'s own `KEY_CATEGORIES.
length` assertion still said 24 — a number already stale BEFORE this
round, since `server/landmarks.js`'s own list had already grown to 31
across the casino/mall/park rounds with nothing catching it.
**`world-layer`'s own test directory is not part of the
`node --test test/*.test.js` full-suite run this project's own
discipline runs from `vacon-c/`**, so a real drift between the two
copies of the Key sat there for two full rounds, caught only because
this round's own addition pushed the gap from "already wrong" to
"freshly wrong in the same place." The twenty-second standing rule's
shape, one directory over: a file this project's own full-suite
command does not reach is as invisible to that discipline as a
gitignored file is to `git status` — confirmed failing before this
round's changes touched it, by stashing and re-running. `landmark-
packs.test.js`'s own "world-layer's exported Key matches this engine's
Key, exactly" is the real guard that keeps the two lists from drifting
again; the fixed assertion's own count is not.

**The real St. Louis worked example grew the honest way: checked
individually, not generated.** Nine more real greater-St.-Louis
warehouse/trucking/industrial districts named directly (Edwardsville,
Granite City, Pontoon Beach, Sauget, South Broadway, Earth City,
Hazelwood, the St. Charles/I-370 corridor, Hall Street/North Broadway)
were added to `data/st-louis.landmarks.json`'s `areas`, crossing into
Illinois the same way Cahokia Mounds/Confluence Point already do.
Nine real, individually-checked named landmarks — never a generic
placeholder forced into a real place's name, the exact mistake this
pack's own `note` already corrects itself for once (Moolah Temple's
real address) — fill four of those districts (Gateway Commerce Center,
Earth City Business Park, Hazelwood Logistics Center, Sauget Business
Park) and five more real, named corporate/industrial sites asked for
by name a turn later (Nestlé Purina PetCare's real HQ at Checkerboard
Square, the real Procter & Gamble plant at 169 E. Grand Ave., the real
Solutia W.G. Krummrich chemical plant in Sauget — the real chemical
plant this round asked for by category — World Wide Technology's real
~176-acre industrial campus near Edwardsville, and a real, named
Amazon sortation center in Hazelwood). **Checked and corrected before
it shipped, the same way this file's own prior rounds already model**:
World Wide Technology's real global HQ (1 World Wide Way, Maryland
Heights) is a different real asset from its Edwardsville-area
industrial campus — the HQ got no landmark row, since an office
headquarters fits neither `distribution-center` nor `industrial-plant`
honestly, and forcing it into one would have repeated the exact
mistake this pack already corrects for Moolah Temple. Five of the nine
named districts got no landmark row at all; no single real, named
industrial park was confirmed for any of them in this pass, and that
gap is stated in the pack's own `note` field rather than silently left
looking complete.

**A hundred-and-fifth, closing "inventory and car lots, car washes"
and a direct follow-up naming specific real logistics operators —
and it is the clearest instance yet of this file's own "generic
category, real density" precedent extending to a category that
already existed for a different reason.**

`car-lot`/`car-wash` are two more `RETAIL_TYPES` entries, following
the exact shape `discount-store`/`restaurant`/`big-box-store` just
set. The real find is in `discovery.js`: `car-lot`'s honest discovery
pool is the same real `transport` §26 category (car/motorcycle/
scooter, `salvage.js`'s own real PRODUCTS) that `auto-parts-store`
already drew from — a lot full of real, intact vehicles is, if
anything, a MORE literal source of one than a parts store, so this
needed no new category invented, only a second, better-fitting reader
of one that already existed. `car-wash` gets the honest `null` a
service with no real inventory already holds elsewhere in this table
(`stadium-arena`, `park`).

**The follow-up ("Amazon's all over the area... 3-4 Edwardsville...
East St. Louis, Cahokia Heights area, Sauget area... don't forget the
FedExes, UPSs") is six more real, individually-checked landmarks —
and one real, stated gap.** A second, genuinely distinct real Amazon
building in Edwardsville (3931 Lakeview Corporate Dr., checked and
confirmed a different real street address from the Gateway Commerce
Center building already in this pack — third-party trackers disagree
on this building's own facility code, so none is asserted, only the
confirmed address); a real Amazon "mini-fulfillment center" in
Sauget, IL (confirmed via a real news report, ~200 employees at
opening); UPS's real Earth City hub (13818 Rider Trail Dr.) and a
real, smaller UPS delivery center in Belleville, IL (8200 Excellence
Place — a real Metro East city not named directly in the request but
genuinely adjacent to Sauget/East St. Louis, added to `areas` for
this one real facility, the same posture Maryland Heights already
got for World Wide Technology's real HQ); and FedEx Ground's own real
Earth City hub, named in FedEx Ground's own published hub-location
list even though no current street address for it was confirmed (only
a two-decade-old lease record), so the hub itself is asserted and no
address is invented for it.

**Checked and genuinely not found, stated as a gap rather than
quietly dropped**: no confirmed real Amazon, UPS, or FedEx facility
address turned up specifically in East St. Louis or Cahokia Heights —
only unreliable job-aggregator pages that carry inconsistent figures
and read as marketing rather than real facility records, and a real
2021 St. Louis Business Journal report describing an Amazon Metro
East lease that does not name its own municipality. Both of those
were checked and neither is strong enough to hang a named landmark
on, so neither did — the twenty-ninth standing rule's shape again: a
request to look something up is not an instruction to find something
regardless of whether it is really there.

**A hundred-and-sixth, closing "business areas... Clayton... Westport...
U City, which is like our Chinatown... Indians... St. Ann, Northwest
County... Mexicans... our Bosnian population on the south side...
Black American North County... North Side... South Side" — and it
caught a real, uncorrected version of exactly the mistake the
hundred-and-fifth round's own Purina correction had just fixed.**

Five more real areas (Clayton, Westport, University City, St. Ann,
Overland) and four more real landmarks: the real St. Louis County
Government Center in Clayton (the real county seat/business district,
~70 Fortune 500 HQ/branch offices); Westport Plaza, a real 42-acre
mixed-use district in Maryland Heights (kept as its own named area
even though it is genuinely the same immediate place as "Maryland
Heights" above, since the request named it separately); and Jeffrey
Plaza (8635 Olive Blvd) in University City, the real, specific
commercial anchor of the Olive Boulevard corridor St. Louis Public
Radio's own reporting ("Curious Louis: the future of St. Louis'
unofficial Chinatown") documents as the city's real, current,
informally-recognized Chinese-American district — the honest match
for "U City, which is like our Chinatown."

**Checked and corrected before shipping, not after, this time.**
St. Louis's actual HISTORIC Chinatown was Hop Alley, downtown
(roughly 7th/8th and Walnut/Market/Chestnut), real and documented from
1869 until its 1966 demolition for Busch Memorial Stadium's
redevelopment area. It is named in the pack's own `note` as
historical context rather than given a landmark row, because the
hundred-and-fifth standing rule's own lesson applies directly here: a
demolished site is not a standing landmark, and giving one a row would
misrepresent a historical fact as a current one, the same shape as the
Purina correction one round earlier — checked and NOT asserted this
time, instead of checked, asserted, and corrected after the fact.

**Checked and genuinely not found, the same posture**: no real source
ties a specific Indian-American business corridor to Olive Boulevard —
that corridor's own documented community is Chinese, not Indian. A
real 2020 analysis (stlmosaicproject.org) does confirm Indian
immigrants are a real, significant, even the largest, foreign-born
group in the broader St. Louis area, but names no specific
neighborhood for it, so none is asserted here either. St. Ann/Overland
(real, confirmed growing Hispanic populations, ~12.9%/~15.3%
respectively) and Bevo Mill (the real windmill-style building, 4749
Gravois Ave., built 1916, a City of St. Louis Landmark since 1971,
the actual historic anchor of the neighborhood that gives St. Louis's
Bosnian community its nickname "Little Bosnia" — the metro is real and
documented as tied with Chicago for the largest Bosnian-American
population in the U.S.) round out the real, checked facts this
request asked for. North St. Louis city/county's real, extensively
documented majority-Black-American population is named as context in
the pack's own `note`, the same "a region is a region, not an invented
monument standing in for one" treatment the Ozarks already got —
no landmark is forced onto a broad demographic fact about an area.

**Stated explicitly, because this round is the furthest this registry
has gone naming a real neighborhood's real ethnic/cultural character —
none of this demographic color is wired into any mechanic.** This
engine's real per-NPC ethnicity system (`ancestryPacks.js`,
`africanEthnicGroupPacks.js`) already assigns real Census ancestry
data by TRACT POSITION (§88), never by matching a neighborhood's NAME
to an ethnicity, and `test/ethnicity.test.js`'s own forbidden-file scan
(the §9 firewall) still holds completely unchanged. Every fact in this
round is real, cited, geographic CONTEXT for the landmark pack's own
`note` field — the same posture `countryPacks.js`/
`regionalTemperamentPacks.js` already hold for a real fact reported
and never wired to decide an outcome — not a new per-NPC rule.

**A hundred-and-seventh, closing "dock/port workers and cargo" — and
it is a false claim caught in this project's own code, plus a real
idempotence bug found writing the test that closes it.**

`landmarks.js`'s own `port-terminal` comment has, since the hundred-
and-second standing rule, claimed cargo "arrives through" `trade.js`/
`barter.js`. Checked directly rather than trusted — this file's own
opening line about "citation is not presence" — and false: `grep -rn
"port\|cargo\|dockworker" server/trade.js server/barter.js` returns
nothing. A real port-terminal has been staffed (dockworkers, via
`institutionStaffing`) and searchable (`discovery.js`'s own real
materials/metals/textiles pool) all along, but nothing it generated
had ever touched this engine's own resource supply — the actual bulk
cargo a real inland port moves.

**Checked rather than guessed which resource.** The St. Louis worked
example this registry keeps using is itself the answer: USACE's own
2023 state commodity-value data for the Mississippi River basin shows
grain, not metal or ore, as the dominant real cargo — Missouri 42% of
commodity value, Illinois 38%, both grain, with ores/minerals a minor
few percent by comparison. `config.portCargoImports` (opt-in, default
`false`) boosts a city's own real `food` resource supply (already a
real `CITY_RESOURCES` entry, covering grain among other staples) by a
flagged-interpretive, bounded 1.15× for a city that generated a real
`port-terminal` — never an invented `metals` resource type that would
misstate what a real river port actually ships most of.

**The real bug, caught by writing the test rather than reasoning about
it in advance.** The first version scanned the WHOLE accumulated
`w.resources`/`w.properties` for every call, with no idempotency
marker — harmless-looking, because within one call a resource is only
visited once. But this file's own `delta()` testing pattern calls
`generateWorld()` repeatedly against one shared, growing world, and so
does any real session that generates cities in batches. A second call
with the flag on re-found every earlier call's own already-boosted
port city and multiplied its `food` supply AGAIN — the fifteenth
standing rule's own "a delivery pass run twice on an unchanged world
must leave the world unchanged," in a fourth place. Caught by a test
asserting "a city with no real port-terminal gets no boost" failing
with `3` instead of `undefined` — three EARLIER tests' own port cities
were being re-boosted by this LATER test's own call. Fixed with
`resource.portCargoBoosted`, the identical real marker shape
`landmarkProperty.staffed` already uses for `institutionStaffing`.
Mutation-verified: removing the marker's own early-return reproduced
the exact failure, confirming the test actually exercises the gate
rather than passing by accident.

**A hundred-and-eighth, closing a real gap this project's own spec has
named since before this engine existed — "military bases all over the
country... Scott Air Force Base... Jefferson Barracks... a military or
National Guard site off of Goodfellow" and "all the forest
information... all the river and lake information."**

`VACANCY_CONSOLIDATED_MASTER_SPEC.md` §30 reads, verbatim: "*Strategic:*
airports, ports, military sites, power plants, communication centers"
and "*Natural:* caves, forests, mountains, rivers, lakes, underground
areas." Only `cave-system` and the generic `natural-formation` catch-all
were ever built from either line — `military-base`, `forest`, `river`,
`lake` are the rest of it, the same "named in a real document, never
built" shape `school`/`mall`/`park` already closed.

`military-base` takes `propertyType: 'government'` on purpose, not a
new organization archetype — the existing "every OTHER real hero
landmark gets a real operator" pass in `worldgen.js` already assigns
every `government`-type landmark the region's (or civilization's) real
government as operator, with zero new code needed. Its real `garrison`
crew (officer/mechanic/engineer/logistician/physician/manager) reuses
five occupations already real and already `military`-/`government`-
employable in this taxonomy — none invented. `weapons.js`'s own
`availableAt` now gates `machine_gun` on a real `military-base` the
identical way it already gated one on a `government-building` — a real
installation is, if anything, a MORE honest site for a crew-served
automatic weapon than an ordinary government office. Mutation-verified:
removing `military-base` from the gate's own category list reproduced
the exact failure in a new, dedicated test.

**Verified, not just asserted, that sharing an operator does what it
looks like it does.** All four real military-base landmarks placed in
one generated world reported the identical aggregate payroll when
queried by `employer_organization_id` — not a bug, the same shape
`hospital`/`university`/`library`/`school`/`government-building`
already have: every `propertyType: 'government'` landmark shares the
ONE real region/civilization government as its employer, so a query by
employer id alone returns that government's WHOLE payroll, not one
building's. Confirmed by checking that each base's own real garrison
occupations (officer, mechanic, engineer, logistician, physician) are
genuinely present in non-zero, plausible counts, which they are.

`forest`/`river`/`lake` take the same honest `staff: null` `park`/
`cave-system` already hold — genuinely unstaffed, mapped to the
`unmanned` crew for real takeover/control math only. No clean national
per-capita density figure was found for any of the four new categories
(checked, not skipped), so all four stay singleton draws, the same
honest gap `skyscraper`/`government-building` already declare in
`REPEATABLE_DENSITY_PER_1K`'s own header.

Eight real, individually-checked landmarks close the St. Louis worked
example: Scott Air Force Base (genuinely its own census-designated
place in St. Clair County, IL — added as its own area rather than
forced into the existing "Belleville" area, since Belleville is only
one of several real neighboring towns named for it, never its own
municipality); Jefferson Barracks (real, still an active Missouri
National Guard post — the 70th Troop Command, the Guard's largest
brigade — in Lemay, MO, a new area); Goodfellow Federal Center (4300
Goodfellow Blvd., a new "Goodfellow / Natural Bridge" area matching
the real corridor described — a WWII-era Army ammunition plant that
today houses real DoD tenants, checked directly rather than assumed to
be a Guard armory, since no real Guard armory at that exact corner was
found); St. Louis Arsenal (290 Arsenal St., still active, Air
Force-owned, houses the National Geospatial-Intelligence Agency — the
other real "military spot" this pass found by checking rather than
guessing); the Mississippi and Missouri Rivers (added with NO `area` —
both real, named, major rivers spanning far more than any one
neighborhood, the same honest treatment Meramec Caverns/the Ozarks
already got for a real feature too large for one area to hold); Creve
Coeur Lake (a real natural oxbow lake, the second-largest natural lake
in Missouri per the park's own trail map); and Rockwoods Reservation
(a real 1,843-1,880-acre Missouri Department of Conservation forest, a
new "Eureka" area).

**A hundred-and-ninth, and it is mostly a verification round — two
real mechanisms this project already had turned out to already cover
most of what was asked for, and the two real additions that were
needed are both corrections rather than straightforward additions.**

Asked for "every hospital... the Central West End area to
downtown... Fontbonne University... Lincoln University... Harris
Stowe University... take the most unusual buildings in the city,
similar to how the Civil Courts building... is like one of the eight
wonders of the world... should be a mission, and it should be hard to
open and get those things available or have the key... and they
should also hold things on the inside," two of the four parts needed
no new mechanism at all, checked directly rather than assumed:

- **Confluence Point's "hot spot... a lot of missions... should have
  power" is already true, mechanically.** Its category,
  `natural-formation`, is already a hero-tier category
  (`landmarks.isHeroTier`) — `worldgen.js`'s own pack-driven placement
  already turns every hero-tier pack entry into a real property with
  a real `community_id`, which is the one precondition
  `missionTriggers.maybeTriggerMission` checks before it can fire
  anywhere. Confirmed in a real generated world: Confluence Point
  placed with a real `community_id`, same as every other hero-tier
  entry.
- **"Hard to open... have the key... hold things on the inside" is
  `server/hiddenCaches.js`, built for an earlier, separate direct
  instruction ("safes... secret compartments... old Masonic
  buildings... historic buildings") and never re-checked against this
  later, differently-worded request for the same thing.** It already
  gives ANY real landmark property a real 35% chance of a gated cache
  needing a real key item (plus a further +25% for its own
  `HISTORIC_CATEGORIES`), which already covers the Civil Courts
  Building and every hospital/university added in this round the
  moment they exist as real properties — no new mechanic needed, only
  the landmarks themselves.

The two real corrections, both found by checking rather than trusting
the request's own placement:

- **Lincoln University is real and is a real HBCU, and it is not in
  St. Louis.** It is in Jefferson City, MO — roughly 130 miles away,
  its own distinct region — so it is not added to this pack, the same
  "a region is a region, don't force a real place into a neighborhood
  it is not in" discipline Meramec Caverns and the Ozarks already
  got here.
- **Fontbonne University is real, and is not currently an operating
  university.** Its Board of Trustees voted 10 Mar 2024 to close after
  the 2025 summer term, citing declining enrollment and budget
  problems, and Washington University purchased its 16-acre campus.
  Categorizing it as an active `university` the way Harris-Stowe
  genuinely is would have the engine's own "every hero-tier university
  gets real staff" pass auto-hire real faculty at a school that, as of
  this pass, no longer runs one — so it is added as `historic-site`
  instead, the same honest category-correction shape Hop Alley already
  got for being a real place that no longer stands the way a landmark
  row would imply.

**And one "Belleville hospital" name confusion, resolved by checking
the two real candidates rather than picking the one named from
memory.** HSHS St. Elizabeth's — the name that comes to mind first for
"the hospital in Belleville" — actually relocated to O'Fallon, IL in
2017 after 142 years in Belleville. Memorial Hospital Belleville (BJC
HealthCare, 4500 Memorial Drive) is the real hospital still actually
operating in Belleville, and is the one added.

Six more real, straightforwardly-added landmarks round out the
Central-West-End-to-downtown request and the hospital audit: the
Civil Courts Building itself (Downtown, 1928-1930, Klipstein &
Rathmann, a step-pyramid roof modeled on the Mausoleum at
Halicarnassus — one of the Seven Wonders of the Ancient World — and
genuinely distinct from the already-present Old Courthouse, which has
no pyramid); Harris-Stowe State University; St. Louis Children's
Hospital and SSM Health Cardinal Glennon Children's Hospital (both
real, both nationally ranked); SSM Health DePaul Hospital and Mercy
Hospital St. Louis (two new real areas, Bridgeton and Creve Coeur);
and the St. Louis VA Medical Center's John Cochran Division.
Missouri Baptist Medical Center and St. Luke's Hospital are a stated
gap, not an oversight — this pass added what was named directly or
surfaced as clearly major, never an exhaustive hospital registry.
Confirmed in a real generated world: all ten new properties placed
with a real `community_id`, Fontbonne correctly typed `historical_site`
rather than `government` (so no faculty are hired there), and every
other new hospital/university correctly typed `government` and
eligible for the real "every hero-tier institution gets real staff"
pass the same way Barnes-Jewish and Washington University already
are.

**A hundred-and-tenth, and it is the twenty-first standing rule's own
shape found a second time inside a single category this round added —
a brand-new real category can collide with an old, silent assumption
that "this `type` always means an ordinary home," and the suite only
sees it where a fixture happens to reach the collision.**

By direct instruction — Piasa Bird/Alton-Grafton docks, breweries,
haunted/historic sites, Grant's Farm/Botanical Garden/Tower Grove
Park/a second zoo, casinos, stadiums, and big apartment
complexes/public housing, all in one round — the new `apartment-complex`
hero category (`propertyType: 'residential'`, closing the real "big
apartment complexes... Cochran... Peabodys... Streets of St.
Charles... Windham Chase" request, three of which turned out to be
real St. Louis Housing Authority PUBLIC HOUSING developments rather
than market-rate complexes, which is why this also closes the separate
"access to public housing... Section 8" request: individual
voucher-holder addresses are not public data, and HUD's own real,
project-level Public Housing Developments dataset is the honest
substitute, the same shape this file already declined individual
ICE/immigration records with) is the first HERO category ever given
`propertyType: 'residential'` — every other one is government/
commercial/historical_site/agricultural. Two real call sites elsewhere
in this engine had silently assumed `type === 'residential'` means
"an ordinary home from the home-generation path," and a landmark
sharing that type broke both the moment it was actually drawn:

- **`test/building-packs.test.js`/`test/income-packs.test.js`**, both
  filtering newly-created properties by `type === 'residential'` to
  find "the homes this call built" — caught immediately by the full
  suite, because `apartment-complex` is also in the default (no-pack)
  singleton `heroPool`, so an ordinary `generateWorld()` call with no
  landmark pack at all can draw it, same as drawing a skyscraper.
- **`migration.vacanciesByCommunity`**, filtering `type === 'residential'`
  for a real relocating NPC's destination — an apartment-complex
  landmark is NEVER assigned as anyone's `home_property_id` by the
  ordinary home-generation path, so it would read as permanently
  vacant and a single migrating person could be moved into a named,
  real, hundreds-of-unit public-housing building as if it were one
  ordinary single-family home — a modeling inaccuracy this engine has
  no per-unit mechanic for yet (the Overture-building-pack's own
  declared "height is read by nothing" gap, one category over).
- **`statistics.vacancy_rate`**, for the identical reason: a landmark
  never populated by the home-assignment mechanism would read every
  one as permanently vacant regardless of whether it is, silently
  inflating a real, reported statistic.

All three are fixed the same precise way: `!p.landmark_category`
alongside `type === 'residential'`, so "an ordinary home" means
exactly that again. `statistics.residential_share` is deliberately
LEFT UNCHANGED — a named apartment building genuinely is residential
housing stock, and excluding it there would be the wrong fix for a
different question. Mutation-verified by reproducing each failure
first (a direct `node -e` check showing the drawn landmark's inflated
value/footprint inside the "homes" filter, and a direct check showing
it would have been picked up as `vacant`) before applying the fix,
rather than guessing the shape of the bug from the assertion message
alone.

A second, smaller finding from the same round: the first version of
this pass added two real St. Louis craft breweries (Schlafly Tap
Room, Urban Chestnut) as `restaurant` — a RETAIL category — and
`landmark-packs.test.js`'s own real invariant ("a real register holds
no hardware stores, and the pack says so") caught it the same way the
tests above did: this hand-typed pack is deliberately restricted to
hero-tier heritage places, and ordinary commerce is generated per-area
rather than named individually, the same reason Dierbergs/Schnucks
never got a row either. Removed rather than recategorized into a
hero category that would not honestly describe either business, and
named here as a real, citable gap.

Real, cited corrections rather than additions, in the same round:
"the Rams Stadium" is now The Dome at America's Center (the Rams left
for Los Angeles after the 2015 season; the real building today hosts
the UFL's Battlehawks); "Wyndham Chase" is really spelled Windham
Chase; "the zoo off of Riverview" has no real zoo under that exact
name, and the closest real candidate is the St. Louis Zoo's own
under-construction second campus, WildCare Park, in the same general
north-county corridor, stated as an uncertain match rather than
asserted as confirmed. Real, cited and deliberately NOT built: a
river-adjacent property-value/home-dock mechanic (needs its own
scoping round on what "touches a river" structurally means before any
code is written); open national farmland-for-sale data (checked and
declined — no open, structured, current dataset exists; USDA's own
resale file is foreclosure-only and stale since 2018, and the real
commercial listing platforms are not open data); and a finer
Chinese/Indian/Korean/Vietnamese breakdown specific to West County
municipalities (the city-level Asian population totals for Chesterfield
and Ballwin were found and added as real geographic context; the
finer per-nationality ACS tables for those two places specifically
were not pulled this round).

## Active work
Phase 2. `dev-docs/` holds a folder per completed phase; `VACANCY_SEED.md`
is the live working document and `VACANCY_INVENTORY.md` is the file and
route inventory. Both are kept current — if either disagrees with the
code, the code is right and the document is a bug.

**A hundred-and-eleventh, and it is a methodology question answered by
checking rather than building, plus a real data gap closed the same
report-only way every other demographic fact in this registry
already is.**

By direct instruction: "make sure the way we're examining St. Louis
will be duplicated across the country... St. Louis has this [military
bases/forests/rivers/casinos/etc.]... let me check [that]... this is
what those things are for," plus "the nationalities of the schools...
and the hospital workers... because this will affect after the chaos
hits — a lot of these people will be out of place."

**The "duplicate across the country" half needed no new code at
all, checked directly rather than assumed.** `server/landmarkPacks.js`
and `world-layer/exportRegion.js`'s join was already written to be
region-agnostic — nothing in either file names "St. Louis," and
`data/st-louis.landmarks.json` is explicitly the worked EXAMPLE the
import documents point at, not a hardcoded special case. Proved rather
than inferred: a minimal synthetic pack for a different real city
(`{ region: 'Chicago, Illinois', ..., locations: [{ name: 'Willis
Tower', category: 'skyscraper', ... }] }`) placed correctly in a real
generated world through the exact same `config.landmarkPack` path, no
code changed. **The real, repeatable METHOD this project has actually
been running, worth stating as a method rather than leaving implicit
across forty-plus St. Louis-specific standing-rule entries**: for any
new region, check military installations, hospitals, universities,
rivers/lakes/forests, demographic context, and unusual/historic
buildings — in roughly that order, each one researched and cited
before being written down — then assemble a pack the identical shape
`data/st-louis.landmarks.json` already is. Building a SECOND real
city's pack this way is real, substantial, future work (a new
`data/<city>.landmarks.json` plus its own research pass); it is not
a code change, and nothing here pretends it already happened.

**The "nationalities of the schools and the hospital workers" half is
real, and real care was needed to keep it from becoming the one thing
this project's own fortieth standing rule already declined: occupation
tied to ethnicity, in either direction.** `server/workforceNativityPacks.js`
is the closed version — real, cited, NATIONAL figures only
(`physician`/`nurse`: Migration Policy Institute's 2021 Census ACS
tabulation, 26%/16% foreign-born; `teacher`: Brookings/IIR's analysis
of Furuya et al. 2019, ~8%; real top origin countries for each, cited
in the module's own header) — reported through two new `statistics.js`
entries (`estimated_foreign_born_physicians`/`_teachers`) as a derived
ESTIMATE over a real community's own real, already-generated
occupation headcount (`occupations.holdersOf`). No NPC anywhere is
marked foreign-born; no hiring, behavior or outcome reads this module
— `test/workforce-nativity-packs.test.js`'s own scan confirms
`statistics.js` is the only real reader in `server/`. A genuine
per-NPC nativity/birthplace field, closing this the same way
`racePacks.js`/`disabilityPacks.js`/`veteranPacks.js` once closed their
own deferred Census tables, is separate, future work — this round
answers "what does the real national data say," not "which NPC was
born where."

**"After the chaos hits, a lot of these people will be out of place
and not in their own country or city" is a real framing this engine
already has most of the pieces for, pointed out rather than rebuilt.**
`migration.js`'s own real relocation mechanics (`vacanciesByCommunity`,
`relocate`) already move a real NPC to a different real community,
including `migration type: 'forced'` for exactly this kind of
displacement; `fugitives.js`'s real pursuit mechanism already tracks
someone who has left their home community/city, with `countryPacks.js`
and `migrationPathwayPacks.js` layering real country-of-origin and
real-migration-pathway context onto an NPC's own ancestry group.
Nothing new needed building for this round; the connection between
"people displaced after collapse" and "the real mechanisms that
already model displacement" is the deliverable, and a genuinely new
mass-displacement-at-scale mechanic (as opposed to the individual
relocations these modules already handle) is real, separate, future
work if ever asked for directly.

**A hundred-and-twelfth, picking the long-pending task tracker back
up: "comprehensive global country coverage."** The thirty-ninth
standing rule already named the real gap when `countryPacks.js` was
built — 36 countries, keyed on `ancestryPacks.GROUPS`, "not all
190-odd countries on Earth." Closing that to literal completeness at
the SAME depth (regime score, military expenditure, incarceration,
immigration flows, individually researched per country) is not one
round's work. `server/globalIncomeClassification.js` closes the
single most load-bearing field instead, honestly scoped: 122 more
real countries with a real World Bank income level (the same FY2027
thresholds `countryPacks.INCOME_THRESHOLDS_USD` already carries), no
conflict level/government type/military data for any of them. Every
entry is confidence-flagged — `bracket-estimate` for the brackets
checked against well-established, stable classifications rather than
individually re-verified this round, `checked` for four genuinely
borderline economies (Romania, Moldova, Tunisia, Sri Lanka) that were
directly verified. `countryPacks.COUNTRIES` is checked first and
always wins where both tables cover the same country — the deeper,
individually-researched figure is always the more authoritative one.
A handful of countries (North Korea, most microstates) are left out
entirely rather than guessed, the same "no reliable figure found"
honesty `oilProducer` already holds for most of the deep table. Full
global coverage AT THE DEEP TABLE'S OWN STANDARD remains a real,
stated, much larger gap — this closes the income-level slice of it,
not the whole thing.

**A hundred-and-thirteenth, picking the tracker's next pending task
up: a real opposing force and real variance for whether an area holds
or falls.** `territory.js#resolveTerritoryControl` was purely
deterministic — `controlScore = avg(territory, power)` against a
fixed `CONTESTED_THRESHOLD`/`FORTIFIED_THRESHOLD`, zero opposition,
zero randomness — distinct from the already-real, already-calibrated
abstract `statecraft.garrisonIn` signal `authority.js` reads
elsewhere, which this round deliberately leaves untouched.
`orgArchetypes.js` gains a real `'national guard'` entry (`type:
government`, `reach: region`, never `isFaction` — a state institution,
not a landholding faction), which required extending
`orgArchetypes.REACHES` to include `'region'` (enforced by
`test/org-archetypes.test.js`'s own enum check, caught before this
shipped). `worldgen.js` founds one per region, opt-in behind a new
`nationalGuard: false` default — every existing `generateWorld()` call
is byte-for-byte unaffected — and deliberately coupled to
`scopedGovernments` also being true, since a Guard answering to a
region government that was never founded would be incoherent.

`territory.js#nationalGuardPowerFor` reads a founded Guard's own LIVE
`power` trait for a block's region (through `migration.regionOfCity`,
required lazily to avoid a require-cycle, same precedent
`authority.js`'s own lazy `statecraft` require already set) and
`resolveTerritoryControl` subtracts it, scaled by
`NATIONAL_GUARD_OPPOSITION_WEIGHT = 0.2` — measured, not guessed: a
real generated world's factions span controlScore 34-62 (median 59),
and a weight any higher would make an ordinary Guard dominate every
hold outright. `controlVariance` adds real seeded jitter
(`seeded.seededDraw`, keyed on `[seed, 'territory-control-variance',
blockId, tick]`) across `VARIANCE_RANGE = 10`, closing the actual gap
the task named — a deterministic score before this round could never
produce two different outcomes for the same inputs, so "holds or
falls" was never actually a question. Mutation-verified: zeroing
`NATIONAL_GUARD_OPPOSITION_WEIGHT` is caught by exactly one of
`test/territory-national-guard.test.js`'s six tests, confirming the
weight is load-bearing rather than decorative.

**A hundred-and-fourteenth, closing the next pending task: a real
carry-capacity limit, and the "bags" half of the request turned out
to already exist.** `vehicles.js`'s own header had already declared
this gap honestly — "a real number with nothing real to multiply."
`server/carryCapacity.js` closes it, and measures capacity by real
item COUNT rather than weight, because no item in this engine's own
catalogue (`items.js`'s real §26/§27/§28 vocabulary) carries a
weight or size field — the same honest "declare the simpler real
thing rather than invent the harder one" choice this file's own
thirty-third standing rule already made for a body-composition
index. `salvage.js`'s own `container` product (Tier 1, Crafting,
real materials — plastic/scrap_metal/junk) had been real and
craftable since that file was written, with zero consumers anywhere
in `server/` — the eleventh standing rule's own trap, found rather
than built from scratch.

Wired into exactly one real consumer this round: `discovery.search`
is the one place a player actually ACQUIRES an item through a real
action, so a find that would put the searcher over capacity is still
a real find (the location still loses it, the same honest "searched
and found nothing you could carry" cost the existing empty-candidates
branch already pays) but is not added to the holder's own inventory —
reported as `carried: false` rather than silently dropped.
`heists.js`/`barter.js`/other `inventory.give` call sites are
deliberately NOT gated this round, named here as real, separate,
future work rather than silently implied. Mutation-verified: removing
the capacity check from `discovery.search`'s book-kind branch is
caught by exactly one of `test/carry-capacity.test.js`'s eight tests.

**A hundred-and-fifteenth, closing the next pending task: a bystander
is a real witness this engine did not yet have.** `policing.js`'s own
`VICTIM_BONUS` comment already says the victim "is a witness this
engine actually has" — true, and incomplete. `crime.js#recordCrime`'s
own knowledge-write is the victim's direct, immediate perception of an
incident; everyone else in the community had no such thing, only
`media.runWordOfMouth`'s slow spread from the victim outward, identical
to someone who was never there.

Scoped to `gun` — the one category this file already treats as the
more specific, visibly armed fact (`recordEscalation`'s own header) —
because an ordinary theft does not alarm a whole neighbourhood the way
a gun being fired does. Every other living resident of the same
community (never the perpetrator or victim, who are already covered by
their own existing write-backs) gets two real things, immediately, at
the incident's own tick: a real stress load (`behavior.applyStress`,
`WITNESS_STRESS = 8`, flagged interpretive and placed between
`engine.SHOWDOWN_STRESS_WIN` (5) and `SHOWDOWN_STRESS_LOSS` (15) — a
witnessed shooting is scarier than winning a fight, and you are not
the one who was hurt), and a real, direct `entity_knowledge` fact about
the perpetrator. **The confidence is not a second, invented "distant
witness" discount** — it reuses the exact same mechanism the victim's
own knowledge-write already uses (`perception.receivedConfidence`
against the perpetrator's own real evasion skill), so each bystander's
own real perception sets their own real confidence, the same way it
already does for the victim.

`policing.js` gained a real `WITNESS_BONUS` (0.1, half of
`VICTIM_BONUS`'s 0.2 — a bystander is corroborating evidence, not the
primary account) and `hasRealWitness`, which checks whether anyone
other than the victim holds a real, same-tick fact about the specific
perpetrator. Boolean-gated the same shape `victimBonus` already is, not
scaled by a raw headcount with no measured basis behind it. Mutation-
verified twice: disabling the bystander block in `recordCrime` is
caught by 4 of `test/weapon-witnesses.test.js`'s eight tests; zeroing
`WITNESS_BONUS` is caught by 2 more.

**A hundred-and-sixteenth, closing the next pending task: a disguise
is the situational half `policing.evasionOf`'s own header had never
had.** That function's real Stealth/Deception/Black Market Ties/Heat
Tolerance average is explicitly "who this person IS" — skill, not
choice. A mask or a wig is the opposite: a choice made for one offence,
which reaches an unskilled person exactly as much as a skilled one.

`server/disguise.js` is the new, small module — a named item list
(`DISGUISE_ITEM_NAMES = ['mask', 'wig']`, the same shape
`weapons.FIREARM_NAMES` already takes, rather than a bare
`inventory.hasEquippedCategory(..., 'clothing')`, which would also
catch `salvage.js`'s own ordinary `woven_garment`) and `isDisguised`,
equipped-only, the same real distinction `weapons.equippedFirearm`
already draws for a gun in a bag. `mask`/`wig` are real, craftable
`salvage.js` PRODUCTS (Tier 1/Tier 2 Crafting, real materials —
cloth/plastic for a mask, raw_fiber for a wig) — the same split
`zip_gun` already has between `salvage.js` (how to build one) and the
consuming file (what it means), so this is a real item with a real
acquisition path, not a flag nothing can ever set.

**Wired into exactly one real function — `policing.evasionOf` — and
every real consumer of that number inherits it for free.**
`crime.recordCrime`'s own victim- and bystander-witness confidence
(task #35) and `policing.clearanceChance`'s evasion factor both
already read `evasionOf`; a disguise bonus added there (`
DISGUISE_EVASION_BONUS = 0.2`, flagged interpretive, the same magnitude
as `VICTIM_BONUS` in the opposite direction) reaches both without a
second confidence model or a second clearance check. Bounded to 1, the
same clamp the function's own base skill average already carries.
Mutation-verified: zeroing the bonus in `evasionOf` is caught by 4 of
`test/disguise.test.js`'s seven tests.

**A hundred-and-seventeenth, closing the next pending task: a stolen
car was priced identically to a clean one, because nothing in this
schema ever recorded where it came from.** `vehicles.stealVehicle`
moved a real vehicle via `inventory.transfer` and recorded a real
theft; what happened after that was an ordinary holding, sellable to
anybody through `barter.exchange` at the exact same price a legitimate
owner would get. A resale market needs a real difference between a hot
car and a clean one, and there was none.

`vehicles.stealVehicle` now sets a real `stolen: true` flag directly on
the resulting holding row — a known, stated limitation named in its own
comment: the flag lives on the row (itemName + condition), the real
grain `inventory.js` has, so the rare case of a thief already holding
an identical legitimate vehicle is not separately tracked.
`server/fencing.js` is the new module: `isFence` reads the real
`criminal.'Black Market Ties'` trait `policing.evasionOf` already
treats as "moves things without getting caught" — measured, not
guessed, against a real 180-NPC generated population (min 10, median
52, p75 75, **p90 87**, p95 92, max 95), and `FENCE_BLACK_MARKET_TIES_
FLOOR = 87` is that measured p90, the real top tenth of this
population by the trait that already means this.

`barter.agreedPrice`/`exchange` both gained a real, optional
`priceMultiplier` (default 1 — every existing call stays byte-for-byte
unaffected) rather than a second pricing path, and `exchange` itself
now refuses to move ANY holding carrying `stolen: true` to a buyer who
is not a real fence — generic over every item, not hardcoded to
vehicles, so a future stolen-goods producer closes the same gap for
free. `FENCE_PRICE_MULTIPLIER = 0.6`, flagged interpretive the same
honesty `VICTIM_BONUS`/`DISGUISE_EVASION_BONUS` already carry — a fence
prices in the real risk of moving stolen goods. Mutation-verified
twice: disabling the stolen-goods gate is caught by 2 of
`test/fencing.test.js`'s eight tests; removing `priceMultiplier` from
`agreedPrice`'s own computation is caught by 1 more.

**A hundred-and-eighteenth, closing the next pending task: stakeouts
and witness intimidation, built as two separate real mechanics rather
than one, because they answer two different questions.** A stakeout is
about REDUCING RISK on a planned crime; intimidation is about SUPPRESSING
WHAT A WITNESS ALREADY KNOWS after one has already happened. Conflating
them would have meant one mechanic quietly doing two jobs, the same
mistake this file's own header warns against when a computed field gets
written over.

**Stakeouts live in `server/heists.js`, next to the mechanic they
narrow, rather than a new file.** `stakeOut(worldState, entityId,
targetOrganizationId, options)` records a real, retrievable intel entry
— who watched, which real target, when, and that target's own
already-computed `targetDefenseOf` — and `hasRecentStakeout` is what
`attemptHeist` now checks before computing `detectionChance`.
`STAKEOUT_DETECTION_REDUCTION` (0.1, flagged interpretive, the same
honesty every other hand-fitted band in this file carries) subtracts
straight off `detectionChanceFor`'s own result, clamped at 0 — real
intel lowers the chance of being IDENTIFIED, never the chance of
getting the loot, because `successChanceFor` already has its own real
skill/crew terms and a stakeout is planning, not skill.
`STAKEOUT_RECENCY_TICKS` (14, two real weeks at this engine's "a tick is
a day" convention) is how long that intel stays good before the
target's own guard pattern could plausibly have changed under it.

**Intimidation is `server/intimidation.js`, a new module, because it
reads a different pair of real traits nothing else in this engine
reads together.** `reputation.Fear Factor` and `reputation.Notoriety`
are two more entries in the eleventh standing rule's own list — real,
generated on every NPC, read by zero consumers anywhere, confirmed
directly by grep before writing a line of this. `emotional.Resilience`
is the real counter-term, already read elsewhere
(`behavior.js#loadMultiplier`) as how hard somebody is to rattle — the
witness's resistance to the intimidator's own fear/notoriety, not a
second property of the intimidator. `intimidationChanceFor` is weighted
(Fear 0.5, Notoriety 0.3, Resilience 0.4) and centred on 50 vs. 50 the
same way the twelfth standing rule's own case study insists on: an
ordinary intimidator against an ordinary witness is exactly a coin
flip, confirmed by a direct test rather than assumed from the formula.

**A successful intimidation suppresses the witness's existing
`entity_knowledge` confidence by a real, bounded fraction
(`INTIMIDATION_SUPPRESSION = 0.7`) — it does not erase the row.** A
frightened witness is less willing to assert what they know, not
suddenly ignorant of it, and this project's own knowledge rows are a
point-in-time record (see the fourteenth standing rule's sibling
reasoning on never deleting a historical fact). `distortion_level`
moves with it, the identical `1 - confidence` relationship
`crime.js#recordCrime`'s own witness rows (task #35) already hold.
Real stress (`behavior.applyStress`) and a real memory
(`worldStore.addMemory`) land on the witness either way — being
confronted is itself the event, whether or not it changes what they are
willing to say.

**No ninth `crime.CRIME_CATEGORIES` entry was added for this, on
purpose.** The master spec's category vocabulary is closed and already
covers eight real categories; intimidation is an action on an existing
witness-knowledge row, not a new offence type, and extending that list
without checking the spec first would have been exactly the kind of
unwritten decision this file exists to catch.

Mutation-verified twice: zeroing `STAKEOUT_DETECTION_REDUCTION`'s effect
in `attemptHeist` is caught by 2 of `test/stakeout-intimidation.test.js`'s
own tests; zeroing `INTIMIDATION_SUPPRESSION` is caught by 2 more.

**A hundred-and-nineteenth, and it is a new real mechanic by direct
instruction rather than the next pending task: group combat ("a gang
war... 5 on 10"), with explicit design goals stated outright —
realistic, not mass death; people are not trying to die; a fight can
be "called in" and stopped before it goes that far; losing is better
answered by a hospital than by "total defeat."**

**Checked before any of it was designed: violence in this engine
currently hurts nobody at all.** `keys.resolveAggression` and
`crime.recordEscalation` raise `conflict`/stress and file a real
incident — `grep -n "recordDeath\|killEntity" server/keys.js
server/crime.js server/tick.js` returned nothing. A violent offence
has been consequence-free, physically, since the day either file was
written; `mortality.DEATH_CAUSES` has carried a real `'violence'`
entry with zero writers the whole time — the eleventh standing rule's
own shape, one more column over.

**The team rating is reused, not invented.** `contest.js`'s own
header already found this exact gap once for one-on-one bouts —
`combat` traits generated on every NPC, read by nothing — and built
`rateEntity`/`winProbability` to close it, with its own explicit,
correct reasoning for leaving `Bloodlust` out of the rating ("appetite
for violence, not skill at it"). `server/groupFights.js#teamRatingOf`
is the mean of that identical real rating across a SIDE rather than a
second, disagreeing formula for groups. Side size is a real, bounded
RATIO term on top of it (`sizeEdgeFor`, the nineteenth standing rule's
own "composition as a ratio" lesson one level over), capped so a
numbers advantage is real without being an automatic massacre.

**Severity is weighted so injury is the expected loss and death is
the measured rare tail — checked directly rather than asserted.** A
first version gave death and injury each a separate numeric "cap"
(0.25, 0.85) alongside their real weighted formula, and a direct test
at the worst input this model can produce (margin 1, Bloodlust 100)
found NEITHER cap ever reachable — the weighted terms themselves only
ever sum to 0.165 for death and 0.75 for injury. A clamp that can
never bind is decorative, the twentieth standing rule's own shape one
file over, so both were removed; the real ceiling is just the
formula's own weighted sum, worked out and asserted directly rather
than copied into a second constant that could silently drift from it.

**"Called in and stopped" reuses `authority.writOf` directly.** Its
own `.writ` is already a real `[0,1]` measure of how far real
authority reaches an area — the same number `regimeFor` thresholds
into governed/contested/lawless — so a real draw against it, checked
BEFORE severity is ever rolled, is the realistic version of someone
calling it in: a governed area has a real, measured chance nobody
gets hurt; a lawless one does not. No second notion of "how much
authority is here" was invented beside the one this engine already
had.

**Hospitalization mirrors `justice.imprison`'s own real shape on
purpose — a status flag plus a real release tick, with a release pass
in the same tick-pipeline slot as every other timed unavailability.**
`advanceHospitalStays` is wired into `tick.js`'s Security phase next
to the drug-trade and fraud passes it already runs beside. Death is
`mortality.killEntity` — permanent, the real cost the explicit design
asked for by saying a hospital stay should be quicker to return from
than death, which only means something if death does not return at
all.

**The one real player choice is opt-IN, because the safe outcome is
already the default.** An injured loser is hospitalized without
anyone having to ask for it; `continueFight` is the one new function,
pulling a hospitalized survivor back out to fight on at a real,
bounded rating penalty for fighting hurt
(`CONTINUE_FIGHT_RATING_PENALTY`). That is the whole mechanism for
"it's better to go to the hospital than to go all the way to your
defeat" — the safer path needs no verb, and the riskier one does.

Mutation-verified five times: disabling the intervention gate,
zeroing the size edge, forcing `severityFor` to always return
`'unharmed'`, removing `continueFight`'s handicap, and disabling
`advanceHospitalStays`'s own release-tick check are each caught by a
real test in `test/group-fights.test.js`.

**Extended the same day, by direct instruction: recovery does not have
to be a literal hospital, and a real in-house medic should matter.**
"You go to a house and somebody could assist you... this also helps
by having this in-house... it helps things speed up the process"; a
tribe's own nurse or physician may also refer a case elsewhere —
"maybe in a different tribe or a hospital or a different town."

`recoveryPlanFor` reads the patient's own real household first
(`householdOf` — every living member of any real organization AND any
real family they actually belong to, via `membership.organizationsOf`/
`membersOf` and `familyMemberships`, never an invented "medical
roster") for a real, currently-active employment record whose
`position` is `nurse` or `physician` — `occupations.js`'s own real
occupations, the identical ones task #14's prison-staff round and
task #69's hospital-staffing round already made real and hireable.
Found in-house, recovery is faster (`IN_HOUSE_RECOVERY_TICKS`, flagged
interpretive, strictly less than `HOSPITAL_RECOVERY_TICKS`). Not
found, `recoveryPlanFor` looks for a real referral anywhere else in
the world — found or not, the duration stays at the unstaffed
default, because travelling to a real specialist is real expertise,
not real speed. Keeping a nurse or physician in the family or the
organization is the one concrete reward; a referral is honest, not a
shortcut.

Mutation-verified three more times: removing the in-house speed bonus,
widening `medicAmong` to ignore the household it was scoped to, and
widening `MEDICAL_POSITIONS` to count a real `orderly` (SOC 31-1133,
a real, different, lower-skill occupation `nurse`'s own header already
distinguishes itself from) are each caught by a real test.

**A hundred-and-twentieth, closing the next pending task: pervasive
corruption across institutions, plus looting/B&E during collapse —
and it found a real crash this round's own fixture-only tests could
not see.**

**"Pervasive... across institutions" generalizes a real cut this
engine already made three times, rather than inventing a fourth.**
`roguePolice.js` (police), `justice.js`'s prison-break pass and
`drugTrade.js`'s prison-smuggling pass (guards/wardens) all already
read the identical real `leadership.'Corruption Risk'` trait against
the identical real, measured `CORRUPTION_DEFECTION_THRESHOLD` — the
trait scale's own neutral centre, not a fitted number. `server/
corruption.js#runEmbezzlement` reuses both directly rather than a
second corruption vocabulary, applied to every real, currently-active
employment record at every real organization with real `assets` —
pervasive in the literal sense, not scoped to one institution type.
The skim itself (`EMBEZZLEMENT_SKIM_FRACTION`, flagged interpretive,
deliberately small) reuses `crime.BASE_DEPRIVATION_RISK` for the
per-tick rate rather than a second invented order of magnitude.

**"Looting/B&E during collapse" needed no new break-in mechanic at
all — the real trigger and the real mechanic already existed, just
never connected.** `authority.writOf`/`regimeFor` already compute, every
tick, whether a community has gone `lawless` — the real, measured
"collapse" this engine already tracks. `salvage.stripProperty` already
exists too, with its own real refusals (an occupied home, an operated
business, a building already stripped to nothing) built in — before
this round its only caller was a player's own `strip-building` verb.
`runCollapseLooting` is the ambient version: in a real lawless
community, a real resident breaks into a real, eligible, vacant
building there through the identical function, recorded as a real
`property` offence.

**The real crash, found running the exact kind of long, real,
generated-world test the sixteenth standing rule's own header already
warned would be needed.** `justice.answerByGroup`'s real restitution
path — `inventory.transfer(fromId: offender, toId: victim)` — has
always asserted its sender and recipient are different living
people, and nothing before this round had ever recorded a crime
incident where they were not. `runEmbezzlement`'s first version named
`victimId: org.leader_id` unconditionally, so a corrupt LEADER
embezzling from their OWN organization recorded themselves as their
own victim — invisible in every unit test built on a hand-made
fixture, because none of them ran long enough, on a real enough
world, for a leader to be the one who happened to qualify. It threw
on the very first 200-tick generated-world test that exercises
`runSecurityPhase` end to end (`test/authority.test.js`), stopping the
tick entirely — not a wrong number, the world halted, the sixteenth
standing rule's own "the tick threw and the world stopped" shape a
second time. Fixed the same way `runCollapseLooting`'s own victimless
incidents already were: `victimId` is null whenever the perpetrator
and the organization's leader are the same real person, because the
organization itself — not a specific individual — is the honest
victim of self-dealing, and there is no entity id for an organization
to name as one.

Mutation-verified three times: removing the `Corruption Risk`
eligibility gate, removing the `lawless`-regime gate (caught only
after strengthening the governed-area test's own population and tick
budget — a first version's 2 residents over 1000 ticks was not
reliably enough real draws to catch it, the same "a probabilistic
test has to be given enough trials to be a real guard" lesson this
file's seventeenth standing rule already states for a different
mechanism), and zeroing the skim fraction are each caught by a real
test in `test/corruption.test.js`.

**A hundred-and-twenty-second, closing the next pending task: an
extortion mechanic (corrupt forces/gangs/tribes vs. arriving
businesses) — and a numbering note worth stating rather than quietly
working around.** Checking which standing-rule number was actually
free found that `README.md` and `VACANCY_INVENTORY.md` already cite a
**hundred-and-twenty-first** standing rule for `server/bluff.js`
(task #40's bluffing/intimidation mechanic, still `in_progress`) that
this file itself never received — a real, pre-existing documentation
gap belonging to that task, not this one. Left exactly as found
rather than silently backfilled on this task's own turn; this entry
takes the next genuinely open number, hundred-and-twenty-second.

**The real "who holds this ground when the state does not" pair
`heat.js` already established is reused directly, rather than a
second territory model.** `authority.writOf`'s real regime (never
`governed` — the state's own `judge`→`imprison` chain already answers
a governed area completely, the identical reasoning `heat.js`'s own
header gives for leaving government/police heat out of its scope) and
`authority.holderOf`'s real strongest-territory-block faction are
exactly the pair `describeAuthority` already calls `holderOf` only
when `regime !== 'governed'` — checked directly in that function
before writing this one, not assumed. `server/extortion.js
#operatingBusinessesIn` finds every real business operating a real
property in that ground, excluding the faction's own operated
property by construction — a faction never extorts itself.

**Pay or refuse reuses a real existing trait rather than inventing a
"willingness to pay" dimension.** `combat.'Composure Under Fire'` —
the same combat trait family `groupFights.js` already reuses for who
stands and fights — against the trait scale's own neutral centre (50,
the identical reused cutoff `roguePolice.CORRUPTION_DEFECTION_
THRESHOLD` already anchors to) decides it. This is a one-shot draw per
extortion attempt, never a value sampled repeatedly while rising, so
the seventeenth standing rule's warning about a repeatedly-sampled
escalation floor does not apply here the way it did to
`resolveAggression`.

**Refusal deliberately does NOT call `salvage.stripProperty`.** That
function refuses an operated business on purpose — its own real,
already-enforced "this is somebody's home or livelihood, not salvage"
rule — which is exactly backwards for a refused extortion demand,
which needs retaliatory damage to a business that is very much still
operating. The property's own real `condition` is reduced directly
instead, by `VANDALISM_CONDITION_COST` — set equal to
`salvage.STRIP_CONDITION_COST` (10), the identical real magnitude this
engine already uses for "a building took a real damage event," rather
than a second invented number for the same kind of event. Refusal also
raises real heat (`heat.raiseHeat`) between the business's leader and
the faction, reusing that file's own mechanism directly, and is
recorded as the closest real, already-enumerated crime category
(`property`) rather than a ninth invented one — the same
reuse-the-closest-real-category choice `corruption.js` already made
twice in the entry just above this one. Paying moves a real,
`crime.BASE_DEPRIVATION_RISK`-rated fraction of the business's own
`assets` to the faction, recorded as `theft` — the closest real
category to money taken from an operating business under coercion,
never `fraud` (no false pretence here).

**A real test-robustness lesson repeated, not re-learned.** The first
version of three of these tests used a 3000-tick budget against
`EXTORTION_RATE`'s real per-tick probability, which gives only an
~83% chance of a single real draw landing — not a reliable guard,
and not a mutation catch either, confirmed directly: a mutated,
gate-removed version of the `governed`-regime check passed the
`governed`-community test outright at that budget. Fixed the same way
`corruption.test.js`'s own governed-area test already was — a larger
population (ten real operating businesses) over a larger tick budget
(5000), giving the mutation ~30 expected real draws to be caught on
rather than one single draw's worth of luck. Mutation-verified three
times: removing the `governed`-regime gate, removing the faction
self-exclusion check, and forcing every demand to comply regardless of
the business leader's real Composure — each caught by a real test in
`test/extortion.test.js`.

**A hundred-and-twenty-third, closing the next pending task: a
penitentiary inventory list (inmate-made weapons, commissary, etc.) —
and a decorative-guard catch found writing its own mutation check.**

**Inmate-made weapons needed no new crafting mechanic at all — only a
new real name in the one real crafting system this engine already
has.** `salvage.js`'s `PRODUCTS`/`RECIPES`/`canMake`/`make` already
hold `blade`/`club`/`zip_gun`, each split the identical way across two
files: the consuming module knows the item's real name and meaning,
`salvage.js` knows how to build it. `shank` follows the same split.
Checked directly before writing an ambient caller for it: `grep -n
"salvage\.\(make\|canMake\)" server/tick.js` returns nothing at all —
crafting in this engine has never had an ambient, NPC-driven caller
for ANY product, so giving `shank` one would be a double standard
against every weapon already in the catalogue. It is reachable the
same way `blade`/`zip_gun` already are: the real, existing
`make-thing` player verb.

**The first version of the recipe broke a real, pre-existing guard,
and the fix is worth recording because it is this project's own
"everything has value" claim pointed at a new ingredient rather than
a new output.** `shank`'s first recipe needed one `toothbrush` —
`penitentiary.js#COMMISSARY_CATALOG`'s own real, purchasable item —
and `test/salvage.test.js`'s own "every ingredient in every
alternative is a real material or a real primary-harvest item" guard
failed immediately: a toothbrush is a purchased commissary good, not
a real `salvage.MATERIALS` entry or a `produce.PRIMARY_PRODUCE` one,
so it broke the exact closed-loop claim that test exists to hold.
Fixed by using the real material a toothbrush is actually made of —
`plastic`, already a real, reachable `MATERIALS` entry — never a
second vocabulary and never weakening the guard to let a purchased
good through. The real "buy one, then sharpen it" narrative survives
in the comments; the mechanical ingredient is the real material.

**Commissary is the real new mechanic, because nothing else in this
engine lets an NPC spend real money on a real item outside production
or theft.** Checked directly: `grep -n "'buy'\|'purchase'"
server/actions.js` returns nothing. `runCommissaryPurchases` reuses
`justice.inmatesOf` (already built and exported — never a second
"who is locked up here" query) over every real prison property
(`properties.landmark_category === 'prison'`, the identical filter
`drugTrade.js#runPrisonSmuggling` already uses), draws a real,
affordable item from `COMMISSARY_CATALOG` against
`crime.BASE_DEPRIVATION_RISK` (the identical reused per-person-per-
tick rate `corruption.js`/`extortion.js` already established this
round), pays its real price out of the inmate's own real savings, and
credits the real money to the prison's own real operating
organization's `assets` — the same direct-mutation pattern
`corruption.js#runEmbezzlement` already uses, so a purchase is never
money vanishing into nowhere. `registerCommissaryItems` follows the
identical real registration shape `drugTrade.js#registerDrugItems`
already established.

**A decorative-guard catch, found while writing this round's own
mutation check rather than years later.** The first version of
`runCommissaryPurchases` had a separate `if (savings <= 0) continue;`
ahead of the real affordability filter. Mutating it away changed
NOTHING observable — `affordableItemsFor` already returns an empty
list for any non-positive balance, because every real catalogue price
is positive, so the dedicated check was fully subsumed by the one two
lines below it. This is the twentieth standing rule's shape one size
smaller: not a guard whose own output is its evidence, but a guard
with no real effect a mutation can ever expose, found specifically
BECAUSE this round's own discipline requires trying to break every
gate and checking that something actually fails. Removed rather than
kept as harmless decoration, with the real, demonstrable gate
(`affordableItemsFor`'s price filter) left to do the one job both
lines were attempting. Mutation-verified three times on the corrected
source: the real affordability filter, the real operator-asset
credit, and the real `justice.inmatesOf` call (swapped for a bare
`status === 'imprisoned'` scan, which a real inmate with no actual
open court case would then wrongly pass) — each caught by a real test
in `test/penitentiary.test.js`.

**A hundred-and-twenty-fourth, closing the next pending task: a
playbook/role-allocation system (assign N members to strategy/
security/etc.) — found, before writing a line of it, to already have
its real primitive built under a different task number.**

**Checking for overlap with task #44 first, as planned, found the
whole primitive already real.** `leadership.js#assignRole` IS "org/
tribe task delegation (assign members to tasks, gated on leadership/
loyalty)" — a real leader assigns one real subordinate one role,
through `complianceDraw`'s real loyalty-gated probability (the
identical mechanism `directMission` already uses), writing the real
`entityOrganizationMemberships.role_in_org` column. So this round adds
exactly what task #44 does not have, never a second, disagreeing
assignment mechanism: BULK assignment (N members, one call) and a
BOUNDED real vocabulary (the task's own "strategy/security/etc.",
never `assignRole`'s own open free text for organizations).

**A citation checked and found false before it could ship.** The
first draft of `PLAYBOOK_CATEGORIES`'s own header claimed the
vocabulary was grounded in a `Security`/`Diplomacy` dimension
`traitDefinitions.ORGANIZATION_DEFINITIONS` already measures. Checked
directly before writing it down for good: that family names nine real
dimensions (`power`, `membership`, `production`, `territory`,
`resources`, `leadershipQuality`, `internalLoyalty`, `diplomacy`,
`growthPotential`) and none of them is "security" or "operations" —
so the claim was wrong, caught by reading the actual list rather than
trusting what sounded plausible. The corrected header says so plainly:
the vocabulary is flagged interpretive, kept to the task's own two
named examples plus two further functional areas small enough to
stay honestly invented, never dressed up as derived from a sheet that
does not actually name them.

**One member's failure must not erase what happened to the others in
the same bulk call, and the naive version genuinely does erase it.**
`assignRole` RETURNS `{complied: false}` for a real loyalty refusal —
not an exception — but it THROWS for a real input error (not a
member of the organization, the organization is a gang/faction,
naming the leader as their own subordinate). A bare `Array.prototype.
map` calling `assignRole` once per subordinate would let the first
such throw abort the whole batch, discarding the real, already-applied
outcome for every member processed before it — confirmed directly: a
two-member batch where the first member actually complies and the
second is not a real member throws past the first member's own
already-set `role_in_org`, which stays set even though the function
call that produced it never got to return. `assignToPlaybook` catches
per member instead, so "this one complied, that one refused, this one
was not a real member" is the honest, complete report a bulk operation
owes its caller — never losing real information to one bad row.

**`playbookOf` is a real, computed-never-stored rollup, standing rule
3's shape again** — tallying `membership.membersOf`/`findMembership`'s
own live `role_in_org` column by real category, rather than a second
count this file would have to keep in sync by hand. A role set by
`assignRole`'s own open free text (outside the bounded playbook
vocabulary) is reported as unassigned rather than silently miscounted
into the nearest category, the same honest "unknown is not a zero"
discipline the twelfth standing rule's corollary already states for a
different field.

Mutation-verified three times: removing the per-member catch (confirms
a real input error would otherwise abort the batch and lose the
earlier members' real outcomes), removing `playbookOf`'s real category
membership check (confirms a free-text role would otherwise be
miscounted into a real category instead of reported as unassigned),
and removing `assignToPlaybook`'s own category-vocabulary gate
(confirms an unreal category would otherwise be accepted and applied)
— each caught by a real test in `test/playbook.test.js`.

**A hundred-and-twenty-fifth, closing the last of "the next 5 tasks":
sub-governments for orgs/tribes/gangs/towns, cohesion scaling with
organization level — and two of the four named kinds turned out to
already have one.**

**Checked directly before writing anything, the same discipline the
forty-fifth entry's own overlap check just modelled.** Towns already
have a real sub-government: `politics.foundGovernment`'s real
`scope_type: 'city'` government row — added for "the full political
hierarchy (town/city/state/country)" — IS a government whose
jurisdiction is narrower than the civilization-wide one, which is
exactly what the task names. Gangs already have one too:
`membership.gangTierFor`'s own comment names `lieutenant` and
`shot_caller` as "the rank[s] most trusted with command" among its six
real, every-tick-rederived tiers — a real internal command structure,
read here rather than rebuilt. Neither needed a single new line.

**The real gap was the other two — an ordinary organization (a tribe,
a business) has no formal sub-leader layer at all.** `server/
subGovernment.js#assignSubLeaders` closes it the identical way
`playbook.js#assignToPlaybook` already closed task #45's own gap: the
same bulk, per-member try/catch shape over the same real `leadership.
assignRole` primitive, so a real refusal or a real invalid member
never erases the real outcome already applied to the rest of the
batch (that file's own lesson, reused rather than relearned). The
vocabulary is deliberately a DIFFERENT, smaller one from `playbook.
PLAYBOOK_CATEGORIES` — `lieutenant`/`council_member`/`deputy` — stated
plainly rather than left for someone to wonder why two near-identical
files exist: a playbook category is a FUNCTION ("what you work on"),
a sub-government role is AUTHORITY ("who answers to the leader
directly"), and conflating the two would let one field carry two
disagreeing kinds of standing. `assignSubLeaders` never calls
`leadership.assignRole` for a gang and needs no code of its own to
refuse one — that function already does, per member, for the real
reason stated in ITS OWN header.

**"Organization level" is real size, never an invented tier.**
`membership.memberCount` is the identical real measure
`influence.js#influenceRatingOf` already reads for the same reason — a
bigger real roster is a bigger real fact, not a second "level" column
invented to restate it. `subGovernmentCoverageOf` is the real ratio of
actual sub-leaders (a gang's own real command-tier members, or this
file's own vocabulary for an ordinary organization) against how many
a real `MEMBERS_PER_SUBLEADER` span-of-control number says that size
calls for — flagged interpretive, no document gives a real number,
same honesty this project's other invented constants already carry.

**`organizationCohesionOf` is deliberately NOT a copy of
`familyTraits.cohesionOf`'s own pull/drag shape, and saying so plainly
is the finding worth keeping.** That function blends a real PULL
(unity + cooperation) against a real DRAG (`families.conflict`,
a real written column). Checked directly before reaching for the same
shape here: `traitDefinitions.ORGANIZATION_DEFINITIONS` names nine
real dimensions (`power`, `membership`, `production`, `territory`,
`resources`, `leadershipQuality`, `internalLoyalty`, `diplomacy`,
`growthPotential`) and organizations have no conflict-equivalent
column at all — inventing a drag term to force the same formula shape
would have been a second, disagreeing number with nothing real behind
it, the twenty-fifth standing rule's lesson about trusting a shape
just because it worked somewhere else. The real organization-side pull
is `internalLoyalty` (the real trait this vocabulary's own name
already is); the real second term this file actually has is
structural (`subGovernmentCoverageOf`), so cohesion is the real
loyalty pull, narrowed toward half its value the less that real size
is actually answered for by real command structure — "cohesion
scaling with organization level," built literally rather than
figuratively.

Mutation-verified three times: removing the real gang/ordinary branch
in `currentSubLeadersOf` (confirms a gang's own command tiers would
otherwise go uncounted, or an ordinary organization would wrongly
count them), dropping the coverage term from `organizationCohesionOf`
entirely (confirms cohesion would otherwise never fall as an
organization outgrows its real structure), and forcing
`requiredSubLeadersFor` to ignore real member count (confirms every
organization would otherwise read as fully, trivially covered) — each
caught by a real test in `test/subgovernment.test.js`.

**A hundred-and-twenty-sixth, closing a "next five" set to the next
round: vacant/abandoned/condemned property takeover + impoverished-
area NPC migration — and a real regression caught by this project's
own real-world integration test before it could ship.**

**Vacant/abandoned takeover needed no new mechanic — checked directly
first.** `control.js#compositionFor` already handles it: "at least one
person, always: something held by nobody still has to be walked into."
`viableTargetsFor`/`attempt` already offer every property, held or
not, as a real target. Nothing to add.

**"Condemned" is the one real state `condition` never named on its
own.** `property.isCondemned`/`CONDEMNED_CONDITION_FLOOR` close it,
anchored to the identical real magnitude this round's own earlier
work already established (`salvage.STRIP_CONDITION_COST`/`extortion
.VANDALISM_CONDITION_COST`, both 10) rather than a fresh guess — a
building at or below one more real damage event's worth of condition.
`migration.vacanciesByCommunity` excludes a condemned property from
the real destination pool, the identical real exclusion shape it
already uses for the hero apartment-complex category two lines above.

**"Impoverished-area NPC migration" found a real, already-computed
fact nothing read — `areaStats.statsFor`'s own `povertyRate` — and the
first way of wiring it in broke a real, working mechanism, caught only
because this project's own real-world integration test is run as part
of this work rather than skipped.** The first version added
`povertyRate` to `desirability` as an equal third term alongside
`danger`/`work`. `test/migration.test.js`'s own real 300-tick
generated-world test (`'a running world moves people, at most
occasionally'`) went from 5 real migration events to 0. The cause:
`PULL_MARGIN`'s own header already documents it sitting "above the
99th percentile" of an already razor-thin edge distribution,
deliberately left uncalibrated — "both of these were picked from what
a number sounds like, and both are measurably wrong. Neither has been
changed yet, on purpose" — specifically because the seventeenth
standing rule's trap (a snapshot percentile does not survive repeated
sampling) makes recalibrating it its own dedicated modelling decision,
not incidental to an unrelated feature. Diluting `danger`/`work` from
a combined weight of 1.0 to 2/3 shrank the real spread between
communities below what that margin needs to ever fire.

**The fix routes poverty through `pushFor` instead, never touching
`desirability` at all.** A resident of a community whose real poverty
rate exceeds a real floor (`POVERTY_PUSH_FLOOR`, 0.5 — "more than half
this community's own residents are below the real poverty line") is
pushed (`economic`/`area_poverty`) even when their OWN individual need
has not crossed `PUSH_FLOOR` — reusing the real `economic` migration
type `income`/`food` already use, and `PUSH_BY_NEED.food`'s own real
weight rather than a fourth invented number. `povertyByCommunity`
computes the real world poverty LINE once per pass
(`areaStats.povertyLine`) and reads each community's rate against it —
the identical real reuse `areaStats.statsForAll` already established,
found necessary only after a first version recomputed the line once
PER COMMUNITY, per tick, which is the whole world's population read
again for every community every tick and the reason the same
integration test's run time spiked to 85+ seconds before this fix.

**A second real bug found by the identical real-world test, unrelated
to the formula**: `economy.getLatestFinances` assumes
`worldState.individualFinances` exists, and `test/migration.test.js`'s
own shared `world()` fixture never included it, because nothing in
this file had ever needed it before. Fixed in the fixture, the same
missing-array shape every other real fixture in this codebase already
avoids by including it.

Mutation-verified three times: forcing `isCondemned` to always return
false, removing `vacanciesByCommunity`'s condemned exclusion, and
removing `pushFor`'s `POVERTY_PUSH_FLOOR` gate — each caught by a real
test in `test/property.test.js`/`test/migration.test.js`, including
the real 300-tick generated-world test staying green throughout.

**A hundred-and-twenty-seventh, continuing the same "next five" set:
family/tribe territorial dominance + city-wide escalation — and both
files this closed had already, honestly, named the exact gap in their
own words.**

`control.js#SCALES.community.seize` was a declared no-op: `seize: ()
=> ({recorded: null, declared: 'territory_blocks.faction_id references
factions, not families'})`. `dominance.js`'s own header separately
named the identical gap from the other side — "Families (tribes) are
the one real input this cannot cover the identical way... A family's
own real route to holding ground is control.js's takeover key." Two
files, each honestly admitting the same missing write, neither
building it until this task.

**The fix is in `control.js` itself, not a workaround in the new
module.** `seize` now really writes `worldState.familyTerritory[target
.id] = { familyId: tribeId, sinceTick: tick }` and returns `{recorded:
true, communityId, familyId}` — the real takeover key families already
had access to (per the nineteenth standing rule's own composition
work) simply had nowhere real to record a win. `server/
familyDominance.js` is the reader: `dominantFamilyOf` (the real family
with the most real resident members in a community, mirroring
`membership.organizationPresence`'s shape), `familyHolderOf` (reads
the new field), `attemptFamilyDominance` (gated on `authority.writOf`
— a governed community is never attempted — and on idempotence via
`familyHolderOf`, before calling the real, unmodified
`control.attempt` at `scale: 'community'`), `scanForFamilyPowerVacuums`
(mirrors `dominance.js#scanForPowerVacuums`'s own shape), and
`cityFamilyDominanceOf` — "city-wide escalation" built literally as a
real majority-of-a-city's-communities rollup, `CITY_WIDE_MAJORITY =
0.5`.

**`worldState.familyTerritory` is in-memory only, the identical
documented posture `worldState.prisonGangs`/`city.healthBaseline`
already carry** — real, but no schema column exists and a Postgres
restore will not bring it back. Not a silent gap: the same declared
limitation this file already keeps for both of those.

**A non-robust mutation test was caught and fixed before shipping,
the same shape the family-dominance idempotence check needed twice.**
The first version of "a community a family already holds is never
attempted again" built NO real family roster at all, so
`attemptFamilyDominance` returned null through the unrelated `if
(!dominant) return null;` check whether or not the idempotence gate
existed — removing the gate changed nothing observable, so the
mutation went uncaught. Fixed by adding a real `familyRoster` to the
fixture, so the idempotence gate is the only thing standing between
the test and a real, non-null attempt; re-verified the mutation was
then caught. Mutation-verified four times in total: `dominantFamilyOf`
forced to always return null, the governed-regime gate removed, the
(fixed) idempotence gate removed, and `control.js`'s real `seize`
write reverted to the old no-op — all four caught.

**A hundred-and-twenty-eighth, closing the last of this "next five"
set: a player-facing "ask around" verb — and the real mechanism it
surfaces was already named, elsewhere, as already real.**

`espionage.js`'s own header already said so directly: "word-of-mouth
is already real... that channel is how ordinary facts already spread
to everybody," distinguishing it from a sponsored spy's own composite
listening score. `media.js`'s `word_of_mouth` channel and
`worldStore.getKnowledge` (the real one-person "what does entity X
know about subject Y" reader) were both already real; nothing had
ever asked `getKnowledge` on a player's behalf, let alone aggregated
it across more than one person.

**`server/gossip.js#askAround` is that aggregation and nothing more.**
It queries every real OTHER resident of the asker's own community
(`npc.communityId`, the identical field `crime.dangerByCommunity`/
`migration.workByCommunity` already filter on) and returns the single
most-confident real row among them — never a blend, never a
fabricated "nobody knows anything specific, but..." placeholder. The
asker's own knowledge and the subject's own self-knowledge are both
excluded — asking around means asking OTHERS.

**No invented "willingness to gossip" draw, on purpose.** The obvious
build gates this on a social trait the way `espionage.js`'s own
spy-listening score does. `meetings.js`'s own header already argues
against inventing a persuasion modifier for an ordinary conversation —
"it invents no modifier, and that is the whole design" — and asking a
neighbour something they already know is the same ordinary kind of
interaction, not a contested, risk-bearing act. The honest fact
already does or does not exist in the world; surfacing it
deterministically is not a fabrication either way, and a probability
nobody measured would be. Wired into `engine.js` (`askAround`,
dispatched alongside `assessThreat`/`callBluff`) and `actions.js`
(verb `ask-around`, modes `citizen`/`leader`).

**A non-robust mutation test, caught the same way the hundred-and-
twenty-seventh rule's idempotence test was, and for the same root
cause: a loop order that was never actually what the test thought it
was testing.** The first "highest confidence wins, not row order"
test created a weak-rumor resident and a strong-rumor resident in that
order, then called `knows()` for the strong rumor FIRST and the weak
one SECOND — trying to make "last knowledge recorded wins" diverge
from "highest confidence wins." It does not: `askAround` iterates
`residentsToAsk`'s result in `worldState.npcs` ARRAY order (creation
order), never knowledge-recording order, so mutating the comparison to
an unconditional `best = row` still processed the strong-rumor
resident last (because they were CREATED last) and produced the
identical, correct-looking answer. The mutation went uncaught (11/11
still passing). Fixed by creating the strong-rumor resident FIRST and
the weak-rumor resident SECOND, so "last resident processed" and
"highest confidence" point at different rows — re-verified the
mutation then failed as expected (10/11). Mutation-verified twice in
total: the confidence comparison and `residentsToAsk`'s community
filter — both caught.

**A hundred-and-twenty-ninth, opening the next pair after "the next
five" set: university students as a real population, not employees —
and the obvious build was the wrong one, caught by checking its real
consumers before writing it.**

`VACANCY_CONSOLIDATED_MASTER_SPEC.md` §65 EDUCATION SYSTEM names
"schools, teachers, students, libraries, books, knowledge, literacy" —
teachers are real, and nothing had ever generated the real population
a real `university` landmark (task #69's own multi-role staffing round)
implies: the students themselves. `statecraft.runSchooling` already
moves every resident up a real six-rung ladder on a blanket, city-wide
funding check with no building attached to it at all.

**The obvious build — `membership.joinOrganization(..., role:
'student')` on the university's own real operator — was checked
against its real consumers and rejected before being written.**
`landmarks.KEY_BUILDING_TYPES.university`'s `propertyType:
'government'` already points every real university's operator at the
SAME organization a prison or a government building uses — the
region/civilization government. `membership.memberCount`/`membersOf`
are read by real, already-calibrated mechanics that were never
measured against a membership this large: `control.js#compositionFor`'s
own takeover DEFENDER count for the government itself, and
`subGovernment.organizationCohesionOf`'s own "organization level IS
memberCount" (the hundred-and-twenty-seventh standing rule's own
sibling round, from the same "next five" set). Joining thousands of
real students onto the government's own membership roster would make
a city's government functionally un-takeable and silently collapse
its real sub-government coverage ratio — the seventeenth standing
rule's own dilution trap, caught here before it shipped rather than
after, by reading `grep -rn "memberCount\|membersOf(" server/*.js`
first rather than assuming the obvious mechanism was safe to reuse.

**The real fix is `server/students.js`'s own `npc.enrolledUniversityId`
— the identical declared, in-memory-only posture `npc.schoolEnrolled`
and `worldState.familyTerritory` already hold**, never a schema
addition. Real capacity, not a guess: NCES's own College Enrollment
Rates indicator (last updated May 2024) — **39% of 18-to-24-year-olds**
enrolled in a degree-granting postsecondary institution or graduate
school in 2022 — is the real, cited target SHARE of each city's own
real eligible-age population that `runEnrollment` fills every tick,
never a per-person probability and never a one-time snap to the
national figure. "Not employees," read literally: an active
employment record anywhere disqualifies a resident from this
population on both sides of the crossing — a stated simplification,
not a silent one, named in the file's own header. Wired into
`tick.js` right after `statecraft.runStatecraft`/`knowledge.runStudy`,
for the identical reason those two sit together: a resident's own
education ladder is one question asked by three different real
mechanisms. `GET /api/entities/:id/enrollment` is the real, live,
never-stored read, the same posture every other dashboard-style field
in this file already holds. Three gates mutation-verified: the
employment exclusion, the real NCES-derived capacity bound, and the
top-rung graduation/dropout distinction — all three caught.

**A hundred-and-thirtieth, closing the last of this "next five" set:
school system depth — grade/middle/high, private/religious (Christian/
Jewish), performing-arts, and a real college/community-college
inventory — attached as real attributes rather than a dozen new
landmark categories.**

`landmarks.js`'s own `school`/`university` categories have always been
flat: one undifferentiated building each, with a real per-capita
national rate but no real internal structure. `school`'s own comment
already said its NCES count (99,297) is PUBLIC schools only — a real,
separate population that count never covered — so `private-school` is
the one genuinely new landmark category this round adds
(`REPEATABLE_DENSITY_PER_1K`, NCES Private School Universe Survey
2017-18: 28,141 private schools), riding `config.realLandmarkDensity`'s
existing per-category loop the identical way every other entry in that
table already does. Everything else — grade/middle/high level, private
religious affiliation, the performing-arts flag, and a university's
real 2-year/4-year split — is a real ATTRIBUTE `server/schoolSystem.js
#assignSchoolDepth` writes onto whichever `school`/`private-school`/
`university` properties a world already has, never a second landmark
category per combination (which would have multiplied
`CREW_BY_CATEGORY`/`KEY_BUILDING_TYPES` by a dozen entries all sharing
the identical real crew and operator shape).

**The real, cited shares, and what was honestly declared rather than
guessed.** School level: NCES Digest Table 216.30 (2021 ed.), 2019-20
public-school distribution (elementary 53.1%, middle 16.5%, secondary
23.9%, other/ungraded 5.0%, normalized to sum to 1.0), reused for
private schools too since no separate private-only level breakdown was
found. Private-school religious affiliation: NCES PSS 2017-18 (72.4%
religious, 24.7% Catholic) crossed with the AVI CHAI Foundation's own
independent census of US Jewish day schools (Schick, 2013-14: 861
schools, later reporting near 900) — the real, separate count PSS's own
"other religious" bucket does not break out on its own, carved out of
it the same way `islamicSectPacks.js` already uses a separate Pew
survey for a sub-split its main source does not carry. **Not found, and
not guessed**: a PSS line item specifically for Jewish schools, or a
clean "Christian" share distinct from PSS's own "other religious"
bucket (which is overwhelmingly Christian denominations but also
carries other non-Catholic, non-Jewish faiths) — reported honestly as
`other_religious` rather than relabelled. Performing arts: **flagged
interpretive**, a small declared rate on secondary schools — no
national census of performing/visual-arts magnet high schools was
found with the tools at hand, the same honest limit the fifty-first
standing rule already names for thin coverage elsewhere. Institution
type: IPEDS/NSB 2015-16 degree-granting institutions, 1,579 of 4,583
at the 2-year level (~34.5%) — `'community-college'` is the real,
common name used directly rather than the more technical IPEDS
phrasing.

**A real design question resolved before writing any code, not after:
`private-school`'s operator is `propertyType: 'commercial'`, the same
real schema type `skyscraper` already uses, not a match to a specific
community's religious order.** `church`/`mosque`/`synagogue`/`temple`
already match a community's own real religious order by CATEGORY; a
private school's religious affiliation is a finer-grained real fact
(Catholic vs. Jewish vs. other religious) than any order this engine's
religious-order generator carries, and forcing a match would either
invent an affiliation on the order or silently mismatch it — the
honest, generic business operator every other non-government,
non-religious category here already falls back to.

**Opt-in, same posture as every other real-data round in this file**
(`config.schoolSystemDepth`, default false): off, every `school`/
`private-school`/`university` property is exactly as it was before
this round, no new fields written onto any of them — `private-school`
itself still rides `config.realLandmarkDensity` independently, since
that flag is about which real attributes land on top of whatever
properties already exist, not about which properties get placed.
`server/schoolSystem.js#schoolSystemInventory` is the real, computed-
never-stored per-city rollup this task's own "college/community-college
inventory" phrase names directly.

**A non-robust mutation test, caught the same shape this session's own
gossip.js and familyDominance.js rounds already found, and fixed before
it could ship a false positive.** The first version of "assignSchoolDepth
is idempotent" called the real pass twice on an unchanged world and
compared the result — which proves nothing, because the draw is a pure
function of a stable position and reproduces the identical value
whether or not the already-assigned guard exists at all; removing the
guard went uncaught (14/14 still passing). The real scenario the guard
protects is different: a future real data source (the same shape
`religionPacks.js` already is for `npcs.religion`) setting this field
directly, which this file's own flagged-interpretive draw must never
clobber. Fixed by pre-setting a real value that provably differs from
what the seeded draw would produce at that position, then asserting it
survives the real pass untouched — re-verified the mutation then failed
as expected (12/14). Mutation-verified three times in total: the
private-school-only religious-affiliation gate, the (fixed)
already-assigned guard, and the secondary-only performing-arts gate —
all three caught.

**A hundred-and-thirty-first, by direct instruction, outside "the next
five": Mission Chain #0, "Secure Your Household" — the first real
missions a new citizen gets, and they are not the five reference-game
chains already built.**

The owner's own words, in order: "see what's going on, secure your
household... get your family together... secure food, weapons,
[check on] outside family and friends." `server/tutorialMissions.js`'s
existing five chains (Zelda/Maniac Mansion/Carmen Sandiego/Oregon
Trail/River City Ransom/Contra) are a gameplay-variety tour; none of
them is the one thing a person in this engine's own collapse premise
would really do first. Numbered zero rather than inserted before
Chain #1, deliberately — renumbering 1-5 would have meant rewriting
every existing reference to them for no real behavioural reason.

**Five real, ordered steps, no new mechanic except one, and the one
new mechanic closes a real, checked gap rather than assuming one.**
`characterCreation.createCharacter` never assigns a new player a real
home — checked directly (`grep -n "home_property_id" server/
characterCreation.js` returns nothing) before writing anything, the
same "citation is not presence" discipline this file opened with.
"Secure your household" is therefore a real action, not a fact to
confirm: `migration.vacanciesByCommunity` (task #47's own real
vacant-property finder) names one real, reachable, non-condemned home,
and the player takes it with the existing `attempt-takeover` verb —
the identical shape Chain #4 already uses for a harder target. Every
other step reuses a real mechanism directly: `authority.writOf`/
`crime.dangerByCommunity` for "see what's going on"; the player's own
real, living immediate family named by name for "gather who's coming
with you," handed the existing `assemble-party` verb; `salvage.make`'s
real crafted `protection` items for "secure a way to defend it," the
identical honest limit Chain #4's own design note already states ("no
dedicated weapon category"); `characterCreation.describeFamilyTree`
for "check on everyone else."

**"Secure food and water" is not a sixth new mechanic — it is Chain
#3's own `offerSurvivalMission`, called once and reported under both
chains' labels.** The two phrasings are the identical real concern
(`mortality.survivalScarcity` against the real poverty line); building
a second, parallel scarcity check would have been two disagreeing
answers to one real question, the third standing rule's own shape.
`CHAIN_MISSIONS` lists the one real missionKey twice, once per real
label, so completing it correctly advances both chains' own count
rather than leaving one permanently short of 100%.

**A non-robust mutation test, caught the same way this session's own
gossip.js/familyDominance.js/schoolSystem.js rounds already found one:
a guard whose removal changes nothing is decoration, not a gate.**
`offerSecureHouseholdMission`'s first version checked `vacancies
.length === 0` immediately before checking `!property` — removing the
first check changed no test result at all (36/36 still passing),
because an empty real list already makes `vacancies[0]` `undefined`,
which the second, real check catches on its own. Removed rather than
left in place with a test that could not tell the two states apart —
the twentieth standing rule's own shape, found here before it shipped
rather than after. Mutation-verified three times in total: the real
`!property` guard (the one that actually does the job), the deceased-
member exclusion in "gather who's coming with you," and the
named-count gate in "check on everyone else" — all three caught.

**Extended the same day, by the owner's own further words: "If you
have kids, get the kids from school. If you're coming from work, deal
with your work colleagues."** Two more real steps, same chain, same
discipline — neither invents a mechanic, both anchor at a real
property the way every other Chain #0 step already does.
`offerKidsFromSchoolMission` names the citizen's own real, living,
still-enrolled, school-age children (`statecraft.SCHOOL_AGE_MIN` to
the new `CHILD_SCHOOL_AGE_MAX = 18`, chosen specifically so it meets
`students.COLLEGE_AGE_MIN` without overlap — a school-age child is
fetched FROM school, a college-age adult is not) and anchors at a
real school via the new `schoolSystem.schoolsOf`, falling back to the
same community anchor every other step without a dedicated building
uses. `offerWorkColleaguesMission` names the citizen's own real,
currently-active coworkers at the real same employer
(`economy.listEmployment` filtered on `economy.getEmployment`'s own
`employer_organization_id`, excluding the citizen), anchored at the
caller's own `anchorPropertyId` or the community anchor. Both return
`null` on an honest unmet precondition — no real family, no real job,
no real coworkers left — never throwing. `CHAIN_MISSIONS` grew from 5
to 7 real Chain #0 entries; `seedTutorialStart`'s own returned object
and `recordTutorialProgress` both carry the two new mission ids
alongside the originals.

**A non-robust mutation test found and fixed a fourth time, same
session: the deceased-coworker exclusion in `offerWorkColleaguesMission`
was untested and the mutation that removed it passed clean.** The
three dedicated tests written first (names a real active coworker;
null with no real job; null with no other real coworker) never
constructed a deceased one, so mutating `.filter((n) => n &&
n.status !== 'deceased')` down to `.filter((n) => n)` left the whole
suite green. Fixed by adding a fourth test that hires a colleague and
then sets their own `status` to `'deceased'` before asserting `null`
— the same diagnostic this session already ran on gossip.js's
resident-order mutation and schoolSystem.js's idempotence check: mutate
the gate, and if nothing fails, the test was lying about what it
verified. All three of this round's real gates (the school-age band,
the deceased-coworker exclusion, the real employer-id match) are
mutation-verified now; `server/tutorialMissions.js` confirmed
byte-identical to its own pre-mutation backup after each check.

**A hundred-and-thirty-second, by direct instruction — a large list of
mission types, most real reuse, three real gaps named rather than
built around.**

"It should be a business mission. It should be a barter mission...
recruiting mission. It should be a spy mission... collaboration
mission with another crew or organization" — checked each one against
the real engine before writing anything, the nineteenth standing
rule's own discipline a third time. `server/missionVariety.js` is the
new, separate home — not `tutorialMissions.js`, which is scoped to the
onboarding chains specifically, and not `missionTriggers.js`, which is
an ambient location-visit trigger, a different real shape from a
player explicitly asking for a mission of a named type.

**Four built, each a thin wrapper over a real, already player-facing
verb, checked one at a time:** `offerRecruitMission` points at
`call-meeting` purpose `'recruit'` (real, `meetings.js`'s own
`PURPOSES`), naming a real eligible non-member resident
(`recruitment.eligibleCandidates` — reused for NAMING, the chaos-
recruitment module's own candidate pool, not its automatic draw).
`offerAllianceMission` points at the same real `call-meeting`, purpose
`'form alliance'`, naming the real OTHER organization with the most
real members present (`membership.organizationPresence`, the
identical real rollup `familyDominance.dominantFamilyOf` already
established). `offerSpyMission` points at the real `send-spy` action
(`espionage.sendSpy`, already wired), naming a real living family or
organization member and a real OTHER community. `offerBarterMission`
points at the real `trade` action (`barter.exchange`, already wired),
naming a real resident holding a real item in whichever category the
city's real scarcest `mortality.SURVIVAL_RESOURCES` type maps to.

**That last one needed a real correction before it worked at all: a
resource TYPE and an item NAME are two different real vocabularies,
and conflating them would have searched for an item that does not
exist.** `worldState.resources`' `resource_type` is `'water'`;
nothing in `items.itemsFor`'s own real catalogue is literally named
that — `produce.js`'s `clean_water`/`bottled_water` carry `category:
'water'` instead. The first version called
`inventory.quantityOf(worldState, n.id, 'water')`, which would never
find anything in any real world; fixed by filtering `items.itemsFor`
on `category === resourceName` first, then checking quantity against
each real item NAME that category actually contains.

**Three of the seven named were NOT built this round, and checked
directly rather than assumed to be thin wrapping too.**
`businesses.foundBusiness`, `drugTrade.produceMarijuana`/
`convertCrack`/`importSubstance`, and `extortion.runExtortion` all
have no real player-facing verb anywhere —
`grep -rn "foundBusiness\|produceMarijuana\|convertCrack\|
importSubstance" server/actions.js server/engine.js` returns nothing,
and the identical check for `extortion.runExtortion` (an ambient,
tick-driven NPC mechanic, never called by a player) found the same
gap. A "business mission" or "drug mission" pointing at any of them
would be the eleventh standing rule's own trap one layer up — a
mission over a verb nothing routes to, not a real reuse. Left for
their own round, named here rather than silently built shallow or
silently dropped.

**Two non-robust mutation tests found and fixed the same way this
session's own recurring diagnostic already works: mutate the gate, and
if nothing fails, the test was lying.** The first `offerRecruitMission`
"no real organization" test built no other real candidate in the
community at all, so the function returned `null` through candidate-
absence whether or not the real organization-required gate existed;
fixed by adding a real, reachable candidate and re-verifying the
mutation is now caught. The `offerSpyMission`/`offerBarterMission`
deceased-exclusion and scarcity-threshold gates had the identical
shape — no deceased family member, no present-but-irrelevant holder —
and were fixed the same way. All four of this round's real gates
(organization-required, own-org exclusion, deceased-family exclusion,
scarcity threshold) are mutation-verified now; `server/
missionVariety.js` confirmed byte-identical to its own pre-mutation
backup after each check.

**A hundred-and-thirty-third, closing task #100 by direct instruction
— "learning how to... lock the door... should be shown as they go
through the initial steps."**

`properties.locked` is a new, honest boolean: false on every newly
generated property, the same "not an unobserved fact" shape
`merchandise_taken` already uses — nobody has locked a building that
was just generated, so unlocked is a real starting fact, not a guess.
`property.lockProperty`/`unlockProperty` are the only real writers,
gated by `canLock` on exactly one of three real relationships to the
property: a real occupant (`occupants`), a real member of the real
operating organization (`membership.findMembership`), or the real
current owner (`getCurrentOwner`) — never a stranger.

**The real consequence lives in `salvage.stripProperty`, the one
function that already models breaking into an unoccupied building.**
A locked property refuses stripping outright unless the caller passes
`options.force: true`, and forcing costs real extra condition on top
of the ordinary strip cost — `FORCE_ENTRY_CONDITION_COST`, flagged
interpretive, set equal to `STRIP_CONDITION_COST` itself (breaking a
lock doubles the real cost) rather than a second invented number,
following the same discipline `influence.js`'s own
`IMMEDIATE_FAMILY_BOND_BONUS` already used for picking a multiple of
an already-justified constant instead of guessing fresh. `strip-
building`'s own player verb and `corruption.runCollapseLooting`'s
ambient callers both pass through unchanged — a locked building an
NPC loots during a lawless collapse is forced the identical real way
a player's own strip attempt would be, with no second code path.

**A real bug caught mutation-verifying `canLock`'s owner branch, not
by inspection.** `getCurrentOwner` returns the whole ownership
RECORD, not the owner's entity id — `ownershipRecords`' own real
append-only shape, confirmed by reading `getOwnerIndex` directly
before trusting the name. The first version compared the returned
record object to a bare entity id, which is never equal to anything,
so a real owner could never lock their own vacant property. Fixed by
reading `.owner_entity_id` off the returned record. Mutation-verified
five times in total: the locked-property refusal in `stripProperty`,
the force-entry extra condition cost, and all three of `canLock`'s
real branches (occupant, operating-organization membership, current
owner) — each caught, `server/property.js` and `server/salvage.js`
confirmed byte-identical to their own pre-mutation backups afterward.

**A second, smaller real gap closed the same round: task #121, a
single-pair relationship lookup.** `GET /api/relationships/:entityId`
has always returned a player's FULL list; the real single-pair getter
(`worldStore.findRelationship`) has been used internally for rounds
now (`influence.js`, `heat.js`, `leadership.js` all read a specific
pair this way) with no HTTP sibling of its own. `GET /api/
relationships/:entityAId/:entityBId` is that sibling — a real,
honest 404 when nothing has ever been recorded between the two,
never an invented empty relationship. Mutation-verified: removing the
404 guard is caught by a real test.

**A hundred-and-forty-ninth, and it is the sixteenth standing rule's
"play the world" turned into a measurement of time rather than of
behaviour — the same discipline, a different axis.** `test/worldgen
.test.js` was confirmed to hang: isolated via `git stash`, the file
hung on the clean, already-committed HEAD, unrelated to anything in
flight. Bisected with `--test-name-pattern` across the file's 45
tests: one test alone (`'a fresh world has routines, and running it
engages the Behavior Engine'`) took 58.8 real seconds for 60 ticks on
a world this file had already built up to roughly 300 people by that
point — this file deliberately never resets `engine.WorldState`
between tests (its own header says so), so every test ticks or
generates against whatever every earlier test already built.

**The real cause was not the ticks — it was generation, and it was
quadratic.** Six of this file's own later tests each call
`generateWorld` with 2,500 new people, on top of whatever the file
had already accumulated. Measured directly: the identical 2,500-person
call took 4.8 seconds against an empty world and **46 seconds**
against one that already held 7,500 — cost scaling with the EXISTING
population, not just the new one, which is what a quadratic shape
looks like from the outside. `node --prof` named the real cause:
`motivation.js`'s `valueOf`/`needOf` were each a full scan of the
WHOLE `valuesDb`/`needs` array, called once per VALUE / per NEED_TYPE
inside `generateValues`/`generateNeeds`'s own per-NPC loop — so
generating one new NPC cost O(every row ever written). The same exact
shape recurred three more times in the same pass, found by re-running
the profiler after each fix and reading what rose to the top next:
`archetypes.js`'s `preferenceOf` (same per-category scan inside
`generatePreferences`), `beliefs.js`'s `findBelief` (scanned once per
NPC inside `shiftPopulationBelief`'s own population loop), and
`worldStore.js`'s `findRelationship` (the real single-pair getter the
hundred-and-thirty-third standing rule's own new route wraps, scanned
on every `getOrCreateRelationship` call generation makes for every
touched pair).

**The fix is the same shape four times: index by identity, update at
the one real write site, never trust the cache past an array that got
replaced.** Each of the four reads now goes through a
`Map<entityId, Map<name, row>>` (or, for relationships, a single map
keyed on the pair's own unordered key) built lazily and kept current
at that module's one real `.push()` site — `restore.js` replaces all
four backing arrays wholesale on a world load, never through those
push sites, so each index is keyed off the array's own object
identity and rebuilt from scratch, lazily, the one time that identity
changes, rather than trusted indefinitely against an array that might
have been swapped out from under it. Mutation-verified five times:
each of the four lookups returning nothing, and (for `motivation.js`'s
push site specifically) the incremental index update being skipped
after a push — all five caught by real, pre-existing tests, confirmed
by running the exact suite that test touches and reverting before
moving to the next. Measured after: the same compounding 2,500-person
call that took 46 seconds now takes under 5, and six such calls in a
row (15,000 people total) finish in under 20 seconds combined, each
one now growing roughly linearly with population rather than
quadratically.

**One number in the test itself still needed trimming, for a
different, honest reason: not every test's assertion needs the
original count to hold.** The 60-tick loop was never about ticking 60
times — it was proving three things cross a real threshold (a
schedule exists, a habit forms, mood variety reaches 2), and per-tick
cost (a separate cost center from generation, driven by the economy/
security/motivation/migration/organization/reemergence phases this
pass did not touch) was not reduced by the four index fixes above.
Measured directly: 15 ticks is the first count where mood variety
reaches 2; 30, double that measured minimum for margin against a
future seed change, is what the test now runs — the same "a multiple
of an already-justified constant, not a fresh invented number"
discipline `FORCE_ENTRY_CONDITION_COST` already used. The full file
now runs in **107 seconds, all 45 tests passing**, down from a hang
this session's own tooling killed at 280 seconds without ever
completing.

**Left named, not chased further, in the same file's own remaining
profile**: `behavior.js`'s `seedRoutine`/`workplaceOf` and
`inventory.js`'s `findHolding` carry the next-largest share of the
file's remaining 107 seconds, by the same scan-per-NPC shape — not
fixed this round because `scheduleEvents` has three real writers
(two of them filter-based removals on death/sentencing, not a single
push site), which needs its own careful design rather than the
four-line pattern this round reused three times safely.

**A hundred-and-fiftieth, closing task #137 by direct instruction: "NPCs
can run, tap out, choose not to fight once they feel a punch."**
`contest.resolveContest`'s combat discipline was strictly binary —
every entrant either won or lost, with no way a loser's own choice
entered the result. Checked first whether this composed from
something already real: nothing in `server/*.js` named flee,
submit, surrender, retreat or tap-out as a combat concept before
this (`groupFights.js`'s own `severity` — dead/injured/unharmed — is
the loser's physical FATE after a group bout resolves, a different
question from whether an individual loser kept fighting at all).

**Reuses the exact real inputs `rateEntity('combat')` already reads
and the exact real sigmoid `winProbability` already is — no third
invented curve.** `combat['Composure Under Fire']` and
`physical['Pain Tolerance']` (the request's own "once they feel a
punch") average into a real `resolve` value, run through
`winProbability` against 50 — the trait scale's own neutral centre,
the twelfth standing rule's "centre on the average person" applied
here rather than a fresh pick — for the chance an ORDINARY loser
keeps fighting to the end. `'defeated'` is that unchanged original
result; a loser who breaks gets a second real comparison, not a
second invented probability: `physical.Agility` against their own
`Composure Under Fire` decides fled vs. submitted, because running
is the real thing a high-Agility loser is relatively better at.
`contest.resolveContest` exposes this as `loserOutcomes`, real only
for `discipline === 'combat'` (`null` for sport/teamSport/precision/
wits — nobody flees a card game) and covering every non-winning
entrant, since `pickWinner` already generalises past two entrants.

**`engine.resolveContest`'s real "showdown" consequences** (stress,
confidence swing, stamina cost, a memory, an event) already existed
for every combat bout and now report what actually happened — "fled
a real fight" / "submitted in a real fight" / "lost a real fight" —
rather than one flat description regardless of outcome, with every
numeric consequence otherwise unchanged.

**A non-robust mutation test, caught before it shipped rather than
after — the same pattern this project's own history keeps finding.**
The first version of the fled-vs-submitted test only asserted the
outcome was one of the three valid strings; hard-coding
`'submitted'` into the fled/submitted branch passed that test
unchanged. Fixed by searching for two real fixtures and contestIds
that deterministically land on each branch and asserting the
specific one each should produce. Mutation-verified three times in
total: the `discipline === 'combat'` gate, the fled/submitted trait
comparison, and the `keepsFighting` sigmoid gate itself — each
caught, `server/contest.js` confirmed byte-identical to its own
pre-mutation backup afterward.

**A hundred-and-fifty-first, closing task #151 by direct instruction,
after an earlier round in the same conversation declined to use real
NAMED INDIVIDUALS and the user explicitly agreed the right real thing
to acknowledge instead was the GANG ITSELF.** "If you see a gang
somewhere, just make sure you acknowledge the gang... you can attach
them to a neighborhood. It doesn't even have to be that exact
neighborhood." A gang's own name is a real, public, documented
organizational fact — court records, DOJ/FBI materials, and
peer-reviewed criminology (Brotherton & Barrios's 2004 study of the
Almighty Latin King and Queen Nation is the clearest example) name it
the same way this registry already names real political parties,
companies and denominations — a different and narrower thing than
the real named individuals this project has repeatedly declined
(the thirty-second/thirty-eighth standing rules).

**Checked first, and confirmed real: `gangPacks.js` only ever reads
anonymous counts and rates.** `grep` for any specific real gang name
anywhere in `server/*.js` returned zero hits before this — the exact
"organization, not member" layer the user asked for had never been
built.

**Scoped to two real cities, the same shape `crimeHotspotPacks.js`
already uses for an unrelated real source (LA/Chicago crime-incident
data).** FBI NGIC's National Gang Report series names gang families
and trends but not a per-city named roster at this grain; the real,
citable, NAMED detail exists at useful depth for exactly Los Angeles
(Crips, Bloods, 18th Street, MS-13 — DOJ/FBI materials plus academic/
journalistic histories) and New York (the Almighty Latin King and
Queen Nation, Trinitarios, United Blood Nation, Ñetas — Rikers Island
origins, NYPD and academic documentation). `server/namedGangPacks.js`
is a pack covering ONE of these two cities, following every other
reader in this registry's own discipline: a pack is refused, never
partly used; a world with no pack generates exactly as before.

**Real disagreement between sources is carried, never smoothed
over** — Trinitarios' founding date (1993 Rikers Island per the
dominant account, versus a law-enforcement source suggesting 1970s
roots) and NYPD-linked gang-membership figures (cited roughly 1,200
vs. roughly 3,200 in different reports) are both named explicitly on
the pack rather than resolved to a single number, the same "declare
the uncertainty" discipline the self-report undercount caveat in
`gangPacks.js` already holds.

**One real correction a naive version of this would have missed:
East Coast "Bloods" and West Coast "Bloods" are not the same real
organization.** United Blood Nation (1993, Rikers Island, formed as
self-protection against Latin King dominance in NYC jails) shares a
name and red iconography with the Los Angeles Bloods (1972) but is a
real, separate, organizationally distinct lineage. Kept as two
entries under two cities rather than one, so the shared name never
implies a single organization operating both coasts.

**Trafficking-corridor data is carried as cited context, never as an
invented precise number.** ATF trace reporting and the NY Attorney
General's 2016 "Target on Trafficking" report document the real
I-95 "Iron Pipeline" corridor as the dominant source of crime guns
recovered in New York specifically — real and directionally citable,
and genuinely why New York is one of the two real anchors here — but
the research behind this round could not confirm an exact current
percentage against a primary ATF table, so `traffickingContext` is a
citation and a direction only; nothing downstream reads it as a
multiplier, avoiding the twenty-fifth standing rule's own trap (a
measurement is not its consequence) one step earlier, before a number
that was never verified could become one.

`worldgen.js`'s existing faction-naming line
(`` `${random.pick(SURNAMES, ...)} Crew` ``) is now the fallback, not
the only path — a real named gang, when `config.namedGangPack`
covers the city, replaces it and carries its real `originCity`/
`originEra`/`confidence`/`note` alongside the faction as background
fact, never as a trait a Key resolver reads (§9 held exactly as
everywhere else: nothing here reads an NPC's own ethnicity or
ancestry to decide gang membership). Mutation-verified three times:
the real-name substitution itself, `gangFor`'s real position-cycling,
and the pack's own city whitelist — each caught, `server/worldgen.js`
and `server/namedGangPacks.js` confirmed byte-identical to their own
pre-mutation backups afterward.

**A hundred-and-fifty-second, and it is a correction to the
ninety-fifth standing rule's own decline, raised directly rather than
overridden silently** — "like you did schools, can you do size of
churches and membership of churches, mosques, synagogues... we need
to include imams and the Nation of Islam... Moorish Science Temple of
America. They're not the same as Muslims or Nation of Islam."

**The ninety-fifth rule's reasoning was correct and is unchanged: Pew
and the U.S. Religion Census genuinely have no NOI/MSTA breakout at
CENSUS-TIER confidence, and building either as though it were a real,
current, tradition-level survey would misrepresent thin data as
neutral census data.** What changed is the ask, not the data: this
round is a real, distinctly LOWER-confidence secondary-source claim —
ADL's own organizational profile, religion scholar Lawrence Mamiya's
academic estimate, and USC's Center for Religion and Civic Culture for
NOI; Noble Drew Ali's 1913 Newark NJ founding and the real,
documented 1929 Kirkman Bey/C. Mealy El/Givens El post-founder
faction split for MSTA — flagged `confidence: 'secondary-estimate'`
throughout, the identical tier `countryPacks.js` already uses for its
own thinner military-expenditure figures, and never presented as
Census-tier. Raised via a direct question rather than built quietly
either way, and the explicit answer was "build at flagged
lower-confidence tier" — this is that tier, named as such on every
field it touches rather than smoothed into looking like the rest of
the registry's primary-source data.

**`orgArchetypes.js` gains two real, distinct archetypes —
`'nation of islam mosque'` and `'moorish science temple'` — kept
separate from each other and from `'religious order'`, because
conflating any two of the three would misstate a real, citable
organizational distinction the user raised directly ("They're not the
same as Muslims or Nation of Islam. They're different
organizations").** NOI carries a real current range
(`membershipEstimateRange: [10000, 50000]`, midpoint 32,500;
`mosqueCountEstimateRange: [120, 130]`) because ADL/Mamiya/USC CRCC
converge on one. MSTA carries none, on purpose — the organization's
own 1929 split is the real, citable fact, and no single current
"membership" number exists to cite without blending incompatible
factions into a figure nobody published; `historicalMembershipByEra`
instead carries four real per-era snapshots (1920s peak ~30,000/17
temples through the 1990s largest faction's reported 130 temples),
named by era rather than averaged into one misleading "current"
figure — the ninety-fifth rule's own "a declared gap beats a
fabricated number" applied one level further in, to a gap inside a
real organization's own history rather than to the organization's
existence.

**`occupations.js`'s stale-comment bug, found and fixed in the same
pass — "citation is not presence" turned on this project's own prior
comment rather than on new research.** `'religious order'`'s header
claimed "occupations.js has no priest/clergy role," and a direct read
of `occupations.js` found that claim false: `preacher` (tier 3,
`employers: ['religion']`) and `DEFINING_POST.religion = 'preacher'`
were both already real, while `teacher`'s own `employers` is
`['school']` only — so the archetype's `posts: ['teacher']` named a
real occupation that does not recognize a religious organization at
all. Fixed to `posts: ['preacher']`, which both new archetypes also
use rather than inventing a second mechanical occupation per
tradition — a title is not a mechanic, which is the reason
`CLERGY_TITLES`/`clergyTitleFor(traditionKey)` exists as a separate,
display-only lookup (`muslim` → imam, `jewish` → rabbi, `catholic`/
`orthodox` → priest, `protestant` → pastor, `nation-of-islam` →
minister) rather than five near-identical occupation codes that would
duplicate `preacher`'s own skill/tier/employer fields five times over.
MSTA's own entry gets no `clergyTitle` and `clergyTitleFor` returns
`null` for it — the same "no confirmed title, so no guess" posture the
organization's own membership figures already take.

Mutation-verified twice: `clergyTitleFor`'s own lookup (hard-coded a
fallback of `'imam'` for every unmapped tradition — caught, 19/20);
and the NOI archetype's own `confidence` field (changed to
`'census-tier'` — caught, 19/20). Both files confirmed restored to
their exact pre-mutation diff afterward. `test/org-archetypes.test.js`
grew from 17 to 20 tests; the pre-existing "every post an archetype
asks for is a real occupation" test (line 94, iterating
`Object.entries(ARCHETYPES)` generically) already covers both new
archetypes' `posts` with no change needed.

**Still entirely unbuilt, named here rather than left implicit: the
first and most explicit half of the same request — real congregation
SIZE/membership data for churches, mosques and synagogues generally
(the "like you did schools" comparison), and the Catholic-specific
parish-size figures (CARA/Georgetown) asked for in the same breath.**
`world-layer/imports/religionImport.js` was checked and confirmed to
carry `adherents`/`population` only, no `congregations` (count) field
— the real gap a future round needs to close before a real average
congregation size can be derived at all, same shape the twenty-first
standing rule's own "the consumer gets built and nobody re-reads the
file that was waiting for it" names, pointed at here before it has the
chance to recur.

**A hundred-and-fifty-third, extending `namedGangPacks.js` beyond its
original two cities, by direct instruction** ("do all the gang
research so we can duplicate it all over the country... do the same
thing with Chicago"). Research-first, same discipline as every other
round: checked city by city rather than assumed, and two cities named
in the request turned out not to have a citable source at this grain.

**Chicago (Vice Lords, Gangster Disciples, Black Disciples, Mickey
Cobras) is real and built**, each entry carrying its own real,
independently-checked confidence tier rather than one blanket claim —
Vice Lords and the Black Disciples/Gangster Disciples split are
well-sourced; Gangster Disciples' own founding year is genuinely
disputed across real sources (1963-1969); Mickey Cobras is the
weakest-sourced entry (mostly wiki-mirror tier) and is flagged as such
rather than presented at the same confidence as the other three. No
live, official Chicago gang-territory dataset exists either — CPD does
not release one, the thirty-third standing rule's own finding,
re-confirmed rather than re-assumed. The real, peer-reviewed academic
documentation connecting Chicago drill music to gang-affiliated
territory (Forrest Stuart's *Ballad of the Bullet*, Princeton UP 2020,
corroborated by later academic work) is carried as `culturalContext` —
a real, citable phenomenon, with no real recording artist ever named
or modeled as the basis for a simulated NPC, the same line held
everywhere else in this file.

**St. Louis's commonly-repeated "62"/"Six-Deuce"/"Six-O" Hoover Crips
claim could not be verified by this round's research beyond an
informal, non-official community map — declared, not built.** Two
OTHER St. Louis gangs genuinely are DOJ/EDMO-documented at the
prosecution level — Cochran Crips and 55 Boyz — and this pack carries
those instead, each tagged a new `'current-activity-only'` confidence
tier (added to `CONFIDENCE_LEVELS`): different from `'disputed-
founding'`, which means multiple real candidate dates disagree: here
no source names ANY founding date at all, only real current activity
and prosecution. The twenty-fifth standing rule's "a declared gap
beats a fabricated number," applied to a schema field (`originEra`)
rather than to a whole entry.

**Miami carries Zoe Pound and its real documented offshoot (Zoe
Mafia Family, real federal racketeering/firearms convictions,
USAO-SDFL) — and explicitly does NOT carry Cuban-American organized
crime as a named gang entry.** The research behind this round found
real, well-documented history (the 1979 Dadeland Mall shootout, Willy
Falcon/Sal Magluta's real network, T.J. English's books) but also
found that law enforcement itself does not track it as a structured
organization the way Zoe Pound or La Cosa Nostra are — "Cuban mafia"
is real journalistic shorthand, not a real org chart. Building a named
"gang" entry for it would assert a structure this round's research
found no source documenting, so it is carried as a new
`historicalContext` pack field (citation only, read by nothing) rather
than as a roster entry — the same discipline `traffickingContext`
already holds for a real-but-unquantified fact.

**Two real gaps declared rather than built, exactly where the request
named them.** A structured Haitian/Caribbean/African gang presence in
New York specifically: real federal cases exist for Haiti-based groups
(400 Mawozo's leader has a real DOJ conviction/35-year sentence) but
none of them confirm a structured NYC STREET presence, which is a
different claim. A Houston "Hoover Criminals" chapter: real elsewhere
(a real 2017 shooting of two Houston officers is DOJ/press-documented)
but the specific claimed Houston-chapter history could not be verified
beyond blog-tier sourcing. Neither is fabricated to fill the gap the
request named.

Mutation-verified: a planted St. Louis entry (renaming "Cochran Crips"
back to the unverifiable "62 Hoover Crips") is caught by name
(`test/named-gang-packs.test.js`'s own new test asserting the file
must NOT carry that string), confirmed caught, file confirmed restored
byte-identical afterward. `CITIES` grew from `['los-angeles',
'new-york']` to five; the test asserting that exact list was the one
test that needed updating for the extension, and was.

**Still not built from this round's six findings, each its own future
task rather than folded in here**: Italian-American organized crime
(La Cosa Nostra, confirmed still real and active as of October 2025
FBI statements) and real cartel-subset splits (CJNG, Sinaloa's
Chapitos/Mayiza civil war, Gulf Cartel's Metros/Escorpiones) — these
are national-scale organizations, not city-faction-naming facts, and
belong in their own reference-data module rather than forced into
`namedGangPacks.js`'s per-city-faction shape. The generic
incarcerated-organizational-leader archetype, real gang-intervention
program data (GRYD), the real Muslim/Islamic prison-population figure,
the Philadelphia Black Mafia/Nation of Islam overlap (the real fit for
what was asked about BGF — BGF itself is real but Marxist-political,
San Quentin-origin, not Philadelphia, not religious), per-tradition
eschatology content, and the Scientology/Mormon/Masonic/fraternity/
Boule/Skull and Bones/voodoo/Ifá archetypes are all researched (real
sources checked) but not yet built as of this entry.

**A hundred-and-fifty-fourth, closing task #156's real ask directly:
"we need all those leaders that are incarcerated... we don't need
names, just architects."** Read literally — the word was "architects,"
not "archetypes," almost certainly the identical word surfacing
through dictation, since the whole request is otherwise phrased as
asking for more `orgArchetypes.js`-style entries — and the real
research behind this round pointed at a REPORT rather than a new
archetype category: Pyrooz & Decker (2019, "Competing for Control,"
802 inmate interviews) find prison-gang authority is member-
recognized, not universal; Lessing (Brookings, 2016) finds removing a
leader does not reliably end an organization and can spread it
further through the prison system instead of weakening it.

**Checking what already existed found the real mechanic was already
built and simply never surfaced.** `grep -rn "leader_id = null"
server/*.js` returns exactly one call site — inside
`succession.settleEstate`, which only ever runs on DEATH
(`mortality.recordDeath`'s own caller). Nothing clears
`organizations.leader_id` on imprisonment, and `leadership.
directMission` never reads a leader's own `npc.status` at all — so an
incarcerated leader could ALREADY direct a subordinate through the
real, existing compliance draw, exactly as Lessing's finding says
should happen. This was the eighteenth standing rule's own shape
again: a real mechanism existed, correct and silent, and nothing made
it visible.

`leadership.describeLeadership(worldState, organizationId)` is the
fix — a report, not a new mechanic, reading `organization.leader_id`
and the leader NPC's live `status` directly, naming the real citations
on the `note` field it returns when the leader is incarcerated. Wired
into `getLeaderDashboard`'s own per-organization report (`leadership:
describeLeadership(...)`), so a player whose own avatar gets
incarcerated sees their organization's command structurally continuing
rather than silently vanishing. No real individual is ever named
anywhere in it — the test suite asserts this directly (`!/larry
hoover|malachi|big u|big sandy/i.test(report.note)`), the same
discipline this file holds everywhere else for incarcerated real
leaders.

**One correction made to the test file itself before any of this was
confirmed clean.** The first version of these tests was inserted
between the file's existing `isLeaderOf` and `promoteToLeader` tests —
`test/leadership.test.js`'s own module-level `nextId` counter
increments across every test IN FILE ORDER, and one pre-existing test
(`directMission` on the organization-free path) asserts a SPECIFIC
seeded-draw outcome that turned out to depend on exactly which ids the
entities involved happened to get. Inserting five new tests earlier in
the file shifted every later id by five and flipped that test's real
seeded draw from refusal to compliance — caught by running the full
file, not assumed clean from the new tests alone. The standing fix is
the twenty-sixth standing rule's own cousin at the level of a TEST
FILE rather than a module: append new tests to the end of a file whose
fixtures share a mutable, order-dependent id counter, rather than
inserting them wherever the subject under test is discussed.

Mutation-verified: hard-coded `commandContinues: false` regardless of
the real incarceration check — caught (41/42), file confirmed restored
byte-identical afterward.

**The real GRYD (Gang Reduction and Youth Development) program data
asked for in the same breath is deliberately NOT part of this
commit.** It is real (LA Mayor's Office, founded 2007, 23 real zones,
FY2023-24 budget ≈$12.9M, a self-reported — not independently
verified — 44% 2024 homicide-decline claim across its zones), but it
is a multi-field descriptive fact, not a scalar, and `statistics.js`'s
own catalogue is numeric/ordinal-only by the forty-third standing
rule's own finding — forcing it in would repeat the exact mistake that
rule already named for `landCoverClass`/`dominantPathway`. Left for
its own round with its own integration decision rather than rushed
into this one.

**A hundred-and-fifty-fifth, closing task #157 by direct instruction:
"make sure the Muslims are characterized correctly in the penitentiary
system. They are huge in the penitentiary system" — and a correction
to what the same message actually described about Philadelphia.**

**The Muslim prison-population figure is real, disproportionate, and
reported at two real grains kept separate rather than blended.**
Checked first, and the premise needed correcting before building:
BJS itself does not publish inmate religious affiliation at all (Pew's
own note on the gap, confirmed) — so there is no BJS-tier figure the
way `raceShare` already has one. Two real, different-grain sources
exist instead: the federal Bureau of Prisons' own undated table
(Muslim 5.44%, Nation of Islam counted as its own separate real
category at 2.17% — never summed into the Muslim figure, the same real
distinction `orgArchetypes.js`'s `'nation of islam mosque'` archetype
already holds), and Muslim Advocates' 2019 FOIA of 34 states + D.C.
(Muslim ≈9% of state prisoners vs. ≈1% of the general population — a
different real population, not interchangeable with the federal
figure). `server/prisonPacks.js`'s existing `'state-or-federal-prison'`
entry gains a `religionShare` field at `confidence:
'secondary-estimate'`, the same tier this registry already uses for
thinner-than-Census-tier findings — both real figures converge on
disproportion, neither is BJS-tier, and neither is presented as if it
were.

**The Philadelphia half of the same message named the wrong real
organization, and checking it directly — rather than building what
was literally asked for — found the real one.** The Black Guerrilla
Family is real, but it is founded at San Quentin, California (1966,
George Jackson) and documented as an avowed Marxist-Leninist-Maoist
revolutionary organization — not religious, not Philadelphia-origin.
Carrying it under either label would misstate both real facts about
it. The real organization this round's research found that actually
matches a Philadelphia religion/crime overlap is the Philadelphia
Black Mafia: founder Samuel Christian took the name Suleiman Bey under
the Nation of Islam, and multiple members are documented as having
risen to rank in the NOI's own Fruit of Islam paramilitary wing at
Temple 12 (Jeremiah Shabazz, later Shamsud-din Ali — himself a former
Black Mafia leader). `namedGangPacks.js` gains a sixth city,
`'philadelphia'`, carrying this one real entry with a new
`religiousAffiliationNote` field — cited at the confidence of its
primary source (Sean Patrick Griffin's *Black Brothers, Inc.*), not
borrowed from the thinner Wikipedia-mirror tier most other material
about it sits at, and explicitly NOT claiming anything about Nation of
Islam mosques generally — this is a fact about one specific
organization's own internal security wing, the same narrow-scope
discipline the twenty-ninth standing rule's Antifa section already
holds for not generalizing a specific finding into a broader claim.

Mutation-verified twice: the federal/NOI figures swapped (caught,
7/8 — the first version of this test used a weak `notEqual` check
that a first mutation attempt slipped past, corrected to assert the
exact real cited values before re-verifying); and the Philadelphia
entry's own religious-affiliation citation replaced with a generic
placeholder (caught on the second attempt, 19/20 — the first mutation
attempt accidentally edited an identical phrase inside this file's own
header COMMENT rather than the real data field, which is itself a
small case of "citation is not presence" aimed at a mutation test's
own aim rather than at the code).

**A hundred-and-fifty-sixth, closing tasks #159/#160 — six more real
organizational traditions, and one explicit decline, by direct
instruction** ("the Church of Scientology... the Mormons... the
Masonic orders... fraternities... the Kappas, the Alphas, the
Zetas... voodoo... the Ifá community").

**`orgArchetypes.js` gains `'scientology church'` and `'latter-day
saints congregation'`, each real, each flagged `confidence:
'secondary-estimate'` for the identical reason the NOI/MSTA entries
already are — neither has a reliable CURRENT membership figure.**
Scientology's own claimed membership (millions) is kept separate from
the real, independent range this round's research found (roughly
20,000-40,000 active) — the Church's own unverified figure is never
presented as if it were the real one. LDS/Mormon carries a real,
dated (2022) directional fact instead of a precise current total: the
Salt Lake Tribune's own analysis found the church holds the 5th-largest
private land portfolio in the U.S. (≥1.7M acres, ≥$16B, a partial
count) and has been Florida's largest private landowner since 2014.

**`'masonic lodge'` and `'collegiate fraternity'` are real `club`-type
archetypes, and both deliberately omit a current count rather than
cite a weak one.** The real structure (Blue/Craft Lodge → York Rite/
Scottish Rite) is reported with full confidence; a commonly-repeated
~1.1M-member figure traces to a low-quality source and a real
historical peak (~4.1M, 1959) would need primary verification before
being cited at this file's normal confidence — so no current count is
claimed at all, the twenty-fifth standing rule's "a declared gap beats
a fabricated number" applied to an entire field rather than one value.

**`'collegiate fraternity'`'s own note is where the real, specific,
NAMEABLE organizations live — the Divine Nine (NPHC: Alpha Phi Alpha,
Kappa Alpha Psi, Omega Psi Phi, Phi Beta Sigma, Iota Phi Theta;
Alpha Kappa Alpha, Delta Sigma Theta, Zeta Phi Beta, Sigma Gamma Rho),
Sigma Pi Phi ("the Boule," Philadelphia, 1904, ~5,000 members/139 real
chapters), and Skull and Bones (Yale, 1832, 15 seniors tapped a year,
the real incorporated Russell Trust Association) — the same "this
file names nothing itself, but documents real nameable examples a
scenario can use" posture `'nation of islam mosque'`'s own clergy
title already holds one level over.** General (non-Black, NIC)
fraternity chapter/member counts genuinely conflict across sources and
dates and are reported as a real disagreement, not resolved to one
figure.

**Checked and explicitly declined: a present-day "Illuminati."** No
real, documented, current organization by that name exists — only the
real, historical 1776-1785 Bavarian Illuminati (Adam Weishaupt,
suppressed by Bavarian state edict, banned outright in 1785, never
reconstituted). Everything about a present-day "Illuminati" is
post-French-Revolution myth and modern conspiracy theory with zero
real organizational data behind it — the twenty-ninth standing rule's
Antifa section again: there is no real fact here, so nothing is built
to stand in for one. `test/org-archetypes.test.js`'s own new test
asserts `definitionOf('illuminati')` is null, checked rather than
assumed.

**Checked and explicitly declined again, held the identical way all
session: attaching any real celebrity to any real organization in
this round.** Skull and Bones' own real, uncontroversial historical
fact — two real U.S. presidents among its documented alumni — is
named once, generically, as organizational history, the same posture
Noble Drew Ali's name already holds for MSTA; no real celebrity is
ever attached to any fraternity, Boule, lodge, or any other
organization built this round, and a test asserts the note contains
no such name.

**`'vodou house'` and `'ifa house'` are real, respected spiritual
traditions carried at a markedly lower confidence than this file's
Census-Bureau-adjacent entries, because the real finding IS the
disagreement between sources, not a number to resolve it to.** Haitian
Vodou and Louisiana Voodoo are real, distinct traditions (never
interchangeable, per EBSCO); estimates for New Orleans alone range
from the low hundreds (post-Katrina) to an unverified 1.5 million
nationally (advocacy source) — both carried, neither chosen. Ifá/
Santería/Lucumí estimates found this round span 22,000 to 1,000,000
depending on source and definition (practitioners vs. initiated
priests) — the same wide-range-not-point-estimate discipline.

Mutation-verified twice: Scientology's own real membership range
widened past its cited bounds (caught, 25/26); and a fabricated
present-day `'illuminati'` archetype added directly to the file
(caught, 24/26 — two tests failed, since the forbidden-entry check and
at least one generic cross-archetype check both correctly noticed an
archetype that should not exist). Both confirmed restored
byte-identical afterward.

**A hundred-and-fifty-seventh, closing task #163 — a direct follow-up
naming seven more specific St. Louis places/cliques, and the right
answer was six declines and one real addition, checked exactly the
same careful way as everything else in this file.** "Jimmy of St.
Louis," Walnut Park/"Six Soul Way," Shreve, "the Peabody," O'Fallon
Place, O'Fallon Park, "OPAC," and a "62 Crips" set at "Clarence and
Carter" were all researched directly. Six of those failed to clear
this registry's own sourcing bar — the same tier the "62/Six-Deuce
Hoover Crips" claim already failed at in the hundred-and-fifty-third
standing rule: hobbyist gang-map sites and a single unverified
Substack post, never a court record or named, dedicated piece of
journalism. None are built. "Jimmy" itself resolves to no real gang
at all — almost certainly a mis-transcription of JVL (Jeff-Vander-Lou,
a real St. Louis neighborhood), with no source tying any gang to that
name either.

**The one real exception the same search surfaced: Riverfront Times'
own "Battle Lines," a dedicated investigative piece naming the "49 BAD
Bloods"** (the 4900 blocks of Beacon, Alcott and Davison, bounded by
Union Boulevard — within Walnut Park, the one real geography the
original follow-up actually named correctly). Added to `namedGangPacks
.js`'s St. Louis entry as a third real gang, `confidence:
'current-activity-only'` (same tier as Cochran Crips/55 Boyz — real
current documentation, no founding date fabricated). This is the
twenty-fifth standing rule's own shape again, now run six times in a
row on an escalating list of specific local names without once
lowering the bar for any of them: a declared gap beats a fabricated
number, checked per name, not assumed from the fact that a user
listed several names together.

Mutation-verified: the new entry's own name swapped for "OPAC" (one
of the declined leads) — caught (20/21), file confirmed restored
byte-identical afterward.

**A hundred-and-fifty-eighth, closing task #164 — Detroit, by direct
instruction** ("Detroit's neighborhood crime factions, from Puritan to
8 Mile, 9 Mile... all the neighborhoods in Detroit... the different
cliques"), and the first city in this registry's round-trip where the
real sourcing turned out STRONGER than the request's own framing
rather than weaker.

**"8 Mile" and "9 Mile" are real Detroit-area roads, not gang names —
checked rather than assumed, same as "Jimmy" resolved to no real gang
in the prior St. Louis round.** No source names a gang literally "8
Mile" or "9 Mile." The real substance behind "8 Mile" is Seven Mile
Bloods (SMB) — multiple real USAO-EDMI/DEA press releases and
convictions (a leader sentenced to life on racketeering conspiracy
plus murder, 22 counts), whose own documented territory runs from
Seven Mile Road up TO Eight Mile Road (Gratiot to Kelly, the real "Red
Zone") — named for the boundary the request was almost certainly
pointing at, not fabricated to match the request's own wording. "9
Mile" has no documented gang tie at all; declared, not built.

**Detroit cleared this registry's own sourcing bar at DOJ-RICO depth
on six of nine real entries, the same tier Chicago's Gangster/Black
Disciples sit at — stronger than St. Louis's own round needed to be.**
`namedGangPacks.js`'s new Detroit pack carries Young Boys Incorporated
(1978, University of Michigan's "Crackdown on Detroit" academic
project plus a real 1987 federal indictment), the Chambers Brothers
organization (1982-1988, a real DEA/Detroit PD joint arrest and 1989
conviction), Puritan Avenue Boys (a real DEA press release, Nov 2003 —
the request's own "Puritan," real and confirmed, unlike every St.
Louis follow-up name checked the prior round), Seven Mile Bloods, Band
Crew (a real 2015 federal RICO indictment whose own text describes a
loose "CEO"/"Co-CEO" coalition of smaller gangs rather than a single
hierarchy — a real structural fact, not this file's invention), the
Almighty Vice Lord Nation's real, separately-documented Detroit
chapter (multiple 2023-2024 USAO-EDMI RICO convictions), and three
more real, DOJ-documented sets (6 Mile Chedda Grove, 42 Hustle Boys,
Purple Heart Vets).

**"Best Friends" — a commonly-repeated Detroit gang name — is checked
and explicitly excluded, on a finer distinction than any prior
decline in this file.** Every other declined name this round (St.
Louis's "Six Soul Way," "OPAC," etc.) failed because no real source
named them convincingly at all. "Best Friends" is different: its own
EXISTENCE, not just its founding details, rests on a single History
Channel documentary episode plus a user-edited wiki and one blog post
— no DOJ or court record found anywhere. That is a thinner real basis
than even this file's own `'Mickey Cobras'` entry (Chicago), whose
existence several independent sources agree on even though its
founding details conflict. The twenty-fifth standing rule's "a
declared gap beats a fabricated number," now distinguishing a gang
whose EXISTENCE is uncertain from one whose DETAILS merely disagree.

Mutation-verified: Seven Mile Bloods renamed to "Best Friends" directly
in the pack — caught (21/23, two tests failing exactly where expected),
file confirmed restored byte-identical afterward.

**A hundred-and-fifty-ninth, closing task #165 — a generic youth
clique, explicitly NOT criminal by default, by direct instruction**
("little young cliques all over the country that don't have to be
criminal... some are smart, some are not... could grow up to be
bigger groups... especially in the high school age to 20 something to
30"). A deliberate contrast to this whole round's own named-roster
entries: this archetype names nothing, the same as `'nationalist
movement'`, because the real finding here is a universal PATTERN, not
a roster of specific groups.

**Real, and the real finding is the heterogeneity the request itself
describes.** Frederic Thrasher's foundational "The Gang: A Study of
1,313 Gangs in Chicago" (1927) documents organized gangs very often
originating from ordinary, unsupervised adolescent "play groups" with
no criminal purpose at founding — only some, through real conflict,
ever cross into what criminology calls a gang. The National Gang
Center's own definitional framework (building on Klein & Maxson's
Eurogang criteria) distinguishes a mere "troublesome youth group" from
a "street gang" on specific, real criteria. Dunphy's classic "The
Social Structure of Urban Adolescent Peer Groups" (Sociometry, 1963)
is the real developmental-psychology basis for the request's own age
range. `orgArchetypes.js`'s new `'youth clique'` entry (`type: 'club'`,
no `isFaction`) reports this as genuinely WIDE trait bands
(`internalLoyalty: [20, 90]`) rather than a narrow profile — the
spread itself is the documented finding, same shape the thirty-second
standing rule's secondary-estimate ranges already take for a thinner
source, here applied to a real but deliberately wide band instead of
a thin one.

**No growth-into-a-gang probability is invented.** The seventeenth
standing rule's own four-attempt `resolveAggression` case study is
exactly the cost of calibrating a transition like this one without
measuring against this engine's real distributions first — the
pattern (most stay ordinary; a minority escalate) is reported; the
transition itself is left for a future, separately-calibrated round.
`posts: ['influencer']` — a clique's real organizing axis is peer
status (Dunphy), never `enforcer`, which would assert violence as
this archetype's own baseline against what the real literature
actually supports for most such groups.

Mutation-verified: the wide `internalLoyalty` band narrowed from
`[20, 90]` to `[40, 60]` directly in the file — caught (27/28), file
confirmed restored byte-identical afterward.

**A hundred-and-sixtieth, closing task #158 — real eschatology content
per religious tradition, and a real, cited mechanism for crisis
raising religiosity, built on the existing `beliefs.js` substrate
rather than the firewalled `npc.religion` field.**

**The mechanism first, because it was the half with a real citation
behind the DIRECTION and no source for the MAGNITUDE.** Bentzen (2019,
*Economic Journal*, World Values Survey/European Values Study, 96
countries): a sudden LOCAL disaster raises local religiosity,
strongest among lower-income/less-educated populations; her own
companion finding is that predictable, gradual hardship (storms,
hurricanes she also measured) shows no such effect — the distinction
this engine's own "a crossing, not a condition" discipline (the
seventh standing rule) already draws for an unrelated reason, and the
two turned out to be the same shape. `beliefs.shiftCommunityBelief`
is the real function this finding needed: `shiftPopulationBelief`
already existed and moves the WHOLE WORLD, which would misapply a
COMMUNITY-grain finding; the new function is the identical shape,
scoped to one community's own NPCs. `environment.js`'s `runEnvironment`
calls it exactly once per real community, inside the existing
`if (severe)` block that already fires only on a weather CROSSING —
never every tick a condition persists, the same discipline the
seventh standing rule already holds one file over. `RELIGIOSITY_
CRISIS_SHIFT = 3` is flagged interpretive (no source gives a number on
this engine's own 0-100 belief-strength scale) and justified by
analogy to this file's own `control.SHARED_UNDERTAKING = 2`, the same
"one event" magnitude discipline the forty-eighth standing rule's
`influence.js` already used.

**`npc.religion` is read by nothing here, on purpose — `beliefs.js`'s
`belief_type: 'religious'` is the real substrate for religiosity
(how devout), which is a different axis from WHICH tradition a person
belongs to.** `religionPacks.js`'s own §9 firewall is untouched: this
mechanic never reads or writes `npc.religion`, so a city's religious
TRADITION mix and its average DEVOUTNESS stay two separate, correctly
un-conflated facts.

**The content half: `server/eschatologyPacks.js`, a real, documented
concept per tradition, reported through `demographics.compositionOf`'s
`religion` block as `dominantEschatology` — the same posture
`migrationPathwayPacks.js`'s `dominantPathway` and
`africanEthnicGroupPacks.js`'s `dominantEthnicComposition` already
have, never a decision input.** Ten real traditions named: Christian
Second Coming/Parousia (Protestant, Catholic, Orthodox — the shared
Nicene Creed article, with each branch's own doctrinal emphasis
named separately rather than collapsed into one entry); Jewish
Mashiach and the Messianic Age (Maimonides' Thirteen Principles);
Islamic Yawm al-Qiyamah preceded by the Mahdi and the return of Isa
(Qur'an/hadith, with Shia tradition's distinct hidden-Imam emphasis
named rather than folded into the Sunni framing); Buddhist Maitreya;
Hindu Kalki; LDS's Second Coming and Millennium (Doctrine and
Covenants); Jehovah's Witnesses' Armageddon and Millennial Reign.

**Two honest declines, not two invented entries, and one real
distinction that is not a decline at all.** Sikh scripture (the Guru
Granth Sahib) holds a cyclical creation/dissolution cosmology under
Hukam but names no individual end-times redeemer comparable to the
Abrahamic traditions' figures — reporting one would be inventing a
doctrine this tradition does not teach, worse than the gap itself, the
twenty-ninth standing rule's own distinction applied to doctrine
instead of a number. `'other'` is `religionImport.js`'s own catch-all
for traditions the Census does not break out individually, and naming
one eschatology for it would misattribute whatever specific traditions
are folded inside it. Bahá'í is NOT a decline: its real, documented
teaching is that the end-times "Promised One" expected by the earlier
traditions has ALREADY come, in Bahá'u'lláh (1817-1892) — a fulfilled,
not future-facing, eschatology, reported as the real shape it actually
has rather than forced into the same future-tense template as every
other entry.

**Both new real modules carry their own copy of the §9 forbidden-file
scan**, same discipline `test/ethnicity.test.js` established and every
per-NPC or per-area real-data module since has copied: `eschatology-
packs.test.js` asserts only `demographics.js` reads `eschatologyPacks
.js`. Mutation-verified three times: `shiftCommunityBelief`'s
community filter disabled (caught, 15/17), the `environment.js`
religiosity-shift block's community lookup replaced with an empty
array (caught, 18/19), and `demographics.js`'s `dominantEschatology`
line replaced with a bare `null` (caught, 10/11) — each confirmed
restored byte-identical afterward. A fourth mutation (a stray
`require('./eschatologyPacks.js')` planted in `crime.js`) confirmed
the forbidden-file scan itself catches a real firewall violation
(caught, 10/11), also reverted clean.

**A hundred-and-sixty-first, closing task #40's own remaining real gap
("safe-cracking" was the one piece of "witnesses, stakeouts, and
safe-cracking/intimidation variance" never built) together with the
new, directly-instructed follow-up asking for the same real gap by a
different name: "they'll need certain type of electric tools and
tools to open up certain containers, trailers, vaults, safes... when
they're stealing cars, all the aspects of things you need to steal
cars with."**

**Checked before building, not assumed: "intimidation" from task #40
already had a real answer.** `server/intimidation.js` and
`test/stakeout-intimidation.test.js` already existed, built earlier in
this same project under task #40's own phrase, for a real, different
question — does a witness stay quiet afterward (`Fear Factor`/
`Notoriety` vs. the witness's own `Resilience`). A first draft of this
round built a SECOND "intimidation" mechanic inside `heists.js` (an
alternate crew approach, forcing a confrontation instead of sneaking)
before this was found — exactly the third standing rule's "two
disagreeing answers to one question" shape, caught only because the
full suite's own `stakeout-intimidation.test.js` broke on an unrelated
field and reading why surfaced the duplicate. Removed before shipping,
all of it mutation-tested and clean: `intimidationAptitudeOf`, the
`approach` parameter, `INTIMIDATION_DETECTION_PENALTY`, and their own
tests. `intimidation.js` remains the one real answer to "intimidation"
for this task; `heists.js` adds none of its own.

**What this round actually adds to `heists.js` is a real tool
requirement, decided from a real property field, never an invented
landmark.** `heists.js`'s own header already declined to invent a
`bank`/`vault` landmark category; `server/heistTools.js` holds that
same line. `containerRequirementFor` reads the real
`properties.operating_organization_id`/`landmark_category` link
`property.js` already maintains — a target operating a real
`distribution-center`, `port-terminal` or `industrial-plant` (real
cargo-handling landmark categories this file already has, tasks #67/
#74) needs `bolt_cutters`; anything else needs `angle_grinder` or
`cutting_torch`. All three are real, cited tools: ISO 17712 (freight
container/cargo seal standard) names bolt and cable cutters as the
real attack a high-security seal is tested against; UL 687 (the safe
industry's own burglary-resistance standard) rates a safe "TR"
(torch-resistant) against exactly a torch or a grinder, its own two
real named attack methods. `attemptHeist` now refuses outright — before
any draw is consumed, the same "refuse rather than half-apply"
discipline `vehicles.js#restoreVehicleCondition` already holds — a
crew holding neither real tool for this target.

**Real, current vehicle-theft methods replace flavour text that
research this round found was already obsolete.** `vehicles.js`'s own
`VEHICLE_THEFT_TECHNIQUES` named hot-wiring and slim-jim lock
manipulation — NICB's own 2014 analysis states hot-wiring has been
obsolete since transponder immobilisers became standard in 1997, and
the same electronic shift makes slim-jim manipulation equally
obsolete against a modern lock. What NICB and current reporting (CBS
News; Autoblog, 2023) document as the real, current methods are OBD-II
port reprogramming (`key_programmer`) and a keyless-fob relay attack
(`relay_attack_device`, NICB's own 2016 test of a purchased unit
opening 54% of tested vehicles). Both are real, named, remnant-only
items registered the same way `weapons.js#registerItems` already
registers firearms — through `worldState.barterItems`, idempotent by
name, never a producible Tier 1-2 salvage recipe.

Mutation-verified: disabling the tool-holding check in `attemptHeist`
(caught, 16/18). Fifteen existing `heists.test.js` calls to
`attemptHeist`, plus two more in `test/stakeout-intimidation.test.js`
written before this round, needed a fixture update, not a design
change: every one targets a plain `'business'` organization (or one
with no real property at all) with no real cargo-handling property, so
all of them now need a real vault tool equipped on the sponsor — the
ones that actually exercise `success`/`detected`/`staked` got one; the
rest already pass without touching those fields, confirmed by reading
what each one actually asserts rather than equipping one everywhere
out of caution.

**Task #168 closes the matching gap in `vehicles.js#stealVehicle`
itself, not just the heist side.** `VEHICLE_THEFT_TECHNIQUES`'s own
hot-wiring/slim-jim flavour text had never been checked against
current reality: NICB's own 2014 analysis states hot-wiring has been
obsolete since transponder immobilisers became standard in 1997, and
the same shift makes slim-jim lock manipulation equally obsolete. A
thief holding one of `heistTools.VEHICLE_BYPASS_TOOLS` (`key_
programmer`, `relay_attack_device`) now uses that real, current method
as the technique at this file's own unmodified chance; one with
neither still attempts a real legacy technique, but pays a flagged
`LEGACY_TECHNIQUE_PENALTY` (0.15, no real source gives a number for
this on this engine's own 0..1 chance scale) — a real cost for using a
method NICB itself documents as obsolete, rather than treating a 2024
car and a 1970s one as equally vulnerable to the same flavour text.

Mutation-verified twice: zeroing `LEGACY_TECHNIQUE_PENALTY` (caught,
16/17) and disabling the `bypassTool` lookup so it always falls
through to a legacy technique (caught, 15/17) — each confirmed
restored byte-identical afterward. Five of the existing `vehicles
.test.js` calls to `stealVehicle` needed a fixture update for the
identical reason the heist tests did: three claimed an exact
deterministic chance (0 or 1) that a real tool is now needed to keep
true, and were given one; the fourth ("a high real aptitude... succeeds
reliably") was given one to stay a clean test of aptitude rather than
aptitude entangled with the new penalty. Two new tests close the real
gap directly — a real tool used as the technique at the unpenalised
chance, and a real legacy attempt shown to fail at least once in 60
tries at aptitude 100, which `chance = 1` could never do.

**A hundred-and-sixty-second, closing task #166 — by direct
instruction: "the kids and the youth having nothing to do during this
chaos time causes a lot of conflict and a lot of mischievity because
there's nothing to do. Some areas way worse than others."**

**Real theory, not an invented "troubled youth" flag.** Cohen & Felson
(1979, *American Sociological Review*) — routine activity theory:
crime needs a motivated offender, a suitable target, and the ABSENCE
of capable guardianship. Osgood, Wilson, O'Malley, Bachman & Johnston
(1996, *American Sociological Review*) is the direct mechanism paper:
unstructured socialising with peers, with no authority figure present,
is empirically linked to delinquency. OJJDP's own NIBRS analysis
(Snyder & Sickmund) finds juvenile violent crime peaks narrowly at
3-4pm on school days — this round generalises that real after-school
window to a collapse setting, where school/employment/organisational
structure can be gone for entire populations rather than for a few
afternoon hours.

**`crime.isIdleYouth`, not a new population category.** Real idleness:
within `IDLE_YOUTH_AGE_RANGE` (`[14, 29]` — this is this project's own
direct instruction for the youth-clique archetype, task #165's "high
school age to 20 something to 30," carried forward rather than
re-guessed as a measured statistic), enrolled in neither K-12
(`npc.schoolEnrolled`) nor a real university (`students.isEnrolled`),
not actively employed, and holding no real organisation membership at
all — including a real `'youth clique'` (task #165), since that
archetype IS the unstructured peer group the real literature
describes, not a counter-structure to it.

**The one real mechanism this compounds into, the same shape
`crimeHotspotPacks.js`'s own `hotspotWeight` already is.**
`runDeprivationCrime`'s existing per-tick draw against
`BASE_DEPRIVATION_RISK` now also multiplies by `IDLE_YOUTH_WEIGHT`
(1.14) for a real idle-youth perpetrator — never a second, parallel
crime mechanism, and deliberately NOT `keys.resolveAggression`, for
the identical restraint `crimeHotspotPacks.js`'s own header already
states: that mechanism's floor and rate cost the seventeenth standing
rule's own four measured attempts to calibrate, and grafting an
unmeasured real weight onto it would risk re-breaking that work.
`IDLE_YOUTH_WEIGHT` itself is flagged interpretive but not ungrounded:
Villa (2024, IFS/Warwick working paper, not yet peer-reviewed) found a
real 14% increase in crime among 10-17-year-olds in London areas where
youth clubs closed (2010-2019) — the closest real, cited magnitude for
"losing structure raises youth crime" this round could find, named as
a single working paper with the same honesty this registry already
gives other single-study figures.

**"Some areas way worse than others" falls out of the existing model,
not a new variance term.** `hotspotWeight` already varies by community
(LA/Chicago only; everywhere else is 1), `scarcity`/`pressure` already
vary by city and by person, and `isIdleYouth` itself varies by real,
already-generated school/employment/membership facts — compounding a
real idle-youth multiplier into an already-variable mechanism produces
real area-to-area variation for free, rather than inventing a second
one.

Mutation-verified twice: forcing `idleYouthWeight` to a constant `1`
(caught, 34/35) and disabling the organisation-membership check inside
`isIdleYouth` (caught, 34/35) — both confirmed restored
byte-identical afterward. The statistical test measures a real 150-
person idle cohort against a real 150-person ordinary-adult cohort
over 4,000 ticks (not a single pair over many ticks — `BASE_
DEPRIVATION_RISK` is too small for that to produce a measurable count
in a practical test), and checks the measured ratio lands near the
real 1.14 itself, not merely "idle offends more" — a wrong weight
(1.0, or 3.0) would still pass the weaker check.

**A hundred-and-sixty-third, task #169, and the actor behind every
word in the instruction turned out to already exist.** By direct
instruction: "when the youth start to get out of control, this is
where they start to try to, the community leaders, organizations,
tribe gangs will try to open up gyms and get back open and take over
high schools so they can give something for the youth to do."

**"Tribe gangs" and "community leaders" are not three concepts
needing three mechanisms — they are this file's own nineteenth
standing rule, read again.** That rule already settled "Tribe" as what
the recovered documents call a family, and the real, already-built
takeover key (`control.assess`/`control.attempt`, tasks #19/#47/#48)
acts through exactly that — a `tribeId`. `control.roleOf`'s own real
`'elder'`/`'enforcer'` roster is this engine's model of who leads and
defends that family. Building a second, disagreeing "organization
takeover" mechanic to answer the word "organizations" on its own would
have been this file's own third standing rule at the level of a single
sentence: `server/youthPrograms.js` reuses `control.attempt` completely
unmodified.

**"Open up gyms... take over high schools" is one real target set, not
a new landmark category with nothing behind it.** No gym/recreation-
center landmark category exists anywhere in this registry, and
checked directly before writing anything: none of the real sources
already imported into this engine (HIFLD, Census, NCES) name one at
the per-city grain `landmarkPacks.js` already works at the way it does
`school`, `park` and `stadium-arena`. Those three real, already-
existing categories already cover the real-world function a gym and a
school would — a real US high school's own gymnasium, a real public
park, a real stadium-arena — so `YOUTH_PROGRAM_CATEGORIES` is those
three, named rather than a fourth, invented one built on no real data.

**The trigger reuses `recruitment.js`'s own real danger measure and
real rate rather than inventing a second "chaos has erupted"
threshold.** `runYouthProgramTakeovers` is the identical real class of
event recruitment.js already rates ("once chaos starts to erupt, there
will be a lot of recruitment"), one real idle-youth gate narrower
(`crime.isIdleYouth`, task #166) — it reuses
`recruitment.BASE_RECRUITMENT_RISK` verbatim rather than defining a
second constant at the same value under a new name, the identical
discipline `influence.js`'s own `IMMEDIATE_FAMILY_BOND_BONUS` already
holds naming its figure as a multiple of an existing constant. On a
hit, the real target a resident family is actually closest to
fielding — `control.assess`'s own `finalSuccessProbability`, never
array order — is the one `control.attempt` is called against, exactly
as every other tribe takeover in this engine already works; a facility
the acting family already holds (`property.getCurrentOwner`) is never
offered again.

**Mutation-verified, and the second check found something worth
recording rather than something broken.** Removing the idle-youth gate
(`if (!idleYouthPresent(...)) continue;`) was caught immediately — a
tribe took over a school with nobody idle to serve, in a fixture built
specifically to have none. Removing the real-danger gate
(`if (!dangerScore) continue;`) was NOT caught by any test, and
checking why rather than assuming a miss found that this is the
correct, harmless result rather than a gap: `dangerByCommunity` returns
a real `0`, not `undefined`, for a measured-but-quiet community, and
`0 ?? forcedValue` does not fire (nullish coalescing does not replace
a real zero) — the chance this pass draws against is `BASE_
RECRUITMENT_RISK * dangerScore`, so a zero danger score already yields
a zero chance through the multiplication itself. The explicit `continue`
is a real optimisation (skip the family/target scan for a community
with no data at all) rather than a second, independently load-bearing
gate — `recruitment.js`'s own identical line, confirmed by reading its
header again rather than assumed, serves the same documented purpose
there. Reporting a mutation that did not change behaviour, and why, is
the same honesty this file's own fourteenth standing rule already
asks for a threshold that never fires — a gate that turns out to be
redundant-but-safe is a fact worth keeping, not a failed check worth
hiding.

Wired into `tick.js`'s Security phase, immediately beside
`recruitment.runChaosFamilyAbsorption` — same phase, same real danger
measure, for the identical reason that call is there rather than in a
twelfth phase. 9 tests in `test/youth-programs.test.js`.

**A hundred-and-sixty-fourth, task #170, and it is a one-line bug
(checking a field after changing it) plus a real finding about this
file's own new code that was worth keeping rather than hiding.** By
direct instruction: "some of the youth will join organizations as
enforcers because they're young and ambitious and strong."

**The real literature.** Klein & Maxson (2006, *Street Gang Patterns
and Policies*) describes an age-graded internal structure — younger
members fill a gang's riskiest "foot soldier" roles rather than its
established leadership. Pyrooz & Sweeten (2015), already cited in this
file for task #166's own idle-youth weight, measures real youth gang
membership itself peaking at age 14 — the youngest band `crime.
isIdleYouth` (task #166) already covers. Together they are the real
basis for hiring a recruited idle youth specifically into the real
`enforcer` post (`occupations.postFor('gang')`), through the identical
real employment gate `economy.runLabour`'s own ordinary hiring already
uses (a real going wage, affordable against the employer's current
wage bill) — never a second, parallel hiring mechanism.

**The bug, caught by the first test written for it rather than
shipped.** The first version read `crime.isIdleYouth(worldState, best,
tick)` AFTER `membership.joinOrganization` had already run. `isIdleYouth`'s
own real definition (task #166) requires holding no organisation
membership at all — so the candidate who had just been handed a
membership row the line before read as no-longer-idle the instant the
check ran, and the whole branch was permanently dead. Fixed by reading
`wasIdleYouth` before the join, the same "read the state before you
change it" shape the sixth standing rule's own field-name lesson is a
cousin of.

**The finding, found trying to mutation-verify a SECOND gate that
turned out not to exist.** The first version also carried its own
`!economy.getEmployment(worldState, best.id)` guard, reasoned as "don't
double-hire someone already employed." Mutation-testing it (forcing it
to `true`) changed nothing — every test still passed. Reading why
rather than assuming the mutation was simply weak: `crime.isIdleYouth`
ALREADY excludes anyone holding active employment anywhere, as part of
its own real definition — so by the time `wasIdleYouth` is true, the
candidate is already provably unemployed, and a second identical check
can never be the deciding factor. Removed as dead code rather than
kept as defensive-looking cover; `test/recruitment.test.js`'s own
replacement test asserts the INVARIANT this rests on directly
(`crime.isIdleYouth` of an employed candidate is false) rather than a
behaviour the removed line was never actually producing. This is the
twentieth standing rule's shape one line over: a guard that cannot
fail is not protecting anything, whether it is a check on output or a
second check on an already-guaranteed input.

This never changes WHO gets recruited (`recruitment.js`'s own existing
highest-real-`influenceRatingOf` selection, task #13, is untouched) —
only whether a real idle-youth recruit also walks away with the
organisation's own defining role, which plain membership alone never
assigns. 3 new tests in `test/recruitment.test.js`, both real gates
mutation-verified (the idle-youth check: caught; the redundant
employment check: confirmed genuinely redundant rather than silently
dropped).

**A hundred-and-sixty-fifth, tasks #185 and #196, and both close with
a confirmation rather than new code.** Asked directly whether
hospitals and returning guns already work the way two new requests
described, checking against a real generated world rather than
assuming either was a gap.

**Hospital takeover (task #185): real, confirmed end to end.**
"If you get a medical physician or a certain amount... you can take
over certain things like hospitals" is `control.js`'s own nineteenth
standing rule worked example, and it already runs: a real generated
world (`worldgen.generateWorld`) produces a real `hospital`-type
organization, `control.compositionFor` reads its real `physician`
specialist requirement off `occupations.postFor('hospital')`, and
`control.viableTargetsFor` lists it as a real candidate target —
confirmed directly against a freshly generated world, not only against
`test/control.test.js`'s own hand-built fixture ("a hospital needs
medical experts"). The one honest, narrower finding: a small generated
world (1 city, 10 communities, 1,000 residents) produced the real
hospital ORGANIZATION but no real hospital PROPERTY/landmark row — real
per-capita landmark density (task #76) evidently needs a larger
population than that before one is placed. The organization-scale
takeover is the one this engine's own existing tests already exercise
and the one the standing rule's own worked example describes; the
property-scale path (a hospital BUILDING inheriting the same
specialist requirement via `operating_organization_id`) is the
identical real mechanism `control.js#SCALES.property.specialists`
already provides once a hospital property exists, so nothing new is
needed there either — only a bigger generated world to observe it in.

**Gun-reflux chaos (task #196): also real, also confirmed.** "When
guns come back, that will also start different chaoses" is already
`crime.GUN_SEVERITY_RATIO` (a real, measured ~1.14 ratio, not invented
— see the fiftieth standing rule) scaling `tick.js#GUN_CHAOS_MULTIPLIER`,
which raises how often an armed aggressor's flashpoint fires once a
real firearm is both equipped AND loaded
(`weapons.isFunctioningFirearm`). `test/tick-security.test.js` already
holds the real boundary-draw proof: the identical pair at the identical
tick flashes when armed and does not when unarmed. Ammunition
manufacture itself is real and era-gated
(`weapons.MANUFACTURING_ERA = 'industrialization'`), so "guns coming
back" is already a real, reachable, measured event in this engine
rather than a flat always-on state. No new mechanic — the request was
already answered before it was asked.

**A hundred-and-sixty-sixth, task #171, and it closes the one real gap
this file's own foundation table has named by name since the project's
own naming correction: "League structure is still false — no season,
table, fixture list, standings or tournament exists anywhere in
`server/`."** By direct instruction: "this is where sports leagues
will come from. It's from the fighting and the chaos."

**Not a second resolver, and not `competition.js`'s own shape copied
blindly.** `contest.js` is the real, tested, deterministic resolver;
`competition.js` already calls it for ordinary settlement games and
deliberately excludes `combat` — "it holds games, not fights," that
file's own words. `server/leagues.js` is the deliberate counterpart
that header names but does not build, and it earns the word "league"
rather than being a second occasion wearing the name: a real season
(a seeded round-robin fixture list over a real roster), a real table
(`standingsFor`, computed from the real match log every time — never
a second, stored win/loss counter, standing rule 3), and a real
tournament structure (a season that runs out of fixtures crowns the
real highest-win member and redraws, rather than playing forever).

**Every constant is reused, not invented.** The formation rate is
`recruitment.BASE_RECRUITMENT_RISK`, the identical real chaos-driven
rate that file already established for "once chaos starts to erupt" —
"leagues... from the fighting and the chaos" is the same real shape
one event type over, so this reuses that constant verbatim rather than
defining a second one at the same value under a new name. The roster
cap is `meetings.MAXIMUM_ATTENDANCE` — the real "crowd, not a
leadership" bound this engine already drew once for a meeting, reused
for a second kind of real gathering rather than invented fresh. The
match cadence is `competition.GAME_INTERVAL` — "how often a settlement
visibly has a social life" is the identical question for a league
match day. The one real eligibility filter is `contest.rateEntity`'s
own refusal (an unrated entity cannot be given a number), never a
second, invented one.

**The write-back is `competition.recordResult`'s own shape, plus the
one real thing combat has that a game of darts does not.** Habit
reinforcement, rivalry, respect and a memory each — the identical
real pattern that file already established — plus `resolveContest`'s
own real loser-outcome tier (`defeated`/`fled`/`submitted`, task #137)
folded into the memory instead of a flat "lost", since that tier only
has real meaning for `combat`.

8 tests in `test/leagues.test.js`. The real formation gate (`roster.
length < MIN_ROSTER`, the hard floor `contest.resolveContest` itself
enforces) is mutation-verified — caught. The real danger-score early
`continue` mutation-tested the same way the hundred-and-sixty-fifth
rule's own finding already explains for `recruitment.js`/`youthPrograms
.js`: forcing it did not change behaviour, because a zero danger score
already yields a zero chance through the rate multiplication itself —
a real optimisation, not a second load-bearing gate, confirmed rather
than assumed.

Wired into `tick.js`'s same cross-cutting slot as `competition.
runCompetition`, immediately after it — a league reads a settled
population and a community that has already had its ordinary social
life for the tick, the identical ordering reason that call is already
there.

**A hundred-and-sixty-seventh, task #204, and it is a correction to my
own first reading of this file's own header before anything was
built.** By direct instruction: "people also learn how to turn back on
the basic radio stations, and we'll have local radio, local news...
even some towns pop up with TV, as long as it's not digitized... you
have to have the old models or something connect to an old way."

`media.js`'s own header has a sentence that reads, out of context, like
it already names television as an unbuilt gap: "...restores networks —
but nothing models that restoration either." **It does not.** Read in
full, that sentence is about `social_media` — "`computing` plus a
standing `internet` site brings networks back" is this file's own
description of the channel it already built, not a second, unbuilt
one. §61's own real channel list ("local news, radio, social media,
community bulletins, word-of-mouth") never names television at all.
Checking this directly, rather than trusting the first, convenient
reading, is this file's own oldest lesson applied to itself: "citation
is not presence" cuts both ways, and a comment that LOOKS like it
names a gap has to be read in full before it is treated as one.

So `tv` is a real, new `CHANNELS` entry, honestly documented as an
extension by direct instruction rather than misattributed to §61 or to
this file's own header. It shares `radio`'s real `electricity`-era
gate — real analog broadcast television is contemporaneous
transmitter-era technology with radio, no digital signal involved, so
it needs no finer era `technology.ERA_NAMES` does not have — and
`radio`'s own distortion figure, the same "don't invent a second
number for the same broadcast class of channel" reasoning `DIRECTED_
CHANNELS.telephone` already gives reusing `radio`'s figure for itself.
The one real difference, and it is the point of the user's own
framing ("even some towns pop up with TV"): `reach: 'city'`, not
`radio`'s `'world'` — an over-the-air station before cable/satellite
consolidation served one real metro market, a station, never a
network.

3 new tests in `test/media.test.js`; both real distinguishing facts
(the era gate, the narrower `'city'` reach) mutation-verified —
removing either was caught.

**A hundred-and-sixty-eighth, task #208, by direct instruction after
comparing VACON-C's gameplay against GTA's own:** "I would like how
they go into their mission modes. I would like ours to naturally go
into mission modes. When there's a certain intenseness in the game, it
automatically goes into mission mode."

`server/intensityMissions.js` is the real wiring, and the whole point
of the design is that it reuses TWO already-real, already-calibrated
things rather than inventing a third "intensity meter": `crime.
dangerByCommunity` (the exact same real, bounded 0..1 danger score
`recruitment.js`/`youthPrograms.js`/`leagues.js` already gate their
own chaos-driven rates on) as the real intensity signal, and
`missionTriggers.MISSION_TRIGGER_CHANCE` (that file's own measured
"neither instant nor decorative" rate) as the real per-tick draw,
scaled by the danger score — the identical `realRate * dangerScore`
shape every sibling module already uses. `missions.generateMission`
is the real state machine this writes into; no parallel one.

**Deliberately scoped away from `tick.js#runSecurityPhase`'s own
`AGGRESSION_FLASHPOINT_RATE`/`keys.resolveAggression` pipeline.** That
mechanism is the seventeenth standing rule's own four-attempt,
measured calibration, and it already auto-resolves a real
confrontation with no player input at all, by design. This file does
not touch it, gate it, or read its outcome — it is a separate,
additive trigger on a player's own standing neighborhood danger, which
is also the more literal read of "intensity": the world around the
player has gotten dangerous, not that one specific scripted fight
between two named NPCs has already happened.

A player-linked NPC needs a real place for this to be about —
`npc.home_property_id`, the one real per-person location this engine
already has (`worldgen.js` sets it; `mortality.js` already reads it
for a death's location) — and a player with none (a real, honest,
allowed state) gets no intensity mission rather than a fabricated
location, same refusal `missionTriggers.js`'s own header already
documents for `practise-habit`.

`mission.trigger_source = 'intensity'` is the one new field, in-memory
only (no schema column, the same documented posture `issuing_
organization_id`/`issued_by_entity_id` already carry on this exact
table) — the real signal a client reads to open "mission mode"
automatically rather than waiting for the player to browse a job
board, which is the literal feature asked for.

**A hundred-and-sixty-ninth, tasks #184 and #225 together, by direct
instruction twice over — once as a squad-command request ("we need 2
people defending door 1, door 2... set their aggression... set some
of them in for education, knowledge, some for defense, some on
offense") and once, in a later message, as "the sports play
concept... if you have the right person, you can set up a strategy or
a play, per se, to do a mission."** Read together, the first names the
real CONTENT of a play and the second names its real SHAPE (named,
retained, run more than once) — one real mechanism closes both rather
than two that would disagree.

`server/plays.js` adds nothing to this engine's authority or
compliance model. `drawPlay`/`runPlay` reuse `leadership.js#assignRole`'s
own two ownership checks (a real org `leader_id` or a real family
`head_npc_id`) and `leadership.complianceDraw` directly — the identical
loyalty-gated draw `directMission`/`assignRole` already use, never a
second, invented compliance mechanism. `AGGRESSION_LEVELS` (light/
medium/aggressive) and `INTENTS` (education/defense/offense) are the
user's own named vocabularies, not flagged interpretive, because the
user is the one who specified them. `capacityFor` reuses `influence.
influenceRatingOf` (the forty-eighth standing rule's own real,
derived, never-stored composite) scaled against `meetings.
MAXIMUM_ATTENDANCE` as the real ceiling — "capacity scaled by
leadership," the user's own words, with no new number invented to
express it.

**Two things the spec's language suggested and this build deliberately
declined**, both explained in `plays.js`'s own header: a mechanical
compliance bonus for a "refined," reused play (the seventeenth
standing rule's lesson — an uncalibrated modifier on a compliance draw
is a guess, not a feature, until it is measured against a real
distribution), and branching contingency trees (the honest, minimal
form of "contingency" this engine already has is `playbook.js#
assignToPlaybook`'s own per-member catch — `runPlay` takes the
identical shape, a full per-assignment compliance report rather than
one pass/fail boolean for the whole play).

Wired into `actions.js` as two new `'leader'`-only verbs, `draw-play`
and `run-play`, the same posture `direct-mission`/`broadcast-message`
already established — no dedicated REST route of their own, reachable
only through the real player dispatcher. 11 tests in `test/
plays.test.js`; the real capacity gate is mutation-verified — caught.
One test-fixture bug found and fixed during development, not a code
bug: `influenceRatingOf`'s three components (occupation/organization/
social) each cap below 100 on their own, so a fixture maximizing only
two of the three never reaches the real ceiling — fixed by also
granting the test leader this engine's one real tier-7 occupation
(`polymath`), not by changing the formula.

**A hundred-and-seventieth, task #216, from the master spec's §9:**
"Encounters may support interaction with wounded, incapacitated,
surrendering or captured NPCs... Disposition includes: Recruit...
Exile/relocation... Prisoner/custody... Release." `contest.js`'s own
real `loserOutcomes` (task #137 — `defeated`/`fled`/`submitted`) had
exactly two real, live consumers before this round, and both of them
only ever turned the string into flavour text (`engine.js`'s
`resolveContest` wrapper, `leagues.js`'s own match memories) — nobody
could actually DO anything with a real submission. `server/
disposition.js` is the real missing half.

**`CAPTURABLE_LOSER_OUTCOMES` is `['defeated', 'submitted']`, never
`'fled'`** — read directly off contest.js's own real vocabulary rather
than inventing a fourth outcome: someone who got away is not standing
in front of the winner to be disposed of.

**`npc.status = 'captive'` is a third real value alongside the two
this engine already has (`'active'`, `'imprisoned'`), checked directly
before adding it.** Every one of this engine's own roughly fifty
`status === 'active'` gates (hiring, routine, recruitment eligibility)
already excludes anyone not `'active'`, so a captive reads as correctly
unavailable for ordinary life with zero changes to any of them; the
roughly eighteen `status === 'imprisoned'`-specific reads (legal-system
checks, by their own name) correctly do NOT fire for an informal
capture — a captor is not a court, and conflating the two would have
misreported every informal capture as a real conviction. The same two
real consequences `justice.imprison` already applies for the identical
stated reason ("a status field nothing reads is the eleventh standing
rule wearing a prison uniform") are applied on capture here too —
`economy.endEmployment`, clearing `scheduleEvents` — rather than
leaving the new status as decoration.

**Each of the four real dispositions reuses an existing real mechanism,
none invented:** `recruit` is `leadership.complianceDraw` directly —
the identical loyalty-gated draw `assignRole`/`directMission`/
`plays.js#runPlay` already use, defaulting to a real coin flip (50) for
a first-ever contact rather than a guaranteed yes or an invented zero.
A refusal leaves the capture record UNRESOLVED rather than forcing an
outcome. `exile` is `migration.relocate` with `migrationType:
'forced'`, a real, already-enumerated type (`migration.MIGRATION_
TYPES`), to a real destination community validated against
`worldState.communities` — the captor chooses where; nothing here
invents a "far away" algorithm. `custody` is the honest minimal case:
the capture record resolves and the captive simply stays `'captive'`
— no facility/parole system invented for an informal holder. `release`
sets `'active'` again and writes a real memory on both sides; nothing
moves `relationships.trust`/`loyalty` by an invented, uncalibrated
number (the seventeenth standing rule's own lesson).

Wired into `actions.js` as `capture-entity` and `dispose-of-capture`,
both `['citizen', 'leader']` — capturing and disposing of someone is
not a leadership-exclusive act the way directing a subordinate is.
`engine.js#disposeOfCapture` checks the capture actually belongs to
the calling actor before delegating, the same "a player acts as
themselves" discipline the takeover verbs already hold. 12 tests in
`test/disposition.test.js`; both the capturable-outcome gate and the
already-resolved guard are mutation-verified — each caught.

**A hundred-and-seventy-first, task #206's fear half, by direct
instruction:** "the fear you can install in other people also matters
what people follow." The other half of task #206 ("rumors and gossip
and word of mouth also power aura") is split off to task #235, needing
a real measurement pass first — see that task's own description.

**The first version of this was caught before it shipped, not after,
and the catch is worth keeping for its own sake.** `leadership
.complianceDraw` is the one real function every loyalty-gated draw in
this engine already shares (`assignRole`, `directMission`, `plays.js#
runPlay`, now `disposition.js#disposeOf`'s recruit path). The obvious
build takes the MAX of a loyalty-chance and a fear-chance — the same
"best one carries it" shape `influenceRatingOf` already uses across
multiple led organizations. Checked directly before writing it:
`reputation['Fear Factor']` defaults to 50 — the trait scale's own
real centre — for every leader in every existing fixture across this
engine's own test suite, none of which ever traits it. `max(loyalty
Chance, 0.5)` would have silently turned "zero loyalty never
complies" into "zero loyalty complies half the time" for every one of
those tests — the seventeenth standing rule's own lesson, caught here
by reading what an UNTRAITED leader's real number actually is before
wiring it in, not after a test failed.

The real fix: fear only ever ADDS, and only above the real centre —
`Math.max(0, (fearFactor - 50) / 100) * intimidation
.INTIMIDATION_FEAR_WEIGHT` (reusing that file's own real 0.5 weight
rather than inventing a second number for the identical question that
file already answers for intimidation checks). Zero for anyone at or
below average, so every existing fixture — every one of which leaves
Fear Factor at its real default — is byte-identical to before this
existed; a maximally feared leader (Fear Factor 100) adds at most
0.25, never enough on its own to force compliance from someone with
zero loyalty and zero fear of them. 2 new tests in `test/
leadership.test.js`; the full suite of `complianceDraw`'s own
consumers (`playbook.test.js`, `plays.test.js`, `disposition.test.js`,
`espionage.test.js`) re-run unchanged, confirming the zero-regression
claim rather than assuming it. Both the centring floor and the weight
constant are mutation-verified — each caught.

**A hundred-and-seventy-second, task #173, by direct instruction:**
"you need to look at the youth's age range and how many they account
for and how many adults account for in that area." `statistics.js`
already had `minor_share` (under 18) and `elder_share` (65+) real and
computed — what it did not have is the one age band every youth
mechanic this engine already runs on (idle-youth mischief, chaos
recruitment, youth programs, youth cliques): `crime.
IDLE_YOUTH_AGE_RANGE` (14-29). `youth_share`/`adult_share` reuse that
real range and `minor_share`'s own real 18+ cutoff respectively,
rather than inventing a third, disagreeing "youth" definition.

**The two bands deliberately overlap, and that is stated rather than
smoothed into a false partition.** Ages 18-29 count toward both
`youth_share` and `adult_share` — they answer two different real
questions (recruitment-age vulnerability; legal-majority adulthood),
not two halves of one pie chart. 2 new tests in `test/
statistics.test.js`, including one built specifically to exercise the
overlap (a 25-year-old counted in both). Both real cutoffs are
mutation-verified — each caught. One development mistake worth naming
rather than hiding: the first attempt at re-adding this code after a
mutation-test restore cycle landed TWICE in the catalogue, caught
immediately by `test/statistics.test.js`'s own pre-existing "no key
appears twice" test (129 real unique keys against 131 reported) —
exactly the kind of guard this project's own discipline says to keep
for precisely this reason.

**Mutation-checked the early danger-score `continue` and found it
non-load-bearing — the FOURTH time this exact pattern has turned up**
(`recruitment.js`, `youthPrograms.js`, `leagues.js` each document it
once already): `danger.get(...)` returns `0`, never `undefined`, for
a real community with population and genuinely no recent incidents,
and `MISSION_TRIGGER_CHANCE * 0` already yields `0`, which a uniform
draw is always `>= `. Kept anyway, for the same honest-early-exit
reason every sibling module keeps it.

Wired into `tick.js`'s same cross-cutting slot as `leagues.
runLeagues`, immediately after it. 8 tests in `test/
intensityMissions.test.js`; the real open-mission stacking guard
(reusing `missionTriggers.hasOpenMissionAt` rather than a second copy)
is mutation-verified — caught.

**A hundred-and-seventy-third, closing task #199 — walkie-talkies, and
the point of the task was in its own last word: "infrastructure-
independent."** `media.js`'s existing `DIRECTED_CHANNELS` (telephone,
letter) answer "can this WORLD do this" — gated on `technology.
ERA_NAMES` alone, with no wire, exchange or handset anywhere in the
world once the era is reached (task #134's own still-open gap,
deliberately not touched here). A walkie-talkie is the opposite shape
by the task's own framing: it needs no era and no infrastructure,
only two people who each physically hold one. That makes it an ITEM
question, not a third table entry — the same equipped-possession gate
`weapons.isFunctioningFirearm` already uses for "is this person
actually armed," reused rather than a second mechanism invented
beside it.

§26 has no communication/electronics category. `tools` is the
closest real one — the same category `Hammer`/`Saw` already hold in
`items.js` — and the one `discovery.js` pool already draws from
`electronics-store`, `hardware-store`, `sporting-goods-store`,
`military-base` and `gun-store`, so this needed no change to
`discovery.js` at all: a `walkie_talkie` turns up in exactly the
real-world places a two-way radio would, the moment it is registered.
Remnant-only, the same reasoning `weapons.FIREARMS` already gives
firearms: nobody alive in this setting's Tier 1-2 salvage economy is
assembling a two-way radio from scrap.

`server/media.js#registerWalkieTalkie` registers the item through
`worldState.barterItems`, the same idempotent-by-name extension point
`weapons.registerItems` already uses, wired into `worldgen.js` and
`restore.js` at the identical call sites `weapons.registerItems`
already sits at. `carriesWalkieTalkie` reads `inventory.equippedItems`
— held but not equipped is not carried, the same gate
`weapons.equippedFirearm` already applies to a gun.

**The one real decision: `sendMessage` checks possession FIRST, before
`bestDirectedChannel`'s own era ladder, and `bestDirectedChannel`
itself is untouched.** It already has a passing test asserting its
exact era-only behaviour with no entity arguments
(`test/media.test.js`'s "climbs the same era ladder"), so bending it
to take entity ids would either break that test or silently add a
branch its own assertions never exercise. Instead `sendMessage` asks
`carriesWalkieTalkie` of both the sender and the recipient first; only
when that is false does it fall through to the existing era-gated
path, unchanged. `WALKIE_TALKIE_CHANNEL` reuses `CHANNELS.radio`'s own
distortion figure — the same electric, one-author-per-transmission
class `DIRECTED_CHANNELS.telephone` already borrows it for — and
`era: null`, the same "needs nothing" floor `word_of_mouth` already
rests on, rather than inventing a second distortion number for a
channel of the same real class.

**Centred on the default, the twelfth standing rule's own discipline**:
a world with nobody carrying the item is bit-for-bit what it was
before this round — `carriesWalkieTalkie` reads `worldState.inventory`,
which starts empty, so every existing `sendMessage` test (33 of them)
passed unchanged, and a new test asserts the specific case this
mechanism must NOT touch: a `stone_tools` world with no walkie-talkies
still refuses exactly as before. 5 new tests in `test/media.test.js`
(38 total): registration is idempotent; possession requires EQUIPPED,
not merely held; a real pair reaches each other in a `stone_tools`
world where `bestDirectedChannel` itself returns `null` (the
"infrastructure-independent" claim, proved rather than asserted); the
no-radios case is unchanged; and one side alone carrying one is not
enough. Mutation-verified: stubbed the new possession check to `false`
and confirmed exactly the era-bypass test failed, nothing else —
confirming it is this check, and only this check, that the new
behaviour depends on.

**A hundred-and-seventy-fourth, closing task #138 — a real
build-barricade player verb for `territory.js`'s own 'fortified'
status, which until now only ever emerged from
`resolveTerritoryControl`'s tick-driven trait math with no action a
player could take toward it.** `block.status` is COMPUTED, every
time `resolveTerritoryControl` runs, from the controlling faction's
live `organization`/`territory` and `power` traits — so a verb that
set `block.status = 'fortified'` directly would be overwritten the
next tick and would, until then, be the nineteenth standing rule's
"two disagreeing answers to the same question." `territory
.buildBarricade` instead moves the real INPUT — one
`entityTraits.applyKeyModifier` call on the faction's own live
`'territory'` trait, the identical write-back every Key resolver
already uses (standing rule 1) — then calls `resolveTerritoryControl`
itself on the same block, so the status returned is the real
formula's own answer, never a shortcut around it.

**The bump reuses `control.SHARED_UNDERTAKING` (2), not an invented
number.** One person's labor fortifying one block is the same
real-world-sized event `control.js` already prices a single meeting's
trust nudge at; giving it a second, different number would assert a
difference nobody measured, the same reasoning this file's own
nineteenth rule already gives reusing that constant elsewhere. It is
deliberately small against the 40-point gap between
`CONTESTED_THRESHOLD` and `FORTIFIED_THRESHOLD` — a real nudge, not a
guaranteed, instant fortification.

Ownership is the same real check every other faction-gated action in
this engine already uses: `membership.findMembership` refuses a
citizen building a barricade for a faction they do not belong to,
rather than silently crediting whichever faction holds the block.
`'build-barricade'` is a new `actions.js` verb (`citizen`+`leader`,
the same civic-participation posture `attempt-takeover` already has),
routed through `engine.js#buildBarricade` the same bound-wrapper shape
every other territory function there already uses.

5 new tests in `test/build-barricade.test.js`: the reused-constant
assertion itself; the missing-block refusal; the non-member refusal;
the real trait raise (built on the eighth standing rule's own lesson —
a hand-built fixture row missing a modifier column silently becomes
`NaN` the moment `applyKeyModifier` sums it, which read as "always
`controlled`" until the fixture was given the real generator's full
row shape); and a comfortably-above/comfortably-below pair proving the
returned status is the real resolver's own answer, not a direct
write. Mutation-verified: removing the ownership check is caught by
the non-member test; restored byte-identical.

**A hundred-and-seventy-fifth, closing task #133 — the hunting
mission wrapper — and it needed a real gap closed first, the same
trap `missionVariety.js`'s own header already names for the business/
drug/extortion missions it deferred.** The task's own framing said
"real hunter occupation + raw_meat production already exist," and
both do (`occupations.OCCUPATIONS.hunter`, `produce.PRIMARY_PRODUCE
.raw_meat`) — but checked directly before writing anything, `grep -rn
"harvest" server/actions.js server/engine.js` returned nothing.
`produce.harvest`/`.canHarvest` had no real player-facing verb at
all, the eleventh standing rule's trap one layer up: a mission that
pointed at them would be pointing at a generator nothing routes to.

**So this closed two things, not one.** `engine.js#harvest`/
`#canHarvest` are new, thin bound wrappers (the identical shape
`makeThing`/`canMakeThing` immediately above them already use), and
`'harvest'` is a new `actions.js` verb (citizen+leader, the same
check-flag shape `make-thing` already has) — a real, general verb for
ANY `PRIMARY_PRODUCE` item, not hunting-specific, closing the same
class of gap `manufacture-ammunition`/`find-contact` closed for their
own systems. `missionVariety.js#offerHuntMission` is the actual
mission wrapper, the fifth function in that file and built to its
exact existing standard: requires the citizen to be REALLY employed
as a `hunter` with the real Combat skill and Tier 2
`occupations.tierReachable` (`produce.canHarvest`'s own gate, read
rather than duplicated) before a hunting mission is ever offered —
a mission to go hunting for someone not genuinely qualified for the
work would be a mission about nothing, same as every other
`offer*Mission` in that file already refuses.

2 new tests in `test/missionVariety.test.js` (opens for a real
qualified hunter; refuses a citizen who is not really employed as
one), reusing `test/produce.test.js`'s own standing-rule-9 fixture
discipline for setting a live skill trait rather than the generation-
time birth sheet. Mutation-verified: bypassing the employment gate is
caught by the refusal test; restored byte-identical.

**A hundred-and-seventy-sixth, closing task #119 — the limited-fuel
travel mission, and the sixth real mission wrapper in
`missionVariety.js`, this time with no gap to close first.** The real
`begin-journey` verb (`travel.beginJourney`) already fully supports a
vehicle and real fuel — a vehicle journey consumes one real unit of
`vehicles.FUEL_ITEM_NAME` from the leader every real travelling day,
and genuinely running out stalls the trip rather than harming anybody
(`travel.js#advanceJourneys`'s own header). So this file's only real
job was naming a real opportunity where that constraint actually
bites, never a second fuel mechanic beside it.

**`offerTravelMission`'s `totalDays` is recomputed with the identical
formula `beginJourney` itself uses** (distance ÷ speed, `Math.ceil`,
floor of 1) rather than disagreeing with it — the same look-before-
you-spend relationship `assessTakeover`/`attemptTakeover` and
`make-thing`'s own check flag already hold to their committing twin,
because `beginJourney` cannot be called just to preview a trip
without actually starting one. It scans every real OTHER city the
citizen's own held vehicle could reach and offers the one with the
GREATEST real fuel shortfall — the identical "pick the worst real
case" shape `offerBarterMission` already uses for the scarcest
resource — and returns null when the citizen's own real fuel is
genuinely enough for every one of them.

3 new tests in `test/missionVariety.test.js`. The first version of
the "picks the worst, not just the first qualifying" test could not
actually tell the two apart — only one candidate city ever had a real
positive shortfall, so "first" and "worst" picked the same answer by
accident. Fixed by adding a second, intermediate-distance city with
a real but smaller shortfall, pushed before the real worst one in
the fixture array. Mutation-verified against the corrected test:
reducing the comparison to "first qualifying" is now caught; restored
byte-identical.

**A hundred-and-seventy-seventh, closing task #125 — the nomadic/
travel mission wrapper, and the seventh `missionVariety.js`
function.** `nomadic.js`'s own header is explicit that this engine
has exactly two real nomadic mechanisms, a real active journey
(`travel.js`) or a real active camp (`camps.js`), and nothing else.
`offerNomadicMission` composes both directly: it reads whether a
citizen's own family/organization head is CURRENTLY at a real camp
(`nomadic.nomadicStatusOf`'s `reason: 'camp'`) and, only then, offers
a mission to break camp and travel to the real nearest other city —
the other of the two mechanisms, exactly what `begin-journey` already
does.

**Deliberately scoped to the camp case, not the journey case, and
said so before writing the branch.** A head already on a real
journey cannot start a second one (`travel.beginJourney`'s own
"already on a real journey" refusal), so there is no real resolution
verb a journey-in-progress mission could point at — the eleventh
standing rule's trap, avoided rather than discovered. Picks the real
NEAREST other city, not the worst-case `offerTravelMission` picks —
getting a nomadic group back to settled life as soon as honestly
possible is a different real question from a fuel shortfall biting,
even though both scan `worldState.cities` with the same real
`geo.distanceMetres`.

4 new tests. One of them could not actually verify what it claimed:
asserting null for a head on a real journey passed even with the
explicit `reason !== 'camp'` check removed, because a journey status
carries no `campId` at all and `camps.campOf` already returns null
for that — the eighth standing rule's cousin, a passing assertion
that is not testing what its own name says. Relabelled honestly
rather than left looking like a guarded design decision it is not;
the real "picks nearest, not first" comparison was mutation-verified
instead, and caught. A second, separate bug would have shipped too:
the first version of the positive test reused an earlier test's exact
origin coordinates (`worldState.cities` accumulates across every test
in this file with no reset between them), so an unrelated, zero-
distance city from a prior test silently won "nearest" — fixed with
genuinely distinct coordinates.

**A hundred-and-seventy-eighth, closing task #97 — saved/bookmarked
locations, and the first new table since §26 inventory.** A saved
location is nothing but the one real pair `assess-takeover` already
requires, `{scale, locationId}`, kept against an entity on a new
`saved_locations` table (`server/schema-extensions.sql`, allowlisted
in `test/migrate.test.js` on the same bar `inventory` cleared — three
existing tables considered and rejected, same reasons that file's own
header gives at length).

**No `requirements_card` column, and that is standing rule 3 rather
than an oversight.** `control.assess` is the real, already-built
"takeover-key requirements card" generator this task names, already
player-facing through `assess-takeover`. Storing the card on the
bookmark would be exactly the frozen-field failure the ninth standing
rule already named once (`flows.js` reading birth-value traits
forever): the world a bookmark points at keeps moving after it is
saved — a resident is born, a member is recruited, materiel changes
hands — so `engine.js#savedLocationsOf` recomputes it fresh with
`control.assess` on every single read, never caching it anywhere.
Mutation-verified directly: added a real family member between two
calls to `savedLocationsOf` on the identical bookmark and confirmed
the second call's `roster.members` moved — a stored card would not
have seen it.

**A read must not share a write's precondition.** `assessTakeover`/
`attemptTakeover` both call `tribeIdFor`, which THROWS when an entity
belongs to no family — correct for those two, because a takeover
without a tribe is not a coherent request. `savedLocationsOf` is a
LIST, not a takeover attempt, and throwing there would mean a citizen
with no family could never even see their own bookmarks. Split
`tribeIdFor`'s one-line lookup into a non-throwing `familyIdOf` that
`savedLocationsOf` calls instead — `control.assess` itself already
returns `null` for a `tribeId` nobody holds (it looks the id up in
`worldState.families` and finds nothing at line ~860), so `null` was
already the honest, already-handled answer; the entity's OWN function
just had to stop manufacturing an error where the callee already had a
real one. Mutation-verified: reverting `savedLocationsOf` to call
`tribeIdFor` made the "no family" test throw instead of returning a
`requirementsCard: null` bookmark, exactly as expected.

**Never a bookmark "about nothing," the same discipline
`missionVariety.js`'s `offer*Mission` family already holds.**
`saveLocation` refuses a `{scale, locationId}` pair that does not
resolve to a real target, checked with `control.compositionFor` — the
one real scale-and-location existence check `control.assess` already
performs internally before it ever looks at a tribe, reused rather
than re-implemented. Idempotent on top of that: bookmarking the
identical pair twice returns the existing row rather than a second
one, the same idempotence `media.registerWalkieTalkie` already holds.

Two new write verbs (`save-location`, `unsave-location`,
`server/actions.js`) and one new read route
(`GET /api/players/:id/saved-locations`, `server.js`, same shape as
`study-sources`/`survival-status`/`tutorial-progress`) — the card is
never in a request body; it is computed on the way out, never on the
way in. 13 new tests, four real mutations confirmed to fail exactly
the test that names them: the idempotence check, the real-existence
check, `unsaveLocation`'s ownership check, and `familyIdOf`'s
null-safety.

**And the twenty-second standing rule's own guard caught this round's
own real defect before it shipped.** `test/inventory.test.js`'s
stated file/route counts (`VACANCY_INVENTORY.md`'s "All 166 files
present on disk" and "128 routes") were not updated for the new
`savedLocations.js` file and the new `saved-locations` route — the
full suite failed on exactly those two assertions, re-derived rather
than trusted, the same way that file's own header says a typed-once
number always eventually will. Fixed to 167/129 before this entry was
written, not after.

**A hundred-and-seventy-ninth, closing task #124 — org expansion, the
eighth `missionVariety.js` function, and a real structural fact about
`control.assess` found while mutation-verifying rather than assumed.**
`control.js`'s own organization-scale comment already states
"organizations have no city of their own in the schema," so
`offerExpansionMission` reads an organization's HOME city the only
way the schema actually records one — the real properties it operates
(`properties.operating_organization_id`) — and scans every real OTHER
city for a real, already-tested `control.viableTargetsFor` candidate
(`control.test.js`'s own scan, reused rather than reimplemented,
scoped to `scale === 'property'`).

**The first version claimed to pick the single BEST target across
every non-home city, by `finalSuccessProbability` — and that claim
was false, caught by a mutation that flipped `>` to `<` and watched
nothing break.** Proven rather than patched over: within one call,
`tribeId` and `tick` are fixed, and `control.assess`'s own `margin`
term (`min(1, roster.fielded / composition.total)`) is provably
exactly 1 on EVERY candidate `compositionRequirementMet` ever accepts
— summing a met role's own count across every required role already
puts `fielded` at or above `total`, and folding in unrequired roles
only pushes `fielded` higher. So `finalSuccessProbability` is
identical on every real viable candidate a single call can ever
compare, for the one tribe making the call — there is no real
"better" to rank among them. Rewritten to the honest claim instead:
scan every real non-home city in order, return the FIRST real viable
target found, stop. The eleventh standing rule's shape one level down
inside a loop rather than around a whole function.

**Two more mutations exposed non-discriminating tests the same way
tasks #119 and #125 already had — both fixed by making the fixture
WORSE, not the assertion softer.** The "no real organization" test's world
had zero properties at all, so `homeProperties.length === 0` already
returned null regardless of whether the organization check ran;
removing that check passed every test anyway. Fixed by giving the
world a real unoperated property (`operating_organization_id: null`)
that could have coincidentally matched a null `organizationId` in the
filter, plus a real viable target in a second city reached by a real
OTHER organization — so the mutation now genuinely has something to
wrongly succeed at, and it does, until the check is restored. The
`tribeId == null` early return stayed honestly UN-guarded instead:
`control.assess` already returns null for a tribeId no real family
matches, so every candidate is excluded on its own either way — kept
for the same documenting reason `tribeIdFor`'s own thrown version is
kept one layer up, with the test's own comment saying so rather than
implying a guard that is not there.

Three real preconditions ARE genuinely mutation-guarded: the home-city
exclusion (4 tests catch its removal at once), the first-found
scan order (a dedicated two-simultaneously-viable-city test), and the
"no real property anywhere to expand FROM" refusal. 7 new tests in
`test/missionVariety.test.js`. No new verb or route — every one of
this file's other seven `offer*Mission` functions is a pure,
unwired-to-the-API library function too, the resolution path being
the real, already-exposed `attempt-takeover`.

**A hundred-and-eightieth, closing task #136 — a real per-incident
force-level rating for violent acts — and, by direct instruction in
the same round, its own live counterpart: a real pressure bar for
choke/knee-on-neck/arm-hold holds.**

`crime.js#recordEscalation` always received a real, per-incident,
trait-derived `responseLevel` (`keys.resolveAggression`'s own
formula) and threw it away: `severity: Math.max(severityFloor,
responseLevel)` almost always keeps the FLOOR, because `SEVERITY
.violent`/`.domestic` (70/65) sit well above `responseLevel`'s own
real range — so every violent incident read as a flat 70, every
domestic one a flat 65, and "choke, knee, punch" (this task's own
examples) had nowhere to attach to.

**Measured the right population, not the one already on file.**
`keys.js`'s own seventeenth standing rule already measured
`responseLevel` once, over the ELIGIBLE-PAIR population at a single
snapshot (p50 5, p95 28, max 36) — the wrong population for THIS
purpose, because that is every pair a flashpoint could draw against,
not the incidents that actually fired. Conflict climbs every tick
until a flashpoint hits, so by the time one does, `responseLevel` is
usually well past the floor it needed to clear. A real 400-tick,
one-seed world, instrumented at `crime.recordEscalation` itself,
recorded every FIRED escalation's real `responseLevel` directly: 9
incidents, 57, 58, 67, 67, 69, 69, 71, 76, 81 — min 57, p50 69, max
81, nothing anywhere near the eligible-pair snapshot's own numbers,
because it is a different population by construction. `FORCE_LEVELS`
bands that real sample at clean decade boundaries (60/70/80) — `push`
below the cluster, `punch`/`knee` spanning the dense middle, `choke`
above it — small sample (n=9, one seed), flagged for recalibration
against a larger one the same way the seventeenth rule's own four
attempts were.

**The four names are a real, citable ordering, not interchangeable
synonyms for "hit somebody."** The National Institute of Justice's
own use-of-force continuum splits unarmed technique into "soft"
control holds and "hard" strikes, and treats neck restraints as the
most dangerous unarmed technique a department can authorize — `push`
is the soft/control end, `punch`/`knee` are hard strikes ascending,
`choke` is the neck-restraint end.

**`force_level` is null for an armed incident, on purpose.**
`weapons.isFunctioningFirearm` already takes precedence in
`recordEscalation`'s own category choice; a shooting is not a push, a
punch, a knee or a choke, so the new field is gated on `!functioning`
the same way `category` already is. `schema-extensions.sql` adds
`crime_incidents.force_level TEXT`, following the exact `investigated
_tick`/`cleared` ALTER-TABLE precedent on the same table;
`migrate.js`'s own INSERT carries it; no restore.js change was needed
because a TEXT column passes through `SELECT *` unchanged — the
tenth standing rule's BIGINT/NUMERIC trap does not apply to it.

**The live counterpart, by direct instruction: "add a pressure bar...
for pass out or submission... knee on the neck or arm hold."**
`contest.js#resolveHold` is the same shape `resolveContest` already
is — a whole round-by-round trace computed in ONE seeded call, never
a value that lives only in server memory while a request is in
flight, so `rounds` is both the live bar a caller renders and a
record `verifyHold` can re-derive and check later, the identical
reproducibility `verifyContest`'s own header already argues for
(recorded seed and chances, never a re-read of a world that moved
on).

**Two real endings, not one mechanic pretending three holds are the
same physiological event.** A choke and a knee across the neck both
restrict the airway/blood supply and can genuinely produce a real
pass-out; an arm hold is a joint lock, and a joint lock does not black
anyone out — it makes the pain unbearable first.
`HOLD_TECHNIQUES[name].passesOut` carries that distinction, and it is
genuinely mutation-guarded: a fixture built from `strongHolder()` vs.
`weakVictim()` (low Strength AND low Pain Tolerance) does NOT
discriminate it, because Pain Tolerance governs BOTH arm_hold's own
resistance and how readily that same victim submits — a victim weak
enough to build pressure fast is also weak enough to tap out long
before the ceiling, so removing the `passesOut &&` guard left that
fixture's test passing regardless. The real guard is
`ceilingReachingArmHoldVictim()` — low Strength/Pain Tolerance (fast
pressure, arm_hold's own two resistance traits) with Composure Under
Fire kept separately HIGH, so pressure keeps climbing past the submit
check for real rounds before a submission actually lands. Confirmed:
removing the guard made this specific test fail; the weaker fixture's
version of the same test did not.

A second mutation (removing the `enduranceChance !== null` submit
check entirely) was caught the same way — the first version of that
pinning test hard-coded one tick/contestId pair found by a one-off
search script, and it broke the moment the file ran inside the full
suite rather than alone, because the shared `engine.WorldState`
singleton had already accumulated NPCs from every earlier test and
the id shift changed the seed. Fixed by searching a real bounded
range of ticks at test time and asserting at least one submits,
rather than trusting one seed's accident — the twenty-fourth standing
rule's own lesson, found a second time in a place that looked like a
simple pin.

`disposition.CAPTURABLE_LOSER_OUTCOMES` gained `'passed_out'` —
reusing the exact capture pathway task #216 already built rather than
inventing a second "what counts as captured" vocabulary; a choked-out
victim is at least as capturable as one merely `'defeated'`.
`engine.applyHold`/`verifyHold` and the `'apply-hold'` player verb
follow `resolveContest`'s/`'enter-contest'`'s own identical wiring
shape. 17 tests in `test/contest-hold.test.js`, 8 in `test/crime-
force-level.test.js`.

**A hundred-and-eighty-first, closing task #130 and the task #118
backlog note it came from** ("business/drug/extortion split out as
their own real-verb gaps"). `extortion.js#runExtortion` was always
an automatic, unattended per-tick sweep — a real player holding real
ground had no way to act on it directly, only to wait on a random
draw.

**The fix shares its real consequence code with the sweep rather than
risking two mechanics quietly disagreeing.** `resolveDemand` is the
one real refuse-or-pay branch (property damage + heat on refusal,
asset transfer on payment, both already real) that `runExtortion`'s
own loop body used to inline; it now calls the same function
`extortion.demandTribute` does. The one real difference is
deliberate: a player who chose to act does not also need to clear
`EXTORTION_RATE`'s own random trigger, which exists only to pace the
unattended sweep.

**`demandTribute` re-enforces every real precondition the sweep's own
loop already checks, never a looser gate for the player path** — not
governed, the faction genuinely holds the target's own community
(`authority.holderOf`), the target is a different real organization
with real positive assets. `engine.js`'s own wrapper adds the fourth
standing Phase-3 rule's real authority check: `organizations
.leader_id !== actorId` — caught and fixed before it shipped that
`leader_id == null` and `actorId == null` would otherwise compare
equal and let an unassigned-leader organization be used by anyone
with no linked entity at all, a real gap a hand-run smoke test
surfaced rather than a formal test (the fix is the explicit `== null`
guard alongside the identity check).

**`offerExtortionMission` is the ninth `missionVariety.js` wrapper,
same shape task #133's hunting verb already took: build the missing
real verb first, then wrap it.** Requires the npc to actually LEAD a
real organization — membership alone is not enough, because
`demandTribute`'s own authority check requires leadership too, and a
mission a player could never resolve would be a mission about
nothing. Mutation-verified: swapping the leadership check for mere
membership (`ownOrganizationIdOf`) made the "real member but not real
leader" test fail, confirmed, then reverted.

18 tests extended in `test/extortion.test.js` (two more mutation
checks: the governed-regime gate and the real-holder gate, both
re-verified against `demandTribute` specifically, not only against
`runExtortion`), 5 new in `test/missionVariety.test.js`. New
`['citizen','leader']` verb: `demand-tribute`.

**A hundred-and-eighty-second, closing task #128 and the same task
#118 backlog note the hundred-and-eighty-first rule just closed one
third of** ("business/drug/extortion split out as their own
real-verb gaps"). `businesses.js#foundBusiness` — a real founder, real
startup capital moved out of their own real savings, their own first
real job at the new organization — already existed as a real,
callable function; what was missing was the player-facing half, the
identical gap `extortion.js` had.

**`engine.js#foundBusiness` is a thin wrapper, not a new mechanism,**
injecting `generateOrganization` the same way `businesses.js#run
BusinessFormation`'s own `tick.js` caller already does — the real
seam that avoids `businesses.js` requiring `engine.js` back, the same
one `missions.js#resolveMission`'s own `payReward`/`orgArchetypes
.found` already use. No new authority check was needed here the way
`demandTribute` needed one: `foundBusiness` acts on the founder's own
account, never someone else's organization, so the fourth standing
Phase-3 rule ("a player acts as themselves") is already satisfied by
the body never naming anyone but the real actor.

**`offerBusinessMission` is the tenth `missionVariety.js` wrapper,
same build-the-verb-then-wrap-it shape task #130's extortion mission
and task #133's hunting mission already took — except here the real
verb (`foundBusiness`) was already built, so this round is wrapping
only.** Reads the IDENTICAL real precondition `businesses.found
Business` itself re-checks — working age (`economy.WORKING_AGE`), not
imprisoned, real savings at or above `economy.goingWage`-derived
startup capital (`businesses.STARTUP_CAPITAL_WAGE_MULTIPLE`) — rather
than inventing a second, looser gate. Mutation-verified three times:
the age gate, the imprisoned gate, and the savings gate each isolate
to exactly one test failure when disabled, confirmed, then restored.

**One age-arithmetic mistake caught before it shipped, not after,
worth naming because it is this project's own age-arithmetic rule
(the twenty-fourth and others) found again in a fixture rather than
in the engine.** The first "under working age" test used
`createdTick: 0` at `tick: 10000` — with a tick as a day, that is
roughly 27.4 years old, not a newborn. Fixed to
`createdTick: w.tick - Math.round(5 * 365)`, a genuine 5-year-old.

New `['citizen','leader']` verb: `found-business`. 5 new tests in
`test/missionVariety.test.js`; `businesses.js` itself needed no new
test, since `foundBusiness` was already covered by `test/businesses
.test.js` before this round. `demandTribute`/`foundBusiness` are both
`ACTION_VERBS`-only, same posture `captureEntity`/`disposeOfCapture`
already hold — no dedicated engine-level wrapper test, confirmed by
hand instead.

**A hundred-and-eighty-third, closing task #129 and the last third of
the task #118 backlog note** ("business/drug/extortion split out as
their own real-verb gaps"). `drugTrade.js`'s own
`produceMarijuana`/`convertCrack`/`importSubstance` already resolved
the actor's own real gang membership directly — no caller-supplied
id, the fourth standing Phase-3 rule already satisfied inside
`drugTrade.js` itself — so `engine.js`'s own wrappers for those three
are pure pass-through, the identical shape `captureEntity`'s own
wrapper already holds.

**The real gap was street-level dealing, which only ever existed as
`runStreetDealing`'s own unattended per-tick sweep.** `resolveSale` is
the shared real consequence code (take the held substance, credit the
real price, record the real `drug`-category crime with no real
victim) `runStreetDealing`'s own loop body used to inline; it now
calls the same function `drugTrade.dealDrugs` does — the identical
shape `extortion.js#resolveDemand` already took for task #130.
`dealDrugs` re-enforces every real precondition the sweep's own loop
already checks (real soldier/associate gang tier, holding a real
substance) and skips only the sweep's own `BASE_DEALING_RISK` gate,
which exists purely to pace the unattended draw — the identical
reasoning `demandTribute` already used against
`extortion.EXTORTION_RATE`.

**`offerDrugMission` is the eleventh `missionVariety.js` wrapper**,
reading the IDENTICAL real precondition `dealDrugs` itself re-checks.
Its own test file reuses the SHARED `engine.WorldState` directly
(the same pattern `offerHuntMission`'s own tests already use) rather
than a hand-built isolated world, because a real gang tier reads live
`faction` traits through `getLiveEntity` — the same real substrate
`engine.generateNPC` already writes.

New `['citizen','leader']` verbs: `produce-marijuana`, `convert-crack`,
`import-substance`, `deal-drugs`. 7 new tests in
`test/drugTrade.test.js` (including a mutation check: `dealDrugs` and
`runStreetDealing`'s own sweep credit the identical real price for the
identical substance and quantity), 4 new in
`test/missionVariety.test.js`.

**One process note, not a defect in the shipped code.** The first
draft of the `dealDrugs`/`runStreetDealing` shared-code mutation check
wrote a mutated copy of `drugTrade.js` to disk, deleted it from
`require.cache`, and restored it in a `finally` block — a pattern this
project's OWN hand-run mutation-verification already uses during
development, but never before baked into a PERMANENT automated test
that mutates a real source file on every suite run. Every other
"mutation check" test already in this codebase
(`test/extortion.test.js`'s own three) is an ordinary behavioural
assertion on the real, shared formula instead — never literal file
mutation at test time. Replaced before this round shipped, with the
same shape those three already use: assert the two real callers
(`dealDrugs`, `drugTrade.resolveSale` directly) compute the identical
real price for the identical inputs.

**A hundred-and-eighty-fourth, and it is a confirmed-pre-existing,
confirmed-non-deterministic hang, broader than it first looked.**
Chasing down an intermittent stall while confirming #128/#129's own
suite run, `test/businesses.test.js`'s own "a generated world
actually founds and can lose businesses over real ticks" test (a full
`worldgen.generateWorld` plus 300 real `engine.advanceTick()` calls)
hung on one run and not the next. `git stash` reproduced it on
committed HEAD (c7193b0) with none of this round's own changes
present — not caused by #128 or #129 — and a diagnostic script
instrumented with synchronous file logging (to rule out stdout-
buffering artefacts from piping through another process) confirmed it
is genuinely non-deterministic rather than seed-dependent: one run
stalled at tick 60, a separate full-suite run in parallel completed
the identical test with no stall at all.

**This is the sixty-third standing rule's own hang, found again, and
broader than its own record of it.** `test/worldgen.test.js`'s hang
(tasks #16, #149) was already on file as never fully root-caused
across multiple rounds — only ever worked around with
`--test-timeout` or file exclusion. A full-suite run with
`node --test --test-timeout=60000` shows the SAME class of hang
affecting **seven files, not one**: `authority.test.js`,
`businesses.test.js`, `construction.test.js`, `migration.test.js`,
`production.test.js`, `utilities.test.js`, `worldgen.test.js` — every
one of them a test that calls `worldgen.generateWorld()` and then runs
many real `advanceTick()` calls in a row. **Deliberately not
root-caused in this round, by the sixty-third rule's own established
precedent, not by oversight**: handled by re-running the full suite
with `--test-timeout=60000` and confirming zero actual test FAILURES
(only cancellations attributable to this known class), which is the
sixty-third rule's own treatment and a valid basis for committing
unrelated work. Left as its own real, separate, future task — the
seven-file scope is the new information worth keeping, not a reason
to widen this round to cover it.

**A hundred-and-eighty-fifth, closing task #143: a coalition takeover
by direct instruction** ("a gang or group or organization joins
another gang or group to complete a mission"), **plus the measurement
half of the same task** ("confirm org-growth difficulty is real").

**The pooling arithmetic was never the gap — `rosterOf`/`materielOf`
already sum one tribe's own people and kit.** The gap was that
`control.assess`/`attempt` only ever read ONE tribe, so a tribe short
a specialist or a crew had no real way to bring in a tribe that has
one. `coalitionAllies`/`poolRoster`/`poolMateriel` close it with three
decisions, none of them an invented number:

- **Who counts as an ally is a REAL, pre-existing relationship, never
  one created by the check.** `worldStore.findRelationship` — not
  `getOrCreateRelationship` — returns nothing for two tribes that have
  never interacted, and nothing is excluded, never defaulted. The
  trust floor (`COALITION_TRUST_THRESHOLD = 50`) is not a cutoff
  chosen for the occasion: it is `getOrCreateRelationship`'s own
  neutral starting trust, the same number a brand-new stranger
  relationship holds. Both organizations and families draw their ids
  from the same `nextId()` counter as every NPC (confirmed directly in
  `engine.js#generateOrganization`/`generateFamily`), so a
  family-to-family `relationships` row is the identical real
  substrate `heat.js` already uses for a person-to-organization one —
  no new table, no new column.
- **Whose cohesion decides the odds is the INITIATOR's own, unchanged.**
  `familyTraits.cohesionOf` reads one tribe's own unity/conflict; there
  is no real number for how well two tribes that have never had to act
  as one would cohere, and averaging their two scores would be exactly
  that invention. Mutation-verified: the same real ally relationship,
  pooled against an ally family whose OWN `conflict` is set to 90 (an
  ally at war with itself) produces an IDENTICAL `tribeCohesionScore`
  and `finalSuccessProbability` to the same ally at `conflict: 0` —
  the ally's own cohesion never enters the number.
- **Who keeps the prize is the initiator, unchanged.** `attempt`'s own
  `seize` call already took only `tribeId`, never an ally's id — a
  coalition changes who can bring the force, not who keeps what the
  force wins, and this needed no new write-back at all.

Pooled participants (both tribes' real fielded members) share in the
memory and trust write-backs exactly as the initiator's own always
did — a coalition takeover is a shared undertaking for everyone who
showed up, not only the tribe that called it in.

`engine.js#assessTakeover`/`attemptTakeover` and `actions.js`'s
`assess-takeover`/`attempt-takeover` verbs both gained an optional
`allyTribeIds` — the one real exception to "the tribe is not a
parameter" the latter verb's own header already states, because an
ally is somebody else's tribe by definition. Naming a tribe with no
real, sufficiently-trusted relationship is never refused — it is
simply not an ally, the same "a real, eligible subset, never the raw
request" shape `control.assess` already returns for everything else
it resolves. 9 new tests in `test/control.test.js`.

**The second half measured a real generated world rather than arguing
from the mechanism's own description.** `node /scratch/measure-org-
growth.mjs` against an 18-family, one-city world (seed
`org-growth-measure`): only **10 of 18 families (55.6%) have even ONE
real viable target right now**, mean viable-target coverage across
every family is **35.8% of all real targets in the world**, and the
family with the FEWEST viable targets has **zero** — blocked by a
real, named, identified specialist shortfall (`diplomat`). Growth is
not decorative: close to half the population of tribes in a freshly
generated world cannot yet take anything, and the one with nothing has
a concrete, nameable reason why. This is the eleventh standing rule's
own discipline — measure a built world rather than trust what a
mechanism's own description claims — applied to a question this round
needed answered rather than a gap this round needed closing. The
script itself is a one-off diagnostic, the same uncommitted shape this
round's own hang investigation used, not a permanent addition to
`scripts/`: a point-in-time measurement of one seed, not a reusable
tool.

**A hundred-and-eighty-sixth, closing task #232 — and the correction
that happened before it shipped, not after.** The first draft of this
entry claimed SOC major group 21 (Community and Social Service) had no
occupation mapped at all — the same "empty major group" shape the
`programmer`/`lawyer`/`custodian`/`stylist`/`salesperson`/`clerk` round
closed six of. Checked directly before writing the comment into the
file: `labourPacks.SOC_GROUP_BY_OCCUPATION.preacher` is already `'21'`
— real clergy (SOC 21-2011) already sit in that group, and
`clergyTitleFor` naming religious titles elsewhere in the same file is
a different thing from an `OCCUPATIONS` entry with its own tier/skill/
employer. The claim was caught and rewritten before commit, the same
"citation is not presence" lesson this file opened with, aimed at my
own fresh comment rather than an old one this time.

`caseworker` (real SOC 21-1021 "Child, Family, and School Social
Workers" — O*NET's own alternate-title list for this exact code
already includes "Caseworker" and "Case Manager," so "social worker"
and "caseworker" are the identical real occupation rather than two
invented ones) and `probationOfficer` (real SOC 21-1092 "Probation
Officers and Correctional Treatment Specialists") sit ALONGSIDE
`preacher` in group 21 — the identical relationship `guard`/`warden`/
`nurse` already hold in theirs, not a first-time closure. Both are
tiered with `teacher` (bachelor's-degree entry bar) and skilled
`Communication`, deliberately NOT `Combat`: BLS classifies probation
work under Community and Social Service rather than Protective
Service, because the real job is interviewing, case management and
report-writing against a caseload, not enforcement duty.
`caseworker`'s own employer list includes `school` because the SOC
title names school social work directly; `probationOfficer`'s is
`government` only, with no private-operator minority case the way
`guard`'s own header names for corrections.

Added to BOTH copies of `SOC_GROUP_BY_OCCUPATION` — `labourPacks.js`
and `world-layer/imports/blsImport.js` — keeping the standing
cross-check (`test/labour-packs.test.js`'s own identity assertion)
honest rather than silently drifting the two apart. 5 new tests in
`test/occupations.test.js`.

**A hundred-and-eighty-seventh, closing task #231 — foster care homes
and a Job Corps center, as two more real, singleton landmark
categories.** `foster-care-home` (`residential`, staffed by task
#232's own real `caseworker`) and `job-corps-center` (`government`,
staffed by `teacher`) sit in `landmarks.KEY_BUILDING_TYPES` the same
way `apartment-complex`/`zoo-aquarium`/`masonic-building` already do
— rare, real, singleton categories drawn from the full hero pool like
any other, never a guaranteed one-per-city the way `school`/`church`
are. Neither appears in either founding discovery document, so
`discovery.js`'s own pool entry for both is `null`, the same honest
gap `prison`/`zoo-aquarium`/`apartment-complex` already hold rather
than an invented loot table.

**Measured before writing it: every OTHER hero category already had
a `CREW_BY_CATEGORY` entry, and these two were the only exceptions.**
`landmarks.crewNameFor` safely returns `null` for a category with no
entry and `control.maintenanceFor` already falls back cleanly to the
generic role composition for exactly this case — so nothing would
have broken by leaving these two out. They were added anyway,
`foster-care` (`caseworker` x1) and `job-corps` (`teacher` x2,
`manager` x1), because 100% of the thirty-nine other hero categories
already had one and leaving a real, now-measured gap looks like an
oversight rather than a choice.

**The cross-repository cost of adding to `KEY_BUILDING_CATEGORIES`,
paid in full rather than partially**: `world-layer/exportRegion.js`'s
own duplicate `KEY_CATEGORIES` list (kept identical by
`test/landmark-packs.test.js`'s "exact match" assertion, which IS
part of this project's own `node --test test/` run) needed the same
two entries. `world-layer/test/exportRegion.test.js`'s own hardcoded
category COUNT was ALREADY stale before this round (confirmed by its
own header comment, which says so) because that test file is not part
of this run and nothing catches its drift — corrected to the real
current count (41) rather than left wrong a second time, though the
real guard remains the cross-repository assertion, not that count.
3 new tests in `test/landmarks.test.js`, plus two pre-existing literal
counts in `test/landmarks.test.js` and `test/discovery.test.js`
updated (39→41 hero categories, 58→60 total categories).

**A hundred-and-eighty-eighth, closing task #122 — `shared_history`
by real interaction and real risk, not self only.** `births.js`'s own
header already recorded the finding and the honest reason it was not
fixed at the time: `shared_history` was written ONLY on
SELF-relationships — `keys.js`'s Resilience, Adaptability and
ScarcityResponse, each required by standing rule 1 to write back a
relationship even though there is no second party, so they nudge a
relationship with oneself. Between two DIFFERENT people it was 0
forever, confirmed directly (`grep -n "shared_history" server/*.js`)
rather than assumed from that old note.

**Two real, pre-existing "did something together" sites, not an
invented third mechanism.** `meetings.js`'s own attendee-pair loop and
`control.js#attempt`'s own takeover-participant loop both already
nudge `trust` for two different real people who did a real thing
together — the identical real substrate this task needed, not a new
one. Each now also writes `shared_history`:

- **`meetings.js`** is the real, ORDINARY half — `+1` per real
  meeting two people both attended, written only when the purpose's
  own `trustDelta` is nonzero (the loop's existing `continue` guard),
  regardless of whether that delta was positive or negative: the two
  of them were still there together either way.
- **`control.js#attempt`** is the real, RISKY half the task's own
  wording names directly — a takeover attempt can fail, can leave
  participants hurt or captured, and "+ risk" means doing it anyway.
  It writes `SHARED_UNDERTAKING` (the same magnitude `trust` already
  moves by, reused rather than inventing a second number for the
  identical event) regardless of success or failure — **unlike
  trust, `shared_history` never falls.** History does not un-happen:
  losing a takeover together is still a real thing two people went
  through, and the right real analogy is `interaction_count`, an
  unbounded running count, not a 0-100 bounded index needing a clamp.

**`births.js`'s own correction is appended to its existing paragraph
rather than silently rewritten**, per this file's own rule for
exactly that: the reasoning that gated a births bond OFF
`shared_history` was correct at the time it was written, and the bond
still correctly does not read `shared_history` today — only the "0
forever between two different people" half of that paragraph is now
out of date, and the correction says so rather than deleting the
history of the mistake.

2 new tests (`test/control.test.js`, win/lose both grow
`shared_history` by the identical real amount; `test/meetings.test.js`,
two real meetings grow it twice).

**A hundred-and-eighty-ninth, closing task #107 — a real Discipline
modulator on production, and the fourth-modulator math checked rather
than assumed.** `economy.productivityOf` already modulated output by
health, focus and efficiency and never by Discipline, so a lazy and a
hardworking NPC with identical skill produced identically — the exact
"lazy vs. hardworking" gap the task names. `behavioral.Discipline` is
a single named trait, the same shape `health`/`focus` already are (not
a family mean, the way `efficiency` is), read through `getLiveEntity()`
per the ninth standing rule, with `?? 50` so an unmeasured world or
fixture reads as neutral rather than lazy. It joins the existing chain
at the same `0.75 + x/200` band the other three modulators already use.

**The comment this file's own earlier work left behind ("the band
matters more than it looks... leaves skill the dominant term") was
checked against a fourth modulator rather than carried forward
unread.** Three modulators compound to 0.75³..1.25³ (~4.6x); a fourth
pushes it to 0.75⁴..1.25⁴ (~7.7x), already past the 4.5x "skill gap"
figure that comment's own illustrative example cites. Said so directly
in `economy.js`'s own comment rather than silently repeating a now-
stale number, and the real guard is not that ratio — it is the
dedicated "health and focus modulate rather than gate" test, confirmed
to still pass with discipline added (hand-verified: that fixture only
swaps the `health`/`mental` family between its two workers and leaves
`efficiency`/`behavioral` at each worker's own base value, so a
discipline term moves WITH each worker's base skill rather than
against it, and the comparison the test asserts cannot flip).

A new test drew the same lesson from the opposite side: an ordinary
(50) person's productivity is unaffected (`=== 1`), and a hardworking
(100) person out-produces a lazy (0) one of otherwise identical skill,
bounded at exactly the 0.75/1.25 floor and ceiling the band promises.
The pre-existing `'skilled'` worker test's hardcoded productivity
value moved from `3.90625` to `4.8828125` (2 × 1.25⁴) — the `worker()`
fixture sets every trait family, `behavioral.Discipline` included, to
the same value, so adding the fourth modulator changes that one
specific fixture's arithmetic, not the mechanism.

**A hundred-and-ninety-first, closing tasks #150 and #235 together —
two real gaps in `influenceRatingOf` the same batch named, checked
against the real vocabulary before either was built.** `grep -rln
"aura" server/*.js` before this hit `landmarks.js`/`discovery.js` only
by matching the substring inside "restaurant," never a real concept —
task #206 had already built the batch's FEAR half (into
`leadership.js#directMission`'s compliance chance), never the real
word-of-mouth/fame half task #235 names, and `influenceRatingOf`
itself carried no such term at all.

**Task #235's aura is `reputation.Notoriety`, read the identical way
every other component here already reads a trait, kept deliberately
separate from `SOCIAL_TRAITS`.** This file's own header already
splits Charisma/Persuasion (moving people) from Reputation/Network
Reach (how many people there are to move); Notoriety is a third,
different claim — whether people who have never met this person have
still heard of them — and averaging it into `SOCIAL_TRAITS` would
have quietly diluted a concept that already has its own home.

**Task #150's local prominence maps the task's own six named
archetypes onto what this taxonomy actually has, rather than
inventing new occupations.** Athletes/entertainers/preachers/
politicians map onto real existing `occupations.js` entries at this
taxonomy's own grain; "business wealth" reuses `manager`, checked
directly first — this taxonomy has no dedicated "owner"/
"entrepreneur" role, so the closest real leadership occupation
substitutes rather than a new one being invented for one archetype.
"Criminal hierarchy" needed no new entry at all: leading ANY real
organization (`ledOrgs`, already computed above for the org
component) already identifies that hierarchy, reused rather than
re-derived a second way.

**Local prominence is population-SCALED, not flat, and the reference
is measured from this engine's own default rather than picked to
sound right.** `worldgen.js`'s own `populationPerCommunity: 30` is the
"normal" community size; a visible local figure there gets the
neutral ×1 multiplier, a real `areaStats.residentsOf` count smaller
than that scales up (capped at `LOCAL_PROMINENCE_CAP = 3`, the same
bounded-multiplier shape `nightLightsPacks.ACTIVITY_MULTIPLIER_BOUNDS`
already uses), a larger one scales down. **Local prominence is
genuinely 0, not a neutral default, with no real `communityId` at
all** — "local" prominence with no real locality to be prominent
WITHIN is a different claim than this file makes anywhere else, where
every other unmeasured input reads as the trait scale's own neutral
centre (standing rule 12). This file's own tests fixtures (`person()`
in `test/influence.test.js`) already default to `communityId: null`,
so this had to be checked, not assumed, to keep every existing exact-
equality assertion in that file true.

**Youth popularity (the task's own "star athlete, prom king/queen"
pair) is a real trait-value read, not an invented ranking system.**
This engine has no per-school student roster (checked directly —
`schoolSystem.js` tracks school BUILDINGS, `students.js` tracks only
UNIVERSITY enrollment; `tutorialMissions.js`'s own "school-age
children" anchor to a real school by CITY, never by a specific
building), so a percentile-rank-among-schoolmates mechanic would have
had nothing real to compute over. The real substitute: a school-age
(5 through 18, mirroring `tutorialMissions.CHILD_SCHOOL_AGE_MAX` by
value rather than by import, to avoid a backwards low-level-to-
high-level dependency; deliberately NOT `statecraft.SCHOOL_AGE_MAX`
(30), which answers a different real question — "could still
realistically be in school during the reemergence era" — not "is a
literal teenager") resident with no real occupation yet gets the
identical local-prominence population scaling applied to the higher of
their real `sports` trait average (star athlete) or real
`social.Charisma` specifically, not the whole `SOCIAL_TRAITS` list
(prom king/queen is a narrower, more on-topic claim than "persuasive"
or "well-connected" for someone with no real occupation or
organization yet to be judged by).

**Re-weighted rather than appended on top, so the rating stays on its
own 0-100 scale without a rescale step — carved out of OCCUPATION_
WEIGHT and SOCIAL_WEIGHT, never ORG_WEIGHT**, because leading a real
organization is already this rating's single strongest, most concrete
signal, and diluting it to make room for two smaller, newer terms
would be backwards. 0.3/0.4/0.3 became 0.25/0.4/0.25/0.07/0.03
(occupation/org/social/aura/local), still summing to 1.0.

**One pre-existing exact-equality test had to be updated, not
patched around, and one other file's "maximally influential" fixture
had to be extended to actually still reach the cap.** `test/
influence.test.js`'s own flat-janitor test asserted `=== 50 *
SOCIAL_WEIGHT` for a person with nothing else set — true before this
round, false the moment AURA defaults to a neutral 50 too, fixed by
adding the exact second term rather than loosening the assertion.
`test/plays.test.js`'s own `maxOccupation`/`maxSocialTraits` comment
already said outright that maxing the (then three) components was
"the only way to actually reach the real cap" — with two more real
components now in the sum, that comment's own claim had to be made
true again: `maxAura` (sets `reputation.Notoriety` to 100) and
`placeInTinyCommunity` (a real, otherwise-empty community, hitting
`LOCAL_PROMINENCE_CAP`) were added so the fixture's own stated claim
keeps being true rather than silently falling three points short of
`MAX_PLAY_SIZE`. 11 new tests across both real components, including
the local-prominence/youth-popularity isolation test that calls
`localProminenceOf` directly rather than the full `influenceRatingOf`
— an unrelated real OCCUPATION component on one side of that specific
comparison would otherwise move the total and say nothing specific
about local prominence at all.

**A hundred-and-ninetieth, closing task #127 — a real Driving skill,
checked against every spec document before being added, with a real
reader the same day.** No document in this repo
(`VACANCY_TRAIT_DATABASE_ATTACHMENT.md`,
`VACANCY_CONSOLIDATED_MASTER_SPEC.md`,
`VACANCY_MASTER_SESSION_INDEX.md`) names a driving-related trait
anywhere — `vehicles.js`'s own header comment calling out a missing
km/day figure is about PACE, never about a skill, so this was
genuinely absent rather than mis-filed. `skills.Driving` joins
`traits.js`'s existing 16-entry `skills` family as a 17th entry (123rd
individual trait overall), the identical shape the `efficiency` family
already took: a real, named gap this sheet never covered, added here
rather than left absent.

**The real reader is the one place a driver's own competence could
already change a real outcome and never did.** `vehicles.kmPerDayFor`
already scaled a held vehicle's rated km/day by its own real inventory
`condition` — but its `entityId` argument is already the DRIVER (the
holder), and the driver's own skill never entered the computation.
`drivingModulatorFor` closes it, reading `skills.Driving` live through
`salvage.skillOf` (itself already `getLiveEntity`-backed, standing
rule 9) and applying the SAME `0.75 + x/200` neutral-at-50 band
`economy.productivityOf` already established for
Discipline/efficiency/health/focus — reused rather than inventing a
second modulator shape for an adjacent concept. A modulator, never a
gate: an unmeasured or below-average driver still gets the vehicle
moving, just not as fast, the same posture every other modulator in
this engine takes.

**Measured before adding, the same discipline the hundred-and-eighty-
seventh standing rule's `CREW_BY_CATEGORY` completeness check already
used.** `gifts.SUPPORT` maps every one of the 16 pre-existing skills
to a real set of supporting traits, and `test/gifts.test.js`'s own
exact-length assertion against `TRAIT_FAMILIES.skills` would have
failed the moment Driving joined that family with no entry of its
own — caught by running the suite, not foreseen first. `Driving`'s own
entry (Reflexes, Vision Acuity, Risk Assessment, Coordination) draws
on reaction time and hazard judgment rather than reusing Combat's or
Crafting's own lists verbatim.

**Two pre-existing tests asserted an exact, unmodulated km/day figure
against a REAL fixture, and both had to be read back rather than
patched with a guessed number.** `test/vehicles.test.js`'s own
`mechanic()` fixture sets every individual trait (Driving included) to
80 via `traitValueFor`, so its existing `kmPerDayFor` assertions were
quietly asserting the OLD, unmodulated figure the moment this
modulator existed — fixed by computing the real `drivingModulatorFor`
value (1.15) and multiplying by it, rather than hand-deriving 1.15 and
risking the same arithmetic slip task #107's own `3.90625` fix was
written to avoid repeating. `test/travel.test.js`'s own vehicle-
journey test uses a REAL, seeded `worldgen.generateWorld()` leader
whose `Driving` value cannot be predicted by hand at all — fixed by
reading `vehicles.drivingModulatorFor(w, leader.id)` back from the
real world and folding it into the expected figure, rather than
hardcoding a number that would only be right for one seed by luck.

A new dedicated test (`test/vehicles.test.js`) asserts the same shape
task #107's discipline test established: an average (50, or
unmeasured) driver gets the vehicle's unmodified rated pace, and a
skilled (100) driver measurably out-paces an unskilled (0) one in the
identical vehicle, bounded at exactly the 0.75/1.25 floor and ceiling
the band promises.

**A hundred-and-ninety-second, closing task #182 — a real military-
trained member boosts an org's combat-training rate, reusing the
training/cohesion loop task #17 already built rather than starting a
second one.** `traitDrift.js#groupCohesionMultiplierFor` already
scales every habit-driven trait gain for a person by the strongest
real cohesion among their groups — this task asks for a narrower,
different claim (one specific habit trained faster because of one
specific real teammate's background), not a second flat multiplier
competing with the first.

**"Military-trained" is `occupations.js`'s real `officer`** (tier 5,
skill `Combat`, source "military tactics") — checked directly rather
than reused from `enforcer`/`guard`, which are real law-enforcement
occupations with a different source and no military claim at all.
`combatTrainingMultiplierFor(worldState, entityId)` checks every real
organization the entity belongs to (`membership.organizationsOf`) for
a real `officer` among its members OR its leader — `org.leader_id`
checked explicitly alongside `membership.membersOf`'s own roster,
because a leader is not guaranteed a separate membership row — and
returns the stronger of the two if either side holds. MAX across an
entity's groups, the identical shape `groupCohesionMultiplierFor`
already takes for the same stated reason: belonging to a second,
veteran-less organization must not dilute the benefit of training
alongside the one real group that actually has a veteran in it.

**`COMBAT_TRAINING_BOOST = 1.25` is a flat, named, interpretive
figure — unlike cohesion's own real, continuous, measured score —
kept inside the same 0.5-1.5 band `groupCohesionMultiplierFor` already
established, so a hard-coded boost reads on the same scale as a real
one rather than inventing a second, disagreeing range.**

**Scoped to the one habit the task actually names, not threaded
through `driftExperience`'s existing uniform `groupMultiplier`
parameter.** `sparring` and `compete` both exercise the shared trait
`physical.Stamina` (`EXERCISES`), so multiplying the already-summed
per-trait pressure the way `groupMultiplier` does would wrongly boost
a stamina gain that came from a friendly game, not from training
alongside a real veteran. `combatMultiplier` is a new, separate
parameter applied inside the `exercised` accumulation loop, at
per-HABIT time, only when `habit.habit_name === 'sparring'` — every
other habit's contribution to a shared trait is untouched.

**A genuine, pre-existing, narrow oddity was found and deliberately
left alone rather than "fixed" as a drive-by change.** The
`exercised` Map's own key template literal uses a real embedded NUL
byte (`` `${family}\0${name}` ``) as a separator, confirmed with `od
-c` after an initial broad `grep -c $'\x00'` sweep falsely suggested
the problem was codebase-wide — a bash artifact (`$'\x00'` silently
drops the NUL from the pattern, so the grep matched every line, not a
real NUL in every file). The one real NUL byte causes no bug (both the
setter and the getter use the identical byte) and is unrelated to this
task's scope, so the accumulation-loop edit was made byte-for-byte
around it rather than rewriting the separator.

8 new tests (`test/trait-drift.test.js`): no organization (1), an
organization with no veteran (1), a veteran as an ordinary member
(boosted), a veteran as leader-only with no separate membership row
(boosted), MAX across one veteran-less and one veteran organization
(still boosted), a real rate-speedup proof on `sparring`'s own
`skills.Combat` gain, a scoped-to-`sparring`-only proof (an unrelated
`work` habit's `Endurance` gain is identical with or without the
boost), and default-parameter backward compatibility (omitting
`combatMultiplier` behaves exactly like passing explicit `1`).

**A hundred-and-ninety-third, closing task #198 — leadership/
influence-scaled follower growth, from family to cross-location
control, reusing task #15/#170's own chaos-driven recruitment file
rather than starting a second growth mechanism.** `recruitment.js`'s
real danger-scaled rate (`runChaosRecruitment` for gangs/orgs,
`runChaosFamilyAbsorption` for the "tribe" a family already is —
`engine.tribeIdFor` reads one straight off `family_memberships`, this
file's own header already says so) had no leadership term in it at
all — a gang led by nobody attracted followers exactly as fast as one
led by the city's single most influential figure.

**`leadershipGrowthMultiplierFor(worldState, leaderEntityId)` reads
the real leader's own `influence.influenceRatingOf` through the
identical `0.75 + x/200` neutral-at-50 band tasks #107/#127 already
established** for Discipline/efficiency/health/focus/Driving — a
modulator, never a gate, so a nobody-led group keeps recruiting, just
slower, never zero. No real leader at all (`organizations.leader_id`/
`families.head_npc_id` both null) is a different claim than
"unmeasured" — there is no one to rate — so it reads as the flat
neutral multiplier (1), not the trait scale's own centre run through
the formula by accident.

**"Family to cross-location control" is this file's own real span,
not a third mechanism.** `runChaosRecruitment` is the organization/
gang/tribe-as-organization half; `runChaosFamilyAbsorption` is the
real family/tribe half (kinship absorbing an already-orphaned child —
the family head's own real `influenceRatingOf` now scales how fast
THAT happens too, picked exactly as before by real `unity`, never
by influence); and `control.js`'s already-built org-expansion mission
(task #124) — a bigger real membership measured against the
nineteenth standing rule's own 5:10:1 composition ratio reaching a
bigger target, including a second city — is what a faster-growing
roster eventually reaches, with no new code needed there at all.
Confirmed, not rebuilt.

**For `runChaosFamilyAbsorption`, the real absorbing family had to be
picked BEFORE the rate's own draw, not after** — the chance needs a
real leader to rate, and `bestAbsorbingFamily` (still deterministic,
still by `unity`, never touched) is what identifies one. Reordering
changed nothing about WHICH family wins; the existing "highest-unity
family" test still passes unchanged.

**Two real, measured rate-speedup proofs, the same shape task #182's
sparring-rate test and task #127's driving-rate test already use:
identical seeds (same gang id, same community id, same incident
schedule) so the per-tick draw is the literal same number in both
worlds, and only the leadership multiplier differs** — populations
large enough (200 real residents / 100 real orphans) that the
measurement window never exhausts either candidate pool, which was
measured and ruled out directly before writing the numbers down (a
smaller population hits a ceiling where both worlds simply recruit
everyone eventually and the real rate difference vanishes into it).
A maximally influential leader recruits 34 times against a leaderless
gang's 32 over 5000 ticks; a maximally influential family head absorbs
78 real orphans against a headless family's 74 over 200 ticks — both
measured on these exact fixtures, not guessed. 4 new tests total,
including the direct 0.75/1.25-band proof and a default-parameter
backward-compatibility check (a gang with no real `leader_id` behaves
exactly as it always did).

**A hundred-and-ninety-fifth, closing task #65 — casino takeover
(confirmed heavy, not rebuilt), a real gaming-chip item, and a real
"inside job" mechanic.**

**"Heavy composition" is confirmed by measurement, not asserted.**
`control.compositionFor`'s own real `FORCE_PARITY = 1` means a
target's composition `total` scales 1:1 with its real staff headcount
(`defenders`) — so a casino is exactly as heavy as its own real crew
actually is. Measured on a real generated world
(`institutionStaffing: true`, the opt-in flag that actually hires
`landmarks.CREWS.casino`'s real posts): a real casino's own composition
reached `defenders: 19, total: 19` — a substantial real force, against
`landmarks.CREWS.casino`'s own named theoretical ceiling of 39 real
seats (dealer 20, pitboss 4, cashier 6, bookmaker 3, manager 2,
surveillance 4) once fully staffed. `occupations.postFor('business')`
is deliberately `null` — a casino's own real operating org type — so
a correctly-operated casino has NO specialist chokepoint at all; its
real difficulty is pure headcount, which is the honest reading of
"heavy composition" for a floor about numbers of guards, not one rare
specialist.

**A real, confirmed, reproducible defect was found while taking this
measurement, and is named here rather than silently worked around or
silently fixed as a drive-by change outside this task's own scope.**
Across several real generated worlds with `institutionStaffing: true`,
a casino property's own `operating_organization_id` was repeatedly
observed pointing at an ALREADY-EXISTING, differently-typed
organization (a real hospital's own "City 1 Infirmary," a real
school's own org) rather than a fresh `type: 'business'` one — so
`compositionFor`'s own specialist requirement read `physician`/
`teacher` for a casino, which is wrong on its face. The organization
in question operates only the ONE casino property (confirmed directly
— not a double-booking), which means the real defect is upstream, in
`worldgen.js`'s own landmark-business-generation pass misattributing
an already-created organization to a later, unrelated property rather
than generating a fresh one for it. **Not fixed here** — this is a
real, separate `worldgen.js` defect this task did not introduce and
is not scoped to repair; named so it is not lost the way the
twenty-second standing rule's own ignored-file lesson warns against.

**`casino.js#registerItems` closes `discovery.js`'s own already-
declared gap, word for word: "there is no 'cash'/'chips' item
category anywhere in §26's real twenty... `luxury goods` is the
closest real fit for a gaming chip's actual economic role."** A real
`Gaming Chip` item (category `luxury goods`, origin `remnant`) is
registered through the identical `worldState.barterItems` extension
point `weapons.js`/`salvage.js`/`produce.js`/`media.js`'s walkie-
talkie already use, idempotent by name. **No change to
`discovery.js`'s own `POOLS.casino` entry was needed at all** —
`search`'s own real resolution filters the WHOLE catalogue by
category (`items.itemsFor(worldState).filter((i) => i.category ===
category)`), confirmed by reading that function directly before
writing this, so a real item in an already-listed category becomes
findable with zero changes to the pool table. Wired into
`worldgen.js`'s and `restore.js`'s own registration passes, same
call-site convention every other catalogue extension already follows.

**`attemptInsideJob` is a real, self-contained alternative to
brute-force takeover, not a discount bolted onto `control.js`'s own
composition system.** Touching `control.assess`/`attempt` to grant a
takeover-specific bonus was considered and rejected: that function is
heavily tested, central, and already correctly calibrated (the
seventeenth standing rule's own four-attempt case study), and grafting
an untested discount onto it risks re-breaking exactly the balance
that work fixed. Instead, a real casino employee (confirmed via
`economy.getEmployment` against the SPECIFIC casino's own house
organization, never any employee anywhere) can be approached by a
real requester, gated by the identical real `leadership.complianceDraw`
primitive this engine already uses everywhere for "will this person
actually cooperate" — their own real `relationships.loyalty` toward
the requester, plus the requester's own Fear Factor, the same formula
`directMission`/`assignRole`/`sendSpy` already trust. On compliance, a
flat, named, interpretive `INSIDE_JOB_SKIM_FRACTION` (2%) of the
house's own CURRENT real `organizations.assets` moves into the
requester's own `individual_finances.savings` — scaled to whatever the
house's real size happens to be, never a flat sum that would be
meaningless against a small casino and trivial against a huge one,
the same restraint `salvage.js`'s own "quantities are small and
deliberately so" already holds. A new `attempt-inside-job` player
verb.

8 new tests (`test/casino.test.js`): `registerItems`'s own idempotence
and no-array-yet cases, a refusal for a candidate who is not a real
employee of THIS specific casino, the two deterministic ends of the
real compliance draw (full loyalty always complies and moves the real
money; zero loyalty never does and moves none), confirmed on both
sides of the ledger each time.

**A hundred-and-ninety-fourth, closing task #64 — the real "mechanics
included, not only data" half of the casino system, under this file's
own standing override of the gambling/casino compliance gate.**
`GAME_LANGUAGE_AND_REFERENCES.md`'s own §8 said, verbatim, "no stakes
are attached and none should be... that is the line between a pool
game and the casino systems that stay closed" — stale the moment the
override was recorded, and corrected in that file now rather than
left to disagree with this one.

**Everything landmark/staff-side was already real before this round.**
`landmarks.js`'s `casino` category (a real `dealer` defining post, a
real discovery pool) and its own `casino` crew
(`dealer`/`pitboss`/`cashier`/`bookmaker`/`manager`/`surveillance`),
plus `occupations.js`'s four real SOC-coded casino occupations, were
built under the same earlier override round. A casino property's real
operator is `worldgen.js`'s own generic landmark business-generation
pass (`type: 'business'`) — the identical mechanism every other
staffed commercial landmark (skyscraper, airport, mall, ...) already
uses, not a special case needed for this one. **Checked directly
rather than assumed, for "nationality-correct casino demographics":**
Missouri's own real casinos (this engine's St. Louis worked example)
are commercial riverboat licenses under the Missouri Gaming
Commission, never tribal — so the generic `business` operator is the
demographically CORRECT real type for this region, not a gap. Tribal
gaming under the Indian Gaming Regulatory Act is real elsewhere in
the U.S. and is a different, separate ownership structure this
engine's one-region-per-world model has no occasion to model here.

**`server/casino.js` is the real, separate, STAKED mechanic —
`contest.js`'s `precision`/`wits` house games keep their own
deliberate no-stakes design, untouched.** Three real games, with real
sourced house edges every public reference agrees on: roulette's
EXACT mathematical edge (American double-zero, 2/38, not an
estimate); blackjack's commonly-cited ~1% basic-strategy edge,
modulated by the player's own real `contest.rateEntity(worldState,
entityId, 'wits')` rating through the identical `0.75 + x/200`
neutral-at-50 band tasks #107/#127/#198 already established — skill
DIVIDES the house's edge, never multiplies it, so the 0.75 floor on
the modulator keeps even a maximally skilled player on the house's
side of an even bet, the way basic strategy narrows blackjack's real
edge without flipping it into a player edge; slots' commonly-cited
~8% hold, no skill term at all. Modelled as one representative
even-money wager per game, not every real bet type and payout table a
casino offers — a declared scope limit, the same "one grain, real
source, generic name" line `landmarks.js`'s own `casino`/
`port-terminal` entries already draw, applied to bets instead of
buildings.

**Money moves exactly the way `investments.invest` already moves
it** — claim-before-pay between a player's own
`individual_finances.savings` and the real operating casino's own
`organizations.assets`, never a third ledger. A new `'place-wager'`
player verb (`propertyId`, `game`, `stake`), wired through
`engine.js`'s thin-wrapper/`ACTION_VERBS` injection discipline the
same way every other action verb already is.

11 new tests (`test/casino.test.js`): the real sourced house edges,
the even-money win-chance formula, skill narrowing (never flipping)
blackjack's edge, five real refusal paths (not a real casino, not
open yet, no real operator, not a real game, a stake the player does
not really have — claim-before-pay verified by checking neither side's
money moved on a refusal), and two deterministic searches for a real
seeded losing and winning tick, each checking the exact real money
movement on both sides. `test/actions.test.js`'s own exact
`REQUIRED_VERBS` list updated to include `placeWager`.

**A hundred-and-ninety-sixth, closing task #66 — loan sharks and
bookies, the real informal/criminal economy mechanic
`occupations.js`'s own bookmaker note already named and deliberately
deferred.**

**The starting point was already on file, word for word.**
`occupations.js`'s `bookmaker` entry says, verbatim: "An illegal
street-level bookie or loan shark outside a licensed casino has no
real BLS code (illegal activity is not surveyed) and is deliberately
NOT given one here -- that is a real, separate informal/criminal-
economy mechanic, not an occupation, named rather than silently
invented." `server/loanSharking.js` is that mechanic, built the same
"named, not guessed" way everything else in this registry answers a
gap a file already declared.

**Who may run either role reuses `drugTrade.js`'s own real gate,
never a second "how criminal is this person" check.** `drugTrade.
gangOf`/`membership.gangTierFor`'s real soldier/associate floor
already answers "is this a real street-level operator of a real
gang" for dealing drugs — DOJ/NGIC material `drugTrade.js` already
cites groups loansharking and illegal gambling alongside narcotics as
the same gang revenue streams, so `loanSharking.operatorGangFor`
reuses that exact check unchanged rather than inventing a parallel
one. A gang LEADER is refused — leadership is not street-level, the
same floor `dealDrugs` already draws.

**Loan sharking's real rate is named as a term, not asserted as one
precise sourced figure — the identical posture `crime.
BASE_DEPRIVATION_RISK` already holds.** "Six-for-five"/the vig is the
real, widely-documented term for loan-shark interest in criminology
and organized-crime literature, commonly referring to roughly 20%
simple interest per week; `WEEKLY_VIG_RATE = 0.20` divided across
seven real ticks (this file's own "a tick is a day") is
`DAILY_VIG_RATE`, applied as simple interest from the loan's own real
`issuedTick` — a pure function of the loan's own fields and the tick
asked about (`amountOwed`), never a stored, driftable running
balance.

**Collection and its real inverse move money exactly the way `casino.
placeWager`/`investments.invest` already do — claim-before-pay,
never a bare field mutation.** `issueLoan` refuses a lender who does
not really have the principal to lend; `collectDebt` pays the real
balance in full when the borrower can, and when they cannot, the
honest remainder becomes real `individual_finances.debt` on them —
the schema's own column for exactly this fact, never a second ledger
invented beside it. `entityId`, when given, must be the loan's own
real lender, the identical "a player acts as themselves" discipline
`missions.js`'s own "only the holder can resolve" check already
holds, applied here so one person's real loan cannot be collected by
somebody else's say-so.

**Enforcement reuses `heat.js` and `crime.js` directly rather than
inventing a third violence mechanism — the seventeenth standing
rule's own warning, applied before the mistake instead of after.**
Touching `keys.resolveAggression` for a loan-specific escalation path
was not even considered this time, having already been named and
rejected for the identical reason guiding `casino.js#attemptInsideJob`
away from `control.js`: that resolver is heavily tested and already
calibrated through four measured attempts, and a second, untested
caller risks re-breaking exactly the balance that work fixed.
`enforceCollection`, callable only against a loan already real and
already in default, puts the borrower on the lender's own real gang's
radar via `heat.raiseHeat` and records the real enforcement violence
under `violent` — "aggression between two entities with standing
conflict that escalates," `crime.js`'s own CATEGORIES description of
exactly this — rather than a category invented for the occasion.

**Street bookmaking reuses `contest.js`'s own real ratings and odds,
not a second casino game borrowed out of context.** A bookie takes
bets on real contests, so `contest.rateEntity`/`contest.
winProbability` (confirmed generic by reading them directly before
reuse) compute the real favourite/underdog probability the SAME call
`resolveContest` itself resolves a bout from — never a second,
disagreeing probability model. `BOOKMAKER_VIG` (0.0476) is the real,
commonly-cited "standard vig": American sports-betting odds of -110 on
both sides of a two-way line imply a combined 104.76% probability, and
that 4.76% overround is the industry's own standard term for a
bookmaker's built-in margin — reused here the same way `casino.js`
already reuses roulette's own exact 2/38, never a second invented
house edge. Settlement is against the BOOKIE's own real personal
savings, not an organization's assets — the real distinction
`occupations.js`'s own note draws between a licensed casino's
SOC-coded bookmaker (task #64, a business's real assets) and an
unlicensed street one. **No territory gate, on purpose**: unlike
`extortion.js` (which specifically targets where the state's reach is
weak), unlicensed street betting is a real phenomenon in heavily
policed cities too — a transaction below the state's notice, not one
that needs its absence, so gating this on `authority.writOf` would
model a fact that is not true. **No new crime category either**: an
unlicensed wager between two consenting parties has no real victim
the way violent/property/theft/fraud do, and `crime.js`'s own
CATEGORIES comment calls its vocabulary deliberate and fixed — this
logs to its own `worldState.streetBetEvents`, the identical posture
`casino.casinoWagerEvents` already holds for a licensed wager.

**A real naming collision was found and corrected before it shipped,
not worked around.** The first draft named the bet's two real
contestants `participantIds`, the exact literal field name `actions.
js#ACTOR_FIELDS` already refuses globally — not because that check
understood the new meaning, but because `enter-contest`'s own
`participantIds` always means "the actor is one of these," and a
street bet's two contestants are the opposite: people the actor (a
third-party bettor) is watching from OUTSIDE the contest, never
including them. Confirmed live, through the real dispatcher
(`engine.dispatchAction`), not only in a fixture — the first attempt
threw exactly the refusal `actions.js`'s own header predicts for a
smuggled actor field. Renamed to `contestantIds` throughout
`loanSharking.js`, `engine.js`, and `actions.js`, which is the correct
fix: a different real concept earns a different real name, not a
workaround around someone else's naming convention.

New `issue-loan`, `collect-debt`, `enforce-collection`, and
`place-street-bet` player verbs, wired through `engine.js`'s thin-
wrapper/`ACTION_VERBS` injection discipline the same way every other
action verb already is — `collect-debt`/`enforce-collection` split
the same "assess, then attempt" way `assess-takeover`/`attempt-
takeover` already do, so a lender collects first and only escalates
to real enforcement once a collection has actually come up short.
22 new tests (`test/loanSharking.test.js`), using the identical real
`engine.generateNPC`/`generateOrganization`/`membership.
joinOrganization` fixture shape `test/drugTrade.test.js#soldierIn`
already established (never a bare hand-built world, so `contest.
rateEntity`'s own real trait reads have something real to read). All
four verbs confirmed live through the real dispatcher, not only
through their modules — a full issue/collect/default/enforce cycle
and a real street bet, both end to end.

**A hundred-and-ninety-seventh, closing task #96 — universal NPC
interaction, "procedural dialogue AI."**

**"AI" here means procedural, never generative.** This engine has no
LLM dependency and stays deterministic by design, so `server/
dialogue.js#interactWith` assembles a response entirely from real,
already-existing facts about the specific NPC a player talks to —
never a scripted line, never an external text model. "Universal"
is the other half of the task's own name: ANY living NPC can be the
subject, not only one a mission or encounter already names.

**Nothing here is a second vocabulary — four real readers, one new
assembly.** Tone reads the real pair relationship (`worldStore.
getOrCreateRelationship`, `'social'`, the identical generic type
`attemptInsideJob`'s own loyalty check already uses between two
otherwise-unrelated people). Mood reads `behavior.getEntityState`'s
own real `currentMood` directly, never recomputed a second way.
Occupation reads `economy.getEmployment`'s own real position string.
An optional shared fact reads `worldStore.getKnowledge` on the
SPECIFIC npc being talked to — the real per-row structure `gossip.
js#askAround` already reads community-wide, scoped here to one
informant and surfaced only when it is genuinely news: the player
holds no real row for that subject, or holds one at lower confidence
than this NPC's own.

**A real mistake caught before it shipped, the twelfth standing
rule's own shape one file further on.** `getOrCreateRelationship`'s
real schema default is `trust: 50, conflict: 0`, not zero — so a
first version of `toneFor` comparing `trust - conflict` against a
margin above zero would have read EVERY brand-new stranger as
"warm" (50 - 0 = 50), exactly the recalibration mistake that rule
already catalogues. `toneFor` centres on the real default pair
instead — `(trust - 50) - conflict`, which is 0 for two people who
have never interacted — so a stranger reads as `neutral`, and only
real relationship movement away from that default reads as
`warm`/`hostile`. Caught by reading `getOrCreateRelationship`'s own
defaults directly before writing the comparison, not after a test
failed.

**Deliberately no trust change from talking alone.** `meetings.js`'s
own header already argues against inventing a persuasion/trust
modifier for an ordinary exchange, and a casual, freely-repeatable
"talk to" is exactly the case that argument protects against — a
player could otherwise farm trust on a loop. `shared_history` DOES
move, by a flat 1 — task #122's own real fix already grows it on any
genuine two-person interaction, never only a self-relationship, and
this is exactly that.

**Deliberately scoped, not a partial build.** The real "ask them a
specific question and get a choice of real answers" layer (task
#103) and "consult a knowledgeable org member before acting" (task
#104) are later, separate rounds building ON this one, not folded
into it — `interactWith`'s own return shape (tone, mood, occupation,
one sharable fact) is the real substrate those two tasks need, named
here so neither has to rediscover it.

New `talk-to` player verb (`npcEntityId`). 13 new tests (`test/
dialogue.test.js`), covering the real tone-band fix directly (a
fresh stranger reads `neutral`, never `warm`), the fact-sharing
"genuinely news" comparison from both directions, and confirming
`interactWith` moves `shared_history` and never `trust`. Confirmed
live through the real dispatcher.

**A hundred-and-ninety-eighth, closing task #98 — event-triggered
mission generation, "NPCs/orgs making a move."**

**The mirror image of a mechanism already built, not a duplicate of
it.** `missionTriggers.js` already covers a PLAYER visiting real
ground and a mission triggering from whoever already holds it. This
is the other half, genuinely unbuilt until now: a real organization
does something consequential entirely on its own, independent of
whether any player is anywhere nearby, and `server/moveMissions.js`
reacts to that specific move with a real mission.

**The real substrate was already there, resolved and waiting.**
`tick.js#runEventPhase` already resolves and stores a real
`community_id`/`city_id` on every tick-level event via `events.
locationOfEvent` before this file ever runs — so no location logic is
duplicated, only read. Three real event types are curated as "a
move," each confirmed by reading its own push site directly rather
than assumed: `dominant_power_claims_ground` (a real pre-existing
local power converts its hold into a territorial claim),
`territory_status_change` (a real territory block's control
resolution actually moved it), and `rogue_security_force_formed` (a
real government's own officers defect and found a new organization).
Each already carries a real organization id as the first entry of its
own `affected_entity_ids`.

**Two real candidates were checked and deliberately excluded, named
rather than silently left out.** `takeover_unlocked` (control.js)
names a real HIRED INDIVIDUAL, not an organization — its own
`global_effects.tribeId` names a FAMILY, and `missions.
generateMission`'s own real `controllingFactionId` validation
requires an `organizations` row with `isFaction`, which a family is
never going to be; folding it in would mean either inventing a second
mission field this schema does not have or silently mislabeling a
family as an organization, worse than leaving the gap named.
`chaos_recruitment`/`chaos_family_absorption` (recruitment.js) write
to `worldStore.addHistoricalRecord` directly — a different real table
with no `community_id`/`city_id` resolution step at all. Merging two
differently-shaped real logs into one reader would be exactly the
third standing rule's "two disagreeing answers," so this file reads
the one tick-level log, never both.

**Nothing here is a second convention — `missionTriggers.js`'s own
real numbers and rules, reused unchanged.**
`missionTriggers.MISSION_TRIGGER_CHANCE` (0.1, that file's own
measured rate) and `hasOpenMissionAt` are reused directly, never a
second, disagreeing rate or "already has a job" check.
`tribeMissions.REWARD_FLOOR`/`REWARD_CEILING` supply the real reward
range the same way. A real faction organization becomes
`controllingFactionId`; any other real organization is attached via
`issuing_organization_id` instead — the identical non-faction
convention `missionTriggers.js`/`leadership.js#directMission` already
established. A property is picked deterministically from the real
properties in the event's own community, seeded on the event's own id
— never the tick, never who happens to be nearby — the same "a reward
should not move depending on who triggered it or when" reasoning
`tribeMissions.js` already gives, applied to location choice instead
of payout.

**Opt-in, the same posture every additive tick-time mechanism in this
registry already holds.** `tick.js#advanceTick` only calls
`runMoveMissions` when its own `options.eventTriggeredMissions` is
truthy; `engine.js#advanceTick()` forwards `WorldState.
eventTriggeredMissions` through automatically, unset by every
existing caller — so a world that never opts in generates byte-for-
byte identically to before this file existed. This is a tick-time
flag, not a generation-time one like `institutionStaffing`/
`drugTrafficking`/`extendedFamily`, so it is read directly off
`worldState` (the same `worldState.tickIntervals`-style direct
override this engine already uses for an opt-in tick-time setting)
rather than threaded through `generateWorld`'s own config object.

12 new tests (`test/moveMissions.test.js`): the real curation itself
(exactly three types, confirmed), real refusals (not a curated type,
no real community, no real organization, an already-open mission at
the deterministically-picked property), real generation on both
sides of the faction/non-faction split (found across 500 real seeded
event ids each), and the opt-in flag confirmed live through
`engine.advanceTick()` itself, both unset and explicitly set, neither
ever throwing.

**A hundred-and-ninety-ninth, closing the "pistol whip" half of a
direct instruction — a fifth real force-level technique, additive to
task #136's own banding rather than a second scale beside it.**

`server/crime.js#FORCE_LEVELS` already bands an UNARMED escalation's
`responseLevel` into `push`/`punch`/`knee`/`choke`, and
`recordEscalation` already asks `weapons.isFunctioningFirearm` to keep
a FIRED gun's `category: 'gun'` out of that band entirely —
`force_level` stays `null` for a shooting, because none of the four
named techniques describes one. Striking somebody with an EQUIPPED but
not-functioning firearm (no round of its own ammunition held, the real
distinction `weapons.js`'s own header draws between
`equippedFirearm`/`isFunctioningFirearm`) is neither of those two
things, and had no real technique to land in before this: not a
shooting (nothing fired), and not a bare-handed push/punch/knee/choke
either, since a real NIJ use-of-force continuum already ranks a
handheld impact weapon above an empty-hand technique and below a
firearm discharge, which is exactly the real, citable gap this closes.

**One override check, before the existing band, never a sixth entry
added to `FORCE_LEVELS` itself.** `FORCE_LEVELS` is specifically the
unarmed `responseLevel` banding; `pistol_whip` is a plain string
literal, matching the test file's own existing literal-string
convention, not a new exported constant. `recordEscalation` checks
`!functioning && !!weapons.equippedFirearm(...)` BEFORE calling
`forceLevelFor`, so an equipped-but-unloaded firearm reports
`'pistol_whip'` regardless of what `responseLevel` would otherwise
have banded it as — the real-world fact that pistol-whipping is
charged as aggravated/weapon-involved assault even though nothing was
fired, which this engine had no way to represent before. `category`
is untouched — it stays `'violent'` (or whichever UNARMED category the
incident already carried), preserving the project's own deliberate
"an unloaded gun is not a `gun` category" design decision exactly as
`weapons.js`'s header already states it. This mechanic only adds
information at the separate `force_level` layer; it does not reopen
that decision.

2 new tests (`test/crime-force-level.test.js`, 10 total now): a real
equipped-but-unloaded pistol reports `force_level: 'pistol_whip'` with
`category` staying `'violent'`, and a genuinely unarmed perpetrator
still reports an ordinary `'choke'` band, never `'pistol_whip'`. Both
needed a `clearInventory` fixture helper, because `worldgen.
generateWorld`'s own real gun-reflux mechanic (task #196) can already
arm an NPC by generation time purely by chance — the eighth standing
rule's own lesson, applied to a fixture built from a real generator
rather than hand-assembled traits.

**A two-hundredth, closing the "off-grid and wood locations — how
that could be effective" half of the same direct instruction — the
real mechanism `camps.js`'s own header had already named and
deliberately deferred, reused rather than invented fresh.**

`server/camps.js`'s own header, written when off-grid camps (task #55)
were first built, explicitly declined two mechanics on the grounds
that nothing had asked for either. This instruction is the real ask
the header was waiting for, and the honest answer was not a third,
parallel detection system — it is `policing.js#evasionOf`, the exact
real extension point `disguise.js` (task #36) already uses for "a
situational fact about THIS offence, not a skill the person has."
Living at a real off-grid camp is the identical shape one level up: a
fact about where this person currently lives — no known or registered
address at all — rather than a choice made for one offence, and it
reaches every one of `evasionOf`'s own real consumers (victim
confidence, bystander-witness confidence, `clearanceChance`) for free,
the same way the disguise bonus already does, rather than three
separate checks added in three separate files.

**The same magnitude, not a second invented number for a comparable
real claim.** `camps.CAMP_EVASION_BONUS` is `0.2` — identical to
`disguise.DISGUISE_EVASION_BONUS` — because both describe the same
real kind of fact (something that makes THIS person, for the duration
it holds, meaningfully harder to pin down) and this registry has
already measured and justified that magnitude once; inventing a second
number for the same claim would be exactly the mistake the
seventeenth standing rule's four-attempt case study exists to avoid.
Applied uniformly across `woods`/`cave`/`lake`: the real common fact
that matters for concealment — "not at any known address" — does not
vary by camp type the way `camps.js`'s own placement-validation
signals do (a real cave landmark, a real forest land-cover class, no
real signal at all for open water), and asserting an unjustified
concealment gradient between the three would be inventing a fact this
registry has no citation for.

**Required at call time, not module scope — the same real cycle
`factionCapacityOf`'s own `authority.js` require already documents in
this exact file.** `camps.js` requires `party.js`, which requires
`leadership.js`, which requires `justice.js`, which requires
`authority.js`, which requires `policing.js` at module scope (it reads
`trustIn`) — so a module-scope `camps.js` require inside `policing.js`
hands one of the two a half-built module the instant any caller reaches
`party.js` first. Found directly, not by inspection: a first version
required `camps.js` at module scope and `test/camps.test.js`'s own new
tests failed with `party.partyOf is not a function`, because `party.js`
was still mid-load (its `module.exports` not yet assigned) when the
cycle looped back through `camps.js` to request it a second time.
Fixed the same way `factionCapacityOf` already fixes the identical
problem one require deeper into the same cycle.

4 new tests (`test/camps.test.js`): `evasionOf` raised by exactly the
real camp bonus while actively camped, bounded to 1; the bonus
dropping the instant a camp is broken — a live read through
`camps.activeCampFor`, never a frozen snapshot, the ninth standing
rule's own discipline; and the bonus confirmed identical across a real
`woods` camp and a real `lake` camp, each checked against its own
before/after delta rather than one person's evasion compared to
another's, since two different NPCs' underlying skill draws are not
guaranteed equal.

**A two-hundred-and-first, closing task #238 — "not just buildings,
but lakes, forests, parks, zoos. Everything has statistics and a
card" — and it is a measurement that found the real engine had already
closed most of its own request, which is worth recording precisely
rather than building a second, redundant system on top of it.**

**Checked before building anything, and the finding changes the
shape of the task.** `property.generateProperty` and
`landmarks.designate` already run identically for every landmark
category — `worldgen.js`'s `placeHeroLandmark` draws `landSize`,
`value`, `condition`, `floors`, `age` and a real `significance` band
for a `lake`/`forest`/`park`/`zoo-aquarium` exactly the same way it
does for a skyscraper, with zero category branch anywhere in that
function. `property.currentValue` and `control.compositionFor` (the
real, actor-independent half of task #97's own "requirements card" —
unlike `control.assess`, it needs no tribe at all and returns `null`
only when the property itself does not exist) both already run
on `SCALES.property.find`, a bare id lookup with no category check in
it either. **"Everything has statistics and a card" was already true
of the real engine before this task — the gap was that `GET /api/
properties/:id` never surfaced either number**, so a client had no
single read that showed them, for a building OR a landmark.

**The fix is two new engine.js facades, read-only, category-agnostic
by construction, and a two-field addition to one existing route —
never a second landmark-statistics module that could disagree with
`property.js`/`control.js`/`landmarks.js`.** `engine.landmarkSignificanceOf`
wraps `landmarks.significanceOf` (0 for an ordinary building, same as
before — a real reading, not an absence); `engine.
takeoverRequirementsCardFor` wraps `control.compositionFor({scale:
'property', locationId})`. `GET /api/properties/:id` now returns both
alongside the ownership/value fields it already had. A `zoo-aquarium`'s
own real `staff: 'curator'` surfaces through `requiredSpecialists`
exactly as `compositionFor`'s own `SCALES.property.specialists`
already computes it (gated on a real `operating_organization_id`, not
on the category directly) — nothing new had to be taught to read that
either.

New tests in two places: `test/landmarks.test.js` builds a `lake`,
`forest`, `park` and `zoo-aquarium` and asserts the real significance
reading and a real, non-null requirements card for all four — same
shape as any building, `defenders: 0` confirmed rather than assumed for
each, since none of the four fixtures sets up any resident or staff;
`test/routes.test.js` asserts the same two fields appear on an ordinary
property fetched through the real HTTP route, since that is the one
layer this task actually had to add anything to.

**A two-hundred-and-second, closing task #239 — "construction and
building houses, doing homework [home repairs], remodeling" — and
two-thirds of it was found already built and simply unreachable by a
player, the eleventh standing rule's own shape one more time.**

**Checked before building anything.** `server/construction.js` already
exists in full: §7 system 30's own real gap ("nothing is built by
anyone... `lifecycle_stage` still walks its stages on a timer nobody
influences") was closed long before this task, with
`constructResidentialProperty` financing a new home from the builder's
own real `individual_finances.savings`, real terrain-cost multiplier
included, recorded `acquired_method: 'built'`, and handed straight to
`property.advancePropertyLifecycle`'s own already-running planning →
construction → operation timer. `tick.js` already calls
`construction.runConstruction` every tick. **The only real gap was
that this was reachable passively ONLY** — a per-tick dice roll
(`BUILD_CHANCE_PER_TICK`), never a player's own choice, the identical
shape `found-business` was in before task #128 — so the fix is the
identical fix: a new `'build-home'` player verb
(`engine.buildHome` → `construction.constructResidentialProperty`
directly, the same real function the passive roll already calls,
never a second one).

**"Doing homework [repairs]... remodeling" was the genuinely missing
third.** `advancePropertyLifecycle`'s own `OCCUPANT_UPKEEP_PER_TICK`/
`OWNER_UPKEEP_PER_TICK` are real but entirely PASSIVE — condition
drifts up slowly from somebody merely living there or owning it, with
no verb to spend money and raise it on purpose. `vehicles.js`'s own
header already named the identical gap for a car and closed it with
`restoreVehicle`, explicitly contrasting itself with buildings:
"`property.js`'s own maintenance repairs a BUILDING, a different real
mechanism" — true, and passive-only, until now.

**`property.renovateProperty` closes it with two numbers, neither
invented fresh.** The condition gain is the identical real magnitude
`vehicles.RESTORATION_CONDITION_GAIN` already uses (40) — the same
real kind of claim ("one repair pass raises condition by this much"),
reused rather than re-guessed for a comparable claim. The cost is not
a number at all, but a READ: exactly the `currentValue` gain this
repair buys, computed before and after on the property's own already-
real `value`/`lifecycle_stage` — the identical market-value delta a
buyer would see, never a flat invented per-condition-point price this
registry has no citation for. Gated on `canLock`'s own real stake
check (occupant, operating-org staff, or current owner) — the
identical real-stake test `lockProperty`/`unlockProperty` (task #100)
already established, reused rather than a second one. A new
`'renovate-property'` player verb wraps it the same way.

**"Remodeling" is not a second, distinct mechanic from "home
repairs."** The user's own phrasing named them in the same breath, and
this engine has exactly one real condition-restoration substrate
(`condition`, 0-100) for a property to improve against — inventing a
cosmetic "remodel" axis separate from `condition` with no document or
measured fact behind it would be exactly the kind of second, invented
number this file's own discipline exists to refuse. One real verb,
named clearly, covers both phrasings honestly.

6 new tests in `test/property.test.js` (the real cost/gain arithmetic
pinned to an exact worked example, the gain capped at full condition,
refusals for a stranger/insufficient savings/an already-full
property), 2 new dispatcher-level tests in `test/actions.test.js`
confirming both verbs live through `engine.dispatchAction`, and
`actions.REQUIRED_VERBS`'s own exhaustive list updated to include
`buildHome`/`renovateProperty`.

**A two-hundred-and-third, closing task #240 — "the train network...
getting trains back available, up and running, railways back and
running" — and it is a real, named override of this project's own
standing Transportation deferral, not a silent one, the same posture
the casino override (task #64) already recorded for a different gate.**

**The deferral is real and was checked, not assumed away.** The
"Locked Day 1 / Phase 1 scope" section at the top of this file lists
"Transportation" among "Explicitly deferred — do not touch," and task
#197 (planes/air travel) and `world-layer/imports/
overtureTransportationImport.js` (roads) both already sit closed under
it, the latter's own header opening "VACON-C DEFERS TRANSPORTATION BY
POLICY. READ THIS FIRST." The thirty-second standing rule drew the
real distinction that matters here: Transportation is "an explicit,
binding project policy, not a design-philosophy tension... where the
user's own sign-off can reasonably override it." That distinction is
real, and this task is still the right override, for the identical
reason Leader mode's own reopening already established for a
different locked item: explicit, repeated, direct human instruction
("we also have to add in the train network... that also will be a
mission") is the one thing this registry's own practice already
treats as sufficient to reopen a "do not touch" line — Leader mode's
own header, verbatim, is "reopened by explicit human instruction."

**Deliberately the narrowest real thing actually asked for — not a
transportation mechanic.** "Getting trains back available... railways
back and running" asks for RESTORING something, not for inter-city
train travel, scheduling, or routing — none of which this closes, and
all of which the Transportation deferral still covers untouched
(`world-layer`'s own road-network import stays closed; no trade-route
pathfinding was added). `train-station` was already a real, founding
Key landmark category (`landmarks.js`'s own twenty-four, `staff:
'navigator'`) — checked directly before writing anything — and
`worldgen.js`'s own landmark-operator pass already names it
explicitly alongside airport/art-museum/zoo-aquarium as getting a
real, generated business organization as operator. "Restoring the
railway" is therefore exactly `property.renovateProperty` (task #239,
the active half of maintenance this file just closed) pointed at a
real `train-station` — never a second repair mechanic invented beside
the one just built two tasks ago.

**`missionVariety.offerRailwayMission` is the twelfth `offer*Mission`,
same shape as all eleven before it.** Finds a real, degraded
`train-station` in the citizen's own city (resolved through the
station's own real community → city, the identical read
`offerExpansionMission` already uses, never a bare `city_id` column
trusted alone) and requires the citizen to hold the identical real
stake `renovateProperty` itself re-checks — `canLock`'s own real
occupant/staff/owner test, reached here through real membership in the
station's own real operating organization — so a mission is never
offered that the real verb would then refuse. Reward reuses the flat
`40` every sibling `offer*Mission` in this file already uses, never a
thirteenth invented number for a comparable claim.

4 new tests in `test/missionVariety.test.js`: a real org member opens
a real mission at a real degraded station in their own city; null with
no real `train-station` in the city at all; null when the city's only
one is already at full condition; null for a citizen with no real
stake in its real operating organization.

**A two-hundred-and-fourth, closing task #99 — "reputation... growth
by what you actually do" — and it is a real writer added to a trait
family that had stood with readers and no writer since the twelfth
standing rule first named it.**

**The substrate was already real and already half-built.**
`leadership.recordService` has tallied real compliance since Leader
mode's own reopening (the forty-seventh standing rule) — five real
call sites (`directMission`/`assignRole` compliance in `leadership.js`
itself, `party.js` compliance, a clean `heists.js` completion, an
undetected `espionage.js` completion), read only by the leader-
dashboard roster view. The `reputation` trait family (`Fear Factor`,
`Trustworthiness`, `Notoriety`, `Faction Standing`) has real readers —
`intimidation.js`, `influence.js`'s `AURA_TRAIT`, `leadership.js`'s own
fear-factor compliance bonus, `archetypes.js`'s "Trustworthy" tag — and
had zero writers anywhere; `grep -rn "applyKeyModifier.*reputation"
server/*.js` before this round returned nothing. The twelfth standing
rule named this exact family as one of seven with no reader at the
time; it has readers now and still had no writer, which is the same
gap one step further along.

**No new mechanism, no new number.** `recordService` already IS the
real tally this task asks for; it needed only to also move the trait
its own five contexts are plainly instances of — real, verifiable
compliance is exactly what "trustworthy" means. The magnitude reused
is `control.SHARED_UNDERTAKING`, the same "one real event's worth of
trust" constant `meetings.js` and `territory.js#buildBarricade` already
share, rather than a fourth invented number for a comparable claim.
Applied through `entityTraits.applyKeyModifier`, the same real, already
-built Key write-back every other trait mutation in this engine goes
through — never a second, bespoke field write.

**Deliberately scoped to reputation only, not skill.** Task #126
("trait growth from real actions — combat/exercise — not just passive
habits") is a separate, still-pending backlog item asking about a
different half of the same sentence; building skill growth here would
have preempted it rather than closed it; this task's own real
substrate (`recordService`) has nothing to do with combat or exercise
in the first place.

**Surfaced on the citizen's own dashboard, not only the leader's.**
`players.js#getCitizenDashboard` gained a `serviceRecord` field reading
the identical `leadership.serviceRecordOf` the leader dashboard already
calls — "a human player can see which of their own rank-and-file has a
real track record" (that function's own words), now also true of a
citizen looking at themselves.

**A real gap in the existing test file's own fixture convention, found
and closed rather than worked around.** `test/leadership.test.js`'s
private `person()` builds NPCs with no `entity_traits` rows at all, so
`applyKeyModifier` would silently no-op (return `null`, never throw)
against every existing fixture in the file — the sixth standing rule's
shape, a step short of actually happening, since the no-op path is a
real, intended one. Two new tests: one builds a real, fully-shaped
`entity_traits` row (every field `applyKeyModifier` itself reads —
`base_value` through `key_modifier` — not the sparse shape the file's
existing `setFearFactor` helper uses only for a read) and asserts
`recordService` raises it by exactly `control.SHARED_UNDERTAKING`; the
other asserts the tally still increments, with no throw, for an entity
with no trait row at all — the no-op path proven safe rather than
merely assumed so.

**A two-hundred-and-fifth, closing task #101 — "finding a police
uniform ignites an infiltration mission" — and it is a second,
independent trigger read off WHAT a search turns up, beside the one
already built (task #98) that only ever reads WHERE it happened.**

**Checked directly first: no uniform exists anywhere in this real
catalogue.** `items.js`'s seventeen `SOURCED_ITEMS` and `salvage.js`'s
own `PRODUCTS` were both read start to finish — no police uniform, no
costume, nothing of that shape. The request's own example is a KIND of
thing, not a literal item, and the real analogue this engine already
has for "an item that lets you pass as someone you are not" is
`disguise.js`'s own `mask`/`wig` — the same real items
`policing.evasionOf` already reads for the identical reason, findable
through `discovery.search`'s own real `clothing`-category pool
(`clothing-store`/`mall`/`discount-store`/`big-box-store`).

**`missionTriggers.maybeTriggerItemMission` is the new function, in
the same file task #98 built**, because it needs the identical real
main-character resolution (`mainCharacters.mainCharactersOf`, the same
fixed `CATEGORY_ORDER`, the same `issuing_organization_id`/
`controllingFactionId` routing by category) that function already has
— reused directly rather than duplicated a second time. The real
difference is the trigger condition: `maybeTriggerMission` fires on
every `search-location` call regardless of what, if anything, was
found, gated by a real measured probability (0.1) so a job does not
appear on every single visit. A disguise find is read off the SAME
search's own real result instead, and gets NO probability roll at
all — finding a disguise item at all is already the rare event, since
`discovery.SEARCH_CHANCE` (for the passive pass) and a real finite,
significance-bounded supply (for a player's own direct search) both
already gate whether anybody ever finds anything, and a disguise item
is only one of several names a `clothing`-category find can land on.
Stacking a second independent roll on an already-rare event would
make this near-unreachable in any real playthrough — so, once found,
the mission fires on real preconditions alone (a leader-installed main
character exists; no mission is already open at this location), the
same deterministic shape `missionVariety.js`'s own `offer*Mission`
family already uses throughout this file.

**`server.js#searchLocation`'s own existing wiring point, extended by
one line, not rebuilt.** `engine.js#searchLocation` already called
`discovery.search` then `missionTriggers.maybeTriggerMission` (task
#98); it now also calls `maybeTriggerItemMission` with the just-
returned `result.found`, surfaced as a new `itemMissionGenerated`
field beside the existing `missionGenerated` one. The real "one open
job per location" cap both functions already share means a location-
triggered mission from the first call naturally blocks a second one
from the item-triggered call at the same property — no new bookkeeping
needed, the same real `hasOpenMissionAt` check both read.

**Reward reuses `missionVariety.MISSION_SPY_REWARD` (40)** — the
identical flat number every other `offer*Mission` sibling in that file
already uses, never a thirteenth invented figure for a comparable
claim — lazily required, same circular-require caution this file's own
`camps.js`/`construction.js` precedents already established, since
`missionTriggers.js`'s own module-scope requires are kept minimal on
purpose.

8 new tests in `test/missionTriggers.test.js`: a non-item find (book,
artifact, or nothing at all) never triggers; an ordinary found item
(a hammer) never triggers; a found mask or wig with a real controlling
faction deterministically ignites a real mission naming "infiltrate"
and the real `40` reward; the same disguise find with no real leader
anywhere, or with a location's one open slot already filled, honestly
returns null; the same political/religious/business
`issuing_organization_id` routing `maybeTriggerMission` already has,
proven to also hold here; and one real end-to-end dispatcher test
(`search-location` through `engine.dispatchAction`) using a real,
linked `historical_records` significance row and a world catalogue
narrowed to exactly the two real disguise items, so the real
`clothing`-category draw is guaranteed to land on one within this
property's own finite, measured supply.

**A two-hundred-and-sixth, closing task #102 — "chance-encounter
missions keyed on an NPC's real occupation ('bumping into'
someone)" — and it is `missionVariety.js`'s thirteenth `offer*Mission`,
the first one in that file keyed on a REAL OTHER PERSON's real
circumstance rather than the player's own.**

**No new resolution was written — `knowledge.js#sourcesFor`'s own §24
"experienced NPCs" loop already IS "bumping into someone with a real
occupation."** Checked directly: that function already scans every
OTHER real resident of this citizen's own community, reads their real
occupation (`occupations.occupationOf`), resolves it to a real
knowledge field (`fieldForSkill(occupations.skillOf(occupation))`),
and names the real `teacherId` — built for `knowledge.study`'s own
`source: 'experienced NPCs'` path, never pointed at from a mission.
`offerEncounterMission` is the naming this file's own header already
argues every function here does — reusing that resolution directly
rather than a second, disagreeing read of the identical question (the
twelfth standing rule's own trap).

**Every other function in this file asks "can the PLAYER do X";
this one asks "who is HERE, and what do THEY do" — the identical
real-other-entity shape `missionTriggers.js`'s main-character
resolution already has, one file over.** Picks the real encountered
resident with the HIGHEST real occupation tier among those present —
"the most notable person you could plausibly bump into" — the same
"pick the extreme real case" shape `offerBarterMission`'s scarcest
resource and `offerTravelMission`'s greatest fuel shortfall already
use, rather than an invented random draw this file has never used for
picking among real candidates anywhere else.

**Checked and corrected before shipping: a plausible-looking
occupation can have no real field to resolve to at all, and the honest
answer is `null`, never a fallback.** The first candidate occupation
tried for a test fixture was `hunter` (skill `Combat`) — `knowledge
.FIELDS` maps nine real skills to nine real fields, and `Combat` is
not one of them, so `fieldForSkill('Combat')` returns `null` and
`sourcesFor`'s own loop silently skips that resident, exactly as
`knowledge.js` already intends. A world where every present resident's
real occupation falls outside those nine mapped skills offers no
encounter at all — the honest shape, not a defect, same posture
`discovery.search`'s own "nothing of that kind exists" branch already
holds for an empty item category.

**Resolves to the real, already-player-facing `study` verb, never a
thirteenth invented resolution action.** The mission names exactly the
`source`/`field`/`teacherId` triple `actions.js`'s own `study` verb
already validates against real state — accepting this mission and
then calling `study` with those same values is the intended path, the
same "a mission is never about nothing" discipline every function in
this file already holds. Reward reuses `MISSION_ENCOUNTER_REWARD`
(40), the identical flat figure every sibling `offer*Mission` already
uses.

6 new tests in `test/missionVariety.test.js`: a real physician (tier 4,
`Medicine`) wins over a real farmer (tier 2, `Agriculture`) present in
the same community; a community where the only employed resident holds
`hunter` (a real occupation with no real field mapping) honestly
offers nothing; an empty community, and a citizen with no community at
all, both honestly return null; a nonexistent entity throws.

**A two-hundred-and-seventh, closing task #103 — "a real value
readout + multiple-choice options on every interaction/encounter" —
and it is `dialogue.js`'s own two deliberately-deferred halves
(task #96's own header named both, by name, as later rounds) built
with zero new mechanism.**

**"A real value readout" is `influence.influenceRatingOf`, reused a
fourth time, never a disagreeing second number.** That function is
already this engine's own real, derived, never-stored 0-100 composite
for "how much this person's standing is worth knowing" (the forty-
eighth/forty-ninth standing rules); `interactWith` now returns it as
`value` on every real interaction, alongside the `tone`/`trust`/
`conflict` it already reported.

**"Multiple-choice options" are real verbs this specific NPC is
actually, currently a valid target for — never an invented dialogue
tree.** `optionsFor` checks two real, already-independently-real
preconditions and always includes a third, unconditional one:

- `study` — present only when `knowledge.sourcesFor`'s own
  "experienced NPCs" resolution already names THIS specific npc as a
  real teacher for the player, the identical real substrate task
  #102's `offerEncounterMission` reused one file earlier in this same
  session.
- `trade` — present only when this npc genuinely holds a real item
  (`inventory.holdingsOf`), named by its real, deduplicated item
  names.
- `leave` — always real, needs no precondition, and is always
  present, so "multiple choice" never silently degrades to an empty
  list or a single forced option.

**Deliberately narrow, on purpose.** `recruit`/`form alliance`-style
options were considered and left out: `missionVariety.js`'s own
`offerRecruitMission`/`offerAllianceMission` already name real
opportunities of that shape through their own, separately-reachable
`offer*Mission` calls, and folding them into every ordinary `talk-to`
would duplicate rather than extend that real, already-working path.
"Consult a knowledgeable org member before acting on an opportunity"
(task #104) is its own later round, named as such in `dialogue.js`'s
own header before this round started, and stays unbuilt here.

**A real, unrelated, pre-existing defect found by this task's own
regression sweep, fixed rather than worked around.**
`test/inventory.test.js`'s own self-check — "the stated file count is
the real one," closing a drift this document has recorded going stale
three times before — was failing on committed `HEAD`, before any of
this task's changes: `VACANCY_INVENTORY.md` stated "All 167 files,"
and `server/` genuinely holds 171. Confirmed with `git stash` against
the clean committed tree, so this was not something this round's
own edits caused. Corrected to the real, counted number.

8 new tests in `test/dialogue.test.js`: `value` matches
`influence.influenceRatingOf` exactly; the options list is exactly
`[{action:'leave'}]` with nothing else real to offer; a real
same-community physician yields a real `study` option naming the
exact `source`/`field`/`teacherId`; a real `hunter` (no field mapping)
yields none; a real held item yields a real `trade` option naming the
distinct item names; no held items yields none.

**A two-hundred-and-eighth, closing task #104 — "consult a real,
knowledgeable org member before acting on an opportunity" — and it
closes a real, checked-directly gap this project's own "look before
you commit" pattern never reached: `attempt-heist` had NO preview at
all.**

**Checked first, not assumed: `attempt-takeover` always had `assess-
takeover` beside it (the Build Prompt's own "look before you spend
what you are carrying" pattern, §103's `check` flag on `make-thing`
the same shape again); `attempt-heist` never did.** `grep -n
"assess.*[Hh]eist\|consult.*[Hh]eist" server/actions.js` before this
round returned nothing — a crew could only ever learn its real odds
by actually robbing somebody, the exact "a player has to be able to
look before they spend" gap this project's own practice already
closed for every other committing verb.

**`heists.js#consultBeforeHeist` closes it in the shape the request
itself names — a real, NAMED advisor, not a bare number.** Scans the
sponsor's own real organization or family (always including the
sponsor themselves, the identical real pool `attemptHeist`'s own crew
draws from — a sponsoring leader's own `leader_id` names them real
authority without necessarily also holding a real
`entityOrganizationMemberships` row, caught and fixed by a failing
test before this shipped) for the living member with the highest real
`robberyAptitudeOf` — the same real, already-weighted composite
`attemptHeist` itself reads for every crew member, never a second,
disagreeing one. With no real crew named yet, the preview is of that
advisor going alone — an honest floor, not a guess at who else might
join; with a real crew already chosen, the SAME real
`successChanceFor`/`detectionChanceFor`/`targetDefenseOf`
`attemptHeist` itself runs are previewed for that exact crew against
the real target, so what the advisor says and what actually happens
can never disagree.

**A pure read, the identical posture `tacticalAdvisor
.recommendSplit` already holds for the same reason.** Nothing moves —
no authority or compliance check applies, since those only gate
`attemptHeist` itself once a real decision is actually made. Verified
directly: a real target's real `assets` and the real sponsor's real
`serviceRecordOf` are both read back unchanged after consulting.

**New `consult-heist` player verb**, mirroring `assess-takeover`'s own
shape one file over — `requires: ['targetOrganizationId']`, both
`citizen`/`leader` modes, routed through `engine.js#consultBeforeHeist`
exactly like every other thin wrapper in that file.

7 new tests in `test/heists.test.js` (real validation errors; the
real highest-aptitude member named advisor and previewed solo; a
named real crew previewed by its own real mean aptitude, not the lone
advisor's; a real family head consulting the identical way an org
leader can; a nonexistent target and a sponsor with no other real
living member both handled honestly, never a crash; a real,
never-mutating read, proven rather than assumed) and 1 new dispatcher
test in `test/actions.test.js`.

**A two-hundred-and-ninth, closing task #105 — "the npcs on the
screen actually speak not just text" — and it is a correction to my
own first reading of the request before it is anything else.**

The task queue's own line read "scope voice synthesis to on-screen/
visible NPCs only," which presumes a voice mechanism already exists
somewhere to be scoped. `grep -rln "speechSynthesis\|SpeechSynthesis\|
text-to-speech\|voice synthesis" server/*.js public/*.html *.md`
returned nothing anywhere in this repository, and the engine itself
has no concept of "on-screen" at all — it is a headless API with no
rendering layer. Rather than inventing a mechanism to satisfy a
mis-stated gap, this was raised directly, and the real, explicit
answer — "the npcs on the screen actually speak not just text" —
is what this closes: real, literal spoken output, in the one place
this project actually has a screen.

**`public/index.html` is that place, and it already had real content
worth speaking — this did not need `talk-to`/`interactWith` (task
#96) wired in to have something honest to say.** `renderNpcs`'s
`npcDetail` card already renders an NPC's real role, status and
"Knows" table from `GET /api/npcs/:id`; nothing invented here is
dialogue the engine never produced, the same restraint `dialogue.js`'s
own header already names declining to invent `recruit`/`form
alliance` options. `npcSpeechText` speaks that same real content —
role, status, and the single most-confident real fact already in the
"Knows" table — never a second, parallel text stream only the speech
mechanism knows about.

**"On-screen/visible NPCs only" is the literal scope and it is held
two independent ways, because the IntersectionObserver spec alone does
not guarantee it.** An `IntersectionObserver` on the one open
`npcDetail` card speaks only while that card is actually scrolled into
view (`threshold: 0.5`) and stops the instant it scrolls out — the
real "visible" reading of the request. But the spec does not promise
a final callback across every browser when the observed element is
simply removed from the document (a tab switch, a second "Open"
click, "Generate" re-rendering the population), so a
`MutationObserver` on `document.body` is the real belt-and-suspenders:
it watches for the card's own `isConnected` to go false and cancels
speech then too. Both paths funnel through one shared `npcVoice`
state so only one utterance plays at a time — `speechSynthesis.cancel()`
runs before every new `speak()` — meaning a second visible card can
never overlap the first's voice, and an NPC whose card is not the one
currently open can never speak at all, by construction rather than by
a check that could be skipped.

**No server change, no new dependency, no new test file — a UI
behavior with no `node --test` surface of its own, verified the way
this project's own standing practice for frontend work already
requires rather than skipped.** Started the real server
(`VACO_SERVICE_AUTH_MODE=off`, local testing only — the ecosystem-wide
service-auth gate from `lib/serviceAuth.cjs` has nothing to do with
this task and was never touched), generated two real NPCs through the
real API, and drove the real page with Playwright: stubbed
`window.speechSynthesis` to record calls rather than produce audio,
opened an NPC's real detail card, confirmed `speak()` fired once with
the real rendered text while the card was on screen, then switched to
the World tab and confirmed `cancel()` fired a second time and no
further `speak()` call followed — the card was gone, and the NPC
stopped talking. Full suite re-run after: 2978 tests, 0 fail, 6
cancelled (the established resource-contention signature), 17
skipped, same as before this round.

**Corrected, same round, by direct instruction, and it is a correction
to what was built above, not a second task.** Told plainly that the
first version was wrong: "[It's not] supposed to be the card document
is read. The actual NPC speaks. Any NPC that's on your screen, you can
hear them speak either through passing, if they're loud enough, or in
conversation." The first version spoke `npcDetail`'s own stat fields
on open — a document being read, exactly what this says it is not.
Real speech is one of two real channels, neither one a card
recitation, and this round replaces the first version's content and
trigger entirely while keeping its one correct piece — the on-screen
scoping mechanism — reused rather than rebuilt.

**PASSING**: an NPC merely visible in the Population list, never
opened, speaks a short line built from their own real `role` — but
only if real-ly "loud enough." `reputation.Notoriety` is the one real
trait this engine already built for exactly "how much this person
draws attention" (`influence.js`'s own "aura" component, task #235),
reused a second time rather than invented a second, disagreeing
"volume" field. Read LIVE (`GET /api/npcs/:id`, `entityTraits
.getLiveEntity`) rather than off the Population list's own frozen
birth-time sheet — the ninth standing rule says a live trait reader
has to go through `getLiveEntity`, and Notoriety is exactly the kind
of field another mechanism can move. The cutoff is MEASURED, not a
guessed round number (the seventeenth standing rule):

    node -e "const engine = require('./server/engine.js');
      const vals = []; for (let i = 0; i < 2000; i++) vals.push(engine.generateNPC().traits.reputation.Notoriety);
      vals.sort((a,b)=>a-b); console.log(...)"

2,000 freshly generated NPCs put the real distribution at p50 51 /
p75 62 / p80 65 / p90 72. 65 (the 80th percentile) is "loud enough" —
an ordinary person (median ~51) stays quiet passing by, same as
everyone else on the street, and only the real top ~20% draw ambient
attention.

**IN CONVERSATION**: the player actually talks to an NPC through the
real `dialogue.js#interactWith` ("talk-to", task #96/#103) — never
fabricated — and hears the real tone/occupation/shared-fact that call
returns, phrased as a line (`conversationLine`) instead of reported as
a field list. Checked directly before building: this frontend had
never once reached `talk-to` — confirmed by the original investigation
("zero references to `talk-to`/`talkTo`/`interactWith`... and no
concept of a bound player at all") and true again here. Making this
real, not fabricated, needed a real player bound to a real NPC first,
which this frontend also never had: `boundPlayerEntityId`/
`setBoundPlayerEntityId` keep that one choice in `localStorage` (a
per-viewer convenience with nothing in it to verify against the
simulation), and `playerIdFor` reuses a real player already linked to
that entity if one exists rather than creating a second — the
identical "search before generate" discipline `contacts.js
#findOrCreateContact` (task #104) already holds, one file over. A
"Play as" button per Population row binds it; a "Talk" button on any
OTHER open NPC's card (never your own — `interactWith` itself refuses
a player talking to themselves) calls the real dispatcher
(`POST /api/players/:id/action`, `action: 'talk-to'`) and speaks
`response.result`'s real fields.

**The on-screen scoping mechanism itself was correct and is reused,
refactored from one-MutationObserver-per-card to one shared
`MutationObserver` for the whole page.** The first version's design —
an `IntersectionObserver` per watched element, plus a `MutationObserver`
fallback for removal the observer spec does not guarantee — was sound
and is unchanged in effect (`watchOnScreen`). What changed is that the
PASSING channel now watches potentially dozens of Population rows at
once, and a `MutationObserver` per row (each independently watching
the same `document.body`) would not have been wrong, only wasteful at
real population scale — so there is now exactly one, registering a
list of `{el, voiceId, io}` and checking `el.isConnected` on any
page-wide mutation, same observable behavior, one watcher instead of N.

**Verified live, both channels, through the real running server —
not fabricated results.** Generated 23 real NPCs; read each one's live
Notoriety back (`GET /api/npcs/:id`) and found four real candidates
above the measured 65 cutoff (74, 84, 65, 70) and one well below (38).
Scrolled each into view individually with Playwright (a single big
`scrollTo` jump skips the intersecting frame for rows the jump passes
over without painting, which is a test-methodology artifact, not a
product bug — caught by first getting a confusingly low count, then
verifying with per-row `scrollIntoViewIfNeeded` calls instead):
exactly 4 `speak()` calls, one per loud NPC, zero for the quiet one.
Confirmed stop-on-leave separately: entering view speaks, scrolling
away calls `cancel()` again with no further `speak()`. For IN
CONVERSATION: bound entity 1 as "you" via `localStorage`, clicked
"Talk" on a different real NPC's open card, and got back a real
`"Oh -- hello."` (neutral tone, no real occupation or shared fact yet
between two brand-new strangers) through the actual
`POST /api/players/:id/action` dispatcher — the first real traffic
this frontend has ever sent through `talk-to`. Full suite re-run
after: 2978 tests, 0 fail, 6 cancelled, 17 skipped — unchanged, since
nothing server-side moved.

**A two-hundred-and-tenth, closing task #106 — "a real, large
objectives/checklist system (hundreds of concrete things to do)."**
Never a second, invented quest list: `server/objectives.js#objectivesFor`
is a real, computed-live read (the same posture
`tutorialMissions.tutorialProgressFor` already holds for "where am I
in this") over exactly the action types whose real validity is fully
captured by "the target exists" — and no others.

**Deliberately five, not sixty-plus.** `actions.js`'s own `ACTIONS`
registry names well over sixty verbs; most need a real, domain-
specific validity check this module would have to duplicate to avoid
listing a "concrete thing to do" that is not actually doable —
`attempt-heist` needs a crew and `heists.js`'s own real asset
threshold, `attempt-takeover` needs `control.viableTargetsFor`'s own
composition math. Guessing at validity for those would risk exactly
the kind of invented, not-really-real checklist entry this project's
whole discipline exists to catch. So this stays to five:
`talk-to`/`ask-around` (any other real, living NPC — `worldState.npcs`
already excludes the dead), `search-location` (reuses
`discovery.searchableIn` — "everywhere in this area still worth
searching" — directly, across every real community present, rather
than a second copy of its `landmark_category`/`poolFor`/`remainingAt`
filter), `accept-mission` (mirrors `missions.listMissions({status:
'available'})` exactly), and `consult-heist` (a pure, non-mutating
read, task #104's own posture).

**`consult-heist` needed a real validity check of its own, caught
before it shipped rather than after.** `heists.js#consultBeforeHeist`
throws unless exactly one of `organizationId`/`familyId` is real — so
a naive "every real organization is a valid consult-heist target"
would have produced an objective that errors on the first click for
any entity holding neither. `sponsorContextFor` reads the entity's own
real `entityOrganizationMemberships`/`familyMemberships` row first;
with neither, the function returns `null` and this module offers zero
`consult-heist` objectives — the same "honest nothing" shape task
#102's Combat-skill-has-no-field case already holds, rather than a
guess at which organization to consult as.

**"Hundreds" is not a hand-written list — it is what five real action
types, crossed with a real, populated world, actually produce.** A
fresh, empty world correctly returns `{ total: 0, objectives: [] }`;
this is reported honestly rather than padded to look fuller. A
`limit` option bounds the returned array without lying about
`total`, so a caller can page through a genuinely large list without
losing the real count.

New `GET /api/players/:id/objectives` route, same shape as
`study-sources`/`survival-status`/`tutorial-progress` — a read,
resolved off the player's own linked entity, never cached. 9 new
tests in `test/objectives.test.js` and 1 new live-HTTP test in
`test/routes.test.js`.

**This round's own file and route both moved two real, checked counts
`test/inventory.test.js` holds `VACANCY_INVENTORY.md` to** — its
stated server-file count (171 → 172 for `objectives.js`) and its
stated route count (129 → 130 for the new route, named and footnoted
the same way every other recent addition already is). Not a
pre-existing drift this round happened to surface — a direct,
expected consequence of adding a real file and a real route, updated
in the same commit rather than left for the next person's regression
sweep to catch (`test/inventory.test.js` would have failed on this
round's own change, not somebody else's).

**A two-hundred-and-eleventh, closing task #108 — "collapse-origin
lore (digital-currency grid transition, Iran/Hormuz, Haiti/Chad
troops)." Narrative only — no code changed, the same posture task
#132 ("regional cryptid/folklore landmarks... for lore") is already
scoped to.** `dev-docs/COLLAPSE_ORIGIN_LORE.md` gives the master
spec's own deliberately-unspecified collapse (§1: "the game begins
after a civilization-collapse event," no cause ever named) a real-
feeling origin, built the same way everything else in this file is:
real anchors checked directly, the invented part marked as invented
rather than blended in.

**Two of the three named anchors were already real and already in
this engine — pointed to, not re-researched.** `countryPacks.js`'s own
`israeli.warStatus`/`iranian.warStatusRef` entries already carry a
real, dated Israel-Iran war and a real Strait-of-Hormuz closure
(~20% of global oil supply disrupted, a worldwide fuel crisis) with
their own real sourcing and confidence flags; `haitian.gangCrisis2026`
already carries Haiti's own real, severe gang crisis. Chad's troops
were the one real piece this round had to check rather than assume:
WebSearch confirmed Chad committing up to 1,500 troops/police to the
UN-backed Gang Suppression Force succeeding the earlier Kenya-led
mission (March-April 2026 reporting — Reuters, AFP, africanews.com,
multiple Caribbean outlets), a real, current, citable fact this
engine's own `countryPacks.js` had not yet named.

**The fourth piece — a global digital-currency/grid collapse — was
checked and found NOT to be real, which is exactly why it is the
one invented piece of this story, said so rather than left
ambiguous.** Two separate searches (CBDC-cyberattack scenarios;
digital-currency-transition grid failure) turned up real STUDIED
RISK — IMF/BIS material on CBDC cyber resilience, a real NERC
estimate of ~60 new grid vulnerabilities a day, a real CSIS finding
that the Iran war has measurably heightened cyber threats to US
energy infrastructure — and no real event. The lore document's own
"fictional synthesis" section is built across exactly that gap: the
real cyber-threat finding is the proximate mechanism, a near-future
completed CBDC rollout (the real-world trend, taken one step past
where it currently stands) is what gives a single cyberattack
enough concentrated, load-bearing surface to take power and payment
down together.

**No calendar anchor invented for tick 0, stated as a real limitation
rather than papered over.** Nothing in `behavior.js`/`worldgen.js`
ties a tick count to a real date beyond "a tick is a day"
(`TICK_INTERVALS`'s own header); the lore document says so directly
and dates its own events only loosely ("shortly after" the real 2026
anchors above) rather than inventing a false precise mapping.

**A real, separate, future mechanic named rather than built here.**
This engine has no discoverable-lore-document mechanic at all —
`discovery.js`'s own book pools grant a knowledge FIELD, never
narrative text — so there is no existing hook to attach this document
to in-world, and building one was not this task. The lore document's
own closing section names that gap explicitly, the same restraint
this file's own recurring "declare it, do not build past what was
asked" posture (`statistics.js`'s own declared-absent entries,
`usgsImport.js`'s terrain-with-no-consumer) already holds elsewhere.

**A two-hundred-and-twelfth, closing task #109 — "stalled electric/
autonomous vehicles after the grid goes down (new mission source)."**
Real EVs and today's real commercially-deployed autonomous fleets
(Waymo, Zoox) are both electric — pairing `electric_car`/
`autonomous_car` under one real dependency (grid power, never a fuel
item) is accurate, not invented. Both join `VEHICLE_TYPES`.

**Remnant-only, the exact posture `weapons.js`'s own pistol/rifle
already hold, checked rather than assumed to need a new recipe.**
`salvage.recipeFor('electric_car')`/`('autonomous_car')` both return
`null` — a battery pack, an electric drivetrain and (for the
autonomous half) the onboard compute are not something this engine's
own materials-and-Tier model can honestly reproduce, and inventing a
recipe here would be exactly the kind of fabricated substrate this
file's own discipline exists to catch. `restoreVehicle` refuses both
explicitly, with a real, specific reason, rather than crashing on
`null.tier` — caught by writing the refusal before the first test
ran, not by a thrown `TypeError` surfacing it after.

**The real moment the grid "goes down" is `infrastructure
.failInfrastructure` actually succeeding on a real `electricity` row
— never a second, invented outage signal.** `vehicles
.gridAvailableIn(worldState, cityId)` is a real TRI-STATE read of
that row through `infrastructure.isFailed`: `true`/`false` only once
a real `electricity` row exists to ask, `null` ("unknown") for a city
with none placed at all. **Unknown is not a stall**, the same
corollary on `Number()` this file already states for `moodFor()`'s
own null-observation case — an unmeasured city's EV is not stranded
any more than an unobserved person reads as content. `vehicles.isStalled` is
`false` for every non-electric vehicle type unconditionally — a gas
car's own fuel/condition checks are the whole story, unchanged.

**`beginJourney` refuses a stalled EV/AV honestly, with its own real
reason, rather than reusing "too damaged to move at all" (the
existing condition-0 message) for a cause that is not damage.** A
fully-charged, fully-intact EV sitting in a city with no real grid is
not broken; saying so would misreport the real cause. The per-day
travel loop (task #37's own real `fuel`-per-day draw) is skipped
entirely for an electric/autonomous vehicle — declared, not invented:
there is no real city to ask mid-transit between two cities, so a
recurring day-by-day grid check would have nothing real to read
either, and there is no cited real "distance per charge" figure to
invent a second consumption model from. The one real gate is at
departure, where a real city is actually being asked.

**The new mission source is the real moment itself, not a player
action that happens to fail.** `missionTriggers
.maybeTriggerStalledVehicleMission(worldState, cityId, options)` is
called directly from `infrastructure.advanceInfrastructure`'s own
real failure loop, the instant a real `electricity` row actually
fails — the same "event-triggered mission" shape task #98 already
established, scoped here to exactly the residents this failure
actually affects. Scans the city's own real residents
(community→city join) for the first one genuinely holding a real
`electric_car`/`autonomous_car`, and offers them a real mission at
their own real home — no stranded holder, no real home to offer it
at, or a mission already open there: honestly nothing, the same
shape every other trigger in this file already holds. New
`MISSION_STALLED_VEHICLE_REWARD` in `missionVariety.js`, the identical
40 every other mission reward in that file already uses — never a
special, unjustified number for a comparable event.

**A lazy require from `infrastructure.js` into `missionTriggers.js`,
the same circular-dependency caution this project holds throughout —
checked, not just assumed safe.** `node -e` loaded all three modules
(`infrastructure.js`, `vehicles.js`, `missionTriggers.js`) together
before this shipped and confirmed no cycle; the lazy require stays
anyway, since the module that needed this caution before did not
need it until it did.

12 new tests in `test/missionTriggers.test.js` (the grid tri-state,
`isStalled` for every combination, the mission trigger's own real
scan and its honest "nothing" cases, and `beginJourney`'s own real
refusal through the real dispatcher path), 3 new in
`test/vehicles.test.js` (the remnant-only refusal, the real missing
recipe, idempotent item registration), and 1 new integration test in
`test/utilities.test.js` proving the real wiring end to end: a real
`advanceInfrastructure` electricity failure (not a hand-called
`failInfrastructure`) actually reaches the real mission trigger,
found via the same bounded-loop-waiting-for-a-real-seeded-draw shape
`test/missionTriggers.test.js`'s own disguise-find test already uses,
never a relaxed `DAILY_FAILURE_RATE`.

**A two-hundred-and-thirteenth, closing task #110 — "multi-region
worlds (so Gaza, Nepal, Brazil, Spain, Haiti, UK can all be real,
distinct, simultaneous locations)."** `migration.generateRegion`
already pushed onto `worldState.regions` rather than replacing it,
and `worldgen.js`'s own header already said `engine.WorldState` is
shared and a second `generateWorld` call APPENDS to it. So the real
gap was never "can a second region exist" — it already could, with
zero code changes, confirmed by literally calling `generateWorld`
twice in a row before touching anything. The real gap was that
nothing had ever actually DONE it, and three real places had been
quietly written as if there could only ever be one civilization in
the world, because there always had been.

**`statecraft.stateOf`/`budgetOf` answered "the first civilization" /
"every city's mean economy", and that was the correct answer for
every world this engine had ever generated — right up until a second
civilization genuinely exists, at which point it is not just
imprecise, it is wrong: Brazil's state budget has no business moving
because Haiti's cities got poorer.** `migration.civilizationOfCity`
is the fix, placed in `migration.js` beside `regionOfCity` (which it
reuses directly) rather than in `statecraft.js`, because the real join
— city → `region_id` → region → `civilization_id` → civilization — is
`migration.js`'s own substrate, not statecraft's. **Scoped to be a
complete no-op with 0 or 1 civilization**: `civilizations.length <= 1`
returns exactly `civilizations[0] ?? null`, the same answer `stateOf`
always gave, so every existing single-region world — every world this
engine has ever generated before this round — reads bit-identical.
`budgetOf` gained the same optional `civilizationId` scoping, under
the same no-op guard. `fundingFor`, `garrisonOf`, `runStatecraft` (now
resolving each city's civilization and budget INSIDE its own per-city
loop, not once for the whole world) and `describeStatecraft` all read
through the new function instead of the old one. Mutation-verified
by hand rather than only by a passing assertion: a two-civilization
fixture with a 90-economy city and a 10-economy one reads `budgetOf`
90 and 10 respectively, never the blended 50, and `runStatecraft`
funds the rich civilization's services measurably above the poor
one's from the same call.

**`media.eraReached` checked "has ANY civilization anywhere reached
this era" — the identical shape of mistake, one file over.** A
Brazilian civilization reaching `writing` would have handed a Haitian
city a bulletin channel it had not earned. Gained an optional third
`cityId` argument: omitted, or with 0-1 civilizations in the world, it
is the exact original behaviour; supplied in a genuinely multi-
civilization world, it resolves through `migration.civilizationOfCity`
and checks only that one civilization's own unlocked eras.
`availableChannels` (which already took a `cityId`) now forwards it.

**A fourth, unrelated-to-multi-region but found while reading the
exact same city→region→country chain for this round:
`weapons.regionHasTrackedMilitaryCapability` read
`region.country_key` (snake case) against a field
`migration.generateRegion` has only ever written as
`region.countryKey` (camel case).** Always `undefined`, so this
always returned `false` — `machine_gun` could never be found anywhere
in ANY world this engine had ever generated, single-region or not,
contradicting this file's own two-hundred-and-fiftieth-round claim
that it was real and tracked. The project's own test fixture
(`test/weapons.test.js`'s `placeWithChain`) built its region with the
identical wrong field name, so a green suite never exercised the real
shape `migration.generateRegion` actually produces — standing rule
24's shape exactly, the fixture agreeing with the bug instead of with
production. Fixed in both places, plus a new regression test building
the region through the REAL `migration.generateRegion` rather than a
hand-built fixture, so a future rename of either side would actually
be caught.

**A fifth, found only because this round finally tried to put Nepal
and Brazil into a region for real: `countryPacks.js` holds TWO real,
non-colliding country tables, and `generateRegion` only ever checked
one of them.** `COUNTRIES` (read through `countryFor`) and the later
`COUNTRY_PROFILES` (read through `countryProfileFor` — Japan, South
Korea, Brazil, Nepal, Spain and others, checked at that file's own
load time to never collide with a `COUNTRIES` key) are both real and
both already existed; `migration.generateRegion`'s one line reading
`countryPacks.countryFor(countryKey)` is the one real consumer, and it
never read the second table. Two of the six real locations this task
names directly — Nepal, Brazil — silently resolved to no real country
data at all, every field `null`, through the one real path a player
would ever see them through. This is the twenty-first standing rule's
own shape again: a second real table, validated against the first for
collisions, and the one real consumer never updated to read it.
Fixed with a one-line fallback (`countryFor(key) ??
countryProfileFor(key)`), safe precisely because the load-time
collision check already guarantees the two lookups can never both
return non-null for the same key.

**No new mechanic was invented, and none was needed.** A real,
distinct, simultaneous multi-region world is `worldgen.generateWorld`
called once per real region — its own seed, its own `countryKey`, its
own `regionName`/`civilizationName` — against the same shared
`engine.WorldState`, which the file already supported appending to.
Diplomacy, trade or conflict BETWEEN regions is real, separate, future
work, named here rather than silently started: this round is the
floor every such feature would need under it, not those features
themselves. `test/multiRegion.test.js` is the integration point: six
real, named, distinct locations (Gaza via `israeli` — carrying this
engine's own real, current Gaza-war `conflictLevel` — Nepal, Brazil,
Spain, Haiti via `haitian`, and the UK via the real `english` ACS
ancestry key, since `countryPacks.js` has no single unified
"united-kingdom" entry for the same reason `ancestryPacks.GROUPS`
splits the UK's own nations), built in one world, with no id
collisions, each resolving to its own real civilization and its own
real country facts, and a real `advanceTick` running cleanly across
all six without crashing. Six new tests in `test/statecraft.test.js`,
three in `test/media.test.js`, one in `test/weapons.test.js`, one in
`test/country-packs.test.js`, and the five in `test/multiRegion.test.js`
itself.

**Found and fixed before it shipped: the first version of
`test/multiRegion.test.js` called the real generator once per test
function rather than once for the whole file, and silently
accumulated every earlier test's cities and civilizations into the
next one's assertions — `engine.WorldState` is one shared singleton,
exactly the trap `test/worldgen.test.js`'s own header already
documents.** The fix is that file's own established idiom: build the
real multi-region world exactly ONCE at module scope, before any
`test()` runs, and scope every assertion to the specific ids each
`generateWorld` call actually returned rather than to
`w.cities`/`w.regions`/`w.civilizations` wholesale.

**A two-hundred-and-fourteenth, closing task #111 — "real government/
religious/military role hierarchies per system type (structure, not
named real people)."** The real gap was not an absence of any
hierarchy at all — `server/subGovernment.js` (task #46) already gave
every ordinary organization a real sub-leader tier
(`lieutenant`/`council_member`/`deputy`), gangs already had §14's own
named command tiers (`membership.GANG_HIERARCHY`), and governments
already had a real cross-SCOPE ladder
(`mayor_npc_id`/`governor_npc_id`/`head_of_state_npc_id`, the fifty-
sixth standing rule's scoped elections). The gap was narrower and
easy to miss: `currentSubLeadersOf`'s own dispatch was a bare binary
— `isGang(organization) ? GANG_COMMAND_TIERS : SUBGOVERNMENT_ROLES` —
so a `religion` organization's sub-leaders were being called
`lieutenant`s and a `military` organization's `deputy`s, the identical
generic list applied to every non-gang `organizations.type` with no
distinction at all. `council_member`/`deputy` happen to fit a
government reasonably well — `worldgen.js`'s own real "City Council"
organization already uses `council_member` — which is exactly why the
mismatch for the other two went unnoticed: one of the three fell
through to a list that happened to make sense anyway.

**Three new real vocabularies, dispatched by `organizations.type`,
each flagged interpretive the same way `SUBGOVERNMENT_ROLES` itself
already is — no single document fixes an exact list for any of the
three, but every term is real and attested, never invented.**
`GOVERNMENT_ROLES` keeps `deputy`/`council_member` and adds `clerk` (a
real, nearly universal municipal office, administrative staff below
the elected tier). `RELIGIOUS_ROLES` is `['elder', 'deacon']` — `elder`
chosen specifically because it is the one real term that generalises
across traditions (a council or body of elders exists in some form in
Christian, Jewish and Muslim congregational governance, and is also a
real LDS priesthood office, task #159's own Mormon archetype),
`deacon` named honestly as the narrower, specifically Christian term
it actually is rather than smoothed into a false universal.
`MILITARY_ROLES` is `['officer', 'non_commissioned_officer']` — the
one real structural split every modern military shares, deliberately
stopping short of any one country's specific rank names, which stays
task #180's own separate job ("full real military rank/branch
taxonomy").

**`subLeaderRolesFor(organization)` is the one real dispatch point,
read by both functions that used to each make their own
decision.** `currentSubLeadersOf` now calls it instead of its old
inline ternary, and `assignSubLeaders` now validates a requested role
against THIS organization's own real vocabulary rather than always
checking against the flat ordinary-organization list regardless of
type — a `government` previously validating against the right list by
coincidence, a `religion` or `military` organization previously
validating against the wrong one outright. `subGovernmentCoverageOf`
and `organizationCohesionOf` take no code change at all, because
both already go through `currentSubLeadersOf` rather than reading a
hierarchy directly — confirmed with a new integration test rather than
assumed from the call graph.

9 new tests in `test/subgovernment.test.js`: the three vocabularies
are real and distinct from each other and from the generic and gang
lists; the generic fallback still holds for business/club/corporation/
tribe; the gang branch still takes precedence over any type-based
list (checked for both a real `type: 'gang'` and the `isFaction`
reading `membership.isGang` also honours); a real religious
organization accepts `elder` and refuses a government or gang role by
name; a real military organization's `officer`/`non_commissioned_
officer` round-trip through `currentSubLeadersOf`; a real government
organization keeps its two already-sensible roles and gains the new
`clerk`; and the coverage/cohesion integration check above. One
pre-existing test's own regex (`/not a real sub-government role/`)
was updated to match `assignSubLeaders`'s now more accurate error
text (`/not a real sub-leader role/`), since the old wording was
itself a symptom of the one-vocabulary assumption this round closes.

**A two-hundred-and-fifteenth, closing task #112 — "boats/watercraft
as a real vehicle type + per-region weaponry/vehicle inventory
access" — and it found the SAME real bug (task #110's own fix) sitting
unfixed one file over, exercised for the first time by the very
multi-region substrate task #110 built.**

**Boat is a real, producible watercraft, the same shape
`car`/`motorcycle`/`scooter` already take, deliberately not remnant-
only like the electric pair.** `vehicles.VEHICLE_TYPES` gained `'boat'`
and `KM_PER_DAY_BY_TYPE.boat = 250` (a cited ~20mph outboard cruising
speed over an 8-hour day, flagged interpretive the same way the rest
of that table already is). `salvage.PRODUCTS.boat` is
`{ category: 'transport', origin: 'producible' }` and
`salvage.RECIPES.boat` is `{ scrap_metal: 10, rubber: 2 }` — real
relative-complexity scaling against the other three (more metal than
a car's body panels, because a hull IS the whole vehicle, but
genuinely no glass or wire, since an ordinary boat has neither a
windshield nor dashboard electronics). `discovery.js`'s own
`'port-terminal'` pool gained `transport` to its item categories, so
a boat is findable at the one real place it would actually be docked.

**Gated on real water-landmark presence at BOTH ends of a journey, a
narrower, different real question from the already-DECLINED river-
adjacency PROPERTY-VALUE mechanic (task #82).** `vehicles.
waterAccessIn(worldState, cityId)` reads whether a city has a real,
already-placed `river`/`lake`/`port-terminal` landmark
(`landmarks.js`'s own `KEY_BUILDING_TYPES`) — reusing the identical
real fact task #82's decline left alone, for a different real
consumer (travel ELIGIBILITY, never what a nearby home is worth).
`travel.js#beginJourney` refuses a `vehicleType: 'boat'` journey
outright, with its own distinct message, when either the origin or
the destination city has no real water landmark — checked before the
distance/day computation, the same early-refusal shape every other
vehicle check in that function already takes.

**The second half of the task — "per-region weaponry/vehicle
inventory access" — turned out not to need a new mechanism at all. It
needed task #110's own real per-region substrate actually EXERCISED
against a real weapon check, and doing that found a real bug the
multi-region test file itself (`test/multiRegion.test.js`) had not
yet exercised.** Building a test that places a real government-
building in each of the six real regions task #110's own fixture
builds, and checking `weapons.regionHasTrackedMilitaryCapability`
against each one's real, already-resolved `countryKey`, found that
Brazil and Spain both answered `false` despite both carrying a real,
cited `militaryExpenditurePctGDP` in `countryPacks.js`'s own
`COUNTRY_PROFILES` table.

**The cause is the identical bug task #110's own thirteenth standing-
rule-shaped fix already closed once, in a different function reading
the same two-table split.** `migration.generateRegion`'s country
resolution was fixed to fall back from `countryFor` to
`countryProfileFor` when task #110 found Nepal and Brazil resolving to
`null`. `weapons.regionHasTrackedMilitaryCapability` reads the exact
same `countryPacks.js` module, for the exact same reason (is there a
real, tracked figure for this region's country), and had never been
given the same fallback — `countryFor('brazil')` returns `null`
because `brazil` lives only in `COUNTRY_PROFILES`, so this function
had been silently answering `false` for every `COUNTRY_PROFILES`-only
country's `machine_gun` discoverability, in every world, since the
function was written — standing rule 21's "two disagreeing/unread
tables" shape, found this time by a test that actually iterates every
real country a world can be built from rather than one hand-picked
`'russian'` fixture. Fixed the identical way:
`countryPacks.countryFor(region.countryKey) ?? countryPacks.
countryProfileFor(region.countryKey)`.

**New tests, not a new dataset.** `test/vehicles.test.js` (boat
crafting, `kmPerDayFor`/`restoreVehicle` parity with the other three
producible types, `waterAccessIn` against a hand-built fixture),
`test/travel.test.js` (three `beginJourney` boat tests: refuses with
no water at the origin, refuses with no water at the destination,
succeeds and uses the real boat pace with water at both), `test/
weapons.test.js` (a direct regression test building a region through
the real `migration.generateRegion(..., { countryKey: 'brazil' })`
rather than a hand-picked tracked country), and two new tests in
`test/multiRegion.test.js` itself that tie both halves of this task
directly to task #110's own six real regions: real per-region
`machine_gun` discoverability (true for Israel/Brazil/Spain/the UK,
false for Nepal/Haiti, checked against `countryPacks.js`'s own real
figures) and real per-region `waterAccessIn` (one region's own placed
landmark never leaking into another's).

**A two-hundred-and-sixteenth, closing task #113 — "real art/historic/
religious artifacts as collectible items, anchored at the Saint Louis
Art Museum ('art historic path')" — and it is the eleventh standing
rule's own shape found a third way: a real column, a real caller, and
a result that was never actually differentiated.**

`discovery.js`'s own header already names the real gap this closes:
`missions.generateArtifact`'s `location_id` had been a real column
since the schema was written and no caller had ever passed one, fixed
once already (task #101's own close) so a find finally remembers
WHERE it came from. What it still did not do, until this task, is say
anything true about WHAT it is: every artifact found anywhere in this
engine — at the real, named Saint Louis Art Museum
(`data/st-louis.landmarks.json`) or at an anonymous mosque — carried
the identical generic `relic of <category> <id>` template, and
`era`/`rarity` were always `null`, since `discovery.js`'s own artifact
branch never passed them either.

**Three real, cited vocabularies, dispatched off the one field every
artifact already stores (`origin`), never a second stored field —
standing rule 3's own discipline.** `ART_DEPARTMENTS` is the Saint
Louis Art Museum's own real, published collection-department structure
(ancient art; Arts of Africa, Oceania and the Americas; Asian art;
European art; Islamic and South Asian art; modern and contemporary
art; American art; decorative arts and design) — a real department
NAME, deliberately never a specific named real artwork, because SLAM's
actual holdings are the real property of a real institution and
claiming one specific piece was "found" and carried off would
misrepresent a real museum's real collection, a different and worse
kind of claim than any other real-data source this project cites.
`RELIGIOUS_ARTIFACTS_BY_CATEGORY` is a real, generic, widely-documented
object per tradition (crucifix/rosary for a church, Quran/prayer rug
for a mosque, Torah scroll/menorah for a synagogue, prayer beads/
incense burner for a temple, Masonic apron/compass-and-square for a
masonic-building) — the same per-tradition posture
`occupations.CLERGY_TITLES` and `subGovernment.RELIGIOUS_ROLES`
already hold, never a named real relic belonging to any one real
congregation. `HISTORIC_ARTIFACT_NAMES` is flagged interpretive, the
identical honest-default posture `FINDS_PER_SIGNIFICANCE` itself
already takes, for the four remaining `pool.artifacts` categories
(`historic-site`, `monument-memorial`, `theater-concert-hall`,
`cave-system`) no document names a specific real artifact for.

**`artifactTypeFor` is the real three-way split "art/historic/
religious" actually asked for, derived rather than stored**: `art` for
`art-museum`, `religious` for the five religious categories above,
`historic` for the rest — computed on demand from the artifact's own
`origin`, the same posture this file's own third standing rule
mandates for every other computable rollup. `rarityFor` closes the
other half of the same gap: `rarity` is read off the landmark's own
already-real `landmarks.significanceOf` (a flagged-interpretive band,
the same honest-default posture every other band in this registry
takes) rather than left `null`, and `era` is `'pre-collapse'` —
`VACANCY_POSTGRESQL_SCHEMA.sql`'s own comment on that column, never
invented here.

**A real, named landmark's own `properties.name` (task #21's own
column) is used in the artifact's name when it has one** — the Saint
Louis Art Museum's own found artifacts read "a `European art` piece
from the Saint Louis Art Museum collection," not a bare category
phrase — falling back to the honest category phrase for an anonymous,
unpacked landmark, the identical fallback the old generic template
already used.

7 new tests in `test/discovery.test.js`: a real SLAM-style department
name (never the old `relic of` template), all five real religious
object vocabularies round-tripping through their own category, the
real three-way historic/art/religious split holding across every
`pool.artifacts` category, `era`/`rarity` actually set (checked at all
three rarity bands), `artifactTypeFor`'s own completeness over every
`pool.artifacts` category, and a real, named landmark's own
`properties.name` actually appearing in the found artifact's name.
Caught one mistake in my own first draft of the rarity test before it
shipped: calling `discovery.search(...)` as a side-effecting expression
INSIDE `Array.prototype.find`'s predicate on `w.artifacts`, which is
still empty at that point, so the predicate never runs and `.find`
returns `undefined` immediately — the fix is to call `search` first
and store its result, then find the artifact by that result's own id.

**A two-hundred-and-seventeenth, closing task #114 — "nationwide
natural/built landmark duplication (Lake of the Ozarks, Meramec/
Missouri rivers, Kansas City SubTropolis, small MO/Southern IL towns,
dams, bridges)" — and it is the real demonstration that
`landmarkPacks.js`'s own claim, "St. Louis is the worked example, not
a special case," was true and had never actually been exercised: a
second real pack, over the identical real reader, with zero code
change to make it work.**

**Three real additions to the existing St. Louis pack, and three
genuine distance-based declines, both checked rather than assumed.**
The Meramec River is real and genuinely distinct from Meramec Caverns
already in that pack (the cave is named for the river, not the other
way round) — added as `river`, no `area`, the same too-large-for-one-
neighborhood treatment the Mississippi/Missouri Rivers already have.
Chain of Rocks Bridge (a real, historic former Route 66 Mississippi
crossing, now pedestrian/bicycle-only) closes "bridges" as a second
`notable-bridge` alongside Eads Bridge. The World's Largest Catsup
Bottle (Collinsville, IL — a real, NRHP-listed 1949 water tower) is
the real small-Southern-Illinois-town example this task asked for,
added as `monument-memorial` at the low end of that category's
significance band, since it is a regional roadside curiosity rather
than Gateway-Arch-scale. Lake of the Ozarks, Bagnell Dam and Kansas
City are all real too, and all genuinely too far from St. Louis to
honestly belong in that pack — the identical "its own distinct
region entirely" reasoning that already kept Lincoln University (130
miles) out, re-applied here to three places at 160-250 miles.

**`data/missouri-statewide.landmarks.json` is the new, second real
pack — the literal "nationwide duplication" this task names, not a
St. Louis extension.** Seven real landmarks: Lake of the Ozarks
(`lake`); Bagnell Dam, the real hydroelectric dam that created it; a
real, named Kansas City row (SubTropolis, Union Station Kansas City,
the National WWI Museum and Memorial, Arrowhead Stadium); and the
Mark Twain Boyhood Home & Museum in Hannibal, MO, closing "small MO...
towns". No coordinates are asserted anywhere in this pack — none were
confirmed with the same direct-source confidence the St. Louis pack's
own three `seedDemoData.js` coordinates carry, and inventing a number
would repeat the exact mistake that pack's own note exists to avoid.

**`dam` is a new, real `landmarks.js` category, not folded into
`river`/`lake`** — a dam is a built structure a river or lake sits
behind, genuinely distinct from either (a lake can be natural; a dam
never is). `propertyType: 'commercial'` is checked, not assumed:
Bagnell Dam, the worked example this task names, is privately owned
and operated by Ameren Missouri, a commercial utility, not a
government body — a federal Army Corps dam would genuinely be
`government`, but that is not the universal case this one real,
named example actually is. Kansas City SubTropolis (a former
limestone mine beneath Kansas City, leased as real warehouse/office
space) is categorized `distribution-center`, the closest real fit
among this engine's hero categories for leased industrial space — the
same "closest real fit, stated" posture `casino`/`port-terminal`
already hold elsewhere in this registry, named here rather than left
implicit.

**`world-layer/exportRegion.js`'s own duplicated `KEY_CATEGORIES`
list was updated to add `dam` too**, closing `test/landmark-packs
.test.js`'s own drift-prevention assertion ("world-layer's exported
Key matches this engine's Key, exactly") — the identical boundary this
project already holds for every other category added to `landmarks.js`
since that cross-check was written. Two other pre-existing tests
asserted exact category counts (`landmarks.test.js`'s "forty-one" and
`discovery.test.js`'s "sixty" poolless-category total) and both needed
updating to "forty-two"/"sixty-one" — not drift, the honest consequence
of adding a genuinely new category rather than reusing an existing one.

4 new tests in `test/landmark-packs.test.js`: the new pack validates
and is honestly labelled `source: 'sample'`; a world built from it
places both SubTropolis and Bagnell Dam in their own real area; and
`dam` is confirmed to be a real, registered Key category genuinely
distinct from `river`/`lake`.

**A two-hundred-and-eighteenth, closing task #115 — "St. Louis's
downtown MLS stadium (Energizer Park, formerly CityPark) missing from
landmark data" — and it is a plain gap, named and closed, with one
honest naming correction folded in rather than repeated.**

St. Louis CITY SC's real home stadium, downtown (Chouteau's Landing/
Downtown West, adjacent to Union Station), was genuinely absent from
`data/st-louis.landmarks.json` despite the pack already carrying The
Dome at America's Center and Francis Olympic Field as its other two
`stadium-arena` rows. Added under its CURRENT real name, Energizer
Park — the stadium opened in 2023 as CITYPARK, its real original
name, and was real-world renamed after a 2024 naming-rights deal with
Energizer Holdings. The request itself named it "Energizer Park,
formerly CityPark," and the honest move is to add the real, current
name as the one row rather than also adding a second row under the
stale original name, which `test/landmark-packs.test.js`'s own new
assertion checks directly (`'CityPark'` must NOT also appear as its
own row).

**A two-hundred-and-nineteenth, closing task #116 — "real public
transit (MetroLink)... missing malls... Galleria, Chesterfield
outlet... a systematic checklist of landmark categories per city" —
and the checklist half of the ask was already real and already built,
never rebuilt a second time.**

`server/landmarkPacks.js#describePack` has carried `missingCategories`
since the twenty-first standing rule's own world-layer integration —
it was simply never RUN against the St. Louis pack and read as a real
gap list before now. Run directly against the pack as it stood before
this task, it returned 32 missing categories. Checked individually
against `landmarks.RETAIL_CATEGORIES` rather than assumed: 19 of the
32 (`hardware-store`, `clothing-store`, `grocery-store`, `pharmacy`,
`sporting-goods-store`, `electronics-store`, `auto-parts-store`,
`bookstore`, `gun-store`, `department-store`, `discount-store`,
`restaurant`, `big-box-store`, `car-lot`, `car-wash`, `bank`,
`gas-station`, `liquor-store`, `nursing-home`) are ordinary retail
this pack correctly never names individually — exactly the invariant
`test/landmark-packs.test.js`'s own "a real register holds no
hardware stores" test already asserts, not a gap the checklist is
flagging. The other 13 (`prison`, `mosque`, `synagogue`, `temple`,
`school`, `private-school`, `other-distinctive-feature`,
`fire-station`, `ems-station`, `ranger-station`, `dam`,
`foster-care-home`, `job-corps-center`) ARE real Key-category gaps in
this specific pack — `dam` already has its real worked example
(Bagnell Dam) correctly placed in the separate Missouri-statewide pack
rather than forced into an urban St. Louis neighborhood, and the other
twelve are named here as a stated gap for a future round rather than
rushed into this one unresearched.

**MetroLink is real and checked directly rather than assumed from
memory** — Bi-State Development's St. Louis light-rail system, 38
stations across two lines (Red, Blue). MetroLink Civic Center Station
(Downtown, opened 31 Jul 1993, served by both lines, a real
multimodal hub) and MetroLink Delmar Loop Station (University City,
opened the same day, Red Line only, serving the real Delmar Loop
entertainment district) are added as `train-station` — the same
honest category Union Station already uses for a structurally
different kind of real rail facility (light rail, not Amtrak
intercity service), rather than inventing a second category for the
distinction.

**The two named malls are real and resolved by checking, not
guessing.** The St. Louis Galleria is real, in a new "Richmond
Heights" area, and is NOT an outlet mall — confirmed directly before
adding it, since the request's own phrasing could have been read
either way. "Chesterfield outlet" resolved to St. Louis Premium
Outlets (Simon Property Group, 18521 Outlet Boulevard, opened 22 Aug
2013, ~90 stores) in the pack's existing "Chesterfield" area. A
second, competing outlet mall opened in the same Chesterfield Valley
the same year (reported at the time as Taubman Prestige Outlets) is
real but was NOT added as its own row, since no reliably current name
for it was found in this pass — named as a stated gap rather than
guessed at.

2 new tests in `test/landmark-packs.test.js`: the four new real rows
are present under their real names and real categories, and
`describePack`'s own output is asserted to split cleanly into
RETAIL_CATEGORIES-vs-not, with `mall`/`train-station` confirmed off
the missing list as a regression guard.

**A two-hundred-and-twentieth, closing task #120 — "direct-reuse
mission-variety batch 2 (community structure/territory/diplomacy/
policing/betting)... a real local law-making mechanic" — and it split
the same way batch 1 did: most of the five routed to a verb that was
already real; one did not, and got one.**

Checked each of the five against the real engine first, the same
discipline `missionVariety.js`'s own header already names for batch 1
and for business/drug/extortion:

- **Community structure needed no new verb at all.**
  `subGovernment.assignSubLeaders` turned out to be a BATCH
  convenience over the IDENTICAL real primitive `assign-role` already
  calls (`leadership.assignRole`), not a second command path — so
  `offerCommunityStructureMission` names a real, currently-uncovered
  sub-leader slot in the citizen's own LED, non-gang organization
  (`subGovernment.requiredSubLeadersFor` above `currentSubLeadersOf`'s
  count) and points at `assign-role`, which already exists.
- **Territory** reuses `control.viableTargetsFor`, scale `'community'`
  — the identical real mechanism `offerExpansionMission` (task #124)
  already uses for scale `'property'` in a NEW city — restricted here
  to the organization's OWN home city instead, the real difference
  between growing dominance where a tribe already has a foothold
  (tasks #48/#49) and reaching a city it does not.
- **Diplomacy** reuses `call-meeting`, purpose `'negotiate'` — the one
  purpose in `meetings.js`'s own `PURPOSES` table whose outcome
  depends on real existing history (`contested: true`). The real
  opportunity named is the resident of the citizen's own community they
  have the HIGHEST real `relationships.conflict` against — the
  identical field `crime.js`'s own escalation mechanism already reads
  and moves — never a mission about a relationship with no real
  friction.
- **Betting** reuses `place-street-bet`
  (`loanSharking.placeStreetBet`) — names a real bookie (a real gang
  member whose real tier, `membership.gangTierFor`'s own live-trait
  computation, lands on `'soldier'` or `'associate'`, checked per
  candidate inside a try/catch around `operatorGangFor` rather than a
  second, looser tier re-derivation) and two other real residents to
  bet on.
- **Policing did need a real new verb.** `policing.investigate`'s own
  header already named this gap directly — "Exported so a scenario or
  a player action can close one directly" — and `grep -rn
  "policing\." server/actions.js` returned nothing. `investigate-
  incident` (new, `engine.investigateIncident`) is that player action,
  gated on the actor holding a real, active officer post
  (`employmentRecords.position === 'officer'`, the identical real
  vocabulary `roguePolice.js#localOfficersOf` already reads for "a real
  officer... in this specific community") — never a looser gate that
  would let anybody investigate a case. `offerPolicingMission` names a
  real, genuinely uninvestigated incident in the citizen's own
  community for exactly that real officer.

**The "real local law-making mechanic" is the same shape as policing's
gap, one level up: the automatic mechanism was already real, and only
the player's own hand on it was missing.** `politics.enactLaw`/
`repealLaw` have been real since the seventh standing rule's own
legislation pass — `runLegislation`'s own tick-driven draw already
calls them, city-scoped, every real `LEGISLATION_INTERVAL_TICKS` — but
nothing let a human leader holding a real government seat act on their
own authority directly. `enact-law`/`repeal-law` (new, leader-only —
a citizen holds no government seat to legislate from) are that hand,
and both gates are the IDENTICAL real jurisdiction check
`runLegislation` itself already applies through `politics
.scopeCitiesOf`, never a wider one just because a person rather than a
draw is asking: the actor must actually lead the named real government
organization (`organizations.leader_id`), and a law naming a real city
must be a city that government's own real scope actually covers — a
law with no named city requires a real civilization-scoped government,
the same rule the automatic draw already follows for a world-wide law.
`repeal-law` reads the SAME jurisdiction off the law's own stored
`jurisdiction_city_id`, since the schema's `laws` row carries no
government-of-origin column to check against instead.

9 new tests across `test/missionVariety.test.js` (the five new
`offer*Mission` functions, mostly reusing `test/missionVariety.test
.js`'s own established isolated-world / `engine.WorldState` fixture
conventions) and `test/actions.test.js` (the three new verbs, live-
verified end to end through the real `engine.dispatchAction`, the same
"live-verified through the real dispatcher, not just the module"
discipline the forty-eighth standing rule already established) — plus
the three new real verb names added to that file's own hardcoded
`REQUIRED_VERBS` drift-prevention list, the honest consequence of three
genuinely new verbs rather than drift.

**A two-hundred-and-twenty-first, closing task #123 — "camera/
surveillance mission (install, disable, or exploit)" — and it is a
genuinely new mechanic, not a reuse, because `statistics.js`'s own
declared gap (`camera_coverage`: "no camera, sensor or observation
device exists anywhere in the schema") confirmed directly, by grep,
that nothing to reuse existed.**

**Three real verbs, not one mechanism wearing three names, because
the real authorization genuinely differs by who is doing which.**
`server/surveillance.js` is new: `installCamera` is the DEFENSIVE
half — the real owner/occupant/staff member of a property (gated on
the identical `property.canLock` authorization `lockProperty` already
requires) wires one up at their OWN place, and only while actually
holding a real, un-equipped item consumed on use
(`inventory.take`). `disableCamera` is the INTRUSION half and
deliberately carries NO ownership check — the entire point is
defeating someone else's installed defense before a heist, never only
ever your own. `exploitCamera` is the OTHER intrusion half, and it is
a DIRECT reuse of `heists.stakeOut` rather than a second, parallel
intel mechanism: hijacking a target's own installed, still-functioning
camera produces the identical real `{entityId, targetOrganizationId,
tick, defense}` stakeout record a human stakeout already produces, no
ownership check either, for the identical reason `disableCamera` has
none.

**The install/disable split was nearly built backwards, and catching
it before writing the code is the finding worth keeping.** A first
pass gated both `installCamera` AND `exploitCamera` on real ownership
— which cannot work, because a crew exploiting a RIVAL's camera to
plan a heist against that rival, by construction, holds no ownership
claim on the rival's own property. Re-reading `heists.stakeOut`'s own
header ("Real, immediate information, not a hidden roll") settled it:
`exploitCamera` is the hijack-the-enemy's-own-eyes half and needs
NO ownership, same as `disableCamera`; only `installCamera` — wiring up
your OWN place — is the one with a real ownership gate. Found before
any code was written, not after a test failed.

**The item follows `media.js`'s own precedent, not `items.js`'s fixed
seventeen-item list.** `items.js`'s own header states the list is
closed by design — "No item is invented here. A world that wants more
supplies them through `worldState.barterItems`" — so
`registerSecurityCamera` is the identical idempotent-by-name
registration shape `media.registerWalkieTalkie` already established,
called through the engine wrapper on first real use rather than at
generation, same as that one.

**`has_camera` is in-memory-only, the same posture `merchandise_taken`/
`discoveries_taken` already carry, not the real schema column `locked`
is.** Checked directly against `VACANCY_POSTGRESQL_SCHEMA.sql` before
adding it — no column exists, same declared limitation this file
already carries for several other per-property fields.

**A real, bounded, additive consequence, not flavor text.**
`heists.targetDefenseOf`'s own header already states its camera term's
whole justification: "install"/"disable" need real mechanical weight
on a later heist's detection/success odds, or they are cosmetic. Each
of a target organization's own operated properties with
`has_camera === true` now contributes `0.1`, summed with the existing
guard term (`guards * 0.15`) under the SAME `Math.min(1, ...)` cap —
checked directly against the file's own pre-existing exact-value test
(`targetDefenseOf: counts only this organization's own real, active
guards/enforcers`) before writing the change: its `undefended`
organization fixture has no properties with `has_camera` set, so the
addition is purely additive and the existing test's exact `0` assertion
was unaffected, confirmed by running it unchanged, then adding a second
test for the new, combined term.

25 new tests: `test/surveillance.test.js` (new, 10, the module's own
real authorization/consumption/reuse/refusal behavior), a new exact-
value test in `test/heists.test.js` for the camera term in
`targetDefenseOf`, 11 new tests across `test/missionVariety.test.js`
(three new `offer*Mission` functions — install/disable/exploit, each
reading the identical real precondition its own verb re-checks, never
a looser gate), and 3 new tests in `test/actions.test.js` (the three
new verbs, live-verified end to end through the real
`engine.dispatchAction`, including the full install → exploit →
disable → re-exploit-refused sequence on the same real property) —
plus the three new real verb names inserted alphabetically into that
file's own hardcoded `REQUIRED_VERBS` drift-prevention list.

**A two-hundred-and-twenty-second, closing task #126 — "trait growth
from real actions (combat/exercise), not just passive habits" — and it
is narrower than it reads, because most of what it names was already
real.** `traitDrift.js`'s own `EXERCISES` table already grows real
traits from `work`/`rest`/`eat`/`gathering`/`compete`/`sparring` —
"exercise" in the broad sense this task names (building Endurance by
working, Strength by eating, Speed/Coordination/Stamina by competing)
has been real since the training/cohesion loop closed task #17. The
genuine gap, found by checking every real combat ACTION against the
one real WRITER `sparring` grows from (`behavior.reinforceHabit`,
called from exactly one place, `engine.js#resolveContest`'s own combat
branch): two real combat mechanisms called `contest.js` directly and
never once reached it.

- **`server/groupFights.js` (task #117's own group combat) read
  `contest.rateEntity`/`winProbability` directly and never called
  `resolveContest` at all** — so every real gang war this engine has
  ever run taught its fighters nothing, no matter how many times they
  fought. Fixed by reinforcing `sparring` directly via `behavior
  .reinforceHabit` (the identical module-level call `competition.js`'s
  own `compete` habit already uses, rather than requiring `engine.js`
  back) for the winning side and every surviving loser in
  `resolveGroupFight`, and for a surviving re-entrant in
  `continueFight` — never for anyone who dies in the same round, since
  there is nobody left to practise. An intervened fight (stopped before
  anyone was hurt) reinforces nobody either, for the identical reason:
  nobody actually fought.
- **`applyHold` (task #136's real choke/knee/punch pressure bar) wraps
  a deliberately pure function** — `contest.js#resolveHold`'s own
  header says so, because `verifyHold` depends on re-deriving the
  identical trace from the recorded seed rather than the live world —
  so any real consequence has to live in the `engine.js` wrapper, the
  same seam `resolveContest` already uses for its own reinforcement.
  Fixed there: both holder and victim are reinforced on a real result
  (grappling teaches whoever is on either end of it), and never on the
  `null` `resolveHold` already returns for an unrated entity.

Both fixes reuse the exact real magnitude (`2`) `engine.js`'s own
`SHOWDOWN_SPARRING_REINFORCEMENT` already uses for a one-on-one
contest — a group brawl or a hold is not a bigger lesson than a duel,
just a different shape of the same one, and inventing a second number
for either would be asserting something nobody measured. 4 new tests
across `test/group-fights.test.js` and `test/contest-hold.test.js`.

**A two-hundred-and-twenty-third, closing task #131 — "Act 2
'government return' storyline (data-center grid, government coin,
bunkers, capital retake, second conflict)" — and the finding that
shapes it is the inverse of the usual one in this file: every beat
named already has a real, generic mechanism behind it, checked before
writing a line of narrative.** `dev-docs/GOVERNMENT_RETURN_LORE.md` is
task #108's own sequel, same posture (narrative only, nothing in
`server/` reads it, §9's firewall intact). Four of five beats resolve
through a mechanism this engine already runs generically — data-center/
grid restoration is `infrastructure.advanceInfrastructure`'s own real
repair cycle; capital retake is `control.attempt` at the real,
already-supported `'city'` scale (no `is_capital` field invented,
since nothing would read one); second conflict is the unmodified real
`resolveGroupFight`/`authority.js` regime mechanism every other
contested takeover already runs through. The fifth — "government
coin" — is declared rather than built: `grep -n "currency\|'coin'"
server/economy.js server/barter.js` returns nothing, this engine's
whole economy is savings/assets/debt and barter, and inventing a
currency-issuance mechanic to match a narrative label would be the
thirty-third standing rule's own mistake repeated ("a real fact put
to a use nothing licenses," here inverted to "an invented mechanic
dressed as a real one"). Bunkers stay deferred to task #181 by name,
not duplicated — the twenty-first standing rule's own "two
disagreeing answers" trap, avoided before it could happen. No code
changed; no new tests, the identical consequence task #108 already
recorded for the identical reason.

**A two-hundred-and-twenty-fourth, closing task #132 — "regional
cryptid/folklore landmarks (Bigfoot, Mothman, Jersey Devil, etc.) for
lore" — and its own wording already scopes it narrative-only, the
identical posture tasks #108 and #131 already hold, named explicitly
so a future pass does not mistake the lack of code for an
oversight.** `dev-docs/CRYPTID_FOLKLORE_LORE.md` covers four real,
documented regional folklore phenomena — Momo (Louisiana, MO, 1972,
the one with a direct real tie to this engine's own St. Louis/Missouri
worked example, though outside `data/st-louis.landmarks.json`'s own
generated bounds), Mothman (Point Pleasant, WV, 1966-67), the Jersey
Devil (NJ Pine Barrens, documented since the 18th century with a real,
dated 1909 sighting panic), and Bigfoot (named as a region rather than
a single incident, the honest shape of its real, century-spanning,
national sighting record). The one claim held throughout and stated
once rather than left ambiguous: the sightings, press coverage,
museums and tourism are real, documented human culture; the creatures
themselves are never asserted as real animals. No code changed, no
new landmark category or row, no new tests.

**A two-hundred-and-twenty-fifth, closing task #134 — "physical
telephone item + per-community restoration (not just a world-era
gate)."** `media.js`'s own `telephone` entry had been gated since it
was written on a single flat `eraReached(worldState, 'electricity')`
boolean — real the instant ANY civilization anywhere reached that
era, which is not what a telephone call actually needs: a real phone
at each end, and a real local exchange. Removed from
`DIRECTED_CHANNELS`/the era ladder entirely (the identical "left the
era ladder entirely" move `WALKIE_TALKIE_CHANNEL` already made) and
replaced with `canUseTelephone`, gated on two real things:
`property.js`'s new in-memory-only `has_telephone` field (same posture
as `has_camera`, task #123 — a phone is wired to a BUILDING, the real
distinction from a held item like `walkie_talkie`, read off
`npcs.home_property_id`, already real and already set by `worldgen`)
at BOTH ends, and `telephoneReachIn`'s own real, per-CITY check of
`infrastructure.js`'s existing `electricity`-type rows actually
existing and not fully failed — the real, historical fact that a
classic analog landline is powered from the exchange, not the
household, is what justifies reading the city's own grid infrastructure
rather than the caller's own home power. `installTelephone` is the
identical real authorization-plus-consume-on-use shape
`surveillance.installCamera` already holds, registered through
`worldState.barterItems` the identical idempotent way
`registerWalkieTalkie`/`registerSecurityCamera` already are. New
`install-telephone` player verb. 2 of the file's own pre-existing
tests asserted the old era-ladder behavior directly and were rewritten
to the real new one, rather than left to quietly contradict it; 7 new
tests across `test/media.test.js` and `test/actions.test.js`.

**A two-hundred-and-twenty-sixth, closing task #135 — "zoo-animal-escape
hazard mission (zoo-aquarium already a real landmark, task #86)."**
The real zoo-aquarium landmark category (task #86) had never had any
real consequence for being neglected. `property.isCondemned`/
`CONDEMNED_CONDITION_FLOOR` already name the real crossing a building
this engine already tracks — "too far gone to live in," anchored to
`salvage.STRIP_CONDITION_COST`/`extortion.VANDALISM_CONDITION_COST`
(10) — and a zoo/aquarium whose own real containment has decayed that
far is the honest reading of a fence failure, never an invented
escape-chance roll bolted onto a real condition number that already
means exactly this. `missionTriggers.maybeTriggerZooEscapeMission`
is the identical real `hasOpenMissionAt`-gated shape task #109's own
`maybeTriggerStalledVehicleMission` already established, called from
`tick.js`'s own property-lifecycle loop on the real CROSSING into
condemned (not fired again every tick the condition stays low, the
same crossing discipline `property_lifecycle_change` right beside it
already holds) — a lazy require, the identical caution
`infrastructure.js`'s own call into this file already carries. New
`MISSION_ZOO_ESCAPE_REWARD` (40, the same magnitude every other
`MISSION_*_REWARD` constant in this engine uses). 5 new tests in
`test/missionTriggers.test.js`.

**A two-hundred-and-twenty-seventh, closing task #139 — "NPC/player
stat cards (bump-into view, fight stats, progression, training
recommendations)" — and it is two real finds inside what looked like
a straightforward reporting task.**

**First: the task's own description said a birth-trait snapshot
"currently is not" stored anywhere, and that was wrong, checked
directly rather than trusted.** `engine.js#generateNPC` sets
`npc.traits` exactly once, at generation, from the same
`entity_traits` rows `getLiveEntity` reads live — and
`grep -rn "\.traits\s*=" server/*.js` finds no second write to it
anywhere outside `statecraft.js`'s own unrelated `city.traits`/
`civilization.traits` sheets. That is the ninth standing rule's
"frozen sheet" read forward: the warning has always been about
reading it as a LIVE value, and exactly the same frozen-ness is what
a progression view needs as its STARTING value. `server/statCards.js`
is therefore two pure reads over two already-real things, never a new
column: `statCardFor` (basic info plus the live sheet via
`getLiveEntity`, with `combat`/`sports` carved out as `fightStats` —
the two trait families the request names by name) and `progressionFor`
(a diff of `npc.traits` at birth against the live sheet now, "started
at X, now at Y" for every family and trait either sheet names).

**Second: the "training recommendation" half needed a real resolution
path, and the obvious one — `knowledge.study` — does not teach
fighting, by that file's own header.** `knowledge.js#fieldForSkill`
says so directly: "Art, Music, Business, Athletics, Combat, Management
and Research have no §24 field," and `sourcesFor`'s own person-loop
already filters out any occupation whose skill is `Combat` for exactly
this reason. `server/trainingAdvisor.js#recommendTrainingPartner` is
the sixth real "AI" advisor this engine builds (after
`influenceRatingOf`/`espionageAptitudeOf`/`heists.robberyAptitudeOf`/
`tacticalAdvisor.approachAptitudeOf`/`craftingAdvisor`'s own
aptitude-over-recipes read) — it ranks every real community peer by
`contest.rateEntity(..., 'combat')` directly, the identical real
weighting `contest.js` already uses to decide who wins a fight, rather
than inventing a second "who's a good trainer" formula. The real
resolution path it names is the already-player-facing `enter-contest`
verb (`contest.resolveContest` with `discipline: 'combat'`).

**That second find exposed a third, older one: this engine's own
contest resolver had been promising something in its own header for
months and never delivering it.** `contest.js`'s header has read,
since before this task, "`resolveContest` returns a result object and
writes nothing except, optionally, the trait wear of having competed"
— and `grep -n "wear\|reinforceHabit" server/contest.js` found zero
hits before this change. Recommending `enter-contest` as real combat
training while the verb itself grew nothing would have been exactly
the eleventh standing rule's shape one level up — a recommendation
pointing at a mechanism that changes nothing. Closed in `contest.js`
itself: for `discipline: 'combat'` only (nobody spars over a card
game, a footrace, or a hand of cards — `sport`/`teamSport`/
`precision`/`wits` are unaffected), every participant — the winner AND
every loser alike — reinforces the real `sparring` habit via
`behavior.reinforceHabit`, at the identical real magnitude
`groupFights.GROUP_FIGHT_SPARRING_REINFORCEMENT` task #126 already
established. Unlike that file's own group-fight reinforcement, there
is no "unless dead" branch here, because nobody dies in a scored bout
the way a `groupFights.js` brawl can — every real `loserOutcomes` value
`resolveContest` can produce (`defeated`/`fled`/`submitted`) is a
survivor. Both `behavior.js` and `groupFights.js` are lazy-required
inside the function body rather than at module load, because
`groupFights.js` itself already requires `contest.js` at its own top
level — a top-level require the other way would be circular, the
identical caution this file's lazy-require precedent
(`missionTriggers.js`, `tick.js`, `media.js`) already holds elsewhere.

One pre-existing test asserted the stale half of this promise
literally — `'resolving a contest changes nothing in the world'`,
using the default `combat` discipline — and was updated to assert the
real remaining case (a non-combat discipline) rather than left to
contradict the new, intentional behavior; the twenty-fourth standing
rule's shape, not a regression. 6 tests in `test/statCards.test.js`,
4 in `test/trainingAdvisor.test.js`, 3 more in `test/contest.test.js`.
New read-only routes: `GET /api/entities/:id/stat-card`,
`GET /api/entities/:id/progression`,
`GET /api/entities/:id/recommend-training` (optional `?topN=`).

**A two-hundred-and-twenty-eighth, closing task #140 — "government
fiscal collapse: taxation, ticketing, and prison labor producing a
real product" — three parts, and the third of the task's own named
sub-questions (a multi-tier government) turned out to already be
answered.**

**Checked first, before writing anything: does a state/national tier
exist above city?** Yes. `politics.js#GOVERNMENT_SCOPE_TYPES`
(`'city'`, `'region'`, `'civilization'`) and `foundGovernment`/
`scopeCitiesOf`/`scopePopulationOf` are real, with `region` already
named in that file's own header as this engine's real state-
equivalent tier — a government at any of the three can already run
its own real elections/legislature/revolutions. Nothing needed
building for "community/local/city/state/country... all trying to
regain power... simultaneously"; what was missing was the fiscal
half, not the tier structure.

**"The government has no money" needed no new column, because a
government already has a real place to keep it.** A government is an
organization (standing rule 4), and `organizations.assets`/`.income`
are real, already-mutated columns — `economy.js#runPayroll` already
debits an employer's `assets` to pay wages. `server/fiscalPolicy.js#
collectTax` is that identical real, append-only `individual_finances`
ledger shape (keyed `entity_id`/`tick`, a fresh row per cycle carrying
the balance forward) run in the other direction: `TAX_RATE` (0.15,
flagged interpretive) against every real resident of a government's
own real jurisdiction (`scopePopulationOf`, never the whole world for
a city- or region-scoped government), crediting the SAME organization
`assets`/`income` columns `runPayroll` already writes. A resident with
zero or negative real savings is skipped outright — never taxed into
debt, the same floor other collection logic in this engine already
holds.

**`issueTicket` composes two already-real things — `property.
has_camera` (task #123) and `media.sendMessage` (task #199) — for "a
digital ticket sent through your phone/cameras," gated on the
issuer's own real, active `officer` post, the identical gate `engine.
js#investigateIncident` already enforces for closing a crime
incident.** `CIVIL_INFRACTIONS` is a small, bounded, honestly-invented
vocabulary — no document in this package names a civil-infraction
catalogue, the same posture `tacticalAdvisor.APPROACH_TYPES`/
`espionage.js`'s own `stance` already hold for a real mechanic with no
spec to cite — and it is deliberately NOT a `crime.js` category: those
are criminal offenses that already resolve through
`authority.prosecutes`/court, and a ticket is the civil, no-court
alternative. An unaffordable fine becomes real `individual_finances.
debt` rather than vanishing, the identical "shortfall becomes debt"
floor `loanSharking.js`'s own collection logic already holds for a
short payment.

**Found by testing directly, not assumed: `media.sendMessage` is not a
generic notification system — it relays a real fact the sender already
HOLDS, and throws "has nothing to tell" for a sender with none.** The
first version of `issueTicket` called it bare and the test caught the
real shape immediately: in a world with no walkie-talkie, no phone,
and no broadcast era reached, `sendMessage` does not throw at all — it
honestly returns `null` (`bestDirectedChannel` found no real channel),
which is this engine's own real tech-reemergence constraint, not a
bug. The fix writes the officer's own real knowledge of the ticket
first (`worldStore.addKnowledge`, the identical writer `sendMessage`
itself uses), then calls `sendMessage` and reports `messageSent:
Boolean(message)` honestly rather than forcing a result the real
substrate does not support. The ninth standing rule's shape, one file
over: checking a function's actual contract before building on an
assumption of what it does.

**Task #43's `justice.inmatesOf` already named who is really,
currently serving time; nothing had them produce anything.**
`server/prisonLabor.js#produceInPrison` reuses `salvage.PRODUCTS.
furniture` directly — the real, documented UNICOR/state-prison-
industries output — rather than inventing a second item or crafting
system. Deliberately NOT routed through `salvage.canMake`/`make`,
which consumes materials from the CRAFTER's own personal inventory: a
real inmate holds none of the raw materials a furniture recipe calls
for, so this is closer in shape to `produce.js#harvest` (an
occupation-gated give with no personal material cost) than to
crafting.

**The inmate is never this verb's own actor, and that is a real,
pre-existing constraint this task had to be designed around rather
than work past.** `actions.js`'s own player dispatcher already refuses
every action from an imprisoned player outright ("a player serving a
sentence cannot act"). So `produceInPrison` is staff-assigned: a real
guard or warden names the real inmate, the identical two real
positions `justice.js`'s own CO-trust check already names, and the
output credits the prison's own real warden — `inventory.give`
requires a living holder and an organization is not one, so crediting
"the institution" means crediting whichever real, living staff member
currently holds that prison's own warden post, the identical
resolution `penitentiary.js` already uses to name who runs a prison.
Selling the result reuses the real, existing market once it is held —
no second economy.

New `collect-tax`/`issue-ticket`/`assign-prison-labor` player verbs.
17 tests across `test/fiscalPolicy.test.js` and
`test/prisonLabor.test.js`.

**A two-hundred-and-twenty-ninth, closing task #141 — "government
forced farm/business conscription + voter opposition" — and the real
finding is that the task's own framing of a "voluntary hireEntity
path" to contrast against was not quite right.**

Checked directly before building anything: `economy.js#hireEntity`
has never had a consent gate of any kind — it accepts an `entityId`/
`employerOrganizationId`/`wage` and writes an active employment record
with no check of the hired person's own wishes, called only
administratively (`worldgen.js`, `businesses.js`, `characterCreation.
js`), never behind a player verb that gives the hired person a say.
So "forced" was never a real distinction the hiring mechanism itself
drew, and this file's actual contribution is not a second hiring
mechanism — it is the real POLITICAL COST a government-initiated,
coercive hire ought to carry, which nothing wrote before now.

**"Voter opposition" needed no second opinion system, because
`politics.js#stanceOf` already checks a real per-person `beliefs` row
on the government's own topic FIRST** — "the belief IS the view," the
identical real hook `enactLaw`'s own optional `favourability` already
moves via `beliefs.shiftPopulationBelief`. `server/conscription.js#
conscriptLabor` is that same real writer, `beliefs.shiftBelief`,
pointed at exactly the one person conscripted (`FORCED_LABOR_BELIEF_
DELTA`, -20, flagged interpretive) rather than the whole population,
because a forced hire is a fact about what happened to THEM. That
belief then feeds `computeApproval`/`assessRevolutions` exactly as
they already stand — no new approval mechanism, no new revolution
trigger, and no new election logic. Their own direct, personal
`entity_knowledge` row is written addressed and NOT spreading further
on its own (`spreadRate: null`, the identical posture `media.
sendMessage`'s own addressed letters hold) rather than through
`broadcastGovernmentKnowledge`'s population-wide channel, because a
person forced into labor does not need to be told the fact by a
bulletin — they lived it.

**The multi-tier government question (part 3) needed no new building
at all, and checking that FIRST avoided reinventing it.** `politics.
js#GOVERNMENT_SCOPE_TYPES` (`'city'`, `'region'`, `'civilization'`)
already names `region` as this engine's own real state-equivalent
tier, and a government at any of the three can already run its own
real elections/legislature/revolutions — this file's gate on
`scopePopulationOf` reuses that exactly, refusing a conscription
outside a government's own real jurisdiction rather than assuming
"civilization" means the whole world.

**Scoped to never conscript someone INTO the government itself.**
`property.PROPERTY_TYPES` names `'farm'` as a real property type, but
`organizations.type` has no separate "farm" value — a farm is
operated BY some real organization, the identical `operating_
organization_id` link `justice.js`/`penitentiary.js` already read for
a prison. The one honest exclusion this file draws is the target
employer's own type: conscripting someone into a government's own
organization is a different act (a draft into civil/military service)
and is refused outright rather than silently allowed.

New `conscript-labor` player verb (leader-only). 7 tests, two of them
through the real dispatcher (`engine.dispatchAction`), confirming both
that a real conscription moves the target's real belief and that a
citizen-mode actor is refused outright.

**A two-hundred-and-thirtieth, closing task #142 — "government
gun-ban policy conflict" — and it is the sixth task in a row this
file closed by finding that both halves it asked for already existed
under different names, needing one new honest marker field and zero
new mechanisms.**

Checked directly before building anything: `grep "ban\b" server/*.js`
returned only unrelated country-pack/trade hits — no policy or ban
mechanic of any kind existed anywhere in this engine. But the two real
things a ban needs were both already real and sitting unused for this
purpose. `server/weapons.js` (task #50) already has the real firearm
vocabulary and possession tracking a ban needs to check against
(`equippedFirearm`), and `politics.js#enactLaw` already has everything
a new government policy needs — a real jurisdiction, a real category,
and the identical `favourability`-driven `beliefs.shiftPopulationBelief`
hook `conscription.js` (the two-hundred-and-twenty-ninth rule, directly
above) already reuses for its own political cost. `enactGunBan` is
`enactLaw` called directly, leader-gated the same `requireGovernmentLedBy`
shape every task in this run uses, with `favourability: -15` (flagged
interpretive, smaller in magnitude than conscription's -20 because a
policy debate over a right is a different kind of grievance than a
forced personal act).

**The one real gap was a way to tell a gun-ban law apart from any
other law, and the fix is the smallest honest thing that closes it.**
`politics.LAW_CATEGORIES` is a fixed enum with no "weapons" entry, and
`laws.description` is free text a caller could match against only by
guessing at exact wording — fragile the same way this file has already
named fragile string-matching elsewhere. `law.policy = 'gun_ban'` is a
new, in-memory-only field set once on the real law row `enactLaw`
already returns — no schema column, the identical known, stated
limitation `has_camera`/`has_telephone` already carry (lost on a
Postgres round-trip, declared rather than hidden).

**Enforcement reuses the real crime/justice chain directly, rather
than inventing a parallel "ban reaction" system — and that reuse IS
the policy conflict the task names, not a separate thing to build on
top of it.** `crime.js#CATEGORIES.gun` already names exactly the real-
world bucket a ban violation is — an incident involving a firearm —
and `recordCrime` already accepts a `victimId` of `null` for a
victimless offense, the schema's own shape, never required to invent
one. `enforceGunBan` (gated on a real, active `officer` post, same
posture `fiscalPolicy.issueTicket`'s officer gate already holds) does
nothing but call `recordCrime` with `category: 'gun'` once a real,
visibly equipped firearm (`weapons.equippedFirearm`, "equipped,
specifically," the same gate `media.carriesWalkieTalkie` already holds
for gear that has to be out to matter) is caught inside a city a real
gun-ban law covers. From there `runJustice`'s own existing
`policing.investigate` → `authority.prosecutes`/`justice.answerByGroup`
chain decides what happens next exactly as it already does for every
other incident — a governed area prosecutes it through a real court
case; a contested or lawless area where a faction actually holds the
violator's ground answers it with group law instead (the fourteenth
standing rule). That branching IS the real policy conflict a gun ban
creates in the world this engine already models, produced by
substrate already built rather than an invented confrontation system.

New `enact-gun-ban` (leader-only) and `enforce-gun-ban` (citizen/
leader) player verbs. 10 tests, two of them through the real dispatcher
(`engine.dispatchAction`), confirming a real law gains the marker and
moves population belief, a real officer catching a real equipped
firearm in a banned city produces a real `'gun'`-category incident, and
the ban's own jurisdiction scoping (a law named for one city never
silently covers another) holds under a direct, scoped check rather
than only a world-wide one.

**A two-hundred-and-thirty-first, closing task #144 — "migration
weighted by family/culture/religion + territorial conflict among
migrants + joining a large migrating group for its leadership" — and
it found a real, previously-shipped defect while working in the same
file, fixed in the same round rather than walked past.**

**Part 1 is the one genuine mechanism gap.** `migration.js#destinationFor`'s
own existing score reads exactly danger, work, vacancies and (via
`pushFor`) poverty — every term lives on the `shared` snapshot
`runMigration` builds once per pass, and that file's own header
already names the consequence: "`pushFor` already knows which need is
driving this particular person out and nothing consults it." Family,
culture and religion are the real per-person term that was missing,
not a fourth community-level statistic. New `affinityFor(worldState,
npc, communityId)` reads three already-real facts — a real family tie
(`characterCreation.describeFamilyTree`, task #48/#49's own extended-
family work) actually resident in the candidate community
(`areaStats.residentsOf`), a real culture match (`culture.
getCultureFor`, already attached at the community tier by
`worldgen.js`), and a real religion match against that community's
own current residents' real counted mode — each `0`/`1` where a real
signal exists and `0.5` (neutral, never a real zero) where it does
not, the twelfth standing rule's "unobserved is not a zero" discipline
applied to a person's own social ties rather than a trait.

**Blended in a way that could not break a single existing test, and
measured rather than argued.** A new `affinityWeight` option on
`destinationFor`, default `0`, changes nothing for a caller that does
not ask for it — confirmed by running the full pre-existing
`migration.test.js` suite unchanged before adding a line and getting
24 of 24 green after. Only `runMigration` passes the real
`AFFINITY_WEIGHT` (0.25, flagged interpretive, smaller than `WORK_
WEIGHT` on purpose — a roof and an income are what a push is actually
about, family/culture/religion breaks a tie rather than overriding
safety or work). **The real `PULL_MARGIN` gate stays economic-only, on
purpose** — that constant's own header already warns against touching
its calibration "incidentally," the seventeenth standing rule's own
case study, so affinity is blended only into the ranking SCORE among
candidates that already cleared the real margin, never into whether
one clears it.

**Parts 2 and 3 needed no new mechanism at all, and checking that
FIRST is what kept this round small.** "Territorial conflict among
migrants" over a neighbourhood is `control.js#SCALES.community` —
task #48/#49's own real, probabilistic takeover — and "joining a
group for its leadership" is the identical real takeover one SCALE
over (`SCALES.organization`), both already reachable through the
real, generic `attempt-takeover`/`assess-takeover` verbs
(`scale: 'community'` or `scale: 'organization'`). Neither needed
inventing a second contest system. `server/migrationDynamics.js` adds
only the two things that were genuinely missing: a way to SEE either
setup, and a way to actually join a group at all.

`contestedByMigrationOf(worldState, communityId)` is a real,
computed-never-stored report (standing rule 3) joining `migration.
movesIn` (who really arrived, and when, over the identical window
`migration.netRatePer1k` already measures a rate against) with
`familyDominance.familyHolderOf`/`dominantFamilyOf` (who really holds
the ground already) — three already-real reads, never a fourth
"tension" field invented and stored. `largeMigratingGroups` is
`nomadic.isNomadicOrganization` (real: the leader is on a real active
journey or at a real active camp, task #60's own definition) filtered
by `membership.memberCount`, the identical real roster count
`membership.organizationPresence` already uses elsewhere.

**The one real gap: `grep -rn "joinOrganization" server/engine.js`
returned nothing before this round.** `membership.joinOrganization`
has never had a consent gate of its own — real, free, the identical
posture `economy.hireEntity` already carries (the two-hundred-and-
twenty-ninth standing rule) — and had simply never been wired to a
player verb. New `join-organization` verb is deliberately generic
over every real organization, not scoped to a migrating group
specifically, because the underlying function draws no such
distinction and inverting a looser real gate into a narrower invented
one is exactly the mistake this file's own house rule exists to catch.

**A real, pre-existing defect, found and fixed in the same round
rather than walked past.** While wiring these two new report
functions into `engine.js`'s real `module.exports` next to task
#139's `getStatCard`/`getProgression`/`recommendTrainingPartner`,
those three were discovered to be ABSENT from it — added only to the
internal `ACTION_VERBS` object, never to the real exports `server.js`
calls directly (`engine.getStatCard(...)`, etc.). Every real request
to `GET /api/entities/:id/stat-card`, `/progression` or
`/recommend-training` has been throwing "is not a function" since the
day task #139 shipped, caught by each route's own try/catch and
returned as a misleading 400 — and nothing in the suite had ever
called the REST route itself, only the underlying module functions
directly, the eighteenth standing rule's own shape one layer closer to
the player than usual. Fixed by adding all three (plus the two new
ones) to the real exports; `test/routes.test.js`, which spawns a real
server and sends real HTTP requests, now asserts all three answer 200
rather than the old 400 — a regression this file's own existing
`routes.test.js` could have caught on day one had any test called the
route rather than the module.

New `join-organization` player verb (citizen/leader). New routes
`GET /api/communities/:id/contested-by-migration`, `GET /api/
large-migrating-groups`. 5 new tests in `migrationDynamics.test.js`,
5 new tests in `migration.test.js` for `affinityFor`/`destinationFor`'s
blending, 2 new regression tests in `routes.test.js`.

**A two-hundred-and-thirty-second, closing task #145 — "government
chaos-agent infrastructure sabotage... to suppress organizing" — and
it is the second task in this session where a wrong assumption inside
the task itself was caught by actually running it rather than
trusted.**

**The one real mechanism gap was tiny.** `infrastructure.js#
failInfrastructure` already exists, is already exported, and its own
comment already names exactly this use case — "Exported so a scenario
can fail something deliberately." `grep -rn "failInfrastructure"
server/engine.js server/actions.js` returned nothing before this
round: nobody had ever wired it to a player verb. `server/
infrastructureSabotage.js#directSabotage` closes that, leader-gated
the same `requireGovernmentLedBy` shape every government verb this
session built already uses, with the real act itself gated on a real
subordinate's own real loyalty (`leadership.complianceDraw`, the
identical compliance shape `party.assembleParty` already carries) —
"chaos agent" names nothing new, just a real person this session's
own leader can reach, the same real subordinate `leadership.
directMission`'s own shape already assumes.

**"Solar"/"generators" were checked and are honestly declared out of
scope here, not silently absorbed into "electricity."**
`infrastructure.INFRASTRUCTURE_TYPES` has no such entries — that gap
already has its own name, task #221, still pending. `directSabotage`
takes whichever real `infrastructureId` the caller names, across all
ten real types, rather than hardcoding one.

**"Suppress organizing" needed no new mechanism for the one real
channel it actually gates — and a first, plausible-sounding version
of that claim was wrong, caught before it shipped by running it.**
The first draft assumed sabotaging `electricity` would silently deny
a city's real telephone channel, reasoning from `media.js`'s own
header ("a landline is powered from the real CITY-level `electricity`
infrastructure") and from `bestDirectedChannel`'s own real `isFailed`
check on a channel's required infra. Both facts are real; the
conclusion from them was not. `media.js#telephoneReachIn` — the
function `canUseTelephone` actually calls — gates on `row.condition
> 0`, a field `failInfrastructure` never touches (it sets `failed_
since_tick`/`repair_ticks`, never `condition`). Writing the proof test
first, the way this session's own mutation-verify discipline already
asks for, caught it immediately: sabotaging electricity and then
asserting `canUseTelephone` turned false failed, because it stayed
true. Checked against every real `CHANNELS` entry rather than
guessing again: only `social_media` names a real `infrastructure`
value at all (`'internet'`) — `radio`/`tv`/`local_news`/`bulletin`
are era-gated only, with no infrastructure row of their own to
sabotage. So the one channel this verb can honestly be shown to deny
is `social_media`, by sabotaging a real `internet`-type row, and the
test proves exactly that — `media.availableChannels` loses
`social_media` the moment the real row fails, which is the real
consequence that would, in turn, cap `politics.js#computeApproval`'s
`spread` term and `assessRevolutions`' own `spreadFloor` check.
Sabotaging `electricity` stays real for its own stated reason (the
real supply/demand and disease consequences `failInfrastructure`'s
`OUTAGE_EFFECTS` already carry) — this file does not claim it
suppresses a channel it does not actually gate, and the wrong first
assumption is left in the file's own header rather than erased,
because the mistake is the lesson: a plausible inference from two
real facts is still a guess until it is run.

New `direct-sabotage` player verb (leader-only). 7 tests, two of them
through the real dispatcher, including the real `social_media`
denial proof and a refused-compliance case that leaves the real
infrastructure row untouched.

**A two-hundred-and-thirty-third, closing task #146 — pre-collapse
recorded-media items (books/tapes/vinyl/recording equipment) +
thrift stores/Goodwill as a real retail category — and it is a
third instance of the thirteenth/twenty-eighth rules' own shape: the
first draft shipped a real §26/§28 vocabulary mismatch, and a
pre-existing guard caught it before it reached a commit.**

Direct instruction, reinforced in a later message, named the real
economic claim precisely: "demand for entertainment/leisure goods is
high and supply is fixed or shrinking" — scarcity pricing, not an
invented value bump. §26 has no "entertainment" trade category and
§28 has no matching resource type either; `luxury goods`
(`items.SOURCED_ITEMS`'s own "Rare Musical Instrument") is the
closest real fit for the physical items themselves.

**The first draft generated a `resources` row typed `luxury goods`
to hook into `barter.js#environmentModifier`'s existing scarcity
swing, and `test/barter.test.js`'s own "every resource a generated
world creates is a §28 resource type" failed immediately** —
`luxury goods` is real in §26's TRADE_CATEGORIES and absent from
§28's thirteen RESOURCE_TYPES, which is exactly the "three
vocabularies, no canon" defect that test exists to keep closed.
Re-reading `economy.js`'s own header supplied the real fix rather
than a workaround: it already draws the distinction this file should
have reached for first — "`market_listings` — finished goods actually
bought/sold, distinct from resources (raw inputs)." A used record or
a paperback is a finished good someone trades, never a raw material a
community consumes, so `server/recordedMedia.js#
generateEntertainmentListings` creates one real `market_listings` row
per item per city instead — a column that is explicitly nullable and
carries no §28 canon, because it only optionally names a raw input
these items genuinely have none of.

**Reuses `economy.js`'s own price-resolution shape twice over, never
inventing a second formula.** `tick.js`'s Economy phase already calls
`economy.resolveMarketPrice` on every real listing in
`worldState.marketListings` every tick — this file's own listings
included, with no new call needed to make that happen.
`refreshEntertainmentDemand` only ever moves `demand`, the identical
"target, slow drift, report only what moved" shape
`economy.refreshDemand` already uses for `resources` (standing rule
7) — pointed at a different real population, because the generic
mechanism's "more people want more" is the wrong driver for a leisure
good. `crime.isIdleYouth` (task #166) is the one real idle-time
population this engine already measures; a fully employed, fully
populated city has no particular appetite for old records, and a
mutation-verified test confirms demand drifts to zero when nobody is
idle rather than staying scarce forever. Supply is fixed by
construction rather than by a new rule: nothing in this engine raises
a market listing's `supply` once generated, so the listing created
here just IS the finite remnant stock ("origin: 'remnant'" — nothing
alive can press a new vinyl record with Tier 1-2 tools) the
instruction describes.

**`thrift-store` closes the retail half**, a new `landmarks.
RETAIL_TYPES`/`discovery.POOLS` entry generic over the real brand
named ("thrift stores/Goodwill"), the same "generic over brand"
precedent `discount-store`/`big-box-store` already hold. Its own
merchandise mix is the one real building this project's `clothing`
category and this round's `luxury goods` catalogue are BOTH an honest
fit for — a real thrift store's actual stock — plus a weaker `books:
'all'` pool alongside `bookstore`/`library`/`school`'s stronger ones,
since a thrift store genuinely carries donated books, just fewer.
Placement needed no new code: `worldgen.js`'s retail-shop loop already
draws generically from `landmarks.RETAIL_CATEGORIES`.

11 new tests (`test/recordedMedia.test.js`), including the real
end-to-end claim proven directly rather than only asserted: a real
idle population drives a listing's demand, and `economy.
resolveMarketPrice` — called exactly as `tick.js` already calls it,
never a special-cased second call — prices the identical item higher
in the idle city than in the fully-employed one.

**A two-hundred-and-thirty-fourth, closing task #147 — sports fandom /
local-team cohesion — and it is the eleventh standing rule found
twice over in the same file before a line of new code was written.**

`grep -rn "fandom|fan_base|team.?spirit" server/*.js` returned
nothing, as the task itself already said. What it did not say, and
what checking the real building blocks found instead: both real
pieces this needed were already sitting there, generated or resolved
and read by nothing.

- `organizations.type = 'sports'` is a real, already-enumerated
  employer type — `occupations.DEFINING_POST.sports = 'athlete'` and
  `OCCUPATIONS.athlete.employers = ['sports', 'club']` both exist —
  and `worldgen.js#CITY_INSTITUTIONS`'s own header had already named
  it by name as deliberately unfilled: "`museum`, `sports`, `club`,
  `religion` and `research` are real org types with real occupations
  attached and no world generates one... a design decision about the
  setting." A real `stadium-arena` landmark (task #92) standing in a
  city is the real evidence this round needed to close that
  deliberate gap for exactly this one case, rather than the whole
  declared list — `worldgen.js` now gives a stadium-arena a real
  `type: 'sports'` organization with a real hired `athlete` (the
  identical "defining post" hiring shape `CITY_INSTITUTIONS` already
  uses a few hundred lines above it) instead of the generic business
  every other hero landmark with a staff slot gets.
- `server/competition.js#runCompetition` already resolves a real,
  non-combat game roughly every fortnight and records the winner in
  `worldState.contests` — "a real resolver that nothing called" closed
  for individual entrants, and never read again by anything that cared
  who the winner worked for. `server/sportsFandom.js` is the first
  reader.

**"The same discipline the forty-eighth standing rule already used
for influence" meant reuse the primitive, not invent a parallel one.**
`competition.js#recordResult` already raises real `respect` between a
game's own entrants through `worldStore.adjustRelationship`; this
closes the fandom half the identical way — real `trust`, between
residents of the winning team's host city — rather than a second,
bespoke relationship-mover. The one real guard worth stating plainly:
`adjustRelationship` happily CREATES a relationship for any pair asked
about (`getOrCreateRelationship`'s whole job), so raising trust for
every possible resident PAIR in a city would have quietly built a
complete graph nobody asked for. `celebrateWin` checks
`worldStore.findRelationship` first and only ever touches a pair that
already has one — a real win moves real, already-existing bonds a
little; it does not invent new ones.

`fandomCohesionOf` is a third, real, live, computed-never-stored
(standing rule 3) tier-cohesion reader, the same "a target, read live,
never a persisted figure with its own momentum" shape
`familyTraits.cohesionOf`/`organizationTraits.cohesionOf` already
hold for their own tiers — mere existence of a real home team plus a
bounded term for its real recent wins, read off `worldState.contests`
directly rather than a second, invented record of who won what.

Wired into `tick.js` immediately after `competition.runCompetition`,
in the same cross-cutting slot, so a real win is celebrated the same
tick it happens rather than a tick later. 11 new tests
(`test/sportsFandom.test.js`), including a real worldgen-level proof
that a stadium-arena actually gets a real sports organization with a
real hired athlete rather than the generic business every other
staffed hero landmark receives — `test/worldgen.test.js`'s own
"a commercial-type hero landmark always gets a real operator" test
had to learn `sports` as a sixth real, legitimate operator type
alongside `business`/`school`/`hospital`/`library`/`gang`, the same
"either real outcome is correct" posture that test already held for
the other five.

**A two-hundred-and-thirty-fifth, closing task #148 — recurring "main
characters" — and it is the nineteenth standing rule's own shape
applied to a premise rather than a document: before scoping "add
persistence to the four roles `mainCharacters.js` already reads,"
each of the four had to be checked separately for whether it has a
real transition event to read persistence from at all.**

Only one does. `politics.js#runElections` emits a real
`election_closed` event naming the real winner
(`global_effects.winnerId`), and `control.js#attempt` emits a real
`takeover_succeeded` event when a tribe seizes an organization
(`global_effects.scale === 'organization'`) — for a government
organization this installs the tribe's own head as
`organizations.leader_id`, the literal mechanic Act 2's own "capital
retake" framing already describes. Checked directly rather than
assumed: `authority.holderOf` (criminal) recomputes the strongest
territorial hold LIVE from `territory_blocks` and each faction's own
live traits on every call, with no discrete "this faction took over
from that one" event anywhere; neither a religious order's nor a
business's `leader_id` has ever been changed by anything since
generation. Declared rather than built around — a recurrence system
for criminal, religious or business leadership would have had nothing
real underneath it.

Both real political events land in the full, unfiltered
`worldState.events` log, not `worldState.historicalRecords` —
`tick.js#runHistoryPhase` only promotes `severity: 'high'` events into
that second table, and `election_closed` is `'medium'`, so the
complete log was the one substrate that actually held every
transition.

`server/recurringCharacters.js#politicalHistoryOf` reads that log for
the government covering a community (`mainCharacters.governmentCovering`,
reused directly rather than re-derived), and reports three real facts:
the full ordered transition history; whether the CURRENT holder's own
id already appears in an earlier reign — a genuine comeback, detected
from the log rather than inferred from a flag nobody writes; and the
most recent real former holder's own current standing, composed with
`influence.js#influenceRatingOf` (task #150) rather than a second,
invented metric for "do they still matter." `GET /api/communities/:id/
political-history` mirrors `GET /api/communities/:id/main-characters`'s
own honest-absence posture — `null` for a community with no real
covering government, never an empty shell.

12 new tests (`test/recurringCharacters.test.js`), including a real
end-to-end proof through `control.js`'s own takeover mechanism rather
than only a hand-built event fixture.

**A two-hundred-and-thirty-sixth, closing task #153 — real congregation
size/membership for churches/mosques/synagogues, and Catholic
parish-size data specifically — and it closes a gap this file had
already named and left open.** The two-hundred-and-thirty-third
standing rule's own aside ("still entirely unbuilt... the real
congregation SIZE/membership data... `religionImport.js` was checked
and confirmed to carry `adherents`/`population` only, no
`congregations` (count) field") is the exact gap this round closes,
checked against the real source before building anything further: the
U.S. Religion Census publishes a real per-county congregation COUNT
alongside its adherent count in every edition, confirmed directly
rather than assumed.

`world-layer/imports/religionImport.js#toCongregationSizes` turns a
real per-body adherent count and a real per-body congregation count
into a real average congregation size per tradition — a RATIO, never
the raw underlying counts, the same posture `toDistribution` already
takes turning raw adherent counts into shares rather than exposing
them directly (this source is redistribution-restricted; a ratio is a
derived figure, not the table itself). `record.congregations` is
optional and additive, same shape as the existing `record.adherents`,
so every existing caller is unaffected.

**Two real, cited national figures carry the generic case, because
most generated counties will have real SHARES but no real congregation
count** — this environment cannot reach `thearda.com` live
(`fetchReligionCensus`'s own confirmed network block), so a world-wide
real per-county congregation count was never going to be the common
path. Faith Communities Today (Hartford Institute for Religion
Research), 2020 wave: median 65 regular participants across all U.S.
congregations — the dated figure rather than a later, less clearly
sourced 70 the same institute's own analysis mentions without a clear
year attached. CARA (Center for Applied Research in the Apostolate,
Georgetown University), "The Changing Face of U.S. Catholic Parishes"
(2011): 3,277 average registered parishioners per parish, the 2010
figure — later CARA figures (2013-14) range higher on different bases
(parish-affiliated vs. self-identified Catholics), and the 2010
registered-parishioner figure is the one most directly comparable to
this engine's own real-members question. `server/religionPacks.js
#congregationTargetFor` picks between the real per-county figure, when
supplied, and the correct one of these two generic references —
Catholic gets CARA's own figure, every other tradition (including a
world with no religion pack at all) gets the FACT median — never a
third, invented number.

**The real gap `mainCharacters.js#religiousLeaderOf` already read from
was a congregation with a real leader and zero real members.**
`worldgen.js`'s own `religiousOrdersPerCommunity` block founds a real
`'religious order'` organization and gives it a real founding leader,
and nothing had ever called `membership.joinOrganization` for one —
`membership.memberCount` would have read 0 for every religious order
this engine has ever generated. The real ELIGIBLE pool is this
community's own residents whose own drawn `religion` is not the
irreligious value (`religionPacks.UNAFFILIATED` for a world with a
real religion pack, the invented vocabulary's own `'None'` otherwise)
— membership ties to the same real-or-invented religion draw every
resident already has, rather than a second, disconnected roll.

**Bounded by the real population, and that bound is the honest
finding, not a shortcoming to work around.** A single generated
community is far smaller than a real congregation's catchment — the
FACT median alone, 65, already exceeds most communities' populations
— so membership here means "every eligible real resident joins,"
reported on the organization itself (`congregationTarget`,
`congregationTargetIsReal`) rather than hidden. 12 new tests across
`religionImport.js` (congregation-size derivation, optional/additive
shape, coverage reporting), `religionPacks.js` (the pack-level reader,
sanity-checked against both the generic and real-county cases
directly), and `worldgen.js` (a real founded congregation's membership
bounded by its own community, a real Catholic-dominant county driving
a real non-generic target, and real eligibility by drawn religion).

**A two-hundred-and-thirty-seventh, closing task #161 — Italian-
American organized crime (La Cosa Nostra) and real cartel-subset
splits, as their own reference-data module, exactly as the
hundred-and-fifty-third standing rule already said this would need
to be built.** That rule found both real facts already while
extending `namedGangPacks.js` to more cities, and declared why
neither belonged forced into that file's own per-city-faction
cycling: both are national (the cartels, cross-border) organizations,
and the real fact worth carrying for the cartels specifically is an
INTERNAL fracture or leadership transition — a different shape than
"this city has this named gang."

**Checked directly rather than carried forward from the earlier
round's own research, which had gone stale in the way this file's own
opening lesson warns against.** A fresh search found the real,
current confirmation this needed: a real October 2025 federal case —
a rigged-poker scheme with an NBA-adjacent gambling angle — tied
directly to La Cosa Nostra, with FBI Director Kash Patel naming the
Bonanno, Gambino, Genovese and Lucchese families directly and an FBI
supervisor quoted calling the mob "alive and well" in the New York
City area. `server/organizedCrimeReference.js#LA_COSA_NOSTRA` carries
all five traditional NYC families (the Colombo family completes the
real "Five Families," on the same longstanding real basis, though not
named directly in this specific case) at a `'well-sourced-current'`
tier, and four more well-documented historical families outside New
York — Chicago Outfit, Philadelphia (Bruno-Scarfo), Patriarca (New
England), Detroit Partnership — at a separate, honestly lower
`'historical-well-documented'` tier, because this round re-confirmed
only the NYC families' current activity directly rather than
independently re-verifying each of the other four.

**All three real cartel splits the task named were checked fresh
rather than assumed, and each turned out to be a different real shape
than the last — carried as three different `type` values rather than
forced into one template.** Sinaloa Cartel's Los Chapitos vs. La
Mayiza is a real, ongoing `'internal-civil-war'`, triggered by the
Chapitos' alleged role in the July 2024 handover of Ismael "El Mayo"
Zambada García to U.S. authorities — open conflict in Culiacán dated
to 9 September 2024, with InSight Crime (May 2025) reporting the war
threatens an outright split. A figure claiming La Mayiza now controls
up to 90% of former Chapitos territory traces to unnamed sources and
is deliberately NOT carried as confirmed — only the real, multiply-
sourced structural fact of the split itself, the same "declared gap
beats a fabricated number" the twenty-fifth standing rule already
holds. The Gulf Cartel's Los Metros/Los Rojos split (2010, deepened by
a September 2011 killing) is older, a real `'historical-fragmentation'`
that produced Los Escorpiones and Los Ciclones — sources genuinely
DISAGREE on how the latter two relate to each other, carried as a
named disagreement rather than smoothed over, the same discipline this
file already holds for Trinitarios' own founding date; InSight Crime's
real finding that the Gulf Cartel "no longer exists as a unified
organization" is the headline fact itself, the identical shape the
Moorish Science Temple's 1929 split already holds in this registry.
CJNG is not a two-sided split at all — it is a real
`'leadership-flux'`, Mexico's military having killed founder Nemesio
Oseguera Cervantes ("El Mencho") on 22 February 2026; U.S. officials
named his stepson as successor and the DEA's top target, but InSight
Crime directly disputes that "supreme leader" framing, describing CJNG
as organized around several regional powerbrokers under a
franchise-style model instead — carried here as `'disputed-structure'`,
CONTESTED rather than settled, because the real disagreement is itself
the fact worth keeping.

**No `validatePack`/`assertPack` machinery, and that absence is the
point rather than an omission.** Every other pack in this registry
varies by real-world POSITION (a county, a tract, a jurisdiction) and
needs a per-world validity check for exactly that reason. This module
names a small, fixed set of real organizations with no per-world
variation at all — the same flat-reference shape `gangPacks.
SELF_REPORT_REFERENCE` already takes, not `namedGangPacks.js`'s own
position-cycling `gangFor`.

**Reported, not wired to any mechanic — confirmed by a direct scan
rather than only claimed.** `test/organizedCrimeReference.test.js`
asserts directly that `worldgen.js`, `crime.js` and `namedGangPacks.js`
contain no reference to this module at all, and that the module's own
source never reads `npc.ethnicity`/`npc.ancestry`/`npc.religion` — the
identical §9 firewall already held everywhere else in this registry,
proved rather than assumed.

**A two-hundred-and-thirty-eighth, closing task #162 — real GRYD-
style gang-intervention program data, reported rather than wired to
any mechanic, exactly as the hundred-and-fifty-fourth standing rule
already said this would need its own round.** That rule found GRYD's
real figures while closing task #156, and declared why it was not
built there: a multi-field descriptive fact, not a scalar, and
`statistics.js`'s own catalogue is numeric/ordinal-only — forcing it
in would have repeated the exact mistake already named there for
`landCoverClass`/`dominantPathway`. `server/
gangInterventionPrograms.js` is that deferred round, closed the same
shape task #161's `organizedCrimeReference.js` already took: a flat,
real, cited reference table, read by nothing that decides an outcome.

**A real correction, checked fresh rather than trusted from the
earlier round's own figure.** That round cited GRYD's FY2023-24
budget as "≈$12.9M." A fresh check this round found that wrong: Los
Angeles's own City Administrative Officer reports the real figure as
$41,373,869 (~$41.4M), with roughly 85% going to contracted services
from non-city providers. Carried here as the corrected figure rather
than silently repeating the earlier, lower one — the thirty-eighth
standing rule's own "an error here was mine, not the code's," aimed
at a citation rather than a schema claim this time.

**Two real programs, carried with two genuinely different
evidentiary pictures on purpose, rather than smoothed into one
shape.** GRYD's effectiveness claims are SELF-REPORTED ONLY, and the
real figures themselves disagree with each other — a 44% decline per
GRYD's own overview page, 45%/56% per the LA Mayor's Office depending
on the comparison year, and a 27% drop in "most impacted" areas
against a 19% citywide drop in 2025 — kept as separate, named claims
rather than averaged into one number. The Los Angeles Times (via
ABC7) is quoted directly noting the citywide decline tracks a broader
multi-city national trend, so causation specifically attributable to
GRYD is carried as contested, not confirmed, and every figure is
flagged as a city office announcing its own program's results, not
independently audited in the sources checked this round.

Cure Violence/CeaseFire's Chicago implementation has the opposite
profile, and that contrast is itself the finding worth keeping: real
INDEPENDENT evaluation exists for it, and it found genuinely MIXED
results. The 2008 Skogan evaluation (summarized by OJP CrimeSolutions)
found statistically significant shooting/killing drops in only some
of seven Chicago intervention neighborhoods, a significant gun-
homicide reduction in just one of the seven, and NO statistically
significant difference in gang homicides specifically between
intervention and comparison areas — not a success story softened for
presentation, the real mixed result. A separate NIJ-sponsored study
found retaliatory killings fell more than in comparison areas across
four sites. Cure Violence's own self-reported 75% killing-reduction
claim is for Charlotte, a different city's implementation, and is
explicitly carried here as the organization's own claim about
Charlotte rather than independent evidence about Chicago. The real,
documented funding instability (a 2004 increase, lapses in 2007 and
2011, a budget cut under Illinois Governor Bruce Rauner) and the
Chicago implementation's own 2021 discontinuation are both carried as
real findings rather than omitted to make the program look more
settled than the sources support.

**Reported, not wired to any mechanic — confirmed by a direct scan
rather than only claimed, the identical proof task #161's own module
already carries.** `test/gangInterventionPrograms.test.js` asserts
directly that `worldgen.js`, `crime.js`, `justice.js` and
`namedGangPacks.js` contain no reference to this module, and that its
own source never reads `npc.ethnicity`/`npc.ancestry`/`npc.religion`
— the same §9 firewall held everywhere else in this registry.

**A two-hundred-and-thirty-ninth, closing task #172 — TPS/H-1B/other
named real visa categories, extending `migrationPathwayPacks.js`'s own
depth one level past its existing six-value classification, and a
real correction to that module's own earlier content along the way.**
`PATHWAY_BY_GROUP` already answers "which broad channel" per ancestry
group; this adds `NAMED_CATEGORY_BY_GROUP`/`namedCategoryFor`, which
answers "which specific, real, named program," for the groups where
one is well-documented enough to name directly rather than forced onto
every group: Temporary Protected Status (TPS), H-1B/employment-based
(EB) visa categories, the Cuban Adjustment Act of 1966, and the U.S.
Refugee Admissions Program (USRAP).

**Checked fresh rather than trusted from this module's own earlier
comments, and the landscape had shifted in exactly the way that
matters.** `haitian`'s and `venezuelan`'s own prior entries described
TPS and humanitarian-protection status as simply active, written before
the administration seated January 2025 began terminating TPS
designations. A fresh check this round (3 Dec 2026) found a
Congressional Research Service fact sheet (updated 22 Oct 2026)
stating TPS has been terminated for 13 countries under this
administration. Specifically: Honduras's TPS was terminated effective
8 Sept 2025 (a federal district court vacated the termination 31 Dec
2025, but the Ninth Circuit stayed that order pending appeal, and DHS
confirmed the termination remained in effect as of Aug 2026);
Venezuela's 2021 TPS designation and its work authorization ended 7
Nov 2025; and the U.S. Supreme Court ruled 6-3 on 25 June 2026 that the
administration may end Haiti's TPS too, with formal effect roughly 32
days later. **El Salvador's TPS is the one holdout still active** per
the same CRS report — DHS has not announced a termination decision for
it, which is exactly why the task's own "TPS" example lands cleanly on
`salvadoran` and nowhere else quite so simply. The separate CHNV
(Cuba/Haiti/Nicaragua/Venezuela) humanitarian parole program — a
legally distinct program from TPS, covering some of the same countries
— is also terminated: DHS ended the process 25 March 2025, the Supreme
Court lifted a lower-court pause on 30 May 2025, and DHS began
revoking parole and work authorization in June 2025.

**Each entry carries its own real `status` and this round's check
date, rather than being written as a timeless fact — the same
discipline this file already holds for CJNG's leadership dispute in
task #161's own module.** `asian-indian`'s H-1B/EB classification and
`cuban`'s Cuban Adjustment Act are both correctly `'active'` and
structurally different from TPS: neither is a renewable designation
subject to the same termination process, and the entries say so
directly rather than implying all five named categories carry the same
kind of real-world volatility. `somali`/`bosnian` name the U.S.
Refugee Admissions Program directly, the real federal mechanism behind
the resettlement already cited elsewhere in this registry.

**Additive only — `describePathway`'s existing `pathway`/`source`
fields are unchanged, and `namedCategory` is a new field that is
`null` for every group this deeper table has nothing to say about,
never a guessed default.** 9 new tests, including one asserting every
status value is a real declared one and every key a real
`ancestryPacks.GROUPS` entry, the same load-time drift guard this
module's own existing `PATHWAY_BY_GROUP` already holds.

**A two-hundred-and-fortieth, closing task #174 — "idle-time-driven
ramp-up in drug organization activity" and "addiction relapse during
collapse," two real gaps in two files that had never read a real
population signal at all.**

**The first half ruled out the naive reading before touching any
code.** "Idle-time-driven" cannot mean the DEALER's own idle time —
`crime.isIdleYouth` excludes anyone holding any real organisation
membership at all, and a gang soldier/associate is a member of a real
gang by construction, so a dealer can never satisfy that function.
The real gap was `drugTrade.js#runStreetDealing`'s own `BASE_DEALING_RISK`
— a single flat constant with no real-world signal anywhere in its
gating, the same shape `crimeHotspotPacks.js` already narrowed for
property crime and `crime.IDLE_YOUTH_WEIGHT` already scales a
different crime calculation by. `recordedMedia.idlePopulationOf`
(task #146's own real per-city idle-population count) is reused AS
IS — that file's own header had already named this exact extension
("a broader adult idle-time measure (task #174, not yet built) ...
a bound to widen later, not a reason to invent one now") before this
round ever started, and the honest answer was to take it at its word
rather than build a second, broader idle concept. `drugTrade.
idleDealingMultiplierFor`/`cityPopulationOf` scale `BASE_DEALING_RISK`
linearly between 1 (no idle population in the dealer's own city) and
the real, already-cited `crime.IDLE_YOUTH_WEIGHT` (1.14, all idle) by
the real idle share — more idle people around a dealer's own market
means more opportunity and demand, never a second, disagreeing
weight. Verified with the fiftieth standing rule's own "boundary draw
rather than a statistical trial" technique: the identical dealer, at
the identical seeded tick, sells only once moved into the real
high-idle city, never in the real zero-idle one.

**The second half found the real "collapse" this engine already
tracks, rather than inventing a second one.** `corruption.
runCollapseLooting`'s own header already states the discipline this
round followed: "`authority.writOf`'s real `lawless` regime is the
real, measured 'collapse' this engine already tracks... never a
second 'has society collapsed here' flag." `behavior.js`'s real,
pre-existing addiction mechanic (`HARMFUL_HABIT`/`'self-medicating'`,
gated on `stress_level` crossing `HARMFUL_HABIT_STRESS`, 60) was
already complete and already universal — but `tick.js#applyConditionStress`,
the one place that feeds it a CHRONIC rather than event-shaped load
(poverty, unemployment, homelessness, each a circumstance rather than
an event), had never read what AREA a resident lives in. A resident of
a real lawless community carried no stress at all for that chronic
fact, only whoever a specific discrete event happened to name on a
given tick. `DAILY_COLLAPSE_STRESS` (3) is a fifth real condition,
calibrated the identical way the other four already are
(`100 * L / rate`): in isolation it settles an ordinary resident at
exactly 60, the same strained/distressed boundary
`HARMFUL_HABIT_STRESS` reuses, and it compounds with the home term
beside it rather than replacing it — a housed lawless resident nets
2.5 and settles near 50 (just under the threshold), a homeless one
nets 4.5 and settles near 90 (well over it), matching real
disaster-behavioral-health literature (SAMHSA's own Disaster
Technical Assistance Center guidance, and the post-disaster
substance-relapse studies it cites): relapse risk rises specifically
when a disaster strips away structure, stability and treatment
access, not uniformly for everyone nearby. `writByCommunity` is built
once per pass, the same `authority.js`-recommended cost discipline
`crime.dangerByCommunity` already follows, never re-measured per
person.

**`applyConditionStress` had no direct test at all before this round**
— reachable only through a full `advanceTick`, the same gap this
file's own export comments already name and fix for every other phase
(`runSecurityPhase`, `runEconomyPhase`, ...). Exported for the first
time here, with the identical "tested on a fixture rather than only
through a full generated world" reasoning. 9 new tests across
`test/tick-condition-stress.test.js` (the five-condition stress load,
isolated by difference and by holding every other contributor fixed,
proving the real self-medicating habit pass actually fires) and
`test/drugTrade.test.js` (the idle-population multiplier's own
arithmetic, and the boundary-draw mutation check).

**A two-hundred-and-forty-first, closing task #175 — "Hebrew
Israelites/Black Panther-style anti-crime black organizations,
variable success vs. cartels/drug dealers" — and it is the first of
these where fresh research changed which real history the task's own
framing pointed at, rather than confirming it.**

**Researched before writing anything, not assumed from the task's own
naming.** The Nation of Islam's 1988 "Dope Busters" housing-project
patrols (Mayfair Mansions/Paradise Manor, Washington D.C.) are real
and well-corroborated across independent outlets — unarmed foot
patrols that identified crack houses within a week, scaled into
multi-city paid housing-authority contracts (the Nation of Islam
Security Agency), and also drew real, reported friction: a Christian
Science Monitor account of a patrol confronting an armed man and then
a TV crew, D.C.'s own police chief initially calling the patrols
vigilantism, and a federal fight over NOI's own hiring practices that
ended with HUD ordering the Baltimore Housing Authority to terminate
its contract in November 1995. The Black Panther Party's local
chapters are independently documented (Bloom & Martin, *Black Against
Empire*, UC Press 2013) confronting the same "underworld economy" —
drug dealers among it — though with a thinner, less detailed outcome
record than NOI's.

**"Hebrew Israelites" is a real, checked, negative finding — the
first time this project's research has disconfirmed the very
precedent a task named, rather than confirming or merely narrowing
one.** Targeted research (SPLC's own Intelligence Report coverage,
among other real sources) found no documented case of a Hebrew
Israelite group or camp running organized anti-crime or anti-drug-
dealer patrols comparable to NOI's or the BPP's; every real,
documented Hebrew Israelite activity found is street preaching and
proselytizing, a different real phenomenon from what the task named
them for. This project's own standing discipline for exactly this
shape of finding (the thirty-second rule's Antifa "terrorist" decline,
the thirty-sixth's STG-classification dead end) is to declare the
real no rather than quietly substitute a different group and let the
naming imply it was confirmed — so `orgArchetypes.js`'s new
`'community anti-crime patrol'` archetype says plainly, in its own
header, that it is calibrated on NOI and the BPP only, and names the
Hebrew Israelite gap as a checked negative rather than an omission.

**The mechanic itself — "variable success" — is the composition-ratio
shape `policing.factionCapacityOf` already established for "does the
force actually on the ground outweigh what it is up against," pointed
at a new real contest.** `drugTrade.antiCrimePatrolSuppressionFor`
reads a founded patrol's own real, live `organization.power` against
the SAME dealer's own gang's real, live power, and the ratio —
`patrolPower / (patrolPower + gangPower)` — scales `BASE_DEALING_RISK`
down. No patrol, or one far weaker than the gang it faces, suppresses
nothing or next to nothing; one that genuinely outweighs the gang
suppresses most of it. That is the real history this is built from:
visibly effective in some housing projects for years, legally and
politically unsustainable in others — never a clean, universal win,
and never a flat invented percentage standing in for one.

**`'community anti-crime patrol'` holds the identical real shape
`'nationalist movement'` already established for a dispersed, non-
territorial civic body**: `type: 'club'`, no `isFaction`, `community_id`
set the identical in-memory way `religiousOrder.community_id` already
is — a patrol operates within ground already held or contested by
whoever is dealing there, never claiming a formal territorial block of
its own. Founded per community, opt-in via `config.antiCrimePatrols`
(default `false`, same posture as `drugTrafficking`/
`motorcycleOrganizations` before it). 8 new tests across
`test/org-archetypes.test.js`, `test/drugTrade.test.js` and
`test/worldgen.test.js`, including a mutation check proving a
dominant real patrol suppresses a real dealer's street sales to zero
across 3000 ticks.

**A two-hundred-and-forty-second, by direct instruction rather than
from the numbered backlog — "art... a scale that can improve... should
be incorporated with the Hawkins scale," then "music, instruments, all
different type of musics," then, asked directly whether to split one
flat `Music` skill by instrument and genre or keep it flat: "do
whatever makes the game most specific."**

**Checked before building anything, and most of the art half already
existed.** `gifts.js`'s own mastery mechanism already reads EVERY
skill — including `Art` and `Construction` — on exactly the Hawkins
calibration the request asked for; `occupations.js` already has a
real `architect` (tier 5, skill `Construction`, source `architecture`)
and a real `entertainer` (tier 3, skill `Art`). Nothing needed
building for painting/architecture/inventing specifically — reported
plainly rather than building a second, duplicate mechanism next to one
already there.

**Music was the one real gap, and splitting it was a real design
choice surfaced as a question rather than decided unilaterally** — it
would have been the first skill in the game split finer than one flat
name, and the direct answer ("do whatever makes the game most
specific") authorized exactly that. The split is grounded in a real,
citable, authoritative taxonomy rather than an invented instrument
list, the same discipline this file already uses Hawkins and Köppen-
Geiger for: Hornbostel & Sachs' 1914 "Systematik der Musikinstrumente"
— still the standard ethnomusicological classification — names four
sound-production families (chordophones, aerophones, membranophones,
idiophones), with electrophones Sachs' own later real addition for
electronic instruments; the human voice is explicitly excluded from
organology (it names artificial devices only), which is the real
reason `Vocals` is kept as its own, seventh entry rather than folded
into one of the five. `traits.js`'s `skills` family and `gifts.js`'s
`SUPPORT` map both replace the one flat `Music` entry with
`Chordophones`, `Aerophones`, `Membranophones`, `Idiophones`,
`Electrophones` and `Vocals` — each calibrated on the Hawkins scale
exactly like every other skill, automatically, since `calibrate`/
`giftOf`/`masteryOf` are already fully generic over `SKILL_NAMES`.

**The one real defect this surfaced, caught by the suite rather than
guessed at: doubling the music vocabulary without an occupation to
match any of it quietly broke a DIFFERENT, pre-existing guard.**
`test/occupations.test.js`'s "aptitude moves which job somebody gets"
measures how much a strong skill raises the measured skill of the job
drawn, rotating through every name in `TRAIT_FAMILIES.skills` — and
before this round, the only two names with no occupation to draw
toward at all were `Music` and `Driving` (2 of 17, already a known,
accepted gap for both). Replacing `Music` with six skills, none yet
wired to any occupation, raised that to 7 of 22 and the test's own
margin (`+5` skill points) dropped from a pass to a measured failure
(35.5 vs. 33.2) — standing rule 20's own shape, caught by the suite
itself rather than by inspection. The real fix was six new real
occupations, not a weakened test: `stringMusician`, `windMusician`,
`drummer`, `percussionist`, `electronicMusician` and `vocalist`, tier
3 (the same grain as `entertainer`/`reporter`), all sourced to the one
real BLS code that actually covers them — SOC 27-2042, Musicians and
Singers, which is not itself split by instrument, the same way
`entertainer` already covers singers/actors/movie stars under one SOC
code the other direction. `business` is a real, not invented,
employer for all six — BLS's own description of 27-2042 names hotels,
restaurants and private/corporate events as real employing contexts
for musicians, alongside the media/club contexts `entertainer`
already covers.

**The genre half ("all different type of musics") is real, and is
reported rather than built as a seventh Hawkins skill — a deliberate
design choice, not an oversight.** A gift is a NATURAL APTITUDE;
nobody is born with an innate gift for country music specifically, so
genre is a second, narrower fact layered on an instrument/voice
skill, the same relationship `jewishObservancePacks.js`'s `branch` has
to `religion`. Checked fresh rather than assumed: RIAA does not
publish a "revenue by genre" category list at all — verified directly
against its own current reports (`RIAA-Mid-Year-Revenue-2025.pdf`,
`RIAA-2024Year-End-Revenue-Report.pdf`), which break revenue down by
FORMAT only. The genre breakdown circulating publicly under that
description is actually Luminate's (formerly Nielsen Music/MRC Data)
Year-End Report, a different organization, and even that could only
be partly corroborated here (six categories, via secondary coverage —
its own full list and exact percentages could not be fetched
directly). The real, directly-verified, current source instead is the
Recording Academy's own live category page: twelve Fields as of the
69th Annual GRAMMY Awards (Feb 2027 ceremony) — General plus eleven
real genre Fields, the structure the Academy consolidated to starting
with the 66th ceremony (2024), superseding the older, commonly-cited
17-Field list. `server/musicGenres.js#genreFieldFor` reads those
eleven (General excluded — it is cross-genre, never a style anybody
performs IN), real, computed, never stored, `null` for anyone not
currently holding one of the six real music occupations — the same
restraint `islamicSectPacks.js`/`jewishObservancePacks.js` already
hold gating on a real upstream field rather than drawing for
everybody. Deliberately equally weighted, stated rather than hidden:
the partial six-category Luminate figures found are differently
bounded from these eleven Fields, and forcing them onto this
vocabulary would be the twenty-fifth/fifty-first standing rules' own
mistake — a handful of real data points is not its own completeness.
Equally deliberately, no instrument-to-genre correlation is drawn — no
real source ties an instrument family to a genre, and inventing one
would be the thirty-third standing rule's fabricated-causal-claim
mistake in a new place. `GET /api/entities/:id/music-genre-field` is
the real, live-read API route, same posture as `GET /api/entities/:id/
influence-rating` just above it. 8 new tests
(`test/music-genres.test.js`) plus a tie-break fixture fix in
`test/gifts.test.js` and the six new occupations' own coverage in
`test/occupations.test.js`.

**`VACANCY_TRAIT_DATABASE_ATTACHMENT.md` and `dev-docs/phase-1-trait-
split/context.md` still literally list `"Music"` in their own copies
of the skills array, and that is correct and deliberately left
alone** — both are historical handoff documents recording what was
originally specified, the same posture this file already holds for
`VACANCY_SEED.md` and every other `VACANCY_*.md` spec file: a
discrepancy between a locked historical spec and current code is
investigated and explained here, never silently rewritten in the spec
file itself. This is a real, named, instructed divergence from that
original spec, not an unnoticed drift from it.

**A two-hundred-and-forty-third, closing task #176 — "youth
recruitment competition, positive orgs vs. gangs reaching idle youth
first."**

Two independent passes already existed and never once read each
other: `recruitment.runChaosRecruitment` (gangs recruiting idle
youth) and `youthPrograms.runYouthProgramTakeovers` (families/tribes
taking over real schools/parks/stadiums to occupy idle youth, task
#169). A community where every real youth-program-capable property
was under positive family control recruited for a gang exactly as
fast as an identical community with no program at all — the literal
"vs." in the task's own name was unbuilt.

**A real external effectiveness figure was checked and deliberately
NOT reused, because `gangInterventionPrograms.js`'s own header
(task #162) had already found the honest answer: every such number is
either self-reported only (GRYD) or, where independently evaluated
(Cure Violence/Chicago), of genuinely mixed significance.** Borrowing
either as "youth programs reduce gang recruitment by X%" would
misstate real, contested evidence as a settled universal constant —
exactly the mistake that file was built to avoid repeating elsewhere.

**The fix reuses the identical "two real competing forces, ratio of
power" shape `drugTrade.antiCrimePatrolSuppressionFor` already
established**, pointed at a different real contest.
`youthPrograms.youthProgramSuppressionFor` sums each real family's
`familyTraits.cohesionOf` (rescaled from its own documented [0, 1]
range onto the same 0-100 band `organization.power` already uses —
summing an unscaled [0,1] figure directly against a 0-100 one would
silently make every family's real contribution negligible regardless
of how cohesive it actually is, the twelfth standing rule's own
"scaled wrong recalibrates the world" failure in a new place) across
every family that CURRENTLY holds (`property.getCurrentOwner`, never
"ever attempted") a real school/park/stadium takeover here, against
the sum of every real gang's own live `organization.power` actually
present in the same community. `recruitment.runChaosRecruitment`'s
own chance is multiplied by `(1 - suppression)` — zero where no real
program holds anything yet (an ordinary gang recruits exactly as
before, unchanged; both of this file's own prior "never recruits with
no gang/no danger" tests still pass byte-for-byte), rising toward 1
only where real, cohesive families outweigh the real gangs actually
contesting the same ground.

A real, mutation-style comparison (`test/youth-programs.test.js`)
confirms it does something rather than nothing (standing rule 20): an
identical dangerous community, same gang, same idle youth, recruits
measurably less over 1500 ticks once a real family actually runs the
local school than one where nobody ever took it over. 10 new tests
across `youthPrograms.js`'s own file (controllingFamiliesIn,
youthProgramPowerFor, gangPowerFor, youthProgramSuppressionFor, and
the wired comparison), plus the real lazy-require
`recruitment.js` now carries for `youthPrograms.js` — a top-level
require would have been the exact circular-require trap
`justice.js#ensurePrisonGang`'s own header already names and works
around identically, since `youthPrograms.js` already requires
`recruitment.js` for `BASE_RECRUITMENT_RISK`.

**A two-hundred-and-forty-fourth, closing task #177 — "open-air drug
markets + illegal gambling houses as emergent collapse-era
landmarks/activity."**

Both real phenomena were checked for a per-city register this project
could import, the discipline every other pack in this file follows,
and neither has one — open-air markets and back-room gambling houses
are hyperlocal and often temporary, not standing civic institutions
with a public address list a national source would carry. The honest
precedent is the thirty-fourth standing rule's own two-city exception
for crime-hotspot data: no national register exists at this grain, so
this is EMERGENT, derived live from substrate this engine already has,
never an invented per-city count.

**"Collapse-era" is `authority.js`'s own real lawless regime, not a
second invented chaos threshold** — the seventeenth standing rule's
lesson applied before the mistake: a governed or merely contested area
still has the state's reach answering for what happens there, so
neither reading fires unless `authority.writOf`'s own real `regime`
reads `lawless`.

**The site is a real vacant/condemned property, task #47's own
substrate** (`property.isCondemned`, `properties.occupants` empty) —
the honest real-world setting for either phenomenon, not an ordinary
occupied home or licensed business. Several real candidates in one
community resolve by worst real condition first (most visibly
abandoned is most plausible), tied on the lower real id — the
identical deterministic-pick shape `justice.js#ensurePrisonGang`'s own
leader draw already uses.

**Gated on a real operator actually being there — an abandoned
building in a lawless area with nobody running anything is just an
abandoned building.** `drugTrade.gangOf`/`membership.gangTierFor`'s
own real soldier/associate floor (the identical population
`runStreetDealing` and `loanSharking.operatorGangFor` already require)
is reused unwrapped into a presence check: a real person actually
holding a real substance for the drug-market reading; a real
qualifying street-level operator, with no substance required, for the
gambling-house reading, since real-world illegal gambling has no
equivalent "holding inventory" fact to check.

`server/collapseMarkets.js` is the new file — `openAirDrugMarketIn`/
`illegalGamblingHouseIn`, real, live, never stored, `null` the moment
any one real condition stops holding (standing rule 3's own posture,
same as `influence.influenceRatingOf`). `GET /api/communities/:id/
open-air-drug-market` and `GET /api/communities/:id/illegal-gambling-
house` expose them. 11 new tests, built against the identical
constructed-`lawless`-world recipe `test/corruption.test.js`'s own
`lawlessCommunity` helper already established and verified.

**A two-hundred-and-forty-fifth, and it is a correction to this file's
own prior claim before it is anything else: task #178's brief itself
("extend existing gang-war triggers") assumed a trigger that did not
exist.** The two-hundred-and-twenty-second standing rule's own
sentence — "every real gang war this engine has ever run taught its
fighters nothing" — read as if real gang wars had already been
happening. A repo-wide `grep -rn "resolveGroupFight" --include="*.js"
.` found exactly one caller: `test/group-fights.test.js` itself.
`server/groupFights.js` (task #117) has been real, tested and complete
since it was built, and nothing in the tick pipeline had ever once
called it. This file's own thirty-second rule already named the shape
— "a proposal approved before the premise was checked is not a
decision to execute anyway once the premise turns out to be wrong" —
applied here to the task brief itself rather than to my own earlier
reasoning. `server/turfWars.js` is the first real caller, built and
documented as that rather than smoothed into "extended."

**Three real, independent stakes, all already-real substrate from this
and earlier rounds — nothing invented to give the new caller something
to call about.** The real open-air drug market and illegal gambling
house (`collapseMarkets.js`, task #177) are each exactly one real
property per community; two or more distinct real gangs each
independently dealing/operating there is a real, already-possible
scarcity. Real taxation rights reuse `authority.holderOf`'s own
strongest-faction-wins resolution — a second, weaker real faction
holding its own `territory_blocks` row in the same community is a
real, already-possible data condition the schema never prevented, and
it already has a real grievance, because `extortion.js`'s own
holder-takes-all design means it never gets to tax no matter how real
its own hold is. `territory_blocks.status !== 'contested'` is the
identical filter `holderOf` itself already applies, reused rather than
redefined. A full "gang seizes a rival's territory block by force"
mechanic was deliberately scoped OUT — it would need a new
`control.js` scale and changes to `authority.js`'s own block-ownership
model, too large an addition for reusing an already-possible rivalry
condition.

**The rate a real contest breaks out at reuses the identical
"chaos is a real, moving measure, never an invented cutoff"
discipline this round's own sibling files already hold** —
`recruitment.BASE_RECRUITMENT_RISK` scaled by `crime.dangerByCommunity`'s
own real score, not a fourth magic number. `authority.writOf`'s own
real `regime` gates it the same way it gates `collapseMarkets.js`: a
governed or merely contested area still has the state's own reach
answering for what happens there.

**No second ledger — the losing side's own reduced real presence IS
the result, read back automatically the next time anything asks.**
Each side is the real, resident soldier/associate roster of one real
gang, the identical floor `drugTrade.js`/`loanSharking.js`/
`collapseMarkets.js` already require. `resolveGroupFight` already
changes who is left standing (death, hospitalization), and every "who
holds this" read this engine has (`collapseMarkets.*In`,
`authority.holderOf`) is computed live from who is actually still
there — a turf war's outcome needs no ledger of its own.

**A real correctness gap found in the immediately-prior round's own
code, fixed here because it was load-bearing for this round's own "no
second ledger" claim.** `collapseMarkets.js`'s `residentsOf` had no
status filter at all — an imprisoned or hospitalized real resident is
not available to deal or book anything, the identical real exclusion
`recruitment.eligibleCandidates` and `groupFights.isHospitalized`
already hold. Fixed at the one real source both of that file's own
presence checks already share, rather than worked around in the new
file.

**A test-fixture completeness bug, not a production defect, caught the
real group-fight severity path actually firing for the first time.**
`test/turf-wars.test.js`'s own `world()` fixture initially omitted
`individualFinances` (and several sibling arrays other fixtures in
this project already carry, e.g. `test/corruption.test.js`'s own
`world()`) — invisible until a real turf war's real death actually
triggered `mortality.killEntity` → `succession.settleEstate` →
`economy.getLatestFinances`, which assumes the array exists. The
sixth standing rule's own shape, one level further downstream: a
fixture that never exercises a real death path never finds out it is
incomplete.

**A second, real twenty-fourth-rule violation caught in the same
test**: its own first draft asserted the resulting fight's `stake`
would always be `'drug market'`, when the fixture it built also
satisfies the gambling-house condition — any gang member defaults to
the real `'associate'` tier floor with no faction traits set (the
identical default `collapseMarkets.test.js` already verifies), so
holding a real substance for the drug-market reading also qualifies as
a real bookmaker for the gambling-house reading. Both stakes are
simultaneously real and contested in that fixture; asserting one
specific stake asserted an accident of the seed rather than the
property actually being tested. Fixed to accept either real stake.

**A two-hundred-and-forty-sixth, task #179 — "enclave-area reporting +
displaced/out-of-place population + NPC travel abroad" — plus a live
follow-up instruction ("hit the different type of towns... small
town, country town, lake town, river town... a state, a country...
different cave. All these things should be missions.") built in the
same round. All four pieces are the identical shape this file keeps
reaching for: a real comparison nobody had made yet, over substrate
that already existed.**

**Enclave reporting was most of the way built already, under a
different name.** `demographics.compositionOf` already computed a
full ethnicity/religion/language distribution plus a Simpson
diversity and a dominant SHARE, and `statistics.js` already exposed
`ethnic_diversity`/`dominant_ethnicity_share` per community from
exactly that. What neither answered is the real definition of an
enclave: not how concentrated a community is on its own, but how much
MORE concentrated than the real city around it. `server/enclaves.js`'s
`enclaveProfileFor` is a real location quotient — this community's
share of a group, divided by that SAME group's share of the real city
it sits inside — across all three real dimensions `compositionOf`
already measures, never a single invented "is this an enclave"
cutoff. The seventeenth standing rule's own lesson about a calibrated
threshold needing real measurement applies here with nothing to
calibrate against, so the ratio is reported and left for whoever
reads it, the same posture `dominant_ethnicity_share` already takes.
`ethnic_concentration_ratio` is the one scalar `statistics.js`
exposes, under a new `ratio` unit added for the identical reason
`tier` already got its own: squeezing a value centred on 1.0 onto
`index`'s 0..100 scale would lose the one thing the number means.
Read-only, never stored, the same posture every derived rollup here
already holds.

**Displaced population needed no new field — the substrate already
existed, under a function built for a different statistic.**
`births.birthCommunityOf` already resolves where somebody was
actually born (the earliest real `migration_events` row, falling back
to the live field for anybody who never migrated), built for
`birthsIn`'s own birth-rate statistic. Nobody had read it against a
resident's own live `communityId`. `migration.js#displacedResidentsOf`
/`displacedResidentShareFor` are exactly that comparison, nothing
more.

**Travel abroad was already mechanically possible — only the
recognition was missing.** `travel.js#beginJourney` was already
region-blind by construction: it looks up `destinationCityId` with no
region check anywhere in the file. A cross-region journey already
worked the moment task #110's multi-region substrate existed in the
same world (exercised only by `test/multiRegion.test.js` until now).
`isAbroadJourney(worldState, originCityId, destinationCityId)`
compares the two real regions' own `countryKey` — never the region
id, since two regions sharing one real country are domestic — and
`beginJourney` now carries a real `abroad` flag on the journey it
opens, read once at departure, the same scope boundary the real
vehicle pace already holds. An ordinary single-region world always
reads `false` (`null !== null`), so no existing world's behaviour
changes by one bit.

**The touring missions, by direct instruction, are the identical
shape one level up: two real merges, named rather than silently
duplicated, because this engine's own real geography does not
distinguish what the request named six ways.** "A small town" and "a
country town" are the identical real condition — there is no rural/
urban dimension anywhere beyond a city's own real population
(`drugTrade.cityPopulationOf`, already real and already exported), so
both collapse onto ONE relative classification: below the world's own
median city population, the same relative-rather-than-invented-
absolute discipline `areaStats.povertyLine` already uses for poverty.
"A state" and "a country" are the identical real condition too — this
engine has no sub-national state layer at all, checked directly
against `migration.generateRegion` (task #110): the one real
geographic layer beyond a city is a region/country, read here through
the same `isAbroadJourney` built in this round. `lake_town`/
`river_town`/`cave` are each a real, already-registered `properties
.landmark_category` (`landmarks.js`, tasks #80/#114) — `lake`, `river`
and `cave-system` respectively — the same real vocabulary `vehicles
.WATER_LANDMARK_CATEGORIES` already reads two of for a different real
purpose (boat launch/landing).

`server/missionVariety.js#offerTouringMission(worldState, npcId,
targetType, options)` is the one real mechanic behind all five real
kinds: find the real nearest OTHER city that qualifies, the identical
selection rule `offerNomadicMission` already established for getting
a nomadic group back to the closest honest resettlement. Five named
wrappers (`offerSmallTownMission`, `offerLakeTownMission`,
`offerRiverTownMission`, `offerCaveMission`,
`offerDifferentCountryMission`) call it, the same "naming a real
opportunity, never a new mechanic" role every sibling `offer*Mission`
function in that file already plays.

**A real test-fixture pollution bug, caught before it shipped, not
after.** The first draft of the touring-mission tests reused this
file's own shared, accumulating `engine.WorldState` the way every
narrower, locally-scoped sibling test in `missionVariety.test.js`
safely does. `offerSmallTownMission` and `offerDifferentCountryMission`
both scan the ENTIRE real world (every city's population, every real
region) by design, so a stray zero-population or cross-region city
left behind by an EARLIER, unrelated test in the same file answered a
"which real city qualifies" scan it was never meant to be part of —
the identical reason `offerExpansionMission` already needed its own
isolated `expansionWorld()` fixture rather than the shared one. Fixed
the same way: a dedicated `touringWorld()` fixture, isolated per test.

**A real, naive-grep firewall test caught something it was not built
to catch, and the fix was to extend its allowlist, not weaken the
check.** `test/ethnicity.test.js`'s "exactly one module reads it"
test flags any `server/*.js` file whose text contains the substring
"ethnicity" at all, outside a short allowlist. `enclaves.js` never
reads `npc.ethnicity` directly — it only passes residents through to
the already-allowed `demographics.compositionOf` — but its own
comments and its `DIMENSIONS` array literal both say "ethnicity," so
the test (correctly) flagged a new reader until added to the
allowlist, the identical posture `statistics.js` already holds there
for the same reason.

11 new API routes/functions in total: `GET /api/communities/:id/
enclave-profile`, `GET /api/communities/:id/displaced-residents`; 7
tests for `enclaves.js`, 2 more exercising its `statistics.js` wrapper,
3 for `migration.js`'s displaced-population reader, 3 for `travel.js`'s
abroad flag, 7 for the five touring missions.

**A two-hundred-and-forty-seventh, closing task #180 — "full real
military rank/branch taxonomy (Army/Navy/Air Force/Marines/Coast
Guard, officer+enlisted)" — and it needed a structurally bigger gap
closed than the title alone suggests, because the branch itself did
not exist, only the rank question did.**

**Checked directly first, and the real scope was narrower AND wider
than assumed.** `subGovernment.js#MILITARY_ROLES` already named this
task by number, splitting a military organization's sub-leaders into
a commissioned-officer corps and an NCO corps "without committing to
any one country's specific rank names, which stays task #180's own
job" — so the officer/NCO structural split was real and done before
this round started. What was NOT real: `orgArchetypes.js` had exactly
one `type: 'military'` archetype, `paramilitary`, and its own note
says plainly it is "not the state's." There was no real, named STATE
armed-forces branch anywhere in this engine, not even as unwired
reference data — a bigger absence than "no rank ladder," closed
first.

**Five real branches, named and bounded the same way every other
scope line in this file is — build what was asked, name what was left
out.** The task names Army, Navy, Air Force, Marine Corps, Coast
Guard. The U.S. Space Force (2019) is a real sixth branch and is
deliberately absent, said so in `militaryRanks.js`'s own header rather
than silently included or silently omitted.

**Two research corrections caught before any code used the wrong
assumption, and one real current change confirmed.** The Army did NOT
rename any enlisted title in 2024 — what happened in 2021 was a
lateral E-4 Specialist→Corporal move after Basic Leader Course, not a
renaming; the real 2024 rank-naming event belongs to the Space Force,
a different, out-of-scope branch. The Navy's enlisted rating titles
were NOT touched in 2023 — the CNO announced scrapping them in Sept
2016 and reversed that three months later the same year; the
traditional titles this file uses have been stable since. The real,
current structural change this file DOES carry: the Air Force
reinstated its Warrant Officer corps in 2024 after roughly 65 years
without one — narrow in practice (two cyber/IT specialties so far),
but the full W-1 through W-5 pay-grade structure was legally
reauthorized, so `WARRANT_GRADES['air force']` says so rather than
reporting a branch that has none, which was true until 2024 and is
not true now.

**Real branches genuinely do not share one warrant ladder, and this
file reports that rather than assuming uniformity.** Army and Marine
Corps run the full W-1 through W-5. The Navy's W-1 exists in law but
is unused (warrants commission directly at CWO2 since a 2018 program
re-establishment) — real active range W-2 through W-5. The Coast
Guard's real active range is narrower still, W-2 through W-4 only, no
W-1 and no W-5. `WARRANT_GRADES[branch]` names exactly what each
branch actually has right now rather than an invented uniform 1..5
that would hand the Coast Guard three grades nobody there has ever
held. The one real E-9/O-10-adjacent billet per branch (Sergeant Major
of the Army, MCPON, CMSAF, Sergeant Major of the Marine Corps, MCPOCG)
is carried as data (`SERVICE_SENIOR_ENLISTED`) and never offered as an
assignable grade several people could hold — the same posture
`governor_npc_id` already holds for a single real seat elsewhere in
this engine. The one real wartime-only, currently-vacant special rank
above O-10 that Army and Navy each have in law (General of the Army,
Fleet Admiral) is deliberately excluded from the ordinary assignable
ladder for the identical reason.

**`organization.archetype` already carried exactly the field this
needed, so no second `branch` field was invented.**
`orgArchetypes.found()` sets `organization.archetype = archetype` in
memory on every organization it generates. Naming the five new
archetypes exactly as the five real branch keys `militaryRanks
.BRANCHES` already uses means `organization.archetype` IS the real
branch identifier `militaryRanks.rankTitleFor` reads — the third
standing rule's own discipline (don't duplicate a computable fact)
applied to a key instead of a rollup.

**None of the five new archetypes needed `worldgen.js` wiring, and
checking that first avoided inventing a spawn-frequency claim nobody
measured.** `orgArchetypes.js`'s own `describeArchetypes` comment
already says most archetypes in that file are deliberately NOT
auto-instantiated by generation — only a few, like `'national guard'`,
are explicitly wired behind an opt-in config flag, and the rest exist
as a foundable vocabulary for whichever caller wants one. The five
real branches hold that same default posture, confirmed by reading
the file rather than assumed from the pattern.

**`enlisted` is `officer`'s own real complementary post, reusing
`officer`'s established (non-textbook) SOC mapping rather than
introducing the textbook-correct one.** `occupations.DEFINING_POST
.military` was already `officer`; `enlisted` (tier 2, `Combat` skill,
same `military`/`government` employers) is the real post below it —
"a branch with no roster below its own officer corps is not a real
military." Checked against the twelfth standing rule's own aptitude-
dilution trap before adding it: `enlisted` shares `Combat` with
several already-populated occupations (including `officer` itself),
unlike task #176's six brand-new, zero-mapped music skills that broke
a test the same way. `labourPacks.js`'s `SOC_GROUP_BY_OCCUPATION` maps
`enlisted: '33'`, reusing `officer`'s own existing Protective-Service
group rather than the real SOC 55 (Military Specific Occupations) —
a deliberate minimal-diff choice, not a claim that 33 is the textbook-
correct code, with `world-layer/imports/blsImport.js`'s own copy kept
byte-identical per that file's own duplication rule.

**The live-assignment half — a real rank for a real person — mirrors
`membership.gangTierFor`'s own shape, in the same file, for the same
reason that function already lives beside the hierarchy it reads.**
`membership.militaryRankFor(worldState, organizationId, entityId,
tick)` returns `null` for any organization whose `archetype` is not
one of the five real branches, and for anyone not really employed
there as `officer` or `enlisted` (`employment_records.position`) —
the identical real substrate `gangTierFor`'s own `enforcer` check
already reads. **Grade is flagged interpretive, the same posture
`travel.js`'s historical pace constant already holds**: no document
anywhere gives a real promotion timeline, and the real DoD time-in-
grade rules are complex and waiver-dependent, so asserting an exact
replica would be a false claim of precision this file has no citation
for. `YEARS_PER_GRADE` (2) is a declared, stated scale rather than a
hidden one — one grade per two years of real, continuous tenure in
that position at that organization (`employment_records.start_tick`,
the real field `hireEntity` already writes), capped at the tier's own
real ceiling (`militaryRanks.highestGradeFor`) so nobody is ever
promoted past a grade their own branch does not have.

No new API route — task #180 is pure data and mechanism, read live by
whichever future caller wants a rank, the same posture
`influenceRatingOf` holds before anything surfaces it on a dashboard.
13 new tests: 7 for `militaryRanks.js` itself (branch/grade/tier
bounds, the real warrant-grade gaps, the two real officer ladders),
6 for `membership.militaryRankFor` (non-real-branch, non-officer/
enlisted, branch-correct grade-1 title, tenure-scaled grade capped at
a real ceiling, officer/enlisted tiered independently, an ended
employment record read as no post at all), plus 3 more extending
`org-archetypes.test.js` for the five new archetypes themselves.

**A two-hundred-and-forty-eighth, closing task #181 — "collapse-era
military/elite bunker-prep lore + returning members who become
targets" — and the real gap was narrower than a first read of the
title suggests, because `GOVERNMENT_RETURN_LORE.md`'s own §3 had
already named and deferred exactly this to task #181 by number, and
checking that document first turned "build a bunker mechanic" into
"compose three real substrates that had never been read together."**

**A real property's own bunker-prep facts are three real, separate
things this engine already modelled, never once read together.**
`property.js`'s real `locked` field (task #100), real unequipped
`food`/`water`/`medicine`/`protection`-category holdings
(`items.js`'s own §26 `TRADE_CATEGORIES` — `protection` is the real
firearm/ammunition category `weapons.js` registers everything armed
under), and real `officer`/`enlisted` employment history at one of
the five real military branches (task #180's own taxonomy). `server/
bunkerPrep.js#bunkerProfileFor(worldState, propertyId)` reports all
three, `null` for no real property, with **deliberately no invented
"how prepared is prepared enough" cutoff** — the seventeenth standing
rule's own warning, with nothing real to calibrate against here: the
numbers are reported, and whoever reads them decides.

**"Elite" needed no new field, and checking that first mattered more
than building one.** Tasks #188/#192/#193 (the politician/elite
narrative, elite secret meetings, elite mega-corporations) are their
own separate, still-pending rounds, confirmed unbuilt before writing a
line of this one — `bunkerPrep.js` does not assume or require any of
them, and a property's own occupants' real `economy.getNetWorth` is
the one existing "elite" signal this engine actually has, left for a
caller to read directly rather than wrapped in an invented boolean
this file would have to draw an uncited line to produce.

**"Returning members" is a structural fact, not a new timestamp.**
`economy.endEmployment`'s own header already explains why there is no
`end_tick` column — "the engine must READ it, and nothing does." This
round is that reader, so the absence stays a deliberate, declared
choice rather than an oversight: `bunkerPrep.returningMembersOf
(worldState)` names every living entity whose MOST RECENT real
employment record at one of the five real branches has `status:
'ended'`, read entirely from facts the schema already carries. No
"how long ago" window is asked, the identical posture `membership
.gangTierFor`'s own `enforcer` check already holds for "do they hold
this position NOW," never "for how long."

**"Who become targets" is proven against the real mechanism that
already exists, never a second, competing one built beside it — the
fourteenth standing rule's own trap, avoided rather than walked into.**
`crime.js#runDeprivationCrime` already picks, per real community, the
one resident worth stealing from by real net worth above the real
poverty line. A returning member who comes home with real savings or
a real held firearm is already exactly who that existing, generic
selection would pick, with zero new targeting logic added.
`test/bunker-prep.test.js`'s own composition test proves this
directly: a real returning member with real net worth is run through
a real seeded series of `runDeprivationCrime` ticks, and the real
theft it eventually records names them as the victim — not asserted
in a comment, verified against the live function.

New `GET /api/properties/:id/bunker-profile`, `GET /api/returning-
military-members` routes and a new `returning_military_members`
community statistic. `dev-docs/BUNKER_PREP_LORE.md` is the narrative
half, holding the identical "nothing in `server/` reads this
document" posture tasks #108/#131's own lore files already hold — the
mechanism is the real deliverable, the story is honest evidence for
it. 14 tests for `bunkerPrep.js`, 1 more extending
`statistics.test.js`.

**A two-hundred-and-forty-ninth, closing task #183 — "mass-casualty
aversion norm + real environmental/community word-of-mouth consequence
of mass death" — and the real crux was that "mass-casualty" was not a
detectable fact at all, checked directly before anything else: the
one real engine mechanism that can and does kill more than one person
in a single real event already computed that fact and threw it away.**

**`groupFights.js#resolveGroupFight` already loops over a fight's real
losers and can call `mortality.killEntity` more than once in a single
real call — multiple real deaths from one event already happen.** But
`crime.recordCrime` is called once per fight naming only
`losingIds[0]`, and the full per-person `outcomes` array (every real
severity, dead included) was computed and discarded the moment the
function returned. `mortality.recordDeath` itself writes one real
`historical_records` row per death with no community and no link to
any other death from the same event. There was no real way to ask
"did more than one person die here at once" from the data this engine
already stores — the real gap was the aggregation itself, not a norm
or a consequence to hang off one that didn't exist yet.

**`MASS_CASUALTY_MINIMUM_DEATHS` is 2, and no higher — the plain,
uninvented reading of the word "mass," not a figure this file has any
citation to raise past the floor that makes the word true at all.**
`server/massCasualty.js#recordMassCasualtyEvent` is called from
`resolveGroupFight` itself, right where `recordCrime` has just
derived the real community for this fight — reusing that real
derivation rather than a second, possibly-disagreeing one.

**The real community consequence reuses `crime.WITNESS_STRESS`
directly, exported for exactly this, rather than inventing a second
number for the same underlying fact at a wider real reach.**
`crime.js#recordCrime`'s own bystander block already gives a
community's real residents stress and a real word-of-mouth
`entity_knowledge` row, but only for `category === 'gun'` incidents —
"an ordinary theft... does not alarm a whole neighbourhood the way a
gun being fired does," in that file's own words. Multiple real deaths
from one event is at least that alarming, so `massCasualty.js` applies
the identical real magnitude to every real `active` resident of the
real community (the dead excluded; a hospitalized survivor excluded
too, by the identical `status === 'active'` convention `areaStats
.residentsOf` already holds for exactly this reason) — never a
new, uncited stress number for what is honestly the same real fact
this engine already measures elsewhere.

**"Aversion norm" is modelled as a real, bounded cost to feeling
safe — never a second, invented weight grafted onto `crime
.resolveAggression`'s own calibrated escalation, the identical
caution the fortieth standing rule already held declining to touch
that system with `crimeHotspotWeight`.** `massCasualty.aversionFor
(worldState, communityId)` is relative, not an invented absolute, the
same discipline `areaStats.povertyLine`/`membership
.gangMembershipRate` already hold: every real death from every real
mass-casualty event a community has ever had, divided by its own real
CURRENT population, capped at 1 — no time decay invented either, the
identical reason `heat.js`'s own header already declines to invent
one. Read by `motivation.js`'s own `safety` need satisfier, the same
real seam `heat.worstHeat` already uses (the fifty-third standing
rule) — zero for the overwhelming majority of communities, which have
had no real mass-casualty event, so an ordinary person's safety is
unaffected exactly as before this term existed.

**A real test-setup trap, found and fixed before it shipped: a badly
mismatched HEAD COUNT, not a skill gap, decides a group fight at scale
— the "1 vs 12" test's own comment already said so, and this round
re-learned it the hard way at 1 vs 150 and 1 vs 200.**
`sizeEdgeFor`'s own bounded mob bonus (capped at 20) swamped a lone,
maximally-skilled fighter's entire real rating advantage — the mob
won every single trial, by design, which is the file's own stated
real-world claim ("a mob really can beat one elite fighter"), not a
bug. The real fix was EQUAL-SIZED sides (forty a side), which holds
`sizeEdgeFor` at exactly 0 for both and lets the real skill gap alone
decide, reliably, across every real entity-id offset the rest of the
suite could hand this test.

New `mass_casualty_aversion` community statistic; no new API route —
pure mechanism and a reported fact, read live by `motivation.js`.
10 tests for `massCasualty.js` itself, 2 more extending
`test/group-fights.test.js` (the real integration, and the real
single-death non-event), 2 more extending `test/motivation.test.js`
(the real safety cost, and real scoping to the one community it
happened in).

**A two-hundred-and-fiftieth, from task #186 — "animal companions
(dogs and other controllable animals) for defense/companionship" —
and it is the cleanest confirmation yet that checking first changes
the shape of the build.** `grep -rni "animal\|pet\|companion"
server/*.js` before this returned no per-animal entity anywhere: the
zoo-escape mission (task #135) is a property-hazard event with no
animal count or type, the hunting mission (task #133) gates on the
`hunter` occupation and an abstract `raw_meat` production item, and
the fifty-first standing rule's own research round explicitly
declined to build a real FAO livestock / IUCN wildlife dataset,
leaving "animals" an honest, stated gap rather than a quiet one.
None of that is a population-scale wildlife model, and this task did
not ask for one — it asked for a companion a person can take in.

**A companion is an ordinary real item, the identical shape
`vehicles.js` and `media.js#WALKIE_TALKIE_ITEM` already established —
no new entity table, no per-animal instance.** `dog`/`cat` register
under the real, previously-unused §26 `livestock` trade category
(`items.js` has carried it since the catalogue was written; nothing
but `produce.js`'s own `raw_meat` tag had ever read it), hold,
transfer and equip through the exact same `server/inventory.js`
mechanism every other item already uses. `adoptCompanion` is real
carry-capacity-gated (task #34, the same check `discovery.search`'s
own book pickup already applies) and gives the item already
equipped — the one real precedent for that, `roguePolice.js`'s own
officer firearm issuance, since `inventory.equip` itself turned out
to have no real caller anywhere else in this engine, checked directly
rather than assumed.

**Defense is the individual-scale sibling of
`heists.targetDefenseOf`, not a second, invented mechanism.**
`crime.js#runDeprivationCrime`'s own deprivation theft had no
victim-side resistance term at all — once triggered, the victim
always lost their least valuable unequipped item, with no success or
failure step, ever. `companions.deterredByCompanion` is that term's
first real appearance: a flagged-interpretive, moderate chance
(`GUARD_DOG_DETERRENCE_CHANCE`, 0.35) that a real equipped `dog`
turns a theft attempt away, `false` immediately with no seeded draw
at all for anyone without one — bit-identical to every world before
this file existed. `cat` is real companionship with no documented
guard function and is deliberately never in `DEFENSE_CAPABLE_TYPES`.

**Deliberately, again, not touched: `keys.resolveAggression`.** The
fortieth standing rule's own precedent for `crimeHotspotWeight` and
the two-hundred-and-forty-ninth's own repetition of it for
`massCasualty.aversionFor` both held the identical line a third time
here — a real weight stays out of that system's own four-measured-
attempt calibrated escalation floor (the seventeenth standing rule's
case study), wired instead into the one real place an individual
victim's own resistance was always missing a term.

**Companionship folds into `motivation.js`'s existing `friendship`
satisfier as a real floor via `Math.max`, never a second number
averaged against the others.** A real, equipped companion animal
(either species — `companions.hasCompanion`) raises friendship to
`COMPANION_FRIENDSHIP_FLOOR` (0.4, flagged interpretive, the same
honesty `massCasualty.aversionFor`'s own fraction holds) for somebody
who would otherwise have none, and never lowers it for somebody whose
four real trusted relationships already reach the ceiling of 1 — the
identical "floor, never a ceiling" shape the two-hundred-and-forty-
ninth standing rule's own aversion term holds for safety, one need
over.

New `companion_animal_ownership_rate` community statistic; new
`adopt-companion` player verb, with no dedicated REST route of its
own — the same posture `manufacture-ammunition`/`find-contact`
already hold, since nothing besides a player action calls for one —
confirmed live through the real dispatcher (`engine.dispatchAction`),
not only the module: a real citizen adopted a dog, the dashboard
reported it live, and a second adoption attempt was refused with the
real reason rather than silently replacing the first. 12 tests for
`companions.js` itself, 2 more extending `test/crime.test.js` (a real
dog deters SOME, not all, thefts against its owner; a real cat
deters none), 4 more extending `test/motivation.test.js` (the real
floor, the real non-regression against an already-higher friendship
level, and both species counting as real companionship regardless of
defense capability).

**A two-hundred-and-fifty-first, from task #187 — "comprehensive real
government department/agency depth" — and it is this file's own
twenty-first-standing-rule shape, aimed at a single ORGANIZATION
instead of a landmark pack: a real place managed by the wrong body is
indistinguishable from one managed by nobody, until it is measured.**

All twenty spec documents were searched first, the identical
discipline `orgArchetypes.js`'s own header already holds for every one
of its entries — none names a real department or agency taxonomy, so
there was nothing to implement from. What checking first actually
found was narrower and more concrete than "no taxonomy exists":
`landmarks.KEY_BUILDING_TYPES`'s own `fire-station`/`ems-station`/
`ranger-station` entries (`propertyType: 'government'`) were ALL
operated by the exact same single civilization/region government
organization `worldgen.js`'s own `unoperatedLandmarks` pass assigns to
every `propertyType: 'government'` landmark. Measured directly before
this round: a firefighter, a paramedic and a park ranger were, in a
generated world, literal coworkers of the head of state — structurally
identical employees of the identical organization, with no real
department standing between either of them and the seat of government.

**Three real, universally-documented municipal department kinds close
it — `'fire department'`, `'emergency medical services'`, `'parks and
recreation department'`, all `type: 'government'`, `reach: 'city'` (a
real value this table had never needed before `'national guard'`'s
own `reach: 'region'`, and a narrower one than that: the real scope a
municipal department actually operates at) — never a specific named
real city's department, the identical generic-kind discipline this
file's header already states for every other `orgArchetypes.js`
entry.** `worldgen.js`'s existing `unoperatedLandmarks` loop (the same
pass that already gives prisons and religious landmarks their own real
operator) now founds one of these, lazily, the first time a city needs
one — per CITY, never per building, because a real fire department
runs more than one station — and reuses it for every later
`fire-station`/`ems-station`/`ranger-station` the same city places.
Opt-in (`config.civicDepartments`, default `false`), the same posture
`nationalGuard`/`prisonStaffing`/`portCargoImports` already hold: off,
every existing call to `generateWorld()` gets the exact unchanged
world the whole suite already asserts against.

**Three deliberate scope boundaries, named rather than silently
decided.** `hospital`/`library`/`school`/`job-corps-center` are NOT
touched — checked directly first, and they already have their own
distinct per-city `organizations.type` (`CITY_INSTITUTIONS`, task #69,
`'school'`/`'hospital'`/`'library'`), a separate real mechanism this
round does not reopen (and whether that mechanism's own building is
correctly the real hero-tier landmark of the matching category, rather
than whichever free commercial property happened to be nearest, is a
real, separate, further question this round does not chase either).
`government-building`/`university` stay on the generic government
operator — a general city hall and a university's own institution have
no obviously distinct REAL municipal-DEPARTMENT identity the way fire/
EMS/parks service does. `military-base` stays untouched for the
strongest reason of the three: that file's own existing comment on it
already says its generic operator is "on purpose, not a new org
archetype" — a prior decision, not an oversight this round gets to
silently relitigate.

No new statistic and no new player verb — this closes a structural
fact about WHO operates a place, not a new measurable rate or a new
thing a player does, and forcing either into existence here would be
inventing scope the task never asked for. 3 new tests extending
`test/worldgen.test.js`: the opt-in default-off byte-for-byte guarantee,
the real separate-department-not-generic-government assertion, and a
two-city check that each city's own department is its own real
organization, never one shared across every city in the world.

**A two-hundred-and-fifty-second, closing task #188 — "politician/
elite collapse narrative: disappearances, family splits, cover
stories, politicians joining community orgs" — and it is a case where
the research agent's own suggested shortcut was checked directly and
overridden before anything was built on it.**

The agent proposed reusing `succession.js#settleEstate`'s leader-
vacancy transition outright rather than inventing a new status value.
Reading `settleEstate` directly found that too coarse: it is heavily
DEATH-specific — property re-titled `acquired_method: 'inherited'`,
inventory transferred, `families.generation` advanced, a player's own
`heirless` flag set — all facts that would be false for someone who is
merely missing. They have not died; their property is not inherited;
the family line does not advance. Only one narrow sub-loop inside it
is the real, reusable shape: vacating whatever leader seat the person
held across `organizations`/`communities`/`cities`/`regions`/
`civilizations`. `server/politicalElites.js#disappear` **duplicates**
that fifteen-line loop rather than extracting or sharing it — the same
"too risky to the existing death path" reasoning this file's own
nineteenth and fortieth standing rules already apply when a shared
extraction would put a delicate, already-tested mechanism at risk for
a conceptually different real-world event.

**`npc.status` gets its real fifth free-text value, `'missing'`, on
the same precedent `disposition.js`'s own header already set for
`'captive'`** — checked directly before adding it: every one of this
engine's `status === 'active'` gates already excludes anyone not
active, correctly taking a missing politician out of ordinary life
without touching any of those call sites, and no `status ===
'imprisoned'`-specific check fires for them either, which is the
honest distinction — missing is not imprisoned and not dead.

**The public cover story and the family's true fact are two different
real facts, deliberately never allowed to merge into one.** Both
`media.broadcast` (the cover story, reusing the real channel/spread/
distortion system rather than a second, invented announcement path)
and a direct `worldStore.addKnowledge` call (the truth, written only
to the entity's own real family, read off `family_memberships`) write
to the identical `entity_knowledge` table — the asymmetry this file's
own twenty-first-rule-adjacent "two disagreeing answers" shape would
flag is avoided here on purpose by giving the two calls different
`fact_content` strings, so `entity_knowledge`'s own real spread
mechanism never dedupes a lie and the truth into the same row.

**`familySplitFor` reuses the lightweight random-community pick
`characterCreation.js#resolveCommunity` already established for
`generateAuntOrUncle`'s cross-world placement — not
`migration.destinationFor`'s own heavier economic-desirability
engine**, which needs a precomputed `shared` map this one-off reuse
has no business building. Each real family member independently rolls
a seeded chance to flee; a flight is a real `migration.relocate` call,
`migrationType: 'forced'` — the real enumerated type that actually
fits losing your home to someone else's disappearance, not a type
invented for the occasion. `joinCommunityOrg` is a thin, direct call
to `membership.joinOrganization` — no second membership mechanism.

10 new tests (`test/politicalElites.test.js`). No new statistic and
no new player verb this round either, same reasoning the two-hundred-
and-fifty-first standing rule already gives: this closes three real
narrative mechanisms, not a new measurable rate or a new thing a
citizen-mode player does by hand.

**A two-hundred-and-fifty-third, closing task #193 — "generate real
elite mega-corporations with owning families, stockholders, and
security staff" — reordered ahead of task #189 ("elite/corporate-
owning families restructure and retake major markets post-collapse")
on purpose, because #189 presupposes exactly what this round builds.**

**`organizations.type` has had a real, distinct `corporation` value
since the schema's own comment was written, and `grep -rn "type: '
corporation'" server/*.js` returned nothing at all before this file.**
It is already a valid `employers` entry across dozens of
`occupations.js` rows — read, never written. Every mega-employer
landmark this engine has ever generated (`distribution-center`/
`industrial-plant`, tasks #74/#75) is `type: 'business'` instead, with
`leader_id` left deliberately null — `worldgen.js`'s own comment on
that branch already named the reason: "giving every organization in
this engine a real founding leader at generation... is real, separate,
future work (already named in this file's own header for the forty-
eighth standing rule's influence-economy round)." `server/
eliteCorporations.js` is that work, scoped to exactly the one
organization type the schema set aside for it — never reopened for
every other business, which stays exactly as it was.

**"Stockholders" needed no new ledger.** `investments.js` — real,
built, and unused since the round that built it — is already a stake
mechanism (`invest`/`stakeOf`/`totalInvestedIn`/`runDividends`). An
owning family's controlling stake and an outside investor's minority
one are the identical real call at different fractions of what the
investor actually has (`OWNER_STAKE_FRACTION` 0.5, `FAMILY_MEMBER_
STAKE_FRACTION` 0.2, `OUTSIDE_STOCKHOLDER_STAKE_FRACTION` 0.1, flagged
interpretive the same way every other invented fraction in this
engine is) — never a number materialised from nothing.
`investAvailableSavings` invests a FRACTION of what
`individual_finances.savings` actually holds; an investor with none
yet (common for a freshly generated resident) is honestly skipped,
never backfilled with a plausible figure. `ownershipOf` is the live,
computed read — standing rule 3's own "computed, never stored" — that
reports the real family-vs-outside split from `investments.stakeOf`
directly.

**"Security staff" needed one real occupation this taxonomy did not
have, checked rather than assumed.** `guard` (SOC 33-3012) is
correctional-officer-specific (`employers: ['government']`);
`surveillance` (SOC 33-9031) is gambling-floor-specific. Neither is
the real job a warehouse or plant actually employs. `occupations.
securityGuard` (SOC 33-9032 "Security Guards") closes it, and
`landmarks.js`'s own `distribution`/`plant` crews now ask for it —
hired the ordinary way, through the existing `config.institutionStaffing`
crew-hiring pass, with no new hiring mechanism built here. Measured
live on a generated world: 4 real `securityGuard` hires at a
population large enough for the pass to reach them.

**Opt-in (`config.eliteCorporations`, default `false`), same posture
every other generation-time pack in this file already holds.** Off,
`distribution-center`/`industrial-plant` fall straight through to the
exact unchanged generic `type: 'business'` path every existing test
already asserts against — confirmed directly: 0 corporation-type
organizations either way with the flag off, 16 real businesses exactly
as before.

**`generateOrganization` is injected, never `require('./engine.js')`
directly** — the identical reason `orgArchetypes.found`'s own header
gives for the same choice: this file does not have to close a cycle
with the module that already requires it (`engine.js` requires
`investments.js`/`companions.js` directly; `eliteCorporations.js`
requires neither `engine.js` nor anything that requires it back).

12 new tests (`test/eliteCorporations.test.js`), plus 1 extending
`test/occupations.test.js` and 1 extending `test/landmarks.test.js`.
No new API route and no player verb — this closes a structural fact
about who owns a mega-employer, not a new measurable statistic or a
citizen-mode action, the same scope discipline the two-hundred-and-
fifty-first and two-hundred-and-fifty-second standing rules already
hold.

**Caught by the full suite before commit, exactly the guard it is
there for**: `labourPacks.js`'s own cross-check test (`every engine
occupation appears in the SOC map exactly once`) failed the moment
`securityGuard` existed, because `labourPacks.SOC_GROUP_BY_OCCUPATION`
had not been told about it. The real consequence, not merely a test
failure: a world built with a real high-wage labour pack would still
pay every `securityGuard` hire off the old pre-pack flat wage band,
silently, because `medianWageFor` returns `null` for an occupation
with no mapped SOC group and the hiring pass falls back exactly as it
would for a world with no pack at all. Fixed in both this file's own
map and its required-byte-identical twin, `world-layer/imports/
blsImport.js` — `securityGuard: '33'`, the same major group `guard`/
`surveillance`/`officer`/`enforcer` already sit in.

**A two-hundred-and-fifty-fourth, closing task #189 — "elite/
corporate-owning families restructure and retake major markets
post-collapse" — and both headline verbs needed zero new mechanism
code, checked directly rather than assumed, because the two-hundred-
and-fifty-third standing rule's own reordering had already built the
one real prerequisite this round presupposes.**

**"Loss" is already fully generic.** `succession.js#settleEstate`'s
own vacate-posts loop nulls ANY organization's `leader_id` on its
holder's death, with no special case for `type: 'corporation'` to add
— read directly rather than trusted from its name, because this
engine's own fourteenth standing rule exists for exactly the case
where a mechanism LOOKS like it should need teaching about a new type
and does not.

**"Retake" is already fully generic too.** `control.js`'s
`SCALES.organization.seize` unconditionally overwrites
`target.leader_id = head` on any successful `scale: 'organization'`
takeover, for any organization type — and `occupations.js`'s own
`DEFINING_POST` map comment had already said so before this round
ever started: "`business`, `corporation` and `club` are deliberately
absent... `postFor` returns null and the caller decides," which means
`control.compositionFor`'s organization-scale `specialists` branch
already composes correctly for a corporation with zero changes
needed. A corporation was never a special case `control.js` had to be
taught about; it only had to exist as a real, leader-bearing
organization at all, which the two-hundred-and-fifty-third standing
rule's own round is what finally made true.

**What is genuinely new is two small functions, matching how little
of this was ever actually missing.** `eliteCorporations.displacedFrom`
is a live, computed read (standing rule 3's own posture again) that
compares a corporation's current `leader_id` against its real founding
family — `characterCreation.familyIdFor`, never a second family-lookup
mechanism — and reports whether the family that founded it still holds
it. `eliteCorporations.restructure` is the one real new write: the
founder and their real family members re-invest whatever real CURRENT
savings they actually have left, reusing `investAvailableSavings`
exactly as `foundEliteCorporation` itself already does, never a second
investment mechanism for the same act. "Restructure" is read literally
— a family does not get a second, bigger pool of money handed to it,
it reinvests what it genuinely still has, which can be materially less
than its founding stake if some of it was already spent investing the
first time.

**A live-verification false negative, reasoned through rather than
"fixed."** A one-person rival family failed 50 consecutive
`control.attempt` calls against a founded corporation. This is correct
behavior, not a bug: the two-hundred-and-fifty-third standing rule's
own security-staff addition means a real mega-corporation's real
workforce and security genuinely outweighs a lone individual's
composition, which is the intended consequence of building that round
at all. No code changed; `displacedFrom`'s own read logic was instead
verified in isolation by directly mutating `leader_id` to simulate a
successful seizure, separately from `control.js`'s own, already
well-tested probabilistic mechanics.

**`missionVariety.offerRetakeMission` is the discoverability wrapper,
the same shape task #124's `offerExpansionMission` already
established** — when a real mechanism (`control.attempt` plus
`displacedFrom`) already does everything needed, the only real gap
left is surfacing it to a player, never inventing a second mechanism.
It anchors the mission at one of the displaced corporation's own real
`operating_organization_id`-linked properties — `missions.
generateMission`'s `locationId` is strictly a real PROPERTY id, never
an organization id — while the mission's real resolution target is the
organization id itself, passed separately, matching how
`attempt-takeover`'s own `scale`/`locationId` parameters already use
"locationId" to mean the scale's own target id in that different
context.

19 new/extended tests in `test/eliteCorporations.test.js` (12 existing
plus 7 new: `displacedFrom` and `restructure`), 4 new in
`test/missionVariety.test.js`, plus a 129-test sanity sweep across
`control.test.js`/`missionTriggers.test.js`/`actions.test.js` — all
green, none touched by this round's actual code changes, confirming
the "zero new mechanism" claim rather than merely asserting it. No new
API route; `offerRetakeMission` has no dedicated REST endpoint, same
scope discipline the two-hundred-and-fifty-third standing rule already
holds for a mission wrapper with nothing new to expose.

**A two-hundred-and-fifty-fifth, closing task #190 — "seedless/
patented-seed agribusiness control restricting real farming + fishing
restriction/taxation" — two real, separately-sourced restrictions,
kept as two real holders rather than one invented abstraction.**

**Seed patents are a real, cited mechanism, not a game-design
invention.** *Bowman v. Monsanto Co.* (569 U.S. 278, 2013) reached the
U.S. Supreme Court over exactly this: a patented, genetically-modified
soybean's own licence terms forbid a farmer from saving and replanting
its seed, so continued planting requires buying fresh, licensed seed
every season rather than the ordinary practice of saving part of a
harvest to plant the next one. `server/agribusiness.js`'s
`patentSeed`/`canHarvestCrop`/`purchaseSeedLicense` model the SHAPE
that real case established — continued access to a crop requires
either real employment at the patent-holding corporation, or a real,
paid licence — never the literal genetics.

**Fishing restriction/taxation is the real, documented shape every
U.S. state's own licensing scheme already takes**, and the federal
Dingell-Johnson Act has tied licence-fee revenue to state wildlife-
management funding since 1950 — a government restricting who may fish
within its own real jurisdiction and taxing that access is the
ordinary real-world mechanism, not an invented post-collapse novelty.
`restrictFishing`/`fishingRestrictionFor`/`canHarvestFish`/
`purchaseFishingLicense` are the identical composition one level over
(government, not corporation), scoped to the restricting government's
own real jurisdiction via `politics.scopePopulationOf` rather than a
world-wide assumption.

**Both gates compose `produce.js#canHarvest` directly, never
duplicate its real occupation/tier/skill checks** — `canHarvestCrop`/
`canHarvestFish` both call it first and return its own unchanged
result whenever nothing has ever patented that crop or restricted
that government's fishing, which is every world generated before this
file existed and every world that never calls `patentSeed`/
`restrictFishing`. **No new opt-in flag was needed, unlike
`eliteCorporations.js`'s own `config.eliteCorporations`** — the gate
is a no-op by absence of data, not by a flag somebody has to remember
to leave off.

**Both royalty/fee payments reuse the identical claim-before-pay,
shortfall-becomes-debt ledger shape `fiscalPolicy.issueTicket` already
established for an unpaid civil fine** — paid to the real holder's own
`assets`/`income` (a corporation for a seed licence, a government's
own treasury for a fishing licence, "taxation" being exactly that
payment), never a third invented scheme for the identical real
question of "what happens when a real fee cannot be fully paid."

**`engine.js#canHarvest`/`.harvest` route `raw_fish` and every real
`category: 'crops'` name through `agribusiness.js` instead of
`produce.js` directly** — the one change that makes the already-real,
already-player-facing `harvest` dispatcher verb (task #133) patent/
restriction-aware with zero changes to its own `requires`/`modes`,
confirmed a no-op for every pre-existing world and test by running the
full suite unchanged before adding a line (3558 tests green both
times). Every other primary-produce name (raw_meat, raw_fiber, salt,
clean_water) is untouched, still routed to `produce.canHarvest`
directly.

**Four new leader-gated player verbs** (`patent-seed`, `purchase-
seed-license`, `restrict-fishing`, `purchase-fishing-license`) reuse
the identical authority gates this engine already holds for an
organization-led act — `organization.leader_id === actorId`
(`demandTribute`'s own shape, for patenting a seed) and
`realGovernmentLedBy` (`collectTax`'s own shape, for restricting
fishing) — never a third authority-checking mechanism for the
identical real question of "does this actor actually hold the seat
they are acting through."

25 new tests (`test/agribusiness.test.js`), none of which needed a new
opt-in world flag to exercise, since the gate activates the moment a
test calls `patentSeed`/`restrictFishing` and stays inert otherwise.
A real test-design lesson from building these: a shared `engine.
WorldState` fixture (the same posture `conscription.test.js`/
`fiscalPolicy.test.js` already use) means a CIVILIZATION-scoped
government's own restriction, once enacted in one test, covers every
resident any LATER test creates too — the real jurisdiction semantics
working exactly as intended, and exactly why this file's own fishing
tests use a city-scoped government with its own real community per
test rather than a shared civilization-wide one, the identical
jurisdiction-boundary discipline `conscription.test.js`'s own
"outsider" test already established.

**A two-hundred-and-fifty-sixth, closing task #191 — "elite/
corporate wiretapping once phone lines are restored" — a real tap on
task #134's own telephone fixture, never a second communication
mechanic, with one new authority gate this project checked rather
than invented.**

**"Elite/corporate" is real, documented history, not flavour text on
an ordinary mechanic.** The 1975-76 Church Committee's own findings
on decades of NSA/FBI domestic wiretapping, and *Hepting v. AT&T*
together with the Snowden-era disclosures over AT&T's real "Room
641A" cooperation with the post-9/11 NSA program, both show
wiretapping power concentrating with the state and with large
institutions rather than being an ordinary resident's tool.
`wiretapping.js#isElitePower` is the one gate this adds beyond
`surveillance.js`'s own camera precedent (task #123): the acting
entity must actually lead a real `type: 'government'` or `type:
'corporation'` organization (`organizations.leader_id`, the identical
subtype distinction `eliteCorporations.js` introduced) — an ordinary
resident holding the device is refused outright, not given a lesser
version of the same power.

**Installed on the TARGET's own line, with deliberately no
`property.canLock` check** — `surveillance.disableCamera`'s own
reasoning, not a looser copy of `installCamera`'s: every real wiretap
named above was placed on a target's own line by an outside party
with the real power to do so, never by the resident themselves on a
line they already control. Requiring a claim on the property would
have made this a defensive tool, which is not what either the request
or the real history describes.

**The interception replicates `media.sendMessage`'s own real channel
logic, read-only, rather than guessing it.** `sendMessage` does not
expose which channel a given call actually used, so `usedTelephone`
runs the IDENTICAL two checks `sendMessage` itself already runs, in
the same order (a real walkie-talkie pair beats the era/
infrastructure ladder entirely; otherwise `canUseTelephone` decides)
— both already exported from `media.js`, read here rather than
duplicated into a second, disagreeing copy. `engine.js#sendMessage`
calls `interceptIfWiretapped` immediately after every real call
succeeds, so the mechanism lives at the one real choke point every
`send-message` action already passes through, never behind a second,
dedicated player verb a real call could bypass.

**A tapped call reaches the wiretapper as a second, real
`entity_knowledge` row, degraded a SECOND time** by the identical real
`radio` distortion figure `TELEPHONE_CHANNEL` itself already borrows
— an honest intercepted-and-re-heard call, never a clean transcript
this engine has no basis for claiming is perfect. The same
de-duplication `sendMessage` already applies to its own recipient
applies here too, and a wiretapper who is already one of the two real
parties (a corporation leader tapping their own line) is refused the
"interception" rather than silently learning their own outgoing call
a second time.

**No new opt-in flag needed, the identical posture the two-hundred-
and-fifty-fifth standing rule just established for task #190's seed
patents.** `property.wiretapped`/`.wiretapped_by` simply do not exist
as `true`/non-null on any property until `installWiretap` is actually
called, so `interceptIfWiretapped` returns `null` for every existing
world and test — confirmed by running the full suite unchanged before
adding a line. Two new player verbs (`install-wiretap`, leader-only;
`remove-wiretap`, open to any citizen, the same intrusion-half
reasoning `disableCamera` already holds for removing someone else's
defense). 20 new tests (`test/wiretapping.test.js`).

**A two-hundred-and-fifty-seventh, and it is the task #189/#190
near-zero-new-mechanism discipline carried to its limit — "discovery
of elite secret meetings/bunkers + elite NPCs running their own
internal missions" composes four already-complete real mechanisms and
adds almost nothing new.** `server/eliteOperations.js`'s own `ELITE_
ORG_TYPES` reuses `wiretapping.js#isElitePower`'s real `government`/
`corporation` schema distinction rather than inventing a second
vocabulary for the same classification. `secretBunkerOf` composes two
already-real checks rather than a new "is this a bunker" flag: a
property the organization itself operates (`operating_organization_id`)
that is both `locked: true` (task #100) AND actually stockpiled —
`bunkerPrep.bunkerProfileFor`'s own real `stockpileQuantity > 0` (task
#181). Both "secret meetings" and "elite NPCs running their own
internal missions" turned out to already have a home waiting for
exactly this caller:

- **`holdSecretMeeting` calls `meetings.hold` directly, unchanged.**
  `meetings.js`'s own header had already named this exact gap and its
  own resolution: "a meeting is called — by a player through
  actions.js, or by `control.noteRecruitment`'s successor when NPC
  tribes get their own agency. Until something calls it for an NPC,
  this is a player verb." This file is that successor. The only
  genuinely new state is `worldState.secretMeetings`, one record per
  real meeting (`organizationId`, `propertyId`, `attendeeEntityIds`,
  `tick`) — added purely because a later discovery check needs
  something concrete to find, never a second trust/relationship
  mechanism alongside `meetings.hold`'s own.
- **`assignInternalMission` calls `leadership.directMission` directly,
  unchanged.** That function's own real authority check has always
  been "does `leaderEntityId` lead `organizationId`" — never "is the
  caller a player" — so it was already callable autonomously exactly
  as written, with zero code changes required to use it this way.

`runEliteOperations` is wired into `server/tick.js` as a bare, void-
return statement immediately after the already-locked Security phase's
existing `turfWars.runTurfWars(...)` call — the identical precedent
`recruitment.runChaosRecruitment`/`recruitment.runChaosFamilyAbsorption`/
`youthPrograms.runYouthProgramTakeovers` already established for
autonomous-but-not-a-twelfth-phase orchestration. The pipeline stays
locked at eleven.

**Discovery is a thin wrapper over `espionage.sendSpy`'s own real
`deep_infiltration` stance, never a second, parallel intel system.**
`discoverSecretActivity` adds exactly one field to that same real
report — `report.secretActivity`, naming the organization's most
recent real secret meeting or mission — and only once the spy actually
complied and went undetected. Three new player verbs:
`hold-secret-meeting`/`assign-internal-mission` (leader-only, the
identical `organization.leader_id === actorId` gate every other
leader-only verb in this file already holds) and
`discover-secret-activity` (citizen/leader, mapping the elite TARGET
organization separately from the sponsor's own org/family passed
through to `espionage.sendSpy`, so the two meanings of "organization"
in one call never collide). 17 new tests (`test/eliteOperations.test.js`).

**A real, non-deterministic test lesson worth recording plainly: this
file's own established compliance-pinning pattern had to be applied
three separate times in one test file before it was green.**
`leadership.complianceDraw` and `espionage.sendSpy`'s own identical
call to it both read `relationships.loyalty` (default 50 → a 50%
chance) via `worldStore.findRelationship` — so any test exercising
`assignInternalMission`'s compliance draw, or `discoverSecretActivity`'s
underlying `sendSpy` compliance draw, is non-deterministic unless the
loyalty between the two real parties is pinned to 100 first, exactly
the pattern `test/leadership.test.js`'s own compliance tests already
use. Three of this round's own new tests failed non-deterministically
on a first run for exactly this reason, in two different real call
chains, before the fix was applied consistently.

**A two-hundred-and-fifty-eighth, and it is a design constraint found
and respected rather than a gap closed — "gas/fuel restoration mission
+ real gas-station reopening" could not be built the obvious way, and
the obvious way would have been wrong.** `vehicles.js`'s own header is
explicit that `fuel` is `origin: 'remnant'` BY DESIGN — this engine
models a post-collapse world with no refinery or production chain, and
a derelict `gas-station` is already fully searchable for its own real
discovery pool (`'vehicle repair components, fuel'`) with no mission
needed at all. Inventing a per-tick fuel-production loop to answer this
task's own title would have been exactly the mistake every one of this
file's data-import rounds has been careful not to make: a mechanism
this engine's own established design deliberately excludes.

The real gap was narrower, and it took checking three candidate
mechanisms in turn to find it. `control.attempt`'s own takeover
pipeline only targets a property with an EXISTING staffed operator —
no fit for a vacant building with nobody to take it from.
`property.renovateProperty`'s own `canLock` gate needs a real
occupant, staff member or owner — no fit either, because a vacant
retail landmark has none of the three. **The actual gap: every retail
landmark (`gas-station` among them) gets no real operator at
generation at all**, unlike `train-station`/airport/art-museum/
zoo-aquarium, which `worldgen.js`'s own hero-landmark pass already
gives one — `worldgen.js`'s retail round calls `landmarks.designate`
with no `operatingOrganizationId`, confirmed by direct read rather than
assumed. `businesses.foundBusiness` had no property anchor of any kind
— every business it ever created floated free, the eleventh standing
rule's own shape one level further in: a founding mechanism with no
way to attach to a real building is not a smaller version of "reopen a
real site," it is a different thing with the same name.

`foundBusiness`'s new optional `propertyId` is the one real piece this
exposed: a real, currently-unoperated landmark becomes the new
business's own `operating_organization_id` — the identical field every
hero landmark's own generation-time operator already holds, refused
outright (not silently ignored) if the property already has one, so
reopening can never quietly evict a real existing operator.
`offerGasStationMission` (`missionVariety.js`) reads the IDENTICAL real
precondition `offerBusinessMission` already reads (working age, not
imprisoned, real savings covering `economy.goingWage`-derived startup
capital) plus the one additional real fact that function has no reason
to check: a real, un-operated `gas-station` in the citizen's own city,
matched by the station's own real community's city — the identical
"resolve a city through a property's real community" read
`offerRailwayMission` (task #240) already uses. It points at
`foundBusiness` rather than `renovateProperty`, the mechanism
`offerRailwayMission` itself uses, for the exact reason stated above:
`renovateProperty`'s gate cannot pass on a vacant building.

"Restoring" the gas station, in the end, means restoring real access
to a real site — giving it a real operator and a real staff again — not
restoring a resource this engine's own design says was never going to
flow again. 12 new tests (5 in `test/businesses.test.js`, 7 in
`test/missionVariety.test.js`), plus one real-dispatcher test in
`test/actions.test.js` confirming `found-business`'s own `propertyId`
reaches `businesses.foundBusiness` unchanged.

**A two-hundred-and-fifty-ninth, closing task #195 — "technology-
reemergence consequences broadened beyond media (real population
behavior changes as tech returns)."** A direct grep before writing a
line of code found exactly three real consumers of
`technology.ERA_NAMES`/`media.eraReached` anywhere in this engine —
`media.js` itself, `weapons.js#manufactureAmmunition`, and
`ecosystemLinks.js` — and all three are about communication or
manufacturing. Nothing reads the era ladder for a population-wide
health, economic or behavioral outcome, which is the literal gap the
task names.

**Two real candidates were checked and rejected before this one, both
for the same reason: they sit inside an already-calibrated chain this
file's own seventeenth and twenty-third standing rules warn against
touching without equivalent measurement.** `economy.productivityOf`
already combines four modulators (health, focus, efficiency,
discipline) at a deliberately narrow 0.75..1.25 band each, with its own
comment tracking the cumulative swing against skill dominance and a
dedicated test asserting it — adding technology as a fifth modulator
would have meant re-deriving that whole calibration, not a small
addition. `keys.resolveAggression`'s escalation floor is the
seventeenth rule's own four-attempt case study; nothing here touches
it, named explicitly so a future pass does not read "crime" and assume
it was in scope.

**`mortality.diseasePressure` was the real, safe fit, because it is
already built for exactly this kind of addition.** It already compounds
two independent real baselines — a city's real CDC PLACES prevalence
and a real county's CDC/NCHS overdose rate — multiplicatively rather
than replacing one with the other, the twenty-seventh rule's own shape
applied a second and third time already. A technology-driven reduction
in disease mortality is a real, well-documented 19th-century fact
(germ theory, antiseptic surgery, public sanitation), and it compounds
in as a THIRD such signal the same way, never a fourth modulator forced
into the fragile chain above.

**The era chosen, `industrialization`, is the same one
`weapons.MANUFACTURING_ERA` already anchors on, for a different real
reason that happens to land on the same historical period** — a
cartridge factory's own industrial capacity there, real public-health
infrastructure and germ theory here — restated as a comment rather
than imported as code, since the two modules have no real reason to
depend on each other. The reduction itself (20%) has no cited figure
and is flagged interpretive, the same posture `minReemergenceFor` and
every other un-sourced constant in this engine already holds, and
deliberately modest — the same caution
`nightLightsPacks.activityMultiplierFor`'s own bounded compounding
already takes against overwhelming a real measured baseline.

**A no-op for every existing world, confirmed rather than assumed.**
`media.eraReached` returns `false` whenever `worldState.civilizations`
is empty or has not unlocked the given era — true of every hand-built
test fixture in this engine, and true of every freshly generated world
until `runReemergencePhase` climbs the real ladder over real ticks, the
same in-fiction pacing `media.js`'s own channels already use.

**And a real circular-require regression the targeted test runs could
not have caught, because none of them require `crime.js` first.**
The first version required `media.js` at `mortality.js`'s own top
level, checked beforehand against the one cycle that looked obvious
(`infrastructure.js`'s own two requires of `mortality.js`, both
lazy, inside functions) and run clean against `test/mortality.test.js`
and `test/media.test.js` directly. It was still wrong: `crime.js`
requires `mortality.js` at ITS own top level, and `media.js` requires
`migration.js`, which requires `crime.js` — a real four-module cycle
(`crime` → `mortality` → `media` → `migration` → `crime`) that only
shows up when something requires `crime.js` FIRST, before `mortality.js`
has a reason to load it. `test/authority.test.js` was the one that hit
it, crashing at require time with `crime.CATEGORIES` undefined inside
`justice.js`'s own startup vocabulary assertion — `crime.js`'s own
exports were still half-built when `migration.js` read them back
mid-cycle. 188 of 3268 tests failed in that one full-suite run, every
one of them in a file whose own require chain happened to reach
`crime.js` first.

The fix is the one `weapons.js` already uses for the identical
situation — `const media = require('./media.js');` INSIDE
`diseasePressure`, not at the top of the file — and the lesson is the
rule itself: **a module-load cycle can be invisible to every test that
requires the new dependency first, and visible only to a test that
requires the OTHER end of the cycle first.** Running the two directly
relevant test files is not the same claim as running the full suite,
and this file's own eleventh/sixteenth/twenty-second standing rules
all say some version of "measure the real thing, not a proxy for it" —
this is that rule applied to a require graph instead of a generated
world. Confirmed clean on the full suite, this time, before committing.
4 new tests.

**A two-hundred-and-sixtieth: task #197, "planes/air travel return,"
stays deferred, and this entry is the explicit record of checking that
rather than building around it silently.** The two-hundred-and-third
standing rule already names this task directly, by number, as one of
the two real things sitting closed under the Locked Day 1 "Explicitly
deferred — do not touch" Transportation line (the other being
`world-layer/imports/overtureTransportationImport.js`'s own real road
network, confirmed still present and still opening "VACON-C DEFERS
TRANSPORTATION BY POLICY. READ THIS FIRST"). The task's own backlog
title already states its own resolution — "deferred under existing
Transportation policy" — so there was no real gap to check for, only
the override question the thirtieth and two-hundred-and-third standing
rules already settled: a locked policy line stays locked absent an
explicit, direct human instruction to reopen it, the exact footing
task #240's own train override required and recorded. No such
instruction exists for planes specifically — unlike the train network,
nobody asked for this one by name — so the honest action is the one
`overtureTransportationImport.js`'s own header and the thirtieth
standing rule's "Roads/Overture Transportation... excluded again, on
the same policy grounds" entry already modeled: record the check, add
no mechanic, and move on. Nothing in `server/` changed for this task.

**A two-hundred-and-sixty-first: task #200, "solar/generator-powered
small vehicles (golf carts, NEVs) as a gas-independent vehicle class,"
and it is a real THIRD vehicle power-source model, not a second
instance of either existing one.** `vehicles.js` already had exactly
two: fuel-dependent (`car`/`motorcycle`/`scooter`/`boat`, producible
via `salvage.js`, never grid-stalled) and grid-electric
(`electric_car`/`autonomous_car`, task #109's own design — remnant-
only, no fuel item, but refused outright when `isStalled` reads a
real city's `electricity` infrastructure as down). Neither fit what
the task actually names: a real NEV/golf cart is gas-independent LIKE
the electric pair, but it is also real, ordinary, producible
mechanical work (a basic DC motor, a battery, a simple frame —
comparable to or simpler than `scooter`, unlike the electric pair's
battery pack *and* onboard compute, which this file's own header
already explains as not honestly reproducible from materials), and
the entire real point of "solar/generator-powered" is independence
from the broader city grid, not a second dependency on it — so it
must never be grid-stalled either.

That meant the existing binary `ELECTRIC_VEHICLE_TYPES`-keyed branch
in `isStalled` and in both of `travel.js`'s own branches (`beginJourney`'s
registration branch, the daily-consumption loop) could not honestly
express a third category by adding to either array. `vehicles.
NO_FUEL_VEHICLE_TYPES` (`[...ELECTRIC_VEHICLE_TYPES, 'golf_cart']`) is
the fix: it answers the one narrower question `travel.js` asks twice —
"does this vehicle need a fuel item" — without touching `isStalled`,
which stays keyed on the unchanged, narrower `ELECTRIC_VEHICLE_TYPES`
alone, so `golf_cart` is structurally never a member of it and never
grid-stalled. `golf_cart` is a real `salvage.js` `PRODUCTS`/`RECIPES`
entry (`scrap_metal: 2, rubber: 1, wire: 1` — less metal than
`scooter`'s 3 for a lighter frame, the same `rubber` for tires, plus
real `wire` for the motor/battery electrical system `scooter`'s
combustion engine does not need), and `KM_PER_DAY_BY_TYPE.golf_cart`
is a flagged-interpretive 80 — deliberately well below `scooter`'s
150, because a real NEV/golf cart is legally restricted to low-speed
local roads in most US jurisdictions (commonly capped around
25-35mph, often barred from highways), so a real day's travel is
short local hops, not highway-length range.

**Explicitly does not build task #221's own, separate, still-pending
gap.** `infrastructureSabotage.js`'s own header already names
community-scale installable solar/generator power INFRASTRUCTURE as
its own future round — `infrastructure.INFRASTRUCTURE_TYPES` has no
such entry, and this task is a vehicle, not a power grid; building
that broader mechanic here would have been scope creep onto a task
nobody has reached yet. 11 new tests across `test/vehicles.test.js`
and `test/travel.test.js`, including a direct check that `golf_cart`
is NOT grid-stalled where `electric_car` IS, on the identical real
infrastructure row.

**A two-hundred-and-sixty-second: task #201, "infiltrate-the-elite
mission (tech/food/military/any elite-linked operation)," and the
real mechanism it names already existed — this closes the one piece
every other real verb in `missionVariety.js` already has and this one
did not.** Task #192's `eliteOperations.discoverSecretActivity` is
already a real, player-facing verb (`discover-secret-activity`,
`actions.js`) wrapping `espionage.sendSpy`'s own `deep_infiltration`
stance against a named elite (`government`/`corporation`)
organization — checked directly, and it needed no new mechanism, only
a mission that NAMES a real target rather than asking the player to
already know one.

"tech/food/military/any" is real, already-distinct substrate, not an
invented taxonomy checked after the fact — `tech` and `food` are
deliberately the SAME real category here, `industrial-plant` (task
#75's own "auto, food/beverage, chemical... technology components"
generalisation, read as-is rather than re-split into a finer
vocabulary this engine has no data for), and `military` is
`military-base` (`propertyType: 'government'`, task #79). `any` reads
every real elite organization that operates ANY real property,
filtered by nothing. `offerInfiltrateEliteMission(worldState, npcId,
operationType, options)` is the one real engine (the identical
`offerTouringMission`-plus-named-wrappers shape this file's own task
#179 round already established for exactly this "one mechanism,
several named flavors" case), with four thin wrappers —
`offerTechInfiltrationMission`, `offerFoodInfiltrationMission`,
`offerMilitaryInfiltrationMission`, `offerAnyEliteInfiltrationMission`
— rather than four independent copies.

**The spy-pool resolution `offerSpyMission` already had was about to
land in a second place, so it became a shared helper
(`spyPoolFor`) instead of a second copy** — the twenty-sixth standing
rule's own threshold is the THIRD place, and this is deliberately
caught at the second rather than waited out, since the two call sites
are identical down to the line. `offerSpyMission` itself was refactored
onto the same helper in the same change, confirmed behavior-unchanged
by running its own existing tests first.

**Never targets the citizen's own real organization — a real
correctness guard, not an assumption.** `eliteOperationPropertyFor`
excludes any property operated by the sponsor's own real
`organizationId`, the same real exclusion `espionage.sendSpy` itself
already enforces at the entity level ("a sponsor cannot send
themselves"), carried one level up to the organization a mission
would otherwise be able to name as its own target.

**Found and fixed before it shipped as a test, not after: a shared
mutable-world test for `tech`/`food` reading the identical category
would have been order-dependent on which ran first**, the exact
`eliteOperationPropertyFor`-style `.find()`-over-everything shape that
task #194's own commit record already warns about for exactly this
reason. Each test here builds its own small, isolated, hand-built
world (`eliteInfiltrationWorld`) rather than the shared
`engine.WorldState` singleton every other mission test in this file
reuses — caught in review, not in a failing CI run. 11 new tests.

**A two-hundred-and-sixty-third, closed in the same pass because it
reuses this one's own target resolution directly: task #202, "real
teaming-with-the-elite path, alongside infiltrating them."**
`eliteOperationPropertyFor`/`ELITE_OPERATION_TYPES` (renamed from
their task #201-only names the moment a second real consumer needed
them, rather than copied a second time) answer the identical real
"which elite organization, operating what" question; this round
points the same answer at a cooperative real verb instead of a covert
one. `meetings.js`'s own `'form alliance'` purpose — already real,
already player-facing through `call-meeting`, already wrapped once by
`offerAllianceMission` above — is the honest mechanism for "teaming
with" rather than infiltrating, and needed no new code of its own.

**Requires the target's own real `leader_id`, the IDENTICAL real gate
`offerAllianceMission` itself already checks** — a meeting proposed
with an organization that has no real leader to attend it would be a
mission pointing at a verb that would then refuse it, the eleventh
standing rule's own trap one layer up. `offerTeamUpWithEliteMission`,
with the same four named wrappers
(`offerTechTeamUpMission`/`offerFoodTeamUpMission`/
`offerMilitaryTeamUpMission`/`offerAnyEliteTeamUpMission`) task #201's
own shape already established. 8 new tests, same isolated-world
discipline as #201's own.

**A two-hundred-and-sixty-fourth: task #203, "informal utility-line
hookup skill/business (gas, water, electric, solar)," and two of the
four named are not real substrate — said directly rather than built
around.** `infrastructure.INFRASTRUCTURE_TYPES` is the schema's own
locked enumeration and has no `gas` entry at all; `solar` is task
#221's own, still-pending, separate gap — the identical exclusion
`infrastructureSabotage.js`'s own header already made for the
mirror-image mechanic (task #145). `water` and `electric` map onto
the two real types this engine actually has, through
`occupations.postForInfrastructure`, already real and already
exported (`water_systems: 'plumber'`, `electricity: 'electrician'`) —
no new mapping invented.

**The real gap, found the identical way task #145 found its own:**
`infrastructure.repairInfrastructure` exists, and
`infrastructure.advanceInfrastructure` already calls it automatically
on a real, deterministic countdown (`repairTicks`, driven by the
row's own real `funding` and the city's own real aggregate
`technicalSkillIn`) — but `grep -rn "repairInfrastructure"
server/actions.js server/engine.js` returned nothing before this
round. A real informal hookup buys skipping that wait: one real,
currently-employed plumber or electrician does it now, for pay,
rather than the city waiting out its own timer. `server/
informalUtilities.js#performHookup` is the new module;
`occupations.occupationOf` only confirms the worker really holds the
real post SOMEWHERE, never that they are employed BY the city that
owns the row — that is what makes it informal rather than an official
repair crew. `informal-hookup` is the new, player-facing verb
(`actions.js`), the identical shape `direct-sabotage` already took
for the opposite real mechanism, personal rather than directed (no
subordinate, no compliance draw — the worker acts for themselves).

**"Business" needed no new code, checked directly first.**
`missionVariety.offerBusinessMission` (task #128) already offers
founding a real, generic business with no type or property of its
own — an informal hookup outfit is exactly that, a real skill for
hire, and wrapping it a second time would have duplicated it for no
reason. `offerHookupMission` is the one new mission wrapper, naming a
real failed row of the matching real type in the worker's own real
city — the identical "name a real target for an already-real verb"
shape every other mission in this file takes. 7 new tests in
`test/informalUtilities.test.js`, 6 more in `test/missionVariety.test.js`,
plus a real-dispatcher test in `test/actions.test.js`.

**A two-hundred-and-sixty-fifth: task #205, "positive aspects of
chaos — kids playing outside again, real social-skill growth without
social media" — and the real gap was not a missing mechanic but a
structural exclusion with a consequence nobody had traced to the end.**
`behavior.js#seedRoutine` gives `gathering` (the real weekly social
habit `motivation.js`'s own `friendship` satisfier already reads) only
to an entity with a real row in `entityOrganizationMemberships` — and
`students.js`'s own header keeps enrollees (`npc.schoolEnrolled`)
deliberately OUT of that table, to avoid diluting takeover/cohesion
math calibrated for adult-sized memberships. Nobody had followed that
exclusion to where it actually lands: a child in this engine has never
had `gathering`, has never had anything else either, and has therefore
never had a single real social/play schedule event of any kind, in any
world this engine has ever generated.

**Gated on real age, not on `npc.schoolEnrolled`, and the boundary is
read rather than copied.** A toddler plays outside before
`statecraft.SCHOOL_AGE_MIN` (5); this is a childhood routine, not an
attendance record. `crime.IDLE_YOUTH_AGE_RANGE[0]` (14) is the real
boundary read live (`seedRoutine` lazy-requires `crime.js`, never a
hardcoded 14), so this can never drift out of step with where task
#166's own already-built idle-youth-mischief mechanic takes over for
the OLDER half of the identical age question. Daily, not weekly like
`gathering` — a child plays most days, not once a week on an
organization's own schedule — anchored at `homeOf`, the same real
location `rest`/`eat` already use.

**The real tie to "without social media" is checked live in
`runBehavior`, never baked into the schedule at seed time.**
`media.availableChannels(worldState, cityId)` already answers, per
city, whether `social_media` is actually reachable (`computing` era
AND a standing `internet` site) — the same real gate
`ecosystemLinks.js`/`infrastructureSabotage.js` already read for the
identical channel. A `play` event is left DUE, with
`tick_last_occurred` untouched, for as long as social media is
reachable in that child's city: the habit does not grow, because the
real behaviour this models is not happening, and the very next tick
checks again rather than the day being silently consumed. The moment
it genuinely is NOT reachable, the normal daily cadence resumes. This
needed a new `behavior.js#cityOf` helper (the real `npc.communityId`
-> `communities.city_id` hop `statecraft.js#runSchooling` already
walks for the identical reason) and a lazy `require('./media.js')`
inside `runBehavior` rather than a top-level one — `mortality.js`
already requires `behavior.js` at its own top level, so a top-level
require the other way would be the real circular-require trap this
file has not needed to name before; lazy, inside the function body, it
resolves safely because `runBehavior` only ever runs after the whole
module graph has finished loading.

**Folded into `friendship` as a fourth real term, by the identical
`Math.max` discipline task #186's own companion floor already
established — never averaged, never a ceiling.**
`motivation.SATISFIERS.friendship` now also reads
`ctx.habitStrength(npc.id, 'play')` alongside `gathering`: a child
with real play already satisfied is not further helped by it, and
nobody loses ground for lacking it.

**Two real callers, both updated the same way, because `seedRoutine`
itself cannot safely compute age.** `ageYears` is a new, optional
`seedRoutine` option rather than a field the function derives itself —
`mortality.js` already requires `behavior.js` at top level (the
release-a-routine-on-death seam the sixth standing rule's own sibling
note already names), so `behavior.js` requiring `mortality.js` back
would be the exact cycle just avoided for `media.js`. `worldgen.js`'s
own generation loop and `justice.js#release` (both already require
`mortality.js` directly) now pass
`mortality.ageInYears(worldState, npc, tick)` in; a caller that omits
`ageYears` — there are none left, but the parameter still defaults to
`null` — gets exactly the pre-existing behaviour, confirmed by its own
test.

9 new tests in `test/behavior.test.js` (the child/non-child seedRoutine
split, `cityOf`, and the live media-gated growth/non-growth of the
habit itself, against an isolated hand-built world in the identical
style `test/media.test.js#mediaWorld` already established — never the
shared `engine.WorldState`, for the eighth standing rule's own reason:
`media.availableChannels` reads `civilizations`/`technologyEras`/
`civilizationTechnologyProgress`, none of which the shared world should
be mutated to carry for one test), plus 2 more in `test/motivation.test.js`
for the friendship term, plus one new `traitDrift.EXERCISES.play` entry
(`social.Charisma`, `social.Network Reach`) `test/trait-drift.test.js`'s
own pre-existing "every habit a routine can seed is exercised by
something" guard caught immediately.

**A real, unrelated defect this round surfaced rather than caused,
found and fixed in the same pass because the full suite will not stay
green otherwise.** `recruitment.js#eligibleCandidates` has never
excluded a real resident who already holds real membership in a
DIFFERENT gang — `membership.joinOrganization` itself has no
exclusivity check, correctly, since this engine's own real
double-life cases (a hospital employee who is also a gang lieutenant)
are real and must stay possible. Two RIVAL gangs is not one of those:
`turfWars.js#gangRostersIn` fields BOTH gangs' rosters from the same
membership table, and `groupFights.resolveGroupFight` already, and
correctly, refuses outright the instant one real person appears on
both sides of its own fight. This was always reachable in a long-
running world; it had simply never been reached by any seed this
project's own test suite happened to run — until task #205's own new
per-child schedule events shifted every later `nextEntityId`, which
produced the first population where it was. `eligibleCandidates` now
also excludes any real member of any other real gang
(`membership.isGang`, already real and exported), leaving every other
multi-membership case — a job alongside a gang, specifically —
untouched. 3 new tests in `test/recruitment.test.js`, including one
that runs the real pipeline 600 ticks and asserts no entity ever ends
up in two rival gangs at once — the exact shape of the regression this
closes.

**A two-hundred-and-sixty-sixth: task #207, "every nationality/
religion/ethnicity represented among the real elite class" — and the
real gap was a missing REPORT, not a missing mechanism.** Checked
directly first: "elite" is already the identical real classification
task #191/#192's own files established (`organizations.type IN
('government', 'corporation')`), and nothing that decides WHO becomes
elite — `politics.closeElection`'s own real vote tally,
`eliteCorporations.js`'s own real savings-based owner pick — reads
`ethnicity`, `religion`, or ancestry at all, confirmed by reading both
paths rather than assumed. §9's firewall was never actually at risk
here; there was simply no real, reported FACT about who the elite
class turns out to be, the same shape task #150's own local-prominence
work closed for influence rather than inventing a new gate.

`eliteOperations.eliteMembersOf(worldState)` is the one new function —
every real, living leader or member of every real government or
corporation, deduplicated — and it reads no demographic field at all,
only `organizations`/`entityOrganizationMemberships`. Four new
world-scoped `statistics.js` entries
(`elite_ethnic_diversity`/`elite_dominant_ethnicity_share`/
`elite_religious_diversity`/`elite_dominant_religion_share`) feed it
straight into `demographics.compositionOf`, the SAME real composition
machinery every community's own `ethnic_diversity`/`religious_
diversity` figures already use — `demographics.js` stays the only
module that reads `ethnicity`/`religion` to decide anything, confirmed
unchanged by `test/ethnicity.test.js`'s own reader allowlist passing
with no edit. "Nationality" is honestly reported through the same
`ethnicity` field this registry already uses for ancestry/national-
origin groups (Somali, Bosnian, Nigerian, and so on) — there is no
separate per-NPC nationality field, and inventing one would repeat the
thirty-fourth standing rule's own declined individual-immigration-
status request.

**Deliberately a report, never a quota.** Making a demographic
category an INPUT that shifts who becomes elite would be the literal
thing §9 forbids, the fortieth standing rule's own distinction applied
here again: reporting a real fact about a population is always fair
game; using it to decide an outcome for an individual is not, and
"ensure every group gets elite representation" is a decision about
individuals dressed as a diversity statistic. Null, not zero, when no
real elite population exists yet (no government founded, no real
corporation owner yet) — the same "unknown is not a zero" discipline
this file's own eighth rule names, inherited for free from
`demographics.compositionOf` itself.

6 new tests: 2 in `test/eliteOperations.test.js` (`eliteMembersOf`'s
own dedup and outsider-exclusion), 3 in `test/statistics.test.js`
(mixed real elite population reports real diversity, an empty one
reads as unknown rather than zero, a real bystander with no elite
organization never counts), and the existing `test/ethnicity.test.js`
firewall confirmed unchanged with zero new readers.

**A two-hundred-and-sixty-seventh: task #209, "non-combat mission
resolution paths (stealth/diplomacy/intel/business leverage)" — and
the real gap was that EVERY mission, of every kind, resolves by
self-declaration alone.** Checked directly first:
`missions.resolveMission` validates only that the caller holds the
mission and that `outcome` names a real terminal status
(`TERMINAL_STATUSES`) — it has no tie at all to HOW a mission was
carried out, and `leadership.directMission`'s own real compliance draw
only gates whether a directed mission is *accepted*, never whether it
is later marked complete. Business leverage is explicitly deferred to
task #212 — a sibling backlog task already names it as its own scope,
the same way task #203 deferred `solar` to task #221 — so this closes
the other three named approaches.

New `server/missionResolution.js` composes one pre-existing real
mechanism per approach, then calls `missions.resolveMission` with
EXACTLY that mechanism's own real success/failure signal, never a
self-declared one. **Stealth and intel are the mission holder's OWN
covert attempt, not a sponsor directing a subordinate** —
`espionage.sendSpy` answers a different real question (a leader or
family head directing one of their own real subordinates, and it
explicitly refuses a sponsor sending themselves: "that is just going
to look"), so this reuses `espionage.espionageAptitudeOf`/
`detectionChanceFor` directly on the actor, rather than going through
`sendSpy`'s sponsor/subordinate validation or inventing a second
detection formula. Stealth defaults to the `deep_infiltration` stance;
intel defaults to the lighter `close_watch` stance and adds the
identical real community report (`authority.writOf(...).regime`,
`dominance.dominantOrganizationOf`) `sendSpy` itself already
assembles, reused rather than recomputed. **Diplomacy is built on the
one real `PURPOSES` entry with a genuine failure branch** —
`meetings.js`'s own header is explicit that `'negotiate'` is the only
purpose whose outcome depends on what the parties already think of
each other (`trustDelta` scales it by `keys.feelingToward`); every
other purpose, `'form alliance'` among them, always succeeds, which
would make "diplomacy resolution" trivially always successful if built
on it instead. A detected covert attempt or a negotiation that reads
`feelingToward <= 0` afterward resolves the mission `'failed'`, never
left `'accepted'` — the real one-shot cost of trying an approach and
losing.

**One real finding worth naming precisely**: `meetings.hold` writes
every attendee a memory of the meeting itself with `emotionLevel:
definition.trust` — a flat, always-positive constant for `'negotiate'`
(2), regardless of which way `trustDelta` actually moved that
specific meeting. This is not a defect in this round's own scope to
fix (it was not asked for, and the rounded, always-positive memory
does not wash out a real prior hostile memory of any meaningful
magnitude — checked directly: a single `-80` prior memory plus the
meeting's own `+2` still averages negative) — but it is why
`resolveViaDiplomacy`'s own tests build the hostile-history fixture
exactly the way `test/meetings.test.js`'s own "a negotiation between
people who have wronged each other goes badly" test already does,
rather than trusting the post-meeting memory alone to carry the
signal.

**The engine wrapper's issuer-influence bump is now a shared helper,
not a fourth copy.** `engine.js#resolveMission`'s own real
issuer/executor influence bump (raising real influence between
whoever issued a directed mission and whoever carried it out, only on
real completion) is exactly the same real event these three new
approaches also complete missions through. Extracted into
`bumpIssuerInfluence`, called by `resolveMission` and by the three new
`resolveMissionViaStealth`/`ViaIntel`/`ViaDiplomacy` wrappers — the
twenty-sixth standing rule's own threshold ("when the same defect
lands in a THIRD place, stop fixing instances and change the
contract") applied before the duplication, not after, since a fourth
real caller needing the identical logic was already in hand while
writing it.

Three new player verbs, `'citizen'` and `'leader'` both, the same mode
list `send-spy`/`call-meeting`/`discover-secret-activity` already
hold: `resolve-mission-via-stealth`, `resolve-mission-via-intel`
(both take `targetCommunityId`, the same field `send-spy` already
takes), `resolve-mission-via-diplomacy` (takes `targetEntityId`).
Diplomacy's real meeting events reach the real event log through
`tick.recordEvents`, the same convention `holdMeeting`'s own wrapper
already holds for the identical reason.

12 new tests: 8 in `test/missionResolution.test.js` (the real
aptitude/detection composition against `espionage.js`'s own exported
formulas; the worst real aptitude at the riskiest real combination
caught at least once across 40 tries, paying nothing when caught;
strangers reaching a positive feeling and hostile prior history
souring it, mirroring `test/meetings.test.js`'s own fixture; a
diplomacy approach refusing yourself as the counterpart; all three
approaches refusing a mission held by somebody else; the engine
wrapper's real payment, real issuer-influence bump, and real event
recording together), 4 more through the real dispatcher in
`test/actions.test.js`.

**A two-hundred-and-sixty-eighth: task #210, "real fight/wound-
incapacitate/kill personnel directive" — and the real gap was that a
one-on-one encounter had exactly ONE of the three real outcomes
`disposition.js`'s own task #216 work had already named in its own
header quote ("wounded, incapacitated, surrendering or captured").**
`capture` IS "incapacitate" — already real, already built, never
named alongside the two outcomes that were missing: a real,
undetained INJURY, and a real death, reachable from a one-on-one
`contest.resolveContest`/`resolveHold` result. `groupFights.js`
already has both of those, real, for a GROUP fight — `hospitalize`
and `mortality.killEntity` — gated on a bloodlust-driven severity
draw the winner has no say over at all. Checked directly before
writing a line: neither function was exported anywhere a one-on-one
caller could reach, and no one-on-one path to either existed anywhere
in `server/`.

`disposition.directFight(worldState, { winnerId, loserId,
loserOutcome, directive, tick })` is the missing piece — the SAME two
real mechanisms, reused completely unchanged, now reachable from the
winner's own real, declared intent (`'wound'`/`'incapacitate'`/
`'kill'`) rather than a group-only, undirectable roll.
`'incapacitate'` is a bare re-export of `capture`, never a second
implementation of it — same function, same record, same memory.
`'wound'`/`'kill'` both record a real `crime.js` `'violent'` incident
the identical way `groupFights.resolveGroupFight` already does for
its own dead/injured outcomes, because this is the same real kind of
event, one-on-one instead of group-on-group, and a second, parallel
ledger would disagree with the one `statistics.js`/`policing.js`
already read.

**Deterministic once the fight itself is already won, on purpose —
the seventeenth standing rule's own lesson, applied before the
mistake could be made rather than after.** The real uncertainty was
already spent by `resolveContest`/`resolveHold`'s own seeded draw
deciding whether the loser is even standing in front of the winner
(`CAPTURABLE_LOSER_OUTCOMES`, reused unchanged — someone who fled or
escaped cannot be wounded, captured or killed, any more than they
could be captured before this). `disposeOf`'s own four dispositions
are already deterministic given a real capture exists; `directFight`
holds the identical posture one step earlier, rather than inventing a
second, uncalibrated "does the intent land" probability nobody asked
for and nothing here could measure — grafting an uncalibrated chance
onto a real mechanism without the seventeenth rule's own four-
attempt measurement discipline is exactly the risk this file has
named three times already (`crimeHotspotPacks.js`, `countryPacks.js`,
`regionalTemperamentPacks.js`).

New `['citizen','leader']` verb: `direct-fight`
(`loserId`/`loserOutcome`/`directive`), added to `actions.js`'s own
`REQUIRED_VERBS` drift-prevention list. 8 new tests
(`test/directFight.test.js`, built on the real `engine.WorldState`
singleton directly — `mortality.killEntity`'s own real substrate
(`succession.settleEstate`, `membership.releaseDeceased`,
`behavior.releaseDeceased`, `worldStore.addHistoricalRecord`) is deep
enough that a hand-rolled fixture would have had to reconstruct
`test/group-fights.test.js`'s own world almost verbatim; the real
generators are the honest fixture here, the sixth standing rule's own
"build fixtures with the real generators" applied to a case where the
alternative would be copying another file's fixture by hand): an
unreal directive refused by name; every directive refusing a `'fled'`
loser (not just capture's own pre-existing guard); `'incapacitate'`
confirmed identical to a bare `capture` call; `'wound'` confirmed to
really hospitalize the loser and record a real violent incident;
`'kill'` confirmed to really remove the loser from the living, add
them to `deceased`, and record a real violent incident; `'wound'`/
`'kill'` both refusing a loser who is not really `'active'` (already
captive); two end-to-end tests through the real player dispatcher.

**A two-hundred-and-sixty-ninth: task #211, "honeypot-style social-
engineering intel scenario" — and the real gap was a question nobody
had asked of the engine's own real subjective knowledge store: what a
specific person personally knows, extracted through a relationship
rather than through force, money, or a sponsor directing a
subordinate.** Checked directly first what already existed:
`espionage.sendSpy` answers "a leader or family head directs one of
their own real subordinates to spy on a community" — a different
real question, and one that explicitly refuses a sponsor sending
themselves. `eliteOperations.discoverSecretActivity` is scoped to a
named elite organization's own secret activity, not a named person's
own personal knowledge. Neither is what "honeypot" names in its real,
documented sense: using an existing relationship's own trust to get
somebody to give something up, personally, which is a one-on-one
question this engine had never been asked before.

New `server/honeypot.js#attemptHoneypot(worldState, agentId, {
targetEntityId, factType, tick })` builds nothing new for the
relationship itself — the real gate is `keys.feelingToward(worldState,
targetId, agentId)`, the identical real question
`meetings.js#trustDelta` already asks for a negotiation, read here as
"does the target already feel positively toward the agent." No real
positive feeling, no attempt; this file never grows that feeling
itself, because `meetings.hold`/`births.advanceBonds` already do, for
free, through ordinary contact. **The risk is `espionage
.detectionChanceFor`'s own real formula, read at its riskiest real
combination (`'close'`/`'deep_infiltration'`) rather than a second
formula invented for this file** — that function was already built
generic over any 0-100 aptitude, and being alone with one specific
person trying to extract something specific is the real, honest shape
of the closest, deepest case it already has a number for. `allureOf`
is the one genuinely new composite: the identical weighted-mean-with-
neutral-default shape `espionageAptitudeOf` already holds
(`social.Charisma` 0.4, `social.Persuasion` 0.3, `criminal.Deception`
0.3), pointed at a seduction/social-engineering question rather than
a stealth one, because Stealth answers "can this person avoid being
seen," not "can this person get someone to open up."

**The payoff is `worldStore`'s own real `entity_knowledge` store, not
a new secrets table.** `getKnowledge(worldState, targetId)` is every
real fact the target personally holds — already populated by
`hiddenCaches.js`, `crime.js`, `politicalElites.js`, and others, for
reasons that have nothing to do with this file — and a successful,
undetected attempt hands the single most-confident one (optionally
filtered to a real `factType`, e.g. `'hidden_cache'`) to the agent via
`addKnowledge`, scaled through `perception.receivedConfidence` the
identical way `bluff.js`/`crime.js` already scale a belief crossing
from one person's head into another's — the agent's own downstream
`knowledgeCharge` readers see it exactly like any other fact they came
to hold, never a second "stolen secret" kind of knowledge.

**Detection costs something real, and nothing invented beyond it.** A
detected attempt lowers real trust between the two
(`worldStore.adjustRelationship`, the identical clamp discipline
`meetings.hold` already holds) and writes the target a real memory of
having realized it — the honest mirror of `disposition.capture`'s own
memory write for the person on the other end of a real event. Nothing
here reaches for `heat.js`; that file's own real scope is a faction's
territory, and this is one person's own relationship, which trust
already carries without a second dimension.

New `['citizen','leader']` verb: `attempt-honeypot`
(`targetEntityId`, optional `factType`), added to `actions.js`'s own
`REQUIRED_VERBS` drift-prevention list. The actor is always the agent,
resolved from their own player record — unlike `sendSpy`, there is no
sponsor/subordinate authority to check at all, because a honeypot
trades on the actor's own existing relationship personally, the same
posture task #209's `resolveViaStealth`/`resolveViaIntel` already took
reusing `espionage`'s own formulas on the mission holder themselves
rather than through a directed subordinate.

8 new tests (`test/honeypot.test.js`): a target who is yourself
refused; no attempt with no real positive feeling yet; `allureOf`'s
own weighted composite checked directly; a real positive feeling with
nothing the target personally knows reporting a real, empty attempt
either way (detected or not); the best real allure handing the agent
a real fact at least once across 25 tries, confirmed written onto the
agent's own real knowledge store; the worst real allure detected at
least once across 25 tries, confirmed to lower real trust and write a
real memory while never handing over the fact; `detectionChanceFor`
confirmed called unchanged rather than re-derived; one end-to-end test
through the real player dispatcher.

**A two-hundred-and-seventieth: task #212, "business leverage as a
real mission tool (debts, contracts, blackmail)" — the sibling task
`missionResolution.js`'s own task #209 header had already deferred
this to by name, rather than a gap in that header's own scope.**
Checked directly first what "leverage" could honestly mean against
real substrate already in the engine: `grep -rln "blackmail"
server/*.js` returned nothing anywhere before this round except that
same deferral sentence, so there was no prior mechanism to extend,
only real substrate to compose. Two real, pair-specific levers exist
in this engine already — `loanSharking.js`'s real, gang-tier-gated
debt (`issueLoan`/`loansOwedBy`, a real creditor-debtor pair, unlike
`economy.individual_finances.debt`, which is a bare numeric column
with no creditor identity at all and so cannot answer "does THIS actor
specifically hold leverage over THIS target") and `worldStore`'s own
real subjective `entity_knowledge` store (what one specific person
confidently holds about another). **"Contracts," the third noun in
the task's own title, is honestly closed by treating a real loan
itself as a contract rather than inventing a third, separate
mechanism** — the same reuse-first discipline every other entry in
this file already holds, applied here as a scoping call rather than a
gap.

`missionResolution.js#resolveViaLeverage(worldState, missionId,
entityId, { targetEntityId, leverageType, tick })` is the new
function, composing one of the two real levers into exactly the same
real `missions.resolveMission` call its three task #209 siblings
already use. **The debt lever's leverage is the loan's mere real
EXISTENCE, never its collection** — `loanSharking.loansOwedBy(worldState,
target)` filtered to a loan the actor themselves really holds against
the target (`lenderEntityId === actor`), `status` `'outstanding'` or
`'defaulted'`, read and left exactly as found: `collectDebt`/
`enforceCollection` stay separate, untouched real actions, because
"I could call this in" is a real pressure a mission can resolve on
without the debt itself changing hands. **The blackmail lever reuses
the identical real confidence floor `crime.js` already uses to call a
fact `'known'` rather than `'assumption'`** —
`worldStore.getKnowledge(worldState, actor, target)` filtered to
`confidence_level >= 0.5` (`BLACKMAIL_CONFIDENCE_FLOOR`, named rather
than a bare literal) — reusing an existing real threshold instead of
inventing a second one for the identical kind of question.

**A successful blackmail resolution raises real fear, because
blackmail is never covert, and the target deserves to know it was
used against them — the honest mirror of task #211's own honeypot
detection consequence, on the branch where this file's own mechanism
IS detected by construction.** `bluff.raiseFear(worldState, target,
actor, BLACKMAIL_FEAR_DELTA)`, where `BLACKMAIL_FEAR_DELTA = 100 /
bluff.FEAR_DELTA_DIVISOR` is the exact same real ceiling
`intimidate`'s own full-belief fear delta already caps at — reusing
`bluff.js`'s own real fear mechanism and its own named constant,
rather than a second, uncalibrated fear formula for an event this
file's own precedent already has a number for. The debt lever raises
no fear at all: a debt is a real, known, mutually-understood
obligation, not a threat sprung on somebody, and `bluff.js`'s own fear
mechanism is specifically about a belief forced onto somebody by
threat or deception.

**Deterministic once the real leverage already exists, on purpose —
the seventeenth standing rule's own lesson, named directly by task
#210's own two-hundred-and-sixty-eighth entry above and applied here
a third time.** The real uncertainty was already spent by whatever
real mechanism put the loan or the fact there in the first place
(`issueLoan`'s own real gang-tier/savings gate; whatever Key resolver
or event first wrote the fact at real confidence); grafting a second,
uncalibrated success-chance onto an already-real signal would be
exactly the risk this file has now named four times
(`crimeHotspotPacks.js`, `countryPacks.js`,
`regionalTemperamentPacks.js`, task #210's `directFight`).

**The engine wrapper's issuer-influence bump is the fifth real caller
of the shared helper, not a special case.** `engine.js
#resolveMissionViaLeverage` calls `bumpIssuerInfluence` exactly like
the other four `resolveMissionVia*` wrappers, per the twenty-sixth
standing rule's own threshold, confirmed already crossed once at task
#209's own two-hundred-and-sixty-seventh entry above.

New `['citizen','leader']` verb: `resolve-mission-via-leverage`
(`missionId`/`targetEntityId`/`leverageType`), added to `actions.js`'s
own `REQUIRED_VERBS` drift-prevention list, exports added to both
`ACTION_VERBS` and the module's top-level exports — the same dual
convention the other three `resolveMissionVia*` wrappers already hold,
unlike `directFight`/`attemptHoneypot`'s own dispatcher-only
convention, because these four share one real caller pattern the
other two do not. 9 new tests (`test/missionResolution.test.js`): an
unreal leverage type refused by name; a counterpart naming yourself
refused; debt leverage failing with no real loan; debt leverage
succeeding against a real outstanding loan the actor holds against
the target, confirming the loan's own `status` stays `'outstanding'`
afterward (using it as leverage does not collect it); debt leverage
failing when the loan is real but held by somebody else; blackmail
failing with no real fact held; blackmail succeeding against a real
`confidenceLevel: 0.9` fact and confirming `bluff.fearOf` really rises
on the target toward the actor; blackmail failing against a real but
low-confidence (`0.2`) fact; one end-to-end test through the real
player dispatcher.

**A two-hundred-and-seventy-first: task #213, "personnel matchup system (manual assignment vs.
named opponents)" — and the real gap was that nothing in this engine let a leader choose, by
name, which of their own people personally confronted which specific opponent.** Checked
directly first what already existed: `'enter-contest'`'s own verb and task #210's
`disposition.directFight` already give a PLAYER manual, named-opponent control over their own
one-on-one fights, and `groupFights.resolveGroupFight` already resolves real group combat — but
only ever between two anonymous side ARRAYS, never reachable from any player verb at all
(`tick.js`/`turfWars.js` are its only real callers), and even its own loser attribution
(`killerId: winningIds[0]`) is arbitrary, never the actual person who beat that specific loser.
`plays.js` (tasks #184/#225) already lets a leader assign real subordinates to real properties
with a real aggression level and intent — but `runPlay` only ever ran a compliance draw; nothing
about WHO, specifically, a position's holder was posted against.

A play's own `'defense'`/`'offense'` vocabulary is the real, honest place this belongs — not a
third mechanism. Each assignment gained an optional `opponentEntityId`, and `runPlay` resolves it
through `contest.resolveContest` — the one real, already-calibrated one-on-one (and N-way)
resolver `'enter-contest'` and `directFight` already point players at — rather than inventing a
second combat formula for a play that happens to name an opponent. Refused outright for
`'education'`: there is no real sense in which a lesson has an opponent. **Only once compliance
is real, and only against an opponent read LIVE at run time, not trusted from when the play was
drawn** — the ninth standing rule's own lesson, applied here to a named entity reference rather
than a trait sheet: a play can sit drawn for any number of ticks, and its opponent is not frozen
in place any more than a live trait is. A refused order never reaches the opponent at all, the
same "no compliance, no consequence" shape every other leader-directed action in this file
already holds, and an opponent who died or was removed since the play was drawn resolves nothing
rather than throwing.

**Deliberately NOT built: an automatic injury or death from a play's own matchup.**
`contest.resolveContest` itself writes nothing but trait wear for `combat` — nobody auto-dies from
`'enter-contest'` either — and `disposition.directFight`/`capture` already are the real,
separate, winner-declared next step once a real winner exists. Folding that consequence in here
would duplicate it under a second name rather than reuse it.

No new player verb: `draw-play`'s existing body carries the new, optional field straight through
to `plays.js#drawPlay` unchanged, the forty-eighth standing rule's own lesson (confirm the real
dispatcher carries a new field, not just the module function) checked here before it could
recur a second time. 9 new tests in `test/plays.test.js`: `opponentEntityId` refused on
`'education'`; a subordinate matched against themselves or against the leader refused; a named
opponent who is not a real living entity refused; a real opponent accepted and retained; a
complied matchup resolving a real `contest.resolveContest` bout between the exact two real
entities; a refused order never resolving one; an opponent removed from the living between
drawing and running resolving nothing rather than throwing; an ordinary position with no
opponent unaffected (every existing play stays byte-identical); one end-to-end test through the
real player dispatcher confirming `draw-play` carries the field and `run-play` actually resolves
it.

**A two-hundred-and-seventy-second: task #214, "real medical/coroner/law-enforcement capacity
rating, distinct from presence" — one real gap already half-closed, one genuinely new, and one
with no real substrate to rate at all.**

**Law enforcement was already real.** `policing.policingCapacity` already answered "does this
city have a real police station, condition-weighted, per real resident" and already had a real
mechanical consequence — one of the two real sources `policing.investigate` reads for a case's
clearance chance. That IS "distinct from presence," built before this task under a different
name, never generalized or reported as its own statistic. Its own formula moved to
`infrastructure.capacityRatingFor(worldState, cityId, residents, type)`, parameterized over
infrastructure type, the twenty-sixth standing rule's own threshold reached the moment `hospitals`
needed the identical real shape. `policingCapacity`'s own signature and every existing caller's
behavior are unchanged — confirmed by running `test/policing.test.js` unchanged first.

**Medical is the identical real gap, closed the identical real way.** `'hospitals'` is a real
`infrastructure.INFRASTRUCTURE_TYPES` entry on every city; `statistics.js` already reported its
raw per-1,000 capacity, but nothing read a condition-weighted per-resident RATING the way
`public_safety` already had one. New `capacityRatings.medicalCapacityOf`, the same formula read
against `hospitals`' own real calibration (`0.0025`, "2.5 beds per 1,000 residents" — flagged
interpretive, modeled on the OECD's own widely published US figure, not pulled from a specific
dataset this round) instead of `public_safety`'s own `0.02`. It gets a real mechanical
consequence too: `mortality.diseasePressure` gained a fourth real compounding signal — a low real
medical capacity (distinct from mere presence) now raises disease pressure, bounded and flagged
interpretive (`MEDICAL_CAPACITY_PRESSURE_WEIGHT`, 0.5), a real no-op (multiplier exactly 1) at
full real capacity or with no real hospital infrastructure at all — the identical "compounds
rather than replaces" posture the real CDC/overdose/technology-era terms already hold, lazily
required for the identical real cycle reason `media.js` already is one line above it.

**Coroner has no real substrate anywhere in this schema, so this generalizes across the two real
US models instead of inventing a third.** `grep -rln "coroner\|medical examiner" server/*.js`
returned nothing anywhere in this engine before this task — no landmark category, infrastructure
type, or occupation for death investigation exists, which is the real precondition every other
entry in this file's own registry requires before rating anything. The real, documented fact this
engine CAN model without inventing a third occupation: every U.S. jurisdiction's death
investigation is housed in one of exactly two real systems — an elected CORONER (commonly attached
to the sheriff's office, the same `public_safety` infrastructure `policingCapacity` already rates)
or an appointed MEDICAL EXAMINER (a physician, housed under public health, the same `hospitals`
infrastructure `medicalCapacityOf` already rates). `capacityRatings.coronerCapacityOf` reads
whichever of the two real capacities this city has the STRONGER real reading of — never an
average, which would understate a jurisdiction that routes death investigation entirely through
whichever real institution actually provides it — and never a claim about which model any
specific real city uses. Report-only, the same posture `political_lean` already holds: no
consumer in this engine reads cause-of-death reliability, body identification, or delayed
discovery yet — that is task #218's ("real attribution tiers") and task #219's ("undiscovered
deaths") own separate, future scope, named rather than fabricated early.

New `statistics.js` entries, all city-scoped: `law_enforcement_capacity_rating` (`policingCapacity`'s
first reported statistic), `medical_capacity_rating`, `coroner_capacity_rating` — each a real,
condition-weighted 0..1 rating distinct from the three raw `_capacity_per_1k` counts already
above them. New file `server/capacityRatings.js`. 7 new tests in `test/capacityRatings.test.js`
(the shared formula; `medicalCapacityOf`'s own condition/resident scaling; `coronerCapacityOf`'s
null case, single-model case, and stronger-of-two case, confirmed never an average), five new
`test/mortality.test.js` tests (the medical-capacity term's own no-op at full capacity, its real
rise at low capacity bounded by its own stated ceiling, its compounding with the real CDC
baseline, and its silence on a world-wide `cityId === null` reading), and three new
`test/statistics.test.js` tests (all three new ratings unknown with no real infrastructure, the
identical real capacity/resident ratio reading differently for law enforcement vs. medical
because of their different real calibrations, and `coroner_capacity_rating` reading whichever
single real model a city actually has).

**One real regression, found only by the full suite, exactly the shape the eighth and
eleventh standing rules already warn about — a fixture's own tiny population, not this task's
own formula, was wrong.** `test/population-packs.test.js`'s own health/overdose-baseline tests
generate a real world via `worldgen.generateWorld` at `populationPerCommunity: 5`, and
`CITY_INFRASTRUCTURE`'s own real `capacity: Math.round((spec.capacityPer1k * cityPopulation) /
1000)` rounds hospital capacity for a 5-person city down to a real, explicit, STATED zero — not
null, so `medicalCapacityOf` correctly read it as a real (if maximally bad) capacity, not an
unmeasured absence, and the new disease-pressure term fired for the first time anywhere nothing
had ever read that zero before. Three tests that were about the health-baseline signal in
isolation failed because a tiny test population's own capacity-rounding artifact, invisible for
the entire life of this project until this task gave it a reader, was never isolated out. The
fix is in the fixtures, not the formula: `populationPerCommunity: 20` (small enough to still be
a tiny town, large enough that `round(30*20/1000) = 1` rather than `round(30*5/1000) = 0`) lets
real hospital capacity saturate to a real rating of 1 regardless of condition, restoring the
tests' own original purpose — isolating the health-baseline signal — without touching the real
mechanism these three tests never meant to exercise. The lesson is the eleventh standing rule's
own shape one step further in: a formula can be fully real and still have never been checked
against a world small enough to trip a pre-existing rounding artifact nobody had a reason to
look at before.

**A second, unrelated real bug, found only because this task's own new test files happened to
shift the shared engine singleton's random draws into a genuine, exact rating tie —
`contest.js#pickWinner` broke its own stated contract on one.** `test/contest.test.js`'s own
long-standing "the result does not depend on the order the fighters were listed" test failed in
the full suite, passed in isolation, and the failure was a real two-entity rating tie, not a
flaky draw: `reduce` with no initial value starts from `rated[0]`, and for an EXACT tie neither
`r.rating > best.rating` nor `r.rating < worst.rating` is ever true for the second entrant, so
`favourite` and `underdog` both silently stayed `rated[0]` — whichever entrant the CALLER happened
to list first. `probability` came out at the honest 0.5 a real tie deserves, but the ternary
below it was choosing between two references to the IDENTICAL object, so listing order decided
the winner outright on the one input this function's own header already promises never matters.
Fixed by sorting a local copy by `entityId` (never by listing position) before either reduce, for
both the two-entrant and the softmax `n`-entrant paths — the real entities being compared, never
how a caller happened to type the card, now decide a tie. `rated`/`ratings`/`contributions`
untouched, so `resolveContest`'s own public ordering is unaffected. One new, deliberate
exact-tie test added to `test/contest.test.js`, confirmed to fail against the old code and pass
against the fix. Found in the same spirit as this file's own sixteenth standing rule — a
mechanism can be correct for the entire measured life of this project and still have a real edge
nobody's random draws had hit yet.
