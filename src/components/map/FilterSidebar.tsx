import {
  AlertTriangle,
  Building2,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Filter,
  Globe,
  Layers,
  PlaneLanding,
  PlaneTakeoff,
  RotateCcw,
  Search,
  Wind,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AIRPORTS, REGION_PRESETS } from '../../data/airports';
import { searchLiveFlightWorldwide } from '../../services/providers/flight/liveAdsbProvider';
import type { WeatherBundle } from '../../services/providers/types';
import { useFlightyStore } from '../../store/useFlightyStore';
import type { AircraftCategory, AircraftState, MapStyleMode } from '../../types/aviation';
import {
  formatFlightLevel,
  formatUtcTime,
  getCategoryColor,
  getCategoryLabel,
  getFlightCategoryWxColor,
  isEmergencySquawk,
} from '../../utils/aviation';

interface FilterSidebarProps {
  allAircraft: AircraftState[];
  filteredAircraft: AircraftState[];
  weather?: WeatherBundle;
}

const ALL_CATEGORIES: AircraftCategory[] = ['commercial', 'cargo', 'military', 'ga'];

export function FilterSidebar({
  allAircraft,
  filteredAircraft,
  weather,
}: FilterSidebarProps) {
  const sidebarOpen = useFlightyStore((s) => s.sidebarOpen);
  const setSidebarOpen = useFlightyStore((s) => s.setSidebarOpen);
  const sidebarTab = useFlightyStore((s) => s.sidebarTab);
  const setSidebarTab = useFlightyStore((s) => s.setSidebarTab);

  const filters = useFlightyStore((s) => s.filters);
  const updateFilters = useFlightyStore((s) => s.updateFilters);
  const resetFilters = useFlightyStore((s) => s.resetFilters);

  const mapStyle = useFlightyStore((s) => s.mapStyle);
  const setMapStyle = useFlightyStore((s) => s.setMapStyle);
  const markerColorMode = useFlightyStore((s) => s.markerColorMode);
  const setMarkerColorMode = useFlightyStore((s) => s.setMarkerColorMode);
  const showCallsignLabels = useFlightyStore((s) => s.showCallsignLabels);
  const setShowCallsignLabels = useFlightyStore((s) => s.setShowCallsignLabels);

  const weatherLayers = useFlightyStore((s) => s.weatherLayers);
  const toggleWeatherLayer = useFlightyStore((s) => s.toggleWeatherLayer);
  const setRadarOpacity = useFlightyStore((s) => s.setRadarOpacity);

  const selectedIcao24 = useFlightyStore((s) => s.selectedIcao24);
  const selectAircraft = useFlightyStore((s) => s.selectAircraft);
  const pinLiveAircraft = useFlightyStore((s) => s.pinLiveAircraft);
  const setMapCenter = useFlightyStore((s) => s.setMapCenter);
  const updateProviderConfig = useFlightyStore((s) => s.updateProviderConfig);
  const triggerMapFly = useFlightyStore((s) => s.triggerMapFly);

  const selectedAirportIcao = useFlightyStore((s) => s.selectedAirportIcao);
  const setSelectedAirportIcao = useFlightyStore((s) => s.setSelectedAirportIcao);
  const setSelectedMetarIcao = useFlightyStore((s) => s.setSelectedMetarIcao);

  const [fidsDirection, setFidsDirection] = useState<'departures' | 'arrivals'>('departures');
  const [liveLookupLoading, setLiveLookupLoading] = useState(false);
  const [liveLookupMsg, setLiveLookupMsg] = useState<string | null>(null);

  const handleWorldwideLookup = async () => {
    const q = filters.searchQuery.trim();
    if (!q || liveLookupLoading) return;
    setLiveLookupLoading(true);
    setLiveLookupMsg(null);
    try {
      const res = await searchLiveFlightWorldwide(q);
      if (res.matches.length > 0) {
        const hit = res.matches[0];
        if (useFlightyStore.getState().providerConfig.activeFlightProvider === 'simulator') {
          updateProviderConfig({ activeFlightProvider: 'live_adsb' });
        }
        pinLiveAircraft(hit);
        setMapCenter({ lat: hit.lat, lon: hit.lon });
        triggerMapFly({ center: [hit.lon, hit.lat], zoom: 6.5 });
        updateFilters({ searchQuery: '' });
      } else if (!res.providerReachable) {
        setLiveLookupMsg('Live ADS-B unreachable (check internet connection).');
      } else {
        setLiveLookupMsg(
          `No active airborne signal found for "${q.toUpperCase()}" (${res.triedTerms.slice(0, 2).join(' / ')}).`
        );
      }
    } catch {
      setLiveLookupMsg('Worldwide search error — please retry.');
    } finally {
      setLiveLookupLoading(false);
    }
  };

  const airlines = useMemo(() => {
    const map = new Map<string, string>();
    for (const ac of allAircraft) {
      if (ac.airlineIcao && !map.has(ac.airlineIcao)) {
        map.set(ac.airlineIcao, ac.airlineName);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [allAircraft]);

  const airportMetar = useMemo(
    () => weather?.metars.find((m) => m.icao === selectedAirportIcao) ?? null,
    [weather, selectedAirportIcao]
  );

  const airportBoardFlights = useMemo(() => {
    return allAircraft
      .filter((ac) =>
        fidsDirection === 'departures'
          ? ac.originIcao === selectedAirportIcao
          : ac.destinationIcao === selectedAirportIcao
      )
      .sort((a, b) =>
        fidsDirection === 'departures'
          ? a.schedule.estimatedDepUtc - b.schedule.estimatedDepUtc
          : a.schedule.estimatedArrUtc - b.schedule.estimatedArrUtc
      );
  }, [allAircraft, selectedAirportIcao, fidsDirection]);

  const toggleCategory = (cat: AircraftCategory) => {
    const exists = filters.categories.includes(cat);
    const next = exists
      ? filters.categories.filter((c) => c !== cat)
      : [...filters.categories, cat];
    if (next.length > 0) updateFilters({ categories: next });
  };

  if (!sidebarOpen) {
    return (
      <div className="absolute top-3 left-3 z-20 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="cockpit-panel flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-200 transition hover:text-cyan-300"
          title="Expand sidebar (F)"
        >
          <ChevronRight className="h-4 w-4 text-cyan-400" />
          <span>Controls</span>
          <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono-tech text-[10px] text-cyan-300">
            {filteredAircraft.length}
          </span>
        </button>
      </div>
    );
  }

  return (
    <aside
      id="map-control-sidebar"
      className="cockpit-panel absolute top-3 left-3 bottom-3 z-20 flex w-[328px] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-xl"
    >
      {/* Sidebar Tab Header */}
      <div className="flex items-center justify-between border-b border-slate-800/80 px-2.5 py-2">
        <div className="flex flex-1 items-center gap-1">
          <button
            type="button"
            onClick={() => setSidebarTab('filters')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition ${
              sidebarTab === 'filters'
                ? 'bg-cyan-500/18 text-cyan-300'
                : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            <span>Traffic</span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarTab('airports')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition ${
              sidebarTab === 'airports'
                ? 'bg-cyan-500/18 text-cyan-300'
                : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            <span>Airports</span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarTab('layers')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition ${
              sidebarTab === 'layers'
                ? 'bg-cyan-500/18 text-cyan-300'
                : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Wx & Map</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="ml-1 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
          title="Collapse sidebar so map fills viewport"
          aria-label="Collapse sidebar"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      {/* TAB 1: GLOBAL & REGIONAL TRAFFIC FILTERS */}
      {sidebarTab === 'filters' && (
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="space-y-3 overflow-y-auto p-3 border-b border-slate-800/80">
            {/* Search Input + Worldwide Live Lookup */}
            <div className="space-y-1.5">
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-500" />
                <input
                  type="text"
                  value={filters.searchQuery}
                  onChange={(e) => {
                    updateFilters({ searchQuery: e.target.value });
                    setLiveLookupMsg(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && filters.searchQuery.trim().length >= 3) {
                      void handleWorldwideLookup();
                    }
                  }}
                  placeholder="Flight # (UA123), tail, hex, route..."
                  className="w-full rounded-lg bg-[#080D17] py-1.5 pr-3 pl-8 text-xs text-slate-100 placeholder-slate-500 border border-slate-800 focus:border-cyan-500/60 focus:outline-none"
                />
              </div>
              {filters.searchQuery.trim().length >= 3 && (
                <button
                  type="button"
                  onClick={() => void handleWorldwideLookup()}
                  disabled={liveLookupLoading}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-cyan-500/18 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200 border border-cyan-500/35 transition hover:bg-cyan-500/28 disabled:opacity-60"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>
                    {liveLookupLoading
                      ? 'Searching global ADS-B...'
                      : `Track "${filters.searchQuery.trim().toUpperCase()}" Worldwide`}
                  </span>
                </button>
              )}
              {liveLookupMsg && (
                <p className="text-[10px] leading-snug text-amber-300">{liveLookupMsg}</p>
              )}
            </div>

            {/* Region Presets */}
            <div>
              <div className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <Globe className="h-3 w-3 text-cyan-400" />
                <span>Sector Jump</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {REGION_PRESETS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => triggerMapFly({ center: r.center, zoom: r.zoom, pitch: 0, bearing: 0 })}
                    className="rounded-md bg-slate-900/90 px-2 py-1 text-[10px] font-medium text-slate-300 border border-slate-800 transition hover:border-cyan-500/40 hover:text-cyan-300"
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Aircraft Category Toggles */}
            <div>
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Aircraft Category
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {ALL_CATEGORIES.map((cat) => {
                  const active = filters.categories.includes(cat);
                  const col = getCategoryColor(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-medium border transition ${
                        active
                          ? 'bg-slate-800/80 text-slate-100 border-slate-700'
                          : 'bg-slate-950/40 text-slate-500 border-slate-800/60'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: active ? col : '#475569' }}
                      />
                      <span className="truncate">{getCategoryLabel(cat)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Airline + Squawk Filter */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Airline
                </label>
                <select
                  value={filters.airlineIcao}
                  onChange={(e) => updateFilters({ airlineIcao: e.target.value })}
                  className="mt-1 w-full rounded-lg bg-[#080D17] px-2 py-1.5 text-xs text-slate-200 border border-slate-800 focus:border-cyan-500/60 focus:outline-none"
                >
                  <option value="">All Operators</option>
                  {airlines.map(([icao, name]) => (
                    <option key={icao} value={icao}>
                      {icao} · {name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Squawk Code
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={filters.squawkFilter}
                  onChange={(e) => updateFilters({ squawkFilter: e.target.value })}
                  placeholder="e.g. 7700"
                  className="mt-1 w-full rounded-lg bg-[#080D17] px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 placeholder-slate-600 border border-slate-800 focus:border-cyan-500/60 focus:outline-none"
                />
              </div>
            </div>

            {/* Altitude & Speed Band Sliders */}
            <div className="space-y-2.5">
              <div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-semibold uppercase tracking-wider text-slate-400">
                    Min Altitude
                  </span>
                  <span className="font-mono-tech text-cyan-300">
                    {formatFlightLevel(filters.minAltitudeFt)} –{' '}
                    {formatFlightLevel(filters.maxAltitudeFt)}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={45000}
                    step={2000}
                    value={filters.minAltitudeFt}
                    onChange={(e) =>
                      updateFilters({
                        minAltitudeFt: Math.min(
                          Number(e.target.value),
                          filters.maxAltitudeFt - 2000
                        ),
                      })
                    }
                    className="cockpit-range w-full"
                    aria-label="Minimum altitude filter"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-semibold uppercase tracking-wider text-slate-400">
                    Min Groundspeed
                  </span>
                  <span className="font-mono-tech text-emerald-300">
                    {filters.minSpeedKts} – {filters.maxSpeedKts} kt
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={600}
                  step={25}
                  value={filters.minSpeedKts}
                  onChange={(e) =>
                    updateFilters({ minSpeedKts: Number(e.target.value) })
                  }
                  className="cockpit-range mt-1.5 w-full"
                  aria-label="Minimum groundspeed filter"
                />
              </div>
            </div>

            {/* Emergency Squawk Filter + Reset */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => updateFilters({ emergencyOnly: !filters.emergencyOnly })}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition ${
                  filters.emergencyOnly
                    ? 'bg-red-500/20 text-red-300 border-red-500/45'
                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-red-500/35'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
                <span>7500/7600/7700 Only</span>
              </button>
              <button
                type="button"
                onClick={resetFilters}
                className="flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-400 border border-slate-800 hover:text-slate-200"
                title="Reset all filters"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>
          </div>

          {/* Matching Live Flights List */}
          <div className="flex items-center justify-between px-3 py-2 text-[10px] uppercase tracking-wider text-slate-400 bg-slate-950/40">
            <span>Active Tracks</span>
            <span className="font-mono-tech text-cyan-300">
              {filteredAircraft.length} / {allAircraft.length}
            </span>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
            {filteredAircraft.map((ac) => {
              const selected = ac.icao24 === selectedIcao24;
              const emerg = isEmergencySquawk(ac.squawk);
              return (
                <button
                  key={ac.icao24}
                  type="button"
                  onClick={() => {
                    selectAircraft(ac.icao24);
                    triggerMapFly({ center: [ac.lon, ac.lat], zoom: 5.2 });
                  }}
                  className={`flex w-full items-center justify-between px-3 py-2 text-left transition ${
                    selected
                      ? 'bg-cyan-500/14'
                      : emerg
                      ? 'bg-red-500/10 hover:bg-red-500/18'
                      : 'hover:bg-slate-800/50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{
                          backgroundColor: emerg
                            ? '#EF4444'
                            : getCategoryColor(ac.category),
                        }}
                      />
                      <span className="font-mono-tech text-xs font-bold text-slate-100">
                        {ac.callsign}
                      </span>
                      <span className="font-mono-tech text-[10px] text-slate-500">
                        {ac.aircraftTypeCode}
                      </span>
                      {emerg && (
                        <span className="rounded bg-red-500/25 px-1 font-mono-tech text-[9px] font-bold text-red-300">
                          {ac.squawk}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-slate-400">
                      {ac.originIata} → {ac.destinationIata} · {ac.airlineName}
                    </div>
                  </div>
                  <div className="text-right font-mono-tech shrink-0 pl-2">
                    <div className="text-[11px] font-semibold text-cyan-300">
                      {formatFlightLevel(ac.altitudeFt)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {ac.groundSpeedKts} kt
                    </div>
                  </div>
                </button>
              );
            })}
            {filteredAircraft.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-500">
                No aircraft match the current filters.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: AIRPORT ARRIVALS / DEPARTURES BOARD (FIDS) */}
      {sidebarTab === 'airports' && (
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="space-y-2.5 p-3 border-b border-slate-800/80">
            <select
              value={selectedAirportIcao}
              onChange={(e) => {
                const icao = e.target.value;
                setSelectedAirportIcao(icao);
                const ap = AIRPORTS.find((a) => a.icao === icao);
                if (ap) {
                  triggerMapFly({ center: [ap.lon, ap.lat], zoom: 6.2 });
                }
              }}
              className="w-full rounded-lg bg-[#080D17] px-2.5 py-2 text-xs font-medium text-slate-100 border border-slate-800 focus:border-cyan-500/60 focus:outline-none"
            >
              {AIRPORTS.map((ap) => (
                <option key={ap.icao} value={ap.icao}>
                  {ap.iata} / {ap.icao} — {ap.city} ({ap.country})
                </option>
              ))}
            </select>

            {/* Airport METAR Quick Card */}
            {airportMetar && (
              <button
                type="button"
                onClick={() => setSelectedMetarIcao(airportMetar.icao)}
                className="cockpit-subpanel flex w-full items-center justify-between rounded-lg p-2.5 text-left transition hover:border-cyan-500/40"
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="rounded px-1.5 py-0.5 font-mono-tech text-[10px] font-bold"
                      style={{
                        backgroundColor: `${getFlightCategoryWxColor(airportMetar.flightCategory)}22`,
                        color: getFlightCategoryWxColor(airportMetar.flightCategory),
                      }}
                    >
                      {airportMetar.flightCategory}
                    </span>
                    <span className="font-mono-tech text-[11px] text-slate-200">
                      {airportMetar.windDirDeg === 'VRB'
                        ? 'VRB'
                        : `${airportMetar.windDirDeg}°`}
                      /{airportMetar.windSpeedKts}kt · {airportMetar.tempC}°C
                    </span>
                  </div>
                  <div className="mt-1 font-mono-tech text-[10px] text-slate-400">
                    Click for full METAR & TAF decode
                  </div>
                </div>
                <CloudRain className="h-4 w-4 text-cyan-400 shrink-0" />
              </button>
            )}

            {/* Departures / Arrivals Switch */}
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#080D17] p-1 border border-slate-800">
              <button
                type="button"
                onClick={() => setFidsDirection('departures')}
                className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition ${
                  fidsDirection === 'departures'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <PlaneTakeoff className="h-3.5 w-3.5" />
                Departures
              </button>
              <button
                type="button"
                onClick={() => setFidsDirection('arrivals')}
                className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition ${
                  fidsDirection === 'arrivals'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <PlaneLanding className="h-3.5 w-3.5" />
                Arrivals
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
            {airportBoardFlights.map((ac) => (
              <button
                key={ac.icao24}
                type="button"
                onClick={() => {
                  selectAircraft(ac.icao24);
                  triggerMapFly({ center: [ac.lon, ac.lat], zoom: 5.5 });
                }}
                className="flex w-full items-center justify-between px-3 py-2.5 text-left transition hover:bg-slate-800/50"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tech text-xs font-bold text-slate-100">
                      {ac.callsign}
                    </span>
                    <span className="font-mono-tech text-[10px] text-cyan-300">
                      {fidsDirection === 'departures'
                        ? `→ ${ac.destinationIata}`
                        : `← ${ac.originIata}`}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    {ac.airlineName} · {ac.aircraftTypeCode}
                  </div>
                </div>
                <div className="text-right font-mono-tech">
                  <div className="text-[11px] font-semibold text-slate-100">
                    {formatUtcTime(
                      fidsDirection === 'departures'
                        ? ac.schedule.estimatedDepUtc
                        : ac.schedule.estimatedArrUtc
                    )}
                  </div>
                  <div className="text-[10px] text-emerald-400">{ac.phase}</div>
                </div>
              </button>
            ))}
            {airportBoardFlights.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-500">
                No tracked {fidsDirection} currently active for {selectedAirportIcao}.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: BASEMAP & AVIATION WEATHER LAYERS */}
      {sidebarTab === 'layers' && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          {/* Tile Layer Switcher */}
          <div>
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Basemap Chart Style
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'dark', label: 'Dark Glass' },
                  { id: 'satellite', label: 'Satellite' },
                  { id: 'aviation', label: 'IFR Chart' },
                ] as { id: MapStyleMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMapStyle(m.id)}
                  className={`rounded-lg py-2 text-xs font-medium border transition ${
                    mapStyle === m.id
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Marker Coloring & Labels */}
          <div className="cockpit-subpanel rounded-xl p-3 space-y-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Aircraft Symbology
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setMarkerColorMode('altitude')}
                className={`rounded-md py-1.5 text-xs font-medium transition ${
                  markerColorMode === 'altitude'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
              >
                Color by Altitude
              </button>
              <button
                type="button"
                onClick={() => setMarkerColorMode('category')}
                className={`rounded-md py-1.5 text-xs font-medium transition ${
                  markerColorMode === 'category'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
              >
                Color by Type
              </button>
            </div>
            <label className="flex cursor-pointer items-center justify-between pt-1 text-xs text-slate-200">
              <span>Show Callsign & FL Labels</span>
              <input
                type="checkbox"
                checked={showCallsignLabels}
                onChange={(e) => setShowCallsignLabels(e.target.checked)}
                className="h-4 w-4 accent-cyan-400"
              />
            </label>
          </div>

          {/* Aviation Weather Overlays */}
          <div className="cockpit-subpanel rounded-xl p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <Wind className="h-3.5 w-3.5 text-cyan-400" />
                Aviation Weather Layers
              </span>
              <span className="font-mono-tech text-[9px] text-emerald-400">
                {weather?.sourceLabel.includes('NOAA') ? 'NOAA LIVE' : 'WX READY'}
              </span>
            </div>

            {(
              [
                { key: 'precipitationRadar', label: 'Precipitation Radar (NEXRAD / RainViewer)' },
                { key: 'cloudCover', label: 'IR Cloud Cover Deck' },
                { key: 'jetStreams', label: 'Upper-Air Jet Streams (FL340)' },
                { key: 'windBarbs', label: 'Wind Barbs (FL340 Knots)' },
                { key: 'sigmets', label: 'SIGMETs & AIRMETs (Hazards)' },
                { key: 'metarStations', label: 'Airport METAR / TAF Pins' },
                { key: 'airspaceOverlays', label: 'Aeronautical Lat/Lon Graticule' },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="flex cursor-pointer items-center justify-between rounded-md px-1.5 py-1 text-xs text-slate-200 hover:bg-slate-800/50"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={weatherLayers[item.key]}
                  onChange={() => toggleWeatherLayer(item.key)}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
            ))}

            {weatherLayers.precipitationRadar && (
              <div className="pt-1.5 border-t border-slate-800">
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span>Radar Opacity</span>
                  <span className="font-mono-tech text-cyan-300">
                    {Math.round(weatherLayers.radarOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={0.95}
                  step={0.05}
                  value={weatherLayers.radarOpacity}
                  onChange={(e) => setRadarOpacity(Number(e.target.value))}
                  className="cockpit-range mt-1.5 w-full"
                />
              </div>
            )}
          </div>

          {/* METAR Legend */}
          <div className="cockpit-subpanel rounded-xl p-3">
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              METAR Flight Category Legend
            </div>
            <div className="grid grid-cols-4 gap-1.5 font-mono-tech text-[10px]">
              <div className="flex items-center gap-1.5 text-emerald-400">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                VFR
              </div>
              <div className="flex items-center gap-1.5 text-sky-400">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
                MVFR
              </div>
              <div className="flex items-center gap-1.5 text-red-400">
                <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                IFR
              </div>
              <div className="flex items-center gap-1.5 text-amber-400">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                LIFR
              </div>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
