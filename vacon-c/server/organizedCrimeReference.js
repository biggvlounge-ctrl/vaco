// server/organizedCrimeReference.js
//
// Task #161: Italian-American organized crime (La Cosa Nostra) and
// real cartel-subset splits, as their own reference-data module.
//
// ---------------------------------------------------------------------
// Why a new module, rather than namedGangPacks.js
// ---------------------------------------------------------------------
// CLAUDE.md's hundred-and-fifty-third standing rule already named this
// gap and said why it does not belong in `namedGangPacks.js`: that
// file assigns ONE real, city-level street gang to a procedurally
// generated faction, cycling by position (§88) within a single city's
// pack. La Cosa Nostra and the Mexican cartels named here are
// NATIONAL — and in the cartels' case, cross-border — organizations
// with no single city's faction to stand in for them, and the real
// fact worth carrying for the cartels is specifically an INTERNAL
// split or leadership transition, a different shape than "this city
// has this named gang." Forcing either into `namedGangPacks.js`'s
// per-city-faction cycling would misrepresent both.
//
// ---------------------------------------------------------------------
// Reported, not wired to any mechanic — the same posture task #162
// states for its own GRYD data
// ---------------------------------------------------------------------
// Nothing here is read by `worldgen.js`, `crime.js`, or any other
// generator. No generated faction is ever named "the Genovese family"
// or "La Mayiza," no NPC's own ethnicity or ancestry gates whether
// this data applies to them (the identical §9 firewall this file
// holds everywhere else), and no mechanic scales a crime rate or a
// takeover probability from anything in this module. This is a real,
// citable reference table — the same class of "real fact, reported,
// read by nothing that decides an outcome" `gangPacks.
// SELF_REPORT_REFERENCE` already is — not a generation input.
//
// ---------------------------------------------------------------------
// Checked directly this round, not assumed from training data
// ---------------------------------------------------------------------
// La Cosa Nostra's NYC "Five Families" (Bonanno, Colombo, Gambino,
// Genovese, Lucchese) are confirmed REAL AND CURRENTLY ACTIVE as of a
// real October 2025 FBI case: a rigged-poker/NBA-adjacent gambling
// scheme prosecutors tied to La Cosa Nostra. FBI Director Kash Patel
// named the Bonanno, Gambino, Genovese and Lucchese families directly
// in connection with the case; the Colombo family is the fifth of the
// traditional five and is carried here on that same real, longstanding
// basis rather than independently re-confirmed in this specific case.
// An FBI supervisor is quoted describing the mob as "alive and well"
// in the New York City area, with its methods changed rather than its
// existence ended.
//
// Chicago Outfit, the Philadelphia (Bruno-Scarfo) family, the
// Patriarca (New England) family and the Detroit Partnership are real,
// well-documented historical La Cosa Nostra families outside New York
// — carried at a lower, HISTORICAL confidence tier, because this
// round's research re-confirmed only the NYC families' current (2025)
// activity directly; it did not independently re-verify a 2025/2026
// activity citation for each of the other four. Declaring that
// distinction is the twenty-fifth standing rule's own "a declared gap
// beats a fabricated number," aimed at a confidence TIER rather than a
// missing fact.
//
// The three real cartel-subset splits named in the task were each
// checked directly:
//
// - **Sinaloa Cartel: Los Chapitos vs. La Mayiza.** A real, ongoing
//   internal civil war, triggered by the Chapitos faction's alleged
//   July 2024 role in handing Ismael "El Mayo" Zambada García to U.S.
//   authorities — open conflict in Culiacán is dated to 9 September
//   2024. InSight Crime reported in May 2025 that the war threatened
//   to split the cartel in two; a rival trafficker (Fausto Isidro Meza
//   Flores, "Chapo Isidro") allied with La Mayiza against the
//   Chapitos before his own later capture. A figure claiming La Mayiza
//   controls up to 90% of former Chapitos territory traces to unnamed
//   sources and is NOT carried here as a confirmed figure — only the
//   real, multiply-sourced structural fact of the split itself.
// - **Gulf Cartel: Los Metros vs. Los Rojos, and the later Escorpiones/
//   Ciclones fragmentation.** Real and older — the Metros/Rojos split
//   followed the 2010 death of Antonio Cárdenas Guillén (the Rojos'
//   founder), and deepened after Samuel Flores Borrego's killing on 2
//   September 2011, after which the Rojos were pushed south in
//   Tamaulipas. Los Escorpiones emerged later (InSight Crime: 2015,
//   Matamoros/Tampico); sources DISAGREE on how the Escorpiones relate
//   to Los Ciclones (the Metros' own Matamoros-based faction) rather
//   than agreeing and being simplified here — carried as a named
//   disagreement, not smoothed over, the same discipline this file
//   holds for Trinitarios' founding date elsewhere in the registry.
//   InSight Crime's own real headline finding is carried directly:
//   the Gulf Cartel "no longer exists as a unified organization" — the
//   fragmentation IS the fact, the identical shape `orgArchetypes.js`
//   already holds for the Moorish Science Temple's 1929 split.
// - **CJNG (Jalisco New Generation Cartel): a real, current leadership
//   transition, not a two-sided split.** Founder Nemesio Oseguera
//   Cervantes ("El Mencho") was killed by the Mexican military on 22
//   February 2026. U.S. officials named his stepson, Juan Carlos
//   Valencia González ("El Pelón"), as the DEA's top target and
//   presumptive successor — but InSight Crime's own analysis disputes
//   that framing, describing CJNG as actually organized around several
//   regional powerbrokers under a franchise-style model rather than a
//   single cohesive chain of command, so Valencia González's "supreme
//   leader" status is carried here as CONTESTED rather than settled.
//
// ---------------------------------------------------------------------
// No validatePack/assertPack machinery, on purpose
// ---------------------------------------------------------------------
// Every other pack in this registry varies by real-world POSITION (a
// county, a tract, a jurisdiction) and needs a per-world validity
// check for exactly that reason. This module names a small, fixed set
// of real national/transnational organizations with no per-world
// variation at all — the same flat-reference shape `gangPacks.
// SELF_REPORT_REFERENCE` already takes, not the position-cycling shape
// `namedGangPacks.js`'s own `gangFor` has.

'use strict';

const CONFIDENCE_LEVELS = [
  'well-sourced-current', 'historical-well-documented', 'disputed-structure', 'in-flux',
];

const LA_COSA_NOSTRA = {
  description: 'Italian-American organized crime ("the Mafia" / La Cosa Nostra) — a real, '
    + 'named, federally prosecuted organized-crime structure, distinct from any procedurally '
    + 'generated faction or gang this engine creates.',
  currentActivityCitation: 'U.S. v. (October 2025 rigged-poker/NBA-adjacent gambling case): '
    + 'FBI Director Kash Patel named the Bonanno, Gambino, Genovese and Lucchese families '
    + 'directly in connection with the prosecution; the FBI\'s New York field office '
    + 'described the games as creating "a financial pipeline" for La Cosa Nostra; an FBI '
    + 'supervisor is quoted calling the mob "alive and well" in the New York City area.',
  families: [
    {
      name: 'Bonanno crime family', city: 'new-york',
      confidence: 'well-sourced-current',
      note: 'One of the NYC "Five Families," named directly in the October 2025 federal case.',
    },
    {
      name: 'Colombo crime family', city: 'new-york',
      confidence: 'well-sourced-current',
      note: 'The fifth of the NYC "Five Families" — real and longstanding, though not one of '
        + 'the four named directly in the October 2025 case\'s own public statements.',
    },
    {
      name: 'Gambino crime family', city: 'new-york',
      confidence: 'well-sourced-current',
      note: 'One of the NYC "Five Families," named directly in the October 2025 federal case.',
    },
    {
      name: 'Genovese crime family', city: 'new-york',
      confidence: 'well-sourced-current',
      note: 'One of the NYC "Five Families," named directly in the October 2025 federal case.',
    },
    {
      name: 'Lucchese crime family', city: 'new-york',
      confidence: 'well-sourced-current',
      note: 'One of the NYC "Five Families," named directly in the October 2025 federal case.',
    },
    {
      name: 'Chicago Outfit', city: 'chicago',
      confidence: 'historical-well-documented',
      note: 'Real and well-documented historically; this round did not independently '
        + 're-confirm a current (2025/2026) activity citation for it specifically.',
    },
    {
      name: 'Philadelphia crime family (Bruno-Scarfo)', city: 'philadelphia',
      confidence: 'historical-well-documented',
      note: 'Real and well-documented historically; this round did not independently '
        + 're-confirm a current (2025/2026) activity citation for it specifically.',
    },
    {
      name: 'Patriarca crime family', city: 'boston',
      confidence: 'historical-well-documented',
      note: 'The real New England family, centered historically on Providence/Boston; this '
        + 'round did not independently re-confirm a current activity citation for it.',
    },
    {
      name: 'Detroit Partnership', city: 'detroit',
      confidence: 'historical-well-documented',
      note: 'Real and well-documented historically; this round did not independently '
        + 're-confirm a current activity citation for it.',
    },
  ],
};

// Each entry names a real, documented internal cartel fracture or
// leadership transition, never a city-faction roster — see the
// header for why this is a different shape than `namedGangPacks.js`.
const CARTEL_SUBSET_SPLITS = [
  {
    cartel: 'sinaloa-cartel',
    name: 'Los Chapitos vs. La Mayiza',
    type: 'internal-civil-war',
    confidence: 'well-sourced-current',
    originEvent: 'The Chapitos faction\'s alleged role in the July 2024 handover of Ismael '
      + '"El Mayo" Zambada García to U.S. authorities, ending a long-standing alliance '
      + 'between the two factions.',
    openConflictDate: '2024-09-09',
    citedCasualtyFigure: null, // a "nearly 2,000 killed" figure traces to a single outlet
    // (Latin Times) and is not carried here as a confirmed number — the split and its real
    // cause are the confirmed facts; the toll is not independently corroborated in this round.
    note: 'InSight Crime (May 2025) reported the war threatens to split the cartel in two. A '
      + 'rival trafficker, Fausto Isidro Meza Flores ("Chapo Isidro," Guasave Cartel), '
      + 'allied with La Mayiza against the Chapitos before his own later capture. A claim '
      + 'that La Mayiza now controls up to 90% of former Chapitos territory traces to '
      + 'unnamed sources and is not carried here as confirmed.',
  },
  {
    cartel: 'gulf-cartel',
    name: 'Los Metros vs. Los Rojos (-> Los Escorpiones / Los Ciclones)',
    type: 'historical-fragmentation',
    confidence: 'historical-well-documented',
    originEvent: 'The 2010 death of Antonio Cárdenas Guillén (the Rojos\' founder), deepened '
      + 'by the 2 September 2011 killing of Samuel Flores Borrego, after which the Rojos '
      + 'were pushed south within Tamaulipas.',
    openConflictDate: '2011-09-02',
    citedCasualtyFigure: null,
    note: 'Los Escorpiones emerged later (InSight Crime: 2015, Matamoros/Tampico). Sources '
      + 'DISAGREE on how Los Escorpiones relate to Los Ciclones (the Metros\' own '
      + 'Matamoros-based faction), carried as a named disagreement rather than smoothed '
      + 'over. InSight Crime\'s own real finding: the Gulf Cartel "no longer exists as a '
      + 'unified organization" — the fragmentation is the fact.',
  },
  {
    cartel: 'cjng',
    name: 'CJNG leadership transition after El Mencho',
    type: 'leadership-flux',
    confidence: 'disputed-structure',
    originEvent: 'The Mexican military\'s killing of founder Nemesio Oseguera Cervantes '
      + '("El Mencho") on 22 February 2026.',
    openConflictDate: '2026-02-22',
    citedCasualtyFigure: null,
    note: 'U.S. officials named Mencho\'s stepson, Juan Carlos Valencia González ("El '
      + 'Pelón"), as the DEA\'s top target and presumptive successor. InSight Crime disputes '
      + 'that framing directly, describing CJNG as organized around several regional '
      + 'powerbrokers under a franchise-style model rather than one cohesive chain of '
      + 'command — Valencia González\'s "supreme leader" status is carried here as '
      + 'CONTESTED, not settled.',
  },
];

function describeOrganizedCrimeReference() {
  return {
    laCosaNostra: LA_COSA_NOSTRA,
    cartelSubsetSplits: CARTEL_SUBSET_SPLITS,
  };
}

module.exports = {
  CONFIDENCE_LEVELS,
  LA_COSA_NOSTRA,
  CARTEL_SUBSET_SPLITS,
  describeOrganizedCrimeReference,
};
