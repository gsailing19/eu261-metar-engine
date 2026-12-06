<div align="center">

<a href="https://cavoko.com/pl">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/hero-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/hero-light.png" />
    <img alt="Cavoko eu261-metar-engine — Deterministyczny silnik EU261, UK261, UE 2026/2202 i audyt pogody METAR" src="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/hero-light.png" width="100%" />
  </picture>
</a>

<p>
  <a href="../README.md">English</a> ·
  <a href="./README.de.md">Deutsch</a> ·
  <a href="./README.es.md">Español</a> ·
  <strong>Polski</strong> ·
  <a href="./README.zh-CN.md">简体中文</a>
</p>

<p>
  <a href="https://www.npmjs.com/package/eu261-metar-engine"><img src="https://img.shields.io/npm/v/eu261-metar-engine?color=1d4ed8&label=npm" alt="Wersja npm" /></a>
  <a href="https://registry.modelcontextprotocol.io/v0/servers?search=eu261-metar-engine"><img src="https://img.shields.io/badge/MCP%20Registry-io.github.gsailing19%2Feu261--metar--engine-0b1324" alt="Official MCP Registry" /></a>
  <a href="https://github.com/gsailing19/eu261-metar-engine/actions/workflows/ci.yml"><img src="https://github.com/gsailing19/eu261-metar-engine/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="../LICENSE"><img src="https://img.shields.io/badge/licencja-MIT-047857" alt="Licencja MIT" /></a>
  <a href="https://cavoko.com/pl"><img src="https://img.shields.io/badge/aplikacja-cavoko.com%2Fpl-059669" alt="Wersja web cavoko.com/pl" /></a>
</p>

</div>

---

> [!WARNING]
> **Uwaga dla pasażerów w Polsce: w Polsce obowiązuje bardzo krótki, zaledwie 1-roczny termin przedawnienia roszczeń z rozporządzenia (WE) nr 261/2004** (uchwała Sądu Najwyższego z 17.03.2017 r., sygn. **III CZP 111/16**). Jeśli Twój lot odbył się z lub do Polski, nie odkładaj reklamacji ani wniosku do **Rzecznika Praw Pasażerów przy ULC** – po upływie 12 miesięcy od daty lotu przewoźnik może skutecznie podnieść zarzut przedawnienia.

---

## Dlaczego ten silnik? (Koniec z automatyczną wymówką „złej pogody”)

Przewoźnicy operujący na polskich lotniskach — w szczególności **LOT Polish Airlines (`LO`)**, **Wizz Air (`W6`)** i **Ryanair / Buzz (`FR` / `RR`)** — często odrzucają pierwsze reklamacje szablonem o **„nadzwyczajnych okolicznościach pogodowych”**, nawet jeśli oficjalne lotniskowe depesze `METAR` z Warszawy-Chopina (`EPWA`), Modlina (`EPMO`), Katowic (`EPKT`) czy Londynu-Luton (`EGGW`) wykazywały dobrą widzialność (`CAVOK`) i spokojny wiatr. Z kolei zwykłe zapytania do LLM często mylą dystans po ortodromie, ignorują roczny termin w Polsce albo błędnie stosują przyszłe przepisy UE 2026/2202 wstecz.

**`eu261-metar-engine`** to **w 100 % deterministyczny silnik w TypeScript** — **0 wywołań LLM**, **0 gromadzenia danych osobowych (PII)** oraz **darmowe (0 zł/mies.) archiwalne i bieżące depesze METAR** z NOAA AviationWeather oraz Iowa Environmental Mesonet (IEM ASOS), dostępny jako pakiet npm i oficjalny **serwer MCP (`eu261-mcp`)**.

### Deterministyczny silnik vs. sam LLM

| Kryterium | `eu261-metar-engine` (Zero-LLM) | Zapytanie bezpośrednio do LLM |
|---|---|---|
| **Dystans i stawka** | Dokładna ortodroma WGS-84 (Vincenty) dla **1 988** lotnisk CC0 (`TSUE C-559/16 Bossen`) | Przybliża odległość lub myli trasę przelotu z linią prostą |
| **Przedawnienie w Polsce** | Wbudowana tabela 30 krajów z wyraźnym ostrzeżeniem **1 rok w Polsce (III CZP 111/16)** oraz granica **`2027-10-23`** dla UE 2026/2202 | Często podaje błędne 3 lub 6 lat albo myli datę wejścia reformy |
| **Weryfikacja pogody METAR** | Pobiera i dekoduje surowe depesze ICAO METAR (`NOAA ≤ 40 h`, `IEM ASOS > 40 h` lata wstecz) | Nie ma dostępu do historycznych danych stacji lotniskowych |
| **Prywatność i koszty** | **0 zł/mies.** · bez rejestracji, bez PNR i bez e-maila | Koszt tokenów i ryzyko ujawnienia danych pasażera |

---

## Kluczowe realia dla lotów z Polski: LOT, Wizz Air i Rzecznik Praw Pasażerów (ULC)

- **1-roczny termin przedawnienia (loty przed 23.10.2027 r.)**: Dla spraw podlegających polskiemu prawu termin wynosi **1 rok od dnia lotu** (`III CZP 111/16`). Jeśli lot przekracza granicę (np. Warszawa → Londyn), warto sprawdzić, czy jurysdykcja kraju przylotu (np. Wielka Brytania: 6 lat w ramach UK261) nie daje dłuższego okna na dochodzenie roszczeń.
- **LOT Polish Airlines (`LO`) i Wizz Air (`W6`)**: Przy opóźnieniach na trasach europejskich (250 € / 400 €) oraz transatlantyckich (`WAW → JFK`: 6 867 km, **600 €** przy opóźnieniu ≥ 4 h lub **300 €** przy 3–4 h zgodnie z art. 7 ust. 2), przewoźnik zgodnie z wyrokiem **TSUE C-549/07 (Wallentin-Hermann)** musi udowodnić, że konkretne zjawisko pogodowe uniemożliwiło bezpieczny lot.
- **Darmowe postępowanie ADR w Polsce**: Po odmowie lub braku odpowiedzi linii lotniczej możesz złożyć bezpłatny wniosek o polubowne rozwiązanie sporu do **Rzecznika Praw Pasażerów przy Urzędzie Lotnictwa Cywilnego (ULC)** – dane organu są automatycznie dołączane w wynikach silnika i pismach DIY.

---

## Architektura i integracja z `cavoko.com/pl`

<p align="center">
  <img src="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/architecture.png" alt="Architektura danych i wyznaczania odszkodowań eu261-metar-engine" width="100%" />
</p>

Jeden deterministyczny rdzeń TypeScript zasila zarówno **agentów AI przez MCP (`eu261-mcp`)**, jak i minimalistyczny kalkulator webowy bez podawania e-maila pod adresem **[cavoko.com/pl](https://cavoko.com/pl)** (z lokalnym odczytem kart pokładowych `.pkpass` w przeglądarce bez wysyłania PII na serwer, pamięcią podręczną KV dla METAR oraz poradnikami dla 10 najpopularniejszych linii).

---

## Szybki start w 30 sekund (TypeScript)

```bash
npm install eu261-metar-engine
```

```ts
import {
  evaluateCompensation,
  auditRouteMetar,
  generateDiyClaimLetter,
} from "eu261-metar-engine";

// Lot Wizz Air WAW -> LTN, opóźnienie 210 min (EC 261/2004 + alternatywnie UK261, 1 rok w PL)
const verdict = evaluateCompensation({
  departureCode: "WAW",
  arrivalCode: "LTN",
  operatingCarrierIata: "W6",
  flightDate: "2026-07-15",
  disruptionType: "delay",
  arrivalDelayMinutes: 210,
});
// => { eligible: true, regime: "EC_261_2004", alternativeRegime: "UK_261",
//      currency: "EUR", amount: 250, distanceKm: 1460, limitationPeriodYears: 1 }

// Bezpłatny audyt historycznych depesz METAR dla EPWA (Warszawa) i EGGW (Luton)
const metarAudit = await auditRouteMetar("WAW", "LTN", "2026-07-15", {
  scheduledHourUtc: 10,
});

// Gotowe pismo reklamacyjne DIY po polsku z powołaniem na TSUE i surowe depesze METAR
const letter = generateDiyClaimLetter({
  locale: "pl",
  verdict,
  flightNumber: "W61301",
  metarAudit,
  airlineCitedWeather: true,
});

console.log(letter.subject);
console.log(letter.body);
```

---

## Oficjalny serwer MCP (`eu261-mcp`)

Opublikowany w npm (`eu261-metar-engine`) oraz w **Official MCP Registry** jako `io.github.gsailing19/eu261-metar-engine`.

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

### Codex CLI (`~/.codex/config.toml`) i Grok Build (`~/.grok/config.toml`)

```toml
[mcp_servers.eu261]
command = "npx"
args = ["-y", "eu261-metar-engine"]
```

**Udostępniane narzędzia MCP**:
- `evaluate_flight_compensation` – Deterministyczna ocena (EC 261 / UK261 / UE 2026/2202) + opcjonalny audyt METAR i link do raportu `cavoko.com`
- `audit_airport_weather_metar` – Pobranie i dekodowanie oficjalnych depesz METAR (NOAA `≤ 40 h` / IEM ASOS `> 40 h`)
- `generate_diy_claim_letter` – Generator pism DIY bez PII (`pl`, `en`, `de`, `es`) z cytowaniem przepisów i wyroków TSUE
- `lookup_airport_or_airline` – Wyszukiwanie offline wśród 1 988 lotnisk i 58 przewoźników (linki do formularzy i organów ADR, w tym ULC)

---

## Tabela przepisów i orzecznictwa TSUE

| Podstawa prawna / wyrok | Reguła zakodowana deterministycznie |
|---|---|
| **Rozporządzenie (WE) nr 261/2004** | Loty **przed 23.10.2027 r.**: 250 € / 400 € / 600 €, krajowe terminy przedawnienia (Polska: **1 rok**, Niemcy: 3 lata, Hiszpania: 5 lat) |
| **Rozporządzenie (UE) 2026/2202** | Loty **od 23.10.2027 r.** *(przyjęte 16.09.2026, Dz.U. UE 02.10.2026, nie działa wstecz)*: zachowuje próg 3 h (250 € / 400 € / 600 €), jednolity termin **9 miesięcy** i obowiązek odpowiedzi linii w **30 dni** |
| **UK261 (SI 2019/278)** | £220 / £350 / £520 dla lotów z Wielkiej Brytanii lub do Wielkiej Brytanii linią z UK/UE (6 lat w Anglii/Walii/Irlandii Płn., 5 lat w Szkocji) |
| **TSUE `C-559/16` (Bossen)** | Odległość mierzona wyłącznie metodą ortodromy między lotniskiem wylotu a portem docelowym |
| **TSUE `C-402/07` (Sturgeon)** | Opóźnienie w przylocie ≥ 3 h daje prawo do odszkodowania jak przy odwołaniu lotu |
| **TSUE `C-452/13` (Henning)** | Moment przylotu wyznacza otwarcie co najmniej jednych drzwi samolotu, a nie przyziemienie |
| **TSUE `C-549/07` (Wallentin-Hermann)** | Ciężar dowodu zaistnienia nadzwyczajnych okoliczności spoczywa wyłącznie na przewoźniku |

---

## Kalkulator online i polskie poradniki

- Bezpłatny kalkulator bez podawania e-maila: https://cavoko.com/pl
- Jak zakwestionować odmowę pogodową LOT Polish Airlines (`EPWA`): https://cavoko.com/pl/airlines/lot-polish-airlines
- Jak zakwestionować odmowę pogodową Wizz Air (`EPWA` / `EPKT` / `EGGW`): https://cavoko.com/pl/airlines/wizz-air
- Porównanie EC 261/2004 vs. rozporządzenie (UE) 2026/2202: https://cavoko.com/pl/eu-2026-2202
- Samodzielna reklamacja (DIY) vs. firmy odszkodowawcze: https://cavoko.com/pl/compare

---

## Prywatność i zastrzeżenie prawne

Biblioteka ani serwer `eu261-mcp` nie zbierają i nie przechowują danych osobowych pasażerów (imion, nazwisk, numerów rezerwacji PNR ani adresów e-mail). Narzędzie ma charakter wyłącznie informacyjno-weryfikacyjny w oparciu o publiczne akty prawne i oficjalne archiwa METAR (NOAA/IEM) i **nie stanowi formalnej porady prawnej**.

Licencja MIT © Cavoko Contributors
