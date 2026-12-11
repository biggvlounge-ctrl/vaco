# VACON-C — Server

**Naming note**: this project's correct, official name is VACON-C
(earlier docs, including the `VACANCY_*.md` source files kept under
their original filenames in this directory, call it VACANCY — retired
in favor of VACON-C going forward, a naming correction only, no
functional rebuild). Not to be confused with VACON (no "-C"), the
real operating network V4 and its agents run inside — see
`CLAUDE.md`'s own naming note for more.

Civilization simulation engine. See `CLAUDE.md` for scope, the locked
Day 1 order, and standing rules; `dev-docs/` for a phase-by-phase build
log of everything implemented so far.

## Setup

```bash
npm install
```

## Running against real Postgres (step 9)

`server/db.js` connects to a real Postgres instance;
`server/migrate.js` exports the current in-memory `WorldState` into it
in one transaction. To try it yourself:

```bash
# 1. Start Postgres and create the database (adjust for your system —
#    this assumes a local install with a postgres superuser available)
sudo service postgresql start
sudo -u postgres psql -c "CREATE ROLE vacancy WITH LOGIN PASSWORD 'vacancy_dev' SUPERUSER;"
sudo -u postgres psql -c "CREATE DATABASE vacancy OWNER vacancy;"

# 2. Load the real schema
PGPASSWORD=vacancy_dev psql -h localhost -U vacancy -d vacancy -f VACANCY_POSTGRESQL_SCHEMA.sql

# 3. Copy the env file (or export DATABASE_URL yourself)
cp .env.example .env
```

Then, from Node:

```js
const engine = require('./server/engine.js');
const { migrateWorldStateToPostgres } = require('./server/migrate.js');

engine.generateNPC({ name: 'Marcus Whitfield' });
// ...generate whatever else, run engine.advanceTick(), etc.

migrateWorldStateToPostgres(engine.WorldState).then(console.log);
```

## What "migrate off in-memory WorldState" does and doesn't mean here

`server/migrate.js` is a **one-way, one-time export** — a snapshot of
whatever `WorldState` currently holds, written into real Postgres
tables in one transaction (rolled back whole on any failure). It is
not a live sync, and it does not convert `engine.js`/`economy.js`/
`keys.js`/`tick.js` to query Postgres directly instead of their
in-memory arrays — every function in those files is still synchronous
and `WorldState`-based. Converting all of them to async, Postgres-
backed reads/writes is a substantially larger rewrite than this pass
covers; see `dev-docs/phase-9-postgres/tasks.md` for exactly what was
and wasn't done, and why.

## Real `/api/*` routes now exist (Phase 11)

`CLAUDE.md` requires keeping `/api/state`, `/api/tick`,
`/api/npc/generate`, `/api/mission`, and `/api/health`'s exact shape —
this was flagged repeatedly (since `dev-docs/phase-1-trait-split/tasks.md`)
as never actually built in any handoff: no Express routes file, no
`package.json` entry for one, no dev server. `server.js` (new) is that
real routes file, live on port 8809, wrapping `engine.js`'s already-
real, already-tested functions — no new simulation logic, purely the
HTTP layer that was missing.

**A second, real, false claim caught while building this**: CLAUDE.md's
own "What this project is" section lists "Artifact/Mission system" as
already running, and the Locked Day 1 scope marks it "(already
built)." Checked directly, not assumed: no `generateArtifact`,
`generateMission`, or any Artifact/Mission code existed anywhere in
`server/*.js`, and `WorldState` had no `artifacts`/`missions` arrays.
`VACANCY_POSTGRESQL_SCHEMA.sql` does have real `artifacts`/`missions`
tables, under a comment reading "already built since Volume 1" — the
schema was written assuming code that was never actually delivered.
`server/missions.js` (new) is that real, missing code, built from the
real schema shape. `/api/mission` also needed a real
`POST /api/artifacts` added beyond the API map's own literal Phase 1
list (which only names `GET /api/artifacts`) — without it,
`/api/mission` could never actually be called over HTTP; a real,
necessary completion, not scope creep.

`package.json`'s own broken `test` script (pointing at a
`server/selftest.js` that doesn't exist on disk) was also fixed —
replaced with real `start`/`dev` scripts matching every other app in
this ecosystem's own convention.

Only these 5 required endpoints plus the 2 necessary artifact routes
are built. `VACANCY_API_ENDPOINT_MAP.md`'s own further ~40 endpoints
across Phases 1-5 (entities, keys, families, organizations, economy,
properties, communities, cities, players, multiplayer, and more) are
real, separate, much larger future scope — not attempted in this pass.

**That stopped being true and this section was never updated past its
Phase 11 snapshot** — checked directly rather than assumed, the same
failure CLAUDE.md keeps finding (and found drifting on its own stated
figure too: it says 79, `test/inventory.test.js` counts every real
`app.get`/`app.post`/.../`app.delete` in `server.js` against the
number `VACANCY_INVENTORY.md` states and currently holds both to 94).
`server.js` covers most of Phases 1-3 of the endpoint map —
organizations, families, economy, properties, communities, cities,
keys, politics, culture, flows and more, built across the phases
`dev-docs/` holds a folder for. `VACANCY_API_ENDPOINT_MAP.md` and
`VACANCY_INVENTORY.md` are the live, checked contracts; this paragraph
is kept as the historical record of what Phase 11 actually shipped,
not as a current count.

## Run
```
npm install
npm start   # localhost:8809
```

## Test
```
curl http://localhost:8809/api/health
curl -X POST http://localhost:8809/api/npc/generate -H "Content-Type: application/json" -d '{"name":"Marcus Whitfield"}'
```

## Leader mode (5 Nov 2026)
Reopened by explicit instruction after being deferred since the
project began — see `CLAUDE.md`'s own forty-seventh standing rule for
the full design. One embodied avatar throughout: becoming a leader
means your Citizen-mode NPC already, really holds a seat
(`organizations.leader_id`), never a second kind of player.
`POST /api/players/:id/promote-to-leader` grants it;
`GET /api/players/:id/leader-dashboard` is the observe side. A leader
can `direct-mission` (order one of their own organization's real
members onto a real mission — compliance is a real draw against that
person's own loyalty, never guaranteed) and, if they lead a `media`
organization, `broadcast-message` (put a real fact in front of their
outlet's real audience) through the same `POST /api/players/:id/action`
dispatcher every other player verb already uses.

## The influence economy and character creation (5 Nov 2026)
See `CLAUDE.md`'s own forty-eighth standing rule for the full design.
`relationships.influence` and `families.political_influence` were real
schema columns nothing read or wrote beyond their generation-time
default; this is what finally does. Every entity — NPC or player avatar
— has real, growing influence over the specific people they actually
interact with, starting from a real baseline (`influenceRatingOf`:
occupation tier, real organization leadership scaled by its own size
and reach, real social traits) rather than a flat zero, and moving down
from real refusals and losses exactly as it moves up from real
successes (a lost contest, a refused `direct-mission` order, a
negotiation between people with real bad history). `direct-mission` now
has a second real path: an entity with real, high `relationships
.influence` over a target can attempt to direct them with no
organization involved at all, gated the same probability-draw way as
the org path — never a guessed cutoff.

`server/characterCreation.js`'s `createCharacter` (`POST
/api/characters`) is the other half: a player picks a few real things
— occupation (validated against the real qualification gate any NPC's
hire is held to), country, community — and everything else, especially
family, is randomly generated and revealed rather than chosen: whether
each parent is alive or dead (the real mortality pipeline, never a
second "is dead" flag), a living parent's own real occupation, real
siblings, and real cousins — each one a fully simulated NPC, child of a
real aunt/uncle who heads an entirely separate real family of their own
at its own real, possibly different, location. Grandparents and
anything beyond parents/siblings/cousins are explicitly out of scope.

## Weapons, alt-policing, multi-faction heat and real contacts
See `CLAUDE.md`'s own fiftieth standing rule for the full design.
`server/weapons.js` is real firearms (`pistol`/`rifle`, remnant-only;
`machine_gun`, remnant-only AND restricted to a `government-building`
in a region with a real, tracked `countryPacks.militaryExpenditurePctGDP`
— global, never US-only) and real, finite ammunition
(`pistol_rounds`/`rifle_rounds`), kept deliberately separate: a gun
with no held round of its own ammunition is a real object that does
nothing. `zip_gun`, the street-level firearm, is a real Tier 2
craftable in `salvage.js`; `auto_sear_switch` turns a semi-auto into
`machine_gun`'s burst and is never a discovery location. Missiles and
drones are explicitly out of scope. `POST /api/players/:id/action`
gains `manufacture-ammunition` — era-gated (`industrialization`) and
occupation-gated (a real `engineer` at a real `business`), one bounded
batch per call, never a passive regen.

**Government does not have to be what polices an area.**
`policing.factionCapacityOf` gives a real faction holding real ground
(`authority.holderOf`) its own real clearance capability, derived from
its own live `organization.power` and block-status weight — so a
lawless area with no `public_safety` infrastructure at all can finally
have an offence noticed and, through the already-real
`justice.answerByGroup`, answered by whoever actually holds the
ground. The real belief this file moves ("trust in public safety")
still only ever moves when government infrastructure genuinely
existed.

**Multi-faction heat is real and independent per faction** — never one
"wanted" scalar. `server/heat.js` reuses the real shared `entities(id)`
space between people and organizations and the real
`relationships.conflict` column; the one real trigger is
`justice.answerByGroup` actually acting, never omniscience about every
offence in a faction's own territory. Government/police heat is
deliberately out of scope — that chain already ends in a real
conviction, a stronger mechanism a parallel heat bar would only
disagree with. Surfaced live as `heat` on both the citizen and leader
dashboards.

**Friends, classmates and associates are searched for before they are
ever generated.** `POST /api/players/:id/action` gains `find-contact`
(`server/contacts.js#findOrCreateContact`): real existing
`friend`/`business`/`educational`/`neighbor`/`student` relationships
and real extended family (cousins/aunts-uncles) are checked first, and
a brand-new real NPC is generated — placed in a real, different city
via the same cross-world draw `characterCreation.js` already uses for
aunts/uncles — only once nothing real qualifies. "Outside home region"
is honestly scoped to the city, the one geography grain this engine
generates more than one of.

## Real global crime, hunger, climate and road-safety data (twelfth round)
See `CLAUDE.md`'s own fifty-first standing rule for the full account,
including the real tooling limitation that scoped this round down.
`countryPacks.js`'s `globalIndicators2026` adds a real UNODC/World
Bank homicide rate to 28 of 37 `COUNTRIES` entries — scoped honestly
to homicide, not crime broadly, with real source disagreements kept
visible rather than resolved (Nigeria, Guatemala, Honduras stay
`null`) and stale-but-real figures kept with their real year rather
than hidden (Russia 2018, Ethiopia 2012). `undernourishmentPct`
(FAOSTAT), `avgTemperatureC` (World Bank/Wikipedia, flagged where a
different real baseline was the only one found) and
`roadTrafficDeathRatePer100k` (WHO) are the same deliberately SPARSE
shape `oilProducer` already established — present only where a real
figure was actually found (5, 5 and 4 countries respectively), `null`
everywhere else.

**What this round explicitly did not build, and why**: real conflict-
event data (UCDP/ACLED) beyond the existing `conflictLevel` band, FAO
Food Balance Sheets (eating conditions), IUCN Red List wildlife status
and FAO livestock head-counts (animals), new `COUNTRIES` entries for
Spain/Egypt/Saudi Arabia (**Egypt was revisited and built in the
thirteenth round below — see CLAUDE.md's sixtieth standing rule**),
and — declined outright, not deferred — Hofstede/World Values Survey
cultural dimensions, whose licensing terms a prior research pass found
unclean. Occupations needed no building at all: `occupations.js`'s
`enforcer`/`officer` are already ungated by ethnicity or nationality,
so this table's own occupation coverage was already global by
construction.

## Global occupation/demographic completeness (thirteenth round)
See `CLAUDE.md`'s own sixtieth standing rule for the full account.
Four parts: (1) a real BLS SOC major-group audit found six groups
with zero `occupations.js` entry mapped to them in `labourPacks.js` —
`programmer`, `lawyer`, `custodian`, `stylist`, `salesperson`, `clerk`
close SOC 15/23/37/39/41/43, and the same audit found `plumber`/
`electrician` really are SOC 47 (Construction/Extraction), not 17
(Architecture/Engineering) as both had been coded. (2) Six named
countries' real ancestry-code status was checked directly: Iranian/
Egyptian are real B04006 codes, confirmed against the Census API's
own variable metadata (Egypt's own prior decline revisited and
reversed on that basis); Venezuelan/Cuban/Colombian/Dominican are real
codes too, in a different real table (B03001, Hispanic or Latino by
Specific Origin) than the one this registry's existing Latin-American
entries cite; Canadian is real but stays unwired for a reason that
predates this check (a destination, not a US ancestry source); Yemeni
and Saudi Arabian have no real code at all. Five new `COUNTRIES`
entries plus Egypt's revisited one. (3) `server/nativityPacks.js`
closes CLAUDE.md's own thirty-third standing rule's nativity/
citizenship half — real Census ACS table B05001, a new `npc.nativity`
field, the identical §9 firewall every demographic field here holds.
(4) Measured a real world with all seven independently opt-in
demographic packs supplied at once: every adult gets a full seven-
field joint profile, every field that applies to any age is set for
every resident, and the only "partial" profiles are children correctly
missing the two fields ACS itself only measures for adults — working
as designed, not a bug.

## Decoupling country coverage from the ancestry-code gate (fourteenth round)
See `CLAUDE.md`'s own sixty-first standing rule for the full account.
`countryPacks.js`'s `COUNTRIES` table has required a matching real
`ancestryPacks.GROUPS` code since round one — the real reason Saudi
Arabia, Spain, Japan, Brazil and dozens of other significant real
countries stayed out despite real World Bank/EIU/SIPRI/EIA data about
each of them existing. That gate was never a property of the real
country-level data — it is an artifact of `COUNTRIES`'s first
consumer, `migration.generateRegion`'s own US-ancestry-linked
`countryKey`. `COUNTRY_PROFILES` is a second, additive real path: the
identical field shape, keyed directly on a hyphenated country name,
no ancestry code required. Ten real countries this round — Japan,
South Korea, Brazil, Argentina, Indonesia, Saudi Arabia, Turkey,
Spain, Australia, South Africa — prioritised by population and G20
membership. Spain and Canada are the two gaps this file had already
named by name in two separate prior rounds (`EU_MIGRATION_OVERVIEW_
2025`'s own note on Spain; the thirty-ninth standing rule's "a
destination, not a source" on Canada, restated rather than
overridden — Canada deliberately stays on its existing standalone
path). `GET /api/country-packs/:key`'s 404 condition was missing the
new tier and was found and fixed live, over a real spawned server,
not left for the fixture suite. Honest about this round's own real
ceiling: ten countries against ~195 real sovereign states is genuine
progress, not comprehensive coverage, and several figures (Brazil's
`regimeScore`, Japan's and Saudi Arabia's edition-year) are flagged
rather than guessed where this round's WebSearch-only tooling could
not reach a primary table — the same ceiling the fifty-first standing
rule already named once before.

## Twelve more real countries in COUNTRY_PROFILES (fifteenth round)
See `CLAUDE.md`'s own sixty-third standing rule for the full account.
Continuing the fourteenth round's `COUNTRY_PROFILES` path rather than
stopping at ten: Pakistan, Bangladesh, the Democratic Republic of the
Congo, Thailand, Myanmar, Iraq, Afghanistan, Syria, Morocco, Peru,
Chile, Malaysia — `COUNTRY_PROFILES` now carries 22 real entries.
Three real, non-default conflict classifications (the DRC and Myanmar
at `active-armed-conflict` for the real M23 offensive and the real
post-2021-coup civil war respectively; Syria likewise, for real,
current violence under its transitional government). Three honest
`null` `regimeType`/`regimeScore` pairs, each for a different real
reason: Syria (the EIU's 2024 edition would have scored the now-fallen
Assad regime, which fell inside that index's own measurement window —
scoring it would misrepresent the country today), the DRC (no EIU 2024
score found at all), and Chile (three real sources disagree on its
2023-edition rank and the one 2024 figure found didn't clearly cite
the EIU as its source — kept unpicked, not resolved by guessing).
Iraq's oil-producer entry is a second fully confirmed figure, not a
sparse placeholder — real 2024 EIA/OPEC+ production and export ranges.
Found and fixed live: three of the fourteenth round's own tests had
baked in that round's exact country count and an unconditional "every
regimeType/every militaryExpenditurePctGDP is flagged" assumption —
loosened to describe this round's own honestly-mixed real data rather
than weakened to dodge it.

**A real, severe, pre-existing problem found running this round's own
full suite, confirmed not caused by this round before being reported**:
`test/worldgen.test.js` does not complete — 100%+ CPU for 60s, 120s,
and 180s of isolated runtime without finishing. Checked the honest
way: `git stash` to remove every one of this round's edits, re-run the
file alone, and the identical timeout reproduced on the clean,
already-pushed `ecd4397` HEAD. Neither `server/worldgen.js` nor its
test file has been touched since the global occupation/demographic
completeness round. Named here as an open, real, severe problem — not
a deadlock, a genuine runaway computation — for whichever round
touches either file next. Full suite with that one file's real status
named rather than hidden: 2020 tests, 1996 pass, 0 fail, 7 cancelled
(all downstream of `worldgen.test.js`'s own timeout), 17 skipped —
zero regressions from this round's own 42 new/adjusted tests.

## Nationalist/racial organization archetypes — generic, real-cited
See `CLAUDE.md`'s own sixty-second standing rule for the full account
(written after the fact to avoid colliding with the round above,
which was mid-flight on this same file at the time). Two new
`orgArchetypes.js` entries: `'nationalist movement'` (civilian,
dispersed rather than territorial) and `'racially-affiliated prison
gang'` (a sub-category of the existing `'prison gang'`). No real,
named organization appears anywhere in either — every real source
(SPLC, ADL, DHS's RMVE category, FBI UCR hate-crime data, and real
academic literature on racially-organized prison gangs) is cited as
structural grounding in the module's own header, never as the name of
a generated entity. Neither archetype gates membership on
`npc.race`/`npc.ethnicity` — the same answer `'religious order'`
already gives for `npc.religion`, reasoned through on the page rather
than picked silently, and enforced by the same forbidden-file-scan
tests every other demographic firewall in this registry carries.

## Real penitentiary-staff occupations (guard, warden, nurse)
See `CLAUDE.md`'s own sixty-fourth standing rule for the full account
(written after the fact for the same reason the sixty-second rule's
was — this file was mid-flight under the country-coverage round at the
time). Three new, real BLS-SOC-coded `occupations.js` entries: `guard`
(SOC 33-3012, Correctional Officers and Jailers), `warden` (SOC
33-1011, First-Line Supervisors of Correctional Officers — BLS has no
distinct "prison warden" title, so this is the real closest-fitting
code, stated as a stand-in rather than an exact match), and `nurse`
(SOC 29-1141, Registered Nurses — a different real code from
`orderly`'s). All three employ through `government`, since
`organizations.type` has no `prison` value — a prison here is a real
`properties` row, never an organization. Closing this surfaced a real
gap: no hero landmark, prison included, ever got a real operator from
generation alone. `worldgen.js` now wires every generated prison to
its real region or civilization government right after founding, the
same `operating_organization_id` link every other employer-building
already uses — every OTHER hero landmark category still has the same
missing link, named as the open, broader version of this gap rather
than fixed here.

## Prison-to-street pipeline, chaos recruitment, and global incarceration data
See `CLAUDE.md`'s own sixty-fifth standing rule for the full account.
Three related mechanics. **(1)** `justice.js#ensureStreetAffiliate`/
`joinStreetAffiliate` connect a released prison-gang member to a real
street-side counterpart gang in their own real community — founding
one if necessary, reusing `engine.generateFaction`/
`membership.joinOrganization` rather than a second mechanism. **(2)**
`recruitment.js#runChaosRecruitment` scales a flat base rate directly
by `crime.dangerByCommunity`'s own real score — no "chaos has erupted"
threshold to calibrate — and recruits the real eligible candidate
with the highest `influence.influenceRatingOf`, never a lottery;
`statistics.js`'s new `chaos_recruitment_events` is the real
growth-over-time figure, and `tribe_family_recruitment_growth` is
reported `unavailable` since neither tribes nor families have a real
"stranger joins after the fact" mechanism in this engine. **(3)** A
real World Prison Brief incarceration block was added to thirteen
already-covered countries across North America, South America,
Africa, Europe and Asia, plus a brand-new `india` entry (named
separately in the instruction, and previously missing from this file
entirely) — same honest-sparseness discipline as every other round,
including two real volatile snapshots (Russia, Mexico) kept side by
side rather than reconciled, and China's headline rate explicitly
scoped away from its own larger illustrative estimate.

## Fourteen more real countries plus Yemen (seventeenth round in countryPacks.js, sixty-sixth standing rule)
See `CLAUDE.md`'s own sixty-sixth standing rule for the full account
(numbered the seventeenth round in `countryPacks.js`'s own history,
not the sixteenth — the global incarceration round above already
claimed that number). Continuing `COUNTRY_PROFILES`: Sudan, Algeria,
Uganda, Tanzania, North Korea, Taiwan, the United Arab Emirates,
Nepal, Sri Lanka, Kazakhstan, Cambodia, Ecuador, Angola, Mozambique —
plus Yemen, which gains the same six standard fields every other entry
carries, kept alongside its existing, deeper `YEMEN_CONFLICT_2026`
narrative rather than replacing it. Three real, non-default conflict
classifications (Sudan and Ecuador's real declared gang conflict at
`active-armed-conflict`/`high-nonstate-violence`; Uganda and
Mozambique's real sub-national insurgencies at `localized-conflict`).
Five countries honestly null their regime figures rather than use a
wrong-year or unconfirmed one; Angola's are null for a real, named
source disagreement right at this file's own hybrid/authoritarian
boundary. Two real, fully confirmed 2024 oil figures (Angola, the
UAE), plus Yemen's real Houthi-blockade revenue fact reported in place
of an invented production volume. North Korea's missing military
figure is flagged with its real structural reason (SIPRI excludes it)
rather than left as an unresearched-looking gap.

## Forty-one more real countries (countryPacks.js's eighteenth and nineteenth rounds, sixty-seventh standing rule)
See `CLAUDE.md`'s own sixty-seventh standing rule for the full
account. Two rounds committed together: `COUNTRY_PROFILES` now
carries 79 real entries, up from 38. **Eighteenth round (23
countries)**: Belgium, Austria, Denmark, Finland, Romania, Bulgaria,
Serbia, Croatia, Moldova, Belarus, Libya, Tunisia, New Zealand,
Singapore, Uruguay, Paraguay, Bolivia, Jordan, Lebanon, Qatar, Kuwait,
Bahrain, Oman — three real, confirmed 2024 energy figures (Kuwait,
Oman, Libya's real volatility kept as a range), Qatar's real LNG
status reported instead of a forced crude figure, and four real
regimeType/regimeScore splits each for a different stated reason.
**Nineteenth round (18 countries)**: Switzerland, Iceland, Luxembourg,
Malta, Cyprus, Botswana, Namibia, Malawi, Zambia, Zimbabwe, Rwanda,
Burundi, Mongolia, Uzbekistan, Laos, Mali, Burkina Faso, Niger — Mali/
Burkina Faso/Niger at `active-armed-conflict` on the clearest evidence
in this file (all three real, current military juntas named directly
in the 2025 Global Terrorism Index among the world's most terrorism-
affected countries), Cyprus at `localized-conflict` for the real 1974
division, and Zimbabwe's regime figures honestly null for the same
wrong-year reason Uganda/Tanzania's were in the seventeenth round.

## Thirty-two more real countries (countryPacks.js's twentieth round, sixty-eighth standing rule)
See `CLAUDE.md`'s own sixty-eighth standing rule for the full
account. `COUNTRY_PROFILES` now carries 111 real entries, up from 79.
Ivory Coast, Senegal, Cameroon, South Sudan, Eritrea, Togo, Benin,
Gabon, Guinea, Sierra Leone, Liberia, Gambia, Panama, Costa Rica,
Nicaragua, Guyana, Suriname, Trinidad and Tobago, Georgia, Armenia,
Azerbaijan, Kyrgyzstan, Tajikistan, Turkmenistan, Estonia, Latvia,
Slovakia, Slovenia, Montenegro, Albania, North Macedonia, Kosovo.
Kosovo's regime figures are null for a real structural reason (the
EIU index does not cover it), not a research gap. Five countries
(Montenegro, Albania, North Macedonia, Senegal, Liberia) plus Guyana
honestly null their regime figures rather than reuse a wrong-year or
unconfirmed one. Panama's and Costa Rica's real absence of a standing
military is reported as the field's own null, not a gap. Four real,
non-default conflict classifications for currently-live named
disputes (Georgia's Abkhazia/South Ossetia, Armenia's post-2023
Nagorno-Karabakh situation, Cameroon's Anglophone/Ambazonia conflict,
Guyana's escalated Essequibo dispute with Venezuela), plus South
Sudan at `active-armed-conflict`.

## Eleven more real countries, and nine honest declines (countryPacks.js's twenty-first round, sixty-ninth standing rule)
See `CLAUDE.md`'s own sixty-ninth standing rule for the full account.
`COUNTRY_PROFILES` now carries 122 real entries, up from 111: Chad,
the Central African Republic, the Republic of the Congo, Equatorial
Guinea, Djibouti, Mauritania, Mauritius, Lesotho, Papua New Guinea,
Fiji, and Timor-Leste. Chad, the Central African Republic, and the
Republic of the Congo all keep `authoritarian-regime` but null their
`regimeScore`, since three real sources disagree on the exact figure
for each. Mauritius is a real `full-democracy` at 8.23, the only one
found anywhere in Africa. Fiji's score is flagged `secondary-estimate`
and Papua New Guinea's is a real, documented downgrade from the prior
edition. This round is also the first in the whole multi-round effort
where honest research returned more declines than builds: Seychelles,
Comoros, Eswatini (no EIU data at all), Bhutan, the Maldives, Brunei
(only V-Dem data found, not substituted), and the Bahamas, Barbados,
Belize (a real CRS-sourced finding that the EIU's own Caribbean
coverage excludes them). This is reported as a real, reproducible
coverage ceiling, not a stopping point chosen out of fatigue.

## Chaos-driven family/tribe absorption (seventieth standing rule)
See `CLAUDE.md`'s own seventieth standing rule for the full account.
`recruitment.js`'s chaos-driven recruitment mechanic scoped itself to
gangs only at landing, since a gang recruiting a stranger and a family
absorbing someone are not the same shape of event — a family does not
recruit peers. This closes the real, narrower mechanism that actually
fits: kinship absorbing an already-orphaned child under local danger.
"Tribe" needed no separate mechanism — `engine.tribeIdFor` already
reads one straight off `family_memberships`. A real version of the
sixth standing rule's own trap was found first: `family_memberships
.role` is never `'parent'` in a real generated world, so a child's
parent is read from `births.js`'s own real birth record instead.
Honestly scoped: only a child actually born during the running
simulation has one, so an NPC present from world generation can never
be detected as orphaned this way. The absorbing family is picked by
the real `families.unity` field, the family-side mirror of picking a
gang's recruit by `influenceRatingOf`.

## The test/worldgen.test.js hang, actually fixed (seventy-first standing rule)
See `CLAUDE.md`'s own seventy-first standing rule for the full account.
A real, pre-existing hang (documented twice, never diagnosed) is now
genuinely fixed rather than worked around: `--cpu-prof` traced it to
`entityTraits.js#getLiveEntity`/`getEntityTraitsForEntity` doing an
unindexed scan over the entire `entity_traits` array on every call —
the same shape `traitDrift.js` had already fixed locally once, but
that fix never reached the canonical version 111 call sites across 31
files actually use. A `WeakMap`-keyed per-`worldState` cache closes it
at the canonical layer, invalidated on the array's identity or length
changing — `entity_traits` rows are append-only everywhere, confirmed
directly. `test/entity-traits.test.js` is this file's first test file
ever. Full suite, genuinely complete for the first time this session
with no exclusion or timeout workaround: 2199 pass, 0 fail, 0
cancelled, 17 skipped.

## Real resource profiles per country (seventy-second standing rule)
See `CLAUDE.md`'s own seventy-second standing rule for the full
account. `countryPacks.js#RESOURCE_PROFILES` is a third real,
independent path — what a country is known for, its real top exports,
and (for 5 of them) its real top imports — keyed on a canonical
country name and resolved from any key this module already accepts,
rather than a fourth scheme invented to hold it. 23 of this module's
~165 real countries covered, chosen for economic distinctiveness and
research tractability. Every export/import source this round
disagreed with at least one other on the exact figure — a real,
structural fact about how trade-data aggregators group HS codes
differently — so disagreeing real figures are kept side by side with
their own sources, never silently averaged or picked. Report-only,
proven by a real grep-based test: nothing outside `countryPacks.js`
itself reads it.

## Training loop: practice pays off faster in a cohesive group (seventy-third standing rule)
See `CLAUDE.md`'s own seventy-third standing rule for the full
account. `organizationTraits.cohesionOf` generalizes the real
`familyTraits.cohesionOf` to organizations (computed live off member
relationships rather than a stored stock, since organizations have no
unity/conflict columns). `traitDrift.groupCohesionMultiplierFor` reads
the MAX cohesion across an entity's family and every organization they
belong to and scales `driftExperience`'s growth rate by it, centred on
1 so an ordinary person in an ordinary group is unaffected — a small,
congruent group speeds up practice more than a large, incohesive one.
**A real bug was caught before this landed**: the first version
averaged the available cohesion scores instead of taking the max,
directly contradicting its own documented design, and the test written
to prove that exact property failed against it immediately. Fixed and
re-measured against the corrected version.

## Mission triggers open to all four main characters (seventy-fourth standing rule)
See `CLAUDE.md`'s own seventy-fourth standing rule for the full
account. The per-location power hierarchy round scoped mission
triggers to criminal only, since `generateMission`'s
`controllingFactionId` requires a real faction. Political, religious,
and business missions now route through `issuing_organization_id`/
`issued_by_entity_id` instead — the same real fields
`leadership.js#directMission` already uses for a non-faction
organization behind a job. `maybeTriggerMission` checks all four
categories in a fixed priority order (criminal, political, religious,
business) with one combined roll — the trigger rate is unchanged,
only who a job can come from.

## Two hot functions, actually fixed (seventy-fifth standing rule)
See `CLAUDE.md`'s own seventy-fifth standing rule for the full
account. `technicalSkillIn` and `ownedPropertyValue`, both flagged
during the `worldgen.test.js` hang-fix profile, are fixed now rather
than left declared. `technicalSkillIn` caches per (city, tick) since
`advanceInfrastructure` recomputed the same city's mean technical
skill once per infrastructure row. `getCurrentOwner` reads a real
per-worldState ownership index instead of rescanning every record on
every call. Both caches are tested for invalidation, not just values,
and mutation-verified. Full suite genuinely faster end to end as a
result, not just by test count.

## Every hero landmark gets a real operator (seventy-sixth standing rule)
See `CLAUDE.md`'s own seventy-sixth standing rule for the full
account. Closes the broader gap the prison-staff round named and left
open — museums, libraries, mosques, synagogues, skyscrapers, and the
rest. Government-type landmarks get the same real operator prisons
already use; religious landmarks (church/mosque/synagogue/temple)
reuse the community's own real religious order and now carry a real
title — priest, imam, rabbi, or "religious leader" — while the
underlying occupation stays `preacher`; everything else with a real
staff slot gets a freshly founded business. A real bug was caught
before landing: a community with more than one religious landmark let
the second silently overwrite the first's title on the shared order —
fixed with a claim guard, mutation-verified. A real pre-existing
interaction was found, not caused: a commercial landmark can already
be claimed by the city's own school/hospital/library institutions or
a faction, which this round's pass correctly leaves alone.

## Real founding leaders for gangs, governments, and businesses (seventy-seventh standing rule)
See `CLAUDE.md`'s own seventy-seventh standing rule for the full
account. Closes the forty-eighth standing rule's own measured gap —
only the religious order ever got a real founding leader at
generation; gangs, governments, and businesses waited on a real
election or takeover that never runs automatically. `config
.foundingLeaders` (opt-in, default false) generalizes the religious
order's own real `influenceRatingOf` selection to all three, scoped
from real, already-existing links only — a gang's real territory, a
business's real operated property, a government's real scope row —
never invented. An organization with no real scope gets no founding
leader this round, an honest gap. Off, every existing world is
byte-for-byte unaffected.

## Bluffing and its exposure
See `CLAUDE.md`'s own hundred-and-twenty-first standing rule for the full design.
`server/bluff.js` models the gap between what `weapons
.isFunctioningFirearm` actually verifies and what somebody else
believes. `POST /api/players/:id/action` gains three verbs:
`intimidate` requires a real equipped firearm, loaded or not, and runs
the bluffer's real `Deception`/`Charisma`/`Persuasion` traits through
`perception.receivedConfidence` — the same already-calibrated belief
model `tick.js`'s scarcity broadcasts and `politics.js`'s election
results already use — to raise a target's real, shared
`relationships.fear`, never a second, invented persuasion modifier.
`assess-threat` is read-only and reports only that real standing fear
value — it never reveals the real armed ground truth, or the whole
mechanic collapses. `call-bluff` is the one place that is checked, and
it is deterministic and real both ways: an actually-armed target's
bluff was never a bluff, and calling it escalates through the real
`crime.recordEscalation`; an empty gun's bluff is exposed, resetting
the challenger's fear and costing the bluffer real standing through
`influence.lowerInfluence`. No new random draw is introduced anywhere
in this file.

## Chaos ripple effects
See `CLAUDE.md`'s own fifty-third standing rule for the full design and
the real measured numbers. Out-migration from a violent area was
already real before this round — `motivation.js#safety` already read
`crime.dangerByCommunity` to push people out via an unmet safety need,
and `migration.js#desirability` already steered them away from
dangerous destinations. The genuinely missing half was property:
`property.dangerDecayMultiplier` (bounded `[1, 1.15]`, one-sided —
danger has no protective direction for a building) compounds onto the
existing flat decay term in `advancePropertyLifecycle`, read from
`crime.dangerByCommunity` computed once per tick in `tick.js`'s
Environment phase and passed in as a new optional argument. A world
that never passes it — every pre-existing call site, including five
test files — decays exactly as it always has. `heat.worstHeat` (a
person's own worst standing heat with any one real faction, never a
sum) is a second, genuinely separate signal wired into the same
`safety` need, because it is scoped to the PERSON a faction actually
acted on rather than their neighbourhood, and is 0 for almost everyone.

## Local-area events
See `CLAUDE.md`'s own fifty-fourth standing rule for the full design.
`server/events.js` gives the tick-level `events` log a real geographic
anchor it never had — the schema's own `events` table has no location
column at all, so a player could only ever see what named them
directly via `affected_entity_ids`, never what happened two blocks
over. `locationOfEvent` derives `community_id`/`city_id` (in-memory
only, same posture as `city.healthBaseline`) from the real entities an
event already names — `npcs.communityId`, or an organization's own
operated property — preferring a real `territoryBlockId` hint when
`global_effects` carries one, resolved once at the moment of storage so
a later move never rewrites where an event actually happened. Both
dashboards gain a `nearbyEvents` field (same real `city` grain
`heatProfile` already reports on), and `GET /api/events` gains `near`,
`communityId`, `cityId` and `scope` filters additive to the existing
`sinceTick` — a call with none of them behaves exactly as before. An
event naming nobody with a resolvable community, or naming the viewer
directly from anywhere, is handled honestly rather than guessed.

## Prison institution system
See `CLAUDE.md`'s own fifty-fifth standing rule. The premise this
round was asked to fix — "`property.js` has no prison type" — was
checked directly and found stale: `landmarks.js`'s real `prison` Key
category, its real NRHP/Overture-imported location data, and its real
`officer` staffing at generation were all already wired and running.
The real gap was one system over: `justice.js#imprison`/`release`
wrote `where_location_id: null` on every conviction and release,
unconditionally, because nothing connected a sentence to an actual
place. `justice.prisonFor(worldState, cityId)` finds the real prison
standing in the same city `judge` already recorded on the case —
deterministic (lowest real id), never a seeded draw, because the city
is already decided and a real prison either stands there or does not.
A city with no real prison keeps exactly the behaviour it always had.
Prison capacity stays exactly as excluded as this file's own header
already declared it — not reopened, and a real reason checked and
written down for why it stays that way (HIFLD's real `prisons`
capacity would currently land in the same bucket as police capacity,
in incompatible units).

## The full political hierarchy (town/city/state/country)
See `CLAUDE.md`'s own fifty-sixth standing rule. "Region" in
`VACANCY_POSTGRESQL_SCHEMA.sql` already sits directly between
civilization and city — this engine's real state-equivalent tier, not
a new table — and `politics.js`'s election/legislature/revolution
cycle was already generic over `worldState.governments`, just never
handed more than the one civilization-wide government `worldgen.js`
founds. `regions.governor_npc_id` and `civilizations
.head_of_state_npc_id` are two new real leader fields (parallel to
`cities.mayor_npc_id`/`communities.leadership_npc_id`, vacated on
death the same way), and a government row's new `scope_type`/
`scope_id` (city\|region\|civilization) is what `scopeCitiesOf`/
`scopePopulationOf` read to keep a scoped election, its candidate
pool, its turnout, and its revolt-spread denominator confined to its
own real jurisdiction rather than the whole world. A real,
previously-uncaught bug came out of the same pass: `closeElection` had
written a field (`leader_npc_id`) that does not exist anywhere else in
the engine, so no election's winner had ever actually installed
anywhere — fixed to the real column (`leader_id`). Continental has no
real tier (this engine generates one civilization per world) and no
real per-continent political dataset researched this round, so it is
declined outright rather than faked. `config.scopedGovernments`
(opt-in, default `false`) founds the new per-city and per-region
governments; off, every existing generated world is unchanged.

## Prison depth: gangs, breaks, real demographics, family
See `CLAUDE.md`'s own fifty-seventh standing rule for the full
reasoning. A real prison's gang politics, takeover and breaks are four
consequences of ONE reused mechanism rather than four new ones:
`orgArchetypes.js`'s new `'prison gang'` archetype scopes a real
`organizations` row to the prison's own COMMUNITY (the finest geography
`territory_blocks` has — no "wing"/"cell block" concept exists
anywhere in this schema, so none was invented), and "taking over a
prison" is that community's `authority.js` regime crossing into
`lawless`, the identical mechanic every other neighbourhood already
has. `justice.runPrisonBreaks` fires exactly once on that crossing and
releases everyone currently serving there, unserved, through the same
real `release` path a completed sentence already uses.

Real BJS/OJJDP incarceration demographics by facility type (state/
federal prison, local jail, juvenile residential placement) are in
`server/prisonPacks.js` — a cited reference table, never a per-NPC
draw, with the identical §9 firewall `racePacks.js`/`religionPacks.js`
already carry: race must never decide which gang an inmate joins, feed
a prison conflict mechanic, or decide anything else. A believable
facility-type COUNT distribution (how many of each real kind exist, to
split a generated prison into county-jail/women's-facility/camp
sub-types) was checked for and not found at a confidence this round
would stand behind, so `property.facilityType` carries one honest
default. A known minor is never routed into the one adult-typed
facility a city has (`mortality.ageInYears`, `prisonFor` returns
`null` the same way a city with no prison already does) — the one
individual-routing axis this engine's real substrate supports, since
`npc.sex` does not exist anywhere in this engine and was not invented
to force a second axis. Corrections officers needed no new occupation:
`officer` has staffed every generated prison since before this round.
`justice.release` now calls the real `characterCreation
.describeFamilyTree` (filtered to the living) so somebody released, or
broken out, heads to real family on record where this engine has one.

## Phase 4: Digital Planet (ecosystem link-outs)
See `CLAUDE.md`'s own fifty-eighth standing rule for the full
reasoning. Closes the API map's own Phase 4 — five named link
generators, none built until now, because the map's own words say
"VACANCY should never implement the actual streaming/commerce/fashion
logic itself." `server/ecosystemLinks.js` gates all four real
generators on `media.js`'s own `social_media` channel (`computing` era
+ a real, non-failed `internet` row in the requester's city) — the
same "is the internet back" question `media.js` already answers, read
once rather than re-derived. Each destination was checked against the
sibling's own real route table first: Vavlt Stvdios' real channels,
Vvltvre's real Music/Flix releases/titles, DREAMS' real screens,
VENVS' real sellers.

The map's fifth line, "Vozzana da Gucci," turned out to be a stale
name for SVMIKO DEGVCHI — a real 17-brand fashion house living INSIDE
VENVS as ordinary marketplace sellers, not a separate app, so there is
no fifth route: `venvs-link` already covers it, since a brand
storefront is a real VENVS seller with a runtime id and no separate
product-id namespace to address. Four real link generators this
round, not five.

## Fraud: a false property sale closes crime.js's declared "fraud" gap
See `CLAUDE.md`'s own eightieth standing rule for the full reasoning.
By direct instruction, among a wider request for "corruption at all
levels... scamming and scheming all over": `server/fraud.js` closes
`crime.js`'s own declared, ungenerated `fraud` category with the one
real transaction `properties`/`ownership_records` already support
without inventing a contract or claim to forge -- a perpetrator (gated
on the real, already-read `criminal.Deception` trait) offers a real
property they do not hold title to, a real victim pays a real deposit,
and no title changes hands. Measured on a 400-tick, 2-city world: 37
real fraud incidents against 12 real theft/property incidents.

The same round also closed a second, separate real gap found while
building it: `occupations.js`'s `guard`/`warden`/`nurse` ("COs,
nurses, warden") had been defined with `government` as their employer
since an earlier round and never once hired, the identical "defined,
never called" shape `config.securityForces` already closed for
`officer`. `config.prisonStaffing` (opt-in, default false) hires a
real warden and a real guard for every real prison, drawn from that
prison's own real city residents -- the prerequisite a real
dirty-CO/prison-gang mechanic needs before it can do anything.

## Dirty COs break out their own gang
See `CLAUDE.md`'s own eighty-first standing rule for the full
reasoning. By direct instruction: `server/justice.js#
runCorruptGuardBreaks` closes the real actor-driven cause sitting
beside the pre-existing, area-wide `runPrisonBreaks` -- a corrupt
guard or warden (`leadership.'Corruption Risk' >= 50`, the real
threshold `roguePolice.js` already measures) already in league with
a real prison gang can break that gang's own members out the moment
the prison's community merely goes `contested` (never requiring full
`lawless`, which is what makes this a different, earlier-firing cause
than the area-wide one), and releases only that gang's own members,
never the whole population. Idempotent per prison; mutation-verified
on both new gates; 4 new tests, full `test/justice.test.js` 47/47.

## Delegation: assigning a real task, not a mission
See `CLAUDE.md`'s own eighty-third standing rule for the full
reasoning. By direct instruction: `leadership.js#assignRole` lets
either real seat of authority this engine has -- `organizations.
leader_id` or `families.head_npc_id` ("tribe, organization,
delegation") -- hand one of their own real people a named task,
gated on the identical loyalty-based compliance draw `directMission`
already uses. An organization task writes the real, already-open-text
`role_in_org` (refused outright for a gang/faction, whose role is
computed every tick); a family task writes `family_memberships.role`,
checked against five real, previously-unused values the schema's own
comment already named -- `protector` ("on security"), `caregiver`
("take care of the kids"), plus `guardian`/`mentor`/`black_sheep`.
Reachable in both citizen and leader mode, since a family head needs
no Leader-mode promotion. Both new refusal gates mutation-verified.

## Dominance: pre-existing local power converts into real territory at chaos
See `CLAUDE.md`'s own eighty-fourth standing rule for the full
reasoning. By direct instruction: a gang, business, or religious order
that already dominates a community's residents (`membership.
organizationPresence`'s own real member count, government excluded)
converts that real presence into a real territorial claim
(`server/dominance.js#claimDominantGround`) the moment the area's writ
leaves `governed` (`contested` qualifies, not only full `lawless`) --
`organization.isFaction` flips true and a real `territory_blocks` row
is claimed and resolved, reusing `roguePolice.js`'s own "try to use
that force" step rather than a second one. Staying in power or losing
it afterward needed no new code -- `tick.js` already resolves every
real block's hold from the holder's own live traits, every tick.
Families (tribes) hold ground through `control.js`'s own takeover key
instead, named rather than folded in. Both new gates mutation-verified.

## Espionage: sending a real spy, and the record a real success leaves
See `CLAUDE.md`'s own eighty-fifth standing rule for the full
reasoning. By direct instruction: an organization leader or family
head can send one of their own real people (`server/espionage.js
#sendSpy`) to listen, infiltrate, or watch a real community -- a real
range (close/mid/far) and stance (low_profile/close_watch/
deep_infiltration), sponsored through the identical real authority and
loyalty-gated compliance draw `assignRole` already established. A
real, weighted aptitude (Stealth/Deception/Network Reach) decides how
much detail a report carries and how likely detection is; `deep_
infiltration` against a named organization adds that org's own real
public-ish facts. Detection raises real heat with the specific
organization that caught them. A successful, undetected return records
real service for the spy (`leadership.recordService`) -- the real,
measured answer to "NPCs become main characters... through their
actions and usage," kept separate from `mainCharacters.js`'s own,
different use of that term. All three new gates mutation-verified.

## Heists: a real crew robs a real organization's own real assets
See `CLAUDE.md`'s own eighty-sixth standing rule for the full
reasoning. By direct instruction: `server/heists.js#attemptHeist`
closes "bank robberies... crew composition" with no new landmark
category and no new crime category -- a crew robbing a real business's
own real `assets` is a bigger instance of the real, already-generated
`theft` category. Sponsored through the identical real authority and
per-person compliance draw `assignRole`/`espionage.js` already
established; `robberyAptitudeOf` is a real, weighted composite
(Stealth/Deception/Tactical Awareness); crew size helps up to a real
cap of 4; `targetDefenseOf` counts a target's own real, currently
employed guards/enforcers rather than the dormant, never-written
`organizations.security` column. Success (loot splits across the
crew) and detection (real heat with the specific target) are two
independent draws -- service is recorded only on a clean, undetected
success. Three new gates mutation-verified.

## Hidden caches: secret compartments, buried finds, and stash houses
See `CLAUDE.md`'s own eighty-seventh standing rule for the full
reasoning. By direct instruction: `server/hiddenCaches.js` gates
`discovery.js`'s own existing landmark pools (and, newly, ordinary
homes and apartments) behind a real key, a real `architect`'s own
knowledge, or real word-of-mouth knowledge already spread by
`media.js`'s own channel -- scattered across the world at generation
(`config.hiddenCaches`, opt-in), boosted for historic/religious
categories (`masonic-building`, `historic-site`, mosque, church,
synagogue, temple, cave-system). Opening one ("these are all
missions") generates a real artifact and a real mission rather than an
instant grab, one real time per cache. `designateStashHouse` declares
which real organization or family a property belongs to, validated
against its own real current owner -- inventory itself still lives on
a real custodian NPC, never a second property-level storage system.
Two new gates mutation-verified.

**Chained caches, Maniac Mansion-style: see CLAUDE.md's ninety-sixth
standing rule.** By direct instruction ("incorporate Maniac Mansion
type characteristics"), and the one entry in this file that is a
design decision rather than a real-data claim. Measured first: 0 of 3
landmark caches in a freshly generated world ever had a real owner,
since `worldgen.js` only ever records ownership for ordinary homes --
so a landmark's key sat permanently unassigned. Now, an owner-less
landmark cache chains from one real, unclaimed residential cache in
the SAME real community (never across communities, and never when
either side has no real community at all); `revealCache` hands the
chained key over the moment the source is actually found, through the
identical real access gates (key/architect/word of mouth) and
`inventory.give` call this file already used. One residential cache
chains at most one landmark cache. Three new gates mutation-verified.

## Drug trade: a real hierarchy, real production chains, the prison tie-in
See `CLAUDE.md`'s own eighty-eighth standing rule for the full
reasoning. By direct instruction, with real research done first (DEA
National Drug Threat Assessment 2024/2025; DOJ National Gang
Intelligence Center): `server/drugTrade.js` closes `crime.js`'s last
ungenerated §9 crime category. Street-level dealing reuses the real
§14 gang hierarchy (`membership.gangTierFor`); "connected to the
cartel" is earned (`grantCartelConnection`, gated on a real leader's
own `criminal.'Black Market Ties'`), never free, and never names a
real cartel or gang -- `cartelConnection` is a real geographic
category (`mexican`/`colombian`) only. Marijuana is grown domestically;
crack is converted domestically from cocaine; cocaine, heroin,
methamphetamine, fentanyl and synthetic cannabinoids all require a
real, earned cartel connection to import, matching DEA's own real
sourcing facts ("if it can't be done in the states, it needs to tie
in"). `runStreetDealing` is the real generator; `runPrisonSmuggling`
ties into the real prison-gang pipeline a corrupt guard already
exploits elsewhere in this engine. Opt-in (`config.drugTrafficking`),
one organization per city. Four new gates mutation-verified.

## Tribe wealth and the standing escort/party
See `CLAUDE.md`'s own eighty-ninth standing rule for the full
reasoning. By direct instruction, two systems from one message.
**`server/tribeWealth.js`** answers "at the beginning there is no
cash... your wealth accumulates in your organization, your tribe,
your gang... property and inventory... the people you have" without
touching `economy.getNetWorth` at all -- there is no monetary-era
concept anywhere in this engine to gate, and retroactively suppressing
cash would reach into the poverty line and both of `crime.js`'s
deprivation checks. `tribeWealthOf` sums real property and inventory
value across a real organization's or family's own members and names
a real `notablePeople` roster -- leadership, the real `physician`/
`lawyer`/`teacher`/`nurse` occupations, a family's own oldest real
generation (elders, never a fixed age cutoff), and real assigned
family roles (`protector`/`caregiver`/`guardian`/`mentor`) -- never a
single invented composite score. **`server/party.js`** generalizes the
one-shot crew mechanic `heists.js`/`espionage.js` already use into a
STANDING escort: `assembleParty` gathers real org/family members via
the identical real sponsor/compliance draw, and the roster persists
until released. A person can only ever escort one leader at a time.
"Play different roles as you go" needed no second role system --
`assignPartyRole` checks the target is a real current escort, then
hands the decision entirely to the existing `leadership.assignRole`.
Two gates mutation-verified.

## AI tactical squad-split advisor, and real trade data "into America"
See `CLAUDE.md`'s own ninetieth standing rule for the full reasoning.
By direct instruction, two more systems from one message.
**`server/tacticalAdvisor.js`** answers "send two to the back door,
three to a window... options provided to you by AI, depending on what
your team's statistics look like" with the same real, weighted-trait
composite `influenceRatingOf`/`espionageAptitudeOf`/`heists.js
#robberyAptitudeOf` already use, applied over three real, bounded
approach types (`stealth_entry`/`forced_entry`/`social_entry`) rather
than one score -- "back door"/"window" are the player's own narrative
labels, never a new invented building schema. `recommendSplit` places
each real party member where they measure best; `applyRecommendedSplit`
reuses the real `party.assignPartyRole`/`leadership.assignRole` chain
rather than a second compliance system, which correctly preserves the
pre-existing rule that a gang's trait-computed `role_in_org` can never
be overwritten. **`countryPacks.js`** gained real "into America"
bilateral trade data (US Census Bureau Foreign Trade, 2024) --
Mexico's real #1-trading-partner figures, Canada's real mineral-fuels
figure (plus a brand-new Canada entry), China's real smartphone
figure -- kept separate from each country's own global export
profile, plus a real illegal-imports fact beyond narcotics: CBP's own
FY2024 counterfeit-goods seizure statistics (China + Hong Kong ~90%
of all seizures by quantity). Two gates mutation-verified.

## AI crafting advisor: turning excess inventory into something else
See `CLAUDE.md`'s own ninety-first standing rule for the full
reasoning. By direct instruction: "somebody has excess of cereal...
might choose to make granola bars... those who have oranges will
start to sell orange juice... the AI looks at your inventory, your
group members, and what it has, and will make an NPC make a
suggestion... by the accumulation of what you have."
**`server/craftingAdvisor.js`** is the fifth real "AI" advisor this
engine builds -- the identical real, weighted-trait-gate shape
`influenceRatingOf`/`espionageAptitudeOf`/`heists.js`/
`tacticalAdvisor.js` already use, pointed at `salvage.canMake` instead
of combat. It reports two honest, distinct facts rather than one:
`readyNow` (a real member who personally qualifies and already
personally holds enough) and `possibleIfPooled` (the group's own real
holdings, summed, would be enough, but nobody has moved the materials
together yet -- `salvage.make` only ever consumes from one holder, by
design). `granola_bar`/`orange_juice` are two new, real
`salvage.RECIPES` -- the request's own named examples -- built the
identical "cook, Tier 1" shape `bread` already has; "aluminum and
glass into different items" needed no new recipe at all, since
`scrap_metal`/`glass` were already real `salvage.js` materials. One
gate mutation-verified.

## Carmen Sandiego-style fugitive pursuit
See `CLAUDE.md`'s own ninety-second standing rule for the full
reasoning. By direct instruction: "it doesn't have to be for the
world... another town... another city... another state... it can be
for another country." **`server/fugitives.js`** reads a real,
pre-existing gap in `justice.js`'s own pipeline rather than inventing
a new "wanted" field: a cleared crime incident whose real
`groupSanctions` row went genuinely unanswered IS a real fugitive,
identified and free. Clues are real, named `landmarks.js` landmarks
in their own current real community (honestly null where none
exists), plus optional `countryPacks.js` flavour that never claims
they left the simulated world. A wrong guess reuses the real
`migration.relocate` mechanic to flee to a different real community
with a real vacant home; a correct guess reuses `justice.judge`/
`justice.imprison` entirely -- the identical real chain
`runJustice` itself uses for a governed area's own cleared incident.
"Town"/"city" are real, actually-simulated scales; "state"/"country"
are honest narrative labels over the same real mechanism, since this
engine generates exactly one real region per world. Two gates
mutation-verified. By direct follow-up instruction ("it doesn't
necessarily have to be a fugitive too... locate a family member"),
`missingRelationsOf`/`guessMissingRelationLocation` apply the
identical real landmark-clue mechanism to any real relationship,
deliberately without the fugitive-specific evasive flight on a wrong
guess -- an ordinary relation has no reason to run from a search they
don't know is happening.

## Biker gangs and motorcycle clubs, criminal and legitimate
See `CLAUDE.md`'s own standing rule for this round for the full
reasoning. By direct instruction: "biker gangs and biker
organizations... criminal and legitimate... statistics on areas with
the most motorcycles." Two new, generic `orgArchetypes.js` entries
reuse the real DOJ/ATF-documented structure (a "mother chapter,"
real officer roles, real criminal scope) without ever naming a real
club: **`'outlaw motorcycle gang'`** (`type: 'gang'`, the same real
§14 gang hierarchy every gang archetype already gets, banded low on
membership per NGIC's own real ~2.5%-of-all-gang-members figure) and
**`'motorcycle club'`** (`type: 'club'`, the real AMA-chartered/
veteran-riding-club shape, e.g. Patriot Guard Riders -- generalized
from, never generated as itself). No current real state-by-state OMG
density map exists, checked rather than assumed, so geography closes
with what IS real instead: `countryPacks.js`'s new `motorcycleOwnership`
field -- MIC's 2024 national topline plus a real but dated
per-capita state ranking (Montana and South Dakota rank above New
Hampshire/Iowa, correcting the common assumption). Opt-in
(`config.motorcycleOrganizations`), one of each per city.

## Baptist/nondenominational Protestant split, and why NOI/Moorish Science Temple/megachurch are declined
See `CLAUDE.md`'s ninety-fifth standing rule for the full reasoning. By
direct instruction: "add in the Moorish Science Temple of America...
the Nation of Islam... Add in any other religions I missed in Baptist
churches, mega churches." `server/protestantDenominationPacks.js`
draws a real `npc.protestantDenomination` (`'baptist'`,
`'nondenominational'`, `'other-protestant'`) from Pew's 2023-24
Religious Landscape Study, the same shape `islamicSectPacks.js`/
`jewishObservancePacks.js` already take, only for an NPC whose
`religion` already resolved to `'protestant'`. The Nation of Islam and
the Moorish Science Temple of America are checked and declined for a
data-quality reason, not a political one: no real survey (Pew's own
2021 "Faith Among Black Americans," the 2023-24 RLS) differentiates
Muslim traditions this finely, and the Moorish Science Temple of
America has no U.S. Religion Census or ARDA entry of any kind.
"Megachurch" is also declined -- real data, but from the Hartford
Institute's congregation-SIZE dataset, not the denominational-FAMILY
dataset this file actually draws from, and conflating the two would
misstate both.

## Homelessness statistics: veterans, addiction, mental health, and the honest limits around all three
See `CLAUDE.md`'s ninety-fourth and ninety-fifth standing rules for the
full reasoning. By direct instruction: "add in veterans and addictions
when you do unhoused statistics all over the country and the world,"
then "incorporate addiction, mental health, disease... do the same
thing all over the world."
`populationPacks.veteranHomelessnessRateFor` compounds HUD's real,
cited national veteran-share-of-homeless figure (32,882/771,480,
2024 PIT) onto whatever real local `homelessnessRate` a tract already
carries -- VA program-throughput data is a real, different fact,
checked and deliberately not merged in. `nationalDisablingConditionRateOf`
is a flat, national-only HUD figure (152,585/771,480) explicitly
labeled "disabling condition" (SUD plus mental illness plus
developmental plus chronic physical) rather than addiction-specific,
since no real sub-national addiction-only rate exists at any grain
HUD, SAMHSA or NSDUH publishes -- checked rather than fabricated.

`nationalSeriousMentalIllnessRateOf`/`nationalSubstanceUseDisorderRateOf`
break that bundle apart with SAMHSA's own real national figures
(~21% SMI, ~16% SUD, 2022-2023) -- HUD's CoC-level reports do separate
the two, but only as per-CoC PDFs, not one bulk file, so this stays
national-only like the bundle beside it. The widely-repeated
"35-40% have a substance use disorder" claim was checked again here
and still has no traceable HUD/SAMHSA source -- not used. Chronic
physical illness has no real isolated rate at any grain and is
declared rather than built. All three real community-level fields
(`chronicHomelessnessDisablingConditionRate`,
`homelessnessSeriousMentalIllnessRate`,
`homelessnessSubstanceUseDisorderRate`) are gated on the same real
local rate `veteranHomelessnessRate` already requires -- null for a
community with no real population pack.

International comparison was checked twice now: OECD's own
documentation says homelessness definitions are not comparable across
its member countries, and UN-Habitat's current ~318 million global
estimate is a single aggregate with no per-country breakdown and no
harmonized definition yet published -- so none was wired in as if it
were either time.

## Rogue ex-state security forces
See `CLAUDE.md`'s own seventy-ninth standing rule for the full
reasoning. By direct instruction: once a real local government stops
reaching an area at all (`authority.writOf` reading `lawless`), its
own real, already-corrupt officers (`leadership.'Corruption Risk'`,
generated on every NPC and read by nothing until now) organize into a
real `'rogue security force'` (`server/roguePolice.js`,
`orgArchetypes.js`), keep real weapons (an ordinary pistol for every
defector, an upgraded rifle for the leader only where a real regional
military-capability gate is open), and immediately try to use that
force — a real territorial claim, resolved the same tick by the
ordinary territory-control mechanism every other faction's hold
already goes through. Gated end to end on a new opt-in
`config.securityForces` (default false): no world that never turns it
on has a real officer corps for any of this to act on.

## V4 and VASH ecosystem link-outs close standing rule 5
See `CLAUDE.md`'s own seventy-eighth standing rule for the full
reasoning. Standing rule 5 has always named six apps to link to —
Vavlt Stvdios, Vvltvre, DREAMS, VENVS, V4, VASH — but the Phase 4
round above only ever built four. `v4TwinLink` and `vashTapLink` close
the other two, same `ecosystemLinks.js` gate, same "resource locator,
not a confirmed deep link" posture: V4's real named-agent twin profile
(`GET /api/twins/:agentId`) and VASH's real, public Tap resolution
(`GET /api/taps/:tapCode/resolve` — never the payment route, which
stays a sibling app's own concern).

## Main characters — a real local power hierarchy, and real missions from it
See `CLAUDE.md`'s own fifty-ninth standing rule for the full reasoning.
"There'll be a kingpin... the strongest gangs, the strongest political
party, the strongest religious party... a power hierarchy in every
town" — by direct instruction. `server/mainCharacters.js` is the real,
computed (never stored, standing rule 3) read: criminal via
`authority.holderOf`, political via the real government whose scope
actually covers this community (city, else region, else civilization),
religious via a genuinely new `'religious order'` archetype
(`orgArchetypes.js`), business via the highest-influence business
actually operating a property here. `GET /api/communities/:id/
main-characters` exposes it. All four can be honestly `null` — most
sharply for criminal, since no faction gets a real `leader_id` from
generation alone; only a real `attempt-takeover` (or an election, for
political) ever installs one, a pre-existing gap this round documents
rather than retroactively fixes for anything but its own new religious
archetype.

The second half — "explore skyscraper, explore library... every time
we learn how to fish, we read a book... finding [main characters] will
help us build missions" — is `server/missionTriggers.js`: a real,
measured-rate chance (0.1 per visit; see that file's own header for
the measured calls-to-first-mission table) that `search-location` (any
landmark, `skyscraper`/`library` included, with no new wiring needed)
or a now-location-aware `practise-habit` (a new optional
`locationPropertyId`, mirroring `adopt-routine`'s existing one — no
habit-name vocabulary exists to gate "fishing"/"reading" on) generates
a real mission from the real criminal main character controlling that
ground, via `generateMission({ locationId, controllingFactionId })`.
A location already carrying an open job from its own main character
never gets a second one stacked on top. Dedicated fishing-spot
landmarks and gating by habit name are named as deliberately
out of scope, not silently missing.

## Oregon Trail-style group travel
See `CLAUDE.md`'s own ninety-seventh standing rule for the full
reasoning. By direct instruction: Oregon Trail-style group travel,
"resource consumption over distance/time." `server/travel.js` is a
real haversine distance (`geo.distanceMetres`/`positionOf`) between
two real generated cities, covered at the National Park Service/
Oregon-California Trails Association's own documented historical
wagon-train pace (~24 km/day), by the leader plus their real,
already-assembled `party.partyOf` roster -- never a second group
mechanic. Each real travelling day consumes one real `food`-category
and one real `water`-category item from whatever a member actually
carries; running short does not kill outright, it adds one real,
independent deprivation draw alongside a traveler's own ordinary
home-city mortality risk, through the one real `mortality.recordDeath`
choke point. Arrival relocates every real survivor through
`migration.relocate` into a real community of the destination city --
arriving with no real property yet is an honest landing in this
engine's own already-real homelessness substrate, not a second
invented status. `roundTrip: true` turns around at the destination and
brings the group home with no second migration event, closing
`migration.js`'s own declared "nothing returns somebody to where they
came from" gap for the first time. Runs as a fourth cross-cutting tick
layer right after mortality. `POST /api/players/:id/action` verb
`begin-journey`; `GET /api/entities/:id/journey` is the real, live
read. Carry weight, vehicles and terrain are explicitly out of scope,
left for their own still-unbuilt rounds. Three new gates
mutation-verified.

## Off-grid wilderness camps: woods, caves, lakes
See `CLAUDE.md`'s own ninety-eighth standing rule for the full
reasoning. By direct instruction: off-grid wilderness camps after the
chaos hits. `server/camps.js` reuses the identical "group" concept
`travel.js` just established (the founder plus their real, already-
assembled `party.partyOf` roster) rather than inventing a second one.
`cave` is gated on a real, already-generated `cave-system`/
`natural-formation` landmark actually existing in the named community
-- refused outright when none does. `woods` closes a second real
"generator nothing calls" gap in the same round: `city.landCoverClass`
(a real EarthEnv Consensus Land-Cover class) had been written at
generation and read by nothing in `server/*.js` until now --
`camps.js` checks it against `landCoverPacks.FOREST_CLASSES`,
narrowing a real signal rather than requiring one, so a city with no
land-cover pack is never refused. `lake` is honestly left ungated,
checked rather than assumed: the twelve published Consensus Land-Cover
classes have no open-water class at all, so there is no real signal
here to gate it on. Deliberately adds no resource-consumption pass
(that answers a different request, already closed by `travel.js`) and
makes no change to `motivation.js`'s housing need. `POST
/api/players/:id/action` verbs `establish-camp`/`join-camp`/
`leave-camp`/`break-camp`; `GET /api/entities/:id/camp` is the real,
live read. Three new gates mutation-verified.

## Nomadic groups, families and organizations
See `CLAUDE.md`'s own ninety-ninth standing rule for the full
reasoning. By direct instruction: "a lot of groups and families and
organizations will become nomadic after the chaos hits."
`server/nomadic.js` is a real, computed, never-stored read over the
two mechanics this round already built (`travel.js`/`camps.js`), not a
third one: a family or organization is nomadic right now when its own
real head/leader is on a real journey or at a real camp, checked
against that one real person rather than every member individually.
`GET /api/entities/:id/nomadic-status`, `GET /api/families/:id/
nomadic-status`, `GET /api/organizations/:id/nomadic-status`.

## Party-integrated search-and-locate
See `CLAUDE.md`'s own hundredth standing rule for the full reasoning.
By direct instruction: "integrate party/escort with search-and-locate
mechanics." `fugitives.js`'s two real search-and-locate functions
(the Carmen Sandiego-style fugitive chase, and an ordinary lost
relation) each gained a party-aware sibling --
`guessLocationWithParty`/`guessMissingRelationLocationWithParty` --
letting a searcher cover more than one real candidate community in
one attempt, one real person per place (themselves plus their real
`party.partyOf` roster), capped at exactly how many real people are
actually there to send. Deliberately ONE real correctness check and
at most one real flight draw per attempt, never one per named
community -- both the solo and party-aware guesses now share a single
real `resolveGuess` choke point, so a party can never farm extra
flight attempts inside what is supposed to be one simultaneous
search. `POST /api/players/:id/action` verbs `guess-fugitive-
location-with-party`/`guess-missing-relation-location-with-party`,
no new routes. Five new gates mutation-verified.

## Vehicles: cars, motorcycles, scooters, fuel, theft and restoration
See `CLAUDE.md`'s own hundred-and-first standing rule for the full
reasoning. By direct instruction, closing the rest of "the Oregon
Trail travel and off-grid camps... and the rest": a real vehicle
system built almost entirely out of substrate this engine already had
sitting unused. `car`/`motorcycle`/`scooter` are three new real
`salvage.js` PRODUCTS/RECIPES (mechanic, Tier 3, Technology) --
crafting one from nothing is already `salvage.make`, no second
crafting path. Closes a real teardown gap for free:
`salvage.CATEGORY_TEARDOWNS.transport` had existed since that table
was written, with no real `transport`-category item ever registered
to exercise it.

`server/vehicles.js` adds three genuinely new things over that real
substrate: real pace (400/350/150 km/day for car/motorcycle/scooter,
flagged interpretive, scaled by the vehicle's own already-tracked
inventory `condition`), real fuel (the real `fuel` resource-type name
`items.RESOURCE_TYPES` had carried since that list was written and
nothing had ever generated or consumed -- registered as its own real
item under that same name), real theft (`heists.robberyAptitudeOf` is
the identical real composite that file already built for exactly this
shape of crime; success transfers the item and writes a real
`crime.recordCrime` incident, category `theft`), and real restoration
(repairing an already-held vehicle's condition from real salvaged
materials, at half the matching recipe's cost, through the identical
Tier/skill gate building one from scratch needs -- refuses outright,
never half-applies, when the materials cannot be afforded).

**A real bug found and fixed before shipping, not after**: the first
version of `stealVehicle` picked whichever holder of the named type
happened to be first in `worldState.inventory`, not the actually-named
victim -- harmless with one real vehicle in the world, silently wrong
the moment a second person held the same type. Caught by testing two
real simultaneous holders, not assumed safe from one; fixed with an
explicit, required `victimEntityId` argument and a self-theft guard.

`travel.js`'s own journeys are the real fuel consumer: an optional
`vehicleType` on `beginJourney` replaces the walking pace with the
held vehicle's real km/day rate (read once, at the journey's start,
never re-read mid-journey -- a real, named scope boundary), and each
real travelling day draws one real fuel item from the leader's own
inventory and applies real wear to the held vehicle. Out of fuel
stalls the day (the vehicle does not move, `daysElapsed` does not
advance) rather than harming anybody -- running out of gas is a pace
problem, not the deprivation `travel.js` already models for food and
water, which keep drawing normally on a stalled day.

**Declared, not built**: no carry-capacity limit exists anywhere in
this engine (there is no weight cap on a holder's own inventory to
raise), so "a vehicle increases carry capacity" is stated as a real
gap rather than a number with nothing real to multiply.

`POST /api/players/:id/action` verbs `steal-vehicle`/`restore-vehicle`,
no new routes -- the same "write-only player verb, no GET needed"
posture `establish-camp`/`begin-journey` already have. All real gates
mutation-verified, including the theft-targeting bug's own regression
test and the travel.js fuel-stall/wear-application integration points.

## Real occupations and landmarks: casino, dock, ranger, fire/EMS, and real multi-role institution staffing
See `CLAUDE.md`'s own hundred-and-second standing rule for the full
reasoning. By direct instruction ("add it... casinos... dock
workers... park rangers... fire departments, EMS workers... all their
employees"), Round 1 of a larger backlog: eight new real occupations
(`ranger`, `firefighter`, `paramedic`, `dockworker`, and four real
licensed casino roles -- `dealer`, `pitboss`, `cashier`, `bookmaker`,
every one a real, cited BLS/O*NET code), five new real hero-tier
landmark categories (`casino`, `fire-station`, `ems-station`,
`ranger-station`, `port-terminal` -- the same "any other genuinely
distinctive feature not covered above" extension `school` already
used), and a real, long-missing gap closed along the way: `school`
itself had never been given a real staffing crew.

**Casino is a real, explicit override of this project's own standing
gambling/casino compliance gate** -- recorded on the record, the same
posture Leader mode's own reopening already holds.

**`config.institutionStaffing`** (opt-in, default `false`) is the
general form `prisonStaffing`'s own header had already named and left
undone: every real hero-tier landmark with a real crew
(`landmarks.crewFor`) -- hospital, university, library, school, and
the five new categories -- gets its FULL real crew hired, reusing the
exact `control.maintenanceFor` composition its own takeover
requirement already computes, never a second, different headcount.
`prison` is explicitly excluded; it keeps `prisonStaffing`'s own
unconditional warden-and-guard staffing rather than also getting the
generic crew. All real gates mutation-verified.

## Real landmark density: more than one of each, and two new categories
See `CLAUDE.md`'s own hundred-and-third standing rule for the full
reasoning. A direct question found a real structural limit: every
hero-tier landmark is drawn WITHOUT REPLACEMENT per city, so no city,
however large, could ever have a second hospital or a second school.
`mall` and `park` also did not exist as categories at all.

Both are closed now. `mall`/`park` join the Key the same way `school`
did (THE_KEY_BUILDING_TYPES.md's own "any other genuinely distinctive
feature not covered above"). `config.realLandmarkDensity` (opt-in,
default `false`) generates the real EXPECTED count of eight
repeatable categories -- `school`, `hospital`, `library`,
`art-museum`, `university`, `church`, `park`, `mall` -- against each
city's own real population, using real, cited national rates (NCES,
AHA, IMLS, NRPA, Hartford Institute -- see `landmarks.
REPEATABLE_DENSITY_PER_1K`'s own header for every citation) rather
than an invented number. The expected count is drawn with a real
probabilistic rounding, never floored to a guaranteed minimum and
never capped at one -- a university's real rate means most small
towns should genuinely get zero; a church's real rate means a modest
town should genuinely get several. Categories with no clean real
density figure found (skyscrapers, government buildings/city halls,
mosque/synagogue/temple, and this session's own casino/fire-station/
ems-station/ranger-station/port-terminal) are named rather than
guessed, and stay at the original one-per-city cap. All real gates
mutation-verified, including a near-miss where the first test used too
small a population to actually exercise the real rate.

## Trucking, warehousing, manufacturing, and large retail -- the
## "trucking market... Family Dollars, Dollar Generals... Walmart's,
## Targets, Sam's, Costco's... Ralston, Purina... Procter & Gamble,
## chemical plants" round, St. Louis as the real worked example
Three new occupations (`server/occupations.js`): `trucker` (BLS SOC
53-3032/53-3033, Heavy/Tractor-Trailer and Light Truck Drivers),
`dispatcher` (SOC 43-5032/43-5011, Dispatchers and Cargo/Freight
Agents), `assembler` (SOC 51-2092, Team Assemblers). Two new hero
landmark categories (`server/landmarks.js`): `distribution-center`
(the real, generic substrate for "UPS/FedEx/Amazon/Walmart-style"
warehouse mega-employers named directly) and `industrial-plant` (auto/
food-beverage/chemical manufacturing mega-employers), each with real
per-capita density -- `distribution-center` from Census CBP NAICS
493110 (General Warehousing and Storage, 2023, ~17,868 establishments,
a flagged real range), `industrial-plant` from Census CBP's 500+-
employee manufacturing establishments nationally (2023, 3,384
establishments, employing 3.80 million people) -- and real crews
(`distribution`: dockworker/trucker/dispatcher/logistician/manager;
`plant`: assembler/mechanic/engineer/manager).

Three new retail categories (`landmarks.RETAIL_TYPES`): `discount-
store` (the real dollar-store format, generic name over the brand,
~27,900 combined Dollar General + Family Dollar US locations, rate
0.0832/1000), `restaurant` (~749,000 US locations per the National
Restaurant Association's own 2024-data figure, rate 2.238/1000 --
its 2025 Pocket Guide's own "1M+" headline figure is a different,
unreconciled measure and is named rather than silently preferred), and
`big-box-store` (the Walmart/Target/Sam's Club/Costco cluster named
together as one phrase, generic category over any one brand, ~7,822
combined US locations, rate 0.0233/1000).

`data/st-louis.landmarks.json` grows from 25 to 34 locations and from
7 to 17 areas, with nine real greater-St.-Louis warehouse/trucking/
industrial districts named directly added to `areas` (crossing into
Illinois the same way Cahokia Mounds/Confluence Point already do:
Earth City, Hazelwood, Edwardsville, Granite City, Pontoon Beach,
Sauget, South Broadway, the St. Charles/I-370 corridor, Hall Street/
North Broadway, plus Maryland Heights for World Wide Technology's real
HQ). Nine real, individually-checked named landmarks fill them rather
than a generic density count, since a pack-driven city is named real
places, not counted ones: Gateway Commerce Center (Edwardsville, IL --
TriStar's 2,300-acre bulk-distribution park), Earth City Business Park,
Hazelwood Logistics Center, Sauget Business Park, Nestlé Purina
PetCare's real North American HQ at Checkerboard Square, the real
Procter & Gamble home-products plant at 169 E. Grand Ave. (Cascade/
Mr. Clean/Swiffer/Febreze, ~100 years operating), the real Solutia
W.G. Krummrich chemical plant in Sauget, IL (formerly Monsanto, ~100
years operating -- the real chemical plant this round asked for by
category), World Wide Technology's real ~176-acre industrial campus
near Edwardsville, and a real, named Amazon sortation center in
Hazelwood. Five of the nine named districts got no landmark row at
all -- no single real, named industrial park was confirmed for any of
them in this pass, stated as a gap in the pack's own `note` field
rather than silently left looking complete, the same posture every
other honest gap in this registry takes. Moolah Temple's address
("Kings Highway near Delmar") was checked and corrected in the prior
round; this round rechecked rather than assumed that WWT's downtown-
style HQ building (Maryland Heights) is a different real asset from
its Edwardsville-area industrial campus, and gave the campus the
landmark row rather than forcing an office HQ into a warehouse
category.

All real gates mutation-verified; full suite green before and after.

## Car lots, car washes, and six more real logistics operators
Two more `RETAIL_TYPES` entries ("inventory and car lots, car
washes"): `car-lot` and `car-wash`. `car-lot`'s discovery pool is the
real `transport` §26 category `auto-parts-store` already drew from --
a lot full of real vehicles needed no new category, only a second
reader of one that already existed; `car-wash` gets the honest `null`
a service with no real inventory already holds elsewhere.

A direct follow-up ("Amazon's all over the area... 3-4 Edwardsville...
East St. Louis, Cahokia Heights area, Sauget area... don't forget the
FedExes, UPSs") added six more real, individually-checked landmarks to
`data/st-louis.landmarks.json` (now 39 locations, 18 areas): a second,
distinct real Amazon building in Edwardsville (3931 Lakeview Corporate
Dr., a different real address from the Gateway Commerce Center
building already in this pack), a real Amazon mini-fulfillment center
in Sauget, UPS's real Earth City hub and a real UPS delivery center in
Belleville, IL (a new real area, adjacent to Sauget/East St. Louis),
and FedEx Ground's own real Earth City hub (named in FedEx Ground's
own published hub list, no current address confirmed so none is
invented). Checked and genuinely not found: no confirmed real Amazon/
UPS/FedEx facility address in East St. Louis or Cahokia Heights
specifically -- stated as a gap in the pack's own `note` rather than
silently dropped.

All real gates mutation-verified; full suite green before and after.

## Clayton, Westport, University City, St. Ann/Overland, Bevo Mill
Five more real areas and four more real landmarks in
`data/st-louis.landmarks.json` (now 43 locations, 23 areas), by direct
instruction ("business areas, Clayton... Westport... U City, which is
like our Chinatown... Indians... St. Ann, Northwest County...
Mexicans... our Bosnian population on the south side"): the real St.
Louis County Government Center in Clayton; Westport Plaza, a real
42-acre district in Maryland Heights; Jeffrey Plaza in University
City, the real commercial anchor of the Olive Boulevard corridor St.
Louis Public Radio's own reporting documents as the city's current,
informally-recognized Chinese-American district; and Bevo Mill, the
real windmill-style City Landmark (4749 Gravois Ave., built 1916) that
gives St. Louis's Bosnian community -- real and documented as tied
with Chicago for the largest Bosnian-American population in the U.S.
-- its "Little Bosnia" nickname.

Checked and corrected BEFORE shipping this time: St. Louis's actual
historic Chinatown was Hop Alley, downtown, demolished in 1966 -- real
and documented, but named only as historical context in the pack's
own `note`, never given a landmark row, since a demolished site is
not a standing landmark (the prior round's Purina lesson, applied
before the mistake instead of after). Checked and genuinely not
found: no real source ties a specific Indian-American business
corridor to Olive Boulevard -- that corridor's documented community is
Chinese, not Indian, named as a correction rather than asserted.
North St. Louis city/county's real, documented majority-Black-American
population is named as context only, the same treatment the Ozarks
already got, with no landmark forced onto a demographic fact about an
area. **None of this is wired into any mechanic** -- this engine's
real per-NPC ethnicity system already assigns real Census data by
tract position, never by neighborhood name, and the §9 firewall is
unchanged.

## Dock/port cargo: a false claim, closed for real
`landmarks.js`'s own `port-terminal` comment has claimed since the
casino round that cargo "arrives through" `trade.js`/`barter.js` --
checked directly and found false (`grep -rn "port\|cargo\|dockworker"
server/trade.js server/barter.js` returns nothing). `config.
portCargoImports` (opt-in, default `false`) closes it for real: a real
`port-terminal` boosts its own city's real `food` resource supply by a
flagged-interpretive, bounded 1.15x -- checked rather than guessed
which resource, using USACE's own 2023 Mississippi-basin commodity
data (Missouri 42%/Illinois 38% of commodity value is grain, not metal
or ore) rather than inventing a new `metals` resource type that would
misstate what a real river port actually ships most of.

A real idempotence bug was caught writing the test for this, not
reasoned out in advance: the first version re-boosted every earlier
call's already-boosted port city on each new `generateWorld()` call,
since nothing marked a resource as already handled. Fixed with
`resource.portCargoBoosted`, the same real marker shape
`institutionStaffing`'s own `landmarkProperty.staffed` already uses.
Three new tests, one gate mutation-verified by deleting the marker's
own check and confirming the exact failure reproduces.

## Military bases, forests, rivers, lakes
Four new hero landmark categories (`military-base`, `forest`, `river`,
`lake`), closing a real gap this project's own spec names at §30
("*Strategic:* ...military sites..."; "*Natural:* caves, forests,
mountains, rivers, lakes...") and never built beyond caves.
`military-base` reuses the existing "every government-type landmark
gets the region's real government as operator" pass with zero new
code, and a new `garrison` crew (officer/mechanic/engineer/
logistician/physician/manager, all already-real occupations).
`weapons.js`'s `machine_gun` gate now also allows a real military-base,
mutation-verified. `forest`/`river`/`lake` are genuinely unstaffed, the
same honest `staff: null` `park` already holds.

Eight real landmarks: Scott Air Force Base (its own census-designated
place, new area), Jefferson Barracks (active MO National Guard post,
Lemay), Goodfellow Federal Center (real DoD tenants at 4300 Goodfellow
Blvd. -- the real site behind "a military or National Guard site off
of Goodfellow"), St. Louis Arsenal (active, Air Force-owned, houses
the NGA), the Mississippi and Missouri Rivers (no `area` -- too large
for one), Creve Coeur Lake, and Rockwoods Reservation. Verified in a
real generated world: all four bases placed, staffed with real
garrison occupations, and produced sensible finds; the four natural
categories placed with no operator, exactly as designed.

## St. Louis hospitals/universities, the Civil Courts Building, and Confluence Point
Ten more real landmarks, by direct instruction. Civil Courts Building
(Downtown, a 1928-1930 step-pyramid building modeled on the Mausoleum
at Halicarnassus, genuinely distinct from the already-present Old
Courthouse); Harris-Stowe State University (real public HBCU,
Midtown); Fontbonne University -- CORRECTED to `historic-site` rather
than an active `university`, because its Board voted in March 2024 to
close after the 2025 summer term and sold the campus to Washington
University, so marking it an operating university would auto-hire
real faculty there; Memorial Hospital Belleville (the real "hospital
in Belleville" -- HSHS St. Elizabeth's, the other Belleville name,
actually moved to O'Fallon, IL in 2017); St. Louis Children's
Hospital, SSM Health Cardinal Glennon Children's Hospital, SSM Health
DePaul Hospital, Mercy Hospital St. Louis, and the St. Louis VA
Medical Center's John Cochran Division.

CHECKED AND DECLINED: Lincoln University is a real HBCU, but it is in
Jefferson City, MO, roughly 130 miles from St. Louis -- not added,
same as Meramec Caverns and the Ozarks were kept out of a St. Louis
neighborhood they are not actually in.

Confluence Point and the "hard to open... have the key... hold things
on the inside" request both needed no new code, only verification.
Confluence Point's category (`natural-formation`) is already
hero-tier, so it is already placed as a real property with a real
community -- the one precondition `missionTriggers.maybeTriggerMission`
needs to fire there. And `server/hiddenCaches.js` already gives any
real landmark (these ten included) a real, gated, key-locked chance of
holding a real find -- built earlier for a different direct
instruction, and this round found it already covers the Civil Courts
Building and every hospital/university added here too.

## Piasa Bird, breweries, haunted sites, casinos, stadiums, apartment complexes
Twenty-one more real landmarks and two real bug fixes, by direct
instruction. The Piasa Bird and Grafton Harbor Marina close the
"anywhere that touches the Missouri/Mississippi River has value"
river-dock request; Anheuser-Busch Brewery closes the brewery
request (two craft breweries were researched and then REMOVED after
`landmark-packs.test.js` caught them as a retail category this
hand-typed pack isn't allowed to carry); Lemp Mansion and the former
St. Alexius Hospital/Northwest High School close the haunted/abandoned
request; Grant's Farm, Missouri Botanical Garden, Tower Grove Park,
and WildCare Park (the real but uncertain match for "the zoo off of
Riverview") close the parks/zoos request; four real casinos and two
real stadiums (The Dome at America's Center, correcting "the Rams
Stadium" -- the team left in 2016 -- and Francis Olympic Field, the
real 1904 Olympics stadium) close those two; and five real apartment
complexes close both "big apartment complexes" and "Section 8/public
housing locations" at once, because three of the five turned out to
be real St. Louis Housing Authority developments rather than
market-rate buildings.

**Two real pre-existing bugs, found because this round's new
`apartment-complex` category is the first hero category ever given
`propertyType: 'residential'`.** `migration.vacanciesByCommunity` and
`statistics.vacancy_rate` both filtered on `type === 'residential'`
alone to mean "an ordinary home," which a residential-type landmark
(never populated by the ordinary home-assignment path) breaks --
fixed by excluding `landmark_category` from both, mutation-verified
by reproducing each failure directly before fixing it.

Declared gaps, not builds: a river-adjacent property-value mechanic,
open national farmland-for-sale data (checked -- no open dataset
exists), and a finer per-nationality Asian-population breakdown for
West County specifically (city-level totals for Chesterfield/Ballwin
were added; the finer ACS tables were not pulled this round).

## Duplicating the St. Louis method, and real workforce-nativity data
Asked to confirm the St. Louis approach can be duplicated across the
country, and the answer needed no new code: `landmarkPacks.js`'s join
is already region-agnostic (proved with a synthetic Chicago pack, not
just inferred), so a second real city needs a new, real, cited
`data/<city>.landmarks.json` -- the same research method this file's
own St. Louis sections already document -- not an engine change.

Also closed: real national foreign-born shares for `physician`/`nurse`
(26%/16%, Migration Policy Institute's 2021 ACS tabulation) and
`teacher` (~8%, Brookings/IIR), with real top origin countries for
each, reported as a derived estimate over a real community's own real
occupation headcount -- never a per-NPC field, so it stays on the
right side of the fortieth standing rule's own "occupation tied to
ethnicity" decline. And the "people out of place after chaos" framing
already has most of its pieces built: `migration.js`'s real relocation
mechanics, `fugitives.js`'s pursuit mechanism, and `countryPacks.js`/
`migrationPathwayPacks.js`'s real country-of-origin context -- pointed
out rather than rebuilt.

## Comprehensive global country coverage (income level)
`server/globalIncomeClassification.js` extends `countryPacks.js`'s 36
countries with 122 more real ones, scoped honestly to income level
only (World Bank FY2027 bands already in use elsewhere in this
project) rather than attempting full depth for all ~190 countries in
one pass. Each entry is confidence-flagged -- `bracket-estimate` for
well-established economies, `checked` for four directly-verified
borderline cases (Romania, Moldova, Tunisia, Sri Lanka), and
`null`/`no-reliable-figure-found` for North Korea rather than a
guessed level. `globalIncomeLevelFor` always defers to
`countryPacks.COUNTRIES` first, so the two tables never disagree about
a country both happen to cover.

## National Guard / federal enforcement archetype + area holds-or-falls variance
`territory.js#resolveTerritoryControl` was purely deterministic before
this round -- the same inputs always produced the same control score,
so an area never actually held or fell differently between two
otherwise-identical runs. `orgArchetypes.js` gains a real
`'national guard'` entry (a state institution, never a landholding
faction), founded per-region by `worldgen.js` behind a new, opt-in
`nationalGuard: false` default so every existing world is unaffected.
`territory.js` now subtracts a founded Guard's own live `power` as a
real opposing force (weight measured against a real generated world's
controlScore distribution, not guessed) and adds real seeded jitter,
so the same block can genuinely hold in one run and fall in another.
Deliberately distinct from, and leaves untouched, the already-real,
already-calibrated abstract `statecraft.garrisonIn` signal
`authority.js` reads elsewhere. See CLAUDE.md's hundred-and-thirteenth
standing rule.

## Carry-capacity / bags / storage
`vehicles.js`'s own header had already declared this gap honestly --
"a real number with nothing real to multiply." `server/carryCapacity.js`
closes it, measuring capacity by real item COUNT rather than weight,
since no item in this engine's catalogue carries a weight/size field.
The "bags" half of the request turns out to already exist:
`salvage.js`'s own `container` product (Tier 1, Crafting, real
materials) had been real and craftable with zero consumers anywhere --
found rather than built from scratch. Wired into exactly one real
consumer this round -- `discovery.search` -- so a find that would put
the searcher over capacity still costs the location a real find but is
reported `carried: false` rather than added to inventory. See CLAUDE.md's
hundred-and-fourteenth standing rule.

## Weapon-visibility NPC reaction + memory/witness system
`policing.js`'s own comment already says a victim "is a witness this
engine actually has" -- true, and incomplete. `crime.js#recordCrime`'s
knowledge-write was the victim's own direct, immediate perception of an
incident; everyone else in the community had no such thing, only
word-of-mouth's slow spread from the victim outward days later, same as
someone who was never there. Scoped to `gun` (the one category this
engine already treats as visibly, specifically armed): every other
resident of the same community now gets a real, immediate stress load
and a real, direct `entity_knowledge` fact about the perpetrator, using
the exact same confidence mechanism the victim's own knowledge-write
already uses -- not a second, invented "distant witness" discount.
`policing.js` gained a real `WITNESS_BONUS` (half of `VICTIM_BONUS`)
that raises clearance chance whenever a real bystander account exists.
See CLAUDE.md's hundred-and-fifteenth standing rule.

## Disguise / notoriety-reduction mechanic
`policing.js#evasionOf`'s real Stealth/Deception/Black Market Ties/Heat
Tolerance average is explicitly "who this person IS" -- skill, not
choice. A mask or wig is the opposite: a choice made for one offence,
which helps an unskilled person exactly as much as a skilled one.
`server/disguise.js` is a small new module (a named item list, the same
shape `weapons.FIREARM_NAMES` already takes, and `isDisguised`, equipped-
only) wired into exactly one function -- `evasionOf` -- so every real
consumer of that number (crime.js's victim/witness confidence, task #35;
policing's own clearance chance) inherits the real bonus for free, with
no second confidence model. `mask`/`wig` are real, craftable
`salvage.js` PRODUCTS, the same `zip_gun`-style split between "how to
build one" and "what it means." See CLAUDE.md's hundred-and-sixteenth
standing rule.

## Car fencing (stolen-vehicle resale market)
A stolen vehicle had nowhere to record where it came from, so it sold
through `barter.exchange` at the exact same price a legitimate owner
would get. `vehicles.stealVehicle` now sets a real `stolen: true` flag
on the resulting holding row. `server/fencing.js`'s `isFence` reads the
real `criminal.'Black Market Ties'` trait `policing.evasionOf` already
treats as "moves things without getting caught" -- measured against a
real 180-NPC generated population, with the floor set at the measured
p90 (87). `barter.exchange` now refuses to move ANY `stolen: true`
holding to a buyer who is not a real fence (generic over every item,
not vehicle-specific), and a real fence pays a real discount
(`FENCE_PRICE_MULTIPLIER = 0.6`) through a new, optional
`priceMultiplier` on `agreedPrice`/`exchange` that defaults to 1 --
every existing call stays byte-for-byte unaffected. See CLAUDE.md's
hundred-and-seventeenth standing rule.

## Stakeouts and witness intimidation
Two separate real mechanics, because they answer two different
questions. A stakeout (`heists.stakeOut`/`hasRecentStakeout`) is real,
retrievable intel on a specific target that narrows a planned heist's
own `detectionChance` by a flat `STAKEOUT_DETECTION_REDUCTION` (0.1)
within a real recency window (`STAKEOUT_RECENCY_TICKS`, 14) -- it never
touches `successChance`, because watching a target first is planning,
not skill. Witness intimidation (`server/intimidation.js`, new) is
about what happens AFTER an offence: `intimidationChanceFor` weighs the
real, previously-unread `reputation.Fear Factor`/`Notoriety` traits
against the witness's own real `emotional.Resilience`, centred 50-vs-50
so an ordinary pairing is a coin flip. A success suppresses (never
deletes) the witness's existing `entity_knowledge` confidence about the
perpetrator by a real, bounded fraction (`INTIMIDATION_SUPPRESSION`,
0.7) -- the same "a knowledge row is a point-in-time record" discipline
task #35's bystander-witness rows already hold -- and real stress/memory
land on the witness either way. No ninth `crime.CRIME_CATEGORIES` entry
was added; this acts on an existing knowledge row, not a new offence
type. See CLAUDE.md's hundred-and-eighteenth standing rule.

## Group combat (gang wars)
By direct instruction, with explicit design goals: realistic, not mass
death; people are not trying to die; a fight can be "called in" and
stopped; losing is better answered by a hospital than by total defeat.
Violence in this engine hurt nobody at all before this -- confirmed by
grep, `mortality.DEATH_CAUSES`'s own `'violence'` entry had zero real
writers. `server/groupFights.js#resolveGroupFight` reuses
`contest.rateEntity`'s own real combat rating (never a second,
invented formula) averaged per SIDE, plus a real bounded size-ratio
edge. Severity per losing-side member is dead/injured/unharmed,
weighted so injury is the expected loss and death stays the measured
rare tail (a first version's separate death/injury "caps" turned out
to be unreachable by the real formula and were removed as decorative).
"Called in and stopped" reuses `authority.writOf` directly -- a real
governed area has a real, measured chance nobody gets hurt.
Hospitalization mirrors `justice.imprison`'s own status+release-tick
shape (quick recovery, wired into `tick.js`'s Security phase); death
is `mortality.killEntity`, permanent. `continueFight` is the one new,
opt-IN player verb -- fighting on at a real rating handicap rather
than the safe hospitalized default, which needs no verb at all.
Recovery does not have to be a literal hospital, by direct
instruction: `recoveryPlanFor` checks the patient's own real
organization AND family members (`householdOf`) for a real,
currently-employed `nurse`/`physician` first -- faster recovery
(`IN_HOUSE_RECOVERY_TICKS`) when one is kept in-house, the same
unstaffed `HOSPITAL_RECOVERY_TICKS` default otherwise even when a
real referral elsewhere is found, since travelling to a specialist
buys real expertise but not real speed. See CLAUDE.md's
hundred-and-nineteenth standing rule.

## Verified
14 plain-Node checks on `server/missions.js` directly (rejects a
missing artifact name, rejects a nonexistent `artifactId`, rejects a
non-faction `controllingFactionId`, real ids/fields/status/tick
returned correctly, `listMissions` filters by real status), plus a
live pass against the real running server: `GET /api/state` confirmed
an empty real world; a real NPC generated and reflected in both the
response and a follow-up state fetch; `POST /api/tick` confirmed
advancing the real tick counter; a real artifact created via the new
`POST /api/artifacts`; a real mission generated from it via
`POST /api/mission`, confirmed carrying the real linked `artifact_id`
and default `available` status; a mission request against a
nonexistent artifact confirmed rejected with a real, specific error.
`vaco-shell`'s own registry updated with this project's real new URL
(`http://localhost:8809`), closing that side's own `url: null` gap.
## Pervasive corruption + looting/B&E during collapse
Generalizes a real cut this engine already made three times --
`roguePolice.js`, `justice.js`'s prison breaks, `drugTrade.js`'s prison
smuggling all already read `leadership.'Corruption Risk'` against the
real, measured `CORRUPTION_DEFECTION_THRESHOLD` -- rather than
inventing a fourth. `server/corruption.js#runEmbezzlement` applies
that same cut to every real, active employment record at every real
organization with real `assets`, at a real, small, bounded skim
(`EMBEZZLEMENT_SKIM_FRACTION`), recorded as a real `fraud` incident.
`runCollapseLooting` needed no new break-in mechanic -- `authority
.writOf`'s real `lawless` regime is the real "collapse" trigger, and
`salvage.stripProperty` (previously reachable only through a player's
own `strip-building` verb) is the real break-in, now also called
ambiently for a real resident of a real lawless area against a real,
eligible, vacant property there. **Found and fixed a real crash
running the first 200-tick generated-world test that exercises this
end to end**: a corrupt ORGANIZATION LEADER embezzling from their own
org recorded themselves as their own victim, which `justice
.answerByGroup`'s real restitution transfer refuses -- `victimId` is
now null whenever perpetrator and leader are the same person, the
same honest "no entity id for the organization itself" treatment
`runCollapseLooting`'s own incidents already have. See CLAUDE.md's
hundred-and-twentieth standing rule.

## Extortion (corrupt forces/gangs/tribes vs. arriving businesses)
Reuses the identical real "who holds this ground when the state does
not" pair `heat.js` already established, rather than a second
territory model: `authority.writOf`'s real regime (a `governed` area
never gets extorted -- the state's own `judge`→`imprison` chain
already answers it completely) and `authority.holderOf`'s real
strongest-territory-block faction. `server/extortion.js#runExtortion`
finds every real business operating a real property in ground a
faction holds (never the faction's own operated property), demands a
real, small, bounded fraction of its real `assets`
(`EXTORTION_DEMAND_FRACTION`), and reads the business leader's real
`combat.'Composure Under Fire'` trait against the trait scale's own
neutral centre (50 -- the identical cutoff
`roguePolice.CORRUPTION_DEFECTION_THRESHOLD` already anchors to) to
decide pay or refuse. Paying moves real money from the business to the
faction, recorded as a real `theft` incident. Refusing does NOT call
`salvage.stripProperty` -- that function refuses an operated business
on purpose, exactly backwards for a retaliation that targets a
business still very much operating -- so the property's own real
`condition` is reduced directly by `salvage.STRIP_CONDITION_COST`'s
own real magnitude, and real heat (`heat.raiseHeat`) rises between the
defiant leader and the faction, recorded as a real `property`
incident. See CLAUDE.md's hundred-and-twenty-second standing rule.

## Penitentiary inventory (inmate-made weapons, commissary)
`shank` needed no new crafting mechanic -- `salvage.js`'s real
`PRODUCTS`/`RECIPES`/`canMake`/`make` is the one real crafting system
this engine has, already the home for `blade`/`club`/`zip_gun`. It is
a real Tier 1, `protection`-category product, crafted from real
`plastic` (a toothbrush's own real material) rather than a purchased
item directly, so `test/salvage.test.js`'s own closed-loop-ingredient
guard stays true. It is reachable the identical way every other
weapon already is -- the real, existing `make-thing` player verb --
because crafting in this engine has never had an ambient, NPC-driven
caller for any product. Commissary IS a real new ambient mechanic,
because nothing else in this engine lets an NPC spend real money on a
real item outside production or theft: `server/penitentiary.js
#runCommissaryPurchases` finds every real inmate at every real prison
(`justice.inmatesOf`, already built) with real, positive savings, has
them draw a real, affordable item from a small, flagged-interpretive
`COMMISSARY_CATALOG` (soap, a toothbrush, instant noodles, a postage
stamp, playing cards), pays its real price out of their own real
savings, and credits that real money to the prison's own real
operating organization's `assets` -- the same direct-mutation pattern
`corruption.js` already uses for organization assets. See CLAUDE.md's
hundred-and-twenty-third standing rule.

## Playbook / role-allocation (assign N members to strategy/security/etc.)
Bulks and bounds the already-built task-delegation primitive
(`leadership.js#assignRole`, task #44) rather than a second
role-assignment mechanism: `server/playbook.js#assignToPlaybook` loops
real subordinate ids through the identical real loyalty-gated
compliance draw `assignRole` already uses, against a small,
flagged-interpretive, bounded vocabulary (`strategy`/`security`/
`operations`/`recruitment`) in place of `assignRole`'s own open free
text for organizations. Catches per member rather than letting one
real refusal or invalid id abort the whole batch and discard the real,
already-applied outcome for everyone else in it. `playbookOf` is a
real, computed-never-stored rollup (standing rule 3) over
`membership.membersOf`/`findMembership`'s own live `role_in_org`
column, never a second count kept in sync by hand. See CLAUDE.md's
hundred-and-twenty-fourth standing rule.

## Sub-governments (orgs/tribes/gangs/towns) + cohesion scaling with level
Checked directly before building anything: towns already have a real
sub-government (`politics.foundGovernment`'s city-scoped rows) and
gangs already have one too (`membership.gangTierFor`'s own named
command tiers, `lieutenant`/`shot_caller`) — nothing to add for
either. The real gap was an ordinary organization (tribe/business),
closed by `server/subGovernment.js`: `assignSubLeaders` is the
identical bulk per-member try/catch shape `playbook.js` already
established over the same real `leadership.assignRole` primitive, a
different bounded vocabulary (authority, not function). "Organization
level" is the real `membership.memberCount`; `subGovernmentCoverageOf`
is the real ratio of actual sub-leaders (or, for a gang, actual
command-tier members) against how many that real size calls for.
`organizationCohesionOf` blends the real `internalLoyalty` trait
against that real coverage ratio -- deliberately NOT a copy of
`familyTraits.cohesionOf`'s pull/drag shape, because organizations
have no real conflict column to drag against, stated plainly rather
than inventing one. See CLAUDE.md's hundred-and-twenty-fifth standing
rule.

## Vacant/abandoned/condemned property takeover + impoverished-area migration
`control.js#compositionFor`/`attempt` already handle vacant/abandoned
takeover with no changes needed — "at least one person, always:
something held by nobody still has to be walked into." The real gaps:
`property.isCondemned`/`CONDEMNED_CONDITION_FLOOR` name the one state
`condition` never named on its own (anchored to `salvage.
STRIP_CONDITION_COST`/`extortion.VANDALISM_CONDITION_COST`'s real 10),
and `migration.vacanciesByCommunity` now excludes one from the real
destination pool. "Impoverished-area NPC migration" reuses
`areaStats.statsFor`'s own real, already-computed `povertyRate` as a
NEW push channel in `pushFor` (`economic`/`area_poverty`) rather than
a third term on `desirability`'s own destination-comparison formula —
a real 300-tick generated-world measurement found that diluting
`desirability` drove migration to zero, because `PULL_MARGIN` already
sits at the 99th percentile of an already razor-thin edge
distribution, deliberately left uncalibrated pending its own dedicated
round (see that constant's own header). Poverty pushes residents
instead, leaving the fragile margin untouched. See CLAUDE.md's
hundred-and-twenty-sixth standing rule.

## Family/tribe territorial dominance + city-wide escalation
`control.js#SCALES.community.seize` was a declared no-op naming the
exact gap it closed in its own comment; it now really writes
`worldState.familyTerritory[communityId] = {familyId, sinceTick}`.
`server/familyDominance.js` reads it: `dominantFamilyOf` (the real
family with the most real resident members in a community),
`familyHolderOf`, `attemptFamilyDominance` (gated on a governed
regime via `authority.writOf` and on idempotence, before calling the
real, unmodified `control.attempt`), `scanForFamilyPowerVacuums`, and
`cityFamilyDominanceOf` — a real majority-of-a-city's-communities
rollup, the literal "city-wide escalation." `worldState.familyTerritory`
is in-memory only, the same documented posture
`worldState.prisonGangs`/`city.healthBaseline` already carry. See
CLAUDE.md's hundred-and-twenty-seventh standing rule.

## Gossip / word-of-mouth "ask around" verb
`espionage.js`'s own header already named word-of-mouth as real via
`media.js`'s `word_of_mouth` channel; nothing had ever asked
`worldStore.getKnowledge` on a player's behalf. `server/gossip.js
#askAround` queries every real other resident of the asker's own
community and returns the single most-confident real row among them
— never a blend, never a fabricated placeholder — excluding both the
asker's own knowledge and the subject's self-knowledge. Deliberately
no invented "willingness to gossip" draw, the same reasoning
`meetings.js`'s header already gives for not inventing a persuasion
modifier on an ordinary conversation. `POST /api/players/:id/action`
verb `ask-around` (modes `citizen`/`leader`). See CLAUDE.md's
hundred-and-twenty-eighth standing rule.

## University students (not employees)
`server/students.js`. The obvious build — joining students onto the
university's own real operator organization (the region/civilization
government, per `landmarks.KEY_BUILDING_TYPES.university`) via
`membership.joinOrganization` — was checked against its real
consumers (`control.js#compositionFor`'s takeover defender count,
`subGovernment.organizationCohesionOf`'s member-scaled cohesion) and
rejected: it would have silently diluted both. `npc.enrolledUniversityId`
is a real, in-memory-only field instead, the same posture
`npc.schoolEnrolled`/`worldState.familyTerritory` already hold. Real
capacity, not a guess: NCES's College Enrollment Rates indicator (last
updated May 2024) — 39% of 18-24-year-olds enrolled in a
degree-granting postsecondary institution or graduate school in 2022
— is the real target share `runEnrollment` fills every tick from each
city's own real eligible population. "Not employees" is read
literally: an active employment record anywhere disqualifies someone
from this population on both sides of the crossing. `GET
/api/entities/:id/enrollment` is the real, live, never-stored read.
See CLAUDE.md's hundred-and-twenty-ninth standing rule.

## School system depth
`server/schoolSystem.js`. `private-school` is the one genuinely new
landmark category (NCES PSS 2017-18: 28,141 private schools, the real,
separate population `school`'s own public-only density never
covered); grade/middle/high level, private religious affiliation
(Catholic/Jewish/other religious/nonsectarian, PSS crossed with the
AVI CHAI Foundation's independent Jewish day-school census), a
flagged-interpretive performing-arts flag, and a university's real
2-year ("community college")/4-year split (IPEDS/NSB 2015-16) are all
real ATTRIBUTES written onto whichever `school`/`private-school`/
`university` properties a world already has, never a dozen new
landmark categories. `schoolSystemInventory` is the real,
computed-never-stored per-city rollup. Opt-in
(`config.schoolSystemDepth`, default false). See CLAUDE.md's
hundred-and-thirtieth standing rule.

## Direct-reuse gameplay missions
`server/missionVariety.js`. Four real mission types, each a thin
wrapper over an already player-facing verb: recruit (`call-meeting`
purpose `recruit`, naming a real eligible non-member), alliance
(`call-meeting` purpose `form alliance`, naming the real other
organization with the most real members), spy (`send-spy`, naming a
real family/org member and a real other community), and barter
(`trade`, naming a real resident holding a real item in the category
the city's real scarcest survival resource maps to). Business, drug
and extortion mission types were explicitly not built this round --
each needs a real player verb built first (checked directly: none of
`businesses.foundBusiness`, `drugTrade`'s production functions, or
`extortion.runExtortion` are callable by a player today). See
CLAUDE.md's hundred-and-thirty-second standing rule.

## Property security (locked doors)
`properties.locked`, false on every newly generated property. Real
writers: `lock-property`/`unlock-property`, gated on being a real
occupant, a real member of the operating organization, or the real
current owner. `salvage.stripProperty` refuses a locked property
unless `options.force: true`, which also costs real extra condition
(`FORCE_ENTRY_CONDITION_COST`, equal to `STRIP_CONDITION_COST`) --
breaking a lock doubles the real cost of stripping. See CLAUDE.md's
hundred-and-thirty-third standing rule.

## Single-pair relationship lookup
`GET /api/relationships/:entityAId/:entityBId` wraps the real
`worldStore.findRelationship` directly -- a real, honest 404 when
nothing has ever been recorded between the two, alongside the
existing full-list route. See CLAUDE.md's hundred-and-thirty-third
standing rule.

## Performance: generation no longer scales quadratically
`motivation.js` (`valueOf`/`needOf`), `archetypes.js`
(`preferenceOf`), `beliefs.js` (`findBelief`) and `worldStore.js`
(`findRelationship`) each did a full array scan per NPC during world
generation -- so generating a world cost O(population squared).
Indexed by identity now, kept current at each module's one real
write site. A 2,500-person `generateWorld` call that took 46 seconds
against an already-7,500-person world now takes under 5. See
CLAUDE.md's hundred-and-forty-ninth standing rule.

## Real flee/submit outcome in combat
`contest.resolveContest`'s combat discipline was strictly binary
(win/lose). `loserOutcomes` is now real for combat (`null` for
sport/teamSport/precision/wits): `'defeated'`, `'fled'`, or
`'submitted'`, from the loser's own real `Composure Under Fire` and
`Pain Tolerance` traits run through the existing win-probability
sigmoid, with Agility vs. Composure deciding fled vs. submitted.
`engine.resolveContest`'s real stress/confidence/memory/event
consequences now report what actually happened. See CLAUDE.md's
hundred-and-fiftieth standing rule.

## Real, named, documented street gangs (Los Angeles / New York)
`namedGangPacks.js` replaces a faction's invented "Surname Crew" name
with a real one -- Crips/Bloods/18th Street/MS-13 for Los Angeles,
the Almighty Latin King and Queen Nation/Trinitarios/United Blood
Nation/Ñetas for New York -- when a pack covers the city. Real
disagreement (Trinitarios' founding date, NYPD membership-count
figures) is carried as a flagged caveat. A world with no pack
generates exactly as before. See CLAUDE.md's hundred-and-fifty-first
standing rule.

## Nation of Islam / Moorish Science Temple of America archetypes, at a flagged lower confidence tier
`orgArchetypes.js` gains `'nation of islam mosque'` and
`'moorish science temple'`, kept distinct from each other and from
`'religious order'` -- the user's own distinction ("They're not the
same as Muslims or Nation of Islam. They're different
organizations."). Both carry `confidence: 'secondary-estimate'`,
explicitly lower than Census-tier (the ninety-fifth standing rule's
own correct decline of Census-tier NOI/MSTA data still holds -- this
is a narrower, flagged secondary-source claim, not a reversal of that
finding). NOI carries a real membership/mosque-count range (ADL/
Mamiya/USC CRCC); MSTA carries only per-era historical figures, since
the organization's real 1929 faction split means no current unified
number exists to cite. Both reuse the real `preacher` occupation
(fixing a stale comment on `'religious order'` that wrongly claimed
no clergy occupation existed) rather than inventing a second
mechanical role; `occupations.clergyTitleFor(traditionKey)` supplies
the real display title per tradition (imam, rabbi, priest, pastor,
minister) separately from the mechanic. See CLAUDE.md's
hundred-and-fifty-second standing rule. Still unbuilt: real
congregation size/membership data for churches/mosques/synagogues
generally, and Catholic-specific parish-size figures -- the first,
most explicit half of the same request.

## Named gang packs extended to Chicago, St. Louis, Miami
`namedGangPacks.js` now covers five real cities instead of two: Los
Angeles, New York, Chicago (Vice Lords/Gangster Disciples/Black
Disciples/Mickey Cobras, each with its own checked confidence tier),
St. Louis (Cochran Crips/55 Boyz -- real DOJ-documented gangs,
replacing the unverifiable "62 Hoover Crips" claim), and Miami (Zoe
Pound/Zoe Mafia Family; Cuban-American organized crime is carried as
historical context only, never as a named "gang" entry, since law
enforcement does not track it as a structured organization). A new
`'current-activity-only'` confidence tier covers gangs with a real,
documented current existence but no confirmed founding era. Two real
gaps -- a structured Haitian/Caribbean gang presence in NYC, and a
Houston "Hoover Criminals" chapter -- were checked and declared
unbuilt rather than fabricated. See CLAUDE.md's hundred-and-fifty-third
standing rule.

## Incarcerated organizational leadership, reported real
`leadership.describeLeadership(worldState, organizationId)` surfaces a
real, already-existing mechanic that was previously silent: nothing
in this engine clears `organizations.leader_id` on imprisonment (only
`succession.js`, on death, ever does), and `directMission` never
checked a leader's own status -- so command already continued from
custody. The new function names the real citations (Pyrooz & Decker
2019; Lessing, Brookings 2016) and is surfaced on `getLeaderDashboard`.
No real individual is ever named. See CLAUDE.md's hundred-and-
fifty-fourth standing rule.

## Muslim prison-population figures + the real Philadelphia Black Mafia/NOI overlap
`prisonPacks.js`'s `'state-or-federal-prison'` entry gains a
`religionShare` field: a real federal BOP figure (Muslim 5.44%,
Nation of Islam a separate real 2.17%) and a real state-level figure
(Muslim Advocates 2019 FOIA, ~9% of state prisoners vs. ~1% of the
general population), kept at two separate real grains rather than
blended, `confidence: 'secondary-estimate'` since BJS itself does not
publish this figure at all. `namedGangPacks.js` gains a sixth city,
Philadelphia, carrying the real Black Mafia -- its founder's and
several members' real documented rank in the Nation of Islam's Fruit
of Islam wing -- correcting the Black Guerrilla Family mix-up (BGF is
real but San Quentin-origin and Marxist-political, not Philadelphia,
not religious). See CLAUDE.md's hundred-and-fifty-fifth standing rule.

## Scientology, LDS, Masonic lodges, fraternities, vodou, Ifá
`orgArchetypes.js` gains six real organizational-tradition archetypes
-- Scientology and LDS/Mormon (each real, each `confidence:
'secondary-estimate'` for lack of a reliable current membership
figure), masonic lodge and collegiate fraternity (real structure
reported with full confidence; no current count claimed for either,
since no reliable one was found -- the real, nameable Divine Nine/
Boule/Skull and Bones organizations are documented in the fraternity
archetype's own note for a scenario to use), and vodou house/ifa
house (real traditions carried at a declared wide range, since the
real finding is the disagreement between sources). A present-day
"Illuminati" is checked and explicitly declined -- no real
organization exists by that name today, only the defunct 1776-1785
Bavarian Illuminati. No real celebrity is ever attached to any
organization here. See CLAUDE.md's hundred-and-fifty-sixth standing
rule.

## St. Louis: one real addition, six declines on a specific follow-up
A direct follow-up named seven specific St. Louis places/cliques
(Walnut Park "Six Soul Way", Shreve, the Peabody, O'Fallon Place/Park,
"OPAC", a "Clarence and Carter" 62 Crips set). Six failed to clear
this registry's sourcing bar (hobbyist gang-map sites, one unverified
Substack post) and are not built. The one real find --
Riverfront Times' "Battle Lines," naming the real 49 BAD Bloods
(Walnut Park, 4900 Beacon/Alcott/Davison, bounded by Union Boulevard)
-- is added to `namedGangPacks.js`'s St. Louis entry. See CLAUDE.md's
hundred-and-fifty-seventh standing rule.

## Detroit: nine real gangs, and "8 Mile"/"9 Mile" checked as roads, not names
`namedGangPacks.js` gains a seventh city. "8 Mile" and "9 Mile" are
real Detroit roads with no gang literally named for either -- the
real substance behind "8 Mile" is Seven Mile Bloods, whose own
documented territory runs up to Eight Mile Road. Detroit cleared this
registry's sourcing bar at DOJ-RICO depth on six of nine entries
(Young Boys Incorporated, Chambers Brothers, Puritan Avenue Boys,
Seven Mile Bloods, Band Crew, Almighty Vice Lord Nation's Detroit
chapter, plus three more real USAO-EDMI-documented sets) -- stronger
sourcing than St. Louis needed. "Best Friends," a commonly-repeated
Detroit gang name, is checked and excluded: its existence rests on a
single documentary episode, no DOJ/court record. See CLAUDE.md's
hundred-and-fifty-eighth standing rule.

## Generic youth clique archetype -- not criminal by default
`orgArchetypes.js` gains `'youth clique'`, a generic, unnamed peer-group
archetype (the same "names nothing" posture as `'nationalist
movement'`) grounded in Thrasher's 1927 "The Gang" (organized gangs
often originate from ordinary unsupervised peer groups) and the
National Gang Center's own troublesome-youth-group-vs.-gang
distinction. Wide trait bands (`internalLoyalty: [20, 90]`) report the
real heterogeneity directly -- most such groups stay ordinary; a
minority escalate -- rather than a narrow invented profile. No
growth-into-a-gang probability is invented; that would need its own
calibration round. See CLAUDE.md's hundred-and-fifty-ninth standing
rule.

## Real per-tradition eschatology content + crisis-religiosity mechanic
`server/eschatologyPacks.js` reports a real, documented end-times
concept per religious tradition (Christian Second Coming/Parousia,
Jewish Mashiach and the Messianic Age, Islamic Yawm al-Qiyamah/Mahdi/
Isa, Buddhist Maitreya, Hindu Kalki, LDS's Second Coming and
Millennium, Jehovah's Witnesses' Armageddon) through
`demographics.compositionOf`'s `religion.dominantEschatology` field --
never a decision input, same posture as `dominantPathway`. Sikh and
`other` are honest declines (no comparable doctrine, or an unnamed
catch-all); Bahá'í is reported as a fulfilled, not future-facing,
eschatology, since Bahá'í teaching holds its own "Promised One" has
already come.

Separately, `beliefs.shiftCommunityBelief` and a new
`environment.js` wiring apply Bentzen's (2019, *Economic Journal*)
real finding -- a sudden local disaster raises local religiosity,
while predictable/gradual hardship does not -- on every severe
weather CROSSING (never every tick a condition persists), scoped to
the affected city's own real communities via the existing
`belief_type: 'religious'` substrate. `npc.religion` is untouched by
either half of this work. See CLAUDE.md's hundred-and-sixtieth
standing rule.

## Real heist/vehicle-theft tools (closes task #40)
`server/heistTools.js` adds real, cited tools for defeating a real
physical barrier: `bolt_cutters` (ISO 17712, the real cargo/trailer
seal standard) for a target operating a real cargo-handling property
(`distribution-center`/`port-terminal`/`industrial-plant`), or
`angle_grinder`/`cutting_torch` (UL 687, the safe industry's own
burglary-resistance standard) for anything else -- decided from the
real `properties.operating_organization_id`/`landmark_category` link,
never an invented vault landmark. `attemptHeist` now refuses outright,
before any draw runs, a crew holding neither real tool. (Task #40's own
"intimidation" word was already answered by `server/intimidation.js`,
a real witness-suppression mechanic built earlier under the same task
-- this round does not add a second one.) `vehicles.js`'s own
hot-wiring/slim-jim flavour text is now joined by two real, current
methods (NICB-documented): `key_programmer` (OBD-II port
reprogramming) and `relay_attack_device` (a keyless-fob relay attack);
neither tool held, a legacy technique is still attempted but at a real,
flagged penalty, since NICB's own analysis documents both legacy
methods as obsolete against a modern immobiliser. See CLAUDE.md's
hundred-and-sixty-first standing rule.

## Idle-youth mischief (closes task #166)
`crime.isIdleYouth` identifies a real idle youth -- age 14-29 (this
project's own direct instruction for the youth-clique archetype),
enrolled in no real school, employed nowhere, and a member of no real
organisation (including a real `'youth clique'`, since that archetype
IS the unstructured peer group the real literature describes). Real
citations: Cohen & Felson (1979, routine activity theory) and Osgood
et al. (1996, unstructured peer socialising -> delinquency), both
*American Sociological Review*. `runDeprivationCrime`'s existing
per-tick draw now multiplies by a real, flagged `IDLE_YOUTH_WEIGHT`
(1.14, anchored to Villa 2024's real measured 14% youth-crime increase
when London youth clubs closed) for a real idle-youth perpetrator --
the same compounding shape `crimeHotspotPacks.js`'s own `hotspotWeight`
already uses, deliberately kept out of the separately-calibrated
`keys.resolveAggression`. "Some areas way worse than others" falls out
of the existing area-varying mechanism for free. See CLAUDE.md's
hundred-and-sixty-second standing rule.

## Community takeovers of real youth-program sites (closes task #169)
By direct instruction: "the community leaders, organizations, tribe
gangs will try to open up gyms and get back open and take over high
schools so they can give something for the youth to do." No new
mechanism and no new landmark category: "tribe gangs"/"community
leaders" is the real, already-built family/tribe takeover key
(`control.assess`/`control.attempt`, tasks #19/#47/#48), and
"gyms... high schools" is the three real, already-existing landmark
categories that already cover the same function (`school`, `park`,
`stadium-arena`) rather than an invented `gym` category with no real
source behind it. `server/youthPrograms.js#runYouthProgramTakeovers`
reuses `recruitment.BASE_RECRUITMENT_RISK` and `crime.dangerByCommunity`
verbatim -- the identical real-danger-scaled-rate pattern
`recruitment.js` already established -- scoped to communities with a
real `crime.isIdleYouth` resident (task #166) and a real resident
family; on a hit, the real target that family is actually closest to
fielding wins, through the unmodified real `control.attempt`. Wired
into `tick.js`'s Security phase beside `recruitment.
runChaosFamilyAbsorption`. See CLAUDE.md's hundred-and-sixty-third
standing rule.

## Youth join gangs as real enforcers (closes task #170)
By direct instruction: "some of the youth will join organizations as
enforcers because they're young and ambitious and strong." Real
citations: Klein & Maxson (2006, age-graded gang roles -- younger
members fill the riskiest "foot soldier" posts) and Pyrooz & Sweeten
(2015, already cited for task #166, real youth gang membership peaking
at age 14). `recruitment.runChaosRecruitment` now additionally hires a
recruited real idle youth (task #166) into the organisation's own real
`enforcer` post (`occupations.postFor`), through the identical real
`economy.hireEntity` employment gate ordinary labour-market hiring
already uses -- never a second hiring mechanism, and never a change to
WHO gets recruited. Caught and fixed a real bug before shipping: the
idle-youth check has to run BEFORE the membership join, since
`isIdleYouth`'s own real definition excludes anyone already holding
organisation membership. See CLAUDE.md's hundred-and-sixty-fourth
standing rule.

## Hospital takeover and gun-reflux chaos (tasks #185/#196, confirmed real)
Both checked directly against a freshly generated world rather than
assumed: a hospital's real `physician` specialist requirement already
gates its takeover end to end (`control.js`, confirmed on both the
organization scale this engine's own tests already exercise and the
property scale once a hospital landmark exists), and real firearms
already raise real chaos once loaded and equipped
(`crime.GUN_SEVERITY_RATIO` scaling `tick.GUN_CHAOS_MULTIPLIER`,
already proven by `test/tick-security.test.js`'s own boundary draw).
No new code for either -- both requests were already real. See
CLAUDE.md's hundred-and-sixty-fifth standing rule.

## Real combat leagues, out of the chaos (closes task #171)
By direct instruction: "this is where sports leagues will come from.
It's from the fighting and the chaos." Closes the one real gap this
project's own foundation table named by name -- "league structure is
still false." `server/leagues.js` is the deliberate `combat`
counterpart to `competition.js`'s own deliberately-non-combat
settlement games: a league forms once a community's real danger
crosses `recruitment.BASE_RECRUITMENT_RISK`'s own chaos rate (reused
verbatim), fields a real round-robin season over a roster capped at
`meetings.MAXIMUM_ATTENDANCE` (reused), plays one real fixture every
`competition.GAME_INTERVAL` ticks (reused), and crowns a real
highest-win champion from a real, computed-never-stored table when a
season runs out of fixtures. See CLAUDE.md's hundred-and-sixty-sixth
standing rule.

## Real analog TV channel, by direct instruction (closes task #204)
By direct instruction: "even some towns pop up with TV, as long as
it's not digitized... you have to have the old models." A real new
`media.js` channel, honestly documented as an extension rather than
misattributed to this file's own header (whose "networks" sentence
already means `social_media`, checked directly rather than assumed).
Shares `radio`'s real `electricity`-era gate and distortion figure,
but reaches only a city, never the world radio already reaches -- a
real local station, never a network. See CLAUDE.md's
hundred-and-sixty-seventh standing rule.

## Automatic mission-mode transition from real intensity (closes task #208)
By direct instruction, comparing VACON-C's gameplay against GTA's own:
"when there's a certain intenseness in the game, it automatically goes
into mission mode." `server/intensityMissions.js` reuses the real,
already-calibrated `crime.dangerByCommunity` score (the same signal
`recruitment.js`/`youthPrograms.js`/`leagues.js` already gate their
own chaos-driven rates on) and `missionTriggers.MISSION_TRIGGER_CHANCE`
as the real draw, scaled by that danger score, rather than inventing a
new "intensity meter." Deliberately does not touch the already
four-attempt-calibrated `AGGRESSION_FLASHPOINT_RATE`/`resolveAggression`
pipeline -- this is a separate trigger on a player's own standing
neighborhood danger, generating a real mission (via `missions.
generateMission`) at the player's own real `home_property_id`, marked
`trigger_source: 'intensity'` so a client can auto-open mission mode
rather than waiting for the player to browse a job board. See
CLAUDE.md's hundred-and-sixty-eighth standing rule.

## Coordinated strategist playbooks -- real squad-command plays (closes tasks #184/#225)
By direct instruction, twice over: a squad-command request ("2 people
defending door 1, door 2... aggression... education, defense,
offense") and the "sports play" framing ("if you have the right
person, you can set up a strategy or a play... to do a mission").
`server/plays.js` lets a real org leader or family head draw a named,
reusable play -- real subordinates assigned to real properties, each
with an aggression level and an intent -- and run it any number of
times. Reuses `leadership.complianceDraw` (never a guaranteed order)
and `influence.influenceRatingOf` scaled against `meetings.
MAXIMUM_ATTENDANCE` for "capacity scaled by leadership." New `'leader'`
verbs: `draw-play`, `run-play`. See CLAUDE.md's hundred-and-sixty-ninth
standing rule.

## Real post-encounter disposition choice (closes task #216)
From the master spec's §9: a real combat loss (`contest.js`'s own
`defeated`/`fled`/`submitted`, task #137) previously only ever became
flavor text. `server/disposition.js` lets the winner actually capture
a defeated or submitted opponent (never someone who fled) and choose
a real disposition -- recruit (gated on `leadership.complianceDraw`,
never guaranteed), exile (`migration.relocate`, `migrationType:
'forced'`), custody, or release. New `npc.status`: `'captive'`, a
third real value alongside `'active'`/`'imprisoned'`, distinct from a
legal conviction. New `['citizen', 'leader']` verbs: `capture-entity`,
`dispose-of-capture`. See CLAUDE.md's hundred-and-seventieth standing
rule.

## Fear as a real, bounded compliance bonus (closes task #206's fear half)
By direct instruction: "the fear you can install in other people also
matters what people follow." `leadership.complianceDraw` -- the one
real draw `assignRole`/`directMission`/`plays.js`/`disposition.js` all
share -- now also reads the directing entity's own real
`reputation['Fear Factor']`, adding a bonus ONLY above the trait
scale's own centre (50) and reusing `intimidation
.INTIMIDATION_FEAR_WEIGHT` rather than a second number. Every existing
leader in every existing fixture defaults to Fear Factor 50, so every
prior test and behavior is byte-identical; only a measurably
above-average-fear leader gets any real boost, capped well short of
a guarantee. The word-of-mouth/"aura" half of the same task is split
off to task #235, pending a real measurement pass. See CLAUDE.md's
hundred-and-seventy-first standing rule.

## Real youth-vs-adult age-structure statistics (closes task #173)
By direct instruction: "look at the youth's age range and how many
they account for and how many adults account for in that area."
`statistics.js` gains `youth_share` (reusing `crime
.IDLE_YOUTH_AGE_RANGE`, 14-29 -- the real band every youth mechanic in
this engine already runs on) and `adult_share` (reusing
`minor_share`'s own real 18+ cutoff). The two bands deliberately
overlap (18-29 counts toward both) rather than being forced into a
false partition neither real cutoff actually describes. See CLAUDE.md's
hundred-and-seventy-second standing rule.

## Walkie-talkies -- a real, infrastructure-independent communication item (closes task #199)
`media.js`'s existing addressed channels (telephone, letter) answer
"can this WORLD do this," gated on `technology.ERA_NAMES` alone. A
walkie-talkie is the opposite shape by the task's own framing: it
needs no era and no infrastructure, only two people who each
physically hold one -- an ITEM question, using the same
equipped-possession gate `weapons.isFunctioningFirearm` already uses
for "is this person actually armed." Registered through
`worldState.barterItems` (category `tools`, the same one `Hammer`/
`Saw` hold, origin `remnant`), so it turns up through the real
`discovery.js` pools that already draw `tools` -- `electronics-store`,
`hardware-store`, `sporting-goods-store`, `military-base`,
`gun-store` -- with no change to that file at all.
`media.sendMessage` checks whether both the sender and recipient
carry one (equipped, not merely held) BEFORE falling through to the
existing, untouched era ladder; a real pair reaches each other even in
a `stone_tools` world where `bestDirectedChannel` itself returns
`null`. Distortion reuses `CHANNELS.radio`'s own figure rather than
inventing a second number for the same class of channel. A world with
nobody carrying one is unchanged -- all 33 pre-existing `media.test.js`
tests still pass, plus 5 new ones. See CLAUDE.md's
hundred-and-seventy-third standing rule.

## Real build-barricade player verb (closes task #138)
`territory.js`'s 'fortified' status only ever emerged from
`resolveTerritoryControl`'s own tick-driven trait math -- no action a
player could take toward it. `territory.buildBarricade` moves the
real input instead of the computed output: one `applyKeyModifier`
call raising the controlling faction's live `'territory'` trait by
`control.SHARED_UNDERTAKING` (the same real magnitude already priced
for one comparable meeting's trust nudge), then calls the one real
resolver on the same block -- never a second, direct status write
that the next tick would just overwrite. `membership.findMembership`
gates it to real members of the faction that holds the block. New
`'build-barricade'` verb in `actions.js` (citizen+leader). 5 new
tests in `test/build-barricade.test.js`; mutation-verified. See
CLAUDE.md's hundred-and-seventy-fourth standing rule.

## Real hunting mission wrapper (closes task #133)
`produce.harvest`/`.canHarvest` had no player-facing verb at all --
closed first with a new, general `'harvest'` `actions.js` verb
(citizen+leader, same check-flag shape `make-thing` already has, for
ANY primary-produce item, not hunting-specific). `missionVariety
.offerHuntMission` is the real mission wrapper on top of it: requires
the citizen to be genuinely employed as a `hunter` with the real
Combat skill and Tier 2 before ever offering the mission --
`produce.canHarvest`'s own gate, read rather than duplicated. 2 new
tests in `test/missionVariety.test.js`; mutation-verified. See
CLAUDE.md's hundred-and-seventy-fifth standing rule.

## Real limited-fuel travel mission (closes task #119)
The real `begin-journey` verb already supports a vehicle and real
fuel -- one real unit consumed from the leader every real travelling
day, running out stalls the trip rather than harming anybody.
`missionVariety.offerTravelMission` names the real opportunity where
that constraint actually bites: scans every real other city the
citizen's own held vehicle could reach, previewing each trip's real
day count with the identical formula `beginJourney` itself uses
(never a second, disagreeing one), and offers the one with the
greatest real fuel shortfall. 3 new tests; mutation-verified. See
CLAUDE.md's hundred-and-seventy-sixth standing rule.

## Real nomadic/travel mission (closes task #125)
`nomadic.js` already names the engine's exact two real nomadic
mechanisms -- an active real journey or an active real camp --
and nothing else. `missionVariety.offerNomadicMission` composes both
directly: when a citizen's own family/organization head is genuinely
at a real camp, it offers a mission to break camp and travel to the
real nearest other city, reusing `geo.distanceMetres` the same way
`offerTravelMission` does. Deliberately scoped to the camp case only
-- a head already on a real journey cannot start a second one, so
there is no real resolution verb to point a journey-in-progress
mission at. 4 new tests. See CLAUDE.md's hundred-and-seventy-seventh
standing rule.

## Saved/bookmarked locations with a live requirements card (closes task #97)
A bookmark is nothing but the one real `{scale, locationId}` pair
`assess-takeover` already requires, kept on a new `saved_locations`
table (`server/savedLocations.js`, allowlisted in
`test/migrate.test.js` on the same bar `inventory` cleared). No
`requirements_card` column: `control.assess`, the real, already
player-facing "takeover-key requirements card" generator, is
recomputed LIVE by `engine.js#savedLocationsOf` on every read instead
of being stored, because the world a bookmark points at keeps moving
after it is saved. An entity with no family at all still gets its
bookmark list back -- each card `null` rather than the list itself
throwing, via a new non-throwing `familyIdOf` split out of
`tribeIdFor`'s one-line lookup. `saveLocation` refuses a pair that
does not resolve to a real target (`control.compositionFor`, reused
rather than reimplemented) and is idempotent on a repeat save. New
`'save-location'`/`'unsave-location'` verbs in `actions.js` and a new
`GET /api/players/:id/saved-locations` read route, same shape as
`survival-status`/`tutorial-progress`. 13 new tests in
`test/saved-locations.test.js`; four real mutations each confirmed to
fail exactly the test that names them. See CLAUDE.md's
hundred-and-seventy-eighth standing rule.

## Real org expansion mission (closes task #124)
`offerExpansionMission` reads an organization's home city the only
way the schema records one -- the real properties it operates -- and
scans every real OTHER city for a real, already-tested
`control.viableTargetsFor` candidate. The first version claimed to
pick the single BEST target by `finalSuccessProbability`; a mutation
that flipped the comparison broke nothing, which is correct, because
`control.assess`'s own `margin` term is provably exactly 1 on every
candidate it ever accepts for one tribe in one call -- there is no
real "better" to rank. Rewritten to the honest claim: scan every
non-home city in order, return the first real viable target found.
7 new tests in `test/missionVariety.test.js`; two of the original
ones did not actually discriminate what they claimed to (the same
non-discriminating-test shape tasks #119/#125 already hit) and were
fixed by making the fixture genuinely able to fail, not by softening
the assertion. No new verb or route -- the resolution path is the
real, already-exposed `attempt-takeover`. See CLAUDE.md's
hundred-and-seventy-ninth standing rule.

### Real per-incident force-level rating + live submission-hold pressure bar (closes task #136)
`crime.js#recordEscalation` always received a real, per-incident
`responseLevel` and threw it away -- `Math.max(severityFloor,
responseLevel)` almost always keeps the category floor. A real
400-tick, one-seed world measured the real FIRED-escalation
population directly (9 incidents, 57-81) and `FORCE_LEVELS` bands it
into `push`/`punch`/`knee`/`choke` -- the National Institute of
Justice's own real soft-control/hard-strike/neck-restraint ordering,
not an invented one. Null for an armed incident (a shooting is not
any of the four). `crime_incidents.force_level TEXT` follows the
`investigated_tick`/`cleared` ALTER-TABLE precedent exactly.

By direct instruction in the same round, its live counterpart:
`contest.js#resolveHold` is a real, round-by-round pressure bar for
choke/knee-on-neck/arm-hold, computed in one seeded call (same
reproducibility `resolveContest`/`verifyContest` already have).
Choke and knee-on-neck can genuinely pass somebody out; an arm hold
is a joint lock and never does -- mutation-verified with a fixture
built so Pain Tolerance (which governs both arm_hold's resistance
and how readily a victim submits) could not accidentally make the
test non-discriminating. `disposition.CAPTURABLE_LOSER_OUTCOMES`
gained `'passed_out'`, reusing task #216's own capture pathway. New
player verb: `'apply-hold'`. 17 tests in `test/contest-hold.test.js`,
8 in `test/crime-force-level.test.js`. See CLAUDE.md's
hundred-and-eightieth standing rule.

### Real demand-tribute player verb (closes task #130)
`extortion.js#runExtortion` was an automatic, unattended per-tick
sweep with no way for a player holding real ground to act on it
directly. `extortion.demandTribute` shares the exact real
refuse-or-pay consequence code (`resolveDemand`) the sweep's own loop
already had, rather than risking two mechanics quietly disagreeing,
and re-enforces every real precondition the sweep checks (not
governed, the faction genuinely holds the target's own community,
real positive assets). `engine.js`'s own authority check
(`leader_id !== actorId`) was fixed before shipping to also require
`leader_id != null`, closing a real gap where an organization with no
assigned leader could be used by anyone with no linked entity at all.
`offerExtortionMission` is the ninth `missionVariety.js` wrapper,
same build-the-verb-then-wrap-it shape task #133 already used; its
leadership requirement (not mere membership) is mutation-verified.
New `['citizen','leader']` verb: `demand-tribute`. 18 tests extended
in `test/extortion.test.js`, 5 new in `test/missionVariety.test.js`.
See CLAUDE.md's hundred-and-eighty-first standing rule.

### Real found-business player verb (closes task #128)
`businesses.js#foundBusiness` already existed as a real, callable
function — real startup capital out of the founder's own real
savings, their own first real job at the new organization — but had
no player-facing route. `engine.js#foundBusiness` is a thin wrapper
injecting `generateOrganization` through the same seam `businesses
.js#runBusinessFormation`'s own `tick.js` caller already uses, to
avoid a require cycle. `offerBusinessMission` is the tenth
`missionVariety.js` wrapper, reading the IDENTICAL real precondition
`businesses.foundBusiness` itself re-checks (working age, not
imprisoned, real savings covering `economy.goingWage`-derived startup
capital) — mutation-verified across all three gates. New
`['citizen','leader']` verb: `found-business`. 5 new tests in
`test/missionVariety.test.js`. See CLAUDE.md's
hundred-and-eighty-second standing rule.

### Real drug-production/dealing player verbs (closes task #129)
`drugTrade.js`'s own `produceMarijuana`/`convertCrack`/
`importSubstance` already resolved the actor's own real gang
membership directly, so `engine.js`'s wrappers for those three are
pure pass-through. The real gap was street-level dealing: `resolveSale`
is the shared real consequence code `runStreetDealing`'s own
unattended per-tick sweep used to inline; it now calls the same
function the new real `dealDrugs` verb does — the identical shape
`extortion.js#resolveDemand` already took for task #130.
`offerDrugMission` is the eleventh `missionVariety.js` wrapper,
reading the IDENTICAL real precondition `dealDrugs` itself re-checks
(real soldier/associate gang tier, holding a real substance). New
`['citizen','leader']` verbs: `produce-marijuana`, `convert-crack`,
`import-substance`, `deal-drugs`. 7 new tests in
`test/drugTrade.test.js`, 4 new in `test/missionVariety.test.js`. See
CLAUDE.md's hundred-and-eighty-third standing rule.

### Real coalition takeovers + a real org-growth-difficulty measurement (closes task #143)
`control.assess`/`attempt` take an optional `allyTribeIds` — a
coalition pools `rosterOf`/`materielOf` across every REAL ally (a
pre-existing `relationships` row to the initiator, trusted at or above
the schema's own neutral default, never one created by the check
itself), while success probability stays on the INITIATOR's own
`familyTraits.cohesionOf` and the seized prize stays with the
initiator — mutation-verified that an ally's own conflict never moves
the odds. `engine.js#assessTakeover`/`attemptTakeover` and
`actions.js`'s `assess-takeover`/`attempt-takeover` verbs both pass
`allyTribeIds` through. 9 new tests in `test/control.test.js`. A real
generated-world measurement (18 families, one city) found only 55.6%
of families have any real viable target right now and the weakest has
zero, blocked by a named specialist shortfall — confirming growth
difficulty is real rather than decorative. See CLAUDE.md's
hundred-and-eighty-fifth standing rule.

### Real caseworker/probationOfficer occupations, alongside preacher in SOC 21 (closes task #232)
`caseworker` (SOC 21-1021, O*NET alt. title "Caseworker") and
`probationOfficer` (SOC 21-1092) sit alongside `preacher` in SOC major
group 21 (Community and Social Service) — checked directly before
writing this, and the first draft wrongly claimed the group was empty.
Tiered with `teacher`, skilled `Communication`, not `Combat`. Added to
both copies of `SOC_GROUP_BY_OCCUPATION` (`labourPacks.js` and
`world-layer/imports/blsImport.js`). 5 new tests in
`test/occupations.test.js`. See CLAUDE.md's hundred-and-eighty-sixth
standing rule.

### Real foster-care-home and job-corps-center landmark categories (closes task #231)
Two new real, singleton hero landmark categories: `foster-care-home`
(residential, staffed by task #232's own `caseworker`) and
`job-corps-center` (government, staffed by `teacher`) — both drawn
from the full hero pool like `apartment-complex`/`zoo-aquarium`, never
guaranteed one-per-city. Neither appears in either founding discovery
document, so `discovery.js`'s own pool for both is `null`. Added crew
profiles (`foster-care`, `job-corps`) after measuring that every OTHER
hero category already had one. Both duplicated into
`world-layer/exportRegion.js`'s own `KEY_CATEGORIES` list, kept
identical by `test/landmark-packs.test.js`'s cross-repository
assertion. 3 new tests in `test/landmarks.test.js`. See CLAUDE.md's
hundred-and-eighty-seventh standing rule.

### Real shared_history by real interaction and real risk, not self only (closes task #122)
`shared_history` was real but written ONLY on SELF-relationships
(`keys.js`'s Resilience/Adaptability/ScarcityResponse) — between two
different people it was 0 forever, a finding `births.js`'s own header
had already recorded. Two real, pre-existing "did something together"
sites now write it for real: `meetings.js`'s attendee-pair loop (`+1`
per real meeting, the ordinary half) and `control.js#attempt`'s
takeover-participant loop (`+SHARED_UNDERTAKING`, the risky half named
directly in the task) — both regardless of outcome, since unlike
trust, `shared_history` never falls; history does not un-happen.
`births.js`'s own header gets a correction appended, not rewritten. 2
new tests. See CLAUDE.md's hundred-and-eighty-eighth standing rule.

### Real Discipline modulator on production output (closes task #107)
`economy.productivityOf` modulated output by health, focus and
efficiency and never by Discipline, so a lazy and a hardworking NPC
with identical skill produced identically. `behavioral.Discipline` is
a single named trait (like health/focus, not a family mean like
efficiency), `?? 50` neutral default, joining the existing
`0.75 + x/200` modulator band. The fourth modulator pushes the
combined swing to ~7.7x (0.75⁴..1.25⁴), past the file's own earlier
"4.5x skill gap" comparison — said so directly rather than silently
repeating a now-stale number; the real guard is the dedicated "health
and focus modulate rather than gate" test, confirmed to still pass.
New test: an ordinary (50) person is unaffected, a hardworking (100)
worker out-produces a lazy (0) one, bounded at the 0.75/1.25 band. See
CLAUDE.md's hundred-and-eighty-ninth standing rule.

### Real Driving skill, modulating real vehicle pace (closes task #127)
No spec document in this repo names a driving-related trait anywhere,
so `skills.Driving` is a genuinely new, 17th skill (123rd individual
trait), added the same shape `efficiency` already was. The real reader
is `vehicles.kmPerDayFor`, whose `entityId` argument is already the
vehicle's driver: `drivingModulatorFor` reads `skills.Driving` live
and applies the same `0.75 + x/200` neutral-at-50 band
`economy.productivityOf` already uses for Discipline/efficiency/
health/focus — a modulator, never a gate. `gifts.SUPPORT.Driving`
(Reflexes/Vision Acuity/Risk Assessment/Coordination) closes the
"every skill can be a gift" completeness check `test/gifts.test.js`
already holds. Two pre-existing tests that asserted an exact,
unmodulated km/day figure against a real fixture/real generated leader
now read the real modulator value back rather than hardcode a guess;
a new test asserts the same average-unaffected/skilled-beats-unskilled
shape task #107 established for Discipline. See CLAUDE.md's
hundred-and-ninetieth standing rule.

### Real aura + local-prominence components in influenceRatingOf (closes tasks #150 and #235)
`influenceRatingOf` had no word-of-mouth/fame term at all (task #206
had already built the batch's fear half, into `leadership.js`'s
compliance chance, never this one) and no per-community prominence
term either. `AURA_WEIGHT` reads `reputation.Notoriety`, kept
separate from `SOCIAL_TRAITS` (a third, different claim: whether
people who've never met this person have still heard of them).
`LOCAL_PROMINENCE_WEIGHT` maps the task's six named archetypes
(athletes/entertainers/preachers/politicians/`manager` for "business
wealth"/any real org leader for "criminal hierarchy") onto this
taxonomy's real occupations, scaled by a real `areaStats.residentsOf`
community-size measurement against `worldgen.js`'s own default
(`populationPerCommunity: 30`, so a visible figure in a "normal"
community gets the neutral ×1, smaller communities scale up, bounded
at `LOCAL_PROMINENCE_CAP = 3`) — genuinely 0, not a neutral default,
with no real community to be prominent within. Youth popularity
(star athlete, prom king/queen) is the same population scaling
applied to a real school-age (5-18) resident's `sports` trait average
or `social.Charisma` specifically, since this engine has no per-
school student roster to rank against. Weights re-balanced
0.3/0.4/0.3 → 0.25/0.4/0.25/0.07/0.03 (occupation/org/social/aura/
local), carved out of occupation and social, never org. 11 new tests;
one pre-existing exact-equality test and one other file's "maximally
influential" fixture updated to account for the two new real terms.
See CLAUDE.md's hundred-and-ninety-first standing rule.

### Real military-trained member boosts an org's combat-training rate (closes task #182)
Reuses task #17's training/cohesion loop rather than starting a
second one. `combatTrainingMultiplierFor` checks every real
organization an entity belongs to for a real `officer` (the real
military-trained signal — tier 5, skill `Combat`, source "military
tactics") among its members OR its leader, MAX across groups, the
same shape `groupCohesionMultiplierFor` already takes. Scoped to the
one habit the task names, not the uniform `groupMultiplier`:
`sparring` and `compete` both exercise the shared trait
`physical.Stamina`, so `combatMultiplier` applies only inside the
`exercised` accumulation loop, per-habit, when
`habit.habit_name === 'sparring'` — every other habit's contribution
to a shared trait is untouched. `COMBAT_TRAINING_BOOST = 1.25` is a
flat, named, interpretive figure inside the same 0.5-1.5 band
cohesion's own real score already uses. A genuine, narrow, pre-
existing NUL byte in the `exercised` Map's key separator was found,
confirmed with `od -c`, and left exactly as-is (unrelated to this
task, causes no bug). 8 new tests. See CLAUDE.md's hundred-and-
ninety-second standing rule.

### Leadership/influence-scaled follower growth, from family to cross-location control (closes task #198)
Reuses `recruitment.js`'s own chaos-driven growth rate (tasks #15/
#170) rather than a second mechanism. `leadershipGrowthMultiplierFor`
reads the real group leader's (`organizations.leader_id`/`families
.head_npc_id`) own `influence.influenceRatingOf` through the
identical 0.75/1.25 neutral-at-50 band tasks #107/#127 already
established, scaling both `runChaosRecruitment` (orgs/gangs) and
`runChaosFamilyAbsorption` (the real family/tribe half) — a nobody-led
group still recruits, just slower; no real leader at all reads as the
flat neutral multiplier, not an unmeasured one run through the
formula by accident. WHO is picked never changes (still the highest
real `influenceRatingOf` candidate; still the highest real `unity`
family — the family pick simply had to move before the rate's own
draw so there was a real leader to read). "Cross-location control" is
task #124's already-built org-expansion mission, reached by a
faster-growing roster with no new code there. Two real, measured
speedup proofs on identical seeds (34 vs. 32 recruits over 5000 ticks;
78 vs. 74 orphans absorbed over 200 ticks), plus the direct 0.75/1.25
band test and a default-parameter backward-compatibility check.
See CLAUDE.md's hundred-and-ninety-third standing rule.

### Real staked casino wagering, under this project's own gambling/casino compliance override (closes task #64)
`GAME_LANGUAGE_AND_REFERENCES.md`'s own §8 said "no stakes are
attached and none should be... that is the line between a pool game
and the casino systems that stay closed" — corrected there now, under
CLAUDE.md's own standing override of the compliance gate.
Landmark/staff/operator were already real (`landmarks.js`'s `casino`
category and crew, `occupations.js`'s four SOC-coded casino roles,
the generic `business`-type operator every staffed commercial
landmark already uses — checked directly: Missouri's own real
casinos, this engine's worked example, are commercial riverboat
licenses, never tribal, so that generic operator is the
demographically correct type here). `server/casino.js` is the real,
separate, STAKED mechanic `contest.js`'s stakes-free `precision`/
`wits` house games deliberately are not: three real games with real
sourced house edges (roulette's exact 2/38; blackjack's ~1%,
modulated by the player's own real `wits` rating through the
identical 0.75/1.25 neutral-at-50 band tasks #107/#127/#198 already
established; slots' ~8%, no skill term), one representative
even-money wager per game (a declared scope limit). Money moves
exactly like `investments.invest` already moves it — claim-before-pay
between a player's `individual_finances.savings` and the house's real
`organizations.assets`. New `place-wager` player verb. 11 new tests.
See CLAUDE.md's hundred-and-ninety-fourth standing rule.

### Casino takeover confirmed heavy, a real gaming-chip item, and a real inside-job mechanic (closes task #65)
"Heavy composition" is confirmed by measurement, not rebuilt:
`control.compositionFor`'s own `FORCE_PARITY = 1` scales a target's
composition 1:1 with its real staff headcount, and a real generated
casino (`institutionStaffing: true`) measured `defenders: 19, total:
19` — substantial, against `landmarks.CREWS.casino`'s own named
ceiling of 39 real seats. A correctly-operated casino (type
`business`) has no specialist chokepoint at all (`postFor('business')`
is deliberately `null`) — its real difficulty is pure headcount. A
real, reproducible defect was found while measuring this (a casino
property's own operator sometimes points at an already-existing,
differently-typed organization rather than a fresh one) and is named
in CLAUDE.md rather than silently fixed outside this task's scope.
`casino.registerItems` closes `discovery.js`'s own already-declared
"no cash/chips item category" gap with a real `Gaming Chip` item
(`luxury goods`, `remnant`) — no change needed to `discovery.js`'s own
pool table at all, since its real resolution already filters the
whole catalogue by category. `attemptInsideJob` is a real,
self-contained alternative to brute-force takeover rather than a
discount bolted onto `control.js`'s own tested composition system: a
real casino employee, gated by the identical `leadership.
complianceDraw` primitive this engine already trusts everywhere,
can skim a flat 2% of the house's own current real assets into a
requester's savings. New `attempt-inside-job` player verb. 8 new
tests. See CLAUDE.md's hundred-and-ninety-fifth standing rule.

### Loan sharks and bookies, the real informal/criminal economy mechanic (closes task #66)
`occupations.js`'s own bookmaker note already named and deliberately
deferred this: "An illegal street-level bookie or loan shark outside
a licensed casino has no real BLS code... that is a real, separate
informal/criminal-economy mechanic, not an occupation." `server/
loanSharking.js` closes it, reusing `drugTrade.gangOf`/`membership.
gangTierFor`'s own real soldier/associate floor for who may run
either role, never a second "how criminal is this person" gate.
Loan sharking's rate is named as a term, not one sourced figure —
"six-for-five"/the vig, commonly ~20% simple interest a week, divided
across seven real ticks into a per-tick accrual (`amountOwed`, a pure
function of the loan's own fields). Collection moves money exactly
like `casino.placeWager` already does — claim-before-pay — and a
short payment's honest remainder becomes real `individual_finances.
debt`, the schema's own column for exactly this, rather than a second
ledger. Enforcement reuses `heat.js`/`crime.js` directly rather than
touching `keys.resolveAggression`'s own calibrated escalation system
— a defaulted loan's enforcement puts the borrower on the lender's
real gang's radar and records the violence under the real `violent`
category. Street bookmaking reuses `contest.js`'s own real ratings
and odds (never a second casino game) with a bookie's real, commonly-
cited standard vig (0.0476 — the combined 104.76% implied probability
of a standard -110/-110 American line), settled against the bookie's
own real personal savings rather than an organization's assets — the
real distinction between a licensed casino bookmaker (task #64) and
an unlicensed street one. New `issue-loan`, `collect-debt`, `enforce-
collection`, and `place-street-bet` player verbs — the collection pair
splits the same "assess, then attempt" way `assess-takeover`/`attempt-
takeover` already do. A real naming collision (the first draft's
`participantIds` collided with `actions.js#ACTOR_FIELDS`'s own global
refusal, caught live through the real dispatcher) was fixed by
renaming to `contestantIds`, the correct call since a street bet's two
contestants are never the actor the way `enter-contest`'s own
`participantIds` always are. 22 new tests. All four verbs confirmed
live through the real dispatcher. See CLAUDE.md's hundred-and-ninety-
sixth standing rule.

### Universal NPC interaction, procedural dialogue AI (closes task #96)
"AI" here means procedural, never generative — this engine has no LLM
dependency and stays deterministic, so `server/dialogue.js#
interactWith` assembles a response entirely from real, already-
existing facts about any living NPC a player talks to. Tone reads the
real pair relationship; mood reads `behavior.getEntityState`'s own
real `currentMood`; occupation reads `economy.getEmployment`'s own
real position; an optional shared fact reads `worldStore.getKnowledge`
on the specific npc, surfaced only when it is genuinely news to the
player. A real mistake was caught before it shipped: `toneFor`'s first
draft compared `trust - conflict` against a margin above zero, which
would have read every brand-new stranger (the real schema default,
trust 50/conflict 0) as "warm" — fixed by centring on the real default
pair instead, `(trust - 50) - conflict`. Deliberately no trust change
from an ordinary "talk to" (the same restraint `meetings.js`'s own
header already argues for); `shared_history` does move, by the real
flat 1 task #122 already established. New `talk-to` player verb. 13
new tests, confirmed live through the real dispatcher. See CLAUDE.md's
hundred-and-ninety-seventh standing rule.

### Event-triggered mission generation, "NPCs/orgs making a move" (closes task #98)
The mirror image of `missionTriggers.js` (a player visits real ground
and a mission triggers from whoever holds it): `server/moveMissions.js`
reacts when a real organization does something consequential on its
own, independent of any player. Reads `tick.js`'s own already-resolved
`worldState.events` log, curated to three real types each confirmed by
reading its own push site: `dominant_power_claims_ground`,
`territory_status_change`, `rogue_security_force_formed` — each
already carrying a real organization id. `takeover_unlocked` (names a
family, not an organization) and `chaos_recruitment`/
`chaos_family_absorption` (a different real log with no location
resolution) were checked and deliberately excluded. Reuses
`missionTriggers.MISSION_TRIGGER_CHANCE`/`hasOpenMissionAt` and
`tribeMissions.REWARD_FLOOR`/`REWARD_CEILING` unchanged; a real faction
becomes `controllingFactionId`, any other real organization attaches
via `issuing_organization_id`. Opt-in via `WorldState.
eventTriggeredMissions`, forwarded automatically by `engine.js#
advanceTick()` — unset by every existing caller, so a world that never
opts in is byte-for-byte unchanged. 12 new tests, confirmed live
through `engine.advanceTick()` itself. See CLAUDE.md's hundred-and-
ninety-eighth standing rule.

### Pistol whip — a fifth real force-level technique
A fifth technique alongside task #136's `push`/`punch`/`knee`/`choke`
bands: striking with an EQUIPPED but not-functioning firearm (no held
round of its own ammunition — `weapons.js`'s own real `equippedFirearm`
vs. `isFunctioningFirearm` distinction) is neither a shooting (nothing
fired, `category` stays whatever unarmed category it already was,
never `'gun'`) nor an ordinary bare-handed technique — real-world
pistol-whipping is charged as weapon-involved assault regardless. One
override check in `server/crime.js#recordEscalation`, checked before
the existing `responseLevel` banding: `!functioning &&
weapons.equippedFirearm(...)` reports `force_level: 'pistol_whip'`, a
plain string literal, never a sixth entry added to `FORCE_LEVELS`
itself (that array is specifically the unarmed `responseLevel`
banding). 2 new tests in `test/crime-force-level.test.js` (10 total).
See CLAUDE.md's hundred-and-ninety-ninth standing rule.

### Off-grid/wood camps are now actually effective — a real evasion bonus
Closes `camps.js`'s own previously-declared, deliberately-deferred
gap: living at a real off-grid camp (`woods`/`cave`/`lake`) now raises
`policing.evasionOf` by `camps.CAMP_EVASION_BONUS` (0.2 — the identical
magnitude `disguise.DISGUISE_EVASION_BONUS` already uses, for the same
real kind of fact: something that makes this person harder to pin down
for as long as it holds), reaching every one of `evasionOf`'s real
consumers — victim confidence, bystander-witness confidence,
`clearanceChance` — for free, the same way the existing disguise bonus
already does. Applied uniformly across all three camp types, since the
real common fact that matters for concealment ("not at any known
address") does not vary by type. Required at call time inside
`policing.js`, not module scope, to avoid a real circular-require cycle
(`camps.js` → `party.js` → `leadership.js` → `justice.js` →
`authority.js` → `policing.js`) — the identical fix
`factionCapacityOf`'s own `authority.js` require already uses one
require deeper in the same cycle. 4 new tests in `test/camps.test.js`.
See CLAUDE.md's two-hundredth standing rule.

### Landmark statistics and cards are already real for every category — now surfaced
Closes "not just buildings, but lakes, forests, parks, zoos —
everything has statistics and a card": checked first, and
`property.generateProperty`/`landmarks.designate`/`property
.currentValue`/`control.compositionFor` already run identically for
EVERY landmark category, with zero branch on `landmark_category`
anywhere in any of them — a lake or a park already carries the same
real value/condition/significance a skyscraper does, and the real,
actor-independent requirements card (`control.compositionFor`, needing
no tribe at all, unlike `control.assess`) already resolves for any of
them. The only real gap was that `GET /api/properties/:id` never
surfaced either number. Two new read-only `engine.js` facades
(`landmarkSignificanceOf`, `takeoverRequirementsCardFor`) and two new
fields on that one existing route — never a second landmark-statistics
module. New tests in `test/landmarks.test.js` (a lake/forest/park/
zoo-aquarium each get a real significance reading and a real,
non-null card) and `test/routes.test.js` (the same two fields over
HTTP). See CLAUDE.md's two-hundred-and-first standing rule.

### Construction and renovation — two real player verbs over real, mostly-already-built mechanisms
"Construction and building houses" was already fully real
(`server/construction.js`, financed from the builder's own savings,
real terrain-cost multiplier, real lifecycle timer) but reachable only
through a passive per-tick dice roll — never a player's own choice.
New `'build-home'` verb wraps the identical real
`constructResidentialProperty`, the same fix `found-business` already
got for the same reason. "Doing homework [home repairs]... remodeling"
was the genuinely missing piece: `advancePropertyLifecycle`'s own
occupant/owner upkeep is passive-only, with no active repair verb the
way `vehicles.restoreVehicle` already has for a car. New
`property.renovateProperty` + `'renovate-property'` verb close it with
two non-invented numbers — the condition gain is the identical
magnitude `vehicles.RESTORATION_CONDITION_GAIN` already uses (40), and
the cost is read directly off the property's own real `currentValue`
gain (before/after), never a flat invented per-point price. Gated on
the same `canLock` real-stake check `lockProperty` already uses. 6 new
tests in `test/property.test.js`, 2 dispatcher-level tests in
`test/actions.test.js`. See CLAUDE.md's two-hundred-and-second
standing rule.

## Verified
14 plain-Node checks on `server/missions.js` directly (rejects a
missing artifact name, rejects a nonexistent `artifactId`, rejects a
non-faction `controllingFactionId`, real ids/fields/status/tick
returned correctly, `listMissions` filters by real status), plus a
live pass against the real running server: `GET /api/state` confirmed
an empty real world; a real NPC generated and reflected in both the
response and a follow-up state fetch; `POST /api/tick` confirmed
advancing the real tick counter; a real artifact created via the new
`POST /api/artifacts`; a real mission generated from it via
`POST /api/mission`, confirmed carrying the real linked `artifact_id`
and default `available` status; a mission request against a
nonexistent artifact confirmed rejected with a real, specific error.
`vaco-shell`'s own registry updated with this project's real new URL
(`http://localhost:8809`), closing that side's own `url: null` gap.

### Railway restoration mission — a real, named override of the Transportation deferral
"The train network... getting trains back available... railways back
and running," closed as a real override of this project's own locked
"Transportation... do not touch" scope line — surfaced explicitly
here, never a silent bypass, on the same footing explicit human
instruction already reopened Leader mode under. Deliberately the
narrowest real thing asked for: no inter-city travel, scheduling, or
routing was added, and the road-network import stays closed exactly
as before. `train-station` was already a real, founding landmark
category with a real, generated operating business (checked directly
before writing anything), so "restoring the railway" is
`missionVariety.offerRailwayMission` pointing `property
.renovateProperty` (the active repair mechanic two tasks up) at a real
degraded station — the twelfth `offer*Mission` in this file, same
shape as the other eleven, same flat reward (40), gated on the
identical real stake `renovateProperty` itself re-checks. 4 new tests
in `test/missionVariety.test.js`. See CLAUDE.md's two-hundred-and-
third standing rule.

### Reputation now actually grows from what you do — a real writer for a real, readers-only trait family (closes task #99)
`leadership.recordService`'s real five-context compliance tally
(directed-mission/role compliance, party compliance, a clean heist, an
undetected espionage run) already existed; it now also raises the
entity's own real `reputation.Trustworthiness` trait by
`control.SHARED_UNDERTAKING` on every call, through the identical real
`entityTraits.applyKeyModifier` Key write-back every other trait
mutation in this engine goes through — never a bespoke field write, and
never a new magnitude invented for a claim ("one real event's worth of
trust") this file already has a shared constant for. The `reputation`
family (`Fear Factor`, `Trustworthiness`, `Notoriety`, `Faction
Standing`) has had real readers since before this change
(`intimidation.js`, `influence.js`, `leadership.js`'s own fear-factor
bonus, `archetypes.js`) and, checked directly first, zero writers
anywhere — this closes that gap for the one dimension this task's own
real substrate actually measures. Deliberately scoped to reputation
only: task #126 (trait growth from combat/exercise) is a separate,
still-pending item this does not fold in. Also surfaced on the
citizen's own dashboard (`players.js#getCitizenDashboard`'s new
`serviceRecord` field), not only the leader's. 2 new tests in
`test/leadership.test.js` — one against a real, fully-shaped
`entity_traits` row (pinning the exact +`SHARED_UNDERTAKING` rise), one
confirming the tally still increments with no throw when an entity has
no trait row to write to at all. See CLAUDE.md's two-hundred-and-
fourth standing rule.

### Item-find-triggered missions — a second trigger reading what you found, not only where (closes task #101)
Checked directly first: no "police uniform" exists anywhere in the
real catalogue (`items.js`'s seventeen `SOURCED_ITEMS`, `salvage.js`'s
`PRODUCTS`) — the request's own example is a kind of thing, not a
literal item. The real analogue already built for "an item that lets
you pass as someone you are not" is `disguise.js`'s own `mask`/`wig`.
New `missionTriggers.maybeTriggerItemMission` reuses the identical
real main-character resolution task #98's own `maybeTriggerMission`
already has (`mainCharacters.mainCharactersOf`, the same category
order, the same `issuing_organization_id`/`controllingFactionId`
routing) — called a second time from `engine.js#searchLocation`, now
reading the search's own real `result.found` rather than only its
location. Deliberately no probability roll: finding a disguise item at
all is already the rare event, so a second independent roll stacked on
top would make this near-unreachable in real play; it fires on real
preconditions alone once found, the same deterministic shape every
`missionVariety.js` `offer*Mission` already uses. Reward reuses the
real, already-shared `missionVariety.MISSION_SPY_REWARD` (40), never a
thirteenth invented number. 8 new tests in
`test/missionTriggers.test.js`, including one real end-to-end
dispatcher test through `search-location`. See CLAUDE.md's
two-hundred-and-fifth standing rule.

### Chance-encounter missions keyed on a real occupation — "bumping into" someone (closes task #102)
`knowledge.js#sourcesFor`'s own §24 "experienced NPCs" loop already
scans every other real resident of a citizen's own community for a
real occupation and names the real field and `teacherId` that makes
them a real knowledge source — exactly "bumping into someone with a
real occupation," built for `knowledge.study`'s own
`source: 'experienced NPCs'` path and never pointed at from a mission
before now. New `missionVariety.offerEncounterMission` is this file's
thirteenth `offer*Mission`, and the first one keyed on a real OTHER
person's circumstance rather than the player's own — picks the real
present resident with the highest real occupation tier (the same
"pick the extreme real case" shape `offerBarterMission`/
`offerTravelMission` already use) and names a mission that resolves
to the real, already-player-facing `study` verb with that same real
`source`/`field`/`teacherId` triple, never a new resolution action.
Reward reuses the real, shared `MISSION_ENCOUNTER_REWARD` (40). A
present resident whose real occupation's skill has no real knowledge-
field mapping (e.g. `hunter`, skill `Combat`) honestly yields no
encounter, the same "nothing of that kind exists" shape
`discovery.search` already holds for an empty item category. 6 new
tests in `test/missionVariety.test.js`. See CLAUDE.md's
two-hundred-and-sixth standing rule.

### A real value readout and real multiple-choice options on every interaction (closes task #103)
`dialogue.js#interactWith` now also returns `value`
(`influence.influenceRatingOf`, this engine's own real, derived 0-100
"how much this person's standing is worth knowing" composite, reused
rather than a disagreeing second number) and `options` — real,
currently-valid next moves with this specific NPC, never an invented
dialogue tree. `study` appears only when `knowledge.js#sourcesFor`
already names this npc as a real "experienced NPCs" teacher for the
player (the same real resolution task #102 reused one file earlier);
`trade` appears only when the npc genuinely holds a real item
(`inventory.holdingsOf`); `leave` is always real and always present,
so the list is never empty. `recruit`/`form alliance`-style options
were deliberately left out — `missionVariety.js`'s own dedicated
`offer*Mission` functions already name those opportunities through
their own reachable path, and task #104 ("consult a knowledgeable org
member") stays its own later round. Also fixed in the same round: a
real, pre-existing (not newly introduced) drift this task's own
regression sweep caught — `VACANCY_INVENTORY.md` stated 167 server
files against the real 171 on disk, confirmed stale on committed
`HEAD` via `git stash` before correcting it. 8 new tests in
`test/dialogue.test.js`. See CLAUDE.md's two-hundred-and-seventh
standing rule.

### Consult a real org member before a heist — the "look before you commit" gap attempt-heist never had (closes task #104)
Checked first: `attempt-takeover` always had `assess-takeover` beside
it; `attempt-heist` had no preview at all. New
`heists.js#consultBeforeHeist` closes it in the shape the request
itself names — a real, NAMED advisor, not a bare odds number. Scans
the sponsor's own real organization or family (always including the
sponsor themselves) for the living member with the highest real
`robberyAptitudeOf`, the same real composite `attemptHeist` already
reads for every crew member. With no crew named, previews that
advisor going alone; with a real crew already chosen, reuses the SAME
real `successChanceFor`/`detectionChanceFor`/`targetDefenseOf`
`attemptHeist` itself runs, so the advisor's word and the real outcome
can never disagree. A pure read — the identical posture
`tacticalAdvisor.recommendSplit` already holds — verified to move
nothing. New `consult-heist` player verb, mirroring `assess-takeover`'s
own shape. 7 new tests in `test/heists.test.js`, 1 new dispatcher test
in `test/actions.test.js`. See CLAUDE.md's two-hundred-and-eighth
standing rule.

### NPCs on screen actually speak, scoped strictly to what's on screen (closes task #105)
No voice/TTS mechanism existed anywhere in this repo, and the engine
has no concept of "on-screen" — checked directly before asking, then
answered directly: "the npcs on the screen actually speak not just
text." `public/index.html`'s own `npcDetail` card already has real
content worth speaking (role, status, the most-confident real fact
from the "Knows" table) without needing `talk-to`/`interactWith`
wired in. The browser's native `window.speechSynthesis` speaks that
same real text, no invention, no new dependency. "On-screen only" is
held two independent ways: an `IntersectionObserver` speaks only while
the one open card is actually scrolled into view and stops the
instant it scrolls out, and a `MutationObserver` on `document.body`
catches the card leaving the document entirely (tab switch, a new
"Open" click, "Generate") and cancels then too, since the observer
spec alone doesn't guarantee a callback on removal in every browser.
One shared voice state means only one utterance ever plays —
`cancel()` before every `speak()` — so a second visible card can
never overlap the first, and a card that isn't the one open can never
speak at all. No server change. Verified live with Playwright against
the real running server and real generated NPCs (stubbed
`speechSynthesis` to record calls): `speak()` fires once with the
real rendered text while the card is on screen, `cancel()` fires again
the instant the tab is switched away, and no further `speak()` call
follows. Full suite re-run clean after: 2978 tests, 0 fail. See
CLAUDE.md's two-hundred-and-ninth standing rule.

**Corrected, same round, by direct instruction: that was reading a
document, not an NPC speaking.** Told plainly — "the actual NPC
speaks... either through passing, if they're loud enough, or in
conversation" — the card-stats narration above is replaced with two
real channels. PASSING: a Population-list NPC never opened speaks a
short real-role line, but only if their own LIVE `reputation.Notoriety`
("aura," task #235, read through `getLiveEntity` per the ninth
standing rule, never the list's frozen sheet) clears a MEASURED cutoff
— 65, the real 80th percentile of 2,000 generated NPCs (p50 51 / p75
62 / p80 65 / p90 72) — so an ordinary person stays quiet passing by.
IN CONVERSATION: a real "Play as" binds a real player
(`POST /api/players`, reusing one already linked to that entity if one
exists — the same search-before-create discipline task #104's
`contacts.js` holds), and a "Talk" button on any other open NPC calls
the real `talk-to` dispatcher and speaks back its real tone/occupation/
shared-fact, phrased as a line — the first time this frontend has ever
reached `dialogue.js#interactWith`. The on-screen scoping mechanism
itself was correct and is kept, refactored to one shared
`MutationObserver` for the whole page rather than one per watched
element (now potentially dozens at once). Verified live: 4 real
NPCs above the measured cutoff spoke when scrolled into view and none
below it did, speech stopped when scrolled away, and a real "Talk"
produced a real `"Oh -- hello."` through the actual player dispatcher.
Full suite re-run clean after: 2978 tests, 0 fail. See CLAUDE.md's
two-hundred-and-ninth standing rule's own correction.

### A real objectives/checklist system -- hundreds of concrete things to do (closes task #106)
Never a second, invented quest list. `server/objectives.js#objectivesFor`
is a real, computed-live read over exactly five action types whose
validity is fully captured by "the target exists," not a guess at the
other sixty-plus registered actions that each need their own real
domain-specific validity check (`attempt-heist`'s crew/asset
threshold, `attempt-takeover`'s composition math). The five:
`talk-to`/`ask-around` (any other real living NPC), `search-location`
(reuses `discovery.searchableIn` directly across every real
community), `accept-mission` (mirrors `listMissions({status:
'available'})` exactly), and `consult-heist` (a pure, non-mutating
read, offered only once the entity genuinely holds a real
organization or family membership to consult as --
`heists.js#consultBeforeHeist` throws without exactly one of those,
caught before this shipped). "Hundreds" is what these five produce
crossed with a real, populated world -- a fresh, empty world honestly
returns none. New `GET /api/players/:id/objectives` route, same shape
as `study-sources`/`survival-status`/`tutorial-progress`. 9 new tests
in `test/objectives.test.js`, 1 new live-HTTP test in
`test/routes.test.js`. See CLAUDE.md's two-hundred-and-tenth standing
rule.

### Collapse-origin lore (closes task #108)
`dev-docs/COLLAPSE_ORIGIN_LORE.md` -- narrative only, no code changed.
Gives the master spec's own deliberately-unspecified collapse a
real-feeling origin, with the real parts marked real and the invented
part marked invented. Two anchors were already real and already in
this engine: `countryPacks.js`'s own dated Israel-Iran
war/Strait-of-Hormuz oil-supply disruption, and Haiti's own real gang
crisis. Chad's troop commitment to Haiti's UN-backed Gang Suppression
Force was checked fresh via WebSearch (March-April 2026 reporting) and
confirmed real. A global digital-currency/grid collapse was checked
and found NOT to be real -- so that is the one invented piece, built
across a real, documented gap (IMF/BIS CBDC cyber-risk research, a
real NERC grid-vulnerability estimate, a real CSIS finding that the
Iran war has heightened cyber threats to US energy infrastructure) --
rather than blended in as if it were also real. No calendar anchor
for tick 0 is claimed, since none exists in the engine to anchor to.
See CLAUDE.md's two-hundred-and-eleventh standing rule.

### Stalled electric/autonomous vehicles after the grid goes down (closes task #109)
`electric_car`/`autonomous_car` join `VEHICLE_TYPES` -- real EVs and
today's real autonomous fleets (Waymo, Zoox) are both electric, so
pairing them under one real dependency (grid power, never a fuel
item) is accurate. Remnant-only, the same posture `weapons.js`'s own
pistol/rifle already hold: `salvage.recipeFor` returns `null` for
both, and `restoreVehicle` refuses them with a real, specific reason
rather than crashing on a recipe that does not exist. The real moment
the grid "goes down" is `infrastructure.failInfrastructure` actually
succeeding on a real `electricity` row -- `vehicles.gridAvailableIn`
is a real tri-state read of that (`true`/`false`/`null` for "no such
row exists to ask," never a stall on the unknown case), and
`isStalled` gates `beginJourney` with its own real, specific refusal
rather than reusing the existing "too damaged" message for a cause
that is not damage. The new mission source --
`missionTriggers.maybeTriggerStalledVehicleMission` -- is called
directly from `infrastructure.advanceInfrastructure`'s own real
failure loop, the instant a real `electricity` row fails, scanning
the city's own real residents for the first one genuinely holding a
real EV/AV and offering them a real mission at their own real home.
16 new tests across `test/missionTriggers.test.js`,
`test/vehicles.test.js` and an end-to-end integration test in
`test/utilities.test.js`. See CLAUDE.md's two-hundred-and-twelfth
standing rule.

### Multi-region worlds (closes task #110)
Gaza, Nepal, Brazil, Spain, Haiti and the UK can now all be real,
distinct, simultaneous locations in one world -- `worldgen
.generateWorld` already supported being called more than once against
the same shared `engine.WorldState` (its own header already said so);
the real gap was that nothing ever actually did it, which left three
real places quietly assuming there could only ever be one
civilization. `statecraft.stateOf`/`budgetOf` answered "the first
civilization" / "every city's mean economy" -- correct until a second
one exists, at which point a rich civilization's budget blends into a
poor one's. `migration.civilizationOfCity` (new) resolves a city to
its OWN civilization through its own real region, a complete no-op
with 0 or 1 civilization so every existing single-region world is
unaffected; `budgetOf`, `fundingFor`, `garrisonOf`, `runStatecraft`
and `describeStatecraft` all read through it now. `media.eraReached`
checked "has ANY civilization reached this era" -- fixed the same way,
with an optional `cityId` that scopes it once a world genuinely holds
more than one. Two more real defects surfaced reading the same
region/country chain: `weapons.regionHasTrackedMilitaryCapability`
read `region.country_key` (always `undefined`) against a field only
ever written as `region.countryKey`, so `machine_gun` could never be
found anywhere in any world -- and the project's own test fixture used
the identical wrong name, so a green suite never caught it. And
`migration.generateRegion`'s `countryKey` wiring only ever checked
`countryPacks.countryFor` (the `COUNTRIES` table), never
`countryProfileFor` (the later `COUNTRY_PROFILES` table) -- so Nepal
and Brazil, two of the six real locations this task names directly,
resolved to no real country data at all until now. No new mechanic was
invented: a multi-region world is `generateWorld` called once per real
region, each its own real civilization, coexisting in the same world
and tick loop; diplomacy or trade between regions is real, separate,
future work. 16 new tests across `test/statecraft.test.js`,
`test/media.test.js`, `test/weapons.test.js`, `test/country-packs.test.js`
and a new end-to-end `test/multiRegion.test.js` building all six real
locations together. See CLAUDE.md's two-hundred-and-thirteenth
standing rule.

### Real government/religious/military role hierarchies (closes task #111)
`subGovernment.js`'s own sub-leader dispatch was a bare binary --
gang command tiers, or one flat generic list
(`lieutenant`/`council_member`/`deputy`) for every other
organization, including `government`, `religion` and `military`
alike. A government happened to fit reasonably well (a real "City
Council" organization already uses `council_member`), which is
exactly why a religious organization's sub-leaders being called
`lieutenant`s, and a military one's `deputy`s, went unnoticed. Three
new real vocabularies, dispatched by `organizations.type`:
`GOVERNMENT_ROLES` (`deputy`/`council_member`/the added `clerk`, a
real, nearly universal municipal office); `RELIGIOUS_ROLES`
(`elder` -- the one real term that generalises across Christian,
Jewish and Muslim congregational governance and LDS priesthood
structure -- and `deacon`, named honestly as the narrower,
specifically Christian term it is); `MILITARY_ROLES`
(`officer`/`non_commissioned_officer`, the one real structural split
every modern military shares, stopping short of any country's
specific rank names -- that stays task #180's own job). New
`subLeaderRolesFor(organization)` is the one dispatch point both
`currentSubLeadersOf` and `assignSubLeaders` now read, instead of
each silently assuming the one generic list. 9 new tests in
`test/subgovernment.test.js`. See CLAUDE.md's two-hundred-and-
fourteenth standing rule.

### Boats + real per-region weapon/vehicle access (closes task #112)
`boat` is a real, producible `vehicles.VEHICLE_TYPES` entry (unlike
the remnant-only electric pair) -- `salvage.RECIPES.boat`
(`scrap_metal: 10, rubber: 2`, no glass or wire, a hull has neither a
windshield nor dashboard electronics) scales the same relative-
complexity way `car`/`motorcycle`/`scooter` already do, and
`KM_PER_DAY_BY_TYPE.boat = 250` is a cited ~20mph outboard pace.
`discovery.js`'s `port-terminal` pool now draws `transport` items too,
so a boat is findable at the one real place it would be docked. New
`vehicles.waterAccessIn(worldState, cityId)` reads whether a city has
a real, already-placed `river`/`lake`/`port-terminal` landmark, and
`travel.js#beginJourney` refuses a `vehicleType: 'boat'` journey
outright when either end lacks one -- a narrower, different real
question from the already-declined river-adjacency property-value
mechanic (task #82), reusing the same real landmark fact for a
different real consumer (travel eligibility, not value).

The task's other half -- "per-region weaponry/vehicle inventory
access" -- needed no new mechanism, only task #110's own real
per-region substrate actually exercised against a real weapon check.
Doing that found a real, previously-invisible bug: `weapons.
regionHasTrackedMilitaryCapability` only ever called `countryPacks.
countryFor`, never falling back to `countryProfileFor` the way
`migration.generateRegion` was already fixed to (task #110) --so
Brazil and Spain, both real `COUNTRY_PROFILES`-only countries with a
real, cited `militaryExpenditurePctGDP`, always answered `false` for
`machine_gun` discoverability, in every world, since the function was
written. Fixed the identical way. New tests tie both halves directly
to task #110's own six real regions in `test/multiRegion.test.js`:
real per-region `machine_gun` availability (true for Israel/Brazil/
Spain/the UK, false for Nepal/Haiti) and real per-region
`waterAccessIn` (one region's landmark never leaking into another's).
See CLAUDE.md's two-hundred-and-fifteenth standing rule.

### Real art/historic/religious artifacts (closes task #113)
Every artifact found anywhere in this engine -- at the real, named
Saint Louis Art Museum (`data/st-louis.landmarks.json`) or at an
anonymous mosque -- carried the identical generic `relic of <category>
<id>` name, and `era`/`rarity` were always `null`. `discovery.js`'s new
`artifactDetailsFor` names a real, category-appropriate thing instead:
a real SLAM-style collection-department name for `art-museum` (ancient
art, Asian art, European art, and so on -- a real department name,
never a specific named real artwork, since SLAM's actual holdings are
a real institution's real property), a real generic religious object
per tradition for `church`/`mosque`/`synagogue`/`temple`/
`masonic-building` (crucifix, Quran, Torah scroll, and so on), and a
real generic historic-document name for the remaining four
(`historic-site`/`monument-memorial`/`theater-concert-hall`/
`cave-system`). New `artifactTypeFor` derives the real `art`/
`religious`/`historic` split purely from the artifact's own
already-stored `origin` -- never a second stored field -- and new
`rarityFor` reads a real rarity band off the landmark's own
already-real `landmarks.significanceOf`; `era` is now `'pre-collapse'`,
the schema's own comment on that column. A real, named landmark's own
`properties.name` is used when it has one, so a find at the Saint
Louis Art Museum itself names it by name. 7 new tests in
`test/discovery.test.js`. See CLAUDE.md's two-hundred-and-sixteenth
standing rule.

### Nationwide landmark duplication (closes task #114)
`data/missouri-statewide.landmarks.json` is a second real landmark
pack, over the identical real `landmarkPacks.js` reader, for places
genuinely too far from St. Louis to honestly belong in that pack (the
same "its own distinct region" reasoning that already kept Lincoln
University out): Lake of the Ozarks (`lake`), Bagnell Dam (the new
`dam` category, closing "dams, bridges" -- a built structure distinct
from `river`/`lake`, `propertyType: 'commercial'` since the real
Bagnell Dam is privately owned by Ameren Missouri, not government),
Kansas City SubTropolis (`distribution-center`, the closest real fit
for leased underground warehouse space) plus Union Station Kansas
City/the National WWI Museum and Memorial/Arrowhead Stadium, and the
Mark Twain Boyhood Home & Museum in Hannibal, MO (closing "small MO...
towns"). The existing St. Louis pack gained three genuinely in-region
additions: the Meramec River (distinct from Meramec Caverns, already
in the pack), Chain of Rocks Bridge, and the World's Largest Catsup
Bottle (Collinsville, IL, closing "Southern IL towns").
`world-layer/exportRegion.js`'s own duplicated category list was kept
in sync with the new `dam` category. 4 new tests in
`test/landmark-packs.test.js`. See CLAUDE.md's two-hundred-and-
seventeenth standing rule.

### Downtown MLS stadium (closes task #115)
St. Louis CITY SC's real home stadium was genuinely missing from
`data/st-louis.landmarks.json` despite the pack already carrying two
other `stadium-arena` rows. Added as `Energizer Park` -- its real,
current name after a 2024 naming-rights deal, not the stale `CityPark`
name it opened under in 2023, which the pack deliberately does NOT
also carry as a second row. 1 new test in `test/landmark-packs.test.js`.
See CLAUDE.md's two-hundred-and-eighteenth standing rule.

### Real public transit + missing malls (closes task #116)
`server/landmarkPacks.js#describePack` already was the "systematic
per-city landmark-category checklist" this task asked for -- run, not
rebuilt, against the St. Louis pack. Of its 32 `missingCategories`, 19
are RETAIL_CATEGORIES (expected, by-design absences); the other 13 are
real gaps named for a future round. Four real landmarks close the two
concrete asks: MetroLink Civic Center Station and MetroLink Delmar
Loop Station (real light-rail stations, `train-station`, the same
category Union Station uses for a structurally different kind of real
rail service), the St. Louis Galleria (Richmond Heights, a new area)
and St. Louis Premium Outlets (Chesterfield) as two more `mall` rows.
2 new tests in `test/landmark-packs.test.js`. See CLAUDE.md's
two-hundred-and-nineteenth standing rule.

### Mission-variety batch 2 + real local law-making (closes task #120)
Four of the five new mission types (community structure, territory,
diplomacy, betting) route to a verb that was already real
(`assign-role`, `attempt-takeover`, `call-meeting`,
`place-street-bet`); policing needed a real new verb,
`investigate-incident`, since `policing.investigate`'s own header
already said it was waiting for exactly this. Two new leader-only
verbs, `enact-law`/`repeal-law`, are the real "local law-making
mechanic" -- the same real jurisdiction check `runLegislation`'s own
automatic tick-driven draw already applies, now reachable by a human
leader holding the real seat. 9 new tests across
`test/missionVariety.test.js` and `test/actions.test.js`. See
CLAUDE.md's two-hundred-and-twentieth standing rule.

### Camera/surveillance mechanic (closes task #123)
A genuinely new mechanic, not a reuse -- `statistics.js`'s own
declared gap confirmed directly that no camera/sensor mechanic existed
anywhere. `server/surveillance.js` is new: `installCamera` is the
defensive half (real ownership via `property.canLock`, plus a held,
consumed `security_camera` item, registered the same idempotent way
`media.registerWalkieTalkie` already is); `disableCamera` and
`exploitCamera` are the two intrusion halves and deliberately carry no
ownership check -- `exploitCamera` is a direct reuse of
`heists.stakeOut`, never a second intel mechanism. `has_camera` is a
new in-memory-only `property.js` field, same posture as
`merchandise_taken`/`discoveries_taken`. `heists.targetDefenseOf` now
sums a bounded camera term (`0.1` per real camera-bearing operated
property) alongside its existing guard term under the same cap, so
install/disable have a real, measured consequence on a later heist's
odds -- checked against the file's own pre-existing exact-value test
before writing the change. Three new player verbs
(`install-camera`/`disable-camera`/`exploit-camera`) and three new
`offer*Mission` functions in `missionVariety.js`. 25 new tests across
a new `test/surveillance.test.js`, `test/heists.test.js`,
`test/missionVariety.test.js`, and `test/actions.test.js`. See
CLAUDE.md's two-hundred-and-twenty-first standing rule.

### Trait growth from real combat actions (closes task #126)
Most of "trait growth from real actions (combat/exercise)" was already
real -- `traitDrift.js`'s own `EXERCISES` table has grown traits from
work/rest/eat/gathering/compete/sparring since task #17. The real gap:
two real combat mechanisms called `contest.js` directly and never once
reached `behavior.reinforceHabit`, the one writer `sparring` grows
from. `server/groupFights.js` (task #117's gang wars) now reinforces
`sparring` for the winning side and every surviving loser in
`resolveGroupFight`, and for a surviving re-entrant in `continueFight`
-- never for the dead, and never for an intervened fight where nobody
actually fought. `engine.js#applyHold` (task #136's hold mechanic)
wraps a deliberately pure `contest.resolveHold`, so its own real
consequence -- reinforcing both holder and victim on a real result --
now lives in that wrapper, the same seam `resolveContest` already uses.
Both reuse the identical real magnitude `SHOWDOWN_SPARRING_REINFORCEMENT`
already uses for a one-on-one contest. 4 new tests across
`test/group-fights.test.js` and `test/contest-hold.test.js`. See
CLAUDE.md's two-hundred-and-twenty-second standing rule.

### Act 2 "government return" storyline (closes task #131)
`dev-docs/GOVERNMENT_RETURN_LORE.md` -- narrative only, no code
changed, same posture task #108's own collapse-origin lore holds.
Checked first and found that four of five named beats (data-center
grid restoration, capital retake, second conflict, and implicitly
bunkers) already resolve through a real, generic mechanism this
engine runs today -- `infrastructure.advanceInfrastructure`,
`control.attempt` at the real `'city'` scale, and the unmodified
`resolveGroupFight`/`authority.js` regime mechanism. "Government
coin" is declared rather than built: no currency-issuance mechanic
exists anywhere in this engine's economy, and inventing one to match
a narrative label would be fabricating a mechanic nobody asked for.
Bunkers stay deferred to task #181 by name. See CLAUDE.md's
two-hundred-and-twenty-third standing rule.

### Regional cryptid/folklore lore (closes task #132)
`dev-docs/CRYPTID_FOLKLORE_LORE.md` -- the task's own wording already
scopes it narrative-only, same posture as tasks #108/#131. Covers four
real, documented regional folklore phenomena: Momo (Louisiana, MO,
1972, a direct tie to this engine's own Missouri worked example,
outside the generated pack's own bounds), Mothman (Point Pleasant, WV,
1966-67), the Jersey Devil (NJ Pine Barrens, documented since the
18th century, a dated 1909 sighting panic), and Bigfoot (named as a
region rather than a single incident). The sightings, press coverage,
museums and tourism are real human culture; the creatures themselves
are never asserted as real animals. No code changed. See CLAUDE.md's
two-hundred-and-twenty-fourth standing rule.

### Physical telephone item + per-city restoration (closes task #134)
`media.js`'s own `telephone` channel used to be gated on a single
flat world-era boolean (`eraReached(worldState, 'electricity')`) --
real everywhere the instant any civilization anywhere reached that
era. Removed from the era ladder entirely (the same move
`WALKIE_TALKIE_CHANNEL` already made) and replaced with
`canUseTelephone`: a real physical phone at BOTH ends
(`property.has_telephone`, new, wired to a building via
`npcs.home_property_id` rather than carried, the same real distinction
`has_camera` already holds), and `telephoneReachIn`'s own real,
per-CITY check that `infrastructure.js`'s existing `electricity` rows
actually exist there and have not fully failed -- the real fact that
a landline is powered from the exchange, not the household, is why
this reads the city's own grid rather than the caller's own home
power. New `installTelephone` (identical shape to
`surveillance.installCamera`) and `install-telephone` player verb. 2
pre-existing tests asserting the old era-ladder behavior were rewritten
to the real new one; 7 new tests across `test/media.test.js` and
`test/actions.test.js`. See CLAUDE.md's two-hundred-and-twenty-fifth
standing rule.

### Zoo-animal-escape hazard mission (closes task #135)
The real zoo-aquarium landmark (task #86) had never had any real
consequence for being neglected. `property.isCondemned` already names
the real crossing -- a building "too far gone to live in" -- and a
zoo/aquarium whose own containment decays that far is the honest
reading of a fence failure. `missionTriggers.maybeTriggerZooEscapeMission`
is the identical `hasOpenMissionAt`-gated shape task #109's stalled-
vehicle trigger already established, called from `tick.js`'s own
property-lifecycle loop on the real crossing into condemned, never
refired while the condition stays low. New `MISSION_ZOO_ESCAPE_REWARD`
(40). 5 new tests in `test/missionTriggers.test.js`. See CLAUDE.md's
two-hundred-and-twenty-sixth standing rule.

### NPC/player stat cards + progression + training recommendations (closes task #139)
A real "bump-into" stat card (`server/statCards.js#statCardFor`) read
LIVE through `getLiveEntity`, never the frozen `npc.traits`, with
`combat`/`sports` carved out as `fightStats`. The progression half
needed no new storage at all: `npc.traits` is set once at generation
and reassigned nowhere else in `server/*.js`, so it already IS the
real birth snapshot to diff the live sheet against --
`progressionFor` reports "started at X, now at Y" for every trait.
`server/trainingAdvisor.js#recommendTrainingPartner` ("send him to
learn to fight from so-and-so") ranks real community peers by
`contest.rateEntity(..., 'combat')` directly and points at the real
`enter-contest` verb rather than `knowledge.study`, which its own
header excludes Combat from. That exposed a real, long-standing gap:
`contest.resolveContest`'s header had promised "the trait wear of
having competed" without ever writing it -- closed for `discipline:
'combat'` only, reinforcing the real `sparring` habit for the winner
and every loser alike (nobody dies in a scored bout). 13 new tests
across `test/statCards.test.js`, `test/trainingAdvisor.test.js`, and
`test/contest.test.js`. New routes: `GET /api/entities/:id/stat-card`,
`GET /api/entities/:id/progression`,
`GET /api/entities/:id/recommend-training`. See CLAUDE.md's
two-hundred-and-twenty-seventh standing rule.

### Government fiscal collapse: taxation, ticketing, prison labor (closes task #140)
The multi-tier government question (community/city/state/country) was
already answered: `politics.js`'s real `city`/`region`/`civilization`
scopes. What was missing was the money. A government is an
organization, so its real "treasury" is simply `organizations.assets`
-- no new column. `server/fiscalPolicy.js#collectTax` reuses
`economy.js#runPayroll`'s own append-only finances-ledger shape to
levy a real rate against every resident of a government's own real
jurisdiction; a resident with nothing is skipped, never taxed into
debt. `issueTicket` composes the real camera field (task #123) and
`media.sendMessage` (task #199) for "a digital ticket sent through
your phone/cameras," gated on a real, active officer post -- found
along the way that `sendMessage` relays a fact the sender already
holds rather than sending arbitrary text, so the officer's own
knowledge of the ticket is recorded first. `server/prisonLabor.js`
reuses the real `furniture` item (UNICOR's own documented product)
for real prison labor, assigned by a real guard/warden since an
imprisoned player cannot act at all; output credits the prison's own
real warden. New `collect-tax`/`issue-ticket`/`assign-prison-labor`
player verbs. 17 new tests. See CLAUDE.md's
two-hundred-and-twenty-eighth standing rule.

### Government forced farm/business conscription + voter opposition (closes task #141)
`economy.hireEntity` has never had a consent gate -- checked directly,
it accepts any hire administratively, with no check of the hired
person's own wishes. So "forced" conscription needed no second hiring
mechanism; the real gap was the political cost. `server/
conscription.js#conscriptLabor` is a leader-gated hire (the target
must be inside the government's own real jurisdiction, never into the
government itself) plus a real `beliefs.shiftBelief` on the
conscripted person's own view of the government -- the identical real
hook `enactLaw`'s own `favourability` already moves, pointed at one
person instead of the whole population. "Voter opposition" needed no
second opinion system: that belief feeds the existing `computeApproval`/
`assessRevolutions` substrate exactly as it already stands. New
`conscript-labor` player verb. 7 new tests. See CLAUDE.md's
two-hundred-and-twenty-ninth standing rule.

### Government gun-ban policy conflict (closes task #142)
No ban/policy mechanic of any kind existed anywhere in this engine --
`grep "ban\b" server/*.js` returned only unrelated country-pack/trade
hits. Both halves a ban needs were already real: `weapons.js`'s real
firearm vocabulary and possession tracking (`equippedFirearm`), and
`politics.js#enactLaw`'s real jurisdiction/category/`favourability`
mechanism -- the identical belief-shifting hook `conscription.js`
already reuses. `server/weaponsPolicy.js#enactGunBan` is `enactLaw`
called directly (leader-gated, `favourability: -15`) plus one new,
honest, in-memory-only marker (`law.policy = 'gun_ban'`, no schema
column, same posture as `has_camera`/`has_telephone`) -- `laws.
description` is free text and `LAW_CATEGORIES` has no "weapons" entry,
so a marker beats a fragile string match. `enforceGunBan` is gated on
a real, active officer post catching a real, visibly equipped firearm
inside a city a real gun-ban law covers, and does nothing but record
one real `crime.js` `'gun'`-category incident -- the existing
`runJustice`/`policing.investigate`/`authority.prosecutes`/`justice.
answerByGroup` chain decides what happens next exactly as it already
does for every other incident, which IS the real policy conflict the
task names: a governed area prosecutes it, a contested/lawless area
where a faction holds the ground answers with group law instead. New
`enact-gun-ban`/`enforce-gun-ban` player verbs. 10 new tests. See
CLAUDE.md's two-hundred-and-thirtieth standing rule.

### Migration weighted by family/culture/religion + territorial conflict among migrants + joining a large migrating group for its leadership (closes task #144)
`migration.js#destinationFor`'s own score read exactly danger, work,
vacancies and poverty -- every term from a world-level snapshot, no
per-person term at all, the gap that file's own header had already
named. New `affinityFor` reads three already-real per-person facts --
a real family tie actually resident in a candidate community, a real
culture match, and a real religion match against that community's own
residents -- blended into `destinationFor` only through a new
`affinityWeight` option, default `0` so every existing caller is
unaffected (the full pre-existing migration suite passed unchanged).
"Territorial conflict among migrants" and "joining a group for its
leadership" needed no new mechanism at all: both are the already-real
`control.js` takeover (community scale and organization scale) behind
the existing `attempt-takeover` verb. `server/migrationDynamics.js`
adds only what was genuinely missing -- a real report on which
communities migration has made contested, a real report on which
organizations are large enough migrating groups to be worth joining,
and (the one real gap, `grep -rn "joinOrganization" server/engine.js`
returned nothing before this) a generic `join-organization` player
verb wiring up the real, already-free `membership.joinOrganization`.
**A real, pre-existing defect found and fixed along the way**: task
#139's three stat-card/progression/recommend-training REST routes had
been throwing "is not a function" since the day they shipped --
`getStatCard`/`getProgression`/`recommendTrainingPartner` were added
to the internal dispatcher object but never to the real
`module.exports` those routes call directly. Fixed, with a real
end-to-end regression test added to `routes.test.js`. New
`join-organization` player verb. New routes `GET /api/communities/:id
/contested-by-migration`, `GET /api/large-migrating-groups`. 12 new
tests. See CLAUDE.md's two-hundred-and-thirty-first standing rule.

### Government chaos-agent infrastructure sabotage to suppress organizing (closes task #145)
`infrastructure.js#failInfrastructure` already existed for exactly
this -- its own comment says "so a scenario can fail something
deliberately" -- and had never been wired to a player verb. New
`server/infrastructureSabotage.js#directSabotage` closes that:
leader-gated, with the actual act gated on a real subordinate's own
real loyalty (`leadership.complianceDraw`), the "chaos agent" naming
nothing new. **A wrong assumption was caught before it shipped by
actually running the proof test**: sabotaging `electricity` does not
silently deny a real telephone call the way a first draft assumed --
`media.js#telephoneReachIn` gates on `row.condition`, a field
`failInfrastructure` never touches. Checked against every real
channel, only `social_media` (via a real `internet`-type row) is
actually gated by the `isFailed` check sabotage triggers, and the
test proves exactly that chain -- `media.availableChannels` loses
`social_media` the moment the real row fails. New `direct-sabotage`
player verb. 7 new tests. See CLAUDE.md's two-hundred-and-thirty-second
standing rule.

### Pre-collapse recorded-media items + thrift stores/Goodwill as a real retail category (closes task #146)
"Old music, old records, old tapes, old CDs... books become valuable
because people have more time on their hands" -- the real economic
claim named directly ("demand for entertainment/leisure goods is high
and supply is fixed or shrinking") reuses `economy.js`'s own existing
price-resolution shape rather than inventing a second formula. **A
first draft got the real vocabulary wrong, and a pre-existing guard
caught it before it shipped**: generating a `resources` row typed
`luxury goods` failed `test/barter.test.js`'s own "every resource a
generated world creates is a §28 resource type" test immediately --
`luxury goods` is a real §26 trade category and not one of §28's
thirteen resource types. `economy.js`'s own header names the real
fix: these are finished goods actually bought/sold, never a raw input
a community consumes, so new `server/recordedMedia.js` creates one
real `market_listings` row per item per city instead -- a column with
no such canon. `tick.js`'s Economy phase already resolves every real
listing's price every tick; this file only ever moves `demand`,
toward a target scaled by real idle population (`crime.isIdleYouth`,
task #166) rather than total population, since a fully-employed city
has no particular appetite for old records. `thrift-store` closes the
retail half, a new, generic (never branded) `landmarks.RETAIL_TYPES`/
`discovery.POOLS` entry. 11 new tests, including the real end-to-end
proof: a real idle population measurably prices the identical item
higher through the unmodified `economy.resolveMarketPrice`. See
CLAUDE.md's two-hundred-and-thirty-third standing rule.

### Sports fandom / local-team cohesion mechanic (closes task #147)
No fandom mechanic existed anywhere, but both real halves it needed
already did, unused -- the eleventh standing rule's own shape, twice
over. `organizations.type = 'sports'` is a real, already-enumerated
employer type (`occupations.DEFINING_POST.sports = 'athlete'`)
`worldgen.js#CITY_INSTITUTIONS`'s own header had already named as
deliberately unfilled; a real `stadium-arena` landmark now gets a
real `sports` organization with a real hired athlete instead of the
generic business every other hero landmark receives.
`server/competition.js#runCompetition` already resolves a real,
non-combat game roughly fortnightly and records the real winner in
`worldState.contests` -- read by nothing that cared who they worked
for, until now. **"Reuse the primitive, not a new mechanic"** -- the
same posture the forty-eighth standing rule used for influence --
`celebrateWin` raises real `trust` between residents of a winning
team's host city through `worldStore.adjustRelationship`, the
identical call `competition.js#recordResult` already makes for its
own entrants, and only ever for a pair that already has a real
relationship (`adjustRelationship` would otherwise happily invent one
for every possible pair). `fandomCohesionOf` is a third, live,
computed-never-stored tier-cohesion reader alongside
`familyTraits.cohesionOf`/`organizationTraits.cohesionOf`. Wired into
`tick.js` right after `competition.runCompetition`, so a win is
celebrated the same tick. 11 new tests, including a real
worldgen-level proof that a stadium gets a real sports org with a
real hired athlete. See CLAUDE.md's two-hundred-and-thirty-fourth
standing rule.

### Recurring "main characters" across the political role (closes task #148)
`mainCharacters.js` (task #10) already answered "who holds power here
right now" for four real roles per community -- criminal, political,
religious, business -- with no concept of PERSISTENCE: whether the
current holder has held the role before, lost it, and come back.
**Checked directly, role by role, before building anything**: only
political has a real transition event to read. `politics.js#runElections`
emits a real `election_closed` naming the real winner, and
`control.js#attempt` emits a real `takeover_succeeded` that installs a
seizing tribe's head as `organizations.leader_id` -- the literal
mechanic behind Act 2's "capital retake." Criminal (`authority.holderOf`
recomputes live every call, no discrete event), religious and business
(neither `leader_id` has ever been changed by anything since
generation) have none, declared rather than invented around. Both real
political events land in `worldState.events`, the full unfiltered log
-- `historicalRecords` only keeps `severity: 'high'`, and
`election_closed` is `'medium'`. `server/recurringCharacters.js`
reads that log for the government covering a community, reports the
full transition history, detects a genuine comeback (the current
holder's own id already appears in an earlier reign, read from the
log rather than inferred), and composes the most recent former
holder's own current standing with the real `influence.js#influenceRatingOf`
reader (task #150) rather than a second metric. `GET /api/communities/:id/
political-history`, same honest-`null`-absence posture as
main-characters. 12 new tests, including a real end-to-end proof
through `control.js`'s own takeover mechanism. See CLAUDE.md's
two-hundred-and-thirty-fifth standing rule.

### Real congregation size/membership + Catholic parish-size data (closes task #153)
A religious order founded with a real leader and zero real members
was still a shell -- `membership.memberCount` would have read 0 for
every religious order this engine has ever generated, because nothing
had ever called `membership.joinOrganization` for one. The real gap
behind it, already named in this file's own prior round and closed
here: `world-layer/imports/religionImport.js` carried `adherents`/
`population` only, no real per-county congregation COUNT, which the
U.S. Religion Census also publishes in every edition.
`toCongregationSizes` turns a real adherent count and a real
congregation count into a real average size per tradition -- a ratio,
never the raw underlying counts (this source is redistribution-
restricted). Two real, cited national figures carry the common case,
since this environment cannot reach the live source: Faith
Communities Today's 2020 median (65 regular participants, Hartford
Institute) for most traditions, CARA's 2010 "Changing Face of U.S.
Catholic Parishes" average (3,277 registered parishioners) for
Catholic specifically. `worldgen.js` now draws real congregation
members from a founded order's own community -- residents whose own
drawn religion is not irreligious -- up to that target, bounded by the
real eligible pool. Most generated communities are far smaller than a
real congregation's catchment, so membership here honestly means
"every eligible real resident joins," reported on the organization
rather than hidden. 12 new tests. See CLAUDE.md's
two-hundred-and-thirty-sixth standing rule.

### Italian-American organized crime (La Cosa Nostra) + real cartel-subset splits (closes task #161)
A real, standalone reference module -- not forced into
`namedGangPacks.js`'s per-city-faction shape, since both halves here
are national (the cartels, cross-border) organizations, and the real
fact worth keeping for the cartels is specifically an internal split
or leadership transition rather than a city's named gang. La Cosa
Nostra's real NYC "Five Families" (Bonanno, Colombo, Gambino,
Genovese, Lucchese) are confirmed currently active against a real
October 2025 federal case -- FBI Director Kash Patel named four of
the five directly, and an FBI supervisor called the mob "alive and
well" in New York City. Four more well-documented historical families
outside New York (Chicago Outfit, Philadelphia, Patriarca/New
England, Detroit) are carried at an honestly lower confidence tier,
since this round only re-confirmed the NYC families' current activity
directly. Three real cartel splits, each a different real shape:
Sinaloa Cartel's Los Chapitos vs. La Mayiza civil war (the real July
2024 El Mayo handover, open conflict dated 9 Sept 2024); the Gulf
Cartel's older Los Metros/Los Rojos fragmentation into Los Escorpiones/
Los Ciclones, with the real disagreement between sources on how the
latter two relate carried rather than smoothed over, and InSight
Crime's own finding that the Gulf Cartel "no longer exists as a
unified organization"; and CJNG's real leadership transition after El
Mencho's 22 Feb 2026 death, with his named successor's "supreme
leader" status carried as contested, per InSight Crime's own dispute
of that framing. Reported, not wired to any mechanic -- confirmed by a
direct scan that no generator file references it, and that it never
reads `npc.ethnicity`/`npc.ancestry`/`npc.religion`. 10 tests. See
CLAUDE.md's two-hundred-and-thirty-seventh standing rule.

### Real GRYD-style gang-intervention program data (closes task #162)
A multi-field descriptive fact, not a scalar, so it was deliberately
left out of an earlier round that built everything else statistics.js
can hold -- closed now the same way task #161's organized-crime
reference module was: a flat, real, cited reference table, reported
and read by nothing that decides an outcome. A real correction made
this round: GRYD's earlier-cited FY2023-24 budget (~$12.9M) was
wrong -- Los Angeles's own City Administrative Officer reports the
real figure as $41,373,869. GRYD's effectiveness claims are carried
as self-reported-only, with the real, genuinely disagreeing figures
(44%/45%/56%/27%, depending on year and office) kept separate rather
than averaged, plus a real causation caveat from the LA Times (via
ABC7) noting the citywide decline tracks a broader national trend.
Cure Violence/CeaseFire's Chicago implementation carries the opposite
picture on purpose: real independent evaluation (the 2008 Skogan
study) found genuinely mixed results -- significant in only one of
seven neighborhoods, no significant gang-homicide difference at all
-- plus its real documented funding instability and 2021
discontinuation, rather than a smoothed-over success story. Reported,
not wired to any mechanic, confirmed by a direct scan that no
generator file references it. 10 tests. See CLAUDE.md's
two-hundred-and-thirty-eighth standing rule.

### TPS/H-1B/other named real visa categories (closes task #172)
`migrationPathwayPacks.js`'s own six-value classification (family-
sponsored, employment-based, refugee-asylee, ...) now has a deeper,
additive layer naming the specific real program where one is
well-documented enough to name directly: Temporary Protected Status
(TPS), H-1B/employment-based (EB) visa categories, the Cuban
Adjustment Act of 1966, and the U.S. Refugee Admissions Program
(USRAP). A real correction came out of checking fresh rather than
trusting this module's own earlier comments: TPS is not a stable
designation, and the administration seated January 2025 has
terminated it for 13 countries as of a 22 Oct 2026 Congressional
Research Service report. Haiti's TPS (the Supreme Court ruled 25 June
2026 the administration may end it), Venezuela's 2021 TPS (ended 7
Nov 2025) and Honduras's TPS (terminated effective 8 Sept 2025) are
all carried as terminated, reversing what this module's own earlier
entries said; El Salvador's TPS is the one holdout still active. The
separate CHNV (Cuba/Haiti/Nicaragua/Venezuela) humanitarian parole
program is also terminated. Every entry carries its own real status
and this round's check date rather than being written as a timeless
fact. 9 new tests. See CLAUDE.md's two-hundred-and-thirty-ninth
standing rule.

### Idle-time-driven drug-dealing ramp-up + addiction relapse during collapse (closes task #174)
Two real gaps, neither needing a new mechanic. `drugTrade.js
#runStreetDealing`'s street-level dealing risk was a single flat
constant with no real-world signal in it at all; it now scales
between 1x and the real, already-cited `crime.IDLE_YOUTH_WEIGHT`
(1.14) by the real idle-population share of the dealer's own city --
reusing `recordedMedia.idlePopulationOf` exactly as that file's own
header had already proposed, rather than inventing a broader idle
measure. A gang soldier/associate can never be "idle" themselves
(`crime.isIdleYouth` excludes anyone with any real organization
membership), so this is a real test of the surrounding population,
not of the dealer. Verified with a boundary-draw mutation check: the
identical dealer, at the identical seeded tick, sells only once moved
into a real high-idle city.

Separately, `tick.js#applyConditionStress` already applies a real,
chronic per-tick stress load for poverty, unemployment and
homelessness -- feeding this engine's real, pre-existing but never-
engaged `self-medicating`/`harmful`-habit mechanic in `behavior.js`.
It had never read what AREA a resident lives in: a real lawless
community (`authority.writOf`'s own regime, the identical "collapse"
`corruption.runCollapseLooting` already reads) added no stress at
all for residents it didn't name in a specific event. A fifth real
condition, `DAILY_COLLAPSE_STRESS`, closes it -- calibrated the
identical way the other four already are, so a housed lawless
resident settles near 50 and a homeless one near 90, crossing the
real self-medicating threshold (60) for the compounded cases real
disaster-behavioral-health literature describes, not uniformly for
everyone in a lawless area. 14 new tests across two files. See
CLAUDE.md's two-hundred-and-fortieth standing rule.

### Community anti-crime patrol organization + "variable success" vs. drug dealers (closes task #175)
A new, generic `orgArchetypes.js` entry -- `'community anti-crime
patrol'` -- for the task's own real-world precedent, researched fresh
rather than assumed. The Nation of Islam's 1988 "Dope Busters" housing-
project patrols are real and well documented: unarmed foot patrols
that visibly suppressed street dealing, scaled into multi-city paid
contracts, and also drew real police friction and a 1995 federal
contract termination -- a genuinely variable outcome, not a clean win.
The Black Panther Party's local chapters are independently documented
confronting the same "underworld economy." Checked and NOT found: any
real case of a Hebrew Israelite group running comparable anti-crime
patrols -- a real negative, declared rather than invented, so this
archetype is calibrated on NOI/BPP only. Founded one per community,
opt-in (`config.antiCrimePatrols`). `drugTrade.
antiCrimePatrolSuppressionFor` makes "variable success" a real
mechanic: a founded patrol's own live power against the dealer's own
gang's live power, as a ratio -- no patrol, or a weaker one, stops
nothing; one that outweighs the gang suppresses most of it. 8 new
tests across three files. See CLAUDE.md's two-hundred-and-forty-first
standing rule.

### Music split into six real instrument-family skills + Grammy genre Fields; art confirmed already real (3 Dec 2026)
By direct instruction, not the numbered backlog: "art... a scale that
can improve... incorporated with the Hawkins scale," then "music,
instruments, all different type of musics," then "do whatever makes
the game most specific." Art needed nothing new -- `gifts.js`'s
Hawkins mastery mechanism already reads every skill including `Art`
and `Construction`, and `occupations.js` already has `architect`
(Construction) and `entertainer` (Art).

Music was the one real gap. One flat `Music` skill is now six real
ones in `traits.js`/`gifts.js` -- `Chordophones`, `Aerophones`,
`Membranophones`, `Idiophones`, `Electrophones` and `Vocals` -- one
per real sound-production family from Hornbostel & Sachs' 1914
instrument classification (still ethnomusicology's standard), plus
voice, which that taxonomy explicitly excludes from "instrument."
Each is Hawkins-calibrated automatically, same as every other skill.
Doubling the vocabulary with no matching occupation broke a
pre-existing guard in `test/occupations.test.js` ("aptitude moves
which job somebody gets") -- fixed for real with six new tier-3
occupations (`stringMusician`, `windMusician`, `drummer`,
`percussionist`, `electronicMusician`, `vocalist`), sourced to BLS SOC
27-2042 (Musicians and Singers).

Genre ("all different type of musics") is reported, not a seventh
Hawkins skill -- nobody is born with an innate gift for country music
specifically. RIAA does not publish a genre-revenue breakdown at all
(checked directly against its own current reports); the real, current
vocabulary is the Recording Academy's own live category page -- eleven
genre Fields plus General, the structure the Academy consolidated to
in 2024. `server/musicGenres.js#genreFieldFor` reads those eleven,
live, `null` for anyone not a real musician; `GET /api/entities/:id/
music-genre-field` exposes it. See CLAUDE.md's two-hundred-and-
forty-second standing rule for the full research trail, including the
genre data sources checked and deliberately not used.

### Youth recruitment competition -- positive orgs vs. gangs reaching idle youth first (closes task #176)
Two existing, independent passes -- gangs recruiting idle youth
(`recruitment.runChaosRecruitment`) and families/tribes taking over
real schools/parks/stadiums to occupy them
(`youthPrograms.runYouthProgramTakeovers`, task #169) -- never once
read each other, so a community under full positive program control
recruited for a gang exactly as fast as one with no program at all.
A real external effectiveness number was checked and deliberately not
borrowed (task #162's own `gangInterventionPrograms.js` already found
every such figure self-reported-only or of mixed independent
significance). The fix reuses `drugTrade.antiCrimePatrolSuppressionFor`'s
own real "two competing forces, ratio of power" shape:
`youthPrograms.youthProgramSuppressionFor` weighs every family
currently holding a real youth-program takeover here
(`familyTraits.cohesionOf`, rescaled onto the same 0-100 band
`organization.power` uses) against every real gang's own live power
actually present, and `runChaosRecruitment`'s chance scales by
`(1 - suppression)` -- unchanged where no real program exists, and
measurably lower where one actually does. 10 new tests, including a
real mutation-style comparison proving it does something. See
CLAUDE.md's two-hundred-and-forty-third standing rule.

### Open-air drug markets + illegal gambling houses as emergent collapse-era landmarks/activity (closes task #177)
Neither real phenomenon has a per-city data source this project could
import -- both are hyperlocal and often temporary, the same honest gap
that already made `crimeHotspotPacks.js` a two-city exception rather
than a national one -- so both readings are emergent, derived live
from substrate this engine already has. `server/collapseMarkets.js`'s
`openAirDrugMarketIn`/`illegalGamblingHouseIn` designate a real
vacant/condemned property (task #47) in a real `authority.writOf`
lawless community, provided a real gang operator
(`drugTrade.gangOf`/`membership.gangTierFor`'s own soldier/associate
floor) is actually there -- holding a real substance for the
drug-market reading, present at all for the gambling-house reading.
Several real candidates resolve by worst condition first. Never
stored; a site that stops qualifying is simply not reported next call.
`GET /api/communities/:id/open-air-drug-market` and `GET
/api/communities/:id/illegal-gambling-house` expose it. 11 new tests.
See CLAUDE.md's two-hundred-and-forty-fourth standing rule.

### Turf wars over drug markets/gambling/taxation (closes task #178)
Checked directly before building: `server/groupFights.js` (task #117's
own real group-combat resolver) had never been called anywhere in the
engine outside its own test file, so this is the first real trigger,
not an extension of existing ones -- a correction to this task's own
brief, recorded in CLAUDE.md rather than smoothed over.
`server/turfWars.js` finds whichever of three real, independent stakes
-- the one real open-air drug market, the one real illegal gambling
house (both `collapseMarkets.js`, task #177), or real taxation rights
(two distinct real factions each holding their own `territory_blocks`
row, a condition `authority.holderOf`'s own strongest-wins logic never
prevented) -- currently has two or more real rival gangs behind it,
and lets the two strongest fight it out through
`groupFights.resolveGroupFight` at a rate scaled by
`recruitment.BASE_RECRUITMENT_RISK` and the community's own real
danger score. No second ledger: the losing side's reduced real
presence is read back automatically by every existing "who holds this"
check. Also fixed in the same round: `collapseMarkets.js`'s own
`residentsOf` was missing the real imprisoned/hospitalized exclusion
its sibling presence-checks already require. 9 new tests. See
CLAUDE.md's two-hundred-and-forty-fifth standing rule.

### Enclave-area reporting + displaced population + NPC travel abroad, plus touring missions (closes task #179)
Three real comparisons nobody had made yet, over substrate that
already existed, plus a live follow-up instruction built in the same
round. `server/enclaves.js#enclaveProfileFor` is a real location
quotient -- a community's share of a group divided by that SAME
group's share of the real city around it, across the ethnicity/
religion/language dimensions `demographics.compositionOf` already
measures -- never a single invented "is this an enclave" cutoff.
`migration.js#displacedResidentsOf`/`displacedResidentShareFor`
compare a resident's own real birth community (`births
.birthCommunityOf`, already built for the birth-rate statistic)
against where they live now. `travel.js#isAbroadJourney` compares two
cities' own real regions' `countryKey` -- this file was already
region-blind by construction, so a cross-region journey already
worked mechanically the moment two real regions existed in the same
world; only recognising the trip as "abroad" was missing.
`beginJourney` now carries a real `abroad` flag, computed once at
departure. `GET /api/communities/:id/enclave-profile` and `GET
/api/communities/:id/displaced-residents` expose the first two.

By direct instruction ("hit the different type of towns... small
town, country town, lake town, river town... a state, a country...
different cave"): five real touring missions, not six or seven -- two
real merges this engine's own geography does not distinguish, named
rather than silently duplicated. Small/country town collapse onto one
relative classification (a city's real population against the
world's own median, the same relative discipline `areaStats
.povertyLine` already uses). State/country collapse onto the one real
geographic layer beyond a city -- a region's own real `countryKey`,
read through `isAbroadJourney`. `lake_town`/`river_town`/`cave` are
each a real, already-registered landmark category. One shared
`missionVariety.js#offerTouringMission` finds the real nearest other
city that qualifies, the identical selection rule `offerNomadicMission`
already uses; five named wrappers call it. 22 new tests across all
four pieces. See CLAUDE.md's two-hundred-and-forty-sixth standing
rule.

### Full real military rank/branch taxonomy -- Army/Navy/Air Force/Marines/Coast Guard (closes task #180)
`orgArchetypes.js` had exactly one `type: 'military'` archetype
before this round, `paramilitary`, explicitly "not the state's" --
there was no real, named STATE armed-forces branch anywhere in this
engine, a bigger absence than "no rank ladder" and closed first.
`server/militaryRanks.js` is a real, cited reference table for the
five branches the task names (the Space Force is real too and
deliberately absent) -- 9 real enlisted grades and 10 real officer
grades per branch, with Army/Air Force/Marine Corps sharing one real
officer ladder and Navy/Coast Guard sharing a different one; real,
disagreeing warrant-grade ranges per branch (Army/Marine Corps W1-W5,
Navy W2-W5, Coast Guard W2-W4 only); and each branch's one real
senior-enlisted-advisor billet carried as data, never an assignable
grade. Two stale assumptions were corrected before any code used them
(the real 2024 rank-naming event was the Space Force's, not the
Army's; the real Navy rating-title reversion was 2016, not 2023), and
one real current change is carried (the Air Force's 2024 Warrant
Officer reinstatement).

Five new `orgArchetypes.js` entries (`army`, `navy`, `air force`,
`marine corps`, `coast guard`) are named exactly as
`militaryRanks.BRANCHES`'s own keys, so `organization.archetype`
(already set by `found()`) IS the real branch identifier --
no second `branch` field invented. A new `enlisted` occupation
(`occupations.js`) is `officer`'s own real complementary post, one
tier below. `membership.militaryRankFor(worldState, organizationId,
entityId, tick)` mirrors `gangTierFor`'s own shape to return a real,
live rank title from real employment and real tenure
(`YEARS_PER_GRADE`, flagged interpretive the same way `travel.js`'s
historical pace constant is -- no document gives a real promotion
timeline), capped at each branch's own real grade ceiling. No new API
route -- pure data and mechanism, read live by a future caller. 13
new tests. See CLAUDE.md's two-hundred-and-forty-seventh standing
rule.

### Collapse-era military/elite bunker-prep lore + returning members who become targets (closes task #181)
`GOVERNMENT_RETURN_LORE.md`'s own §3 had already deferred bunkers to
this task by number -- checking that first turned "build a bunker
mechanic" into "compose three real substrates that had never been
read together." `server/bunkerPrep.js#bunkerProfileFor` reports a
real property's own `locked` state (task #100), its real unequipped
`food`/`water`/`medicine`/`protection`-category stockpile (`items.js`'s
own §26 categories), and whether any real occupant has ever held a
real `officer`/`enlisted` post at one of the five real military
branches (task #180) -- three real facts, never an invented "how
prepared is prepared enough" score.

"Elite" needed no new field: tasks #188/#192/#193 (the politician/
elite narrative, elite mega-corporations) are confirmed still
unbuilt, and a property's own occupants' real net worth is the one
existing "elite" signal already on hand. "Returning members" is a
structural fact, not a new timestamp -- `returningMembersOf` names
every living entity whose MOST RECENT real branch employment record
has ended, read entirely off facts the schema already carries, the
same reason `economy.endEmployment` never got an `end_tick` column.
"Who become targets" is proven directly against `crime.js`'s own
existing per-community wealth-based victim selection -- a returning
member with real net worth is run through a real seeded series of
`runDeprivationCrime` ticks and the real theft it eventually records
names them as the victim, never a second, invented targeting
mechanism. New `GET /api/properties/:id/bunker-profile`, `GET
/api/returning-military-members` routes and a new
`returning_military_members` community statistic.
`dev-docs/BUNKER_PREP_LORE.md` holds the narrative half, same
nothing-in-server-reads-this posture tasks #108/#131's own lore files
already hold. 15 new tests. See CLAUDE.md's two-hundred-and-
forty-eighth standing rule.

### Mass-casualty aversion norm + real community word-of-mouth consequence of mass death (closes task #183)
`server/groupFights.js#resolveGroupFight` already computed a real
per-loser `outcomes` array (`{entityId, severity}`) every time a group
fight resolved, and discarded it the moment the function returned --
the exact "built, correct, and dropped on the floor" shape the
eighteenth standing rule already named in a different file.
`server/massCasualty.js` is the real aggregation step: two or more
real deaths from the one real fight (the plain reading of "mass," not
an invented one) now writes a real `massCasualtyEvents` row, applies
`crime.js`'s own existing `WITNESS_STRESS` constant (now exported
rather than reinvented) to every real, living, `status === 'active'`
resident of the real community it happened in -- the same resident
filter `areaStats.residentsOf` already uses, so a hospitalized
survivor correctly does not count -- and records a real
`entity_knowledge` row for each of them, picked up by `media
.runWordOfMouth`'s existing relationship-graph propagation rather than
a second spreading mechanism.

`aversionFor(worldState, communityId)` is the real norm: the
community's own cumulative real deaths from these events as a share of
its own real current population, capped at 1 -- a ratio against the
world's own numbers, never an invented absolute, the same discipline
`areaStats.povertyLine` and `membership.gangMembershipRate` already
hold. It lowers `motivation.js`'s `safety` need satisfier by that
fraction, never `keys.resolveAggression` -- the fortieth standing
rule's own precedent for `crimeHotspotWeight`, held again here rather
than risking the seventeenth standing rule's four-attempt calibrated
escalation threshold a second time. No time-decay was added, the same
restraint `heat.js` already states for itself. New
`mass_casualty_aversion` community statistic. 14 new tests, including
a real group-fight integration test built on equal-sized 40-vs-40
sides so the fight's own bounded mob-size edge nets to zero and skill
alone decides the outcome. See CLAUDE.md's two-hundred-and-
forty-ninth standing rule.

### Animal companions -- dogs and other controllable animals for defense/companionship (closes task #186)
No per-animal entity existed anywhere -- the zoo-escape mission (task
#135) is a property-hazard event with no animal count or type, the
hunting mission (task #133) gates on an abstract `raw_meat`
production item, and the fifty-first standing rule's own research
round had already declined to build a real FAO livestock/IUCN
wildlife dataset. `server/companions.js#adoptCompanion` closes the
real, narrower gap this task actually asks for: a companion is an
ordinary real item, the identical shape `vehicles.js`/`media
.js#WALKIE_TALKIE_ITEM` already established -- `dog`/`cat` register
under the real, previously-unused §26 `livestock` category, carry-
capacity-gated (task #34) and given already equipped, the same real
precedent `roguePolice.js`'s own officer firearm issuance already
sets.

Defense is the individual-scale sibling of `heists.targetDefenseOf`
-- `crime.js#runDeprivationCrime`'s own deprivation theft never had a
victim-side resistance term before this, and `deterredByCompanion`
gives a real, moderate, flagged-interpretive chance that a real
equipped dog turns a theft away (a cat never does -- no documented
guard function). Deliberately kept out of `keys.resolveAggression`
again, the fortieth standing rule's own precedent held a third time.
Companionship folds into `motivation.js`'s existing `friendship`
satisfier as a real floor via `Math.max`, never a ceiling and never
averaged against trusted-relationship count. New
`companion_animal_ownership_rate` community statistic and a new
`adopt-companion` player verb, confirmed live through the real
dispatcher. 18 new tests across `companions.js`, `crime.js` and
`motivation.js`. See CLAUDE.md's two-hundred-and-fiftieth standing
rule.

### Real government department/agency depth -- fire, EMS, parks (closes task #187)
All twenty spec documents name no real department or agency
taxonomy, the identical discipline `orgArchetypes.js`'s own header
already holds for every entry -- so there was nothing to implement
from. What checking first actually found was narrower: `fire-station`/
`ems-station`/`ranger-station` landmarks all collapsed onto the exact
same single civilization/region government organization
`worldgen.js` already assigns to the seat of government itself --
measured directly, a firefighter, a paramedic and a park ranger were
literal coworkers of the head of state. Three real, universally-
documented municipal department kinds close it --
`'fire department'`/`'emergency medical services'`/`'parks and
recreation department'`, all `type: 'government'`, `reach: 'city'` --
founded lazily per city, reused for every later station the same city
places, opt-in (`config.civicDepartments`, default `false`) the same
posture `nationalGuard`/`prisonStaffing` already hold.

Three deliberate scope boundaries: `hospital`/`library`/`school`/
`job-corps-center` already have their own distinct `CITY_INSTITUTIONS`
organizations (task #69) and stay untouched; `government-building`/
`university` have no obviously distinct real municipal-department
identity and stay on the generic operator; `military-base`'s own
existing comment already calls its generic operator deliberate, a
prior decision this round does not reopen. No new statistic and no new
player verb -- this closes a structural fact about who operates a
place, not a new measurable rate or player action. 3 new tests
extending `test/worldgen.test.js`. See CLAUDE.md's two-hundred-and-
fifty-first standing rule.

### Politician/elite collapse narrative -- disappearances, family splits, cover stories (closes task #188)
`server/politicalElites.js` closes the collapse-era elite-disappearance
narrative with three real mechanisms, every one a direct reuse of an
already-built system rather than a new one. `disappear` validates a
real politician (a government leader seat or a real `politician`
employment record), sets the honest fifth real `npc.status` value
(`'missing'`, on the same free-text precedent `disposition.js`'s own
`'captive'` already set), and vacates whatever real leader seats they
held through a small loop deliberately duplicated from --- never
shared with --- `succession.js#settleEstate`'s identical loop, because
the rest of that function is death-specific in ways that would
misdescribe someone merely missing. The public gets a seeded, generic
cover story through `media.broadcast` (no real named politician or
party); the entity's own real family, read off `family_memberships`,
gets a distinct true fact written directly through
`worldStore.addKnowledge` --- two different `fact_content` strings on
the same `entity_knowledge` table so the lie and the truth never
dedupe into one spreading fact.

`familySplitFor` rolls each real family member's own seeded chance to
flee to a different real community, picked the same lightweight way
`characterCreation.js#resolveCommunity` already picks one for
cross-world placement, and moves them with `migration.relocate`
(`migrationType: 'forced'`). `joinCommunityOrg` reuses
`membership.joinOrganization` directly for a disappeared politician
re-emerging inside an ordinary community organization. 10 new tests
(`test/politicalElites.test.js`). See CLAUDE.md's two-hundred-and-
fifty-second standing rule.

### Real elite mega-corporations -- owning families, stockholders, security staff (closes task #193)
`organizations.type` has had a real, distinct `corporation` value
since the schema's own comment was written, and nothing anywhere in
`server/` had ever generated one --- every mega-employer landmark
(`distribution-center`/`industrial-plant`) was `type: 'business'`
instead, with no real founding leader, a gap `worldgen.js`'s own
comment on that branch had already named and declared future work.
`server/eliteCorporations.js` closes it: a real `type: 'corporation'`
organization, owned by a real resident (`founder_id`/`leader_id`),
whose own real family and any handed-in outside residents each invest
a real fraction of their own real savings through `investments.js` ---
the real, already-built stake mechanism, unused until now --- never a
second, invented ledger. `ownershipOf` reports the live family-vs-
outside stake split, computed, never stored.

"Security staff" needed one real occupation this taxonomy did not
have: `securityGuard` (BLS SOC 33-9032 "Security Guards"), distinct
from `guard` (correctional-officer-specific) and `surveillance`
(gambling-floor-specific), added to `landmarks.js`'s own
`distribution`/`plant` crews and hired the ordinary way through the
existing institution-staffing pass. Opt-in (`config.eliteCorporations`,
default `false`): off, every mega-employer landmark falls straight
through to the exact unchanged generic `type: 'business'` path. 12 new
tests (`test/eliteCorporations.test.js`), plus 2 extending
`test/occupations.test.js`/`test/landmarks.test.js`. See CLAUDE.md's
two-hundred-and-fifty-third standing rule.

### Elite/corporate-owning families restructure and retake major markets post-collapse (closes task #189)
Both headline verbs needed zero new mechanism code, checked directly
rather than assumed. "Loss" is already fully generic:
`succession.js#settleEstate`'s own vacate-posts loop nulls ANY
organization's `leader_id` on its holder's death, with no special
case for a corporation. "Retake" is already fully generic too:
`control.js`'s organization-scale seize unconditionally overwrites
`leader_id` on any successful takeover, for any organization type,
and `occupations.js`'s own `DEFINING_POST` map had already said a
corporation composes correctly with no changes needed.

What is genuinely new is two small functions in
`server/eliteCorporations.js`: `displacedFrom` is a live, computed
read reporting whether a corporation's current leader still belongs
to the family that founded it; `restructure` is the one real write ---
the founder and their real family members re-invest whatever real
CURRENT savings they actually have left, reusing the same investment
mechanism founding itself already uses, never a second one.
`missionVariety.offerRetakeMission` is the discoverability wrapper,
the same shape task #124's org-expansion mission already established
--- anchored at one of the displaced corporation's own real operated
properties, pointing at the real, already-existing takeover verb. 19
new/extended tests (`test/eliteCorporations.test.js`,
`test/missionVariety.test.js`), plus a 129-test sanity sweep across
`control.test.js`/`missionTriggers.test.js`/`actions.test.js`, all
green and none touched by this round's code, confirming rather than
merely asserting the "zero new mechanism" claim. No new API route.
See CLAUDE.md's two-hundred-and-fifty-fourth standing rule.

### Seedless/patented-seed agribusiness control + fishing restriction/taxation (closes task #190)
Two real, separately-sourced restrictions, kept as two real holders
rather than one invented abstraction. Seed patents are the real,
cited shape *Bowman v. Monsanto Co.* (569 U.S. 278, 2013) already
established: continued planting of a patented crop requires either
real employment at the patent-holding corporation, or a real, paid
licence. Fishing restriction/taxation is the real, documented shape
every U.S. state's own licensing scheme already takes, scoped to the
restricting government's own real jurisdiction.

`server/agribusiness.js`'s `canHarvestCrop`/`canHarvestFish` compose
`produce.js#canHarvest` directly rather than duplicating its real
occupation/tier/skill gates, and both return its own unchanged result
whenever nothing has ever patented that crop or restricted that
government's fishing --- which is every world generated before this
file existed. No new opt-in flag was needed: the gate is a no-op by
absence of data. Both royalty/fee payments reuse the identical
claim-before-pay, shortfall-becomes-debt ledger shape
`fiscalPolicy.issueTicket` already established for an unpaid civil
fine. `engine.js#canHarvest`/`.harvest` route the real crop/fish names
through this file instead of `produce.js` directly, so the existing,
already-player-facing `harvest` verb (task #133) becomes patent/
restriction-aware with zero changes to its own interface --- confirmed
a no-op for every pre-existing world by running the full suite
unchanged before adding a line. Four new leader-gated player verbs
(`patent-seed`, `purchase-seed-license`, `restrict-fishing`,
`purchase-fishing-license`) reuse the identical authority gates this
engine already holds for an organization-led act. 25 new tests
(`test/agribusiness.test.js`). See CLAUDE.md's two-hundred-and-
fifty-fifth standing rule.

### Elite/corporate wiretapping once phone lines are restored (closes task #191)
A real tap on the already-real telephone fixture (task #134), never a
second communication mechanic. `server/wiretapping.js`'s
`isElitePower` is the one new authority gate beyond the existing
camera precedent (task #123) --- real, cited history (the 1975-76
Church Committee's own findings on NSA/FBI domestic wiretapping;
*Hepting v. AT&T* and the Snowden-era disclosures over AT&T's real
"Room 641A" cooperation with the post-9/11 NSA program) shows
wiretapping power concentrating with the state and large institutions,
so installing one requires actually leading a real government or
corporation --- an ordinary resident holding the device is refused
outright. Installed on the TARGET's own line with deliberately no
ownership check, the same intrusion-half reasoning disabling a
camera already carries.

The interception replicates `media.sendMessage`'s own real channel
logic read-only, via its own exported helpers, rather than guessing
which channel a call used. `engine.js#sendMessage` calls the real
interception immediately after every call succeeds, so a tapped call
reaches the wiretapper as a second, real knowledge row --- degraded a
second time by the same real distortion figure the telephone channel
itself already borrows, never a clean transcript. No new opt-in flag
needed: the gate is a no-op until a tap is actually installed, confirmed
by running the full suite unchanged first. Two new player verbs
(`install-wiretap`, leader-only; `remove-wiretap`, open to any
citizen). 20 new tests (`test/wiretapping.test.js`). See CLAUDE.md's
two-hundred-and-fifty-sixth standing rule.

### Discovery of elite secret meetings/bunkers + elite NPCs running their own internal missions (closes task #192)
Pure composition, near-zero new mechanism --- both headline asks
already had a home waiting for exactly this caller.
`server/eliteOperations.js`'s `ELITE_ORG_TYPES` reuses `wiretapping.js`'s
own government/corporation distinction, and `secretBunkerOf` composes
two already-real checks: a property the organization operates that is
both locked (task #100) and actually stockpiled (`bunkerPrep.js`'s own
real measure, task #181) --- never a new "is this a bunker" flag.

`holdSecretMeeting` calls `meetings.hold` directly, unchanged --- the
exact successor `meetings.js`'s own header had already named ("until
something calls it for an NPC, this is a player verb"). The only new
state is `worldState.secretMeetings`, one record per real meeting, so a
later discovery check has something real to find. `assignInternalMission`
calls `leadership.directMission` directly, also unchanged --- that
function's own real authority check ("does the leader lead this
organization") was already written to accept an autonomous caller, not
only a player. `runEliteOperations` runs once per tick inside the
already-locked Security phase, the identical precedent the chaos-
recruitment and turf-war passes already established --- not a twelfth
tick phase.

Discovery is a thin wrapper over `espionage.sendSpy`'s own real
deep-infiltration stance, never a second intel system: it adds one
field, `report.secretActivity`, naming the organization's most recent
real secret meeting or mission, only once the spy complied and went
undetected. Three new player verbs (`hold-secret-meeting`,
`assign-internal-mission` --- leader-only; `discover-secret-activity`
--- citizen/leader). 17 new tests (`test/eliteOperations.test.js`). See
CLAUDE.md's two-hundred-and-fifty-seventh standing rule.

### Gas/fuel restoration mission + real gas-station reopening (closes task #194)
A design constraint respected rather than a gap closed: `vehicles.js`'s
own header is explicit that `fuel` is `origin: 'remnant'` by design ---
no refinery or production chain exists in this engine, so no per-tick
fuel-production loop was built to answer this task's own title. A
derelict `gas-station` is already fully searchable for its own real
discovery pool with no mission needed at all.

The real gap, found after checking two other mechanisms first: every
retail landmark (`gas-station` among them) gets no real operator at
generation at all, unlike `train-station`/airport/art-museum/
zoo-aquarium. `businesses.foundBusiness` gained an optional
`propertyId` that anchors a founder's new business to a real,
currently-unoperated landmark --- the identical `operating_organization_id`
field every hero landmark's own generation-time operator already
holds, refused outright rather than silently evicting a real existing
operator. `missionVariety.offerGasStationMission` reads the IDENTICAL
real precondition `offerBusinessMission` already reads, plus one real
fact that function has no reason to check: a real, un-operated
gas-station in the citizen's own city. "Restoring" the station means
restoring real access to a real site, not a resource this engine's own
design says was never going to flow again. 12 new tests
(`test/businesses.test.js`, `test/missionVariety.test.js`), plus a
real-dispatcher test in `test/actions.test.js`. See CLAUDE.md's
two-hundred-and-fifty-eighth standing rule.

### Technology-reemergence consequences broadened beyond media (closes task #195)
A direct grep found exactly three real consumers of
`technology.ERA_NAMES`/`media.eraReached` anywhere in this engine ---
`media.js` itself, `weapons.js`'s ammunition manufacturing, and
`ecosystemLinks.js` --- all three about communication or
manufacturing. Two real candidates for a non-media consequence were
checked and rejected first, both for sitting inside an already-
calibrated chain (`economy.productivityOf`'s four-modulator formula,
`keys.resolveAggression`'s escalation floor) that a fifth real
addition would have re-derived rather than extended.

`mortality.diseasePressure` was the real fit: it already compounds a
real CDC PLACES baseline and a real CDC/NCHS overdose rate
multiplicatively, and a technology-driven reduction in disease
mortality --- a real, well-documented 19th-century fact (germ theory,
antiseptic surgery, public sanitation) --- compounds in as a third such
signal the same way. The era chosen, `industrialization`, is the same
one `weapons.MANUFACTURING_ERA` already anchors on for a different real
reason that happens to land on the same historical period. A no-op for
every existing world and fixture, confirmed by running the full suite
unchanged first --- no civilization reaches an era it was never given.
4 new tests. See CLAUDE.md's two-hundred-and-fifty-ninth standing rule.

### Solar/generator-powered small vehicles -- golf carts, NEVs -- as a gas-independent vehicle class (closes task #200)
A real THIRD vehicle power-source model, not a second instance of
either of the two that already existed: fuel-dependent
(`car`/`motorcycle`/`scooter`/`boat`) and grid-electric
(`electric_car`/`autonomous_car`, task #109, remnant-only and refused
when the city grid is down). A golf cart/NEV is gas-independent like
the electric pair, but it is also real, producible mechanical work (a
basic DC motor, battery and simple frame, comparable to or simpler
than `scooter`), and the entire point of "solar/generator-powered" is
independence FROM the grid, not a dependency on it --- so it must never
be grid-stalled either.

`vehicles.NO_FUEL_VEHICLE_TYPES` (`[...ELECTRIC_VEHICLE_TYPES,
'golf_cart']`) answers the one narrower question `travel.js` asks
twice --- does this vehicle need a fuel item --- without touching
`isStalled`, which stays keyed on the unchanged, narrower
`ELECTRIC_VEHICLE_TYPES` alone, so `golf_cart` is structurally never
grid-stalled. `golf_cart` is a real `salvage.js` recipe
(`scrap_metal: 2, rubber: 1, wire: 1`), and its real daily range (80
km/day, flagged interpretive) is deliberately well below `scooter`'s
150 --- real NEVs are legally restricted to low-speed local roads in
most US jurisdictions. Does not build task #221's own, separate,
still-pending community-power-infrastructure gap. 11 new tests
(`test/vehicles.test.js`, `test/travel.test.js`). See CLAUDE.md's
two-hundred-and-sixty-first standing rule.

### Infiltrate-the-elite mission -- tech/food/military/any elite-linked operation (closes task #201)
The real mechanism already existed: task #192's
`eliteOperations.discoverSecretActivity` is already a real,
player-facing verb (`discover-secret-activity`) wrapping
`espionage.sendSpy`'s own `deep_infiltration` stance against a named
elite organization. What was missing was the mission that NAMES a
real target, the one thing every other real verb in
`missionVariety.js` already gets.

"tech/food/military/any" maps onto real, already-distinct substrate:
`tech`/`food` are deliberately the SAME real category,
`industrial-plant` (task #75's own generalisation); `military` is
`military-base`. `offerInfiltrateEliteMission` is the one real engine,
with four thin named wrappers --- the identical
`offerTouringMission`-plus-wrappers shape this file already uses for
"one mechanism, several named flavors." Never targets the sponsor's
own real organization. The duplicated spy-pool-resolution logic
`offerSpyMission` already had became a shared `spyPoolFor` helper
rather than a second copy. 11 new tests, each built on its own
isolated world rather than the shared singleton --- the identical
order-dependency risk task #194's own regression already taught this
project to design around rather than discover later. See CLAUDE.md's
two-hundred-and-sixty-second standing rule.

### Real teaming-with-the-elite path, alongside infiltrating them (closes task #202)
Reuses task #201's own elite-target resolution directly (renamed to
`eliteOperationPropertyFor`/`ELITE_OPERATION_TYPES` the moment a
second real consumer needed it), pointed at a cooperative real verb
instead of a covert one: `meetings.js`'s own `'form alliance'`
purpose, already real and already player-facing through
`call-meeting`, already wrapped once by `offerAllianceMission`.
Requires the target's own real `leader_id` to meet with --- the
IDENTICAL real gate `offerAllianceMission` itself already checks.
`offerTeamUpWithEliteMission`, with the same four named wrappers task
#201 already established. 8 new tests. See CLAUDE.md's
two-hundred-and-sixty-third standing rule.

### Informal utility-line hookup skill/business -- water, electric (closes task #203)
`gas`/`solar` are not real substrate here: `infrastructure
.INFRASTRUCTURE_TYPES` has no `gas` entry at all, and `solar` is task
#221's own, separate, still-pending round --- the identical exclusion
`infrastructureSabotage.js` already made for the mirror-image
mechanic. `water`/`electric` map onto the two real types this engine
has, through the already-real `occupations.postForInfrastructure`.

`infrastructure.repairInfrastructure` already existed and had never
been wired to a player verb --- the identical gap task #145 already
found for `failInfrastructure`. A real informal hookup buys skipping
the city's own real repair timer: one real, currently-employed
plumber or electrician does it now, for pay, rather than waiting.
`server/informalUtilities.js#performHookup` is the new module;
`informal-hookup` is the new player verb. The "business" half needed
no new code --- `missionVariety.offerBusinessMission` (task #128)
already covers founding one. `offerHookupMission` names a real failed
row of the matching type in the worker's own city. 14 new tests. See
CLAUDE.md's two-hundred-and-sixty-fourth standing rule.

### Positive aspects of chaos -- a real child's own play routine, and its real tie to no social media (closes task #205)
`behavior.js#seedRoutine` gave the real weekly `gathering` social habit
only to someone with a real `entityOrganizationMemberships` row ---
and `students.js` deliberately keeps enrollees out of that table, so a
child in this engine has never had `gathering`, or anything else,
ever. Gated on real age rather than on `npc.schoolEnrolled`
(`crime.IDLE_YOUTH_AGE_RANGE[0]`, read live so it can never drift from
where task #166's own idle-youth mechanic takes over for the older
half of the same question): a real, new, daily `play` schedule event
at home.

The real tie to "without social media" is checked live, every tick,
not baked in at seed time: `media.availableChannels` already answers
whether `social_media` is reachable in that child's own city, and the
habit is left pending rather than grown for as long as it is. New
`behavior.js#cityOf` helper; `motivation.js`'s own `friendship`
satisfier now also reads the real `play` habit, folded in by the same
`Math.max` discipline task #186's companion floor already
established. `worldgen.js` and `justice.js#release` now pass a real
age into `seedRoutine`. 12 new tests (plus a new `traitDrift
.EXERCISES.play` entry a pre-existing guard required). See CLAUDE.md's
two-hundred-and-sixty-fifth standing rule.

### Every nationality/religion/ethnicity represented among the real elite class (closes task #207)
The real gap was a missing REPORT, not a missing mechanism: checked
directly, nothing that decides who becomes elite (a real election's
own vote tally, `eliteCorporations.js`'s own real savings-based owner
pick) reads ethnicity, religion or ancestry at all. New
`eliteOperations.eliteMembersOf` is the real, deduplicated population
--- every real leader or member of every real government or
corporation --- fed into `demographics.compositionOf`, the same real
machinery every community's own composition figures already use. Four
new world-scoped statistics: `elite_ethnic_diversity`,
`elite_dominant_ethnicity_share`, `elite_religious_diversity`,
`elite_dominant_religion_share`. Deliberately a report, never a quota
--- making a demographic category decide who becomes elite would be
the literal thing §9 forbids. Null, not zero, with no real elite
population yet. 6 new tests. See CLAUDE.md's two-hundred-and-sixty-
sixth standing rule.

**Also found and fixed in this round, not caused by it:**
`recruitment.js#eligibleCandidates` never excluded a real member of a
DIFFERENT, rival gang --- so a long-running world could (and, once
this round's own id-shift finally produced the right population,
did) recruit the same person into two rival gangs at once, which
`groupFights.resolveGroupFight` then correctly refused to resolve a
fight for. Now excludes any real member of any OTHER real gang,
leaving every other real multi-membership case (a job alongside a
gang) untouched. 3 new tests in `test/recruitment.test.js`.

### Non-combat mission resolution paths -- stealth, diplomacy, intel (closes task #209)
Every mission resolved by self-declaration alone: `missions
.resolveMission` checked only that the caller held the mission and
named a real terminal status, with no tie at all to HOW it was
actually carried out. New `server/missionResolution.js` closes that
for three real approaches, each composing one pre-existing real
mechanism into a real success/failure signal rather than inventing a
second one: **stealth** and **intel** reuse
`espionage.espionageAptitudeOf`/`detectionChanceFor` directly on the
mission holder themselves (not through `espionage.sendSpy`, which
models a different question -- a leader directing a subordinate, and
explicitly refuses a sponsor sending themselves); **diplomacy** reuses
`meetings.hold` with `purpose: 'negotiate'`, the one real `PURPOSES`
entry with a genuine failure branch, resolving on whether
`keys.feelingToward` reads positive afterward. A detected covert
attempt or a negotiation gone cold resolves the mission `'failed'`,
never left `'accepted'`. Three new player verbs:
`resolve-mission-via-stealth`, `resolve-mission-via-intel`,
`resolve-mission-via-diplomacy`. Business leverage (debts, contracts,
blackmail) is explicitly deferred to task #212, the same way task
#203 deferred solar to task #221. `engine.js`'s own issuer-influence
bump, previously inline in its `resolveMission` wrapper alone, is now
a shared `bumpIssuerInfluence` helper used by all four resolution
paths -- the twenty-sixth standing rule's own contract-change
threshold, reached the moment a second real caller needed it. 8 new
tests in `test/missionResolution.test.js`, 4 more through the real
dispatcher in `test/actions.test.js`. See CLAUDE.md's two-hundred-and-
sixty-seventh standing rule.

### Real fight/wound-incapacitate/kill personnel directive (closes task #210)
A one-on-one combat encounter had exactly one of the three real
outcomes `disposition.js`'s own task #216 work already named:
`capture` IS "incapacitate." What was missing -- a real injury and a
real death reachable from a one-on-one fight -- already existed, real,
for GROUP fights only (`groupFights.hospitalize`/`mortality
.killEntity`, gated on a bloodlust-driven draw the winner has no say
over). New `disposition.directFight(worldState, { winnerId, loserId,
loserOutcome, directive, tick })` reuses those same two mechanisms
unchanged, now reachable from the winner's own declared intent
(`'wound'`/`'incapacitate'`/`'kill'`) rather than an undirectable
group-only roll. Deterministic once the fight itself is already won
-- the real uncertainty was already spent by `resolveContest`/
`resolveHold`'s own seeded draw deciding whether the loser is even
standing in front of the winner, the identical `CAPTURABLE_LOSER_
OUTCOMES` gate `capture` already used. `'wound'`/`'kill'` both record
a real `crime.js` `'violent'` incident, the same ledger
`groupFights.resolveGroupFight` already writes to. New
`['citizen','leader']` verb: `direct-fight`. 8 new tests
(`test/directFight.test.js`). See CLAUDE.md's two-hundred-and-sixty-
eighth standing rule.

### Honeypot-style social-engineering intel scenario (closes task #211)
Neither `espionage.sendSpy` (a leader directing a real subordinate
against a community) nor `eliteOperations.discoverSecretActivity` (a
named elite organization's own secret activity) answers what
"honeypot" names in its real, documented sense: using an existing
relationship's own trust to get somebody to give something up,
personally. New `server/honeypot.js#attemptHoneypot(worldState,
agentId, { targetEntityId, factType, tick })` builds none of the
relationship itself -- the real gate is `keys.feelingToward(worldState,
targetId, agentId)`, the identical question `meetings.js#trustDelta`
already asks for a negotiation, read here as "does the target already
feel positively toward the agent." The risk reuses `espionage
.detectionChanceFor` unchanged at its riskiest real combination
(`'close'`/`'deep_infiltration'`); `allureOf` is the one new
composite, the identical weighted shape `espionageAptitudeOf` already
holds, pointed at `social.Charisma`/`social.Persuasion`/`criminal
.Deception` instead of Stealth. A successful, undetected attempt
hands the agent the single most-confident real fact the target
personally holds (`worldStore.getKnowledge`), scaled through
`perception.receivedConfidence` the identical way `bluff.js`/`crime
.js` already scale a belief crossing between two people; a detected
attempt lowers real trust and writes the target a real memory,
never handing over anything. New `['citizen','leader']` verb:
`attempt-honeypot`. 8 new tests (`test/honeypot.test.js`). See
CLAUDE.md's two-hundred-and-sixty-ninth standing rule.

### Business leverage as a real mission tool (closes task #212)
`missionResolution.js`'s own task #209 header had already deferred
business leverage (debts, contracts, blackmail) to this task by name.
Two real, pair-specific levers already existed to compose rather than
invent: `loanSharking.js`'s real, gang-tier-gated debt
(`issueLoan`/`loansOwedBy`, a real creditor-debtor pair, unlike
`economy.individual_finances.debt`'s bare numeric column with no
creditor identity) and `worldStore`'s own real subjective
`entity_knowledge` store. "Contracts" is honestly closed by treating a
real loan itself as a contract rather than inventing a third
mechanism. New `missionResolution.js#resolveViaLeverage(worldState,
missionId, entityId, { targetEntityId, leverageType, tick })`: the
`'debt'` lever is a real outstanding/defaulted loan the actor holds
against the target (`loanSharking.loansOwedBy`, left uncollected --
leverage is the loan's mere existence, never its collection), and the
`'blackmail'` lever is a real fact the actor holds about the target at
`confidence_level >= 0.5`, the identical floor `crime.js` already uses
to call a fact `'known'`. A successful blackmail resolution raises
real fear (`bluff.raiseFear`, capped at `100 / bluff.FEAR_DELTA_DIVISOR`,
the same ceiling `intimidate`'s own full-belief fear delta already
holds) because blackmail is never covert; the debt lever raises no
fear, since a debt is a known, mutual obligation, not a sprung threat.
Deterministic once the real leverage already exists -- the
seventeenth standing rule's lesson, applied a fourth time rather than
grafting an uncalibrated chance onto an already-real signal. New
`['citizen','leader']` verb: `resolve-mission-via-leverage`
(`missionId`/`targetEntityId`/`leverageType`), the fifth real caller
of the shared `bumpIssuerInfluence` helper. 9 new tests
(`test/missionResolution.test.js`). See CLAUDE.md's
two-hundred-and-seventieth standing rule.

### Personnel matchup system -- a real, named opponent on a play (closes task #213)
Nothing in this engine let a leader choose, by name, which of their
own people personally confronted which specific opponent. Group
combat (`groupFights.resolveGroupFight`) only ever resolved two
anonymous side arrays, reachable from no player verb at all; `plays
.js`'s own squad-command positions (tasks #184/#225) assigned real
subordinates to real properties but never to an opponent. Each play
assignment now takes an optional `opponentEntityId`, refused outright
on an `'education'` position, and `runPlay` resolves it through
`contest.resolveContest` -- the same real, calibrated one-on-one
resolver `'enter-contest'` and task #210's `directFight` already use
-- once compliance is real and the opponent is read live (not trusted
from when the play was drawn). No new verb: `draw-play`'s existing
body carries the field straight through to `plays.js` unchanged.
Deliberately not built: an automatic injury or death from the
matchup -- `directFight`/`capture` remain the real, separate,
winner-declared next step. 9 new tests (`test/plays.test.js`), one
through the real player dispatcher. See CLAUDE.md's
two-hundred-and-seventy-first standing rule.

### Real medical/coroner/law-enforcement capacity ratings (closes task #214)
Law enforcement was already real: `policing.policingCapacity` already
answered "does this city have a real police station, condition-
weighted, per real resident" with a real consequence (case-clearance
chance) -- generalized into `infrastructure.capacityRatingFor`,
parameterized over infrastructure type, once medical needed the
identical formula. New `capacityRatings.medicalCapacityOf` reads the
same formula against `hospitals`' own real calibration (2.5 beds per
1,000 residents) and compounds into `mortality.diseasePressure` as a
fourth real signal -- low real capacity raises pressure, bounded, a
no-op at full capacity or with no real hospital infrastructure at
all. Coroner has no real occupation or infrastructure type anywhere
in this schema, so `coronerCapacityOf` generalizes across the two
real U.S. death-investigation models -- an elected coroner (under law
enforcement) or an appointed medical examiner (under health) --
reading whichever real capacity this city has the stronger reading
of, never an average. Report-only for coroner (no consumer reads
death-investigation reliability yet; that's tasks #218/#219's own
future scope). Three new `statistics.js` entries:
`law_enforcement_capacity_rating`, `medical_capacity_rating`,
`coroner_capacity_rating`. New file `server/capacityRatings.js`. 15
new tests across `test/capacityRatings.test.js`,
`test/mortality.test.js`, and `test/statistics.test.js`. A real
regression found only by the full suite: three pre-existing
`test/population-packs.test.js` tests generated tiny (5-resident)
worlds where real hospital capacity rounded down to a real, explicit
zero -- fixed by growing those fixtures to 20 residents so capacity
saturates, not by touching the new formula. A second, unrelated real
bug surfaced the same way: `contest.js#pickWinner` broke its own
"order never matters" contract on an exact rating tie, because
`reduce` with no initial value silently defaulted both `favourite`
and `underdog` to whichever entrant was listed first. Fixed by
sorting a local copy by `entityId` before either reduce; one new
exact-tie test added to `test/contest.test.js`. See CLAUDE.md's
two-hundred-and-seventy-second standing rule.

### CONTROL / AUTHORITY / LEGITIMACY, named and separate, for governments and factions (closes task #215)
`authority.js#writOf` already computed four real terms per area --
`trust`, `reach`, `grip`, `standing` -- and blended them into one
scalar because its one consumer, `prosecutes`, only ever needed a
single threshold. This task asked for the three real ideas sitting
inside that blend to be exposed on their own, and read for whichever
faction holds the ground the same way they already are for the
state. Three new exported functions, no change to `writOf`'s own
math: `controlOf` (physical possession of the ground -- the exact
territorial-hold math `gripTerm` already had, extracted into
`rawFactionHoldOf` so the two can never drift apart), `authorityOf`
(capacity to make compliance happen, independent of who holds the
ground -- trust+reach for the state, the faction's own real
`organization.power` trait for the faction), and `legitimacyOf` (the
normative belief this holder's rule is right -- real public opinion
for the state and, since a faction has no polling or election, the
real mean `keys.feelingToward` it that this community's own
residents actually hold, from their own memories, null where nobody
has formed one). Six new `statistics.js` entries
(`control_government`/`control_faction`,
`authority_government`/`authority_faction`,
`legitimacy_government`/`legitimacy_faction`), five new tests in
`test/authority.test.js`. See CLAUDE.md's
two-hundred-and-seventy-third standing rule.

### Family notification + grief/justice/revenge reaction system (closes task #217)
Two real gaps, and a third premise that turned out not to be a gap at
all. New `server/grief.js#notifyFamily`, called once from
`mortality.recordDeath`'s own choke point for every death regardless
of cause, gives every living family member a real grief memory --
reusing `recordDeath`'s own already-computed `significance` (70
violent, 55 disease, 30 otherwise) as both the memory's importance
and negated emotion level, rather than inventing a second number for
the same fact. A first draft also assumed `killEntity` never recorded
a homicide as a real crime at all and added a second `crimeIncidents`
row for one -- checked too late, and wrong: `disposition.js`/
`groupFights.js` already record one themselves at every real call
site, and the full suite caught the duplicate (three existing tests,
one asserting an exact incident count) before it shipped. The real
gap was narrower: nothing reacted once a homicide was actually
cleared. `grief.js#reactToClearance`, called from `tick.js`'s
Security phase right after `policing.runPolicing`, raises
`relationships.conflict` between a cleared homicide's victim's real,
living family and the known killer by the incident's own real
severity -- comfortably above `CONFLICT_ESCALATION_THRESHOLD` (20),
so a grieving family becomes a real candidate for the ALREADY-
CALIBRATED `runSecurityPhase` escalation pathway, never a second,
invented "seek revenge" mechanism. Scoped to incidents whose victim
is actually deceased, so an ordinary living assault victim (who
already has their own real conflict from `keys.resolveAggression`)
is untouched. 7 new tests in `test/grief.test.js`. See CLAUDE.md's
two-hundred-and-seventy-fourth standing rule.

### Contracting/outsourcing + real attribution tiers (closes task #218)
Attribution tiers only matter because the "actual" perpetrator and
the person truly responsible can be two different people -- a real
fact this engine had no mechanism for. New
`server/contracting.js#commissionHit`: a real principal pays a real
agent to attack a named target on their behalf, reusing
`leadership.directMission`'s own compliance formula (real influence,
mapped straight to a probability), a real two-sided payment transfer
through `economy`'s existing finance functions (paid only on
compliance), and `contest.resolveContest` + `disposition.directFight`'s
existing `'kill'` directive for the attack itself -- now carrying an
optional `principalEntityId` through to `crime.recordCrime`'s new
`principal_entity_id` field, null for every existing caller. New
`crime.attributionOf(worldState, incidentId)` reports four real
tiers: `actual` (ground truth, god's-eye only), `known` (the real,
institutional `cleared` flag -- always about the perpetrator, never
the principal, which is the honest point of paying somebody else to
do it), `suspected` (the victim's own real belief, confirmed or not),
`unknown` (neither). Who ever uncovers a principal is explicitly
task #230's future scope, named rather than quietly narrowed. 10 new
tests in `test/contracting.test.js`. See CLAUDE.md's
two-hundred-and-seventy-fifth standing rule.

### Undiscovered deaths -- decomposition, delayed discovery, pre-confirmation rumor (closes task #219)
Every death reached `grief.notifyFamily` the instant it happened --
right for a witnessed death, wrong for someone who dies alone with
nobody there to tell anyone. New `server/undiscoveredDeaths.js#livesAlone`
checks `worldState.npcs` directly for another living resident sharing
the same real `home_property_id` (null, the safe default, when there
is no real home on file at all). `recordUndiscovered` defers
notification -- pushing a real entry onto a new
`worldState.undiscoveredDeaths` array and giving every living family
member a real, CERTAIN belief that the person "has not been seen or
heard from since," carefully worded to never claim death, only
confirmed absence. `runDiscovery`, wired into `tick.js` right after
`mortality.runMortality`, is the real, delayed crossing
(`UNDISCOVERED_DEATH_DELAY_TICKS`, 7 -- one real week) at which
`grief.notifyFamily` finally runs, reusing task #217's real mechanism
rather than inventing a second one. `mortality.recordDeath` branches
on exactly one new condition -- a natural/disease/age death
(`killerId === null`) of someone who really lives alone -- to choose
deferred over immediate notification; every other death is
unaffected. Deliberately scoped to natural causes only: every real
`killEntity` caller already implies a witness by construction, so a
witnessed killing's body staying hidden is a different, future
mechanic, named rather than folded in. Pre-confirmation rumor needed
zero new code -- `gossip.askAround` (task #50) already surfaces the
new belief automatically, confirmed end to end. 8 new tests in
`test/undiscoveredDeaths.test.js`. See CLAUDE.md's
two-hundred-and-seventy-sixth standing rule.

### Real physical print media -- newspapers/magazines/flyers/posters (closes task #220)
The real gap was a verb, not a channel. `media.js`'s own `bulletin`
(community board, no outlet needed) and `local_news` (a real
newspaper, outlet required) have been real since the module was
built; what was missing is that the only verb standing over
`media.broadcast` -- `leadership.broadcastMessage` -- requires both a
real media organization and a real leadership seat. Nothing in the
real world requires either to staple a flyer to a pole. New
`media.js#postFlyer`, a thin citizen-reachable wrapper that forces the
`bulletin` channel and scopes to the poster's own community, closes
it; new `['citizen', 'leader']` verb `post-flyer`. **A real,
pre-existing defect surfaced while building this and was fixed at the
root**: `media.broadcast` had never era-gated an explicitly named
channel -- only `bestChannel`'s own auto-pick ever went through
`availableChannels`'s real checks. A caller naming a channel directly
skipped era, outlet and infrastructure gating entirely; `postFlyer`
forcing an explicit channel would have been the first caller to
actually expose it. Fixed in `broadcast` itself, confirmed safe
against every existing caller first. Magazines needed no new code --
`organizations.type` has no finer subtype than `media`, and nothing in
this engine distinguishes a periodical by how often it comes out,
since `broadcast` is a discrete act, never a scheduled run; inventing
a second channel with no real mechanism behind it would be the
eleventh standing rule's own trap run in reverse. 9 new tests in
`test/media.test.js`. See CLAUDE.md's two-hundred-and-seventy-seventh
standing rule.

### Generator/solar as real installable community power infrastructure (closes task #221)
Not an eleventh `infrastructure.INFRASTRUCTURE_TYPES` entry -- that
enumeration is the schema's own locked list, and the wrong grain
regardless: a city's own utility grid vs. a real, community-scale
installable asset, one grain coarser than `media.js#installTelephone`/
`surveillance.js#installCamera`'s own property fixtures. New
`server/communityPower.js#installCommunityPower` reuses that exact
fixture pattern -- a real held item, a real authorization check,
consumed on install -- gated on real residency rather than
leadership, the same real-world fact task #220's `postFlyer` already
rests on. Idempotent per community. Two real items: `generator`
(ordinary mechanical work, a real `salvage.js` Tier 3 recipe, the
same class as `golf_cart`'s own motor/battery) and
`solar_panel_array` (remnant-only -- real photovoltaic manufacturing
this engine's salvage economy cannot reproduce). The one real
consequence this reaches: `vehicles.js#isStalled` gains a second,
additive independence check -- a real local installation in the
holder's own community un-stalls an electric vehicle even when the
broader city grid is down, reached by an OR so every world with no
installation anywhere stays unaffected. Deliberately NOT wired into
`media.js#telephoneReachIn`, since that file's own header already
establishes a landline is powered from the exchange, not the
household -- a backyard generator does not fix that. New
`['citizen', 'leader']` verb `install-community-power`. 10 new tests
in `test/communityPower.test.js`, plus 2 extending
`test/vehicles.test.js`. See CLAUDE.md's two-hundred-and-seventy-eighth
standing rule.

### Non-combat team sports leagues + athlete career depth (closes task #222)
`leagues.js`'s own header had already named itself "the deliberate
combat counterpart" to `competition.js`'s non-combat games -- the
other half of that sentence was always the real gap.
`league.discipline` generalises the module-wide `LEAGUE_DISCIPLINE`
constant into a per-league field, and a second, independent formation
path forms a real `teamSport` league gated on the OPPOSITE real fact
from combat's chaos trigger: `sportsFandom.homeTeamOf`'s own real
`stadium-arena` + `sports`-org existing at all, no chance draw, since
the team's own real presence already is the gate. Its real roster is
`membership.membersOf` on that real team (task #147's own roster,
never a community-wide draw), filtered through the identical
`contest.rateEntity`-refusal eligibility `ratedResidents` already
holds for combat -- found by a real test failure when the first draft
skipped it. A combat league and a team-sport league can coexist in
the same community, each gated on its own real condition. New
`careerRecordOf(worldState, entityId)` sums real wins/losses/seasons-
played across every league and season in the real match log -- a
lifetime record, never a second stored counter -- now carried
unconditionally on `statCards.js#statCardFor`. 7 new tests in
`test/leagues.test.js`. See CLAUDE.md's two-hundred-and-seventy-ninth
standing rule.

### Capability/readiness-gated strategic options for organizations (closes task #223)
No spec document names this phrase, so the real gap had to be found
rather than cited. `plays.js#drawPlay`'s `'aggressive'` aggression
level was open to any organization regardless of its own real
strength -- the only existing limit was `capacityFor`, which gates
HOW MANY assignments a play can hold, never WHICH ones are available.
New `plays.readinessOf(worldState, organizationId)` closes it by
finally calling `organizationTraits.cohesionOf` -- real, tested, and
sitting with zero callers anywhere in `server/` since the training/
cohesion round -- averaged with the organization's own live `power`
trait. `organizations.security` was checked and deliberately left
out: measured directly across five generated worlds, it is a flat 0
for every organization, every tick, so it carries no real signal.
`AGGRESSIVE_READINESS_THRESHOLD` (0.6) is measured the same way --
the real combined-score p75 ran 0.55-0.64 across those same worlds,
so roughly the top quarter of organizations can draw `'aggressive'`;
`'light'`/`'medium'` stay open to every real organization, no
exceptions. Scoped to organizations only, on the task's own wording
-- families keep the full menu, since they have no `power` trait or
`organizationTraits.cohesionOf` equivalent to gate on. 6 new tests in
`test/plays.test.js`, plus fixture fixes to 4 pre-existing tests that
would otherwise have failed, or gone flaky, against the new gate. See
CLAUDE.md's two-hundred-and-eightieth standing rule.

### Community blueprint replication + organizational memory across leadership turnover (closes task #224)
Two real, unrelated halves joined by one title, neither named by any
document. The second needed no new data, only visibility:
`worldState.plays` and a sub-government's command roles have always
been keyed on `organizationId`, never on which entity currently holds
`leader_id`, so nothing was ever lost across a death-and-succession
vacancy, an election, or a real hostile takeover -- but
`getLeaderDashboard` never surfaced either one, so a leader who
inherited an organization had no way to see what it already had. Two
new fields per organization, `plays` and `subGovernment`, close it.
The first half had no existing substrate at all: `territory
.generateCommunity` has exactly one real caller in this engine
(`worldgen.js`, at world creation), so every community a running
world will ever have comes from that function's own flat defaults.
New `server/communityBlueprint.js#communityBlueprintOf` captures a
real, existing community's own stored core stats, real landmark-
category mix, and real organization-type mix; `foundCommunityFromBlueprint`
is `territory.generateCommunity` itself, called with the blueprint's
real values rather than the generic defaults. Deliberately NOT built:
landmark/business placement (no standalone per-community step exists
to reuse) and any authority gate on who may found a community (no
document says). 6 new tests in `test/communityBlueprint.test.js`, 2
more in `test/leadership.test.js`. See CLAUDE.md's two-hundred-and-
eighty-first standing rule.

### Hit-location damage + degradable protective equipment (closes task #226)
`shield` has been a real, craftable `salvage.js` item since the §26
category work, and it affected nothing; no combat outcome anywhere in
this engine has ever had a location. New `server/hitLocation.js` is
deliberately a layer ON TOP of `groupFights.js#severityFor`'s own
real, calibrated dead/injured/unharmed model, never an input to it --
grafting a new weight into that model without equivalent measurement
would risk re-breaking the balance it was built with. `hitLocationFor`
draws WHERE an already-decided hit landed (head 9% / torso 37% /
limbs 54%, Wallace's real clinical "Rule of Nines" convention, since
this engine has nothing of its own to measure a hit location against).
`downgradeForLocation` can soften an already-decided severity by
exactly one step when real, equipped protection covers the drawn
location and still has real condition left -- a shield covers the
torso, nothing else -- degrading by a real, flagged-interpretive
amount only when it actually absorbs a hit, the same "wear tied to
real use" shape `vehicles.js` already holds for travel. Wired into
`groupFights.js`'s one real per-loser resolution loop, after severity
is decided and before anything acts on it; `result.outcomes[]` gained
two additive fields, confirmed backward-compatible by construction
since no existing fixture equips a shield. 9 new tests across
`test/hitLocation.test.js` and `test/group-fights.test.js`, including
a 150-trial statistical confirmation that a real equipped shield never
once lets a torso hit kill its wearer. See CLAUDE.md's two-hundred-
and-eighty-second standing rule.

### Real weapon-class proficiency, distinct from general combat skill (closes task #227)
`traits.js`'s own `combat` family names two weapon-class skills side by
side -- `Melee Skill` and `Ranged Skill` -- and until now only the
first was ever read anywhere in `server/*.js`; every combat rating
used `Melee Skill` unconditionally, even for an entity fighting with a
loaded, equipped firearm. New `contest.js#DISCIPLINES.rangedCombat`
weights `Ranged Skill` instead, with the identical physical/mental and
numeric weights `combat` already uses -- no new calibration implied,
just the already-distinct-by-name trait finally getting read.
`rateEntity` auto-substitutes it in place of a bare `'combat'` request
only when `weapons.isFunctioningFirearm` (equipped gun AND held
ammunition of its own caliber) is real and true for the entity being
rated; a caller naming `rangedCombat` directly always gets it,
regardless of equipment. Confirmed backward-compatible by
construction: no existing fixture across the suite ever equips a real
loaded firearm, so the melee path every pre-existing test asserts
against is untouched. 6 new tests in `test/contest.test.js`, including
`resolveContest` itself deciding a real gunfight on `Ranged Skill`
through its public entry point. See CLAUDE.md's two-hundred-and-
eighty-third standing rule.

### Comprehensive Red-Zone community/organization rating with geographic drill-down (closes task #228)
§9's own MASTER BLOCK KEY names a REPUTATION classification -- "safe,
dangerous, tourist, industrial, luxury, organization-controlled" --
that nothing in `server/*.js` had ever computed. Rather than inventing
a new numeric danger scale, new `server/redZone.js` renames
`authority.js`'s own already-measured governed/contested/lawless
regime into red/yellow/green and reports the real supporting signals
beside it -- `crime.dangerByCommunity`, `membership.gangMembershipRate`,
`authority.rawFactionHoldOf` -- each honestly `null` where unmeasured.
The geographic drill-down (`cityRedZoneOf`) follows
`territory.js#getCityDetail`'s own city -> communities ->
territory-blocks nesting rather than a second query shape; a city's
zone is the worst zone among its real communities, never an average.
`organizationRedZoneOf` reuses the community rating rather than a
second danger formula: the worst zone among the real communities
where an organization actually holds ground, `zone: null, blocksHeld:
0` for an organization holding none. Three new routes: `GET
/api/cities/:id/red-zone`, `GET /api/communities/:id/red-zone`, `GET
/api/organizations/:id/red-zone`. 15 new tests in
`test/redZone.test.js`. See CLAUDE.md's two-hundred-and-eighty-fourth
standing rule.


### Real interrogation mechanic with reliability tiers + mission negotiation/counteroffers (closes task #229)
Two halves, each reusing a real resolver already calibrated for the
exact question being asked. New `server/interrogation.js` writes its
own `entity_knowledge` fact type rather than feeding a court verdict --
`justice.js#judge`'s own header declares there is deliberately no
witness/testimony reliability anywhere in the schema. Ownership reuses
`disposition.capturesOf` (the same check `engine.js#disposeOfCapture`
already uses); both real draws reuse `contest.winProbability` rather
than inventing two new formulas. `'rapport'` can be refused, gated on
`social.Persuasion`/`Charisma` versus the captive's `criminal.Crew
Loyalty`/`Heat Tolerance` -- `Crew Loyalty` had zero real readers
anywhere before this. `'coercion'` never refuses but is less reliable
than rapport, citing Kassin & Gudjonsson's 2004 false-confession
research and the real move from the Reid technique toward PEACE-model
rapport interviewing for direction, flagged interpretive for
magnitude. A `'false'` tier always names a real, different entity as
the believed principal; missing traits are excluded from the mean
rather than defaulted, falling back to an even 0.5 contest only when
both sides are entirely unmeasured. No new route -- reachable only
through the player dispatcher as `'interrogate-captive'`. 13 new tests
in `test/interrogation.test.js`.

New `missionResolution.js#negotiateMissionReward` answers "does the
issuer like this person enough to agree" by reusing
`resolveViaDiplomacy`'s own `meetings.hold('negotiate')` +
`keys.feelingToward` machinery verbatim, rather than a second
accept/reject formula -- the only genuinely new mechanic is mutating
`mission.reward` itself on success, a field nothing else could ever
change after mission creation. Refuses, with a specific reason, a
mission that is not `'available'`, one with no real issuing
organization or leader, a non-numeric counter, or the issuer's own
leader named as the counterpart. New verb:
`negotiate-mission-reward`. 7 new tests in
`test/missionResolution.test.js`, including a real end-to-end run
through the player dispatcher. See CLAUDE.md's two-hundred-and-
eighty-fifth standing rule.

### Detective/evidence-board investigation system -- case files, suspects, connections (closes task #230)
`contracting.js`'s own header had already named this task's real
remaining question: a commissioned hit's principal "is a fact this
engine records but never investigates... What this does NOT do: ...
let anyone ever uncover a principal after the fact." New
`server/investigation.js` is that second question, answered -- and it
holds one discipline throughout: it never reads `incident
.principal_entity_id`, and never treats an unconfirmed perpetrator as
fact, the same restraint `crime.attributionOf`'s own header already
draws between god's-eye ground truth and what an in-world character
can see. `caseFileFor` assembles real, already-existing evidence
(witnesses, the victim's own belief, and real `interrogation.js`
testimony naming a believed principal for that exact incident) without
inventing any of it. `suspectsFor` only runs for an institutionally
`'known'` incident and ranks real candidates for standing behind the
confirmed agent from four real signals -- testimony, real motive
(conflict with the victim), a real relationship-influence anomaly
against the agent's own mean (the trace `contracting.js#commissionHit`
already leaves), and real shared family or organization -- never a
fitted cutoff, and a candidate with zero real signal never appears.
The "connections" half of this task already existed
(`GET /api/relationships/:entityAId/:entityBId`, task #121) and is
reused rather than rebuilt. Two new routes: `GET /api/crime-incidents
/:incidentId/case-file`, `GET /api/crime-incidents/:incidentId
/suspects`. 11 new tests in `test/investigation.test.js`. See
CLAUDE.md's two-hundred-and-eighty-sixth standing rule.


### Mass prison release neighborhood-impact mission -- federal/state cohort returns (closes task #233)
`justice.js`'s own header had already excluded prison capacity from
this engine ("nothing here can overflow, queue or release early for
want of a cell... Adding an eleventh infrastructure type on a guess
would put an invented capacity underneath every incarceration
statistic"), so new `server/reentry.js` adds no invented overcrowding
mechanic and no new `politics.LAW_CATEGORIES` entry (that list is its
own "straight from the schema comments -- not invented, and not
extended"). What IS real and unread until now: `runJustice` fixes
`SENTENCE_TICKS` per CATEGORY, so anyone convicted of the same category
on the same tick is already, structurally, released on the identical
future tick -- a real cohort the engine has always produced.
`detectReleaseCohorts` groups `runJustice`'s own real `'release'`
events by the released person's real home (`npcs.communityId`,
untouched through the sentence); any real group of two or more (the
smallest honest meaning of "cohort," never a guessed "big" threshold)
is passed to `maybeTriggerReentryCohortMission`, which anchors a real
mission at a real `government-building` property
(`roguePolice.js`'s own lookup shape, community-first then city-wide)
and reports `areaStats.statsFor`'s own already-computed
`employmentRate` rather than inventing a second metric. A community
with no real government building anywhere in its city gets no mission
-- the same honest-absence posture every trigger in
`missionTriggers.js` already holds. No new route or verb -- wired into
`tick.js` right after `justice.runJustice`. 10 new tests in
`test/reentry.test.js`. See CLAUDE.md's two-hundred-and-eighty-seventh
standing rule.


### Incarcerated person's family/associates as an ongoing mission driver (closes task #234)
`penitentiary.js`'s own real commissary mechanic already draws an
inmate's savings down every tick with nothing replenishing it once
`justice.imprison` ends their employment -- the thirteenth standing
rule's own "a mechanism with no inverse" shape, found a second time.
New `server/incarceratedFamily.js#notifyFamilyOfImprisonment` closes
the other real gap found alongside it: `release` already reads real
family for the person coming out and task #217's `grief.notifyFamily`
already closes this exact gap for a death -- nothing closed it for a
sentence. `maybeOfferSupportMission` anchors a real mission at the
real prison the conviction itself named, only once the inmate's own
real savings have actually run out; `recheckSupportMissions` runs once
per tick so a fresh mission is offered again each time that real drain
brings it back to nothing -- the "ongoing" half, never a flat interval
timer. `resolveViaSupport` requires the actor be a real living family
member (`characterCreation.describeFamilyTree`) or a real existing
associate (any `relationships` row at all) -- never a stranger --
transfers a real, anchored support amount (ten times this file's own
highest-priced commissary item) from sender to inmate, and bumps real
trust by `control.SHARED_UNDERTAKING`. New verb:
`resolve-mission-via-support`. 12 new tests in
`test/incarceratedFamily.test.js`. See CLAUDE.md's
two-hundred-and-eighty-eighth standing rule.


### Book/artifact/building-specific mission wrappers (closes task #241)
"Book missions, artifact missions, building missions, certain specific
buildings, artifacts, books" turned out to be mostly already real.
`missionTriggers.js#maybeTriggerMission` already embeds the real,
specific building's own name in every objective it writes for any
significant location a player visits, closing the "building missions"
half outright. `tribeMissions.js#artifactAt` already names a specific
real artifact in a mission's own objective, and `hiddenCaches.js`/
`leadership.js` already anchor missions on a real artifact id -- just
not through the one door an ordinary player walks through on an
ordinary search. The real gap: `discovery.search`'s own `kind:
'artifact'` and `kind: 'book'` results were never read by any mission
trigger -- `maybeTriggerItemMission` (task #101) already does this for
an ordinary disguise item, scoped explicitly to `kind: 'item'` alone.
New `maybeTriggerRareFindMission` closes it the identical way: the same
real `mainCharacters`/`CATEGORY_ORDER` resolution, the same
one-open-mission-per-location cap, and a new `MISSION_RARE_FIND_REWARD`
(40, the identical magnitude every sibling trigger already uses).
Wired into `engine.js#searchLocation` alongside the other two triggers,
surfaced as a new `rareFindMissionGenerated` field. 6 new tests in
`test/missionTriggers.test.js`. See CLAUDE.md's
two-hundred-and-eighty-ninth standing rule.


### Org/tribe/gang merger and alliance-term negotiation (closes task #242)
"Groups, tribes, gangs joining each other and negotiating the terms
from assets to everything business or whatever their terms are" named
a real mechanism this engine did not have. `meetings.js`'s own 'form
alliance' purpose is real but not contested -- it always succeeds as a
flat trust bump with no structural change. `control.js#coalitionAllies`
pools roster/materiel for one joint takeover attempt and forgets it
immediately after. New `server/orgMergers.js#proposeMerger` is the real
merger neither closes, reusing the identical real
`meetings.hold(..., purpose: 'negotiate')` + `keys.feelingToward` shape
task #229's `negotiateMissionReward` already established -- 'negotiate'
specifically because it is the one real purpose with a genuine failure
branch. The real negotiated term is `counterpartAssetShare` (0..1,
what the counterpart keeps of its own real assets; the rest transfers
to the initiator) -- a real, numeric split, never an invented
all-or-nothing. On acceptance, every real member of the counterpart,
including its own former leader, actually leaves and actually joins
the initiator through the real `leaveOrganization`/`joinOrganization`
functions every ordinary join already uses; the counterpart's own
leader is cleared, the same real "no leader" vocabulary `succession.js`
already uses on death. Territory transfers only when both
organizations are real factions. New verb: `propose-org-merger`. 9 new
tests in `test/orgMergers.test.js`. See CLAUDE.md's
two-hundred-and-ninetieth standing rule.


### Individual join-organization term negotiation (closes task #243)
"When people join organizations, negotiate terms. What do they want
for it? Are they bringing all their assets, homes, etc.?" is the
two-hundred-and-ninetieth rule's own case study one level down: a
single applicant joining a single organization, instead of two
organizations merging. `meetings.PURPOSES.recruit` is real but, checked
directly, carries no contested branch at all -- it only ever raises
influence, so it could never actually fail a real negotiation. New
`server/joinNegotiation.js#proposeJoin` reuses `'negotiate'` instead,
the identical `meetings.hold(..., purpose: 'negotiate')` +
`keys.feelingToward` shape `orgMergers.js` just established, for the
same reason: only `'negotiate'` has a real failure branch. The real
negotiated term is `contributionAmount` -- checked against the
applicant's own real savings and moved into the organization's real
assets only on acceptance -- and acceptance itself runs through the
real, already-existing `membership.joinOrganization`, never a second
membership mechanism. Real property/home ownership transfer is
deliberately NOT part of this round, named as a real, separately
composable future extension in the module's own header rather than a
silent omission, to avoid a second transfer path disagreeing with
`orgMergers.js`'s own territory logic. New verb: `propose-join`. 9 new
tests in `test/joinNegotiation.test.js`. See CLAUDE.md's
two-hundred-and-ninety-first standing rule.
