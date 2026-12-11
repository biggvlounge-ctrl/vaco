# The VACO Constellations — a square, two X's, a triangle, a circle, and an internal layer

**Date:** 2026-08-26, shapes revised 2026-08-28, internal layer and
stale roadmap lines corrected 2026-09-11 · Supersedes the earlier
six-triangle draft, and the three-squares/two-triangles revision below it.
Depends on `dev-docs/CVLTVRE_AND_VADO_EXTRACTION_AUDIT.md`, which
establishes CVLTVRE and VADO as parents.

Grouped to direct instruction. Where the instruction was explicit it was
followed exactly; three placements were ambiguous and were decided by
the founder rather than guessed. This document records which is which.

---

## The map

```
★ VOKEN                ✕ VVLTVRE               ○ SYSTEMS
   VOKEN                  Vvltvre                 V3
   VEX                    Vault                   V4
   VADO                   VXLLAGE                 VENVS
   CVLTVRE                CHOPZ
   CVLLEX

✕ VOID                 ▲ GAMES                 ◇ internal — not public
   VOID                   VDP                     VACON
   HVNTZ                  VACON-C                 VSAFE
   CVNVO                  VAGO                    VACO Analytics
   VACAY                                          VACO Notify
                                                  Shield
                                                  VACO Audit
                                                  VACO Operator
                                                  VACO Media
                                                  VASH TAP
                                                  VACO Passport
```

**19 public parents. One star, two X's, one triangle, one circle.**
(Was 18, with a plain square where the star now is, until CVLLEX
joined 25 Oct 2026 — see "On the name" below.) No parent in two
places, none left out. The ten in ◇ sit outside the public structure
entirely, because none of them is an app a customer opens.

**The internal layer was drawn with three and now holds ten.** VACO
Notify, Shield, VACO Audit, VACO Operator, VACO Media, VASH TAP and VACO
Passport were all built after 2026-08-26 — this document still refers
to `vaco-notify` below as unbuilt "task #123", which is how you can
tell. The public eighteen have
not changed at all; only the internal list grew, and it grew silently,
which is exactly the kind of omission
`scripts/test/constellations.test.mjs` now prevents: every app the
registry carries must be placed here by name or listed as deliberately
unplaced.

**This map is now machine-readable.** `vaco-shell/lib/registry.js`
exports `CONSTELLATIONS`, and the test parses the block above and holds
the two to each other in both directions — a name added here and not
there, or there and not here, fails the suite.

## The shape vocabulary, and why each is what it is

Revised 2026-08-28 by decision. **Membership did not change** — every
parent sits exactly where it sat before. What changed is the glyphs, so
each shape now says something the reader can rely on:

| shape | means | count |
|---|---|---|
| ★ | a group of **five** | 5 |
| ✕ | a group of **four** | 4 |
| ▲ | a group of **three** | 3 |
| ○ | a group of three that is **shared infrastructure** | 3 |
| ◇ | **not public** — nothing a customer opens | 10 |

**★ is new, 25 Oct 2026** — the VOKEN constellation grew from a
four-member square to a five-member star when CVLLEX joined, and the
old ■ glyph retired with it rather than being stretched to mean
something it no longer does. ◇'s count is also corrected here — 10,
not 8, matching the internal-layer table further down; this table had
simply gone stale on that number, independent of CVLLEX joining.

**◇ is the one shape whose count is not part of its meaning**, and that
is why it can be 8 while ■ and ✕ must stay at 4. The other glyphs encode
a group size; ◇ encodes a boundary. An internal service added later
joins it without disturbing anything, which is what happened five times
between 2026-08-26 and 2026-09-11.

~~**■ and ✕ both mean four, and the X was chosen because it *is* a
four** — four arms, the same count it marks. Three groups of four and
only one square meant two of them needed a second marker rather than a
regrouping; nothing was merged or dissolved to make the shapes tidy.~~
**No longer true, 25 Oct 2026** — the group that used to be the one
square (VOKEN's) grew a fifth member and is now drawn as a star, ★,
still named VOKEN. ✕ still means four, now with no sibling square to
distinguish itself from; the distinction this paragraph drew no
longer applies to anything.

~~**Which four keeps the square is not arbitrary.** VOKEN is the only
one of the three whose membership was directed outright — "VEX added
to the square by instruction." VVLTVRE and VOID each gained their
fourth member from the "decided when asked" list below (CHOPZ and
VACAY respectively). So ■ marks the four that arrived whole, ✕ the
two that were completed by a decision.~~ **Superseded, not deleted,
for the same reason the paragraph above is struck through**: there is
no square left to mark. VVLTVRE and VOID are still each a real,
directed four completed by one decision (CHOPZ, VACAY) — that part of
the history is unchanged and still correct, drawn as ✕ either way.

**○ moved from GAMES to SYSTEMS**, and now means shared infrastructure
rather than "a three". V3, V4 and VENVS are what the other constellations
are built on, and a circle reads as the thing at the centre rather than
one group among equals. GAMES keeps ▲ as the only plain three.

**These constellations are not `vaco-shell`'s bundles.** The shell's
registry groups the same apps six ways too — Financial & Trading,
Commerce & Marketplace, Social & Discovery, Leisure & Entertainment,
Gamified & Simulation, Operations & Infrastructure — but by *what a
customer is looking for*, not by lineage. VEX sits with V3 and VAGO
there and with VOKEN here, and both are right for their own purpose.

**This paragraph used to end "nothing in the codebase reads these
glyphs; changing them changes this document and nothing else." That is
no longer true, by decision, on 11 Sep 2026.** The App Store has a
grouping control offering both views, `/api/constellations` serves this
map, and changing a name here now changes what a visitor sees. The
reason for the change was that the store read as one flat wall of
bundles — the structure existed and nothing showed it.

The two groupings still disagree on purpose and neither is being
retired. What changed is only that both are now visible.

**The internal layer took ◇ so that ○ means one thing.** It was drawn
as ○ before, which now collides with SYSTEMS. The public/internal line
is the sharper of the two distinctions in this document and was kept
distinct rather than merged: VACON, VSAFE and VACO Analytics are real
and running, and none of them is an app anybody opens.

---

## ★ VOKEN — the card economy

**VOKEN · VEX · VADO · CVLTVRE (CVLTVRE) · CVLLEX**

*Directed. VEX added to the square by instruction — back when this
was still a square. CVLLEX added, and the constellation redrawn as a
five-point star, 25 Oct 2026, by direct decision — the name stays
VOKEN; see "On the name" below for why it was briefly called
something else and got corrected back.*

**CVLLEX is standalone, not a VOKEN module, and that was a deliberate
choice weighed against this constellation's own history.** It was
built first as code inside VOKEN, then extracted the same day. The
real precedent that shaped the decision is two paragraphs up: VEX was
once extracted out of VOKEN into its own service, then folded back in,
because a buy settles money and transfers card ownership in the same
tick against one store — a network hop between those two lines can
leave a buyer who paid and owns nothing. CVLLEX stays standalone for
everything that is genuinely its own job (physical-production order
intake, vendor status, vaulting, redemption); only the actual
"mint this as a real Cvltvre Card" step crosses into VOKEN, through
VOKEN's existing `POST /api/card/external`. See `cvllex/README.md`.

VEX belongs here on lineage, and the repo records it: VEX was extracted
**out of** VOKEN (task #92), `voken/dev-docs/phase-4-vex-brokerage/` and
`phase-16-vex-extracted-to-standalone-app/` document both halves of that
move, and `voken/VEX_VADO_RESTRUCTURING.md` was written about exactly
this pair. Grouping VEX back with VOKEN restores a relationship that
already exists in the history.

The other three are not merely related — they are **one running
process**. `voken/` is 65 routes and 27 modules; an art card *is* a
Cvltvre Card with `category: 'art'`; VADO's auctions call the Cvltvre
card engine's `transferEditionOwnership` in the same tick as the VCoin
transfer.

- ~~**Shared roadmap:** VOKEN's eight untested money flows...~~
  **Closed — re-verified 15 Oct, not just re-read.** `voken/test/money.test.js`
  now covers all eight by name (packs, raffles, trades, three auction
  formats, fractional buy, secondary shares, merch, referral spins),
  plus a concurrent-settlement/idempotency test for each — 46 tests
  across two files, not the one-file compliance-only suite this line
  described. VEX's compliance gate stays closed pending broker-dealer
  registration — that part was never stale, it is a real legal gate,
  not a build.
- **Do not** split VADO into its own service — see the extraction audit.
  Every reason still holds now that VEX is in VOKEN's star, square or
  not.

---

## ✕ VVLTVRE — content and presence

**Vvltvre · Vault · VXLLAGE (Village) · CHOPZ**

*Vvltvre, Vault and Village directed. CHOPZ placed here by decision.*

Four content surfaces: Vvltvre (Music, Flix, Pods, Studios, VENVM),
Vavlt Stvdios (multi-channel live, 8-screen sessions, VOD), VXLLAGE
(feed, threads, villages, Live, Call), CHOPZ (short-form feed, with
CHOPZ SHOP riding along).

- **Shared roadmap — the sharpest in the set.** All four are blocked on
  **one decision**: the media vendor. Flix cannot play, Pods cannot
  stream audio, Vault cannot show a feed, CHOPZ cannot play video,
  VENVM cannot generate media, and VXLLAGE's Live and Call have the same
  dependency. See `dev-docs/MEDIA_INFRASTRUCTURE_DECISION.md` and
  Acceleration Matrix §9.
- **Vavlt Stvdios is the only member that genuinely needs an SFU**
  (LiveKit, 8-screen). Flix, Pods and CHOPZ are storage + CDN.
- **Cheapest unblock for the whole group:** Vvltvre Pods on object
  storage + CDN. No SFU, no vendor negotiation, one product that works.
- **Test posture:** strong except at one corner — Flix 12, Studios 11
  (including a 12-month rounding-drift test), VXLLAGE 13, CHOPZ SHOP 11.
  **Vvltvre Pods has none** (17 routes), and CHOPZ itself has none (5).

---

## ○ SYSTEMS — V3 · V4 · VENVS

*Directed.*

| | Holds |
|---|---|
| **V3** | The VCoin/VASH ledger and VACA identity. ~~18~~ **21** apps settle through it (15 Oct 2026 recount) |
| **V4** | Agent proxy, Search, the whole Maps layer, and (added 15 Oct 2026) **Vaco Assistant** — one personal AI per signed-in user, relaying to VACON's specialists |
| **VENVS** | Marketplace, shop, publishing |

**Vaco Assistant joined this tier on 15 Oct 2026, by direct decision.**
It was built into `vaco-shell` first because that was the only
confirmed consumer — but an assistant that "connects to all of Vaco's
and Vacon's AI system" has to be reachable from more than one
dashboard to mean that literally, so it was extracted into its own
app, port 8828, sitting next to VACON and v4-proxy the same way VACA
and Shield sit next to V3. `vaco-shell`'s own `/api/assistant/*`
routes are now a thin proxy to it; any other app reaches it the exact
same way. See `vaco-assistant/README.md`.

- **Shared roadmap:** this is where every ecosystem-wide fix lands
  first — off-host backups, `requireActor`, OpenTelemetry, the Postgres
  move for the ledger. **The Postgres move is done** (11 Sep 2026):
  V3's balances and transactions are real rows, and 28 more apps keep a
  document each in `vaco.stores`. Off-host backups are still open.
- **Shared risk:** a bug in V3 or V4 is 29 apps' bug. This said "there
  is currently **no mechanism by which V3's ledger survives the loss of
  one disk** — the largest under-weighted risk in the repository," and
  that was true when written. With `DATABASE_URL` set the ledger is in
  Postgres and two V3 containers can both write it. **The disk risk has
  moved rather than gone**: it is now the database's disk, and there is
  still no off-host backup, so the sentence is corrected rather than
  deleted.
- **VENVS is the loose member, and it is worth saying so.** It is a
  consumer marketplace sitting with two pieces of infrastructure. The
  one thing it genuinely shared with the other Vite frontend here was a
  frontend problem — **VENVS and VDP were the only two frontends in the
  repo outside the design system**, both predating it and building
  separately as Vite apps. **VDP's half closed 25 Sep 2026** (its
  top-level chrome only — CSS classes, not the `vaco-ui.js` runtime,
  which would fight React for the DOM; the 25 district view components
  are untouched, on purpose — see `vdp/README.md`'s own note on why).
  VENVS's half is still open and belongs to VENVS wherever VENVS sits.
- ~~VACA (8 routes) and V4 Search (2 routes) are both untested. VACA is
  the identity gate other apps trust.~~ **Closed 15 Oct 2026** — both
  now carry a real HTTP-level route-guard suite (`vaca/test/server.test.js`,
  `v4-search/test/server.test.js`), spawning the actual server rather
  than calling the library underneath it, same pattern already proven
  in `v4-proxy/test/server.test.js` and extended to cvnvo, hvntz,
  dreams, yap and vex. VACA: 7 tests — confirms the self-service
  submit route is open to a service credential but not to an
  anonymous caller, and that approve/reject demand a real
  `vaca:verify` operator credential, with a service token refused in
  its place. V4 Search: 6 tests — confirms its one route is genuinely
  open by design, and that its input validation (missing query,
  unknown app id, app-scoped results) runs in the live app, not just
  in the adapter a unit test exercises underneath it.

---

## ✕ VOID — the real world

**VOID · HVNTZ · CVNVO (Combo) · VACAY**

*VOID, HVNTZ and CVNVO directed. VACAY added to the group by decision,
restoring the earlier "Combo, Hunts, vacay" instinct.*

Four products about places, people, and getting things done off-screen:
VOID (25 service verticals, drone and ground routing, stations, plus
VOID MAGIC), HVNTZ (14 revenue streams from one location, plus DREAMS),
CVNVO (11 dating formats, plus YAP), VACAY (Stays, Experiences, Auto,
Homes, Flights).

All four consume the V4 Maps layer. That is the real technical thread —
VOID for dispatch, HVNTZ for proximity, CVNVO for matching range, VACAY
for location.

**This group is where the grouping earns its keep.** Counting the 180
untested routes from `COMPLETION_AUDIT.md` §3.2 by constellation:

| Constellation | Untested routes |
|---|---:|
| **✕ VOID** | **126** |
| ✕ VVLTVRE | 22 |
| ○ SYSTEMS | 10 |
| ▲ GAMES | 8 |
| ■ VOKEN | 7 *(money flows now covered — see above)* |
| ◇ internal | 7 |

**This 126-route figure, and the per-app breakdown below it, are both
stale — corrected 15 Oct.** The specific counts had drifted (re-measured:
hvntz 62 total routes/33 mutating, not 40; dreams 27 total/15 mutating,
not 22; cvnvo 59 still matches), and the real underlying gap — no app
in this group issued a real HTTP request through its own Express app
in any test, only direct lib-function calls — is closed: `cvnvo`,
`hvntz`, `dreams`, and `yap` each now have a `test/server.test.js`
spawning the real server and hitting real routes with `fetch`,
modeled on the one real precedent for this pattern already in the
ecosystem (`v4-proxy/test/server.test.js`). That concentration was
invisible in a flat list of parents, which is still the real point
this section makes — just not evidence of untested code anymore.

And it is a group of extremes rather than a uniformly weak one: **VOID
is the best-tested app in the ecosystem** (158 routes, 124 tests, one
settlement path for all 25 verticals), and VACAY has 22.

- ~~**Shared roadmap:** moderation and the notification channel. YAP has
  no moderation queue...~~ **Both already closed when this was
  checked, 15 Oct.** `cvnvo/yap/lib/moderation.js` (publish/reject/
  dispute/remove/brigading-detection) predates this document and was
  never actually missing — 36 tests. DREAMS already calls vaco-notify
  on alert (`dreams/server.js:374`). YAP's moderation actions now also
  page ops via that same channel on every publish/reject/remove.
- **Shared risk:** YAP is recorded in the company tree as the highest-
  liability item in the ecosystem, and VOID carries the licensing gates
  on `cannabisDelivery` and `medicalTransportation` that **must not be
  relaxed**.

---

## ▲ GAMES — VDP · VACON-C · VAGO

*The two games directed. VAGO placed here by decision.*

This pairing already exists in code and was not invented for this
document: `vaco-shell/lib/registry.js` bundles **both `vdp` and
`vacon-c` as `Gamified & Simulation`** today.

- **VDP** — the walkable world, 22 districts, the Food District's 11
  owned brands
- **VACON-C** — the civ-sim engine, scoped to its live 5-endpoint
  contract. ~~**paused by decision**~~ **Stale (corrected 11 Dec
  2026)** — see the note below.
- **VAGO** — prediction markets, sportsbook, esports, casino, fantasy,
  Gold Coin, AMOE

- **Shared roadmap:** VAGO's compliance posture. VDP's design-system
  migration (it was one of the two Vite frontends outside it) closed
  25 Sep 2026 — chrome only, see the SYSTEMS section above and
  `vdp/README.md`'s own note.
- ~~**VACON-C stays paused.** Its presence in a public constellation is
  a statement about what it *is*, not permission to resume it.~~
  **Stale (corrected 11 Dec 2026).** `STANDING_INSTRUCTION_ONGOING_
  EVALUATION.md` already drew a real distinction when this was first
  written — build-activity paused (false even then) versus a separate
  go-to-market/public-release hold (real, at the time). That second
  hold has since been overtaken too: build has resumed and continued
  repeatedly on direct human instruction, most recently three more
  real features (tasks #241-243, 11 Dec 2026), each one explicitly
  requested rather than snuck in. Whether a public-release decision is
  still separately held is a question for whoever owns that decision,
  not something this document should keep asserting by default.
- **Honest note on VDP:** VDP is a surface *over* the other seventeen —
  it embeds districts for VOID, HVNTZ, CVNVO, VACAY, Vvltvre, Vault,
  VOKEN, VADO, VEX, VENVM and Analytics. Any constellation it sits in is
  a partial truth. It is here because it is a world you walk around in,
  which is the most honest single answer.

---

## ◇ Internal — not public-facing

**VACON · VSAFE · VACO Analytics · VACO Notify · Shield · VACO Audit ·
VACO Operator · VACO Media · VASH TAP · VACO Passport**

*Directed: VACON is not an app the public sees, so it does not belong in
a public constellation. The five added on 11 Sep 2026, and VASH TAP and
VACO Passport added 25 Sep 2026, follow the same rule — none is an app
anybody opens. VASH TAP and VACO Passport do carry real
`public/index.html` frontends (built 25 Sep 2026, so both meet the
completion report's "has a frontend" criterion) — but the person who
opens one is always acting on behalf of a real HVNTZ business or as a
Tap's spender, never as a customer of VASH TAP or VACO Passport
themselves, which is the line this group actually draws.*

| | What it is | Who consumes it |
|---|---|---|
| **VACON** | The operating network — 14 agents | Internal operations |
| **VSAFE** | The shared safety layer | 6 apps, including CVNVO |
| **VACO Analytics** | The corporate command center | Internal management |
| **VACO Notify** | The one notification channel | VSAFE, DREAMS, Analytics |
| **Shield** | The session layer | Every app that reads `SHIELD_API_URL` |
| **VACO Audit** | The append-only decision record | Every Group-2 route |
| **VACO Operator** | Human-operator credentials and scopes | Group-2 routes |
| **VACO Media** | The media control plane | Vault, Flix, Pods, CHOPZ, VXLLAGE |
| **VASH TAP** | The physical-to-digital tap layer — tap, resolve, pay, attribute | HVNTZ businesses (Tap Points) and their spenders, through V3's ledger |
| **VACO Passport** | The Business Passport, Levels 1-3 | HVNTZ businesses building VACA-verified network history |

These are real, running, and load-bearing — VSAFE especially, since
check-ins, screening and escalation are live mechanics that CVNVO
depends on. They are simply not products a customer opens, and the
public structure should not pretend otherwise.

**The split inside the old VACON-C parent** is deliberate: VACON-C the
game went to ▲ GAMES; VACON the agent network and VSAFE the safety layer
stayed internal. One parent, two different kinds of thing.

- **Consequence worth stating — and since resolved.** This read: "VSAFE
  escalations currently **page nobody**. A safety escalation with no
  notification channel is not a degraded feature — it is a promise the
  product does not keep. Being internal does not lower its priority;
  `vaco-notify` is task #123." VACO Notify was built; it is in the table
  above and running on 8818. The original wording is kept because the
  argument it makes is the reason the app exists.
- VACO Analytics has 7 untested routes.

---

## What each constellation needs next

Drawn from `VACO_ACCELERATION_MATRIX.md` and `COMPLETION_AUDIT.md` when
first written (26 Aug – 11 Sep 2026). **Re-verified 25 Sep 2026** —
most of the original list had already closed and the table was pointing
at finished work, which is worse than pointing at nothing: someone
reading it cold would re-do it.

| | Then (Aug–Sep 2026) | Now, checked 25 Sep 2026 | Real next |
|---|---|---|---|
| **✕ VOID** | 126 untested routes ecosystem-wide; YAP had no moderation queue; DREAMS alerts paged nobody | CVNVO/HVNTZ/YAP all carry real, green test suites (13/84/35 tests) · YAP has `lib/moderation.js` · DREAMS calls `vaco-notify` on alert (`dreams/server.js`) | A suite existing and passing is not the same claim as "every route tested" — re-run a per-route audit before trusting a specific untested-route count again |
| **○ SYSTEMS** | Off-host backups, CI, `requireActor`, VACA tests all open | CI is live (`.github/workflows/ci.yml`) · `requireActor` is in 25 apps' `server.js` · VACA has 17/17 tests | **Off-host backups are still genuinely open** — `DISASTER_RECOVERY.md` §6's sync has never been run against a real remote, confirmed unchanged today. Still the real single point of failure under the ledger 29 apps settle through |
| **■ VOKEN** | VOKEN's eight money flows and VEX's compliance gates both untested | `voken/test/money.test.js` names and covers all eight — packs, raffles, trades, all three auction types, fractional buy, secondary shares, merch, referral spins | VEX's gate is a broker-dealer registration requirement, not a code gap — no test suite closes it |
| **✕ VVLTVRE** | The media vendor decision blocks six surfaces | **Unchanged** — still blocked on the same vendor decision, confirmed today via `COMPLETION_BY_APP.md`'s own standing gap list | Still the single highest-leverage decision in the repo; start with Pods on storage + CDN, no SFU needed |
| **▲ GAMES** | VDP is one of two frontends outside the design system | **Closed 25 Sep 2026** — `vdp` is now a `sync-design-system.sh` target; `App.jsx`'s chrome is real JSX on `vaco-design.css`'s classes | The 25 district view components (`WorldView` and its children) were deliberately left alone — see `vdp/README.md`'s own note on why forcing the design system onto a game canvas isn't a real improvement |
| **◇ internal** | VACO Notify shipped · Analytics had 7 untested routes | Analytics now carries `routeGuards.test.js` alongside `analytics.test.js`, 39 tests total | Same caveat as ✕ VOID — worth a per-route confirmation, not just a suite-passes check, before calling it closed |

**Re-verified again, 15 Oct 2026 — this time the ✕ VOID row's own
"real next" is done.** `cvnvo`, `hvntz`, `dreams`, and `yap` each now
have a `test/server.test.js` that spawns the real server and hits real
routes with `fetch` (modeled on `v4-proxy/test/server.test.js`, the
one real precedent for this pattern in the ecosystem) — the actual
per-route audit this table asked for rather than another suite-passes
check. YAP's moderation actions also now page ops via `vaco-notify` on
every publish/reject/remove, closing the other half of that row's
"real next." The ✕ VVLTVRE row is now substantially less blocked too:
Flix, Pods, CHOPZ, and Vavlt Stvdios' on-demand Video are wired end to
end — see `MEDIA_INFRASTRUCTURE_DECISION.md`'s own "Update 3." The
other four rows are unchanged as of today.

---

## Decisions recorded

So this can be re-litigated against what was actually decided rather
than what was inferred.

**Directed explicitly:**
- VOKEN · VADO · CVLTVRE together, with **VEX added** to make a square
  (and, 25 Oct 2026, **CVLLEX added** on top of that, keeping the
  group named VOKEN and making it a five-point star)
- Vvltvre · Vault · VXLLAGE together
- V3 · V4 · VENVS together
- VOID · HVNTZ · CVNVO together *(superseding an earlier "Combo, Hunts,
  vacay")*
- VDP and VACON-C — "the two games" — together
- VACON excluded from the public structure

**Decided when asked, not guessed:**
- **VACAY** → the VOID group (now ✕), making it a four
- **CHOPZ** → the VVLTVRE group (now ✕), making it a four
- **VACON-C parent split** → the game public, VACON and VSAFE internal

**Resolved, not open:** "Vulcan" in the directive was **a typo for
VOKEN**, confirmed by the founder. It is read as VOKEN throughout and
there is no missing entity here.

**On the name — re-confirmed 25 Oct 2026, same finding as August,
same cause.** When CVLLEX joined as a real fifth member, this
document briefly recorded the group as renamed to "Vulcan" — a
mistake on this document's own part, not a new founder decision: the
same dictation artifact that produced "Vulcan" for VOKEN in August
produced it again in October, and it was read as a deliberate rename
instead of being checked against the resolution immediately above it.
The founder corrected this directly: **there is no Vulcan, anywhere,
in this ecosystem, ever** — every occurrence introduced on 25 Oct
2026 (this document, `vaco-shell/lib/registry.js`, the dashboard
artifact, and comments across `cvllex/`, `voken/`, `vulture-music/`,
`vulture-flix/`, `voidmagic/`) has been corrected back to VOKEN. The
structural decision underneath the naming error stands unchanged:
CVLLEX is the group's real fifth member, and the group is drawn as a
five-point star, ★, rather than a square. Only the name was ever
wrong, both times.

**Still undefined, one level higher:** **VVI**, the grandparent above
VACO, appears in exactly two places in the repo — one line in
`void/lib/taas.js` and a matching line in `void/README.md` — both citing
a `QUICK_INNOVATION_THREAD.md` that is not in the repository. That one
is real and still open. It does not block anything in this structure.

**`vaco-shell` is deliberately in no constellation.** It is the launcher
and session host over all eighteen, the way the design system sits under
all 29 frontends.
