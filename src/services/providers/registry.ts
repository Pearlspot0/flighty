import type {
  AircraftState,
  FlightProviderId,
  ProviderConfigState,
} from '../../types/aviation';
import { airframesAcarsProvider } from './acars/airframesProvider';
import { simulatedAcarsProvider } from './acars/simulatedAcarsProvider';
import { fr24FlightProvider } from './flight/fr24Provider';
import {
  fetchLiveAircraftByHex,
  liveAdsbFlightProvider,
} from './flight/liveAdsbProvider';
import { openskyFlightProvider } from './flight/openskyProvider';
import { readsbFlightProvider } from './flight/readsbProvider';
import { simulatorFlightProvider } from './flight/simulatorProvider';
import type {
  AcarsDataProvider,
  AcarsProviderResult,
  FlightDataProvider,
  FlightProviderResult,
  GeoBounds,
} from './types';
import { aviationWeatherProvider } from './weather/aviationWeatherProvider';

export const FLIGHT_PROVIDERS: Record<FlightProviderId, FlightDataProvider> = {
  live_adsb: liveAdsbFlightProvider,
  opensky: openskyFlightProvider,
  fr24: fr24FlightProvider,
  readsb: readsbFlightProvider,
  simulator: simulatorFlightProvider,
};

export const ACARS_PROVIDERS: Record<'simulator' | 'airframes', AcarsDataProvider> = {
  simulator: simulatedAcarsProvider,
  airframes: airframesAcarsProvider,
};

/**
 * Resolves the initial provider configuration from .env variables.
 * Defaults to Live Global ADS-B (free, zero API key required) so real airborne
 * flights appear immediately on iPhone/iPad & web, falling back gracefully if offline.
 */
export function getInitialProviderConfig(): ProviderConfigState {
  const env = import.meta.env as Record<string, string | undefined>;
  const fr24ApiKey = env.FR24_API_KEY || env.VITE_FR24_API_KEY || '';
  const openskyUser = env.OPENSKY_USER || env.VITE_OPENSKY_USER || '';
  const openskyPass = env.OPENSKY_PASS || env.VITE_OPENSKY_PASS || '';
  const airframesApiKey = env.AIRFRAMES_API_KEY || env.VITE_AIRFRAMES_API_KEY || '';
  const localReadsbUrl = env.LOCAL_READSB_URL || env.VITE_LOCAL_READSB_URL || '';
  const pollIntervalMs = Number(env.VITE_DEFAULT_POLL_INTERVAL_MS) || 6000;

  let activeFlightProvider: FlightProviderId = 'live_adsb';
  if (localReadsbUrl) activeFlightProvider = 'readsb';
  else if (fr24ApiKey) activeFlightProvider = 'fr24';
  else if (openskyUser && openskyPass) activeFlightProvider = 'opensky';

  return {
    activeFlightProvider,
    activeAcarsProvider: airframesApiKey ? 'airframes' : 'simulator',
    pollIntervalMs: Math.max(2000, pollIntervalMs),
    weatherPollIntervalMs: 120_000,
    localReadsbUrl,
    openskyUser,
    openskyPass,
    fr24ApiKey,
    airframesApiKey,
    soundAlertsEnabled: true,
  };
}

/**
 * Fetches live aircraft state vectors using the selected adapter,
 * merging any globally pinned flight by hex, and falling back to OpenSky
 * or the Built-in Simulator if upstream networks are unreachable.
 */
export async function fetchFlightStatesWithFallback(
  config: ProviderConfigState,
  bounds?: GeoBounds,
  pinnedIcao24?: string | null
): Promise<FlightProviderResult> {
  const provider = FLIGHT_PROVIDERS[config.activeFlightProvider] ?? liveAdsbFlightProvider;

  if (provider.id === 'simulator') {
    const aircraft = await simulatorFlightProvider.fetchStates(config, bounds);
    return {
      aircraft,
      providerId: 'simulator',
      providerLabel: 'SIM DEMO',
      isFallback: false,
      fetchedAt: Date.now(),
    };
  }

  try {
    const [areaAircraft, pinnedFresh] = await Promise.all([
      provider.fetchStates(config, bounds),
      pinnedIcao24 && (provider.id === 'live_adsb' || provider.id === 'opensky')
        ? fetchLiveAircraftByHex(pinnedIcao24)
        : Promise.resolve(null),
    ]);

    const merged = [...areaAircraft];
    if (pinnedFresh) {
      const idx = merged.findIndex((a) => a.icao24 === pinnedFresh.icao24);
      if (idx >= 0) merged[idx] = pinnedFresh;
      else merged.unshift(pinnedFresh);
    }

    return {
      aircraft: merged,
      providerId: provider.id,
      providerLabel: provider.id === 'live_adsb' ? 'LIVE ADS-B' : provider.name,
      isFallback: false,
      fetchedAt: Date.now(),
    };
  } catch (err) {
    // Secondary automatic failover: if Live ADS-B fails, try OpenSky before dropping to Simulator
    if (provider.id === 'live_adsb') {
      try {
        const osAircraft = await openskyFlightProvider.fetchStates(config, bounds);
        return {
          aircraft: osAircraft,
          providerId: 'opensky',
          providerLabel: 'LIVE OPENSKY',
          isFallback: false,
          fetchedAt: Date.now(),
        };
      } catch {
        // Proceed to simulator fallback below
      }
    }

    const reason = err instanceof Error ? err.message : 'Upstream provider unavailable';
    const aircraft = await simulatorFlightProvider.fetchStates(config, bounds);
    return {
      aircraft,
      providerId: provider.id,
      providerLabel: 'OFFLINE · SIM',
      isFallback: true,
      notice: `Live ADS-B unreachable (${reason}). Showing simulated demo traffic.`,
      fetchedAt: Date.now(),
    };
  }
}

export async function fetchAcarsWithFallback(
  config: ProviderConfigState,
  activeAircraft: AircraftState[]
): Promise<AcarsProviderResult> {
  const provider = ACARS_PROVIDERS[config.activeAcarsProvider] ?? simulatedAcarsProvider;

  if (provider.id === 'simulator') {
    const messages = await simulatedAcarsProvider.fetchMessages(config, activeAircraft);
    return {
      messages,
      providerLabel: 'SYNC ACARS/CPDLC',
      isFallback: false,
    };
  }

  try {
    const messages = await provider.fetchMessages(config, activeAircraft);
    return {
      messages,
      providerLabel: 'Airframes.io Live',
      isFallback: false,
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Feed unavailable';
    const messages = await simulatedAcarsProvider.fetchMessages(config, activeAircraft);
    return {
      messages,
      providerLabel: 'Airframes → Sync Fallback',
      isFallback: true,
      notice: `ACARS live feed fallback (${reason}).`,
    };
  }
}

export { aviationWeatherProvider };
