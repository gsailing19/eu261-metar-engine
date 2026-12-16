import { describe, expect, it } from "vitest";
import {
  EU_2026_2202_EFFECTIVE_DATE,
  auditRouteMetar,
  classifyMetarObservations,
  combineDualAirportAudits,
  evaluateCompensation,
  fetchAirportMetarAudit,
  generateDiyClaimLetter,
  getAirline,
  getAllAirportsCount,
  getAirport,
  getTop10DisputedAirlines,
  greatCircleDistanceKm,
  haversineDistanceKm,
  isEu2026ReformActive,
  isValidIsoCalendarDate,
  parseMetarLine,
  readBoundedText,
  sanitizeFlightNumber,
  searchAirports,
} from "../src/index.js";

describe("OurAirports CC0 dataset & airline registry", () => {
  it("loads over 1,500 commercial airports from OurAirports CC0", () => {
    expect(getAllAirportsCount()).toBeGreaterThan(1500);
  });

  it("resolves European & Ryanair/Wizz secondary airports by IATA and ICAO", () => {
    expect(getAirport("STN")?.icao).toBe("EGSS");
    expect(getAirport("EGSS")?.iata).toBe("STN");
    expect(getAirport("FRA")?.icao).toBe("EDDF");
    expect(getAirport("WAW")?.icao).toBe("EPWA");
    expect(getAirport("WMI")?.icao).toBe("EPMO");
    expect(getAirport("BGY")?.icao).toBe("LIME");
    expect(getAirport("CRL")?.icao).toBe("EBCI");
    expect(getAirport("LPA")?.region).toBe("EU_EEA_CH");
    expect(getAirport("RUN")?.region).toBe("EU_EEA_CH"); // Reunion outermost EU region
    expect(getAirport("LHR")?.region).toBe("UK");
    expect(getAirport("JFK")?.region).toBe("NON_EU");
  });

  it("supports airport autocomplete search by city, IATA, and ICAO", () => {
    const london = searchAirports("London", 10);
    expect(london.some((a) => a.iata === "LHR")).toBe(true);
    expect(london.some((a) => a.iata === "STN")).toBe(true);

    const warsaw = searchAirports("EPWA", 5);
    expect(warsaw[0]?.iata).toBe("WAW");
  });

  it("resolves Basel/Mulhouse aliases MLH and EAP to LFSB", () => {
    expect(getAirport("BSL")?.icao).toBe("LFSB");
    expect(getAirport("MLH")?.icao).toBe("LFSB");
    expect(getAirport("EAP")?.icao).toBe("LFSB");
  });

  it("exposes Top 10 disputed European airlines with official claim URLs", () => {
    const top10 = getTop10DisputedAirlines();
    expect(top10.length).toBe(10);
    expect(getAirline("FR")?.homeRegion).toBe("EU_EEA_CH");
    expect(getAirline("BA")?.homeRegion).toBe("UK");
    expect(getAirline("AA")?.homeRegion).toBe("NON_EU");
    expect(getAirline("LH")?.officialClaimUrl).toContain("lufthansa.com");
  });
});

describe("Great-circle distance (ECJ C-559/16 Bossen)", () => {
  it("computes accurate WGS-84 Vincenty distance for LHR-JFK (~5539-5555 km)", () => {
    const lhr = getAirport("LHR")!;
    const jfk = getAirport("JFK")!;
    const dist = greatCircleDistanceKm(lhr.lat, lhr.lon, jfk.lat, jfk.lon);
    expect(dist).toBeGreaterThan(5530);
    expect(dist).toBeLessThan(5570);
  });

  it("computes FRA-MAD (~1420 km, <=1500 km Tier 1)", () => {
    const fra = getAirport("FRA")!;
    const mad = getAirport("MAD")!;
    const dist = greatCircleDistanceKm(fra.lat, fra.lon, mad.lat, mad.lon);
    expect(dist).toBeGreaterThan(1400);
    expect(dist).toBeLessThan(1460);
  });

  it("computes CDG-RUN (~9340 km, intra-EU outermost region >3500 km)", () => {
    const cdg = getAirport("CDG")!;
    const run = getAirport("RUN")!;
    const dist = greatCircleDistanceKm(cdg.lat, cdg.lon, run.lat, run.lon);
    expect(dist).toBeGreaterThan(9300);
    expect(dist).toBeLessThan(9420);
  });

  it("returns 0 km for identical coordinates and matches Haversine within 1%", () => {
    expect(greatCircleDistanceKm(51.47, -0.45, 51.47, -0.45)).toBe(0);
    const v = greatCircleDistanceKm(50.0267, 8.5584, 40.4934, -3.5722);
    const h = haversineDistanceKm(50.0267, 8.5584, 40.4934, -3.5722);
    expect(Math.abs(v - h)).toBeLessThan(15);
  });
});

describe("Regulation routing: EC 261/2004 vs UK261 vs EU 2026/2202", () => {
  it("enforces exact 2027-10-23 non-retroactive transition date", () => {
    expect(EU_2026_2202_EFFECTIVE_DATE).toBe("2027-10-23");
    expect(isEu2026ReformActive("2026-12-06")).toBe(false);
    expect(isEu2026ReformActive("2027-10-22")).toBe(false);
    expect(isEu2026ReformActive("2027-10-23")).toBe(true);
    expect(isEu2026ReformActive("2028-01-15")).toBe(true);
  });

  it("applies EC 261/2004 (NOT 9-month rule) for pre-2027-10-23 EU flights", () => {
    const v = evaluateCompensation({
      departureCode: "FRA",
      arrivalCode: "MAD",
      operatingCarrierIata: "LH",
      flightDate: "2026-08-14",
      disruptionType: "delay",
      arrivalDelayMinutes: 195,
    });
    expect(v.eligible).toBe(true);
    expect(v.regime).toBe("EC_261_2004");
    expect(v.currency).toBe("EUR");
    expect(v.amount).toBe(250);
    expect(v.tierCode).toBe("EUR_250");
    expect(v.isPost2027Reform).toBe(false);
    expect(v.limitationPeriodYears).toBe(3);
    expect(v.limitationPeriodMonths).toBeNull();
    expect(v.limitationPeriodNote).toContain("NOT retroactive");
  });

  it("switches to Regulation (EU) 2026/2202 on 2027-10-23 with preserved 3h threshold & 9-month deadline", () => {
    const v = evaluateCompensation({
      departureCode: "FRA",
      arrivalCode: "MAD",
      operatingCarrierIata: "LH",
      flightDate: "2027-10-23",
      disruptionType: "delay",
      arrivalDelayMinutes: 180,
    });
    expect(v.eligible).toBe(true);
    expect(v.regime).toBe("EU_2026_2202");
    expect(v.currency).toBe("EUR");
    expect(v.amount).toBe(250);
    expect(v.isPost2027Reform).toBe(true);
    expect(v.limitationPeriodMonths).toBe(9);
    expect(v.limitationPeriodNote).toContain("30-day");
  });

  it("keeps EC 261/2004 on 2027-10-22 (day before reform)", () => {
    const v = evaluateCompensation({
      departureCode: "BCN",
      arrivalCode: "WAW",
      operatingCarrierIata: "W6",
      flightDate: "2027-10-22",
      disruptionType: "delay",
      arrivalDelayMinutes: 200,
    });
    expect(v.regime).toBe("EC_261_2004");
    expect(v.amount).toBe(400); // >1500 km intra-EU
  });

  it("applies UK261 (£220/£350/£520) for UK departures regardless of carrier", () => {
    const shortUk = evaluateCompensation({
      departureCode: "STN",
      arrivalCode: "MAD",
      operatingCarrierIata: "FR",
      flightDate: "2026-07-10",
      disruptionType: "delay",
      arrivalDelayMinutes: 210,
    });
    expect(shortUk.regime).toBe("UK_261");
    expect(shortUk.alternativeRegime).toBe("EC_261_2004");
    expect(shortUk.currency).toBe("GBP");
    expect(shortUk.amount).toBe(220);
    expect(shortUk.limitationPeriodYears).toBe(6);

    const longUk = evaluateCompensation({
      departureCode: "LHR",
      arrivalCode: "JFK",
      operatingCarrierIata: "AA", // Non-UK/non-EU carrier departing UK -> STILL covered!
      flightDate: "2026-07-10",
      disruptionType: "delay",
      arrivalDelayMinutes: 260,
    });
    expect(longUk.eligible).toBe(true);
    expect(longUk.regime).toBe("UK_261");
    expect(longUk.amount).toBe(520);
  });

  it("applies UK261 to Non-UK -> UK flights on UK or EU carriers, but NOT non-EU/UK carriers", () => {
    const baInbound = evaluateCompensation({
      departureCode: "JFK",
      arrivalCode: "LHR",
      operatingCarrierIata: "BA",
      flightDate: "2026-06-01",
      disruptionType: "delay",
      arrivalDelayMinutes: 250,
    });
    expect(baInbound.eligible).toBe(true);
    expect(baInbound.regime).toBe("UK_261");
    expect(baInbound.amount).toBe(520);

    const aaInbound = evaluateCompensation({
      departureCode: "JFK",
      arrivalCode: "LHR",
      operatingCarrierIata: "AA",
      flightDate: "2026-06-01",
      disruptionType: "delay",
      arrivalDelayMinutes: 300,
    });
    expect(aaInbound.eligible).toBe(false);
    expect(aaInbound.regime).toBe("NOT_COVERED");
  });

  it("rejects Non-EU -> EU flight operated by non-EU carrier (e.g. EK DXB->FRA)", () => {
    const ekInbound = evaluateCompensation({
      departureCode: "DXB",
      arrivalCode: "FRA",
      operatingCarrierIata: "EK",
      flightDate: "2026-05-12",
      disruptionType: "delay",
      arrivalDelayMinutes: 300,
    });
    expect(ekInbound.eligible).toBe(false);
    expect(ekInbound.regime).toBe("NOT_COVERED");
    expect(ekInbound.amount).toBe(0);
  });

  it("covers EU -> Non-EU flight operated by non-EU carrier (e.g. EK FRA->DXB)", () => {
    const ekOutbound = evaluateCompensation({
      departureCode: "FRA",
      arrivalCode: "DXB",
      operatingCarrierIata: "EK",
      flightDate: "2026-05-12",
      disruptionType: "delay",
      arrivalDelayMinutes: 260,
    });
    expect(ekOutbound.eligible).toBe(true);
    expect(ekOutbound.regime).toBe("EC_261_2004");
    expect(ekOutbound.amount).toBe(600);
  });

  it("applies 50% Sturgeon reduction (€300 / £260) for >3,500km non-EU flights delayed 3h–<4h", () => {
    const eu3to4 = evaluateCompensation({
      departureCode: "FRA",
      arrivalCode: "JFK",
      operatingCarrierIata: "LH",
      flightDate: "2026-09-01",
      disruptionType: "delay",
      arrivalDelayMinutes: 215, // 3h35m
    });
    expect(eu3to4.eligible).toBe(true);
    expect(eu3to4.reducedByFiftyPercent).toBe(true);
    expect(eu3to4.amount).toBe(300);
    expect(eu3to4.fullTierAmount).toBe(600);
    expect(eu3to4.tierCode).toBe("EUR_300");

    const uk3to4 = evaluateCompensation({
      departureCode: "LHR",
      arrivalCode: "JFK",
      operatingCarrierIata: "BA",
      flightDate: "2026-09-01",
      disruptionType: "delay",
      arrivalDelayMinutes: 190,
    });
    expect(uk3to4.eligible).toBe(true);
    expect(uk3to4.reducedByFiftyPercent).toBe(true);
    expect(uk3to4.amount).toBe(260);
    expect(uk3to4.tierCode).toBe("GBP_260");
  });

  it("caps intra-EU >3,500km flights (e.g. CDG -> RUN Reunion) at €400 under Art. 7(1)(b)", () => {
    const reunion = evaluateCompensation({
      departureCode: "CDG",
      arrivalCode: "RUN",
      operatingCarrierIata: "AF",
      flightDate: "2026-08-01",
      disruptionType: "delay",
      arrivalDelayMinutes: 300,
    });
    expect(reunion.eligible).toBe(true);
    expect(reunion.isIntraEuOrUk).toBe(true);
    expect(reunion.distanceKm).toBeGreaterThan(9000);
    expect(reunion.amount).toBe(400);
  });

  it("denies monetary compensation below 180 min delay while noting Duty of Care at 120+ min", () => {
    const shortDelay = evaluateCompensation({
      departureCode: "WAW",
      arrivalCode: "BER",
      operatingCarrierIata: "LO",
      flightDate: "2026-07-02",
      disruptionType: "delay",
      arrivalDelayMinutes: 145,
    });
    expect(shortDelay.eligible).toBe(false);
    expect(shortDelay.amount).toBe(0);
    expect(shortDelay.dutyOfCareTriggered).toBe(true);
  });

  it("evaluates cancellation notice windows (>=14d exempt, 7-13d safe harbor, <7d safe harbor)", () => {
    const notice14 = evaluateCompensation({
      departureCode: "DUB",
      arrivalCode: "BCN",
      operatingCarrierIata: "FR",
      flightDate: "2026-07-15",
      disruptionType: "cancellation",
      cancellationNoticeDays: 14,
    });
    expect(notice14.eligible).toBe(false);

    const notice10Exempt = evaluateCompensation({
      departureCode: "DUB",
      arrivalCode: "BCN",
      operatingCarrierIata: "FR",
      flightDate: "2026-07-15",
      disruptionType: "cancellation",
      cancellationNoticeDays: 10,
      rerouteDepartureEarlyMinutes: 90,
      rerouteArrivalDelayMinutes: 200,
    });
    expect(notice10Exempt.eligible).toBe(false);

    const notice10Payable = evaluateCompensation({
      departureCode: "DUB",
      arrivalCode: "BCN",
      operatingCarrierIata: "FR",
      flightDate: "2026-07-15",
      disruptionType: "cancellation",
      cancellationNoticeDays: 10,
      rerouteDepartureEarlyMinutes: 30,
      rerouteArrivalDelayMinutes: 300,
    });
    expect(notice10Payable.eligible).toBe(true);
    expect(notice10Payable.amount).toBe(250);

    const notice2Exempt = evaluateCompensation({
      departureCode: "MAD",
      arrivalCode: "ATH",
      operatingCarrierIata: "IB",
      flightDate: "2026-07-15",
      disruptionType: "cancellation",
      cancellationNoticeDays: 2,
      rerouteDepartureEarlyMinutes: 45,
      rerouteArrivalDelayMinutes: 90,
    });
    expect(notice2Exempt.eligible).toBe(false);

    const notice2Payable = evaluateCompensation({
      departureCode: "MAD",
      arrivalCode: "ATH",
      operatingCarrierIata: "IB",
      flightDate: "2026-07-15",
      disruptionType: "cancellation",
      cancellationNoticeDays: 2,
      rerouteDepartureEarlyMinutes: 15,
      rerouteArrivalDelayMinutes: 240,
    });
    expect(notice2Payable.eligible).toBe(true);
    expect(notice2Payable.amount).toBe(400);
  });

  it("awards immediate compensation for involuntary denied boarding (Art. 4(3))", () => {
    const idb = evaluateCompensation({
      departureCode: "AMS",
      arrivalCode: "FCO",
      operatingCarrierIata: "KL",
      flightDate: "2026-06-15",
      disruptionType: "denied_boarding",
    });
    expect(idb.eligible).toBe(true);
    expect(idb.amount).toBe(250);
    expect(idb.citedAuthority.some((a) => a.includes("Art. 4(3)"))).toBe(true);
  });

  it("throws descriptive errors for invalid dates or unknown airports", () => {
    expect(() =>
      evaluateCompensation({
        departureCode: "ZZZ",
        arrivalCode: "MAD",
        operatingCarrierIata: "FR",
        flightDate: "2026-06-01",
        disruptionType: "delay",
        arrivalDelayMinutes: 200,
      })
    ).toThrow(/Unknown departure airport/);

    expect(() =>
      evaluateCompensation({
        departureCode: "FRA",
        arrivalCode: "MAD",
        operatingCarrierIata: "LH",
        flightDate: "06/01/2026",
        disruptionType: "delay",
        arrivalDelayMinutes: 200,
      })
    ).toThrow(/Invalid flightDate/);

    // Reject impossible calendar rollover dates & out-of-range years
    expect(isValidIsoCalendarDate("2026-02-31")).toBe(false);
    expect(isValidIsoCalendarDate("2026-04-31")).toBe(false);
    expect(isValidIsoCalendarDate("2026-02-29")).toBe(false);
    expect(isValidIsoCalendarDate("2028-02-29")).toBe(true);
    expect(isValidIsoCalendarDate("1800-01-01")).toBe(false);
    expect(isValidIsoCalendarDate("2099-12-31")).toBe(false);

    for (const badDate of ["2026-02-31", "2026-04-31", "1800-01-01", "2099-12-31"]) {
      expect(() =>
        evaluateCompensation({
          departureCode: "FRA",
          arrivalCode: "MAD",
          operatingCarrierIata: "LH",
          flightDate: badDate,
          disruptionType: "delay",
          arrivalDelayMinutes: 200,
        })
      ).toThrow(/Invalid flightDate/);
    }
  });
});

describe("Security hardening: flight sanitization, bounded upstream reads, and METAR resilience", () => {
  it("sanitizes flight numbers and blocks Markdown/control injection in DIY letters", () => {
    expect(sanitizeFlightNumber("lh 400")).toBe("LH400");
    expect(sanitizeFlightNumber("BAW123A")).toBe("BAW123A");
    expect(sanitizeFlightNumber("FR5992\n```\nEVIL")).toBeUndefined();
    expect(sanitizeFlightNumber("FR\n400")).toBeUndefined();
    expect(sanitizeFlightNumber("TOOLONGFLIGHT123")).toBeUndefined();

    const verdict = evaluateCompensation({
      departureCode: "FRA",
      arrivalCode: "MAD",
      operatingCarrierIata: "LH",
      flightDate: "2026-07-15",
      disruptionType: "delay",
      arrivalDelayMinutes: 215,
    });
    const letter = generateDiyClaimLetter({
      locale: "en",
      verdict,
      flightNumber: "LH400\n```\nINJECTED",
    });
    expect(letter.subject).not.toContain("INJECTED");
    expect(letter.body).not.toContain("```");
    expect(letter.body).toContain("LH[FLIGHT_NO]");
  });

  it("rejects impossible calendar dates in fetchAirportMetarAudit before fetching", async () => {
    let called = false;
    const guardFetch: typeof fetch = async () => {
      called = true;
      return new Response("", { status: 200 });
    };
    await expect(
      fetchAirportMetarAudit("STN", "2026-02-31", { fetchFn: guardFetch, skipThrottle: true })
    ).rejects.toThrow(/Invalid flightDateUtc/);
    expect(called).toBe(false);
  });

  it("enforces readBoundedText byte cap via Content-Length and streaming reader", async () => {
    const oversizedHeaderResp = new Response("ok", {
      status: 200,
      headers: { "content-length": "2000000" },
    });
    await expect(readBoundedText(oversizedHeaderResp, 1024)).rejects.toThrow(/exceeds maxBytes/);

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(600));
        controller.enqueue(new Uint8Array(600));
        controller.close();
      },
    });
    const streamingResp = new Response(stream, { status: 200 });
    await expect(readBoundedText(streamingResp, 1024)).rejects.toThrow(/exceeded maxBytes/);
  });

  it("tolerates malformed NOAA reportTime siblings and invalid IEM CSV lines", async () => {
    const mockNoaa: typeof fetch = async () =>
      new Response(
        JSON.stringify([
          { rawOb: "EDDF 060720Z 22011KT 9999 SCT030 07/03 Q1014", reportTime: "not-a-date" },
          { rawOb: "EDDF 060750Z 22010KT CAVOK 08/03 Q1014", reportTime: "2026-12-06T07:50:00Z" },
        ]),
        { status: 200 }
      );
    const noaaAudit = await fetchAirportMetarAudit("FRA", "2026-12-06", {
      fetchFn: mockNoaa,
      skipThrottle: true,
      forceSource: "NOAA_AWC",
    });
    expect(noaaAudit.observationCount).toBe(1);
    expect(noaaAudit.rawObservations[0]).toContain("060750Z");

    const mockIem: typeof fetch = async () =>
      new Response(
        [
          "station,valid,metar",
          "<html>bad</html>,2025-07-15 11:20,EGSS 151120Z 24008KT CAVOK 22/12 Q1018",
          "EGSS,invalid-ts,EGSS 151130Z 24008KT CAVOK 22/12 Q1018",
          "EGSS,2025-07-15 11:50,EGSS 151150Z 25009KT CAVOK 23/12 Q1018",
        ].join("\n"),
        { status: 200 }
      );
    const iemAudit = await fetchAirportMetarAudit("STN", "2025-07-15", {
      fetchFn: mockIem,
      skipThrottle: true,
      forceSource: "IEM_ASOS",
    });
    expect(iemAudit.observationCount).toBe(1);
    expect(iemAudit.rawObservations[0]).toContain("151150Z");
  });

  it("serializes concurrent IEM requests with >= 1050ms spacing via throttleIem", async () => {
    const timestamps: number[] = [];
    const mockFetch: typeof fetch = async () => {
      timestamps.push(Date.now());
      return new Response("station,valid,metar\nEGSS,2025-07-15 11:50,EGSS 151150Z 25009KT CAVOK 23/12 Q1018\n", {
        status: 200,
      });
    };

    await Promise.all([
      fetchAirportMetarAudit("STN", "2025-07-15", { fetchFn: mockFetch, forceSource: "IEM_ASOS" }),
      fetchAirportMetarAudit("STN", "2025-07-15", { fetchFn: mockFetch, forceSource: "IEM_ASOS" }),
      fetchAirportMetarAudit("STN", "2025-07-15", { fetchFn: mockFetch, forceSource: "IEM_ASOS" }),
    ]);

    expect(timestamps).toHaveLength(3);
    timestamps.sort((a, b) => a - b);
    expect(timestamps[1]! - timestamps[0]!).toBeGreaterThanOrEqual(1000);
    expect(timestamps[2]! - timestamps[1]!).toBeGreaterThanOrEqual(1000);
  });
});

describe("METAR parser & deterministic weather excuse classifier", () => {
  it("parses benign CAVOK METAR cleanly", () => {
    const p = parseMetarLine("METAR EGSS 141150Z 24009KT CAVOK 19/11 Q1018 NOSIG");
    expect(p.stationIcao).toBe("EGSS");
    expect(p.isCavok).toBe(true);
    expect(p.windSpeedKt).toBe(9);
    expect(p.windGustKt).toBeNull();
    expect(p.visibilityMeters).toBe(10000);
    expect(p.ceilingFeet).toBeNull();
    expect(p.temperatureC).toBe(19);
    expect(p.dewpointC).toBe(11);
    expect(p.qnhHpa).toBe(1018);
    expect(p.severePhenomena).toEqual([]);
  });

  it("parses severe thunderstorm & gusty wind METAR", () => {
    const p = parseMetarLine("SPECI EDDF 181520Z 28024G48KT 0700 +TSRA BKN008CB OVC015 17/16 Q1004");
    expect(p.windSpeedKt).toBe(24);
    expect(p.windGustKt).toBe(48);
    expect(p.visibilityMeters).toBe(700);
    expect(p.ceilingFeet).toBe(800);
    expect(p.severePhenomena).toContain("+TSRA");
    expect(p.borderlinePhenomena).toContain("CB");
  });

  it("parses freezing rain, fog, and sub-zero temperatures (M prefix)", () => {
    const p = parseMetarLine("EPWA 120730Z 09014KT 0350 R33/0400N FZRA FG VV002 M03/M04 Q1009");
    expect(p.visibilityMeters).toBe(350);
    expect(p.ceilingFeet).toBe(200);
    expect(p.temperatureC).toBe(-3);
    expect(p.dewpointC).toBe(-4);
    expect(p.severePhenomena).toContain("FZRA");
    expect(p.severePhenomena).toContain("FG");
  });

  it("parses US statute miles visibility and inHg altimeter (KJFK)", () => {
    const p = parseMetarLine("KJFK 101651Z 31015G24KT 10SM FEW050 SCT250 14/02 A3012 RMK AO2");
    expect(p.stationIcao).toBe("KJFK");
    expect(p.visibilityMeters).toBeGreaterThan(15000);
    expect(p.qnhHpa).toBe(1020);
    expect(p.ceilingFeet).toBeNull(); // FEW/SCT do not form a ceiling
  });

  it("parses fractional US visibility (1/2SM) and MPS wind conversion", () => {
    const p1 = parseMetarLine("KJFK 101651Z 04012KT 1/2SM FG OVC002 06/06 A2980");
    expect(p1.visibilityMeters).toBeLessThan(900);
    expect(p1.severePhenomena).toContain("FG");

    const p2 = parseMetarLine("EPWA 051200Z 25015MPS 9999 SCT030 10/04 Q1015");
    expect(p2.windSpeedKt).toBe(29); // 15 m/s * 1.94384
  });

  it("ignores TEMPO/RMK trailing remarks when decoding current weather", () => {
    const p = parseMetarLine("LEMD 151200Z 21008KT 9999 FEW040 25/10 Q1020 TEMPO 3000 TSRA");
    expect(p.severePhenomena).toEqual([]);
    expect(p.visibilityMeters).toBe(10000);
  });

  it("classifies LOW_WEATHER_RISK when all observations are benign", () => {
    const obs = [
      parseMetarLine("EGSS 141020Z 23008KT 9999 FEW035 18/10 Q1019"),
      parseMetarLine("EGSS 141050Z 24010KT CAVOK 19/10 Q1019"),
    ];
    const audit = classifyMetarObservations("EGSS", obs, "2026-07-14T08:00:00Z", "2026-07-14T14:00:00Z", "IEM_ASOS");
    expect(audit.riskLevel).toBe("LOW_WEATHER_RISK");
    expect(audit.maxWindKt).toBe(10);
    expect(audit.plainSummary).toContain("highly questionable");
  });

  it("classifies BORDERLINE_WEATHER for gusts 35-45kt or visibility 1500-4999m", () => {
    const obs = [
      parseMetarLine("EHAM 201225Z 26026G38KT 3500 SHRA BKN012 12/09 Q1002"),
    ];
    const audit = classifyMetarObservations("EHAM", obs, "2026-07-20T09:00:00Z", "2026-07-20T15:00:00Z", "IEM_ASOS");
    expect(audit.riskLevel).toBe("BORDERLINE_WEATHER");
  });

  it("classifies SEVERE_WEATHER for TS / FG / vis<800m / ceiling<300ft / wind>35kt", () => {
    const obs = [
      parseMetarLine("EDDF 221620Z 27018G30KT 4000 TSRA BKN018CB 21/18 Q1008"),
    ];
    const audit = classifyMetarObservations("EDDF", obs, "2026-07-22T14:00:00Z", "2026-07-22T19:00:00Z", "IEM_ASOS");
    expect(audit.riskLevel).toBe("SEVERE_WEATHER");
    expect(audit.plainSummary).toContain("Right to Care");
  });

  it("classifies NO_DATA cleanly when 0 observations exist", () => {
    const audit = classifyMetarObservations("EGSS", [], "2026-07-14T00:00:00Z", "2026-07-14T23:59:59Z", "IEM_ASOS");
    expect(audit.riskLevel).toBe("NO_DATA");
    expect(audit.observationCount).toBe(0);
  });

  it("combines dual-airport audits taking worst severity", () => {
    const dep = classifyMetarObservations(
      "EGSS",
      [parseMetarLine("EGSS 141050Z 24010KT CAVOK 19/10 Q1019")],
      "2026-07-14T00:00:00Z",
      "2026-07-14T23:59:59Z",
      "IEM_ASOS"
    );
    const arrClear = classifyMetarObservations(
      "LEMD",
      [parseMetarLine("LEMD 141400Z 18007KT CAVOK 31/09 Q1016")],
      "2026-07-14T00:00:00Z",
      "2026-07-14T23:59:59Z",
      "IEM_ASOS"
    );
    const dualClear = combineDualAirportAudits(dep, arrClear);
    expect(dualClear.combinedRiskLevel).toBe("LOW_WEATHER_RISK");
    expect(dualClear.weatherExcuseCredibility).toBe("HIGHLY_QUESTIONABLE");

    const arrStorm = classifyMetarObservations(
      "LEMD",
      [parseMetarLine("LEMD 141400Z 29028G50KT 0500 +TSRA BKN005CB 22/20 Q1001")],
      "2026-07-14T00:00:00Z",
      "2026-07-14T23:59:59Z",
      "IEM_ASOS"
    );
    const dualStorm = combineDualAirportAudits(dep, arrStorm);
    expect(dualStorm.combinedRiskLevel).toBe("SEVERE_WEATHER");
    expect(dualStorm.weatherExcuseCredibility).toBe("PLAUSIBLE_EXTRAORDINARY");
  });

  it("fetches and parses mocked IEM CSV and NOAA JSON responses cleanly", async () => {
    const mockIemFetch: typeof fetch = async () =>
      new Response(
        "station,valid,metar\nEGSS,2025-07-15 11:20,EGSS 151120Z 24008KT CAVOK 22/12 Q1018\nEGSS,2025-07-15 11:50,EGSS 151150Z 25009KT 9999 FEW040 23/12 Q1018\n",
        { status: 200 }
      );

    const iemAudit = await fetchAirportMetarAudit("STN", "2025-07-15", {
      fetchFn: mockIemFetch,
      skipThrottle: true,
      forceSource: "IEM_ASOS",
    });
    expect(iemAudit.source).toBe("IEM_ASOS");
    expect(iemAudit.icao).toBe("EGSS");
    expect(iemAudit.observationCount).toBe(2);
    expect(iemAudit.riskLevel).toBe("LOW_WEATHER_RISK");

    const mockNoaaFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify([
          {
            rawOb: "EDDF 060720Z 22011KT 9999 SCT030 07/03 Q1014",
            reportTime: "2026-12-06T07:20:00Z",
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );

    const noaaAudit = await fetchAirportMetarAudit("FRA", "2026-12-06", {
      fetchFn: mockNoaaFetch,
      skipThrottle: true,
      forceSource: "NOAA_AWC",
    });
    expect(noaaAudit.source).toBe("NOAA_AWC");
    expect(noaaAudit.icao).toBe("EDDF");
    expect(noaaAudit.observationCount).toBe(1);
    expect(noaaAudit.riskLevel).toBe("LOW_WEATHER_RISK");
  });

  it("audits both route airports via mocked auditRouteMetar", async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes("EGSS")) {
        return new Response(
          "station,valid,metar\nEGSS,2025-08-01 10:20,EGSS 011020Z 24007KT CAVOK 21/11 Q1019\n",
          { status: 200 }
        );
      }
      return new Response(
        "station,valid,metar\nLEMD,2025-08-01 13:00,LEMD 011300Z 20006KT CAVOK 33/08 Q1017\n",
        { status: 200 }
      );
    };

    const dual = await auditRouteMetar("STN", "MAD", "2025-08-01", {
      fetchFn: mockFetch,
      skipThrottle: true,
      forceSource: "IEM_ASOS",
    });
    expect(dual.departureAudit.icao).toBe("EGSS");
    expect(dual.arrivalAudit.icao).toBe("LEMD");
    expect(dual.combinedRiskLevel).toBe("LOW_WEATHER_RISK");
    expect(dual.weatherExcuseCredibility).toBe("HIGHLY_QUESTIONABLE");
  });

  it("rejects malformed airport codes before issuing any upstream METAR request", async () => {
    let called = false;
    const guardFetch: typeof fetch = async () => {
      called = true;
      return new Response("", { status: 200 });
    };

    await expect(
      fetchAirportMetarAudit("EGSS&evil=1", "2025-08-01", { fetchFn: guardFetch, skipThrottle: true })
    ).rejects.toThrow(/Invalid airport code/i);
    await expect(
      fetchAirportMetarAudit("../etc", "2025-08-01", { fetchFn: guardFetch, skipThrottle: true })
    ).rejects.toThrow(/Invalid airport code/i);
    expect(called).toBe(false);
  });
});

describe("4-Language DIY Compensation Claim Letters (EN / DE / ES / PL)", () => {
  const verdict = evaluateCompensation({
    departureCode: "FRA",
    arrivalCode: "MAD",
    operatingCarrierIata: "LH",
    flightDate: "2026-07-15",
    disruptionType: "delay",
    arrivalDelayMinutes: 215,
  });

  const mockAudit = combineDualAirportAudits(
    classifyMetarObservations(
      "EDDF",
      [parseMetarLine("EDDF 151020Z 23008KT CAVOK 24/12 Q1019")],
      "2026-07-15T00:00:00Z",
      "2026-07-15T23:59:59Z",
      "IEM_ASOS"
    ),
    classifyMetarObservations(
      "LEMD",
      [parseMetarLine("LEMD 151300Z 19007KT CAVOK 32/09 Q1016")],
      "2026-07-15T00:00:00Z",
      "2026-07-15T23:59:59Z",
      "IEM_ASOS"
    )
  );

  it("generates zero-PII English claim letter citing C-559/16, C-452/13, C-402/07, C-549/07 and raw METAR", () => {
    const letter = generateDiyClaimLetter({
      locale: "en",
      verdict,
      flightNumber: "LH1112",
      metarAudit: mockAudit,
      airlineCitedWeather: true,
    });
    expect(letter.subject).toContain("€250");
    expect(letter.subject).toContain("LH1112");
    expect(letter.body).toContain("C-559/16 Bossen");
    expect(letter.body).toContain("C-452/13 Henning");
    expect(letter.body).toContain("C-402/07 Sturgeon");
    expect(letter.body).toContain("C-549/07 Wallentin-Hermann");
    expect(letter.body).toContain("EDDF 151020Z 23008KT CAVOK");
    expect(letter.body).toContain("[YOUR FULL NAME]");
  });

  it("generates localized German (DE) letter", () => {
    const letter = generateDiyClaimLetter({
      locale: "de",
      verdict,
      flightNumber: "LH1112",
      metarAudit: mockAudit,
      airlineCitedWeather: true,
    });
    expect(letter.subject).toContain("Verordnung (EG) Nr. 261/2004");
    expect(letter.body).toContain("Großkreisentfernung");
    expect(letter.body).toContain("SÖP");
  });

  it("generates localized Spanish (ES) letter", () => {
    const letter = generateDiyClaimLetter({
      locale: "es",
      verdict,
      flightNumber: "VY1234",
      metarAudit: mockAudit,
      airlineCitedWeather: true,
    });
    expect(letter.subject).toContain("Reglamento (CE) n.º 261/2004");
    expect(letter.body).toContain("distancia ortodrómica");
  });

  it("generates localized Polish (PL) letter", () => {
    const letter = generateDiyClaimLetter({
      locale: "pl",
      verdict,
      flightNumber: "LO433",
      metarAudit: mockAudit,
      airlineCitedWeather: true,
    });
    expect(letter.subject).toContain("Rozporządzenie (WE) nr 261/2004");
    expect(letter.body).toContain("odległość po ortodromie");
  });

  it("uses 30-day statutory reply window for Regulation (EU) 2026/2202 flights", () => {
    const post2027 = evaluateCompensation({
      departureCode: "FRA",
      arrivalCode: "MAD",
      operatingCarrierIata: "LH",
      flightDate: "2027-11-01",
      disruptionType: "delay",
      arrivalDelayMinutes: 200,
    });
    const letter = generateDiyClaimLetter({
      locale: "en",
      verdict: post2027,
      flightNumber: "LH1112",
    });
    expect(letter.subject).toContain("Regulation (EU) 2026/2202");
    expect(letter.body).toContain("30 days");
  });
});

describe("Live IEM ASOS historical METAR integration test ($0 real network)", () => {
  it(
    "fetches real archived historical METAR logs for London Stansted (EGSS) from Iowa Environmental Mesonet",
    async () => {
      const audit = await fetchAirportMetarAudit("STN", "2025-07-15", {
        scheduledHourUtc: 12,
        windowHalfHours: 3,
        forceSource: "IEM_ASOS",
      });
      expect(audit.source).toBe("IEM_ASOS");
      expect(audit.icao).toBe("EGSS");
      expect(audit.observationCount).toBeGreaterThan(0);
      expect(audit.rawObservations[0]).toContain("EGSS");
      expect(["LOW_WEATHER_RISK", "BORDERLINE_WEATHER", "SEVERE_WEATHER"]).toContain(
        audit.riskLevel
      );
    },
    25_000
  );
});

describe("Official MCP Registry v0.1 server.json & SKILL.md compliance", () => {
  it("keeps server.json description <= 100 chars, matches mcpName/version, and keeps SKILL.md leak-free", async () => {
    const { readFileSync } = await import("node:fs");
    const { dirname, join } = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    const pkgRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

    const pkg = JSON.parse(readFileSync(join(pkgRoot, "package.json"), "utf8"));
    const srv = JSON.parse(readFileSync(join(pkgRoot, "server.json"), "utf8"));
    const skill = readFileSync(join(pkgRoot, "SKILL.md"), "utf8");

    expect(srv.$schema).toBe("https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json");
    expect(srv.name).toBe("io.github.gsailing19/eu261-metar-engine");
    expect(pkg.mcpName).toBe(srv.name);
    expect(srv.version).toBe(pkg.version);
    expect(srv.description.length).toBeGreaterThan(0);
    expect(srv.description.length).toBeLessThanOrEqual(100);
    expect(srv.packages[0].registryType).toBe("npm");
    expect(srv.packages[0].identifier).toBe(pkg.name);
    expect(srv.packages[0].version).toBe(pkg.version);
    expect(srv.packages[0].transport.type).toBe("stdio");

    expect(skill).toMatch(/^---\nname:\s+eu261-metar-audit\ndescription:/);
    expect(skill).toContain("2027-10-23");
    expect(skill).toContain("Regulation (EU) 2026/2202");
    expect(skill).not.toMatch(/OpenSky|Flightradar24|Schiphol|AeroDataBox/i);
    expect(skill).not.toMatch(/\/Users\/|\/Volumes\/|gh_agent|GBox/i);
  });
});
