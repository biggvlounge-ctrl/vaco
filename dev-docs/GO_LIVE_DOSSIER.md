# Go-live dossier — pricing, compliance, cost, and who builds what

**Date:** 2026-09-12 · Covers all 36 apps. **Revised the same day** to add §7 (production running cost) and to close the money-module gap in §8, which the work described there finished. **Revised again 25 Oct 2026** to add VASH Mortgage/Insurance to §2's compliance table and §2b's cost estimate, and to name real AI-production connector candidates in §4b's media-vendor row.

**Read this first.** This document mixes two kinds of statement and
they are marked throughout:

| Mark | Means |
|---|---|
| **[MEASURED]** | Read out of this repository by a command. Re-runnable. If it is wrong, the code is wrong. |
| **[ESTIMATE]** | My judgement. Not from any source document, not verified, and the ranges are wide on purpose. Treat as a starting point for quotes, never as a budget. |

Nothing in the **[ESTIMATE]** sections has been checked against a real
vendor, a real lawyer, or a real payroll. **The single largest cost
driver in this document is a decision you have not made yet** — whether
VAGO and VEX ever handle real money. That one choice moves the total by
roughly an order of magnitude, and it is called out where it bites.

---

## 1. Pricing — the complete list

### 1a. App Store listings **[MEASURED]**

Source: `vaco-shell/lib/seedStore.js`, held by
`scripts/test/store-pricing.test.mjs`. Every one of the 36 apps has a
pricing decision; none is priced by fallthrough.

**Paid — 4 apps**

| App | Price | Model |
|---|---:|---|
| Vex Trading | 60 VC | monthly |
| VENVM | 40 VC | monthly |
| VACON-C | 30 VC | one-time |
| VACO Analytics | 25 VC | monthly |

**Free — 32 apps**, in two groups with the reason recorded:

- **`transacts` (21)** — earns inside itself, so the store already
  takes a cut and charging admission would charge twice:
  VDP, VENVS, HVNTZ, DREAMS, VOID, VOID MAGIC, VOKEN, CVLTVRE, VADO,
  VAGO, VXLLAGE, CVNVO, YAP, CHOPZ, CHOPZ SHOP, VACAY, Vvltvre Music,
  Vvltvre Flix, Vvltvre Pods, Vvltvre Studios, Vavlt Stvdios.
- **`infrastructure` (11)** — a service other apps call, not
  merchandise: V3, VACA, Shield, VACON, VSAFE, V4 Proxy, V4 Search,
  VACO Audit, VACO Operator, VACO Media, VACO Notify.

### 1b. The real pricing model — take rates **[MEASURED]**

The 21 free apps are not free products. They are products whose price
is a percentage, and these are the rates actually in the code:

| Where | Rate | Constant |
|---|---:|---|
| App Store purchase | **15%** | `vaco-shell` `DEFAULT_STORE_TAKE_RATE` |
| Merch | **20%** | `vaco-shell` `DEFAULT_MERCH_TAKE_RATE` |
| Vvltvre Music — manager commission | **17.5%** | `DEFAULT_COMMISSION_PERCENT` |
| Vvltvre Music — label share | **50%** | `DEFAULT_LABEL_SHARE_PERCENT` |
| VOID MAGIC bookings | **15.5%** | `PLATFORM_TAKE_RATE` |
| CHOPZ — apparel | **15%** | `APPAREL_FEE_PERCENT` |
| CHOPZ — general | **7%** | `DEFAULT_FEE_PERCENT` |
| VACAY | **12%** | `PLATFORM_TAKE_RATE` |
| Vvltvre Pods | **10%** | `PLATFORM_TAKE_PERCENT` |
| VAGO — prediction trading fee | **7%**, probability-weighted | `TRADING_FEE_RATE` |
| VAGO — Originals house edge | **1%** (99% RTP) | `ORIGINALS_RTP` |
| VOID — late cancellation | **50%** | `DEFAULT_LATE_CANCELLATION_FEE_RATE` |
| DREAMS — screen owner keeps | **70%** | `SCREEN_OWNER_SHARE` |
| Vavlt Stvdios — creator keeps | **80%** | `CREATOR_SPLIT_PERCENT` |
| V3 — VCoin → VASH | **0.01** | `VCOIN_TO_VASH_RATE` |

**Two of these deserve a second look before launch [ESTIMATE]:** the
VAGO 7% prediction fee is high against Kalshi's real published fees,
and the V3 VCoin→VASH rate is marked *"inferred, not specified
anywhere"* in the code itself — it is a placeholder that has never been
priced deliberately.

### 1c. Merch **[MEASURED]**

11 seeded products, retail 18–52 VC, **margins 54–63%**. Sized against
Printify-style economics (a shirt costing ~$9–13 against $25–30
retail). Zero inventory — nothing manufactured until an order exists.

### 1d. What has never been decided **[ESTIMATE]**

- ~~**VCoin's relationship to a real currency.** Everything above is
  priced in VCoin. Nothing anywhere states what a VCoin is worth in
  money, and until that exists none of these prices is a price.~~
  **Decided, 11 Dec 2026: a flat notional peg, 1 VCoin = $1 USD, for
  pricing and reporting purposes only.** This makes every VCoin price
  in §1a–§1c readable as a dollar figure (30 VC = $30, 60VC/mo = $60/mo,
  and so on) without changing anything else about the product. It is
  explicitly **not** a real-money redemption right and does not move
  this ecosystem out of Scenario A (§2b) — VCoin still cannot be
  cashed out for real dollars, VASH still holds no real bank
  integration (see `v3/VASH_BAAS_VCOIN_ADVANCEMENT.md`, which remains
  "entirely a vendor-selection document" with no commercial
  relationship in place), and §2b's "money transmitter licences (if
  VCoin cashes out)" line stays a Scenario B cost that this decision
  does not trigger. `V3 — VCoin → VASH` (`VCOIN_TO_VASH_RATE = 0.01`
  in `v3/lib/vash.js`) is a separate, still-unresolved internal
  exchange rate between two in-ecosystem units and is untouched by
  this peg — fixing the real-world meaning of a VCoin does not fix
  what a VASH is worth until VASH itself has a real redemption path,
  which is the Scenario B decision this document continues to
  recommend against making to launch. No code changes follow from
  this: it is a pricing/reporting convention, recorded here and in
  the portfolio plan document, not a new constant or feature.
- **Whether the subscriptions are per-seat or per-account.**
- **Whether first-party apps really pay the 15% store rate to
  themselves.** Today they do, and it nets out inside VEGA, but that
  makes every revenue report circular.

---

## 2. Compliance

### 2a. What the code already gates **[MEASURED]**

16 of the 36 apps raise a regulated topic in their own documentation.
The live gates:

| App | Gate | State |
|---|---|---|
| VAGO | Real-money gambling | **Out of scope entirely.** VCoin/Gold Coin only. Real-money settlement code is not to be written without counsel, licence, and age/geo/KYC/AML first. |
| VAGO | Iowa sports betting | Pending a real state licence decision |
| VAGO | Financial-market predictions (stocks, rates) | Parked as securities-adjacent |
| VEX (in VOKEN) | `placeTradeOrder` | Held pending broker-dealer review — **not cleared to move money** |
| VOID | `cannabisDelivery`, `medicalTransportation` | Licensing-gated. **Must not be relaxed.** |
| VOID MAGIC | Geofence | In place |
| CVNVO / YAP | Moderation, safety reporting | Built and tested (`lib/moderation.js`, 36/36) — §2c below once called this the highest-liability gap in the ecosystem, which was never actually true |
| VENVM | Likeness consent | **Throws, does not warn** |
| VXLLAGE | `isVisibleToOthersAtVenue: false` | Deliberate default, stays |
| Vvltvre Flix / Studios / Music | Content licensing | Licence terms modelled; no real rights acquired |
| VACO Operator | Two-person rule, audit-before-authorization | Live |
| V3 (VASH Mortgage) | Real NMLS Mortgage Loan Originator registration (SAFE Act) + a state lending licence | **Not built, not licensed.** VCoin-denominated loan administration only — real amortization, real underwriting decision, real VCoin settlement. Built 25 Oct 2026. |
| V3 (VASH Insurance) | A real state insurance producer licence, and either carrier status or a real MGA agreement with a licensed carrier | **Not built, not licensed.** VCoin-denominated quote/policy/claims administration only, the same real MGA shape (Milliman) without the real licence behind it. Built 25 Oct 2026. |
| VACA (local chain) | None — a real, tamper-evident hash-chain over VACA's own decisions, not a regulated financial instrument | **Built and live.** `vaca/lib/blockchain.js` — every approve/reject appends a real linked block; `verifyChainIntegrity` recomputes the whole chain rather than trusting a stored flag. No external network, no token, no custody — nothing here raises a new compliance gate. Built 25 Oct 2026. |
| VACA (public-chain anchoring) | None specific to this repo, but publishing a hash to a public chain is an irreversible, costly, public act, and the wallet that pays for it is a real financial instrument once funded | **Built, not configured.** `vaca/lib/publicChainAnchor.js` — real `ethers`-based client, operator-gated and decision-logged, that throws a specific refusal rather than fabricating a transaction when `VACA_CHAIN_RPC_URL`/`VACA_CHAIN_PRIVATE_KEY` are unset (the default, today). Needs a funded wallet and an RPC provider account before it does anything — neither exists yet, and creating either is a real-money decision for the operator, not something built or funded automatically. Built 25 Oct 2026. |
| VDEX | State real-estate-licensing / RESPA / fair-housing exposure — seller-lead intake with consent capture, "buyer mandates," and acquisitions move past research-only data | **Not named anywhere in VDEX's own docs**, unlike every other row in this table — added here 11 Dec 2026 following a direct audit. No licence held, no counsel review on file. |

**Everything settles in VCoin or Gold Coin. No real-money path exists
anywhere in the repository.** That is the single most important
compliance fact here, and it is what keeps the list below hypothetical
— VASH Mortgage and VASH Insurance included, per their own module
headers.

### 2b. What it costs **[ESTIMATE — the widest ranges in this document]**

Two scenarios, because the gap between them is the whole decision:

**Scenario A — stays play-money (VCoin/Gold Coin only).**

| Item | Range (USD/yr) |
|---|---:|
| Privacy counsel — GDPR/CCPA, a dating app and a safety app hold sensitive data | $15k–40k |
| Terms, privacy policy, sweepstakes/AMOE review for VAGO's Gold Coin model | $10k–30k |
| Content moderation staffing (see §2c) | $60k–200k |
| Trademark filings across the brand portfolio | $10k–35k |
| **Total** | **~$95k–305k** |

**This total excludes VASH Mortgage and VASH Insurance — both are a
different scenario, not an add-on to this one**, the same way VAGO's
real-money path is Scenario B below rather than a line item here.
Real small-dollar mortgage lending (per-state NMLS Mortgage Loan
Originator registration under the SAFE Act — background check,
pre-licensure and continuing education, state-specific add-ons such
as a surety bond) and real small-scale insurance (a state producer
licence, plus either becoming a licensed carrier — reserves, solvency,
rate filings — or a real MGA agreement with one) are each their own
realistic floor in the low hundreds of thousands per state/line
**[ESTIMATE, not independently priced this session]**, comparable in
shape to §2b's gaming-licence figures below. **My recommendation
[ESTIMATE]:** launch both the same way the rest of this ecosystem
launches — VCoin-denominated, inside VASH, proving the real mechanic
(amortization, underwriting, claims administration) with no users at
risk — and treat real licensing as a second, later decision once the
Villages pilot site (a real, named, currently-for-sale property —
see `dev-docs/VILLAGES_REAL_ESTATE_STRATEGY.md`) is actually under
VACO's ownership. A real mortgage or a real insurance policy against
a real house is exactly the kind of commitment that should follow
licensing and counsel, not precede it.

**VACA's blockchain capability is two different cost lines, not one.**
The local hash-chain (`vaca/lib/blockchain.js`) is already live and
costs nothing beyond what VACA already runs on — it is a data
structure, not a network. Public-chain anchoring
(`vaca/lib/publicChainAnchor.js`) is real, working code with a real
ongoing cost once activated: gas for every anchored hash (cents to a
few dollars per transaction depending on chain and congestion
**[ESTIMATE]**), plus whatever an RPC provider charges past its free
tier (Alchemy/Infura-class providers: $0–50/mo at this volume
**[ESTIMATE]**), plus the operational cost of actually custodying a
funded wallet's private key — the same "who holds the keys" question
as any real crypto custody, and not one this document can discharge
by writing code. **My recommendation [ESTIMATE]:** leave public
anchoring unconfigured until there is a real reason to pay a public
network to notarize a VACA decision — the local chain already gives
tamper-evidence for free; anchoring buys independent, third-party
timestamping, which only matters once an outside party needs to
verify a decision without trusting VACA's own server.

**Scenario B — VAGO and/or VEX go real-money.** This is a different
company, not a feature.

| Item | Range (USD) |
|---|---:|
| Gaming counsel, per jurisdiction | $50k–150k each |
| Gaming licence, per state | $50k–500k+ each, plus bonds |
| Broker-dealer registration (VEX) — FINRA member firm | $150k–500k setup, then ongoing |
| Money transmitter licences (if VCoin cashes out) | $100k–1M+ across states |
| KYC/AML programme — vendor, officer, ongoing | $75k–250k/yr |
| Age/geo verification vendor | $15k–60k/yr |
| **Realistic floor for one state, one vertical** | **~$400k–1M in year one** |

**My recommendation [ESTIMATE]:** do not go to Scenario B to launch.
The play-money ecosystem is a complete, demonstrable product. Real
money is a second company you start once the first one has users.

### 2c. Content review is a human process **[MEASURED as a standing rule]**

This repo's standing rule is explicit and I have not tried to automate
around it. What that means in headcount **[ESTIMATE]**:

- CVNVO, YAP, VXLLAGE, CHOPZ and DREAMS all need a human queue.
- At demo scale: **0 FTE** — no real users.
- At first real users: **1 part-time reviewer**, ~$25–45k.
- At scale: **3–5 FTE plus a lead**, $180k–400k, and a vendor
  (Hive, Sift, or similar) for the first-pass filter at $2–10k/mo.

~~**YAP has no moderation queue today** — nothing reviews a report
before it counts against a subject. That is the single
highest-liability gap in the ecosystem and it is a build, not a
hire.~~ **Was never actually true** — `cvnvo/yap/lib/moderation.js`
predates this document and was never checked before this line was
written; see item 8 in §8 below. The real headcount gap
above (CVNVO/YAP/VXLLAGE/CHOPZ/DREAMS still need a human in the
queue the code already builds) stands regardless.

---

## 3. Licences

### 3a. Software licences you already depend on **[MEASURED]**

Everything in the runtime is permissive (MIT/Apache/BSD): Node 22,
Express, `pg`, Vite. **No copyleft obligation anywhere in the
dependency tree that would force disclosure.**

Two that need a real decision:

- **LiveKit** (the SFU, in Compose, never started) — Apache 2.0
  self-hosted, or LiveKit Cloud at roughly $0.30–0.50/GB egress
  **[ESTIMATE]**.
- **PostgreSQL** — PostgreSQL Licence, permissive. Managed hosting is
  the cost, not the licence.

### 3b. Content and rights licences **[MEASURED as modelled, not held]**

Vvltvre Flix, Studios and Music model licence terms — `licenseFee`,
`licenseExpiresAt`, `licenseNonExclusiveTitle`. **No real rights to any
real content have been acquired.** Every catalogue is fixture data.
Acquiring even a small real catalogue is a negotiation per title and
the largest single unknown in the media group **[ESTIMATE]**.

### 3c. Business registrations **[ESTIMATE]**

Entity formation, registered agent, and annual filings across the
company tree: **$5k–25k/yr** depending on how many of the entities in
`dev-docs/CORPORATE_STRUCTURE.md` are actually incorporated rather than
being organisational fiction. **Decide which entities are real before
paying to register 20 of them.**

---

## 4. Development — what is left, and who should do it

### 4a. What is genuinely done **[MEASURED]**

| | |
|---|---|
| Apps | 36 (34 backends, 2 Vite frontends) |
| Automated tests | **1609**, green |
| Structural criteria met | **100%** of 260 |
| Backends on Postgres | 29 of 34 |
| Apps with a UI | 31 of 36, **all 31 on the shared design system** |
| Mutating routes accounted for | 520 (469 guarded, 51 declared open with a reason) |
| Full-stack memory | 0.82–0.86 GB across 38 processes |
| Backup → destroy → restore → restart | Drilled end to end, passed |

**100% of structural criteria means nothing structural is missing. It
does not mean the products are finished** — the report says so itself.

### 4b. What is actually left **[MEASURED gaps, ESTIMATE effort]**

**This table itself had gone stale — corrected 15 Oct 2026, read this
note before the rows below.** Three of six rows were already closed
by the time this document's own later sections (§8, §9) were written,
and the table was simply never updated to match. The project owner
read this table and reasonably concluded V3/V4 and CVNVO/YAP "hadn't
been done at all" — they had; this table was wrong, not the code.
Re-verified directly against the running code on the date above, not
assumed from either version of this table.

| Work | Why it matters | Effort |
|---|---|---|
| ~~**Media vendor decision + integration**~~ **Mostly closed, 15 Oct.** | Flix, Pods, CHOPZ, and Vavlt Stvdios' on-demand Video are wired end to end — what's left for those four is an object store + CDN vendor pick, a config line once decided. Still genuinely blocked, each for its own reason: Vavlt Stvdios' *live* eight-screen wall (real-time transport vendor), VENVM (no AI-video-generation vendor), DREAMS (no screen hardware exists). See `MEDIA_INFRASTRUCTURE_DECISION.md`'s own "Update 3." **Real candidate connectors checked 25 Oct 2026** (none installed, none a drop-in Runway/Kling/Sora/Midjourney-class generator — that tier isn't in the connector directory at all): audio — **ElevenLabs** or **Synthflow** (voice agents), **Speko** (narration/transcription); image — **Adobe** (Firefly-class generative tools, needs an Adobe account), **Hugging Face** (indirect, search-then-run access to open models); video — **Riverside** (real editing/polish of existing footage, not generation), **Orshot** (template-based image/video/PDF automation). Any of these is a real account/API-key decision, the same shape as the object-store/CDN pick already named here, not a build gap. | Config only for the four; vendor decision + integration still open for the other three; the audio/image/video connectors above are the same kind of decision, not yet made |
| ~~**14 untested money modules**~~ **Closed 12 Sep** — this row was never removed when §8.7/§9 below recorded the fix. Re-verified 15 Oct: `shared/settleOnce.js` is still synced to 10 apps (grew from 6), vago's (casino) suite is 120/120. | — | — |
| ~~**YAP moderation queue**~~ **Was never actually missing** — `cvnvo/yap/lib/moderation.js` (publish/reject/dispute/remove/brigading-detection) predates this session; 36/36 tests pass. As of 15 Oct it also pages ops via vaco-notify on every action. | — | — |
| **Off-host backups** | Database disk and backup disk are currently the same disk | 1 eng, 3–5 days |
| **Docker build test + TLS + domain** | 36 build contexts never build-tested; nginx terminates plain HTTP | 1 DevOps, 1–2 weeks |
| **No HTTP-level route tests in `cvnvo`/`hvntz`/`dreams`** | The specific "126 routes, cvnvo 59/hvntz 40/dreams 22/yap 5" count is itself stale (re-measured 15 Oct: cvnvo 59 — still matches; hvntz 62 total routes/33 mutating, not 40; dreams 27 total/15 mutating, not 22). The real, current gap: all three apps' tests call lib functions directly, never issue a real HTTP request through Express (no `supertest` or equivalent anywhere in this 36-app ecosystem). Business logic is thoroughly tested; the HTTP wiring layer (route registration, middleware order, body parsing) is not. | 1 eng, 1–2 weeks — a new pattern to introduce, not 126 routes' worth of business logic to write |

### 4c. Who should build it **[ESTIMATE]**

**Do not hire 10 people.** The codebase has unusually strong internal
conventions — shared modules synced across 203 copies, a house style
for comments that explain *why*, tests that must be watched failing
before they are trusted. A large team would dilute that faster than it
would add throughput.

| Role | Count | Why this one |
|---|---:|---|
| **Senior full-stack (Node/Express)** | 2 | The money modules and the untested routes. Must be someone who writes the failing test first. |
| **Media/streaming engineer** | 1 | HLS/CDN/LiveKit. The six blocked surfaces are one person's job, not a team's. |
| **DevOps/SRE** | 1 (or fractional) | Docker, TLS, backups, monitoring. Could be 0.5 FTE or a contractor. |
| **Trust & Safety lead** | 1 | Owns the moderation queues and the human process. Not an engineer. |
| **Product designer** | 0.5 | §5 below. The design system exists; this is applying it, not building it. |

**~5 people.** At US senior rates **[ESTIMATE]** that is roughly
$700k–1.1M/yr fully loaded; offshore or mixed, $250k–450k.

**Where [ESTIMATE]:** this codebase is documentation-heavy and
convention-heavy, which suits a **small co-located or heavily-overlapping
remote team** far better than a distributed contractor pool. My
recommendation is 2–3 in one timezone with real overlap, not 6 across
five timezones. The repo's conventions are learnable from the code
itself — the comments genuinely explain the reasoning — which lowers
onboarding cost more than most codebases.

**Who not to use:** an agency that bills by feature. Almost every
defect found in this repo lately was found by *driving the thing and
measuring*, not by building the next item on a list.

### 4d. Five-app deep audit, 11 Dec 2026 **[MEASURED]**

VDEX, VDP, Vex Business, CVLLEX, and VACO MCP predate the four older
completion trackers and had never been individually audited at this
document's depth before now — each row of this plan's own per-app
table called this out. All five were driven directly (tests actually
run, code actually read), not assumed from their own documentation.

| App | Persistence | Guarded routes | Tests (run live) | Launch blocker |
|---|---|---|---|---|
| **VDEX** | Real PostGIS migrations exist (`db/migrations/`) but the live server defaults to a flat JSON file; a migration script is an unrun opt-in upgrade. | Real JWT auth + 7-role matrix (`backend/authentication.js`/`authorization.js`) — but **only when `VDEX_AUTH_MODE=required` is set**. Unset (the default): every route open, no tenant isolation. Undocumented. See §8.14. | **95/95 pass** | **Two real gaps**, both new: the auth-default above, and no real-estate-licensing review on file (§2a). Not structurally blocked otherwise — a complete, tested MVP. |
| **VDP** | Real — `lib/persistencePg.cjs`, Postgres pool. | `serviceAuth` wired globally; `shieldAuth` in use. 211 routes, 115 mutating (exact guarded/open split not broken out this pass). | **951 pass, 0 fail** (corrects this plan's earlier "62 tests" — that was files, not cases) | None found. VACON-C integration (via `src/lib/vacancyClient.js`, a real HTTP client against VACON-C's live API) confirmed real, not just claimed. |
| **Vex Business** | Real — Postgres via Alembic (`migrations/versions/a8134230c660_initial_schema.py`). | None — by design. It's internal-only research tooling; nothing external calls it, so there is nothing to guard yet. A real live-trading interlock (`Settings.is_live_trading_armed`) gates the one real-money path, unarmed by default. | **164 passed, 1 error** (the one error is a missing local Postgres server in this sandbox, not a code defect) | None to keep running as internal research. **Structural outlier: Python/FastAPI, not Node** — the plan's 5-person staffing table doesn't cover it; it needs its own Python-literate engineer if developed further. Going to live trading would need FINRA broker-dealer registration — Scenario B money, not Scenario A. |
| **CVLLEX** | Real — shared `storeBackend.js` JSON-file pattern (same as world-layer/venvs/hvntz/void/voken). | 9 routes, 5 mutating, all real actor/ownership checks server-side. | **27/27 pass** | No real vendor integration for physical production exists yet — by design (orders are human-confirmed), matching the same shape as §4b's media-vendor gap. `CVLLEX_VENDOR_OUTREACH.md` already names real current candidates (Diggers Factory, Printful/Printify, Doxzoo/Lulu); none picked yet. |
| **VACO MCP** | None — fully stateless pass-through to other services (no `fs` import anywhere). | Carries one `VACO_SERVICE_TOKEN` through `serviceAuth` at the destination; fails closed if unset. Money-moving routes (V3 transfers, VOKEN purchases, VAGO settlements) are deliberately excluded and pinned by a dedicated test; an SSRF probe against its one URL-shaped parameter is also tested and refused. | **14/14 pass** | None found. The plan's claim that it was "built after v4-proxy's routes were guarded" holds up in code and tests, not just prose. |

**One real, actionable finding came out of this: VDEX's auth defaults
to open, not locked (§8.14/§9.9).** Everything else above confirms
existing claims or closes an open question without surfacing a new
one.

---

## 5. Making it feel like apps and games, not a monorepo

### 5a. What already helps **[MEASURED]**

- All 31 UIs share one design system.
- The App Store groups 26 products across 7 sections, with a second
  view by constellation (■ ✕ ○ ▲ ◇) so it never reads as a flat wall.
- Demo content seeds at boot, so nothing opens empty.
- VDP is a walkable world embedding 11+ other apps as districts.

### 5b. What would move it most **[ESTIMATE]**

1. **VDP is the answer to "make it feel like a game" and it is already
   built.** It is a world you walk around in that embeds VOID, HVNTZ,
   CVNVO, VACAY, Vvltvre, Vault, VOKEN, VADO, VEX, VENVM and Analytics
   as districts. Lead with VDP, not with the launcher. Biggest
   perceived change for the least work.
2. **One onboarding, once.** Right now a user meets 26 products. Give
   them three: a world (VDP), a feed (VXLLAGE or CHOPZ), and a wallet
   (V3). Everything else should be discovered from inside those.
3. **Make VCoin visible everywhere.** A shared wallet balance in the
   masthead of every app is the thing that makes 36 apps feel like one
   ecosystem rather than 36 tabs.
4. **Progression.** Games feel like games because state accumulates.
   VACON-C, VDP and VAGO all have progression; nothing surfaces it
   across apps. A single "what you've done across VACO" view would do
   more than any individual app feature.
5. **Native shells last.** Wrapping in React Native or Capacitor is
   real work and buys less than items 1–4. Do it when there are users.

---

## 6. Marketing **[ESTIMATE — this is the section I am least able to ground]**

I have no market data, no audience, and no budget from you, so this is
structural advice only.

- **Lead with one product, not 36.** "36 apps" reads as unfocused to
  everyone except an investor who already believes you. VDP or VAGO
  are the two that demo in 30 seconds.
- **The ledger is the actual story.** Real VCoin moving between 29 apps
  through one auditable ledger, with settlement atomicity and an
  append-only decision record, is genuinely unusual. Most "super-app"
  pitches cannot show that. It is a better story than any single app.
- **The prediction market is timely.** Polymarket and Kalshi have made
  the format legible to a mainstream audience this year.
- **Budget [ESTIMATE]:** a credible soft launch is $25k–75k (brand,
  landing, a short film of VDP, seeded community). Paid acquisition
  before retention is proven is money set on fire — and retention
  cannot be proven while six media surfaces cannot play anything.
- **Sequence:** fix media → prove retention on one app → then market.

---

## 7. Production running cost — what it costs to keep the lights on

**The headline, and it is [MEASURED]: the entire 36-app ecosystem uses
0.82–0.86 GB of memory.** That is the number that decides this whole
section. It means production is one modest machine, not a cluster, and
every hosting estimate below starts from that fact rather than from how
many services the compose file has.

### 7a. What the system actually needs **[MEASURED]**

Read out of the repo and off the running stack:

| | Figure | Source |
|---|---|---|
| App services | 36 | `deploy/generate-docker-compose.js` output |
| Containers including infrastructure | **39** (36 + nginx + LiveKit + Postgres) | same |
| Persisted volumes | 30 | same |
| Memory, all 36 apps, 38 processes | **0.82–0.86 GB** | PSS and MemAvailable-on-shutdown, two independent methods |
| Memory, 5 apps + gateway, 11 processes | **0.13 GB** | same |
| Dependencies on disk, all apps | **301 MB** | `du -shc */node_modules` |
| Backends on Postgres with `DATABASE_URL` | 29 of 34 | `SYSTEM_OF_RECORD.md` §3 |
| Apps safe to run as two containers | **1** (V3) | §3 — the other 28 use one document behind an optimistic version check |
| AI model in use | `claude-sonnet-4-6`, `max_tokens: 1000` | `v4-proxy/server.js` |

**Two of those constrain the architecture more than the price does.**
Only V3 can be horizontally scaled, so "more traffic" means a bigger
box before it means more boxes. And the 0.86 GB is app memory only —
Postgres, nginx and the OS are on top.

### 7b. Three tiers, and what each is for **[ESTIMATE — vendor prices are not quoted]**

| | Demo / pilot | Production, single region | Production, redundant |
|---|---|---|---|
| Shape | 1 VPS, everything on it | 1 app host + managed Postgres | 2 app hosts + managed Postgres with a replica |
| Compute | 4 GB / 2 vCPU | 8 GB / 4 vCPU | 2 × 8 GB / 4 vCPU |
| Compute, USD/mo | $20–40 | $50–90 | $120–200 |
| Managed Postgres, USD/mo | — (on the box) | $50–120 | $150–350 (HA) |
| Object storage + CDN (media), USD/mo | $5–15 | $25–100 | $50–250 |
| Egress, USD/mo | $0–10 | $20–100 | $50–300 |
| Backups, off-host, USD/mo | $5 | $10–30 | $20–60 |
| Monitoring / logs, USD/mo | $0 (self-hosted) | $0–50 | $50–150 |
| TLS + domain, USD/yr | $15–40 | $15–40 | $15–40 |
| **Monthly subtotal** | **$30–70** | **$155–490** | **$440–1,310** |

**The demo tier is not a compromise.** 0.86 GB of app memory fits a
4 GB box with room for Postgres beside it, and the whole stack has been
run that way. Anyone who tells you a 36-service system needs a cluster
has not measured this one.

### 7c. The two variable costs, which are the ones that surprise people **[ESTIMATE]**

Everything above is fixed. These are not, and both scale with usage
rather than with the number of apps.

**Real-time media (LiveKit).** This blocks six surfaces and is the
largest single unknown in the document. Self-hosted, the SFU is
bandwidth: roughly 1–2 Mbit/s per active video participant, so 50
concurrent participants is ~50–100 Mbit/s sustained and that is an
egress bill, not a compute one — order $100–500/mo at that level.
Hosted LiveKit Cloud prices per participant-minute instead, which is
cheaper below a few thousand minutes a month and more expensive above
it. **Nothing here has been benchmarked: the SFU has never been
started.** See §8.

**The AI layer (`v4-proxy`).** One app, one API key, and the only line
item that can grow without the user count growing. It calls
`claude-sonnet-4-6` with `max_tokens: 1000`, so the cost per call is
bounded on the output side and unbounded on the input side — a long
conversation re-sends its history. Budget it per call, not per user,
and put a spend cap on the key. The per-IP rate limiter in
`v4-proxy/server.js` protects the key from a single hammering client;
it does not protect a budget from ordinary popularity.

### 7d. Storage growth, and the one place it bites **[MEASURED]**

Most apps store small documents. Two grow without a bound and both are
still file-backed: `vaco-shell` and `vaco-analytics`. Measured cost of
a single mutating request against store size, because the whole store
is written on each one:

| Store size | Per mutating request |
|---|---:|
| 0.1 MB | 1 ms |
| 1.1 MB | 11 ms |
| 5.7 MB | 62 ms |
| 23 MB | **662 ms** |

**This is a latency cost, not a storage cost — and it is the cheapest
one on this page to get wrong.** Disk for 23 MB is free; a 662 ms
response is not. The fix is named in `shared/persistence.js`: past a
few megabytes per store, move those two to Postgres like the other 28,
or to `node:sqlite`, which needs no package. Until one of those
happens, the analytics `alerts` array has no retention policy.

### 7e. What is NOT in any of these numbers **[MEASURED as absent]**

Said plainly because a cost table invites being read as complete:

- **People.** §2b's compliance staffing and §4c's team are the large
  numbers in this document, and they are 10–100× the infrastructure.
  Infrastructure is the cheapest part of running this.
- **Payment processing.** No processor is integrated. If VCoin ever
  touches real money, 2.9% + 30¢ per transaction is a revenue line, not
  a hosting line — and it lands in Scenario B, §2b.
- **Anything in Scenario B.** Licences, bonds and KYC vendors dwarf
  everything above.
- **A real load test.** None of these figures come from concurrent
  users. They come from a booted stack and measured stores. **The
  per-request numbers in §7d are single-threaded**, so treat the
  production tiers as a starting point for a load test rather than its
  result.

---

## 8. The honest gaps, collected

**[MEASURED]** — every one of these is stated elsewhere in the repo and
none is hidden:

1. ~~**Real-time media** blocks six surfaces.~~ **Mostly closed, 15
   Oct**: Flix, Pods, CHOPZ, and Vavlt Stvdios' on-demand Video are
   wired; only the live wall (vendor), VENVM (vendor), and DREAMS
   (hardware) remain, each already correctly a vendor/budget decision
   rather than an effort gap.
2. **Docker has never been build-tested** — 36 build contexts.
3. **Backups are same-host only.** The database disk and its backup
   disk are the same disk.
4. **No TLS, no domain.** nginx terminates plain HTTP on :80.
5. **The LiveKit SFU has never been started.** No audio has crossed it.
6. **`.replit` and `replit.nix` have never run on a real container.**
7. ~~**14 money-moving modules have no test.**~~ **Closed on 12 Sep,
   and it found more than expected.** Every money-moving module in the
   repo has now been either tested or driven directly. **14 real
   defects**, each measured before it was fixed: 13 were the same
   check-then-await race (a guard reads a status or a remaining
   capacity, `await` yields, every concurrent caller passes and every
   one pays) and the 14th was an unvalidated merch take rate that
   charged 70 VCoin for a 30 VCoin order. Two modules
   (`vaco-shell/lib/appStore.js`, `vaco-shell/lib/merchStore.js`) were
   probed and found sound on the split arithmetic, stated as a result
   rather than left unexamined. Fix: `shared/settleOnce.js`, one
   implementation synced to 6 apps.
8. ~~**YAP has no moderation queue.**~~ **Was never actually true** —
   `cvnvo/yap/lib/moderation.js` predates this document and was never
   checked before this line was written. 36/36 tests pass; now also
   pages ops via vaco-notify on every action (15 Oct).
9. ~~**VCoin has no stated value in any real currency.**~~ **Decided,
   11 Dec 2026** — see §1d. A flat notional peg (1 VCoin = $1 USD),
   pricing/reporting only, not a real-money redemption right.
10. **A guard being present is not a guard being right** — the route
    audit says so in its own output.
11. **VASH Mortgage and VASH Insurance (built 25 Oct 2026) are real
    administration systems with no real licence behind them.** Same
    shape as item 9 above, deliberately: real amortization,
    underwriting, and claims mechanics, settled in VCoin, with no
    NMLS mortgage-lending registration and no state insurance
    producer/MGA licence — see §2a/§2b.
12. **VACA's public-chain anchoring (built 25 Oct 2026) is real code
    with no real wallet or RPC provider behind it.** The local
    hash-chain is genuinely live and needs nothing further. Anchoring
    a hash to a public chain is unconfigured by design, refuses with a
    specific error rather than fabricating a transaction, and will not
    do anything until a real funded wallet and RPC provider are
    supplied — a real-money custody decision, not a code gap. See
    §2a/§2b.
13. ~~**`VACO_OPERATOR_BOOTSTRAP` defaulting empty is a silent full
    outage.**~~ **Fixed, 11 Dec 2026** — `vaco-operator/server.js`
    now distinguishes "operators already exist" from "store is empty
    and no credential was ever set," and warns loudly at boot only in
    the second case. See §4b.
14. **VDEX's tenant isolation and auth default to open, not locked,
    when `VDEX_AUTH_MODE` is unset.** Found 11 Dec 2026 during the
    5-app audit (§4d). Real JWT auth and a 7-role permission matrix
    exist (`backend/authentication.js`, `backend/authorization.js`)
    but only activate when `VDEX_AUTH_MODE=required` is explicitly
    set; the default ("local-demo") runs every route open with no
    tenant isolation, on a system holding seller PII. Undocumented in
    `README.md`, `VDEX_MASTER_SPEC.md`, and
    `config/integrations.env.example`. Same silent-fail shape as item
    13, inverted: there, unset meant locked; here, unset means open —
    the more dangerous direction for a default. ~~**Not yet fixed**~~
    **Fixed, 12 Dec 2026.** `vdex/backend/server.js` now `console.warn`s
    this exact condition at boot (naming the open-route/no-tenant-
    isolation risk by name), without changing the default itself --
    local-demo mode stays the documented, backward-compatible default
    for local development; only the silence around it is gone. Two
    dedicated tests (`vdex/tests/auth-mode-warning.test.js`) spawn the
    real server both ways and assert the warning fires exactly where
    it should and nowhere else. `README.md` and
    `config/integrations.env.example` now name `VDEX_AUTH_MODE`
    explicitly, closing the documentation gap this item found.
    **Still open:** the real-estate-licensing compliance review (§2a)
    is a separate, not-yet-addressed gap.

---

## 9. If I had to pick the order

**[ESTIMATE]**

| # | Do this | Because |
|---|---|---|
| ~~1~~ | ~~Test the 14 money modules~~ — **done 12 Sep** | 14 defects found, all measured and fixed; see §8.7 |
| 2 | Decide the media vendor (object store/CDN; real-time transport) | Flix/Pods/CHOPZ/Vault-Video now only need the former; the live wall still needs the latter |
| 3 | Off-host backups | Cheapest real risk reduction in the list |
| ~~4~~ | ~~YAP moderation queue~~ — **was never actually missing** | Already built; see §8.8 |
| 5 | Docker build + TLS + domain | Required before anyone outside sees it |
| ~~6~~ | ~~Price VCoin against something real~~ — **done 11 Dec 2026** | Pegged 1 VCoin = $1 USD, pricing/reporting only; see §1d |
| 7 | VDP-first onboarding | Biggest perceived quality gain per hour |
| 8 | Compliance counsel, Scenario A only | Cheap, and it scopes everything else |
| ~~9~~ | ~~Fix VDEX's open-by-default auth~~ — **done 12 Dec 2026** | Now warns loudly at boot instead of staying silent; see §8.14 |
| 10 | VDEX real-estate-licensing review | Untouched by any counsel so far; see §2a |

Real money (Scenario B) is deliberately absent from that list.
