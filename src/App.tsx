import { useMemo } from 'react';
import { AcarsFeedView } from './components/acars/AcarsFeedView';
import { AlertsDrawer } from './components/alerts/AlertsDrawer';
import { AlertToasts } from './components/alerts/AlertToasts';
import { FleetDatabaseView } from './components/fleet/FleetDatabaseView';
import { FlightDeckView } from './components/flightdeck/FlightDeckView';
import { CommandPalette } from './components/layout/CommandPalette';
import { MobileTabBar } from './components/layout/MobileTabBar';
import { SettingsModal } from './components/layout/SettingsModal';
import { ShortcutsModal } from './components/layout/ShortcutsModal';
import { TopBar } from './components/layout/TopBar';
import { FilterSidebar } from './components/map/FilterSidebar';
import { FlightDetailsDrawer } from './components/map/FlightDetailsDrawer';
import { FlightMap } from './components/map/FlightMap';
import { ReplayBar } from './components/map/ReplayBar';
import { WeatherPopup } from './components/map/WeatherPopup';
import { useAlertEngine } from './hooks/useAlertEngine';
import {
  useAcarsQuery,
  useFilteredFlights,
  useLiveFlightsQuery,
  useWeatherQuery,
} from './hooks/useAviationData';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useFlightyStore } from './store/useFlightyStore';

import type { AcarsMessage, AircraftState } from './types/aviation';

const EMPTY_AIRCRAFT: AircraftState[] = [];
const EMPTY_ACARS: AcarsMessage[] = [];

export function App() {
  useKeyboardShortcuts();

  const activeView = useFlightyStore((s) => s.activeView);
  const selectedIcao24 = useFlightyStore((s) => s.selectedIcao24);

  const flightsQuery = useLiveFlightsQuery();
  const allAircraft = flightsQuery.data?.aircraft ?? EMPTY_AIRCRAFT;
  const filteredAircraft = useFilteredFlights(allAircraft);

  const acarsQuery = useAcarsQuery(allAircraft);
  const acarsMessages = acarsQuery.data?.messages ?? EMPTY_ACARS;

  const weatherQuery = useWeatherQuery();
  const weather = weatherQuery.data;

  // Run real-time alerting engine (emergency squawks, tail watchlist, geofences, fleet)
  useAlertEngine(allAircraft);

  const selectedAircraft = useMemo(
    () => allAircraft.find((a) => a.icao24 === selectedIcao24) ?? null,
    [allAircraft, selectedIcao24]
  );

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0B0F19] text-slate-100">
      <TopBar
        allAircraft={allAircraft}
        providerLabel={flightsQuery.data?.providerLabel ?? 'INIT'}
        isFallback={Boolean(flightsQuery.data?.isFallback)}
        acarsCount={acarsMessages.length}
      />

      {/* Fallback Notice Strip (only displayed if an external live provider failed over to simulator) */}
      {flightsQuery.data?.notice && (
        <div className="flex items-center justify-center bg-amber-500/12 px-3 py-1 text-[11px] font-mono-tech text-amber-300 border-b border-amber-500/25">
          {flightsQuery.data.notice}
        </div>
      )}

      {/* Primary Viewport */}
      <main className="relative flex-1 overflow-hidden">
        <div className={activeView === 'map' ? 'relative h-full w-full' : 'hidden'}>
          <FlightMap
            aircraft={filteredAircraft}
            allAircraft={allAircraft}
            weather={weather}
          />
          <FilterSidebar
            allAircraft={allAircraft}
            filteredAircraft={filteredAircraft}
            weather={weather}
          />
          <FlightDetailsDrawer
            aircraft={selectedAircraft}
            acarsMessages={acarsMessages}
          />
          <WeatherPopup weather={weather} />
          <ReplayBar aircraft={selectedAircraft} />
        </div>

        {activeView === 'flightdeck' && (
          <FlightDeckView
            allAircraft={allAircraft}
            acarsMessages={acarsMessages}
            weather={weather}
          />
        )}

        {activeView === 'acars' && (
          <AcarsFeedView
            messages={acarsMessages}
            allAircraft={allAircraft}
            providerLabel={acarsQuery.data?.providerLabel ?? 'ACARS'}
          />
        )}

        {activeView === 'fleet' && <FleetDatabaseView allAircraft={allAircraft} />}
      </main>

      {/* Native iOS Bottom Tab Bar on Mobile (<768px) */}
      <MobileTabBar acarsCount={acarsMessages.length} />

      {/* Global Overlays & Modals */}
      <CommandPalette allAircraft={allAircraft} />
      <SettingsModal />
      <AlertsDrawer allAircraft={allAircraft} />
      <ShortcutsModal />
      <AlertToasts allAircraft={allAircraft} />
    </div>
  );
}

export default App;
