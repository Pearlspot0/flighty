import { create } from 'zustand';
import { getInitialProviderConfig } from '../services/providers/registry';
import type {
  ActiveView,
  AlertRule,
  FlightFilterState,
  MapStyleMode,
  MarkerColorMode,
  ProviderConfigState,
  TrailColorMode,
  TriggeredAlert,
  WeatherLayerState,
} from '../types/aviation';

export type SidebarTab = 'filters' | 'airports' | 'layers';

export interface MapFlyCommand {
  center: [number, number];
  zoom?: number;
  pitch?: number;
  bearing?: number;
  nonce: number;
}

export interface ReplayState {
  active: boolean;
  playing: boolean;
  cursorRatio: number; // 0 .. 1 along trail
  speed: number; // 1, 2, 5, 10
}

const isDesktopViewport = () =>
  typeof window === 'undefined' ? true : window.innerWidth >= 1024;
const isMobileViewport = () =>
  typeof window !== 'undefined' && window.innerWidth < 768;

interface FlightyStore {
  // Navigation & layout
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  sidebarTab: SidebarTab;
  setSidebarTab: (tab: SidebarTab) => void;
  flightDeckSplitMap: boolean;
  setFlightDeckSplitMap: (split: boolean) => void;

  // Modals & drawers
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  alertsOpen: boolean;
  setAlertsOpen: (open: boolean) => void;
  shortcutsOpen: boolean;
  setShortcutsOpen: (open: boolean) => void;

  // Selection & map state
  selectedIcao24: string | null;
  selectAircraft: (icao24: string | null, flyTo?: boolean) => void;
  pinnedAircraft: import('../types/aviation').AircraftState | null;
  pinLiveAircraft: (ac: import('../types/aviation').AircraftState | null) => void;
  mapCenter: { lat: number; lon: number };
  setMapCenter: (center: { lat: number; lon: number }) => void;
  selectedAirportIcao: string;
  setSelectedAirportIcao: (icao: string) => void;
  selectedMetarIcao: string | null;
  setSelectedMetarIcao: (icao: string | null) => void;
  selectedSigmetId: string | null;
  setSelectedSigmetId: (id: string | null) => void;

  mapStyle: MapStyleMode;
  setMapStyle: (style: MapStyleMode) => void;
  markerColorMode: MarkerColorMode;
  setMarkerColorMode: (mode: MarkerColorMode) => void;
  trailColorMode: TrailColorMode;
  setTrailColorMode: (mode: TrailColorMode) => void;
  showCallsignLabels: boolean;
  setShowCallsignLabels: (show: boolean) => void;
  is3DChaseMode: boolean;
  setIs3DChaseMode: (enabled: boolean) => void;
  flyCommand: MapFlyCommand | null;
  triggerMapFly: (cmd: Omit<MapFlyCommand, 'nonce'>) => void;

  // Replay scrubber
  replay: ReplayState;
  startReplay: () => void;
  stopReplay: () => void;
  setReplayPlaying: (playing: boolean) => void;
  setReplayCursor: (ratio: number) => void;
  setReplaySpeed: (speed: number) => void;

  // Cross-view ACARS filter
  acarsQuickFilter: string;
  setAcarsQuickFilter: (val: string) => void;
  openAcarsForAircraft: (identifier: string) => void;

  // Filters
  filters: FlightFilterState;
  updateFilters: (patch: Partial<FlightFilterState>) => void;
  resetFilters: () => void;

  // Weather overlays
  weatherLayers: WeatherLayerState;
  toggleWeatherLayer: (key: keyof Omit<WeatherLayerState, 'radarOpacity'>) => void;
  setRadarOpacity: (opacity: number) => void;

  // Alerts
  alertRules: AlertRule[];
  addAlertRule: (rule: AlertRule) => void;
  toggleAlertRule: (id: string) => void;
  deleteAlertRule: (id: string) => void;
  triggeredAlerts: TriggeredAlert[];
  pushTriggeredAlert: (alert: TriggeredAlert) => void;
  acknowledgeAlert: (id: string) => void;
  acknowledgeAllAlerts: () => void;
  clearAlertLog: () => void;

  // Provider configuration
  providerConfig: ProviderConfigState;
  updateProviderConfig: (patch: Partial<ProviderConfigState>) => void;
}

const DEFAULT_FILTERS: FlightFilterState = {
  searchQuery: '',
  categories: ['commercial', 'cargo', 'military', 'ga'],
  airlineIcao: '',
  minAltitudeFt: 0,
  maxAltitudeFt: 52000,
  minSpeedKts: 0,
  maxSpeedKts: 700,
  squawkFilter: '',
  emergencyOnly: false,
};

const DEFAULT_ALERT_RULES: AlertRule[] = [
  {
    id: 'rule-emergency-squawks',
    name: 'Emergency Transponder Codes (7500 / 7600 / 7700)',
    type: 'EMERGENCY_SQUAWK',
    enabled: true,
    squawks: ['7500', '7600', '7700'],
  },
  {
    id: 'rule-tail-vip',
    name: 'VIP Business Jet Watch (N650GA, 9H-VIJ)',
    type: 'TAIL_WATCH',
    enabled: true,
    tailNumbers: ['N650GA', '9H-VIJ'],
  },
  {
    id: 'rule-geofence-jfk',
    name: 'New York TRACON Geofence (180 NM)',
    type: 'GEOFENCE',
    enabled: true,
    geofence: {
      label: 'KJFK TRACON Sector',
      lat: 40.6413,
      lon: -73.7781,
      radiusNm: 180,
    },
  },
  {
    id: 'rule-fleet-fdx',
    name: 'FedEx Cargo Fleet Activity (FDX)',
    type: 'AIRLINE_FLEET',
    enabled: false,
    airlineIcao: 'FDX',
  },
];

export const useFlightyStore = create<FlightyStore>((set) => ({
  activeView: 'map',
  setActiveView: (activeView) => set({ activeView }),
  sidebarOpen: isDesktopViewport(),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  sidebarTab: 'filters',
  setSidebarTab: (sidebarTab) => set({ sidebarTab, sidebarOpen: true }),
  flightDeckSplitMap: true,
  setFlightDeckSplitMap: (flightDeckSplitMap) => set({ flightDeckSplitMap }),

  commandPaletteOpen: false,
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  settingsOpen: false,
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  alertsOpen: false,
  setAlertsOpen: (alertsOpen) => set({ alertsOpen }),
  shortcutsOpen: false,
  setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),

  // Don't lock onto a hardcoded simulated hex on startup; let live aircraft populate naturally
  selectedIcao24: null,
  selectAircraft: (icao24) =>
    set((state) => ({
      selectedIcao24: icao24,
      sidebarOpen: icao24 && isMobileViewport() ? false : state.sidebarOpen,
      selectedMetarIcao: icao24 ? null : state.selectedMetarIcao,
      selectedSigmetId: icao24 ? null : state.selectedSigmetId,
      replay:
        icao24 !== state.selectedIcao24
          ? { active: false, playing: false, cursorRatio: 1, speed: 2 }
          : state.replay,
    })),

  pinnedAircraft: null,
  pinLiveAircraft: (pinnedAircraft) =>
    set((state) => ({
      pinnedAircraft,
      selectedIcao24: pinnedAircraft ? pinnedAircraft.icao24 : state.selectedIcao24,
      sidebarOpen: pinnedAircraft && isMobileViewport() ? false : state.sidebarOpen,
    })),

  // Default radar focus over Continental US; automatically updates whenever the user pans/zooms
  mapCenter: { lat: 39.5, lon: -95.0 },
  setMapCenter: (mapCenter) => set({ mapCenter }),

  selectedAirportIcao: 'KJFK',
  setSelectedAirportIcao: (selectedAirportIcao) => set({ selectedAirportIcao }),
  selectedMetarIcao: null,
  setSelectedMetarIcao: (selectedMetarIcao) =>
    set({ selectedMetarIcao, selectedSigmetId: null }),
  selectedSigmetId: null,
  setSelectedSigmetId: (selectedSigmetId) =>
    set({ selectedSigmetId, selectedMetarIcao: null }),

  mapStyle: 'dark',
  setMapStyle: (mapStyle) => set({ mapStyle }),
  markerColorMode: 'altitude',
  setMarkerColorMode: (markerColorMode) => set({ markerColorMode }),
  trailColorMode: 'altitude',
  setTrailColorMode: (trailColorMode) => set({ trailColorMode }),
  showCallsignLabels: true,
  setShowCallsignLabels: (showCallsignLabels) => set({ showCallsignLabels }),
  is3DChaseMode: false,
  setIs3DChaseMode: (is3DChaseMode) => set({ is3DChaseMode }),

  flyCommand: null,
  triggerMapFly: (cmd) =>
    set({
      flyCommand: { ...cmd, nonce: Date.now() + Math.random() },
    }),

  replay: {
    active: false,
    playing: false,
    cursorRatio: 1,
    speed: 2,
  },
  startReplay: () =>
    set({
      replay: { active: true, playing: true, cursorRatio: 0, speed: 2 },
    }),
  stopReplay: () =>
    set({
      replay: { active: false, playing: false, cursorRatio: 1, speed: 2 },
    }),
  setReplayPlaying: (playing) =>
    set((s) => ({ replay: { ...s.replay, playing } })),
  setReplayCursor: (cursorRatio) =>
    set((s) => ({
      replay: { ...s.replay, cursorRatio: Math.max(0, Math.min(1, cursorRatio)) },
    })),
  setReplaySpeed: (speed) =>
    set((s) => ({ replay: { ...s.replay, speed } })),

  acarsQuickFilter: '',
  setAcarsQuickFilter: (acarsQuickFilter) => set({ acarsQuickFilter }),
  openAcarsForAircraft: (identifier) =>
    set({ acarsQuickFilter: identifier, activeView: 'acars' }),

  filters: DEFAULT_FILTERS,
  updateFilters: (patch) =>
    set((s) => ({ filters: { ...s.filters, ...patch } })),
  resetFilters: () => set({ filters: DEFAULT_FILTERS }),

  weatherLayers: {
    precipitationRadar: false,
    cloudCover: false,
    windBarbs: false,
    jetStreams: true,
    sigmets: true,
    metarStations: true,
    airspaceOverlays: true,
    radarOpacity: 0.65,
  },
  toggleWeatherLayer: (key) =>
    set((s) => ({
      weatherLayers: {
        ...s.weatherLayers,
        [key]: !s.weatherLayers[key],
      },
    })),
  setRadarOpacity: (radarOpacity) =>
    set((s) => ({
      weatherLayers: { ...s.weatherLayers, radarOpacity },
    })),

  alertRules: DEFAULT_ALERT_RULES,
  addAlertRule: (rule) =>
    set((s) => ({ alertRules: [rule, ...s.alertRules] })),
  toggleAlertRule: (id) =>
    set((s) => ({
      alertRules: s.alertRules.map((r) =>
        r.id === id ? { ...r, enabled: !r.enabled } : r
      ),
    })),
  deleteAlertRule: (id) =>
    set((s) => ({
      alertRules: s.alertRules.filter((r) => r.id !== id),
    })),
  triggeredAlerts: [],
  pushTriggeredAlert: (alert) =>
    set((s) => ({
      triggeredAlerts: [alert, ...s.triggeredAlerts].slice(0, 60),
    })),
  acknowledgeAlert: (id) =>
    set((s) => ({
      triggeredAlerts: s.triggeredAlerts.map((a) =>
        a.id === id ? { ...a, acknowledged: true } : a
      ),
    })),
  acknowledgeAllAlerts: () =>
    set((s) => ({
      triggeredAlerts: s.triggeredAlerts.map((a) => ({ ...a, acknowledged: true })),
    })),
  clearAlertLog: () => set({ triggeredAlerts: [] }),

  providerConfig: getInitialProviderConfig(),
  updateProviderConfig: (patch) =>
    set((s) => ({ providerConfig: { ...s.providerConfig, ...patch } })),
}));
