<div align="center">

<a href="https://cavoko.com">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/hero-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/hero-light.png" />
    <img alt="Cavoko eu261-metar-engine — Deterministic EU261, UK261, EU 2026/2202 & METAR Forensics Engine" src="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/hero-light.png" width="100%" />
  </picture>
</a>

<p>
  <strong>English</strong> ·
  <a href="https://github.com/gsailing19/eu261-metar-engine/blob/main/docs/README.de.md">Deutsch</a> ·
  <a href="https://github.com/gsailing19/eu261-metar-engine/blob/main/docs/README.es.md">Español</a> ·
  <a href="https://github.com/gsailing19/eu261-metar-engine/blob/main/docs/README.pl.md">Polski</a> ·
  <a href="https://github.com/gsailing19/eu261-metar-engine/blob/main/docs/README.zh-CN.md">简体中文</a>
</p>

<p>
  <a href="https://www.npmjs.com/package/eu261-metar-engine"><img src="https://img.shields.io/npm/v/eu261-metar-engine?color=1d4ed8&label=npm" alt="npm version" /></a>
  <a href="https://registry.modelcontextprotocol.io/v0/servers?search=eu261-metar-engine"><img src="https://img.shields.io/badge/MCP%20Registry-io.github.gsailing19%2Feu261--metar--engine-0b1324" alt="Official MCP Registry" /></a>
  <a href="https://glama.ai/mcp/servers/gsailing19/eu261-metar-engine"><img src="https://glama.ai/mcp/servers/gsailing19/eu261-metar-engine/badges/score.svg" alt="eu261-metar-engine MCP server on Glama" /></a>
  <a href="https://github.com/gsailing19/eu261-metar-engine/actions/workflows/ci.yml"><img src="https://github.com/gsailing19/eu261-metar-engine/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-047857" alt="MIT License" /></a>
  <a href="https://cavoko.com"><img src="https://img.shields.io/badge/live%20app-cavoko.com-059669" alt="Live at cavoko.com" /></a>
</p>

</div>

---

## Why This Engine Exists

Airlines routinely auto-reject valid EU261 / UK261 flight compensation claims with generic **"adverse weather / extraordinary circumstances"** boilerplate—even when official airport meteorological logs recorded clear skies (`CAVOK`) and calm winds. Meanwhile, asking a raw LLM to calculate flight compensation often hallucinates great-circle distances, mixes up UK261 vs. EC 261/2004, or falsely claims that the upcoming **Regulation (EU) 2026/2202** 9-month rule retroactively invalidates past flights.

**`eu261-metar-engine`** fixes both problems with **100% deterministic TypeScript**, **zero LLM API calls**, **zero PII storage**, and **$0/mo public aviation weather data** (NOAA AviationWeather + Iowa Environmental Mesonet ASOS)—available both as a lightweight npm library and as an **Official MCP Server (`eu261-mcp`)**.

### Deterministic Engine vs. Prompt-Only LLM

| Dimension | `eu261-metar-engine` (Zero-LLM) | Raw LLM Prompting |
|---|---|---|
| **Distance & Payout Tier** | Exact WGS-84 Vincenty ellipsoid across **1,988** OurAirports CC0 airports (`ECJ C-559/16 Bossen`) | Approximates or confuses flight path vs. great-circle distance |
| **EC 261 vs. EU 2026/2202** | Hard date gate at **`2027-10-23`** (strictly non-retroactive; preserves 1–6 yr national limits for prior flights) | Frequently misstates thresholds or retroactively applies the 9-month rule |
| **UK261 Dual Jurisdiction** | Detects UK–EU dual coverage (`£220 / £350 / £520` vs. `€250 / €400 / €600`) with no double-recovery warning | Often outputs EUR for UK departures or omits UK261 altogether |
| **Weather Excuse Fact-Check** | Pulls & parses raw ICAO METAR logs (`NOAA ≤ 40h`, `IEM ASOS > 40h` decades back) | Cannot verify historical airport weather; guesses from generic training data |
| **Runtime Cost & Privacy** | **$0/mo** inference & weather APIs · **0 PII** collected or stored | Paid per-token API cost + risk of leaking passenger PNR/email to third parties |
| **Reproducibility** | Identical inputs always yield identical statutory citations & JSON verdicts | Non-deterministic phrasing and drift across model updates |

---

## Architecture & Dual-Track Synergy

<p align="center">
  <img src="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/architecture.png" alt="eu261-metar-engine Data and Legal Determination Architecture" width="100%" />
</p>

One pure TypeScript core powers two synchronized tracks:

1. **Track A — Official MCP Server (`eu261-mcp`)**: Plugs directly into Claude Desktop, Cursor, Codex CLI, Google Antigravity, and Grok Build over stdio. Every `evaluate_flight_compensation` response also returns a prefilled `interactiveReportUrl` pointing straight into the live Cavoko web checker.
2. **Track B — Cavoko Minimalist Web Workbench ([cavoko.com](https://cavoko.com))**: A zero-email, Cloudflare Workers SSR checker in **EN / DE / ES / PL** featuring browser-local Quick-Fill & Apple Wallet `.pkpass` parsing (PII never leaves the device), Edge KV METAR caching, EUROCONTROL daily delay context, `/api/check` JSON, and `Accept: text/markdown` / `llms.txt` agent endpoints.

---

## 30-Second TypeScript Quick Start

```bash
npm install eu261-metar-engine
```

```ts
import {
  evaluateCompensation,
  auditRouteMetar,
  generateDiyClaimLetter,
} from "eu261-metar-engine";

// 1. Deterministic statutory verdict (STN -> MAD on Ryanair, 215 min arrival delay)
const verdict = evaluateCompensation({
  departureCode: "STN",
  arrivalCode: "MAD",
  operatingCarrierIata: "FR",
  flightDate: "2026-07-15",
  disruptionType: "delay",
  arrivalDelayMinutes: 215,
});
// => { eligible: true, regime: "UK_261", alternativeRegime: "EC_261_2004",
//      currency: "GBP", amount: 220, distanceKm: 1299, limitationPeriodYears: 6 }

// 2. Free historical/live ICAO METAR weather excuse audit (NOAA <= 40h, IEM ASOS > 40h)
const metarAudit = await auditRouteMetar("STN", "MAD", "2026-07-15", {
  scheduledHourUtc: 12,
});
// => { combinedRiskLevel: "LOW_WEATHER_RISK", weatherExcuseCredibility: "HIGHLY_QUESTIONABLE", ... }

// 3. Zero-PII localized DIY claim letter ("en" | "de" | "es" | "pl") citing statutes & raw METAR
const letter = generateDiyClaimLetter({
  locale: "en",
  verdict,
  flightNumber: "FR5992",
  metarAudit,
  airlineCitedWeather: true,
});

console.log(letter.subject);
console.log(letter.body);
```

Or run the full pipeline in one call with `verifyFlightDisruption(input, { locale: "en", flightNumber: "FR5992", airlineCitedWeather: true })`.

---

## Official MCP Server (`eu261-mcp`)

Published on npm as **`eu261-metar-engine`** and listed in the **Official MCP Registry** as `io.github.gsailing19/eu261-metar-engine`. No API keys or sign-up required.

### Claude Desktop (`claude_desktop_config.json`) & Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "eu261-mcp": {
      "command": "npx",
      "args": ["-y", "eu261-metar-engine"]
    }
  }
}
```

### Codex CLI (`~/.codex/config.toml`) & Grok Build (`~/.grok/config.toml`)

```toml
[mcp_servers.eu261]
command = "npx"
args = ["-y", "eu261-metar-engine"]
```

### Google Antigravity (`mcp_config.json`)

```json
{
  "mcpServers": {
    "eu261-mcp": {
      "command": "npx",
      "args": ["-y", "eu261-metar-engine"]
    }
  }
}
```

### Exposed MCP Tools

| Tool Name | Purpose | Key Output |
|---|---|---|
| `evaluate_flight_compensation` | Deterministic EC 261 / UK261 / EU 2026/2202 calculation + optional dual-airport METAR audit | Statutory amount, distance (`km`), limitation window, CJEU citations, prefilled `cavoko.com` report URL |
| `audit_airport_weather_metar` | Fetches & parses live (`≤ 40h` NOAA) or archived (`> 40h` IEM ASOS) METAR for any IATA/ICAO airport | Risk tier (`LOW` / `BORDERLINE` / `SEVERE`), wind/gust/visibility/ceiling stats, raw ICAO METAR lines |
| `generate_diy_claim_letter` | Builds a zero-PII airline compensation letter in `en`, `de`, `es`, or `pl` | Subject, structured legal body citing exact statutes & case law, airline claim portal & ADR body |
| `lookup_airport_or_airline` | Instant offline lookup over 1,988 CC0 airports & 58 airlines | IATA/ICAO codes, coordinates, legal region (`EU_EEA_CH` / `UK` / `NON_EU`), official claim URL & ADR |

---

## Regulatory & CJEU Case Law Matrix

### Statutory Transition Cutoff (`2027-10-23`, Strictly Non-Retroactive)

| Regime | Applicable Flights | Compensation Tiers (≥ 3h Delay / Qualifying Cancellation) | Claim Limitation Window | Airline SLA |
|---|---|---|---|---|
| **Regulation (EC) No 261/2004** | `flightDate < 2027-10-23` (EU/EEA/CH departures or arrivals on EU/EEA/CH carriers) | **€250** (≤ 1,500 km) · **€400** (> 1,500 km intra-EU or 1,500–3,500 km) · **€600** (> 3,500 km; 50% = €300 for 3–4h) | **1–6 years** by national law (30 countries built in; e.g., DE 3y, ES 5y, FR 5y, PL 1y, IE 6y) | National NEB / ADR |
| **Regulation (EU) 2026/2202** | `flightDate >= 2027-10-23` *(adopted 2026-09-16, published in OJEU 2026-10-02, non-retroactive)* | Preserves **3-hour threshold**: **€250 / €400 / €600** | Uniform **9 months** across the EU | Mandatory **30-day** carrier response |
| **UK261** (`SI 2019/278`) | UK departures (any carrier) or UK arrivals on UK/EU carriers | **£220** (≤ 1,500 km) · **£350** (1,500–3,500 km / intra-UK-EEA) · **£520** (> 3,500 km; 50% = £260 for 3–4h) | **6 years** (England, Wales & NI) · **5 years** (Scotland) | AviationADR / CEDR / UK CAA |

### Encoded CJEU Case Law

| Precedent | Legal Principle Enforced in Code |
|---|---|
| **`C-559/16` (Bossen v Brussels Airlines)** | Distance is measured strictly as the **great-circle distance** between origin and final destination, not flown segments. |
| **`C-402/07` (Sturgeon v Condor)** | Arrival delays of **≥ 3 hours** grant the same lump-sum compensation as cancellations (with Art. 7(2) 50% reduction on > 3,500 km 3–4h delays). |
| **`C-452/13` (Germanwings v Henning)** | Arrival time is defined as the moment **at least one aircraft cabin door opens**, not runway touchdown. |
| **`C-549/07` (Wallentin-Hermann v Alitalia)** | The operating carrier bears the **burden of proof** for genuine extraordinary circumstances; routine weather or technical faults do not automatically exempt payment. |

---

## METAR Weather Forensics Classification

`auditRouteMetar()` inspects both departure and arrival airports over a configurable UTC window (default full UTC day or `±3h` around `scheduledHourUtc`), auto-routing to **NOAA AviationWeather.gov** (`≤ 40h`) or **Iowa Environmental Mesonet (IEM ASOS)** (`> 40h`, with a polite `1.1s` throttle):

| Risk Level | Deterministic Trigger Thresholds | Weather Excuse Credibility |
|---|---|---|
| **`LOW_WEATHER_RISK`** | `≥ 1` report, visibility `≥ 5,000 m` (or `CAVOK`), wind `< 25 kt`, gusts `< 35 kt`, ceiling `≥ 1,000 ft` (or none), no adverse phenomena | **`HIGHLY_QUESTIONABLE`** — Strong factual basis to rebut a weather refusal |
| **`BORDERLINE_WEATHER`** | Visibility `800–4,999 m`, wind `25–35 kt`, gusts `35–45 kt`, ceiling `300–999 ft`, or `+RA / SN / VCTS / BR / CB` | **`NEEDS_CROSS_CHECK`** — Verify whether other flights operated normally (`C-549/07`) |
| **`SEVERE_WEATHER`** | Visibility `< 800 m`, ceiling `< 300 ft`, wind `> 35 kt`, gusts `> 45 kt`, or `TS / FZRA / FZDZ / FG / +SN / VA / SQ / GR` | **`PLAUSIBLE_EXTRAORDINARY`** — Focus on Art. 9 Right to Care (meals/hotel) & post-weather knock-on delays |
| **`NO_DATA`** | Zero METAR observations returned for the window | **`INSUFFICIENT_DATA`** — Try widening `windowHalfHours` or verifying station ICAO |

---

## Live Web Workbench & Regulatory Guides

Use the zero-email interactive checker, on-device `.pkpass` Quick-Fill, raw METAR evidence cards, and Top-10 European airline rejection playbooks at **[cavoko.com](https://cavoko.com)**:

- Interactive checker & METAR workbench: https://cavoko.com
- EC 261/2004 vs. Regulation (EU) 2026/2202 transition guide: https://cavoko.com/eu-2026-2202
- Top-10 disputed European airline playbooks (Ryanair, Wizz Air, easyJet, Lufthansa, BA, Vueling, Air France, KLM, Eurowings, LOT): https://cavoko.com/airlines
- DIY vs. claim agencies fee comparison: https://cavoko.com/compare

---

## Privacy, Development & Disclaimer

- **Zero PII by design**: Neither the library nor `eu261-mcp` requests, logs, or stores passenger names, booking references (PNR), boarding passes, or email addresses.
- **Local verification**:
  ```bash
  npm install
  npm run typecheck
  npm run build
  npm test
  ```
- **Disclaimer**: This open-source library and MCP server is an automated informational verification tool based on public EU/UK aviation regulations and official NOAA/IEM meteorological archives. It does **not** constitute formal legal advice and is not a law firm.

MIT License © Cavoko Contributors
