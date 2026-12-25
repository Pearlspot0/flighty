import { AIRFRAME_BY_ICAO24 } from '../../../data/fleetDatabase';
import type {
  AircraftCategory,
  AircraftState,
  FlightPhase,
  FlightTrackPoint,
  ProviderConfigState,
} from '../../../types/aviation';
import { computeMach, isaTempCelsius, tasToIas } from '../../../utils/aviation';
import type { FlightDataProvider, GeoBounds } from '../types';

const openskyTrailCache = new Map<string, FlightTrackPoint[]>();

function inferCategoryFromCallsign(callsign: string): {
  category: AircraftCategory;
  airlineIcao: string;
  airlineName: string;
} {
  const cs = callsign.trim().toUpperCase();
  if (/^(FDX|UPS|CLX|GTI|ABX|ATN|BOX|DHL|GEC)/.test(cs)) {
    return { category: 'cargo', airlineIcao: cs.slice(0, 3), airlineName: `${cs.slice(0, 3)} Cargo` };
  }
  if (/^(RCH|RRR|SAM|CNV|NAVY|GAF|BAF|FAF|IAM|MMF|NATO|REACH)/.test(cs)) {
    return { category: 'military', airlineIcao: cs.slice(0, 3), airlineName: 'Military Air Ops' };
  }
  if (/^(N\d|G-|D-E|F-G|C-F|EJA|LXJ|VJT|EJM)/.test(cs) || cs.length <= 5) {
    return { category: 'ga', airlineIcao: 'PVT', airlineName: 'General / Business Aviation' };
  }
  const code = cs.slice(0, 3) || 'UNK';
  return { category: 'commercial', airlineIcao: code, airlineName: `${code} Airlines` };
}

export const openskyFlightProvider: FlightDataProvider = {
  id: 'opensky',
  name: 'OpenSky Network',
  description:
    'Live crowd-sourced ADS-B state vectors via OpenSky Network REST API (anonymous or authenticated).',
  isConfigured: () => true, // Free tier works anonymously as well as with credentials

  async fetchStates(
    config: ProviderConfigState,
    bounds?: GeoBounds
  ): Promise<AircraftState[]> {
    const params = new URLSearchParams();
    if (bounds) {
      params.set('lamin', bounds.lamin.toFixed(2));
      params.set('lamax', bounds.lamax.toFixed(2));
      params.set('lomin', bounds.lomin.toFixed(2));
      params.set('lomax', bounds.lomax.toFixed(2));
    } else {
      // Default to North Atlantic / US / Europe corridor to stay lightweight on free tier
      params.set('lamin', '24');
      params.set('lamax', '60');
      params.set('lomin', '-126');
      params.set('lomax', '20');
    }

    const headers: HeadersInit = {};
    if (config.openskyUser && config.openskyPass) {
      headers.Authorization = `Basic ${btoa(`${config.openskyUser}:${config.openskyPass}`)}`;
    }

    const url = `/api/opensky/states/all?${params.toString()}`;
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(9000) });
    if (!res.ok) {
      throw new Error(`OpenSky API returned HTTP ${res.status}`);
    }
    const json = (await res.json()) as { time: number; states: (string | number | boolean | null)[][] | null };
    if (!json.states || json.states.length === 0) {
      throw new Error('OpenSky returned 0 active aircraft in region');
    }

    const now = Date.now();
    // Cap to 140 airborne aircraft for buttery-smooth WebGL rendering
    const parsed: AircraftState[] = [];

    for (const s of json.states) {
      if (parsed.length >= 140) break;
      const lon = s[5] as number | null;
      const lat = s[6] as number | null;
      if (lat == null || lon == null) continue;

      const icao24 = String(s[0] ?? '').toLowerCase();
      const rawCallsign = String(s[1] ?? '').trim() || icao24.toUpperCase();
      const baroAltM = (s[7] as number | null) ?? (s[13] as number | null) ?? 0;
      const onGround = Boolean(s[8]);
      const velMs = (s[9] as number | null) ?? 0;
      const trackDeg = (s[10] as number | null) ?? 0;
      const vRateMs = (s[11] as number | null) ?? 0;
      const geoAltM = (s[13] as number | null) ?? baroAltM;
      const squawk = String(s[14] ?? '1200');

      const altitudeFt = Math.max(0, Math.round(baroAltM * 3.28084));
      const geoAltitudeFt = Math.max(0, Math.round(geoAltM * 3.28084));
      const groundSpeedKts = Math.round(velMs * 1.94384);
      const verticalRateFpm = Math.round(vRateMs * 196.85);
      const oat = isaTempCelsius(altitudeFt);
      const tas = Math.max(groundSpeedKts, 120);
      const ias = tasToIas(tas, altitudeFt);
      const mach = computeMach(tas, oat);

      const fleet = AIRFRAME_BY_ICAO24[icao24];
      const inferred = inferCategoryFromCallsign(rawCallsign);

      let phase: FlightPhase = 'CRUISE';
      if (squawk === '7500' || squawk === '7600' || squawk === '7700') phase = 'EMERGENCY';
      else if (onGround) phase = 'GROUND';
      else if (verticalRateFpm > 350) phase = 'CLIMB';
      else if (verticalRateFpm < -350) phase = altitudeFt < 5000 ? 'APPROACH' : 'DESCENT';

      const pt: FlightTrackPoint = {
        timestamp: now,
        lat,
        lon,
        altitudeFt,
        groundSpeedKts,
        trueAirspeedKts: tas,
        verticalRateFpm,
        headingDeg: trackDeg,
        mach,
      };
      const trail = openskyTrailCache.get(icao24) ?? [];
      trail.push(pt);
      if (trail.length > 60) trail.shift();
      openskyTrailCache.set(icao24, trail);

      parsed.push({
        icao24,
        callsign: rawCallsign,
        registration: fleet?.registration ?? `HEX-${icao24.toUpperCase()}`,
        airlineIcao: fleet?.operatorIcao ?? inferred.airlineIcao,
        airlineName: fleet?.operator ?? inferred.airlineName,
        category: fleet?.category ?? inferred.category,
        aircraftTypeCode: fleet?.aircraftTypeCode ?? 'A320',
        aircraftModel: fleet?.aircraftModel ?? 'Live ADS-B Transponder',
        airframeAgeYears: fleet?.ageYears ?? 8.0,
        originIcao: '----',
        originIata: '---',
        destinationIcao: '----',
        destinationIata: '---',
        lat,
        lon,
        altitudeFt,
        geoAltitudeFt,
        groundSpeedKts,
        trueAirspeedKts: tas,
        indicatedAirspeedKts: ias,
        mach,
        headingDeg: trackDeg,
        trackDeg,
        verticalRateFpm,
        pitchDeg: Math.max(-6, Math.min(12, 2 + verticalRateFpm / 380)),
        rollDeg: 0,
        windDirDeg: 270,
        windSpeedKts: 35,
        oatCelsius: oat,
        squawk,
        onGround,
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
        source: 'OPENSKY',
        selectedAltitudeFt: Math.round(altitudeFt / 1000) * 1000,
        nextWaypoint: 'LIVE',
        nextWaypointDistNm: 0,
        trail: [...trail],
      });
    }

    return parsed;
  },
};
