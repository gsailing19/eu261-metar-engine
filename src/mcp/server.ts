#!/usr/bin/env node
/**
 * eu261-mcp — Model Context Protocol (MCP) stdio server for EU261/UK261/EU 2026/2202
 * compensation calculations and live/historical NOAA+IEM METAR weather excuse audits.
 *
 * Strictly zero PII, zero LLM calls, 100% deterministic TypeScript rules.
 */

import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  auditRouteMetar,
  evaluateCompensation,
  fetchAirportMetarAudit,
  generateDiyClaimLetter,
  getAirline,
  getAirport,
  isValidIsoCalendarDate,
  sanitizeFlightNumber,
  searchAirports,
} from "../index.js";

const SITE_BASE = process.env.CAVOKO_SITE_URL || "https://cavoko.com";

export function createEu261McpServer(): McpServer {
  const server = new McpServer({
    name: "eu261-mcp",
    version: "0.1.3",
  });

  server.tool(
    "evaluate_flight_compensation",
    "Deterministically calculate EC 261/2004, UK261, or Regulation (EU) 2026/2202 flight delay/cancellation compensation using OurAirports great-circle distance (ECJ C-559/16 Bossen) and optionally audit real NOAA/IEM METAR airport weather logs.",
    {
      departureCode: z
        .string()
        .min(3)
        .max(4)
        .describe("Departure airport IATA (e.g. STN, FRA) or ICAO (e.g. EGSS, EDDF)"),
      arrivalCode: z
        .string()
        .min(3)
        .max(4)
        .describe("Arrival airport IATA (e.g. MAD, WAW) or ICAO (e.g. LEMD, EPWA)"),
      operatingCarrierIata: z
        .string()
        .min(2)
        .max(3)
        .describe("Operating airline IATA or ICAO code (e.g. FR, LH, BA, W6, U2)"),
      flightDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .refine(isValidIsoCalendarDate, "Invalid calendar date (expected real YYYY-MM-DD)")
        .describe("Flight date in UTC (YYYY-MM-DD)"),
      disruptionType: z
        .enum(["delay", "cancellation", "denied_boarding"])
        .default("delay"),
      arrivalDelayMinutes: z.number().int().min(0).optional(),
      cancellationNoticeDays: z.number().int().min(0).optional(),
      rerouteDepartureEarlyMinutes: z.number().int().min(0).optional(),
      rerouteArrivalDelayMinutes: z.number().int().min(0).optional(),
      includeMetar: z
        .boolean()
        .default(false)
        .describe("If true, fetches live/historical NOAA/IEM METAR weather logs for both airports"),
    },
    async (args) => {
      try {
        const verdict = evaluateCompensation({
          departureCode: args.departureCode,
          arrivalCode: args.arrivalCode,
          operatingCarrierIata: args.operatingCarrierIata,
          flightDate: args.flightDate,
          disruptionType: args.disruptionType,
          arrivalDelayMinutes: args.arrivalDelayMinutes,
          cancellationNoticeDays: args.cancellationNoticeDays,
          rerouteDepartureEarlyMinutes: args.rerouteDepartureEarlyMinutes,
          rerouteArrivalDelayMinutes: args.rerouteArrivalDelayMinutes,
        });

        let metarAudit = undefined;
        if (args.includeMetar) {
          metarAudit = await auditRouteMetar(
            verdict.departure.icao,
            verdict.arrival.icao,
            verdict.flightDate
          );
        }

        const payload = {
          verdict,
          metarAudit,
          interactiveReportUrl: `${SITE_BASE}/?dep=${verdict.departure.iata}&arr=${verdict.arrival.iata}&airline=${verdict.airline.iata}&date=${verdict.flightDate}&delay=${args.arrivalDelayMinutes ?? 180}`,
          disclaimer:
            "Automated informational verification based on public regulations and METAR records; not formal legal advice.",
        };

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(payload, null, 2),
            },
          ],
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return {
          isError: true,
          content: [{ type: "text", text: `Evaluation error: ${msg}` }],
        };
      }
    }
  );

  server.tool(
    "audit_airport_weather_metar",
    "Fetch and decode official archived/live METAR aviation weather logs (NOAA AviationWeather.gov or Iowa Environmental Mesonet ASOS) for any commercial airport on a given UTC date to fact-check airline 'bad weather / extraordinary circumstances' rejections.",
    {
      airportCode: z
        .string()
        .min(3)
        .max(4)
        .describe("Airport IATA (e.g. STN, LHR, FRA) or ICAO (e.g. EGSS, EGLL, EDDF)"),
      flightDateUtc: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .refine(isValidIsoCalendarDate, "Invalid calendar date (expected real YYYY-MM-DD)")
        .describe("UTC date (YYYY-MM-DD)"),
      scheduledHourUtc: z
        .number()
        .int()
        .min(0)
        .max(23)
        .optional()
        .describe("Optional UTC hour (0-23) to narrow the ±3h audit window"),
    },
    async (args) => {
      try {
        const audit = await fetchAirportMetarAudit(
          args.airportCode,
          args.flightDateUtc,
          { scheduledHourUtc: args.scheduledHourUtc }
        );
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  ...audit,
                  parsedObservations: undefined, // keep MCP response compact; rawObservations already included
                  sampleRawObservations: audit.rawObservations.slice(0, 12),
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return {
          isError: true,
          content: [{ type: "text", text: `METAR audit error: ${msg}` }],
        };
      }
    }
  );

  server.tool(
    "generate_diy_claim_letter",
    "Generate a zero-PII localized DIY airline compensation claim letter (EN/DE/ES/PL) citing exact EU261/UK261/EU 2026/2202 regulations and CJEU case law.",
    {
      locale: z.enum(["en", "de", "es", "pl"]).default("en"),
      departureCode: z.string().min(3).max(4),
      arrivalCode: z.string().min(3).max(4),
      operatingCarrierIata: z.string().min(2).max(3),
      flightDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .refine(isValidIsoCalendarDate, "Invalid calendar date (expected real YYYY-MM-DD)"),
      flightNumber: z.string().max(12).optional(),
      disruptionType: z
        .enum(["delay", "cancellation", "denied_boarding"])
        .default("delay"),
      arrivalDelayMinutes: z.number().int().min(0).default(210),
      airlineCitedWeather: z.boolean().default(false),
    },
    async (args) => {
      try {
        const verdict = evaluateCompensation({
          departureCode: args.departureCode,
          arrivalCode: args.arrivalCode,
          operatingCarrierIata: args.operatingCarrierIata,
          flightDate: args.flightDate,
          disruptionType: args.disruptionType,
          arrivalDelayMinutes: args.arrivalDelayMinutes,
        });
        const letter = generateDiyClaimLetter({
          locale: args.locale,
          verdict,
          flightNumber: sanitizeFlightNumber(args.flightNumber),
          airlineCitedWeather: args.airlineCitedWeather,
        });
        return {
          content: [{ type: "text", text: JSON.stringify(letter, null, 2) }],
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return {
          isError: true,
          content: [{ type: "text", text: `Letter generation error: ${msg}` }],
        };
      }
    }
  );

  server.tool(
    "lookup_airport_or_airline",
    "Search local CC0 OurAirports commercial airport records (IATA/ICAO/region/coordinates) and European airline claim portals.",
    {
      query: z.string().min(2).max(60).describe("Airport IATA/ICAO/city name or airline IATA code"),
    },
    async (args) => {
      const exactAirport = getAirport(args.query);
      const matchingAirports = searchAirports(args.query, 8);
      const exactAirline = getAirline(args.query);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                exactAirport: exactAirport ?? null,
                exactAirline: exactAirline ?? null,
                matchingAirports,
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  return server;
}

async function main(): Promise<void> {
  const server = createEu261McpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

function isExecutedDirectly(): boolean {
  if (typeof process === "undefined" || !process.argv[1]) return false;
  try {
    const entryPath = realpathSync(process.argv[1]);
    const modulePath = realpathSync(fileURLToPath(import.meta.url));
    return entryPath === modulePath;
  } catch {
    return (
      process.argv[1].endsWith("server.js") ||
      process.argv[1].endsWith("server.ts") ||
      process.argv[1].endsWith("eu261-mcp")
    );
  }
}

// Run when invoked directly as CLI binary (including npx / node_modules/.bin/eu261-mcp symlinks)
if (isExecutedDirectly()) {
  main().catch((err) => {
    console.error("[eu261-mcp] Fatal startup error:", err);
    process.exit(1);
  });
}
