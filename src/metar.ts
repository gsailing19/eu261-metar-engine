import type {
  DualAirportMetarAudit,
  MetarAuditResult,
  MetarRiskLevel,
  ParsedCloudLayer,
  ParsedMetar,
  WeatherExcuseCredibility,
} from "./types.js";
import { getAirport } from "./data/airports.js";
import { assertValidFlightDate } from "./validation.js";

const DEFAULT_USER_AGENT =
  "Cavoko/0.1 (eu261-metar-engine; +https://cavoko.com)";

const SEVERE_PHENOMENA_CODES = [
  "TS",
  "FZRA",
  "FZDZ",
  "FZFG",
  "FG",
  "+SN",
  "BLSN",
  "GR",
  "GS",
  "SQ",
  "FC",
  "VA",
  "DS",
  "SS",
  "+SHSN",
  "+RASN",
  "+SNRA",
] as const;

const BORDERLINE_PHENOMENA_CODES = [
  "+RA",
  "+SHRA",
  "SN",
  "SHSN",
  "VCTS",
  "BR",
  "SHRA",
  "PL",
  "SG",
  "IC",
] as const;

const WEATHER_TOKEN_RE =
  /^(\+|-|VC)?(MI|PR|BC|DR|BL|SH|TS|FZ)?(DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PY|PO|SQ|FC|SS|DS)+$/;

const CLOUD_TOKEN_RE = /^(FEW|SCT|BKN|OVC|VV)(\d{3}|\/\/\/)(CB|TCU|\/\/\/)?$/;

const WIND_TOKEN_RE = /^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS|KMH)$/;

const TEMP_TOKEN_RE = /^(M?\d{2})\/(M?\d{2}|\/\/)$/;

const QNH_TOKEN_RE = /^([QA])(\d{4})$/;

const TIME_TOKEN_RE = /^(\d{2})(\d{2})(\d{2})Z$/;

function toKnots(speed: number, unit: string): number {
  if (unit === "MPS") return Math.round(speed * 1.94384);
  if (unit === "KMH") return Math.round(speed * 0.539957);
  return speed;
}

function parseStatuteMilesVisibility(token: string): number | null {
  // Examples: "10SM", "P6SM", "M1/4SM", "1/2SM", "3/4SM", "2SM"
  const clean = token.replace(/^[PM]/, "").replace(/SM$/, "");
  if (!clean) return null;
  if (clean.includes("/")) {
    const [numStr, denStr] = clean.split("/");
    const num = Number(numStr);
    const den = Number(denStr);
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
      const miles = num / den;
      const meters = Math.round(miles * 1609.34);
      return token.startsWith("M") ? Math.max(50, meters - 50) : meters;
    }
    return null;
  }
  const miles = Number(clean);
  if (!Number.isFinite(miles)) return null;
  return Math.round(miles * 1609.34);
}

function parseSignedTemp(token: string): number | null {
  if (!token || token === "//") return null;
  const neg = token.startsWith("M");
  const val = Number(neg ? token.slice(1) : token);
  if (!Number.isFinite(val)) return null;
  return neg ? -val : val;
}

function classifyPhenomenon(token: string): "severe" | "borderline" | "minor" {
  // Check exact / substring severe codes
  if (
    token.includes("TS") && !token.startsWith("VC")
  ) {
    return "severe";
  }
  if (
    token.includes("FZRA") ||
    token.includes("FZDZ") ||
    token.includes("FZFG") ||
    token.includes("BLSN") ||
    token.includes("VA") ||
    token.includes("FC") ||
    token.includes("SQ") ||
    token.includes("GR") ||
    token.includes("GS") ||
    token.includes("DS") ||
    token.includes("SS")
  ) {
    return "severe";
  }
  // Fog (FG) except shallow/patchy mist like MIFG/BCFG/PRFG -> severe
  if (token === "FG" || token === "+FG" || token === "FZFG") {
    return "severe";
  }
  // Heavy snow (+SN, +SHSN) -> severe
  if (token.startsWith("+") && token.includes("SN")) {
    return "severe";
  }
  for (const s of SEVERE_PHENOMENA_CODES) {
    if (token === s) return "severe";
  }

  // Borderline phenomena
  if (
    token.startsWith("VCTS") ||
    token === "+RA" ||
    token === "+SHRA" ||
    token.includes("SN") ||
    token.includes("PL") ||
    token.includes("SG") ||
    token.includes("MIFG") ||
    token.includes("BCFG") ||
    token.includes("PRFG") ||
    token === "BR" ||
    token === "SHRA"
  ) {
    return "borderline";
  }
  for (const b of BORDERLINE_PHENOMENA_CODES) {
    if (token === b) return "borderline";
  }
  return "minor";
}

/**
 * Pure deterministic parser for a single raw ICAO METAR / SPECI string.
 */
export function parseMetarLine(raw: string, observedUtc?: string): ParsedMetar {
  const bounded = raw.length > 512 ? raw.slice(0, 512) : raw;
  const cleaned = bounded.trim().replace(/\s+/g, " ");
  // Stop parsing main weather body before RMK / TEMPO / BECMG trend remarks
  const mainBody = cleaned.split(/\b(RMK|TEMPO|BECMG|PROB\d{2})\b/)[0]?.trim() ?? cleaned;
  const tokens = mainBody.split(" ").filter(Boolean);

  let idx = 0;
  if (tokens[idx] === "METAR" || tokens[idx] === "SPECI") {
    idx++;
  }

  let stationIcao: string | null = null;
  if (tokens[idx] && /^[A-Z]{4}$/.test(tokens[idx]!)) {
    stationIcao = tokens[idx]!;
    idx++;
  }

  let parsedObservedUtc: string | null = observedUtc ?? null;
  if (tokens[idx] && TIME_TOKEN_RE.test(tokens[idx]!)) {
    if (!parsedObservedUtc) {
      parsedObservedUtc = tokens[idx]!;
    }
    idx++;
  }

  let isCavok = false;
  let windDirectionDeg: number | "VRB" | null = null;
  let windSpeedKt: number | null = null;
  let windGustKt: number | null = null;
  let visibilityMeters: number | null = null;
  const clouds: ParsedCloudLayer[] = [];
  const weatherPhenomena: string[] = [];
  const severePhenomena: string[] = [];
  const borderlinePhenomena: string[] = [];
  let temperatureC: number | null = null;
  let dewpointC: number | null = null;
  let qnhHpa: number | null = null;

  for (let i = idx; i < tokens.length; i++) {
    const token = tokens[i]!;

    if (token === "AUTO" || token === "COR" || token === "NIL") {
      continue;
    }

    if (token === "CAVOK") {
      isCavok = true;
      if (visibilityMeters === null) visibilityMeters = 10000;
      continue;
    }

    // Wind token
    const windMatch = WIND_TOKEN_RE.exec(token);
    if (windMatch) {
      const dir = windMatch[1]!;
      windDirectionDeg = dir === "VRB" ? "VRB" : Number(dir);
      const unit = windMatch[4]!;
      windSpeedKt = toKnots(Number(windMatch[2]!), unit);
      if (windMatch[3]) {
        windGustKt = toKnots(Number(windMatch[3]), unit);
      }
      continue;
    }

    // Variable wind direction e.g. 210V280
    if (/^\d{3}V\d{3}$/.test(token)) {
      continue;
    }

    // Metric visibility (4 digits, e.g. 9999, 0400, 4500)
    if (/^\d{4}$/.test(token) && visibilityMeters === null) {
      const v = Number(token);
      visibilityMeters = v === 9999 ? 10000 : v;
      continue;
    }

    // Directional metric visibility (e.g. 1200NE)
    const dirVisMatch = /^(\d{4})[NSEW]{1,2}$/.exec(token);
    if (dirVisMatch) {
      const v = Number(dirVisMatch[1]!);
      if (visibilityMeters === null || v < visibilityMeters) {
        visibilityMeters = v;
      }
      continue;
    }

    // US/Canada split visibility e.g. "1 1/2SM"
    if (/^\d+$/.test(token) && tokens[i + 1]?.endsWith("SM")) {
      const whole = Number(token);
      const fracMeters = parseStatuteMilesVisibility(tokens[i + 1]!);
      if (Number.isFinite(whole) && fracMeters !== null) {
        visibilityMeters = Math.round(whole * 1609.34) + fracMeters;
        i++;
        continue;
      }
    }

    // US/Canada single visibility token e.g. "10SM", "1/2SM", "P6SM"
    if (token.endsWith("SM")) {
      const meters = parseStatuteMilesVisibility(token);
      if (meters !== null) {
        visibilityMeters = meters;
      }
      continue;
    }

    // Runway visual range (e.g. R27L/0600FT or R09/0350N) -> track low visibility
    const rvrMatch = /^R\d{2}[LRC]?\/[PM]?(\d{4})(FT)?/.exec(token);
    if (rvrMatch) {
      const rawVal = Number(rvrMatch[1]!);
      const rvrMeters = rvrMatch[2] === "FT" ? Math.round(rawVal * 0.3048) : rawVal;
      if (visibilityMeters === null || rvrMeters < visibilityMeters) {
        visibilityMeters = rvrMeters;
      }
      continue;
    }

    // Cloud layers
    const cloudMatch = CLOUD_TOKEN_RE.exec(token);
    if (cloudMatch) {
      const cov = cloudMatch[1] as ParsedCloudLayer["coverage"];
      const altToken = cloudMatch[2]!;
      const rawMod = cloudMatch[3];
      const mod =
        rawMod === "CB" || rawMod === "TCU"
          ? (rawMod as ParsedCloudLayer["modifier"])
          : undefined;
      if (altToken !== "///") {
        const altitudeFeet = Number(altToken) * 100;
        clouds.push({ coverage: cov, altitudeFeet, modifier: mod });
      }
      if (mod === "CB") {
        if (!borderlinePhenomena.includes("CB")) borderlinePhenomena.push("CB");
      } else if (mod === "TCU") {
        if (!borderlinePhenomena.includes("TCU")) borderlinePhenomena.push("TCU");
      }
      continue;
    }

    // Standalone convective sensor tokens emitted by AUTO METAR stations (e.g. //////CB, //////TCU)
    const standaloneConvMatch = /^\/{6}(CB|TCU)$/.exec(token);
    if (standaloneConvMatch) {
      const conv = standaloneConvMatch[1]!;
      if (!borderlinePhenomena.includes(conv)) {
        borderlinePhenomena.push(conv);
      }
      continue;
    }

    // Clear sky tokens
    if (token === "NSC" || token === "NCD" || token === "SKC" || token === "CLR") {
      continue;
    }

    // Temperature / Dewpoint
    const tempMatch = TEMP_TOKEN_RE.exec(token);
    if (tempMatch) {
      temperatureC = parseSignedTemp(tempMatch[1]!);
      dewpointC = parseSignedTemp(tempMatch[2]!);
      continue;
    }

    // QNH / Altimeter
    const qnhMatch = QNH_TOKEN_RE.exec(token);
    if (qnhMatch) {
      const val = Number(qnhMatch[2]!);
      if (qnhMatch[1] === "Q") {
        qnhHpa = val;
      } else {
        // US inHg hundredths -> hPa
        qnhHpa = Math.round((val / 100) * 33.8639);
      }
      continue;
    }

    // Weather phenomena
    if (
      token !== "NOSIG" &&
      WEATHER_TOKEN_RE.test(token)
    ) {
      weatherPhenomena.push(token);
      const severity = classifyPhenomenon(token);
      if (severity === "severe" && !severePhenomena.includes(token)) {
        severePhenomena.push(token);
      } else if (severity === "borderline" && !borderlinePhenomena.includes(token)) {
        borderlinePhenomena.push(token);
      }
    }
  }

  // Ceiling = lowest BKN, OVC, or VV cloud layer in feet AGL
  let ceilingFeet: number | null = null;
  for (const layer of clouds) {
    if (
      layer.coverage === "BKN" ||
      layer.coverage === "OVC" ||
      layer.coverage === "VV"
    ) {
      if (ceilingFeet === null || layer.altitudeFeet < ceilingFeet) {
        ceilingFeet = layer.altitudeFeet;
      }
    }
  }

  return {
    raw: cleaned,
    stationIcao,
    observedUtc: parsedObservedUtc,
    isCavok,
    windDirectionDeg,
    windSpeedKt,
    windGustKt,
    visibilityMeters,
    ceilingFeet,
    clouds,
    weatherPhenomena,
    severePhenomena,
    borderlinePhenomena,
    temperatureC,
    dewpointC,
    qnhHpa,
  };
}

/**
 * Deterministic risk classifier aligned with BLUEPRINT thresholds:
 * - SEVERE_WEATHER: severe phenomena (TS/FZRA/FG/+SN/VA/SQ/GR) OR vis < 800m OR ceiling < 300ft OR wind > 35kt OR gust > 45kt
 * - BORDERLINE_WEATHER: vis 800–4999m OR wind 25–35kt OR gust 35–45kt OR ceiling 300–999ft OR borderline phenomena (+RA/SN/VCTS/BR/CB)
 * - LOW_WEATHER_RISK: >=1 observation, vis >= 5000m (or CAVOK), wind < 25kt, gust < 35kt, ceiling >= 1000ft (or none), no adverse phenomena
 * - NO_DATA: 0 observations
 */
export function classifyMetarObservations(
  icao: string,
  parsedList: ParsedMetar[],
  windowStartUtc: string,
  windowEndUtc: string,
  source: "NOAA_AWC" | "IEM_ASOS"
): MetarAuditResult {
  const airport = getAirport(icao);
  const normalizedIcao = (airport?.icao ?? icao).toUpperCase();

  if (parsedList.length === 0) {
    return {
      icao: normalizedIcao,
      airportName: airport?.name,
      windowStartUtc,
      windowEndUtc,
      source,
      riskLevel: "NO_DATA",
      observationCount: 0,
      maxWindKt: null,
      maxGustKt: null,
      minVisibilityMeters: null,
      minCeilingFeet: null,
      severePhenomena: [],
      borderlinePhenomena: [],
      parsedObservations: [],
      rawObservations: [],
      plainSummary: `No official METAR observations were returned for ${normalizedIcao} in the window ${windowStartUtc} to ${windowEndUtc}.`,
    };
  }

  let maxWindKt: number | null = null;
  let maxGustKt: number | null = null;
  let minVisibilityMeters: number | null = null;
  let minCeilingFeet: number | null = null;
  const severeSet = new Set<string>();
  const borderlineSet = new Set<string>();

  for (const obs of parsedList) {
    if (obs.windSpeedKt !== null) {
      maxWindKt = maxWindKt === null ? obs.windSpeedKt : Math.max(maxWindKt, obs.windSpeedKt);
    }
    if (obs.windGustKt !== null) {
      maxGustKt = maxGustKt === null ? obs.windGustKt : Math.max(maxGustKt, obs.windGustKt);
    }
    if (obs.visibilityMeters !== null) {
      minVisibilityMeters =
        minVisibilityMeters === null
          ? obs.visibilityMeters
          : Math.min(minVisibilityMeters, obs.visibilityMeters);
    }
    if (obs.ceilingFeet !== null) {
      minCeilingFeet =
        minCeilingFeet === null ? obs.ceilingFeet : Math.min(minCeilingFeet, obs.ceilingFeet);
    }
    for (const p of obs.severePhenomena) severeSet.add(p);
    for (const p of obs.borderlinePhenomena) borderlineSet.add(p);
  }

  const severePhenomena = [...severeSet];
  const borderlinePhenomena = [...borderlineSet];

  let riskLevel: MetarRiskLevel = "LOW_WEATHER_RISK";
  const severeTriggers: string[] = [];
  const borderlineTriggers: string[] = [];

  if (severePhenomena.length > 0) {
    severeTriggers.push(`severe phenomena (${severePhenomena.join(", ")})`);
  }
  if (minVisibilityMeters !== null && minVisibilityMeters < 800) {
    severeTriggers.push(`very low visibility (${minVisibilityMeters} m)`);
  }
  if (minCeilingFeet !== null && minCeilingFeet < 300) {
    severeTriggers.push(`very low cloud ceiling (${minCeilingFeet} ft)`);
  }
  if (maxWindKt !== null && maxWindKt > 35) {
    severeTriggers.push(`sustained wind >35 kt (${maxWindKt} kt)`);
  }
  if (maxGustKt !== null && maxGustKt > 45) {
    severeTriggers.push(`severe gusts >45 kt (${maxGustKt} kt)`);
  }

  if (severeTriggers.length > 0) {
    riskLevel = "SEVERE_WEATHER";
  } else {
    if (borderlinePhenomena.length > 0) {
      borderlineTriggers.push(`notable weather (${borderlinePhenomena.join(", ")})`);
    }
    if (minVisibilityMeters !== null && minVisibilityMeters < 5000) {
      borderlineTriggers.push(`reduced visibility (${minVisibilityMeters} m)`);
    }
    if (minCeilingFeet !== null && minCeilingFeet < 1000) {
      borderlineTriggers.push(`low ceiling (${minCeilingFeet} ft)`);
    }
    if (maxWindKt !== null && maxWindKt >= 25) {
      borderlineTriggers.push(`strong sustained wind (${maxWindKt} kt)`);
    }
    if (maxGustKt !== null && maxGustKt >= 35) {
      borderlineTriggers.push(`strong gusts (${maxGustKt} kt)`);
    }

    if (borderlineTriggers.length > 0) {
      riskLevel = "BORDERLINE_WEATHER";
    }
  }

  const visLabel =
    minVisibilityMeters === null
      ? "unreported"
      : minVisibilityMeters >= 10000
        ? "10 km+ (CAVOK / clear)"
        : `${minVisibilityMeters} m`;
  const windLabel =
    maxWindKt === null
      ? "unreported"
      : maxGustKt !== null
        ? `max ${maxWindKt} kt (gusts ${maxGustKt} kt)`
        : `max ${maxWindKt} kt`;
  const ceilLabel =
    minCeilingFeet === null ? "no low ceiling (<1,000 ft)" : `lowest ceiling ${minCeilingFeet} ft`;

  let plainSummary: string;
  if (riskLevel === "LOW_WEATHER_RISK") {
    plainSummary = `Benign flying weather at ${normalizedIcao} across ${parsedList.length} official METAR reports (${visLabel}, ${windLabel}, ${ceilLabel}, no storms/fog/icing). An airline claim of airport-weather extraordinary circumstances at ${normalizedIcao} appears highly questionable.`;
  } else if (riskLevel === "BORDERLINE_WEATHER") {
    plainSummary = `Borderline meteorological conditions recorded at ${normalizedIcao} across ${parsedList.length} METAR reports: ${borderlineTriggers.join("; ")}. Cross-check whether other flights operated normally before accepting a weather rejection.`;
  } else {
    plainSummary = `Severe meteorological conditions confirmed in official METAR logs at ${normalizedIcao} (${parsedList.length} reports): ${severeTriggers.join("; ")}. Extraordinary circumstances defense is plausible; prioritize claiming Article 9 Right to Care (meals/hotel) and check if disruption lasted after weather cleared.`;
  }

  return {
    icao: normalizedIcao,
    airportName: airport?.name,
    windowStartUtc,
    windowEndUtc,
    source,
    riskLevel,
    observationCount: parsedList.length,
    maxWindKt,
    maxGustKt,
    minVisibilityMeters,
    minCeilingFeet,
    severePhenomena,
    borderlinePhenomena,
    parsedObservations: parsedList,
    rawObservations: parsedList.map((p) => p.raw),
    plainSummary,
  };
}

// Polite throttle for Iowa Environmental Mesonet (1 req/sec rule -> 1100ms spacing)
let nextIemAllowedAt = 0;
const MIN_IEM_INTERVAL_MS = 1100;

async function throttleIem(): Promise<void> {
  const now = Date.now();
  const slotAt = Math.max(now, nextIemAllowedAt);
  nextIemAllowedAt = slotAt + MIN_IEM_INTERVAL_MS;
  const waitMs = slotAt - now;
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
}

export const DEFAULT_MAX_RESPONSE_BYTES = 1_048_576;

/**
 * Streaming byte-bounded Response reader. Checks Content-Length upfront and cancels
 * the underlying ReadableStream immediately if streamed bytes exceed `maxBytes`.
 */
export async function readBoundedText(
  resp: Response,
  maxBytes = DEFAULT_MAX_RESPONSE_BYTES
): Promise<string> {
  const contentLengthHeader = resp.headers?.get("content-length");
  if (contentLengthHeader) {
    const declaredBytes = Number(contentLengthHeader);
    if (Number.isFinite(declaredBytes) && declaredBytes > maxBytes) {
      try {
        await resp.body?.cancel();
      } catch {
        // ignore cancel errors
      }
      throw new Error(`Upstream response exceeds maxBytes (${declaredBytes} > ${maxBytes})`);
    }
  }

  if (!resp.body || typeof resp.body.getReader !== "function") {
    const text = await resp.text();
    const byteLen = new TextEncoder().encode(text).byteLength;
    if (byteLen > maxBytes) {
      throw new Error(`Upstream response exceeds maxBytes (${byteLen} > ${maxBytes})`);
    }
    return text;
  }

  const reader = resp.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        try {
          await reader.cancel();
        } catch {
          // ignore cancel errors
        }
        throw new Error(`Upstream response exceeded maxBytes (${totalBytes} > ${maxBytes})`);
      }
      chunks.push(value);
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // ignore
    }
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8").decode(merged);
}

export interface FetchMetarOptions {
  /** Optional UTC hour (0-23) to narrow the audit window (default: full UTC day 00:00..23:59) */
  scheduledHourUtc?: number;
  /** Half-width in hours around scheduledHourUtc (default 3 hours -> ±3h window) */
  windowHalfHours?: number;
  /** Optional custom fetch implementation for Workers or unit tests */
  fetchFn?: typeof fetch;
  /** Optional user agent override */
  userAgent?: string;
  /** Skip IEM throttle during mocked unit tests */
  skipThrottle?: boolean;
  /** Force a specific upstream provider */
  forceSource?: "NOAA_AWC" | "IEM_ASOS";
  /** Upstream HTTP request timeout in milliseconds (default 8000ms) */
  timeoutMs?: number;
}

const MAX_IEM_CSV_ROWS = 500;
const IEM_STATION_RE = /^[A-Z0-9]{3,4}$/;

function parseIemCsv(csvText: string): Array<{ validUtc: string; raw: string }> {
  const lines = csvText.split(/\r?\n/);
  const out: Array<{ validUtc: string; raw: string }> = [];
  for (const rawLine of lines) {
    if (out.length >= MAX_IEM_CSV_ROWS) break;
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.toLowerCase().startsWith("station,")) {
      continue;
    }
    // Format: station,valid,metar  (where metar has no commas, or join remaining columns)
    const firstComma = line.indexOf(",");
    if (firstComma < 0) continue;
    const secondComma = line.indexOf(",", firstComma + 1);
    if (secondComma < 0) continue;
    const station = line.slice(0, firstComma).trim().toUpperCase();
    if (!IEM_STATION_RE.test(station)) continue;
    const valid = line.slice(firstComma + 1, secondComma).trim();
    const metar = line.slice(secondComma + 1).trim();
    if (!metar || metar === "M" || metar.length < 10) continue;
    const iso = valid.includes("T") ? valid : valid.replace(" ", "T") + ":00Z";
    if (!Number.isFinite(Date.parse(iso))) continue;
    out.push({ validUtc: iso, raw: metar });
  }
  return out;
}

export function buildDateWindow(
  flightDateUtc: string,
  scheduledHourUtc?: number,
  windowHalfHours = 3
): { start: Date; end: Date } {
  assertValidFlightDate(flightDateUtc, "flightDateUtc");
  const base = new Date(`${flightDateUtc}T00:00:00Z`);
  if (
    scheduledHourUtc !== undefined &&
    Number.isFinite(scheduledHourUtc) &&
    scheduledHourUtc >= 0 &&
    scheduledHourUtc <= 23
  ) {
    const center = new Date(base.getTime() + scheduledHourUtc * 3600_000);
    return {
      start: new Date(center.getTime() - windowHalfHours * 3600_000),
      end: new Date(center.getTime() + windowHalfHours * 3600_000),
    };
  }
  return {
    start: base,
    end: new Date(base.getTime() + 24 * 3600_000 - 1000),
  };
}

/**
 * Fetches official METAR observations for an ICAO/IATA airport on flightDateUtc (YYYY-MM-DD).
 * - Uses NOAA AviationWeather.gov for flights within the last 40 hours ($0, public domain)
 * - Uses Iowa Environmental Mesonet (IEM ASOS) for historical flights back decades ($0, commercial-ok)
 */
export async function fetchAirportMetarAudit(
  airportCode: string,
  flightDateUtc: string,
  options: FetchMetarOptions = {}
): Promise<MetarAuditResult> {
  assertValidFlightDate(flightDateUtc, "flightDateUtc");
  const ap = getAirport(airportCode);
  const icao = (ap?.icao ?? airportCode.trim().toUpperCase());
  if (!/^[A-Z0-9]{4}$/.test(icao)) {
    throw new Error(
      `Invalid airport code "${airportCode}". Expected a known IATA code or 4-character ICAO identifier.`
    );
  }
  const fetchFn = options.fetchFn ?? globalThis.fetch;
  const userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
  const timeoutMs = Math.max(1000, Math.min(30_000, options.timeoutMs ?? 8000));
  const createSignal = () =>
    typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(timeoutMs)
      : undefined;

  const { start, end } = buildDateWindow(
    flightDateUtc,
    options.scheduledHourUtc,
    options.windowHalfHours ?? 3
  );
  const windowStartUtc = start.toISOString();
  const windowEndUtc = end.toISOString();

  const ageHours = (Date.now() - start.getTime()) / 3600_000;
  const useNoaaFirst =
    options.forceSource === "NOAA_AWC" ||
    (options.forceSource !== "IEM_ASOS" && ageHours >= -6 && ageHours <= 40);

  if (useNoaaFirst) {
    const noaaUrl = `https://aviationweather.gov/api/data/metar?ids=${encodeURIComponent(icao)}&format=json&hours=48`;
    try {
      const resp = await fetchFn(noaaUrl, {
        headers: {
          "User-Agent": userAgent,
          Accept: "application/json",
        },
        signal: createSignal(),
      });
      if (resp.ok) {
        const rawJson = await readBoundedText(resp);
        const data = JSON.parse(rawJson) as Array<{
          rawOb?: string;
          reportTime?: string;
          obsTime?: number;
        }>;
        if (Array.isArray(data) && data.length > 0) {
          const parsed: ParsedMetar[] = [];
          for (const item of data) {
            if (!item || typeof item.rawOb !== "string" || !item.rawOb.trim()) continue;
            let obsIso: string | undefined;
            if (typeof item.reportTime === "string" && item.reportTime.trim()) {
              const parsedMs = Date.parse(item.reportTime);
              if (!Number.isFinite(parsedMs)) continue;
              obsIso = new Date(parsedMs).toISOString();
            } else if (typeof item.obsTime === "number" && Number.isFinite(item.obsTime)) {
              const parsedMs = item.obsTime * 1000;
              if (!Number.isFinite(parsedMs)) continue;
              obsIso = new Date(parsedMs).toISOString();
            }
            if (obsIso) {
              const t = Date.parse(obsIso);
              if (t < start.getTime() || t > end.getTime()) continue;
            }
            parsed.push(parseMetarLine(item.rawOb, obsIso));
          }
          if (parsed.length > 0 || options.forceSource === "NOAA_AWC") {
            return classifyMetarObservations(
              icao,
              parsed,
              windowStartUtc,
              windowEndUtc,
              "NOAA_AWC"
            );
          }
        }
      }
    } catch {
      // Fall through cleanly to IEM ASOS historical archive
    }
  }

  // Historical archive: Iowa Environmental Mesonet (IEM ASOS)
  // Query from start day to end day + 1 day (IEM end date is exclusive)
  const qStart = new Date(start.getTime());
  const qEnd = new Date(end.getTime() + 24 * 3600_000);

  const params = new URLSearchParams({
    station: icao,
    data: "metar",
    year1: String(qStart.getUTCFullYear()),
    month1: String(qStart.getUTCMonth() + 1),
    day1: String(qStart.getUTCDate()),
    year2: String(qEnd.getUTCFullYear()),
    month2: String(qEnd.getUTCMonth() + 1),
    day2: String(qEnd.getUTCDate()),
    tz: "Etc/UTC",
    format: "onlycomma",
    latlon: "no",
    elev: "no",
    missing: "M",
    trace: "T",
    direct: "no",
  });
  params.append("report_type", "3");
  params.append("report_type", "4");

  const iemUrl = `https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?${params.toString()}`;

  if (!options.skipThrottle) {
    await throttleIem();
  }

  let resp: Response;
  try {
    resp = await fetchFn(iemUrl, {
      headers: {
        "User-Agent": userAgent,
        Accept: "text/plain,text/csv,*/*",
      },
      signal: createSignal(),
    });
  } catch {
    return classifyMetarObservations(
      icao,
      [],
      windowStartUtc,
      windowEndUtc,
      "IEM_ASOS"
    );
  }

  if (!resp.ok) {
    return classifyMetarObservations(
      icao,
      [],
      windowStartUtc,
      windowEndUtc,
      "IEM_ASOS"
    );
  }

  let csvText = "";
  try {
    csvText = await readBoundedText(resp);
  } catch {
    return classifyMetarObservations(
      icao,
      [],
      windowStartUtc,
      windowEndUtc,
      "IEM_ASOS"
    );
  }
  const rows = parseIemCsv(csvText);
  const parsed: ParsedMetar[] = [];

  for (const row of rows) {
    const ts = Date.parse(row.validUtc);
    if (Number.isFinite(ts) && (ts < start.getTime() || ts > end.getTime())) {
      continue;
    }
    parsed.push(parseMetarLine(row.raw, row.validUtc));
  }

  return classifyMetarObservations(
    icao,
    parsed,
    windowStartUtc,
    windowEndUtc,
    "IEM_ASOS"
  );
}

const RISK_PRIORITY: Record<MetarRiskLevel, number> = {
  NO_DATA: 0,
  LOW_WEATHER_RISK: 1,
  BORDERLINE_WEATHER: 2,
  SEVERE_WEATHER: 3,
};

export function combineDualAirportAudits(
  departureAudit: MetarAuditResult,
  arrivalAudit: MetarAuditResult
): DualAirportMetarAudit {
  let combinedRiskLevel: MetarRiskLevel;
  if (
    departureAudit.riskLevel === "NO_DATA" &&
    arrivalAudit.riskLevel === "NO_DATA"
  ) {
    combinedRiskLevel = "NO_DATA";
  } else {
    combinedRiskLevel =
      RISK_PRIORITY[departureAudit.riskLevel] >= RISK_PRIORITY[arrivalAudit.riskLevel]
        ? departureAudit.riskLevel
        : arrivalAudit.riskLevel;
  }

  let weatherExcuseCredibility: WeatherExcuseCredibility;
  let plainSummary: string;

  switch (combinedRiskLevel) {
    case "LOW_WEATHER_RISK":
      weatherExcuseCredibility = "HIGHLY_QUESTIONABLE";
      plainSummary = `Both ${departureAudit.icao} and ${arrivalAudit.icao} recorded benign meteorological conditions during the audit window. If the airline rejected your claim citing airport weather, that excuse is strongly questionable and worth challenging with these raw METAR logs.`;
      break;
    case "BORDERLINE_WEATHER":
      weatherExcuseCredibility = "NEEDS_CROSS_CHECK";
      plainSummary = `At least one endpoint (${departureAudit.riskLevel === "BORDERLINE_WEATHER" ? departureAudit.icao : arrivalAudit.icao}) experienced borderline weather (wind, reduced visibility, or moderate precipitation). Under ECJ case law (C-549/07 Wallentin-Hermann), airlines must still prove this specific weather prevented safe operation when other aircraft departed normally.`;
      break;
    case "SEVERE_WEATHER":
      weatherExcuseCredibility = "PLAUSIBLE_EXTRAORDINARY";
      plainSummary = `Severe weather was logged in official METAR reports at ${departureAudit.riskLevel === "SEVERE_WEATHER" ? departureAudit.icao : arrivalAudit.icao}. An extraordinary circumstances weather defense is plausible for the direct storm window, though Right to Care (meals, hotel, rerouting) always applies regardless of weather.`;
      break;
    default:
      weatherExcuseCredibility = "INSUFFICIENT_DATA";
      plainSummary = `Official METAR archive data was unavailable for ${departureAudit.icao} and ${arrivalAudit.icao} on this date. Request the airline's specific ATFM slot / weather log before accepting a rejection.`;
      break;
  }

  return {
    departureAudit,
    arrivalAudit,
    combinedRiskLevel,
    weatherExcuseCredibility,
    plainSummary,
  };
}

export async function auditRouteMetar(
  departureCode: string,
  arrivalCode: string,
  flightDateUtc: string,
  options: FetchMetarOptions = {}
): Promise<DualAirportMetarAudit> {
  const departureAudit = await fetchAirportMetarAudit(
    departureCode,
    flightDateUtc,
    options
  );
  const arrivalAudit = await fetchAirportMetarAudit(
    arrivalCode,
    flightDateUtc,
    options
  );
  return combineDualAirportAudits(departureAudit, arrivalAudit);
}
