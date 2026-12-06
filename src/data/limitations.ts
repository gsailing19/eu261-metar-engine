export interface CountryLimitationInfo {
  countryIso: string;
  countryName: string;
  years: number;
  note: string;
}

/**
 * National limitation periods for claims under Regulation (EC) No 261/2004 and UK261.
 * Applies to all flights BEFORE 2027-10-23 (EU 2026/2202 is non-retroactive).
 */
export const EC261_LIMITATION_BY_COUNTRY: Record<string, CountryLimitationInfo> = {
  GB: {
    countryIso: "GB",
    countryName: "United Kingdom",
    years: 6,
    note: "6 years in England, Wales & Northern Ireland (5 years in Scotland) under UK261.",
  },
  IE: {
    countryIso: "IE",
    countryName: "Ireland",
    years: 6,
    note: "6 years from the flight date under Irish contract limitation law.",
  },
  DE: {
    countryIso: "DE",
    countryName: "Germany",
    years: 3,
    note: "3 years counting from the end of the calendar year in which the flight took place (§ 195, § 199 BGB).",
  },
  AT: {
    countryIso: "AT",
    countryName: "Austria",
    years: 3,
    note: "3 years from the flight date under Austrian civil law.",
  },
  FR: {
    countryIso: "FR",
    countryName: "France",
    years: 5,
    note: "5 years from the flight date under Article 2224 of the French Civil Code.",
  },
  ES: {
    countryIso: "ES",
    countryName: "Spain",
    years: 5,
    note: "5 years from the flight date under Spanish civil limitation rules (Art. 1964 CC).",
  },
  NL: {
    countryIso: "NL",
    countryName: "Netherlands",
    years: 2,
    note: "2 years from the flight date under Dutch Civil Code (Book 8).",
  },
  BE: {
    countryIso: "BE",
    countryName: "Belgium",
    years: 1,
    note: "1 year from the flight date under Belgian aviation transport limitation law.",
  },
  PL: {
    countryIso: "PL",
    countryName: "Poland",
    years: 1,
    note: "1 year from the flight date under Polish Supreme Court resolution (III CZP 111/16).",
  },
  IT: {
    countryIso: "IT",
    countryName: "Italy",
    years: 2,
    note: "2 years from the flight date under Italian navigation code practice.",
  },
  PT: {
    countryIso: "PT",
    countryName: "Portugal",
    years: 3,
    note: "3 years from the flight date under Portuguese civil limitation practice.",
  },
  CH: {
    countryIso: "CH",
    countryName: "Switzerland",
    years: 2,
    note: "2 years from the flight date under Swiss aviation practice.",
  },
  SE: {
    countryIso: "SE",
    countryName: "Sweden",
    years: 3,
    note: "Must notify airline within a reasonable time (~2 months recommended); general statutory period up to 10 years, practical enforcement 3 years.",
  },
  DK: {
    countryIso: "DK",
    countryName: "Denmark",
    years: 3,
    note: "3 years from the flight date under Danish Limitation Act.",
  },
  NO: {
    countryIso: "NO",
    countryName: "Norway",
    years: 3,
    note: "3 years from the flight date under Norwegian Limitation Act.",
  },
  FI: {
    countryIso: "FI",
    countryName: "Finland",
    years: 3,
    note: "3 years from the flight date under Finnish Limitation Act.",
  },
  CZ: {
    countryIso: "CZ",
    countryName: "Czechia",
    years: 3,
    note: "3 years (notice to carrier recommended within 6 months).",
  },
  HU: {
    countryIso: "HU",
    countryName: "Hungary",
    years: 5,
    note: "5 years from the flight date under Hungarian Civil Code.",
  },
  GR: {
    countryIso: "GR",
    countryName: "Greece",
    years: 5,
    note: "5 years from the flight date under Greek Civil Code.",
  },
  RO: {
    countryIso: "RO",
    countryName: "Romania",
    years: 3,
    note: "3 years from the flight date under Romanian Civil Code.",
  },
  BG: {
    countryIso: "BG",
    countryName: "Bulgaria",
    years: 3,
    note: "3 years from the flight date under Bulgarian law.",
  },
  HR: {
    countryIso: "HR",
    countryName: "Croatia",
    years: 2,
    note: "2 years from the flight date under Croatian Obligatory Relations in Air Transport Act.",
  },
  SK: {
    countryIso: "SK",
    countryName: "Slovakia",
    years: 2,
    note: "2 years from the flight date under Slovak civil law.",
  },
  LT: {
    countryIso: "LT",
    countryName: "Lithuania",
    years: 3,
    note: "3 years from the flight date under Lithuanian Civil Code.",
  },
  LV: {
    countryIso: "LV",
    countryName: "Latvia",
    years: 2,
    note: "2 years from the flight date under Latvian law.",
  },
  EE: {
    countryIso: "EE",
    countryName: "Estonia",
    years: 3,
    note: "3 years from the flight date under Estonian Law of Obligations.",
  },
  LU: {
    countryIso: "LU",
    countryName: "Luxembourg",
    years: 10,
    note: "Up to 10 years under Luxembourg commercial code (general limitation).",
  },
  MT: {
    countryIso: "MT",
    countryName: "Malta",
    years: 2,
    note: "2 years from the flight date under Maltese civil law.",
  },
  CY: {
    countryIso: "CY",
    countryName: "Cyprus",
    years: 6,
    note: "6 years from the flight date under Cyprus Limitation of Actions Law.",
  },
  IS: {
    countryIso: "IS",
    countryName: "Iceland",
    years: 2,
    note: "2 years from the flight date under Icelandic aviation limitation rules.",
  },
};

export function getEc261Limitation(countryIso: string): CountryLimitationInfo {
  const code = countryIso.trim().toUpperCase();
  return (
    EC261_LIMITATION_BY_COUNTRY[code] ?? {
      countryIso: code,
      countryName: code,
      years: 2,
      note: "National limitation periods under EC 261/2004 range from 1 to 6 years depending on the departure/arrival or carrier home jurisdiction.",
    }
  );
}
