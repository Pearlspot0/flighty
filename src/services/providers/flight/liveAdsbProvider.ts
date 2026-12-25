import { AIRLINE_BY_ICAO, buildFlightSearchCandidates } from '../../../data/airlines';
import { AIRPORT_BY_ICAO } from '../../../data/airports';
import { AIRFRAME_BY_ICAO24 } from '../../../data/fleetDatabase';
import type {
  AircraftCategory,
  AircraftState,
  FlightPhase,
  FlightTrackPoint,
  ProviderConfigState,
} from '../../../types/aviation';
import { computeMach, isaTempCelsius, tasToIas } from '../../../utils/aviation';
import { haversineDistanceNm } from '../../../utils/geo';
import type { FlightDataProvider, GeoBounds } from '../types';

export interface AdsbV2RawAircraft {
  hex: string;
  flight?: string;
  r?: string;
  t?: string;
  desc?: string;
  lat?: number;
  lon?: number;
  lastPosition?: { lat?: number; lon?: number };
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
  dbFlags?: number;
  category?: string;
}

interface VrsRouteCacheEntry {
  originIcao: string;
  originIata: string;
  destinationIcao: string;
  destinationIata: string;
  originLat?: number;
  originLon?: number;
  destLat?: number;
  destLon?: number;
}

const liveTrailCache = new Map<string, FlightTrackPoint[]>();
const routeLookupCache = new Map<string, VrsRouteCacheEntry | null>();
const routeInFlight = new Set<string>();

/** Fetches real-world origin/destination route metadata for a live ADS-B callsign via VRS standing data. */
export async function enrichRouteForCallsign(
  callsign: string
): Promise<VrsRouteCacheEntry | null> {
  const cs = callsign.trim().toUpperCase();
  if (!cs || cs.length < 4) return null;
  if (routeLookupCache.has(cs)) return routeLookupCache.get(cs) ?? null;
  if (routeInFlight.has(cs)) return null;

  routeInFlight.add(cs);
  try {
    const prefix = cs.slice(0, 2);
    const res = await fetch(`/api/routes/${encodeURIComponent(prefix)}/${encodeURIComponent(cs)}.json`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      routeLookupCache.set(cs, null);
      return null;
    }
    const json = (await res.json()) as {
      fallback?: boolean;
      airport_codes?: string;
      _airports?: {
        icao?: string;
        iata?: string;
        lat?: number;
        lon?: number;
      }[];
    };
    if (json.fallback) {
      routeLookupCache.set(cs, null);
      return null;
    }

    let entry: VrsRouteCacheEntry | null = null;
    if (Array.isArray(json._airports) && json._airports.length >= 2) {
      const orig = json._airports[0];
      const dest = json._airports[json._airports.length - 1];
      entry = {
        originIcao: orig.icao || '----',
        originIata: orig.iata || orig.icao || '---',
        destinationIcao: dest.icao || '----',
        destinationIata: dest.iata || dest.icao || '---',
        originLat: orig.lat,
        originLon: orig.lon,
        destLat: dest.lat,
        destLon: dest.lon,
      };
    } else if (json.airport_codes && json.airport_codes.includes('-')) {
      const parts = json.airport_codes.split('-');
      const oIcao = parts[0] || '----';
      const dIcao = parts[parts.length - 1] || '----';
      const oAp = AIRPORT_BY_ICAO[oIcao];
      const dAp = AIRPORT_BY_ICAO[dIcao];
      entry = {
        originIcao: oIcao,
        originIata: oAp?.iata || oIcao,
        destinationIcao: dIcao,
        destinationIata: dAp?.iata || dIcao,
        originLat: oAp?.lat,
        originLon: oAp?.lon,
        destLat: dAp?.lat,
        destLon: dAp?.lon,
      };
    }

    routeLookupCache.set(cs, entry);
    return entry;
  } catch {
    routeLookupCache.set(cs, null);
    return null;
  } finally {
    routeInFlight.delete(cs);
  }
}

export function normalizeAdsbV2Aircraft(
  ac: AdsbV2RawAircraft,
  nowMs: number,
  sourceTag: 'LIVE_ADSB' | 'ADSB_LOL' = 'LIVE_ADSB'
): AircraftState | null {
  const lat = typeof ac.lat === 'number' ? ac.lat : ac.lastPosition?.lat;
  const lon = typeof ac.lon === 'number' ? ac.lon : ac.lastPosition?.lon;
  if (typeof lat !== 'number' || typeof lon !== 'number') return null;

  const icao24 = ac.hex.replace(/^~/, '').toLowerCase();
  const fleet = AIRFRAME_BY_ICAO24[icao24];
  const callsign = (ac.flight || ac.r || icao24.toUpperCase()).trim().toUpperCase();
  const prefix3 = callsign.slice(0, 3);
  const airlineMeta = AIRLINE_BY_ICAO[prefix3];

  const onGround = ac.alt_baro === 'ground';
  const altitudeFt =
    typeof ac.alt_baro === 'number' ? Math.max(0, Math.round(ac.alt_baro)) : 0;
  const geoAltitudeFt = Math.max(0, Math.round(ac.alt_geom ?? altitudeFt));
  const groundSpeedKts = Math.round(ac.gs ?? 0);
  const tas = Math.round(ac.tas ?? Math.max(groundSpeedKts, 110));
  const ias = Math.round(ac.ias ?? tasToIas(tas, altitudeFt));
  const oat = ac.oat ?? isaTempCelsius(altitudeFt);
  const mach = ac.mach ?? computeMach(tas, oat);
  const trackDeg = ac.track ?? 0;
  const headingDeg = ac.true_heading ?? ac.mag_heading ?? trackDeg;
  const verticalRateFpm = Math.round(ac.baro_rate ?? ac.geom_rate ?? 0);
  const squawk = ac.squawk ?? '1200';

  let category: AircraftCategory = fleet?.category ?? 'commercial';
  if (ac.dbFlags && (ac.dbFlags & 1) !== 0) {
    category = 'military';
  } else if (airlineMeta?.category === 'cargo' || /^(FDX|UPS|CLX|GTI|DHL|ABX|CKS|GEC)/.test(callsign)) {
    category = 'cargo';
  } else if (/^(RCH|RRR|SAM|CNV|NAVY|GAF|NATO|REACH|KING|PAT)/.test(callsign)) {
    category = 'military';
  } else if (
    !airlineMeta &&
    (ac.category === 'A1' ||
      ac.category === 'A2' ||
      /^N\d/.test(callsign) ||
      /^(EJA|LXJ|VJT|EJM|TWY|JTL|XOJ)/.test(callsign))
  ) {
    category = 'ga';
  }

  let phase: FlightPhase = 'CRUISE';
  if (squawk === '7500' || squawk === '7600' || squawk === '7700') phase = 'EMERGENCY';
  else if (onGround) phase = 'GROUND';
  else if (verticalRateFpm > 300) phase = 'CLIMB';
  else if (verticalRateFpm < -300) phase = altitudeFt < 5000 ? 'APPROACH' : 'DESCENT';

  const pt: FlightTrackPoint = {
    timestamp: nowMs,
    lat,
    lon,
    altitudeFt,
    groundSpeedKts,
    trueAirspeedKts: tas,
    verticalRateFpm,
    headingDeg,
    mach,
  };
  const trail = liveTrailCache.get(icao24) ?? [];
  const lastPt = trail[trail.length - 1];
  if (
    !lastPt ||
    nowMs - lastPt.timestamp >= 4000 ||
    Math.abs(lastPt.lat - lat) > 0.002 ||
    Math.abs(lastPt.lon - lon) > 0.002
  ) {
    trail.push(pt);
    if (trail.length > 120) trail.shift();
    liveTrailCache.set(icao24, trail);
  }

  const cachedRoute = routeLookupCache.get(callsign);
  let totalDistanceNm = 0;
  let distanceFlownNm = 0;
  let distanceRemainingNm = 0;
  let progress = 0.5;
  let estimatedArrUtc = nowMs + 3600_000;

  if (
    cachedRoute?.originLat != null &&
    cachedRoute.originLon != null &&
    cachedRoute.destLat != null &&
    cachedRoute.destLon != null
  ) {
    totalDistanceNm = Math.round(
      haversineDistanceNm(
        cachedRoute.originLat,
        cachedRoute.originLon,
        cachedRoute.destLat,
        cachedRoute.destLon
      )
    );
    distanceFlownNm = Math.round(
      haversineDistanceNm(cachedRoute.originLat, cachedRoute.originLon, lat, lon)
    );
    distanceRemainingNm = Math.round(
      haversineDistanceNm(lat, lon, cachedRoute.destLat, cachedRoute.destLon)
    );
    if (totalDistanceNm > 0) {
      progress = Math.max(0.02, Math.min(0.98, distanceFlownNm / totalDistanceNm));
    }
    if (groundSpeedKts > 60) {
      estimatedArrUtc = nowMs + (distanceRemainingNm / groundSpeedKts) * 3600_000;
    }
  }

  return {
    icao24,
    callsign,
    registration: ac.r || fleet?.registration || `HEX-${icao24.toUpperCase()}`,
    airlineIcao: airlineMeta?.icao || fleet?.operatorIcao || prefix3,
    airlineName:
      airlineMeta?.name ||
      fleet?.operator ||
      (category === 'ga' ? 'General / Private Aviation' : `${prefix3} Aviation`),
    category,
    aircraftTypeCode: ac.t || fleet?.aircraftTypeCode || 'JET',
    aircraftModel: ac.desc || fleet?.aircraftModel || (ac.t ? `ICAO Type ${ac.t}` : 'Live ADS-B Aircraft'),
    airframeAgeYears: fleet?.ageYears ?? 0,
    originIcao: cachedRoute?.originIcao || '----',
    originIata: cachedRoute?.originIata || '---',
    originLat: cachedRoute?.originLat,
    originLon: cachedRoute?.originLon,
    destinationIcao: cachedRoute?.destinationIcao || '----',
    destinationIata: cachedRoute?.destinationIata || '---',
    destinationLat: cachedRoute?.destLat,
    destinationLon: cachedRoute?.destLon,
    lat,
    lon,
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
    progress,
    distanceFlownNm,
    distanceRemainingNm,
    totalDistanceNm,
    schedule: {
      scheduledDepUtc: nowMs - 3600_000,
      estimatedDepUtc: nowMs - 3600_000,
      scheduledArrUtc: estimatedArrUtc,
      estimatedArrUtc,
    },
    lastContact: nowMs,
    source: sourceTag,
    rssiDbm: ac.rssi,
    selectedAltitudeFt: ac.nav_altitude_mcp ?? Math.round(altitudeFt / 1000) * 1000,
    nextWaypoint: cachedRoute?.destinationIata || 'LIVE',
    nextWaypointDistNm: distanceRemainingNm,
    trail: [...trail],
  };
}

/** Fetches ADS-B v2 JSON cleanly through our Vite/iOS loopback proxy (handling fallback payloads). */
async function fetchAdsbV2Endpoint(path: string): Promise<AdsbV2RawAircraft[] | null> {
  try {
    const res = await fetch(path, { signal: AbortSignal.timeout(7000) });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      fallback?: boolean;
      ac?: AdsbV2RawAircraft[];
      aircraft?: AdsbV2RawAircraft[];
    };
    if (json.fallback) return null;
    return json.ac ?? json.aircraft ?? [];
  } catch {
    return null;
  }
}

/** Multi-network live fetch for a specific geographic radius (250 NM around map center). */
async function fetchLiveAreaAircraft(
  lat: number,
  lon: number,
  radiusNm = 250
): Promise<AdsbV2RawAircraft[] | null> {
  const latStr = lat.toFixed(3);
  const lonStr = lon.toFixed(3);

  // 1. Primary: ADSB.lol free global network
  const lol = await fetchAdsbV2Endpoint(`/api/adsblol/v2/point/${latStr}/${lonStr}/${radiusNm}`);
  if (lol !== null) return lol;

  // 2. Backup: Airplanes.live free global network
  const apl = await fetchAdsbV2Endpoint(`/api/airplaneslive/v2/point/${latStr}/${lonStr}/${radiusNm}`);
  if (apl !== null) return apl;

  // 3. Second Backup: adsb.fi opendata
  const fi = await fetchAdsbV2Endpoint(`/api/adsbfi/api/v2/lat/${latStr}/lon/${lonStr}/dist/${radiusNm}`);
  if (fi !== null) return fi;

  return null;
}

/** Fetches one specific pinned aircraft by ICAO24 hex worldwide so it never drops off the map when panning. */
export async function fetchLiveAircraftByHex(icao24: string): Promise<AircraftState | null> {
  const hex = icao24.trim().toLowerCase();
  if (!/^[0-9a-f]{6}$/.test(hex)) return null;

  const endpoints = [
    `/api/adsblol/v2/hex/${hex}`,
    `/api/airplaneslive/v2/hex/${hex}`,
    `/api/adsbfi/api/v2/icao/${hex}`,
  ];

  for (const ep of endpoints) {
    const rawList = await fetchAdsbV2Endpoint(ep);
    if (rawList && rawList.length > 0) {
      const norm = normalizeAdsbV2Aircraft(rawList[0], Date.now(), 'LIVE_ADSB');
      if (norm) {
        void enrichRouteForCallsign(norm.callsign);
        return norm;
      }
    }
  }
  return null;
}

export interface GlobalFlightSearchResult {
  matches: AircraftState[];
  triedTerms: string[];
  providerReachable: boolean;
}

/**
 * Searches LIVE worldwide ADS-B networks (adsb.lol -> airplanes.live -> adsb.fi)
 * by IATA flight number (e.g. UA123, DL45, WN200), ICAO callsign (UAL123),
 * tail registration (N650GA, G-XWBA), or ICAO24 hex code.
 */
export async function searchLiveFlightWorldwide(
  rawQuery: string
): Promise<GlobalFlightSearchResult> {
  const { callsigns, registrations, hexes } = buildFlightSearchCandidates(rawQuery);
  const triedTerms = [...callsigns, ...registrations, ...hexes];
  if (triedTerms.length === 0) {
    return { matches: [], triedTerms: [], providerReachable: true };
  }

  let providerReachable = false;
  const foundMap = new Map<string, AircraftState>();
  const now = Date.now();

  const tryLookup = async (paths: string[]) => {
    for (const p of paths) {
      const list = await fetchAdsbV2Endpoint(p);
      if (list !== null) {
        providerReachable = true;
        if (list.length > 0) {
          for (const raw of list) {
            const norm = normalizeAdsbV2Aircraft(raw, now, 'LIVE_ADSB');
            if (norm) {
              foundMap.set(norm.icao24, norm);
            }
          }
          return true;
        }
        // Network was reachable and returned 0 for this exact token; don't hammer backup for same token
        return false;
      }
    }
    return false;
  };

  // 1. Exact ICAO24 hex lookups
  for (const hex of hexes) {
    await tryLookup([
      `/api/adsblol/v2/hex/${encodeURIComponent(hex)}`,
      `/api/airplaneslive/v2/hex/${encodeURIComponent(hex)}`,
      `/api/adsbfi/api/v2/icao/${encodeURIComponent(hex)}`,
    ]);
  }

  // 2. Callsign lookups (handles IATA->ICAO expansion like UA123 -> UAL123)
  if (foundMap.size === 0) {
    for (const cs of callsigns.slice(0, 3)) {
      const hit = await tryLookup([
        `/api/adsblol/v2/callsign/${encodeURIComponent(cs)}`,
        `/api/airplaneslive/v2/callsign/${encodeURIComponent(cs)}`,
        `/api/adsbfi/api/v2/callsign/${encodeURIComponent(cs)}`,
      ]);
      if (hit) break;
    }
  }

  // 3. Tail registration lookups
  if (foundMap.size === 0) {
    for (const reg of registrations.slice(0, 2)) {
      const hit = await tryLookup([
        `/api/adsblol/v2/reg/${encodeURIComponent(reg)}`,
        `/api/airplaneslive/v2/reg/${encodeURIComponent(reg)}`,
        `/api/adsbfi/api/v2/registration/${encodeURIComponent(reg)}`,
      ]);
      if (hit) break;
    }
  }

  // Enrich matched live flights with origin/destination routes right away
  const matches = Array.from(foundMap.values());
  await Promise.all(
    matches.map(async (ac) => {
      const route = await enrichRouteForCallsign(ac.callsign);
      if (route) {
        ac.originIcao = route.originIcao;
        ac.originIata = route.originIata;
        ac.originLat = route.originLat;
        ac.originLon = route.originLon;
        ac.destinationIcao = route.destinationIcao;
        ac.destinationIata = route.destinationIata;
        ac.destinationLat = route.destLat;
        ac.destinationLon = route.destLon;
        ac.nextWaypoint = route.destinationIata;
      }
    })
  );

  return { matches, triedTerms, providerReachable };
}

export const liveAdsbFlightProvider: FlightDataProvider = {
  id: 'live_adsb',
  name: 'Live Global ADS-B (ADSB.lol / Airplanes.live)',
  description:
    'Free, zero-API-key real-time worldwide ADS-B radar following your map viewport plus instant global flight-number search.',
  isConfigured: () => true,

  async fetchStates(
    _config: ProviderConfigState,
    bounds?: GeoBounds
  ): Promise<AircraftState[]> {
    const centerLat = bounds ? (bounds.lamin + bounds.lamax) / 2 : 39.5;
    const centerLon = bounds ? (bounds.lomin + bounds.lomax) / 2 : -95.0;

    const rawList = await fetchLiveAreaAircraft(centerLat, centerLon, 250);
    if (rawList === null) {
      throw new Error('Live ADS-B networks unreachable (offline or blocked)');
    }

    const now = Date.now();
    const mapped: AircraftState[] = [];
    for (const raw of rawList) {
      if (mapped.length >= 180) break;
      const norm = normalizeAdsbV2Aircraft(raw, now, 'LIVE_ADSB');
      if (norm) mapped.push(norm);
    }

    // Prioritize airborne aircraft first when area is dense
    mapped.sort((a, b) => Number(a.onGround) - Number(b.onGround) || b.altitudeFt - a.altitudeFt);
    return mapped;
  },
};
