import { AIRFRAME_BY_ICAO24 } from '../../../data/fleetDatabase';
import type {
  AircraftState,
  FlightPhase,
  FlightTrackPoint,
  ProviderConfigState,
} from '../../../types/aviation';
import { computeMach, isaTempCelsius, tasToIas } from '../../../utils/aviation';
import type { FlightDataProvider, GeoBounds } from '../types';

const fr24TrailCache = new Map<string, FlightTrackPoint[]>();

interface Fr24PositionItem {
  hex?: string;
  callsign?: string;
  reg?: string;
  lat: number;
  lon: number;
  alt?: number;
  gspeed?: number;
  track?: number;
  vspeed?: number;
  squawk?: string;
  type?: string;
  orig_icao?: string;
  orig_iata?: string;
  dest_icao?: string;
  dest_iata?: string;
  operating_as?: string;
}

export const fr24FlightProvider: FlightDataProvider = {
  id: 'fr24',
  name: 'Flightradar24 API',
  description: 'Commercial Flightradar24 live flight positions API (requires FR24_API_KEY).',
  isConfigured: (config) => Boolean(config.fr24ApiKey.trim()),

  async fetchStates(
    config: ProviderConfigState,
    bounds?: GeoBounds
  ): Promise<AircraftState[]> {
    if (!config.fr24ApiKey.trim()) {
      throw new Error('FR24_API_KEY is not configured');
    }

    const baseUrl =
      import.meta.env.VITE_FR24_API_URL ||
      'https://fr24api.flightradar24.com/api/live/flight-positions/light';
    const b = bounds ?? { lamin: 25, lamax: 58, lomin: -125, lomax: 20 };
    const url = `${baseUrl}?bounds=${b.lamax},${b.lamin},${b.lomin},${b.lomax}`;

    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${config.fr24ApiKey.trim()}`,
        Accept: 'application/json',
        'Accept-Version': 'v1',
      },
      signal: AbortSignal.timeout(9000),
    });

    if (!res.ok) {
      throw new Error(`Flightradar24 API returned HTTP ${res.status}`);
    }

    const payload = (await res.json()) as { data?: Fr24PositionItem[] };
    const items = payload.data ?? [];
    if (items.length === 0) {
      throw new Error('Flightradar24 returned 0 positions');
    }

    const now = Date.now();
    return items.slice(0, 150).map((item) => {
      const icao24 = (item.hex || Math.random().toString(16).slice(2, 8)).toLowerCase();
      const fleet = AIRFRAME_BY_ICAO24[icao24];
      const altitudeFt = Math.max(0, Math.round(item.alt ?? 0));
      const groundSpeedKts = Math.round(item.gspeed ?? 0);
      const verticalRateFpm = Math.round(item.vspeed ?? 0);
      const trackDeg = item.track ?? 0;
      const squawk = item.squawk || '1200';
      const oat = isaTempCelsius(altitudeFt);
      const tas = Math.max(groundSpeedKts, 120);
      const mach = computeMach(tas, oat);

      let phase: FlightPhase = 'CRUISE';
      if (squawk === '7500' || squawk === '7600' || squawk === '7700') phase = 'EMERGENCY';
      else if (altitudeFt < 500 && groundSpeedKts < 60) phase = 'GROUND';
      else if (verticalRateFpm > 300) phase = 'CLIMB';
      else if (verticalRateFpm < -300) phase = altitudeFt < 5000 ? 'APPROACH' : 'DESCENT';

      const pt: FlightTrackPoint = {
        timestamp: now,
        lat: item.lat,
        lon: item.lon,
        altitudeFt,
        groundSpeedKts,
        trueAirspeedKts: tas,
        verticalRateFpm,
        headingDeg: trackDeg,
        mach,
      };
      const trail = fr24TrailCache.get(icao24) ?? [];
      trail.push(pt);
      if (trail.length > 60) trail.shift();
      fr24TrailCache.set(icao24, trail);

      return {
        icao24,
        callsign: (item.callsign || icao24.toUpperCase()).trim(),
        registration: item.reg || fleet?.registration || `HEX-${icao24.toUpperCase()}`,
        airlineIcao: item.operating_as || fleet?.operatorIcao || 'UNK',
        airlineName: fleet?.operator || item.operating_as || 'FR24 Live Operator',
        category: fleet?.category ?? 'commercial',
        aircraftTypeCode: item.type || fleet?.aircraftTypeCode || 'B738',
        aircraftModel: fleet?.aircraftModel || item.type || 'Commercial Aircraft',
        airframeAgeYears: fleet?.ageYears ?? 7.5,
        originIcao: item.orig_icao || '----',
        originIata: item.orig_iata || '---',
        destinationIcao: item.dest_icao || '----',
        destinationIata: item.dest_iata || '---',
        lat: item.lat,
        lon: item.lon,
        altitudeFt,
        geoAltitudeFt: altitudeFt + 200,
        groundSpeedKts,
        trueAirspeedKts: tas,
        indicatedAirspeedKts: tasToIas(tas, altitudeFt),
        mach,
        headingDeg: trackDeg,
        trackDeg,
        verticalRateFpm,
        pitchDeg: Math.max(-6, Math.min(12, 2 + verticalRateFpm / 380)),
        rollDeg: 0,
        windDirDeg: 270,
        windSpeedKts: 40,
        oatCelsius: oat,
        squawk,
        onGround: phase === 'GROUND',
        phase,
        progress: 0.5,
        distanceFlownNm: 0,
        distanceRemainingNm: 0,
        totalDistanceNm: 0,
        schedule: {
          scheduledDepUtc: now - 3600_000,
          estimatedDepUtc: now - 3600_000,
          scheduledArrUtc: now + 3600_000,
          estimatedArrUtc: now + 3600_000,
        },
        lastContact: now,
        source: 'FR24',
        selectedAltitudeFt: Math.round(altitudeFt / 1000) * 1000,
        nextWaypoint: item.dest_icao || 'LIVE',
        nextWaypointDistNm: 0,
        trail: [...trail],
      };
    });
  },
};
