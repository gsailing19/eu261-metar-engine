import type {
  DiyClaimLetter,
  DiyLetterInput,
  DualAirportMetarAudit,
  SupportedLocale,
} from "./types.js";
import { sanitizeFlightNumber } from "./validation.js";

function formatRegimeCitation(regime: DiyLetterInput["verdict"]["regime"], locale: SupportedLocale): string {
  if (regime === "UK_261") {
    switch (locale) {
      case "de":
        return "UK261 (Air Passenger Rights and Air Travel Organisers' Licensing (Amendment) (EU Exit) Regulations 2019)";
      case "es":
        return "UK261 (Air Passenger Rights and Air Travel Organisers' Licensing (Amendment) (EU Exit) Regulations 2019)";
      case "pl":
        return "UK261 (brytyjskie przepisy o prawach pasażerów lotniczych SI 2019/278)";
      default:
        return "UK261 (Air Passenger Rights and Air Travel Organisers' Licensing (Amendment) (EU Exit) Regulations 2019)";
    }
  }
  if (regime === "EU_2026_2202") {
    switch (locale) {
      case "de":
        return "Verordnung (EU) 2026/2202 (anwendbar ab 23.10.2027, 3-Stunden-Schwelle & 30-Tage-Antwortpflicht)";
      case "es":
        return "Reglamento (UE) 2026/2202 (aplicable desde el 23/10/2027, umbral de 3 horas y respuesta obligatoria en 30 días)";
      case "pl":
        return "Rozporządzenie (UE) 2026/2202 (obowiązuje od 23.10.2027, próg 3 godzin i obowiązek odpowiedzi w 30 dni)";
      default:
        return "Regulation (EU) 2026/2202 (applicable from 23 October 2027, preserving the 3-hour threshold and 30-day mandatory response)";
    }
  }
  switch (locale) {
    case "de":
      return "Verordnung (EG) Nr. 261/2004";
    case "es":
      return "Reglamento (CE) n.º 261/2004";
    case "pl":
      return "Rozporządzenie (WE) nr 261/2004";
    default:
      return "Regulation (EC) No 261/2004";
  }
}

function formatMetarBlock(audit: DualAirportMetarAudit | undefined, locale: SupportedLocale): string {
  if (!audit) return "";
  const depLines = audit.departureAudit.rawObservations.slice(0, 3);
  const arrLines = audit.arrivalAudit.rawObservations.slice(0, 3);
  const lines: string[] = [];

  if (locale === "de") {
    lines.push("Amtliche METAR-Wetterdaten (Quelle: NOAA AviationWeather / IEM ASOS):");
  } else if (locale === "es") {
    lines.push("Registros meteorológicos oficiales METAR (Fuente: NOAA AviationWeather / IEM ASOS):");
  } else if (locale === "pl") {
    lines.push("Oficjalne depesze meteorologiczne METAR (Źródło: NOAA AviationWeather / IEM ASOS):");
  } else {
    lines.push("Official Airport METAR Weather Logs (Source: NOAA AviationWeather / IEM ASOS):");
  }

  lines.push(
    `- ${audit.departureAudit.icao} (${audit.departureAudit.riskLevel}): ${depLines.length > 0 ? depLines.join(" | ") : "No METAR returned"}`
  );
  lines.push(
    `- ${audit.arrivalAudit.icao} (${audit.arrivalAudit.riskLevel}): ${arrLines.length > 0 ? arrLines.join(" | ") : "No METAR returned"}`
  );
  return lines.join("\n");
}

/**
 * Deterministic 4-language (EN / DE / ES / PL) DIY compensation letter generator.
 * Strictly ZERO PII stored or required: leaves explicit bracketed placeholders for passenger completion.
 */
export function generateDiyClaimLetter(input: DiyLetterInput): DiyClaimLetter {
  const { locale, verdict, metarAudit, airlineCitedWeather } = input;
  const flightRef = sanitizeFlightNumber(input.flightNumber) || `${verdict.airline.iata}[FLIGHT_NO]`;
  const symbol = verdict.currency === "GBP" ? "£" : "€";
  const amountStr = `${symbol}${verdict.amount}`;
  const routeStr = `${verdict.departure.iata} (${verdict.departure.icao}) -> ${verdict.arrival.iata} (${verdict.arrival.icao})`;
  const regText = formatRegimeCitation(verdict.regime, locale);
  const metarBlock = formatMetarBlock(metarAudit, locale);
  const replyWindow = verdict.regime === "EU_2026_2202" ? "30" : "14";

  if (locale === "de") {
    const subject = `Forderung auf Ausgleichszahlung (${amountStr}) gemäß ${regText} — Flug ${flightRef} am ${verdict.flightDate}`;
    const weatherRebuttal =
      metarAudit?.combinedRiskLevel === "LOW_WEATHER_RISK" || airlineCitedWeather
        ? `\nWiderlegung des Einwands „außergewöhnliche Wetterumstände“:\nGemäß EuGH-Rechtsprechung (C-549/07 Wallentin-Hermann) trägt das Luftfahrtunternehmen die volle Beweislast für außergewöhnliche Umstände sowie dafür, dass alle zumutbaren Maßnahmen ergriffen wurden. Die amtlichen METAR-Wetterberichte belegen unkritische Flugbedingungen an Start- und Zielflughafen.\n\n${metarBlock}\n`
        : metarBlock
          ? `\n${metarBlock}\n`
          : "";

    const body = `Sehr geehrte Damen und Herren von ${verdict.airline.name},

hiermit mache ich meinen Anspruch auf pauschale Ausgleichszahlung gemäß ${regText} geltend.

Flugdaten:
- Flugnummer: ${flightRef}
- Datum: ${verdict.flightDate}
- Strecke: ${routeStr} (Großkreisentfernung: ${verdict.distanceKm} km gemäß EuGH C-559/16 Bossen)
- Buchungscode (PNR): [IHR BUCHUNGSCODE]
- Passagiername(n): [VOR- UND NACHNAME]

Rechtliche Begründung:
Auf Basis der oben genannten Großkreisentfernung und der erheblichen Flugstörung (Ankunftszeit maßgeblich bei Öffnung mindestens einer Flugzeugtür gemäß EuGH C-452/13 Henning; Gleichstellung ab 3 Stunden Verspätung gemäß EuGH C-402/07 Sturgeon) steht mir eine Ausgleichszahlung in Höhe von ${amountStr} pro Passagier zu.
${weatherRebuttal}
Zahlungsaufforderung:
Bitte überweisen Sie den Gesamtbetrag von ${amountStr} innerhalb von ${replyWindow} Tagen auf folgendes Konto (keine Gutscheine):
- Kontoinhaber: [KONTOINHABER]
- IBAN: [IHRE IBAN]
- BIC: [IHR BIC]

Sollte innerhalb von ${replyWindow} Tagen keine Zahlung oder kein konkret belegter Nachweis (einschließlich amtlicher ATFM-/Wetterprotokolle) eingehen, behalte ich mir die Einschaltung der zuständigen Schlichtungsstelle (${verdict.airline.adrBody}) bzw. rechtliche Schritte vor.

Mit freundlichen Grüßen
[IHR NAME]
[IHRE KONTAKTDATEN]`;

    return {
      locale,
      subject,
      body,
      officialClaimUrl: verdict.airline.officialClaimUrl,
      adrBody: verdict.airline.adrBody,
    };
  }

  if (locale === "es") {
    const subject = `Reclamación de compensación (${amountStr}) al amparo del ${regText} — Vuelo ${flightRef} (${verdict.flightDate})`;
    const weatherRebuttal =
      metarAudit?.combinedRiskLevel === "LOW_WEATHER_RISK" || airlineCitedWeather
        ? `\nRefutación de la alegación de «circunstancias extraordinarias meteorológicas»:\nConforme a la jurisprudencia del TJUE (asunto C-549/07 Wallentin-Hermann), la aerolínea soporta la carga de la prueba tanto de la circunstancia extraordinaria como de haber adoptado todas las medidas razonables. Los boletines oficiales METAR acreditan condiciones meteorológicas operativas en origen y destino.\n\n${metarBlock}\n`
        : metarBlock
          ? `\n${metarBlock}\n`
          : "";

    const body = `Estimado equipo de atención al cliente de ${verdict.airline.name}:

Mediante la presente solicito formalmente la compensación económica establecida en el ${regText}.

Datos del vuelo:
- Número de vuelo: ${flightRef}
- Fecha: ${verdict.flightDate}
- Ruta: ${routeStr} (distancia ortodrómica: ${verdict.distanceKm} km según TJUE C-559/16 Bossen)
- Localizador de reserva (PNR): [SU LOCALIZADOR]
- Pasajero(s): [NOMBRE Y APELLIDOS]

Fundamento jurídico:
De acuerdo con la distancia ortodrómica y la incidencia sufrida (hora real de llegada al abrirse al menos una puerta del avión según TJUE C-452/13 Henning; derecho a compensación desde 3 horas de retraso según TJUE C-402/07 Sturgeon), corresponde una compensación de ${amountStr} por pasajero.
${weatherRebuttal}
Solicitud de abono:
Les ruego transfieran la cantidad de ${amountStr} en un plazo máximo de ${replyWindow} días a la siguiente cuenta bancaria (no acepto bonos):
- Titular: [TITULAR DE LA CUENTA]
- IBAN: [SU IBAN]
- BIC/SWIFT: [SU BIC]

En caso de no recibir respuesta fundada con pruebas verificables o el abono en ${replyWindow} días, elevaré reclamación formal ante el organismo competente (${verdict.airline.adrBody}).

Atentamente,
[SU NOMBRE]
[SUS DATOS DE CONTACTO]`;

    return {
      locale,
      subject,
      body,
      officialClaimUrl: verdict.airline.officialClaimUrl,
      adrBody: verdict.airline.adrBody,
    };
  }

  if (locale === "pl") {
    const subject = `Wezwanie do zapłaty odszkodowania (${amountStr}) na podstawie ${regText} — Lot ${flightRef} (${verdict.flightDate})`;
    const weatherRebuttal =
      metarAudit?.combinedRiskLevel === "LOW_WEATHER_RISK" || airlineCitedWeather
        ? `\nZakwestionowanie argumentu „nadzwyczajnych warunków pogodowych”:\nZgodnie z orzecznictwem TSUE (sprawa C-549/07 Wallentin-Hermann) ciężar wykazania nadzwyczajnych okoliczności oraz podjęcia wszelkich racjonalnych środków spoczywa na przewoźniku. Oficjalne depesze METAR potwierdzają stabilne warunki lotnicze na lotnisku wylotu i przylotu.\n\n${metarBlock}\n`
        : metarBlock
          ? `\n${metarBlock}\n`
          : "";

    const body = `Szanowni Państwo (${verdict.airline.name}),

niniejszym wnoszę o wypłatę zryczałtowanego odszkodowania na podstawie ${regText}.

Dane lotu:
- Numer lotu: ${flightRef}
- Data lotu: ${verdict.flightDate}
- Trasa: ${routeStr} (odległość po ortodromie: ${verdict.distanceKm} km wg TSUE C-559/16 Bossen)
- Numer rezerwacji (PNR): [NUMER REZERWACJI]
- Pasażer(owie): [IMIĘ I NAZWISKO]

Podstawa prawna:
Z uwagi na długość trasy po ortodromie oraz zakłócenie lotu (czas przylotu liczony od otwarcia co najmniej jednych drzwi samolotu wg TSUE C-452/13 Henning; prawo do odszkodowania od 3 godzin opóźnienia wg TSUE C-402/07 Sturgeon) przysługuje mi odszkodowanie w wysokości ${amountStr} na pasażera.
${weatherRebuttal}
Wezwanie do przelewu:
Proszę o przelanie kwoty ${amountStr} w terminie ${replyWindow} dni na poniższy rachunek bankowy (nie wyrażam zgody na voucher):
- Właściciel rachunku: [IMIĘ I NAZWISKO]
- Numer IBAN: [TWÓJ NUMER IBAN]
- Kod BIC/SWIFT: [TWÓJ KOD BIC]

W przypadku braku wypłaty lub braku przedstawienia konkretnych dowodów źródłowych w terminie ${replyWindow} dni sprawa zostanie skierowana do właściwego organu (${verdict.airline.adrBody}) lub na drogę prawną.

Z poważaniem,
[TWOJE IMIĘ I NAZWISKO]
[TWOJE DANE KONTAKTOWE]`;

    return {
      locale,
      subject,
      body,
      officialClaimUrl: verdict.airline.officialClaimUrl,
      adrBody: verdict.airline.adrBody,
    };
  }

  // Default: English ("en")
  const subject = `Formal Compensation Claim (${amountStr}) under ${regText} — Flight ${flightRef} on ${verdict.flightDate}`;
  const weatherRebuttal =
    metarAudit?.combinedRiskLevel === "LOW_WEATHER_RISK" || airlineCitedWeather
      ? `\nRebuttal of "Extraordinary Weather Circumstances" Defense:\nUnder settled CJEU case law (Case C-549/07 Wallentin-Hermann), the operating carrier bears the strict burden of proving both that extraordinary meteorological conditions prevented the specific flight and that all reasonable measures were taken. Official archived METAR aviation weather logs confirm routine operating conditions:\n\n${metarBlock}\n`
      : metarBlock
        ? `\n${metarBlock}\n`
        : "";

  const body = `Dear ${verdict.airline.name} Customer Relations,

I am writing to formally request statutory lump-sum compensation under ${regText} for the disruption to my flight detailed below.

Flight Details:
- Flight Number: ${flightRef}
- Flight Date: ${verdict.flightDate}
- Route: ${routeStr} (Great-circle distance: ${verdict.distanceKm} km per ECJ Case C-559/16 Bossen)
- Booking Reference (PNR): [YOUR BOOKING REFERENCE]
- Passenger Name(s): [YOUR FULL NAME]

Legal Basis:
Based on the great-circle distance and arrival disruption (with actual arrival time determined when at least one aircraft door opens per ECJ Case C-452/13 Henning, and delays of 3+ hours treated equivalently to cancellation per ECJ Case C-402/07 Sturgeon), I am entitled to compensation of ${amountStr} per passenger.
${weatherRebuttal}
Payment Request:
Please transfer ${amountStr} in monetary payment (not travel vouchers) within ${replyWindow} days to:
- Account Holder: [ACCOUNT HOLDER NAME]
- IBAN / Account Number: [YOUR IBAN OR UK SORT CODE + ACCOUNT]
- BIC / SWIFT: [YOUR BIC]

If payment or verifiable primary operational evidence is not provided within ${replyWindow} days, I intend to escalate this claim to the relevant ADR / National Enforcement Body (${verdict.airline.adrBody}) or pursue recovery through licensed enforcement counsel.

Sincerely,
[YOUR FULL NAME]
[YOUR CONTACT DETAILS]`;

  return {
    locale: "en",
    subject,
    body,
    officialClaimUrl: verdict.airline.officialClaimUrl,
    adrBody: verdict.airline.adrBody,
  };
}
