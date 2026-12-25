import type {
  AcarsMessage,
  AircraftState,
  DecodedMetar,
  FlightProviderId,
  ProviderConfigState,
  SigmetAdvisory,
} from '../../types/aviation';

export interface GeoBounds {
  lamin: number;
  lamax: number;
  lomin: number;
  lomax: number;
}

export interface FlightProviderResult {
  aircraft: AircraftState[];
  providerId: FlightProviderId;
  providerLabel: string;
  isFallback: boolean;
  notice?: string;
  fetchedAt: number;
}

export interface FlightDataProvider {
  readonly id: FlightProviderId;
  readonly name: string;
  readonly description: string;
  isConfigured(config: ProviderConfigState): boolean;
  fetchStates(
    config: ProviderConfigState,
    bounds?: GeoBounds
  ): Promise<AircraftState[]>;
}

export interface AcarsProviderResult {
  messages: AcarsMessage[];
  providerLabel: string;
  isFallback: boolean;
  notice?: string;
}

export interface AcarsDataProvider {
  readonly id: 'simulator' | 'airframes';
  readonly name: string;
  isConfigured(config: ProviderConfigState): boolean;
  fetchMessages(
    config: ProviderConfigState,
    activeAircraft: AircraftState[]
  ): Promise<AcarsMessage[]>;
}

export interface WeatherBundle {
  metars: DecodedMetar[];
  sigmets: SigmetAdvisory[];
  radarTileUrl: string | null;
  radarTimestamp: number | null;
  sourceLabel: string;
  fetchedAt: number;
}

export interface WeatherDataProvider {
  readonly name: string;
  fetchWeatherBundle(stationIcaos: string[]): Promise<WeatherBundle>;
}
