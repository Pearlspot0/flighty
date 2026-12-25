import {
  Activity,
  AlertTriangle,
  BellPlus,
  Compass,
  Gauge,
  History,
  MessageSquareText,
  Navigation,
  Plane,
  Radio,
  RotateCcw,
  Video,
  X,
} from 'lucide-react';
import { AIRPORT_BY_ICAO } from '../../data/airports';
import { useFlightyStore } from '../../store/useFlightyStore';
import type { AcarsMessage, AircraftState } from '../../types/aviation';
import {
  EMERGENCY_SQUAWKS,
  formatDurationMinutes,
  formatFlightLevel,
  formatUtcTime,
  getCategoryColor,
  getCategoryLabel,
  isEmergencySquawk,
} from '../../utils/aviation';
import { formatCoord } from '../../utils/geo';

interface FlightDetailsDrawerProps {
  aircraft: AircraftState | null;
  acarsMessages: AcarsMessage[];
}

export function FlightDetailsDrawer({
  aircraft,
  acarsMessages,
}: FlightDetailsDrawerProps) {
  const selectAircraft = useFlightyStore((s) => s.selectAircraft);
  const setActiveView = useFlightyStore((s) => s.setActiveView);
  const openAcarsForAircraft = useFlightyStore((s) => s.openAcarsForAircraft);
  const is3DChaseMode = useFlightyStore((s) => s.is3DChaseMode);
  const setIs3DChaseMode = useFlightyStore((s) => s.setIs3DChaseMode);
  const trailColorMode = useFlightyStore((s) => s.trailColorMode);
  const setTrailColorMode = useFlightyStore((s) => s.setTrailColorMode);
  const replay = useFlightyStore((s) => s.replay);
  const startReplay = useFlightyStore((s) => s.startReplay);
  const stopReplay = useFlightyStore((s) => s.stopReplay);
  const triggerMapFly = useFlightyStore((s) => s.triggerMapFly);
  const addAlertRule = useFlightyStore((s) => s.addAlertRule);
  const alertRules = useFlightyStore((s) => s.alertRules);

  if (!aircraft) return null;

  const isEmerg = isEmergencySquawk(aircraft.squawk);
  const emergencyMeta = EMERGENCY_SQUAWKS[aircraft.squawk];
  const catColor = getCategoryColor(aircraft.category);
  const orig = AIRPORT_BY_ICAO[aircraft.originIcao];
  const dest = AIRPORT_BY_ICAO[aircraft.destinationIcao];

  const matchingAcarsCount = acarsMessages.filter(
    (m) =>
      m.icao24 === aircraft.icao24 ||
      m.flightId.toUpperCase() === aircraft.callsign.toUpperCase() ||
      m.registration.toUpperCase() === aircraft.registration.toUpperCase()
  ).length;

  const isWatched = alertRules.some(
    (r) =>
      r.type === 'TAIL_WATCH' &&
      r.tailNumbers?.some((t) => t.toUpperCase() === aircraft.registration.toUpperCase())
  );

  const etaMinutes =
    aircraft.groundSpeedKts > 60
      ? (aircraft.distanceRemainingNm / aircraft.groundSpeedKts) * 60
      : 0;

  const depDiffMin = Math.round(
    (aircraft.schedule.estimatedDepUtc - aircraft.schedule.scheduledDepUtc) / 60000
  );
  const arrDiffMin = Math.round(
    (aircraft.schedule.estimatedArrUtc - aircraft.schedule.scheduledArrUtc) / 60000
  );

  const handleAddTailWatch = () => {
    if (isWatched) return;
    addAlertRule({
      id: `rule-tail-${Date.now()}`,
      name: `Watch ${aircraft.registration} (${aircraft.callsign})`,
      type: 'TAIL_WATCH',
      enabled: true,
      tailNumbers: [aircraft.registration],
    });
  };

  return (
    <aside
      id="flight-details-drawer"
      className="cockpit-panel pb-safe fixed right-0 bottom-0 left-0 z-30 flex max-h-[64vh] flex-col overflow-hidden rounded-t-2xl md:absolute md:top-3 md:right-3 md:bottom-3 md:left-auto md:max-h-none md:w-[360px] md:rounded-xl md:pb-0"
    >
      {/* Mobile iOS Sheet Grabber */}
      <div className="flex justify-center pt-2 pb-0.5 md:hidden">
        <span className="h-1 w-10 rounded-full bg-slate-700" />
      </div>

      {/* Top Flight Banner */}
      <div className="border-b border-slate-800/80 px-4 py-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono-tech text-lg font-bold tracking-tight text-slate-50">
                {aircraft.callsign}
              </span>
              <span
                className="rounded px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold uppercase tracking-wider"
                style={{
                  backgroundColor: `${catColor}20`,
                  color: catColor,
                }}
              >
                {getCategoryLabel(aircraft.category)}
              </span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-tech text-[10px] text-slate-300">
                {aircraft.source}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-400">
              {aircraft.airlineName} · {aircraft.aircraftModel}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setIs3DChaseMode(false);
              selectAircraft(null);
            }}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close flight details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Emergency Squawk Banner */}
        {isEmerg && (
          <div className="mt-2.5 flex items-center gap-2 rounded-lg bg-red-500/18 px-3 py-2 text-xs text-red-200 border border-red-500/35">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400 animate-pulse" />
            <div>
              <div className="font-mono-tech font-bold text-red-300">
                SQUAWK {aircraft.squawk} · {emergencyMeta?.label}
              </div>
              <div className="text-[11px] text-red-200/85">
                {emergencyMeta?.description}
              </div>
            </div>
          </div>
        )}

        {/* Primary Action Bar */}
        <div className="mt-3 grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => setActiveView('flightdeck')}
            className="flex flex-col items-center gap-1 rounded-lg bg-cyan-500/15 px-2 py-1.5 text-[10px] font-medium text-cyan-300 transition hover:bg-cyan-500/25"
          >
            <Gauge className="h-3.5 w-3.5" />
            <span>FlightDeck</span>
          </button>

          <button
            type="button"
            onClick={() => openAcarsForAircraft(aircraft.callsign)}
            className="flex flex-col items-center gap-1 rounded-lg bg-slate-800/80 px-2 py-1.5 text-[10px] font-medium text-slate-200 transition hover:bg-slate-700/80"
          >
            <MessageSquareText className="h-3.5 w-3.5 text-emerald-400" />
            <span>ACARS ({matchingAcarsCount})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !is3DChaseMode;
              setIs3DChaseMode(next);
              if (next) {
                triggerMapFly({
                  center: [aircraft.lon, aircraft.lat],
                  zoom: 6.5,
                  pitch: 62,
                  bearing: aircraft.trackDeg,
                });
              }
            }}
            className={`flex flex-col items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-medium transition ${
              is3DChaseMode
                ? 'bg-amber-500/22 text-amber-300'
                : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700/80'
            }`}
          >
            <Video className="h-3.5 w-3.5" />
            <span>{is3DChaseMode ? '3D Lock' : '3D View'}</span>
          </button>

          <button
            type="button"
            onClick={() => (replay.active ? stopReplay() : startReplay())}
            className={`flex flex-col items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-medium transition ${
              replay.active
                ? 'bg-cyan-500/25 text-cyan-200'
                : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700/80'
            }`}
          >
            {replay.active ? (
              <RotateCcw className="h-3.5 w-3.5" />
            ) : (
              <History className="h-3.5 w-3.5 text-sky-400" />
            )}
            <span>{replay.active ? 'Exit' : 'Replay'}</span>
          </button>
        </div>
      </div>

      {/* Scrollable Telemetry Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5">
        {/* Route Progress Card */}
        <div className="cockpit-subpanel rounded-xl p-3.5">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono-tech text-xl font-bold text-slate-50">
                {aircraft.originIata}
              </div>
              <div className="font-mono-tech text-[10px] text-slate-400">
                {aircraft.originIcao} · {orig?.city ?? 'Origin'}
              </div>
            </div>

            <div className="flex flex-col items-center px-2">
              <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
                {aircraft.phase}
              </span>
              <div className="mt-1 flex items-center gap-1 text-slate-500">
                <span className="h-px w-6 bg-slate-700" />
                <Plane className="h-3.5 w-3.5 rotate-45 text-cyan-400" />
                <span className="h-px w-6 bg-slate-700" />
              </div>
              <span className="mt-0.5 font-mono-tech text-[10px] text-slate-400">
                {aircraft.totalDistanceNm > 0
                  ? `${aircraft.totalDistanceNm.toLocaleString()} NM`
                  : 'LIVE TRACK'}
              </span>
            </div>

            <div className="text-right">
              <div className="font-mono-tech text-xl font-bold text-slate-50">
                {aircraft.destinationIata}
              </div>
              <div className="font-mono-tech text-[10px] text-slate-400">
                {aircraft.destinationIcao} · {dest?.city ?? 'Destination'}
              </div>
            </div>
          </div>

          {/* Live Progress Bar */}
          <div className="mt-3">
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-700"
                style={{ width: `${Math.round(aircraft.progress * 100)}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between font-mono-tech text-[10px] text-slate-400">
              <span>{aircraft.distanceFlownNm.toLocaleString()} NM flown</span>
              <span className="text-cyan-300">
                {Math.round(aircraft.progress * 100)}%
              </span>
              <span>
                {aircraft.distanceRemainingNm > 0
                  ? `${aircraft.distanceRemainingNm.toLocaleString()} NM · ${formatDurationMinutes(etaMinutes)}`
                  : 'En Route'}
              </span>
            </div>
          </div>

          {/* Scheduled vs Estimated Times */}
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-800/80 pt-2.5 text-[11px]">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                Departure (UTC)
              </div>
              <div className="mt-0.5 flex items-baseline gap-1.5 font-mono-tech">
                <span className="font-semibold text-slate-100">
                  {formatUtcTime(aircraft.schedule.estimatedDepUtc)}
                </span>
                <span className="text-[10px] text-slate-500">
                  STD {formatUtcTime(aircraft.schedule.scheduledDepUtc)}
                </span>
              </div>
              <div className="text-[10px] text-emerald-400">
                {depDiffMin <= 5 ? 'On Time' : `+${depDiffMin}m delayed`}
              </div>
            </div>

            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                Arrival (UTC)
              </div>
              <div className="mt-0.5 flex items-baseline justify-end gap-1.5 font-mono-tech">
                <span className="text-[10px] text-slate-500">
                  STA {formatUtcTime(aircraft.schedule.scheduledArrUtc)}
                </span>
                <span className="font-semibold text-cyan-300">
                  {formatUtcTime(aircraft.schedule.estimatedArrUtc)}
                </span>
              </div>
              <div
                className={`text-[10px] ${
                  arrDiffMin <= 0 ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {arrDiffMin <= 0
                  ? `${Math.abs(arrDiffMin)}m ahead`
                  : `+${arrDiffMin}m est.`}
              </div>
            </div>
          </div>
        </div>

        {/* Live Telemetry Matrix */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Live ADS-B Telemetry
            </span>
            <span className="font-mono-tech text-[10px] text-slate-500">
              {formatCoord(aircraft.lat, aircraft.lon)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="cockpit-subpanel rounded-lg p-2.5">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400">
                <span>Baro Altitude</span>
                <Activity className="h-3 w-3 text-cyan-400" />
              </div>
              <div className="mt-1 font-mono-tech text-base font-bold text-slate-50">
                {aircraft.altitudeFt.toLocaleString()}{' '}
                <span className="text-[10px] font-normal text-slate-400">ft</span>
              </div>
              <div className="font-mono-tech text-[10px] text-cyan-400">
                {formatFlightLevel(aircraft.altitudeFt)} · MCP{' '}
                {formatFlightLevel(aircraft.selectedAltitudeFt)}
              </div>
            </div>

            <div className="cockpit-subpanel rounded-lg p-2.5">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400">
                <span>Groundspeed</span>
                <Navigation className="h-3 w-3 text-emerald-400" />
              </div>
              <div className="mt-1 font-mono-tech text-base font-bold text-slate-50">
                {aircraft.groundSpeedKts}{' '}
                <span className="text-[10px] font-normal text-slate-400">kt</span>
              </div>
              <div className="font-mono-tech text-[10px] text-slate-400">
                TAS {aircraft.trueAirspeedKts} · M {aircraft.mach.toFixed(2)}
              </div>
            </div>

            <div className="cockpit-subpanel rounded-lg p-2.5">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400">
                <span>Vertical Rate</span>
              </div>
              <div
                className={`mt-1 font-mono-tech text-base font-bold ${
                  aircraft.verticalRateFpm > 120
                    ? 'text-emerald-400'
                    : aircraft.verticalRateFpm < -120
                    ? 'text-amber-400'
                    : 'text-slate-100'
                }`}
              >
                {aircraft.verticalRateFpm > 0 ? '+' : ''}
                {aircraft.verticalRateFpm.toLocaleString()}{' '}
                <span className="text-[10px] font-normal text-slate-400">fpm</span>
              </div>
              <div className="font-mono-tech text-[10px] text-slate-400">
                Pitch {aircraft.pitchDeg > 0 ? '+' : ''}
                {aircraft.pitchDeg.toFixed(1)}° · Roll {aircraft.rollDeg.toFixed(1)}°
              </div>
            </div>

            <div className="cockpit-subpanel rounded-lg p-2.5">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400">
                <span>Heading / Track</span>
                <Compass className="h-3 w-3 text-sky-400" />
              </div>
              <div className="mt-1 font-mono-tech text-base font-bold text-slate-50">
                {Math.round(aircraft.trackDeg).toString().padStart(3, '0')}°{' '}
                <span className="text-[10px] font-normal text-slate-400">TRK</span>
              </div>
              <div className="font-mono-tech text-[10px] text-slate-400">
                HDG {Math.round(aircraft.headingDeg).toString().padStart(3, '0')}° · W{' '}
                {aircraft.windDirDeg.toString().padStart(3, '0')}°/{aircraft.windSpeedKts}kt
              </div>
            </div>
          </div>
        </div>

        {/* Airframe & Transponder Identity */}
        <div className="cockpit-subpanel rounded-xl p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Airframe & Transponder
            </span>
            <span className="flex items-center gap-1 font-mono-tech text-[10px] text-emerald-400">
              <Radio className="h-3 w-3" />
              {aircraft.rssiDbm ? `${aircraft.rssiDbm.toFixed(1)} dBFS` : 'ADS-B 1090ES'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs">
            <div>
              <div className="text-[10px] text-slate-500">Registration</div>
              <div className="font-mono-tech font-semibold text-slate-100">
                {aircraft.registration}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">ICAO24 Hex</div>
              <div className="font-mono-tech font-semibold uppercase text-cyan-300">
                {aircraft.icao24}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Type / Airframe</div>
              <div className="font-mono-tech font-medium text-slate-200">
                {aircraft.aircraftTypeCode}
                {aircraft.airframeAgeYears > 0 ? ` · ${aircraft.airframeAgeYears.toFixed(1)} yrs` : ' · Live ADS-B'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Squawk Code</div>
              <div
                className={`font-mono-tech font-bold ${
                  isEmerg ? 'text-red-400' : 'text-slate-100'
                }`}
              >
                {aircraft.squawk}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Next Waypoint</div>
              <div className="font-mono-tech font-medium text-slate-200">
                {aircraft.nextWaypoint} ({aircraft.nextWaypointDistNm} NM)
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">OAT (Static)</div>
              <div className="font-mono-tech font-medium text-slate-200">
                {aircraft.oatCelsius > 0 ? '+' : ''}
                {aircraft.oatCelsius}°C
              </div>
            </div>
          </div>
        </div>

        {/* Trail Color Scale Switcher */}
        <div className="cockpit-subpanel rounded-xl p-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Historical Trail Color
            </span>
            <div className="inline-flex rounded-md bg-slate-900 p-0.5 border border-slate-800">
              <button
                type="button"
                onClick={() => setTrailColorMode('altitude')}
                className={`rounded px-2 py-0.5 text-[10px] font-medium transition ${
                  trailColorMode === 'altitude'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Altitude
              </button>
              <button
                type="button"
                onClick={() => setTrailColorMode('speed')}
                className={`rounded px-2 py-0.5 text-[10px] font-medium transition ${
                  trailColorMode === 'speed'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Speed
              </button>
            </div>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-amber-400" />
          <div className="mt-1 flex justify-between font-mono-tech text-[10px] text-slate-500">
            <span>{trailColorMode === 'altitude' ? '0 ft' : '150 kt'}</span>
            <span>{trailColorMode === 'altitude' ? 'FL240' : '350 kt'}</span>
            <span>{trailColorMode === 'altitude' ? 'FL400+' : '500+ kt'}</span>
          </div>
        </div>

        {/* Quick Watchlist & Fleet Links */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleAddTailWatch}
            disabled={isWatched}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
              isWatched
                ? 'bg-emerald-500/15 text-emerald-300 cursor-default'
                : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <BellPlus className="h-3.5 w-3.5" />
            <span>{isWatched ? 'Tail Watched' : 'Watch Tail Alert'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              triggerMapFly({
                center: [aircraft.lon, aircraft.lat],
                zoom: 6.2,
              })
            }
            className="rounded-lg bg-slate-800/90 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            Center
          </button>
        </div>
      </div>
    </aside>
  );
}
