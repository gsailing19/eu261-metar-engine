<div align="center">

<a href="https://cavoko.com/es">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/hero-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/hero-light.png" />
    <img alt="Cavoko eu261-metar-engine — Motor determinista EU261, UK261, Reglamento (UE) 2026/2202 y auditoría METAR" src="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/hero-light.png" width="100%" />
  </picture>
</a>

<p>
  <a href="../README.md">English</a> ·
  <a href="./README.de.md">Deutsch</a> ·
  <strong>Español</strong> ·
  <a href="./README.pl.md">Polski</a> ·
  <a href="./README.zh-CN.md">简体中文</a>
</p>

<p>
  <a href="https://www.npmjs.com/package/eu261-metar-engine"><img src="https://img.shields.io/npm/v/eu261-metar-engine?color=1d4ed8&label=npm" alt="Versión npm" /></a>
  <a href="https://registry.modelcontextprotocol.io/v0/servers?search=eu261-metar-engine"><img src="https://img.shields.io/badge/MCP%20Registry-io.github.gsailing19%2Feu261--metar--engine-0b1324" alt="Official MCP Registry" /></a>
  <a href="https://github.com/gsailing19/eu261-metar-engine/actions/workflows/ci.yml"><img src="https://github.com/gsailing19/eu261-metar-engine/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="../LICENSE"><img src="https://img.shields.io/badge/licencia-MIT-047857" alt="Licencia MIT" /></a>
  <a href="https://cavoko.com/es"><img src="https://img.shields.io/badge/web%20en%20vivo-cavoko.com%2Fes-059669" alt="Web en cavoko.com/es" /></a>
</p>

</div>

---

## ¿Por qué este motor? (Adiós a las excusas automáticas de «mal tiempo»)

Aerolíneas con gran volumen en España como **Vueling (`VY`)** y **Ryanair (`FR`)** suelen rechazar las reclamaciones iniciales de EU261 con plantillas automáticas de **«circunstancias extraordinarias / meteorología adversa»**, incluso cuando los boletines oficiales `METAR` de Barcelona-El Prat (`LEBL`) o Madrid-Barajas (`LEMD`) registraron cielo despejado (`CAVOK`) y viento moderado. Por otro lado, preguntar a un LLM sin herramientas suele generar distancias erróneas o confundir la entrada en vigor del nuevo **Reglamento (UE) 2026/2202**.

**`eu261-metar-engine`** resuelve ambos problemas con **TypeScript 100 % determinista**, **cero llamadas a LLM**, **cero recogida de datos personales (PII)** y **boletines METAR gratuitos (0 €/mes)** de NOAA AviationWeather e Iowa Environmental Mesonet (IEM ASOS), tanto en formato librería npm como **servidor MCP oficial (`eu261-mcp`)**.

### Motor determinista vs. LLM sin herramientas

| Dimensión | `eu261-metar-engine` (Zero-LLM) | Prompt directo a un LLM |
|---|---|---|
| **Distancia y tramo** | Fórmula geodésica WGS-84 Vincenty sobre **1.988** aeropuertos CC0 (`TJUE C-559/16 Bossen`) | Estima kilómetros a ojo o confunde ruta aérea con gran círculo |
| **EC 261 vs. UE 2026/2202** | Corte exacto en **`2027-10-23`** (sin carácter retroactivo; respeta el plazo español de **5 años** para vuelos previos) | A menudo aplica por error los 9 meses a vuelos anteriores |
| **Auditoría meteorológica** | Consulta y decodifica partes ICAO METAR oficiales (`NOAA ≤ 40h`, `IEM ASOS > 40h` históricos) | No consulta registros históricos reales del aeropuerto |
| **Privacidad y coste** | **0 €/mes** · sin correo, sin PNR y sin registro | Coste por token y riesgo de exponer datos del pasajero |

---

## Claves para España: Vueling, Ryanair, plazo de 5 años y AESA vinculante

- **Plazo de prescripción en España (`EC 261/2004`, vuelos antes del 23/10/2027)**: **5 años** desde la fecha del vuelo conforme al **artículo 1964 del Código Civil**. El nuevo plazo uniforme de 9 meses del **Reglamento (UE) 2026/2202** solo afecta a vuelos a partir del **23 de octubre de 2027** (no es retroactivo).
- **Vueling (`VY`) y Ryanair (`FR`)**: Cuando una aerolínea rechaza una compensación de 250 €–600 € alegando mal tiempo en `LEBL`, `LEMD`, `LEPA` o `EGSS`, el **TJUE (`C-549/07` Wallentin-Hermann)** impone la carga de la prueba al transportista: los boletines METAR con visibilidad ≥ 5.000 m, viento < 25 kt y ausencia de tormenta (`TS`) o niebla densa (`FG`) desmontan rápidamente las negativas genéricas.
- **Reclamación gratuita y vinculante ante AESA**: Si la aerolínea no responde o vuelve a denegar la compensación en vuelos con origen en España (o destino en España con aerolínea UE), puedes acudir gratis a **AESA (Agencia Estatal de Seguridad Aérea)**, cuyas resoluciones en materia de derechos de pasajeros son **vinculantes** para las aerolíneas.

---

## Arquitectura e integración con `cavoko.com/es`

<p align="center">
  <img src="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/architecture.png" alt="Arquitectura de datos y determinación legal de eu261-metar-engine" width="100%" />
</p>

El mismo núcleo TypeScript alimenta tanto a **agentes de IA vía MCP (`eu261-mcp`)** como a la herramienta web minimalista sin correo en **[cavoko.com/es](https://cavoko.com/es)** (con autorrelleno local en el navegador desde texto o tarjeta `.pkpass` de Apple Wallet sin enviar PII al servidor, caché KV de METAR y guías por aerolínea).

---

## Inicio rápido en 30 segundos (TypeScript)

```bash
npm install eu261-metar-engine
```

```ts
import {
  evaluateCompensation,
  auditRouteMetar,
  generateDiyClaimLetter,
} from "eu261-metar-engine";

// Vuelo Vueling BCN -> STN con 220 min de retraso a la llegada (5 años de plazo en España)
const verdict = evaluateCompensation({
  departureCode: "BCN",
  arrivalCode: "STN",
  operatingCarrierIata: "VY",
  flightDate: "2026-07-18",
  disruptionType: "delay",
  arrivalDelayMinutes: 220,
});
// => { eligible: true, regime: "EC_261_2004", alternativeRegime: "UK_261",
//      currency: "EUR", amount: 250, distanceKm: 1185, limitationPeriodYears: 5 }

// Auditoría METAR gratuita en salida (LEBL) y llegada (EGSS)
const metarAudit = await auditRouteMetar("BCN", "STN", "2026-07-18", {
  scheduledHourUtc: 14,
});

// Carta de reclamación DIY en español con citas legales y registros METAR
const letter = generateDiyClaimLetter({
  locale: "es",
  verdict,
  flightNumber: "VY7822",
  metarAudit,
  airlineCitedWeather: true,
});

console.log(letter.subject);
console.log(letter.body);
```

---

## Servidor MCP oficial (`eu261-mcp`)

Publicado en npm (`eu261-metar-engine`) y registrado en el **Official MCP Registry** como `io.github.gsailing19/eu261-metar-engine`.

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

### Codex CLI (`~/.codex/config.toml`) y Grok Build (`~/.grok/config.toml`)

```toml
[mcp_servers.eu261]
command = "npx"
args = ["-y", "eu261-metar-engine"]
```

**Herramientas MCP disponibles**:
- `evaluate_flight_compensation` – Cálculo exacto (EC 261 / UK261 / UE 2026/2202) + auditoría METAR opcional + enlace interactivo a `cavoko.com`
- `audit_airport_weather_metar` – Descarga y decodificación de boletines METAR (NOAA `≤ 40h` / IEM ASOS `> 40h`)
- `generate_diy_claim_letter` – Genera carta de reclamación sin PII en `es`, `en`, `de` o `pl`
- `lookup_airport_or_airline` – Consulta offline de 1.988 aeropuertos y 58 aerolíneas con portal oficial y organismo ADR (incl. AESA)

---

## Matriz normativa y jurisprudencia del TJUE

| Norma / Sentencia | Regla exacta aplicada en código |
|---|---|
| **Reglamento (CE) n.º 261/2004** | Vuelos **anteriores al 23/10/2027**: 250 € (≤ 1.500 km), 400 € (intra-UE > 1.500 km o 1.500–3.500 km), 600 € (> 3.500 km); plazos nacionales de 1 a 6 años (España: 5 años) |
| **Reglamento (UE) 2026/2202** | Vuelos **desde el 23/10/2027** *(adoptado el 16/09/2026, DOUE 02/10/2026, no retroactivo)*: mantiene umbral de 3 h y cuantías 250 € / 400 € / 600 €, plazo uniforme de 9 meses y respuesta obligatoria en 30 días |
| **UK261 (SI 2019/278)** | £220 / £350 / £520 para vuelos con salida desde Reino Unido o llegada en aerolínea UK/UE (6 años en Inglaterra/Gales/Irlanda del Norte; 5 años en Escocia) |
| **TJUE `C-559/16` (Bossen)** | Distancia medida estrictamente por el método del gran círculo entre origen y destino final |
| **TJUE `C-402/07` (Sturgeon)** | Retraso a la llegada ≥ 3 horas equiparado a cancelación (reducción del 50 % en > 3.500 km entre 3 y 4 horas) |
| **TJUE `C-452/13` (Henning)** | La hora real de llegada es el momento en que se abre al menos una puerta del avión |
| **TJUE `C-549/07` (Wallentin-Hermann)** | La aerolínea debe demostrar circunstancias extraordinarias inevitables; la meteorología rutinaria no exime del pago |

---

## Herramienta web en vivo y guías en español

- Comprobador online gratuito sin correo: https://cavoko.com/es
- Guía contra rechazos por clima de Vueling (`LEBL` / `LEPA`): https://cavoko.com/es/airlines/vueling
- Guía contra rechazos por clima de Ryanair (`LEMD` / `EGSS`): https://cavoko.com/es/airlines/ryanair
- Transición EC 261/2004 vs. Reglamento (UE) 2026/2202: https://cavoko.com/es/eu-2026-2202
- Comparativa reclamación DIY vs. agencias de reclamación: https://cavoko.com/es/compare

---

## Privacidad y aviso legal

Esta librería y el servidor `eu261-mcp` no recopilan ni almacenan nombres, códigos de reserva (PNR) ni direcciones de correo electrónico. Es una herramienta automatizada de verificación informativa basada en normativa pública y archivos meteorológicos oficiales NOAA/IEM; **no constituye asesoramiento jurídico formal**.

Licencia MIT © Cavoko Contributors
