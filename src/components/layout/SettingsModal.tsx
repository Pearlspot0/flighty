import { CheckCircle2, Radio, Server, Sliders, X } from 'lucide-react';
import { useFlightyStore } from '../../store/useFlightyStore';
import type { AcarsProviderId, FlightProviderId } from '../../types/aviation';

const FLIGHT_PROVIDER_OPTIONS: {
  id: FlightProviderId;
  title: string;
  subtitle: string;
}[] = [
  {
    id: 'live_adsb',
    title: 'Live Global ADS-B (Free · Default)',
    subtitle: 'Real airborne flights via ADSB.lol + Airplanes.live + adsb.fi — zero API key required',
  },
  {
    id: 'opensky',
    title: 'OpenSky Network API',
    subtitle: 'Crowd-sourced global ADS-B REST API (anonymous or OPENSKY_USER/PASS)',
  },
  {
    id: 'readsb',
    title: 'Local readsb / dump1090 / ADSB.lol',
    subtitle: 'Direct LAN aircraft.json feeder (http://<host>:8080/data/aircraft.json)',
  },
  {
    id: 'fr24',
    title: 'Flightradar24 Commercial API',
    subtitle: 'Live global positions via FR24_API_KEY',
  },
  {
    id: 'simulator',
    title: 'Built-in Demo Simulator',
    subtitle: 'Offline demo mode with 70+ simulated great-circle tracks & replay',
  },
];

const POLL_PRESETS = [2000, 3000, 5000, 10000, 15000, 30000];

export function SettingsModal() {
  const open = useFlightyStore((s) => s.settingsOpen);
  const setOpen = useFlightyStore((s) => s.setSettingsOpen);
  const config = useFlightyStore((s) => s.providerConfig);
  const updateConfig = useFlightyStore((s) => s.updateProviderConfig);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      onClick={() => setOpen(false)}
    >
      <div
        className="cockpit-panel flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Server className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                Data Providers & Pluggable Telemetry Adapters
              </h2>
              <p className="text-[11px] text-slate-400">
                Swap ADS-B, ACARS, and local receiver feeds at runtime with automatic simulator fallback
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* 1. Live State Vector Provider */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              <Radio className="h-3.5 w-3.5 text-cyan-400" />
              Live State Vector Adapter
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {FLIGHT_PROVIDER_OPTIONS.map((opt) => {
                const active = config.activeFlightProvider === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateConfig({ activeFlightProvider: opt.id })}
                    className={`flex flex-col rounded-xl p-3 text-left border transition ${
                      active
                        ? 'bg-cyan-500/14 border-cyan-500/50'
                        : 'bg-[#080D17] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-100">{opt.title}</span>
                      {active && <CheckCircle2 className="h-4 w-4 text-cyan-400" />}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-400">
                      {opt.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Provider-Specific Credentials / Endpoints */}
          <div className="cockpit-subpanel rounded-xl p-4 space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Adapter Endpoints & Optional API Keys (Defaults Loaded from .env)
            </div>

            <div>
              <label className="block text-[11px] text-slate-300">
                Local readsb / dump1090 / ADSB.lol JSON URL (LOCAL_READSB_URL)
              </label>
              <input
                type="text"
                value={config.localReadsbUrl}
                onChange={(e) => updateConfig({ localReadsbUrl: e.target.value })}
                placeholder="http://192.168.1.50:8080/data/aircraft.json"
                className="mt-1 w-full rounded-lg bg-[#080D17] px-3 py-1.5 font-mono-tech text-xs text-slate-100 border border-slate-800 focus:border-cyan-500/60 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] text-slate-300">
                  OpenSky Username (OPENSKY_USER)
                </label>
                <input
                  type="text"
                  value={config.openskyUser}
                  onChange={(e) => updateConfig({ openskyUser: e.target.value })}
                  placeholder="Optional for higher rate limit"
                  className="mt-1 w-full rounded-lg bg-[#080D17] px-3 py-1.5 font-mono-tech text-xs text-slate-100 border border-slate-800 focus:border-cyan-500/60 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-300">
                  OpenSky Password (OPENSKY_PASS)
                </label>
                <input
                  type="password"
                  value={config.openskyPass}
                  onChange={(e) => updateConfig({ openskyPass: e.target.value })}
                  placeholder="••••••••"
                  className="mt-1 w-full rounded-lg bg-[#080D17] px-3 py-1.5 font-mono-tech text-xs text-slate-100 border border-slate-800 focus:border-cyan-500/60 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] text-slate-300">
                  Flightradar24 API Key (FR24_API_KEY)
                </label>
                <input
                  type="password"
                  value={config.fr24ApiKey}
                  onChange={(e) => updateConfig({ fr24ApiKey: e.target.value })}
                  placeholder="Optional FR24 bearer token"
                  className="mt-1 w-full rounded-lg bg-[#080D17] px-3 py-1.5 font-mono-tech text-xs text-slate-100 border border-slate-800 focus:border-cyan-500/60 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-300">
                  Airframes.io API Key (AIRFRAMES_API_KEY)
                </label>
                <input
                  type="password"
                  value={config.airframesApiKey}
                  onChange={(e) => updateConfig({ airframesApiKey: e.target.value })}
                  placeholder="Optional ACARS/VDL2 API key"
                  className="mt-1 w-full rounded-lg bg-[#080D17] px-3 py-1.5 font-mono-tech text-xs text-slate-100 border border-slate-800 focus:border-cyan-500/60 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 2. ACARS Feed & Polling Rate Limits */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="cockpit-subpanel rounded-xl p-3.5 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                ACARS / CPDLC Source
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'simulator', label: 'Live Sync Sim' },
                    { id: 'airframes', label: 'Airframes.io' },
                  ] as { id: AcarsProviderId; label: string }[]
                ).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => updateConfig({ activeAcarsProvider: a.id })}
                    className={`rounded-lg py-2 text-xs font-medium border transition ${
                      config.activeAcarsProvider === a.id
                        ? 'bg-emerald-500/18 text-emerald-300 border-emerald-500/40'
                        : 'bg-[#080D17] text-slate-400 border-slate-800'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="cockpit-subpanel rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <Sliders className="h-3.5 w-3.5 text-cyan-400" />
                  Poll Rate Limit
                </span>
                <span className="font-mono-tech text-cyan-300 font-semibold">
                  {(config.pollIntervalMs / 1000).toFixed(1)}s
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {POLL_PRESETS.map((ms) => (
                  <button
                    key={ms}
                    type="button"
                    onClick={() => updateConfig({ pollIntervalMs: ms })}
                    className={`rounded-md px-2 py-1 font-mono-tech text-[11px] transition ${
                      config.pollIntervalMs === ms
                        ? 'bg-cyan-500/20 text-cyan-200'
                        : 'bg-[#080D17] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {ms / 1000}s
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3 text-[11px] text-slate-400">
          <span>Weather: NOAA AviationWeather.gov + RainViewer (automatic fallback)</span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg bg-cyan-500/20 px-4 py-1.5 font-semibold text-cyan-200 hover:bg-cyan-500/30"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
