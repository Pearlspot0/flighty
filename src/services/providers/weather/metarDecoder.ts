import type { DecodedMetar, FlightCategoryWx } from '../../../types/aviation';

const WX_CODE_DESCRIPTIONS: Record<string, string> = {
  '-RA': 'Light Rain',
  RA: 'Rain',
  '+RA': 'Heavy Rain',
  '-SN': 'Light Snow',
  SN: 'Snow',
  '+SN': 'Heavy Snow',
  TSRA: 'Thunderstorm & Rain',
  '+TSRA': 'Heavy Thunderstorm',
  '-SHRA': 'Light Rain Showers',
  SHRA: 'Rain Showers',
  BR: 'Mist',
  FG: 'Fog',
  HZ: 'Haze',
  DZ: 'Drizzle',
  '-DZ': 'Light Drizzle',
  FZRA: 'Freezing Rain',
  VCTS: 'Vicinity Thunderstorm',
};

export function computeFlightCategory(
  visibilitySm: number,
  ceilingFt: number | null
): FlightCategoryWx {
  const ceil = ceilingFt ?? 99999;
  if (ceil < 500 || visibilitySm < 1) return 'LIFR';
  if (ceil < 1000 || visibilitySm < 3) return 'IFR';
  if (ceil <= 3000 || visibilitySm <= 5) return 'MVFR';
  return 'VFR';
}

export function decodeRawMetar(
  rawMetar: string,
  meta: { icao: string; iata?: string; stationName: string; lat: number; lon: number; rawTaf?: string },
  source: 'NOAA_AWC' | 'FALLBACK' = 'NOAA_AWC'
): DecodedMetar {
  const tokens = rawMetar.trim().split(/\s+/);

  const timeMatch = rawMetar.match(/\b(\d{6}Z)\b/);
  const windMatch = rawMetar.match(/\b(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?KT\b/);

  // Visibility (US SM or ICAO meters)
  let visibilitySm = 10;
  const smMatch = rawMetar.match(/\b(?:P)?(\d+)(?:\s+(\d+)\/(\d+))?SM\b/);
  const fracSmMatch = rawMetar.match(/\b(\d+)\/(\d+)SM\b/);
  const meterMatch = rawMetar.match(/\s(\d{4})\s/);
  if (smMatch) {
    visibilitySm = parseInt(smMatch[1], 10);
    if (smMatch[2] && smMatch[3]) {
      visibilitySm += parseInt(smMatch[2], 10) / parseInt(smMatch[3], 10);
    }
  } else if (fracSmMatch) {
    visibilitySm = parseInt(fracSmMatch[1], 10) / parseInt(fracSmMatch[2], 10);
  } else if (meterMatch && !rawMetar.includes('SM')) {
    const meters = parseInt(meterMatch[1], 10);
    visibilitySm = meters >= 9999 ? 10 : Math.round((meters / 1609.34) * 10) / 10;
  }

  // Sky layers & ceiling (lowest BKN, OVC, or VV)
  const skyConditions: string[] = [];
  let ceilingFt: number | null = null;
  for (const tok of tokens) {
    const skyMatch = tok.match(/^(FEW|SCT|BKN|OVC|VV)(\d{3})(CB|TCU)?$/);
    if (skyMatch) {
      skyConditions.push(tok);
      const altFt = parseInt(skyMatch[2], 10) * 100;
      if (skyMatch[1] === 'BKN' || skyMatch[1] === 'OVC' || skyMatch[1] === 'VV') {
        if (ceilingFt === null || altFt < ceilingFt) {
          ceilingFt = altFt;
        }
      }
    } else if (tok === 'SKC' || tok === 'CLR' || tok === 'CAVOK') {
      skyConditions.push(tok);
    }
  }

  // Weather phenomena
  const weatherPhenomena: string[] = [];
  for (const tok of tokens) {
    if (WX_CODE_DESCRIPTIONS[tok]) {
      weatherPhenomena.push(`${WX_CODE_DESCRIPTIONS[tok]} (${tok})`);
    }
  }

  // Temperature / Dewpoint
  let tempC = 15;
  let dewpointC = 10;
  const tempMatch = rawMetar.match(/\b(M?\d{2})\/(M?\d{2})\b/);
  if (tempMatch) {
    tempC = tempMatch[1].startsWith('M')
      ? -parseInt(tempMatch[1].slice(1), 10)
      : parseInt(tempMatch[1], 10);
    dewpointC = tempMatch[2].startsWith('M')
      ? -parseInt(tempMatch[2].slice(1), 10)
      : parseInt(tempMatch[2], 10);
  }

  // Altimeter (A2992 or Q1013)
  let altimeterInHg = 29.92;
  let altimeterHpa = 1013;
  const aMatch = rawMetar.match(/\bA(\d{4})\b/);
  const qMatch = rawMetar.match(/\bQ(\d{4})\b/);
  if (aMatch) {
    altimeterInHg = parseInt(aMatch[1], 10) / 100;
    altimeterHpa = Math.round(altimeterInHg * 33.8639);
  } else if (qMatch) {
    altimeterHpa = parseInt(qMatch[1], 10);
    altimeterInHg = Math.round((altimeterHpa / 33.8639) * 100) / 100;
  }

  const windDirDeg: number | 'VRB' = windMatch
    ? windMatch[1] === 'VRB'
      ? 'VRB'
      : parseInt(windMatch[1], 10)
    : 0;
  const windSpeedKts = windMatch ? parseInt(windMatch[2], 10) : 0;
  const windGustKts = windMatch?.[3] ? parseInt(windMatch[3], 10) : undefined;

  return {
    icao: meta.icao,
    iata: meta.iata,
    stationName: meta.stationName,
    lat: meta.lat,
    lon: meta.lon,
    observedAt: timeMatch ? timeMatch[1] : 'LIVE',
    rawMetar,
    rawTaf: meta.rawTaf,
    flightCategory: computeFlightCategory(visibilitySm, ceilingFt),
    windDirDeg,
    windSpeedKts,
    windGustKts,
    visibilitySm,
    ceilingFt,
    skyConditions,
    weatherPhenomena,
    tempC,
    dewpointC,
    altimeterInHg,
    altimeterHpa,
    source,
  };
}
