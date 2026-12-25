import {
  AlertTriangle,
  Columns2,
  Compass,
  Gauge,
  Map as MapIcon,
  MessageSquareText,
  Plane,
  Radio,
  Wind,
} from 'lucide-react';
import { useMemo } from 'react';
import type { WeatherBundle } from '../../services/providers/types';
import { useFlightyStore } from '../../store/useFlightyStore';
import type { AcarsMessage, AircraftState } from '../../types/aviation';
import {
  formatDurationMinutes,
  formatFlightLevel,
  formatUtcTime,
  isEmergencySquawk,
} from '../../utils/aviation';
import { FlightMap } from '../map/FlightMap';
import { PrimaryFlightDisplay } from './PrimaryFlightDisplay';
import { TelemetryCharts } from './TelemetryCharts';

interface FlightDeckViewProps {
  allAircraft: AircraftState[];
  acarsMessages: AcarsMessage[];
  weather?: WeatherBundle;
}

export function FlightDeckView({
  allAircraft,
  acarsMessages,
  weather,
}: FlightDeckViewProps) {
  const selectedIcao24 = useFlightyStore((s) => s.selectedIcao24);
  const selectAircraft = useFlightyStore((s) => s.selectAircraft);
  const flightDeckSplitMap = useFlightyStore((s) => s.flightDeckSplitMap);
  const setFlightDeckSplitMap = useFlightyStore((s) => s.setFlightDeckSplitMap);
  const setActiveView = useFlightyStore((s) => s.setActiveView);
  const openAcarsForAircraft = useFlightyStore((s) => s.openAcarsForAircraft);

  const activeAircraft = useMemo(() => {
    return (
      allAircraft.find((a) => a.icao24 === selectedIcao24) ?? allAircraft[0] ?? null
    );
  }, [allAircraft, selectedIcao24]);

  const aircraftAcars = useMemo(() => {
    if (!activeAircraft) return [];
    return acarsMessages
      .filter(
        (m) =>
          m.icao24 === activeAircraft.icao24 ||
          m.flightId.toUpperCase() === activeAircraft.callsign.toUpperCase()
      )
      .slice(0, 6);
  }, [acarsMessages, activeAircraft]);

  if (!activeAircraft) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-400">
        Waiting for live ADS-B telemetry vectors...
      </div>
    );
  }

  const isEmerg = isEmergencySquawk(activeAircraft.squawk);
  const windDeltaRad =
    (((activeAircraft.windDirDeg + 180) % 360) - activeAircraft.trackDeg) *
    (Math.PI / 180);
  const headTailKts = Math.round(
    activeAircraft.windSpeedKts * Math.cos(windDeltaRad)
  );
  const crosswindKts = Math.round(
    Math.abs(activeAircraft.windSpeedKts * Math.sin(windDeltaRad))
  );
  const eteMins =
    activeAircraft.groundSpeedKts > 60
      ? (activeAircraft.distanceRemainingNm / activeAircraft.groundSpeedKts) * 60
      : 0;

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[#0B0F19] p-4 space-y-4">
      {/* Cockpit EFB Header Strip */}
      <div className="cockpit-panel flex flex-wrap items-center justify-between gap-3 rounded-xl px-3.5 py-3">
        <div className="flex w-full min-w-0 flex-wrap items-center gap-3 lg:w-auto">
          <div className="flex min-w-0 items-center gap-2">
            <Gauge className="h-5 w-5 shrink-0 text-cyan-400" />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold tracking-tight text-slate-100">
                FlightDeck EFB & Primary Flight Display
              </h1>
              <p className="truncate text-[11px] text-slate-400">
                Real-time avionics telemetry & derived attitude instrumentation
              </p>
            </div>
          </div>

          <div className="h-6 w-px bg-slate-800 hidden lg:block" />

          {/* Active Aircraft Selector */}
          <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
            <label htmlFor="flightdeck-ac-select" className="shrink-0 text-[11px] uppercase tracking-wider text-slate-400">
              Active Frame
            </label>
            <select
              id="flightdeck-ac-select"
              value={activeAircraft.icao24}
              onChange={(e) => selectAircraft(e.target.value)}
              className="min-w-0 flex-1 sm:flex-none max-w-full rounded-lg bg-[#080D17] px-2.5 py-1.5 font-mono-tech text-xs font-semibold text-cyan-300 border border-slate-700 focus:border-cyan-400 focus:outline-none"
            >
              {allAircraft.map((ac) => (
                <option key={ac.icao24} value={ac.icao24}>
                  {ac.callsign} ({ac.registration}) · {ac.originIata}→{ac.destinationIata} ·{' '}
                  {formatFlightLevel(ac.altitudeFt)}
                  {isEmergencySquawk(ac.squawk) ? ` [SQK ${ac.squawk}]` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFlightDeckSplitMap(!flightDeckSplitMap)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border transition ${
              flightDeckSplitMap
                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-slate-100'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            <span>{flightDeckSplitMap ? 'Split ND Map: ON' : 'Split ND Map: OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => openAcarsForAircraft(activeAircraft.callsign)}
            className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-emerald-300 border border-slate-800 hover:bg-slate-800"
          >
            <MessageSquareText className="h-3.5 w-3.5" />
            <span>ACARS Log</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('map')}
            className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 border border-slate-800 hover:bg-slate-800"
          >
            <MapIcon className="h-3.5 w-3.5 text-cyan-400" />
            <span>Full Map</span>
          </button>
        </div>
      </div>

      {/* Emergency Squawk Cockpit Master Warning */}
      {isEmerg && (
        <div className="flex items-center justify-between rounded-xl bg-red-500/15 px-4 py-2.5 text-xs border border-red-500/40">
          <div className="flex items-center gap-2.5 text-red-200">
            <AlertTriangle className="h-4 w-4 text-red-400 animate-pulse" />
            <span className="font-mono-tech font-bold text-red-300">
              MASTER WARNING · SQUAWK {activeAircraft.squawk}
            </span>
            <span>
              {activeAircraft.callsign} ({activeAircraft.aircraftModel}) transmitting emergency transponder code.
            </span>
          </div>
          <span className="font-mono-tech text-red-300">
            {formatFlightLevel(activeAircraft.altitudeFt)} · {activeAircraft.groundSpeedKts} kt
          </span>
        </div>
      )}

      {/* Main Avionics Row: PFD + Split Navigation Display / EFB Data */}
      <div
        className={`grid grid-cols-1 gap-4 ${
          flightDeckSplitMap ? 'lg:grid-cols-12' : 'lg:grid-cols-12'
        }`}
      >
        {/* Primary Flight Display */}
        <div className={flightDeckSplitMap ? 'lg:col-span-6' : 'lg:col-span-7'}>
          <PrimaryFlightDisplay aircraft={activeAircraft} />
        </div>

        {/* Right Side: Split Navigation Display Map + FMS Quick Telemetry */}
        <div
          className={`flex flex-col gap-3 ${
            flightDeckSplitMap ? 'lg:col-span-6' : 'lg:col-span-5'
          }`}
        >
          {flightDeckSplitMap && (
            <div className="h-[260px] overflow-hidden rounded-xl border border-slate-800">
              <FlightMap
                aircraft={allAircraft}
                allAircraft={allAircraft}
                weather={weather}
                compact
              />
            </div>
          )}

          {/* FMS / Flight Performance Telemetry Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="cockpit-subpanel rounded-xl p-3">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
                <Plane className="h-3 w-3 text-cyan-400" />
                Route & ETE
              </div>
              <div className="mt-1 font-mono-tech text-sm font-bold text-slate-100">
                {activeAircraft.originIata} → {activeAircraft.destinationIata}
              </div>
              <div className="mt-0.5 font-mono-tech text-[10px] text-cyan-300">
                {activeAircraft.distanceRemainingNm.toLocaleString()} NM ·{' '}
                {formatDurationMinutes(eteMins)}
              </div>
            </div>

            <div className="cockpit-subpanel rounded-xl p-3">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
                <Wind className="h-3 w-3 text-sky-400" />
                Wind Component
              </div>
              <div className="mt-1 font-mono-tech text-sm font-bold text-slate-100">
                {headTailKts >= 0 ? `+${headTailKts} TAIL` : `${headTailKts} HEAD`}
              </div>
              <div className="mt-0.5 font-mono-tech text-[10px] text-slate-400">
                X-Wind {crosswindKts} kt · {activeAircraft.windDirDeg}°/{activeAircraft.windSpeedKts}kt
              </div>
            </div>

            <div className="cockpit-subpanel rounded-xl p-3">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
                <Compass className="h-3 w-3 text-emerald-400" />
                Mach & Airspeed
              </div>
              <div className="mt-1 font-mono-tech text-sm font-bold text-emerald-400">
                M {activeAircraft.mach.toFixed(3)}
              </div>
              <div className="mt-0.5 font-mono-tech text-[10px] text-slate-400">
                IAS {activeAircraft.indicatedAirspeedKts} · TAS {activeAircraft.trueAirspeedKts} kt
              </div>
            </div>

            <div className="cockpit-subpanel rounded-xl p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Airframe / ICAO24
              </div>
              <div className="mt-1 font-mono-tech text-sm font-bold text-slate-100">
                {activeAircraft.registration}
              </div>
              <div className="mt-0.5 font-mono-tech text-[10px] text-slate-400 uppercase">
                {activeAircraft.icao24} · {activeAircraft.aircraftTypeCode}
              </div>
            </div>

            <div className="cockpit-subpanel rounded-xl p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Next Waypoint
              </div>
              <div className="mt-1 font-mono-tech text-sm font-bold text-cyan-300">
                {activeAircraft.nextWaypoint}
              </div>
              <div className="mt-0.5 font-mono-tech text-[10px] text-slate-400">
                {activeAircraft.nextWaypointDistNm} NM · ETA{' '}
                {formatUtcTime(activeAircraft.schedule.estimatedArrUtc)}
              </div>
            </div>

            <div className="cockpit-subpanel rounded-xl p-3">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
                <Radio className="h-3 w-3 text-amber-400" />
                Transponder
              </div>
              <div
                className={`mt-1 font-mono-tech text-sm font-bold ${
                  isEmerg ? 'text-red-400' : 'text-slate-100'
                }`}
              >
                SQK {activeAircraft.squawk}
              </div>
              <div className="mt-0.5 font-mono-tech text-[10px] text-slate-400">
                {activeAircraft.source} · {activeAircraft.phase}
              </div>
            </div>
          </div>

          {/* Inline Datalink ACARS / CPDLC Feed for Selected Aircraft */}
          <div className="cockpit-subpanel flex-1 rounded-xl p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Cockpit Datalink (ACARS / CPDLC · {activeAircraft.callsign})
              </span>
              <button
                type="button"
                onClick={() => openAcarsForAircraft(activeAircraft.callsign)}
                className="text-[10px] font-medium text-cyan-400 hover:text-cyan-300"
              >
                Open Full Stream →
              </button>
            </div>
            <div className="space-y-1.5 max-h-[120px] overflow-y-auto">
              {aircraftAcars.length > 0 ? (
                aircraftAcars.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-lg bg-[#080D17] px-2.5 py-1.5 font-mono-tech text-[11px] border border-slate-800/80"
                  >
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>
                        <span className="text-cyan-400 font-bold">{m.protocol}</span> · LBL{' '}
                        {m.label} ({m.direction})
                      </span>
                      <span>{formatUtcTime(m.timestamp)}</span>
                    </div>
                    <div className="mt-0.5 truncate text-slate-200">{m.summary}</div>
                  </div>
                ))
              ) : (
                <div className="py-3 text-center text-xs text-slate-500">
                  Listening on VHF 131.550 / VDL2 136.975 / SATCOM for {activeAircraft.callsign}...
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Real-Time Recharts Telemetry Graph Panels */}
      <TelemetryCharts aircraft={activeAircraft} />
    </div>
  );
}
