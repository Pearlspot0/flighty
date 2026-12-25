import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { AIRPORTS } from '../data/airports';
import { enrichRouteForCallsign } from '../services/providers/flight/liveAdsbProvider';
import {
  aviationWeatherProvider,
  fetchAcarsWithFallback,
  fetchFlightStatesWithFallback,
} from '../services/providers/registry';
import { useFlightyStore } from '../store/useFlightyStore';
import type { AircraftState } from '../types/aviation';
import { isEmergencySquawk } from '../utils/aviation';

const WEATHER_STATION_ICAOS = AIRPORTS.slice(0, 20).map((a) => a.icao);

export function useLiveFlightsQuery() {
  const providerConfig = useFlightyStore((s) => s.providerConfig);
  const mapCenter = useFlightyStore((s) => s.mapCenter);
  const pinnedAircraft = useFlightyStore((s) => s.pinnedAircraft);
  const selectedIcao24 = useFlightyStore((s) => s.selectedIcao24);

  // Quantize mapCenter to 1° buckets so micro-pans don't spam upstream APIs,
  // while panning to a new region/city immediately fetches real aircraft there!
  const qLat = Math.round(mapCenter.lat);
  const qLon = Math.round(mapCenter.lon);

  const bounds = useMemo(
    () => ({
      lamin: Math.max(-85, qLat - 4.5),
      lamax: Math.min(85, qLat + 4.5),
      lomin: Math.max(-180, qLon - 6),
      lomax: Math.min(180, qLon + 6),
    }),
    [qLat, qLon]
  );

  const pinnedHex = pinnedAircraft?.icao24 ?? null;

  const query = useQuery({
    queryKey: [
      'flights',
      providerConfig.activeFlightProvider,
      providerConfig.localReadsbUrl,
      providerConfig.fr24ApiKey,
      providerConfig.openskyUser,
      providerConfig.activeFlightProvider === 'live_adsb' ||
      providerConfig.activeFlightProvider === 'opensky'
        ? `${qLat},${qLon}`
        : 'global',
      pinnedHex,
    ],
    queryFn: () => fetchFlightStatesWithFallback(providerConfig, bounds, pinnedHex),
    refetchInterval: providerConfig.pollIntervalMs,
    staleTime: Math.max(1500, providerConfig.pollIntervalMs - 1000),
    refetchOnWindowFocus: false,
    placeholderData: (prev) => prev,
  });

  // Merge freshly pinned aircraft immediately so search results appear with 0ms latency
  const mergedData = useMemo(() => {
    if (!query.data) return query.data;
    if (!pinnedAircraft) return query.data;
    const exists = query.data.aircraft.some((a) => a.icao24 === pinnedAircraft.icao24);
    if (exists) return query.data;
    return {
      ...query.data,
      aircraft: [pinnedAircraft, ...query.data.aircraft],
    };
  }, [query.data, pinnedAircraft]);

  // Automatically look up real Origin/Destination route for the currently selected live flight
  useEffect(() => {
    if (!selectedIcao24 || !mergedData?.aircraft) return;
    const selected = mergedData.aircraft.find((a) => a.icao24 === selectedIcao24);
    if (selected && selected.source !== 'SIM' && selected.originIcao === '----') {
      void enrichRouteForCallsign(selected.callsign);
    }
  }, [selectedIcao24, mergedData?.aircraft]);

  return {
    ...query,
    data: mergedData,
  };
}

export function useFilteredFlights(aircraft: AircraftState[]): AircraftState[] {
  const filters = useFlightyStore((s) => s.filters);

  return useMemo(() => {
    const q = filters.searchQuery.trim().toLowerCase();
    const sq = filters.squawkFilter.trim();

    return aircraft.filter((ac) => {
      if (!filters.categories.includes(ac.category)) return false;
      if (filters.airlineIcao && ac.airlineIcao !== filters.airlineIcao) return false;
      if (ac.altitudeFt < filters.minAltitudeFt || ac.altitudeFt > filters.maxAltitudeFt) {
        return false;
      }
      if (
        ac.groundSpeedKts < filters.minSpeedKts ||
        ac.groundSpeedKts > filters.maxSpeedKts
      ) {
        return false;
      }
      if (filters.emergencyOnly && !isEmergencySquawk(ac.squawk)) return false;
      if (sq && !ac.squawk.includes(sq)) return false;

      if (q) {
        const hay = `${ac.callsign} ${ac.registration} ${ac.icao24} ${ac.airlineName} ${ac.airlineIcao} ${ac.aircraftModel} ${ac.aircraftTypeCode} ${ac.originIcao} ${ac.originIata} ${ac.destinationIcao} ${ac.destinationIata}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [aircraft, filters]);
}

export function useAcarsQuery(activeAircraft: AircraftState[]) {
  const providerConfig = useFlightyStore((s) => s.providerConfig);

  return useQuery({
    queryKey: ['acars', providerConfig.activeAcarsProvider, providerConfig.airframesApiKey],
    queryFn: () => fetchAcarsWithFallback(providerConfig, activeAircraft),
    enabled: activeAircraft.length > 0,
    refetchInterval: Math.max(5000, providerConfig.pollIntervalMs * 2),
    refetchOnWindowFocus: false,
  });
}

export function useWeatherQuery() {
  const weatherPollIntervalMs = useFlightyStore(
    (s) => s.providerConfig.weatherPollIntervalMs
  );

  return useQuery({
    queryKey: ['weather-bundle'],
    queryFn: () => aviationWeatherProvider.fetchWeatherBundle(WEATHER_STATION_ICAOS),
    refetchInterval: weatherPollIntervalMs,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}
