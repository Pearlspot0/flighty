import {
  AlertTriangle,
  Bell,
  Database,
  Gauge,
  Keyboard,
  Map as MapIcon,
  MessageSquareText,
  Radio,
  Search,
  Settings2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useFlightyStore } from '../../store/useFlightyStore';
import type { ActiveView, AircraftState } from '../../types/aviation';
import { formatUtcTimeWithSec, isEmergencySquawk } from '../../utils/aviation';

interface TopBarProps {
  allAircraft: AircraftState[];
  providerLabel: string;
  isFallback: boolean;
  acarsCount: number;
}

const NAV_TABS: { id: ActiveView; label: string; shortcut: string; icon: typeof MapIcon }[] = [
  { id: 'map', label: 'Live Map', shortcut: 'M', icon: MapIcon },
  { id: 'flightdeck', label: 'FlightDeck', shortcut: 'D', icon: Gauge },
  { id: 'acars', label: 'ACARS Feed', shortcut: 'A', icon: MessageSquareText },
  { id: 'fleet', label: 'Fleet DB', shortcut: 'B', icon: Database },
];

export function TopBar({
  allAircraft,
  providerLabel,
  isFallback,
  acarsCount,
}: TopBarProps) {
  const activeView = useFlightyStore((s) => s.activeView);
  const setActiveView = useFlightyStore((s) => s.setActiveView);
  const setCommandPaletteOpen = useFlightyStore((s) => s.setCommandPaletteOpen);
  const setSettingsOpen = useFlightyStore((s) => s.setSettingsOpen);
  const setAlertsOpen = useFlightyStore((s) => s.setAlertsOpen);
  const setShortcutsOpen = useFlightyStore((s) => s.setShortcutsOpen);
  const triggeredAlerts = useFlightyStore((s) => s.triggeredAlerts);
  const selectAircraft = useFlightyStore((s) => s.selectAircraft);
  const triggerMapFly = useFlightyStore((s) => s.triggerMapFly);

  const [utcNow, setUtcNow] = useState(() => formatUtcTimeWithSec(Date.now()));

  useEffect(() => {
    const id = window.setInterval(() => {
      setUtcNow(formatUtcTimeWithSec(Date.now()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const emergencyFlights = allAircraft.filter((a) => isEmergencySquawk(a.squawk));
  const unreadAlerts = triggeredAlerts.filter((a) => !a.acknowledged).length;

  return (
    <header className="pt-safe px-safe z-30 shrink-0 border-b border-slate-800/90 bg-[#0B0F19]">
      <div className="flex h-12 items-center justify-between gap-2 px-3">
        {/* Left: Brand & View Navigation */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setActiveView('map')}
            className="flex items-center gap-2 shrink-0 group"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/15 border border-cyan-500/30">
              <Radio className="h-4 w-4 text-cyan-400" />
            </div>
            <div className="flex flex-col text-left leading-none">
              <span className="text-xs font-bold tracking-tight text-slate-100">
                Flighty
              </span>
              <span className="hidden sm:inline text-[9px] font-mono-tech uppercase tracking-widest text-slate-500">
                ADS-B · EFB · ACARS
              </span>
            </div>
          </button>

        <nav className="flex items-center gap-1" aria-label="Primary Views">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                id={`nav-tab-${tab.id}`}
                type="button"
                onClick={() => setActiveView(tab.id)}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-cyan-500/18 text-cyan-300'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{tab.label}</span>
                {tab.id === 'acars' && acarsCount > 0 && (
                  <span className="hidden lg:inline rounded bg-slate-800 px-1 font-mono-tech text-[9px] text-emerald-400">
                    {acarsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Center: Quick Command Search (Cmd/Ctrl+K) */}
      <button
        id="quick-search-trigger"
        type="button"
        onClick={() => setCommandPaletteOpen(true)}
        className="hidden lg:flex w-64 xl:w-80 items-center justify-between rounded-lg bg-[#111827] px-3 py-1.5 text-xs text-slate-400 border border-slate-800 transition hover:border-cyan-500/40 hover:text-slate-200"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="h-3.5 w-3.5 text-slate-500" />
          <span>Search flight, tail, airport, action...</span>
        </span>
        <kbd className="rounded bg-slate-900 px-1.5 py-0.5 font-mono-tech text-[10px] text-slate-400 border border-slate-700">
          ⌘K
        </kbd>
      </button>

      {/* Right: Emergency Badge, Provider Status, Alerts, UTC Clock */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Mobile search icon */}
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          aria-label="Quick search"
        >
          <Search className="h-4 w-4" />
        </button>

        {/* Active Emergency Squawk Pill */}
        {emergencyFlights.length > 0 && (
          <button
            type="button"
            onClick={() => {
              const target = emergencyFlights[0];
              selectAircraft(target.icao24);
              setActiveView('map');
              triggerMapFly({ center: [target.lon, target.lat], zoom: 5.8 });
            }}
            className="flex items-center gap-1 rounded-lg bg-red-500/18 px-2 py-1 text-[11px] font-mono-tech font-bold text-red-300 border border-red-500/40 transition hover:bg-red-500/28 shrink-0"
            title="Jump to active emergency squawk aircraft"
          >
            <AlertTriangle className="h-3.5 w-3.5 text-red-400 animate-pulse" />
            <span>
              {emergencyFlights[0].squawk}
              <span className="hidden sm:inline"> · {emergencyFlights[0].callsign}</span>
            </span>
          </button>
        )}

        {/* Data Provider Status Pill */}
        <button
          id="provider-settings-btn"
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="flex items-center gap-2 rounded-lg bg-[#111827] px-2.5 py-1.5 text-[11px] font-mono-tech border border-slate-800 transition hover:border-cyan-500/40"
          title="Configure ADS-B / ACARS / Weather data providers"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isFallback ? 'bg-amber-400' : 'bg-emerald-400'
            }`}
          />
          <span className="hidden sm:inline max-w-[140px] truncate text-slate-200">
            {providerLabel}
          </span>
          <span className="text-cyan-400 font-semibold">{allAircraft.length}</span>
          <Settings2 className="h-3 w-3 text-slate-500" />
        </button>

        {/* Alerts Trigger */}
        <button
          id="alerts-drawer-btn"
          type="button"
          onClick={() => setAlertsOpen(true)}
          className="relative rounded-lg bg-[#111827] p-1.5 text-slate-300 border border-slate-800 transition hover:border-amber-500/40 hover:text-amber-300"
          title="Alerting Engine & Geofences"
          aria-label="Open alerts"
        >
          <Bell className="h-4 w-4" />
          {unreadAlerts > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 font-mono-tech text-[9px] font-bold text-white">
              {unreadAlerts > 9 ? '9+' : unreadAlerts}
            </span>
          )}
        </button>

        {/* Shortcuts Help */}
        <button
          type="button"
          onClick={() => setShortcutsOpen(true)}
          className="hidden sm:flex rounded-lg bg-[#111827] p-1.5 text-slate-400 border border-slate-800 transition hover:text-slate-100"
          title="Keyboard Shortcuts (?)"
          aria-label="Keyboard shortcuts"
        >
          <Keyboard className="h-4 w-4" />
        </button>

        {/* Live UTC Zulu Clock */}
        <div
          className="hidden xl:flex items-center gap-1.5 rounded-lg bg-[#080D17] px-2.5 py-1 font-mono-tech text-xs font-semibold text-cyan-300 border border-slate-800"
          title="Coordinated Universal Time (Zulu)"
        >
          <span>{utcNow}</span>
        </div>
      </div>
      </div>
    </header>
  );
}
