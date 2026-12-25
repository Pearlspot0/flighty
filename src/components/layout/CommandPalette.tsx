import {
  Building2,
  CloudRain,
  Gauge,
  MessageSquareText,
  Plane,
  Search,
  Settings2,
  Video,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AIRPORTS } from '../../data/airports';
import { useFlightyStore } from '../../store/useFlightyStore';
import type { AircraftState } from '../../types/aviation';
import { formatFlightLevel, isEmergencySquawk } from '../../utils/aviation';

interface CommandPaletteProps {
  allAircraft: AircraftState[];
}

interface PaletteItem {
  id: string;
  group: 'Flights' | 'Airports' | 'Actions';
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
  const setActiveView = useFlightyStore((s) => s.setActiveView);
  const triggerMapFly = useFlightyStore((s) => s.triggerMapFly);
  const setSelectedAirportIcao = useFlightyStore((s) => s.setSelectedAirportIcao);
  const setSidebarTab = useFlightyStore((s) => s.setSidebarTab);
  const toggleWeatherLayer = useFlightyStore((s) => s.toggleWeatherLayer);
  const setIs3DChaseMode = useFlightyStore((s) => s.setIs3DChaseMode);
  const is3DChaseMode = useFlightyStore((s) => s.is3DChaseMode);
  const setSettingsOpen = useFlightyStore((s) => s.setSettingsOpen);

  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const closePalette = useCallback(() => {
    setQuery('');
    setCursor(0);
    setOpen(false);
  }, [setOpen]);

  useEffect(() => {
    if (open) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 20);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [];

    // 1. Matching Flights
    const flightMatches = allAircraft
      .filter((ac) => {
        if (!q) return true;
        return `${ac.callsign} ${ac.registration} ${ac.icao24} ${ac.airlineName} ${ac.aircraftModel} ${ac.originIata} ${ac.destinationIata} ${ac.squawk}`
          .toLowerCase()
          .includes(q);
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
          triggerMapFly({ center: [ac.lon, ac.lat], zoom: 5.8 });
          closePalette();
        },
      });
    }

    // 2. Matching Airports
    const airportMatches = AIRPORTS.filter((ap) => {
      if (!q) return ['KJFK', 'KSFO', 'EGLL', 'OMDB'].includes(ap.icao);
      return `${ap.icao} ${ap.iata} ${ap.name} ${ap.city} ${ap.country}`
        .toLowerCase()
        .includes(q);
    }).slice(0, 5);

    for (const ap of airportMatches) {
      list.push({
        id: `ap-${ap.icao}`,
        group: 'Airports',
        title: `${ap.iata} / ${ap.icao} — ${ap.city}`,
        subtitle: `${ap.name} (${ap.country}) · Elev ${ap.elevationFt} ft`,
        badge: 'FIDS Board',
        onSelect: () => {
          setSelectedAirportIcao(ap.icao);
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
        subtitle: 'Switch OpenSky, FR24, local dump1090/readsb, or polling interval',
        badge: 'Settings',
        onSelect: () => {
          closePalette();
          setSettingsOpen(true);
        },
      },
    ];

    for (const act of actions) {
      if (
        !q ||
        `${act.title} ${act.subtitle}`.toLowerCase().includes(q)
      ) {
        list.push(act);
      }
    }

    return list;
  }, [
    allAircraft,
    query,
    selectAircraft,
    setActiveView,
    triggerMapFly,
    closePalette,
    setSelectedAirportIcao,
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
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-[12vh] px-4 backdrop-blur-xs"
      onClick={() => closePalette()}
    >
      <div
        className="cockpit-panel w-full max-w-xl overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-slate-800 px-4 py-3">
          <Search className="h-4 w-4 text-cyan-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
            placeholder="Jump to callsign, registration, squawk, airport, or cockpit action..."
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
                  active ? 'bg-cyan-500/16' : 'hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 border border-slate-800">
                    {item.group === 'Flights' ? (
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
              No matching flights, airports, or commands.
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 px-4 py-2 text-[10px] text-slate-500 font-mono-tech">
          <span>↑↓ Navigate · ↵ Select · ESC Close</span>
          <span>Flighty Command Palette</span>
        </div>
      </div>
    </div>
  );
}
