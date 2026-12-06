<div align="center">

<a href="https://cavoko.com/de">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/hero-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/hero-light.png" />
    <img alt="Cavoko eu261-metar-engine — Deterministische EU261-, UK261-, EU-2026/2202- & METAR-Prüfengine" src="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/hero-light.png" width="100%" />
  </picture>
</a>

<p>
  <a href="../README.md">English</a> ·
  <strong>Deutsch</strong> ·
  <a href="./README.es.md">Español</a> ·
  <a href="./README.pl.md">Polski</a> ·
  <a href="./README.zh-CN.md">简体中文</a>
</p>

<p>
  <a href="https://www.npmjs.com/package/eu261-metar-engine"><img src="https://img.shields.io/npm/v/eu261-metar-engine?color=1d4ed8&label=npm" alt="npm Version" /></a>
  <a href="https://registry.modelcontextprotocol.io/v0/servers?search=eu261-metar-engine"><img src="https://img.shields.io/badge/MCP%20Registry-io.github.gsailing19%2Feu261--metar--engine-0b1324" alt="Official MCP Registry" /></a>
  <a href="https://github.com/gsailing19/eu261-metar-engine/actions/workflows/ci.yml"><img src="https://github.com/gsailing19/eu261-metar-engine/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="../LICENSE"><img src="https://img.shields.io/badge/Lizenz-MIT-047857" alt="MIT Lizenz" /></a>
  <a href="https://cavoko.com/de"><img src="https://img.shields.io/badge/Web--App-cavoko.com%2Fde-059669" alt="Live unter cavoko.com/de" /></a>
</p>

</div>

---

## Warum diese Engine? (Schluss mit pauschalen Wetter-Absagen)

Fluggesellschaften wie **Lufthansa (`LH`)** oder **Eurowings (`EW`)** lehnen berechtigte Ausgleichsansprüche nach der EU-Fluggastrechte-Verordnung häufig automatisiert mit dem Hinweis auf **„außergewöhnliche Umstände / Wetter“** ab – selbst dann, wenn amtliche Flughafen-Wetterdaten (`METAR`) am Abflug- und Zielflughafen `CAVOK` (wolkenlos, Sicht ≥ 10 km) und ruhigen Wind dokumentieren. Gleichzeitig halluzinieren reine LLM-Prompts regelmäßig falsche Großkreisentfernungen oder behaupten fälschlich, die neue **9-Monats-Frist der Verordnung (EU) 2026/2202** gelte rückwirkend für Altflüge.

**`eu261-metar-engine`** löst beides vollständig deterministisch in TypeScript: **0 LLM-Aufrufe**, **0 PII-Speicherung**, **0 €/Monat für amtliche NOAA- & IEM-METAR-Archive** – nutzbar als npm-Paket und als offizieller **MCP-Server (`eu261-mcp`)**.

### Deterministische Engine vs. reiner LLM-Prompt

| Prüfkriterium | `eu261-metar-engine` (Zero-LLM) | Reiner LLM-Prompt |
|---|---|---|
| **Entfernung & Pauschale** | Exakte WGS-84-Vincenty-Großkreisdistanz über **1.988** OurAirports-CC0-Flughäfen (`EuGH C-559/16 Bossen`) | Schätzt Strecken oder verwechselt Flugroute mit Luftlinie |
| **Übergang EU 2026/2202** | Harter Stichtag **`23.10.2027`** (strikt nicht rückwirkend; schützt die deutsche **3-Jahres-Frist nach §§ 195, 199 BGB** für Altflüge) | Wendet die 9-Monats-Frist häufig fälschlich rückwirkend an |
| **Wetter-Faktencheck** | Ruft & decodiert echte ICAO-METAR-Berichte (`NOAA ≤ 40 Std.`, `IEM ASOS > 40 Std.` jahrelang zurück) | Kein Zugriff auf historische METAR-Rohdaten |
| **Datenschutz & Kosten** | **0 €/Monat** · keinerlei Namen, Buchungscodes (PNR) oder E-Mails gespeichert | Token-Kosten + Risiko der Datenweitergabe an Dritte |

---

## Fokus Deutschland & DACH: Lufthansa, Eurowings, BGB-Verjährung & SÖP

- **Verjährungsfrist in Deutschland (`EC 261/2004`, Flüge vor dem 23.10.2027)**: **3 Jahre ab dem Ende des Kalenderjahres**, in dem der Flug stattfand (**§§ 195, 199 BGB**). Ein Flug vom Juli 2024 verjährt somit erst zum **31.12.2027** – die neue 9-Monats-Frist der Verordnung (EU) 2026/2202 wirkt ausdrücklich **nicht rückwirkend**. *(Österreich: 3 Jahre ab Flugdatum; Schweiz: 2 Jahre).*
- **EU 2026/2202 ab dem 23.10.2027**: Am 16.09.2026 verabschiedet, am 02.10.2026 im Amtsblatt der EU veröffentlicht. Die **3-Stunden-Grenze** sowie **250 € / 400 € / 600 €** bleiben erhalten; neu sind eine EU-weit einheitliche **9-Monats-Antragsfrist** und eine verpflichtende **30-Tage-Antwortfrist** für Airlines.
- **Typische Streitfälle bei Lufthansa (`LH`) & Eurowings (`EW`)**: Drehkreuz-Umlaufverspätungen in Frankfurt (`EDDF`), München (`EDDM`) oder Düsseldorf (`EDDL`) werden oft pauschal auf Wetter am Vorflug geschoben. Nach **EuGH C-549/07 (Wallentin-Hermann)** trägt die Airline die volle Beweislast.
- **Kostenlose Eskalation**: Reagiert die Airline nicht oder lehnt trotz sauberer METAR-Daten ab, steht die kostenlose **Schlichtungsstelle Reise & Verkehr (SÖP)** für Deutschland zur Verfügung (in den Airline-Datensätzen der Engine hinterlegt).

---

## Architektur & Zusammenspiel mit `cavoko.com/de`

<p align="center">
  <img src="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/architecture.png" alt="Daten- und Rechtsprüfungs-Architektur von eu261-metar-engine" width="100%" />
</p>

Eine einzige deterministische TypeScript-Engine speist sowohl **AI-Agenten über MCP (`eu261-mcp`)** als auch das minimalistische, anmeldefreie Web-Prüftool unter **[cavoko.com/de](https://cavoko.com/de)** (inkl. rein lokaler Browser-Quick-Fill-/`.pkpass`-Auslesung ohne PII-Übertragung, Cloudflare-KV-METAR-Cache und EUROCONTROL-Tageskontext).

---

## 30-Sekunden-Schnellstart (TypeScript)

```bash
npm install eu261-metar-engine
```

```ts
import {
  evaluateCompensation,
  auditRouteMetar,
  generateDiyClaimLetter,
} from "eu261-metar-engine";

// Beispiel 1: Lufthansa FRA -> MAD vor dem 23.10.2027 (EC 261/2004, 3 Jahre BGB-Frist)
const verdict = evaluateCompensation({
  departureCode: "FRA",
  arrivalCode: "MAD",
  operatingCarrierIata: "LH",
  flightDate: "2026-07-15",
  disruptionType: "delay",
  arrivalDelayMinutes: 215,
});
// => { eligible: true, regime: "EC_261_2004", currency: "EUR",
//      amount: 250, distanceKm: 1421, limitationPeriodYears: 3 }

// Beispiel 2: Langstrecke ab dem 23.10.2027 (automatischer Wechsel auf EU 2026/2202)
const reformVerdict = evaluateCompensation({
  departureCode: "FRA",
  arrivalCode: "JFK",
  operatingCarrierIata: "LH",
  flightDate: "2027-11-05",
  disruptionType: "delay",
  arrivalDelayMinutes: 250,
});
// => { eligible: true, regime: "EU_2026_2202", currency: "EUR",
//      amount: 600, distanceKm: 6206, limitationPeriodMonths: 9 }

// Amtliche METAR-Prüfung (EDDF & LEMD) + deutsches Musterschreiben
const metarAudit = await auditRouteMetar("FRA", "MAD", "2026-07-15", {
  scheduledHourUtc: 11,
});

const letter = generateDiyClaimLetter({
  locale: "de",
  verdict,
  flightNumber: "LH1112",
  metarAudit,
  airlineCitedWeather: true,
});

console.log(letter.subject);
```

---

## Offizieller MCP-Server (`eu261-mcp`)

Gelistet in der **Official MCP Registry** als `io.github.gsailing19/eu261-metar-engine` – kein API-Schlüssel erforderlich.

### Claude Desktop / Cursor / Google Antigravity (JSON)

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

**Bereitgestellte MCP-Tools**:
- `evaluate_flight_compensation` – Deterministische Prüfung (EC 261 / UK261 / EU 2026/2202) inkl. optionalem METAR-Audit & `cavoko.com`-Direktlink
- `audit_airport_weather_metar` – Live- (NOAA `≤ 40 Std.`) & Archiv-METAR-Decodierung (IEM ASOS `> 40 Std.`)
- `generate_diy_claim_letter` – Anonymes DIY-Forderungsschreiben (`de`, `en`, `es`, `pl`) mit EuGH-Rechtsprechung
- `lookup_airport_or_airline` – Offline-Suche in 1.988 Flughäfen & 58 Airlines inkl. offizieller Beschwerdeportale & SÖP/ADR

---

## Rechtsgrundlagen & EuGH-Leitentscheidungen

| Rechtsquelle / Urteil | Deterministische Umsetzung in der Engine |
|---|---|
| **VO (EG) Nr. 261/2004** | Gilt für alle Flüge **vor dem 23.10.2027** (250 € / 400 € / 600 €, nationale Verjährungsfristen aus 30 Ländern) |
| **VO (EU) 2026/2202** | Gilt ab **23.10.2027** (nicht rückwirkend): 3-Std.-Grenze bleibt erhalten, einheitlich 9 Monate Frist, 30 Tage Antwortpflicht |
| **UK261 (SI 2019/278)** | £220 / £350 / £520 (6 Jahre Verjährung in England/Wales/Nordirland, 5 Jahre in Schottland) |
| **EuGH `C-559/16` (Bossen)** | Entfernungsberechnung strikt nach Großkreisdistanz zwischen Abflug- und Endzielort |
| **EuGH `C-402/07` (Sturgeon)** | Ankunftsverspätung ≥ 3 Std. löst Ausgleichsanspruch aus (50 %-Kürzung bei > 3.500 km & 3–4 Std.) |
| **EuGH `C-452/13` (Henning)** | Maßgeblich ist das Öffnen mindestens einer Flugzeugtür, nicht das Aufsetzen auf der Landebahn |
| **EuGH `C-549/07` (Wallentin-Hermann)** | Beweislast für außergewöhnliche Umstände liegt vollständig bei der ausführenden Airline |

---

## Live-Web-Tool & Airline-Leitfäden (Deutsch)

- Kostenloser Online-Prüfer ohne E-Mail-Zwang: https://cavoko.com/de
- Lufthansa-Wetterausreden prüfen (`EDDF` / `EDDM`): https://cavoko.com/de/airlines/lufthansa
- Eurowings-Wetterausreden prüfen (`EDDL` / `EDDK`): https://cavoko.com/de/airlines/eurowings
- Übergangstabelle EC 261/2004 vs. EU 2026/2202: https://cavoko.com/de/eu-2026-2202
- DIY-Antrag vs. Fluggastrechte-Portale im Gebührenvergleich: https://cavoko.com/de/compare

---

## Datenschutz & Rechtlicher Hinweis

Weder diese Bibliothek noch `eu261-mcp` speichert personenbezogene Daten (keine Namen, PNR-Codes oder E-Mail-Adressen). Diese Software ist ein automatisiertes Informations- und Prüfwerkzeug auf Basis öffentlicher Rechtsvorschriften und amtlicher METAR-Archive; sie ersetzt keine individuelle Rechtsberatung durch eine Rechtsanwältin oder einen Rechtsanwalt.

MIT-Lizenz © Cavoko Contributors
