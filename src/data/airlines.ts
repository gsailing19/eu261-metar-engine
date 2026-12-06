import type { AirlineRecord } from "../types.js";
import { classifyCountryRegion } from "./airports.js";

interface AirlineSeed {
  iata: string;
  icao: string;
  name: string;
  countryIso: string;
  officialClaimUrl: string;
  adrBody: string;
  isTop10Disputed?: boolean;
}

const AIRLINE_SEEDS: AirlineSeed[] = [
  // Top 10 high-dispute European carriers (matches SEO matrix)
  {
    iata: "FR",
    icao: "RYR",
    name: "Ryanair",
    countryIso: "IE",
    officialClaimUrl: "https://onlineform.ryanair.com/ie/en/eu-261",
    adrBody: "AviationADR (UK) / IAA (Ireland) / SÖP (Germany) / AESA (Spain)",
    isTop10Disputed: true,
  },
  {
    iata: "RK",
    icao: "RUK",
    name: "Ryanair UK",
    countryIso: "GB",
    officialClaimUrl: "https://onlineform.ryanair.com/gb/en/eu-261",
    adrBody: "AviationADR (UK)",
  },
  {
    iata: "RR",
    icao: "RYS",
    name: "Buzz (Ryanair Group)",
    countryIso: "PL",
    officialClaimUrl: "https://onlineform.ryanair.com/pl/pl/eu-261",
    adrBody: "Rzecznik Praw Pasażerów ULC (Poland)",
  },
  {
    iata: "LW",
    icao: "LDM",
    name: "Lauda Europe",
    countryIso: "MT",
    officialClaimUrl: "https://onlineform.ryanair.com/ie/en/eu-261",
    adrBody: "MCCAA (Malta) / SÖP (Germany)",
  },
  {
    iata: "W6",
    icao: "WZZ",
    name: "Wizz Air Hungary",
    countryIso: "HU",
    officialClaimUrl: "https://wizzair.com/en-gb/information-and-services/compliments-and-complaints/",
    adrBody: "AviationADR (UK) / Hungarian Consumer Protection / ULC (Poland)",
    isTop10Disputed: true,
  },
  {
    iata: "W9",
    icao: "WUK",
    name: "Wizz Air UK",
    countryIso: "GB",
    officialClaimUrl: "https://wizzair.com/en-gb/information-and-services/compliments-and-complaints/",
    adrBody: "AviationADR (UK)",
  },
  {
    iata: "W4",
    icao: "WMT",
    name: "Wizz Air Malta",
    countryIso: "MT",
    officialClaimUrl: "https://wizzair.com/en-gb/information-and-services/compliments-and-complaints/",
    adrBody: "MCCAA (Malta) / AviationADR (UK)",
  },
  {
    iata: "U2",
    icao: "EZY",
    name: "easyJet UK",
    countryIso: "GB",
    officialClaimUrl: "https://www.easyjet.com/en/claim/EU261",
    adrBody: "AviationADR (UK)",
    isTop10Disputed: true,
  },
  {
    iata: "EC",
    icao: "EJU",
    name: "easyJet Europe",
    countryIso: "AT",
    officialClaimUrl: "https://www.easyjet.com/en/claim/EU261",
    adrBody: "apf (Austria) / SÖP (Germany) / AviationADR (UK)",
  },
  {
    iata: "DS",
    icao: "EZS",
    name: "easyJet Switzerland",
    countryIso: "CH",
    officialClaimUrl: "https://www.easyjet.com/en/claim/EU261",
    adrBody: "FOCA (Switzerland)",
  },
  {
    iata: "LH",
    icao: "DLH",
    name: "Lufthansa",
    countryIso: "DE",
    officialClaimUrl: "https://www.lufthansa.com/de/en/fast-compensation-form",
    adrBody: "Schlichtungsstelle Reise & Verkehr (SÖP, Germany)",
    isTop10Disputed: true,
  },
  {
    iata: "BA",
    icao: "BAW",
    name: "British Airways",
    countryIso: "GB",
    officialClaimUrl: "https://www.britishairways.com/travel/feedbackclaims/public/en_gb/",
    adrBody: "CEDR Aviation (UK)",
    isTop10Disputed: true,
  },
  {
    iata: "VY",
    icao: "VLG",
    name: "Vueling",
    countryIso: "ES",
    officialClaimUrl: "https://www.vueling.com/en/we-are-vueling/contact/management?helpCenterFlow=Compensation",
    adrBody: "AESA (Spain — binding ADR)",
    isTop10Disputed: true,
  },
  {
    iata: "AF",
    icao: "AFR",
    name: "Air France",
    countryIso: "FR",
    officialClaimUrl: "https://wwws.airfrance.fr/claim",
    adrBody: "Médiateur Tourisme et Voyage (MTV, France)",
    isTop10Disputed: true,
  },
  {
    iata: "KL",
    icao: "KLM",
    name: "KLM Royal Dutch Airlines",
    countryIso: "NL",
    officialClaimUrl: "https://www.klm.com/claim",
    adrBody: "ILT (Netherlands) / SÖP (Germany)",
    isTop10Disputed: true,
  },
  {
    iata: "EW",
    icao: "EWG",
    name: "Eurowings",
    countryIso: "DE",
    officialClaimUrl: "https://www.eurowings.com/en/4u/online-service-eu-passenger-rights.html",
    adrBody: "Schlichtungsstelle Reise & Verkehr (SÖP, Germany)",
    isTop10Disputed: true,
  },
  {
    iata: "LO",
    icao: "LOT",
    name: "LOT Polish Airlines",
    countryIso: "PL",
    officialClaimUrl: "https://www.lot.com/pl/en/help-center/contact/forms/claim-form",
    adrBody: "Rzecznik Praw Pasażerów ULC (Poland)",
    isTop10Disputed: true,
  },
  // Additional European & UK carriers
  {
    iata: "IB",
    icao: "IBE",
    name: "Iberia",
    countryIso: "ES",
    officialClaimUrl: "https://www.iberia.com/gb/customer-relations/",
    adrBody: "AESA (Spain)",
  },
  {
    iata: "I2",
    icao: "IBS",
    name: "Iberia Express",
    countryIso: "ES",
    officialClaimUrl: "https://www.iberiaexpress.com/en/general-info/contact",
    adrBody: "AESA (Spain)",
  },
  {
    iata: "UX",
    icao: "AEA",
    name: "Air Europa",
    countryIso: "ES",
    officialClaimUrl: "https://www.aireuropa.com/en/flights/customer-service",
    adrBody: "AESA (Spain)",
  },
  {
    iata: "TP",
    icao: "TAP",
    name: "TAP Air Portugal",
    countryIso: "PT",
    officialClaimUrl: "https://www.flytap.com/en-pt/support/talk-to-us",
    adrBody: "ANAC (Portugal) / AviationADR (UK)",
  },
  {
    iata: "EI",
    icao: "EIN",
    name: "Aer Lingus",
    countryIso: "IE",
    officialClaimUrl: "https://www.aerlingus.com/support/customer-care/request-compensation/",
    adrBody: "Irish Aviation Authority (IAA)",
  },
  {
    iata: "SK",
    icao: "SAS",
    name: "SAS Scandinavian Airlines",
    countryIso: "SE",
    officialClaimUrl: "https://www.flysas.com/en/customer-service/contact/forms/claim-flights/",
    adrBody: "ARN (Sweden) / Danish CAA / Transportklagenemnda (Norway)",
  },
  {
    iata: "DY",
    icao: "NOZ",
    name: "Norwegian Air Shuttle",
    countryIso: "NO",
    officialClaimUrl: "https://www.norwegian.com/uk/booking/booking-information/delayed-and-cancelled-flights/",
    adrBody: "Transportklagenemnda (Norway)",
  },
  {
    iata: "D8",
    icao: "NSZ",
    name: "Norwegian Air Sweden",
    countryIso: "SE",
    officialClaimUrl: "https://www.norwegian.com/uk/booking/booking-information/delayed-and-cancelled-flights/",
    adrBody: "ARN (Sweden)",
  },
  {
    iata: "AY",
    icao: "FIN",
    name: "Finnair",
    countryIso: "FI",
    officialClaimUrl: "https://www.finnair.com/en/customer-care-and-contact-information/feedback-and-claims",
    adrBody: "Consumer Disputes Board (Finland)",
  },
  {
    iata: "LX",
    icao: "SWR",
    name: "SWISS International Air Lines",
    countryIso: "CH",
    officialClaimUrl: "https://www.swiss.com/ch/en/customer-support/contact-us/feedback-and-claims",
    adrBody: "FOCA (Switzerland) / SÖP (Germany)",
  },
  {
    iata: "OS",
    icao: "AUA",
    name: "Austrian Airlines",
    countryIso: "AT",
    officialClaimUrl: "https://www.austrian.com/at/en/feedback-and-claims",
    adrBody: "apf — Agency for Passenger Rights (Austria)",
  },
  {
    iata: "SN",
    icao: "BEL",
    name: "Brussels Airlines",
    countryIso: "BE",
    officialClaimUrl: "https://www.brusselsairlines.com/be/en/contact-us/claims",
    adrBody: "FPS Mobility / SÖP",
  },
  {
    iata: "AZ",
    icao: "ITY",
    name: "ITA Airways",
    countryIso: "IT",
    officialClaimUrl: "https://www.ita-airways.com/en_gb/support/assistance.html",
    adrBody: "ART ConciliaWeb (Italy)",
  },
  {
    iata: "A3",
    icao: "AEE",
    name: "Aegean Airlines",
    countryIso: "GR",
    officialClaimUrl: "https://en.aegeanair.com/contact/customer-relations/",
    adrBody: "Hellenic Civil Aviation Authority (HCAA)",
  },
  {
    iata: "BT",
    icao: "BTI",
    name: "airBaltic",
    countryIso: "LV",
    officialClaimUrl: "https://www.airbaltic.com/en/submit-a-claim",
    adrBody: "PTAC (Latvia)",
  },
  {
    iata: "HV",
    icao: "TRA",
    name: "Transavia",
    countryIso: "NL",
    officialClaimUrl: "https://www.transavia.com/en-EU/service/delay-or-cancellation/",
    adrBody: "ILT (Netherlands)",
  },
  {
    iata: "TO",
    icao: "TVF",
    name: "Transavia France",
    countryIso: "FR",
    officialClaimUrl: "https://www.transavia.com/en-EU/service/delay-or-cancellation/",
    adrBody: "Médiateur Tourisme et Voyage (France)",
  },
  {
    iata: "DE",
    icao: "CFG",
    name: "Condor",
    countryIso: "DE",
    officialClaimUrl: "https://www.condor.com/eu/help-contact/contact.jsp",
    adrBody: "SÖP (Germany)",
  },
  {
    iata: "4Y",
    icao: "OCN",
    name: "Discover Airlines",
    countryIso: "DE",
    officialClaimUrl: "https://www.discover-airlines.com/en/service/contact",
    adrBody: "SÖP (Germany)",
  },
  {
    iata: "LS",
    icao: "EXS",
    name: "Jet2.com",
    countryIso: "GB",
    officialClaimUrl: "https://www.jet2.com/en/flights-delay-compensation",
    adrBody: "UK CAA Passenger Advice and Complaints Team (PACT)",
  },
  {
    iata: "BY",
    icao: "TOM",
    name: "TUI Airways UK",
    countryIso: "GB",
    officialClaimUrl: "https://www.tui.co.uk/destinations/contact-us/flight-delay-claim",
    adrBody: "AviationADR (UK)",
  },
  {
    iata: "VS",
    icao: "VIR",
    name: "Virgin Atlantic",
    countryIso: "GB",
    officialClaimUrl: "https://help.virginatlantic.com/gb/en/delayed-or-cancelled-flights.html",
    adrBody: "AviationADR (UK)",
  },
  {
    iata: "FI",
    icao: "ICE",
    name: "Icelandair",
    countryIso: "IS",
    officialClaimUrl: "https://www.icelandair.com/support/contact-us/claims/",
    adrBody: "Icelandic Transport Authority (ICETRA)",
  },
  {
    iata: "V7",
    icao: "VOE",
    name: "Volotea",
    countryIso: "ES",
    officialClaimUrl: "https://www.volotea.com/en/contact/",
    adrBody: "AESA (Spain)",
  },
  {
    iata: "RO",
    icao: "ROT",
    name: "TAROM",
    countryIso: "RO",
    officialClaimUrl: "https://www.tarom.ro/en/passenger-rights",
    adrBody: "ANPC (Romania)",
  },
  {
    iata: "OU",
    icao: "CTN",
    name: "Croatia Airlines",
    countryIso: "HR",
    officialClaimUrl: "https://www.croatiaairlines.com/contact-us",
    adrBody: "CCAA (Croatia)",
  },
  {
    iata: "QS",
    icao: "TVS",
    name: "Smartwings",
    countryIso: "CZ",
    officialClaimUrl: "https://www.smartwings.com/en/contact-form",
    adrBody: "CAA Czechia / CTIA",
  },
  {
    iata: "KM",
    icao: "KMM",
    name: "KM Malta Airlines",
    countryIso: "MT",
    officialClaimUrl: "https://kmmaltairlines.com/en/contact-us",
    adrBody: "MCCAA (Malta)",
  },
  {
    iata: "LG",
    icao: "LGL",
    name: "Luxair",
    countryIso: "LU",
    officialClaimUrl: "https://www.luxair.lu/en/contact",
    adrBody: "Ministry of Consumer Protection (Luxembourg)",
  },
  // Major Non-EU carriers flying to/from Europe (covered ONLY when departing EU/UK!)
  {
    iata: "TK",
    icao: "THY",
    name: "Turkish Airlines",
    countryIso: "TR",
    officialClaimUrl: "https://www.turkishairlines.com/en-int/any-questions/customer-relations/",
    adrBody: "National Enforcement Body of departure EU/UK state (SHY-Passenger in TR)",
  },
  {
    iata: "PC",
    icao: "PGT",
    name: "Pegasus Airlines",
    countryIso: "TR",
    officialClaimUrl: "https://www.flypgs.com/en/write-to-us",
    adrBody: "National Enforcement Body of departure EU/UK state",
  },
  {
    iata: "EK",
    icao: "UAE",
    name: "Emirates",
    countryIso: "AE",
    officialClaimUrl: "https://www.emirates.com/english/help/forms/complaint/",
    adrBody: "National Enforcement Body of departure EU/UK state (UK CAA PACT)",
  },
  {
    iata: "QR",
    icao: "QTR",
    name: "Qatar Airways",
    countryIso: "QA",
    officialClaimUrl: "https://www.qatarairways.com/en/help.html",
    adrBody: "National Enforcement Body of departure EU/UK state",
  },
  {
    iata: "EY",
    icao: "ETD",
    name: "Etihad Airways",
    countryIso: "AE",
    officialClaimUrl: "https://www.etihad.com/en/help/feedback",
    adrBody: "National Enforcement Body of departure EU/UK state",
  },
  {
    iata: "AA",
    icao: "AAL",
    name: "American Airlines",
    countryIso: "US",
    officialClaimUrl: "https://www.aa.com/i18n/customer-service/contact-american/customer-relations.jsp",
    adrBody: "CEDR (UK departures) / EU Departure NEB",
  },
  {
    iata: "DL",
    icao: "DAL",
    name: "Delta Air Lines",
    countryIso: "US",
    officialClaimUrl: "https://www.delta.com/us/en/need-help/overview",
    adrBody: "AviationADR (UK departures) / EU Departure NEB",
  },
  {
    iata: "UA",
    icao: "UAL",
    name: "United Airlines",
    countryIso: "US",
    officialClaimUrl: "https://www.united.com/en/us/customercare",
    adrBody: "AviationADR (UK departures) / EU Departure NEB",
  },
  {
    iata: "AC",
    icao: "ACA",
    name: "Air Canada",
    countryIso: "CA",
    officialClaimUrl: "https://accc-prod.microsoftcrmportals.com/en-CA/air-canada-contact-us/",
    adrBody: "EU/UK Departure NEB / CTA (APPR)",
  },
  {
    iata: "SQ",
    icao: "SIA",
    name: "Singapore Airlines",
    countryIso: "SG",
    officialClaimUrl: "https://www.singaporeair.com/en_UK/feedback-enquiry/",
    adrBody: "EU/UK Departure NEB",
  },
  {
    iata: "CX",
    icao: "CPA",
    name: "Cathay Pacific",
    countryIso: "HK",
    officialClaimUrl: "https://www.cathaypacific.com/cx/en_GB/contact-us.html",
    adrBody: "EU/UK Departure NEB",
  },
  {
    iata: "CA",
    icao: "CCA",
    name: "Air China",
    countryIso: "CN",
    officialClaimUrl: "https://www.airchina.co.uk/",
    adrBody: "EU/UK Departure NEB",
  },
];

const byIata = new Map<string, AirlineRecord>();
const byIcao = new Map<string, AirlineRecord>();
const allAirlines: AirlineRecord[] = [];

for (const seed of AIRLINE_SEEDS) {
  const rec: AirlineRecord = {
    iata: seed.iata,
    icao: seed.icao,
    name: seed.name,
    countryIso: seed.countryIso,
    homeRegion: classifyCountryRegion(seed.countryIso),
    officialClaimUrl: seed.officialClaimUrl,
    adrBody: seed.adrBody,
    isTop10Disputed: Boolean(seed.isTop10Disputed),
  };
  byIata.set(rec.iata, rec);
  byIcao.set(rec.icao, rec);
  allAirlines.push(rec);
}

export function getAirline(code: string): AirlineRecord | undefined {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return undefined;
  return byIata.get(normalized) ?? byIcao.get(normalized);
}

/**
 * Fallback builder for unknown IATA carrier codes (treated conservatively as NON_EU unless explicitly EU).
 */
export function resolveAirlineOrFallback(code: string): AirlineRecord {
  const normalized = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3);
  const found = getAirline(normalized);
  if (found) return found;
  return {
    iata: normalized || "XX",
    icao: normalized || "XXX",
    name: normalized ? `Carrier ${normalized}` : "Unknown Operating Carrier",
    homeRegion: "NON_EU",
    countryIso: "ZZ",
    officialClaimUrl: "https://europa.eu/youreurope/citizens/travel/passenger-rights/air/index_en.htm",
    adrBody: "National Enforcement Body (NEB) of the departure country",
    isTop10Disputed: false,
  };
}

export function getAllAirlines(): AirlineRecord[] {
  return [...allAirlines];
}

export function getTop10DisputedAirlines(): AirlineRecord[] {
  return allAirlines.filter((a) => a.isTop10Disputed);
}
