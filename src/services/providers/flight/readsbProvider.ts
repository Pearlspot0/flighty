import { AIRFRAME_BY_ICAO24 } from '../../../data/fleetDatabase';
import type {
  AircraftCategory,
  AircraftState,
  FlightPhase,
  FlightTrackPoint,
  ProviderConfigState,
} from '../../../types/aviation';
import { computeMach, isaTempCelsius, tasToIas } from '../../../utils/aviation';
import type { FlightDataProvider } from '../types';

const readsbTrailCache = new Map<string, FlightTrackPoint[]>();

interface ReadsbAircraftRaw {
  hex: string;
  flight?: string;
  r?: string; // registration (adsb.lol / tar1090 enriched)
  t?: string; // aircraft type code
  desc?: string; // aircraft model description
  lat?: number;
  lon?: number;
  alt_baro?: number | 'ground';
  alt_geom?: number;
  gs?: number;
  tas?: number;
  ias?: number;
  mach?: number;
  track?: number;
  true_heading?: number;
  mag_heading?: number;
  baro_rate?: number;
  geom_rate?: number;
  roll?: number;
  wd?: number;
  ws?: number;
  oat?: number;
  squawk?: string;
  nav_altitude_mcp?: number;
  rssi?: number;
  dbFlags?: number; // bit 0 = military in readsb/adsb.lol
}

export const readsbFlightProvider: FlightDataProvider = {
  id: 'readsb',
  name: 'Local readsb / dump1090 / ADSB.lol',
  description:
    'Connect directly to a local RTL-SDR / readsb / dump1090 aircraft.json endpoint or ADSB.lol v2 feed.',
  isConfigured: (config) => Boolean(config.localReadsbUrl.trim()),

  async fetchStates(config: ProviderConfigState): Promise<AircraftState[]> {
    const rawUrl = config.localReadsbUrl.trim();
    if (!rawUrl) {
      throw new Error('LOCAL_READSB_URL is not configured');
    }

    // Use Vite/iOS local proxy when URL matches env LOCAL_READSB_URL, or fall back to /api/proxy?target=... to bypass WKWebView CORS
    const envReadsb = import.meta.env.LOCAL_READSB_URL || import.meta.env.VITE_LOCAL_READSB_URL;
    const primaryUrl = envReadsb && rawUrl === envReadsb ? '/api/readsb' : rawUrl;

    let res: Response;
    try {
      res = await fetch(primaryUrl, { signal: AbortSignal.timeout(5000) });
    } catch {
      res = await fetch(`/api/proxy?target=${encodeURIComponent(rawUrl)}`, {
        signal: AbortSignal.timeout(6000),
      });
    }
    if (!res.ok) {
      throw new Error(`readsb/dump1090 endpoint returned HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      aircraft?: ReadsbAircraftRaw[];
      ac?: ReadsbAircraftRaw[];
    };

    const list = json.aircraft ?? json.ac ?? [];
    const withPos = list.filter((a) => typeof a.lat === 'number' && typeof a.lon === 'number');
    if (withPos.length === 0) {
      throw new Error('Feeder reachable but currently reporting 0 aircraft with ADS-B position');
    }

    const now = Date.now();
    const isAdsbLol = rawUrl.includes('adsb.lol');

    return withPos.slice(0, 180).map((ac) => {
      const icao24 = ac.hex.replace(/^~/, '').toLowerCase();
      const fleet = AIRFRAME_BY_ICAO24[icao24];
      const onGround = ac.alt_baro === 'ground';
      const altitudeFt =
        typeof ac.alt_baro === 'number' ? Math.max(0, Math.round(ac.alt_baro)) : 0;
      const geoAltitudeFt = Math.max(0, Math.round(ac.alt_geom ?? altitudeFt));
      const groundSpeedKts = Math.round(ac.gs ?? 0);
      const tas = Math.round(ac.tas ?? Math.max(groundSpeedKts, 120));
      const ias = Math.round(ac.ias ?? tasToIas(tas, altitudeFt));
      const oat = ac.oat ?? isaTempCelsius(altitudeFt);
      const mach = ac.mach ?? computeMach(tas, oat);
      const trackDeg = ac.track ?? 0;
      const headingDeg = ac.true_heading ?? ac.mag_heading ?? trackDeg;
      const verticalRateFpm = Math.round(ac.baro_rate ?? ac.geom_rate ?? 0);
      const squawk = ac.squawk ?? '1200';
      const callsign = (ac.flight ?? ac.r ?? icao24.toUpperCase()).trim();

      let category: AircraftCategory = fleet?.category ?? 'commercial';
      if (ac.dbFlags && (ac.dbFlags & 1) !== 0) {
        category = 'military';
      } else if (/^(FDX|UPS|CLX|GTI|DHL)/.test(callsign)) {
        category = 'cargo';
      } else if (/^(N\d|EJA|VJT|LXJ)/.test(callsign) && !fleet) {
        category = 'ga';
      }

      let phase: FlightPhase = 'CRUISE';
      if (squawk === '7500' || squawk === '7600' || squawk === '7700') phase = 'EMERGENCY';
      else if (onGround) phase = 'GROUND';
      else if (verticalRateFpm > 300) phase = 'CLIMB';
      else if (verticalRateFpm < -300) phase = altitudeFt < 5000 ? 'APPROACH' : 'DESCENT';

      const pt: FlightTrackPoint = {
        timestamp: now,
        lat: ac.lat as number,
        lon: ac.lon as number,
        altitudeFt,
        groundSpeedKts,
        trueAirspeedKts: tas,
        verticalRateFpm,
        headingDeg,
        mach,
      };
      const trail = readsbTrailCache.get(icao24) ?? [];
      trail.push(pt);
      if (trail.length > 90) trail.shift();
      readsbTrailCache.set(icao24, trail);

      return {
        icao24,
        callsign,
        registration: ac.r ?? fleet?.registration ?? `HEX-${icao24.toUpperCase()}`,
        airlineIcao: fleet?.operatorIcao ?? callsign.slice(0, 3),
        airlineName: fleet?.operator ?? (isAdsbLol ? 'ADSB.lol Feeder' : 'Local RF ADS-B'),
        category,
        aircraftTypeCode: ac.t ?? fleet?.aircraftTypeCode ?? 'UNK',
        aircraftModel: ac.desc ?? fleet?.aircraftModel ?? 'Mode-S / ADS-B Target',
        airframeAgeYears: fleet?.ageYears ?? 8.5,
        originIcao: '----',
        originIata: '---',
        destinationIcao: '----',
        destinationIata: '---',
        lat: ac.lat as number,
        lon: ac.lon as number,
        altitudeFt,
        geoAltitudeFt,
        groundSpeedKts,
        trueAirspeedKts: tas,
        indicatedAirspeedKts: ias,
        mach,
        headingDeg,
        trackDeg,
        verticalRateFpm,
        pitchDeg: Math.max(-6, Math.min(12, 2 + verticalRateFpm / 380)),
        rollDeg: ac.roll ?? 0,
        windDirDeg: ac.wd ?? 270,
        windSpeedKts: ac.ws ?? 25,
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
        source: isAdsbLol ? 'ADSB_LOL' : 'READSB',
        rssiDbm: ac.rssi,
        selectedAltitudeFt: ac.nav_altitude_mcp ?? Math.round(altitudeFt / 1000) * 1000,
        nextWaypoint: 'RF-LOCAL',
        nextWaypointDistNm: 0,
        trail: [...trail],
      };
    });
  },
};
