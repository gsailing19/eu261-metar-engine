/**
 * eu261-metar-engine — Deterministic EU261, UK261 & Regulation (EU) 2026/2202
 * compensation calculator + official NOAA/IEM METAR weather excuse auditor.
 *
 * MIT License — Zero LLM calls, zero PII, zero paid API keys required.
 */

export * from "./types.js";
export * from "./geo.js";
export * from "./data/airports.js";
export * from "./data/airlines.js";
export * from "./data/limitations.js";
export * from "./rules.js";
export * from "./metar.js";
export * from "./letters.js";
export * from "./validation.js";
export * from "./disturbance.js";

import type {
  CompensationVerdict,
  DiyClaimLetter,
  DualAirportMetarAudit,
  FlightEvaluationInput,
  SupportedLocale,
} from "./types.js";
import { evaluateCompensation } from "./rules.js";
import { auditRouteMetar, type FetchMetarOptions } from "./metar.js";
import { generateDiyClaimLetter } from "./letters.js";

export interface FullVerificationOptions extends FetchMetarOptions {
  locale?: SupportedLocale;
  flightNumber?: string;
  includeMetar?: boolean;
  airlineCitedWeather?: boolean;
}

export interface FullVerificationResult {
  verdict: CompensationVerdict;
  metarAudit?: DualAirportMetarAudit;
  diyLetter: DiyClaimLetter;
}

export async function verifyFlightDisruption(
  input: FlightEvaluationInput,
  options: FullVerificationOptions = {}
): Promise<FullVerificationResult> {
  const verdict = evaluateCompensation(input);
  let metarAudit: DualAirportMetarAudit | undefined;

  if (options.includeMetar !== false) {
    metarAudit = await auditRouteMetar(
      verdict.departure.icao,
      verdict.arrival.icao,
      verdict.flightDate,
      options
    );
  }

  const diyLetter = generateDiyClaimLetter({
    locale: options.locale ?? "en",
    verdict,
    flightNumber: options.flightNumber,
    metarAudit,
    airlineCitedWeather: options.airlineCitedWeather,
  });

  return {
    verdict,
    metarAudit,
    diyLetter,
  };
}
