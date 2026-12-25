import { AlertTriangle, MapPin, X } from 'lucide-react';
import { useFlightyStore } from '../../store/useFlightyStore';
import type { AircraftState } from '../../types/aviation';

interface AlertToastsProps {
  allAircraft: AircraftState[];
}

export function AlertToasts({ allAircraft }: AlertToastsProps) {
  const activeView = useFlightyStore((s) => s.activeView);
  const triggeredAlerts = useFlightyStore((s) => s.triggeredAlerts);
  const acknowledgeAlert = useFlightyStore((s) => s.acknowledgeAlert);
  const selectAircraft = useFlightyStore((s) => s.selectAircraft);
  const setActiveView = useFlightyStore((s) => s.setActiveView);
  const triggerMapFly = useFlightyStore((s) => s.triggerMapFly);

  // Only show floating toast on the open Live Map top-center canvas; TopBar emergency pill covers other views cleanly
  if (activeView !== 'map') return null;

  const activeToasts = triggeredAlerts
    .filter((a) => !a.acknowledged && a.severity === 'critical')
    .slice(0, 2);

  if (activeToasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed right-3 bottom-18 left-3 z-40 flex flex-col gap-2 md:top-14 md:right-auto md:bottom-auto md:left-1/2 md:w-[460px] md:-translate-x-1/2">
      {activeToasts.map((alert) => (
        <div
          key={alert.id}
          className="pointer-events-auto flex items-start gap-2.5 rounded-xl bg-[#1A0D12]/95 px-3.5 py-2.5 text-xs border border-red-500/45 shadow-2xl backdrop-blur-md"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400 animate-pulse" />
          <div className="min-w-0 flex-1">
            <div className="font-mono-tech font-bold text-red-300">
              EMERGENCY ALERT · {alert.callsign}
            </div>
            <p className="mt-0.5 text-[11px] leading-snug text-red-100/90">
              {alert.message}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const ac = allAircraft.find((x) => x.icao24 === alert.icao24);
                  if (ac) {
                    selectAircraft(ac.icao24);
                    setActiveView('map');
                    triggerMapFly({ center: [ac.lon, ac.lat], zoom: 6 });
                  }
                  acknowledgeAlert(alert.id);
                }}
                className="flex items-center gap-1 rounded-md bg-red-500/25 px-2 py-1 text-[11px] font-semibold text-red-200 hover:bg-red-500/35"
              >
                <MapPin className="h-3 w-3" />
                Track Flight
              </button>
              <button
                type="button"
                onClick={() => acknowledgeAlert(alert.id)}
                className="text-[11px] text-slate-400 hover:text-slate-200"
              >
                Acknowledge
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => acknowledgeAlert(alert.id)}
            className="rounded p-1 text-slate-400 hover:text-slate-100"
            aria-label="Dismiss alert"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
