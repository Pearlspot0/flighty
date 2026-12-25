export type AircraftCategory = 'commercial' | 'cargo' | 'military' | 'ga';

export type FlightPhase =
  | 'GROUND'
  | 'CLIMB'
  | 'CRUISE'
  | 'DESCENT'
  | 'APPROACH'
  | 'EMERGENCY';

export type DataSourceTag = 'LIVE_ADSB' | 'SIM' | 'OPENSKY' | 'FR24' | 'READSB' | 'ADSB_LOL';

export type ActiveView = 'map' | 'flightdeck' | 'acars' | 'fleet';

export type MapStyleMode = 'dark' | 'satellite' | 'aviation';

export type MarkerColorMode = 'altitude' | 'category';

export type TrailColorMode = 'altitude' | 'speed';

export interface Airport {
  icao: string;
  iata: string;
  name: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
  elevationFt: number;
  utcOffsetHours: number;
  runways: string[];
  fir: string;
}

export interface FlightTrackPoint {
  timestamp: number; // unix ms
  lat: number;
  lon: number;
  altitudeFt: number;
  groundSpeedKts: number;
  trueAirspeedKts: number;
  verticalRateFpm: number;
  headingDeg: number;
  mach: number;
}

export interface FlightSchedule {
  scheduledDepUtc: number;
  estimatedDepUtc: number;
  scheduledArrUtc: number;
  estimatedArrUtc: number;
}

export interface AircraftState {
  icao24: string;
  callsign: string;
  registration: string;
  airlineIcao: string;
  airlineName: string;
  category: AircraftCategory;
  aircraftTypeCode: string; // e.g., B789, A359, B748, C17, GLF6
  aircraftModel: string; // e.g., Boeing 787-9 Dreamliner
  airframeAgeYears: number;
  originIcao: string;
  originIata: string;
  originLat?: number;
  originLon?: number;
  destinationIcao: string;
  destinationIata: string;
  destinationLat?: number;
  destinationLon?: number;
  lat: number;
  lon: number;
  altitudeFt: number; // Barometric altitude in feet
  geoAltitudeFt: number;
  groundSpeedKts: number;
  trueAirspeedKts: number;
  indicatedAirspeedKts: number;
  mach: number;
  headingDeg: number; // True heading 0-359
  trackDeg: number; // Ground track 0-359
  verticalRateFpm: number;
  pitchDeg: number; // Derived/simulated pitch attitude
  rollDeg: number; // Derived/simulated bank angle
  windDirDeg: number;
  windSpeedKts: number;
  oatCelsius: number;
  squawk: string; // 4-digit octal transponder code
  onGround: boolean;
  phase: FlightPhase;
  progress: number; // 0..1 along route
  distanceFlownNm: number;
  distanceRemainingNm: number;
  totalDistanceNm: number;
  schedule: FlightSchedule;
  lastContact: number; // unix ms
  source: DataSourceTag;
  rssiDbm?: number;
  selectedAltitudeFt: number;
  nextWaypoint: string;
  nextWaypointDistNm: number;
  trail: FlightTrackPoint[];
}

export type AcarsProtocol = 'ACARS_VHF' | 'VDL2' | 'SATCOM' | 'HFDL' | 'CPDLC';

export type AcarsCategory = 'OOOI' | 'WEATHER' | 'OPS_MAINT' | 'CLEARANCE_POS';

export interface ParsedAcarsField {
  label: string;
  value: string;
  severity?: 'normal' | 'info' | 'warning' | 'critical';
}

export interface AcarsMessage {
  id: string;
  timestamp: number;
  protocol: AcarsProtocol;
  category: AcarsCategory;
  direction: 'UPLINK' | 'DOWNLINK';
  icao24?: string;
  registration: string;
  flightId: string;
  airlineName?: string;
  label: string; // e.g., H1, Q0, 15, 5U, 80, SA, B6, AA
  labelDescription: string;
  blockId: string;
  frequencyMhz: string;
  stationId: string;
  signalDbfs: number;
  rawText: string;
  summary: string;
  parsedFields: ParsedAcarsField[];
  isFaultOrAlert?: boolean;
}

export type FlightCategoryWx = 'VFR' | 'MVFR' | 'IFR' | 'LIFR';

export interface DecodedMetar {
  icao: string;
  iata?: string;
  stationName: string;
  lat: number;
  lon: number;
  observedAt: string;
  rawMetar: string;
  rawTaf?: string;
  flightCategory: FlightCategoryWx;
  windDirDeg: number | 'VRB';
  windSpeedKts: number;
  windGustKts?: number;
  visibilitySm: number;
  ceilingFt: number | null;
  skyConditions: string[];
  weatherPhenomena: string[];
  tempC: number;
  dewpointC: number;
  altimeterInHg: number;
  altimeterHpa: number;
  source: 'NOAA_AWC' | 'FALLBACK';
}

export type SigmetHazard = 'CONVECTIVE' | 'TURB' | 'ICE' | 'ASH' | 'IFR_MTN';

export interface SigmetAdvisory {
  id: string;
  type: 'SIGMET' | 'AIRMET';
  hazard: SigmetHazard;
  severity: 'MODERATE' | 'SEVERE' | 'EXTREME';
  fir: string;
  validFrom: string;
  validTo: string;
  altitudeFloorFt: number;
  altitudeCeilingFt: number;
  rawText: string;
  summary: string;
  coordinates: [number, number][]; // [lon, lat] closed polygon
  source: 'NOAA_AWC' | 'FALLBACK';
}

export interface WindBarbPoint {
  id: string;
  lat: number;
  lon: number;
  windDirDeg: number; // Direction wind is coming FROM
  windSpeedKts: number;
  flightLevel: number; // e.g. 340
  tempC: number;
}

export interface JetStreamRibbon {
  id: string;
  name: string;
  maxSpeedKts: number;
  flightLevel: number;
  coordinates: [number, number][];
}

export interface CabinConfiguration {
  first: number;
  business: number;
  premiumEconomy: number;
  economy: number;
  totalSeats: number;
  wifiProvider: string;
  satcomSystem: string;
  cargoCapacityKg?: number;
}

export interface RecentFlightRecord {
  date: string;
  flightNumber: string;
  originIata: string;
  destinationIata: string;
  blockTime: string;
  status: 'LANDED' | 'IN FLIGHT' | 'SCHEDULED' | 'DIVERTED';
  maxAltitudeFt: number;
}

export interface AirframeRecord {
  registration: string;
  icao24: string;
  msn: string;
  lineNumber?: string;
  aircraftTypeCode: string;
  aircraftModel: string;
  manufacturer: string;
  category: AircraftCategory;
  operator: string;
  operatorIcao: string;
  alliance?: string;
  homeBaseIcao: string;
  ageYears: number;
  firstFlightDate: string;
  deliveryDate: string;
  engines: string;
  maxRangeNm: number;
  serviceCeilingFt: number;
  mtowTonnes: number;
  cabin: CabinConfiguration;
  recentFlights: RecentFlightRecord[];
}

export type AlertRuleType =
  | 'EMERGENCY_SQUAWK'
  | 'TAIL_WATCH'
  | 'GEOFENCE'
  | 'AIRLINE_FLEET';

export interface AlertRule {
  id: string;
  name: string;
  type: AlertRuleType;
  enabled: boolean;
  // Rule-specific parameters
  squawks?: string[];
  tailNumbers?: string[];
  airlineIcao?: string;
  geofence?: {
    label: string;
    lat: number;
    lon: number;
    radiusNm: number;
  };
}

export interface TriggeredAlert {
  id: string;
  ruleId: string;
  ruleName: string;
  type: AlertRuleType;
  severity: 'critical' | 'warning' | 'info';
  timestamp: number;
  icao24: string;
  callsign: string;
  registration: string;
  message: string;
  acknowledged: boolean;
}

export interface FlightFilterState {
  searchQuery: string;
  categories: AircraftCategory[];
  airlineIcao: string; // '' for all
  minAltitudeFt: number;
  maxAltitudeFt: number;
  minSpeedKts: number;
  maxSpeedKts: number;
  squawkFilter: string;
  emergencyOnly: boolean;
}

export interface WeatherLayerState {
  precipitationRadar: boolean;
  cloudCover: boolean;
  windBarbs: boolean;
  jetStreams: boolean;
  sigmets: boolean;
  metarStations: boolean;
  airspaceOverlays: boolean;
  radarOpacity: number;
}

export type FlightProviderId = 'live_adsb' | 'opensky' | 'fr24' | 'readsb' | 'simulator';
export type AcarsProviderId = 'simulator' | 'airframes';

export interface ProviderConfigState {
  activeFlightProvider: FlightProviderId;
  activeAcarsProvider: AcarsProviderId;
  pollIntervalMs: number;
  weatherPollIntervalMs: number;
  localReadsbUrl: string;
  openskyUser: string;
  openskyPass: string;
  fr24ApiKey: string;
  airframesApiKey: string;
  soundAlertsEnabled: boolean;
}
