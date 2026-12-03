# Act 2 — the government return storyline (task #131)

**What this is, and what it is not.** Task #108's own
`COLLAPSE_ORIGIN_LORE.md` gives the collapse a real-feeling cause and
says so in its own header: narrative only, no code changed, nothing in
`server/` required to read it. This document is that file's own
sequel — "Act 2" — and holds to the identical posture for the identical
reason: §9's firewall still applies in full, and nothing here
determines an NPC's morality, criminality, or worth.

**The one finding that shapes everything below, checked before writing
a line of narrative: every beat task #131 names already has a real,
generic mechanism behind it.** This is not task #108's shape (three
real anchors, one invented bridge between them) — it is closer to the
nineteenth standing rule's own lesson turned around: before building a
mechanic a storyline implies, check whether the mechanic already
exists. Four of five beats did. The fifth does not exist and is
declared, not invented, for the same reason task #108 declined to
invent a digital-currency collapse without marking it.

## The five beats, checked one at a time

1. **"Data-center grid" restoration — real, already simulated, no new
   code.** `server/infrastructure.js#advanceInfrastructure` already
   models a real `electricity` row's condition and failure/repair
   cycle, and `server/technology.js#ERA_NAMES` already models a
   population's own technological reemergence, era by era, following
   the thirteenth standing rule's own repair-has-a-real-inverse
   discipline. A "data center" is not a distinct landmark or
   infrastructure category this engine's own `landmarks.js`/
   `infrastructure.js` enumerate — the real substrate it would run on
   (`public_safety`/`electricity`/`water` rows, same `infrastructure
   .TYPES` this engine already generates) is what actually comes back
   online when a city's own real repair work succeeds. Framing that
   restoration as "the government got a data center running again" is
   narrative dressing on a mechanism that already exists and already
   runs on its own tick-driven schedule — nothing to build.

2. **"Government coin" — declared, not built, the same way task #108
   declined to invent a digital-currency collapse without marking it.**
   `grep -n "currency\|'coin'" server/economy.js server/barter.js`
   returns nothing: this engine's whole economy is savings/assets/debt
   and barter-era trade, with no currency-ISSUANCE mechanic anywhere
   for a government to plausibly resume. Inventing one here — "the
   returning government mints a new coin" as a real mechanic with real
   exchange-rate or legal-tender effects — would be fabricating an
   economic system nobody asked for, the identical mistake the
   thirty-third standing rule's own `political_lean` entry already
   named and declined to repeat ("a real fact put to a use nothing
   licenses"). The narrative below keeps "government coin" as exactly
   that: a narrative beat, a story the returning government tells about
   its own legitimacy, resolved through the real economy that already
   exists (a `government`-type organization's own real savings/assets,
   same `economy.js` every other organization already uses) rather
   than through an invented ledger. A real, separate, future mechanic
   — government-issued scrip with a measured effect on `barter.js`'s
   own pricing — is named here as a real gap for its own round, the
   same way task #30's terrain statistic was declared closable rather
   than built.

3. **Bunkers — explicitly deferred to task #181, not duplicated here.**
   "Collapse-era military/elite bunker-prep lore + returning members
   who become targets" is its own separate, still-pending backlog item.
   Building bunker lore inside this document would create the
   twenty-first standing rule's own "two disagreeing answers to the
   same question" the moment task #181 is actually done. Named here so
   the gap reads as deferred, not missed.

4. **Capital retake — real, already generic, no new code.**
   `server/control.js`'s own `SCALES` already names `'city'` as one of
   six real takeover scales `viableTargetsFor`/`attempt` already
   support (`'property'`, `'organization'`, `'infrastructure'`,
   `'community'`, `'city'`, `'civilization'`) — `offerExpansionMission`
   (task #124) already uses scale `'property'` in a new city,
   `offerTerritoryMission` (task #120) already uses scale
   `'community'` in a home city. A government-type organization
   retaking a city it once held is the identical real mechanism at
   scale `'city'`: no capital-designation field needs inventing (this
   engine's own `cities.js` carries no `is_capital` column and nothing
   would read one), because the real takeover mechanism never asked
   what a city's political status was before — it asks only whether a
   real target is viable (`control.assess`'s own real composition
   ratio) and who holds it now. A "capital" in this storyline is simply
   whichever city a government's own `organizations.leader_id` once
   operated properties in and lost — the same real
   `properties.operating_organization_id` link `offerExpansionMission`
   already reads, not a new fact about the city.

5. **Second conflict — real, already generic, no new code.**
   `server/authority.js`'s own `governed`/`contested`/`lawless` regime
   classification and `server/groupFights.js`'s own real combat
   resolution (task #117, and as of task #126 above, real trait growth
   too) already model exactly this: a government attempting to
   re-assert a writ over ground a faction currently holds is a real
   `control.attempt` against a real `contested` or `lawless` area,
   and the fighting that follows if the faction resists is the
   identical real `resolveGroupFight` mechanism every other contested
   takeover in this engine already runs through. "A second conflict"
   is not a second war-mechanic to build; it is the existing mechanism,
   run again, against a different holder, in a city that was
   previously lost — which is also why this document names no new
   combat numbers: `authority.js`'s own regime terms and
   `control.js`'s own composition ratio already decide, per real city,
   whether the government's attempt is remotely viable.

## The synthesis — what VACON-C's own world holds as "what happens next"

Sometime after Act 1's collapse, fragments of the pre-collapse federal
and state apparatus — never destroyed, only scattered, the same way
`countryPacks.js`'s own real conflict-level data already distinguishes
"state collapse" from "state weakened" — begin reconstituting through
the exact real organizational shape this engine already generates:
a `government`-type organization, led by a real `organizations
.leader_id`, drawing on real `'federal law enforcement'` and
`National Guard` archetypes (`orgArchetypes.js`, task #33) that were
real the whole time, just dispersed rather than dissolved. They do not
arrive with a new currency, a new combat system, or a new kind of
city. They arrive as a government — the same real thing `politics.js`
already models — trying to do what every government this engine
generates already tries to do: hold a real writ over real ground.

Where a city's own real infrastructure was merely failed rather than
destroyed, restoring it is `infrastructure.advanceInfrastructure`'s
own real repair cycle, run by the returning government's own real
employment of engineers and the real material it can muster — the
story beat "the lights came back on because the government got the
data center running" is true of this mechanism exactly as it already
runs, no narrative license needed. Where a city's own real territory
blocks are held by a faction (`authority.gripTerm`'s own real read),
retaking it is `control.attempt` at scale `'city'`, and if the holding
faction does not yield, the resulting fight is `resolveGroupFight`,
unmodified. The government's own told story about its authority — new
coin, new mandate, new legitimacy — is a thing its own NPCs say to each
other (real `entity_knowledge`/`media.js` channels, exactly as every
other piece of news already propagates in this engine), not a thing
the economy mechanically obeys, because no economy-wide currency
mechanic exists for it to obey.

## What this does and does not change

- **Nothing in `server/` reads this file**, same posture
  `COLLAPSE_ORIGIN_LORE.md` already holds. `control.js`, `authority
  .js`, `groupFights.js`, `infrastructure.js`, `technology.js`, and
  `orgArchetypes.js` are all cited, none edited, and all exactly as
  real as they already were.
- **No new mechanic, verb, item, or statistic is added by this
  document.** Every beat task #131 names resolves through a mechanism
  this engine already runs generically; a storyline naming an
  existing mechanism under a new label is not evidence a new one is
  needed, and building one anyway would be the eleventh standing
  rule's own trap in reverse — a mechanism nothing asked for,
  justified by a label rather than a gap.
- **Bunkers (task #181) and government fiscal mechanics (task #140,
  "government fiscal collapse — taxation, ticketing, and prison labor
  producing a real product") stay their own separate, future rounds**,
  named here so neither reads as missed.
- **A real, separate, future mechanic**: a government-issued scrip or
  coin with a measured effect on `barter.js`'s own pricing, if ever
  built, belongs in its own round with its own calibration, the same
  caution the seventeenth and twenty-eighth standing rules already
  hold for grafting a real-feeling number onto a live mechanic without
  measuring it first.
