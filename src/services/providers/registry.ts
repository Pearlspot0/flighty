import type {
  AircraftState,
  FlightProviderId,
  ProviderConfigState,
} from '../../types/aviation';
import { airframesAcarsProvider } from './acars/airframesProvider';
import { simulatedAcarsProvider } from './acars/simulatedAcarsProvider';
import { fr24FlightProvider } from './flight/fr24Provider';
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
  simulator: simulatorFlightProvider,
  opensky: openskyFlightProvider,
  fr24: fr24FlightProvider,
  readsb: readsbFlightProvider,
};

export const ACARS_PROVIDERS: Record<'simulator' | 'airframes', AcarsDataProvider> = {
  simulator: simulatedAcarsProvider,
  airframes: airframesAcarsProvider,
};

/**
 * Resolves the initial provider configuration from .env variables.
 * Automatically picks a configured live provider if present, else Built-in Simulator.
 */
export function getInitialProviderConfig(): ProviderConfigState {
  const env = import.meta.env as Record<string, string | undefined>;
  const fr24ApiKey = env.FR24_API_KEY || env.VITE_FR24_API_KEY || '';
  const openskyUser = env.OPENSKY_USER || env.VITE_OPENSKY_USER || '';
  const openskyPass = env.OPENSKY_PASS || env.VITE_OPENSKY_PASS || '';
  const airframesApiKey = env.AIRFRAMES_API_KEY || env.VITE_AIRFRAMES_API_KEY || '';
  const localReadsbUrl = env.LOCAL_READSB_URL || env.VITE_LOCAL_READSB_URL || '';
  const pollIntervalMs = Number(env.VITE_DEFAULT_POLL_INTERVAL_MS) || 2500;

  let activeFlightProvider: FlightProviderId = 'simulator';
  if (localReadsbUrl) activeFlightProvider = 'readsb';
  else if (fr24ApiKey) activeFlightProvider = 'fr24';
  else if (openskyUser && openskyPass) activeFlightProvider = 'opensky';

  return {
    activeFlightProvider,
    activeAcarsProvider: airframesApiKey ? 'airframes' : 'simulator',
    pollIntervalMs: Math.max(1500, pollIntervalMs),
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
 * seamlessly falling back to the Built-in Live Simulator if upstream fails or lacks credentials.
 */
export async function fetchFlightStatesWithFallback(
  config: ProviderConfigState,
  bounds?: GeoBounds
): Promise<FlightProviderResult> {
  const provider = FLIGHT_PROVIDERS[config.activeFlightProvider] ?? simulatorFlightProvider;

  if (provider.id === 'simulator') {
    const aircraft = await simulatorFlightProvider.fetchStates(config, bounds);
    return {
      aircraft,
      providerId: 'simulator',
      providerLabel: 'SIM LIVE',
      isFallback: false,
      fetchedAt: Date.now(),
    };
  }

  try {
    const aircraft = await provider.fetchStates(config, bounds);
    return {
      aircraft,
      providerId: provider.id,
      providerLabel: provider.name,
      isFallback: false,
      fetchedAt: Date.now(),
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Upstream provider unavailable';
    const aircraft = await simulatorFlightProvider.fetchStates(config, bounds);
    return {
      aircraft,
      providerId: provider.id,
      providerLabel: `${provider.name} → SIM Fallback`,
      isFallback: true,
      notice: `${provider.name} unavailable (${reason}). Running Built-in Live Simulator.`,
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
      providerLabel: 'SIM ACARS/CPDLC',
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
      providerLabel: 'Airframes → SIM Fallback',
      isFallback: true,
      notice: `ACARS live feed fallback (${reason}).`,
    };
  }
}

export { aviationWeatherProvider };
