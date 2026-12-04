# Bunker-prep lore (task #181)

**What this is, and what it is not.** Task #108's `COLLAPSE_ORIGIN_
LORE.md` and task #131's `GOVERNMENT_RETURN_LORE.md` both hold the
identical posture, stated in their own headers: narrative only, §9's
firewall still applies in full, and nothing here determines an NPC's
morality, criminality, or worth. This document is the third in that
line, and it is less narrative than the other two — where task #131
found that four of its five beats needed no new code at all, this
task named a real gap `GOVERNMENT_RETURN_LORE.md`'s own §3 had
already deferred to it by name: there was no real, named STATE
armed-forces branch anywhere in this engine before task #180 closed
it, and nothing composed a property's real security, real stockpile
and real military history into one fact before this round. The real
mechanism sits in `server/bunkerPrep.js`; this document is the story
that mechanism is honest evidence for.

## The real substrate, checked before writing a line of narrative

A person getting ready to hole up before or during a collapse does
three real things, separately modelled, never read together until
now:

1. **Secures the building.** `property.js`'s own real `locked` field
   (task #100) — a bunker with an open door is not a bunker.
2. **Stockpiles survival goods.** `inventory.holdingsOf` against the
   real `food`/`water`/`medicine`/`protection` categories `items.js`'s
   own §26 `TRADE_CATEGORIES` already enumerates. `protection` is the
   real firearm/ammunition category `weapons.js` registers everything
   armed under — a stockpile with guns in it is not a different kind
   of fact from one with canned food in it, just a different real
   category of the same real holding mechanism.
3. **Is the kind of person who saw it coming before the official
   announcement.** A real, serving or formerly-serving member of one
   of the five real military branches (`employment_records.position`
   `officer`/`enlisted` at an organization whose `archetype` is one of
   `militaryRanks.BRANCHES`, task #180's own real taxonomy) has a real,
   stated professional reason to prepare early that an ordinary
   civilian does not.

`bunkerPrep.bunkerProfileFor(worldState, propertyId)` reports exactly
these three real facts about one property — `locked`, a real
`stockpileQuantity`, and whether any real occupant `preparedByMilitary
Member` — and nothing else. **Deliberately no "how prepared is
prepared enough" score.** The seventeenth standing rule's own warning
against an uncalibrated threshold applies here with nothing at all to
calibrate against: no document gives a real minimum stockpile for a
real bunker, so none is invented. The three numbers are reported, and
whoever reads them — a mission, a statistic, a future caller — decides
what counts.

**"Elite" needed no new field, because the real engine has no elite
NPC type to attach one to.** Tasks #188-193 (politician/elite
narrative, elite mega-corporations, elite secret meetings) are their
own separate, still-pending rounds — checked directly before writing
this document, and none of them is built. `bunkerPrep.js` does not
assume or require any of them: a property's own occupants' real net
worth (`economy.getNetWorth`, already real, already computed) is the
one existing signal of "elite" this engine actually has, and it is
left for a caller to read directly rather than wrapped in an invented
"isElite" boolean this file would have to draw an uncited line for.

## "Returning members who become targets" — the real composition, not a new mechanism

**A returning member is a structural fact, not a new timestamp.**
`economy.endEmployment`'s own header already explains why there is no
`end_tick` column on `employment_records`: "the engine must READ it,
and nothing does." This document's own mechanism does not add one for
the identical reason — `bunkerPrep.returningMembersOf(worldState)`
names every living entity whose MOST RECENT real employment record at
one of the five real branches has `status: 'ended'`, read from facts
the schema already carries. No "how long ago" window is asked, the
same way `membership.gangTierFor`'s own `enforcer` check never asks
how long somebody has held that position, only whether they hold it
now.

**"Become targets" is proven against the real mechanism that already
exists, not built as a second, competing one.** `crime.js#run
DeprivationCrime` already picks, per real community, the one real
resident worth stealing from — whoever's real net worth clears the
real poverty line, by the largest real margin. A returning member who
comes home with real savings, a real held firearm, or a real
bunker-prepped property is already exactly the kind of person that
existing, generic selection would pick, with zero new targeting logic
required. `test/bunker-prep.test.js`'s own composition test proves
this directly against the real function rather than asserting it in
prose: a real returning member with real net worth is run through a
real seeded series of `runDeprivationCrime` ticks, and the real theft
it eventually records names them as the victim.

This is deliberately the lightest possible build for the claim the
task makes. It does not invent a second "this person is a target"
flag, a bounty, or a notoriety score — those would be the fourteenth
standing rule's own trap, a mechanism built beside a real one that
already does the job, which is exactly the mistake `heat.js`'s own
header already named and declined to repeat for government/police
heat.

## The synthesis — what VACON-C's own world holds as "coming home"

Somewhere in the real, already-generated population of a collapsing
world, a soldier who once held a real post in one of the five real
branches sees the same signs their own training taught them to watch
for, and does what `bunkerPrep.js`'s own real substrate already lets
them do: locks a real door, stockpiles real food and real rounds, and
waits it out behind real walls that were already theirs. When their
own real service ends — honorably, or simply because nobody was left
to pay them — they come home carrying exactly what the existing
economy already tracks: real savings, real held items, a real,
hard-won net worth most of their neighbors do not have. And the
engine's own existing deprivation mechanism, blind to who they were
and caring only about what they now have, treats them exactly as it
would anyone else who came home with something worth taking.

## What this does and does not change

- **Nothing in `server/` outside `bunkerPrep.js`, `statistics.js`,
  `engine.js` and `server.js` is edited by this round.** `property.js`,
  `inventory.js`, `items.js`, `weapons.js`, `economy.js`,
  `employment_records`, `militaryRanks.js` and `crime.js` are all
  cited, none of their own real behavior changed.
- **No new schema column.** `bunkerPrep.js` reads `employment_records`
  and `properties` exactly as they already are.
- **Elite mega-corporations, elite secret meetings, and the broader
  politician/elite collapse narrative (tasks #188, #192, #193) stay
  their own separate, future rounds**, named here so none of them
  reads as missed or assumed.
- **A real, separate, future mechanic, if ever built**: a real
  threshold on `bunkerProfileFor`'s own reported numbers (e.g. "this
  reads as a real, prepared bunker") would need its own measured
  population of generated properties first, the same caution the
  seventeenth standing rule already holds for every other calibrated
  cutoff in this registry.
