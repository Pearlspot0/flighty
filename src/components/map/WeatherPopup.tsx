import { AlertTriangle, CloudRain, Eye, Gauge, Thermometer, Wind, X } from 'lucide-react';
import type { WeatherBundle } from '../../services/providers/types';
import { useFlightyStore } from '../../store/useFlightyStore';
import { getFlightCategoryWxColor } from '../../utils/aviation';

interface WeatherPopupProps {
  weather?: WeatherBundle;
}

export function WeatherPopup({ weather }: WeatherPopupProps) {
  const selectedMetarIcao = useFlightyStore((s) => s.selectedMetarIcao);
  const setSelectedMetarIcao = useFlightyStore((s) => s.setSelectedMetarIcao);
  const selectedSigmetId = useFlightyStore((s) => s.selectedSigmetId);
  const setSelectedSigmetId = useFlightyStore((s) => s.setSelectedSigmetId);

  if (!weather) return null;

  const metar = selectedMetarIcao
    ? weather.metars.find((m) => m.icao === selectedMetarIcao)
    : null;
  const sigmet = selectedSigmetId
    ? weather.sigmets.find((s) => s.id === selectedSigmetId)
    : null;

  if (!metar && !sigmet) return null;

  if (metar) {
    const catColor = getFlightCategoryWxColor(metar.flightCategory);
    return (
      <div className="cockpit-panel absolute bottom-16 left-4 z-30 w-[370px] max-w-[calc(100vw-2rem)] rounded-xl p-4 text-xs">
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-800/80">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono-tech text-sm font-bold text-slate-100">
                {metar.icao}
              </span>
              {metar.iata && (
                <span className="font-mono-tech text-xs text-slate-400">
                  ({metar.iata})
                </span>
              )}
              <span
                className="rounded px-1.5 py-0.5 font-mono-tech text-[10px] font-bold tracking-wider"
                style={{
                  backgroundColor: `${catColor}22`,
                  color: catColor,
                }}
              >
                {metar.flightCategory}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">{metar.stationName}</p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedMetarIcao(null)}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close weather report"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="cockpit-subpanel rounded-lg p-2">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
              <Wind className="h-3 w-3 text-cyan-400" />
              Surface Wind
            </div>
            <div className="mt-1 font-mono-tech text-sm font-semibold text-slate-100">
              {metar.windDirDeg === 'VRB'
                ? 'VRB'
                : `${metar.windDirDeg.toString().padStart(3, '0')}°`}{' '}
              @ {metar.windSpeedKts}
              {metar.windGustKts ? `G${metar.windGustKts}` : ''} kt
            </div>
          </div>

          <div className="cockpit-subpanel rounded-lg p-2">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
              <Eye className="h-3 w-3 text-emerald-400" />
              Vis / Ceiling
            </div>
            <div className="mt-1 font-mono-tech text-sm font-semibold text-slate-100">
              {metar.visibilitySm} SM ·{' '}
              {metar.ceilingFt ? `${metar.ceilingFt.toLocaleString()} ft` : 'UNL'}
            </div>
          </div>

          <div className="cockpit-subpanel rounded-lg p-2">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
              <Thermometer className="h-3 w-3 text-amber-400" />
              Temp / Dewpoint
            </div>
            <div className="mt-1 font-mono-tech text-sm font-semibold text-slate-100">
              {metar.tempC}°C / {metar.dewpointC}°C
            </div>
          </div>

          <div className="cockpit-subpanel rounded-lg p-2">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
              <Gauge className="h-3 w-3 text-sky-400" />
              Altimeter
            </div>
            <div className="mt-1 font-mono-tech text-sm font-semibold text-slate-100">
              {metar.altimeterInHg.toFixed(2)} inHg · Q{metar.altimeterHpa}
            </div>
          </div>
        </div>

        {metar.weatherPhenomena.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <CloudRain className="h-3.5 w-3.5 text-amber-400" />
            {metar.weatherPhenomena.map((wx) => (
              <span
                key={wx}
                className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300"
              >
                {wx}
              </span>
            ))}
          </div>
        )}

        <div className="mt-3 space-y-2">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Raw METAR ({metar.observedAt})
            </div>
            <pre className="mt-1 whitespace-pre-wrap rounded-md bg-[#080D17] p-2 font-mono-tech text-[11px] leading-relaxed text-cyan-200 border border-slate-800">
              {metar.rawMetar}
            </pre>
          </div>
          {metar.rawTaf && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Terminal Aerodrome Forecast (TAF)
              </div>
              <pre className="mt-1 max-h-24 overflow-y-auto whitespace-pre-wrap rounded-md bg-[#080D17] p-2 font-mono-tech text-[11px] leading-relaxed text-slate-300 border border-slate-800">
                {metar.rawTaf}
              </pre>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (sigmet) {
    const hazardBadge =
      sigmet.hazard === 'CONVECTIVE'
        ? 'bg-red-500/20 text-red-300'
        : sigmet.hazard === 'TURB'
        ? 'bg-amber-500/20 text-amber-300'
        : 'bg-cyan-500/20 text-cyan-300';

    return (
      <div className="cockpit-panel absolute bottom-16 left-4 z-30 w-[370px] max-w-[calc(100vw-2rem)] rounded-xl p-4 text-xs">
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-800/80">
          <div>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              <span className="font-mono-tech text-sm font-bold text-slate-100">
                {sigmet.type} · {sigmet.hazard}
              </span>
              <span className={`rounded px-1.5 py-0.5 font-mono-tech text-[10px] font-bold ${hazardBadge}`}>
                {sigmet.severity}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">{sigmet.fir}</p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedSigmetId(null)}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close SIGMET advisory"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-slate-200">{sigmet.summary}</p>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <div className="cockpit-subpanel rounded-lg p-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Altitude Band
            </div>
            <div className="mt-0.5 font-mono-tech font-semibold text-slate-100">
              FL{Math.round(sigmet.altitudeFloorFt / 100)
                .toString()
                .padStart(3, '0')}{' '}
              – FL
              {Math.round(sigmet.altitudeCeilingFt / 100)
                .toString()
                .padStart(3, '0')}
            </div>
          </div>
          <div className="cockpit-subpanel rounded-lg p-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Valid Window
            </div>
            <div className="mt-0.5 font-mono-tech font-semibold text-slate-100">
              {sigmet.validFrom} – {sigmet.validTo}
            </div>
          </div>
        </div>

        <pre className="mt-3 whitespace-pre-wrap rounded-md bg-[#080D17] p-2.5 font-mono-tech text-[11px] leading-relaxed text-amber-200/90 border border-slate-800">
          {sigmet.rawText}
        </pre>
      </div>
    );
  }

  return null;
}
