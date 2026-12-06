import type {
  AirlineRecord,
  AirportRecord,
  CompensationVerdict,
  FlightEvaluationInput,
  RegulationRegime,
} from "./types.js";
import { getAirport } from "./data/airports.js";
import { resolveAirlineOrFallback } from "./data/airlines.js";
import { getEc261Limitation } from "./data/limitations.js";
import { greatCircleDistanceKm } from "./geo.js";

/**
 * Regulation (EU) 2026/2202:
 * - Adopted: 2026-09-16
 * - Published in Official Journal of the European Union (OJEU): 2026-10-02
 * - Substantive entry into application: 2027-10-23 (strictly non-retroactive)
 * - Preserves 3-hour delay compensation threshold (€250 / €400 / €600),
 *   introduces uniform 9-month claim submission window and mandatory 30-day airline response.
 */
export const EU_2026_2202_EFFECTIVE_DATE = "2027-10-23";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isEu2026ReformActive(flightDate: string): boolean {
  if (!DATE_RE.test(flightDate)) {
    throw new Error(`Invalid flightDate format "${flightDate}". Expected YYYY-MM-DD.`);
  }
  return flightDate >= EU_2026_2202_EFFECTIVE_DATE;
}

interface JurisdictionDecision {
  primary: RegulationRegime;
  alternative?: RegulationRegime;
  isPost2027Reform: boolean;
}

export function determineJurisdiction(
  dep: AirportRecord,
  arr: AirportRecord,
  airline: AirlineRecord,
  flightDate: string
): JurisdictionDecision {
  const isPost2027Reform = isEu2026ReformActive(flightDate);
  const euRegime: RegulationRegime = isPost2027Reform
    ? "EU_2026_2202"
    : "EC_261_2004";

  const depEu = dep.region === "EU_EEA_CH";
  const arrEu = arr.region === "EU_EEA_CH";
  const depUk = dep.region === "UK";
  const arrUk = arr.region === "UK";

  const euCarrier = airline.homeRegion === "EU_EEA_CH";
  const ukCarrier = airline.homeRegion === "UK";

  // Case 1: Departing EU/EEA/CH (any carrier)
  if (depEu) {
    const alsoUk = arrUk && (ukCarrier || euCarrier);
    return {
      primary: euRegime,
      alternative: alsoUk ? "UK_261" : undefined,
      isPost2027Reform,
    };
  }

  // Case 2: Departing UK (any carrier)
  if (depUk) {
    const alsoEu = arrEu && euCarrier;
    return {
      primary: "UK_261",
      alternative: alsoEu ? euRegime : undefined,
      isPost2027Reform,
    };
  }

  // Case 3: Departing Non-EU/Non-UK -> arriving EU/EEA/CH on EU/EEA/CH carrier
  if (arrEu && euCarrier) {
    return {
      primary: euRegime,
      isPost2027Reform,
    };
  }

  // Case 4: Departing Non-EU/Non-UK -> arriving UK on UK or EU/EEA/CH carrier
  if (arrUk && (ukCarrier || euCarrier)) {
    return {
      primary: "UK_261",
      isPost2027Reform,
    };
  }

  return {
    primary: "NOT_COVERED",
    isPost2027Reform,
  };
}

function getTier(
  regime: RegulationRegime,
  distanceKm: number,
  isIntraEuOrUk: boolean
): {
  currency: "EUR" | "GBP";
  fullAmount: number;
  band: 1 | 2 | 3;
} {
  const isUk = regime === "UK_261";
  const currency: "EUR" | "GBP" = isUk ? "GBP" : "EUR";

  if (distanceKm <= 1500) {
    return { currency, fullAmount: isUk ? 220 : 250, band: 1 };
  }
  if (isIntraEuOrUk || distanceKm <= 3500) {
    return { currency, fullAmount: isUk ? 350 : 400, band: 2 };
  }
  return { currency, fullAmount: isUk ? 520 : 600, band: 3 };
}

function tierCodeFor(
  currency: "EUR" | "GBP",
  amount: number
): CompensationVerdict["tierCode"] {
  if (amount <= 0) return "NONE";
  const key = `${currency}_${amount}`;
  switch (key) {
    case "EUR_250":
    case "EUR_300":
    case "EUR_400":
    case "EUR_600":
    case "GBP_220":
    case "GBP_260":
    case "GBP_350":
    case "GBP_520":
      return key;
    default:
      return "NONE";
  }
}

export function evaluateCompensation(
  input: FlightEvaluationInput
): CompensationVerdict {
  if (!DATE_RE.test(input.flightDate)) {
    throw new Error(
      `Invalid flightDate "${input.flightDate}". Must be YYYY-MM-DD.`
    );
  }

  const dep = getAirport(input.departureCode);
  if (!dep) {
    throw new Error(`Unknown departure airport code: ${input.departureCode}`);
  }

  const arrCode = input.finalDestinationCode || input.arrivalCode;
  const arr = getAirport(arrCode);
  if (!arr) {
    throw new Error(`Unknown arrival airport code: ${arrCode}`);
  }

  const airline = resolveAirlineOrFallback(input.operatingCarrierIata);
  const distanceKm = greatCircleDistanceKm(dep.lat, dep.lon, arr.lat, arr.lon);

  const jurisdiction = determineJurisdiction(dep, arr, airline, input.flightDate);
  const regime = jurisdiction.primary;

  // Under EC 261/2004 Art. 7(1)(b), intra-Community flights >1,500 km are capped at €400.
  // Under UK261, flights within UK/EEA >1,500 km are capped at £350.
  const isIntraEuOrUk =
    regime === "UK_261"
      ? (dep.region === "UK" || dep.region === "EU_EEA_CH") &&
        (arr.region === "UK" || arr.region === "EU_EEA_CH")
      : dep.region === "EU_EEA_CH" && arr.region === "EU_EEA_CH";

  // Limitation period computation
  let limitationPeriodYears: number | null = null;
  let limitationPeriodMonths: number | null = null;
  let limitationPeriodNote: string;

  if (regime === "EU_2026_2202") {
    limitationPeriodMonths = 9;
    limitationPeriodNote =
      "Regulation (EU) 2026/2202 (applicable to flights from 2027-10-23, non-retroactive): uniform 9-month claim submission deadline and mandatory 30-day airline response.";
  } else if (regime === "UK_261") {
    limitationPeriodYears = 6;
    limitationPeriodNote =
      "UK261 limitation period: 6 years from the flight date in England, Wales & Northern Ireland (5 years in Scotland).";
  } else if (regime === "EC_261_2004") {
    const depLim = getEc261Limitation(dep.countryIso);
    const arrLim = getEc261Limitation(arr.countryIso);
    const preferred =
      dep.region === "EU_EEA_CH" ? depLim : arr.region === "EU_EEA_CH" ? arrLim : depLim;
    limitationPeriodYears = preferred.years;
    limitationPeriodNote = `EC 261/2004 applies (flight precedes the 2027-10-23 EU 2026/2202 effective date; new 9-month rule is NOT retroactive). National limitation in ${preferred.countryName}: ${preferred.note}`;
  } else {
    limitationPeriodNote =
      "Not within EU261 or UK261 territorial/carrier scope. Check Montreal Convention or local passenger rights (e.g. US DOT, Canadian APPR, Turkish SHY-Passenger).";
  }

  const citedAuthority: string[] = [];

  if (regime === "NOT_COVERED") {
    return {
      eligible: false,
      regime,
      currency: "EUR",
      amount: 0,
      fullTierAmount: 0,
      reducedByFiftyPercent: false,
      tierCode: "NONE",
      distanceKm,
      isIntraEuOrUk: false,
      departure: dep,
      arrival: arr,
      airline,
      flightDate: input.flightDate,
      isPost2027Reform: jurisdiction.isPost2027Reform,
      limitationPeriodYears: null,
      limitationPeriodMonths: null,
      limitationPeriodNote,
      dutyOfCareTriggered: false,
      citedAuthority: [
        "Regulation (EC) No 261/2004, Art. 3(1)",
        "UK Air Passenger Rights Regulations 2019 (UK261), Art. 3(1)",
      ],
      reasoning: `Flight from ${dep.iata} (${dep.countryIso}) to ${arr.iata} (${arr.countryIso}) operated by non-EU/non-UK carrier ${airline.name} (${airline.iata}) falls outside EU261 and UK261 scope because neither departure is in EU/EEA/CH/UK nor is the operating carrier licensed in EU/EEA/CH/UK.`,
    };
  }

  if (regime === "EU_2026_2202") {
    citedAuthority.push(
      "Regulation (EU) 2026/2202 (adopted 2026-09-16, OJEU 2026-10-02, applicable 2027-10-23)"
    );
  } else if (regime === "UK_261") {
    citedAuthority.push(
      "UK261 (Retained Regulation (EC) No 261/2004, SI 2019/278)"
    );
  } else {
    citedAuthority.push("Regulation (EC) No 261/2004, Art. 3, 5, 6, 7");
  }
  citedAuthority.push(
    "ECJ C-559/16 (Bossen v Brussels Airlines: great-circle distance)"
  );

  const tier = getTier(regime, distanceKm, isIntraEuOrUk);
  const symbol = tier.currency === "GBP" ? "£" : "€";

  // Duty of care thresholds (Art. 6): >=2h (band 1), >=3h (band 2), >=4h (band 3)
  const delayMin = Math.max(0, input.arrivalDelayMinutes ?? 0);
  const dutyCareMin = tier.band === 1 ? 120 : tier.band === 2 ? 180 : 240;
  let dutyOfCareTriggered =
    input.disruptionType !== "delay" || delayMin >= dutyCareMin;

  let eligible = false;
  let reducedByFiftyPercent = false;
  let amount = 0;
  let reasoning = "";

  if (input.disruptionType === "delay") {
    citedAuthority.push(
      "ECJ C-402/07 (Sturgeon: >=3h arrival delay equates to cancellation)",
      "ECJ C-452/13 (Henning: arrival measured when aircraft door opens)"
    );

    if (delayMin >= 180) {
      eligible = true;
      // Art. 7(2)(c) + Sturgeon: non-intra-EU/UK flights >3,500 km delayed 3h to <4h are reduced by 50%
      if (tier.band === 3 && delayMin < 240) {
        reducedByFiftyPercent = true;
        amount = Math.round(tier.fullAmount / 2);
        reasoning = `Eligible for ${symbol}${amount} (50% reduction from ${symbol}${tier.fullAmount} under Art. 7(2) & ECJ C-402/07 Sturgeon because arrival delay of ${delayMin} min on this ${distanceKm.toLocaleString("en-US")} km long-haul route is between 3 and 4 hours). Arrival is measured at door opening (C-452/13 Henning). Subject to the airline proving genuine extraordinary circumstances.`;
      } else {
        amount = tier.fullAmount;
        reasoning = `Eligible for ${symbol}${amount} under ${regime.replaceAll("_", " ")} for a ${delayMin}-minute arrival delay on a ${distanceKm.toLocaleString("en-US")} km great-circle route (C-559/16 Bossen). Arrival time is measured when at least one cabin door opens (C-452/13 Henning). Airline can only avoid payment by proving unavoidable extraordinary circumstances.`;
      }
    } else {
      eligible = false;
      amount = 0;
      reasoning = `Arrival delay of ${delayMin} minutes is below the mandatory 180-minute (3-hour) monetary compensation threshold under ${regime.replaceAll("_", " ")}. ${
        dutyOfCareTriggered
          ? "However, Right to Care (meals, refreshments, communication) applies because delay met the Article 6 threshold."
          : "No cash compensation is triggered under this delay duration."
      }`;
    }
  } else if (input.disruptionType === "cancellation") {
    citedAuthority.push("Art. 5(1)(c) & Art. 7(2) Cancellation & Rerouting Rules");
    const noticeDays = input.cancellationNoticeDays ?? 0;
    const earlyDep =
      input.rerouteDepartureEarlyMinutes ??
      input.rerouteDepartureDiffMinutes ??
      999;
    const lateArr = input.rerouteArrivalDelayMinutes ?? 999;

    if (noticeDays >= 14) {
      eligible = false;
      amount = 0;
      dutyOfCareTriggered = false;
      reasoning = `Cancellation notified ${noticeDays} days before departure (>=14 days) is exempt from lump-sum cash compensation under Art. 5(1)(c)(i), though full refund or rerouting rights under Art. 8 still apply.`;
    } else if (noticeDays >= 7) {
      // Exempt if rerouted flight departs <=2h early AND arrives <=4h late
      if (earlyDep <= 120 && lateArr <= 240) {
        eligible = false;
        amount = 0;
        reasoning = `Cancellation notified ${noticeDays} days prior (7–13 days window) is exempt from compensation because the offered rerouting departed <=2h earlier (${earlyDep} min) and arrived <=4h later (${lateArr} min) under Art. 5(1)(c)(ii).`;
      } else {
        eligible = true;
        const fiftyCap = tier.band === 1 ? 120 : tier.band === 2 ? 180 : 240;
        if (lateArr <= fiftyCap) {
          reducedByFiftyPercent = true;
          amount = Math.round(tier.fullAmount / 2);
        } else {
          amount = tier.fullAmount;
        }
        reasoning = `Eligible for ${symbol}${amount} for cancellation notified ${noticeDays} days prior (7–13 days window) where rerouting exceeded the statutory 2h early-departure / 4h late-arrival safe harbor under Art. 5(1)(c)(ii).${
          reducedByFiftyPercent
            ? ` Reduced by 50% under Art. 7(2) as rerouted arrival was within ${fiftyCap} min.`
            : ""
        }`;
      }
    } else {
      // <7 days notice: exempt only if departs <=1h early AND arrives <=2h late
      if (earlyDep <= 60 && lateArr <= 120) {
        eligible = false;
        amount = 0;
        reasoning = `Short-notice cancellation (<7 days) is exempt from cash compensation because the offered rerouting departed <=1h earlier (${earlyDep} min) and arrived <=2h later (${lateArr} min) under Art. 5(1)(c)(iii).`;
      } else {
        eligible = true;
        const fiftyCap = tier.band === 1 ? 120 : tier.band === 2 ? 180 : 240;
        if (lateArr <= fiftyCap) {
          reducedByFiftyPercent = true;
          amount = Math.round(tier.fullAmount / 2);
        } else {
          amount = tier.fullAmount;
        }
        reasoning = `Eligible for ${symbol}${amount} for short-notice cancellation (<7 days before departure) outside the Art. 5(1)(c)(iii) 1h/2h rerouting exemption (${distanceKm.toLocaleString("en-US")} km great-circle distance).${
          reducedByFiftyPercent
            ? ` Reduced by 50% under Art. 7(2) as rerouted arrival delay (${lateArr} min) was within ${fiftyCap} min.`
            : ""
        }`;
      }
    }
  } else {
    // Involuntary denied boarding (Art. 4(3)) — never excused by extraordinary circumstances!
    citedAuthority.push("Art. 4(3) Involuntary Denied Boarding");
    eligible = true;
    const lateArr = input.rerouteArrivalDelayMinutes;
    const fiftyCap = tier.band === 1 ? 120 : tier.band === 2 ? 180 : 240;
    if (lateArr !== undefined && lateArr <= fiftyCap) {
      reducedByFiftyPercent = true;
      amount = Math.round(tier.fullAmount / 2);
    } else {
      amount = tier.fullAmount;
    }
    reasoning = `Eligible immediately for ${symbol}${amount} for involuntary denied boarding (Art. 4(3)) on a ${distanceKm.toLocaleString("en-US")} km route. Airlines cannot invoke weather or extraordinary circumstances to deny overbooking compensation.`;
  }

  if (jurisdiction.alternative) {
    reasoning += ` Note: This UK–EU route also qualifies under ${jurisdiction.alternative.replaceAll("_", " ")} (passengers may claim under one regime only, no double recovery).`;
  }

  return {
    eligible,
    regime,
    alternativeRegime: jurisdiction.alternative,
    currency: tier.currency,
    amount,
    fullTierAmount: tier.fullAmount,
    reducedByFiftyPercent,
    tierCode: tierCodeFor(tier.currency, amount),
    distanceKm,
    isIntraEuOrUk,
    departure: dep,
    arrival: arr,
    airline,
    flightDate: input.flightDate,
    isPost2027Reform: jurisdiction.isPost2027Reform,
    limitationPeriodYears,
    limitationPeriodMonths,
    limitationPeriodNote,
    dutyOfCareTriggered,
    citedAuthority,
    reasoning,
  };
}
