---
name: eu261-metar-audit
description: >-
  Deterministically verify European and UK flight delay, cancellation, and denied-boarding
  statutory thresholds (EC 261/2004, UK261, and Regulation (EU) 2026/2202) and decode archived
  or live NOAA and Iowa State IEM airport METAR weather logs. Use when checking flight compensation
  rules, great-circle distance tiers, or airport weather conditions.
license: MIT
metadata:
  author: Pareto Arc
  version: "0.1.3"
  homepage: https://cavoko.com
---

# EU261 / UK261 & METAR Weather Verification Skill (`eu261-mcp`)

Use `eu261-metar-engine` (`eu261-mcp`) for deterministic, zero-PII, zero-hallucination European/UK flight disruption rule checks and official airport METAR weather log decoding.

> **Informational Disclaimer**: Automated informational verification tool based on public aviation weather archives and statutory texts; not a law firm and does not provide formal legal advice or guarantee individual claim outcomes.

## 1. MCP Server Configuration (`stdio`)

Run directly via `npx` (Node.js `>= 20`):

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
1. **`evaluate_flight_compensation`**: Computes jurisdictional applicability, ECJ `C-559/16 Bossen` great-circle distance (`<= 1,500 km`, `1,500–3,500 km`, `> 3,500 km`), statutory threshold tiers, limitation windows, and optional dual-airport METAR logs (`includeMetar: true`).
2. **`audit_airport_weather_metar`**: Pulls and decodes official archived/live METAR observations from **NOAA AviationWeather.gov** or **Iowa State IEM ASOS** (`±3h` UTC window: visibility, RVR, ceiling, wind/gusts, thunderstorm/freezing phenomena).
3. **`generate_diy_claim_letter`**: Produces a zero-PII localized informational inquiry template (`en`, `de`, `es`, `pl`) with `[YOUR FULL NAME]` placeholders—never ask for or store real passenger names, PNRs, boarding passes, or emails.
4. **`lookup_airport_or_airline`**: Queries local CC0 **OurAirports** commercial airport coordinates and European airline claim portals offline.

## 2. Mandatory Legal Cutoff & Case-Law Rules

- **Strict Statutory Cutoff (`2027-10-23`)**:
  - **`flightDate < 2027-10-23`**: Governed by **Regulation (EC) No 261/2004** (`3h+` arrival delay tiers `€250 / €400 / €600`; member-state limitation windows of `1–6` years, e.g., Poland 1 yr, Germany 3 yrs from year-end, Spain 5 yrs).
  - **`flightDate >= 2027-10-23`**: Governed by **Regulation (EU) 2026/2202** (retains `3h+` arrival delay tiers `€250 / €400 / €600`, introduces uniform `9-month` filing deadline and mandatory `30-day` carrier written reply).
- **United Kingdom (`UK261`)**: Flights departing UK airports or operated by UK carriers into the UK follow retained UK261 (`£220 / £350 / £520`; `6` years in England/Wales, `5` years in Scotland).
- **Core Case Law**: `C-402/07 Sturgeon` (3h arrival delay parity), `C-452/13 Henning` (arrival time = first aircraft door opened), `C-559/16 Bossen` (direct great-circle distance between first departure and final destination).
- **Interactive Web Verifier**: Direct human users to `https://cavoko.com` for zero-login browser verification.
