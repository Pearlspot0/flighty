import {
  AlertCircle,
  Building2,
  CloudRain,
  Gauge,
  Globe,
  Loader2,
  MessageSquareText,
  Plane,
  Search,
  Settings2,
  Video,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildFlightSearchCandidates } from '../../data/airlines';
import { AIRPORTS } from '../../data/airports';
import { searchLiveFlightWorldwide } from '../../services/providers/flight/liveAdsbProvider';
import { useFlightyStore } from '../../store/useFlightyStore';
import type { AircraftState } from '../../types/aviation';
import { formatFlightLevel, isEmergencySquawk } from '../../utils/aviation';

interface CommandPaletteProps {
  allAircraft: AircraftState[];
}

interface PaletteItem {
  id: string;
  group: 'Live Search' | 'Flights' | 'Airports' | 'Actions';
  title: string;
  subtitle: string;
  badge?: string;
  isEmergency?: boolean;
  onSelect: () => void;
}

export function CommandPalette({ allAircraft }: CommandPaletteProps) {
  const open = useFlightyStore((s) => s.commandPaletteOpen);
  const setOpen = useFlightyStore((s) => s.setCommandPaletteOpen);
  const selectAircraft = useFlightyStore((s) => s.selectAircraft);
  const pinLiveAircraft = useFlightyStore((s) => s.pinLiveAircraft);
  const setMapCenter = useFlightyStore((s) => s.setMapCenter);
  const setActiveView = useFlightyStore((s) => s.setActiveView);
  const triggerMapFly = useFlightyStore((s) => s.triggerMapFly);
  const setSelectedAirportIcao = useFlightyStore((s) => s.setSelectedAirportIcao);
  const setSidebarTab = useFlightyStore((s) => s.setSidebarTab);
  const toggleWeatherLayer = useFlightyStore((s) => s.toggleWeatherLayer);
  const setIs3DChaseMode = useFlightyStore((s) => s.setIs3DChaseMode);
  const is3DChaseMode = useFlightyStore((s) => s.is3DChaseMode);
  const setSettingsOpen = useFlightyStore((s) => s.setSettingsOpen);
  const updateProviderConfig = useFlightyStore((s) => s.updateProviderConfig);

  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const [searchingLive, setSearchingLive] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const closePalette = useCallback(() => {
    setQuery('');
    setCursor(0);
    setLiveError(null);
    setSearchingLive(false);
    setOpen(false);
  }, [setOpen]);

  useEffect(() => {
    if (open) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 20);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [open]);

  const handleGlobalLiveSearch = useCallback(
    async (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed || searchingLive) return;

      setSearchingLive(true);
      setLiveError(null);
      try {
        const result = await searchLiveFlightWorldwide(trimmed);
        if (result.matches.length > 0) {
          const hit = result.matches[0];
          // Ensure live ADS-B provider is active so the pinned flight refreshes continuously
          if (useFlightyStore.getState().providerConfig.activeFlightProvider === 'simulator') {
            updateProviderConfig({ activeFlightProvider: 'live_adsb' });
          }
          pinLiveAircraft(hit);
          setMapCenter({ lat: hit.lat, lon: hit.lon });
          setActiveView('map');
          triggerMapFly({ center: [hit.lon, hit.lat], zoom: 6.5 });
          closePalette();
        } else if (!result.providerReachable) {
          setLiveError(
            'Could not reach live ADS-B servers (check internet connection or network proxy).'
          );
        } else {
          const tried = result.triedTerms.slice(0, 3).join(', ');
          setLiveError(
            `No airborne ADS-B transponder found right now for "${trimmed}" (checked ${tried}). Verify the flight is currently in the air or try its tail number.`
          );
        }
      } catch {
        setLiveError('Live global search failed — please check connectivity and try again.');
      } finally {
        setSearchingLive(false);
      }
    },
    [
      searchingLive,
      updateProviderConfig,
      pinLiveAircraft,
      setMapCenter,
      setActiveView,
      triggerMapFly,
      closePalette,
    ]
  );

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [];

    // 0. Always offer Instant Worldwide Live ADS-B Flight Lookup when typing a flight number / tail / hex
    if (query.trim().length >= 3) {
      const candidates = buildFlightSearchCandidates(query);
      const previewCode = candidates.callsigns[0] || query.trim().toUpperCase();
      list.push({
        id: 'live-worldwide-lookup',
        group: 'Live Search',
        title: `Track "${query.trim().toUpperCase()}" Live Worldwide`,
        subtitle: `Query global real-time ADS-B (${previewCode} / tail / hex) via ADSB.lol & Airplanes.live`,
        badge: searchingLive ? 'Searching...' : 'LIVE ADS-B',
        onSelect: () => {
          void handleGlobalLiveSearch(query);
        },
      });
    }

    // 1. Matching Currently Loaded Flights (supports IATA->ICAO match too!)
    const expanded = q ? buildFlightSearchCandidates(query).callsigns.map((c) => c.toLowerCase()) : [];
    const flightMatches = allAircraft
      .filter((ac) => {
        if (!q) return true;
        const hay = `${ac.callsign} ${ac.registration} ${ac.icao24} ${ac.airlineName} ${ac.aircraftModel} ${ac.originIata} ${ac.destinationIata} ${ac.squawk}`.toLowerCase();
        if (hay.includes(q)) return true;
        return expanded.some((cand) => ac.callsign.toLowerCase().includes(cand));
      })
      .slice(0, q ? 8 : 5);

    for (const ac of flightMatches) {
      list.push({
        id: `fl-${ac.icao24}`,
        group: 'Flights',
        title: `${ac.callsign} (${ac.registration})`,
        subtitle: `${ac.airlineName} · ${ac.originIata} → ${ac.destinationIata} · ${ac.aircraftModel}`,
        badge: isEmergencySquawk(ac.squawk)
          ? `SQK ${ac.squawk}`
          : `${formatFlightLevel(ac.altitudeFt)} · ${ac.groundSpeedKts}kt`,
        isEmergency: isEmergencySquawk(ac.squawk),
        onSelect: () => {
          selectAircraft(ac.icao24);
          setActiveView('map');
          triggerMapFly({ center: [ac.lon, ac.lat], zoom: 6.0 });
          closePalette();
        },
      });
    }

    // 2. Matching Airports
    const airportMatches = AIRPORTS.filter((ap) => {
      if (!q) return ['KJFK', 'KSFO', 'KLAX', 'EGLL'].includes(ap.icao);
      return `${ap.icao} ${ap.iata} ${ap.name} ${ap.city} ${ap.country}`
        .toLowerCase()
        .includes(q);
    }).slice(0, 5);

    for (const ap of airportMatches) {
      list.push({
        id: `ap-${ap.icao}`,
        group: 'Airports',
        title: `${ap.iata} / ${ap.icao} — ${ap.city}`,
        subtitle: `${ap.name} (${ap.country}) · Load live traffic around airport`,
        badge: 'Airport',
        onSelect: () => {
          setSelectedAirportIcao(ap.icao);
          setMapCenter({ lat: ap.lat, lon: ap.lon });
          setActiveView('map');
          setSidebarTab('airports');
          triggerMapFly({ center: [ap.lon, ap.lat], zoom: 6.4 });
          closePalette();
        },
      });
    }

    // 3. Quick Cockpit Actions
    const actions: PaletteItem[] = [
      {
        id: 'act-fd',
        group: 'Actions',
        title: 'Open FlightDeck EFB & PFD',
        subtitle: 'Switch to split-screen cockpit attitude, tapes, and live telemetry charts',
        badge: 'Key D',
        onSelect: () => {
          setActiveView('flightdeck');
          closePalette();
        },
      },
      {
        id: 'act-acars',
        group: 'Actions',
        title: 'Open ACARS / CPDLC Datalink Stream',
        subtitle: 'Inspect decoded OOOI, weather, maintenance faults, and route clearances',
        badge: 'Key A',
        onSelect: () => {
          setActiveView('acars');
          closePalette();
        },
      },
      {
        id: 'act-radar',
        group: 'Actions',
        title: 'Toggle Precipitation Weather Radar',
        subtitle: 'Overlay live NEXRAD / RainViewer radar reflectivity on global map',
        badge: 'Wx Layer',
        onSelect: () => {
          toggleWeatherLayer('precipitationRadar');
          setActiveView('map');
          closePalette();
        },
      },
      {
        id: 'act-3d',
        group: 'Actions',
        title: `${is3DChaseMode ? 'Disable' : 'Enable'} 3D Flight Chase Camera`,
        subtitle: 'Pitch map to 62° and lock bearing behind selected aircraft',
        badge: 'Key 3',
        onSelect: () => {
          setIs3DChaseMode(!is3DChaseMode);
          setActiveView('map');
          closePalette();
        },
      },
      {
        id: 'act-settings',
        group: 'Actions',
        title: 'Configure Data Providers & Local readsb Feeder',
        subtitle: 'Switch Live Global ADS-B, OpenSky, FR24, local readsb, or Demo Simulator',
        badge: 'Settings',
        onSelect: () => {
          closePalette();
          setSettingsOpen(true);
        },
      },
    ];

    for (const act of actions) {
      if (!q || `${act.title} ${act.subtitle}`.toLowerCase().includes(q)) {
        list.push(act);
      }
    }

    return list;
  }, [
    allAircraft,
    query,
    searchingLive,
    handleGlobalLiveSearch,
    selectAircraft,
    setActiveView,
    triggerMapFly,
    closePalette,
    setSelectedAirportIcao,
    setMapCenter,
    setSidebarTab,
    toggleWeatherLayer,
    is3DChaseMode,
    setIs3DChaseMode,
    setSettingsOpen,
  ]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => (items.length > 0 ? (c + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => (items.length > 0 ? (c - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[cursor]) {
      e.preventDefault();
      items[cursor].onSelect();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-[10vh] px-4 backdrop-blur-xs"
      onClick={() => closePalette()}
    >
      <div
        className="cockpit-panel w-full max-w-xl overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-slate-800 px-4 py-3">
          {searchingLive ? (
            <Loader2 className="h-4 w-4 animate-spin text-cyan-400 shrink-0" />
          ) : (
            <Search className="h-4 w-4 text-cyan-400 shrink-0" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLiveError(null);
              setCursor(0);
            }}
            placeholder="Flight # (UA123, DL45, WN200), tail (N12345), airport..."
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => closePalette()}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {liveError && (
          <div className="flex items-start gap-2 border-b border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>{liveError}</span>
          </div>
        )}

        <div className="max-h-[420px] overflow-y-auto p-2 space-y-1">
          {items.map((item, idx) => {
            const active = idx === cursor;
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setCursor(idx)}
                onClick={item.onSelect}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                  item.group === 'Live Search'
                    ? active
                      ? 'bg-cyan-500/25 border border-cyan-400/40'
                      : 'bg-cyan-500/12 border border-cyan-500/25'
                    : active
                    ? 'bg-cyan-500/16'
                    : 'hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 border border-slate-800">
                    {item.group === 'Live Search' ? (
                      <Globe className="h-3.5 w-3.5 text-cyan-300" />
                    ) : item.group === 'Flights' ? (
                      <Plane className="h-3.5 w-3.5 text-cyan-400" />
                    ) : item.group === 'Airports' ? (
                      <Building2 className="h-3.5 w-3.5 text-emerald-400" />
                    ) : item.id === 'act-fd' ? (
                      <Gauge className="h-3.5 w-3.5 text-cyan-400" />
                    ) : item.id === 'act-acars' ? (
                      <MessageSquareText className="h-3.5 w-3.5 text-emerald-400" />
                    ) : item.id === 'act-radar' ? (
                      <CloudRain className="h-3.5 w-3.5 text-sky-400" />
                    ) : item.id === 'act-3d' ? (
                      <Video className="h-3.5 w-3.5 text-amber-400" />
                    ) : (
                      <Settings2 className="h-3.5 w-3.5 text-slate-300" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-100">
                      {item.title}
                    </div>
                    <div className="truncate text-[11px] text-slate-400">
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                {item.badge && (
                  <span
                    className={`shrink-0 rounded px-2 py-0.5 font-mono-tech text-[10px] font-semibold ${
                      item.isEmergency
                        ? 'bg-red-500/20 text-red-300'
                        : item.group === 'Live Search'
                        ? 'bg-cyan-500/25 text-cyan-200'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
          {items.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-500">
              Type any flight number (e.g. UA123, DL45, WN200) or tail number to search live worldwide.
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 px-4 py-2 text-[10px] text-slate-500 font-mono-tech">
          <span>↑↓ Navigate · ↵ Track Worldwide · ESC Close</span>
          <span>Flighty Live Search</span>
        </div>
      </div>
    </div>
  );
}
