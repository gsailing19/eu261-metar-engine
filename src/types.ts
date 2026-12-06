export type SupportedLocale = "en" | "de" | "es" | "pl";

export type DisruptionType = "delay" | "cancellation" | "denied_boarding";

export type LegalRegion = "EU_EEA_CH" | "UK" | "NON_EU";

export type RegulationRegime =
  | "EC_261_2004"
  | "EU_2026_2202"
  | "UK_261"
  | "NOT_COVERED";

export type MetarRiskLevel =
  | "LOW_WEATHER_RISK"
  | "BORDERLINE_WEATHER"
  | "SEVERE_WEATHER"
  | "NO_DATA";

export type WeatherExcuseCredibility =
  | "HIGHLY_QUESTIONABLE"
  | "NEEDS_CROSS_CHECK"
  | "PLAUSIBLE_EXTRAORDINARY"
  | "INSUFFICIENT_DATA";

export interface AirportRecord {
  iata: string;
  icao: string;
  name: string;
  city: string;
  countryIso: string;
  region: LegalRegion;
  lat: number;
  lon: number;
}

export interface AirlineRecord {
  iata: string;
  icao: string;
  name: string;
  homeRegion: LegalRegion;
  countryIso: string;
  officialClaimUrl: string;
  adrBody: string;
  isTop10Disputed: boolean;
}

export interface FlightEvaluationInput {
  departureCode: string; // IATA (e.g. "STN") or ICAO (e.g. "EGSS")
  arrivalCode: string; // IATA (e.g. "MAD") or ICAO (e.g. "LEMD")
  operatingCarrierIata: string; // e.g. "FR", "LH", "BA", "W6", "U2"
  flightDate: string; // YYYY-MM-DD (UTC)
  disruptionType: DisruptionType;
  arrivalDelayMinutes?: number;
  cancellationNoticeDays?: number;
  /** Positive minutes if rerouted flight departed earlier than originally scheduled */
  rerouteDepartureEarlyMinutes?: number;
  /** Alias supported for backward compatibility */
  rerouteDepartureDiffMinutes?: number;
  /** Minutes late at final destination compared to original scheduled arrival */
  rerouteArrivalDelayMinutes?: number;
  /** Optional explicit connecting destination when multi-leg booking on single ticket */
  finalDestinationCode?: string;
}

export interface CompensationVerdict {
  eligible: boolean;
  regime: RegulationRegime;
  alternativeRegime?: RegulationRegime;
  currency: "EUR" | "GBP";
  amount: number;
  fullTierAmount: number;
  reducedByFiftyPercent: boolean;
  tierCode:
    | "EUR_250"
    | "EUR_300"
    | "EUR_400"
    | "EUR_600"
    | "GBP_220"
    | "GBP_260"
    | "GBP_350"
    | "GBP_520"
    | "NONE";
  distanceKm: number;
  isIntraEuOrUk: boolean;
  departure: AirportRecord;
  arrival: AirportRecord;
  airline: AirlineRecord;
  flightDate: string;
  isPost2027Reform: boolean;
  limitationPeriodYears: number | null;
  limitationPeriodMonths: number | null;
  limitationPeriodNote: string;
  dutyOfCareTriggered: boolean;
  citedAuthority: string[];
  reasoning: string;
}

export interface ParsedCloudLayer {
  coverage: "FEW" | "SCT" | "BKN" | "OVC" | "VV";
  altitudeFeet: number;
  modifier?: "CB" | "TCU";
}

export interface ParsedMetar {
  raw: string;
  stationIcao: string | null;
  observedUtc: string | null;
  isCavok: boolean;
  windDirectionDeg: number | "VRB" | null;
  windSpeedKt: number | null;
  windGustKt: number | null;
  visibilityMeters: number | null;
  ceilingFeet: number | null;
  clouds: ParsedCloudLayer[];
  weatherPhenomena: string[];
  severePhenomena: string[];
  borderlinePhenomena: string[];
  temperatureC: number | null;
  dewpointC: number | null;
  qnhHpa: number | null;
}

export interface MetarAuditResult {
  icao: string;
  airportName?: string;
  windowStartUtc: string;
  windowEndUtc: string;
  source: "NOAA_AWC" | "IEM_ASOS";
  riskLevel: MetarRiskLevel;
  observationCount: number;
  maxWindKt: number | null;
  maxGustKt: number | null;
  minVisibilityMeters: number | null;
  minCeilingFeet: number | null;
  severePhenomena: string[];
  borderlinePhenomena: string[];
  parsedObservations: ParsedMetar[];
  rawObservations: string[];
  plainSummary: string;
}

export interface DualAirportMetarAudit {
  departureAudit: MetarAuditResult;
  arrivalAudit: MetarAuditResult;
  combinedRiskLevel: MetarRiskLevel;
  weatherExcuseCredibility: WeatherExcuseCredibility;
  plainSummary: string;
}

export interface DiyLetterInput {
  locale: SupportedLocale;
  verdict: CompensationVerdict;
  flightNumber?: string;
  metarAudit?: DualAirportMetarAudit;
  airlineCitedWeather?: boolean;
  brandName?: string;
}

export interface DiyClaimLetter {
  locale: SupportedLocale;
  subject: string;
  body: string;
  officialClaimUrl: string;
  adrBody: string;
}
