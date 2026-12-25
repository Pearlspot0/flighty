import { AIRPORT_BY_ICAO } from '../../../data/airports';
import { FALLBACK_METARS, FALLBACK_SIGMETS } from '../../../data/weatherFallback';
import type {
  DecodedMetar,
  SigmetAdvisory,
  SigmetHazard,
} from '../../../types/aviation';
import type { WeatherBundle, WeatherDataProvider } from '../types';
import { decodeRawMetar } from './metarDecoder';

interface NoaaMetarItem {
  icaoId: string;
  rawOb?: string;
  rawTaf?: string;
  lat?: number;
  lon?: number;
  name?: string;
}

interface NoaaSigmetItem {
  airSigmetId?: number;
  airSigmetType?: string;
  hazard?: string;
  severity?: number;
  rawAirSigmet?: string;
  validTimeFrom?: number;
  validTimeTo?: number;
  altitudeLow1?: number;
  altitudeHi1?: number;
  coords?: { lat: number; lon: number }[];
}

function mapHazard(raw?: string): SigmetHazard {
  const h = (raw || '').toUpperCase();
  if (h.includes('CONV') || h.includes('TS')) return 'CONVECTIVE';
  if (h.includes('TURB')) return 'TURB';
  if (h.includes('ICE') || h.includes('ICING')) return 'ICE';
  if (h.includes('ASH')) return 'ASH';
  return 'IFR_MTN';
}

export const aviationWeatherProvider: WeatherDataProvider = {
  name: 'NOAA AviationWeather.gov + RainViewer',

  async fetchWeatherBundle(stationIcaos: string[]): Promise<WeatherBundle> {
    const ids = stationIcaos.join(',');
    let metars: DecodedMetar[] = [];
    let sigmets: SigmetAdvisory[] = [];
    let radarTileUrl: string | null = null;
    let radarTimestamp: number | null = null;
    let liveSources = 0;

    // 1. Fetch METAR + TAF from NOAA AviationWeather.gov via local Vite proxy (/api/awc)
    try {
      const res = await fetch(
        `/api/awc/metar?ids=${encodeURIComponent(ids)}&format=json&taf=true`,
        { signal: AbortSignal.timeout(7000) }
      );
      if (res.ok) {
        const data = (await res.json()) as NoaaMetarItem[] | { fallback?: boolean };
        if (Array.isArray(data) && data.length > 0) {
          metars = data
            .filter((item) => Boolean(item.rawOb))
            .map((item) => {
              const ap = AIRPORT_BY_ICAO[item.icaoId];
              return decodeRawMetar(
                item.rawOb as string,
                {
                  icao: item.icaoId,
                  iata: ap?.iata,
                  stationName: ap?.name || item.name || item.icaoId,
                  lat: ap?.lat ?? item.lat ?? 0,
                  lon: ap?.lon ?? item.lon ?? 0,
                  rawTaf: item.rawTaf,
                },
                'NOAA_AWC'
              );
            });
          if (metars.length > 0) liveSources += 1;
        }
      }
    } catch {
      // Gracefully fall back below
    }

    // 2. Fetch active US/International SIGMETs & AIRMETs from NOAA AviationWeather.gov
    try {
      const res = await fetch(`/api/awc/airsigmet?format=json`, {
        signal: AbortSignal.timeout(7000),
      });
      if (res.ok) {
        const data = (await res.json()) as NoaaSigmetItem[] | { fallback?: boolean };
        if (Array.isArray(data) && data.length > 0) {
          const parsedSigmets: SigmetAdvisory[] = [];
          for (let i = 0; i < Math.min(18, data.length); i++) {
            const s = data[i];
            if (!s.coords || s.coords.length < 3) continue;
            const ring: [number, number][] = s.coords.map((c) => [c.lon, c.lat]);
            const first = ring[0];
            const last = ring[ring.length - 1];
            if (first[0] !== last[0] || first[1] !== last[1]) {
              ring.push([first[0], first[1]]);
            }
            const hazard = mapHazard(s.hazard);
            const floor = s.altitudeLow1 ?? 0;
            const ceiling = s.altitudeHi1 ?? 38000;
            parsedSigmets.push({
              id: `AWC-${s.airSigmetId ?? i}`,
              type: (s.airSigmetType || '').toUpperCase().includes('AIR')
                ? 'AIRMET'
                : 'SIGMET',
              hazard,
              severity: hazard === 'CONVECTIVE' || (s.severity ?? 0) >= 4 ? 'SEVERE' : 'MODERATE',
              fir: 'NOAA AWC Advisory',
              validFrom: s.validTimeFrom
                ? new Date(s.validTimeFrom * 1000).toISOString().slice(11, 16) + 'Z'
                : 'LIVE',
              validTo: s.validTimeTo
                ? new Date(s.validTimeTo * 1000).toISOString().slice(11, 16) + 'Z'
                : 'LIVE',
              altitudeFloorFt: floor,
              altitudeCeilingFt: ceiling,
              rawText: s.rawAirSigmet || `${hazard} advisory`,
              summary: `${s.airSigmetType ?? 'SIGMET'} ${hazard} FL${Math.round(floor / 100)}–FL${Math.round(ceiling / 100)}`,
              coordinates: ring,
              source: 'NOAA_AWC',
            });
          }
          if (parsedSigmets.length > 0) {
            sigmets = parsedSigmets;
            liveSources += 1;
          }
        }
      }
    } catch {
      // Gracefully fall back below
    }

    // 3. Fetch live RainViewer precipitation radar tile path
    try {
      const rvRes = await fetch('/api/rainviewer/public/weather-maps.json', {
        signal: AbortSignal.timeout(5000),
      });
      if (rvRes.ok) {
        const rvData = (await rvRes.json()) as {
          fallback?: boolean;
          host?: string;
          radar?: { past?: { time: number; path: string }[] };
        };
        const past = rvData.radar?.past;
        if (!rvData.fallback && rvData.host && past && past.length > 0) {
          const latest = past[past.length - 1];
          radarTileUrl = `${rvData.host}${latest.path}/256/{z}/{x}/{y}/6/1_1.png`;
          radarTimestamp = latest.time * 1000;
        }
      }
    } catch {
      // Fallback GeoJSON precipitation cells will render seamlessly
    }

    if (metars.length === 0) {
      metars = FALLBACK_METARS;
    } else {
      const existing = new Set(metars.map((m) => m.icao));
      for (const fb of FALLBACK_METARS) {
        if (!existing.has(fb.icao)) {
          metars.push(fb);
        }
      }
    }

    if (sigmets.length === 0) {
      sigmets = FALLBACK_SIGMETS;
    } else {
      sigmets = [...sigmets, ...FALLBACK_SIGMETS.filter((s) => !s.id.startsWith('SIG-USA'))];
    }

    return {
      metars,
      sigmets,
      radarTileUrl,
      radarTimestamp,
      sourceLabel: liveSources > 0 ? 'NOAA AviationWeather.gov (Live)' : 'Simulated Aviation Weather',
      fetchedAt: Date.now(),
    };
  },
};
