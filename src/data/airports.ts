import type { AirportRecord, LegalRegion } from "../types.js";
import { RAW_AIRPORTS } from "./airports-data.js";

/**
 * EU27 + EEA (IS, LI, NO) + Switzerland (CH) + EU outermost regions (Art. 355 TFEU)
 * covered under Regulation (EC) No 261/2004 and Regulation (EU) 2026/2202.
 */
export const EU_EEA_CH_COUNTRY_CODES = new Set<string>([
  "AT",
  "BE",
  "BG",
  "HR",
  "CY",
  "CZ",
  "DK",
  "EE",
  "FI",
  "FR",
  "DE",
  "GR",
  "HU",
  "IE",
  "IT",
  "LV",
  "LT",
  "LU",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SK",
  "SI",
  "ES",
  "SE",
  "IS",
  "LI",
  "NO",
  "CH",
  // Outermost regions legally part of EU aviation territory
  "GF",
  "GP",
  "MQ",
  "RE",
  "YT",
  "MF",
]);

export const UK_COUNTRY_CODES = new Set<string>(["GB", "GG", "JE", "IM"]);

export function classifyCountryRegion(countryIso: string): LegalRegion {
  const code = countryIso.trim().toUpperCase();
  if (UK_COUNTRY_CODES.has(code)) return "UK";
  if (EU_EEA_CH_COUNTRY_CODES.has(code)) return "EU_EEA_CH";
  return "NON_EU";
}

const byIata = new Map<string, AirportRecord>();
const byIcao = new Map<string, AirportRecord>();
const allAirports: AirportRecord[] = [];

for (const [iata, icao, name, city, countryIso, lat, lon] of RAW_AIRPORTS) {
  const rec: AirportRecord = {
    iata,
    icao,
    name,
    city,
    countryIso,
    region: classifyCountryRegion(countryIso),
    lat,
    lon,
  };
  byIata.set(iata, rec);
  if (!byIcao.has(icao)) {
    byIcao.set(icao, rec);
  }
  allAirports.push(rec);
}

// Common alias: EuroAirport Mulhouse (MLH) & Freiburg (EAP) share LFSB with BSL
const bsl = byIata.get("BSL");
if (bsl) {
  if (!byIata.has("MLH")) {
    byIata.set("MLH", { ...bsl, iata: "MLH" });
  }
  if (!byIata.has("EAP")) {
    byIata.set("EAP", { ...bsl, iata: "EAP" });
  }
}

export function getAirport(code: string): AirportRecord | undefined {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return undefined;
  if (normalized.length === 3) {
    return byIata.get(normalized);
  }
  if (normalized.length === 4) {
    return byIcao.get(normalized);
  }
  // Support inputs like "STN - London Stansted" or "STN (EGSS)", without matching injection suffixes like "EGSS&evil=1"
  const prefixMatch = /^([A-Z]{3,4})(?:\s|$)/.exec(normalized);
  if (prefixMatch?.[1]) {
    const p = prefixMatch[1];
    return p.length === 3 ? byIata.get(p) : byIcao.get(p);
  }
  return undefined;
}

export function searchAirports(query: string, limit = 12): AirportRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return getPopularEuropeanAirports().slice(0, limit);

  const exact: AirportRecord[] = [];
  const prefix: AirportRecord[] = [];
  const contains: AirportRecord[] = [];

  for (const airport of allAirports) {
    const iataLower = airport.iata.toLowerCase();
    const icaoLower = airport.icao.toLowerCase();
    const cityLower = airport.city.toLowerCase();
    const nameLower = airport.name.toLowerCase();

    if (iataLower === q || icaoLower === q) {
      exact.push(airport);
    } else if (
      iataLower.startsWith(q) ||
      icaoLower.startsWith(q) ||
      cityLower.startsWith(q)
    ) {
      prefix.push(airport);
    } else if (cityLower.includes(q) || nameLower.includes(q)) {
      contains.push(airport);
    }
  }

  return [...exact, ...prefix, ...contains].slice(0, limit);
}

const POPULAR_IATA = [
  "LHR", "LGW", "STN", "LTN", "MAN", "EDI", "DUB",
  "FRA", "MUC", "BER", "DUS", "HAM", "CGN",
  "AMS", "CDG", "ORY", "BRU", "CRL",
  "MAD", "BCN", "PMI", "AGP", "ALC", "LPA",
  "FCO", "MXP", "BGY", "VCE", "NAP",
  "WAW", "WMI", "KRK", "GDN", "KTW",
  "VIE", "ZRH", "GVA", "LIS", "OPO", "ATH",
  "CPH", "ARN", "OSL", "HEL", "PRG", "BUD", "OTP", "SOF",
  "IST", "DXB", "JFK", "EWR", "LAX", "YYZ",
];

export function getPopularEuropeanAirports(): AirportRecord[] {
  const out: AirportRecord[] = [];
  for (const code of POPULAR_IATA) {
    const ap = byIata.get(code);
    if (ap) out.push(ap);
  }
  return out;
}

export function getAllAirportsCount(): number {
  return allAirports.length;
}
