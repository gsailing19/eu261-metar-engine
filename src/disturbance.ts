import type { MetarAuditResult, ParsedMetar } from "./types.js";
import { getAirport } from "./data/airports.js";
import { classifyMetarObservations, parseMetarLine } from "./metar.js";

/**
 * 40 verified European & UK commercial hub airports (ICAO) monitored for
 * Disturbance-Only METAR evidence pages. Every code resolves via getAirport().
 */
export const CORE_EU_UK_HUB_ICAOS = [
  "EGLL",
  "EGKK",
  "EGSS",
  "EGGW",
  "EGCC",
  "EGPH",
  "EGBB",
  "EIDW",
  "EDDF",
  "EDDM",
  "EDDB",
  "EDDL",
  "EDDH",
  "EDDK",
  "EHAM",
  "EBBR",
  "LFPG",
  "LFPO",
  "LFMN",
  "LFLL",
  "LEMD",
  "LEBL",
  "LEPA",
  "LEMG",
  "LPPT",
  "EPWA",
  "EPKK",
  "EPGD",
  "LIRF",
  "LIMC",
  "LIME",
  "LSZH",
  "LSGG",
  "LOWW",
  "EKCH",
  "ESSA",
  "ENGM",
  "EFHK",
  "LKPR",
  "LHBP",
] as const;

export type DisturbanceTriggerCode =
  | "LOW_VISIBILITY_LVP"
  | "LOW_CEILING_LIFR"
  | "DENSE_OR_FREEZING_FOG"
  | "SNOW_OR_DEICING"
  | "THUNDERSTORM_OR_SQUALL"
  | "STRONG_GUST_OR_CROSSWIND";

export type DisturbanceSeverityTier = "SEVERE_WEATHER" | "OPERATIONAL_DISTURBANCE";

export type NoaaFlightCategory = "VFR" | "MVFR" | "IFR" | "LIFR";

export interface NoaaCacheMetarRow {
  rawText: string;
  stationIcao: string;
  observationTimeIso: string;
  obsDateUtc: string;
  flightCategory: NoaaFlightCategory | null;
  parsed: ParsedMetar;
}

export interface NoaaMetarCacheSnapshot {
  status: "ok" | "not_modified";
  httpStatus: number;
  etag: string | null;
  lastModified: string | null;
  rows: NoaaCacheMetarRow[];
}

export interface FetchNoaaMetarCacheOptions {
  etag?: string | null;
  lastModified?: string | null;
  fetchFn?: typeof fetch;
  userAgent?: string;
  timeoutMs?: number;
  targetIcaos?: ReadonlySet<string>;
}

export interface DisturbanceEvaluation {
  triggered: boolean;
  icao: string;
  eventDateUtc: string;
  slug: string | null;
  triggers: DisturbanceTriggerCode[];
  severityTier: DisturbanceSeverityTier | null;
  audit: MetarAuditResult;
  observations: ParsedMetar[];
  peakObservation: ParsedMetar | null;
  canonicalRawDigestInput: string;
  evidenceSha256: string;
}

const DEFAULT_USER_AGENT =
  "Cavoko/0.1 (eu261-metar-engine; +https://cavoko.com)";
const NOAA_METAR_CACHE_URL =
  "https://aviationweather.gov/data/cache/metars.cache.csv.gz";
const MAX_COMPRESSED_BYTES = 4_194_304;
const DEFAULT_MAX_UNCOMPRESSED_BYTES = 12_582_912;

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr32(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

/**
 * Pure synchronous SHA-256 (UTF-8) used for deterministic canonical digests that
 * must be produced synchronously (e.g. Atom feed hashes in the Workers runtime).
 */
export function computeEvidenceSha256Sync(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = ((bytes.length + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const hash = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15]!;
      const y = w[i - 2]!;
      const s0 = rotr32(x, 7) ^ rotr32(x, 18) ^ (x >>> 3);
      const s1 = rotr32(y, 17) ^ rotr32(y, 19) ^ (y >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }

    let a = hash[0]!;
    let b = hash[1]!;
    let c = hash[2]!;
    let d = hash[3]!;
    let e = hash[4]!;
    let f = hash[5]!;
    let g = hash[6]!;
    let h = hash[7]!;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i]! + w[i]!) >>> 0;
      const S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    hash[0] = (hash[0]! + a) >>> 0;
    hash[1] = (hash[1]! + b) >>> 0;
    hash[2] = (hash[2]! + c) >>> 0;
    hash[3] = (hash[3]! + d) >>> 0;
    hash[4] = (hash[4]! + e) >>> 0;
    hash[5] = (hash[5]! + f) >>> 0;
    hash[6] = (hash[6]! + g) >>> 0;
    hash[7] = (hash[7]! + h) >>> 0;
  }

  let out = "";
  for (let i = 0; i < 8; i++) {
    out += hash[i]!.toString(16).padStart(8, "0");
  }
  return out;
}

/** Async WebCrypto SHA-256 over the canonical raw evidence string. */
export async function computeEvidenceSha256(input: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(input)
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Decompresses a gzip payload with Web Standard DecompressionStream("gzip")
 * while enforcing a hard uncompressed byte cap so oversized upstream payloads abort immediately.
 */
export async function decompressGzipBounded(
  body: ReadableStream<Uint8Array> | Uint8Array | ArrayBuffer,
  maxUncompressedBytes = DEFAULT_MAX_UNCOMPRESSED_BYTES
): Promise<string> {
  let stream: ReadableStream<Uint8Array>;
  if (body instanceof Uint8Array) {
    const bytes = body;
    stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    });
  } else if (body instanceof ArrayBuffer) {
    const bytes = new Uint8Array(body);
    stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    });
  } else {
    stream = body;
  }

  const gunzip = new DecompressionStream(
    "gzip"
  ) as unknown as TransformStream<Uint8Array, Uint8Array>;
  const reader = stream.pipeThrough(gunzip).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxUncompressedBytes) {
        try {
          await reader.cancel();
        } catch {
          // ignore cancel errors
        }
        throw new Error(
          `Decompressed gzip payload exceeds maxUncompressedBytes (${total} > ${maxUncompressedBytes})`
        );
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

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8").decode(merged);
}

/** RFC 4180 CSV parser (supports quoted fields, escaped quotes, commas & newlines inside quotes). */
function parseCsvRecords(text: string): string[][] {
  const records: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const len = text.length;

  for (let i = 0; i < len; i++) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.length > 1 || row[0] !== "") {
        records.push(row);
      }
      row = [];
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    records.push(row);
  }
  return records;
}

function normalizeObservationTimeIso(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return null;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(trimmed)) {
    return trimmed;
  }
  return new Date(ms).toISOString();
}

const VALID_FLIGHT_CATEGORIES = new Set(["VFR", "MVFR", "IFR", "LIFR"]);

/**
 * Parses NOAA AviationWeather.gov `metars.cache.csv` (optionally gzip-decompressed text),
 * locates the `raw_text,...` header row and filters to the requested hubs.
 */
export function parseNoaaMetarCacheCsv(
  csvText: string,
  targetIcaos?: ReadonlySet<string>
): NoaaCacheMetarRow[] {
  const targets = targetIcaos
    ? new Set(Array.from(targetIcaos, (s) => s.trim().toUpperCase()))
    : new Set<string>(CORE_EU_UK_HUB_ICAOS);
  const headerMatch = /(?:^|\r?\n)(?:\uFEFF)?raw_text,/.exec(csvText);
  if (!headerMatch) return [];
  const matchedHeader = headerMatch[0];
  const leadingBreakLen = matchedHeader.startsWith("\r\n")
    ? 2
    : matchedHeader.startsWith("\n")
      ? 1
      : 0;
  const headerStart = headerMatch.index + leadingBreakLen;
  const records = parseCsvRecords(csvText.slice(headerStart));
  if (records.length === 0) return [];

  const header = (records[0] ?? []).map((h) => h.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name);
  const rawIdx = col("raw_text");
  const stationIdx = col("station_id");
  const timeIdx = col("observation_time");
  const catIdx = col("flight_category");
  if (rawIdx < 0 || stationIdx < 0 || timeIdx < 0) return [];

  const rows: NoaaCacheMetarRow[] = [];
  for (let i = 1; i < records.length; i++) {
    const rec = records[i];
    if (!rec) continue;
    const stationIcao = (rec[stationIdx] ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(stationIcao)) continue;
    if (!targets.has(stationIcao)) continue;

    const rawText = (rec[rawIdx] ?? "").trim();
    if (!rawText) continue;

    const observationTimeIso = normalizeObservationTimeIso(rec[timeIdx] ?? "");
    if (!observationTimeIso) continue;
    const obsDateUtc = observationTimeIso.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(obsDateUtc)) continue;

    const catRaw = catIdx >= 0 ? (rec[catIdx] ?? "").trim().toUpperCase() : "";
    const flightCategory = VALID_FLIGHT_CATEGORIES.has(catRaw)
      ? (catRaw as NoaaFlightCategory)
      : null;

    rows.push({
      rawText,
      stationIcao,
      observationTimeIso,
      obsDateUtc,
      flightCategory,
      parsed: parseMetarLine(rawText, observationTimeIso),
    });
  }
  return rows;
}

/**
 * Conditional GET against the NOAA AviationWeather.gov METAR cache (gzip CSV).
 * Supports ETag / If-Modified-Since (304 -> status "not_modified") and bounded decompression.
 */
export async function fetchNoaaMetarCacheSnapshot(
  options: FetchNoaaMetarCacheOptions = {}
): Promise<NoaaMetarCacheSnapshot> {
  const fetchFn = options.fetchFn ?? globalThis.fetch;
  const userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
  const timeoutMs = Math.max(
    1000,
    Math.min(30_000, options.timeoutMs ?? 12_000)
  );
  const headers: Record<string, string> = {
    "User-Agent": userAgent,
    Accept: "application/gzip, text/csv, */*",
  };
  if (options.etag) headers["If-None-Match"] = options.etag;
  if (options.lastModified) headers["If-Modified-Since"] = options.lastModified;

  const signal =
    typeof AbortSignal !== "undefined" &&
    typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(timeoutMs)
      : undefined;

  const resp = await fetchFn(NOAA_METAR_CACHE_URL, {
    headers,
    signal,
  });

  const respEtag = resp.headers.get("etag");
  const respLastModified = resp.headers.get("last-modified");

  if (resp.status === 304) {
    return {
      status: "not_modified",
      httpStatus: 304,
      etag: respEtag ?? options.etag ?? null,
      lastModified: respLastModified ?? options.lastModified ?? null,
      rows: [],
    };
  }

  if (resp.status !== 200) {
    throw new Error(`NOAA METAR cache request failed with HTTP ${resp.status}`);
  }

  const contentLengthHeader = resp.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > MAX_COMPRESSED_BYTES) {
      try {
        await resp.body?.cancel();
      } catch {
        // ignore cancel errors
      }
      throw new Error(
        `NOAA METAR cache compressed payload exceeds limit (${declared} > ${MAX_COMPRESSED_BYTES})`
      );
    }
  }

  const rawBytes = new Uint8Array(await resp.arrayBuffer());
  if (rawBytes.byteLength > MAX_COMPRESSED_BYTES) {
    throw new Error(
      `NOAA METAR cache compressed payload exceeds limit (${rawBytes.byteLength} > ${MAX_COMPRESSED_BYTES})`
    );
  }

  const isGzip =
    rawBytes.byteLength >= 2 && rawBytes[0] === 0x1f && rawBytes[1] === 0x8b;
  const csvText = isGzip
    ? await decompressGzipBounded(rawBytes)
    : new TextDecoder("utf-8").decode(rawBytes);
  const rows = parseNoaaMetarCacheCsv(csvText, options.targetIcaos);

  return {
    status: "ok",
    httpStatus: 200,
    etag: respEtag,
    lastModified: respLastModified,
    rows,
  };
}

function observationTimeMs(obs: ParsedMetar): number {
  if (!obs.observedUtc) return Number.POSITIVE_INFINITY;
  const ms = Date.parse(obs.observedUtc);
  return Number.isFinite(ms) ? ms : Number.POSITIVE_INFINITY;
}

function dedupeAndSortObservations(observations: ParsedMetar[]): ParsedMetar[] {
  const seen = new Set<string>();
  const out: ParsedMetar[] = [];
  for (const obs of observations) {
    const key = `${obs.observedUtc ?? ""}|${obs.raw}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(obs);
  }
  return out.sort((a, b) => {
    const ta = observationTimeMs(a);
    const tb = observationTimeMs(b);
    if (ta !== tb) return ta < tb ? -1 : 1;
    return a.raw.localeCompare(b.raw);
  });
}

function observationTokens(obs: ParsedMetar): Set<string> {
  return new Set<string>([
    ...obs.weatherPhenomena,
    ...obs.severePhenomena,
    ...obs.borderlinePhenomena,
  ]);
}

function hasDenseOrFreezingFog(observations: ParsedMetar[]): boolean {
  for (const obs of observations) {
    for (const t of observationTokens(obs)) {
      if (t === "FG" || t === "+FG" || t === "FZFG") return true;
    }
  }
  return false;
}

const SNOW_DEICING_TOKENS = new Set([
  "+SN",
  "BLSN",
  "+SHSN",
  "+RASN",
  "+SNRA",
  "PL",
  "IC",
]);

function hasSnowOrDeicing(observations: ParsedMetar[]): boolean {
  for (const obs of observations) {
    for (const t of observationTokens(obs)) {
      if (
        SNOW_DEICING_TOKENS.has(t) ||
        t.includes("FZRA") ||
        t.includes("FZDZ")
      ) {
        return true;
      }
      if (
        (t === "SN" || t === "SHSN" || t === "-SN") &&
        obs.temperatureC !== null &&
        obs.temperatureC <= 1
      ) {
        return true;
      }
    }
  }
  return false;
}

function hasThunderstormOrSquall(observations: ParsedMetar[]): boolean {
  for (const obs of observations) {
    for (const t of observationTokens(obs)) {
      if (
        t === "+TSRA" ||
        t === "TSRA" ||
        t === "SQ" ||
        t === "GR" ||
        t === "GS" ||
        t === "FC" ||
        t === "VA"
      ) {
        return true;
      }
      if (t.includes("TS") && !t.startsWith("VC")) return true;
    }
  }
  return false;
}

function scoreObservation(obs: ParsedMetar): number {
  let score = 0;
  if (obs.severePhenomena.length > 0) score += 5000;
  if (obs.visibilityMeters !== null) {
    score += Math.max(0, 10000 - obs.visibilityMeters);
  }
  if (obs.ceilingFeet !== null) {
    score += Math.max(0, 3000 - obs.ceilingFeet);
  }
  const wind = obs.windGustKt ?? obs.windSpeedKt;
  if (wind !== null) score += wind * 20;
  if (obs.weatherPhenomena.length > 0) score += 200;
  score += obs.borderlinePhenomena.length * 10;
  return score;
}

/**
 * Disturbance-Only anti-thin-page gate.
 * Returns triggered=false for clear/routine weather (CAVOK, 9999, light rain, mist, etc.).
 * Only when at least one objective operational disruption threshold is crossed does it
 * produce a slug, severity tier, peak observation and canonical SHA-256 evidence digest.
 */
export function evaluateDisturbanceThresholds(
  icao: string,
  obsDateUtc: string,
  observations: ParsedMetar[],
  source: "NOAA_AWC" | "IEM_ASOS"
): DisturbanceEvaluation {
  const normalizedIcao = (getAirport(icao)?.icao ?? icao.trim().toUpperCase());
  const sorted = dedupeAndSortObservations(observations);
  const dayStartMs = Date.parse(`${obsDateUtc}T00:00:00Z`);
  const windowStartUtc = Number.isFinite(dayStartMs)
    ? new Date(dayStartMs).toISOString()
    : `${obsDateUtc}T00:00:00.000Z`;
  const windowEndUtc = Number.isFinite(dayStartMs)
    ? new Date(dayStartMs + 24 * 3600_000 - 1000).toISOString()
    : `${obsDateUtc}T23:59:59.000Z`;

  const audit = classifyMetarObservations(
    normalizedIcao,
    sorted,
    windowStartUtc,
    windowEndUtc,
    source
  );

  const canonicalRawDigestInput = `${normalizedIcao}|${obsDateUtc}|${sorted
    .map((o) => o.raw)
    .join("\n")}`;
  const evidenceSha256 = computeEvidenceSha256Sync(canonicalRawDigestInput);

  const triggers: DisturbanceTriggerCode[] = [];
  if (
    audit.minVisibilityMeters !== null &&
    audit.minVisibilityMeters < 800
  ) {
    triggers.push("LOW_VISIBILITY_LVP");
  }
  if (audit.minCeilingFeet !== null && audit.minCeilingFeet < 300) {
    triggers.push("LOW_CEILING_LIFR");
  }
  if (hasDenseOrFreezingFog(sorted)) {
    triggers.push("DENSE_OR_FREEZING_FOG");
  }
  if (hasSnowOrDeicing(sorted)) {
    triggers.push("SNOW_OR_DEICING");
  }
  if (hasThunderstormOrSquall(sorted)) {
    triggers.push("THUNDERSTORM_OR_SQUALL");
  }
  if (
    (audit.maxGustKt !== null && audit.maxGustKt >= 32) ||
    (audit.maxWindKt !== null && audit.maxWindKt >= 28)
  ) {
    triggers.push("STRONG_GUST_OR_CROSSWIND");
  }

  if (triggers.length === 0) {
    return {
      triggered: false,
      icao: normalizedIcao,
      eventDateUtc: obsDateUtc,
      slug: null,
      triggers: [],
      severityTier: null,
      audit,
      observations: sorted,
      peakObservation: null,
      canonicalRawDigestInput,
      evidenceSha256,
    };
  }

  let peakObservation: ParsedMetar | null = null;
  let bestScore = -1;
  for (const obs of sorted) {
    const score = scoreObservation(obs);
    if (score > bestScore) {
      bestScore = score;
      peakObservation = obs;
    }
  }

  const severityTier: DisturbanceSeverityTier =
    audit.riskLevel === "SEVERE_WEATHER"
      ? "SEVERE_WEATHER"
      : "OPERATIONAL_DISTURBANCE";

  return {
    triggered: true,
    icao: normalizedIcao,
    eventDateUtc: obsDateUtc,
    slug: `${normalizedIcao.toLowerCase()}-${obsDateUtc}`,
    triggers,
    severityTier,
    audit,
    observations: sorted,
    peakObservation,
    canonicalRawDigestInput,
    evidenceSha256,
  };
}
