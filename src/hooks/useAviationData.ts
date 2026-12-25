import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { AIRPORTS } from '../data/airports';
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

  return useQuery({
    queryKey: [
      'flights',
      providerConfig.activeFlightProvider,
      providerConfig.localReadsbUrl,
      providerConfig.fr24ApiKey,
      providerConfig.openskyUser,
    ],
    queryFn: () => fetchFlightStatesWithFallback(providerConfig),
    refetchInterval: providerConfig.pollIntervalMs,
    staleTime: Math.max(1000, providerConfig.pollIntervalMs - 500),
    refetchOnWindowFocus: false,
  });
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
    refetchInterval: Math.max(4000, providerConfig.pollIntervalMs * 2),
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
